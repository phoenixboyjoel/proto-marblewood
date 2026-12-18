/**
 * The Regatta: how long does a step take with a fleet of boats, and is it a race? `npm run regatta`.
 *   --boats N     default 200
 *   --seeds N     runs, default 5
 *   --cap S       give up after this many simulated seconds, default 240
 *   --hull KIND   box (default) or pointed
 *   --calm        the wind never swings
 *   --sea NAME    a course from src/core/sea-courses.ts, default lake (Step H's)
 *   --event NAME  the crowd calls this weather once, when the leader is --at of the way round
 *                 (default 0.33), and each seed is raced again without it. `cost` is how many
 *                 seconds of sailing a boat then in the front quarter is behind where it would
 *                 have been, two seconds after the event ends, on average, and `costBack` the
 *                 same for the back half: a hazard should cost the front at least as much.
 *                 `kept` is how much of the order at the call the finish keeps, and `keptPlain`
 *                 the same without the event: less is a field the event mixed.
 *                 `lost`, `lostBack` and `moved` are the same in finishing places, which a race
 *                 this chaotic makes noisy: any change at all moves a boat that would have been
 *                 pinned later, and one seed is not enough to see an event's own share.
 *   --events      a stand-in crowd calls the weather at random all race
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
 * What it is like to watch, until the first is home (`docs/plan-ships.md`, Step 5):
 * `suspense` how far a viewer's belief about who wins moves in a second, on average and over the
 * last third (Ely, Frankel and Kamenica's surprise, read off a plain model: each boat's progress
 * wanders as much as this race shows it does, so its chance of winning is its chance of ending
 * ahead of the rest; a hold the model cannot see coming reads as a jolt). `deadAir` the longest
 * stretch, in seconds, with nothing for the Stage's caller (`src/caller.ts`) to say, and `calls`
 * how many it said a minute. `moment` the share of the fleet that had one of its own: called as
 * leader, aground, or in the first three past a quarter of the way.
 * Writes docs/spikes/regatta-latest.json.
 */
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { Caller } from '../src/caller.ts';
import { EventBots } from '../src/core/bots.ts';
import { SEA_EVENTS, WEATHER_EVENTS, isSeaEvent } from '../src/core/weather.ts';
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
const eventName = arg('event', '');
if (eventName && !isSeaEvent(eventName)) throw new Error(`no sea event ${eventName}: ${SEA_EVENTS.join(', ')}`);
const eventAt = Number(arg('at', '0.33'));
const crowd = process.argv.includes('--events');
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

/**
 * How many places the event cost, against the same seed without it: for the boats in the front
 * quarter when it was called, and in the back half, the mean of where each finished less where it
 * would have. Positive is places lost.
 */
function lost(called: number[], plain: number[], withIt: number[]): { lost: number; lostBack: number; moved: number } {
  const was = new Map(plain.map((b, k) => [b, k] as const));
  const now = new Map(withIt.map((b, k) => [b, k] as const));
  const change = (b: number): number => (now.get(b) ?? 0) - (was.get(b) ?? 0);
  const mean = (xs: number[]): number => r2(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length));
  const n = called.length;
  return {
    lost: mean(called.slice(0, Math.max(1, Math.floor(n / 4))).map(change)),
    lostBack: mean(called.slice(Math.floor(n / 2)).map(change)),
    // How many places a boat's finish moved either way, on average: how much it mixed.
    moved: mean(called.map((b) => Math.abs(change(b)))),
  };
}

