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
 *   --feel        also measure the boats as bodies (`Feel` in src/core/regatta.ts), in a table of
 *                 its own: `bumps` boat-to-boat contacts a race and `perBoatMin` a boat a minute;
 *                 `shove` how much a bump changed a boat's velocity in the step it hit (median and
 *                 90th percentile, units a second); `slowed` its speed half a second on over its
 *                 speed before (median); `turned` how far a bump turned it beyond its helm in that
 *                 half second (median and 90th, degrees); `pile` the most boats in one touching
 *                 group; `jammed` boat-seconds touching another while stalled, and `jamLongest`
 *                 the longest one boat was so; `gain` how fast a boat free of others changes
 *                 speed, units a second each second (median, 99th: `boatAccel` bounds what the sail
 *                 does); `radius` its turning circle while turning hard (10th percentile, median).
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
import { beliefMoves } from './suspense.ts';
import { EventBots } from '../src/core/bots.ts';
import { SEA_EVENTS, WEATHER_EVENTS, isSeaEvent } from '../src/core/weather.ts';
import { Regatta, regattaLake } from '../src/core/regatta.ts';
import { buildSea, type SeaCourseData } from '../src/core/sea.ts';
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
const measureFeel = process.argv.includes('--feel');
/** Floating boats (`float` in regatta.ts), and with `--flat` on the still water. */
const floating = process.argv.includes('--float');
const flatWater = process.argv.includes('--flat');
// Toys pushed by the wind, not sailing by the polar (docs/plan-physics-boats.md, step 4).
const pushed = process.argv.includes('--push');
// A course's geysers left quiet, to race it with and without them.
const geysers = !process.argv.includes('--no-geysers');
// --swell N: the waves N times as high as the course's own.
const swellAt = process.argv.indexOf('--swell');
const swellBy = swellAt > 0 ? Number(process.argv[swellAt + 1]) : 1;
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

/** What the geysers did to the order: places each throw gained its boat, and how far all finishes moved. */
function perGeyser(thrown: Uint8Array, plain: number[], withIt: number[]): { perThrow: number; geyserMoved: number } {
  const was = new Map(plain.map((b, k) => [b, k] as const));
  const now = new Map(withIt.map((b, k) => [b, k] as const));
  let places = 0;
  let count = 0;
  let moved = 0;
  for (let b = 0; b < plain.length; b++) {
    const change = (now.get(b) ?? 0) - (was.get(b) ?? 0);
    moved += Math.abs(change);
    if (thrown[b] === 0) continue;
    places += change;
    count += thrown[b];
  }
  return { perThrow: r2(places / Math.max(1, count)), geyserMoved: r2(moved / Math.max(1, plain.length)) };
}

/** The places a capsize cost, on average: where each boat put over finished less where it would have, over its capsizes. */
function perCapsize(capsizes: Uint8Array, plain: number[], withIt: number[]): number {
  const was = new Map(plain.map((b, k) => [b, k] as const));
  const now = new Map(withIt.map((b, k) => [b, k] as const));
  let places = 0;
  let count = 0;
  capsizes.forEach((n, b) => {
    if (n === 0) return;
    places += (now.get(b) ?? 0) - (was.get(b) ?? 0);
    count += n;
  });
  return r2(places / Math.max(1, count));
}

const R = await loadRapier('simd');
const track = regattaLake(sea);
for (const problem of buildSea(sea).problems) console.log(`RULE ${problem}`);
console.log(`regatta on ${seaName}: ${boats} boats, ${hull} hulls, lake ${2 * sea.half} by ${sea.length}, ${track.pegs.length} buoys and rocks${calm ? ', steady wind' : ''}`);

/**
 * A seed raced with no weather, to set one with an event beside: its finishing order, and how far
 * along the course each boat was each second.
 */
