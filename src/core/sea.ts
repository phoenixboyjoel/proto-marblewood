import { PRNG } from './rng.ts';
import { TUNING } from './tuning.ts';

/**
 * A sea course written as data, as a marble course is (rule 6): a lake of a size, the way the
 * wind goes, and a list of pieces. Places are in the lake's own terms: across from its middle
 * (x, + to the right looking up the lake) and along from its near edge (z). The Regatta
 * (`regatta.ts`) sails it; this file knows nothing of Rapier, three.js or the DOM.
 *
 * Every piece kind has an entry in `SEA_KINDS`, or no course can use it. Every number is in
 * `tuning.ts` or in the course.
 */
export type XZ = [number, number];

export type SeaPiece =
  /** A buoy to round: a boat has rounded it when it has come within `boatReach` of it. */
  | { kind: 'buoy'; at: XZ }
  /** Two buoys to pass between: a boat has passed when it has crossed the line from one to the other. */
  | { kind: 'gate'; from: XZ; to: XZ }
  /** The finish: a line like a gate, and the last mark. Without one the last buoy or gate is the finish. */
  | { kind: 'finish'; from: XZ; to: XZ }
  /** A rock: solid, round, standing out of the water. Boats steer round it. */
  | { kind: 'rock'; at: XZ; radius: number }
  /** Water running from `from` to `to` at `speed`, over a band `half` wide either side of that line. */
  | { kind: 'current'; from: XZ; to: XZ; half: number; speed: number }
  /**
   * A whirlpool, and the sea's hold (rules 9, 10 and 26). Water round it draws boats in; a boat
   * that reaches it goes round in it and sails no more. When `share` of the boats still racing are
   * in it, or `most` seconds after the first went in, it lets them all go at once, thrown out
   * towards their next mark, and takes no more. It forms only once a boat has passed mark `after`
   * (counting from 1), which is when it is announced: before that the water there is calm, so
   * boats on an earlier leg that cross it are not caught. Put it where the fleet is strung out,
   * so it closes it up.
   */
  | { kind: 'whirlpool'; at: XZ; radius: number; share: number; most: number; after: number }
  /** A reef: shallow water over coral. A boat crossing it sails at `reefDrag` of its speed; nothing stops it. */
  | { kind: 'reef'; at: XZ; radius: number }
  /**
   * A sandbar from `from` to `to`, `half` either side of that line. A boat that sails onto it is
   * aground for `sandbarSeconds`, then floats off and may cross the rest of it: it is not grounded
   * on it again for `sandbarClear` seconds. A way out by time, so nothing is held for good (rule 9).
   */
  | { kind: 'sandbar'; from: XZ; to: XZ; half: number }
  /**
   * A geyser: a vent in the sea floor. When a boat near it will be over it as the warning ends,
   * it bubbles for `geyser.warn` seconds (the tell), then erupts, and every boat within `radius`
   * while the column stands is thrown on towards its next mark; then it rests before it can be
   * set off again (numbers in `geyser` in tuning.ts). It holds nothing. Put it on the line the
   * boats are seen to sail, and after the last hold if it is to change a finish: a hold undoes
   * a throw.
   */
  | { kind: 'geyser'; at: XZ; radius: number };

export type SeaKind = SeaPiece['kind'];

/** Every kind of piece a sea course may have, and what it is for. */
export const SEA_KINDS: Record<SeaKind, string> = {
  buoy: 'a buoy to round',
  gate: 'two buoys to pass between',
  finish: 'the finishing line',
  rock: 'a rock to steer round',
  current: 'a band of running water',
  whirlpool: 'water that holds the boats that reach it and lets them all go together',
  reef: 'shallow water that slows a boat crossing it',
  sandbar: 'a bar a boat runs aground on for a moment, then floats off',
  geyser: 'a vent that bubbles, then erupts and throws the boats over it on',
};

export interface SeaCourseData {
  name: string;
  /** Half the lake's width and its length. */
  half: number;
  length: number;
  /** The way the wind goes when the race starts, in degrees from up the lake (+z) towards +x. */
  wind: number;
  /**
   * How the wind swings. `walk`: by `regattaSwing` one way or the other each time, wherever that
   * takes it (Step H's coin). `bounded`: to one of the course's wind, that less `regattaSwing` or
   * that plus it, never further, and not once the leader is on the last leg, so a leg laid as a
   * run stays one in any wind the crowd can give.
   */
  swing: 'walk' | 'bounded';
  /** Gusts and lulls drift down the lake with the wind (`gust*` in tuning). */
  gusts?: boolean;
  /** A boat takes the wind of those close behind it downwind (`windShadow*` in tuning). */
  shadow?: boolean;
  /** Each boat goes about sooner or later than another (`boatTackEager`), not faster or slower. */
  character?: boolean;
  /** A boat that has gained nothing for `boatCarrySeconds` is carried on a little; each is a course bug. */
  carry?: boolean;
  /** How high its waves are, times `seaWaves`: 1 unless said. Afloat, the boats ride them. */
  swell?: number;
  pieces: SeaPiece[];
}

