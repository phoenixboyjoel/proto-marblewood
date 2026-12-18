import { CARDS_PER_RACE, EFFECT, type CardName } from './cards.ts';
import type { EventName, EventState } from './events.ts';
import type { Mesh } from './mesh.ts';
import { applyReset, newMarbleState, updateProgress, type MarbleState, type ProgressEvent, type Rules } from './progress.ts';
import { PRNG } from './rng.ts';
import { seatAt, seatPlace } from './stands.ts';
import { pastLine, type Mover, type MoverKind, type PadKind, type Sample, type Track } from './track.ts';
import { TUNING } from './tuning.ts';
import { add, dist, scale, type V3 } from './vec.ts';
import { submerged, waterPush, type Material } from './water.ts';

export type Rapier = typeof import('@dimforge/rapier3d-compat');
type World = InstanceType<Rapier['World']>;
type RigidBody = ReturnType<World['createRigidBody']>;
type Collider = ReturnType<World['createCollider']>;

export const ENGINES = {
  compat: '@dimforge/rapier3d-compat',
  simd: '@dimforge/rapier3d-simd-compat',
  deterministic: '@dimforge/rapier3d-deterministic-compat',
} as const;
export type EngineName = keyof typeof ENGINES;

export async function loadRapier(engine: EngineName = 'compat'): Promise<Rapier> {
  // The three builds share one API; only the WASM inside differs.
  const mod = (await (engine === 'simd'
    ? import('@dimforge/rapier3d-simd-compat')
    : engine === 'deterministic'
      ? import('@dimforge/rapier3d-deterministic-compat')
      : import('@dimforge/rapier3d-compat'))) as unknown as { default?: Rapier } & Rapier;
  const R = mod.default ?? mod;
  await R.init();
  return R;
}

export interface RaceOptions {
  count: number;
  seed: string | number;
  rules?: Rules;
  /** Off only to measure what the flag buys. */
  fixInternalEdges?: boolean;
  ccd?: boolean;
  substeps?: number;
  /** Shake marbles that stop making progress. On by default. */
  nudges?: boolean;
  /**
   * Which of them are sent up off the floor by it: `front`, only those with no marble touching
   * them ahead, the rest being shoved along the floor; or `all`, as it was. Default nudgeFront.
   */
  shake?: 'front' | 'all';
  /** Kinds of moving piece to leave out, to measure what each one does. */
  without?: MoverKind[];
  /** Off to race a course as if it had no pickups on it. */
  pickups?: boolean;
  /** Share of the field made of wood, which floats. The rest is glass, which sinks. Only matters in water. */
  woodShare?: number;
  /** Off to measure what "stronger at the back" does: every card is then worth the same anywhere. */
  cardScaling?: boolean;
  /** How hard the back of the field is pushed: speed added a second to a marble catchUpShare behind the leader. Default catchUp, which is none. */
  catchUp?: number;
  /**
   * Seconds after the first marble home at which the race is over; null for never, when a format
   * decides for itself. Default raceEndSeconds.
   */
  endSeconds?: number | null;
  /** Hard stop, in seconds. Default raceCapSeconds. */
  capSeconds?: number;
  /** Every current on the track runs down to funnelFloor of its speed over this many seconds. */
  drainSeconds?: number;
}

export function trimeshCollider(R: Rapier, world: World, mesh: Mesh, fixInternalEdges: boolean): Collider {
  const desc = R.ColliderDesc.trimesh(
    new Float32Array(mesh.positions),
    new Uint32Array(mesh.indices),
    fixInternalEdges ? R.TriMeshFlags.FIX_INTERNAL_EDGES : undefined,
  )
    .setFriction(TUNING.trackFriction)
    .setRestitution(TUNING.trackRestitution)
    .setRestitutionCombineRule(R.CoefficientCombineRule.Min);
  return world.createCollider(desc);
}

export function marbleBody(R: Rapier, world: World, p: V3, ccd: boolean): { body: RigidBody; collider: Collider } {
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(p[0], p[1], p[2])
      .setLinearDamping(TUNING.linearDamping)
      .setAngularDamping(TUNING.angularDamping)
      .setCcdEnabled(ccd)
      .setCanSleep(false),
  );
  const collider = world.createCollider(
    R.ColliderDesc.ball(TUNING.marbleRadius)
      .setDensity(TUNING.marbleDensity)
      .setFriction(TUNING.marbleFriction)
      .setRestitution(TUNING.marbleRestitution),
    body,
  );
  return { body, collider };
}

export function newWorld(R: Rapier, substeps: number): World {
  const world = new R.World({ x: 0, y: TUNING.gravity, z: 0 });
  world.timestep = 1 / (TUNING.simHz * substeps);
  world.integrationParameters.numSolverIterations = TUNING.solverIterations;
  return world;
}

/** A race on one track. The only place that talks to Rapier; nothing here knows about rendering. */
export class Race {
  readonly track: Track;
  readonly count: number;
  readonly states: MarbleState[];
  /** xyz per marble, refreshed every tick. */
  readonly positions: Float32Array;
  /** xyzw per marble, refreshed every tick. */
  readonly rotations: Float32Array;
  readonly finishOrder: number[] = [];
  /**
   * When each marble crossed the line, in ticks and parts of a tick; -1 until it has. Marbles
   * home in the same tick are placed by this, not by their number.
   */
  readonly crossed: number[] = [];
  /** The seat each marble has in the stands, or -1 while it races. */
  readonly seats: number[] = [];
  /** Where every marble was at the moment the winner crossed the line: xyz each. The photo. */
  photo: Float32Array | null = null;
  /** The split lines, as `remaining`; for each, the marbles through it in order, and the tick each went through (-1 until it has). */
  readonly splits: number[];
  readonly splitOrder: number[][];
  readonly splitTicks: number[][];
  private readonly splitsPassed: number[] = [];
  /** Where each finished marble crossed, and where its seat is. */
  private readonly homeAt: (V3 | null)[] = [];
  private readonly seatPos: (V3 | null)[] = [];
  private cheerUntil = 0;
  tick = 0;

