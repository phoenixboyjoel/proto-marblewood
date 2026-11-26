import { DurableObject } from 'cloudflare:workers';
import { Channel, type ChannelSnapshot } from '../../src/core/channel.ts';
import type { ChatLine } from '../../src/core/chat.ts';
import type { ChatMessage, DeckMessage, StageReport, StageState, ToStage, TwitchLink } from '../../src/core/room.ts';
import { TUNING } from '../../src/core/tuning.ts';

/**
 * The channel's room, on Cloudflare: one Durable Object for each room code. It holds the channel
 * (src/core/channel.ts): the lobby, and where the evening is in its round of lobby, race and
 * result. A Stage runs the races it is given and says how they went; a Deck asks for things and
 * is shown how they stand; whatever hears the chat sends what was said. Twitch will send chat
 * here, to a server, which is why the lobby is here and not in the Stage's page.
 *
 * Who is let in:
 *
 * - **The host's key.** The first Deck to come to a room gives a key, and the room is that
 *   Deck's from then on: a Deck with any other key is turned away.
 * - **The Stage's key.** The host's Deck sets it, and can set a new one, which puts the Stage
 *   out. It travels to the Stage in the fragment of its address, which a browser does not send
 *   to any server.
 * - **One Stage a room.** The newest has it; the one before is put out.
 *
 * Twitch login and roles are not here yet: this room knows a key, and does not know who anybody
 * is.
 *
 * **Chat from Twitch** comes in at `/twitch/ROOM`, as Twitch's EventSub sends it: a POST for
 * each message, signed with a secret only Twitch and this Worker have. A message that is not
 * signed with it, or is more than ten minutes old, is refused. One that does not begin with `!`
 * is dropped there and then, read no further than that, and never reaches a room. The first
 * time Twitch checks that this address is ours, the room is joined to the channel it was asked
 * about, and takes chat from no other; from then on it does not take the stand-in's either.
 * Until the secret is set this address answers that Twitch is not set up.
 *
 * **Joining a channel** is the host's to ask for, from the Deck. The room gives the Deck an
 * address on Twitch, with a word of its own in it that is good once and for ten minutes. The
 * channel's owner agrees there, Twitch sends them back to `/twitch/callback` with that word and
 * a code, and the room trades the code for proof of who agreed, asks Twitch to send that
 * channel's chat to `/twitch/ROOM`, and keeps nothing of the owner's but their Twitch id and
 * login: no token of theirs is kept. Leaving asks Twitch to stop.
 *
 * A key is the first thing a socket says and is never in an address the server sees. What is
 * kept is its SHA-256. The channel is written to the object's storage whenever it changes, and
 * read back when the object wakes: an object with nothing to do is put to sleep, and one that
 * is redeployed starts again.
 */
export interface Env {
  ROOMS: DurableObjectNamespace<ChannelRoom>;
  /** Sites whose pages may connect, as a comma-separated list of origins. */
  ORIGINS: string;
  /** The secret Twitch signs what it sends with. Set with `wrangler secret put`; never in a file here. */
  TWITCH_EVENTSUB_SECRET?: string;
  /** The Twitch application's client id, which is public. */
  TWITCH_CLIENT_ID?: string;
  /** The Twitch application's secret. Set with `wrangler secret put`; never in a file here. */
  TWITCH_CLIENT_SECRET?: string;
  /** Where Twitch is, for trying this against a stand-in for it. Left unset, it is Twitch. */
  TWITCH_ID_URL?: string;
  TWITCH_API_URL?: string;
}

type Role = 'stage' | 'deck';

/** What the room remembers about one socket, across its own sleep. */
interface Seat {
  role: Role;
  /** Whether it has given the right key. Until it has, nothing it says is acted on. */
  seated: boolean;
  /** The start of the second being counted, and how many messages there have been in it. */
  since: number;
  said: number;
}

/** The first thing a socket says. A Deck may give the Stage's key with its own. */
interface KeyMessage {
  type: 'key';
  key: string;
  stage?: string;
}

