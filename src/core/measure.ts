import type { Track } from './track.ts';
import { TUNING } from './tuning.ts';
import { Race } from './world.ts';

/**
 * One race, measured: the numbers a course is held to. It is what the editor's Measure runs, in
 * a worker, and it follows `npm run race` (tools/race-report.ts) measure for measure: the same
 * seeds give the same numbers, apart from step times. The race report does more (cards, events,
 * wood, the census) and keeps its own loop; a change to how one of these is worked out is made in
 * both.
 */

/** Spearman rank correlation of two orderings of the same items. 1 means identical order. */
export function rankCorrelation(a: number[], b: number[]): number {
  const n = a.length;
  const rankB = new Map(b.map((id, i) => [id, i] as const));
  let sum = 0;
  a.forEach((id, i) => {
    const d = i - (rankB.get(id) ?? 0);
    sum += d * d;
  });
  return 1 - (6 * sum) / (n * (n * n - 1));
}

/** What the order of passing one mark says about the race. Null where the mark says nothing. */
export interface MarkMeasure {
  mark: string;
  at: number;
  /** How close the order past the mark is to the finishing order: 1 is already decided. */
  settled: number;
  /** How much of the order survived the piece before the mark: 1 means it mixed nothing. Null at the first mark. */
  kept: number | null;
  /** Of the first ten past the mark, how many finish in the first ten. */
  frontTen: number;
  /** The winner's place at the mark. */
  winnerWas: number;
}

export interface RaceMeasure {
  seed: string;
  /** Seconds from the start to the first marble home, half the field, nine in ten, and all. Null if that many never got home. */
  first: number | null;
  half: number | null;
  ninety: number | null;
  all: number | null;
  unfinished: number;
  resets: number;
  /** Marbles whose last reset was a fall off the course. */
  fell: number;
  /** Marbles that took at least one skip. */
  skippers: number;
  /** How much of the start order the finish keeps: 1 is a queue, not a race. */
  gridToFinish: number;
  /** The same for the order when the leader was a quarter of the way round. */
  quarterToFinish: number | null;
  stepP50: number;
  stepP99: number;
  stepMax: number;
  /** Resets by the piece the marble was on and why, as "piece: reason". */
  resetsAt: Record<string, number>;
  /** Where the marbles that never got home were when the race was called off, by piece. */
  stuckAt: Record<string, number>;
  marks: MarkMeasure[];
}

const REASON: Record<string, string> = { kill: 'fell off', stuck: 'stalled', 'skip-off': 'skipped with skips off', 'skip-cap': 'skipped too far' };
const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;

export function measureRace(
  R: ConstructorParameters<typeof Race>[0],
  track: Track,
  o: { count: number; seed: string; /** Give up after this many simulated seconds. */ cap: number; onProgress?: (seconds: number, home: number) => void },
): RaceMeasure {
  const HZ = TUNING.simHz;
  const marbles = o.count;
  const race = new Race(R, track, { count: marbles, seed: o.seed });
  const sections = Object.entries(track.marks).sort((a, b) => a[1] - b[1]);
  const pieceAt = (remaining: number): string => {
    const done = track.length - remaining;
    let name = sections[0]?.[0] ?? 'course';
    for (const [mark, at] of sections) if (done >= at - 1e-6) name = mark;
    return name;
  };
  // Grid order: the order marbles were placed in, front row first.
  const grid = Array.from({ length: marbles }, (_, i) => i);
  const times: number[] = [];
  let quarter: number[] | null = null;
  // The tick each marble first got past each mark.
  const passed = sections.map(() => new Array<number>(marbles).fill(Infinity));
  const before = new Array<number>(marbles).fill(track.length);
  const resetsSeen = new Array<number>(marbles).fill(0);
  const resetsAt: Record<string, number> = {};

  for (let t = 0; t < o.cap * HZ && race.finishOrder.length < marbles; t++) {
    const t0 = performance.now();
    race.step();
    times.push(performance.now() - t0);
    for (let i = 0; i < marbles; i++) {
      const st = race.states[i];
      if (st.resets > resetsSeen[i]) {
        resetsSeen[i] = st.resets;
        // Where it was the tick before: by now it is back at its checkpoint.
        const key = `${pieceAt(before[i])}: ${REASON[st.lastReset ?? ''] ?? 'reset'}`;
        resetsAt[key] = (resetsAt[key] ?? 0) + 1;
      }
      before[i] = st.remaining;
      const done = track.length - st.remaining;
      for (let k = 0; k < sections.length && sections[k][1] <= done; k++) if (passed[k][i] === Infinity) passed[k][i] = t;
    }
    if (o.onProgress && t % (5 * HZ) === 0) o.onProgress(t / HZ, race.finishOrder.length);
    if (t % 6 !== 0) continue;
    const order = race.standings();
    const front = order.find((i) => race.states[i].finishedTick < 0);
    if (!quarter && front !== undefined && race.states[front].remaining < track.length * 0.75) quarter = order.slice();
  }

  const finishTicks = race.finishOrder.map((i) => race.states[i].finishedTick);
  const at = (share: number): number | null => {
    const n = Math.ceil(marbles * share);
    return finishTicks.length >= n ? r1(finishTicks[n - 1] / HZ) : null;
  };
  const sorted = times.slice().sort((a, b) => a - b);
  const finalOrder = race.standings();
  const passOrder = passed.map((ticks) => grid.slice().sort((a, b) => ticks[a] - ticks[b] || a - b));
  const podium = new Set(finalOrder.slice(0, 10));
  const marks: MarkMeasure[] = [];
  passOrder.forEach((order, k) => {
    // The start, which everyone passes at once, and the end, which nobody passes, say nothing.
    if (passed[k].every((tick) => tick === passed[k][0])) return;
    marks.push({
      mark: sections[k][0],
      at: r1(sections[k][1]),
      settled: rankCorrelation(order, finalOrder),
      kept: k > 0 ? rankCorrelation(passOrder[k - 1], order) : null,
      frontTen: order.slice(0, 10).filter((i) => podium.has(i)).length,
      winnerWas: order.indexOf(finalOrder[0]) + 1,
    });
  });
  const stuckAt: Record<string, number> = {};
  for (const st of race.states) {
    if (st.finishedTick >= 0) continue;
    const piece = pieceAt(st.remaining);
    stuckAt[piece] = (stuckAt[piece] ?? 0) + 1;
  }
  const measure: RaceMeasure = {
    seed: o.seed,
    first: at(1 / marbles),
    half: at(0.5),
    ninety: at(0.9),
    all: at(1),
    unfinished: marbles - race.finishOrder.length,
    resets: race.states.reduce((n, s) => n + s.resets, 0),
    fell: race.states.filter((s) => s.lastReset === 'kill').length,
    skippers: race.states.filter((s) => s.skips > 0).length,
    gridToFinish: r2(rankCorrelation(grid, finalOrder)),
    quarterToFinish: quarter ? r2(rankCorrelation(quarter, finalOrder)) : null,
    stepP50: r2(sorted[Math.floor(sorted.length * 0.5)]),
    stepP99: r2(sorted[Math.floor(sorted.length * 0.99)]),
    stepMax: r2(sorted[sorted.length - 1]),
    resetsAt,
    stuckAt,
    marks,
  };
  race.free();
  return measure;
}