/** The standard normal's cumulative share, after Abramowitz and Stegun 7.1.26. */
function phi(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const k = 1 / (1 + 0.3275911 * z);
  const erf = 1 - ((((1.061405429 * k - 1.453152027) * k + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-z * z);
  return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

/**
 * How far belief in who wins moves each second, on average over the race and over its last third:
 * the square root of the summed squares of each boat's change in its chance of winning. A boat's
 * chance is that of ending ahead of every other, each pair's gap at the end being where it is now
 * plus a wander as wide as the race's own seconds show (the spread of a second's progress across
 * the fleet, grown with the square root of the seconds the leader has still to go).
 */
function beliefMoves(progress: Float64Array[], length: number): [number, number] {
  if (progress.length < 3) return [0, 0];
  const boats = progress[0].length;
  // How much a second's progress differs from boat to boat, across the race.
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let s = 1; s < progress.length; s++) {
    for (let i = 0; i < boats; i++) {
      const d = progress[s][i] - progress[s - 1][i];
      sum += d;
      sumSq += d * d;
      count++;
    }
  }
  const mean = sum / count;
  const spread = Math.sqrt(Math.max(1e-9, sumSq / count - mean * mean));
  const beliefs = progress.map((made) => {
    let lead = 0;
    for (const m of made) lead = Math.max(lead, m);
    const togo = Math.max(1, (length - lead) / Math.max(1e-6, mean));
    const width = spread * Math.sqrt(2 * togo);
    // Only those within reach count: past four widths behind, a boat's chance is nothing.
    const near = [...made.keys()].filter((i) => lead - made[i] < 4 * width);
    const chance = new Float64Array(boats);
    let total = 0;
    for (const i of near) {
      let p = 1;
      for (const j of near) if (j !== i) p *= phi((made[i] - made[j]) / width);
      chance[i] = p;
      total += p;
    }
    for (const i of near) chance[i] /= total;
    return chance;
  });
  const moves: number[] = [];
  for (let s = 1; s < beliefs.length; s++) {
    let m = 0;
    for (let i = 0; i < boats; i++) m += (beliefs[s][i] - beliefs[s - 1][i]) ** 2;
    moves.push(Math.sqrt(m));
  }
  const avg = (xs: number[]): number => r2(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length) * 100) / 100;
  return [avg(moves), avg(moves.slice(Math.floor((moves.length * 2) / 3)))];
}

const R = await loadRapier('simd');
const track = regattaLake(sea);
for (const problem of buildSea(sea).problems) console.log(`RULE ${problem}`);
console.log(`regatta on ${seaName}: ${boats} boats, ${hull} hulls, lake ${2 * sea.half} by ${sea.length}, ${track.pegs.length} buoys and rocks${calm ? ', steady wind' : ''}`);

/**
 * A seed raced with no weather, to set one with an event beside: its finishing order, and how far
 * along the course each boat was each second.
 */
function without(run: number): { order: number[]; made: Float64Array[]; at: number[] } {
  const race = new Regatta(R, track, { count: boats, seed: `regatta-${run}`, hull, swings: !calm, sea });
  const made: Float64Array[] = [];
  let at: number[] = [];
  for (let t = 0; t < cap * HZ && race.finishOrder.length < boats; t++) {
    if (t % HZ === 0) made.push(Float64Array.from({ length: boats }, (_, i) => race.made(i)));
    if (at.length === 0 && race.made(race.standings()[0]) >= eventAt * race.courseLength) at = race.standings();
    race.step();
  }
  const order = race.standings();
  race.free();
  return { order, made, at };
}

const rows: Record<string, number | string | null>[] = [];
for (let run = 0; run < seeds; run++) {
  const plain = eventName ? without(run) : null;
  const race = new Regatta(R, track, { count: boats, seed: `regatta-${run}`, hull, swings: !calm, sea });
  const bots = crowd ? new EventBots(race, `regatta-${run}`, WEATHER_EVENTS) : null;
  /** The order when the event was called, or null until it is, and how far behind it each boat is after it. */
  let calledOrder: number[] | null = null;
  let costs: { cost: number; costBack: number } | null = null;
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
  // What a viewer sees: the caller as the Stage has it, and each boat's progress once a second.
  const finishMark = race.sea.marks.length - 1;
  const caller = new Caller(finishMark);
  let lastCall = 0;
  let deadAir = 0;
  let calls = 0;
  const moment = new Uint8Array(boats);
  const progress: Float64Array[] = [];
  for (let t = 0; t < cap * HZ && race.finishOrder.length < boats; t++) {
    if (eventName && !calledOrder && race.made(race.standings()[0]) >= eventAt * race.courseLength && race.callEvent(eventName as (typeof SEA_EVENTS)[number])) calledOrder = race.standings();
    bots?.step();
    if (plain && calledOrder && !costs) {
      const e = race.weather.eventLog[0];
      const second = Math.round((e.ends + 2 * HZ) / HZ);
      if (race.tick === second * HZ && plain.made[second]) {
        // Seconds of sailing: progress behind, over the fleet's mean progress a second so far.
        const pace = Math.max(0.1, plain.made[second].reduce((a, b) => a + b, 0) / boats / second);
        const behind = (b: number): number => (plain.made[second][b] - race.made(b)) / pace;
        const n = calledOrder.length;
        const mean = (xs: number[]): number => r2(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length));
        costs = { cost: mean(calledOrder.slice(0, Math.max(1, Math.floor(n / 4))).map(behind)), costBack: mean(calledOrder.slice(Math.floor(n / 2)).map(behind)) };
      }
    }
    const t0 = performance.now();
    race.step();
    times.push(performance.now() - t0);
    if (race.finishOrder.length === 0) {
      const seconds = race.tick / HZ;
      const first = race.standings()[0];
      const heard = caller.hear({ tick: race.tick, leaders: [first], finished: 0, nudges: race.tacks, whirls: race.whirls.map((w) => (w.let >= 0 ? 2 : w.formed >= 0 ? 1 : 0)), nextMark: race.mark[first], groundings: race.groundings, event: race.event ? { name: race.event.name, running: race.tick >= race.event.starts } : null }, seconds);
      for (const call of heard) {
        if (call.kind === 'tack' || call.kind === 'home') continue;
        calls++;
        deadAir = Math.max(deadAir, seconds - lastCall);
        lastCall = seconds;
        if (call.kind === 'lead') moment[call.who] = 1;
      }
      for (let i = 0; i < boats; i++) if (race.aground[i] > 0) moment[i] = 1;
      if (race.tick % HZ === 0) progress.push(Float64Array.from({ length: boats }, (_, i) => race.made(i)));
    }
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
    if (done >= 0.25) for (const i of order.slice(0, 3)) moment[i] = 1;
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
  const firstHome = race.finishOrder.length > 0 ? race.finishedTick[race.finishOrder[0]] / HZ : cap;
  deadAir = Math.max(deadAir, firstHome - lastCall);
  const [suspense, suspenseLate] = beliefMoves(progress, race.courseLength);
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
    suspense,
    suspenseLate,
    deadAir: r1(deadAir),
    calls: r1((calls / firstHome) * 60),
    moment: r2(moment.reduce((a, b) => a + b, 0) / boats),
    events: race.weather.eventLog.map((e) => e.name).join(' '),
    struck: race.weather.boatsStruck,
    pushed: race.weather.boatsPushed,
    surfed: r2(race.weather.boatsCarried / HZ),
    seized: race.weather.creatures.boatsSeized,
    thrown: race.weather.creatures.boatsThrown,
    lured: race.weather.creatures.boatsLured,
    ...(costs ?? {}),
    // How much of the order when the event was called the finish keeps, with it and without: less is mixed.
    ...(plain && calledOrder ? { kept: r2(rankCorrelation(calledOrder, order)), keptPlain: r2(rankCorrelation(plain.at, plain.order)) } : {}),
    ...(plain && calledOrder ? lost(calledOrder, plain.order, order) : {}),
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
  new URL(`../docs/spikes/regatta-latest${seaName === 'lake' ? '' : `-${seaName}`}${boats === 200 && hull === 'box' && !calm ? '' : `-${boats}`}${eventName ? `-${eventName}` : crowd ? '-events' : ''}.json`, import.meta.url),
  JSON.stringify({ when: new Date().toISOString(), sea: seaName, boats, hull, calm, event: eventName || (crowd ? 'crowd' : ''), rows }, null, 2),
);