const PATH = /^\/room\/([a-z0-9-]{1,32})\/(stage|deck)$/;
const HOOK = /^\/twitch\/([a-z0-9-]{1,32})$/;
/** Where Twitch sends a channel's owner back after they have agreed, and what it brings: our room and our one-time word. */
const CALLBACK = '/twitch/callback';
const STATE = /^([a-z0-9-]{1,32})\.([0-9a-f]{32})$/;
/** How long the word is good for. */
const STATE_MS = 10 * 60 * 1000;
/**
 * What the channel's owner is asked to agree to, and nothing more: reading the chat as them
 * (`user:read:chat`, `user:bot`) in their own channel (`channel:bot`). This is what Twitch asks
 * of an application that has a channel's chat sent to a server.
 */
const SCOPES = ['user:read:chat', 'user:bot', 'channel:bot'];
/** How old a message from Twitch may be, and how big, before it is refused. */
const HOOK_MAX_AGE_MS = 10 * 60 * 1000;
const HOOK_LONGEST = 100_000;
/** How many of the last messages from Twitch a room remembers, to know one it has had before. */
const HOOK_REMEMBERED = 500;
const KEY = /^[A-Za-z0-9_-]{16,128}$/;
/** More in one second than this from one socket and it is put out. A Stage speaks about five times a second. */
const MOST_A_SECOND = 20;
/** The longest message read, in characters: a full batch of chat is about a tenth of it. */
const LONGEST = 400_000;
/**
 * The channel is written down as text in pieces this long, in characters. A full lobby is a few
 * hundred thousand, and one value in storage may not be that big on every kind of object: the
 * smallest limit Cloudflare gives is 128 KiB. Everything in it is plain letters and digits.
 */
const PIECE = 90_000;