  private readonly world: World;
  private readonly trackCollider: Collider;
  private readonly bodies: RigidBody[] = [];
  private readonly colliders: Collider[] = [];
  private readonly marbleHandles = new Set<number>();
  /** Which marble a collider is, by its handle. */
  private readonly marbleOf = new Map<number, number>();
  private readonly shakeFront: boolean;
  private readonly marbleByHandle = new Map<number, number>();
  /** The cards each marble holds, and which of them it has armed, in the order it armed them. */
  readonly loadouts: CardName[][] = [];
  private readonly armed: CardName[][] = [];
  /** How many of the track's markers each marble has passed. */
  readonly markersPassed: number[] = [];
  /** Every card that fired: when, whose, which, and how much its place behind the leader was worth. */
  readonly fired: { tick: number; marble: number; card: CardName; scale: number }[] = [];
  /** Falls a Safety Net caught. */
  netsUsed = 0;
  /** EFFECT bits per marble, for drawing. Refreshed every tick. */
  readonly effects: Uint8Array;
  /** EFFECT bits per marble: the cards it has armed that have not fired yet. For drawing: nothing here reads it. */
  readonly armedBits: Uint8Array;
  /**
   * How much of each marble is under water this tick, 0 dry to 255 right under. For whoever
   * draws the race (a splash as it goes in, a wake while it is in); the race itself reads `submerged`.
   */
  readonly wet: Uint8Array;
  private readonly shieldUntil: number[] = [];
  private readonly massUntil: number[] = [];
  private readonly massKind: (CardName | null)[] = [];
  private readonly flashUntil: number[] = [];
  private readonly flashKind: number[] = [];
  private readonly net: boolean[] = [];
  private readonly cardScaling: boolean;
  private readonly catchUp: number;
  private readonly gateColliders: Collider[] = [];
  private readonly gateFirstArrival: number[] = [];
  /** Whether each of the track's gates has lifted. */
  readonly gateOpen: boolean[] = [];
  /** The tick each gate lifted on, and how many marbles were at it. */
  readonly gateOpenedAt: number[] = [];
  readonly gateWaiting: number[] = [];
  /** What each marble is made of. */
  readonly materials: Material[] = [];
  /** How many times a marble has rolled onto each kind of pickup. */
  readonly padHits: Record<PadKind, number> = { speed: 0, felt: 0, trampoline: 0, paint: 0 };
  /** The pickup each marble is on now, or -1. */
  private readonly onPad: number[] = [];
  private readonly painted: boolean[] = [];
  private readonly pickups: boolean;
  /** Marbles kept off the track until a format lets them go. */
  private readonly held: boolean[] = [];
  private readonly endSeconds: number | null;
  private readonly capSeconds: number;
  private readonly drainSeconds: number;
  /** The crowd event announced or running now, and every one there has been. */
  event: EventState | null = null;
  /**
   * The gate an "open gate" that has been called will lift, or -1. From the call it is the
   * crowd's: it stays down until the event starts and lifts then. Left to itself it lifted
   * inside the announcement, and the event came to a gate already up and did nothing: with a
   * dozen marbles, three calls in four or more on every course with a gate.
   */
  private gateCalled = -1;
  readonly eventLog: EventState[] = [];
  private eventsAllowedFrom = 0;
  /** The track's moving pieces that are in this race. */
  readonly movers: Mover[];
  /** xyz then xyzw per mover, refreshed every tick. */
  readonly moverPoses: Float32Array;
  /** How many times each triggered mover has run. */
  readonly moverRuns: number[] = [];
  private readonly moverBodies: RigidBody[] = [];
  private readonly moverLast: V3[] = [];
  /** Seconds into its run for each triggered mover; 0 while it rests. */
  private readonly moverClock: number[] = [];
  private readonly moverFirstAboard: number[] = [];
  /** Moving floors: a marble on one of these is on the track. */
  private readonly carriers: Collider[] = [];
  private readonly rules: Rules;
  private readonly substeps: number;
  private readonly nudges: boolean;
  private readonly rng: PRNG;
  nudgeCount = 0;
  /** Shakes that sent nothing up: a marble waiting behind another, shoved along the floor. */
  shoveCount = 0;
  /** Times a stall reset was held back because the marble was in a queue. */
  queueWaits = 0;

