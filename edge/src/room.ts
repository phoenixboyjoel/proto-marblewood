import { DurableObject } from 'cloudflare:workers';
import { Channel, type ChannelSnapshot } from '../../src/core/channel.ts';
import type { ChatMessage, DeckMessage, StageReport, ToStage } from '../../src/core/room.ts';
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
 * is. For now the chat is the stand-in, and it is the Stage that sends it.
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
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

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // A socket kept open by "ping" does not wake the room.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request: Request): Promise<Response> {
    const role: Role = new URL(request.url).pathname.endsWith('/stage') ? 'stage' : 'deck';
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
      const state = JSON.stringify(channel.state(now));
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
      // A Stage is told where things are; a Deck is shown.
      if (seat.role === 'stage') await this.settle(channel, channel.stageArrived(now), true);
      else this.send(ws, channel.state(now));
      return;
    }
    ws.serializeAttachment(seat);

    const channel = await this.channel();
    if (seat.role === 'deck') {
      await this.settle(channel, channel.deck(said as DeckMessage, now), true);
    } else if (said.type === 'chat') {
      const lines = (said as Partial<ChatMessage>).lines;
      if (Array.isArray(lines)) await this.settle(channel, channel.chat(lines, now), false);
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
