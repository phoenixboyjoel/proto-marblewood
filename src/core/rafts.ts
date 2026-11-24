import { buildCourse, finishLine, pegField, ramp, startPad, wet } from './pieces.ts';
import { PRNG } from './rng.ts';
import { inBox, type Sample, type Track } from './track.ts';
import { TUNING } from './tuning.ts';
import { quatAxis, quatBasis, quatMul, type V3 } from './vec.ts';
import { newWorld, trimeshCollider, type Rapier } from './world.ts';

type World = InstanceType<Rapier['World']>;
type RigidBody = ReturnType<World['createRigidBody']>;

/**
 * The raft spike. A raft is one rigid body that floats; its crew is drawn riding and is not in
 * the physics at all, so forty rafts are forty bodies, not three hundred. What the spike asks is
 * whether a wide rigid thing gets down a channel with rocks in it, or wedges and tips.
 *
 * This is a test bed beside the race, not part of it: rafts are not marbles and Race knows
 * nothing of them.
 */

/** The channel for the spike: calm water to start on, a run, rapids, a run-out. Not a course. */
export function raftChannel(rocks: number[][]): Track {
  const water = { depth: TUNING.raftWater, flow: TUNING.raftFlow, wall: TUNING.outsideWallHeight };
  return buildCourse('rafts', [0, 12, 0], [
    wet(
      water,
      startPad({ run: 26, drop: 0.7, half: 2.6, wall: 1.1, columns: 1, layers: 1 }),
      ramp({ name: 'run', run: 16, drop: 1.6 }),
      pegField({ name: 'rapids', run: 18, drop: 1.8, first: 3, rowGap: 3.2, count: 5, rows: rocks }),
      ramp({ name: 'out', run: 10, drop: 1 }),
      finishLine({ run: 8, drop: 0.6 }),
    ),
  ]);
}

export interface RaftOptions {
  count: number;
  seed: string | number;
  /** A box, or a round hull of about the same deck. Default box. */
  hull?: 'box' | 'round';
  /** How much hulls grip each other, the walls and the rocks. Default raftFriction. */
  friction?: number;
  /** How many times harder the water resists a hull going sideways than going ahead. Default raftKeel; 1 is no keel. */
  keel?: number;
}

export class RaftRun {
  readonly track: Track;
  readonly count: number;
  /** xyz then xyzw per raft, refreshed every tick. */
  readonly poses: Float32Array;
  /** Track left to run for each raft, and its least so far. */
  readonly remaining: number[] = [];
  readonly finishedTick: number[] = [];
  /** Rafts in the order they finished. */
  readonly finishOrder: number[] = [];
  /** Times a raft went over. A raft that rights itself and goes over again counts twice. */
  tips = 0;
  /** Each time a raft made no headway for raftJamSeconds: which, when, and how far down the channel. */
  readonly jams: { raft: number; tick: number; distance: number }[] = [];
  /** Rafts that left the channel. */
  lost = 0;
  tick = 0;

  private readonly world: World;
  private readonly bodies: RigidBody[] = [];
  private readonly best: number[] = [];
  private readonly stalled: number[] = [];
  private readonly over: boolean[] = [];
  private readonly gone: boolean[] = [];
  private readonly keel: number;
  /** How far the four points the water acts at stand from the middle of the hull, across and along. */
  private readonly reach: [number, number];

