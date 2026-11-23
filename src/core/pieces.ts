import { Course } from './course.ts';
import { blendStops, sweep, wideProfile, type Mesh, type WideShape } from './mesh.ts';
import { buildTrack, type Box, type GateDef, type Peg, type Spawn, type Track } from './track.ts';
import { TUNING } from './tuning.ts';
import { add, norm, scale, type V3 } from './vec.ts';

/**
 * The piece library. A course is a list of pieces; each piece lays its stretch of centre line and
 * adds whatever stands on it (walls, pegs, dividers, a gate). The pieces share one floor, so the
 * whole course is still a single seamless sweep.
 *
 * Offsets inside a piece ("3 units in") are distances along the track, like the marks.
 */
export type Piece = (layout: Layout) => void;

/** Something standing on the floor at one distance: where it is across the track and how wide. */
type Obstacle = [across: number, halfWidth: number];

/** The course under construction: the pen, and everything the pieces so far have added. */
export class Layout {
  readonly c: Course;
  /** Floor half-width at the pen. A piece that does not set a width keeps this one. */
  half = 0;
  spawn: Spawn | null = null;
  finish: Box | null = null;
  readonly widths: [number, { half: number }][] = [];
  /** Each rule may change the walls at a distance. Applied in the order the pieces were laid. */
  readonly walls: ((d: number, w: Required<WideShape>) => void)[] = [];
  readonly pegs: Peg[] = [];
  readonly extra: Mesh[] = [];
  readonly gates: GateDef[] = [];
  readonly warnings: string[] = [];
  /** Rows of obstacles, kept so the gaps between them can be checked against the wedge rule. */
  private readonly rows: { d: number; obstacles: Obstacle[] }[] = [];

  constructor(start: V3) {
    this.c = new Course(start);
  }

  /** Mark the start of a piece. A name used twice gets a number, so marks stay distinct. */
  begin(name: string): number {
    let mark = name;
    for (let n = 2; mark in this.c.marks; n++) mark = `${name}${n}`;
    this.c.mark(mark);
    return this.c.distance;
  }

  /** Change the floor's half-width, blended over the next `ease` units of track. */
  widen(half: number | undefined, ease = 3): void {
    if (half === undefined || half === this.half) return;
    this.widths.push([this.c.distance, { half: this.half }], [this.c.distance + ease, { half }]);
    this.half = half;
  }

  /** Stand a peg on the floor at a distance along the course, offset across it. */
  peg(d: number, across: number): void {
    const f = this.c.at(d);
    const lift = TUNING.pegHalfHeight - 0.05;
    this.pegs.push({ pos: add(add(f.pos, scale(f.side, across)), [0, lift, 0]), radius: TUNING.pegRadius, halfHeight: TUNING.pegHalfHeight });
  }

  /** Stand a row of pegs across the floor. `beside` is anything else in that row, such as dividers. */
  pegRow(d: number, across: number[], beside: Obstacle[] = []): void {
    for (const a of across) this.peg(d, a);
    this.rows.push({ d, obstacles: [...across.map((a): Obstacle => [a, TUNING.pegRadius]), ...beside] });
  }

  /** A low ridge along the floor between two distances, at a fixed offset across it. */
  divider(from: number, to: number, across: number): void {
    const path: V3[] = [];
    for (let d = from; d <= to; d += 0.5) {
      const f = this.c.at(d);
      path.push(add(f.pos, scale(f.side, across)));
    }
    const w = TUNING.dividerHalfWidth;
    this.extra.push(
      sweep(path, (s) => {
        const height = TUNING.dividerHeight * Math.min(1, s * 8, (1 - s) * 8);
        return [
          [-w, 0],
          [0, height],
          [w, 0],
        ];
      }),
    );
  }

