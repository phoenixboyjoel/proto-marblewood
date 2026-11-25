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
 * name and a look for as long as the page is open, and no line of chat.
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
  | { type: 'ping'; index: number; entrant: Entrant };

export class Lobby {
  readonly cap: number;
  /** The race the lobby is open for, or the one being run: a marble's number is its place here. */
  readonly entrants: Entrant[] = [];
  /** Joined too late for it: first into the next. */
  readonly waiting: Entrant[] = [];
  /** A race is being run, or for any other reason the lobby is not open: whoever asks to play is for the next. */
  racing = false;
  private readonly looks = new Map<string, MarbleLook>();
  /** Viewers the host took out. Nothing they say is acted on again. */
  private readonly out = new Set<string>();

  constructor(cap: number) {
    this.cap = cap;
  }

  /** The look a viewer's marble has: the one they chose, or the one their login deals them. */
  lookOf(user: string): MarbleLook {
    let look = this.looks.get(user);
    if (!look) {
      look = randomLook(new PRNG(`look-${user}`));
      this.looks.set(user, look);
    }
    return look;
  }

  /** Take a line of chat. Null if it asked for nothing, or for nothing that can be done now. */
  line(line: ChatLine): LobbyEvent | null {
    const said = parse(line.text);
    const name = cleanName(line.name) || cleanName(line.user);
    if (!said || !line.user || !name || this.out.has(line.user)) return null;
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
    const look = lookWith(this.lookOf(line.user), said.colour, said.pattern);
    this.looks.set(line.user, look);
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
