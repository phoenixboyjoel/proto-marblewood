import { merged, pathFrames, resampled, resampledBy, sweep, welded, type Mesh, type Profile, type SweepOptions } from './mesh.ts';
import { TUNING } from './tuning.ts';
import { surfaceMesh, type WaterMesh } from './water.ts';
import { dist, type Quat, type V3 } from './vec.ts';

export interface Box {
  min: V3;
  max: V3;
}

/** One stretch of track with a single way through it. Forks are several segments sharing a `next`. */
export interface SegmentDef {
  id: string;
  /** Centre line on the trough floor, in travel order. */
  path: V3[];
  /** Ids of the segments this one feeds. Empty means it ends at the finish. */
  next: string[];
  profile: Profile;
  sweep?: SweepOptions;
  /**
   * Least speed along the track, by distance along this segment. Where it is above zero a slow
   * marble is pushed along, so a pack that has lost its momentum still gets round a loop.
   */
  assist?: (distance: number) => number;
  /**
   * Half-width of the floor, by distance along this segment. Progress needs it to know a marble
   * two units from the centre line of a wide track is still on it. Defaults to a trough's 0.35.
   */
  halfAt?: (distance: number) => number;
  /** How far the floor's edges stand above its middle, by distance along this segment. Left out, the floor is flat. */
  dishAt?: (distance: number) => number;
  /**
   * Spacing of the collision surface's rings, by distance along this segment, where it should
   * not be the usual meshSpacing. Needs `sweep.byDistance`.
   */
  meshSpacing?: (distance: number) => number;
}

/** A post standing on the floor. Marbles bounce off it and the field gets shuffled. */
export interface Peg {
  /** Centre of the post. */
  pos: V3;
  radius: number;
  halfHeight: number;
}

/**
 * A regroup gate: a bar across the track that holds the leaders until most of the field has
 * caught up, then lifts for the rest of the race. It turns a long procession back into a pack.
 */
export interface GateDef {
  segment: string;
  /** Distance along the segment where the bar stands. */
  distance: number;
  /** How far back up the track counts as waiting at the gate. */
  holdBack: number;
  /** Lifts when this share of the marbles still racing has reached the gate. */
  share: number;
  /** Lifts this many seconds after the first arrival regardless. */
  maxWait: number;
}

export interface Gate {
  pos: V3;
  tan: V3;
  /** Rotation about Y that lines the bar up across the track. */
  yaw: number;
  half: number;
  /** `remaining` at the bar, and at the back of the waiting area. */
  remainingAt: number;
  remainingBack: number;
  share: number;
  maxWait: number;
}

/** One solid of a moving piece, in the piece's own axes. */
export interface MoverPart {
  shape: 'box' | 'ball' | 'cylinder';
  /** Box: half extents. Ball: radius. Cylinder: radius, then half height, standing along Y. */
  size: number[];
  pos: V3;
  /** Drawn, but marbles pass through it. */
  ghost?: boolean;
  /** A floor marbles ride on: touching it counts as touching the track. */
  carries?: boolean;
}

export interface Pose {
  pos: V3;
  rot: Quat;
}

export type MoverKind = 'spinner' | 'pendulum' | 'paddle' | 'bucket';

/**
 * A moving piece. It is kinematic: it goes where `pose` says, and pushes marbles out of its way.
 * Without a trigger its clock is the race clock. With one it rests at `pose(0)` until enough
 * marbles are in its stretch of track, runs once through `cycle` seconds, and rests again.
 */
export interface MoverDef {
  kind: MoverKind;
  parts: MoverPart[];
  pose: (seconds: number) => Pose;
  trigger?: {
    segment: string;
    /** The stretch of track, by distance along the segment, whose marbles count as aboard. */
    from: number;
    to: number;
    /** Runs when this many are aboard. */
    load: number;
    /** Runs this many seconds after the first one boards regardless. */
    maxWait: number;
    cycle: number;
  };
}

export interface Mover {
  kind: MoverKind;
  parts: MoverPart[];
  pose: (seconds: number) => Pose;
  /** As MoverDef's, with the stretch given as `remaining` at its front and back. */
  trigger?: { remainingFront: number; remainingBack: number; load: number; maxWait: number; cycle: number };
}