/** Whether `signature` is what Twitch would have put on this message: `sha256=` and the HMAC of id, timestamp and body. */
async function signedByTwitch(secret: string, id: string, timestamp: string, body: string, signature: string): Promise<boolean> {
  const hex = /^sha256=([0-9a-f]{64})$/.exec(signature)?.[1];
  if (!hex) return false;
  const given = new Uint8Array(32);
  for (let i = 0; i < 32; i++) given[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  // The comparison is the library's own, and takes the same time whatever is wrong.
  return crypto.subtle.verify('HMAC', key, given, new TextEncoder().encode(id + timestamp + body));
}

/** What Twitch sends: a check that the address is ours, a chat message, or word that it will send no more. */
async function fromTwitch(request: Request, env: Env, room: string): Promise<Response> {
  const secret = env.TWITCH_EVENTSUB_SECRET;
  if (!secret) return new Response('Twitch is not set up', { status: 503 });
  const id = request.headers.get('Twitch-Eventsub-Message-Id');
  const timestamp = request.headers.get('Twitch-Eventsub-Message-Timestamp');
  const signature = request.headers.get('Twitch-Eventsub-Message-Signature');
  const kind = request.headers.get('Twitch-Eventsub-Message-Type');
  if (!id || !timestamp || !signature || !kind) return new Response('Not from Twitch', { status: 400 });
  const body = await request.text();
  if (body.length > HOOK_LONGEST) return new Response('Too big', { status: 413 });
  if (!(await signedByTwitch(secret, id, timestamp, body, signature))) return new Response('Not signed by Twitch', { status: 403 });
  // Signed, but old: somebody sending again what Twitch once sent.
  const sent = Date.parse(timestamp);
  if (!Number.isFinite(sent) || Math.abs(Date.now() - sent) > HOOK_MAX_AGE_MS) return new Response('Too old', { status: 403 });

  let said: {
    challenge?: unknown;
    subscription?: { type?: unknown; condition?: { broadcaster_user_id?: unknown } };
    event?: { chatter_user_login?: unknown; chatter_user_name?: unknown; source_broadcaster_user_id?: unknown; message?: { text?: unknown } };
  };
  try {
    said = JSON.parse(body) as typeof said;
  } catch {
    return new Response('Not a message', { status: 400 });
  }
  const broadcaster = said.subscription?.condition?.broadcaster_user_id;
  // Signed by Twitch and about something else: taken, and nothing done.
  if (said.subscription?.type !== 'channel.chat.message' || typeof broadcaster !== 'string') return new Response(null, { status: 204 });
  const stub = env.ROOMS.get(env.ROOMS.idFromName(room));

  if (kind === 'webhook_callback_verification') {
    if (typeof said.challenge !== 'string') return new Response('No challenge', { status: 400 });
    if (!(await stub.twitchJoin(broadcaster))) return new Response('This room has another channel', { status: 409 });
    // The challenge, as it came and nothing else.
    return new Response(said.challenge, { status: 200, headers: { 'content-type': 'text/plain' } });
  }
  if (kind === 'revocation') {
    await stub.twitchLeave(broadcaster);
    return new Response(null, { status: 204 });
  }
  if (kind !== 'notification') return new Response(null, { status: 204 });

  const event = said.event;
  const text = event?.message?.text;
  // Not a command: dropped here, read no further than its first character, and no room is woken.
  if (typeof text !== 'string' || !text.trimStart().startsWith('!')) return new Response(null, { status: 204 });
  // In a chat shared between channels, what was said in the other channel is not this one's viewers.
  const source = event?.source_broadcaster_user_id;
  if (typeof source === 'string' && source !== broadcaster) return new Response(null, { status: 204 });
  if (typeof event?.chatter_user_login !== 'string') return new Response(null, { status: 204 });
  const name = typeof event.chatter_user_name === 'string' ? event.chatter_user_name : event.chatter_user_login;
  await stub.twitchChat(id, broadcaster, { user: event.chatter_user_login, name, text: text.trimStart() });
  return new Response(null, { status: 204 });
}

/** A page for whoever Twitch sent back, saying what came of it. The words are working labels, TODO(joel). */
function page(say: string, status: number): Response {
  const safe = say.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Marblewood</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#f3e9d8;color:#3a2a12;font:600 20px/1.5 system-ui,sans-serif"><p style="max-width:32em;padding:24px;text-align:center">${safe}</p>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

/** The channel's owner, back from Twitch. */
async function backFromTwitch(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const state = STATE.exec(url.searchParams.get('state') ?? '');
  if (!state) return page('This did not come from a Deck. Start again from the Deck.', 400);
  const stub = env.ROOMS.get(env.ROOMS.idFromName(state[1]));
  const refused = url.searchParams.get('error');
  if (refused) {
    await stub.twitchForget(state[2]);
    return page('Twitch chat was not connected: it was not agreed to on Twitch. Nothing has changed.', 200);
  }
  const code = url.searchParams.get('code');
  if (!code || code.length > 200) return page('Twitch sent nothing to go on. Start again from the Deck.', 400);
  const done = await stub.twitchConnect(code, state[2]);
  return page(done.say, done.ok ? 200 : 400);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname === CALLBACK && request.method === 'GET') return backFromTwitch(request, env);
    const hook = HOOK.exec(new URL(request.url).pathname);
    if (hook && request.method === 'POST') return fromTwitch(request, env, hook[1]);
    const match = PATH.exec(new URL(request.url).pathname);
    if (!match) return new Response('Marblewood room. Nothing to see here.', { status: 404, headers: { 'content-type': 'text/plain' } });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    // A browser says which site a page is from, and a page cannot lie about it.
    const origin = request.headers.get('Origin') ?? '';
    const allowed = env.ORIGINS.split(',').map((o) => o.trim());
    if (!allowed.includes(origin)) return new Response('Not from here', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(match[1])).fetch(request);
  },
} satisfies ExportedHandler<Env>;

const hash = async (key: string): Promise<string> => {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
};

