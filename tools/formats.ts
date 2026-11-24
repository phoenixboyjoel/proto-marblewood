/**
 * Run a format as a session and say how it went. `npm run formats -- heats|endurance|relay`.
 *   --seeds N      sessions to run, default 3
 *   --entrants N   heats only: how many are dealt into heats of 300, default 600
 *   --marbles N    endurance and relay: the field, default 300
 * Writes docs/spikes/format-NAME.json.
 */
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { Endurance, Heats, Relay, type Format } from '../src/core/formats.ts';
import { buildScenario } from '../src/core/scenarios.ts';
import { TUNING } from '../src/core/tuning.ts';
import { loadRapier } from '../src/core/world.ts';

const which = process.argv[2] ?? 'heats';
const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const seeds = Number(arg('seeds', '3'));
const entrants = Number(arg('entrants', '600'));
const marbles = Number(arg('marbles', '300'));
const HZ = TUNING.simHz;
const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Spearman rank correlation of two orderings of the same things. 1 means identical order. */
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

/** Run a format to its end, timing every step. */
function run(format: Format): number[] {
  const times: number[] = [];
  while (!format.over) {
    const t0 = performance.now();
    format.step();
    times.push(performance.now() - t0);
  }
  return times.sort((a, b) => a - b);
}
const p99 = (sorted: number[]): number => r2(sorted[Math.floor(sorted.length * 0.99)]);

const R = await loadRapier('simd');
const rows: Record<string, number | string | null>[] = [];

if (which === 'heats') {
  const track = buildScenario('wide');
  console.log(`heats: ${entrants} entrants in heats of 300 on the wide course, then a final`);
  for (let s = 0; s < seeds; s++) {
    const session = new Heats(R, track, { entrants, heat: 300, seed: `heats-${s}` });
    const times = run(session);
    const final = session.results[session.results.length - 1];
    const heats = session.results.slice(0, -1);
    // Where each finalist came in their heat, set against where they came in the final.
    const heatPlace = new Map<number, number>();
    for (const heat of heats) heat.order.forEach((id, place) => heatPlace.set(id, place));
    const byHeat = final.order.slice().sort((a, b) => (heatPlace.get(a) ?? 0) - (heatPlace.get(b) ?? 0));
    rows.push({
      seed: `heats-${s}`,
      rounds: session.results.length,
      through: session.through,
      heatSeconds: heats.map((h) => r1(h.seconds)).join(' '),
      finalSeconds: r1(final.seconds),
      // The whole session, with the pauses between rounds.
      sessionSeconds: r1(session.results.reduce((sum, r) => sum + r.seconds, 0) + (session.results.length - 1) * TUNING.roundPauseSeconds),
      winnerHeatPlace: (heatPlace.get(final.order[0]) ?? 0) + 1,
      // 1 means the final finished in the order its marbles finished their heats: it was a replay.
      heatToFinal: r2(rankCorrelation(byHeat, final.order)),
      // Of the ten best in the final, how many had been in the first ten of their heat.
      topTenFromHeatTopTen: final.order.slice(0, 10).filter((id) => (heatPlace.get(id) ?? 99) < 10).length,
      stepP99: p99(times),
    });
  }
} else if (which === 'endurance') {
  const track = buildScenario('funnel');
  console.log(`endurance: ${marbles} marbles into a funnel whose swirl runs down over ${TUNING.funnelDrainSeconds} s; the last to drop wins`);
  for (let s = 0; s < seeds; s++) {
    const round = new Endurance(R, track, { count: marbles, seed: `endurance-${s}` });
    const times = run(round);
    const drops = round.dropped.filter((t) => t >= 0).sort((a, b) => a - b);
    const result = round.standings();
    const byEntry = round.entrants.slice().sort((a, b) => (round.entered[a] < 0 ? Infinity : round.entered[a]) - (round.entered[b] < 0 ? Infinity : round.entered[b]));
    rows.push({
      seed: `endurance-${s}`,
      seconds: r1(round.race.tick / HZ),
      firstDrop: drops.length ? r1(drops[0] / HZ) : null,
      halfDropped: drops.length >= marbles / 2 ? r1(drops[Math.floor(marbles / 2)] / HZ) : null,
      lastDrop: drops.length ? r1(drops[drops.length - 1] / HZ) : null,
      stillCircling: marbles - drops.length,
      // How long the last ten took to go, once only ten were left.
      lastTenSeconds: drops.length >= 10 ? r1((drops[drops.length - 1] - drops[drops.length - 10]) / HZ) : null,
      // 1 means the first onto the funnel were the last to drop: decided on the way in.
      // -1 means the first on were the first off: a queue.
      entryToResult: r2(rankCorrelation(byEntry, result)),
      resets: round.race.states.reduce((n, st) => n + st.resets, 0),
      stepP99: p99(times),
    });
  }
} else {
  const track = buildScenario('sprint');
  console.log(`relay: ${marbles} marbles in teams of ${TUNING.relayLegs} on the sprint course (${r1(track.length)} units)`);
  for (let s = 0; s < seeds; s++) {
    const round = new Relay(R, track, { count: marbles, seed: `relay-${s}` });
    // Lead changes, and the order of teams after the first leg, as it runs.
    let leader = -1;
    let leadChanges = 0;
    const times: number[] = [];
    while (!round.over) {
      const t0 = performance.now();
      round.step();
      times.push(performance.now() - t0);
      if (round.race.tick % 6 !== 0 || round.teamOrder.length > 0) continue;
      const front = round.teamStandings()[0];
      if (front !== leader) {
        if (leader >= 0) leadChanges++;
        leader = front;
      }
    }
    times.sort((a, b) => a - b);
    const teams = round.teams.length;
    const home = round.teamOrder.map((t) => round.splits[t][round.splits[t].length - 1] / HZ);
    const afterFirstLeg = Array.from({ length: teams }, (_, t) => t).sort((a, b) => (round.splits[a][0] ?? Infinity) - (round.splits[b][0] ?? Infinity));
    rows.push({
      seed: `relay-${s}`,
      teams,
      home: round.teamOrder.length,
      firstLeg: r1(Math.min(...round.splits.map((sp) => sp[0] ?? Infinity)) / HZ),
      first: home.length ? r1(home[0]) : null,
      ninety: home.length >= Math.ceil(teams * 0.9) ? r1(home[Math.ceil(teams * 0.9) - 1]) : null,
      last: home.length === teams ? r1(home[home.length - 1]) : null,
      leadChanges,
      // 1 means the order after the first leg was the order at the end: the other legs changed nothing.
      firstLegToFinish: round.teamOrder.length === teams ? r2(rankCorrelation(afterFirstLeg, round.teamOrder)) : null,
      winnerAfterFirstLeg: round.teamOrder.length ? afterFirstLeg.indexOf(round.teamOrder[0]) + 1 : null,
      resets: round.race.states.reduce((n, st) => n + st.resets, 0),
      stepP99: p99(times),
    });
  }
}
console.table(rows);
writeFileSync(new URL(`../docs/spikes/format-${which}.json`, import.meta.url), JSON.stringify({ when: new Date().toISOString(), format: which, rows }, null, 2));