/** Water over a stretch of a segment. Depth and current are given by distance along it. */
export interface WaterDef {
  segment: string;
  from: number;
  to: number;
  /** Height of the surface above the floor. */
  depth: (distance: number) => number;
  /** Speed of the water along the track. */
  flow: (distance: number) => number;
}

export type PadKind = 'speed' | 'felt' | 'trampoline' | 'paint';

/** A pickup: a patch of floor that acts on a marble rolling over it. */
export interface PadDef {
  kind: PadKind;
  segment: string;
  from: number;
  to: number;
  /** Where it lies across the floor: from and to, in units from the centre line. */
  across: [number, number];
}

export interface Pad {
  kind: PadKind;
  /** `remaining` at its far end and its near end. */
  front: number;
  back: number;
  across: [number, number];
  /** Its four corners, to draw. */
  corners: V3[];
}

/** A stretch with fans beside it, by distance along a segment. They blow towards +side or -side. */
export interface FanDef {
  segment: string;
  from: number;
  to: number;
  towards: 1 | -1;
}

/** A stretch where standing still is expected, such as the queue for a lift. No shake, no stall reset. */
export interface HoldDef {
  segment: string;
  from: number;
  to: number;
  /**
   * A stretch with no one line through it, such as a bowl: moving about inside it is never
   * counted as a skip, however much track it appears to gain.
   */
  free?: boolean;
}

/**
 * The finish line: a line across the floor at the back edge of the finish box. A marble is home
 * at the moment its centre crosses it, which is finer than a tick and settles close finishes.
 */
export interface FinishLine {
  /** The middle of the line, on the floor. */
  pos: V3;
  /** The way the race runs across it, level. */
  dir: V3;
  /** Along the line, level. */
  side: V3;
  half: number;
  /** Four corners of a strip on the floor, to draw. */
  strip: V3[];
}

/** The stands: where a marble sits once it is home. See seatAt in stands.ts. */
export interface Stand {
  /** Where the marbles in the middle of the front row sit. */
  origin: V3;
  /** Along a row, level. */
  across: V3;
  /** From one row to the next, level. */
  back: V3;
}

export interface TrackDef {
  name: string;
  segments: SegmentDef[];
  finish: Box;
  line?: FinishLine;
  stand?: Stand;
  /** Anything below this is off the course. */
  killY: number;
  spawn: Spawn;
  /** Extra collision that is not part of any segment. */
  extra?: Mesh[];
  /** Islands standing in the floor (`island` in pieces.ts). */
  islands?: Island[];
  /** Collision drawn by a renderer of its own, not painted with the course: the islands. */
  solids?: Mesh[];
  pegs?: Peg[];
  gates?: GateDef[];
  movers?: MoverDef[];
  holds?: HoldDef[];
  water?: WaterDef[];
  pads?: PadDef[];
  fans?: FanDef[];
  /** Where armed cards fire, by distance along a segment. */
  markers?: { segment: string; distance: number }[];
  /** Named places along a single-segment course, as distance from its start. For reports. */
  marks?: Record<string, number>;
  /** Course rules this track breaks, found while it was built. For reports. */
  warnings?: string[];
}

/**
 * An island in the floor of a course: from and to as distances along it, its middle `across` the
 * floor, and `half` its half-width at its widest. Its half-width at `u` of the way along is
 * `half * sin(pi u) ** TUNING.island.round` (`islandHalf`).
 */
export interface Island {
  from: number;
  to: number;
  across: number;
  half: number;
}

/** An island's half-width `d` along the course; 0 off its ends. */
export function islandHalf(i: Island, d: number): number {
  if (d <= i.from || d >= i.to) return 0;
  return i.half * Math.pow(Math.sin((Math.PI * (d - i.from)) / (i.to - i.from)), TUNING.island.round);
}

export interface Spawn {
  /** Centre of the front row, on the floor. */
  origin: V3;
  /** Unit vector pointing back up the track, the way later rows extend. */
  back: V3;
  /** Unit vector across the track. */
  across: V3;
  columns: number;
  layers: number;
  spacing: number;
  /** Height of the lowest layer above the floor. */
  lift: number;
}

