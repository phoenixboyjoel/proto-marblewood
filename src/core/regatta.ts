import type { EventName } from './events.ts';
import { crestHeight, Weather } from './weather.ts';
import { buildCourse, finishLine, startPad, wet, type Piece } from './pieces.ts';
import { PRNG } from './rng.ts';
import { buildSea, currentAt, Gusts, nearestOn, onReef, onSandbar, shadows, type Sea, type SeaCourseData, type XZ } from './sea.ts';
import { SEA_COURSES } from './sea-courses.ts';
import type { Track } from './track.ts';
import { TUNING } from './tuning.ts';
import { newWorld, type Rapier } from './world.ts';
import { seaWaves, waveFlow, waveHeight, type Wave } from './waves.ts';

type World = InstanceType<Rapier['World']>;
type RigidBody = ReturnType<World['createRigidBody']>;

/**
 * The Regatta: one small boat for each marble, on open water, round a course of marks. Nobody
 * steers. Each boat sails itself to the next mark, and what the crowd controls is the wind: it
 * swings every so often, and a boat cannot sail straight into it, so a swing can put a mark
 * upwind of half the fleet and downwind of the rest. The course is data (`sea.ts`,
 * `sea-courses.ts`): marks, rocks, currents, and which of the sea's ways (gusts, wind shadow,
 * character, carrying) it has on.
 *
 * Boats are held flat on the water: they slide and turn but cannot tip or sink. This is beside
 * the race, like the rafts: Race knows nothing of it.
 */

/**
 * The lake as the Stage draws it: a level sheet of water with walls, a peg for every buoy and
 * rock in the order the course lists them, and the line. Not a course for marbles.
 */
export function regattaLake(data: SeaCourseData = SEA_COURSES.lake): Track {
  const solids: { at: XZ; radius: number }[] = [];
  for (const piece of data.pieces) {
    if (piece.kind === 'buoy') solids.push({ at: piece.at, radius: TUNING.boatBuoy });
    else if (piece.kind === 'gate' || piece.kind === 'finish') solids.push({ at: piece.from, radius: TUNING.boatBuoy }, { at: piece.to, radius: TUNING.boatBuoy });
    else if (piece.kind === 'rock') solids.push({ at: piece.at, radius: piece.radius });
  }
  const pegs: Piece = (l) => {
    for (const s of solids) l.peg(s.at[1], s.at[0]);
  };
  const track = buildCourse(data.name === 'lake' ? 'regatta' : `sea-${data.name}`, [0, 10, 0], [
    wet({ depth: TUNING.lakeDepth, flow: 0 }, startPad({ run: data.length, drop: 0, half: data.half, wall: 1, columns: 1, layers: 1 }), pegs, finishLine({ run: 2, drop: 0 })),
  ]);
  track.pegs.forEach((peg, i) => (peg.radius = solids[i]?.radius ?? TUNING.boatBuoy));
  return track;
}

export interface RegattaOptions {
  count: number;
  seed: string | number;
  /** The course. Without one, the lake as Step H had it. */
  sea?: SeaCourseData;
  /** A box, or a hull with a pointed bow. The pointed one is what the step time is in doubt about. */
  hull?: 'box' | 'pointed';
  /** Off, the wind never swings. */
  swings?: boolean;
  /** Measure how the boats bump and turn (`Feel`), for the report. Changes nothing in the race. */
  feel?: boolean;
  /**
   * Floating boats: bodies free to heave, pitch and roll on the water, driven by forces, as a
   * marble is (docs/plan-physics-boats.md). Off, the boats are held flat and their velocity is set.
   */
  float?: boolean;
  /** With floating boats, whether the sea's waves (`waves.ts`) lift and push them. On unless said. */
  waves?: boolean;
  /** The waves this many times as high as `seaWaves`, in place of the course's own `swell`. */
  swell?: number;
  /** Afloat, the waves' clock at the first step, in seconds: the Stage's sea has been running through the hold. */
  waveFrom?: number;
  /**
   * How the wind drives a boat: `tack`, by the polar, which no boat can sail into and so zigzags
   * upwind; or `push`, a toy pushed by the wind, slowest into it but never stopped by it, which
   * points at its mark (`pushed`). Tack unless said.
   */
  sailing?: 'tack' | 'push';
  /** Off, a course's geysers never go off (`--no-geysers`, `?geysers=0`), to race it with and without. */
  geysers?: boolean;
}

/** Which way a body's bow points across the water, from +Z towards +X, however it is pitched and rolled. */
function headingOf(q: { x: number; y: number; z: number; w: number }): number {
  return Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
}

/** A vector of a body's own turned into the world's, by its rotation q. */
function turn(q: { x: number; y: number; z: number; w: number }, x: number, y: number, z: number): [number, number, number] {
  // v + 2w(u × v) + 2u × (u × v), u the vector part of q.
  const cx = q.y * z - q.z * y;
  const cy = q.z * x - q.x * z;
  const cz = q.x * y - q.y * x;
  return [x + 2 * (q.w * cx + q.y * cz - q.z * cy), y + 2 * (q.w * cy + q.z * cx - q.x * cz), z + 2 * (q.w * cz + q.x * cy - q.y * cx)];
}

/**
 * How the boats feel to watch as bodies on the water, measured for `npm run regatta`:
 * - `bumps`: boat-to-boat contacts begun;
 * - for a sample of bumps, each boat in it: `shove`, how much its velocity changed in the step
 *   it was hit (units a second); `slowed`, its speed half a second later over its speed before;
 *   `turned`, how far the bump turned it in that half second beyond where its helm turned it
 *   (degrees); `slid`, how far it went sideways of the way it was heading when hit, in that
 *   half second (units);
 * - `pile`: the most boats touching one another in one group at once;
 * - `jammed`: boat-seconds spent touching another boat while stalled; `jamLongest`, the longest
 *   one boat was so, in seconds;
 * - `gain`: samples of how fast a boat's speed changed, in units a second each second, while it
 *   touched no other boat: what momentum looks like;
 * - `radius`: samples of a boat's turning circle while it turned at least `feelTurning`.
 */
export interface Feel {
  bumps: number;
  shove: number[];
  slowed: number[];
  turned: number[];
  slid: number[];
  pile: number;
  jammed: number;
  jamLongest: number;
  gain: number[];
  radius: number[];
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const rad = (deg: number): number => (deg * Math.PI) / 180;

/**
 * How hard a sail pulls, by the angle between where the boat points and where the wind is
 * going: 0 is running before it, a quarter-turn is across it, and past boatNoGo it does not pull.
 */
/**
 * A toy pushed by the wind (`sailing: 'push'`): fastest running before it, slowest straight into
 * it, and never stopped by it, so it points at its mark and never goes about. The other way to
 * read "toy boats" (docs/plan-physics-boats.md, step 4); Joel chooses.
 */
function pushed(off: number): number {
  const low = TUNING.pushUpwind;
  return low + ((1 - low) * (1 + Math.cos(off))) / 2;
}

function pull(off: number): number {
  const deg = (Math.abs(off) * 180) / Math.PI;
  const noGo = TUNING.boatNoGo;
  if (deg <= 90) return 0.85 + (0.15 * deg) / 90;
  if (deg <= noGo) return 1 - (0.3 * (deg - 90)) / (noGo - 90);
  return Math.max(0, 0.7 * (1 - (deg - noGo) / 15));
}

/** Where line p0-p1 crosses line a-b, if it does. */
function crosses(p0: XZ, p1: XZ, a: XZ, b: XZ): boolean {
  const side = (p: XZ, q: XZ, r: XZ): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = side(a, b, p0);
  const d2 = side(a, b, p1);
  const d3 = side(p0, p1, a);
  const d4 = side(p0, p1, b);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/**
 * How far round the rocks a boat has to sail to a mark from each unit square of the lake, worked
 * out once. A boat steers down it, so it goes round a rock and not into it; with no rocks a boat
 * sails straight at the mark, as it always has.
 */
class Chart {
  readonly cols: number;
  readonly rows: number;
  readonly cost: Float32Array;
  private readonly half: number;

  constructor(sea: Sea, target: (p: XZ) => XZ) {
    const { half, length } = sea.data;
    this.half = half;
    this.cols = Math.ceil(2 * half);
    this.rows = Math.ceil(length);
    const n = this.cols * this.rows;
    this.cost = new Float32Array(n).fill(Infinity);
    const blocked = new Uint8Array(n);
    const centre = (c: number, r: number): XZ => [c - half + 0.5, r + 0.5];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const p = centre(c, r);
        for (const rock of sea.rocks) if (Math.hypot(p[0] - rock.at[0], p[1] - rock.at[1]) < rock.radius + TUNING.boatHalf[2] + 0.3) blocked[r * this.cols + c] = 1;
      }
    }
    // Seeded from every square close to the mark, then spread out round the rocks (Dijkstra, eight ways).
    const queue: number[] = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const p = centre(c, r);
        const t = target(p);
        if (!blocked[r * this.cols + c] && Math.hypot(p[0] - t[0], p[1] - t[1]) < 1) {
          this.cost[r * this.cols + c] = 0;
          queue.push(r * this.cols + c);
        }
      }
    }
    const steps: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    // A simple bucketed sweep is enough at this size: relax until nothing changes.
    let changed = true;
    while (changed) {
      changed = false;
      for (let pass = 0; pass < 2; pass++) {
        for (let k = 0; k < n; k++) {
          const i = pass === 0 ? k : n - 1 - k;
          if (blocked[i]) continue;
          const c = i % this.cols;
          const r = (i - c) / this.cols;
          for (const [dc, dr, w] of steps) {
            const cc = c + dc;
            const rr = r + dr;
            if (cc < 0 || rr < 0 || cc >= this.cols || rr >= this.rows) continue;
            const j = rr * this.cols + cc;
            if (blocked[j]) continue;
            // Compared as stored: past 64 a float32 is 8e-6 apart, so a double against a
            // float32 with a finer tolerance than that never settles, and the sweep never ends.
            const via = Math.fround(this.cost[j] + w);
            if (via < this.cost[i] - 1e-3) {
              this.cost[i] = via;
              changed = true;
            }
          }
        }
      }
    }
    void queue;
  }

  private at(x: number, z: number): number {
    const c = Math.max(0, Math.min(this.cols - 1, Math.floor(x + this.half)));
    const r = Math.max(0, Math.min(this.rows - 1, Math.floor(z)));
    return this.cost[r * this.cols + c];
  }

  /** The way down the chart from a place, as an angle from +z towards +x, or null where it has nothing to say. */
  way(x: number, z: number): number | null {
    let best = this.at(x, z);
    let dir: number | null = null;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 2 * Math.PI;
      const v = this.at(x + Math.sin(a) * 1.5, z + Math.cos(a) * 1.5);
      if (v < best - 1e-6) {
        best = v;
        dir = a;
      }
    }
    return dir;
  }
}