export class ChannelRoom extends DurableObject<Env> {
  /** The channel, once it has been read back or made. Gone whenever the object sleeps. */
  private held: Channel | null = null;
  /** The Twitch channel this room takes chat from, as its user id; null for none, undefined until it is read. */
  private twitch: string | null | undefined;
  /** The last messages had from Twitch, to know one that is sent twice. Forgotten when the object sleeps. */
  private readonly had: string[] = [];
  /** That channel's login, for a Deck to be shown; null when the room was joined without its owner being asked, as a mock does. */
  private login: string | null = null;
  /** This room's code and the address it is reached at, from the last socket to come. */
  private at: { code: string; origin: string } | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // A socket kept open by "ping" does not wake the room.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const role: Role = url.pathname.endsWith('/stage') ? 'stage' : 'deck';
    // Where this room is: an object is not told its own name, and needs it to tell Twitch where to send things.
    const code = PATH.exec(url.pathname)?.[1];
    if (code && (this.at?.code !== code || this.at.origin !== url.origin)) {
      this.at = { code, origin: url.origin };
      await this.ctx.storage.put('at', this.at);
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [role]);
    const seat: Seat = { role, seated: false, since: Date.now(), said: 0 };
    server.serializeAttachment(seat);
    return new Response(null, { status: 101, webSocket: client });
  }

  private seated(role: Role): WebSocket[] {
    return this.ctx.getWebSockets(role).filter((ws) => (ws.deserializeAttachment() as Seat | null)?.seated === true);
  }

  /** The channel: as it was written down, or new. A room with a host waits for the host. */
  private async channel(): Promise<Channel> {
    if (!this.held) {
      const pieces = (await this.ctx.storage.get<number>('channel:n')) ?? 0;
      const kept = pieces > 0 ? await this.ctx.storage.get<string>(Array.from({ length: pieces }, (_, i) => `channel:${i}`)) : null;
      const text = kept ? Array.from({ length: pieces }, (_, i) => kept.get(`channel:${i}`) ?? '').join('') : '';
      let from: ChannelSnapshot | null = null;
      try {
        from = text ? (JSON.parse(text) as ChannelSnapshot) : null;
      } catch {
        // Not all there: a channel that cannot be read back starts again, which loses a lobby and nothing else.
      }
      this.held = from ? Channel.restore(from) : new Channel({ cap: TUNING.roomCap, lobbySeconds: TUNING.lobbySeconds, auto: false });
    }
    return this.held;
  }

  /** Write the channel down, in pieces, all at once. */
  private async keep(channel: Channel): Promise<void> {
    const text = JSON.stringify(channel.snapshot());
    const pieces = Math.ceil(text.length / PIECE);
    const entries: Record<string, string | number> = { 'channel:n': pieces };
    for (let i = 0; i < pieces; i++) entries[`channel:${i}`] = text.slice(i * PIECE, (i + 1) * PIECE);
    await this.ctx.storage.put(entries);
  }

  /**
   * After anything has been done to the channel: the Stage is told what to do, every Deck how
   * things stand, the channel is written down if it changed, and the clock is set for when it
   * next has something to do.
   */
  private async settle(channel: Channel, toStage: ToStage[], tellDecks: boolean): Promise<void> {
    const now = Date.now();
    const stages = this.seated('stage');
    for (const msg of toStage) for (const stage of stages) this.send(stage, msg);
    if (tellDecks || toStage.length > 0 || channel.dirty) {
      const shown: StageState = { ...channel.state(now), chat: (await this.joined()) === null ? 'stand-in' : 'twitch', twitch: this.login };
      const state = JSON.stringify(shown);
      for (const deck of this.seated('deck')) this.send(deck, state);
    }
    if (channel.dirty) {
      channel.dirty = false;
      await this.keep(channel);
    }
    const due = channel.due();
    if (due === null) await this.ctx.storage.deleteAlarm();
    else if ((await this.ctx.storage.getAlarm()) !== due) await this.ctx.storage.setAlarm(Math.max(due, now + 50));
  }

  private send(ws: WebSocket, msg: object | string): void {
    try {
      ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } catch {
      // Closing. Its own close is on its way.
    }
  }

  /** The Twitch channel this room takes its chat from, or null. */
  private async joined(): Promise<string | null> {
    if (this.twitch === undefined) {
      this.twitch = (await this.ctx.storage.get<string>('twitch')) ?? null;
      this.login = (await this.ctx.storage.get<string>('twitch:login')) ?? null;
    }
    return this.twitch;
  }

  /** Twitch's two addresses, or a stand-in's. */
  private twitchAt(): { id: string; api: string } {
    return { id: this.env.TWITCH_ID_URL ?? 'https://id.twitch.tv', api: this.env.TWITCH_API_URL ?? 'https://api.twitch.tv/helix' };
  }

  /** A token of the application's own, to ask Twitch for things as the application. Asked for each time: it is seldom needed. */
  private async appToken(): Promise<string | null> {
    const res = await fetch(`${this.twitchAt().id}/oauth2/token`, {
      method: 'POST',
      body: new URLSearchParams({ client_id: this.env.TWITCH_CLIENT_ID ?? '', client_secret: this.env.TWITCH_CLIENT_SECRET ?? '', grant_type: 'client_credentials' }),
    });
    if (!res.ok) return null;
    const token = ((await res.json()) as { access_token?: unknown }).access_token;
    return typeof token === 'string' ? token : null;
  }

  /** The host asks to join a channel: the address on Twitch to agree at, with a word in it that is good once. */
  private async twitchAsk(): Promise<TwitchLink> {
    const no = (why: string): TwitchLink => ({ type: 'twitch-url', url: null, why });
    if (!this.env.TWITCH_CLIENT_ID || !this.env.TWITCH_CLIENT_SECRET || !this.env.TWITCH_EVENTSUB_SECRET) return no('Twitch is not set up on this room server yet.');
    const at = this.at ?? (await this.ctx.storage.get<{ code: string; origin: string }>('at')) ?? null;
    if (!at) return no('This room does not know its own address yet.');
    const word = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await this.ctx.storage.put('twitch:word', { word, until: Date.now() + STATE_MS });
    const url = new URL(`${this.twitchAt().id}/oauth2/authorize`);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: this.env.TWITCH_CLIENT_ID,
      redirect_uri: `${at.origin}${CALLBACK}`,
      scope: SCOPES.join(' '),
      state: `${at.code}.${word}`,
      // Asked every time, so that who is agreeing sees what to.
      force_verify: 'true',
    }).toString();
    return { type: 'twitch-url', url: url.href, why: '' };
  }

  /** The word was brought back with a refusal: it is spent. */
  async twitchForget(word: string): Promise<void> {
    const kept = await this.ctx.storage.get<{ word: string }>('twitch:word');
    if (kept?.word === word) await this.ctx.storage.delete('twitch:word');
  }

  /**
   * The channel's owner is back from Twitch having agreed, with our word and a code. The code is
   * traded for proof of who they are, and Twitch is asked to send their channel's chat here.
   * Their own token is used for that one question and not kept.
   */
  async twitchConnect(code: string, word: string): Promise<{ ok: boolean; say: string }> {
    const no = (say: string): { ok: boolean; say: string } => ({ ok: false, say });
    const kept = await this.ctx.storage.get<{ word: string; until: number }>('twitch:word');
    // Not our word: nothing is done, and the word the host is waiting on is left alone.
    if (!kept || kept.word !== word) return no('This was not asked for from a Deck, or was asked for before. Start again from the Deck.');
    // Ours, and good once: whatever comes of this, it is spent.
    await this.ctx.storage.delete('twitch:word');
    if (Date.now() > kept.until) return no('This was asked for too long ago. Start again from the Deck.');
    const at = this.at ?? (await this.ctx.storage.get<{ code: string; origin: string }>('at')) ?? null;
    const secret = this.env.TWITCH_EVENTSUB_SECRET;
    if (!at || !this.env.TWITCH_CLIENT_ID || !this.env.TWITCH_CLIENT_SECRET || !secret) return no('Twitch is not set up on this room server yet.');
    const twitch = this.twitchAt();

    const traded = await fetch(`${twitch.id}/oauth2/token`, {
      method: 'POST',
      body: new URLSearchParams({ client_id: this.env.TWITCH_CLIENT_ID, client_secret: this.env.TWITCH_CLIENT_SECRET, code, grant_type: 'authorization_code', redirect_uri: `${at.origin}${CALLBACK}` }),
    });
    if (!traded.ok) return no('Twitch did not accept that. Start again from the Deck.');
    const theirs = ((await traded.json()) as { access_token?: unknown }).access_token;
    if (typeof theirs !== 'string') return no('Twitch did not say who agreed. Start again from the Deck.');
    const asked = await fetch(`${twitch.id}/oauth2/validate`, { headers: { Authorization: `OAuth ${theirs}` } });
    if (!asked.ok) return no('Twitch did not say who agreed. Start again from the Deck.');
    const who = (await asked.json()) as { user_id?: unknown; login?: unknown; scopes?: unknown; client_id?: unknown };
    if (typeof who.user_id !== 'string' || typeof who.login !== 'string' || who.client_id !== this.env.TWITCH_CLIENT_ID) return no('Twitch did not say who agreed. Start again from the Deck.');
    const agreed = Array.isArray(who.scopes) ? who.scopes : [];
    if (!SCOPES.every((scope) => agreed.includes(scope))) return no('Not everything that reading the chat needs was agreed to. Start again from the Deck.');

    // A room joined to some other channel leaves it first.
    const now = await this.joined();
    if (now !== null && now !== who.user_id) await this.twitchDisconnect();
    const app = await this.appToken();
    if (!app) return no('Twitch would not let the application in. Its secret on this room server may be wrong.');
    const subscribe = (): Promise<Response> =>
      fetch(`${twitch.api}/eventsub/subscriptions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${app}`, 'Client-Id': this.env.TWITCH_CLIENT_ID ?? '', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'channel.chat.message',
          version: '1',
          condition: { broadcaster_user_id: who.user_id, user_id: who.user_id },
          transport: { method: 'webhook', callback: `${at.origin}/twitch/${at.code}`, secret },
        }),
      });
    let made = await subscribe();
    if (made.status === 409) {
      // Twitch is already sending this channel's chat somewhere for us, to another room perhaps: here now, and not there.
      const there = ((await made.json()) as { id?: unknown }).id;
      if (typeof there === 'string') await fetch(`${twitch.api}/eventsub/subscriptions?id=${encodeURIComponent(there)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${app}`, 'Client-Id': this.env.TWITCH_CLIENT_ID } });
      made = await subscribe();
    }
    if (made.status !== 202) return no(`Twitch would not send the chat here (it answered ${made.status}).`);
    const sub = ((await made.json()) as { data?: { id?: unknown }[] }).data?.[0]?.id;
    this.login = who.login;
    await this.ctx.storage.put({ 'twitch:login': who.login, ...(typeof sub === 'string' ? { 'twitch:sub': sub } : {}) });
    // Twitch now checks that the address is ours, which is what joins the room to the channel.
    return { ok: true, say: `Twitch chat is connected: ${who.login}. You can close this tab and go back to the Deck.` };
  }

  /** The host asks to leave the channel: Twitch is asked to stop, and the room is back to its stand-in either way. */
  private async twitchDisconnect(): Promise<void> {
    const sub = await this.ctx.storage.get<string>('twitch:sub');
    if (sub && this.env.TWITCH_CLIENT_ID) {
      const app = await this.appToken();
      if (app) await fetch(`${this.twitchAt().api}/eventsub/subscriptions?id=${encodeURIComponent(sub)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${app}`, 'Client-Id': this.env.TWITCH_CLIENT_ID } });
    }
    const now = await this.joined();
    await this.ctx.storage.delete(['twitch:sub', 'twitch:login']);
    this.login = null;
    if (now !== null) await this.twitchLeave(now);
  }

  /**
   * Twitch has checked that our address is ours, for this channel's chat. A room that has no
   * channel is joined to it; one that has another is not.
   */
  async twitchJoin(broadcaster: string): Promise<boolean> {
    const now = await this.joined();
    if (now !== null) return now === broadcaster;
    this.twitch = broadcaster;
    await this.ctx.storage.put('twitch', broadcaster);
    const channel = await this.channel();
    await this.settle(channel, [{ type: 'source', twitch: true }, ...channel.newChat(Date.now())], true);
    return true;
  }

  /** Twitch will send this channel's chat no more: the room is back to its stand-in. */
  async twitchLeave(broadcaster: string): Promise<void> {
    if ((await this.joined()) !== broadcaster) return;
    this.twitch = null;
    this.login = null;
    await this.ctx.storage.delete(['twitch', 'twitch:login', 'twitch:sub']);
    const channel = await this.channel();
    await this.settle(channel, [{ type: 'source', twitch: false }, ...channel.newChat(Date.now())], true);
  }

  /** A command said in the channel's chat, as Twitch sent it. */
  async twitchChat(id: string, broadcaster: string, line: ChatLine): Promise<void> {
    if ((await this.joined()) !== broadcaster || this.had.includes(id)) return;
    this.had.push(id);
    if (this.had.length > HOOK_REMEMBERED) this.had.shift();
    const channel = await this.channel();
    await this.settle(channel, channel.chat([line], Date.now()), false);
  }

  /** The clock has come round: a lobby closes, or a result has stood long enough. */
  async alarm(): Promise<void> {
    const channel = await this.channel();
    await this.settle(channel, channel.tick(Date.now()), false);
  }

  /** Set the Stage's key. A Stage in on the old one is put out. */
  private async stageKey(key: string): Promise<void> {
    const next = await hash(key);
    if ((await this.ctx.storage.get<string>('stage')) === next) return;
    await this.ctx.storage.put('stage', next);
    for (const stage of this.ctx.getWebSockets('stage')) stage.close(4002, 'the Stage has a new key');
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    const seat = ws.deserializeAttachment() as Seat;
    const now = Date.now();
    if (now - seat.since > 1000) {
      seat.since = now;
      seat.said = 0;
    }
    seat.said++;
    if (typeof data !== 'string' || data.length > LONGEST || seat.said > MOST_A_SECOND) {
      ws.close(1008, 'too much');
      return;
    }
    let said: { type?: unknown };
    try {
      said = JSON.parse(data) as { type?: unknown };
    } catch {
      ws.close(1008, 'not a message');
      return;
    }
    if (typeof said !== 'object' || said === null) {
      ws.close(1008, 'not a message');
      return;
    }

    if (!seat.seated) {
      const first = said as Partial<KeyMessage>;
      if (first.type !== 'key' || typeof first.key !== 'string' || !KEY.test(first.key)) {
        ws.close(1008, 'a key first');
        return;
      }
      const given = await hash(first.key);
      if (seat.role === 'deck') {
        const host = await this.ctx.storage.get<string>('host');
        // Nobody has this room yet: it is this Deck's.
        if (host === undefined) await this.ctx.storage.put('host', given);
        else if (host !== given) {
          ws.close(4003, 'this room has another host');
          return;
        }
        if (typeof first.stage === 'string' && KEY.test(first.stage)) await this.stageKey(first.stage);
      } else {
        if ((await this.ctx.storage.get<string>('stage')) !== given) {
          ws.close(4003, 'not the key of this room');
          return;
        }
        // One Stage a room: the newest has it.
        for (const other of this.ctx.getWebSockets('stage')) if (other !== ws) other.close(4001, 'another Stage has the room');
      }
      seat.seated = true;
      ws.serializeAttachment(seat);
      this.send(ws, { type: 'seated', role: seat.role });
      const channel = await this.channel();
      // A Stage is told where things are and where its chat comes from; a Deck is shown.
      const real = (await this.joined()) !== null;
      if (seat.role === 'stage') await this.settle(channel, [{ type: 'source', twitch: real }, ...channel.stageArrived(now)], true);
      else this.send(ws, { ...channel.state(now), chat: real ? 'twitch' : 'stand-in', twitch: this.login });
      return;
    }
    ws.serializeAttachment(seat);

    const channel = await this.channel();
    if (seat.role === 'deck' && said.type === 'twitch') {
      // The host asks to join a Twitch channel's chat, or to leave it.
      if ((said as { connect?: unknown }).connect === false) await this.twitchDisconnect();
      else this.send(ws, await this.twitchAsk());
      await this.settle(channel, [], true);
    } else if (seat.role === 'deck') {
      await this.settle(channel, channel.deck(said as DeckMessage, now), true);
    } else if (said.type === 'chat') {
      const lines = (said as Partial<ChatMessage>).lines;
      // The stand-in, sent by the Stage. With a real chat it is not read.
      if (Array.isArray(lines) && (await this.joined()) === null) await this.settle(channel, channel.chat(lines, now), false);
    } else if (said.type === 'report') {
      const report = said as StageReport;
      if (typeof report.round === 'number' && typeof report.course === 'string' && Array.isArray(report.podium) && typeof report.health === 'object' && report.health !== null) {
        await this.settle(channel, channel.stageReport({ ...report, course: report.course.slice(0, 200), podium: report.podium.slice(0, 3).filter((m) => Number.isInteger(m)) }, now), true);
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    const seat = ws.deserializeAttachment() as Seat | null;
    // Answering a close is not needed on a new enough runtime and does no harm on any.
    try {
      ws.close(code, reason);
    } catch {
      // Already closed.
    }
    // The last Stage gone: a Deck is shown that there is none.
    if (seat?.role === 'stage' && seat.seated && this.seated('stage').filter((other) => other !== ws).length === 0) {
      const channel = await this.channel();
      channel.stageLeft();
      await this.settle(channel, [], true);
    }
  }
}
