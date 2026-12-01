import { PRNG } from './rng.ts';
import type { Track } from './track.ts';
import { TUNING } from './tuning.ts';
import { Race, type Rapier } from './world.ts';

/**
 * Formats: ways of making a session out of races. Each runs one or more races and says who is
 * who in the race on the track now, so the same page can show any of them.
 *
 * An entrant is a viewer's marble, numbered across the whole session. A marble is a body in one
 * race, numbered from the front of the start pad.
 */
export interface Format {
  /** The race on the track now. It is replaced between rounds. */
  race: Race;
  /** Which entrant each marble in that race is. */
  entrants: number[];
  /** A working label for the round, for the readout. What a viewer reads is TODO(joel). */
  label: string;
  /** Counts up each time `race` is replaced. */
  round: number;
  over: boolean;
  /** Once a tick. */
  step(): void;
  /** Entrants, best first, as things stand now. */
  standings(): number[];
  /** Who stands on the podium when it is over: one entrant for each of the first three places. */
  podium(): number[];
  /** The marbles worth watching now, for the camera. */
  leaders(): number[];
}

function shuffled<T>(items: T[], rng: PRNG): T[] {
  const out = items.slice();
  for (let k = out.length - 1; k > 0; k--) {
    const j = Math.floor(rng.next() * (k + 1));
    [out[k], out[j]] = [out[j], out[k]];
  }
  return out;
}

/**
 * Heats into a final. More entrants than a race holds are dealt into heats; the first so many
 * home in each go through to one final. It is how a channel with 600 viewers fits 300 places.
 */
export class Heats implements Format {
  race: Race;
  entrants: number[];
  label: string;
  round = 0;
  over = false;
  /** Each finished round: its label, how long it ran, and its entrants in finishing order. */
  readonly results: { label: string; seconds: number; order: number[] }[] = [];
  readonly heats: number[][];
  /** How many go through from each heat. */
  readonly through: number;

  private pause = 0;
  private readonly R: Rapier;
  private readonly track: Track;
  private readonly seed: string;
  private readonly rng: PRNG;
  private readonly size: number;

  constructor(R: Rapier, track: Track, options: { entrants: number; heat: number; seed: string | number }) {
    this.R = R;
    this.track = track;
    this.seed = String(options.seed);
    this.size = options.heat;
    this.rng = new PRNG(`${this.seed}-heats`);
    const dealt = shuffled(
      Array.from({ length: options.entrants }, (_, k) => k),
      this.rng,
    );
    const count = Math.ceil(options.entrants / options.heat);
    this.heats = Array.from({ length: count }, (_, h) => dealt.slice(h * options.heat, (h + 1) * options.heat));
    this.through = Math.floor(options.heat / count);
    this.entrants = this.heats[0];
    this.label = count > 1 ? `heat 1 of ${count}` : 'final';
    this.race = new Race(R, track, { count: this.entrants.length, seed: `${this.seed}-round-0` });
  }

  step(): void {
    // A race that is over is still stepped, so its last marbles reach their seats and the stands
    // carry on. Its result was taken when it ended and nothing after that changes it.
    if (this.over) {
      this.race.step();
      return;
    }
    if (this.pause > 0) {
      this.race.step();
      if (--this.pause === 0) this.next();
      return;
    }
    this.race.step();
    if (!this.race.over()) return;
    this.results.push({ label: this.label, seconds: this.race.tick / TUNING.simHz, order: this.race.standings().map((m) => this.entrants[m]) });
    if (this.round >= this.heats.length || this.heats.length === 1) this.over = true;
    else this.pause = Math.round(TUNING.roundPauseSeconds * TUNING.simHz);
  }

  standings(): number[] {
    return this.race.standings().map((m) => this.entrants[m]);
  }

  podium(): number[] {
    return this.standings().slice(0, 3);
  }

  leaders(): number[] {
    return this.race
      .standings()
      .filter((m) => this.race.states[m].finishedTick < 0)
      .slice(0, 8);
  }

  private next(): void {
    this.round++;
    this.race.free();
    if (this.round < this.heats.length) {
      this.entrants = this.heats[this.round];
      this.label = `heat ${this.round + 1} of ${this.heats.length}`;
    } else {
      // The final. Its start places are dealt afresh, so winning a heat does not buy the front row.
      const qualified = this.results.flatMap((r) => r.order.slice(0, this.through));
      this.entrants = shuffled(qualified, this.rng).slice(0, this.size);
      this.label = 'final';
    }
    this.race = new Race(this.R, this.track, { count: this.entrants.length, seed: `${this.seed}-round-${this.round}` });
  }
}

/**
 * Funnel endurance. The field pours into a funnel whose swirl is running down, and the last
 * marble to drop through the hole has won. Slowest wins.
 */
export class Endurance implements Format {
  race: Race;
  entrants: number[];
  label = 'endurance';
  round = 0;
  over = false;
  /** The tick each marble dropped through, or -1 while it is still circling. */
  readonly dropped: number[];
  /** The tick each marble came onto the funnel, or -1. */
  readonly entered: number[];

  private readonly below: number;
  private readonly inside: number;

