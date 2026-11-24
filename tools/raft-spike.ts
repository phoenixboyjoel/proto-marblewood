/**
 * The raft spike: do rafts get down a channel with rocks in it? `npm run rafts`.
 *   --rush        race the Raft Rush course instead, with race rules: 50 rafts of 6, a raft that
 *                 goes over spills its crew, a raft that stalls is carried on. Adds how long the
 *                 field takes and how far the finishing order is from the starting rows
 *   --catchup N   with --rush: how much faster the current runs for the rafts furthest behind,
 *                 default 0.5. 0 turns it off
 *   --rafts N     default 40
 *   --crew N      marbles a raft stands for, default 6 (they are drawn, not simulated)
 *   --seeds N     runs, default 5
 *   --cap S       give up after this many simulated seconds, default 120
 *   --rocks HOW   how the rapids are laid: none, wide (default), mid or tight. What changes is
 *                 the narrowest gap a raft must pass, against its own width and length
 *   --hull KIND   box (default) or round
 *   --friction N  how much hulls grip each other, the walls and the rocks, default 0.05.
 *                 0.3 is what jams
 *   --keel N      how many times harder the water resists a hull going sideways, default 4.
 *                 1 is no keel
 * Prints, per run: how many rafts got home and when, how many stopped for good, went over or
 * left the channel, and the step time. Writes docs/spikes/rafts-latest-HOW.json, with -trial on
 * the end when the hull, grip or keel is not the default.
 */
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { RaftRun, raftChannel, raftRushCourse } from '../src/core/rafts.ts';
import { TUNING } from '../src/core/tuning.ts';
import { loadRapier } from '../src/core/world.ts';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const rush = process.argv.includes('--rush');
const catchUp = Number(arg('catchup', String(TUNING.raftCatchUp)));
const rafts = Number(arg('rafts', rush ? '50' : '40'));
const crew = Number(arg('crew', String(TUNING.raftCrew)));
const seeds = Number(arg('seeds', '5'));
const cap = Number(arg('cap', '120'));
const rocks = arg('rocks', 'wide');
const hull = arg('hull', 'box') === 'round' ? 'round' : 'box';
const friction = Number(arg('friction', String(TUNING.raftFriction)));
const keel = Number(arg('keel', String(TUNING.raftKeel)));
const HZ = TUNING.simHz;
const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;

// Rows of rocks across a channel 5.2 wide, alternating. A raft is 1 wide, 1.6 long and 1.9 corner
// to corner. Wide leaves 2.35 either side of one rock, mid leaves 1.75, tight leaves 1.05.
const layouts: Record<string, number[][]> = {
  none: [[]],
  wide: [[0]],
  mid: [[-0.6], [0.6]],
  tight: [[-1.3, 1.3], [0]],
};
const rows = layouts[rocks] ?? layouts.wide;
const R = await loadRapier('simd');
const track = rush ? raftRushCourse() : raftChannel(rows);
const [hx, , hz] = TUNING.raftHalf;
const least = Math.min(
  ...rows.flatMap((row) => {
    const sorted = row.slice().sort((a, b) => a - b);
    const edges = [-2.6, ...sorted.flatMap((x) => [x - TUNING.raftRock, x + TUNING.raftRock]), 2.6];
    const gaps = [];
    for (let i = 0; i < edges.length; i += 2) gaps.push(edges[i + 1] - edges[i]);
    return gaps;
  }),
);
/** Spearman rank correlation of two orderings of the same rafts. 1 means identical order. */
function rankCorrelation(a: number[], b: number[]): number {
  const n = a.length;
  const rankB = new Map(b.map((id, i) => [id, i] as const));
  let sum = 0;
  a.forEach((id, i) => {
    const d = i - (rankB.get(id) ?? 0);
    sum += d * d;
  });
  return 1 - (6 * sum) / (n * (n * n - 1));
}
if (rush) console.log(`Raft Rush: ${rafts} rafts of ${crew}, course ${r1(track.length)} long, ${track.pegs.length} rocks`);
else console.log(
  `${hull} hull, grip ${friction}, keel ${keel}. rafts: ${rafts} of ${crew} (${rafts * crew} marbles), channel ${r1(track.length)} long and 5.2 wide, ${track.pegs.length} rocks, narrowest gap ${r2(least)}; a raft is ${2 * hx} by ${2 * hz}`,
);

const out: Record<string, number | string | null>[] = [];
for (let run = 0; run < seeds; run++) {
  const sim = new RaftRun(R, track, { count: rafts, seed: `rafts-${run}`, hull, friction, keel, rush, catchUp });
  const times: number[] = [];
  for (let t = 0; t < cap * HZ && sim.finishOrder.length + sim.lost < rafts; t++) {
    const t0 = performance.now();
    sim.step();
    times.push(performance.now() - t0);
  }
  const sorted = times.slice().sort((a, b) => a - b);
  const home = sim.finishOrder.map((i) => sim.finishedTick[i] / HZ);
  const stalls = sim.stalls();
  out.push({
    seed: `rafts-${run}`,
    home: sim.finishOrder.length,
    first: home.length ? r1(home[0]) : null,
    // When nine rafts in ten are home.
    ninety: home.length >= Math.ceil(rafts * 0.9) ? r1(home[Math.ceil(rafts * 0.9) - 1]) : null,
    last: home.length === rafts ? r1(home[home.length - 1]) : null,
    spills: sim.spills,
    portages: sim.portages,
    // 1 means rafts finished in the order of their starting rows: a queue, not a race.
    startToFinish: home.length === rafts ? r2(rankCorrelation(Array.from({ length: rafts }, (_, i) => i), sim.finishOrder)) : null,
    // Still on the water at the cap, having gone nowhere for at least the jam time.
    stuck: stalls.filter((s) => s >= TUNING.raftJamSeconds).length,
    // Every time any raft made no headway for the jam time, cleared or not.
    stalls: sim.jams.length,
    stalledAt: [...new Set(sim.jams.map((j) => Math.round(j.distance)))].sort((a, b) => a - b).join(' '),
    tips: sim.tips,
    lost: sim.lost,
    stepP50: r2(sorted[Math.floor(sorted.length * 0.5)]),
    stepP99: r2(sorted[Math.floor(sorted.length * 0.99)]),
    stepMax: r2(sorted[sorted.length - 1]),
  });
  sim.free();
}
console.table(out);
console.log(`marks: ${Object.entries(track.marks).map(([name, d]) => `${name} ${r1(d)}`).join(', ')}`);
writeFileSync(
  new URL(
    `../docs/spikes/rafts-latest-${rush ? 'rush' : rocks}${hull === 'box' && keel === TUNING.raftKeel && friction === TUNING.raftFriction && catchUp === TUNING.raftCatchUp ? '' : '-trial'}.json`,
    import.meta.url,
  ),
  JSON.stringify({ when: new Date().toISOString(), rafts, crew, rocks, hull, friction, keel, narrowestGap: least, length: track.length, rows: out }, null, 2),
);
