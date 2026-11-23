/**
 * Spike 1: physics in the worst case. Run with `npm run bench -- --marbles 300`.
 *   --marbles N        field size (default 300)
 *   --seconds S        simulated seconds per run (default 20)
 *   --engine NAME      compat | simd | deterministic | all (default all)
 *   --only NAME        load | seams | loops | repeat
 * Writes docs/spikes/bench-latest.json.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { readGlbMesh } from '../src/core/glb.ts';
import { merged, placed, sweep, troughProfile, welded, withoutEndCaps, type Mesh } from '../src/core/mesh.ts';
import { buildScenario, type ScenarioName } from '../src/core/scenarios.ts';
import { line } from '../src/core/track.ts';
import { TUNING } from '../src/core/tuning.ts';
import { dot, norm, type V3 } from '../src/core/vec.ts';
import { ENGINES, loadRapier, marbleBody, newWorld, Race, trimeshCollider, type EngineName, type Rapier } from '../src/core/world.ts';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const marbles = Number(arg('marbles', '300'));
const seconds = Number(arg('seconds', '20'));
const engineArg = arg('engine', 'all');
const only = arg('only', '');
const engines = (engineArg === 'all' ? Object.keys(ENGINES) : [engineArg]) as EngineName[];
const FRAME_MS = 1000 / TUNING.simHz;

const pct = (sorted: number[], p: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
const r2 = (n: number): number => Math.round(n * 100) / 100;

interface LoadResult {
  engine: string;
  scenario: string;
  marbles: number;
  substeps: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
  overHalfFrame: number;
  overFrame: number;
  ticks: number;
  finished: number;
  escaped: number;
  stallResets: number;
  nudges: number;
  /** Ticks (from 0) whose step took longer than a whole frame. */
  slowTicks: string;
}

function load(R: Rapier, engine: string, scenario: ScenarioName, substeps: number): LoadResult {
  const race = new Race(R, buildScenario(scenario), { count: marbles, seed: 'bench', substeps });
  const ticks = seconds * TUNING.simHz;
  const times: number[] = [];
  for (let i = 0; i < ticks; i++) {
    const t0 = performance.now();
    race.step();
    times.push(performance.now() - t0);
  }
  const sorted = times.slice().sort((a, b) => a - b);
  const result: LoadResult = {
    engine,
    scenario,
    marbles,
    substeps,
    p50: r2(pct(sorted, 0.5)),
    p95: r2(pct(sorted, 0.95)),
    p99: r2(pct(sorted, 0.99)),
    max: r2(sorted[sorted.length - 1]),
    overHalfFrame: times.filter((t) => t > FRAME_MS / 2).length,
    overFrame: times.filter((t) => t > FRAME_MS).length,
    ticks,
    finished: race.finishOrder.length,
    // The pad and funnel are walled above the heap, so a kill here means a marble went through
    // the surface or over the low walls of the trough further down.
    escaped: race.states.filter((s) => s.lastReset === 'kill').length,
    stallResets: race.states.reduce((n, s) => n + (s.lastReset === 'stuck' ? s.resets : 0), 0),
    nudges: race.nudgeCount,
    slowTicks: times
      .map((t, i) => (t > FRAME_MS ? i : -1))
      .filter((i) => i >= 0)
      .join(' '),
  };
  race.free();
  return result;
}

interface SeamResult {
  mode: string;
  maxNormalSpeed: number;
  bumpTicks: number;
  ticks: number;
  reachedEnd: boolean;
}

