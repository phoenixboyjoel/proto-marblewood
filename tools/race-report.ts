/**
 * Does a full field actually race on a course? Run with `npm run race -- --marbles 300 --races 5`.
 *   --scenario NAME   default wide
 *   --marbles N       default 300
 *   --races N         seeds to run, default 5
 *   --cap S           give up after this many simulated seconds, default 180
 * Writes docs/spikes/race-latest.json.
 */
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { buildScenario, type ScenarioName } from '../src/core/scenarios.ts';
import { TUNING } from '../src/core/tuning.ts';
import { loadRapier, Race } from '../src/core/world.ts';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const scenario = arg('scenario', 'wide') as ScenarioName;
const marbles = Number(arg('marbles', '300'));
const races = Number(arg('races', '5'));
const cap = Number(arg('cap', '180'));
const HZ = TUNING.simHz;
const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Spearman rank correlation of two orderings of the same items. 1 means identical order. */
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

const R = await loadRapier('simd');
const track = buildScenario(scenario);
console.log(`${scenario}: ${r1(track.length)} units long, ${track.pegs.length} pegs, ${track.collider.indices.length / 3} triangles`);

const census = process.argv.includes('--census');
const sections = Object.entries(track.marks).sort((a, b) => a[1] - b[1]);

const rows = [];
for (let run = 0; run < races; run++) {
  const race = new Race(R, track, { count: marbles, seed: `report-${run}` });
  // Grid order: the order marbles were placed in, front row first.
  const grid = Array.from({ length: marbles }, (_, i) => i);
  const times: number[] = [];
  let leader = -1;
  let leadChanges = 0;
  let quarter: number[] | null = null;
  let atFirstFinish: number[] | null = null;
  let maxSpeed = 0;

  for (let t = 0; t < cap * HZ && race.finishOrder.length < marbles; t++) {
    const t0 = performance.now();
    race.step();
    times.push(performance.now() - t0);
    if (census && run === 0 && t % (10 * HZ) === 0) {
      // Where the field is, section by section, every ten seconds.
      const counts = sections.map(() => 0);
      for (const s of race.states) {
        if (s.finishedTick >= 0) continue;
        const done = track.length - s.remaining;
        let k = 0;
        while (k + 1 < sections.length && sections[k + 1][1] <= done) k++;
        counts[k]++;
      }
      console.log(`${String(t / HZ).padStart(4)}s  ${sections.map(([name], k) => `${name} ${counts[k]}`).join('  ')}  | finished ${race.finishOrder.length}`);
    }
    if (t % 6 !== 0) continue;
    const order = race.standings();
    const front = order.find((i) => race.states[i].finishedTick < 0);
    if (front !== undefined && front !== leader && race.finishOrder.length === 0) {
      if (leader >= 0) leadChanges++;
      leader = front;
    }
    if (front !== undefined) maxSpeed = Math.max(maxSpeed, Math.hypot(...race.velocity(front)));
    if (!quarter && front !== undefined && race.states[front].remaining < track.length * 0.75) quarter = order.slice();
    if (!atFirstFinish && race.finishOrder.length > 0) atFirstFinish = order.slice();
  }

  if (census && run === 0) {
    // Whoever never finished: where they are and what state they are in.
    race.states.forEach((s, i) => {
      if (s.finishedTick >= 0) return;
      const p = [0, 1, 2].map((k) => race.positions[i * 3 + k].toFixed(2)).join(', ');
      console.log(`  unfinished #${i} at (${p}) done ${(track.length - s.remaining).toFixed(1)} air ${s.airTicks} noGain ${s.noGainTicks} resets ${s.resets} hover ${s.hoverTicks}`);
    });
  }
  const finishTicks = race.finishOrder.map((i) => race.states[i].finishedTick);
  const at = (share: number): number | null => {
    const n = Math.ceil(marbles * share);
    return finishTicks.length >= n ? r1(finishTicks[n - 1] / HZ) : null;
  };
  const sorted = times.slice().sort((a, b) => a - b);
  const finalOrder = race.standings();
  const skippers = race.states.filter((s) => s.skips > 0).length;
  rows.push({
    seed: `report-${run}`,
    first: at(1 / marbles),
    half: at(0.5),
    ninety: at(0.9),
    all: at(1),
    unfinished: marbles - race.finishOrder.length,
    resets: race.states.reduce((n, s) => n + s.resets, 0),
    fell: race.states.filter((s) => s.lastReset === 'kill').length,
    skippers,
    fallSkippers: race.states.filter((s) => s.airSkips > 0).length,
    capped: race.states.filter((s) => s.lastReset === 'skip-cap').length,
    gate: race.gateOpenedAt.map((tick, g) => `${r1(tick / HZ)}s/${race.gateWaiting[g]}`).join(' '),
    nudges: race.nudgeCount,
    queueWaits: race.queueWaits,
    leadChanges,
    // 1 means the finishing order is the starting order: a queue, not a race.
    gridToFinish: r2(rankCorrelation(grid, finalOrder)),
    quarterToFinish: quarter ? r2(rankCorrelation(quarter, finalOrder)) : null,
    leaderTopSpeed: r1(maxSpeed),
    stepP50: r2(sorted[Math.floor(sorted.length * 0.5)]),
    stepP99: r2(sorted[Math.floor(sorted.length * 0.99)]),
    stepMax: r2(sorted[sorted.length - 1]),
    overHalfFrame: times.filter((x) => x > 500 / HZ).length,
  });
  race.free();
}

console.table(rows);
writeFileSync(new URL('../docs/spikes/race-latest.json', import.meta.url), JSON.stringify({ when: new Date().toISOString(), scenario, marbles, length: track.length, rows }, null, 2));