export interface Sample {
  seg: number;
  pos: V3;
  tan: V3;
  /** Out of the track surface here. */
  nrm: V3;
  /** Across the track. */
  side: V3;
  /** Half-width of the floor here. */
  half: number;
  /** How far the floor's edges stand above its middle here; 0 where it is flat. */
  dish: number;
  /** Least speed along the track here; 0 for no assist. */
  assist: number;
  /** Height of the water's surface above the floor here; 0 where the track is dry. */
  depth: number;
  /** Speed of the water along the track here. */
  flow: number;
  /** Track distance from here to the finish, by the shortest branch. */
  remaining: number;
  /** Index of the checkpoint sample at or behind this one on the same segment. */
  checkpoint: number;
}

export interface Track {
  name: string;
  segmentIds: string[];
  /** For each segment, the segments it feeds and is fed by. */
  neighbours: number[][];
  samples: Sample[];
  /** For each segment, the first and one-past-last index of its samples. */
  ranges: [number, number][];
  pegs: Peg[];
  gates: Gate[];
  movers: Mover[];
  /** Stretches where a marble may stand still, as `remaining` at the front and at the back. */
  holds: [number, number][];
  /** Stretches where nothing counts as a skip, as `remaining` at the front and at the back. */
  free: [number, number][];
  /** Where armed cards fire, as `remaining`, in the order a marble meets them. */
  markers: number[];
  /** The surface of each stretch of water, to draw. Empty on a dry track. */
  water: WaterMesh[];
  pads: Pad[];
  /** Islands standing in the floor, by distance along the course: the water parts round each. */
  islands: Island[];
  /** Stretches with fans: `remaining` at the front and at the back, and which way they blow. */
  fans: [number, number, number][];
  marks: Record<string, number>;
  warnings: string[];
  collider: Mesh;
  /** The collision surface less what a renderer of its own draws (`solids`): what is painted as the course. */
  painted: Mesh;
  finish: Box;
  /** Null on a test track that has only the box: there a finish is timed to the tick. */
  line: FinishLine | null;
  stand: Stand | null;
  killY: number;
  spawn: Spawn;
  length: number;
  /** Path samples near a point, as indices into `samples`. */
  near(p: V3): number[];
}

const cellKey = (x: number, y: number, z: number): string => `${x},${y},${z}`;

