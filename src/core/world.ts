import type { Mesh } from './mesh.ts';
import { applyReset, newMarbleState, updateProgress, type MarbleState, type ProgressEvent, type Rules } from './progress.ts';
import { PRNG } from './rng.ts';
import type { Track } from './track.ts';
import { TUNING } from './tuning.ts';
import { add, scale, type V3 } from './vec.ts';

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
  tick = 0;

  private readonly world: World;
  private readonly trackCollider: Collider;
  private readonly bodies: RigidBody[] = [];
  private readonly colliders: Collider[] = [];
  private readonly marbleHandles = new Set<number>();
  private readonly gateColliders: Collider[] = [];
  private readonly gateFirstArrival: number[] = [];
  /** Whether each of the track's gates has lifted. */
  readonly gateOpen: boolean[] = [];
  /** The tick each gate lifted on, and how many marbles were at it. */
  readonly gateOpenedAt: number[] = [];
  readonly gateWaiting: number[] = [];
  private readonly rules: Rules;
  private readonly substeps: number;
  private readonly nudges: boolean;
  private readonly rng: PRNG;
  nudgeCount = 0;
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
    this.positions = new Float32Array(this.count * 3);
    this.rotations = new Float32Array(this.count * 4);
    this.states = [];

    const rng = new PRNG(options.seed);
    this.rng = rng;
    this.nudges = options.nudges ?? true;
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
      this.states.push(newMarbleState(track));
    }
    this.read();
  }

  step(): void {
    for (let s = 0; s < this.substeps; s++) this.world.step();
    this.tick++;
    this.updateGates();
    for (let i = 0; i < this.count; i++) {
      const st = this.states[i];
      if (st.finishedTick >= 0) continue;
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
      let event: ProgressEvent = updateProgress(this.track, st, [t.x, t.y, t.z], [v.x, v.y, v.z], touching, this.tick, this.rules);
      if (this.waitingAtGate(st.remaining)) {
        // Held at a closed gate: not stalled, and not to be shaken.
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
      if (event === 'none' && st.airTicks === 0 && st.sample >= 0) {
        const s = this.track.samples[st.sample];
        const along = v.x * s.tan[0] + v.y * s.tan[1] + v.z * s.tan[2];
        const waited = st.noGainTicks - Math.round(TUNING.nudgeAfterSeconds * TUNING.simHz);
        if (this.nudges && waited >= 0 && waited % Math.round(TUNING.nudgeEverySeconds * TUNING.simHz) === 0) {
          // Shake a marble that is going nowhere: mostly up and along, a little sideways.
          const k = TUNING.nudgeSpeed;
          const sx = (this.rng.next() - 0.5) * k;
          const sz = (this.rng.next() - 0.5) * k;
          body.setLinvel({ x: v.x + s.tan[0] * k * 0.6 + sx, y: v.y + k, z: v.z + s.tan[2] * k * 0.6 + sz }, true);
          this.nudgeCount++;
          continue;
        }
        if (s.assist > 0 && along < s.assist) {
          const dv = Math.min(s.assist - along, TUNING.assistAcceleration / TUNING.simHz);
          body.setLinvel({ x: v.x + s.tan[0] * dv, y: v.y + s.tan[1] * dv, z: v.z + s.tan[2] * dv }, true);
        }
      }
      if (event === 'finished') {
        this.finishOrder.push(i);
        body.setEnabled(false);
      } else if (event !== 'none') {
        const hang = applyReset(this.track, st, event, this.rng.next() * 2 - 1);
        body.setTranslation({ x: hang[0], y: hang[1], z: hang[2] }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        body.setEnabled(false);
      }
    }
    this.read();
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

  private waitingAtGate(remaining: number): boolean {
    for (let g = 0; g < this.track.gates.length; g++) {
      const gate = this.track.gates[g];
      if (!this.gateOpen[g] && remaining >= gate.remainingAt - 0.5 && remaining <= gate.remainingBack + 6) return true;
    }
    return false;
  }

  /** Lift a gate once enough of the field has caught up to it, or it has waited long enough. */
  private updateGates(): void {
    for (let g = 0; g < this.track.gates.length; g++) {
      if (this.gateOpen[g]) continue;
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
  }
}
