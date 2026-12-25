import { TUNING } from './core/tuning.ts';

const C = TUNING.caller;

/** What the caller reads of a tick: a few of its fields, and nothing it works out for itself. */
export interface Heard {
  tick: number;
  leaders: number[];
  finished: number;
  /** For a regatta, the tacks made so far. */
  nudges: number;
  /** For a regatta, each whirlpool: 0 not yet, 1 holding, 2 let go. */
  whirls: number[];
  /** For a regatta, the mark the leader is sailing for. */
  nextMark: number;
  /** On a marble course, how far round the first marble still racing is, 0 to 1. */
  share?: number;
  /** For a regatta, how many times a boat has run aground. */
  groundings?: number;
  /** The crowd's event on the signboard, and whether it is acting yet. */
  event?: { name: string; running: boolean } | null;
}

/** A moment worth a sound or a line. */
export type Call =
  | { kind: 'lead'; who: number }
  | { kind: 'final' }
  | { kind: 'whirl'; holding: boolean }
  | { kind: 'aground'; boats: number }
  | { kind: 'tack'; boats: number }
  | { kind: 'event'; name: string; acting: boolean }
  | { kind: 'home'; place: number };

/**
 * Reads the race tick by tick for its moments, as a race caller would: a new leader once it has
 * held the lead `leadHoldSeconds` (the front of a field swaps back and forth, and a call for each
 * is noise), the leader turning for home, a whirlpool taking hold and letting go, boats aground,
 * the first three home. It decides nothing about the race and keeps nothing past it: what it
 * says is what the ticks said, at the moment they changed.
 */
export class Caller {
  /** The index of the finish among a sea course's marks, or -1 where there is none. */
  private readonly finishMark: number;
  private was: Heard | null = null;
  private leader = -1;
  private leaderSince = 0;
  private called = -1;
  private calledAt = -1e9;
  private finalCalled = false;
  private groundAt = -1e9;
  private groundSince = 0;

  constructor(finishMark: number) {
    this.finishMark = finishMark;
  }

  hear(tick: Heard, seconds: number): Call[] {
    const was = this.was;
    this.was = { ...tick, leaders: tick.leaders.slice(0, 1), whirls: tick.whirls.slice(), event: tick.event ? { ...tick.event } : null };
    const calls: Call[] = [];
    if (!was || tick.tick < was.tick) {
      this.leader = tick.leaders[0] ?? -1;
      this.called = this.leader;
      this.leaderSince = seconds;
      this.finalCalled = false;
      this.groundSince = tick.groundings ?? 0;
      return calls;
    }
    // The crowd's event: put up on the signboard, and again when it acts. The signboard says it.
    const ev = tick.event ?? null;
    const evWas = was.event ?? null;
    if (ev && (!evWas || evWas.name !== ev.name)) calls.push({ kind: 'event', name: ev.name, acting: ev.running });
    else if (ev && evWas && ev.running && !evWas.running) calls.push({ kind: 'event', name: ev.name, acting: true });
    if (tick.nudges > was.nudges && this.finishMark >= 0) calls.push({ kind: 'tack', boats: tick.nudges - was.nudges });
    tick.whirls.forEach((state, k) => {
      if (state !== (was.whirls[k] ?? 0) && state > 0) calls.push({ kind: 'whirl', holding: state === 1 });
    });
    for (let place = was.finished + 1; place <= Math.min(3, tick.finished); place++) calls.push({ kind: 'home', place });
    if (tick.finished > 0) return calls;
    // Boats aground, gathered over a few seconds so a queue running onto a bar is one call.
    const grounded = tick.groundings ?? 0;
    if (grounded > this.groundSince && seconds - this.groundAt >= C.groundGapSeconds) {
      calls.push({ kind: 'aground', boats: grounded - this.groundSince });
      this.groundSince = grounded;
      this.groundAt = seconds;
    }
    // At sea the final leg is the leg to the finish; on a marble course, the last stretch of it.
    const final = this.finishMark > 0 ? tick.nextMark === this.finishMark : this.finishMark < 0 && (tick.share ?? 0) >= C.finalShare;
    if (!this.finalCalled && final) {
      this.finalCalled = true;
      calls.push({ kind: 'final' });
    }
    const first = tick.leaders[0] ?? -1;
    if (first !== this.leader) {
      this.leader = first;
      this.leaderSince = seconds;
    }
    if (this.leader >= 0 && this.leader !== this.called && seconds - this.leaderSince >= C.leadHoldSeconds && seconds - this.calledAt >= C.leadGapSeconds && seconds > C.quietStartSeconds) {
      this.called = this.leader;
      this.calledAt = seconds;
      calls.push({ kind: 'lead', who: this.leader });
    }
    return calls;
  }
}
