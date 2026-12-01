/**
 * Does a full field actually race on a course? Run with `npm run race -- --marbles 300 --races 5`.
 *   --scenario NAME   default wide
 *   --course NAME     race courses/NAME.json, a course saved from the editor, in place of a scenario
 *   --marbles N       default 300
 *   --races N         seeds to run, default 5
 *   --cap S           give up after this many simulated seconds, default 180
 *   --census          where the field is every ten seconds, and what never finished
 *   --without KINDS   leave out moving pieces: spinner, pendulum, bucket (comma separated)
 *   --events [KINDS]  a stand-in crowd calls events whenever the signboard is free: tailwind,
 *                     lowGravity, openGate, flood, fans (comma separated; all if none are named)
 *   --no-pickups      race the course as if it had no pickups on it
 *   --wood SHARE      this share of the field is wood, which floats; the rest is glass, which sinks
 *   --cards           every marble takes two cards at random and plays each at a random marker;
 *                     adds a table of how the holders of each card finished
 *   --flat            with --cards: no card is worth more at the back
 *   --deal CARDS      with --cards: deal only these (comma separated), to see what one card does
 *   --catchup N       try the steady push for the back of the field, that strong (`catchUp` in a race's options)
 * Also prints, piece by piece, how much of the finishing order is already decided there.
 * Writes docs/spikes/race-latest.json for the wide course, race-latest-NAME.json for any other,
 * with -cards or -cards-flat on the end when cards are played. A saved course writes
 * race-latest-course-NAME.json.
 */
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { CardBots, EventBots } from '../src/core/bots.ts';
import { EVENTS, type EventName } from '../src/core/events.ts';
import { rankCorrelation } from '../src/core/measure.ts';
import { CARDS, type CardName } from '../src/core/cards.ts';
import { buildScenario, SCENARIOS, type ScenarioName } from '../src/core/scenarios.ts';
import type { MoverKind } from '../src/core/track.ts';
import { TUNING } from '../src/core/tuning.ts';
import { loadRapier, Race } from '../src/core/world.ts';
import { courseTrack } from './course-file.ts';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const saved = arg('course', '');
// In the printout and the file's name a saved course is course-NAME, so it cannot be taken for a scenario.
const scenario = saved ? `course-${saved}` : arg('scenario', 'wide');
const marbles = Number(arg('marbles', '300'));
const races = Number(arg('races', '5'));
const cap = Number(arg('cap', '180'));
const without = arg('without', '').split(',').filter(Boolean) as MoverKind[];
const cards = process.argv.includes('--cards');
const wood = Number(arg('wood', '0'));
const events = process.argv.includes('--events');
const named = arg('events', '');
const eventKinds = (named && !named.startsWith('--') ? named.split(',') : [...EVENTS]) as EventName[];
const pickups = !process.argv.includes('--no-pickups');
const flat = process.argv.includes('--flat');
// --shake all shakes every stopped marble, as it was before only the front of a jam was shaken.
const shake = arg('shake', '') === 'all' ? ('all' as const) : undefined;
const deal = arg('deal', '').split(',').filter(Boolean) as CardName[];
const catchUp = Number(arg('catchup', '0')) || 0;
const HZ = TUNING.simHz;
const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;

const R = await loadRapier('simd');
if (!saved && !(SCENARIOS as string[]).includes(scenario)) {
  console.error(`There is no scenario "${scenario}". There are: ${SCENARIOS.join(', ')}.`);
  process.exit(1);
}
const track = saved ? courseTrack(saved) : buildScenario(scenario as ScenarioName);
console.log(
  `${scenario}: ${r1(track.length)} units long, ${track.pegs.length} pegs, ${track.movers.length} moving pieces, ${track.collider.indices.length / 3} triangles`,
);
if (without.length > 0) console.log(`without ${without.join(', ')}`);
if (events) console.log(`events: ${eventKinds.join(', ')}`);
if (!pickups) console.log('pickups off');
if (catchUp > 0) console.log(`catch-up: ${catchUp}`);
if (wood > 0) console.log(`wood: ${wood} of the field floats`);
if (cards) console.log(`cards: ${track.markers.length} markers${flat ? ', worth the same anywhere in the field' : ''}`);
for (const warning of track.warnings) console.log(`RULE  ${warning}`);

