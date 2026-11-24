/// <reference lib="webworker" />
import { CardBots, EventBots } from '../core/bots.ts';
import type { EventName } from '../core/events.ts';
import { buildScenario, type ScenarioName } from '../core/scenarios.ts';
import { TUNING } from '../core/tuning.ts';
import { loadRapier, Race, type EngineName } from '../core/world.ts';

/**
 * The simulation runs here on its own 60 Hz clock, so a throttled or stalled renderer never
 * slows a race. The page only draws what this sends.
 */
export interface StartMessage {
  type: 'start';
  scenario: ScenarioName;
  count: number;
  seed: string;
  engine: EngineName;
  /** Bots deal every marble two cards and play them. */
  cards: boolean;
  /** Share of the field made of wood. */
  wood: number;
  /** A stand-in crowd calls events. */
  events: boolean;
}

export interface ReadyMessage {
  type: 'ready';
  /** Which marbles are wood. */
  wood: boolean[];
}

export interface TickMessage {
  type: 'tick';
  tick: number;
  stepMs: number;
  positions: Float32Array;
  rotations: Float32Array;
  /** Leading marbles still racing, leader first. */
  leaders: number[];
  finished: number;
  resets: number;
  nudges: number;
  skippers: number;
  /** Whether each of the track's gates has lifted. */
  gateOpen: boolean[];
  /** xyz then xyzw for each of the track's moving pieces. */
  movers: Float32Array;
  /** EFFECT bits per marble: which card effects are on it now. */
  effects: Uint8Array;
  cardsFired: number;
  /** What is on the signboard, and whether it has started. */
  event: { name: EventName; running: boolean } | null;
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const TICK_MS = 1000 / TUNING.simHz;

ctx.onmessage = async (event: MessageEvent<StartMessage>) => {
  const msg = event.data;
  if (msg.type !== 'start') return;
  const R = await loadRapier(msg.engine);
  const race = new Race(R, buildScenario(msg.scenario), { count: msg.count, seed: msg.seed, woodShare: msg.wood });
  const bots = msg.cards ? new CardBots(race, msg.seed) : null;
  const crowd = msg.events ? new EventBots(race, msg.seed) : null;
  const ready: ReadyMessage = { type: 'ready', wood: race.materials.map((m) => m === 'wood') };
  ctx.postMessage(ready);

  let next = performance.now();
  const loop = (): void => {
    const now = performance.now();
    // After a long stall, do not try to catch up; carry on from now.
    if (now - next > 250) next = now;
    let steps = 0;
    while (now >= next && steps < 3) {
      const t0 = performance.now();
      bots?.step();
      crowd?.step();
      race.step();
      const stepMs = performance.now() - t0;
      next += TICK_MS;
      steps++;
      const positions = race.positions.slice();
      const rotations = race.rotations.slice();
      const movers = race.moverPoses.slice();
      const effects = race.effects.slice();
      const leaders = race
        .standings()
        .filter((i) => race.states[i].finishedTick < 0)
        .slice(0, 8);
      const out: TickMessage = {
        type: 'tick',
        tick: race.tick,
        stepMs,
        positions,
        rotations,
        leaders,
        finished: race.finishOrder.length,
        resets: race.states.reduce((n, s) => n + s.resets, 0),
        nudges: race.nudgeCount,
        skippers: race.states.reduce((n, s) => n + (s.skips > 0 ? 1 : 0), 0),
        gateOpen: race.gateOpen.slice(),
        movers,
        effects,
        cardsFired: race.fired.length,
        event: race.event ? { name: race.event.name, running: race.tick >= race.event.starts } : null,
      };
      ctx.postMessage(out, [positions.buffer, rotations.buffer, movers.buffer, effects.buffer]);
    }
    setTimeout(loop, 1);
  };
  loop();
};