/** A mark in the order it is sailed to. A buoy is a mark whose two ends are the same point. */
export interface Mark {
  kind: 'buoy' | 'gate' | 'finish';
  a: XZ;
  b: XZ;
}

export interface Rock {
  at: XZ;
  radius: number;
}

export interface Current {
  from: XZ;
  to: XZ;
  half: number;
  speed: number;
}

export interface Whirlpool {
  at: XZ;
  radius: number;
  share: number;
  most: number;
  after: number;
}

export interface Reef {
  at: XZ;
  radius: number;
}

export interface Sandbar {
  from: XZ;
  to: XZ;
  half: number;
}

export interface Geyser {
  at: XZ;
  radius: number;
}

export interface Sea {
  data: SeaCourseData;
  geysers: Geyser[];
  reefs: Reef[];
  sandbars: Sandbar[];
  marks: Mark[];
  rocks: Rock[];
  currents: Current[];
  whirlpools: Whirlpool[];
  /** What the builder found wrong with the course (rule 12): printed as RULE lines, as a marble course's are. */
  problems: string[];
}

const dist = (a: XZ, b: XZ): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The point of the segment from a to b nearest p, kept `inset` in from either end where the segment is long enough. */
export function nearestOn(a: XZ, b: XZ, p: XZ, inset = 0): XZ {
  const lx = b[0] - a[0];
  const lz = b[1] - a[1];
  const length = Math.hypot(lx, lz);
  if (length < 1e-6) return a;
  const lo = Math.min(inset / length, 0.5);
  const t = Math.max(lo, Math.min(1 - lo, ((p[0] - a[0]) * lx + (p[1] - a[1]) * lz) / (length * length)));
  return [a[0] + lx * t, a[1] + lz * t];
}