function without(run: number, vents = geysers): { order: number[]; made: Float64Array[]; at: number[] } {
  const race = new Regatta(R, track, { count: boats, seed: `regatta-${run}`, hull, swings: !calm, sea, float: floating, waves: !flatWater, swell: swellBy * ((sea as SeaCourseData).swell ?? 1), sailing: pushed ? 'push' : 'tack', geysers: vents });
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
const feels: Record<string, number | string | null>[] = [];
/** The value a share `p` of the way up a list of numbers, sorted. */
const at = (xs: number[], p: number): number | null => {
  if (xs.length === 0) return null;
  const sorted = xs.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};
const or = (n: number | null, f: (n: number) => number): number | null => (n === null ? null : f(n));
for (let run = 0; run < seeds; run++) {
  const plain = eventName ? without(run) : null;
  const geyserPlain = geysers && buildSea(sea).geysers.length > 0 && !eventName && !crowd ? without(run, false) : null;
  const race = new Regatta(R, track, { count: boats, seed: `regatta-${run}`, hull, swings: !calm, sea, feel: measureFeel, float: floating, waves: !flatWater, swell: swellBy * ((sea as SeaCourseData).swell ?? 1), sailing: pushed ? 'push' : 'tack', geysers });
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
    geysered: race.boatsGeysered,
    // Places a throw gained the boat thrown, on average, against the same seed with the geysers
    // quiet (negative is places gained); and how far every boat's finish moved either way.
    ...(geyserPlain ? perGeyser(race.geysered, geyserPlain.order, order) : {}),
    lured: race.weather.creatures.boatsLured,
    capsized: race.weather.boatsCapsized,
    // Places each capsize cost the boat it put over, against the same seed without the event.
    ...(plain && race.weather.boatsCapsized > 0 ? { perCapsize: perCapsize(race.weather.capsizes, plain.order, order) } : {}),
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
  const feel = race.feel;
  if (feel) {
    const sailing = home.length > 0 ? home.reduce((a, b) => a + b, 0) / boats + ((boats - home.length) * race.tick) / HZ / boats : race.tick / HZ;
    feels.push({
      seed: `regatta-${run}`,
      home: home.length,
      bumps: feel.bumps,
      perBoatMin: r2(feel.bumps * 2 / boats / (sailing / 60)),
      shove: or(at(feel.shove, 0.5), r2),
      shove90: or(at(feel.shove, 0.9), r2),
      slowed: or(at(feel.slowed, 0.5), r2),
      turned: or(at(feel.turned, 0.5), r1),
      turned90: or(at(feel.turned, 0.9), r1),
      slid: or(at(feel.slid, 0.5), r2),
      slid90: or(at(feel.slid, 0.9), r2),
      pile: feel.pile,
      jammed: r1(feel.jammed),
      jamLongest: r1(feel.jamLongest),
      gain: or(at(feel.gain, 0.5), r2),
      gain99: or(at(feel.gain, 0.99), r1),
      radius10: or(at(feel.radius, 0.1), r2),
      radius: or(at(feel.radius, 0.5), r2),
      // Afloat: how far the boats lean (median and the worst hundredth, degrees), how far they heave, and how many flipped or sank.
      ...(floating ? { lean: or(at(race.ride.lean, 0.5), r1), lean99: or(at(race.ride.lean, 0.99), r1), heave99: or(at(race.ride.heave.map(Math.abs), 0.99), r2), flips: race.ride.flips, righted: race.ride.righted, shoves: race.ride.shoves, sunk: race.sunk } : {}),
    });
  }
  race.free();
}
console.table(rows);
if (feels.length > 0) console.table(feels);
writeFileSync(
  new URL(`../docs/spikes/regatta-latest${seaName === 'lake' ? '' : `-${seaName}`}${boats === 200 && hull === 'box' && !calm ? '' : `-${boats}`}${eventName ? `-${eventName}` : crowd ? '-events' : ''}${measureFeel ? '-feel' : ''}${floating ? '-float' : ''}${pushed ? '-push' : ''}.json`, import.meta.url),
  JSON.stringify({ when: new Date().toISOString(), sea: seaName, boats, hull, calm, event: eventName || (crowd ? 'crowd' : ''), rows, ...(feels.length > 0 ? { feel: feels } : {}) }, null, 2),
);
