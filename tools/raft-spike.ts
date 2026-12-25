/**
 * The raft spike: do rafts get down a channel with rocks in it? `npm run rafts`.
 *   --rush        race the Raft Rush course instead, with race rules: 50 rafts of 6, a raft that
 *                 goes over spills its crew, a raft that stalls is carried on. Adds how long the
 *                 field takes and how far the finishing order is from the starting rows
 *   --stream      race the boat track instead: 12 toy boats, one aboard each, with race rules
 *                 (`--rafts N` for more). Adds where a boat went over, how many times the lead
 *                 changed and was held a second, and how closely the order at halfway is the
 *                 finishing order. Writes rafts-latest-stream.json. `--drag N` tries another
 *                 share of the raft's drag, and `--nobends` a current fastest down the middle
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
import { RaftRun, boatTrackCourse, raftChannel, raftRushCourse } from '../src/core/rafts.ts';
import { riverKraken } from '../src/core/river.ts';
import { TUNING } from '../src/core/tuning.ts';
import { loadRapier } from '../src/core/world.ts';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const stream = process.argv.includes('--stream');
const rush = stream || process.argv.includes('--rush');
const catchUp = Number(arg('catchup', String(TUNING.raftCatchUp)));
const rafts = Number(arg('rafts', stream ? '12' : rush ? '50' : '40'));
const crew = stream ? 1 : Number(arg('crew', String(TUNING.raftCrew)));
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
// The Stage's build unless asked (`--engine simd`): a race this chaotic comes out differently on another build.
const R = await loadRapier((process.argv.includes('--engine') ? process.argv[process.argv.indexOf('--engine') + 1] : 'compat') as 'compat');
const track = stream ? boatTrackCourse() : rush ? raftRushCourse() : raftChannel(rows);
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
if (stream) console.log(`Boat track: ${rafts} boats, course ${r1(track.length)} long, ${track.pegs.length} rocks${track.warnings.length ? `; ${track.warnings.join('; ')}` : ''}`);
else if (rush) console.log(`Raft Rush: ${rafts} rafts of ${crew}, course ${r1(track.length)} long, ${track.pegs.length} rocks`);
else console.log(
  `${hull} hull, grip ${friction}, keel ${keel}. rafts: ${rafts} of ${crew} (${rafts * crew} marbles), channel ${r1(track.length)} long and 5.2 wide, ${track.pegs.length} rocks, narrowest gap ${r2(least)}; a raft is ${2 * hx} by ${2 * hz}`,
);

const out: Record<string, number | string | null>[] = [];
const krakenAt = stream ? riverKraken(track) : null;
for (let run = 0; run < seeds; run++) {
  const sim = new RaftRun(R, track, { count: rafts, seed: `rafts-${run}`, hull, friction, keel, rush, catchUp, ...(stream ? { half: TUNING.boatHalf, crew: 1, keepHome: true, bends: process.argv.includes('--nobends') ? false : true, drag: Number(arg('drag', String(TUNING.boatTrack.drag))), whirl: process.argv.includes('--whirl'), spinDamping: TUNING.boatTrack.spin, putBack: true, geyser: !process.argv.includes('--no-geysers'), cannons: !process.argv.includes('--no-cannons'), kraken: !process.argv.includes('--no-kraken') } : {}) });
  const times: number[] = [];
  const order = (): number[] => Array.from({ length: rafts }, (_, i) => i).sort((a, b) => sim.remaining[a] - sim.remaining[b]);
  const startOrder = order();
  let halfway: number[] | null = null;
  // A lead change counts once the new leader has held it a second.
  let leader = -1;
  let holding = -1;
  let held = 0;
  let changes = 0;
  const ashore = new Array<boolean>(rafts).fill(false);
  // The order on the water after every tick, for the places a flight was worth.
  const orders: number[][] = [];
  const overAt: number[] = [];
  for (let t = 0; t < cap * HZ && sim.finishOrder.length + (stream ? 0 : sim.lost) < rafts; t++) {
    const t0 = performance.now();
    sim.step();
    times.push(performance.now() - t0);
    if (!stream) continue;
    const now = order();
    orders.push(now);
    if (!halfway && sim.remaining[now[0]] < track.length / 2) halfway = now;
    for (let i = 0; i < rafts; i++) {
      if (sim.ashore(i) && !ashore[i]) overAt.push(Math.round(track.length - sim.remaining[i]));
      ashore[i] = sim.ashore(i);
    }
    if (sim.finishOrder.length > 0) continue;
    if (now[0] !== holding) {
      holding = now[0];
      held = 0;
    } else if (++held === HZ && holding !== leader) {
      if (leader >= 0) changes++;
      leader = holding;
    }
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
    startToFinish: home.length === rafts ? r2(rankCorrelation(stream ? startOrder : Array.from({ length: rafts }, (_, i) => i), sim.finishOrder)) : null,
    // The geyser's flights: boats its column had hold of as they left the water; how many came
    // down on it further on by `skip` or more (the lower deck), anywhere else on it, or on no
    // water, and were put back where they left. And whether the winner had a skip.
    ...(stream ? (() => {
      // The cannons: each boat a shot had hold of, its place then, four seconds on, and at the finish.
      const cannonTable = () => {
        const hits = sim.volley.hits;
        const later = (tick: number) => orders[Math.min(orders.length - 1, tick - 1 + 4 * HZ)] ?? orders[orders.length - 1];
        const moved = hits.map((h) => later(h.tick).indexOf(h.hull) - (orders[h.tick - 1] ?? orders[0]).indexOf(h.hull));
        const flown = sim.flights.filter((f) => !f.geyser && hits.some((h) => h.hull === f.hull && f.left >= h.tick && f.left - h.tick < HZ));
        // Those a shot threw onto the course further on (a lower stretch), by the same measure as the geyser's.
        const far = flown.filter((f) => !f.back && f.to - f.from >= 6);
        const farPlaces = far.map((f) => `${(orders[f.left - 1] ?? orders[0]).indexOf(f.hull) + 1}>${sim.finishOrder.indexOf(f.hull) + 1}`).join(' ');
        return { cannonSkipped: far.length, cannonSkipPlaces: farPlaces, winnerCannonSkipped: sim.finishOrder[0] !== undefined && far.some((f) => f.hull === sim.finishOrder[0]) ? 1 : 0, cannonHits: hits.length, cannonDirect: hits.filter((h) => h.direct).length, cannonFlown: flown.length, cannonLost: moved.filter((m) => m > 0).length, cannonGained: moved.filter((m) => m < 0).length, cannonMoved: moved.length ? r2(moved.reduce((a, b) => a + b, 0) / moved.length) : 0, cannonPlaces: hits.map((h, k) => `${(orders[h.tick - 1] ?? orders[0]).indexOf(h.hull) + 1}>${(orders[h.tick - 1] ?? orders[0]).indexOf(h.hull) + 1 + moved[k]}`).join(' ') };
      };
      const jet = sim.flights.filter((f) => f.geyser);
      const skip = 6;
      const skipped = jet.filter((f) => !f.back && f.to - f.from >= skip);
      const winner = sim.finishOrder[0];
      // A skipper's place as it left the water, and where it finished, 1 first.
      const places = skipped.map((f) => `${(orders[f.left - 1] ?? orders[0]).indexOf(f.hull) + 1}>${sim.finishOrder.indexOf(f.hull) + 1}`).join(' ');
      // The same for those that came down on the deck they left, or were put back.
      const rest = jet.filter((f) => !skipped.includes(f));
      const restPlaces = rest.map((f) => `${(orders[f.left - 1] ?? orders[0]).indexOf(f.hull) + 1}>${sim.finishOrder.indexOf(f.hull) + 1}`).join(' ');
      return { flights: jet.length, skipped: skipped.length, skipPlaces: places, restPlaces, sameDeck: jet.filter((f) => !f.back && f.to - f.from < skip).length, putBack: jet.filter((f) => f.back).length, skippers: skipped.map((f) => f.hull).join(' '), winnerSkipped: winner !== undefined && skipped.some((f) => f.hull === winner) ? 1 : 0, otherFlights: sim.flights.filter((f) => !f.geyser).length, ...cannonTable() };
    })() : {}),
    ...(stream ? { halfToFinish: halfway && home.length === rafts ? r2(rankCorrelation(halfway, sim.finishOrder)) : null, leadChanges: changes, whirlHeld: sim.whirl.taken, thrown: sim.geysered.reduce((a, b) => a + b, 0), shots: sim.volley.fired, blasted: sim.volley.pushed, seized: sim.kraken.taken, krakenSlaps: sim.kraken.slaps, krakenFlights: krakenAt ? sim.flights.filter((f) => f.from > krakenAt.distance - TUNING.boatTrack.kraken.back - 1 && f.from < krakenAt.distance + 2).length : 0, krakenSeconds: sim.kraken.let >= 0 ? r1((sim.kraken.let - sim.kraken.first) / HZ) : null, whirlSeconds: sim.whirl.let >= 0 && sim.whirl.first >= 0 ? r1((sim.whirl.let - sim.whirl.first) / HZ) : null, winnerStarted: home.length ? startOrder.indexOf(sim.finishOrder[0]) : null, overAt: overAt.join(' ') } : {}),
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
    `../docs/spikes/rafts-latest-${stream ? 'stream' : rush ? 'rush' : rocks}${hull === 'box' && keel === TUNING.raftKeel && friction === TUNING.raftFriction && catchUp === TUNING.raftCatchUp ? '' : '-trial'}.json`,
    import.meta.url,
  ),
  JSON.stringify({ when: new Date().toISOString(), rafts, crew, rocks, hull, friction, keel, narrowestGap: least, length: track.length, rows: out }, null, 2),
);