  build(name: string): Track {
    const c = this.c;
    if (!this.spawn || !this.finish) throw new Error('A course starts with startPad and ends with finishLine');
    c.mark('end');
    const total = c.distance;
    const half = blendStops<{ half: number }>([...this.widths, [total, { half: this.half }]]);
    const halfAt = (d: number): number => half(d).half;
    const profile = wideProfile(total, (d) => {
      const w = { half: halfAt(d), wallL: TUNING.wallHeight, wallR: TUNING.wallHeight, reachL: 0, reachR: 0 };
      for (const rule of this.walls) rule(d, w);
      return w;
    });
    this.check(halfAt, total);
    let lowest = Infinity;
    for (const p of c.points) lowest = Math.min(lowest, p[1]);
    return buildTrack({
      name,
      segments: [
        {
          id: 'course',
          path: c.points,
          next: [],
          profile,
          halfAt,
          sweep: { bank: c.bank(TUNING.curveBank, TUNING.curveBankEase, TUNING.curveBankMinRadius) },
        },
      ],
      extra: this.extra,
      pegs: this.pegs,
      gates: this.gates,
      marks: c.marks,
      warnings: this.warnings,
      finish: this.finish,
      killY: lowest - 3,
      spawn: this.spawn,
    });
  }

  /** The two width rules every course is held to. See docs/spikes/RESULTS.md for what broke. */
  private check(halfAt: (d: number) => number, total: number): void {
    const marble = TUNING.marbleRadius * 2;
    const least = TUNING.minWidthMarbles * marble - 1e-6;
    for (let d = 0; d <= total; d += 0.5) {
      if (halfAt(d) * 2 < least) {
        this.warnings.push(`Floor is ${((halfAt(d) * 2) / marble).toFixed(1)} marbles wide at ${d.toFixed(1)}; the least is ${TUNING.minWidthMarbles}`);
        break;
      }
    }
    const [tight, loose] = TUNING.wedgeGapMarbles;
    for (const row of this.rows) {
      const h = halfAt(row.d);
      const sorted = row.obstacles.slice().sort((a, b) => a[0] - b[0]);
      let edge = -h;
      const gaps = sorted.map(([across, w]) => {
        const gap = across - w - edge;
        edge = across + w;
        return gap;
      });
      gaps.push(h - edge);
      for (const gap of gaps) {
        if (gap > tight * marble + 1e-6 && gap < loose * marble - 1e-6) {
          this.warnings.push(`A gap ${(gap / marble).toFixed(2)} marbles wide at ${row.d.toFixed(1)}; gaps between ${tight} and ${loose} marbles wedge`);
        }
      }
    }
  }
}

/** Build a course from its pieces. `start` is the top of the start pad, on the floor. */
export function buildCourse(name: string, start: V3, pieces: Piece[]): Track {
  const layout = new Layout(start);
  for (const piece of pieces) piece(layout);
  return layout.build(name);
}

interface Run {
  /** Length along the ground. */
  run: number;
  /** Height lost over the piece. */
  drop: number;
  /** Floor half-width, reached `ease` units into the piece. Left out, the width carries on. */
  half?: number;
  ease?: number;
}

/**
 * Start: a walled pad that holds the whole field as a heap. A heap, not a long grid, because a
 * long grid finishes in the order it started.
 */
export const startPad =
  (o: Run & { half: number; wall: number; columns: number; layers: number; spacing?: number; lift?: number }): Piece =>
  (l) => {
    const from = l.begin('pad');
    l.half = o.half;
    l.widths.push([from, { half: o.half }]);
    l.c.straight(o.run, o.drop);
    const to = l.c.distance;
    // Walls taller than the heap, carried a little way into the next piece.
    l.walls.push((d, w) => {
      if (d < to + 2) w.wallL = w.wallR = o.wall;
    });
    // A wall across the uphill end, or the back rows roll off it.
    const s0 = l.c.at(from);
    const reach = o.half + 0.2;
    const corner = (across: number, up: number): V3 => add(add(s0.pos, scale(s0.side, across)), [0, up, -0.02]);
    l.extra.push({
      positions: [...corner(-reach, -0.2), ...corner(reach, -0.2), ...corner(reach, o.wall + 0.7), ...corner(-reach, o.wall + 0.7)],
      indices: [0, 1, 2, 0, 2, 3],
    });
    const front = l.c.at(from + o.run - 0.6);
    l.spawn = {
      origin: front.pos,
      back: scale(front.dir, -1),
      across: front.side,
      columns: o.columns,
      layers: o.layers,
      spacing: o.spacing ?? 0.45,
      lift: o.lift ?? 0.3,
    };
  };

