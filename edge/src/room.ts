import { DurableObject } from 'cloudflare:workers';

/**
 * The channel's room, on Cloudflare: what a Deck and a Stage reach each other through when they
 * are not in the same browser, as a Stage in OBS never is. One Durable Object for each room code.
 *
 * As it stands it is a relay with two keys and a lease, and no more:
 *
 * - **The host's key.** The first Deck to come to a room gives a key, and the room is that
 *   Deck's from then on: a Deck with any other key is turned away.
 * - **The Stage's key.** The host's Deck sets it, and can set a new one, which puts the Stage
 *   out. It travels to the Stage in the fragment of its address, which a browser does not send
 *   to any server.
 * - **One Stage a room.** The newest has it; the one before is put out.
 *
 * What the two say to each other (src/core/room.ts) is passed across unread. The lobby still
 * lives on the Stage. Twitch login, roles and the chat's own way in are not here yet: this room
 * knows a key, and does not know who anybody is.
 *
 * A key is the first thing a socket says and is never in an address the server sees. What is
 * kept is its SHA-256, in the object's storage.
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
  /** Whether it has given the right key. Until it has, nothing it says is passed on. */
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
/** More in one second than this from one socket and it is put out. A Stage speaks about once a second. */
const MOST_A_SECOND = 20;
/** The longest message passed on, in characters: a full lobby of 300 names is about a tenth of it. */
const LONGEST = 400_000;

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

    if (!seat.seated) {
      let said: Partial<KeyMessage>;
      try {
        said = JSON.parse(data) as Partial<KeyMessage>;
      } catch {
        ws.close(1008, 'a key first');
        return;
      }
      if (said.type !== 'key' || typeof said.key !== 'string' || !KEY.test(said.key)) {
        ws.close(1008, 'a key first');
        return;
      }
      const given = await hash(said.key);
      if (seat.role === 'deck') {
        const host = await this.ctx.storage.get<string>('host');
        // Nobody has this room yet: it is this Deck's.
        if (host === undefined) await this.ctx.storage.put('host', given);
        else if (host !== given) {
          ws.close(4003, 'this room has another host');
          return;
        }
        if (typeof said.stage === 'string' && KEY.test(said.stage)) await this.stageKey(said.stage);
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
      ws.send(JSON.stringify({ type: 'seated', role: seat.role }));
      return;
    }
    ws.serializeAttachment(seat);

    // Across, unread: from a Deck to the Stage, from the Stage to every Deck.
    for (const other of this.seated(seat.role === 'deck' ? 'stage' : 'deck')) {
      try {
        other.send(data);
      } catch {
        // Closing. Its own close is on its way.
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    // Answering a close is not needed on a new enough runtime and does no harm on any.
    try {
      ws.close(code, reason);
    } catch {
      // Already closed.
    }
  }
}
