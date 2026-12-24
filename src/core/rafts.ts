import { buildCourse, finishLine, lanes, pegField, ramp, startPad, sweeper, wet } from './pieces.ts';
import { PRNG } from './rng.ts';
import { inBox, type Sample, type Track } from './track.ts';
import { riverBattery, riverGeyser, riverKraken, riverWhirl, type RiverBattery, type RiverGeyser, type RiverKraken, type RiverWhirl } from './river.ts';
import type { Sky } from './weather.ts';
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

/** A peg field's posts, made as thick as rocks, so they are drawn the size they are. */
function withRocks(track: Track): Track {
  for (const peg of track.pegs) peg.radius = TUNING.raftRock;
  return track;
}

/**
 * The Raft Rush course: calm water to start on, a run, a wide bend, rapids, a waterfall, a
 * second bend the other way, more rapids, and the line. Every gap between rocks is wider than a
 * raft is long. Working id only; the player-facing name is TODO(joel).
 */
export function raftRushCourse(): Track {
  const water = { depth: TUNING.raftWater, flow: TUNING.raftFlow, wall: TUNING.outsideWallHeight };
  const rocks = { first: 3, rowGap: 3.2, count: 5 };
  return withRocks(
    buildCourse('rush', [0, 20, 0], [
      wet(
        water,
        startPad({ run: 32, drop: 0.8, half: 2.6, wall: 1.1, columns: 1, layers: 1 }),
        ramp({ name: 'run', run: 14, drop: 1.4 }),
        sweeper({ degrees: 180, radius: 8, drop: 2 }),
        pegField({ name: 'rapids', run: 18, drop: 1.8, ...rocks, rows: [[-0.6], [0.6]] }),
        ramp({ name: 'lip', run: 4, drop: 0.2 }),
        // The waterfall: as steep as a floor can be and still be a floor. This is where rafts go over.
        ramp({ name: 'falls', run: 2.5, drop: 2.5 }),
        ramp({ name: 'plunge', run: 10, drop: 0.3 }),
        sweeper({ degrees: -180, radius: 8, drop: 2 }),
        pegField({ name: 'rapids', run: 18, drop: 1.8, ...rocks, rows: [[0.6], [-0.6]] }),
        ramp({ name: 'out', run: 10, drop: 1 }),
        finishLine({ run: 8, drop: 0.6 }),
      ),
    ]),
  );
}

/**
 * The boat track: a wide river of running water with banks, raced by the toy boats, one viewer to
 * a boat, carried by the current and knocking into each other and the banks (Joel, 2026-12-24:
 * "a wide ish track but a path for them to follow"). Calm water to start on, a run, a wide bend,
 * a pinch, rapids, a drop into a wide pool, an island that splits the river and joins it again,
 * a bend the other way, and the line. Every gap is wider than a boat is long (rule 12). Working
 * id only; the player-facing name is TODO(joel).
 */
export function boatTrackCourse(): Track {
  const T = TUNING.boatTrack;
  const water = { depth: TUNING.raftWater, flow: T.flow, wall: T.bank };
  return withRocks(
    buildCourse('stream', [0, 24, 0], [
      wet(
        water,
        startPad({ run: 18, drop: 0.6, half: T.half, wall: T.bank, columns: 1, layers: 1 }),
        ramp({ name: 'run', run: 14, drop: 1.2 }),
        sweeper({ degrees: 150, radius: 10, drop: 1.6 }),
        ramp({ name: 'pinch', run: 10, drop: 1, half: T.pinch, ease: 5 }),
        // Rocks across the whole river, so no line through the rapids is clear of them. The first
        // row leaves the middle open: the pinch brings the field down the middle, and a rock
        // there pinned boats against it.
        pegField({ name: 'rapids', run: 18, drop: 1.8, first: 4, rowGap: 3.2, count: 5, half: T.half, ease: 3, rows: [[-0.95, 0.95], [-1.9, 0, 1.9]] }),
        ramp({ name: 'lip', run: 3, drop: 0.2 }),
        ramp({ name: 'drop', run: 3, drop: 1.6 }),
        // The pool below the drop, wide and open: the whirlpool forms in it (`riverWhirl`).
        ramp({ name: 'pool', run: 14, drop: 0.3, half: T.pool, ease: 4 }),
        lanes({ run: 16, drop: 1.2, half: T.half, ease: 4, dividers: [0.8], inset: 2 }),
        sweeper({ degrees: -150, radius: 10, drop: 1.6 }),
        ramp({ name: 'out', run: 10, drop: 0.8 }),
        finishLine({ run: 8, drop: 0.5 }),
      ),
      // The harbour: the boats home glide on into it, to berths in rows (`berth`), and lie there while the rest come in.
      wet({ depth: TUNING.raftWater, flow: T.harbourFlow, wall: T.bank }, ramp({ name: 'harbour', run: T.harbour, drop: 0.05, half: T.pool, ease: 3 })),
    ]),
  );
}