/** Lays a course out and checks it: no gap a boat can enter that is narrower than a boat is long, and then some (rule 12). */
export function buildSea(data: SeaCourseData): Sea {
  const marks: Mark[] = [];
  const rocks: Rock[] = [];
  const currents: Current[] = [];
  const whirlpools: Whirlpool[] = [];
  const reefs: Reef[] = [];
  const sandbars: Sandbar[] = [];
  const geysers: Geyser[] = [];
  const problems: string[] = [];
  for (const piece of data.pieces) {
    if (piece.kind === 'buoy') marks.push({ kind: 'buoy', a: piece.at, b: piece.at });
    else if (piece.kind === 'gate' || piece.kind === 'finish') marks.push({ kind: piece.kind, a: piece.from, b: piece.to });
    else if (piece.kind === 'rock') rocks.push({ at: piece.at, radius: piece.radius });
    else if (piece.kind === 'current') currents.push({ from: piece.from, to: piece.to, half: piece.half, speed: piece.speed });
    else if (piece.kind === 'whirlpool') whirlpools.push({ at: piece.at, radius: piece.radius, share: piece.share, most: piece.most, after: piece.after });
    else if (piece.kind === 'reef') reefs.push({ at: piece.at, radius: piece.radius });
    else if (piece.kind === 'geyser') geysers.push({ at: piece.at, radius: piece.radius });
    else sandbars.push({ from: piece.from, to: piece.to, half: piece.half });
  }
  if (marks.length === 0) problems.push(`${data.name}: no marks`);
  const finishes = marks.filter((m) => m.kind === 'finish').length;
  if (finishes > 1 || (finishes === 1 && marks[marks.length - 1].kind !== 'finish')) problems.push(`${data.name}: the finish must be the last mark, and there is one`);

  // What a boat could be caught in: the gap between two solid things, or between one and a wall.
  const boat = 2 * TUNING.boatHalf[2];
  const least = boat * TUNING.seaGapBoats;
  const solids: { at: XZ; radius: number; what: string }[] = [
    ...rocks.map((r, i) => ({ at: r.at, radius: r.radius, what: `rock ${i + 1}` })),
    ...marks.flatMap((m, i) => (m.kind === 'buoy' ? [{ at: m.a, radius: TUNING.boatBuoy, what: `buoy ${i + 1}` }] : [m.a, m.b].map((p, end) => ({ at: p, radius: TUNING.boatBuoy, what: `mark ${i + 1}'s ${end ? 'right' : 'left'} buoy` })))),
  ];
  const narrow = (gap: number): boolean => gap > TUNING.seaGapTouching && gap < least;
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    for (let j = i + 1; j < solids.length; j++) {
      const o = solids[j];
      const gap = dist(s.at, o.at) - s.radius - o.radius;
      if (narrow(gap)) problems.push(`${data.name}: ${s.what} and ${o.what} leave a gap of ${gap.toFixed(2)}, under ${least.toFixed(2)}`);
    }
    const walls = [data.half - s.at[0] - s.radius, s.at[0] + data.half - s.radius, s.at[1] - s.radius, data.length - s.at[1] - s.radius];
    for (const gap of walls) if (narrow(gap)) problems.push(`${data.name}: ${s.what} stands ${gap.toFixed(2)} off a wall, under ${least.toFixed(2)}`);
  }
  for (const [i, m] of marks.entries()) {
    if (m.kind === 'buoy') continue;
    const between = dist(m.a, m.b) - 2 * TUNING.boatBuoy;
    if (between < least) problems.push(`${data.name}: mark ${i + 1} is ${between.toFixed(2)} wide between its buoys, under ${least.toFixed(2)}`);
  }
  for (const [i, w] of whirlpools.entries()) {
    // Rule 9: every body of water needs a way out, and a whirlpool that never opens is a trap.
    if (!(w.most > 0) || !(w.share > 0 && w.share <= 1)) problems.push(`${data.name}: whirlpool ${i + 1} must let go on a share of the fleet and by a time`);
    const pull = w.radius * TUNING.whirlDrawReach;
    for (const r of rocks) if (Math.hypot(r.at[0] - w.at[0], r.at[1] - w.at[1]) < pull + r.radius + least) problems.push(`${data.name}: whirlpool ${i + 1} would draw boats onto rock at ${r.at.join(', ')}`);
  }
  for (const [i, b] of sandbars.entries()) {
    // A boat aground beside a buoy is aground in the queue round it: keep bars clear of the marks.
    for (const [j, m] of marks.entries()) {
      const d = Math.min(distToSegment(m.a, b.from, b.to), distToSegment(m.b, b.from, b.to)) - b.half;
      if (d < TUNING.boatBuoy + 4 * TUNING.boatHalf[2]) problems.push(`${data.name}: sandbar ${i + 1} is ${d.toFixed(2)} from mark ${j + 1}, closer than four boat lengths`);
    }
  }
  for (const [i, g] of geysers.entries()) {
    // Thrown onto a rock or a buoy, a boat is stopped where the geyser meant to send it on.
    for (const s of solids) if (dist(s.at, g.at) < g.radius + s.radius + least) problems.push(`${data.name}: geyser ${i + 1} is ${(dist(s.at, g.at) - g.radius - s.radius).toFixed(2)} from ${s.what}, under ${least.toFixed(2)}`);
  }
  return { data, marks, rocks, currents, whirlpools, reefs, sandbars, geysers, problems };
}

/** The water's own speed at a place: the currents' bands, each fading to nothing over its last unit either side. */
/** How far point p is from the segment a-b. */
function distToSegment(p: XZ, a: XZ, b: XZ): number {
  const lx = b[0] - a[0];
  const lz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * lx + (p[1] - a[1]) * lz) / (lx * lx + lz * lz || 1)));
  return Math.hypot(p[0] - a[0] - lx * t, p[1] - a[1] - lz * t);
}

/** Whether x, z is over a reef. */
export function onReef(sea: Sea, x: number, z: number): boolean {
  for (const r of sea.reefs) if ((x - r.at[0]) ** 2 + (z - r.at[1]) ** 2 < r.radius * r.radius) return true;
  return false;
}

/** Whether x, z is on a sandbar. */
export function onSandbar(sea: Sea, x: number, z: number): boolean {
  for (const b of sea.sandbars) if (distToSegment([x, z], b.from, b.to) < b.half) return true;
  return false;
}

export function currentAt(sea: Sea, x: number, z: number): XZ {
  let vx = 0;
  let vz = 0;
  for (const c of sea.currents) {
    const lx = c.to[0] - c.from[0];
    const lz = c.to[1] - c.from[1];
    const length = Math.hypot(lx, lz);
    const t = ((x - c.from[0]) * lx + (z - c.from[1]) * lz) / (length * length);
    if (t < 0 || t > 1) continue;
    const off = Math.abs((x - c.from[0]) * lz - (z - c.from[1]) * lx) / length;
    if (off > c.half) continue;
    const fade = Math.min(1, c.half - off);
    vx += (lx / length) * c.speed * fade;
    vz += (lz / length) * c.speed * fade;
  }
  return [vx, vz];
}

