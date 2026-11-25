import { add, cross, norm, rotateAbout, scale, sub, type V3 } from './vec.ts';

/** Triangle soup with shared vertices. */
export interface Mesh {
  positions: number[];
  indices: number[];
}

/** Cross-section at s (0..1 along the path): points as [lateral, up], left to right. */
export type Profile = (s: number) => [number, number][];

/** Kenney-like trough: flat floor 0.2 wide, sloped sides, rim at 0.25 above the floor. */
export const troughProfile =
  (widthScale = 1, wall = 0.25): Profile =>
  () => [
    [-0.35 * widthScale, wall],
    [-0.287 * widthScale, 0.063],
    [-0.1 * widthScale, 0],
    [0.1 * widthScale, 0],
    [0.287 * widthScale, 0.063],
    [0.35 * widthScale, wall],
  ];

/** Flat floor with walls; half-width may change along the path (a funnel). */
export const channelProfile =
  (halfWidthAt: (s: number) => number, wall = 0.6): Profile =>
  (s) => {
    const w = halfWidthAt(s);
    return [
      [-w, wall],
      [-w, 0],
      [w, 0],
      [w, wall],
    ];
  };

export interface Shape {
  /** Half-width at the rim. */
  half: number;
  /** Wall heights. Zero opens that side, for forks and crossings. */
  wallL: number;
  wallR: number;
}

/**
 * The Kenney trough stretched to any width, with each wall set separately and allowed to change
 * along the path. One profile for pads, funnels and troughs means one seamless sweep.
 * `at` is given the distance along the path in track units.
 */
export function shapedProfile(length: number, at: (distance: number) => Shape): Profile {
  return (s) => {
    const { half, wallL, wallR } = at(s * length);
    const lipL = 0.063 * Math.min(1, wallL / 0.25);
    const lipR = 0.063 * Math.min(1, wallR / 0.25);
    return [
      [-half, wallL],
      [-half * 0.82, lipL],
      [-half * 0.286, 0],
      [half * 0.286, 0],
      [half * 0.82, lipR],
      [half, wallR],
    ];
  };
}

/** Linear blend between shapes pinned at distances along the path. */
export function shapeStops(stops: [number, Shape][]): (distance: number) => Shape {
  return (d) => {
    if (d <= stops[0][0]) return stops[0][1];
    for (let i = 1; i < stops.length; i++) {
      if (d <= stops[i][0]) {
        const [d0, a] = stops[i - 1];
        const [d1, b] = stops[i];
        const t = d1 > d0 ? (d - d0) / (d1 - d0) : 1;
        return {
          half: a.half + (b.half - a.half) * t,
          wallL: a.wallL + (b.wallL - a.wallL) * t,
          wallR: a.wallR + (b.wallR - a.wallR) * t,
        };
      }
    }
    return stops[stops.length - 1][1];
  };
}

/** Linear blend between sets of numbers pinned at distances along the path. Any shape of record. */
export function blendStops<T extends Record<string, number>>(stops: [number, T][]): (distance: number) => T {
  const sorted = stops.slice().sort((a, b) => a[0] - b[0]);
  return (d) => {
    if (d <= sorted[0][0]) return sorted[0][1];
    for (let i = 1; i < sorted.length; i++) {
      if (d <= sorted[i][0]) {
        const [d0, a] = sorted[i - 1];
        const [d1, b] = sorted[i];
        const t = d1 > d0 ? (d - d0) / (d1 - d0) : 1;
        const out: Record<string, number> = {};
        for (const key of Object.keys(a)) out[key] = a[key] + (b[key] - a[key]) * t;
        return out as T;
      }
    }
    return sorted[sorted.length - 1][1];
  };
}

/** Length of a polyline. */
export function pathLength(path: V3[]): number {
  let l = 0;
  for (let i = 1; i < path.length; i++) l += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]);
  return l;
}

/** Closed tube, for loops: the marble cannot leave it. */
export const tubeProfile =
  (radius = 0.36, sides = 12): Profile =>
  () => {
    const pts: [number, number][] = [];
    // Start and end at the top so the seam is where a marble spends the least time.
    for (let i = 0; i <= sides; i++) {
      const a = Math.PI / 2 + (i / sides) * Math.PI * 2;
      pts.push([Math.cos(a) * radius, radius + Math.sin(a) * radius]);
    }
    return pts;
  };

export interface SweepOptions {
  /** 'up' keeps the section level with the world; 'transport' carries it round a loop. */
  frame?: 'up' | 'transport';
  /**
   * Roll of the section about the direction of travel, in radians, by distance along the path.
   * Positive lifts the +side edge. Used to bank wide curves so the field does not pile on the
   * outside wall.
   */
  bank?: (distance: number) => number;
  /** Leave the surface out between rings whose midpoint, by distance along the path, this accepts. */
  skip?: (distance: number) => boolean;
  /**
   * Which way is out of the floor, by distance along the path, where that is not the sky: inside
   * a loop it is towards the loop's axis. Null leaves the section level with the world.
   */
  up?: (distance: number) => V3 | null;
  /**
   * Give the profile each ring's true share of the path's length. Without it a ring's share is
   * its number among the rings, which is the same thing only while the rings are evenly spaced.
   */
  byDistance?: boolean;
}