/** One marble down a slope of 14 Kenney `slant-a` tiles, built five ways, plus a swept control. */
function seams(R: Rapier): SeamResult[] {
  const piece = readGlbMesh(readFileSync(new URL('../public/kit/slant-a.glb', import.meta.url)));
  const tiles = 14;
  const pieces: Mesh[] = [];
  for (let k = 0; k < tiles; k++) pieces.push(placed(piece, [0, 0.25 * k, k]));
  const all = merged(pieces);
  // The same slope as one swept surface: trough floor sits 0.25 above the tile base.
  const swept = sweep(line([0, 0.25 * tiles + 0.125, tiles - 0.5], [0, 0.125, -0.5], tiles * 2), troughProfile());
  const open = welded(merged(Array.from({ length: tiles }, (_, k) => placed(withoutEndCaps(piece), [0, 0.25 * k, k]))));
  // A flat ramp: no trough sides, so anything measured here is the triangle edges alone.
  const flatProfile = (): [number, number][] => [
    [-1, 0.3],
    [-1, 0],
    [1, 0],
    [1, 0.3],
  ];
  const flat = welded(sweep(line([0, 0.25 * tiles + 0.125, tiles - 0.5], [0, 0.125, -0.5], tiles * 2), flatProfile));
  const builds: [string, Mesh[], boolean][] = [
    ['flat ramp, no fix', [flat], false],
    ['flat ramp + FIX_INTERNAL_EDGES', [flat], true],
    ['kit tiles, separate colliders', pieces, false],
    ['kit tiles, welded, no fix', [welded(all)], false],
    ['kit tiles, welded + fix', [welded(all)], true],
    ['kit tiles, end faces removed, welded + fix', [open], true],
    ['swept trough + fix', [welded(swept)], true],
  ];
  const normal: V3 = norm([0, 1, -0.25]);
  const out: SeamResult[] = [];
  for (const [mode, meshes, fix] of builds) {
    let worst = 0;
    let bumps = 0;
    let ticks = 0;
    let reached = true;
    for (const x0 of [0, 0.08, -0.15]) {
      const world = newWorld(R, TUNING.substeps);
      for (const m of meshes) trimeshCollider(R, world, m, fix);
      const { body } = marbleBody(R, world, [x0, 0.25 * (tiles - 1) + 0.6, tiles - 1.2], TUNING.ccd);
      let settled = false;
      for (let i = 0; i < 20 * TUNING.simHz * TUNING.substeps; i++) {
        world.step();
        const p = body.translation();
        const v = body.linvel();
        if (p.z < 0) break;
        if (p.y < -2) {
          reached = false;
          break;
        }
        if (!settled) {
          settled = p.z < tiles - 2.5;
          continue;
        }
        const vn = Math.abs(dot([v.x, v.y, v.z], normal));
        worst = Math.max(worst, vn);
        if (vn > 0.15) bumps++;
        ticks++;
      }
      world.free();
    }
    out.push({ mode, maxNormalSpeed: r2(worst), bumpTicks: bumps, ticks, reachedEnd: reached });
  }
  return out;
}

interface LoopResult {
  scenario: string;
  marbles: number;
  finished: number;
  fellOut: number;
  stuck: number;
  firstFinishSeconds: number | null;
}

function loops(R: Rapier): LoopResult[] {
  const out: LoopResult[] = [];
  for (const scenario of ['loop-tube-unassisted', 'loop-open-unassisted', 'loop-tube', 'loop-open'] as const) {
    const count = 20;
    const race = new Race(R, buildScenario(scenario), { count, seed: 'loop' });
    for (let i = 0; i < 25 * TUNING.simHz; i++) race.step();
    const first = race.finishOrder.length > 0 ? race.states[race.finishOrder[0]].finishedTick / TUNING.simHz : null;
    out.push({
      scenario,
      marbles: count,
      finished: race.finishOrder.length,
      fellOut: race.states.filter((s) => s.lastReset === 'kill').length,
      stuck: race.states.filter((s) => s.lastReset === 'stuck').length,
      firstFinishSeconds: first === null ? null : r2(first),
    });
    race.free();
  }
  return out;
}

/** Same seed twice on this machine: do the marbles end in the same places? */
function repeat(R: Rapier): { identical: boolean; maxDifference: number } {
  const run = (): Float32Array => {
    const race = new Race(R, buildScenario('pileup'), { count: marbles, seed: 'repeat' });
    for (let i = 0; i < 10 * TUNING.simHz; i++) race.step();
    const copy = race.positions.slice();
    race.free();
    return copy;
  };
  const a = run();
  const b = run();
  let worst = 0;
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
  return { identical: worst === 0, maxDifference: worst };
}

const report: Record<string, unknown> = {
  when: new Date().toISOString(),
  node: process.version,
  cpu: (await import('node:os')).cpus()[0].model,
  frameMs: r2(FRAME_MS),
};

if (!only || only === 'load') {
  const rows: LoadResult[] = [];
  for (const engine of engines) {
    const R = await loadRapier(engine);
    for (const scenario of ['pileup', 'jam'] as const) {
      // Warm the JIT and the WASM before measuring.
      new Race(R, buildScenario(scenario), { count: 50, seed: 'warm' }).step();
      for (const substeps of [1, 2]) rows.push(load(R, engine, scenario, substeps));
    }
  }
  console.log(`\nLoad: ${marbles} marbles, ${seconds} s simulated, step time in ms (a frame is ${r2(FRAME_MS)} ms)`);
  console.table(rows);
  report.load = rows;
}

const R = await loadRapier(engines[0]);
if (!only || only === 'seams') {
  const rows = seams(R);
  console.log('\nSeams: one marble down 14 slant tiles, speed along the surface normal (0 is perfectly smooth)');
  console.table(rows);
  report.seams = rows;
}
if (!only || only === 'loops') {
  const rows = loops(R);
  console.log('\nLoops: 20 marbles, 25 s');
  console.table(rows);
  report.loops = rows;
}
if (!only || only === 'repeat') {
  const result = repeat(R);
  console.log('\nRepeat: same seed twice, 10 s:', result);
  report.repeat = result;
}

if (!only) writeFileSync(new URL('../docs/spikes/bench-latest.json', import.meta.url), JSON.stringify(report, null, 2));
