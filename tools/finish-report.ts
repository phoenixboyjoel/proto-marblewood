/**
 * How a race ends. `npm run finish -- --scenario wide --races 10`.
 *   --scenario NAME   default wide
 *   --course NAME     courses/NAME.json, a course saved from the editor, in place of a scenario
 *   --marbles N       default 300
 *   --races N         seeds to run, default 10; the same seeds as `npm run race`
 * For each race: by how much it was won, in seconds and in marble widths, and whether that is a
 * photo finish; how many marbles came home in the same tick as another, and how many places the
 * line settles that the tick alone would have given to the lower number; who led at each split
 * and where they finished; how many rows of the stands were filled.
 * Writes docs/spikes/finish-latest.json for the wide course and finish-latest-NAME.json otherwise.
 */
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { buildScenario, SCENARIOS, type ScenarioName } from '../src/core/scenarios.ts';
import { standRows } from '../src/core/stands.ts';
import { TUNING } from '../src/core/tuning.ts';
import { loadRapier, Race } from '../src/core/world.ts';
import { courseTrack } from './course-file.ts';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const saved = arg('course', '');
const scenario = saved ? `course-${saved}` : arg('scenario', 'wide');
const marbles = Number(arg('marbles', '300'));
const races = Number(arg('races', '10'));
const HZ = TUNING.simHz;
const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;
const r3 = (n: number): number => Math.round(n * 1000) / 1000;

const R = await loadRapier('simd');
if (!saved && !(SCENARIOS as string[]).includes(scenario)) {
  console.error(`There is no scenario "${scenario}". There are: ${SCENARIOS.join(', ')}.`);
  process.exit(1);
}
const track = saved ? courseTrack(saved) : buildScenario(scenario as ScenarioName);
console.log(`${scenario}: ${r1(track.length)} units long, ${marbles} marbles; a win by under ${TUNING.photoFinishSeconds} s is a photo finish`);
for (const warning of track.warnings) console.log(`RULE ${warning}`);
if (!track.line) console.log('this track has no finish line, only a box: finishes are timed to the tick');

const rows: Record<string, number | string | boolean | null>[] = [];
for (let run = 0; run < races; run++) {
  const race = new Race(R, track, { count: marbles, seed: `report-${run}` });
  const times: number[] = [];
  while (!race.over()) {
    const t0 = performance.now();
    race.step();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const order = race.finishOrder;
  const place = new Map(race.standings().map((m, k) => [m, k + 1] as const));
  // Marbles that came home in the same tick as another.
  const perTick = new Map<number, number>();
  for (const m of order) perTick.set(race.states[m].finishedTick, (perTick.get(race.states[m].finishedTick) ?? 0) + 1);
  const shared = order.filter((m) => (perTick.get(race.states[m].finishedTick) ?? 0) > 1).length;
  // What the order was before the line: by tick, and within a tick by the marble's number.
  const byNumber = order.slice().sort((a, b) => race.states[a].finishedTick - race.states[b].finishedTick || a - b);
  const moved = order.filter((m, k) => byNumber[k] !== m).length;
  const margin = race.margin();
  const row: Record<string, number | string | boolean | null> = {
    seed: `report-${run}`,
    home: order.length,
    winner: order.length > 0 ? r2(race.crossed[order[0]] / HZ) : null,
    // By how much the race was won.
    marginSeconds: margin ? r3(margin.seconds) : null,
    marginWidths: margin ? r2(margin.widths) : null,
    photo: margin ? margin.seconds < TUNING.photoFinishSeconds : null,
    // Second to third.
    nextSeconds: order.length > 2 ? r3((race.crossed[order[2]] - race.crossed[order[1]]) / HZ) : null,
    sameTick: shared,
    placesSettledByLine: moved,
    winnerSettledByLine: order.length > 0 && byNumber[0] !== order[0],
  };
  race.splits.forEach((_, k) => {
    const through = race.splitOrder[k];
    const ticks = race.splitTicks[k];
    row[`split${k + 1}`] = through.length > 0 ? r1(ticks[through[0]] / HZ) : null;
    // Where the marble that led here finished.
    row[`split${k + 1}LeaderPlace`] = through.length > 0 ? (place.get(through[0]) ?? null) : null;
    // How far back the fifth through was.
    row[`split${k + 1}ToFifth`] = through.length >= 5 ? r1((ticks[through[4]] - ticks[through[0]]) / HZ) : null;
  });
  row.rows = standRows(order.length);
  row.stepP99 = r2(times[Math.floor(times.length * 0.99)]);
  rows.push(row);
  race.free();
}
console.table(rows);
const photos = rows.filter((r) => r.photo === true).length;
console.log(`photo finishes: ${photos} of ${rows.length}`);
const name = scenario === 'wide' ? 'finish-latest.json' : `finish-latest-${scenario}.json`;
writeFileSync(new URL(`../docs/spikes/${name}`, import.meta.url), JSON.stringify({ when: new Date().toISOString(), scenario, marbles, rows }, null, 2));
