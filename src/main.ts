import { SCENARIOS, buildScenario, type ScenarioName } from './core/scenarios.ts';
import { makeRandomSeedString } from './core/rng.ts';
import { TUNING } from './core/tuning.ts';
import { ENGINES, type EngineName } from './core/world.ts';
import { Stage } from './render/stage.ts';
import type { ReadyMessage, StartMessage, TickMessage } from './sim/worker.ts';

/**
 * The Stage page for Phase 0: the race, full window, nothing to click. Point an OBS Browser
 * Source at it. Options: ?scenario=wide|machines|water|pileup|jam|loop-tube|loop-open|skip  ?n=300  ?seed=TEXT
 * ?engine=compat|simd|deterministic  ?hud=0 to hide the readout  ?cards=1 for bots playing cards
 * ?wood=0.5 makes that share of the field wood, which floats.
 */
const params = new URLSearchParams(location.search);
const scenario = (SCENARIOS as string[]).includes(params.get('scenario') ?? '') ? (params.get('scenario') as ScenarioName) : 'wide';
const count = Math.max(1, Math.min(1000, Number(params.get('n') ?? 300) || 300));
const seed = params.get('seed') ?? makeRandomSeedString();
const engine = (params.get('engine') ?? 'compat') in ENGINES ? ((params.get('engine') ?? 'compat') as EngineName) : 'compat';
const showHud = params.get('hud') !== '0';
const cards = params.get('cards') === '1';
const wood = Math.max(0, Math.min(1, Number(params.get('wood') ?? 0) || 0));

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const hud = document.querySelector<HTMLElement>('#hud')!;
const warn = document.querySelector<HTMLElement>('#warn')!;
hud.hidden = !showHud;

const track = buildScenario(scenario);
const stage = new Stage(canvas, track, count, seed);
const fit = (): void => stage.resize(window.innerWidth, window.innerHeight);
window.addEventListener('resize', fit);
fit();

let prevP: Float32Array = new Float32Array(count * 3);
let prevR: Float32Array = new Float32Array(count * 4);
let currP: Float32Array = prevP;
let currR: Float32Array = prevR;
let prevM: Float32Array = new Float32Array(0);
let currM: Float32Array = prevM;
let currAt = performance.now();
let last: TickMessage | null = null;
const stepTimes: number[] = [];
const frameTimes: number[] = [];
let ticksSeen = 0;
let lateTicks = 0;

const worker = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' });
worker.onmessage = (event: MessageEvent<TickMessage | ReadyMessage>) => {
  const msg = event.data;
  if (msg.type === 'ready') stage.setWood(msg.wood);
  if (msg.type !== 'tick') return;
  const now = performance.now();
  // A tick that arrives more than half a tick late means the simulation fell behind real time.
  if (last && now - currAt > (1000 / TUNING.simHz) * 1.5) lateTicks++;
  prevP = last ? currP : msg.positions;
  prevR = last ? currR : msg.rotations;
  prevM = last ? currM : msg.movers;
  currM = msg.movers;
  currP = msg.positions;
  currR = msg.rotations;
  currAt = now;
  last = msg;
  ticksSeen++;
  stepTimes.push(msg.stepMs);
  if (stepTimes.length > 600) stepTimes.shift();
};
const start: StartMessage = { type: 'start', scenario, count, seed, engine, cards, wood };
worker.postMessage(start);

// A rolling-noise bed whose loudness follows the field's speed, to prove audio reaches OBS.
const audio = new AudioContext();
const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
const data = noise.getChannelData(0);
for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
const source = audio.createBufferSource();
source.buffer = noise;
source.loop = true;
const filter = audio.createBiquadFilter();
filter.type = 'bandpass';
filter.frequency.value = 420;
const gain = audio.createGain();
gain.gain.value = 0;
source.connect(filter).connect(gain).connect(audio.destination);
source.start();
window.addEventListener('pointerdown', () => void audio.resume());

const pct = (values: number[], p: number): number => {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};

let lastFrame = performance.now();
let hudAt = 0;
const frame = (now: number): void => {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  frameTimes.push(now - lastFrame);
  if (frameTimes.length > 240) frameTimes.shift();
  lastFrame = now;

  if (last) {
    const alpha = Math.min(1, (now - currAt) / (1000 / TUNING.simHz));
    stage.setGates(last.gateOpen);
    stage.setMovers(prevM, currM, alpha);
    stage.setEffects(last.effects);
    stage.draw(prevP, prevR, currP, currR, alpha, last.leaders, dt);
    // Mean speed of the field, from the last two ticks.
    let moved = 0;
    for (let i = 0; i < count * 3; i += 3) moved += Math.hypot(currP[i] - prevP[i], currP[i + 1] - prevP[i + 1], currP[i + 2] - prevP[i + 2]);
    const speed = (moved / count) * TUNING.simHz;
    gain.gain.setTargetAtTime(Math.min(0.25, speed * 0.03), audio.currentTime, 0.1);
  }

  if (showHud && now - hudAt > 250 && last) {
    hudAt = now;
    const fps = 1000 / (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length);
    hud.textContent = [
      `${scenario}  ${count} marbles  seed ${seed}  ${engine}`,
      `sim step  p50 ${pct(stepTimes, 0.5).toFixed(2)}  p95 ${pct(stepTimes, 0.95).toFixed(2)}  max ${Math.max(...stepTimes).toFixed(2)} ms  (budget ${(500 / TUNING.simHz).toFixed(1)})`,
      `render ${fps.toFixed(0)} fps  worst frame ${Math.max(...frameTimes).toFixed(0)} ms  late ticks ${lateTicks}/${ticksSeen}`,
      `finished ${last.finished}  resets ${last.resets}  skipped ${last.skippers}  nudges ${last.nudges}  t ${(last.tick / TUNING.simHz).toFixed(1)} s${cards ? `  cards played ${last.cardsFired}` : ''}`,
      `gpu ${stage.gpu.name}`,
      `audio ${audio.state}${audio.state === 'suspended' ? ' (click the page for sound)' : ''}`,
    ].join('\n');
  }
  const problems = [];
  if (stage.gpu.software) problems.push('Software rendering: turn on browser source hardware acceleration in OBS (Settings, Advanced).');
  if (stage.contextLost) problems.push('The graphics context was lost. Reload this source.');
  warn.hidden = problems.length === 0;
  warn.textContent = problems.join(' ');

  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// Debug hook, as in the studio's other web prototypes.
Object.assign(window, {
  game: {
    scenario,
    count,
    seed,
    engine,
    stats: () => ({
      stepP50: pct(stepTimes, 0.5),
      stepP95: pct(stepTimes, 0.95),
      stepMax: Math.max(...stepTimes),
      fps: 1000 / (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length),
      worstFrame: Math.max(...frameTimes),
      lateTicks,
      ticksSeen,
      finished: last?.finished ?? 0,
      resets: last?.resets ?? 0,
      gpu: stage.gpu,
      audio: audio.state,
    }),
  },
});
