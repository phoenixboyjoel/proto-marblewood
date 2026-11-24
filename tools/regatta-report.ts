/**
 * The Regatta: how long does a step take with a fleet of boats, and is it a race? `npm run regatta`.
 *   --boats N     default 200
 *   --seeds N     runs, default 5
 *   --cap S       give up after this many simulated seconds, default 240
 *   --hull KIND   box (default) or pointed
 *   --calm        the wind never swings
 * Prints, per run: when boats got home, how often the wind swung and boats went about, how far
 * the finishing order is from the starting rows and from each boat's luck, and the step time.
 * Writes docs/spikes/regatta-latest.json.
 */
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { Regatta, regattaLake } from '../src/core/regatta.ts';
import { TUNING } from '../src/core/tuning.ts';
import { loadRapier } from '../src/core/world.ts';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const boats = Number(arg('boats', '200'));
const seeds = Number(arg('seeds', '5'));
const cap = Number(arg('cap', '240'));
const hull = arg('hull', 'box') === 'pointed' ? 'pointed' : 'box';
const calm = process.argv.includes('--calm');
const HZ = TUNING.simHz;
const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Spearman rank correlation of two orderings of the same boats. 1 means identical order. */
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
const track = regattaLake();
console.log(`regatta: ${boats} boats, ${hull} hulls, lake ${2 * TUNING.lakeHalf} by ${TUNING.lakeLength}, ${track.pegs.length} buoys${calm ? ', steady wind' : ''}`);

const rows: Record<string, number | string | null>[] = [];
for (let run = 0; run < seeds; run++) {
  const race = new Regatta(R, track, { count: boats, seed: `regatta-${run}`, hull, swings: !calm });
  const times: number[] = [];
  let leader = -1;
  let leadChanges = 0;
  for (let t = 0; t < cap * HZ && race.finishOrder.length < boats; t++) {
    const t0 = performance.now();
    race.step();
    times.push(performance.now() - t0);
    if (t % 6 !== 0 || race.finishOrder.length > 0) continue;
    const front = race.standings()[0];
    if (front !== leader) {
      if (leader >= 0) leadChanges++;
      leader = front;
    }
  }
  const sorted = times.slice().sort((a, b) => a - b);
  const home = race.finishOrder.map((i) => race.finishedTick[i] / HZ);
  const order = race.standings();
  const start = Array.from({ length: boats }, (_, i) => i);
  rows.push({
    seed: `regatta-${run}`,
    home: home.length,
    first: home.length ? r1(home[0]) : null,
    ninety: home.length >= Math.ceil(boats * 0.9) ? r1(home[Math.ceil(boats * 0.9) - 1]) : null,
    last: home.length === boats ? r1(home[home.length - 1]) : null,
    swings: race.swings.length,
    tacks: race.tacks,
    // Times a boat that had stopped bore away to get going again.
    escapes: race.escapes,
    leadChanges,
    // 1 means boats finished in the order of their starting rows.
    startToFinish: r2(rankCorrelation(start, order)),
    // 1 means the boats with the luckiest sails finished first: the race was decided before it began.
    luckToFinish: r2(rankCorrelation(start.slice().sort((a, b) => race.trim[b] - race.trim[a]), order)),
    stepP50: r2(sorted[Math.floor(sorted.length * 0.5)]),
    stepP99: r2(sorted[Math.floor(sorted.length * 0.99)]),
    stepMax: r2(sorted[sorted.length - 1]),
    overHalfFrame: times.filter((x) => x > 500 / HZ).length,
  });
  race.free();
}
console.table(rows);
writeFileSync(
  new URL(`../docs/spikes/regatta-latest${boats === 200 && hull === 'box' && !calm ? '' : '-trial'}.json`, import.meta.url),
  JSON.stringify({ when: new Date().toISOString(), boats, hull, calm, rows }, null, 2),
);