export class Regatta {
  readonly track: Track;
  readonly sea: Sea;
  readonly count: number;
  /** xyz then xyzw per boat, refreshed every tick. */
  readonly poses: Float32Array;
  /** The mark each boat is making for, counting from 0; the number of marks once it is home. */
  readonly mark: number[] = [];
  readonly finishedTick: number[] = [];
  readonly finishOrder: number[] = [];
  /** A boat home: where it crossed (world x, z, its heading and its height over the water) and its berth (x, z, heading). */
  private readonly homeFrom: number[][] = [];
  private readonly homeTo: number[][] = [];
  /** The way the wind is going, as an angle from +Z towards +X, and every time it swung. */
  wind: number;
  readonly swings: { tick: number; to: number }[] = [];
  /** Times any boat went about, changing the side it takes the wind on. */
  tacks = 0;
  /** Times a boat that had stopped bore away to get going again. */
  escapes = 0;
  /** Times a boat that had come no further for a long time was carried on. Each is a fault of the course. */
  carried = 0;
  /** Where each carry was: the tick, the mark the boat was making for, and where it was in the lake's terms. */
  readonly carries: { tick: number; mark: number; x: number; z: number }[] = [];
  /** How much each boat's sail is worth this race: a little luck, so the fleet is not all one boat. */
  readonly trim: number[] = [];
  /** Each boat's share of the wind after gusts and the shadows of others, this tick. */
  readonly breeze: Float64Array;
  /** Gusts and lulls on the water, where the course has them. */
  readonly gusts: Gusts | null;
  /** The crowd's weather (`weather.ts`): what it calls, where it acts, and what it does to each boat. */
  readonly weather: Weather;
  /** The whirlpool each boat is going round in, or -1. */
  readonly held: Int32Array;
  /** Ticks each boat has still to sit aground on a sandbar, and the tick until which it cannot ground again. */
  readonly aground: Int32Array;
  private readonly clearOf: Int32Array;
  /** Times a boat ran aground, and boat-ticks spent over a reef: what the shallows cost the fleet. */
  groundings = 0;
  reefTicks = 0;
  /** Each whirlpool: when it formed, when the first boat went in, how many it has held, and when it let them go (-1 until then). */
  readonly whirls: { formed: number; first: number; taken: number; let: number }[] = [];
  /** Each geyser: the tick it began to bubble (-1 while it is quiet) and the tick it erupted (-1 until it does). */
  readonly vents: { warned: number; erupted: number; thrown: Set<number> }[] = [];
  /** Boats a geyser has thrown, over the race, and how many times each one was. */
  boatsGeysered = 0;
  geysered: Uint8Array;
  private readonly geysersOn: boolean;
  tick = 0;
  /** Whether the boats float (`float` in the options), and the waves that lift them, if any. */
  readonly floating: boolean;
  /** Pushed by the wind (`sailing: 'push'`) rather than sailing by the polar. */
  readonly push: boolean;
  /** Afloat, the waves' clock at the first step (`waveFrom`). */
  private readonly waveFrom: number;
  private readonly waves: Wave[];
  /** For a floating boat, what its helm and sail ask this tick: the speed it wants through the water, the spin, the water's own velocity, and whether it is sailing at all. */
  private readonly goal: Float64Array;
  private readonly spinTo: Float64Array;
  private readonly ux: Float64Array;
  private readonly uz: Float64Array;
  private readonly sailing: Uint8Array;
  /** Times a floating boat went under and was lifted back: each is a fault. */
  sunk = 0;
  /**
   * How floating boats ride, sampled: each sample's lean from upright and its height over the
   * still water, and the boats that ever went past `flipAt` degrees over.
   */
  readonly ride = { lean: [] as number[], heave: [] as number[], flips: 0, righted: 0, shoves: 0 };
  private readonly flipped: Uint8Array;

  private readonly world: World;
  private readonly bodies: RigidBody[] = [];
  /** The point on each mark a boat aims at, in world terms, and the solid things it steers round. */
  private readonly obstacles: { x: number; z: number; radius: number }[] = [];
  /** What of a creature is solid this step, as colliders (`creatureSolids`). */
  private readonly R: Rapier;
  private creatureBody: InstanceType<Rapier['Collider']>[] = [];
  private creatureKey = '';
  private readonly charts: (Chart | null)[] = [];
  private readonly origin: [number, number];
  private readonly side: number[] = [];
  private readonly slow: number[] = [];
  private readonly awayUntil: number[] = [];
  private readonly awaySide: number[] = [];
  private readonly eager: number[] = [];
  private readonly best: number[] = [];
  private readonly bestTick: number[] = [];
  private readonly ring: Float64Array;
  /** Afloat, which way about its length a boat the weather lays over goes, chosen as it goes: 0 upright. */
  private readonly heelSide: Int8Array;
  /**
   * Afloat, a boat the weather laid over is brought up over the time the state's drawing took:
   * the substeps that will take as it lies (`riseOf`), those left (`rise`) of all of them
   * (`riseAll`), and the lean it started up from, in radians (`riseFrom`).
   */
  private readonly riseOf: Int32Array;
  private readonly rise: Int32Array;
  private readonly riseAll: Int32Array;
  private readonly riseFrom: Float64Array;
  /** Afloat, each boat's push from the weather as it was last step, x then z. */
  private readonly pushWas: Float64Array;
  /** Afloat, how many substeps each boat has been upside down. */
  private readonly overTicks: Int32Array;
  /** Afloat, how many boats each whirlpool holds this step. */
  private readonly inPool: Int32Array;
  private readonly prevX: Float64Array;
  private readonly prevZ: Float64Array;
  private readonly rng: PRNG;
  private readonly swinging: boolean;
  private readonly water: number;
  /** Where each leg starts in the lake's terms: the middle of the fleet on the start line, then each mark in turn. */
  private readonly legFrom: XZ[] = [];
  /** How far along the course each leg starts, by the straight lines between the marks. */
  private readonly legAt: number[] = [];
  /** The length of the course by the straight lines from the start through every mark. */
  courseLength = 0;
  /** How the boats bump and turn, when measured (`feel` in the options). */
  readonly feel: Feel | null;
  private readonly events: InstanceType<Rapier['EventQueue']> | null;
  private readonly boatOf = new Map<number, number>();
  /** Pairs of boats touching now, as `a * count + b` with a < b. */
  private readonly touching = new Set<number>();
  /** The turn each boat's helm asked for this tick, and the heading turned by bumps, added up. */
  private readonly helm: Float64Array;
  private readonly knocked: Float64Array;
  /** The spin a bump gave each boat, beyond its helm: it carries on and dies away (`boatKnockKeep`). */
  private readonly spin: Float64Array;
  private readonly speedWas: Float64Array;
  /** Each boat's speed at the end of the last tick, for how fast it gathers or loses way. */
  private readonly speedLast: Float64Array;
  private readonly vxWas: Float64Array;
  private readonly vzWas: Float64Array;
  private readonly jamFor: Int32Array;
  private readonly after: { i: number; tick: number; knocked: number; speed: number; x: number; z: number; heading: number }[] = [];