  constructor(R: Rapier, track: Track, options: RaceOptions) {
    this.track = track;
    this.count = options.count;
    this.rules = options.rules ?? { skips: 'legal' };
    this.substeps = options.substeps ?? TUNING.substeps;
    this.world = newWorld(R, this.substeps);
    this.trackCollider = trimeshCollider(R, this.world, track.collider, options.fixInternalEdges ?? true);
    for (const gate of track.gates) {
      const half = gate.yaw / 2;
      this.gateColliders.push(
        this.world.createCollider(
          R.ColliderDesc.cuboid(gate.half + 0.3, 0.6, 0.06)
            .setTranslation(gate.pos[0], gate.pos[1], gate.pos[2])
            .setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) })
            .setFriction(TUNING.trackFriction)
            .setRestitution(0),
        ),
      );
      this.gateOpen.push(false);
      this.gateFirstArrival.push(-1);
    }
    for (const peg of track.pegs) {
      this.world.createCollider(
        R.ColliderDesc.cylinder(peg.halfHeight, peg.radius)
          .setTranslation(peg.pos[0], peg.pos[1], peg.pos[2])
          .setFriction(TUNING.trackFriction)
          .setRestitution(TUNING.pegRestitution),
      );
    }
    const without = options.without ?? [];
    this.movers = track.movers.filter((m) => !without.includes(m.kind));
    this.moverPoses = new Float32Array(this.movers.length * 7);
    for (const mover of this.movers) {
      const start = mover.pose(0);
      const body = this.world.createRigidBody(
        R.RigidBodyDesc.kinematicPositionBased()
          .setTranslation(start.pos[0], start.pos[1], start.pos[2])
          .setRotation({ x: start.rot[0], y: start.rot[1], z: start.rot[2], w: start.rot[3] }),
      );
      for (const part of mover.parts) {
        if (part.ghost) continue;
        const desc =
          part.shape === 'box'
            ? R.ColliderDesc.cuboid(part.size[0], part.size[1], part.size[2])
            : part.shape === 'ball'
              ? R.ColliderDesc.ball(part.size[0])
              : R.ColliderDesc.cylinder(part.size[1], part.size[0]);
        const collider = this.world.createCollider(
          desc.setTranslation(part.pos[0], part.pos[1], part.pos[2]).setFriction(TUNING.moverFriction).setRestitution(TUNING.moverRestitution),
          body,
        );
        if (part.carries) this.carriers.push(collider);
      }
      this.moverBodies.push(body);
      this.moverLast.push(start.pos);
      this.moverClock.push(0);
      this.moverFirstAboard.push(-1);
      this.moverRuns.push(0);
    }
    this.positions = new Float32Array(this.count * 3);
    this.rotations = new Float32Array(this.count * 4);
    this.states = [];
    this.splits = TUNING.splitShares.map((share) => track.length * (1 - share));
    this.splitOrder = this.splits.map(() => []);
    this.splitTicks = this.splits.map(() => new Array<number>(this.count).fill(-1));

    const rng = new PRNG(options.seed);
    // Its own stream, so dealing materials does not change where anything starts.
    const materialRng = new PRNG(`${options.seed}-materials`);
    const woodShare = options.woodShare ?? 0;
    this.rng = rng;
    this.nudges = options.nudges ?? true;
    this.shakeFront = (options.shake ?? (TUNING.nudgeFront ? 'front' : 'all')) === 'front';
    this.cardScaling = options.cardScaling ?? true;
    this.catchUp = options.catchUp ?? TUNING.catchUp;
    this.pickups = options.pickups ?? true;
    this.endSeconds = options.endSeconds === undefined ? TUNING.raceEndSeconds : options.endSeconds;
    this.capSeconds = options.capSeconds ?? TUNING.raceCapSeconds;
    this.drainSeconds = options.drainSeconds ?? 0;
    this.effects = new Uint8Array(this.count);
    this.armedBits = new Uint8Array(this.count);
    this.wet = new Uint8Array(this.count);
    const sp = track.spawn;
    const up: V3 = [0, 1, 0];
    for (let i = 0; i < this.count; i++) {
      const perLayer = Math.ceil(this.count / sp.layers);
      const layer = Math.floor(i / perLayer);
      const inLayer = i % perLayer;
      const col = inLayer % sp.columns;
      const row = Math.floor(inLayer / sp.columns);
      const jitter = (): number => (rng.next() - 0.5) * sp.spacing * 0.15;
      let p = add(sp.origin, scale(sp.across, (col - (sp.columns - 1) / 2) * sp.spacing + jitter()));
      p = add(p, scale(sp.back, row * sp.spacing + jitter()));
      p = add(p, scale(up, sp.lift + layer * sp.spacing));
      const { body, collider } = marbleBody(R, this.world, p, options.ccd ?? TUNING.ccd);
      this.bodies.push(body);
      this.colliders.push(collider);
      this.marbleHandles.add(collider.handle);
      this.marbleOf.set(collider.handle, i);
      this.marbleByHandle.set(collider.handle, i);
      this.loadouts.push([]);
      this.armed.push([]);
      this.markersPassed.push(0);
      this.shieldUntil.push(0);
      this.massUntil.push(0);
      this.massKind.push(null);
      this.flashUntil.push(0);
      this.flashKind.push(0);
      this.net.push(false);
      this.onPad.push(-1);
      this.painted.push(false);
      this.held.push(false);
      this.crossed.push(-1);
      this.seats.push(-1);
      this.splitsPassed.push(0);
      this.homeAt.push(null);
      this.seatPos.push(null);
      this.states.push(newMarbleState(track));
      this.materials.push(materialRng.next() < woodShare ? 'wood' : 'glass');
    }
    this.read();
  }

  step(): void {
    const dt = 1 / (TUNING.simHz * this.substeps);
    for (let s = 0; s < this.substeps; s++) {
      this.moveMovers((this.tick * this.substeps + s + 1) * dt, dt);
      this.world.step();
    }
    this.tick++;
    this.updateGates();
    this.updateTriggers();
    this.runEvent();
    // The line behind which a marble is in the back half, while a tailwind blows.
    const windLine = this.eventRunning('tailwind') ? this.middleRemaining() : Infinity;
    // How fast the water runs: more in a flood, less as a draining funnel runs down.
    const drained = this.drainSeconds > 0 ? Math.max(TUNING.funnelFloor, 1 - this.tick / (this.drainSeconds * TUNING.simHz)) : 1;
    const flood = (this.eventRunning('flood') ? TUNING.floodFlow : 1) * drained;
    // The leader, for the push at the back. Once anyone is home the leader is at the line.
    let lead = 0;
    if (this.catchUp > 0 && this.finishOrder.length === 0) {
      lead = Infinity;
      for (let i = 0; i < this.count; i++) if (!this.held[i]) lead = Math.min(lead, this.states[i].remaining);
    }
    // Marbles home this tick. They are placed once all of them are known.
    const home: number[] = [];
    for (let i = 0; i < this.count; i++) {
      const st = this.states[i];
      this.wet[i] = 0;
      if (st.finishedTick >= 0 || this.held[i]) continue;
      const body = this.bodies[i];
      if (st.hoverTicks > 0) {
        st.hoverTicks--;
        if (st.hoverTicks === 0) body.setEnabled(true);
        continue;
      }
      const t = body.translation();
      const v = body.linvel();
      let touching = false;
      this.world.contactPair(this.trackCollider, this.colliders[i], (manifold) => {
        if (manifold.numContacts() > 0) touching = true;
      });
      for (let c = 0; c < this.carriers.length && !touching; c++) {
        this.world.contactPair(this.carriers[c], this.colliders[i], (manifold) => {
          if (manifold.numContacts() > 0) touching = true;
        });
      }
      // A marble floating in water touches nothing, and is still on the track.
      if (!touching && this.track.water.length > 0) touching = this.afloat([t.x, t.y, t.z]);
      let event: ProgressEvent = updateProgress(this.track, st, [t.x, t.y, t.z], [v.x, v.y, v.z], touching, this.tick, this.rules);
      if (event === 'none' || event === 'finished') {
        while (this.splitsPassed[i] < this.splits.length && st.remaining <= this.splits[this.splitsPassed[i]]) {
          const k = this.splitsPassed[i]++;
          this.splitOrder[k].push(i);
          this.splitTicks[k][i] = this.tick;
        }
      }
      if (this.waiting(st.remaining)) {
        // Held at a closed gate, or queueing for a moving piece: not stalled, and not to be shaken.
        st.noGainTicks = 0;
        if (event === 'stuck') event = 'none';
      }
      if (event === 'stuck') {
        // A marble pressed against other marbles is waiting in a queue, not stuck. Sending a
        // whole queue back to its checkpoint would make the jam worse; the shake clears jams.
        let queued = false;
        this.world.contactPairsWith(this.colliders[i], (other) => {
          // Only another marble makes a queue. A marble wedged against a peg is stuck.
          if (this.marbleHandles.has(other.handle)) queued = true;
        });
        if (queued) {
          st.noGainTicks -= TUNING.simHz;
          this.queueWaits++;
          event = 'none';
        }
      }
      if (event === 'none' && st.airTicks === 0 && st.sample >= 0 && this.track.water.length > 0) {
        this.wet[i] = Math.round(submerged(this.track.samples[st.sample], [t.x, t.y, t.z]) * 255);
        const push = waterPush(this.track.samples[st.sample], [t.x, t.y, t.z], [v.x, v.y, v.z], this.materials[i], flood);
        if (push) {
          // Kept in `v`, so the shake and the assist below add to it.
          v.x += push[0];
          v.y += push[1];
          v.z += push[2];
          body.setLinvel(v, true);
        }
      }
      if (event === 'none' && st.airTicks === 0 && st.sample >= 0) {
        // Pickups, the tailwind and the fans all change `v`, so the shake and the assist add to them.
        // No tailwind inside a bowl: pushed round the cone at tailwind speed, 114 marbles a race went over its wall.
        const free = this.track.free.some(([front, back]) => st.remaining >= front && st.remaining <= back);
        const windy = st.remaining >= windLine && !free;
        // The push at the back: none in a bowl, as for the tailwind, and none into a queue at a gate.
        const behind = this.catchUp > 0 && !free && !this.waiting(st.remaining) ? Math.min(1, Math.max(0, st.remaining - lead) / (this.track.length * TUNING.catchUpShare)) : 0;
        if (this.onFloor(i, st.remaining, this.track.samples[st.sample], [t.x, t.y, t.z], v, windy, this.catchUp * behind)) body.setLinvel(v, true);
      }
      if (event === 'none' && st.airTicks === 0 && st.sample >= 0) {
        const s = this.track.samples[st.sample];
        const along = v.x * s.tan[0] + v.y * s.tan[1] + v.z * s.tan[2];
        const waited = st.noGainTicks - Math.round(TUNING.nudgeAfterSeconds * TUNING.simHz);
        if (this.nudges && waited >= 0 && waited % Math.round(TUNING.nudgeEverySeconds * TUNING.simHz) === 0) {
          // Shake a marble that is going nowhere: mostly up and along, a little sideways. One that
          // is waiting behind another is not sent up: it is shoved along the floor, into the queue.
          const shoved = this.shakeFront && this.behindAnother(i, s.tan);
          const k = TUNING.nudgeSpeed;
          const sx = (this.rng.next() - 0.5) * k;
          const sz = (this.rng.next() - 0.5) * k;
          body.setLinvel({ x: v.x + s.tan[0] * k * 0.6 + sx, y: v.y + (shoved ? 0 : k), z: v.z + s.tan[2] * k * 0.6 + sz }, true);
          if (shoved) this.shoveCount++;
          else this.nudgeCount++;
          continue;
        }
        if (s.assist > 0 && along < s.assist) {
          const dv = Math.min(s.assist - along, TUNING.assistAcceleration / TUNING.simHz);
          body.setLinvel({ x: v.x + s.tan[0] * dv, y: v.y + s.tan[1] * dv, z: v.z + s.tan[2] * dv }, true);
        }
      }
      if (event === 'finished') {
        home.push(i);
        this.crossed[i] = this.tick - 1 + this.crossing(i, t);
        this.homeAt[i] = [t.x, t.y, t.z];
        body.setEnabled(false);
      } else if (event !== 'none') {
        const hang = applyReset(this.track, st, event, this.rng.next() * 2 - 1);
        if (event === 'kill' && this.net[i]) {
          // Safety Net: back on the track at once, with no time hanging over it.
          st.hoverTicks = 1;
          this.net[i] = false;
          this.netsUsed++;
        }
        body.setTranslation({ x: hang[0], y: hang[1], z: hang[2] }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        body.setEnabled(false);
      }
    }
    if (home.length > 0) this.bringHome(home);
    this.playCards();
    this.read();
  }

  /**
   * How far through this tick a marble crossed the line, 0 to 1, from where it was a tick ago
   * and where it is now. 1 where there is no line, or it did not come over it: when it was seen.
   */
  private crossing(i: number, now: { x: number; y: number; z: number }): number {
    const line = this.track.line;
    if (!line) return 1;
    const before = pastLine([this.positions[i * 3], this.positions[i * 3 + 1], this.positions[i * 3 + 2]], line);
    const after = pastLine([now.x, now.y, now.z], line);
    if (before >= 0 || after <= before) return 1;
    return Math.min(1, -before / (after - before));
  }

  /** Place the marbles that came home this tick, in the order they crossed, and seat them. */
  private bringHome(home: number[]): void {
    home.sort((a, b) => this.crossed[a] - this.crossed[b]);
    if (this.finishOrder.length === 0) {
      // The photo: everyone, at the moment the winner crossed.
      const part = this.crossed[home[0]] - (this.tick - 1);
      const photo = new Float32Array(this.count * 3);
      for (let j = 0; j < this.count; j++) {
        const now = this.bodies[j].translation();
        photo[j * 3] = this.positions[j * 3] + (now.x - this.positions[j * 3]) * part;
        photo[j * 3 + 1] = this.positions[j * 3 + 1] + (now.y - this.positions[j * 3 + 1]) * part;
        photo[j * 3 + 2] = this.positions[j * 3 + 2] + (now.z - this.positions[j * 3 + 2]) * part;
      }
      this.photo = photo;
    }
    for (const i of home) {
      if (this.track.stand) {
        this.seats[i] = this.finishOrder.length;
        this.seatPos[i] = seatAt(this.track.stand, this.finishOrder.length);
      }
      this.finishOrder.push(i);
    }
    this.cheerUntil = this.tick + Math.round(TUNING.standCheerSeconds * TUNING.simHz);
  }

  /**
   * By how much the race was won, once two marbles are home: in seconds, and in marble widths at
   * the moment the winner crossed. Null before that, and on a track with no line.
   */
  /**
   * Whether a marble is touching one that is further down the track than it is: it is waiting
   * behind that one, not holding anything up. Measured along the track where the marble is, from
   * where the two are: how far round the course each has got is only known to the nearest sample.
   */
  private behindAnother(i: number, tan: readonly number[]): boolean {
    let behind = false;
    const p = this.positions;
    this.world.contactPairsWith(this.colliders[i], (other) => {
      const k = this.marbleOf.get(other.handle);
      if (k === undefined) return;
      const ahead = (p[k * 3] - p[i * 3]) * tan[0] + (p[k * 3 + 1] - p[i * 3 + 1]) * tan[1] + (p[k * 3 + 2] - p[i * 3 + 2]) * tan[2];
      if (ahead > TUNING.nudgeAheadBy) behind = true;
    });
    return behind;
  }

  margin(): { seconds: number; widths: number } | null {
    const line = this.track.line;
    if (!line || !this.photo || this.finishOrder.length < 2) return null;
    const [first, second] = this.finishOrder;
    const behind = -pastLine([this.photo[second * 3], this.photo[second * 3 + 1], this.photo[second * 3 + 2]], line);
    return { seconds: (this.crossed[second] - this.crossed[first]) / TUNING.simHz, widths: behind / (TUNING.marbleRadius * 2) };
  }

  /** Give a marble its cards for the race. Before the start. */
  setLoadout(i: number, cards: CardName[]): void {
    this.loadouts[i] = cards.slice(0, CARDS_PER_RACE);
    this.armed[i] = [];
    this.armedBits[i] = 0;
  }

  /** Arm one of a marble's cards. It fires at the next marker the marble rolls over. Each card is played once. */
  arm(i: number, card: CardName): boolean {
    const held = this.loadouts[i].indexOf(card);
    if (held < 0) return false;
    this.loadouts[i].splice(held, 1);
    this.armed[i].push(card);
    this.armedBits[i] |= EFFECT[card];
    return true;
  }

  /** Fire armed cards at markers, and run the effects that last. */
  private playCards(): void {
    const markers = this.track.markers;
    // The leader, for "stronger at the back". Once anyone is home the leader is at the line.
    let lead = 0;
    if (this.finishOrder.length === 0) {
      lead = Infinity;
      for (const st of this.states) lead = Math.min(lead, st.remaining);
    }
    for (let i = 0; i < this.count; i++) {
      const st = this.states[i];
      if (st.finishedTick >= 0) {
        this.effects[i] = 0;
        continue;
      }
      const racing = st.hoverTicks === 0 && st.airTicks === 0 && st.sample >= 0;
      if (racing && this.markersPassed[i] < markers.length && st.remaining <= markers[this.markersPassed[i]]) {
        this.markersPassed[i]++;
        const card = this.armed[i].shift();
        if (card) {
          // Two of the same card armed: one has fired, one has not.
          if (!this.armed[i].includes(card)) this.armedBits[i] &= ~EFFECT[card];
          this.fire(i, card, st.remaining - lead);
        }
      }
      if (this.massKind[i] && this.tick >= this.massUntil[i]) {
        this.colliders[i].setDensity(TUNING.marbleDensity);
        this.massKind[i] = null;
      }
      if (this.tick < this.shieldUntil[i]) this.shove(i);
      this.effects[i] =
        (this.tick < this.flashUntil[i] ? this.flashKind[i] : 0) |
        (this.tick < this.shieldUntil[i] ? EFFECT.shield : 0) |
        (this.massKind[i] === 'heavy' ? EFFECT.heavy : 0) |
        (this.massKind[i] === 'feather' ? EFFECT.feather : 0) |
        (this.net[i] ? EFFECT.net : 0) |
        (this.painted[i] ? EFFECT.paint : 0);
    }
  }

  private fire(i: number, card: CardName, behind: number): void {
    const scale = this.cardScaling ? 1 + Math.min(1, Math.max(0, behind) / (this.track.length * TUNING.cardBackShare)) : 1;
    const s = this.track.samples[this.states[i].sample];
    const body = this.bodies[i];
    const v = body.linvel();
    const flash = Math.round(TUNING.cardFlashSeconds * TUNING.simHz);
    if (card === 'boost') {
      const k = TUNING.boostSpeed * scale;
      body.setLinvel({ x: v.x + s.tan[0] * k, y: v.y + s.tan[1] * k, z: v.z + s.tan[2] * k }, true);
      this.flashUntil[i] = this.tick + flash;
      this.flashKind[i] = EFFECT.boost;
    } else if (card === 'hop') {
      // A bigger hop is not a better one, so this is the same anywhere in the field.
      const up = TUNING.hopUp;
      const on = TUNING.hopForward;
      body.setLinvel({ x: v.x + s.nrm[0] * up + s.tan[0] * on, y: v.y + s.nrm[1] * up + s.tan[1] * on, z: v.z + s.nrm[2] * up + s.tan[2] * on }, true);
      this.flashUntil[i] = this.tick + flash;
      this.flashKind[i] = EFFECT.hop;
    } else if (card === 'shield') {
      this.shieldUntil[i] = this.tick + Math.round(TUNING.shieldSeconds * scale * TUNING.simHz);
    } else if (card === 'heavy' || card === 'feather') {
      this.colliders[i].setDensity(TUNING.marbleDensity * (card === 'heavy' ? TUNING.heavyMass : TUNING.featherMass));
      this.massKind[i] = card;
      this.massUntil[i] = this.tick + Math.round(TUNING.cardMassSeconds * scale * TUNING.simHz);
    } else {
      this.net[i] = true;
    }
    this.fired.push({ tick: this.tick, marble: i, card, scale });
  }

  /**
   * Shield: any marble touching this one is sent away from it, along the floor. Sent straight
   * away, a marble resting on top of this one was thrown up and over the wall: with every marble
   * shielded, 21 to 39 fell off the course in a race.
   */
  private shove(i: number): void {
    const a = this.bodies[i].translation();
    const sample = this.states[i].sample;
    const up = sample >= 0 ? this.track.samples[sample].nrm : [0, 1, 0];
    this.world.contactPairsWith(this.colliders[i], (other) => {
      const j = this.marbleByHandle.get(other.handle);
      if (j === undefined || this.states[j].finishedTick >= 0) return;
      const body = this.bodies[j];
      const b = body.translation();
      const off = (b.x - a.x) * up[0] + (b.y - a.y) * up[1] + (b.z - a.z) * up[2];
      const flat = [b.x - a.x - up[0] * off, b.y - a.y - up[1] * off, b.z - a.z - up[2] * off];
      const d = Math.hypot(flat[0], flat[1], flat[2]);
      if (d < 1e-6) return;
      const away = [flat[0] / d, flat[1] / d, flat[2] / d];
      const v = body.linvel();
      const going = v.x * away[0] + v.y * away[1] + v.z * away[2];
      if (going >= TUNING.shieldKick) return;
      const k = TUNING.shieldKick - going;
      body.setLinvel({ x: v.x + away[0] * k, y: v.y + away[1] * k, z: v.z + away[2] * k }, true);
    });
  }

  /**
   * Whether the race is over: everyone is home, the time after the first marble home has run
   * out, or the cap has been reached. Whoever is still out is placed by `standings`.
   */
  over(): boolean {
    if (this.finishOrder.length >= this.count) return true;
    if (this.tick >= this.capSeconds * TUNING.simHz) return true;
    if (this.endSeconds === null || this.finishOrder.length === 0) return false;
    return this.tick >= this.states[this.finishOrder[0]].finishedTick + this.endSeconds * TUNING.simHz;
  }

  /** Keep a marble off the track, where it was placed, until `release`. Before the start. */
  hold(i: number): void {
    this.held[i] = true;
    this.bodies[i].setEnabled(false);
  }

  /** Let a held marble go. It drops from where it was placed on the start pad. */
  release(i: number): void {
    if (!this.held[i]) return;
    this.held[i] = false;
    this.bodies[i].setEnabled(true);
  }

  isHeld(i: number): boolean {
    return this.held[i];
  }

  /** Marble indices, leader first: finishers in order, then by distance left. */
  standings(): number[] {
    const racing = [];
    for (let i = 0; i < this.count; i++) if (this.states[i].finishedTick < 0) racing.push(i);
    racing.sort((a, b) => this.states[a].remaining - this.states[b].remaining);
    return [...this.finishOrder, ...racing];
  }

  /** Test hook: move a marble, as if it had been knocked there. */
  teleport(i: number, p: V3, v: V3 = [0, 0, 0]): void {
    this.bodies[i].setTranslation({ x: p[0], y: p[1], z: p[2] }, true);
    this.bodies[i].setLinvel({ x: v[0], y: v[1], z: v[2] }, true);
    this.bodies[i].setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  velocity(i: number): V3 {
    const v = this.bodies[i].linvel();
    return [v.x, v.y, v.z];
  }

  free(): void {
    this.world.free();
  }

  /**
   * What the floor does to a marble standing on it this tick: pickups, and a running tailwind or
   * fans. Changes `v` in place and says whether it did.
   */
  private onFloor(i: number, remaining: number, s: Sample, p: V3, v: { x: number; y: number; z: number }, tailwind: boolean, catchUp = 0): boolean {
    let changed = false;
    const dt = 1 / TUNING.simHz;
    const push = (speed: number, acceleration: number): void => {
      const along = v.x * s.tan[0] + v.y * s.tan[1] + v.z * s.tan[2];
      if (along >= speed) return;
      const dv = Math.min(speed - along, acceleration * dt);
      v.x += s.tan[0] * dv;
      v.y += s.tan[1] * dv;
      v.z += s.tan[2] * dv;
      changed = true;
    };
    if (tailwind) push(TUNING.tailwindSpeed, TUNING.tailwindAcceleration);
    if (catchUp > 0) push(TUNING.catchUpTop, catchUp);
    if (this.eventRunning('fans')) {
      for (const [front, back, towards] of this.track.fans) {
        if (remaining < front || remaining > back) continue;
        const dv = towards * TUNING.fanPush * dt;
        v.x += s.side[0] * dv;
        v.y += s.side[1] * dv;
        v.z += s.side[2] * dv;
        changed = true;
      }
    }
    if (!this.pickups || this.track.pads.length === 0) return changed;
    const lateral = (p[0] - s.pos[0]) * s.side[0] + (p[1] - s.pos[1]) * s.side[1] + (p[2] - s.pos[2]) * s.side[2];
    let on = -1;
    for (let k = 0; k < this.track.pads.length; k++) {
      const pad = this.track.pads[k];
      if (remaining >= pad.front && remaining <= pad.back && lateral >= pad.across[0] && lateral <= pad.across[1]) on = k;
    }
    const arrived = on >= 0 && on !== this.onPad[i];
    this.onPad[i] = on;
    if (on < 0) return changed;
    const kind = this.track.pads[on].kind;
    if (arrived) this.padHits[kind]++;
    if (kind === 'speed') push(TUNING.stripSpeed, TUNING.stripAcceleration);
    else if (kind === 'felt') {
      const speed = Math.hypot(v.x, v.y, v.z);
      if (speed > TUNING.feltFloor) {
        const keep = Math.max(TUNING.feltFloor / speed, 1 - TUNING.feltDrag * dt);
        v.x *= keep;
        v.y *= keep;
        v.z *= keep;
        changed = true;
      }
    } else if (kind === 'trampoline') {
      // Once each time a marble rolls on, or it would be thrown again before it had left.
      if (arrived) {
        v.x += s.nrm[0] * TUNING.trampolineUp;
        v.y += s.nrm[1] * TUNING.trampolineUp;
        v.z += s.nrm[2] * TUNING.trampolineUp;
        changed = true;
      }
    } else {
      this.painted[i] = true;
    }
    return changed;
  }

  /**
   * Whether a crowd event could be called now: none is up or cooling down, and this track has
   * something for it to act on. It changes nothing, so a vote can be offered only what would happen.
   */
  canCall(name: EventName): boolean {
    if (this.event || this.tick < this.eventsAllowedFrom) return false;
    // The weather is a regatta's (`weather.ts`).
    if (name === 'storm' || name === 'fog' || name === 'calm' || name === 'cannons') return false;
    if (name === 'openGate' && this.gateToOpen() < 0) return false;
    if (name === 'flood' && this.track.water.length === 0) return false;
    if (name === 'fans' && this.track.fans.length === 0) return false;
    return true;
  }

  /**
   * Call a crowd event. It goes up on the signboard now and starts after the announce time. Says
   * no where `canCall` does.
   */
  callEvent(name: EventName): boolean {
    if (!this.canCall(name)) return false;
    const seconds = name === 'tailwind' ? TUNING.tailwindSeconds : name === 'lowGravity' ? TUNING.lowGravitySeconds : name === 'flood' ? TUNING.floodSeconds : name === 'fans' ? TUNING.fanSeconds : 0;
    const starts = this.tick + Math.round(TUNING.eventAnnounceSeconds * TUNING.simHz);
    this.event = { name, called: this.tick, starts, ends: starts + Math.round(seconds * TUNING.simHz) };
    if (name === 'openGate') this.gateCalled = this.gateToOpen();
    this.eventLog.push(this.event);
    return true;
  }

  /**
   * The gate the crowd may lift early: one still down with at least half of what it is waiting
   * for already at it. Lifted with nobody there, or with fifteen, the field never regrouped and
   * 90% came home 41 s after the first.
   *
   * And not one about to lift by itself. An event is announced before it acts, and a gate that
   * would be up by then has nothing to gain from the crowd: at the rate marbles have come to it
   * so far, enough will not be there before the announcement is over, nor its longest wait. A
   * dozen marbles reach a gate inside two seconds, so for them this is nearly never.
   */
  private gateToOpen(): number {
    let racing = 0;
    for (const st of this.states) if (st.finishedTick < 0) racing++;
    for (let g = 0; g < this.track.gates.length; g++) {
      if (this.gateOpen[g]) continue;
      const gate = this.track.gates[g];
      let arrived = 0;
      for (const st of this.states) if (st.finishedTick < 0 && st.sample >= 0 && st.remaining <= gate.remainingBack) arrived++;
      if (arrived < racing * gate.share * 0.5) continue;
      const waited = this.gateFirstArrival[g] < 0 ? 0 : (this.tick - this.gateFirstArrival[g]) / TUNING.simHz;
      if (waited <= 0 || waited + TUNING.eventAnnounceSeconds >= gate.maxWait) continue;
      if (arrived + (arrived / waited) * TUNING.eventAnnounceSeconds >= racing * gate.share) continue;
      return g;
    }
    return -1;
  }

  private eventRunning(name: EventName): boolean {
    return this.event !== null && this.event.name === name && this.tick >= this.event.starts && this.tick < this.event.ends;
  }

  /** Start and end the event on the signboard. Most events act through `eventRunning`. */
  private runEvent(): void {
    const e = this.event;
    if (!e) return;
    if (this.tick === e.starts) {
      if (e.name === 'lowGravity') this.world.gravity = { x: 0, y: TUNING.gravity * TUNING.lowGravity, z: 0 };
      if (e.name === 'openGate') {
        const g = this.gateCalled;
        this.gateCalled = -1;
        if (g >= 0 && !this.gateOpen[g]) {
          this.gateOpen[g] = true;
          this.gateOpenedAt[g] = this.tick;
          this.gateWaiting[g] = this.states.filter((st) => st.finishedTick < 0 && st.sample >= 0 && st.remaining <= this.track.gates[g].remainingBack).length;
          this.gateColliders[g].setEnabled(false);
        }
      }
    }
    if (this.tick >= e.ends) {
      if (e.name === 'lowGravity') this.world.gravity = { x: 0, y: TUNING.gravity, z: 0 };
      this.event = null;
      this.eventsAllowedFrom = this.tick + Math.round(TUNING.eventCooldownSeconds * TUNING.simHz);
    }
  }

  /** `remaining` of the marble in the middle of those still racing. */
  private middleRemaining(): number {
    const left = this.states.filter((st) => st.finishedTick < 0).map((st) => st.remaining);
    if (left.length === 0) return Infinity;
    left.sort((a, b) => a - b);
    return left[Math.floor(left.length / 2)];
  }

  /** Whether a point is under the surface of any water on the track. */
  private afloat(p: V3): boolean {
    for (const k of this.track.near(p)) {
      const s = this.track.samples[k];
      if (s.depth <= 0) continue;
      const d = [p[0] - s.pos[0], p[1] - s.pos[1], p[2] - s.pos[2]];
      const along = d[0] * s.tan[0] + d[1] * s.tan[1] + d[2] * s.tan[2];
      const lateral = d[0] * s.side[0] + d[1] * s.side[1] + d[2] * s.side[2];
      if (Math.abs(along) <= TUNING.sampleSpacing && Math.abs(lateral) <= s.half && submerged(s, p) > 0) return true;
    }
    return false;
  }

  private waiting(remaining: number): boolean {
    for (let g = 0; g < this.track.gates.length; g++) {
      const gate = this.track.gates[g];
      if (!this.gateOpen[g] && remaining >= gate.remainingAt - 0.5 && remaining <= gate.remainingBack + 6) return true;
    }
    for (const [front, back] of this.track.holds) if (remaining >= front && remaining <= back) return true;
    return false;
  }

  /** Tell each moving piece where it will be at the end of the coming physics step. */
  private moveMovers(seconds: number, dt: number): void {
    for (let m = 0; m < this.movers.length; m++) {
      const mover = this.movers[m];
      let clock = seconds;
      if (mover.trigger) {
        if (this.moverClock[m] > 0) {
          this.moverClock[m] += dt;
          if (this.moverClock[m] >= mover.trigger.cycle) this.moverClock[m] = 0;
        }
        clock = this.moverClock[m];
      }
      const { pos, rot } = mover.pose(clock);
      const body = this.moverBodies[m];
      const t = { x: pos[0], y: pos[1], z: pos[2] };
      const r = { x: rot[0], y: rot[1], z: rot[2], w: rot[3] };
      if (dist(pos, this.moverLast[m]) > TUNING.moverJump) {
        // Put back at its start, out of sight. Moving it there would give it the speed of the jump.
        body.setTranslation(t, true);
        body.setRotation(r, true);
      } else {
        body.setNextKinematicTranslation(t);
        body.setNextKinematicRotation(r);
      }
      this.moverLast[m] = pos;
    }
  }

  /** Start a resting mover once enough marbles are aboard, or the first has waited long enough. */
  private updateTriggers(): void {
    for (let m = 0; m < this.movers.length; m++) {
      const trigger = this.movers[m].trigger;
      if (!trigger || this.moverClock[m] > 0) continue;
      let aboard = 0;
      for (const st of this.states) {
        if (st.finishedTick < 0 && st.sample >= 0 && st.remaining >= trigger.remainingFront && st.remaining <= trigger.remainingBack) aboard++;
      }
      if (aboard === 0) {
        this.moverFirstAboard[m] = -1;
        continue;
      }
      if (this.moverFirstAboard[m] < 0) this.moverFirstAboard[m] = this.tick;
      if (aboard >= trigger.load || (this.tick - this.moverFirstAboard[m]) / TUNING.simHz >= trigger.maxWait) {
        // Any time above zero is "running"; the first physics step moves it on from here.
        this.moverClock[m] = 1e-6;
        this.moverFirstAboard[m] = -1;
        this.moverRuns[m]++;
      }
    }
  }

  /** Lift a gate once enough of the field has caught up to it, or it has waited long enough. */
  private updateGates(): void {
    for (let g = 0; g < this.track.gates.length; g++) {
      // A gate the crowd has called open is the event's to lift.
      if (this.gateOpen[g] || g === this.gateCalled) continue;
      const gate = this.track.gates[g];
      let racing = 0;
      let arrived = 0;
      for (const st of this.states) {
        if (st.finishedTick >= 0) continue;
        racing++;
        if (st.sample >= 0 && st.remaining <= gate.remainingBack) arrived++;
      }
      if (arrived > 0 && this.gateFirstArrival[g] < 0) this.gateFirstArrival[g] = this.tick;
      const waited = this.gateFirstArrival[g] < 0 ? 0 : (this.tick - this.gateFirstArrival[g]) / TUNING.simHz;
      if (racing === 0 || arrived >= racing * gate.share || waited >= gate.maxWait) {
        this.gateOpen[g] = true;
        this.gateOpenedAt[g] = this.tick;
        this.gateWaiting[g] = arrived;
        this.gateColliders[g].setEnabled(false);
      }
    }
  }

  private read(): void {
    for (let i = 0; i < this.count; i++) {
      const t = this.bodies[i].translation();
      const r = this.bodies[i].rotation();
      this.positions[i * 3] = t.x;
      this.positions[i * 3 + 1] = t.y;
      this.positions[i * 3 + 2] = t.z;
      this.rotations[i * 4] = r.x;
      this.rotations[i * 4 + 1] = r.y;
      this.rotations[i * 4 + 2] = r.z;
      this.rotations[i * 4 + 3] = r.w;
    }
    for (let m = 0; m < this.moverBodies.length; m++) {
      const t = this.moverBodies[m].translation();
      const r = this.moverBodies[m].rotation();
      this.moverPoses.set([t.x, t.y, t.z, r.x, r.y, r.z, r.w], m * 7);
    }
    this.seat();
  }

  /**
   * Finished marbles are drawn in the stands, not where they stopped: an arc from the line to
   * the seat, then sitting there, hopping while the stands cheer. Their bodies are out of the
   * world, so none of this touches the race.
   */
  private seat(): void {
    const flight = TUNING.standFlightSeconds * TUNING.simHz;
    const cheer = this.cheerUntil - this.tick;
    // The hop dies away over its last third.
    const loud = Math.max(0, Math.min(1, (cheer / (TUNING.standCheerSeconds * TUNING.simHz)) * 3));
    for (let i = 0; i < this.count; i++) {
      const to = this.seatPos[i];
      const from = this.homeAt[i];
      if (!to || !from) continue;
      const since = (this.tick - this.states[i].finishedTick) / flight;
      let x = to[0];
      let y = to[1];
      let z = to[2];
      if (since < 1) {
        const k = since * since * (3 - 2 * since);
        x = from[0] + (to[0] - from[0]) * k;
        y = from[1] + (to[1] - from[1]) * k + Math.sin(Math.PI * since) * TUNING.standArc;
        z = from[2] + (to[2] - from[2]) * k;
      } else if (loud > 0) {
        const { column } = seatPlace(this.seats[i]);
        y += Math.abs(Math.sin(Math.PI * ((this.tick / TUNING.simHz) * TUNING.standHopsPerSecond - column * TUNING.standWave))) * TUNING.standHop * loud;
      }
      this.positions[i * 3] = x;
      this.positions[i * 3 + 1] = y;
      this.positions[i * 3 + 2] = z;
    }
  }
}