  constructor(R: Rapier, track: Track, options: { count: number; seed: string | number }) {
    this.entrants = Array.from({ length: options.count }, (_, k) => k);
    this.race = new Race(R, track, {
      count: options.count,
      seed: options.seed,
      endSeconds: null,
      capSeconds: TUNING.funnelCapSeconds,
      drainSeconds: TUNING.funnelDrainSeconds,
    });
    this.dropped = new Array<number>(options.count).fill(-1);
    this.entered = new Array<number>(options.count).fill(-1);
    // On the pan under the funnel, and on the funnel itself, by track left to run.
    this.below = track.length - (track.marks.pan ?? track.length);
    this.inside = track.length - (track.marks.bowl ?? 0) - 6;
  }

  step(): void {
    if (this.over) {
      // Still stepped, so the last marbles reach their seats. The result is already settled.
      this.race.step();
      return;
    }
    this.race.step();
    let circling = 0;
    this.race.states.forEach((st, i) => {
      if (this.entered[i] < 0 && st.sample >= 0 && st.remaining <= this.inside) this.entered[i] = this.race.tick;
      if (this.dropped[i] < 0 && (st.finishedTick >= 0 || (st.sample >= 0 && st.remaining <= this.below))) this.dropped[i] = this.race.tick;
      if (this.dropped[i] < 0) circling++;
    });
    if (circling === 0 || this.race.tick >= TUNING.funnelCapSeconds * TUNING.simHz) this.over = true;
  }

  /** Still circling first, then the latest to drop. Among those still circling, the one furthest from the hole leads. */
  standings(): number[] {
    const order = this.entrants.slice();
    const states = this.race.states;
    order.sort((a, b) => {
      const da = this.dropped[a];
      const db = this.dropped[b];
      if (da < 0 && db < 0) return states[b].remaining - states[a].remaining;
      if (da < 0) return -1;
      if (db < 0) return 1;
      return db - da;
    });
    return order;
  }

  podium(): number[] {
    return this.standings().slice(0, 3);
  }

  /** Those still circling; once nobody is, the last few to have dropped. */
  leaders(): number[] {
    return this.standings().slice(0, 8);
  }
}

/**
 * Relay. Teams of relayLegs marbles. The first of each team races; as it crosses the line its
 * team's next marble is let go from the start pad, and so on. A team has finished when its last
 * marble is home.
 */
export class Relay implements Format {
  race: Race;
  entrants: number[];
  label = 'relay';
  round = 0;
  over = false;
  /** The marbles of each team, in the order they run. */
  readonly teams: number[][];
  /** Teams in the order their last marble came home. */
  readonly teamOrder: number[] = [];
  /** For each team, the tick each of its marbles came home. */
  readonly splits: number[][];

  private readonly track: Track;

  constructor(R: Rapier, track: Track, options: { count: number; seed: string | number }) {
    this.track = track;
    const legs = TUNING.relayLegs;
    const teams = Math.floor(options.count / legs);
    const count = teams * legs;
    this.entrants = Array.from({ length: count }, (_, k) => k);
    this.race = new Race(R, track, { count, seed: options.seed, endSeconds: null, capSeconds: TUNING.relayCapSeconds });
    // Marbles are placed from the front of the pad back, so each leg is one block of the pad and
    // every first runner starts in the front rows. Within a leg, teams are dealt at random.
    const rng = new PRNG(`${options.seed}-relay`);
    this.teams = Array.from({ length: teams }, () => []);
    for (let leg = 0; leg < legs; leg++) {
      const order = shuffled(
        Array.from({ length: teams }, (_, t) => t),
        rng,
      );
      order.forEach((team, k) => this.teams[team].push(leg * teams + k));
    }
    this.splits = this.teams.map(() => []);
    for (const team of this.teams) for (const marble of team.slice(1)) this.race.hold(marble);
  }

  step(): void {
    if (this.over) {
      // Still stepped, so the last marbles reach their seats. The result is already settled.
      this.race.step();
      return;
    }
    this.race.step();
    this.teams.forEach((team, t) => {
      const leg = this.splits[t].length;
      if (leg >= team.length) return;
      const home = this.race.states[team[leg]].finishedTick;
      if (home < 0) return;
      this.splits[t].push(home);
      if (leg + 1 < team.length) this.race.release(team[leg + 1]);
      else this.teamOrder.push(t);
    });
    if (this.teamOrder.length === this.teams.length || this.race.over()) this.over = true;
  }

  /** How far a team has got: legs run, and how far down the track its marble out now is. */
  progress(team: number): number {
    const leg = this.splits[team].length;
    if (leg >= this.teams[team].length) return leg * this.track.length;
    return leg * this.track.length + (this.track.length - this.race.states[this.teams[team][leg]].remaining);
  }

  /** Teams, best first: those home in order, then by how far they have got. */
  teamStandings(): number[] {
    const out = [];
    for (let t = 0; t < this.teams.length; t++) if (!this.teamOrder.includes(t)) out.push(t);
    out.sort((a, b) => this.progress(b) - this.progress(a));
    return [...this.teamOrder, ...out];
  }

  standings(): number[] {
    return this.teamStandings().flatMap((t) => this.teams[t]);
  }

  /**
   * The first three teams, each by the marble that ran its last leg: the one that brought it
   * home. The first three of `standings` are three runners of the one winning team.
   */
  podium(): number[] {
    return this.teamStandings()
      .slice(0, 3)
      .map((t) => this.teams[t][this.teams[t].length - 1]);
  }

  /** The marble out now for each of the leading teams still racing. */
  leaders(): number[] {
    return this.teamStandings()
      .filter((t) => this.splits[t].length < this.teams[t].length)
      .slice(0, 8)
      .map((t) => this.teams[t][this.splits[t].length]);
  }
}