/** The channel for the spike: calm water to start on, a run, rapids, a run-out. Not a course. */
export function raftChannel(rocks: number[][]): Track {
  const water = { depth: TUNING.raftWater, flow: TUNING.raftFlow, wall: TUNING.outsideWallHeight };
  return withRocks(buildCourse('rafts', [0, 12, 0], [
    wet(
      water,
      startPad({ run: 26, drop: 0.7, half: 2.6, wall: 1.1, columns: 1, layers: 1 }),
      ramp({ name: 'run', run: 16, drop: 1.6 }),
      pegField({ name: 'rapids', run: 18, drop: 1.8, first: 3, rowGap: 3.2, count: 5, rows: rocks }),
      ramp({ name: 'out', run: 10, drop: 1 }),
      finishLine({ run: 8, drop: 0.6 }),
    ),
  ]));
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
  /** With race rules: how much faster the current runs for the rafts furthest behind. Default raftCatchUp. */
  catchUp?: number;
  /**
   * Race rules. A raft that goes over spills its crew, who swim to the next checkpoint and
   * reboard there; a raft that stalls is carried to the next checkpoint; a raft that leaves the
   * channel is put back at one. Off, as in the spike, all three are only counted.
   */
  rush?: boolean;
  /** Half the hull's width, height and length. Default raftHalf; a boat on a track is boatHalf. */
  half?: readonly number[];
  /** Marbles a hull carries. Default raftCrew; a boat carries one. */
  crew?: number;
  /** A hull home glides on to a berth in the harbour past the line, in place of being taken out at it. */
  keepHome?: boolean;
  /** The current's fastest water swings to the outside of each bend (`boatTrack.thalweg`), as a river's does. Off, it runs fastest down the middle everywhere. */
  bends?: boolean;
  /** How hard the water drags a hull towards its own speed, as a share of raftDrag. Default 1. */
  drag?: number;
  /** The course's whirlpool turns (`riverWhirl`): it holds the boats that reach it and lets them all go together. */
  whirl?: boolean;
  /** The course's geyser goes off (`riverGeyser`): it throws the boats over it on down the river. */
  geyser?: boolean;
  /** The course's cannons fire on the leaders (`riverBattery`). */
  cannons?: boolean;
  /** The course's kraken rises in the second bend (`riverKraken`): it holds the boats that reach it and throws them on together. */
  kraken?: boolean;
  /** How hard a hull's turning and rocking dies away, in place of a raft's `raftAngularDamping`. */
  spinDamping?: number;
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
  /** With race rules on: crews spilled, and rafts carried round a place they had stalled at. */
  spills = 0;
  portages = 0;
  /** Which marbles ride each raft, dealt at random. */
  readonly crews: number[][] = [];
  /** Where each raft's crew sits on it, in the raft's own axes. */
  readonly seats: V3[] = [];
  tick = 0;

  private readonly world: World;
  private readonly bodies: RigidBody[] = [];
  private readonly best: number[] = [];
  private readonly stalled: number[] = [];
  private readonly over: boolean[] = [];
  private readonly gone: boolean[] = [];
  /** The tick a raft out of the water goes back in, and where; -1 while it is afloat. */
  private readonly backAt: number[] = [];
  private readonly backTo: number[] = [];
  private readonly rush: boolean;
  private readonly catchUp: number;
  private readonly rng: PRNG;
  private readonly keel: number;
  /** How far the four points the water acts at stand from the middle of the hull, across and along. */
  private readonly reach: [number, number];
  private readonly half: readonly number[];
  readonly crew: number;
  private readonly keepHome: boolean;
  private readonly drag: number;
  /** The whirlpool, if there is one: where, when it formed, when the first boat went in, how many it holds, when it let go (-1 until each). */
  private readonly whirlAt: RiverWhirl | null;
  readonly whirl = { formed: -1, first: -1, taken: 0, let: -1 };
  private readonly geyserAt: RiverGeyser | null;
  private readonly battery: RiverBattery | null;
  private readonly krakenAt: RiverKraken | null;
  /** The kraken: the ticks it was announced, rose, held its share, and let go (-1 until each); and which hulls it holds. */
  readonly kraken = { announced: -1, rose: -1, first: -1, full: -1, let: -1, taken: 0 };
  private readonly seized: boolean[] = [];
  /** The cannons' shots: where each lands, the tick it was marked and the tick it lands; and how many were fired and how many boats they pushed. */
  readonly volley = { shots: [] as { x: number; z: number; marked: number; lands: number }[], last: -1, fired: 0, pushed: 0 };
  /** The geyser: the tick it began to bubble and the tick it erupted (-1 until each), and the hulls it has thrown this time. */
  readonly vent = { warned: -1, erupted: -1, thrown: new Set<number>() };
  /** How many times the geyser has thrown each hull, for the Stage to toss it. */
  readonly geysered: Uint8Array;
  /** Which hulls the whirlpool holds now. */
  private readonly inWhirl: boolean[] = [];
  /** Kept home: where each hull crossed the line and the berth it glides to, xyz then xyzw each. */
  private readonly homeFrom: number[][] = [];
  private readonly homeTo: number[][] = [];
  /** With `bends`: where across the track the fastest water runs at each sample, from its middle towards +side. */
  private readonly fastLine = new Map<Sample, number>();

  constructor(R: Rapier, track: Track, options: RaftOptions) {
    this.track = track;
    this.count = options.count;
    this.keel = options.keel ?? TUNING.raftKeel;
    this.half = options.half ?? TUNING.raftHalf;
    this.crew = options.crew ?? TUNING.raftCrew;
    this.keepHome = options.keepHome ?? false;
    this.drag = TUNING.raftDrag * (options.drag ?? 1);
    this.whirlAt = options.whirl ? riverWhirl(track) : null;
    this.geyserAt = options.geyser ? riverGeyser(track) : null;
    this.battery = options.cannons ? riverBattery(track) : null;
    this.krakenAt = options.kraken ? riverKraken(track) : null;
    this.geysered = new Uint8Array(options.count);
    if (options.bends) {
      // How sharply the track turns here, over a window either side, and which way: the fast
      // water stands out towards the bend's outside, by as much as the bend is sharp.
      const W = TUNING.boatTrack.thalweg;
      const w = Math.max(1, Math.round(W.window / TUNING.sampleSpacing));
      const all = track.samples;
      all.forEach((s, k) => {
        const a = all[Math.max(0, k - w)];
        const b = all[Math.min(all.length - 1, k + w)];
        if (a.seg !== s.seg || b.seg !== s.seg) return void this.fastLine.set(s, 0);
        const span = Math.max(1e-6, (Math.min(all.length - 1, k + w) - Math.max(0, k - w)) * TUNING.sampleSpacing);
        // The change of direction towards +side, per unit run: a bend's curvature, signed.
        const turning = ((b.tan[0] - a.tan[0]) * s.side[0] + (b.tan[1] - a.tan[1]) * s.side[1] + (b.tan[2] - a.tan[2]) * s.side[2]) / span;
        this.fastLine.set(s, -Math.max(-1, Math.min(1, turning * W.radius)) * W.share * s.half);
      });
    }
    this.rush = options.rush ?? false;
    this.catchUp = this.rush ? (options.catchUp ?? TUNING.raftCatchUp) : 0;
    const round = options.hull === 'round';
    const friction = options.friction ?? TUNING.raftFriction;
    // A boat narrower than a raft is lifted as if it were a raft's width, or it went over in
    // every crowd (`boatTrack.stance`): the water's push on a narrow hull rights it too little.
    this.reach = round ? [TUNING.raftRound * 0.6, TUNING.raftRound * 0.6] : [Math.max(this.half[0], options.half ? TUNING.boatTrack.stance : 0) * 0.85, this.half[2] * 0.85];
    this.world = newWorld(R, TUNING.substeps);
    trimeshCollider(R, this.world, track.collider, true);
    for (const peg of track.pegs) {
      this.world.createCollider(
        R.ColliderDesc.cylinder(peg.halfHeight, peg.radius)
          .setTranslation(peg.pos[0], peg.pos[1], peg.pos[2])
          .setFriction(friction)
          .setFrictionCombineRule(R.CoefficientCombineRule.Min)
          .setRestitution(0.2),
      );
    }
    this.poses = new Float32Array(this.count * 7);
    const rng = new PRNG(options.seed);
    this.rng = rng;
    const [hx, hy, hz] = this.half;
    // As many abreast as fit across the starting water, half a hull's width apart.
    const columns = Math.max(1, Math.floor((2 * track.samples[0].half - 0.4) / (2 * hx + Math.max(0.2, hx))));
    const first = track.samples[0].remaining;
    // The starting water ends at the course's second mark; the front row sits two units short of it.
    const front = (Object.values(track.marks).sort((a, b) => a - b)[1] ?? 26) - 2;
    // Crews: every marble dealt to a raft at random. Its own stream, so it moves nothing else.
    const deal = new PRNG(`${options.seed}-crews`);
    const marbles = Array.from({ length: this.count * this.crew }, (_, k) => k);
    for (let k = marbles.length - 1; k > 0; k--) {
      const j = Math.floor(deal.next() * (k + 1));
      [marbles[k], marbles[j]] = [marbles[j], marbles[k]];
    }
    for (let k = 0; k < this.crew; k++) {
      const rows = Math.ceil(this.crew / 2);
      this.seats.push([this.crew === 1 ? 0 : (k % 2 === 0 ? -1 : 1) * hx * 0.45, hy + TUNING.marbleRadius, (Math.floor(k / 2) - (rows - 1) / 2) * ((2 * hz * 0.7) / Math.max(1, rows - 1))]);
    }
    for (let i = 0; i < this.count; i++) {
      const row = Math.floor(i / columns);
      const col = i % columns;
      // Rows back from the front of the starting water, the front row nearest the run. The water
      // is at its full depth a unit in, and no row may start further back than that.
      const distance = Math.max(1.5, front - row * (2 * hz + 0.5));
      const s = this.sampleAt(first - distance);
      const across = (col - (columns - 1) / 2) * (2 * hx + Math.max(0.2, hx)) + (rng.next() - 0.5) * 0.06;
      const lift = s.depth + hy + 0.05;
      const p: V3 = [s.pos[0] + s.side[0] * across + s.nrm[0] * lift, s.pos[1] + s.side[1] * across + s.nrm[1] * lift, s.pos[2] + s.side[2] * across + s.nrm[2] * lift];
      const q = quatMul(quatBasis(s.side, s.nrm, s.tan), quatAxis([0, 1, 0], (rng.next() - 0.5) * 0.3));
      const body = this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(p[0], p[1], p[2])
          .setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] })
          .setAngularDamping(options.spinDamping ?? TUNING.raftAngularDamping)
          .setCcdEnabled(true)
          .setCanSleep(false),
      );
      // Density is set so every hull weighs what a raft does, and the same lift floats any of them.
      const hull = round
        ? R.ColliderDesc.cylinder(hy, TUNING.raftRound).setDensity((TUNING.raftDensity * 4 * hx * hz) / (Math.PI * TUNING.raftRound * TUNING.raftRound))
        : R.ColliderDesc.cuboid(hx, hy, hz).setDensity((TUNING.raftDensity * TUNING.raftHalf[0] * TUNING.raftHalf[1] * TUNING.raftHalf[2]) / (hx * hy * hz));
      this.world.createCollider(hull.setFriction(friction).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0.2), body);
      this.bodies.push(body);
      this.remaining.push(s.remaining);
      this.best.push(s.remaining);
      this.stalled.push(0);
      this.finishedTick.push(-1);
      this.over.push(false);
      this.inWhirl.push(false);
      this.seized.push(false);
      this.gone.push(false);
      this.backAt.push(-1);
      this.backTo.push(0);
      this.crews.push(marbles.slice(i * this.crew, (i + 1) * this.crew));
    }
    this.read();
  }

  /**
   * Whether the race is over, as a marble race has it: every raft is home, or the time after the
   * first one home has run out. (`over` in here is a raft that has gone over.)
   */
  ended(): boolean {
    if (this.finishOrder.length >= this.count) return true;
    if (this.finishOrder.length === 0) return false;
    return this.tick >= this.finishedTick[this.finishOrder[0]] + TUNING.raceEndSeconds * TUNING.simHz;
  }

  /** The place each marble finishes in: its raft's. Marbles on a raft not yet home come after, by distance left. */
  marblePlaces(): number[] {
    const afloat = [];
    for (let i = 0; i < this.count; i++) if (this.finishedTick[i] < 0) afloat.push(i);
    afloat.sort((a, b) => this.remaining[a] - this.remaining[b]);
    const places: number[] = [];
    [...this.finishOrder, ...afloat].forEach((raft, place) => {
      for (const marble of this.crews[raft]) places[marble] = place;
    });
    return places;
  }

  /** Whether a raft is out of the water, its crew swimming or carrying it. */
  ashore(i: number): boolean {
    return this.backAt[i] >= 0;
  }

  /**
   * Take a raft out of the water and put it back, upright and still, at the next checkpoint
   * down the course, `seconds` from now.
   */
  private carry(i: number, seconds: number): void {
    const done = this.track.length - this.best[i];
    const to = Math.min(this.track.length - 6, (Math.floor(done / TUNING.raftCheckpoint) + 1) * TUNING.raftCheckpoint);
    // A crew swims: the further the checkpoint, the longer it takes.
    const swim = Math.max(seconds, (to - done) / TUNING.raftSwimSpeed);
    this.backAt[i] = this.tick + Math.round(swim * TUNING.simHz);
    this.backTo[i] = to;
    this.bodies[i].setEnabled(false);
  }

  private relaunch(i: number): void {
    const s = this.sampleAt(this.track.length - this.backTo[i]);
    const hy = this.half[1];
    const across = (this.rng.next() - 0.5) * 2 * Math.max(0, s.half - 1.2);
    const lift = s.depth + hy + 0.05;
    const body = this.bodies[i];
    const q = quatBasis(s.side, s.nrm, s.tan);
    body.setTranslation({ x: s.pos[0] + s.side[0] * across + s.nrm[0] * lift, y: s.pos[1] + s.side[1] * across + s.nrm[1] * lift, z: s.pos[2] + s.side[2] * across + s.nrm[2] * lift }, true);
    body.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    body.setEnabled(true);
    this.backAt[i] = -1;
    this.over[i] = false;
    this.stalled[i] = 0;
    this.best[i] = Math.min(this.best[i], s.remaining);
    this.remaining[i] = s.remaining;
  }

  step(): void {
    const dt = 1 / TUNING.simHz;
    const hy = this.half[1];
    const [rx, rz] = this.reach;
    // The leader, for the catch-up current. Once a raft is home the leader is at the line.
    let lead = 0;
    if (this.catchUp > 0 && this.finishOrder.length === 0) {
      lead = Infinity;
      for (let i = 0; i < this.count; i++) lead = Math.min(lead, this.remaining[i]);
    }
    if (this.whirlAt) this.turnWhirl();
    if (this.geyserAt) this.erupt();
    if (this.battery) this.fire();
    if (this.krakenAt) this.seize();
    for (let i = 0; i < this.count; i++) {
      if (this.backAt[i] >= 0 && this.tick >= this.backAt[i]) this.relaunch(i);
      if (this.finishedTick[i] >= 0 || this.gone[i] || this.backAt[i] >= 0) continue;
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
      const hurry = 1 + this.catchUp * Math.min(1, Math.max(0, this.remaining[i] - lead) / (this.track.length * 0.25));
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
        const edge = Math.min(1, Math.abs(lateral - (this.fastLine.get(s) ?? 0)) / Math.max(0.1, s.half));
        // In the whirlpool's reach the river's current gives way to the whirlpool's.
        const current = this.whirled(centre) ? 0 : s.flow * hurry * (1 - TUNING.waterEdgeSlow * edge * edge);
        const wet = Math.min(1, under / TUNING.raftDraft);
        const drag = this.drag * wet * dt;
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
      if (this.finishedTick[i] >= 0 || this.gone[i] || this.backAt[i] >= 0) continue;
      const body = this.bodies[i];
      const t = body.translation();
      const centre: V3 = [t.x, t.y, t.z];
      if (inBox(centre, this.track.finish)) {
        this.finishedTick[i] = this.tick;
        this.finishOrder.push(i);
        this.remaining[i] = 0;
        // Out of the water at the line, so it is not in the way of the rafts behind; or, kept,
        // glided on to a berth in the harbour, in rows, as a regatta's boats are: left to float,
        // the boats home heaped at the harbour's end wall.
        body.setEnabled(false);
        if (this.keepHome) {
          const r = body.rotation();
          this.homeFrom[i] = [t.x, t.y, t.z, r.x, r.y, r.z, r.w];
          this.homeTo[i] = this.berth(this.finishOrder.length - 1, centre);
        }
        continue;
      }
      if (centre[1] < this.track.killY) {
        this.lost++;
        if (this.rush) this.carry(i, TUNING.raftSpillSeconds);
        else {
          this.gone[i] = true;
          body.setEnabled(false);
        }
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
        if (this.rush) {
          this.spills++;
          this.carry(i, TUNING.raftSpillSeconds);
          continue;
        }
      } else if (this.over[i] && upright > 0.8) {
        this.over[i] = false;
      }
      // Going round in the whirlpool, or lying in the still water round it, is not a stall: it
      // lets them all go together.
      if (this.inWhirl[i] || this.seized[i] || this.whirled(centre)) this.stalled[i] = 0;
      else if (s.remaining < this.best[i] - TUNING.gainEpsilon) {
        this.best[i] = s.remaining;
        this.stalled[i] = 0;
      } else if (++this.stalled[i] === Math.round(TUNING.raftJamSeconds * TUNING.simHz)) {
        this.jams.push({ raft: i, tick: this.tick, distance: this.track.length - s.remaining });
      } else if (this.rush && this.stalled[i] >= Math.round(TUNING.raftPortageSeconds * TUNING.simHz)) {
        this.portages++;
        this.carry(i, 2);
      }
    }
    this.read();
  }

  /**
   * The berth of the k-th hull home, xyz then xyzw: rows across the harbour past the line, the
   * first in the middle of the front row, turned to face back up the river. The rows close up
   * where the harbour is short of room for them all. `crossed` is where the hull crossed, for
   * the height it floats at.
   */
  private berth(k: number, crossed: V3): number[] {
    const B = TUNING.boatBerth;
    const from = this.track.marks.harbour ?? this.track.length - 8;
    const s0 = this.nearest(crossed) ?? this.sampleAt(this.track.length - from);
    const float = (crossed[0] - s0.pos[0]) * s0.nrm[0] + (crossed[1] - s0.pos[1]) * s0.nrm[1] + (crossed[2] - s0.pos[2]) * s0.nrm[2];
    const mid = this.sampleAt(this.track.length - Math.min(this.track.length - B.margin, from + B.from));
    const reach = mid.half - B.margin;
    const xs: number[] = [];
    for (let j = -Math.floor(reach / B.across); j <= Math.floor(reach / B.across); j++) xs.push(j * B.across);
    xs.sort((p, q) => Math.abs(p) - Math.abs(q) || p - q);
    const perRow = Math.max(1, xs.length);
    const rows = Math.ceil(this.count / perRow);
    const room = Math.max(0, this.track.length - B.margin - from - B.from);
    const back = rows > 1 ? Math.min(B.back, room / (rows - 1)) : B.back;
    const s = this.sampleAt(this.track.length - (from + B.from + Math.floor(k / perRow) * back));
    const across = xs[k % perRow] ?? 0;
    const p: V3 = [0, 1, 2].map((a) => s.pos[a] + s.side[a] * across + s.nrm[a] * float) as V3;
    const q = quatBasis([-s.side[0], -s.side[1], -s.side[2]], s.nrm, [-s.tan[0], -s.tan[1], -s.tan[2]]);
    return [...p, ...q];
  }

  /** Whether a point is within the whirlpool's reach while it is turning and has not let go. */
  private whirled(p: V3): boolean {
    const w = this.whirlAt;
    if (!w || this.whirl.formed < 0 || this.whirl.let >= 0) return false;
    return Math.hypot(p[0] - w.at[0], p[2] - w.at[2]) < TUNING.boatTrack.whirl.reach;
  }

  /**
   * The whirlpool: it forms as the leader comes within `ahead` of it, draws in every hull in its
   * reach, holds those that come within its `radius`, carried round it, and lets them all go
   * together, on downstream, once it holds `share` of those still racing or has held them for
   * `most` seconds (rules 9 and 10: every body of water has a way out, and a hold is what mixes).
   */
  private turnWhirl(): void {
    const W = TUNING.boatTrack.whirl;
    const w = this.whirlAt!;
    const state = this.whirl;
    const dt = 1 / TUNING.simHz;
    if (state.let >= 0) return;
    if (state.formed < 0) {
      const lead = Math.min(...this.remaining);
      if (this.track.length - lead >= w.distance - W.ahead) state.formed = this.tick;
      return;
    }
    let racing = 0;
    let held = 0;
    for (let i = 0; i < this.count; i++) if (this.finishedTick[i] < 0 && !this.gone[i]) racing++;
    const tan = this.sampleAt(this.track.length - w.distance).tan;
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0 || this.gone[i] || this.backAt[i] >= 0) continue;
      const body = this.bodies[i];
      const t = body.translation();
      const rx = t.x - w.at[0];
      const rz = t.z - w.at[2];
      const d = Math.max(1e-3, Math.hypot(rx, rz));
      if (d >= W.reach) continue;
      if (!this.inWhirl[i] && d < W.radius) {
        this.inWhirl[i] = true;
        state.taken++;
        if (state.first < 0) state.first = this.tick;
      }
      const v = body.linvel();
      const m = body.mass();
      // Round it (the same way as the river turns it, at `spin`) and in towards its rim.
      const tx = -rz / d;
      const tz = rx / d;
      if (this.inWhirl[i]) {
        held++;
        const keep = Math.min(W.radius, Math.max(W.radius * 0.45, d));
        const want = [tx * W.spin - (rx / d) * (d - keep) * 2, tz * W.spin - (rz / d) * (d - keep) * 2];
        body.applyImpulse({ x: (want[0] - v.x) * m * W.grip * dt, y: 0, z: (want[1] - v.z) * m * W.grip * dt }, true);
      } else {
        // Drawn in: strongest at its rim, nothing at the edge of its reach.
        const pull = W.draw * Math.min(1, (W.reach - d) / (W.reach - W.radius));
        body.applyImpulse({ x: (-rx / d + tx * 0.5) * pull * m * dt, y: 0, z: (-rz / d + tz * 0.5) * pull * m * dt }, true);
      }
    }
    const waited = state.first >= 0 ? (this.tick - state.first) / TUNING.simHz : 0;
    if (state.first >= 0 && (held >= Math.ceil(racing * W.share) || waited >= W.most)) {
      state.let = this.tick;
      // All at once, on down the river, each a little out from the middle as it went round.
      for (let i = 0; i < this.count; i++) {
        if (!this.inWhirl[i]) continue;
        this.inWhirl[i] = false;
        const body = this.bodies[i];
        const t = body.translation();
        const m = body.mass();
        const out = [t.x - w.at[0], t.z - w.at[2]];
        const n = Math.hypot(out[0], out[1]) || 1;
        body.applyImpulse({ x: (tan[0] * W.throw + (out[0] / n) * W.throw * 0.3) * m, y: 0, z: (tan[2] * W.throw + (out[1] / n) * W.throw * 0.3) * m }, true);
      }
    }
  }

  /**
   * The geyser: quiet until a boat is due over it as the warning ends (going as it is), then
   * bubbling, then erupting, when every boat over it is thrown on down the river, then resting
   * before a boat can set it off again. As at sea (`erupt` in regatta.ts, `geyser` in tuning).
   */
  private erupt(): void {
    const C = TUNING.geyser;
    const G = TUNING.boatTrack.geyser;
    const g = this.geyserAt!;
    const v = this.vent;
    if (v.erupted >= 0 && this.tick - v.erupted >= (C.rest + C.show) * TUNING.simHz) {
      v.warned = -1;
      v.erupted = -1;
    }
    if (v.erupted >= 0 && this.tick - v.erupted >= C.show * TUNING.simHz) return;
    const afloat = (i: number): boolean => this.finishedTick[i] < 0 && !this.gone[i] && this.backAt[i] < 0;
    if (v.warned < 0) {
      for (let i = 0; i < this.count; i++) {
        if (!afloat(i)) continue;
        const t = this.bodies[i].translation();
        const u = this.bodies[i].linvel();
        const x = t.x - g.at[0];
        const z = t.z - g.at[2];
        if (Math.hypot(x, z) > G.radius + C.reach) continue;
        const speed2 = u.x * u.x + u.z * u.z;
        const s = speed2 > 1e-6 ? Math.min(C.warn, Math.max(0, -(x * u.x + z * u.z) / speed2)) : 0;
        if (s >= C.warn * C.due && Math.hypot(x + u.x * s, z + u.z * s) < G.radius) {
          v.warned = this.tick;
          v.thrown.clear();
          break;
        }
      }
      return;
    }
    if (this.tick - v.warned < C.warn * TUNING.simHz) return;
    if (v.erupted < 0) v.erupted = this.tick;
    const tan = this.sampleAt(this.track.length - g.distance).tan;
    for (let i = 0; i < this.count; i++) {
      if (!afloat(i) || v.thrown.has(i)) continue;
      const body = this.bodies[i];
      const t = body.translation();
      if (Math.hypot(t.x - g.at[0], t.z - g.at[2]) >= G.radius) continue;
      const m = body.mass();
      body.applyImpulse({ x: tan[0] * G.throw * m, y: 0, z: tan[2] * G.throw * m }, true);
      v.thrown.add(i);
      this.geysered[i] = Math.min(255, this.geysered[i] + 1);
    }
  }

  /**
   * The cannons: while the first boat is in the bend, a shot every `every` seconds at the
   * thickest knot of the leaders where they will be when it lands, and a blast out from where it
   * lands, as a sea shot's (`weather.ts`). They fill the bend; a blast mixes nothing by itself.
   */
  private fire(): void {
    const C = TUNING.boatTrack.cannons;
    const W = TUNING.weather;
    const b = this.battery!;
    const racing: number[] = [];
    for (let i = 0; i < this.count; i++) if (this.finishedTick[i] < 0 && !this.gone[i] && this.backAt[i] < 0) racing.push(i);
    racing.sort((p, q) => this.remaining[p] - this.remaining[q]);
    const made = racing.length > 0 ? this.track.length - this.remaining[racing[0]] : 0;
    if (racing.length > 0 && made >= b.from && made <= b.to && (this.volley.last < 0 || this.tick - this.volley.last >= Math.round(C.every * TUNING.simHz))) {
      const front = racing.slice(0, Math.max(3, Math.ceil(racing.length * W.aimShare)));
      const pos = (i: number) => this.bodies[i].translation();
      let best = front[0];
      let most = -1;
      for (const i of front) {
        const p = pos(i);
        let n = 0;
        for (const j of racing) {
          const q = pos(j);
          if (Math.hypot(p.x - q.x, p.z - q.z) < W.blastRadius) n++;
        }
        if (n > most) {
          most = n;
          best = i;
        }
      }
      const p = pos(best);
      const v = this.bodies[best].linvel();
      this.volley.shots.push({ x: p.x + v.x * W.cannonFlight, z: p.z + v.z * W.cannonFlight, marked: this.tick, lands: this.tick + Math.round(W.cannonFlight * TUNING.simHz) });
      this.volley.last = this.tick;
      this.volley.fired++;
    }
    for (const shot of this.volley.shots) {
      if (shot.lands !== this.tick) continue;
      for (const i of racing) {
        const body = this.bodies[i];
        const t = body.translation();
        const dx = t.x - shot.x;
        const dz = t.z - shot.z;
        const d = Math.hypot(dx, dz);
        if (d > W.blastRadius) continue;
        const a = d > 0.05 ? Math.atan2(dx, dz) : (i * 2.39996) % (Math.PI * 2);
        const strength = W.blastSpeed * (1 - (0.5 * d) / W.blastRadius) * body.mass();
        body.applyImpulse({ x: Math.sin(a) * strength, y: 0, z: Math.cos(a) * strength }, true);
        this.volley.pushed++;
      }
    }
    // A landed shot is kept two seconds more, for its splash.
    this.volley.shots = this.volley.shots.filter((s) => this.tick - s.lands < 2 * TUNING.simHz);
  }

  /**
   * The kraken: announced as the first boat comes near, it rises and holds every boat that comes
   * into its band, still on the water, and lets them all go together `hold` seconds after it holds
   * `share` of those racing (or `most` after the first), throwing them on down the river. As the
   * sea's (`creatures.ts`): a hold, and it mixes; held for a moment only, nobody saw the catch.
   */
  private seize(): void {
    const K = TUNING.boatTrack.kraken;
    const k = this.krakenAt!;
    const state = this.kraken;
    const hz = TUNING.simHz;
    if (state.let >= 0) return;
    let lead = Infinity;
    let racing = 0;
    for (let i = 0; i < this.count; i++)
      if (this.finishedTick[i] < 0 && !this.gone[i]) {
        racing++;
        lead = Math.min(lead, this.remaining[i]);
      }
    const made = this.track.length - lead;
    if (state.announced < 0) {
      if (made >= k.distance - K.ahead) state.announced = this.tick;
      return;
    }
    if (state.rose < 0) {
      if (this.tick - state.announced >= K.rise * hz) state.rose = this.tick;
      else return;
    }
    const tan = this.sampleAt(this.track.length - k.distance).tan;
    const side = this.sampleAt(this.track.length - k.distance).side;
    const dt = 1 / hz;
    let held = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0 || this.gone[i] || this.backAt[i] >= 0) continue;
      const along = this.track.length - this.remaining[i] - k.distance;
      if (!this.seized[i] && Math.abs(along) < K.depth / 2) {
        this.seized[i] = true;
        state.taken++;
        if (state.first < 0) state.first = this.tick;
      }
      if (!this.seized[i]) continue;
      held++;
      const body = this.bodies[i];
      const v = body.linvel();
      const m = body.mass();
      body.applyImpulse({ x: -v.x * m * K.grip * dt, y: 0, z: -v.z * m * K.grip * dt }, true);
    }
    if (state.first < 0) return;
    if (state.full < 0 && (held >= Math.ceil(racing * K.share) || this.tick - state.first >= K.most * hz)) state.full = this.tick;
    if (state.full >= 0 && this.tick - state.full >= K.hold * hz) {
      state.let = this.tick;
      for (let i = 0; i < this.count; i++) {
        if (!this.seized[i]) continue;
        this.seized[i] = false;
        const body = this.bodies[i];
        const m = body.mass();
        const spread = Math.sin(i * 12.9898 + this.tick) * K.spread;
        body.applyImpulse({ x: (tan[0] * K.throw + side[0] * spread) * m, y: 0, z: (tan[2] * K.throw + side[2] * spread) * m }, true);
      }
    }
  }

  /** The cannons for the Stage, as a regatta's weather is (`Weather.sky`): the guns while they may fire, and the shots. Null with none. */
  riverSky(): Sky | null {
    const b = this.battery;
    const k = this.krakenAt;
    if (!b && !k) return null;
    let lead = Infinity;
    for (let i = 0; i < this.count; i++) if (this.finishedTick[i] < 0 && !this.gone[i]) lead = Math.min(lead, this.remaining[i]);
    const made = this.track.length - lead;
    const out = b !== null && made >= b.from - TUNING.eventAnnounceSeconds * 3 && made <= b.to + 6;
    const K = this.kraken;
    const gone = K.let >= 0 && this.tick - K.let >= TUNING.boatTrack.kraken.sink * TUNING.simHz;
    let held = 0;
    for (const s of this.seized) if (s) held++;
    const kraken: [number, number, number, number, number] | null = k && K.announced >= 0 && !gone ? [k.at[0], k.at[2], k.dir, K.let >= 0 ? 2 : K.rose >= 0 ? 1 : 0, held] : null;
    return {
      storm: null,
      calm: null,
      fog: null,
      strikes: [],
      shots: this.volley.shots.flatMap((s) => [s.x, s.z, (this.tick - s.marked) / Math.max(1, s.lands - s.marked)]),
      cannons: out && b ? b.guns.flatMap((g) => [g[0], g[2]]) : [],
      wave: null,
      squall: null,
      rare: { kraken, whale: null, serpent: [], serpentDir: 0, sirens: null, hurricane: null },
    };
  }

  /** The geyser for the Stage, as a regatta's are (`ventStates`): its state and how far through it, or nothing. */
  ventStates(): number[] {
    if (!this.geyserAt) return [];
    const C = TUNING.geyser;
    const v = this.vent;
    const s = (this.tick - (v.erupted >= 0 ? v.erupted : v.warned)) / TUNING.simHz;
    if (v.warned < 0) return [0, 0];
    if (v.erupted < 0) return [1, Math.min(1, s / C.warn)];
    if (s < C.show) return [2, s / C.show];
    return [3, Math.min(1, (s - C.show) / C.rest)];
  }

  /** The whirlpool for the Stage: 0 calm, 1 turning, 2 let go; empty where there is none. */
  whirlState(): number[] {
    if (!this.whirlAt) return [];
    return [this.whirl.let >= 0 ? 2 : this.whirl.formed >= 0 ? 1 : 0];
  }

  /** How long each raft still on the water has gone without headway, in seconds. */
  stalls(): number[] {
    return this.stalled.filter((_, i) => this.finishedTick[i] < 0 && !this.gone[i] && this.backAt[i] < 0).map((ticks) => ticks / TUNING.simHz);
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
    const glide = TUNING.boatBerth.seconds * TUNING.simHz;
    for (let i = 0; i < this.count; i++) {
      const a = this.homeFrom[i];
      const b = this.homeTo[i];
      if (a && b) {
        // Home and kept: on its glide to its berth, easing in and out of it.
        const u = Math.min(1, (this.tick - this.finishedTick[i]) / glide);
        const e = u * u * (3 - 2 * u);
        const dot = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6];
        const sign = dot < 0 ? -1 : 1;
        const q = [3, 4, 5, 6].map((c) => a[c] + (sign * b[c] - a[c]) * e);
        const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
        this.poses.set([a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e, q[0] / n, q[1] / n, q[2] / n, q[3] / n], i * 7);
        continue;
      }
      const t = this.bodies[i].translation();
      const r = this.bodies[i].rotation();
      this.poses.set([t.x, t.y, t.z, r.x, r.y, r.z, r.w], i * 7);
    }
  }
}

/** Rotate a vector by a quaternion given as Rapier gives it. */
export function turn(q: { x: number; y: number; z: number; w: number }, v: V3): V3 {
  const tx = 2 * (q.y * v[2] - q.z * v[1]);
  const ty = 2 * (q.z * v[0] - q.x * v[2]);
  const tz = 2 * (q.x * v[1] - q.y * v[0]);
  return [v[0] + q.w * tx + q.y * tz - q.z * ty, v[1] + q.w * ty + q.z * tx - q.x * tz, v[2] + q.w * tz + q.x * ty - q.y * tx];
}