/** Spread: a plain straight. The fast get ahead. */
export const ramp =
  (o: Run & { name?: string }): Piece =>
  (l) => {
    l.begin(o.name ?? 'ramp');
    l.widen(o.half, o.ease);
    l.c.straight(o.run, o.drop);
  };

/** A straight that narrows the field to the least width a race track may have. */
export const squeeze = (o: Run): Piece => ramp({ ...o, name: 'squeeze' });

interface Turn {
  /** Positive turns towards +side. */
  degrees: number;
  radius: number;
  drop: number;
  half?: number;
  ease?: number;
}

const turnPiece =
  (name: string, o: Turn, tallOutside: boolean): Piece =>
  (l) => {
    const from = l.begin(name);
    l.widen(o.half, o.ease);
    l.c.turn(o.degrees, o.radius, o.drop);
    const to = l.c.distance;
    if (!tallOutside) return;
    // The outside wall of a fast curve is taller. A turn towards +side has its outside on the left.
    l.walls.push((d, w) => {
      if (d <= from - 1 || d >= to + 1) return;
      if (o.degrees > 0) w.wallL = TUNING.outsideWallHeight;
      else w.wallR = TUNING.outsideWallHeight;
    });
  };

/** Spread: a wide banked curve. Banked when its radius is at least TUNING.curveBankMinRadius. */
export const sweeper = (o: Turn): Piece => turnPiece('sweeper', o, true);
/** Feature: a sweeper that goes all the way round, or more. */
export const helix = (o: Turn): Piece => turnPiece('helix', o, true);
/** A tight flat turn that doubles the track back beside itself. */
export const hairpin = (o: Turn): Piece => turnPiece('hairpin', o, false);

/**
 * Mixer: staggered rows of pegs across the floor. `rows` are the offsets across the track, used
 * in turn; `first` is how far in the first row stands.
 */
export const pegField =
  (o: Run & { first: number; rowGap: number; count: number; rows: number[][]; name?: string }): Piece =>
  (l) => {
    const from = l.begin(o.name ?? 'pegs');
    l.widen(o.half, o.ease);
    l.c.straight(o.run, o.drop);
    for (let row = 0; row < o.count; row++) l.pegRow(from + o.first + row * o.rowGap, o.rows[row % o.rows.length]);
  };

/**
 * Spread: low dividers split the floor into lanes without taking any width away. `pegs` puts a
 * line of single pegs down the floor, alternating between the offsets in `across`.
 */
export const lanes =
  (o: Run & { dividers: number[]; inset?: number; pegs?: { first: number; gap: number; count: number; across: number[] } }): Piece =>
  (l) => {
    const from = l.begin('lanes');
    l.widen(o.half, o.ease);
    l.c.straight(o.run, o.drop);
    const inset = o.inset ?? 1.5;
    for (const across of o.dividers) l.divider(from + inset, from + (o.run - inset), across);
    const ridges = o.dividers.map((across): Obstacle => [across, TUNING.dividerHalfWidth]);
    if (o.pegs) for (let i = 0; i < o.pegs.count; i++) l.pegRow(from + o.pegs.first + i * o.pegs.gap, [o.pegs.across[i % o.pegs.across.length]], ridges);
  };

/**
 * Regroup: a bar across the track, `back` units before the pen. It holds the leaders until most
 * of the field has caught up, then lifts for good. Marbles within `holdBack` count as waiting.
 */
export const regroupGate =
  (o: { holdBack: number; back?: number; share?: number; maxWait?: number }): Piece =>
  (l) => {
    l.gates.push({
      segment: 'course',
      distance: l.c.distance - (o.back ?? 0.5),
      holdBack: o.holdBack,
      share: o.share ?? TUNING.gateShare,
      maxWait: o.maxWait ?? TUNING.gateMaxWait,
    });
  };

/**
 * Mixer: a flight of steps. Each step is a nearly level tread and a short steep riser. With
 * `exitHalf`, the floor narrows to it from `taperFrom` units in to the foot of the steps.
 */
