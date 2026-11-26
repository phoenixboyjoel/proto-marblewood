import { roomChannel, type Wire } from './core/room.ts';

/**
 * How a Deck and a Stage reach the channel. With a room server (edge/src/room.ts) the channel
 * is there, and they each hold a WebSocket to it and can be anywhere; without one the channel is
 * in the Stage's page, and a Deck reaches it over a BroadcastChannel and has to be in the same
 * browser. A built site uses the deployed room, whose address is below; the dev
 * server uses none unless `?server=ws://localhost:8787` in a page's address names one, to try
 * a room without building.
 */
type Said = Wire;

export type LinkStatus =
  /** No server: the same browser only. */
  | 'local'
  | 'connecting'
  | 'open'
  /** Turned away, and trying again would be turned away again: the wrong key, or a room that is somebody else's. */
  | 'refused'
  /** A Stage put out by a newer Stage on the same room. */
  | 'taken';

export interface Link {
  send(msg: Said): void;
  onmessage: ((msg: Said) => void) | null;
  status(): LinkStatus;
}

/**
 * Where the channel's room is deployed (`npm run room:deploy`). Not a secret: it is in every
 * built page. A build made with VITE_ROOM_URL set uses that one instead.
 */
const DEPLOYED = 'wss://marblewood-room.barnyard-baash-signal.workers.dev';
/**
 * The room server's address, or null when there is none. A built site uses the deployed room.
 * The dev server uses none, so that it needs no network, unless its address names one.
 */
export const ROOM_SERVER: string | null = import.meta.env.DEV ? new URLSearchParams(location.search).get('server') || null : (import.meta.env.VITE_ROOM_URL as string | undefined) || DEPLOYED;

/** A key nobody could guess, in letters and digits. */
export function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Join a room. `key` is the host's key for a Deck and the Stage's key for a Stage; a Deck gives
 * the Stage's key as `stage`, which sets it. Without a server the keys are not used.
 */
export function link(room: string, role: 'stage' | 'deck', key: string, stage?: string): Link {
  if (!ROOM_SERVER) {
    const channel = new BroadcastChannel(roomChannel(room));
    const local: Link = { send: (msg) => channel.postMessage(msg), onmessage: null, status: () => 'local' };
    channel.onmessage = (event: MessageEvent<Said>) => local.onmessage?.(event.data);
    return local;
  }

  const address = `${ROOM_SERVER.replace(/\/$/, '')}/room/${room}/${role}`;
  let socket: WebSocket | null = null;
  let status: LinkStatus = 'connecting';
  let tries = 0;
  /** Said before the room let us in: sent once it has. Only the newest few are worth keeping. */
  const held: Said[] = [];
  const self: Link = {
    send: (msg) => {
      if (status === 'open' && socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
      else if (status === 'connecting') {
        held.push(msg);
        if (held.length > 8) held.shift();
      }
    },
    onmessage: null,
    status: () => status,
  };
  const connect = (): void => {
    status = 'connecting';
    const ws = new WebSocket(address);
    socket = ws;
    // The key is the first thing said, and is in no address.
    ws.onopen = () => ws.send(JSON.stringify(stage ? { type: 'key', key, stage } : { type: 'key', key }));
    ws.onmessage = (event: MessageEvent<string>) => {
      if (event.data === 'pong') return;
      let msg: Said | { type: 'seated' };
      try {
        msg = JSON.parse(event.data) as Said | { type: 'seated' };
      } catch {
        return;
      }
      if (msg.type === 'seated') {
        status = 'open';
        tries = 0;
        for (const waiting of held.splice(0)) ws.send(JSON.stringify(waiting));
        return;
      }
      self.onmessage?.(msg);
    };
    ws.onclose = (event) => {
      if (socket !== ws) return;
      if (event.code === 4003) status = 'refused';
      else if (event.code === 4001) status = 'taken';
      if (status === 'refused' || status === 'taken') return;
      // Dropped: back in a moment, a little later each time and never all at once.
      status = 'connecting';
      tries++;
      setTimeout(connect, Math.min(15000, 500 * 2 ** Math.min(tries, 5)) * (0.6 + Math.random() * 0.8));
    };
  };
  connect();
  // Kept open without waking the room: it answers "ping" in its sleep.
  setInterval(() => {
    if (socket?.readyState === WebSocket.OPEN) socket.send('ping');
  }, 25000);
  return self;
}
