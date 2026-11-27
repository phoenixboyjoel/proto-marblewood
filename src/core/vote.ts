import type { EventName } from './events.ts';
import { TUNING } from './tuning.ts';

/**
 * A vote: the crowd chooses between a few crowd events, one vote a viewer, and the one with the
 * most is called. And the hype meter: every different viewer who does something in a race fills
 * it, and full, it calls an event of its own.
 *
 * Both are the channel's (channel.ts), which is where chat is heard. Neither is written down: a
 * vote lasts seconds, and a room that goes to sleep in the middle of a race runs the race again
 * from its start anyway. Writing one down would be a write for every line of chat.
 *
 * A viewer sees the Stage seconds late. So a vote has two ends: when its clock on the Stage reads
 * nothing (`shuts`), and, voteLateSeconds after, when votes stop being counted (`closes`). What a
 * viewer sends as they watch the clock run out still lands.
 */

/** A vote as a Stage and a Deck are shown it. */
export interface VoteShown {
  choices: EventName[];
  /** Votes for each choice, in the order of `choices`. */
  counts: number[];
  /** Seconds until the clock reads nothing. 0 once it has. */
  left: number;
  /** Seconds after that for which votes are still counted. */
  late: number;
}

export class Vote {
  readonly choices: EventName[];
  /** When the clock on the Stage reads nothing, and when votes stop being counted. */
  readonly shuts: number;
  readonly closes: number;
  /** What each viewer voted for, as a place in `choices`. A later vote takes the place of an earlier one. */
  private readonly by = new Map<string, number>();

  constructor(choices: EventName[], now: number) {
    this.choices = choices;
    this.shuts = now + TUNING.voteSeconds * 1000;
    this.closes = this.shuts + TUNING.voteLateSeconds * 1000;
  }

  /** A viewer votes for a choice, counted from 1 as it is on the board. Says whether the count changed. */
  cast(user: string, choice: number): boolean {
    const at = choice - 1;
    if (!Number.isInteger(at) || at < 0 || at >= this.choices.length || this.by.get(user) === at) return false;
    this.by.set(user, at);
    return true;
  }

  counts(): number[] {
    const counts = this.choices.map(() => 0);
    for (const at of this.by.values()) counts[at]++;
    return counts;
  }

  /**
   * The choices with a vote, most voted first. `chance` is a number from 0 up to 1 for each pair
   * that is level: which of two level choices comes first is luck.
   */
  ranked(chance: () => number): EventName[] {
    const counts = this.counts();
    return this.choices
      .map((name, at) => ({ name, votes: counts[at], luck: chance() }))
      .filter((c) => c.votes > 0)
      .sort((a, b) => b.votes - a.votes || a.luck - b.luck)
      .map((c) => c.name);
  }

  shown(now: number): VoteShown {
    return { choices: this.choices, counts: this.counts(), left: Math.max(0, (this.shuts - now) / 1000), late: Math.max(0, (this.closes - Math.max(now, this.shuts)) / 1000) };
  }
}

/** The hype meter as a Stage and a Deck are shown it. */
export interface HypeShown {
  count: number;
  need: number;
  /** It filled, and has called its event: it does not fill again this race. */
  fired: boolean;
}

/**
 * The hype meter of one race. A viewer counts once, however much they say, and it fires once: or
 * a handful of people could fill it over and over by saying one thing again and again.
 */
export class Hype {
  private readonly who = new Set<string>();
  readonly need: number;
  fired = false;

  /** `field` is how many marbles are in the race: the meter is full at a share of that. */
  constructor(field: number) {
    this.need = Math.max(TUNING.hypeLeast, Math.ceil(field * TUNING.hypeShare));
  }

  /** A viewer did something. Says whether the meter moved. */
  add(user: string): boolean {
    if (this.fired || this.who.has(user) || this.who.size >= this.need) return false;
    this.who.add(user);
    return true;
  }

  get full(): boolean {
    return this.who.size >= this.need;
  }

  shown(): HypeShown {
    return { count: this.who.size, need: this.need, fired: this.fired };
  }
}