export const cascade =
  (o: { steps: number; tread: number; treadDrop: number; riser: number; riserDrop: number; exitHalf?: number; taperFrom?: number }): Piece =>
  (l) => {
    const from = l.begin('cascade');
    for (let i = 0; i < o.steps; i++) l.c.straight(o.tread, o.treadDrop).straight(o.riser, o.riserDrop);
    if (o.exitHalf === undefined) return;
    l.widths.push([from + (o.taperFrom ?? 0), { half: l.half }], [l.c.distance, { half: o.exitHalf }]);
    l.half = o.exitHalf;
  };

/**
 * Risk: two decks joined by a hairpin, the second running back under the side of the first. The
 * upper deck's wall on that side is low (`wall` high); a marble that goes over it lands on the
 * lower deck, further on. The lower deck's wall on that side reaches up to the deck above so
 * nothing falls between them. The low wall runs between `open[0]` and `open[1]` along each deck.
 */
export const balcony =
  (o: { run: number; drop: number; degrees: number; radius: number; turnDrop: number; wall?: number; open?: [number, number] }): Piece =>
  (l) => {
    const c = l.c;
    const deckA = l.begin('deckA');
    c.straight(o.run, o.drop);
    const turn = l.begin('hairpin');
    c.turn(o.degrees, o.radius, o.turnDrop);
    const deckB = l.begin('deckB');
    c.straight(o.run, o.drop);
    const end = c.distance;

    const wall = o.wall ?? TUNING.balconyWall;
    const [open, shut] = o.open ?? [2, o.run - 2];
    const low = (from: number): ((d: number) => number) => {
      const k = blendStops<{ k: number }>([
        [from + open, { k: 0 }],
        [from + open + 1, { k: 1 }],
        [from + shut - 1, { k: 1 }],
        [from + shut, { k: 0 }],
      ]);
      return (d) => k(d).k;
    };
    const lowA = low(deckA);
    const lowB = low(deckB);
    // The upper deck runs back along the same line, so the point above a place on the lower deck
    // is as far from the hairpin on the other side.
    const dropToB = (d: number): number => c.at(turn - (d - deckB) * ((turn - deckA) / (end - deckB))).pos[1] - c.at(d).pos[1];
    // The space between the two floors, which the lower deck's wall leans across.
    const gap = Math.round((2 * o.radius - 2 * l.half) * 1000) / 1000;
    if (gap < 0) l.warnings.push(`Balcony decks overlap by ${-gap}: the hairpin radius is less than the floor's half-width`);
    const base = TUNING.wallHeight;
    l.walls.push((d, w) => {
      const a = lowA(d);
      const b = lowB(d);
      if (a <= 0 && b <= 0) return;
      const height = a > 0 ? base + (wall - base) * a : base + (dropToB(d) + wall - base) * b;
      // A hairpin towards +side puts the lower deck on the right of the upper one, and the upper
      // on the right of the lower.
      if (o.degrees > 0) {
        w.wallR = height;
        if (b > 0) w.reachR = gap * b;
      } else {
        w.wallL = height;
        if (b > 0) w.reachL = gap * b;
      }
    });
  };

/** Finale: the run to the line. The finish is a box across the floor just before the end. */
export const finishLine =
  (o: Run): Piece =>
  (l) => {
    l.begin('home');
    l.widen(o.half, o.ease);
    l.c.straight(o.run, o.drop);
    const f = l.c.at(l.c.distance - 0.8);
    const dir = norm([f.dir[0], 0, f.dir[2]]);
    const across = l.half + 0.3;
    const min: V3 = [Infinity, f.pos[1] - 0.6, Infinity];
    const max: V3 = [-Infinity, f.pos[1] + 1.6, -Infinity];
    for (const along of [-0.8, 2]) {
      for (const side of [-across, across]) {
        const p = add(add(f.pos, scale(dir, along)), scale(f.side, side));
        min[0] = Math.min(min[0], p[0]);
        min[2] = Math.min(min[2], p[2]);
        max[0] = Math.max(max[0], p[0]);
        max[2] = Math.max(max[2], p[2]);
      }
    }
    l.finish = { min, max };
  };
