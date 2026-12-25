import { balcony, braid, buildCourse, finishLine, pegField, ramp, startPad, sweeper, wet } from './pieces.ts';
import { PRNG } from './rng.ts';
import { inBox, islandHalf, type Sample, type Track } from './track.ts';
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
        // The first fork: an island down the bend, the inside arm short, narrow and slow, the
        // outside long, wide and fast (`boatTrack.fork`).
        sweeper({ degrees: 150, radius: 10, drop: 1.6, half: T.fork.half, ease: 4, island: T.fork.island }),
        ramp({ name: 'pinch', run: 10, drop: 1, half: T.pinch, ease: 5 }),
        // Rocks across the whole river, so no line through the rapids is clear of them. The first
        // row leaves the middle open: the pinch brings the field down the middle, and a rock
        // there pinned boats against it.
        pegField({ name: 'rapids', run: 18, drop: 1.8, first: 4, rowGap: 3.2, count: 5, half: T.half, ease: 3, rows: [[-0.95, 0.95], [-1.9, 0, 1.9]] }),
        ramp({ name: 'lip', run: 3, drop: 0.2 }),
        ramp({ name: 'drop', run: 3, drop: 1.6 }),
        // Wide water below the drop, with islands the field spreads round (`boatTrack.wide`). The
        // whirlpool, off for now, forms at its head (`riverWhirl`).
        braid({ name: 'pool', ...T.wide }),
        // Narrowed back over a run of its own: narrowed in the bend, the field came to the
        // kraken's bar abreast and twice as many went over in the pile (`boatTrack.narrows`).
        ramp({ name: 'narrows', ...T.narrows, half: T.half }),
        sweeper({ degrees: -150, radius: 10, drop: 1.6 }),
        ramp({ name: 'out', run: 6, drop: 0.5 }),
        // The run to the line doubles back beside itself, lower (`boatTrack.balcony`): the
        // geyser stands on the upper deck by its low bank, and what it throws over the bank comes
        // down on the lower deck, further on, or anywhere else it is thrown (`erupt`).
        balcony({ ...T.balcony, over: true }),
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
  /**
   * A hull that leaves the water and does not come down on it, or goes over, is put back where it
   * was last afloat and upright (`boatTrack.back`), in place of being carried on to the next
   * checkpoint: a fall costs it, and never takes it further on.
   */
  putBack?: boolean;
}

/** A hull's time out of the water: where it left it and came down, by how far along the course, and why. */
export interface Flight {
  hull: number;
  /** Ticks it left the water and came down on it again, or was put back. */
  left: number;
  down: number;
  from: number;
  to: number;
  /** The geyser had hold of it as it left. */
  geyser: boolean;
  /** It came down on no water, or went over, and was put back where it left. */
  back: boolean;
}

/**
 * One of the river kraken's arms (`seize`): a body that goes where its pose says, standing at
 * `side` of the river `along` the course, turned `theta` from standing up towards lying across
 * the river, and sunk `sink` under the water.
 */