export function buildTrack(def: TrackDef): Track {
  const index = new Map(def.segments.map((s, i) => [s.id, i] as const));
  const paths = def.segments.map((s) => resampled(s.path, TUNING.sampleSpacing));
  const lengths = paths.map((p) => {
    let l = 0;
    for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]);
    return l;
  });

  // Distance left after leaving each segment: the shortest way on from there.
  const afterMemo = new Map<number, number>();
  const remainingAfter = (seg: number): number => {
    const known = afterMemo.get(seg);
    if (known !== undefined) return known;
    const nexts = def.segments[seg].next.map((id) => {
      const n = index.get(id);
      if (n === undefined) throw new Error(`Segment ${def.segments[seg].id} feeds unknown segment ${id}`);
      return n;
    });
    const value = nexts.length === 0 ? 0 : Math.min(...nexts.map((n) => lengths[n] + remainingAfter(n)));
    afterMemo.set(seg, value);
    return value;
  };

  const samples: Sample[] = [];
  const ranges: [number, number][] = [];
  const every = Math.max(1, Math.round(TUNING.checkpointSpacing / TUNING.sampleSpacing));
  let widest = 0.35;
  paths.forEach((path, seg) => {
    let along = 0;
    let checkpoint = samples.length;
    const first = samples.length;
    const frames = pathFrames(path, def.segments[seg].sweep);
    const assist = def.segments[seg].assist;
    const halfAt = def.segments[seg].halfAt;
    const dishAt = def.segments[seg].dishAt;
    const wet = (def.water ?? []).filter((w) => w.segment === def.segments[seg].id);
    for (let i = 0; i < path.length; i++) {
      if (i > 0) along += dist(path[i - 1], path[i]);
      const push = assist ? assist(along) : 0;
      const half = halfAt ? halfAt(along) : 0.35;
      widest = Math.max(widest, half);
      const water = wet.find((w) => along >= w.from && along <= w.to);
      // No checkpoints inside an assisted stretch: a marble dropped into a loop has no run-up.
      if (i % every === 0 && push === 0) checkpoint = samples.length;
      samples.push({
        seg,
        pos: path[i],
        tan: frames[i].tan,
        nrm: frames[i].nrm,
        side: frames[i].side,
        half,
        dish: dishAt ? dishAt(along) : 0,
        assist: push,
        depth: water ? Math.max(0, water.depth(along)) : 0,
        flow: water ? water.flow(along) : 0,
        remaining: remainingAfter(seg) + (lengths[seg] - along),
        checkpoint,
      });
    }
    ranges.push([first, samples.length]);
  });
  const gates: Gate[] = (def.gates ?? []).map((g) => {
    const seg = index.get(g.segment);
    if (seg === undefined) throw new Error(`Gate on unknown segment ${g.segment}`);
    const [first, end] = ranges[seg];
    const top = samples[first].remaining;
    const at = (distance: number): Sample => {
      const i = first + Math.round(distance / TUNING.sampleSpacing);
      return samples[Math.max(first, Math.min(end - 1, i))];
    };
    const s = at(g.distance);
    return {
      pos: [s.pos[0] + s.nrm[0] * 0.45, s.pos[1] + s.nrm[1] * 0.45, s.pos[2] + s.nrm[2] * 0.45],
      tan: s.tan,
      yaw: Math.atan2(s.tan[0], s.tan[2]),
      half: s.half,
      remainingAt: top - g.distance,
      remainingBack: top - g.distance + g.holdBack,
      share: g.share,
      maxWait: g.maxWait,
    };
  });
  // `remaining` at a distance along a segment.
  const remainingAt = (segment: string, distance: number): number => {
    const seg = index.get(segment);
    if (seg === undefined) throw new Error(`Unknown segment ${segment}`);
    return samples[ranges[seg][0]].remaining - distance;
  };
  const movers: Mover[] = (def.movers ?? []).map((m) => ({
    kind: m.kind,
    parts: m.parts,
    pose: m.pose,
    trigger: m.trigger && {
      remainingFront: remainingAt(m.trigger.segment, m.trigger.to),
      remainingBack: remainingAt(m.trigger.segment, m.trigger.from),
      load: m.trigger.load,
      maxWait: m.trigger.maxWait,
      cycle: m.trigger.cycle,
    },
  }));
  const free = (def.holds ?? []).filter((h) => h.free).map((h): [number, number] => [remainingAt(h.segment, h.to), remainingAt(h.segment, h.from)]);
  const holds = (def.holds ?? []).map((h): [number, number] => [remainingAt(h.segment, h.to), remainingAt(h.segment, h.from)]);
  const water = (def.water ?? []).map((w) => {
    const seg = index.get(w.segment);
    if (seg === undefined) throw new Error(`Water on unknown segment ${w.segment}`);
    const first = ranges[seg][0];
    const at = (distance: number): number => Math.max(first, Math.min(ranges[seg][1] - 1, first + Math.round(distance / TUNING.sampleSpacing)));
    return surfaceMesh(samples.slice(at(w.from), at(w.to) + 1).filter((s) => s.depth > 0));
  });
  const pads: Pad[] = (def.pads ?? []).map((p) => {
    const seg = index.get(p.segment);
    if (seg === undefined) throw new Error(`Pickup on unknown segment ${p.segment}`);
    const first = ranges[seg][0];
    const at = (distance: number): Sample => samples[Math.max(first, Math.min(ranges[seg][1] - 1, first + Math.round(distance / TUNING.sampleSpacing)))];
    const corner = (s: Sample, across: number): V3 => [
      s.pos[0] + s.side[0] * across + s.nrm[0] * 0.02,
      s.pos[1] + s.side[1] * across + s.nrm[1] * 0.02,
      s.pos[2] + s.side[2] * across + s.nrm[2] * 0.02,
    ];
    const a = at(p.from);
    const b = at(p.to);
    return {
      kind: p.kind,
      front: remainingAt(p.segment, p.to),
      back: remainingAt(p.segment, p.from),
      across: p.across,
      corners: [corner(a, p.across[0]), corner(a, p.across[1]), corner(b, p.across[0]), corner(b, p.across[1])],
    };
  });
  const fans = (def.fans ?? []).map((f): [number, number, number] => [remainingAt(f.segment, f.to), remainingAt(f.segment, f.from), f.towards]);
  const markers = (def.markers ?? []).map((m) => remainingAt(m.segment, m.distance)).sort((a, b) => b - a);
  // One grid cell must reach from a marble at the edge of the widest floor to its centre line.
  const CELL = Math.max(1, widest + TUNING.grabRadius);

  const neighbours: number[][] = def.segments.map(() => []);
  def.segments.forEach((s, i) => {
    for (const id of s.next) {
      const n = index.get(id) as number;
      neighbours[i].push(n);
      neighbours[n].push(i);
    }
  });

  const grid = new Map<string, number[]>();
  samples.forEach((s, i) => {
    const k = cellKey(Math.floor(s.pos[0] / CELL), Math.floor(s.pos[1] / CELL), Math.floor(s.pos[2] / CELL));
    const bucket = grid.get(k);
    if (bucket) bucket.push(i);
    else grid.set(k, [i]);
  });
  const near = (p: V3): number[] => {
    const cx = Math.floor(p[0] / CELL);
    const cy = Math.floor(p[1] / CELL);
    const cz = Math.floor(p[2] / CELL);
    const out: number[] = [];
    for (let x = cx - 1; x <= cx + 1; x++)
      for (let y = cy - 1; y <= cy + 1; y++)
        for (let z = cz - 1; z <= cz + 1; z++) {
          const bucket = grid.get(cellKey(x, y, z));
          if (bucket) for (const i of bucket) out.push(i);
        }
    return out;
  };

  // The collision surface is coarser than the progress samples: every extra edge a marble
  // crosses is a small kick, even with FIX_INTERNAL_EDGES.
  const meshes = def.segments.map((s) => sweep(s.meshSpacing ? resampledBy(s.path, s.meshSpacing) : resampled(s.path, TUNING.meshSpacing), s.profile, s.sweep));
  const painted = welded(merged([...meshes, ...(def.extra ?? [])]));
  const collider = def.solids && def.solids.length > 0 ? welded(merged([...meshes, ...(def.extra ?? []), ...def.solids])) : painted;

  return {
    name: def.name,
    segmentIds: def.segments.map((s) => s.id),
    neighbours,
    samples,
    ranges,
    pegs: def.pegs ?? [],
    gates,
    movers,
    holds,
    free,
    markers,
    water,
    pads,
    islands: def.islands ?? [],
    fans,
    marks: def.marks ?? {},
    warnings: def.warnings ?? [],
    collider,
    painted,
    finish: def.finish,
    line: def.line ?? null,
    stand: def.stand ?? null,
    killY: def.killY,
    spawn: def.spawn,
    length: Math.max(...samples.map((s) => s.remaining)),
    near,
  };
}