  constructor(R: Rapier, track: Track, options: RaftOptions) {
    this.track = track;
    this.count = options.count;
    this.keel = options.keel ?? TUNING.raftKeel;
    const round = options.hull === 'round';
    const friction = options.friction ?? TUNING.raftFriction;
    this.reach = round ? [TUNING.raftRound * 0.6, TUNING.raftRound * 0.6] : [TUNING.raftHalf[0] * 0.85, TUNING.raftHalf[2] * 0.85];
    this.world = newWorld(R, TUNING.substeps);
    trimeshCollider(R, this.world, track.collider, true);
    for (const peg of track.pegs) {
      // The rocks: the same posts a peg field has, made as thick as a rock.
      this.world.createCollider(
        R.ColliderDesc.cylinder(peg.halfHeight, TUNING.raftRock)
          .setTranslation(peg.pos[0], peg.pos[1], peg.pos[2])
          .setFriction(friction)
          .setFrictionCombineRule(R.CoefficientCombineRule.Min)
          .setRestitution(0.2),
      );
    }
    this.poses = new Float32Array(this.count * 7);
    const rng = new PRNG(options.seed);
    const [hx, hy, hz] = TUNING.raftHalf;
    const columns = Math.max(1, Math.floor((2 * 2.6 - 0.4) / (2 * hx + 0.2)));
    const first = track.samples[0].remaining;
    for (let i = 0; i < this.count; i++) {
      const row = Math.floor(i / columns);
      const col = i % columns;
      // Rows back from the front of the starting water, the front row nearest the run. The water
      // is at its full depth a unit in, and no row may start further back than that.
      const distance = Math.max(1.5, 24 - row * (2 * hz + 0.5));
      const s = this.sampleAt(first - distance);
      const across = (col - (columns - 1) / 2) * (2 * hx + 0.2) + (rng.next() - 0.5) * 0.06;
      const lift = s.depth + hy + 0.05;
      const p: V3 = [s.pos[0] + s.side[0] * across + s.nrm[0] * lift, s.pos[1] + s.side[1] * across + s.nrm[1] * lift, s.pos[2] + s.side[2] * across + s.nrm[2] * lift];
      const q = quatMul(quatBasis(s.side, s.nrm, s.tan), quatAxis([0, 1, 0], (rng.next() - 0.5) * 0.3));
      const body = this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(p[0], p[1], p[2])
          .setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] })
          .setAngularDamping(TUNING.raftAngularDamping)
          .setCcdEnabled(true)
          .setCanSleep(false),
      );
      // Density is set so both hulls weigh the same, and the same lift floats either.
      const hull = round
        ? R.ColliderDesc.cylinder(hy, TUNING.raftRound).setDensity((TUNING.raftDensity * 4 * hx * hz) / (Math.PI * TUNING.raftRound * TUNING.raftRound))
        : R.ColliderDesc.cuboid(hx, hy, hz).setDensity(TUNING.raftDensity);
      this.world.createCollider(hull.setFriction(friction).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0.2), body);
      this.bodies.push(body);
      this.remaining.push(s.remaining);
      this.best.push(s.remaining);
      this.stalled.push(0);
      this.finishedTick.push(-1);
      this.over.push(false);
      this.gone.push(false);
    }
    this.read();
  }

  step(): void {
    const dt = 1 / TUNING.simHz;
    const hy = TUNING.raftHalf[1];
    const [rx, rz] = this.reach;
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0 || this.gone[i]) continue;
      const body = this.bodies[i];
      const t = body.translation();
      const centre: V3 = [t.x, t.y, t.z];
      const s = this.nearest(centre);
      if (!s || s.depth <= 0) continue;
      const q = body.rotation();
      const v = body.linvel();
      const w = body.angvel();
      // The hull's own sideways direction, for the keel.
      const beam = turn(q, [1, 0, 0]);
      // Water acts at the four corners of the hull's underside, so a raft that is pushed down at
      // one corner is pushed back up there: that is all that rights it, or fails to.
      for (const [lx, lz] of [
        [-rx, -rz],
        [rx, -rz],
        [-rx, rz],
        [rx, rz],
      ]) {
        const r = turn(q, [lx, -hy, lz]);
        const p: V3 = [centre[0] + r[0], centre[1] + r[1], centre[2] + r[2]];
        const under = Math.max(0, Math.min(TUNING.raftDraftLimit, (s.pos[0] - p[0]) * s.nrm[0] + (s.pos[1] - p[1]) * s.nrm[1] + (s.pos[2] - p[2]) * s.nrm[2] + s.depth));
        if (under <= 0) continue;
        // Speed of this corner, and of the water there.
        const vp: V3 = [v.x + w.y * r[2] - w.z * r[1], v.y + w.z * r[0] - w.x * r[2], v.z + w.x * r[1] - w.y * r[0]];
        const lateral = (p[0] - s.pos[0]) * s.side[0] + (p[1] - s.pos[1]) * s.side[1] + (p[2] - s.pos[2]) * s.side[2];
        const edge = Math.min(1, Math.abs(lateral) / Math.max(0.1, s.half));
        const current = s.flow * (1 - TUNING.waterEdgeSlow * edge * edge);
        const wet = Math.min(1, under / TUNING.raftDraft);
        const drag = TUNING.raftDrag * wet * dt;
        const lift = TUNING.raftLift * under * dt;
        // The water's speed past this corner. A keel resists the sideways part of it harder.
        const slip: V3 = [s.tan[0] * current - vp[0], s.tan[1] * current - vp[1], s.tan[2] * current - vp[2]];
        const sideways = (slip[0] * beam[0] + slip[1] * beam[1] + slip[2] * beam[2]) * (this.keel - 1);
        body.applyImpulseAtPoint(
          { x: (slip[0] + beam[0] * sideways) * drag, y: (slip[1] + beam[1] * sideways) * drag + lift, z: (slip[2] + beam[2] * sideways) * drag },
          { x: p[0], y: p[1], z: p[2] },
          true,
        );
      }
    }
    for (let k = 0; k < TUNING.substeps; k++) this.world.step();
    this.tick++;

    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0 || this.gone[i]) continue;
      const body = this.bodies[i];
      const t = body.translation();
      const centre: V3 = [t.x, t.y, t.z];
      if (inBox(centre, this.track.finish)) {
        this.finishedTick[i] = this.tick;
        this.finishOrder.push(i);
        this.remaining[i] = 0;
        // Out of the water at the line, so it is not in the way of the rafts behind.
        body.setEnabled(false);
        continue;
      }
      if (centre[1] < this.track.killY) {
        this.gone[i] = true;
        this.lost++;
        body.setEnabled(false);
        continue;
      }
      const s = this.nearest(centre);
      if (!s) continue;
      this.remaining[i] = s.remaining;
      // Over: the raft's own up no longer points out of the water.
      const up = turn(body.rotation(), [0, 1, 0]);
      const upright = up[0] * s.nrm[0] + up[1] * s.nrm[1] + up[2] * s.nrm[2];
      if (!this.over[i] && upright < 0.2) {
        this.over[i] = true;
        this.tips++;
      } else if (this.over[i] && upright > 0.8) {
        this.over[i] = false;
      }
      if (s.remaining < this.best[i] - TUNING.gainEpsilon) {
        this.best[i] = s.remaining;
        this.stalled[i] = 0;
      } else if (++this.stalled[i] === Math.round(TUNING.raftJamSeconds * TUNING.simHz)) {
        this.jams.push({ raft: i, tick: this.tick, distance: this.track.length - s.remaining });
      }
    }
    this.read();
  }

  /** How long each raft still on the water has gone without headway, in seconds. */
  stalls(): number[] {
    return this.stalled.filter((_, i) => this.finishedTick[i] < 0 && !this.gone[i]).map((ticks) => ticks / TUNING.simHz);
  }

  free(): void {
    this.world.free();
  }

  private sampleAt(remaining: number): Sample {
    const samples = this.track.samples;
    const k = Math.round((samples[0].remaining - remaining) / TUNING.sampleSpacing);
    return samples[Math.max(0, Math.min(samples.length - 1, k))];
  }

  /** The sample a point in the channel belongs to: the nearest along the track, anywhere across it. */
  private nearest(p: V3): Sample | null {
    let best: Sample | null = null;
    let least = Infinity;
    for (const k of this.track.near(p)) {
      const s = this.track.samples[k];
      const d = [p[0] - s.pos[0], p[1] - s.pos[1], p[2] - s.pos[2]];
      const along = Math.abs(d[0] * s.tan[0] + d[1] * s.tan[1] + d[2] * s.tan[2]);
      const lateral = Math.abs(d[0] * s.side[0] + d[1] * s.side[1] + d[2] * s.side[2]);
      if (lateral > s.half + 1 || along >= least) continue;
      least = along;
      best = s;
    }
    return best;
  }

  private read(): void {
    for (let i = 0; i < this.count; i++) {
      const t = this.bodies[i].translation();
      const r = this.bodies[i].rotation();
      this.poses.set([t.x, t.y, t.z, r.x, r.y, r.z, r.w], i * 7);
    }
  }
}

/** Rotate a vector by a quaternion given as Rapier gives it. */
function turn(q: { x: number; y: number; z: number; w: number }, v: V3): V3 {
  const tx = 2 * (q.y * v[2] - q.z * v[1]);
  const ty = 2 * (q.z * v[0] - q.x * v[2]);
  const tz = 2 * (q.x * v[1] - q.y * v[0]);
  return [v[0] + q.w * tx + q.y * tz - q.z * ty, v[1] + q.w * ty + q.z * tx - q.x * tz, v[2] + q.w * tz + q.x * ty - q.y * tx];
}