interface KrakenArm {
  body: RigidBody;
  length: number;
  side: number;
  along: number;
  theta: number;
  sink: number;
  /** The tick it began what it is doing, and what: 0 idle, 1 coming down, 2 lying, 3 going back. */
  from: number;
  doing: number;
  bar: boolean;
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
  /** Where in its clock the geyser starts the race, in ticks: the race's own, from its seed. */
  private readonly geyserPhase: number;
  private readonly battery: RiverBattery | null;
  private readonly krakenAt: RiverKraken | null;
  /**
   * The kraken: the ticks it was announced, laid its arm across the river, first had a boat at
   * the arm, held its share, and lifted the arm (-1 until each); how many boats came to the arm,
   * and how many times an arm came down among them.
   */
  readonly kraken = { announced: -1, rose: -1, first: -1, full: -1, let: -1, taken: 0, slaps: 0 };
  /** The boats at the kraken's arm, upstream of it while it lies across the river: not stalled, but held. */
  private readonly seized: boolean[] = [];
  /** The kraken's arms: kinematic bodies, each three capsules tapering to its tip, standing on a bank and laid across the river from it. */
  private readonly arms: KrakenArm[] = [];
  private nextSlap = -1;
  private slapSide = 1;
  /** The cannons' shots: where each lands, the tick it was marked and the tick it lands; and how many were fired and how many boats they pushed. */
  readonly volley = { shots: [] as { x: number; z: number; y: number; marked: number; lands: number; gun: number; struck: Set<number> }[], last: -1, fired: 0, pushed: 0, hits: [] as { hull: number; tick: number; direct: boolean }[] };
  /** The geyser: the tick it began to bubble and the tick it erupted (-1 until each), and the hulls it has thrown this time. */
  readonly vent = { warned: -1, erupted: -1, thrown: new Set<number>() };
  /** How many times the geyser's column has had hold of each hull. */
  readonly geysered: Uint8Array;
  /** How many times each hull has come down on the water after a flight, for the Stage's splash. */
  readonly landed: Uint8Array;
  /** Every time a hull was out of the water for `boatTrack.back.flight` or more. */
  readonly flights: Flight[] = [];
  private readonly putBack: boolean;
  /** Where each hull was last afloat and upright: how far along the course, and across it. */
  private readonly lastWet: [number, number][] = [];
  /** Ticks each hull has been out of the water, and the tick it left (-1 afloat). */
  private readonly dry: number[] = [];
  private readonly leftAt: number[] = [];
  private readonly leftFrom: number[] = [];
  /** The tick the geyser's column last had hold of each hull. */
  private readonly jetAt: number[] = [];
  /** Across the track where each hull goes back in, or NaN for anywhere. */
  private readonly backAcross: number[] = [];
  /** Which hulls the whirlpool holds now. */
  private readonly inWhirl: boolean[] = [];
  /** Kept home: where each hull crossed the line and the berth it glides to, xyz then xyzw each. */
  private readonly homeFrom: number[][] = [];
  private readonly homeTo: number[][] = [];
  /** With `bends`: where across the track the fastest water runs at each sample, from its middle towards +side. */
  private readonly fastLine = new Map<Sample, number>();
  /** Where the current's two waves of wander start, for this race (`boatTrack.wander`). */
  private readonly wanderPhase: [number, number];
  /** Where each wave of the wide water's boils starts, for this race (`boatTrack.boils`). */
  private readonly boilPhase: number[];
  /** With `bends`: how fast the river widens at each sample, its half-width gained a unit run, and how far it is from the river's own width to the wide water's, 0 to 1. */
  private readonly widening = new Map<Sample, { gain: number; open: number }>();
  /** Whether the river runs as a river (`bends`): its fast water swings out in a bend and its current wanders. */
  private readonly bends: boolean;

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
    // Its own stream, so it moves nothing else.
    // The current's wander, from a stream of its own so it moves nothing else (`boatTrack.wander`).
    const wander = new PRNG(`${options.seed}-wander`);
    this.wanderPhase = [wander.next() * 2 * Math.PI, wander.next() * 2 * Math.PI];
    this.boilPhase = TUNING.boatTrack.boils.waves.map(() => wander.next() * 2 * Math.PI);
    this.geyserPhase = Math.floor(new PRNG(`${options.seed}-geyser`).next() * TUNING.boatTrack.geyser.every * TUNING.simHz);
    this.battery = options.cannons ? riverBattery(track) : null;
    this.krakenAt = options.kraken ? riverKraken(track) : null;
    this.geysered = new Uint8Array(options.count);
    this.landed = new Uint8Array(options.count);
    this.putBack = options.putBack ?? false;
    this.bends = options.bends ?? false;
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
      // Where the river opens out, and by how much (`boatTrack.boils`): the wide water, from
      // where it opens to where it has narrowed back, and nowhere else.
      const B = TUNING.boatTrack;
      const from = track.marks.pool ?? Infinity;
      const to = track.marks.sweeper2 ?? -Infinity;
      all.forEach((s, k) => {
        const d = track.length - s.remaining;
        if (d < from || d > to) return;
        const a = all[Math.max(0, k - 1)];
        const b = all[Math.min(all.length - 1, k + 1)];
        const gain = a.seg === s.seg && b.seg === s.seg ? (b.half - a.half) / Math.max(1e-6, (Math.min(all.length - 1, k + 1) - Math.max(0, k - 1)) * TUNING.sampleSpacing) : 0;
        const open = Math.max(0, Math.min(1, (s.half - B.half) / Math.max(1e-6, B.wide.half - B.half)));
        if (gain !== 0 || open > 0) this.widening.set(s, { gain, open });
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
    if (this.krakenAt) {
      // One arm to lie right across the river, and two shorter ones to come down among those it
      // holds, one from each bank. Each starts sunk under the bed, out of the race.
      const K = TUNING.boatTrack.kraken;
      const half = this.krakenAt.half;
      const make = (length: number, bar: boolean, side: number): void => {
        const body = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -100, 0));
        K.girth.forEach((r, k) => {
          const piece = length / K.girth.length;
          this.world.createCollider(
            R.ColliderDesc.capsule(Math.max(0.01, piece / 2 - r), r)
              .setTranslation(0, piece * (k + 0.5), 0)
              .setFriction(friction)
              .setFrictionCombineRule(R.CoefficientCombineRule.Min)
              .setRestitution(0.2),
            body,
          );
        });
        this.arms.push({ body, length, side, along: this.krakenAt!.distance, theta: 0, sink: -length - 2, from: -1, doing: 0, bar });
      };
      make(2 * half - K.tipGap, true, 1);
      make(2 * half * K.slap.reach, false, 1);
      make(2 * half * K.slap.reach, false, -1);
      for (const a of this.arms) this.poseArm(a);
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
      this.backAcross.push(Number.NaN);
      this.lastWet.push([first - s.remaining, across]);
      this.dry.push(0);
      this.leftAt.push(-1);
      this.leftFrom.push(0);
      this.jetAt.push(-1);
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

  /**
   * Put a hull back on the water where it was last afloat and upright, still and the right way
   * up, and hold it there `boatTrack.back.seconds`: it came down on no water or stayed out of it,
   * and where it was is a moment before it left, so a fall never takes it further on. A hull that
   * went over on the water is righted where it is, the same way.
   */
  private sendBack(i: number): void {
    const B = TUNING.boatTrack.back;
    const [done, across] = this.lastWet[i];
    if (this.leftAt[i] >= 0) this.flights.push({ hull: i, left: this.leftAt[i], down: this.tick, from: this.leftFrom[i], to: done, geyser: this.jetAt[i] >= 0 && this.leftAt[i] - this.jetAt[i] <= B.flight * TUNING.simHz * 2, back: true });
    this.backTo[i] = done;
    this.backAcross[i] = across;
    this.relaunch(i);
    this.backTo[i] = done;
    this.backAcross[i] = across;
    this.bodies[i].setEnabled(false);
    this.backAt[i] = this.tick + Math.round(B.seconds * TUNING.simHz);
  }

  /** A hull out of the water has come down on it: a flight, if it was out long enough to be one. */
  private down(i: number, s: Sample): void {
    const B = TUNING.boatTrack.back;
    if (this.tick - this.leftAt[i] >= B.flight * TUNING.simHz) {
      this.flights.push({ hull: i, left: this.leftAt[i], down: this.tick, from: this.leftFrom[i], to: this.track.length - s.remaining, geyser: this.jetAt[i] >= 0 && this.leftAt[i] - this.jetAt[i] <= B.flight * TUNING.simHz * 2, back: false });
      this.landed[i] = Math.min(255, this.landed[i] + 1);
    }
    this.leftAt[i] = -1;
    this.dry[i] = 0;
  }

  private relaunch(i: number): void {
    const s = this.sampleAt(this.track.length - this.backTo[i]);
    const hy = this.half[1];
    const across = Number.isNaN(this.backAcross[i]) ? (this.rng.next() - 0.5) * 2 * Math.max(0, s.half - 1.2) : Math.max(-s.half + 0.6, Math.min(s.half - 0.6, this.backAcross[i]));
    const lift = s.depth + hy + 0.05;
    const body = this.bodies[i];
    const q = quatBasis(s.side, s.nrm, s.tan);
    body.setTranslation({ x: s.pos[0] + s.side[0] * across + s.nrm[0] * lift, y: s.pos[1] + s.side[1] * across + s.nrm[1] * lift, z: s.pos[2] + s.side[2] * across + s.nrm[2] * lift }, true);
    body.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    body.setEnabled(true);
    this.backAt[i] = -1;
    this.backAcross[i] = Number.NaN;
    this.dry[i] = 0;
    this.leftAt[i] = -1;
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
        const water = this.parted(s, lateral);
        const edge = water.edge;
        // In the whirlpool's reach the river's current gives way to the whirlpool's.
        const current = this.whirled(centre) ? 0 : s.flow * hurry * water.speed * (1 - TUNING.waterEdgeSlow * edge * edge);
        const part = this.whirled(centre) ? 0 : s.flow * water.push;
        const wet = Math.min(1, under / TUNING.raftDraft);
        const drag = this.drag * wet * dt;
        const lift = TUNING.raftLift * under * dt;
        // The water's speed past this corner. A keel resists the sideways part of it harder.
        const slip: V3 = [s.tan[0] * current + s.side[0] * part - vp[0], s.tan[1] * current + s.side[1] * part - vp[1], s.tan[2] * current + s.side[2] * part - vp[2]];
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
        if (this.putBack) this.sendBack(i);
        else if (this.rush) this.carry(i, TUNING.raftSpillSeconds);
        else {
          this.gone[i] = true;
          body.setEnabled(false);
        }
        continue;
      }
      const s = this.nearest(centre);
      // Afloat: no higher over the floor than the water lifts it, and a little more.
      const wet = s !== null && (centre[0] - s.pos[0]) * s.nrm[0] + (centre[1] - s.pos[1]) * s.nrm[1] + (centre[2] - s.pos[2]) * s.nrm[2] < s.depth + hy + TUNING.boatTrack.back.clear;
      if (this.putBack) {
        if (!wet) {
          if (this.leftAt[i] < 0) {
            this.leftAt[i] = this.tick;
            this.leftFrom[i] = this.lastWet[i][0];
          }
          if (++this.dry[i] >= TUNING.boatTrack.back.dry * TUNING.simHz) {
            this.sendBack(i);
            continue;
          }
        } else if (this.leftAt[i] >= 0) {
          // Come down on the course much further on than any throw carries a boat (off the
          // kraken's bend, one fell eleven units onto the harbour past the line, and never
          // finished), it is put back where it left the water.
          if (s !== null && this.track.length - s.remaining - this.leftFrom[i] > TUNING.boatTrack.back.ahead) {
            this.sendBack(i);
            continue;
          }
          this.down(i, s!);
        }
      }
      if (!s) continue;
      // In the air it counts where it left the water until it comes down: read from whatever it
      // was over, a boat thrown across the low bank was briefly far ahead and then back again.
      if (!this.putBack || wet) this.remaining[i] = s.remaining;
      // Over: the raft's own up no longer points out of the water.
      const up = turn(body.rotation(), [0, 1, 0]);
      const upright = up[0] * s.nrm[0] + up[1] * s.nrm[1] + up[2] * s.nrm[2];
      if (wet && upright > 0.8) this.lastWet[i] = [this.track.length - s.remaining, (centre[0] - s.pos[0]) * s.side[0] + (centre[1] - s.pos[1]) * s.side[1] + (centre[2] - s.pos[2]) * s.side[2]];
      // Turning over in the air is not going over: only a hull that comes down upside down has.
      if (!this.over[i] && upright < 0.2 && (wet || !this.putBack)) {
        this.over[i] = true;
        this.tips++;
        if (this.putBack) {
          // Come down upside down on the water, it is righted where it is: put back where it
          // was last upright, as at first, every boat the geyser threw onto the lower deck went
          // over as it came down and was sent back up to the upper.
          this.spills++;
          this.lastWet[i] = [this.track.length - s.remaining, (centre[0] - s.pos[0]) * s.side[0] + (centre[1] - s.pos[1]) * s.side[1] + (centre[2] - s.pos[2]) * s.side[2]];
          this.sendBack(i);
          continue;
        }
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
      else if (!wet && this.putBack) continue;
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
  /**
   * The water at a point `lateral` across the river by sample `s`: how far it is from the fastest
   * water as a share of the channel's half-width (`edge`), how fast it runs as a share of the
   * river's own speed, and how fast it runs sideways, as a share of that, towards +side (`push`).
   * Beside an island the channel is the arm the point is in, its fastest water down the arm's
   * middle and the narrower arm slower (`boatTrack.islands`); in front of one the water parts.
   */
  private parted(s: Sample, lateral: number): { edge: number; speed: number; push: number } {
    const fast = this.fastLine.get(s) ?? 0;
    const d = this.track.length - s.remaining;
    // A river's current is never steady: it wanders from side to side, a little, in two slow
    // waves along it that drift down it, from where this race's started. Steady, the river took
    // every boat the same way in every race, and the same boats round each island.
    const W = TUNING.boatTrack.wander;
    const t = this.tick / TUNING.simHz;
    const wander = this.bends ? W.share * (Math.sin((2 * Math.PI * (d - W.drift * t)) / W.waves[0] + this.wanderPhase[0]) + Math.sin((2 * Math.PI * (d - W.drift * t)) / W.waves[1] + this.wanderPhase[1])) / 2 : 0;
    // Where the river opens out its water fans out, each line of it keeping its share of the
    // width, and boils: up from under the drop, in waves that run down it slower than a boat and
    // across it, so boats a second apart, or side by side, are carried apart. In a straight
    // line of the current nothing parted a queue, and the field took one side of every island.
    let boil = 0;
    const wide = this.widening.get(s);
    if (wide) {
      const B = TUNING.boatTrack.boils;
      boil = (lateral / Math.max(0.1, s.half)) * wide.gain * B.fan;
      let sum = 0;
      B.waves.forEach(([length, period, across], k) => (sum += Math.sin(2 * Math.PI * (d / length - t / period + lateral / across) + this.boilPhase[k])));
      boil += (wide.open * B.share * sum) / B.waves.length;
    }
    const open = { edge: Math.min(1, Math.abs(lateral - fast) / Math.max(0.1, s.half)), speed: 1, push: wander + boil };
    const isles = this.track.islands;
    if (isles.length === 0) return open;
    const I = TUNING.boatTrack.islands;
    for (const isle of isles) {
      const w = islandHalf(isle, d);
      if (w > 0) {
        const left = lateral < isle.across;
        const lo = left ? -s.half : isle.across + w;
        const hi = left ? isle.across - w : s.half;
        const arm = Math.max(0.1, hi - lo);
        const other = Math.max(0.1, left ? s.half - isle.across - w : isle.across - w + s.half);
        // A bend's fast water stands out in the arm as it does across the whole river.
        const mid = (lo + hi) / 2 + (fast * arm) / (2 * Math.max(0.1, s.half));
        return { edge: Math.min(1, Math.abs(lateral - mid) / (arm / 2)), speed: arm >= other ? 1 : Math.pow(arm / other, I.narrow), push: wander + boil };
      }
      const ahead = isle.from - d;
      const off = lateral - isle.across;
      if (ahead > 0 && ahead < I.nose && Math.abs(off) < isle.half + I.reach) open.push += (off < 0 ? -1 : 1) * I.part * (1 - ahead / I.nose);
    }
    return open;
  }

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
   * The geyser: bubbling, erupting and resting as a sea geyser does (`geyser` in tuning), but on
   * a clock of its own (`boatTrack.geyser.every`), not set off by a boat. Erupting, it is a column of water rising out of the vent,
   * fastest up its middle and spreading out as it rises, as tall as it is drawn. It drags each
   * part of a hull that is in it towards its own speed there, at nine points over the hull's
   * underside, so a hull over the middle goes up hardest, one at its edge goes up less and out
   * more, and one half in it is turned over. Nothing aims a hull anywhere: where it comes down,
   * and whether on water, is the race's.
   */
  private erupt(): void {
    const C = TUNING.geyser;
    const G = TUNING.boatTrack.geyser;
    const g = this.geyserAt!;
    const v = this.vent;
    const afloat = (i: number): boolean => this.finishedTick[i] < 0 && !this.gone[i] && this.backAt[i] < 0;
    const H = TUNING.simHz;
    // On its own clock, from a phase of the race's own: it warns, erupts and rests every `every`
    // seconds whoever is over it, so it hits the front of the field, the middle or the back as
    // the race has it. Set off by the first boat due over it, as at sea, it threw the leaders
    // every race, and one of them came down on the lower deck and won.
    const k = (this.tick + this.geyserPhase) % Math.round(G.every * H);
    if (k === 0) v.thrown.clear();
    v.warned = this.tick - k;
    v.erupted = k >= C.warn * H ? this.tick - (k - Math.round(C.warn * H)) : -1;
    if (v.erupted < 0 || this.tick - v.erupted >= C.show * H) return;
    // How far through the eruption, and the column's strength then: it shoots up, stands, and
    // falls back, as it is drawn (`tick` in render/geysers.ts).
    const p = (this.tick - v.erupted) / (C.show * TUNING.simHz);
    const rise = Math.min(1, p / 0.12);
    const strength = rise * rise * (3 - 2 * rise) * Math.max(0, p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1);
    if (strength <= 0) return;
    const surface = g.at[1] + TUNING.raftWater;
    const top = surface + G.high * strength;
    const dt = 1 / TUNING.simHz;
    const [hx, hy, hz] = this.half;
    for (let i = 0; i < this.count; i++) {
      if (!afloat(i)) continue;
      const body = this.bodies[i];
      const t = body.translation();
      if (Math.hypot(t.x - g.at[0], t.z - g.at[2]) >= G.radius + Math.hypot(hx, hz)) continue;
      const q = body.rotation();
      const vel = body.linvel();
      const w = body.angvel();
      const m = body.mass() / 9;
      let held = false;
      for (const lx of [-hx, 0, hx]) {
        for (const lz of [-hz, 0, hz]) {
          const r = turn(q, [lx, -hy, lz]);
          const at: V3 = [t.x + r[0], t.y + r[1], t.z + r[2]];
          const ox = at[0] - g.at[0];
          const oz = at[2] - g.at[2];
          const out = Math.hypot(ox, oz);
          if (out >= G.radius || at[1] > top || at[1] < surface - 0.4) continue;
          held = true;
          // The column's speed here: up, fastest in its middle and nothing at its edge; and out
          // from its middle, nothing at the water and more the higher it has risen, as a fountain
          // spreads. Only the part of a hull's speed out from the middle is dragged towards it:
          // dragged all ways, as at first, the column stopped every boat at its rim.
          const k = out / G.radius;
          const up = G.speed * strength * (1 - k * k);
          const risen = Math.max(0, Math.min(1, (at[1] - surface) / G.high));
          const ux = out > 1e-3 ? ox / out : 0;
          const uz = out > 1e-3 ? oz / out : 0;
          const vp: V3 = [vel.x + w.y * r[2] - w.z * r[1], vel.y + w.z * r[0] - w.x * r[2], vel.z + w.x * r[1] - w.y * r[0]];
          const radial = vp[0] * ux + vp[2] * uz;
          const outward = G.spread * G.speed * strength * risen;
          const f = G.grip * m * dt;
          // It never holds a hull back from coming in: the foot of a geyser draws water in.
          const pushOut = Math.max(0, outward - Math.max(0, radial)) * f;
          body.applyImpulseAtPoint({ x: ux * pushOut, y: (up - vp[1]) * f, z: uz * pushOut }, { x: at[0], y: at[1], z: at[2] }, true);
        }
      }
      if (!held) continue;
      this.jetAt[i] = this.tick;
      if (!v.thrown.has(i)) {
        v.thrown.add(i);
        this.geysered[i] = Math.min(255, this.geysered[i] + 1);
      }
    }
  }

  /**
   * The cannons: while a boat is on their stretch, a shot every `every` seconds at the thickest
   * knot of the boats on it, where they will be when it lands. The gunners aim; the rest is the
   * water's. A ball flies its arc, and where it lands the water is thrown up and out for a moment,
   * dragging each part of a hull that is in it towards its own speed there, at nine points over
   * the hull's underside, as the geyser's column does: a boat at the middle is thrown up, one at
   * the edge is pushed aside and tipped. A ball that comes down on a boat gives it its momentum at
   * the point it hits. Pushed out from where it landed at a set speed, as at first, a shot moved
   * the boats a little sideways and nobody watching could feel it (Joel, 2026-12-24).
   */
  private fire(): void {
    const C = TUNING.boatTrack.cannons;
    const W = TUNING.weather;
    const H = TUNING.simHz;
    const b = this.battery!;
    const racing: number[] = [];
    for (let i = 0; i < this.count; i++) if (this.finishedTick[i] < 0 && !this.gone[i] && this.backAt[i] < 0) racing.push(i);
    const on = racing.filter((i) => {
      const made = this.track.length - this.remaining[i];
      return made >= b.from && made <= b.to;
    });
    const pos = (i: number) => this.bodies[i].translation();
    if (on.length > 0 && (this.volley.last < 0 || this.tick - this.volley.last >= Math.round(C.every * H))) {
      let best = on[0];
      let most = -1;
      for (const i of on) {
        const p = pos(i);
        let n = 0;
        for (const j of on) {
          const q = pos(j);
          if (Math.hypot(p.x - q.x, p.z - q.z) < C.radius * 1.5) n++;
        }
        if (n > most) {
          most = n;
          best = i;
        }
      }
      const p = pos(best);
      const v = this.bodies[best].linvel();
      const x = p.x + v.x * W.cannonFlight;
      const z = p.z + v.z * W.cannonFlight;
      // The nearer gun fires.
      let gun = 0;
      for (let k = 1; k < b.guns.length; k++) if (Math.hypot(b.guns[k][0] - x, b.guns[k][2] - z) < Math.hypot(b.guns[gun][0] - x, b.guns[gun][2] - z)) gun = k;
      this.volley.shots.push({ x, z, y: p.y, marked: this.tick, lands: this.tick + Math.round(W.cannonFlight * H), gun, struck: new Set() });
      this.volley.last = this.tick;
      this.volley.fired++;
    }
    const dt = 1 / H;
    const [hx, hy, hz] = this.half;
    for (const shot of this.volley.shots) {
      const age = (this.tick - shot.lands) / H;
      if (age < 0 || age >= C.seconds) continue;
      const under = this.nearest([shot.x, shot.y, shot.z]);
      const surface = under ? under.pos[1] + under.depth : shot.y;
      // The ball's own momentum, on a boat it comes down on: its speed is its arc's as it lands.
      if (age === 0) {
        const g = b.guns[shot.gun];
        const T = W.cannonFlight;
        const vx = (shot.x - g[0]) / T;
        const vz = (shot.z - g[2]) / T;
        const vy = (surface - g[1]) / T + (TUNING.gravity * T) / 2;
        for (const i of racing) {
          const body = this.bodies[i];
          const t = body.translation();
          const q = body.rotation();
          const local = turn({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, [shot.x - t.x, surface - t.y, shot.z - t.z]);
          if (Math.abs(local[0]) > hx || Math.abs(local[2]) > hz) continue;
          const m = body.mass() * C.ball;
          body.applyImpulseAtPoint({ x: vx * m, y: vy * m, z: vz * m }, { x: shot.x, y: t.y + hy, z: shot.z }, true);
          shot.struck.add(i);
          this.volley.hits.push({ hull: i, tick: this.tick, direct: true });
        }
      }
      // The splash: thrown up and out, hardest at its middle and nothing at its rim, dying away.
      const strength = 1 - age / C.seconds;
      for (const i of racing) {
        const body = this.bodies[i];
        const t = body.translation();
        if (Math.hypot(t.x - shot.x, t.z - shot.z) >= C.radius + Math.hypot(hx, hz)) continue;
        const q = body.rotation();
        const vel = body.linvel();
        const w = body.angvel();
        const m = body.mass() / 9;
        let held = false;
        for (const lx of [-hx, 0, hx]) {
          for (const lz of [-hz, 0, hz]) {
            const r = turn(q, [lx, -hy, lz]);
            const at: V3 = [t.x + r[0], t.y + r[1], t.z + r[2]];
            const ox = at[0] - shot.x;
            const oz = at[2] - shot.z;
            const out = Math.hypot(ox, oz);
            if (out >= C.radius || at[1] < surface - 0.4 || at[1] > surface + 1) continue;
            held = true;
            const k = 1 - (out / C.radius) ** 2;
            const ux = out > 1e-3 ? ox / out : 0;
            const uz = out > 1e-3 ? oz / out : 0;
            const vp: V3 = [vel.x + w.y * r[2] - w.z * r[1], vel.y + w.z * r[0] - w.x * r[2], vel.z + w.x * r[1] - w.y * r[0]];
            const radial = vp[0] * ux + vp[2] * uz;
            const f = C.grip * m * dt;
            const pushOut = Math.max(0, C.out * strength * k - Math.max(0, radial)) * f;
            const up = Math.max(0, C.up * strength * k - vp[1]) * f;
            body.applyImpulseAtPoint({ x: ux * pushOut, y: up, z: uz * pushOut }, { x: at[0], y: at[1], z: at[2] }, true);
          }
        }
        if (held && !shot.struck.has(i)) {
          shot.struck.add(i);
          this.volley.pushed++;
          this.volley.hits.push({ hull: i, tick: this.tick, direct: false });
        }
      }
    }
    // A landed shot is kept two seconds more, for its splash.
    this.volley.shots = this.volley.shots.filter((s) => this.tick - s.lands < 2 * H);
  }

  /**
   * The kraken, by its arms alone. Announced as the first boat comes near, an arm rises standing on
   * a bank and falls across the river, and lies there, a bar the current presses the boats
   * against. While it holds them, shorter arms rise from either bank and come down among them,
   * and what they hit is pushed by what hits it: driven under, knocked aside, thrown. Once it holds
   * `share` of those racing (or `most` seconds after the first came to it) it lies `hold` seconds
   * more and lifts its arm back up, and the current takes them on. Nothing is pushed but by an arm
   * touching it (rule 7: an arm comes down onto the water, never onto the bed, and an arm coming
   * down keeps `slap.clear` from the bar, so no boat is caught between two of them).
   */
  private seize(): void {
    const K = TUNING.boatTrack.kraken;
    const k = this.krakenAt!;
    const state = this.kraken;
    const hz = TUNING.simHz;
    const bar = this.arms[0];
    let lead = Infinity;
    let racing = 0;
    for (let i = 0; i < this.count; i++)
      if (this.finishedTick[i] < 0 && !this.gone[i]) {
        racing++;
        lead = Math.min(lead, this.remaining[i]);
      }
    const made = this.track.length - lead;
    const since = (t: number): number => (this.tick - t) / hz;
    if (state.announced < 0 && made >= k.distance - K.ahead) {
      state.announced = this.tick;
      bar.from = this.tick;
      bar.doing = 1;
    }
    // The bar: up out of the water standing on its bank, then over and down across the river.
    if (bar.doing === 1) {
      const t = since(bar.from);
      bar.sink = -bar.length * Math.max(0, 1 - t / K.rise);
      const u = Math.max(0, Math.min(1, (t - K.rise) / K.fall));
      bar.theta = (Math.PI / 2) * u * u;
      if (u >= 1) {
        bar.doing = 2;
        bar.from = this.tick;
        state.rose = this.tick;
      }
    }
    // Who is at it: upstream of it, within `back`, while it lies there.
    let held = 0;
    let sum = 0;
    for (let i = 0; i < this.count; i++) {
      const along = this.track.length - this.remaining[i] - k.distance;
      const at = bar.doing === 2 && this.finishedTick[i] < 0 && !this.gone[i] && this.backAt[i] < 0 && along > -K.back && along < 0.6;
      if (at && !this.seized[i]) state.taken++;
      this.seized[i] = at;
      if (!at) continue;
      held++;
      sum += along;
      if (state.first < 0) state.first = this.tick;
    }
    if (bar.doing === 2) {
      if (state.first >= 0 && state.full < 0 && (held >= Math.ceil(racing * K.share) || since(state.first) >= K.most)) state.full = this.tick;
      if (state.full >= 0 && since(state.full) >= K.hold) {
        bar.doing = 3;
        bar.from = this.tick;
        state.let = this.tick;
      }
      // An arm comes down among them, from each bank in turn.
      if (state.first >= 0 && held > 0) {
        if (this.nextSlap < 0) this.nextSlap = this.tick + Math.round(K.slap.after * hz);
        const free = this.arms.find((a) => !a.bar && a.doing === 0 && a.side === this.slapSide);
        if (this.tick >= this.nextSlap && free) {
          const mean = k.distance + sum / held;
          free.along = Math.min(k.distance - K.slap.clear, mean);
          free.doing = 1;
          free.from = this.tick;
          this.slapSide = -this.slapSide;
          this.nextSlap = this.tick + Math.round(K.slap.every * hz);
          state.slaps++;
        }
      }
    }
    // Lifting it: back up standing, and down under the water.
    if (bar.doing === 3) {
      const t = since(bar.from);
      const u = Math.min(1, t / K.lift);
      bar.theta = (Math.PI / 2) * (1 - u * u * (3 - 2 * u));
      bar.sink = -bar.length * Math.max(0, Math.min(1, (t - K.lift) / K.sink));
      if (t >= K.lift + K.sink) bar.doing = 4;
    }
    // The arms that come down among them: up standing, over and down, a moment lying, back up, and under.
    const S = K.slap;
    for (const a of this.arms) {
      if (a.bar || a.doing === 0) continue;
      const t = since(a.from);
      const fall = S.up + S.fall;
      const lie = fall + S.lie;
      const back = lie + S.lift;
      a.sink = t < S.up ? -a.length * (1 - t / S.up) : t > back ? -a.length * Math.min(1, (t - back) / S.sink) : 0;
      if (t < S.up) a.theta = 0;
      else if (t < fall) a.theta = (Math.PI / 2) * ((t - S.up) / S.fall) ** 2;
      else if (t < lie) a.theta = Math.PI / 2;
      else if (t < back) {
        const u = (t - lie) / S.lift;
        a.theta = (Math.PI / 2) * (1 - u * u * (3 - 2 * u));
      } else a.theta = 0;
      if (t >= back + S.sink) {
        a.doing = 0;
        a.sink = -a.length - 2;
      }
    }
    for (const a of this.arms) this.poseArm(a);
  }

  /** Where an arm's pose puts it: on its bank, turned from standing towards lying across the river, at the water's surface. */
  private poseArm(a: KrakenArm): void {
    const s = this.sampleAt(this.track.length - a.along);
    const up = s.nrm;
    const c = Math.cos(a.theta);
    const n = Math.sin(a.theta);
    const d: V3 = [up[0] * c - a.side * s.side[0] * n, up[1] * c - a.side * s.side[1] * n, up[2] * c - a.side * s.side[2] * n];
    const z = s.tan;
    const x: V3 = [d[1] * z[2] - d[2] * z[1], d[2] * z[0] - d[0] * z[2], d[0] * z[1] - d[1] * z[0]];
    const lift = s.depth + a.sink + TUNING.boatTrack.kraken.above;
    const q = quatBasis(x, d, z);
    a.body.setNextKinematicTranslation({ x: s.pos[0] + s.side[0] * a.side * s.half + up[0] * lift, y: s.pos[1] + s.side[1] * a.side * s.half + up[1] * lift, z: s.pos[2] + s.side[2] * a.side * s.half + up[2] * lift });
    a.body.setNextKinematicRotation({ x: q[0], y: q[1], z: q[2], w: q[3] });
  }

  /** The kraken's arms for the Stage: for each out of the water, its base, the way it runs from there, the way the river runs, and its length. */
  private armSky(): number[] {
    const out: number[] = [];
    for (const a of this.arms) {
      if (a.sink <= -a.length) continue;
      const p = a.body.translation();
      const q = a.body.rotation();
      const d = turn(q, [0, 1, 0]);
      const z = turn(q, [0, 0, 1]);
      out.push(p.x, p.y, p.z, d[0], d[1], d[2], z[0], z[1], z[2], a.length);
    }
    return out;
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
      rare: { kraken, arms: this.armSky(), whale: null, serpent: [], serpentDir: 0, sirens: null, hurricane: null },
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

  /**
   * The sample a point in the channel belongs to: the nearest along the track, anywhere across it.
   * Where the course runs beside itself at another height (a balcony), a point more than a unit
   * from the water's height over a floor counts as that much further along from it, so a hull on
   * the lower deck, or under the upper, is the lower deck's. In one channel nothing is that far.
   */
  private nearest(p: V3): Sample | null {
    let best: Sample | null = null;
    let least = Infinity;
    for (const k of this.track.near(p)) {
      const s = this.track.samples[k];
      const d = [p[0] - s.pos[0], p[1] - s.pos[1], p[2] - s.pos[2]];
      const lateral = Math.abs(d[0] * s.side[0] + d[1] * s.side[1] + d[2] * s.side[2]);
      if (lateral > s.half + 1) continue;
      const over = d[0] * s.nrm[0] + d[1] * s.nrm[1] + d[2] * s.nrm[2];
      const along = Math.abs(d[0] * s.tan[0] + d[1] * s.tan[1] + d[2] * s.tan[2]) + Math.max(0, Math.abs(over - s.depth) - 1);
      if (along >= least) continue;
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