export interface WideShape {
  half: number;
  wallL: number;
  wallR: number;
  /** How far a wall's top leans outward. Lets a lower deck's wall reach up to the deck above. */
  reachL?: number;
  reachR?: number;
  /** How far the floor's edges stand above its middle: the floor is an arc of a circle. 0 is flat. */
  dish?: number;
}

/** How high a dished floor stands above its middle, `lateral` from it. */
export function dishHeight(half: number, dish: number, lateral: number): number {
  if (dish <= 0) return 0;
  const radius = (half * half + dish * dish) / (2 * dish);
  const x = Math.min(Math.abs(lateral), half);
  return radius - Math.sqrt(radius * radius - x * x);
}

/**
 * A flat floor several marbles wide with upright walls. `at` is given the distance along the
 * path. This is the race-track section; the Kenney-shaped trough is for single-file features.
 */
export function wideProfile(length: number, at: (distance: number) => WideShape): Profile {
  return (s) => {
    const w = at(s * length);
    const fillet = Math.min(0.3, w.half * 0.4);
    return [
      [-w.half - (w.reachL ?? 0), w.wallL],
      [-w.half, Math.min(0.05, w.wallL)],
      [-w.half + fillet, 0],
      [w.half - fillet, 0],
      [w.half, Math.min(0.05, w.wallR)],
      [w.half + (w.reachR ?? 0), w.wallR],
    ];
  };
}

/**
 * The race-track section with a floor that can be dished: the same walls and the same floor as
 * `wideProfile` where `dish` is 0, with the floor in `segments` strips so it can curve where it
 * is not. Every ring of a mesh has the same number of points, so a course with a dished stretch
 * anywhere is built from this throughout, and a course with none is not: it keeps the mesh, and
 * the results, it had.
 */
export function dishedProfile(length: number, at: (distance: number) => WideShape, segments: number): Profile {
  return (s) => {
    const w = at(s * length);
    const dish = w.dish ?? 0;
    const fillet = Math.min(0.3, w.half * 0.4);
    const points: [number, number][] = [
      [-w.half - (w.reachL ?? 0), dish + w.wallL],
      [-w.half, dish + Math.min(0.05, w.wallL)],
    ];
    for (let j = 0; j <= segments; j++) {
      const x = (w.half - fillet) * ((2 * j) / segments - 1);
      points.push([x, dishHeight(w.half, dish, x)]);
    }
    points.push([w.half, dish + Math.min(0.05, w.wallR)], [w.half + (w.reachR ?? 0), dish + w.wallR]);
    return points;
  };
}

export interface Frame {
  tan: V3;
  /** Across the track, to the right of travel. */
  side: V3;
  /** Out of the track surface: up on a level run, towards the centre inside a loop. */
  nrm: V3;
}

/** The track's local axes at each point of a path. */
export function pathFrames(path: V3[], options: SweepOptions = {}): Frame[] {
  const frame = options.frame ?? 'up';
  const n = path.length;
  const out: Frame[] = [];
  let prevUp: V3 = [0, 1, 0];
  let prevTan: V3 | null = null;
  let distance = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) distance += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]);
    const tan = norm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
    let up: V3 = options.up?.(distance) ?? [0, 1, 0];
    if (frame === 'transport' && prevTan !== null) {
      // Rotate the previous up by the rotation that takes the previous tangent to this one.
      const axis = cross(prevTan, tan);
      const sinA = Math.hypot(axis[0], axis[1], axis[2]);
      const cosA = prevTan[0] * tan[0] + prevTan[1] * tan[1] + prevTan[2] * tan[2];
      up = sinA > 1e-9 ? rotateAbout(prevUp, norm(axis), Math.atan2(sinA, cosA)) : prevUp;
    }
    const side = norm(cross(up, tan));
    const nrm = norm(cross(tan, side));
    prevUp = nrm;
    prevTan = tan;
    const roll = options.bank ? options.bank(distance) : 0;
    if (roll === 0) {
      out.push({ tan, side, nrm });
    } else {
      const c = Math.cos(roll);
      const s = Math.sin(roll);
      out.push({ tan, side: add(scale(side, c), scale(nrm, s)), nrm: sub(scale(nrm, c), scale(side, s)) });
    }
  }
  return out;
}

/**
 * Sweep a cross-section along a polyline. Rings share vertices along the path, so the result has
 * no seams for a marble to catch on. Triangles face the side the profile's "up" points to.
 */
export function sweep(path: V3[], profile: Profile, options: SweepOptions = {}): Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  const n = path.length;
  let ringSize = 0;
  const frames = pathFrames(path, options);

  const run: number[] = [0];
  for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
  for (let i = 0; i < n; i++) {
    const { side, nrm } = frames[i];
    const pts = profile(n === 1 ? 0 : options.byDistance ? run[i] / run[n - 1] : i / (n - 1));
    ringSize = pts.length;
    for (const [u, v] of pts) {
      const p = add(add(path[i], scale(side, u)), scale(nrm, v));
      positions.push(p[0], p[1], p[2]);
    }
  }

  let travelled = 0;
  for (let i = 0; i < n - 1; i++) {
    const step = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1], path[i + 1][2] - path[i][2]);
    travelled += step;
    if (options.skip?.(travelled - step / 2)) continue;
    for (let j = 0; j < ringSize - 1; j++) {
      const a = i * ringSize + j;
      const b = (i + 1) * ringSize + j;
      const c = i * ringSize + j + 1;
      const d = (i + 1) * ringSize + j + 1;
      indices.push(a, b, c, c, b, d);
    }
  }
  return { positions, indices };
}

