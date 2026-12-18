import { buildCourse, finishLine, startPad, wet, type Piece } from './pieces.ts';
import { PRNG } from './rng.ts';
import type { Track } from './track.ts';
import { TUNING } from './tuning.ts';
import type { V3 } from './vec.ts';
import { newWorld, type Rapier } from './world.ts';

type World = InstanceType<Rapier['World']>;
type RigidBody = ReturnType<World['createRigidBody']>;

/**
 * The Regatta: one small boat for each marble, on open water, round a course of buoys. Nobody
 * steers. Each boat sails itself to the next buoy, and what the crowd controls is the wind: it
 * swings every so often, and a boat cannot sail straight into it, so a swing can put a buoy
 * upwind of half the fleet and downwind of the rest.
 *
 * Boats are held flat on the water: they slide and turn but cannot tip or sink. This is beside
 * the race, like the rafts: Race knows nothing of it.
 */

/** Where the buoys stand on the lake, across it and along it, in the order they are rounded. */
const BUOYS: [number, number][] = [
  [0, 78],
  [-22, 42],
  [22, 42],
  [0, 84],
];

/** The lake: a level sheet of water with walls, and the buoys standing in it. Not a course. */
export function regattaLake(): Track {
  const buoys: Piece = (l) => {
    for (const [across, along] of BUOYS) l.peg(along, across);
  };
  const track = buildCourse('regatta', [0, 10, 0], [
    wet({ depth: TUNING.lakeDepth, flow: 0 }, startPad({ run: TUNING.lakeLength, drop: 0, half: TUNING.lakeHalf, wall: 1, columns: 1, layers: 1 }), buoys, finishLine({ run: 2, drop: 0 })),
  ]);
  for (const peg of track.pegs) peg.radius = TUNING.boatBuoy;
  return track;
}

export interface RegattaOptions {
  count: number;
  seed: string | number;
  /** A box, or a hull with a pointed bow. The pointed one is what the step time is in doubt about. */
  hull?: 'box' | 'pointed';
  /** Off, the wind never swings. */
  swings?: boolean;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * How hard a sail pulls, by the angle between where the boat points and where the wind is
 * going: 0 is running before it, a quarter-turn is across it, and past boatNoGo it does not pull.
 */
function pull(off: number): number {
  const deg = (Math.abs(off) * 180) / Math.PI;
  const noGo = TUNING.boatNoGo;
  if (deg <= 90) return 0.85 + (0.15 * deg) / 90;
  if (deg <= noGo) return 1 - (0.3 * (deg - 90)) / (noGo - 90);
  return Math.max(0, 0.7 * (1 - (deg - noGo) / 15));
}

export class Regatta {
  readonly track: Track;
  readonly count: number;
  /** xyz then xyzw per boat, refreshed every tick. */
  readonly poses: Float32Array;
  /** The buoy each boat is making for, counting from 0; the number of buoys once it is home. */
  readonly mark: number[] = [];
  readonly finishedTick: number[] = [];
  readonly finishOrder: number[] = [];
  /** The way the wind is going, as an angle from +Z towards +X, and every time it swung. */
  wind: number;
  readonly swings: { tick: number; to: number }[] = [];
  /** Times any boat went about, changing the side it takes the wind on. */
  tacks = 0;
  /** Times a boat that had stopped bore away to get going again. */
  escapes = 0;
  /** How much each boat's sail is worth this race: a little luck, so the fleet is not all one boat. */
  readonly trim: number[] = [];
  tick = 0;

  private readonly world: World;
  private readonly bodies: RigidBody[] = [];
  private readonly buoys: V3[];
  private readonly side: number[] = [];
  private readonly slow: number[] = [];
  private readonly awayUntil: number[] = [];
  private readonly awaySide: number[] = [];
  private readonly rng: PRNG;
  private readonly swinging: boolean;
  private readonly water: number;
  /** Where each leg starts: the middle of the fleet on the start line, then each buoy in turn. */
  private readonly legFrom: [number, number][] = [];
  /** How far along the course each leg starts, by the straight lines between the marks. */
  private readonly legAt: number[] = [];
  /** The length of the course by the straight lines from the start through every buoy. */
  courseLength = 0;