/** How far past the finish line a point is, measured level; negative before it. */
export const pastLine = (p: V3, l: FinishLine): number => (p[0] - l.pos[0]) * l.dir[0] + (p[2] - l.pos[2]) * l.dir[2];

export const inBox = (p: V3, b: Box): boolean =>
  p[0] >= b.min[0] && p[0] <= b.max[0] && p[1] >= b.min[1] && p[1] <= b.max[1] && p[2] >= b.min[2] && p[2] <= b.max[2];

/** Straight run of n+1 points. */
export function line(a: V3, b: V3, n = 8): V3[] {
  const out: V3[] = [];
  for (let i = 0; i <= n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, a[2] + ((b[2] - a[2]) * i) / n]);
  return out;
}

/** Arc in the XZ plane about a centre, angles in radians from +X towards +Z, height easing y0 to y1. */
export function arc(cx: number, cz: number, radius: number, a0: number, a1: number, y0: number, y1: number, n = 24): V3[] {
  const out: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = a0 + (a1 - a0) * t;
    out.push([cx + Math.cos(a) * radius, y0 + (y1 - y0) * t, cz + Math.sin(a) * radius]);
  }
  return out;
}

/** Join path pieces, dropping the duplicated point where one ends and the next begins. */
export function joined(...parts: V3[][]): V3[] {
  const out: V3[] = [];
  for (const part of parts) {
    for (let i = 0; i < part.length; i++) {
      if (out.length > 0 && i === 0 && dist(out[out.length - 1], part[0]) < 1e-6) continue;
      out.push(part[i]);
    }
  }
  return out;
}