/** Move a mesh: quarter-turn-free yaw (radians, about Y), then translate. */
export function placed(mesh: Mesh, offset: V3, yaw = 0): Mesh {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const positions = new Array<number>(mesh.positions.length);
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const x = mesh.positions[i];
    const y = mesh.positions[i + 1];
    const z = mesh.positions[i + 2];
    positions[i] = x * c + z * s + offset[0];
    positions[i + 1] = y + offset[1];
    positions[i + 2] = -x * s + z * c + offset[2];
  }
  return { positions, indices: mesh.indices.slice() };
}

/**
 * Remove a kit tile's end faces (the ones lying in its z = -0.5 and z = +0.5 planes). Once tiles
 * are joined those faces are buried, but their top edges still run across the trough at every
 * seam and marbles trip on them even with FIX_INTERNAL_EDGES. Measured in tools/bench.ts.
 * Only valid for tiles whose trough enters and leaves through those two planes.
 */
export function withoutEndCaps(mesh: Mesh, halfLength = 0.5): Mesh {
  const indices: number[] = [];
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const z0 = mesh.positions[mesh.indices[i] * 3 + 2];
    const z1 = mesh.positions[mesh.indices[i + 1] * 3 + 2];
    const z2 = mesh.positions[mesh.indices[i + 2] * 3 + 2];
    const cap = Math.abs(z1 - z0) < 1e-4 && Math.abs(z2 - z0) < 1e-4 && Math.abs(Math.abs(z0) - halfLength) < 1e-4;
    if (!cap) indices.push(mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]);
  }
  return { positions: mesh.positions.slice(), indices };
}

/** Concatenate meshes without touching vertices. */
export function merged(meshes: Mesh[]): Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const m of meshes) {
    const base = positions.length / 3;
    for (const p of m.positions) positions.push(p);
    for (const i of m.indices) indices.push(i + base);
  }
  return { positions, indices };
}

/**
 * Weld vertices that sit within `tolerance` of each other and drop triangles that collapse.
 * This is what turns a row of separate track pieces into one surface.
 */
export function welded(mesh: Mesh, tolerance = 1e-3): Mesh {
  const key = (i: number): string =>
    `${Math.round(mesh.positions[i] / tolerance)},${Math.round(mesh.positions[i + 1] / tolerance)},${Math.round(
      mesh.positions[i + 2] / tolerance,
    )}`;
  const seen = new Map<string, number>();
  const remap: number[] = [];
  const positions: number[] = [];
  for (let v = 0; v < mesh.positions.length / 3; v++) {
    const k = key(v * 3);
    let id = seen.get(k);
    if (id === undefined) {
      id = positions.length / 3;
      seen.set(k, id);
      positions.push(mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2]);
    }
    remap.push(id);
  }
  const indices: number[] = [];
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = remap[mesh.indices[i]];
    const b = remap[mesh.indices[i + 1]];
    const c = remap[mesh.indices[i + 2]];
    if (a !== b && b !== c && a !== c) indices.push(a, b, c);
  }
  return { positions, indices };
}

/**
 * Resample a polyline with a spacing that changes along it: `spacingAt` is given the distance so
 * far. For a surface that needs more rings where it curves hard, such as a loop.
 */
export function resampledBy(path: V3[], spacingAt: (distance: number) => number): V3[] {
  const out: V3[] = [path[0]];
  let travelled = 0;
  // Distance along the path of the next point to emit.
  let next = spacingAt(0);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const d = sub(b, a);
    const l = Math.hypot(d[0], d[1], d[2]);
    while (next <= travelled + l) {
      out.push(add(a, scale(d, (next - travelled) / l)));
      next += spacingAt(next);
    }
    travelled += l;
  }
  const last = path[path.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last[0] - tail[0], last[1] - tail[1], last[2] - tail[2]) > spacingAt(travelled) * 0.25) out.push(last);
  else out[out.length - 1] = last;
  return out;
}

/** Evenly resample a polyline so samples are about `spacing` apart. */
export function resampled(path: V3[], spacing: number): V3[] {
  const out: V3[] = [path[0]];
  let carry = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const d = sub(b, a);
    const l = Math.hypot(d[0], d[1], d[2]);
    let at = spacing - carry;
    while (at <= l) {
      out.push(add(a, scale(d, at / l)));
      at += spacing;
    }
    carry = l - (at - spacing);
  }
  const last = path[path.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last[0] - tail[0], last[1] - tail[1], last[2] - tail[2]) > spacing * 0.25) out.push(last);
  else out[out.length - 1] = last;
  return out;
}