  constructor(R: Rapier, track: Track, options: RegattaOptions) {
    this.R = R;
    this.track = track;
    this.count = options.count;
    this.sea = buildSea(options.sea ?? SEA_COURSES.lake);
    const data = this.sea.data;
    this.swinging = options.swings ?? true;
    this.floating = options.float ?? false;
    this.push = options.sailing === 'push';
    this.waves = this.floating && options.waves !== false ? seaWaves(options.swell ?? data.swell ?? 1) : [];
    this.waveFrom = options.waveFrom ?? 0;
    this.goal = new Float64Array(this.count);
    this.spinTo = new Float64Array(this.count);
    this.ux = new Float64Array(this.count);
    this.uz = new Float64Array(this.count);
    this.sailing = new Uint8Array(this.count);
    this.flipped = new Uint8Array(this.count);
    this.world = newWorld(R, TUNING.substeps);
    const origin = track.samples[0].pos;
    this.origin = [origin[0], origin[2]];
    this.water = origin[1] + TUNING.lakeDepth;
    const half = data.half;
    const length = data.length;
    // The lake's four walls. The floor is not in the physics: boats are held at the surface.
    const wall = (x: number, z: number, hx: number, hz: number): void => {
      this.world.createCollider(R.ColliderDesc.cuboid(hx, 1, hz).setTranslation(origin[0] + x, this.water, origin[2] + z).setFriction(0.05).setRestitution(0.2));
    };
    wall(-half - 0.5, length / 2, 0.5, length / 2 + 1);
    wall(half + 0.5, length / 2, 0.5, length / 2 + 1);
    wall(0, -0.5, half + 1, 0.5);
    wall(0, length + 0.5, half + 1, 0.5);
    // Buoys and rocks, in the order the course lists them, as the Stage's pegs are.
    for (const piece of data.pieces) {
      const solid = (at: XZ, radius: number): void => {
        this.obstacles.push({ x: origin[0] + at[0], z: origin[2] + at[1], radius });
        this.world.createCollider(R.ColliderDesc.cylinder(1, radius).setTranslation(origin[0] + at[0], this.water, origin[2] + at[1]).setFriction(0.05).setRestitution(0.3));
      };
      if (piece.kind === 'buoy') solid(piece.at, TUNING.boatBuoy);
      else if (piece.kind === 'gate' || piece.kind === 'finish') {
        solid(piece.from, TUNING.boatBuoy);
        solid(piece.to, TUNING.boatBuoy);
      } else if (piece.kind === 'rock') solid(piece.at, piece.radius);
    }
    for (const m of this.sea.marks) this.charts.push(this.sea.rocks.length > 0 ? new Chart(this.sea, (p) => nearestOn(m.a, m.b, p)) : null);

    this.poses = new Float32Array(this.count * 7);
    this.breeze = new Float64Array(this.count).fill(1);
    this.feel = options.feel ? { bumps: 0, shove: [], slowed: [], turned: [], slid: [], pile: 0, jammed: 0, jamLongest: 0, gain: [], radius: [] } : null;
    this.events = options.feel ? new R.EventQueue(true) : null;
    this.helm = new Float64Array(this.count);
    this.knocked = new Float64Array(this.count);
    this.spin = new Float64Array(this.count);
    this.speedWas = new Float64Array(this.count);
    this.speedLast = new Float64Array(this.count);
    this.vxWas = new Float64Array(this.count);
    this.vzWas = new Float64Array(this.count);
    this.jamFor = new Int32Array(this.count);
    this.held = new Int32Array(this.count).fill(-1);
    this.ring = new Float64Array(this.count);
    this.inPool = new Int32Array(this.sea.whirlpools.length);
    this.overTicks = new Int32Array(this.count);
    this.pushWas = new Float64Array(this.count * 2);
    this.heelSide = new Int8Array(this.count);
    this.riseOf = new Int32Array(this.count);
    this.rise = new Int32Array(this.count);
    this.riseAll = new Int32Array(this.count);
    this.riseFrom = new Float64Array(this.count);
    this.aground = new Int32Array(this.count);
    this.clearOf = new Int32Array(this.count);
    for (let k = 0; k < this.sea.whirlpools.length; k++) this.whirls.push({ formed: -1, first: -1, taken: 0, let: -1 });
    for (let k = 0; k < this.sea.geysers.length; k++) this.vents.push({ warned: -1, erupted: -1, thrown: new Set() });
    this.geysersOn = options.geysers !== false;
    this.geysered = new Uint8Array(this.count);
    this.prevX = new Float64Array(this.count);
    this.prevZ = new Float64Array(this.count);
    const rng = new PRNG(options.seed);
    this.rng = rng;
    this.wind = rad(data.wind);
    this.gusts = data.gusts ? new Gusts(options.seed, half, length) : null;
    this.weather = new Weather(this.count, options.seed, { x0: origin[0] - half, x1: origin[0] + half, z0: origin[2], z1: origin[2] + length });
    // Each boat's own way of sailing, from a draw of its own, so the race's other luck is as it was.
    const character = new PRNG(`${options.seed}-character`);
    const [hx, hy, hz] = TUNING.boatHalf;
    const perRow = Math.max(1, Math.floor((2 * half - 8) / TUNING.boatSpacing));
    for (let i = 0; i < this.count; i++) {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const inRow = Math.min(perRow, this.count - row * perRow);
      const x = origin[0] + (col - (inRow - 1) / 2) * TUNING.boatSpacing + (rng.next() - 0.5) * 0.1;
      const z = origin[2] + 14 - row * (2 * hz + 0.9);
      const F = TUNING.float;
      const body = this.world.createRigidBody(
        this.floating
          ? // On the wave where it stands when the race starts, so it does not fall onto it or leap off it.
            R.RigidBodyDesc.dynamic().setTranslation(x, this.water + (this.waves.length > 0 ? waveHeight(this.waves, x, z, this.waveFrom) : 0), z).setCanSleep(false)
          : R.RigidBodyDesc.dynamic()
          .setTranslation(x, this.water, z)
          .enabledTranslations(true, false, true)
          .enabledRotations(false, true, false)
          // No damping: the helm sets the spin each step, and a bump's dies by `boatKnockKeep`.
          // Damped, the helm's own turn was taken for a bump's and worked against it.
          .setCanSleep(false),
      );
      // A pointed hull is a wedge at the bow on the same box. If the shape cannot be made, a box.
      const pointed =
        options.hull === 'pointed'
          ? R.ColliderDesc.convexHull(
              new Float32Array([-hx, -hy, -hz, hx, -hy, -hz, -hx, hy, -hz, hx, hy, -hz, -hx, -hy, hz * 0.3, hx, -hy, hz * 0.3, -hx, hy, hz * 0.3, hx, hy, hz * 0.3, 0, -hy, hz, 0, hy, hz]),
            )
          : null;
      // Afloat, the hull's sides go up and down past what floats: a hull as deep as it is drawn, tipped
      // by a pack, rode up onto the next one, and a whirlpool of 300 stacked them.
      // And its edges are rounded by `round`, so a hull in a pack slides along the next rather than catching a corner on it.
      const hull0 = this.floating
        ? F.round > 0
          ? R.ColliderDesc.roundCuboid(hx - F.round, F.sides - F.round, hz - F.round, F.round)
          : R.ColliderDesc.cuboid(hx, F.sides, hz)
        : R.ColliderDesc.cuboid(hx, hy, hz);
      const shape = (pointed ?? hull0).setFriction(0.05).setRestitution(TUNING.boatBounce);
      // Afloat: a mass of 1 with its weight low in the hull, as a box's inertia.
      const hull = this.world.createCollider(
        this.floating ? shape.setMassProperties(1, { x: 0, y: -F.ballast, z: 0 }, { x: (hy * hy + hz * hz) / 3, y: (hx * hx + hz * hz) / 3, z: (hx * hx + hy * hy) / 3 }, { x: 0, y: 0, z: 0, w: 1 }) : shape.setDensity(2),
        body,
      );
      if (options.feel) {
        hull.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);
        this.boatOf.set(hull.handle, i);
      }
      this.bodies.push(body);
      this.mark.push(0);
      this.finishedTick.push(-1);
      this.side.push(rng.next() < 0.5 ? -1 : 1);
      this.slow.push(0);
      this.awayUntil.push(0);
      this.awaySide.push(1);
      this.trim.push(1 + (rng.next() * 2 - 1) * TUNING.boatLuck);
      const [least, most] = TUNING.boatTackEager;
      this.eager.push(rad(data.character ? least + character.next() * (most - least) : 20));
      this.best.push(0);
      this.bestTick.push(0);
      this.prevX[i] = x;
      this.prevZ[i] = z;
    }
    this.read();
    // The course as a viewer reckons it: straight lines from the middle of the start through each
    // mark. How far a boat has got is how far along its leg it has come, not how near it is to the
    // next mark: two boats beating on opposite tacks swap the nearer one every zigzag.
    let sx = 0;
    let sz = 0;
    for (let i = 0; i < this.count; i++) {
      sx += (this.poses[i * 7] - origin[0]) / this.count;
      sz += (this.poses[i * 7 + 2] - origin[2]) / this.count;
    }
    let from: XZ = [sx, sz];
    for (const m of this.sea.marks) {
      const to = this.middle(m.a, m.b);
      this.legFrom.push(from);
      this.legAt.push(this.courseLength);
      this.courseLength += Math.hypot(to[0] - from[0], to[1] - from[1]);
      from = to;
    }
  }

  private middle(a: XZ, b: XZ): XZ {
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  }

  /** How far boat i has come along the course: the legs it has finished, and its way along this one. */
  made(i: number): number {
    const m = this.mark[i];
    if (m >= this.sea.marks.length) return this.courseLength;
    const [fx, fz] = this.legFrom[m];
    const mk = this.sea.marks[m];
    const to = this.middle(mk.a, mk.b);
    const lx = to[0] - fx;
    const lz = to[1] - fz;
    const length = Math.hypot(lx, lz);
    const x = this.poses[i * 7] - this.origin[0];
    const z = this.poses[i * 7 + 2] - this.origin[1];
    if (mk.kind !== 'buoy') {
      // A leg that ends at a line ends anywhere on it: what is left is how far the boat is from the
      // line, scaled so the leg still runs from 0 at its start to its length. Measured to the line's
      // middle, a boat crossing near one end of the bay's finish was 7 units short as it crossed.
      const left = toSegment(x, z, mk.a, mk.b) * (length / Math.max(1e-6, toSegment(fx, fz, mk.a, mk.b)));
      return this.legAt[m] + Math.max(0, Math.min(length, length - left));
    }
    const along = ((x - fx) * lx + (z - fz) * lz) / length;
    return this.legAt[m] + Math.max(0, Math.min(length, along));
  }

  /** The crowd's vote, stood in for by a coin: the wind swings. */
  private swing(): void {
    const data = this.sea.data;
    const by = this.rng.next() < 0.5 ? -1 : 1;
    if (data.swing === 'walk') {
      this.wind = wrap(this.wind + (by * TUNING.regattaSwing * Math.PI) / 180);
    } else {
      // Not once the leader is on the last leg, and never further than one swing from the course's wind.
      let last = false;
      for (let i = 0; i < this.count; i++) if (this.finishedTick[i] >= 0 || this.mark[i] >= this.sea.marks.length - 1) last = true;
      if (last) return;
      const base = rad(data.wind);
      const now = Math.round(wrap(this.wind - base) / rad(TUNING.regattaSwing));
      const choices = [-1, 0, 1].filter((k) => k !== now);
      this.wind = wrap(base + choices[by < 0 ? 0 : 1] * rad(TUNING.regattaSwing));
    }
    this.swings.push({ tick: this.tick, to: this.wind });
  }

  step(): void {
    const dt = 1 / TUNING.simHz;
    const data = this.sea.data;
    if (this.swinging && this.tick > 0 && this.tick % Math.round(TUNING.regattaWindSeconds * TUNING.simHz) === 0) this.swing();
    // Pushed by the wind, no way is closer to it than a boat can point.
    const beat = this.push ? Math.PI : (TUNING.boatNoGo * Math.PI) / 180;
    const [ox, oz] = this.origin;
    this.gusts?.drift(this.wind);
    if (this.weather.event) {
      const front = this.standings().filter((i) => this.finishedTick[i] < 0);
      this.weather.step(this.tick, (i) => ({ x: this.poses[i * 7], z: this.poses[i * 7 + 2] }), (i) => this.finishedTick[i] < 0, front, this.wind, (seconds) => this.ahead(seconds), (i) => this.made(i), (made) => this.along(made));
    } else this.weather.step(this.tick, () => ({ x: 0, z: 0 }), () => false, [], this.wind, () => ({ x: 0, z: 0 }));
    if (data.shadow) {
      const xs = new Float64Array(this.count);
      const zs = new Float64Array(this.count);
      const sailing = new Uint8Array(this.count);
      for (let i = 0; i < this.count; i++) {
        xs[i] = this.poses[i * 7];
        zs[i] = this.poses[i * 7 + 2];
        sailing[i] = this.finishedTick[i] < 0 ? 1 : 0;
      }
      shadows(xs, zs, sailing, this.wind, this.breeze);
    }
    this.sailing.fill(0);
    if (this.floating) {
      this.inPool.fill(0);
      for (let i = 0; i < this.count; i++) if (this.finishedTick[i] < 0 && this.held[i] >= 0) this.inPool[this.held[i]]++;
    }
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      this.helm[i] = 0;
      if (this.held[i] >= 0) {
        this.goRound(i);
        continue;
      }
      if (this.aground[i] > 0) {
        // On the sand: it sits where it is until it floats off.
        this.aground[i]--;
        this.hold(i, 0, 0, 0);
        continue;
      }
      if (this.weather.struck[i] > 0 || this.weather.seized(i)) {
        // Struck by lightning, or held by the kraken: it sits, sail and all, until it is let go.
        this.hold(i, 0, 0, 0);
        continue;
      }
      if (this.weather.over[i] > 0) {
        // Capsized by the squall: no sail and no helm. Its way through the water dies, and it
        // drifts downwind and with the current and any whirlpool until it is righted.
        const body = this.bodies[i];
        const t = body.translation();
        const v = body.linvel();
        let [cx, cz] = this.sea.currents.length > 0 ? currentAt(this.sea, t.x - ox, t.z - oz) : [0, 0];
        const [dx, dz] = this.draw(t.x - ox, t.z - oz, this.mark[i]);
        const drift = TUNING.weather.capsizeDrift;
        cx += dx + this.weather.push[i * 2] + Math.sin(this.wind) * drift;
        cz += dz + this.weather.push[i * 2 + 1] + Math.cos(this.wind) * drift;
        const k = Math.min(1, TUNING.weather.capsizeDrag * dt);
        this.hold(i, v.x + (cx - v.x) * k, v.z + (cz - v.z) * k, 0);
        this.spin[i] = 0;
        this.slow[i] = 0;
        continue;
      }
      const body = this.bodies[i];
      const t = body.translation();
      const q = body.rotation();
      const heading = this.floating ? headingOf(q) : 2 * Math.atan2(q.y, q.w);
      // In the hurricane the wind blows round its middle, so each boat has its own.
      const wind = this.weather.event ? (this.weather.windDir(this.tick, t.x, t.z) ?? this.wind) : this.wind;
      const mk = this.sea.marks[this.mark[i]];
      // Aim at the buoy, or at the nearest point of a line kept `lineInset` in from its ends: aimed
      // a boat's length in, a fleet coming at the finish from one side piled up round its end
      // post, some just outside the line, for three seconds, while the tower had them all but home.
      const aim = nearestOn(mk.a, mk.b, [t.x - ox, t.z - oz], mk.kind === 'buoy' ? 0 : Math.max(TUNING.boatBuoy + 2 * TUNING.boatHalf[2], TUNING.lineInset));
      let bearing = Math.atan2(aim[0] + ox - t.x, aim[1] + oz - t.z);
      const chart = this.charts[this.mark[i]];
      // The chart only where a rock stands between the boat and its mark. It steers by sixteen
      // ways, and a beat steered by it all the way went about four hundred times a race, as the
      // way it gave flicked from one side of the wind to the other.
      // Where the way round points into the wind the boat beats as it would to the mark, and
      // steers off the rock when it is close (below).
      if (chart && Math.hypot(aim[0] + ox - t.x, aim[1] + oz - t.z) > 2 && this.rockBetween(t.x - ox, t.z - oz, aim)) {
        const round = chart.way(t.x - ox, t.z - oz);
        if (round !== null && Math.abs(wrap(round - wind)) <= beat) bearing = round;
      }
      // In fog or a storm a boat's aim wanders: it steers for where it guesses the mark is.
      bearing += this.weather.steer(this.tick, i, t.x, t.z, Math.hypot(aim[0] + ox - t.x, aim[1] + oz - t.z));
      // Within hearing of the sirens a boat steers for their rock until it is close.
      const lured = this.weather.event ? this.weather.lure(this.tick, i, t.x, t.z) : null;
      if (lured) bearing = Math.atan2(lured.x - t.x, lured.z - t.z);
      let want = bearing;
      if (Math.abs(wrap(bearing - wind)) > beat) {
        // The mark is further upwind than a boat can point: sail as close to the wind as it can,
        // on one side or the other, and go about when the other side would serve clearly better
        // or the lake is running out.
        const on = (side: number): number => wind + side * beat;
        const worse = Math.abs(wrap(bearing - on(this.side[i]))) - Math.abs(wrap(bearing - on(-this.side[i])));
        const ahead = t.x - ox + Math.sin(on(this.side[i])) * 5;
        // Or when a rock or island is close ahead on this side and the other has more room: a
        // boat beating into an island stopped, bore away and came back to it for ten seconds.
        // Rocks only, and only into clear room: counting the buoys, and with any more room as
        // reason enough, boats rounding a mark went about back and forth, ten times as often.
        const here = (side: number): number => this.room(t.x - ox, t.z - oz, on(side), true);
        const blocked = here(this.side[i]) < TUNING.boatTackRoom && here(-this.side[i]) >= 2 * TUNING.boatTackRoom;
        // And never onto a side a rock blocks for a better way to the mark: the two went about
        // back and forth beside an island, three hundred times a race.
        const better = worse > this.eager[i] && here(-this.side[i]) >= TUNING.boatTackRoom;
        if (better || Math.abs(ahead) > data.half - 2 || blocked) {
          this.side[i] = -this.side[i];
          this.tacks++;
        }
        want = on(this.side[i]);
      }
      // Steer round any buoy or rock close ahead. Without this a boat that had just rounded one,
      // with the next dead ahead through it, sat pressed against it for the rest of the race.
      for (const other of this.weather.event ? [...this.obstacles, ...this.weather.solid(this.tick)] : this.obstacles) {
        const near = Math.hypot(other.x - t.x, other.z - t.z);
        if (near > 2 + other.radius) continue;
        const off = wrap(Math.atan2(other.x - t.x, other.z - t.z) - want);
        const clear = Math.PI / 3;
        if (Math.abs(off) >= clear) continue;
        // Round it on the near side, unless it is a buoy and that points the boat into the wind,
        // where the sail has nothing: one boat came at a finish buoy from outside the line, was
        // turned head to wind by it, stopped, bore away, came back and stopped again for twenty
        // seconds. Not a rock: between an island and a rock, going wide round one put a boat on
        // the other, and it went round in circles for fifty seconds. Rocks have the chart.
        const close = want + (off > 0 ? -1 : 1) * (clear - Math.abs(off));
        const wide = want + (off > 0 ? 1 : -1) * (clear + Math.abs(off));
        want = other.radius <= TUNING.boatBuoy && Math.abs(wrap(close - wind)) > beat && Math.abs(wrap(wide - wind)) <= beat ? wide : close;
      }
      // A boat that has stopped is against something: a buoy, a rock, a wall, or other boats, and
      // with the wind ahead it cannot drive off. It bears away across the wind for a moment, to
      // the side clear of the nearest buoy or rock, and then sails on. Without this, six boats
      // spent a race pressed against a buoy that stood between them and the next.
      const v = body.linvel();
      let [cx, cz] = this.sea.currents.length > 0 ? currentAt(this.sea, t.x - ox, t.z - oz) : [0, 0];
      const [dx, dz] = this.draw(t.x - ox, t.z - oz, this.mark[i]);
      cx += dx + this.weather.push[i * 2];
      cz += dz + this.weather.push[i * 2 + 1];
      if (this.weather.carry[i] > 0) {
        // On the wave's crest: carried on along its leg, as a current would carry it.
        const leg = this.legWay(this.mark[i]);
        cx += Math.sin(leg) * this.weather.carry[i];
        cz += Math.cos(leg) * this.weather.carry[i];
      }
      // The boat's way through the water: what the sail and keel act on. The current carries it besides.
      // Afloat, a wave's water moves too, back and forth under the boat, and the boat with it.
      const [sx, sz] = this.floating && this.waves.length > 0 ? waveFlow(this.waves, t.x, t.z, this.seaTime()) : [0, 0];
      const wx = v.x - cx - sx;
      const wz = v.z - cz - sz;
      // Stopped is making no way forward through the water, whatever is carrying the boat: one
      // bow to bow with another on the next leg was pushed back down the lake at two units a
      // second for twenty seconds, and by its speed alone it was never stopped.
      const way = wx * Math.sin(heading) + wz * Math.cos(heading);
      this.slow[i] = way < TUNING.boatStalled ? this.slow[i] + 1 : 0;
      if (this.slow[i] > Math.round(TUNING.boatStallSeconds * TUNING.simHz) && this.tick >= this.awayUntil[i]) {
        let nearest = this.obstacles[0];
        for (const other of this.obstacles) if (Math.hypot(other.x - t.x, other.z - t.z) - other.radius < Math.hypot(nearest.x - t.x, nearest.z - t.z) - nearest.radius) nearest = other;
        // Which side of the wind's line it is on; the boat goes the other way, unless that way has
        // less open water ahead of it than the other. Away from a buoy alone, a boat pinned on a
        // wall with a buoy upwind bore away into the wall every two and a half seconds, for good.
        const buoySide = Math.sign(wrap(Math.atan2(nearest.x - t.x, nearest.z - t.z) - wind)) || 1;
        const away = (side: number): number => this.room(t.x - ox, t.z - oz, wind + (side * 80 * Math.PI) / 180);
        this.awaySide[i] = away(buoySide) > away(-buoySide) + 1 ? buoySide : -buoySide;
        this.awayUntil[i] = this.tick + Math.round(TUNING.boatAwaySeconds * TUNING.simHz);
        this.side[i] = -this.side[i];
        this.slow[i] = 0;
        this.escapes++;
      }
      if (this.tick < this.awayUntil[i]) want = wind + (this.awaySide[i] * 80 * Math.PI) / 180;
      const turn = Math.max(-TUNING.boatTurn, Math.min(TUNING.boatTurn, wrap(want - heading) * 4));
      // The helm turns the boat, and a bump's spin goes on turning it a little longer: set to the
      // helm's alone, every boat that was hit went on as if nothing had touched it.
      this.helm[i] = turn;
      this.spin[i] *= Math.exp(-dt / TUNING.boatKnockKeep);
      if (this.floating) {
        // Afloat, the helm and the sail are forces, put on in each substep (`float`). The helm
        // turns towards its own turn and the share of a bump's spin the boat carries: towards its
        // own alone, it took a hit's turn straight back out, and a bump turned a boat half as far.
        this.spinTo[i] = turn + this.spin[i];
        this.ux[i] = cx;
        this.uz[i] = cz;
      } else {
        body.setAngvel({ x: 0, y: turn + this.spin[i], z: 0 }, true);
      }
      // The sail drives the boat along its own length; the keel stops it sliding sideways.
      const fx = Math.sin(heading);
      const fz = Math.cos(heading);
      const along = wx * fx + wz * fz;
      const across = wx * fz - wz * fx;
      const blow = (this.gusts ? this.gusts.at(t.x - ox, t.z - oz) : 1) * (data.shadow ? this.breeze[i] : 1);
      if (this.gusts || data.shadow) this.breeze[i] = blow;
      const weather = this.weather.event ? this.weather.windAt(this.tick, t.x, t.z) : 1;
      const shallow = this.sea.reefs.length > 0 && onReef(this.sea, t.x - ox, t.z - oz);
      if (shallow) this.reefTicks++;
      const target = TUNING.boatSpeed * this.trim[i] * (this.push ? pushed(wrap(heading - wind)) : pull(wrap(heading - wind))) * blow * weather * this.weather.drive(i) * (shallow ? TUNING.reefDrag : 1);
      if (this.floating) {
        this.goal[i] = target;
        this.sailing[i] = 1;
        continue;
      }
      const push = Math.max(-TUNING.boatAccel * dt, Math.min(TUNING.boatAccel * dt, target - along));
      const slip = -across * Math.min(1, TUNING.boatKeel * dt);
      body.setLinvel({ x: wx + fx * push + fz * slip + cx, y: 0, z: wz + fz * push - fx * slip + cz }, true);
    }
    this.before();
    this.creatureSolids();
    if (this.floating) this.shove();
    for (let k = 0; k < TUNING.substeps; k++) {
      if (this.floating) this.float(k);
      if (this.events) {
        this.world.step(this.events);
        this.contacts();
      } else this.world.step();
    }
    this.tick++;
    // What turned each boat beyond its helm and the spin it carried, in the step: a bump's. A
    // share of it is kept for the next step. A hull is light and narrow, and all of it turned a
    // boat a touch had barely moved by a fifth of a turn.
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      const body = this.bodies[i];
      const v = body.linvel();
      // A hit, not a press: in a pack every boat leans on its neighbours all the time, and kept,
      // that spin turned boats into the wind until they stalled, twice as often with 300.
      const hit = Math.hypot(v.x - this.vxWas[i], v.z - this.vzWas[i]) >= TUNING.boatKnockFrom;
      const kick = hit ? body.angvel().y - this.helm[i] - this.spin[i] : 0;
      this.spin[i] = this.held[i] >= 0 || this.aground[i] > 0 ? 0 : Math.max(-TUNING.boatKnockMost, Math.min(TUNING.boatKnockMost, this.spin[i] + kick * TUNING.boatKnockShare));
    }
    if (this.feel) this.measure(this.feel);
    this.crowdReach();
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      const t = this.bodies[i].translation();
      const mk = this.sea.marks[this.mark[i]];
      const here: XZ = [t.x - ox, t.z - oz];
      this.take(i, here);
      if (this.sea.sandbars.length > 0 && this.tick >= this.clearOf[i] && onSandbar(this.sea, here[0], here[1])) {
        this.aground[i] = Math.round(TUNING.sandbarSeconds * TUNING.simHz);
        this.clearOf[i] = this.tick + Math.round((TUNING.sandbarSeconds + TUNING.sandbarClear) * TUNING.simHz);
        this.groundings++;
      }
      const passed = mk.kind === 'buoy' ? Math.hypot(mk.a[0] - here[0], mk.a[1] - here[1]) <= this.reach[this.mark[i]] : crosses([this.prevX[i] - ox, this.prevZ[i] - oz], here, mk.a, mk.b);
      this.prevX[i] = t.x;
      this.prevZ[i] = t.z;
      if (!passed) continue;
      this.mark[i]++;
      if (this.mark[i] < this.sea.marks.length) continue;
      this.finishedTick[i] = this.tick;
      this.finishOrder.push(i);
      // Off the water at the last mark, so the boats behind have room to reach it, and on to a berth.
      this.bodies[i].setEnabled(false);
      const y = t.y - this.water - (this.floating && this.waves.length > 0 ? waveHeight(this.waves, t.x, t.z, this.seaTime()) : 0);
      this.homeFrom[i] = [t.x, t.z, headingOf(this.bodies[i].rotation()), y];
      this.homeTo[i] = this.berth(this.finishOrder.length - 1);
    }
    this.letGo();
    if (this.geysersOn) this.erupt();
    this.read();
    this.berthed();
    if (this.floating) this.rideNow();
    if (data.carry) this.carry();
  }

  /** Each sailing boat's velocity before the world steps: a bump is told from a press by how much the step changed it. */
  private before(): void {
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      const v = this.bodies[i].linvel();
      this.vxWas[i] = v.x;
      this.vzWas[i] = v.z;
      this.speedWas[i] = Math.hypot(v.x, v.z);
    }
  }

  /** Boats that came into contact or left it in the last step. */
  private contacts(): void {
    const feel = this.feel;
    this.events?.drainCollisionEvents((h1, h2, started) => {
      const a = this.boatOf.get(h1);
      const b = this.boatOf.get(h2);
      if (a === undefined || b === undefined || !feel) return;
      const key = Math.min(a, b) * this.count + Math.max(a, b);
      if (!started) {
        this.touching.delete(key);
        return;
      }
      if (this.touching.has(key)) return;
      this.touching.add(key);
      feel.bumps++;
      if (feel.shove.length >= TUNING.feelSamples) return;
      for (const i of [a, b]) {
        const v = this.bodies[i].linvel();
        feel.shove.push(Math.hypot(v.x - this.vxWas[i], v.z - this.vzWas[i]));
        const t = this.bodies[i].translation();
        const r = this.bodies[i].rotation();
        this.after.push({ i, tick: this.tick, knocked: this.knocked[i], speed: this.speedWas[i], x: t.x, z: t.z, heading: this.floating ? headingOf(r) : 2 * Math.atan2(r.y, r.w) });
      }
    });
  }

  /** After a step: what bumps did, how big the piles are, and how the boats gather way and turn. */
  private measure(feel: Feel): void {
    const dt = 1 / TUNING.simHz;
    const later = Math.round(TUNING.feelAfter * TUNING.simHz);
    const touched = new Uint8Array(this.count);
    for (const key of this.touching) {
      // A boat home is off the water, and no word may come that it has stopped touching.
      if (this.finishedTick[Math.floor(key / this.count)] >= 0 || this.finishedTick[key % this.count] >= 0) {
        this.touching.delete(key);
        continue;
      }
      touched[Math.floor(key / this.count)] = 1;
      touched[key % this.count] = 1;
    }
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      const body = this.bodies[i];
      const v = body.linvel();
      const speed = Math.hypot(v.x, v.z);
      // What turned the boat other than its helm: another boat, a wall, a rock.
      const spin = body.angvel().y;
      this.knocked[i] += (spin - this.helm[i]) * dt;
      if (touched[i] && speed < TUNING.boatStalled) {
        this.jamFor[i]++;
        feel.jammed += dt;
        feel.jamLongest = Math.max(feel.jamLongest, this.jamFor[i] * dt);
      } else this.jamFor[i] = 0;
      const last = this.speedLast[i];
      this.speedLast[i] = speed;
      if ((this.tick + i) % TUNING.feelEvery !== 0 || this.tick < 2) continue;
      if (!touched[i] && this.held[i] < 0 && this.aground[i] <= 0) feel.gain.push(Math.abs(speed - last) / dt);
      if (Math.abs(spin) >= TUNING.feelTurning && speed > 1) feel.radius.push(speed / Math.abs(spin));
    }
    while (this.after.length > 0 && this.tick - this.after[0].tick >= later) {
      const bump = this.after.shift()!;
      if (this.finishedTick[bump.i] >= 0) continue;
      const v = this.bodies[bump.i].linvel();
      if (bump.speed > 0.5) feel.slowed.push(Math.hypot(v.x, v.z) / bump.speed);
      feel.turned.push((Math.abs(this.knocked[bump.i] - bump.knocked) * 180) / Math.PI);
      const t = this.bodies[bump.i].translation();
      feel.slid.push(Math.abs((t.x - bump.x) * Math.cos(bump.heading) - (t.z - bump.z) * Math.sin(bump.heading)));
    }
    if (this.tick % TUNING.feelEvery === 0 && this.touching.size > 0) {
      // The touching boats in groups, by joining each pair: the biggest group is the pile.
      const parent = new Map<number, number>();
      const root = (x: number): number => {
        let r = x;
        while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!;
        parent.set(x, r);
        return r;
      };
      for (const key of this.touching) {
        const a = root(Math.floor(key / this.count));
        const b = root(key % this.count);
        if (!parent.has(a)) parent.set(a, a);
        parent.set(b, a);
      }
      const size = new Map<number, number>();
      for (const x of parent.keys()) size.set(root(x), (size.get(root(x)) ?? 0) + 1);
      for (const n of size.values()) feel.pile = Math.max(feel.pile, n);
    }
  }

  /** The water drawing a boat into a whirlpool that has not yet let go: in towards it, and round. */
  private draw(x: number, z: number, mark: number): XZ {
    let vx = 0;
    let vz = 0;
    for (const [k, w] of this.sea.whirlpools.entries()) {
      if (this.whirls[k].formed < 0 || this.whirls[k].let >= 0) continue;
      // Only a boat on the leg it waits on: one still on an earlier leg that crosses it sails on.
      if (mark < w.after) continue;
      const rx = x - w.at[0];
      const rz = z - w.at[1];
      const d = Math.hypot(rx, rz);
      const reach = w.radius * TUNING.whirlDrawReach;
      if (d >= reach || d < 1e-6) continue;
      // Strongest at the whirlpool's edge, nothing at the edge of its reach.
      const strength = TUNING.whirlDraw * Math.min(1, (reach - d) / (reach - w.radius));
      vx += (-rx / d) * strength + (rz / d) * strength * 0.5;
      vz += (-rz / d) * strength - (rx / d) * strength * 0.5;
    }
    return [vx, vz];
  }

  /** A boat that has come into a whirlpool that is still holding goes round in it from now on. */
  private take(i: number, here: XZ): void {
    if (this.held[i] >= 0) return;
    for (const [k, w] of this.sea.whirlpools.entries()) {
      if (this.whirls[k].formed < 0 || this.whirls[k].let >= 0) continue;
      if (this.mark[i] < w.after) continue;
      const d = Math.hypot(here[0] - w.at[0], here[1] - w.at[1]);
      if (d >= w.radius) continue;
      this.held[i] = k;
      this.ring[i] = Math.max(0.35 * w.radius, Math.min(0.85 * w.radius, d));
      if (this.whirls[k].first < 0) this.whirls[k].first = this.tick;
      this.whirls[k].taken++;
      return;
    }
  }

  /** A boat in a whirlpool: carried round at its own distance from the middle, facing the way it goes. */
  private goRound(i: number): void {
    const w = this.sea.whirlpools[this.held[i]];
    const body = this.bodies[i];
    const t = body.translation();
    const rx = t.x - this.origin[0] - w.at[0];
    const rz = t.z - this.origin[1] - w.at[1];
    const d = Math.max(1e-3, Math.hypot(rx, rz));
    // Round one way (with the draw outside it), and back to its own ring if knocked off it.
    const tx = rz / d;
    const tz = -rx / d;
    // Afloat, the rings spread as the pool fills: 250 hulls cover more water than a pool of 5
    // has, and squeezed into it they stacked on each other and went over. Held flat they overlap.
    const fit = this.floating ? Math.sqrt((this.inPool[this.held[i]] * 4 * TUNING.boatHalf[0] * TUNING.boatHalf[2]) / (Math.PI * TUNING.float.packing)) : 0;
    const back = (this.ring[i] * Math.max(1, fit / (0.85 * w.radius)) - d) * 2;
    const q = body.rotation();
    const heading = this.floating ? headingOf(q) : 2 * Math.atan2(q.y, q.w);
    this.hold(i, tx * TUNING.whirlSpin + (rx / d) * back, tz * TUNING.whirlSpin + (rz / d) * back, Math.max(-TUNING.boatTurn, Math.min(TUNING.boatTurn, wrap(Math.atan2(tx, tz) - heading) * 4)));
  }

  /** A whirlpool lets all its boats go at once when it holds its share of those racing, or has held them long enough. */
  private letGo(): void {
    let racing = 0;
    for (let i = 0; i < this.count; i++) if (this.finishedTick[i] < 0) racing++;
    for (const [k, w] of this.sea.whirlpools.entries()) {
      const state = this.whirls[k];
      if (state.formed < 0) {
        for (let i = 0; i < this.count; i++) if (this.mark[i] >= w.after) state.formed = this.tick;
        continue;
      }
      if (state.let >= 0 || state.first < 0) continue;
      // Those in it, and those already past it: a boat that sailed round it will never come in,
      // and counted as still to come, two of twelve that did so left it waiting its whole `most`.
      let inside = 0;
      const mk = this.sea.marks[w.after];
      const ahead = mk ? Math.hypot((mk.a[0] + mk.b[0]) / 2 - w.at[0], (mk.a[1] + mk.b[1]) / 2 - w.at[1]) - w.radius : 0;
      for (let i = 0; i < this.count; i++) {
        if (this.finishedTick[i] >= 0) continue;
        if (this.held[i] === k || this.mark[i] > w.after) inside++;
        else if (mk && this.mark[i] === w.after) {
          const x = this.poses[i * 7] - this.origin[0];
          const z = this.poses[i * 7 + 2] - this.origin[1];
          if (Math.hypot((mk.a[0] + mk.b[0]) / 2 - x, (mk.a[1] + mk.b[1]) / 2 - z) < ahead) inside++;
        }
      }
      if (inside < w.share * racing && this.tick - state.first < w.most * TUNING.simHz) continue;
      state.let = this.tick;
      for (let i = 0; i < this.count; i++) {
        if (this.held[i] !== k) continue;
        this.held[i] = -1;
        this.bestTick[i] = this.tick;
        // Thrown out towards its next mark: those on the side nearest it are out first.
        const t = this.bodies[i].translation();
        const mk = this.sea.marks[this.mark[i]];
        const aim = nearestOn(mk.a, mk.b, [t.x - this.origin[0], t.z - this.origin[1]]);
        const ax = aim[0] + this.origin[0] - t.x;
        const az = aim[1] + this.origin[1] - t.z;
        const d = Math.max(1e-3, Math.hypot(ax, az));
        this.hold(i, (ax / d) * TUNING.whirlThrow, (az / d) * TUNING.whirlThrow, this.bodies[i].angvel().y);
      }
    }
  }

  /**
   * The geysers: quiet until a boat comes near, then bubbling, then erupting, when every boat over
   * it is thrown on towards its next mark, then resting. The throw is added to the push the
   * weather and the creatures use, so it dies away as theirs does and, afloat, is a blow to the hull.
   */
  private erupt(): void {
    const C = TUNING.geyser;
    for (const [k, g] of this.sea.geysers.entries()) {
      const v = this.vents[k];
      if (v.erupted >= 0 && this.tick - v.erupted >= (C.rest + C.show) * TUNING.simHz) {
        v.warned = -1;
        v.erupted = -1;
      }
      if (v.erupted >= 0 && this.tick - v.erupted >= C.show * TUNING.simHz) continue;
      const near = (i: number, reach: number): boolean => {
        const x = this.poses[i * 7] - this.origin[0];
        const z = this.poses[i * 7 + 2] - this.origin[1];
        return Math.hypot(x - g.at[0], z - g.at[1]) < reach;
      };
      if (v.warned < 0) {
        // It warns when a boat is due over it as the warning ends, by where the boat is going:
        // warned by distance alone, it went off as the leaders came up and was over before they
        // were on it.
        for (let i = 0; i < this.count; i++) {
          if (this.finishedTick[i] >= 0 || this.held[i] >= 0 || !near(i, g.radius + C.reach)) continue;
          const t = this.bodies[i].translation();
          const u = this.bodies[i].linvel();
          const x = t.x - this.origin[0] - g.at[0];
          const z = t.z - this.origin[1] - g.at[1];
          // The nearest it comes to the vent within the warning, going as it is.
          const speed2 = u.x * u.x + u.z * u.z;
          const s = speed2 > 1e-6 ? Math.min(C.warn, Math.max(0, -(x * u.x + z * u.z) / speed2)) : 0;
          if (s >= C.warn * C.due && Math.hypot(x + u.x * s, z + u.z * s) < g.radius) {
            v.warned = this.tick;
            v.thrown.clear();
            break;
          }
        }
        continue;
      }
      if (this.tick - v.warned < C.warn * TUNING.simHz) continue;
      if (v.erupted < 0) v.erupted = this.tick;
      // While the column stands, a boat that sails into it is thrown as one over it at the start
      // was, once an eruption.
      if (this.tick - v.erupted >= C.show * TUNING.simHz) continue;
      for (let i = 0; i < this.count; i++) {
        if (this.finishedTick[i] >= 0 || this.held[i] >= 0 || v.thrown.has(i) || !near(i, g.radius)) continue;
        const t = this.bodies[i].translation();
        const mk = this.sea.marks[this.mark[i]];
        if (!mk) continue;
        const aim = nearestOn(mk.a, mk.b, [t.x - this.origin[0], t.z - this.origin[1]]);
        const ax = aim[0] + this.origin[0] - t.x;
        const az = aim[1] + this.origin[1] - t.z;
        const d = Math.max(1e-3, Math.hypot(ax, az));
        this.weather.push[i * 2] += (ax / d) * C.throw;
        this.weather.push[i * 2 + 1] += (az / d) * C.throw;
        v.thrown.add(i);
        this.boatsGeysered++;
        this.geysered[i] = Math.min(255, this.geysered[i] + 1);
      }
    }
  }

  /** Each geyser for the Stage: 0 quiet, 1 bubbling, 2 erupting, 3 resting; and how far through that it is, 0 to 1. */
  ventStates(): number[] {
    const C = TUNING.geyser;
    const out: number[] = [];
    for (const v of this.vents) {
      const s = (this.tick - (v.erupted >= 0 ? v.erupted : v.warned)) / TUNING.simHz;
      if (v.warned < 0) out.push(0, 0);
      else if (v.erupted < 0) out.push(1, Math.min(1, s / C.warn));
      else if (s < C.show) out.push(2, s / C.show);
      else out.push(3, Math.min(1, (s - C.show) / C.rest));
    }
    return out;
  }

  /** A boat that has come no further for boatCarrySeconds is carried a little along its leg. Each one is a fault of the course. */
  /** How far a boat at x, z (from the lake's origin) has open water along `heading`: to a wall, or to a buoy or rock in its way. At most 10. */
  /** Whether a rock stands across the straight line from x, z to `to`, with a boat's width to spare. */
  private rockBetween(x: number, z: number, to: XZ): boolean {
    const clear = TUNING.boatHalf[2] + TUNING.boatHalf[0];
    for (const r of this.sea.rocks) {
      const p = nearestOn([x, z], to, r.at);
      if (Math.hypot(p[0] - r.at[0], p[1] - r.at[1]) < r.radius + clear) return true;
    }
    return false;
  }

  private room(x: number, z: number, heading: number, rocksOnly = false): number {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const { half, length } = this.sea.data;
    let most = 10;
    if (fx > 1e-6) most = Math.min(most, (half - x) / fx);
    if (fx < -1e-6) most = Math.min(most, (-half - x) / fx);
    if (fz > 1e-6) most = Math.min(most, (length - z) / fz);
    if (fz < -1e-6) most = Math.min(most, -z / fz);
    const [ox, oz] = this.origin;
    for (const o of this.obstacles) {
      if (rocksOnly && o.radius <= TUNING.boatBuoy) continue;
      const px = o.x - ox - x;
      const pz = o.z - oz - z;
      const along = px * fx + pz * fz;
      if (along <= 0) continue;
      const off = Math.abs(px * fz - pz * fx);
      // To its edge, not its middle: an island five across read as open water a boat was against.
      const reach = o.radius + TUNING.boatHalf[0];
      if (off < reach) most = Math.min(most, along - Math.sqrt(reach * reach - off * off));
    }
    return Math.max(0, most);
  }

  private carry(): void {
    const wait = Math.round(TUNING.boatCarrySeconds * TUNING.simHz);
    const [ox, oz] = this.origin;
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      if (this.held[i] >= 0 || this.aground[i] > 0) {
        this.bestTick[i] = this.tick;
        continue;
      }
      const made = this.made(i);
      if (made > this.best[i] + 0.5) {
        this.best[i] = made;
        this.bestTick[i] = this.tick;
        continue;
      }
      if (this.tick - this.bestTick[i] < wait) continue;
      const m = this.mark[i];
      const mk = this.sea.marks[m];
      this.carries.push({ tick: this.tick, mark: m, x: this.poses[i * 7] - ox, z: this.poses[i * 7 + 2] - oz });
      const from = this.legFrom[m];
      const to = this.middle(mk.a, mk.b);
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const along = Math.min(length - 1, made - this.legAt[m] + TUNING.boatCarry) / length;
      const x = ox + from[0] + (to[0] - from[0]) * along;
      const z = oz + from[1] + (to[1] - from[1]) * along;
      this.bodies[i].setTranslation({ x, y: this.water, z }, true);
      this.bodies[i].setLinvel({ x: 0, y: 0, z: 0 }, true);
      this.prevX[i] = x;
      this.prevZ[i] = z;
      this.bestTick[i] = this.tick;
      this.carried++;
    }
    this.read();
  }

  /** Whether the race is over, as a marble race has it: every boat is home, or the time after the first one home has run out. */
  ended(): boolean {
    if (this.finishOrder.length >= this.count) return true;
    if (this.finishOrder.length === 0) return false;
    return this.tick >= this.finishedTick[this.finishOrder[0]] + TUNING.raceEndSeconds * TUNING.simHz;
  }

  /** Boat indices, leader first: those home in order, then by how far along the course each has come. */
  /** The crowd's event on the signboard, as a marble race has it. */
  get event(): Weather['event'] {
    return this.weather.event;
  }

  /** Whether a crowd event could be called now: only the weather, and only before the first is home. */
  canCall(name: EventName): boolean {
    const racing = this.standings().filter((i) => this.finishedTick[i] < 0);
    const share = racing.length > 0 ? this.made(racing[0]) / this.courseLength : 1;
    return this.weather.canCall(name, this.tick, this.finishOrder.length === 0, share);
  }

  /**
   * Call a crowd event, to act where the leaders will be: from the middle of the first few racing,
   * along the course (to their next mark, then on toward the one after) as far as they sail in
   * the time until it acts. Carried on along their heading instead, a storm called as they rounded
   * a mark was laid behind them.
   */
  callEvent(name: EventName): boolean {
    const racing = this.standings().filter((i) => this.finishedTick[i] < 0);
    const last = racing.length > 0 ? this.made(racing[racing.length - 1]) : 0;
    const lead = racing.length > 0 ? this.made(racing[0]) : 0;
    const at = { lead, length: this.courseLength, ahead: (seconds: number) => this.ahead(seconds), along: (made: number) => this.along(made) };
    return this.weather.call(name, this.tick, this.finishOrder.length === 0, (seconds) => this.ahead(seconds), last, at);
  }

  /** Which way leg m runs, from where it starts to its mark's middle, in radians from +Z towards +X. */
  private legWay(m: number): number {
    if (m >= this.sea.marks.length) return 0;
    const [fx, fz] = this.legFrom[m];
    const mk = this.sea.marks[m];
    const to = this.middle(mk.a, mk.b);
    return Math.atan2(to[0] - fx, to[1] - fz);
  }

  /** The place `made` along the course, by the straight lines through the marks, in world terms, and which way the course runs there. */
  private along(made: number): { x: number; z: number; dir: number } {
    let m = 0;
    while (m + 1 < this.legAt.length && this.legAt[m + 1] <= made) m++;
    const [fx, fz] = this.legFrom[m];
    const mk = this.sea.marks[m];
    const to = this.middle(mk.a, mk.b);
    const length = Math.max(1e-6, Math.hypot(to[0] - fx, to[1] - fz));
    const k = Math.max(0, Math.min(1, (made - this.legAt[m]) / length));
    return { x: this.origin[0] + fx + (to[0] - fx) * k, z: this.origin[1] + fz + (to[1] - fz) * k, dir: Math.atan2(to[0] - fx, to[1] - fz) };
  }

  /** Where the leaders will be in `seconds`, along the course: see `callEvent`. */
  private ahead(seconds: number): { x: number; z: number } {
    const racing = this.standings().filter((i) => this.finishedTick[i] < 0);
    const few = racing.slice(0, Math.max(3, Math.ceil(racing.length / 8)));
    let x = 0;
    let z = 0;
    let speed = 0;
    for (const i of few) {
      const v = this.bodies[i].linvel();
      x += this.poses[i * 7] / few.length;
      z += this.poses[i * 7 + 2] / few.length;
      speed += Math.hypot(v.x, v.z) / few.length;
    }
    // Made good along the course is less than through the water: a beat zigzags.
    let left = Math.max(1, speed) * TUNING.weatherMadeGood * seconds;
    const [ox, oz] = this.origin;
    for (let m = this.mark[few[0]]; m < this.sea.marks.length && left > 0; m++) {
      const mk = this.sea.marks[m];
      const tx = ox + (mk.a[0] + mk.b[0]) / 2;
      const tz = oz + (mk.a[1] + mk.b[1]) / 2;
      const d = Math.hypot(tx - x, tz - z);
      const go = Math.min(d, left);
      if (d > 0) {
        x += ((tx - x) * go) / d;
        z += ((tz - z) * go) / d;
      }
      left -= go;
    }
    return { x, z };
  }

  /**
   * How near each mark a boat must come to have rounded it (`boatReach`), wider by `boatReachCrowd`
   * for the square root of the boats crowded round it: a pack round a buoy is rounding it, and
   * the boats at its edge sail on round the outside. Aiming at the buoy alone, 300 pressed in on
   * it, and those that had rounded it were boxed in the middle by those that had not.
   */
  private reach: number[] = [];

  private crowdReach(): void {
    const marks = this.sea.marks;
    if (this.reach.length !== marks.length) this.reach = marks.map(() => TUNING.boatReach);
    if (TUNING.boatReachCrowd <= 0) return;
    const [ox, oz] = this.origin;
    const near = marks.map(() => 0);
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      const t = this.bodies[i].translation();
      // A boat on its way to a buoy, or just round it, counts for that buoy when it is within the pack's edge and a boat's length.
      for (const m of [this.mark[i], this.mark[i] - 1]) {
        const mk = marks[m];
        if (!mk || mk.kind !== 'buoy') continue;
        if (Math.hypot(mk.a[0] - (t.x - ox), mk.a[1] - (t.z - oz)) <= this.reach[m] + 2 * TUNING.boatHalf[2]) near[m]++;
      }
    }
    for (let m = 0; m < marks.length; m++) this.reach[m] = Math.max(TUNING.boatReach, TUNING.boatBuoy + TUNING.boatReachCrowd * Math.sqrt(near[m]));
  }

  /** The order the tower was last shown (`shownStandings`). */
  private shown: number[] = [];

  standings(): number[] {
    const sailing = [];
    for (let i = 0; i < this.count; i++) if (this.finishedTick[i] < 0) sailing.push(i);
    const made = new Map(sailing.map((i) => [i, this.made(i)] as const));
    sailing.sort((a, b) => (made.get(b) ?? 0) - (made.get(a) ?? 0));
    return [...this.finishOrder, ...sailing];
  }

  /**
   * The standings as the tower shows them: a boat goes past the one ahead of it only once it has
   * `towerHold` more of the course, as a sailor calls a boat ahead once it is clear of the other's
   * bow. Two boats side by side swapped on every count, 400 rows moved a minute in a dozen and a
   * quarter of them swapped straight back.
   */
  shownStandings(): number[] {
    const sailing = this.shown.filter((b) => this.finishedTick[b] < 0);
    if (sailing.length === 0) {
      this.shown = this.standings();
      return this.shown;
    }
    const made = new Map(sailing.map((b) => [b, this.made(b)] as const));
    const hold = TUNING.towerHold;
    for (let pass = 0; pass < sailing.length; pass++) {
      let moved = false;
      for (let j = sailing.length - 1; j > 0; j--) {
        if ((made.get(sailing[j]) ?? 0) - (made.get(sailing[j - 1]) ?? 0) > hold) {
          [sailing[j - 1], sailing[j]] = [sailing[j], sailing[j - 1]];
          moved = true;
        }
      }
      if (!moved) break;
    }
    this.shown = [...this.finishOrder, ...sailing];
    return this.shown;
  }

  free(): void {
    this.world.free();
  }

  /**
   * Set a boat's way across the water and its turn, as the states that carry a boat do (a
   * whirlpool, a sandbar, a strike, a capsize). Held flat, that is its whole motion; afloat, it
   * keeps its heave, pitch and roll, which are the water's.
   */
  private hold(i: number, vx: number, vz: number, spin: number): void {
    const body = this.bodies[i];
    if (!this.floating) {
      body.setLinvel({ x: vx, y: 0, z: vz }, true);
      body.setAngvel({ x: 0, y: spin, z: 0 }, true);
      return;
    }
    const v = body.linvel();
    const w = body.angvel();
    body.setLinvel({ x: vx, y: v.y, z: vz }, true);
    body.setAngvel({ x: w.x, y: spin, z: w.z }, true);
  }

  /**
   * The forces on each floating boat for substep k: the water holding it up at the points under
   * its hull, damped; its rocking damped; and, while it sails, the sail driving it at its mast
   * towards the speed it wants through the water, the keel holding it from sliding sideways
   * under it, and the helm turning it. Gravity is the world's.
   */
  private float(k: number): void {
    const F = TUNING.float;
    const [hx, hy] = TUNING.boatHalf;
    const g = Math.abs(TUNING.gravity);
    const time = this.waveFrom + (this.tick + k / TUNING.substeps) / TUNING.simHz;
    // A point at half the hull's depth under the water carries a quarter of the weight.
    const lift = g / (F.points.length * hy);
    const damp = (F.heave * 2 * Math.sqrt(g / hy)) / F.points.length;
    const roll = (hy * hy + 0.5 * 0.5) / 3;
    const yaw = (hx * hx + 0.5 * 0.5) / 3;
    // The big wave's crest, which the boats ride as they ride the waves.
    const crest = this.weather.crestNow();
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      const body = this.bodies[i];
      body.resetForces(false);
      body.resetTorques(false);
      const t = body.translation();
      if (t.y < this.water - F.sunk) {
        body.setTranslation({ x: t.x, y: this.water, z: t.z }, true);
        body.setRotation({ x: 0, y: Math.sin(headingOf(body.rotation()) / 2), z: 0, w: Math.cos(headingOf(body.rotation()) / 2) }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        this.sunk++;
        continue;
      }
      const q = body.rotation();
      const v = body.linvel();
      const w = body.angvel();
      // Every force is summed here and given to the body once, as a force at its centre of mass
      // and a torque about it: a call into the physics costs more than the arithmetic.
      const [cx, cy, cz] = turn(q, 0, -F.ballast, 0);
      const mx = t.x + cx;
      const my = t.y + cy;
      const mz = t.z + cz;
      let sumX = 0;
      let sumY = 0;
      let sumZ = 0;
      let tqX = 0;
      let tqY = 0;
      let tqZ = 0;
      const push = (x: number, y: number, z: number, ax: number, ay: number, az: number): void => {
        const rx = x - mx;
        const ry = y - my;
        const rz = z - mz;
        sumX += ax;
        sumY += ay;
        sumZ += az;
        tqX += ry * az - rz * ay;
        tqY += rz * ax - rx * az;
        tqZ += rx * ay - ry * ax;
      };
      for (const [px, pz] of F.points) {
        const [ox, oy, oz] = turn(q, px, -hy, pz);
        const x = t.x + ox;
        const y = t.y + oy;
        const z = t.z + oz;
        const depth = this.water + (this.waves.length > 0 ? waveHeight(this.waves, x, z, time) : 0) + (crest ? crestHeight(crest, x, z) : 0) - y;
        if (depth <= 0) continue;
        // The point's own upward speed: the body's, and its turning about the centre of mass.
        const vy = v.y + (w.z * (x - mx) - w.x * (z - mz));
        push(x, y, z, 0, lift * Math.min(depth, F.deepest * hy) - damp * vy, 0);
      }
      // Rocking dies away; the turn about the upright is the helm's. And the keel rights the boat:
      // a box floats as well upside down, and every boat game that floats its boats has one.
      // Its pull is the sine of the lean, which is nothing upside down: past a quarter turn it
      // pulls in full, about the boat's own length, or a boat on its back stayed there 28 s.
      const [upx, upy, upz] = turn(q, 0, 1, 0);
      let [ax, az] = [-upz, upx];
      if (upy < 0) {
        const [lx, , lz] = turn(q, 0, 0, 1);
        const side = ax * lx + az * lz >= 0 ? 1 : -1;
        [ax, az] = [lx * side, lz * side];
      }
      // Struck by lightning or capsized by the squall, the boat is laid over to leeward as far as
      // the state is drawn (`knockRoll`, `capsizeRoll`), and the keel lets it lie until it is over.
      // It lies over until the last of its state, and is brought up in that, sail and all still
      // down, as the drawn capsize and strike were (`capsizeTurn`, `knockSeconds`).
      const capsized = this.weather.over[i] > TUNING.weather.capsizeTurn[1] * TUNING.simHz;
      const laid = capsized || this.weather.struck[i] > TUNING.weather.knockSeconds[1] * TUNING.simHz;
      // As it lies, how long it will take to come up: then it is brought up over that time, as
      // the drawn capsize was, rather than snapped up by the keel in a third of a second.
      if (laid) this.riseOf[i] = Math.round((capsized ? TUNING.weather.capsizeTurn[1] : TUNING.weather.knockSeconds[1]) * TUNING.simHz * TUNING.substeps);
      else if (this.heelSide[i] !== 0 && this.rise[i] === 0 && this.riseOf[i] > 0) {
        this.rise[i] = this.riseOf[i];
        this.riseAll[i] = this.riseOf[i];
        this.riseFrom[i] = Math.acos(Math.max(-1, Math.min(1, upy)));
        this.riseOf[i] = 0;
      }
      if (laid || this.rise[i] > 0) {
        const angle = laid ? ((capsized ? TUNING.weather.capsizeRoll : TUNING.weather.knockRoll) * Math.PI) / 180 : (this.riseFrom[i] * --this.rise[i]) / this.riseAll[i];
        const target = Math.cos(angle);
        // About its own length, to the side that was downwind when it went over: the wind
        // swinging while it lay there turned the axis and threw one onto its back.
        const [lx, , lz] = turn(q, 0, 0, 1);
        if (this.heelSide[i] === 0) {
          const [dx, dz] = [Math.sin(this.wind), Math.cos(this.wind)];
          // up × wind turns the mast's top downwind; which way is that about the boat's length?
          this.heelSide[i] = upy * dz * lx - upy * dx * lz >= 0 ? 1 : -1;
        }
        // Past it, it is held back: pushed alone, a boat went on over onto its back.
        const pull = F.heel * roll * Math.max(-1, Math.min(1, (upy - target) * F.heelGain)) * this.heelSide[i];
        const still = F.roll * F.heelDamp * roll;
        tqX += lx * pull - still * w.x;
        tqZ += lz * pull - still * w.z;
      } else {
        this.heelSide[i] = 0;
        tqX += -F.roll * roll * w.x + F.right * roll * ax;
        tqZ += -F.pitch * roll * w.z + F.right * roll * az;
      }
      // And a boat held over by others is righted where it is, as boat games do; not one the
      // weather has laid over, which comes up when its state is over.
      this.overTicks[i] = upy < 0 && !laid && this.rise[i] === 0 ? this.overTicks[i] + 1 : 0;
      if (this.overTicks[i] > F.overSeconds * TUNING.simHz * TUNING.substeps) {
        const h = headingOf(q);
        body.setRotation({ x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) }, true);
        body.setAngvel({ x: 0, y: w.y, z: 0 }, true);
        this.overTicks[i] = 0;
        this.ride.righted++;
        continue;
      }
      if (this.sailing[i]) {
        const heading = headingOf(q);
        const fx = Math.sin(heading);
        const fz = Math.cos(heading);
        let ux = this.ux[i];
        let uz = this.uz[i];
        if (this.waves.length > 0) {
          const [wx, wz] = waveFlow(this.waves, t.x, t.z, time);
          ux += wx;
          uz += wz;
        }
        const wx = v.x - ux;
        const wz = v.z - uz;
        const along = wx * fx + wz * fz;
        const across = wx * fz - wz * fx;
        const drive = Math.max(-TUNING.boatAccel, Math.min(TUNING.boatAccel, (this.goal[i] - along) * TUNING.simHz));
        const [sx, sy, sz] = turn(q, 0, F.sail, 0);
        push(t.x + sx, t.y + sy, t.z + sz, fx * drive, 0, fz * drive);
        const grip = -across * TUNING.boatKeel;
        const [kx, ky, kz] = turn(q, 0, -F.keel, 0);
        push(t.x + kx, t.y + ky, t.z + kz, fz * grip, 0, -fx * grip);
        tqY += yaw * Math.max(-F.rudderMost, Math.min(F.rudderMost, (this.spinTo[i] - w.y) * F.rudder));
      }
      body.addForce({ x: sumX, y: sumY, z: sumZ }, false);
      body.addTorque({ x: tqX, y: tqY, z: tqZ }, false);
    }
  }

  /**
   * Afloat, what the weather and the creatures add to a boat's push this step (a cannon's blast,
   * the kraken's throw, the whale, the serpent) is a blow to the hull as well: an impulse a little
   * over its centre of mass, so it is shoved at once and rocks. The push goes on in the water it
   * sails through, as it does held flat.
   */
  private shove(): void {
    const F = TUNING.float;
    const push = this.weather.push;
    for (let i = 0; i < this.count; i++) {
      const px = push[i * 2];
      const pz = push[i * 2 + 1];
      const dx = px - this.pushWas[i * 2];
      const dz = pz - this.pushWas[i * 2 + 1];
      this.pushWas[i * 2] = px;
      this.pushWas[i * 2 + 1] = pz;
      // Only what was added: the push dies away by itself, and that is no blow.
      if (this.finishedTick[i] >= 0 || dx * px + dz * pz <= 0 || Math.hypot(dx, dz) < 1e-3) continue;
      const body = this.bodies[i];
      const t = body.translation();
      const [ox, oy, oz] = turn(body.rotation(), 0, F.shoveAt - F.ballast, 0);
      body.applyImpulseAtPoint({ x: dx, y: 0, z: dz }, { x: t.x + ox, y: t.y + oy, z: t.z + oz }, true);
      this.ride.shoves++;
    }
  }

  /**
   * A creature that lies on the water is as solid as a rock while it does: the whale's back is
   * three posts along it. It was only a push, and a boat afloat sailing at it kept going and was
   * drawn inside its body. The posts go up when it surfaces and come down when it dives.
   */
  private creatureSolids(): void {
    const parts = this.weather.event ? this.weather.solid(this.tick) : [];
    const key = parts.map((p) => `${p.x},${p.z},${p.radius}`).join(';');
    if (key === this.creatureKey) return;
    this.creatureKey = key;
    for (const c of this.creatureBody) this.world.removeCollider(c, false);
    this.creatureBody = parts.map((p) =>
      this.world.createCollider(this.R.ColliderDesc.cylinder(1, p.radius).setTranslation(p.x, this.water, p.z).setFriction(0.05).setRestitution(0.3)),
    );
  }

  /** Sample how the floating boats ride (`ride`). */
  private rideNow(): void {
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      const q = this.bodies[i].rotation();
      // The boat's own up, against the world's: 1 - 2(x² + z²) is its y.
      const lean = (Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (q.x * q.x + q.z * q.z)))) * 180) / Math.PI;
      if (lean > TUNING.float.flipAt && !this.flipped[i]) {
        this.flipped[i] = 1;
        this.ride.flips++;
      }
      if ((this.tick + i) % TUNING.feelEvery !== 0 || this.ride.lean.length >= TUNING.feelSamples * 4) continue;
      this.ride.lean.push(lean);
      this.ride.heave.push(this.bodies[i].translation().y - this.water);
    }
  }

  /** Afloat, the waves' clock now, in seconds: what the Stage draws its sea at. */
  seaTime(): number {
    return this.waveFrom + this.tick / TUNING.simHz;
  }

  /** The berth of the k-th boat home, in the world: x, z and the heading it lies at. */
  private berth(k: number): number[] {
    const B = TUNING.boatBerth;
    const last = this.sea.marks.length - 1;
    const mk = this.sea.marks[last];
    const mid = this.middle(mk.a, mk.b);
    const [fx, fz] = this.legFrom[last];
    // Past the finish, the way the fleet crosses it, in rows straight across the lake: every
    // course runs up or down the lake, and rows at the last leg's slant ran into the walls.
    const nz = mid[1] - fz >= 0 ? 1 : -1;
    const { half, length } = this.sea.data;
    // A row's berths, nearest the finish's middle first, as many as fit between the walls.
    const reach = half - B.margin;
    const xs: number[] = [];
    for (let j = -Math.ceil((2 * reach) / B.across); j <= Math.ceil((2 * reach) / B.across); j++) {
      const x = mid[0] + j * B.across;
      if (Math.abs(x) <= reach) xs.push(x);
    }
    xs.sort((p, q) => Math.abs(p - mid[0]) - Math.abs(q - mid[0]) || p - q);
    const perRow = Math.max(1, xs.length);
    // The rows close up where the water past the line is short of room for the whole fleet.
    const room = Math.max(0, nz > 0 ? length - B.margin - mid[1] : mid[1] - B.margin);
    const rows = Math.ceil(this.count / perRow);
    const from = Math.min(B.from, room / 2);
    const back = rows > 1 ? Math.min(B.back, (room - from) / (rows - 1)) : B.back;
    const x = xs[k % perRow] ?? mid[0];
    const z = mid[1] + nz * (from + Math.floor(k / perRow) * back);
    // Turned round in its berth, to face back over the course the race came from.
    return [x + this.origin[0], z + this.origin[1], nz > 0 ? Math.PI : 0];
  }

  /** Each boat home where its glide to its berth has brought it, riding the water there. */
  private berthed(): void {
    const glide = TUNING.boatBerth.seconds * TUNING.simHz;
    for (const i of this.finishOrder) {
      const [x0, z0, h0, y] = this.homeFrom[i];
      const [x1, z1, h1] = this.homeTo[i];
      const p = Math.min(1, (this.tick - this.finishedTick[i]) / glide);
      const e = p * p * (3 - 2 * p);
      const x = x0 + (x1 - x0) * e;
      const z = z0 + (z1 - z0) * e;
      const h = h0 + wrap(h1 - h0) * e;
      const sea = this.floating && this.waves.length > 0 ? waveHeight(this.waves, x, z, this.seaTime()) : 0;
      this.poses.set([x, this.water + sea + y, z, 0, Math.sin(h / 2), 0, Math.cos(h / 2)], i * 7);
    }
  }

  private read(): void {
    for (let i = 0; i < this.count; i++) {
      const t = this.bodies[i].translation();
      const r = this.bodies[i].rotation();
      this.poses.set([t.x, t.y, t.z, r.x, r.y, r.z, r.w], i * 7);
    }
  }
}

/** How far the point (x, z) is from the segment a to b. */
function toSegment(x: number, z: number, a: XZ, b: XZ): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}