const census = process.argv.includes('--census');
const sections = Object.entries(track.marks).sort((a, b) => a[1] - b[1]);

const rows: Record<string, number | string | null>[] = [];
/**
 * For each mark, per race: how the order of passing it compares with the finish and with the
 * mark before, how many of the first ten past it finish in the first ten, and where the
 * eventual winner was.
 */
const settled: number[][] = sections.map(() => []);
const kept: number[][] = sections.map(() => []);
const frontKept: number[][] = sections.map(() => []);
const winnerWas: number[][] = sections.map(() => []);
/** Per material, over every race: how many, their places added up, and top-ten places and wins. */
const made = { glass: { count: 0, place: 0, topTen: 0, wins: 0 }, wood: { count: 0, place: 0, topTen: 0, wins: 0 } };
/** Per card, over every race: how the marbles that were dealt it got on. */
/**
 * Per card, over every race: places gained in the five seconds after it fired. `none` is every
 * marble that rolled over a marker with nothing armed, which is what a card has to beat.
 */
const GAIN_TICKS = 5 * HZ;
const gains = Object.fromEntries([...CARDS, 'none'].map((card) => [card, { uses: 0, sum: 0, squares: 0 }]));
const dealt = Object.fromEntries(CARDS.map((card) => [card, { holders: 0, fired: 0, scale: 0, place: 0, topTen: 0, wins: 0, skippers: 0, resets: 0 }]));
for (let run = 0; run < races; run++) {
  const race = new Race(R, track, { count: marbles, seed: `report-${run}`, without, cardScaling: !flat, woodShare: wood, pickups, ...(catchUp > 0 ? { catchUp } : {}), ...(shake ? { shake } : {}) });
  const crowd = events ? new EventBots(race, `report-${run}`, eventKinds) : null;
  const bots = cards ? new CardBots(race, `report-${run}`, deal.length > 0 ? deal : CARDS) : null;
  // Grid order: the order marbles were placed in, front row first.
  const grid = Array.from({ length: marbles }, (_, i) => i);
  const times: number[] = [];
  let leader = -1;
  let leadChanges = 0;
  let quarter: number[] | null = null;
  let atFirstFinish: number[] | null = null;
  let maxSpeed = 0;
  // The tick each marble first got past each mark.
  const passed = sections.map(() => new Array<number>(marbles).fill(Infinity));
  // Marbles that have just rolled over a marker, waiting for their five seconds to be up.
  const watched: { marble: number; card: string; place: number; due: number }[] = [];
  const markersSeen = new Array<number>(marbles).fill(0);
  let firedSeen = 0;
  const settle = (until: number): void => {
    if (watched.length === 0 || watched[0].due > until) return;
    const place = new Map(race.standings().map((marble, k) => [marble, k] as const));
    while (watched.length > 0 && watched[0].due <= until) {
      const w = watched.shift()!;
      const gained = w.place - (place.get(w.marble) ?? w.place);
      gains[w.card].uses++;
      gains[w.card].sum += gained;
      gains[w.card].squares += gained * gained;
    }
  };

  for (let t = 0; t < cap * HZ && race.finishOrder.length < marbles; t++) {
    const t0 = performance.now();
    bots?.step();
    crowd?.step();
    race.step();
    times.push(performance.now() - t0);
    if (bots) {
      const firedNow = new Map<number, string>();
      for (; firedSeen < race.fired.length; firedSeen++) firedNow.set(race.fired[firedSeen].marble, race.fired[firedSeen].card);
      let place: Map<number, number> | null = null;
      for (let i = 0; i < marbles; i++) {
        if (race.markersPassed[i] === markersSeen[i]) continue;
        markersSeen[i] = race.markersPassed[i];
        place ??= new Map(race.standings().map((marble, k) => [marble, k] as const));
        watched.push({ marble: i, card: firedNow.get(i) ?? 'none', place: place.get(i) ?? 0, due: t + GAIN_TICKS });
      }
      settle(t);
    }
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
    for (let i = 0; i < marbles; i++) {
      const done = track.length - race.states[i].remaining;
      for (let k = 0; k < sections.length && sections[k][1] <= done; k++) if (passed[k][i] === Infinity) passed[k][i] = t;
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
  const passOrder = passed.map((ticks) => grid.slice().sort((a, b) => ticks[a] - ticks[b] || a - b));
  const podium = new Set(finalOrder.slice(0, 10));
  finalOrder.forEach((marble, place) => {
    const m = made[race.materials[marble]];
    m.count++;
    m.place += place + 1;
    if (place < 10) m.topTen++;
    if (place === 0) m.wins++;
  });
  // Whatever was played in the last five seconds of a marble's race is judged by where it finished.
  settle(Infinity);
  if (bots) {
    finalOrder.forEach((marble, place) => {
      for (const card of bots.dealt[marble]) {
        const d = dealt[card];
        d.holders++;
        d.place += place + 1;
        if (place < 10) d.topTen++;
        if (place === 0) d.wins++;
        if (race.states[marble].skips > 0) d.skippers++;
        d.resets += race.states[marble].resets;
      }
    });
    for (const f of race.fired) {
      dealt[f.card].fired++;
      dealt[f.card].scale += f.scale;
    }
  }
  passOrder.forEach((order, k) => {
    // The start, which everyone passes at once, and the end, which nobody passes, say nothing.
    if (passed[k].every((tick) => tick === passed[k][0])) return;
    settled[k].push(rankCorrelation(order, finalOrder));
    if (k > 0) kept[k].push(rankCorrelation(passOrder[k - 1], order));
    frontKept[k].push(order.slice(0, 10).filter((i) => podium.has(i)).length);
    winnerWas[k].push(order.indexOf(finalOrder[0]) + 1);
  });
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
    winnerSkipped: race.states[finalOrder[0]].skips > 0 ? 'yes' : 'no',
    gate: race.gateOpenedAt.map((tick, g) => `${r1(tick / HZ)}s/${race.gateWaiting[g]}`).join(' '),
    // Times each triggered moving piece ran: a tipping bucket's tips.
    runs: race.movers.flatMap((m, k) => (m.trigger ? [race.moverRuns[k]] : [])).join(' '),
    cardsFired: race.fired.length,
    // Crowd events in the order they were called, and marbles onto each kind of pickup.
    events: race.eventLog.map((e) => e.name).join(' '),
    pickups: Object.entries(race.padHits).filter(([, n]) => n > 0).map(([kind, n]) => `${kind} ${n}`).join(' '),
    netsUsed: race.netsUsed,
    nudges: race.nudgeCount,
    shoves: race.shoveCount,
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

// Where the finishing order is decided, by the order marbles first pass each mark.
//   settled       how close that order is to the finishing order (1 = already decided)
//   kept          how much of the order survived the piece before the mark (1 = it mixed nothing)
//   frontTenKept  of the first ten past the mark, how many finish in the first ten
//   winnerWas     the eventual winner's place at the mark, averaged over the races
const mean = (values: number[]): number | null => (values.length ? r2(values.reduce((a, b) => a + b, 0) / values.length) : null);
const pieces = sections
  .map(([name, at], k) => ({ mark: name, at: r1(at), settled: mean(settled[k]), kept: mean(kept[k]), frontTenKept: mean(frontKept[k]), winnerWas: mean(winnerWas[k]) }))
  .filter((piece) => piece.settled !== null);
if (pieces.length > 0) console.table(pieces);
// How the marbles dealt each card finished. Cards are dealt at random, so with no effect every
// row reads the same: the middle place, and the same share of top-ten places and wins as of the field.
//   held       share of the field dealt the card
//   fired      share of those that fired (the rest were armed for a marker never reached in time)
//   worth      mean of what the place behind the leader made it worth (1 at the front, 2 far back)
//   place      mean finishing place, and how far that is from the middle in standard errors
//   topTen     share of all top-ten places taken by holders; `wins` likewise for first places
const middle = (marbles + 1) / 2;
const cardTable = cards
  ? CARDS.map((card) => {
      const d = dealt[card];
      const se = Math.sqrt((marbles * marbles - 1) / 12 / Math.max(1, d.holders));
      return {
        card,
        held: r2(d.holders / (marbles * races)),
        fired: r2(d.fired / Math.max(1, d.holders)),
        worth: d.fired ? r2(d.scale / d.fired) : null,
        place: r1(d.place / Math.max(1, d.holders)),
        fromMiddle: r1(d.place / Math.max(1, d.holders) - middle),
        inErrors: r1((d.place / Math.max(1, d.holders) - middle) / se),
        topTen: r2(d.topTen / (10 * races)),
        wins: r2(d.wins / races),
        skipped: r2(d.skippers / Math.max(1, d.holders)),
        resets: r2(d.resets / Math.max(1, d.holders)),
      };
    })
  : [];
if (cards) console.table(cardTable);
// What a card does when it fires: places gained in the next five seconds, against `none`.
const gainTable = cards
  ? Object.entries(gains).map(([card, g]) => {
      const mean = g.sum / Math.max(1, g.uses);
      return { card, uses: g.uses, placesGained: r2(mean), error: r2(Math.sqrt(Math.max(0, g.squares / Math.max(1, g.uses) - mean * mean) / Math.max(1, g.uses))) };
    })
  : [];
if (cards) console.table(gainTable);
// Wood floats and glass sinks. If that decides races, the material is a stat, not a look.
const materialTable =
  wood > 0
    ? (['glass', 'wood'] as const).map((material) => {
        const m = made[material];
        return {
          material,
          share: r2(m.count / (marbles * races)),
          place: r1(m.place / Math.max(1, m.count)),
          inErrors: r1((m.place / Math.max(1, m.count) - middle) / Math.sqrt((marbles * marbles - 1) / 12 / Math.max(1, m.count))),
          topTen: r2(m.topTen / (10 * races)),
          wins: r2(m.wins / races),
        };
      })
    : [];
if (wood > 0) console.table(materialTable);
const range = (key: 'first' | 'ninety' | 'all' | 'resets' | 'skippers' | 'gridToFinish' | 'quarterToFinish'): string => {
  const values = rows.map((row) => row[key]).filter((v): v is number => typeof v === 'number');
  return values.length ? `${Math.min(...values)} to ${Math.max(...values)}, mean ${r2(values.reduce((a, b) => a + b, 0) / values.length)}` : 'none';
};
console.log(`first ${range('first')} | 90% ${range('ninety')} | last ${range('all')}`);
console.log(`resets ${range('resets')} | skippers ${range('skippers')} | unfinished ${rows.reduce((n, row) => n + Number(row.unfinished), 0)}`);
console.log(`start order kept ${range('gridToFinish')} | quarter-way order kept ${range('quarterToFinish')}`);
writeFileSync(
  new URL(`../docs/spikes/race-latest${scenario === 'wide' ? '' : `-${scenario}`}${cards ? (flat ? '-cards-flat' : '-cards') : ''}${deal.length > 0 ? '-trial' : ''}${wood > 0 ? '-wood' : ''}${events ? '-events' : ''}${pickups ? '' : '-nopickups'}${catchUp > 0 ? `-catchup${catchUp}` : ''}.json`, import.meta.url),
  JSON.stringify(
    { when: new Date().toISOString(), scenario, marbles, without, cards, flat, wood, events: events ? eventKinds : [], pickups, catchUp, materialTable, length: track.length, warnings: track.warnings, rows, pieces, cardTable, gainTable },
    null,
    2,
  ),
);
