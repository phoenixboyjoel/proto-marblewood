/**
 * The Regatta: how long does a step take with a fleet of boats, and is it a race? `npm run regatta`.
 *   --boats N     default 200
 *   --seeds N     runs, default 5
 *   --cap S       give up after this many simulated seconds, default 240
 *   --hull KIND   box (default) or pointed
 *   --calm        the wind never swings
 *   --sea NAME    a course from src/core/sea-courses.ts, default lake (Step H's)
 * Prints, per run: when boats got home, how often the wind swung and boats went about, how far
 * the finishing order is from the starting rows and from each boat's luck, and the step time.
 * Lead changes are counted two ways: `leads`, every time the boat furthest along the course is a
 * different one (as `npm run race` counts them for marbles), and `held`, only where the new
 * leader stays in front for two seconds. Before 2026-12-18 the leader was the boat nearest its
 * next buoy, which two boats beating on opposite tacks swap every zigzag: 16 to 25 "lead
 * changes" a race on 200 boats were 3 to 6 held ones.
 * At the moments the leader is a quarter, half and three quarters of the way round, as
 * `npm run story` does for marbles: `order` how close the order then is to the finish, `hope`
 * the share of the back half then that finish in the front quarter (a quarter by luck alone).
 * `stuck` boats that gained nothing for ten seconds at some point.
 * Writes docs/spikes/regatta-latest.json.
 */
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { Regatta, regattaLake } from '../src/core/regatta.ts';
import { buildSea } from '../src/core/sea.ts';
import { SEA_COURSES, SEA_NAMES, type SeaCourseName } from '../src/core/sea-courses.ts';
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
const seaName = arg('sea', 'lake');
if (!SEA_NAMES.includes(seaName as SeaCourseName)) throw new Error(`no sea course ${seaName}: ${SEA_NAMES.join(', ')}`);
const sea = SEA_COURSES[seaName as SeaCourseName];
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
const track = regattaLake(sea);
for (const problem of buildSea(sea).problems) console.log(`RULE ${problem}`);
console.log(`regatta on ${seaName}: ${boats} boats, ${hull} hulls, lake ${2 * sea.half} by ${sea.length}, ${track.pegs.length} buoys and rocks${calm ? ', steady wind' : ''}`);

const rows: Record<string, number | string | null>[] = [];
for (let run = 0; run < seeds; run++) {
  const race = new Regatta(R, track, { count: boats, seed: `regatta-${run}`, hull, swings: !calm, sea });
  const times: number[] = [];
  let leader = -1;
  let leadChanges = 0;
  let held = -1;
  let heldChanges = 0;
  let candidate = -1;
  let since = 0;
  const holdTicks = 2 * HZ;
  // The order at the leader's quarter, half and three quarters, and who gained nothing for ten seconds.
  const marks = [0.25, 0.5, 0.75];
  const snaps: number[][] = [];
  const best = new Float64Array(boats);
  const bestAt = new Int32Array(boats);
  const stuck = new Set<number>();
  for (let t = 0; t < cap * HZ && race.finishOrder.length < boats; t++) {
    const t0 = performance.now();
    race.step();
    times.push(performance.now() - t0);
    if (t % 6 !== 0) continue;
    for (let i = 0; i < boats; i++) {
      if (race.finishedTick[i] >= 0) continue;
      const made = race.made(i);
      if (made > best[i] + 0.5) {
        best[i] = made;
        bestAt[i] = t;
      } else if (t - bestAt[i] > 10 * HZ) stuck.add(i);
    }
    const order = race.standings();
    const done = race.made(order[0]) / race.courseLength;
    while (snaps.length < marks.length && (done >= marks[snaps.length] || race.finishOrder.length > 0)) snaps.push(order);
    if (race.finishOrder.length > 0) continue;
    if (order[0] !== leader) {
      if (leader >= 0) leadChanges++;
      leader = order[0];
    }
    if (order[0] !== candidate) {
      candidate = order[0];
      since = t;
    }
    if (candidate !== held && t - since >= holdTicks) {
      if (held >= 0) heldChanges++;
      held = candidate;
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
    carried: race.carried,
    // What the shallows cost: times a boat ran aground, and seconds boats spent over a reef, all told.
    aground: race.groundings,
    reefSeconds: Math.round(race.reefTicks / TUNING.simHz),
    leads: leadChanges,
    held: heldChanges,
    ...Object.fromEntries(
      marks.flatMap((m, k) => {
        const snap = snaps[k];
        if (!snap) return [];
        const pct = Math.round(m * 100);
        const finishPlace = new Map(order.map((id, p) => [id, p] as const));
        const back = snap.slice(Math.floor(boats / 2));
        const hope = back.filter((id) => (finishPlace.get(id) ?? boats) < boats / 4).length / back.length;
        return [
          [`order${pct}`, r2(rankCorrelation(snap, order))],
          [`hope${pct}`, r2(hope)],
        ];
      }),
    ),
    stuck: stuck.size,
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
  new URL(`../docs/spikes/regatta-latest${seaName === 'lake' ? '' : `-${seaName}`}${boats === 200 && hull === 'box' && !calm ? '' : `-${boats}`}.json`, import.meta.url),
  JSON.stringify({ when: new Date().toISOString(), sea: seaName, boats, hull, calm, rows }, null, 2),
);