/**
 * Gusts and lulls: patches of stronger and weaker wind that drift down the lake the way the wind
 * goes, coming round again when they leave it. A boat in one sails that much faster or slower.
 */
export class Gusts {
  private readonly patches: { x: number; z: number; strength: number }[] = [];
  private readonly half: number;
  private readonly length: number;

  constructor(seed: string | number, half: number, length: number) {
    this.half = half;
    this.length = length;
    const rng = new PRNG(`${seed}-gusts`);
    for (let i = 0; i < TUNING.gustCount; i++) {
      // Half gusts and half lulls, so the lake as a whole blows as hard as it would without them.
      const sign = i % 2 === 0 ? 1 : -1;
      this.patches.push({ x: (rng.next() * 2 - 1) * half, z: rng.next() * length, strength: sign * TUNING.gustStrength * (0.6 + 0.4 * rng.next()) });
    }
  }

  /** Move the patches on by one tick of a wind going `wind` radians from +z. */
  drift(wind: number): void {
    const step = TUNING.gustSpeed / TUNING.simHz;
    const span = 2 * this.half;
    for (const p of this.patches) {
      p.x += Math.sin(wind) * step;
      p.z += Math.cos(wind) * step;
      // Off one side of the lake and back in at the other, so there are always as many on it.
      p.x = ((((p.x + this.half) % span) + span) % span) - this.half;
      p.z = ((p.z % this.length) + this.length) % this.length;
    }
  }

  /** How hard the wind blows at a place, as a share of its usual strength. */
  at(x: number, z: number): number {
    let s = 1;
    const r2 = TUNING.gustRadius * TUNING.gustRadius;
    for (const p of this.patches) {
      const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d2 < 9 * r2) s += p.strength * Math.exp(-d2 / r2);
    }
    return Math.max(TUNING.gustLeast, s);
  }

  /** Where the patches are and how strong, for the Stage to draw: x, z, strength per patch. */
  get state(): Float32Array {
    return new Float32Array(this.patches.flatMap((p) => [p.x, p.z, p.strength]));
  }
}

/**
 * Each boat's share of the wind left it by the boats upwind of it: a boat takes the wind of a
 * band behind it, `windShadowLength` long, narrow at the boat and widening downwind, most of it close
 * behind. Shares add up, but never take a boat under `windShadowLeast`, or the middle of a pack of
 * 300 on a run would stop for good (rule 13). `xs` and `zs` are the boats' places, `sailing`
 * which are still racing; the answer is written into `out`.
 */
export function shadows(xs: Float64Array, zs: Float64Array, sailing: Uint8Array, wind: number, out: Float64Array): void {
  const n = xs.length;
  const cell = TUNING.windShadowLength;
  const grid = new Map<number, number[]>();
  const key = (cx: number, cz: number): number => (cx + 1000) * 4096 + (cz + 1000);
  for (let i = 0; i < n; i++) {
    out[i] = 1;
    if (!sailing[i]) continue;
    const k = key(Math.floor(xs[i] / cell), Math.floor(zs[i] / cell));
    const list = grid.get(k);
    if (list) list.push(i);
    else grid.set(k, [i]);
  }
  const wx = Math.sin(wind);
  const wz = Math.cos(wind);
  for (let i = 0; i < n; i++) {
    if (!sailing[i]) continue;
    const cx = Math.floor(xs[i] / cell);
    const cz = Math.floor(zs[i] / cell);
    let taken = 0;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = grid.get(key(cx + dx, cz + dz));
        if (!list) continue;
        for (const j of list) {
          if (j === i) continue;
          // How far boat i is downwind of boat j, and how far off the line the wind takes past j.
          const rx = xs[i] - xs[j];
          const rz = zs[i] - zs[j];
          const down = rx * wx + rz * wz;
          if (down <= 0 || down > TUNING.windShadowLength) continue;
          const off = Math.abs(rx * wz - rz * wx);
          const width = TUNING.windShadowWidth + down * TUNING.windShadowSpread;
          if (off > width) continue;
          taken += TUNING.windShadowTake * (1 - down / TUNING.windShadowLength) * (1 - off / width);
        }
      }
    }
    out[i] = Math.max(TUNING.windShadowLeast, 1 - taken);
  }
}
