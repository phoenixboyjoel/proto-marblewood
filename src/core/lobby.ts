import type { CardName } from './cards.ts';
import { cleanName, parse, type ChatLine } from './chat.ts';
import { lookWith, randomLook, type MarbleLook } from './looks.ts';
import { PRNG } from './rng.ts';

/**
 * Who is in the next race. A viewer joins with `!play`, one marble each, first come up to the
 * cap; whoever joins after the cap, or while a race is running, is in the race after. A marble's
 * look is the viewer's own from race to race: dealt from their login the first time, changed
 * with `!marble`, and fixed once the race they are in has begun. `!me` asks the Stage to point
 * their marble out.
 *
 * This is the part of the channel's room (docs/design.md) that a race needs. It keeps a login, a
 * name and a look, and no line of chat. It can be written down and read back (`snapshot`,
 * `restore`), which is how it outlives the room that holds it going to sleep.
 */
export interface Entrant {
  user: string;
  name: string;
  look: MarbleLook;
}

export type LobbyEvent =
  /** In the race the lobby is open for, as marble `index`. */
  | { type: 'joined'; index: number; entrant: Entrant }
  /** In the race after this one. */
  | { type: 'queued'; entrant: Entrant }
  /** Their look changed. `index` is their marble in the open lobby, or -1 when it is for their next race. */
  | { type: 'look'; index: number; user: string; look: MarbleLook }
  /** They asked to be pointed out, and are marble `index` in the race being run. */
  | { type: 'ping'; index: number; entrant: Entrant }
  /** They played a card, and are marble `index` in the race being run. Whether they still hold it is the race's to say. */
  | { type: 'card'; index: number; entrant: Entrant; card: CardName };

/** A lobby written down. */
export interface LobbySnapshot {
  cap: number;
  entrants: Entrant[];
  waiting: Entrant[];
  racing: boolean;
  chosen: [string, MarbleLook][];
  out: string[];
}

export class Lobby {
  /** The most marbles in one race. A Stage says what it can draw. */
  cap: number;
  /** The race the lobby is open for, or the one being run: a marble's number is its place here. */
  readonly entrants: Entrant[] = [];
  /** Joined too late for it: first into the next. */
  readonly waiting: Entrant[] = [];
  /** A race is being run, or for any other reason the lobby is not open: whoever asks to play is for the next. */
  racing = false;
  /** The looks viewers chose with `!marble`. One nobody chose is dealt from the login each time it is wanted, and not kept. */
  private readonly chosen = new Map<string, MarbleLook>();
  /** Viewers the host took out. Nothing they say is acted on again. */
  private readonly out = new Set<string>();

  constructor(cap: number) {
    this.cap = cap;
  }

  /** The look a viewer's marble has: the one they chose, or the one their login deals them. */
  lookOf(user: string): MarbleLook {
    return this.chosen.get(user) ?? randomLook(new PRNG(`look-${user}`));
  }

  snapshot(): LobbySnapshot {
    return { cap: this.cap, entrants: this.entrants, waiting: this.waiting, racing: this.racing, chosen: [...this.chosen], out: [...this.out] };
  }

  static restore(from: LobbySnapshot): Lobby {
    const lobby = new Lobby(from.cap);
    lobby.entrants.push(...from.entrants);
    lobby.waiting.push(...from.waiting);
    lobby.racing = from.racing;
    for (const [user, look] of from.chosen) lobby.chosen.set(user, look);
    for (const user of from.out) lobby.out.add(user);
    return lobby;
  }

  /** Whether the host took this viewer out. */
  isOut(user: string): boolean {
    return this.out.has(user);
  }

  /** Take a line of chat. Null if it asked for nothing, or for nothing that can be done now. */
  line(line: ChatLine): LobbyEvent | null {
    const said = parse(line.text);
    const name = cleanName(line.name) || cleanName(line.user);
    if (!said || !line.user || !name || this.out.has(line.user)) return null;
    // A vote and a cheer are the channel's, which has the vote and the meter: nothing of the lobby's.
    if (said.command === 'vote' || said.command === 'cheer') return null;
    const index = this.entrants.findIndex((e) => e.user === line.user);
    const queued = this.waiting.find((e) => e.user === line.user);
    if (said.command === 'play') {
      if (index >= 0 || queued) return null;
      const entrant: Entrant = { user: line.user, name, look: this.lookOf(line.user) };
      if (this.racing || this.entrants.length >= this.cap) {
        this.waiting.push(entrant);
        return { type: 'queued', entrant };
      }
      this.entrants.push(entrant);
      return { type: 'joined', index: this.entrants.length - 1, entrant };
    }
    if (said.command === 'me') return this.racing && index >= 0 ? { type: 'ping', index, entrant: this.entrants[index] } : null;
    if (said.command === 'card') return this.racing && index >= 0 ? { type: 'card', index, entrant: this.entrants[index], card: said.card } : null;
    const look = lookWith(this.lookOf(line.user), said.colour, said.pattern);
    this.chosen.set(line.user, look);
    if (queued) queued.look = look;
    // A marble in a race that has begun keeps the look it began with.
    if (index >= 0 && !this.racing) {
      this.entrants[index].look = look;
      return { type: 'look', index, user: line.user, look };
    }
    return { type: 'look', index: -1, user: line.user, look };
  }

  /**
   * Take a viewer out and keep them out. From an open lobby and from the next race they are
   * gone; a marble already racing races on, with no name on it.
   */
  kick(user: string): void {
    this.out.add(user);
    const waiting = this.waiting.findIndex((e) => e.user === user);
    if (waiting >= 0) this.waiting.splice(waiting, 1);
    const index = this.entrants.findIndex((e) => e.user === user);
    if (index < 0) return;
    if (this.racing) this.entrants[index].name = '';
    else this.entrants.splice(index, 1);
  }

  /** The race begins with whoever is in. */
  close(): Entrant[] {
    this.racing = true;
    return this.entrants;
  }

  /** The race is done: open for the next one, with whoever was waiting already in. */
  open(): void {
    this.racing = false;
    this.entrants.length = 0;
    this.entrants.push(...this.waiting.splice(0, this.cap));
  }
}