  constructor(R: Rapier, track: Track, options: RegattaOptions) {
    this.track = track;
    this.count = options.count;
    this.swinging = options.swings ?? true;
    this.world = newWorld(R, TUNING.substeps);
    const origin = track.samples[0].pos;
    this.water = origin[1] + TUNING.lakeDepth;
    const half = TUNING.lakeHalf;
    const length = TUNING.lakeLength;
    // The lake's four walls. The floor is not in the physics: boats are held at the surface.
    const wall = (x: number, z: number, hx: number, hz: number): void => {
      this.world.createCollider(R.ColliderDesc.cuboid(hx, 1, hz).setTranslation(origin[0] + x, this.water, origin[2] + z).setFriction(0.05).setRestitution(0.2));
    };
    wall(-half - 0.5, length / 2, 0.5, length / 2 + 1);
    wall(half + 0.5, length / 2, 0.5, length / 2 + 1);
    wall(0, -0.5, half + 1, 0.5);
    wall(0, length + 0.5, half + 1, 0.5);
    this.buoys = track.pegs.map((peg): V3 => [peg.pos[0], this.water, peg.pos[2]]);
    for (const b of this.buoys) {
      this.world.createCollider(R.ColliderDesc.cylinder(1, TUNING.boatBuoy).setTranslation(b[0], b[1], b[2]).setFriction(0.05).setRestitution(0.3));
    }

    this.poses = new Float32Array(this.count * 7);
    const rng = new PRNG(options.seed);
    this.rng = rng;
    // It starts blowing down the lake, so the first leg is a beat into it.
    this.wind = Math.PI;
    const [hx, hy, hz] = TUNING.boatHalf;
    const perRow = Math.max(1, Math.floor((2 * half - 8) / TUNING.boatSpacing));
    for (let i = 0; i < this.count; i++) {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const inRow = Math.min(perRow, this.count - row * perRow);
      const x = origin[0] + (col - (inRow - 1) / 2) * TUNING.boatSpacing + (rng.next() - 0.5) * 0.1;
      const z = origin[2] + 14 - row * (2 * hz + 0.9);
      const body = this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x, this.water, z)
          .enabledTranslations(true, false, true)
          .enabledRotations(false, true, false)
          .setAngularDamping(2)
          .setCanSleep(false),
      );
      // A pointed hull is a wedge at the bow on the same box. If the shape cannot be made, a box.
      const pointed =
        options.hull === 'pointed'
          ? R.ColliderDesc.convexHull(
              new Float32Array([-hx, -hy, -hz, hx, -hy, -hz, -hx, hy, -hz, hx, hy, -hz, -hx, -hy, hz * 0.3, hx, -hy, hz * 0.3, -hx, hy, hz * 0.3, hx, hy, hz * 0.3, 0, -hy, hz, 0, hy, hz]),
            )
          : null;
      this.world.createCollider((pointed ?? R.ColliderDesc.cuboid(hx, hy, hz)).setDensity(2).setFriction(0.05).setRestitution(0.3), body);
      this.bodies.push(body);
      this.mark.push(0);
      this.finishedTick.push(-1);
      this.side.push(rng.next() < 0.5 ? -1 : 1);
      this.slow.push(0);
      this.awayUntil.push(0);
      this.awaySide.push(1);
      this.trim.push(1 + (rng.next() * 2 - 1) * TUNING.boatLuck);
    }
    this.read();
    // The course as a viewer reckons it: straight lines from the middle of the start through each
    // buoy. How far a boat has got is how far along its leg it has come, not how near it is to the
    // next buoy: two boats beating on opposite tacks swap the nearer one every zigzag.
    let sx = 0;
    let sz = 0;
    for (let i = 0; i < this.count; i++) {
      sx += this.poses[i * 7] / this.count;
      sz += this.poses[i * 7 + 2] / this.count;
    }
    let from: [number, number] = [sx, sz];
    for (const b of this.buoys) {
      this.legFrom.push(from);
      this.legAt.push(this.courseLength);
      this.courseLength += Math.hypot(b[0] - from[0], b[2] - from[1]);
      from = [b[0], b[2]];
    }
  }

  /** How far boat i has come along the course: the legs it has finished, and its way along this one. */
  made(i: number): number {
    const m = this.mark[i];
    if (m >= this.buoys.length) return this.courseLength;
    const [fx, fz] = this.legFrom[m];
    const to = this.buoys[m];
    const lx = to[0] - fx;
    const lz = to[2] - fz;
    const length = Math.hypot(lx, lz);
    const along = ((this.poses[i * 7] - fx) * lx + (this.poses[i * 7 + 2] - fz) * lz) / length;
    return this.legAt[m] + Math.max(0, Math.min(length, along));
  }

  step(): void {
    const dt = 1 / TUNING.simHz;
    if (this.swinging && this.tick > 0 && this.tick % Math.round(TUNING.regattaWindSeconds * TUNING.simHz) === 0) {
      // The crowd's vote, stood in for by a coin: the wind swings one way or the other.
      this.wind = wrap(this.wind + ((this.rng.next() < 0.5 ? -1 : 1) * TUNING.regattaSwing * Math.PI) / 180);
      this.swings.push({ tick: this.tick, to: this.wind });
    }
    const beat = (TUNING.boatNoGo * Math.PI) / 180;
    const origin = this.track.samples[0].pos;
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      const body = this.bodies[i];
      const t = body.translation();
      const q = body.rotation();
      const heading = 2 * Math.atan2(q.y, q.w);
      const buoy = this.buoys[this.mark[i]];
      const bearing = Math.atan2(buoy[0] - t.x, buoy[2] - t.z);
      let want = bearing;
      if (Math.abs(wrap(bearing - this.wind)) > beat) {
        // The buoy is further upwind than a boat can point: sail as close to the wind as it can,
        // on one side or the other, and go about when the other side would serve clearly better
        // or the lake is running out.
        const on = (side: number): number => this.wind + side * beat;
        const worse = Math.abs(wrap(bearing - on(this.side[i]))) - Math.abs(wrap(bearing - on(-this.side[i])));
        const ahead = t.x - origin[0] + Math.sin(on(this.side[i])) * 5;
        if (worse > (20 * Math.PI) / 180 || Math.abs(ahead) > TUNING.lakeHalf - 2) {
          this.side[i] = -this.side[i];
          this.tacks++;
        }
        want = on(this.side[i]);
      }
      // Steer round any buoy close ahead. Without this a boat that had just rounded one, with
      // the next dead ahead through it, sat pressed against it for the rest of the race.
      for (const other of this.buoys) {
        const near = Math.hypot(other[0] - t.x, other[2] - t.z);
        if (near > 2.5) continue;
        const off = wrap(Math.atan2(other[0] - t.x, other[2] - t.z) - want);
        const clear = Math.PI / 3;
        if (Math.abs(off) < clear) want += (off > 0 ? -1 : 1) * (clear - Math.abs(off));
      }
      // A boat that has stopped is against something: a buoy, a wall, or other boats, and with
      // the wind ahead it cannot drive off. It bears away across the wind for a moment, to the
      // side clear of the nearest buoy, and then sails on. Without this, six boats spent a race
      // pressed against a buoy that stood between them and the next.
      const v = body.linvel();
      this.slow[i] = Math.hypot(v.x, v.z) < TUNING.boatStalled ? this.slow[i] + 1 : 0;
      if (this.slow[i] > Math.round(TUNING.boatStallSeconds * TUNING.simHz) && this.tick >= this.awayUntil[i]) {
        let nearest = this.buoys[0];
        for (const other of this.buoys) if (Math.hypot(other[0] - t.x, other[2] - t.z) < Math.hypot(nearest[0] - t.x, nearest[2] - t.z)) nearest = other;
        // Which side of the wind's line the buoy is on; the boat goes the other way.
        const buoySide = Math.sign(wrap(Math.atan2(nearest[0] - t.x, nearest[2] - t.z) - this.wind)) || 1;
        this.awaySide[i] = -buoySide;
        this.awayUntil[i] = this.tick + Math.round(TUNING.boatAwaySeconds * TUNING.simHz);
        this.side[i] = -this.side[i];
        this.slow[i] = 0;
        this.escapes++;
      }
      if (this.tick < this.awayUntil[i]) want = this.wind + (this.awaySide[i] * 80 * Math.PI) / 180;
      const turn = Math.max(-TUNING.boatTurn, Math.min(TUNING.boatTurn, wrap(want - heading) * 4));
      body.setAngvel({ x: 0, y: turn, z: 0 }, true);
      // The sail drives the boat along its own length; the keel stops it sliding sideways.
      const fx = Math.sin(heading);
      const fz = Math.cos(heading);
      const along = v.x * fx + v.z * fz;
      const across = v.x * fz - v.z * fx;
      const target = TUNING.boatSpeed * this.trim[i] * pull(wrap(heading - this.wind));
      const push = Math.max(-TUNING.boatAccel * dt, Math.min(TUNING.boatAccel * dt, target - along));
      const slip = -across * Math.min(1, TUNING.boatKeel * dt);
      body.setLinvel({ x: v.x + fx * push + fz * slip, y: 0, z: v.z + fz * push - fx * slip }, true);
    }
    for (let k = 0; k < TUNING.substeps; k++) this.world.step();
    this.tick++;
    for (let i = 0; i < this.count; i++) {
      if (this.finishedTick[i] >= 0) continue;
      const t = this.bodies[i].translation();
      const buoy = this.buoys[this.mark[i]];
      if (Math.hypot(buoy[0] - t.x, buoy[2] - t.z) > TUNING.boatReach) continue;
      this.mark[i]++;
      if (this.mark[i] < this.buoys.length) continue;
      this.finishedTick[i] = this.tick;
      this.finishOrder.push(i);
      // Off the water at the last buoy, so the boats behind have room to reach it.
      this.bodies[i].setEnabled(false);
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
  standings(): number[] {
    const sailing = [];
    for (let i = 0; i < this.count; i++) if (this.finishedTick[i] < 0) sailing.push(i);
    const made = new Map(sailing.map((i) => [i, this.made(i)] as const));
    sailing.sort((a, b) => (made.get(b) ?? 0) - (made.get(a) ?? 0));
    return [...this.finishOrder, ...sailing];
  }

  free(): void {
    this.world.free();
  }

  private read(): void {
    for (let i = 0; i < this.count; i++) {
      const t = this.bodies[i].translation();
      const r = this.bodies[i].rotation();
      this.poses.set([t.x, t.y, t.z, r.x, r.y, r.z, r.w], i * 7);
    }
  }
}
