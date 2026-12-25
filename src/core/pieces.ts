import { Course } from './course.ts';
import { blendStops, dishedProfile, sweep, wideProfile, type Mesh, type WideShape } from './mesh.ts';
import {
  buildTrack,
  type Box,
  type FanDef,
  type FinishLine,
  type GateDef,
  type HoldDef,
  type Island,
  islandHalf,
  type MoverDef,
  type PadDef,
  type PadKind,
  type Peg,
  type Spawn,
  type Stand,
  type Track,
  type WaterDef,
} from './track.ts';
import { standRows } from './stands.ts';
import { TUNING } from './tuning.ts';
import { add, cross, norm, quatAxis, quatBasis, quatMul, scale, sub, type V3 } from './vec.ts';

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
  line: FinishLine | null = null;
  stand: Stand | null = null;
  readonly widths: [number, { half: number }][] = [];
  /** Each rule may change the walls at a distance. Applied in the order the pieces were laid. */
  readonly walls: ((d: number, w: Required<WideShape>) => void)[] = [];
  /** Rules applied after every one of `walls`: an opening cut through whatever walls stand round it (a balcony's `over`). */
  readonly cuts: ((d: number, w: Required<WideShape>) => void)[] = [];
  readonly pegs: Peg[] = [];
  readonly islands: Island[] = [];
  /** Collision drawn by its own renderer: the islands. */
  readonly solids: Mesh[] = [];
  readonly extra: Mesh[] = [];
  readonly gates: GateDef[] = [];
  readonly movers: MoverDef[] = [];
  readonly holds: HoldDef[] = [];
  /** Distances along the course where armed cards fire. */
  readonly markers: number[] = [];
  readonly water: WaterDef[] = [];
  readonly pads: PadDef[] = [];
  readonly fans: FanDef[] = [];
  /** Stretches of the course with no floor of their own: something else stands in for it. */
  readonly gaps: [number, number][] = [];
  /** Each may set the floor's roll at a distance, in radians, or pass by returning null. The last to answer wins. */
  readonly banks: ((d: number) => number | null)[] = [];
  /** Stretches where a slow marble is pushed along: from, to, and the least speed it is brought to. */
  readonly assists: [number, number, number][] = [];
  readonly warnings: string[] = [];
  /** Whether any stretch of the floor is dished. One that is changes how the whole floor is meshed. */
  private dished = false;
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
    this.row(d, [...across.map((a): Obstacle => [a, TUNING.pegRadius]), ...beside]);
  }

  /** Record what stands across the floor at a distance, so the gaps are checked against the wedge rule. */
  row(d: number, obstacles: Obstacle[]): void {
    this.rows.push({ d, obstacles });
  }

  /** The floor's own axes at a distance: where it is, across it, out of it, and along it. */
  frame(d: number): { pos: V3; side: V3; nrm: V3; dir: V3 } {
    const f = this.c.at(d);
    return { pos: f.pos, side: f.side, nrm: norm(cross(f.dir, f.side)), dir: f.dir };
  }

  /** Taller walls over a stretch where marbles pile up or get knocked about. */
  tallWalls(from: number, to: number, height: number): void {
    this.walls.push((d, w) => {
      if (d <= from || d >= to) return;
      w.wallL = Math.max(w.wallL, height);
      w.wallR = Math.max(w.wallR, height);
    });
  }

  /**
   * Dish the floor over a stretch: its edges `rise` above its middle, eased in and out at the
   * ends. Marbles settle to the middle on a straight and ride up the outside in a bend.
   */
  dish(from: number, to: number, rise: number): void {
    this.dished = true;
    const ease = TUNING.dishEase;
    this.walls.push((d, w) => {
      const k = Math.min(1, (d - from) / ease, (to - d) / ease);
      if (k > 0) w.dish = Math.max(w.dish, rise * k * k * (3 - 2 * k));
    });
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

  /**
   * An island standing in the floor from `from` to `to`, its middle `across` the floor and `half`
   * wide at its widest, pointed at both ends (`islandHalf`): solid, standing out of any water, and
   * checked against the wedge rule as a row every unit. On a river the water parts round it.
   */
  island(from: number, to: number, across: number, half: number): void {
    const I = TUNING.island;
    const isle: Island = { from, to, across, half };
    const path: V3[] = [];
    for (let d = from; d <= to + 1e-6; d += 0.25) {
      const f = this.c.at(d);
      path.push(add(f.pos, scale(f.side, across)));
    }
    this.solids.push(
      sweep(path, (s) => {
        const w = islandHalf(isle, from + s * (to - from));
        const h = I.height * Math.min(1, w / Math.max(1e-6, half) * I.rise);
        return [
          [-w, -0.05],
          [-w * I.shoulder, h],
          [w * I.shoulder, h],
          [w, -0.05],
        ];
      }),
    );
    for (let d = Math.ceil(from) + 1; d < to; d += 1) this.row(d, [[across, islandHalf(isle, d)]]);
    this.islands.push(isle);
  }

  build(name: string): Track {
    const c = this.c;
    if (!this.spawn || !this.finish) throw new Error('A course starts with startPad and ends with finishLine');
    c.mark('end');
    const total = c.distance;
    const half = blendStops<{ half: number }>([...this.widths, [total, { half: this.half }]]);
    const halfAt = (d: number): number => half(d).half;
    const shape = (d: number): Required<WideShape> => {
      const w = { half: halfAt(d), wallL: TUNING.wallHeight, wallR: TUNING.wallHeight, reachL: 0, reachR: 0, dish: 0 };
      for (const rule of this.walls) rule(d, w);
      for (const rule of this.cuts) rule(d, w);
      return w;
    };
    // A course with no dished floor keeps the six-point section it has always had.
    const profile = this.dished ? dishedProfile(total, shape, TUNING.dishSegments) : wideProfile(total, shape);
    this.check(halfAt, total);
    this.checkStand(total);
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
          dishAt: this.dished ? (d) => shape(d).dish : undefined,
          assist: this.assists.length > 0 ? (d) => this.assists.reduce((most, [from, to, speed]) => (d >= from && d <= to ? Math.max(most, speed) : most), 0) : undefined,
          // Finer rings inside a loop, and for a unit either side so the floor bends into it smoothly.
          meshSpacing: c.ups.length > 0 ? (d) => (c.ups.some((u) => d > u.from - 1 && d < u.to + 1) ? TUNING.loopMeshSpacing : TUNING.meshSpacing) : undefined,
          sweep: {
            bank: this.bank(c.bank(TUNING.curveBank, TUNING.curveBankEase, TUNING.curveBankMinRadius)),
            skip: this.gaps.length > 0 ? (d) => this.gaps.some(([from, to]) => d > from && d < to) : undefined,
            up: c.ups.length > 0 ? (d) => c.upAt(d) : undefined,
            byDistance: c.ups.length > 0,
          },
        },
      ],
      extra: this.extra,
      islands: this.islands,
      solids: this.solids,
      pegs: this.pegs,
      gates: this.gates,
      movers: this.movers,
      holds: this.holds,
      markers: this.markers.map((distance) => ({ segment: 'course', distance })),
      water: this.water,
      pads: this.pads,
      fans: this.fans,
      marks: c.marks,
      warnings: this.warnings,
      finish: this.finish,
      line: this.line ?? undefined,
      stand: this.stand ?? undefined,
      killY: lowest - 3,
      spawn: this.spawn,
    });
  }

  /** The stands go behind the end of the track. Say so if the course itself runs through them. */
  private checkStand(total: number): void {
    const stand = this.stand;
    if (!stand) return;
    const wide = (TUNING.standColumns * TUNING.standPitch) / 2;
    const rows = standRows(300);
    for (let d = 0; d < total - 4; d += 1) {
      const p = this.c.at(d).pos;
      const rel: V3 = [p[0] - stand.origin[0], p[1] - stand.origin[1], p[2] - stand.origin[2]];
      const a = rel[0] * stand.across[0] + rel[2] * stand.across[2];
      const b = rel[0] * stand.back[0] + rel[2] * stand.back[2];
      if (Math.abs(a) < wide + 2.5 && b > -1 && b < rows * TUNING.standDepth + 1 && rel[1] > -1.5 && rel[1] < rows * TUNING.standRise + 1.5) {
        this.warnings.push(`the stands behind the finish are in the way of the course ${d.toFixed(0)} units in`);
        return;
      }
    }
  }

  /** The curves' own banking, unless a piece has set the roll here itself. */
  private bank(curves: (d: number) => number): (d: number) => number {
    return (d) => {
      let roll: number | null = null;
      for (const rule of this.banks) roll = rule(d) ?? roll;
      return roll ?? curves(d);
    };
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
          this.warnings.push(`A gap ${(gap / marble).toFixed(2)} marbles wide at ${row.d.toFixed(1)}; gaps between ${tight} and ${loose} marbles wedge or pocket`);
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
  /**
   * An island down the middle of the turn, so the river forks round it (`island`): `across` the
   * floor, `half` wide at its widest, standing `inset` in from each end of the turn.
   */
  island?: { across: number; half: number; inset: number };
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
    // Tighter than the floor is wide, the inside edge of the floor folds back through itself.
    if (o.radius < l.half) l.warnings.push(`A ${name} of radius ${o.radius} is tighter than the floor's half-width, ${l.half}: its inside edge folds over`);
    l.c.turn(o.degrees, o.radius, o.drop);
    const to = l.c.distance;
    if (o.island) l.island(from + o.island.inset, to - o.island.inset, o.island.across, o.island.half);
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
 * Wide water: the floor opens to `half` and islands stand in it, each `at` units in, `length`
 * long, its middle `across` the floor and `half` wide at its widest (`island`). On a river the
 * water parts round each and runs fastest down the widest way past it.
 */
export const braid =
  (o: Run & { name?: string; islands: readonly { at: number; length: number; across: number; half: number }[] }): Piece =>
  (l) => {
    const from = l.begin(o.name ?? 'braid');
    l.widen(o.half, o.ease);
    l.c.straight(o.run, o.drop);
    for (const i of o.islands) l.island(from + i.at, from + i.at + i.length, i.across, i.half);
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
 * With `over`, the low wall is cut through whatever walls stand round the balcony, such as the
 * banks of the water it runs in, which would otherwise be laid over it; and it rises to those
 * walls at its ends, not to the usual height.
 */
export const balcony =
  (o: { run: number; drop: number; degrees: number; radius: number; turnDrop: number; wall?: number; open?: [number, number]; turnWall?: number; over?: boolean }): Piece =>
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
    const usual = TUNING.wallHeight;
    // `turnWall`: the wall round the outside of the hairpin, where it is taller than the usual. A
    // marble running free comes down the upper deck at ten units a second, where a crowd queues,
    // and goes up the usual wall and over it. A turn towards +side has its outside on the left.
    if (o.turnWall !== undefined) {
      const tall = o.turnWall;
      l.walls.push((d, w) => {
        if (d <= turn - 1 || d >= deckB + 1) return;
        if (o.degrees > 0) w.wallL = tall;
        else w.wallR = tall;
      });
    }
    (o.over ? l.cuts : l.walls).push((d, w) => {
      const a = lowA(d);
      const b = lowB(d);
      if (a <= 0 && b <= 0) return;
      const base = o.over ? (o.degrees > 0 ? w.wallR : w.wallL) : usual;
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

/**
 * Mixer: crosses turning flat on the floor. `rows` says how far in each row stands and where its
 * spinners are across the track. Neighbours turn opposite ways. The gap from an arm's tip to a
 * wall, or to the next spinner's tip, is held to the wedge rule like any other gap.
 */
export const spinners =
  (o: Run & { rows: { at: number; across: number[] }[]; arm?: number; period?: number; name?: string }): Piece =>
  (l) => {
    const from = l.begin(o.name ?? 'spinners');
    l.widen(o.half, o.ease);
    l.c.straight(o.run, o.drop);
    const arm = o.arm ?? TUNING.spinnerArm;
    const hh = TUNING.spinnerHalfHeight;
    const w = TUNING.spinnerHalfWidth;
    let n = 0;
    for (const row of o.rows) {
      const f = l.frame(from + row.at);
      const flat = quatBasis(f.side, f.nrm, f.dir);
      for (const across of row.across) {
        const pos = add(add(f.pos, scale(f.side, across)), scale(f.nrm, hh + TUNING.moverClearance));
        const rate = ((n++ % 2 === 0 ? 1 : -1) * 2 * Math.PI) / (o.period ?? TUNING.spinnerPeriod);
        l.movers.push({
          kind: 'spinner',
          parts: [
            { shape: 'box', size: [arm, hh, w], pos: [0, 0, 0] },
            { shape: 'box', size: [w, hh, arm], pos: [0, 0, 0] },
            { shape: 'cylinder', size: [0.16, hh + 0.08], pos: [0, 0.08, 0] },
          ],
          pose: (t) => ({ pos, rot: quatMul(flat, quatAxis([0, 1, 0], rate * t)) }),
        });
      }
      l.row(
        from + row.at,
        row.across.map((across): Obstacle => [across, arm]),
      );
    }
  };

/**
 * Mixer: balls on arms swinging across the track, `at` units in, each a part-swing behind the
 * last. At the middle of its swing a ball just clears the floor; at the ends it is above the
 * marbles, so it never closes one against a wall. The walls are tall to keep what it knocks.
 */
export const pendulums =
  (o: Run & { at: number[]; swing?: number; period?: number; name?: string }): Piece =>
  (l) => {
    const from = l.begin(o.name ?? 'pendulums');
    l.widen(o.half, o.ease);
    l.c.straight(o.run, o.drop);
    l.tallWalls(from, l.c.distance, TUNING.outsideWallHeight);
    const bob = TUNING.pendulumBob;
    const height = TUNING.pendulumHeight;
    const arm = height - bob - TUNING.moverClearance;
    const swing = ((o.swing ?? TUNING.pendulumSwing) * Math.PI) / 180;
    const rate = (2 * Math.PI) / (o.period ?? TUNING.pendulumPeriod);
    o.at.forEach((at, i) => {
      const f = l.c.at(from + at);
      // It hangs straight down whatever the slope of the floor.
      const hang = quatBasis(f.side, [0, 1, 0], norm([f.dir[0], 0, f.dir[2]]));
      const pivot = add(f.pos, [0, height, 0]);
      const phase = (i * 2 * Math.PI) / o.at.length;
      l.movers.push({
        kind: 'pendulum',
        parts: [
          { shape: 'ball', size: [bob], pos: [0, -arm, 0] },
          { shape: 'box', size: [0.035, arm / 2, 0.035], pos: [0, -arm / 2, 0], ghost: true },
        ],
        pose: (t) => ({ pos: pivot, rot: quatMul(hang, quatAxis([0, 0, 1], swing * Math.sin(rate * t + phase))) }),
      });
    });
  };

/**
 * Feature: a ramp the field cannot climb on its own, and paddles that push it up in batches. The
 * paddles rise out of the floor `lead` units before the foot, follow the floor up the ramp and
 * onto a level landing, and sink back into it there. A field that arrives faster than the
 * paddles carry queues at the foot, so that stretch (`holdBack` units of it) has tall walls and
 * no stall timer. It gives height back, which is what lets a course be longer than its drop.
 */
export const lift =
  (o: { run: number; climb: number; landing: number; lead?: number; holdBack?: number; spacing?: number; speed?: number }): Piece =>
  (l) => {
    const c = l.c;
    const foot = l.begin('lift');
    c.straight(o.run, -o.climb);
    c.straight(o.landing, 0);
    const end = c.distance;
    const back = foot - (o.holdBack ?? 6);
    l.tallWalls(back, end, TUNING.liftWall);
    l.holds.push({ segment: 'course', from: back, to: end });

    const first = foot - (o.lead ?? 1);
    const travel = end - 0.2 - first;
    const count = Math.max(1, Math.round(travel / (o.spacing ?? TUNING.liftSpacing)));
    const speed = o.speed ?? TUNING.liftSpeed;
    const hh = TUNING.paddleHalfHeight;
    const half = l.half - TUNING.paddleSideGap;
    // Out of sight under the floor, and standing on it with its foot just below the surface.
    const hidden = -hh - 0.1;
    const standing = hh - TUNING.moverClearance;
    for (let i = 0; i < count; i++) {
      l.movers.push({
        kind: 'paddle',
        parts: [{ shape: 'box', size: [half, hh, TUNING.paddleHalfThickness], pos: [0, 0, 0] }],
        pose: (t) => {
          const s = (speed * t + (i * travel) / count) % travel;
          const d = first + s;
          // Lean with the floor, eased over the corners at the foot and the top of the ramp.
          const dir = norm(sub(c.at(d + 0.3).pos, c.at(d - 0.3).pos));
          const side = norm(cross([0, 1, 0], dir));
          const nrm = cross(dir, side);
          const up = Math.min(1, s / 0.5, (travel - s) / 0.5);
          return { pos: add(c.at(d).pos, scale(nrm, hidden + (standing - hidden) * up)), rot: quatBasis(side, nrm, dir) };
        },
      });
    }
  };

/**
 * Regroup: a tray hinged to the floor `at` units in. It sits nose-up, so marbles roll on and
 * collect against its lip. With `load` aboard, or `maxWait` seconds after the first, it tips
 * nose-down under the floor and the batch rolls off together; then it comes back up. While it is
 * down the track is open and marbles run straight over it.
 */
export const tippingBucket =
  (o: Run & { at: number; load: number; length?: number; maxWait?: number; holdBack?: number }): Piece =>
  (l) => {
    const from = l.begin('bucket');
    l.widen(o.half, o.ease);
    l.c.straight(o.run, o.drop);
    const hinge = from + o.at;
    const length = o.length ?? TUNING.bucketLength;
    const back = hinge - (o.holdBack ?? 4);
    l.tallWalls(back, hinge + length + 1, TUNING.outsideWallHeight);
    l.holds.push({ segment: 'course', from: back, to: hinge + length + 1 });

    const f = l.frame(hinge);
    const flat = quatBasis(f.side, f.nrm, f.dir);
    const half = l.half - TUNING.paddleSideGap;
    const lip = TUNING.bucketLip;
    // Turning about the hinge: a negative angle lifts the nose, a positive one drops it.
    const rest = (-TUNING.bucketRest * Math.PI) / 180;
    const sunk = (TUNING.bucketSink * Math.PI) / 180;
    const [down, open, up] = TUNING.bucketTiming;
    const cycle = down + open + up;
    const smooth = (x: number): number => x * x * (3 - 2 * x);
    l.movers.push({
      kind: 'bucket',
      parts: [
        // The tray's top is level with the floor at the hinge, so marbles roll on without a step.
        { shape: 'box', size: [half, 0.03, length / 2], pos: [0, -0.03, length / 2], carries: true },
        { shape: 'box', size: [half, lip / 2, 0.05], pos: [0, lip / 2, length - 0.05] },
      ],
      pose: (u) => {
        const k = u <= 0 || u >= cycle ? 0 : u < down ? smooth(u / down) : u < down + open ? 1 : 1 - smooth((u - down - open) / up);
        return { pos: f.pos, rot: quatMul(flat, quatAxis([1, 0, 0], rest + (sunk - rest) * k)) };
      },
      trigger: { segment: 'course', from: hinge, to: hinge + length, load: o.load, maxWait: o.maxWait ?? TUNING.bucketMaxWait, cycle },
    });
  };

/**
 * Water over whatever pieces are laid inside it: a film of `depth` running at `flow` along the
 * track, eased in and out over a unit at each end. `flume(...)` is the usual way in.
 */
export const wet =
  (o: { depth: number; flow: number; wall?: number; dish?: number }, ...pieces: Piece[]): Piece =>
  (l) => {
    const from = l.c.distance;
    for (const piece of pieces) piece(l);
    const to = l.c.distance;
    if (o.wall !== undefined) l.tallWalls(from, to, o.wall);
    // With a dish it is a slide. The depth is the water's in the middle; up the sides the floor comes out of it.
    if (o.dish) l.dish(from, to, o.dish);
    l.water.push({ segment: 'course', from, to, depth: (d) => o.depth * Math.min(1, d - from, to - d), flow: () => o.flow });
  };

/**
 * Feature: a channel of fast shallow water. Marbles ride the current, so a flume is quick even
 * where it is nearly level, and it carries a pack along without the pack having to push.
 */
export const flume = (o: Run & { depth?: number; flow?: number; name?: string }): Piece =>
  wet({ depth: o.depth ?? TUNING.flumeDepth, flow: o.flow ?? TUNING.flumeFlow }, ramp({ ...o, name: o.name ?? 'flume' }));

/**
 * Feature: a water slide. A dished channel with a current down its middle: marbles gather there
 * on a straight and swing up the outside in a bend. This is the straight; a bend, a helix or
 * anything else that lays track is a slide when it is given `wet` with a `dish`.
 */
export const slide = (o: Run & { depth?: number; flow?: number; dish?: number; wall?: number; name?: string }): Piece =>
  wet(
    { depth: o.depth ?? TUNING.slideDepth, flow: o.flow ?? TUNING.slideFlow, dish: o.dish ?? TUNING.slideDish, wall: o.wall ?? TUNING.outsideWallHeight },
    ramp({ run: o.run, drop: o.drop, half: o.half, ease: o.ease, name: o.name ?? 'slide' }),
  );

/**
 * Mixer and brake: deep, nearly still water. The floor dips under a level surface and comes back
 * up to a lip `drop` below where it began. Glass sinks and is rolled along the bottom and up the
 * far slope by the slow current; wood floats across. It is a place to queue, so it has tall
 * walls and no stall timer.
 */
export const splashPool =
  (o: { run: number; drop: number; depth?: number; flow?: number; inRun?: number; outRun?: number }): Piece =>
  (l) => {
    const c = l.c;
    const from = l.begin('pool');
    const depth = o.depth ?? TUNING.poolDepth;
    const inRun = o.inRun ?? 2;
    const outRun = o.outRun ?? 3;
    c.straight(inRun, o.drop + depth);
    c.straight(o.run - inRun - outRun, 0);
    c.straight(outRun, -depth);
    const to = c.distance;
    // Level with the far lip, plus a little so the lip itself is wet.
    const surface = c.at(to).pos[1] + 0.06;
    const flow = o.flow ?? TUNING.poolFlow;
    l.water.push({ segment: 'course', from, to, depth: (d) => surface - c.at(d).pos[1], flow: () => flow });
    // The water thins to nothing at the lip, and the last marbles out have nobody behind them to
    // push: a dozen a race stopped there for good. The current carries them over.
    l.assists.push([to - outRun - 0.5, to + 0.5, flow]);
    l.tallWalls(from - 2, to, TUNING.outsideWallHeight);
    l.holds.push({ segment: 'course', from: from - 4, to });
  };

/** A bowl's measurements: see the bowl numbers in tuning.ts. */
export interface BowlShape {
  /** Radius of the line the field enters on, and of the hole. */
  radius: number;
  hole: number;
  /** Rise per unit outwards. */
  slope: number;
  /** Turns of the way through it. */
  turns: number;
  wall: number;
  /** Its film of water, and the swirl's speed at the rim and at the hole. */
  depth: number;
  flow: readonly number[];
}

/**
 * Mixer: a wet cone. The track narrows, runs in along the rim and stops; the field circles on the
 * cone, pulled round by a film of water, and drops through the hole in the middle onto a wide
 * pan below, which carries on as the track. Nothing in a bowl is a skip: there is no one line
 * through it, so the whole of it is a place to be, with no stall timer.
 *
 * The centre line still runs through it, as a spiral from the rim to the hole. Nothing is built
 * along that stretch (the floor has a gap); it is there so a marble anywhere on the cone has a
 * place in the race and a direction for the water to push it.
 */
export const bowl =
  (o: { side?: 1 | -1; approach?: number; approachDrop?: number; panRun?: number; panDrop?: number; shape?: BowlShape } = {}): Piece =>
  (l) => {
    const c = l.c;
    const sign = o.side ?? 1;
    const shape = o.shape ?? { radius: TUNING.bowlRadius, hole: TUNING.bowlHole, slope: TUNING.bowlSlope, turns: TUNING.bowlTurns, wall: TUNING.bowlWall, depth: TUNING.bowlDepth, flow: TUNING.bowlFlow };
    const r0 = shape.radius;
    const hole = shape.hole;
    const slope = shape.slope;
    const w = TUNING.bowlEntryHalf;
    const outer = r0 + w + 0.2;
    const lean = Math.atan(slope);

    const from = l.begin('bowl');
    const approach = o.approach ?? 6;
    l.widen(w, approach - 1);
    c.straight(approach, o.approachDrop ?? 1.2);
    const entry = c.distance;
    const mouth = c.at(entry);
    const along = norm([mouth.dir[0], 0, mouth.dir[2]]);
    // The spiral ends inside the hole, so its last samples hang in the air over the pan.
    const r1 = 0.4;
    c.spiral(sign * 360 * shape.turns, r0, r1, slope * (r0 - r1));
    const centre = c.spiralCentre;
    const spiralEnd = c.distance;
    c.straight(1, 1.4);
    const panStart = l.begin('pan');
    const panHalf = TUNING.bowlPanHalf;
    c.straight(o.panRun ?? 6, o.panDrop ?? 0.9);
    const end = c.distance;

    // Progress across the cone: the spiral's turns are `pitch` apart, so each sample answers for
    // half of that to either side.
    const band = ((r0 - r1) / shape.turns) * 0.55;
    l.widths.push([entry, { half: w }], [entry + 0.5, { half: band }], [spiralEnd, { half: band }], [panStart, { half: panHalf }]);
    l.half = panHalf;

    l.tallWalls(from, entry, TUNING.outsideWallHeight);
    l.tallWalls(panStart - 0.01, end, TUNING.liftWall);
    // Where the track overlaps the cone its inner wall is left off: marbles may step down early.
    const overlap = Math.sqrt(Math.max(0, outer * outer - (r0 - w) * (r0 - w)));
    l.walls.push((d, shape) => {
      if (d > entry - overlap && d <= entry) {
        if (sign > 0) shape.wallR = 0;
        else shape.wallL = 0;
      }
    });
    // No floor from the mouth to just onto the pan: the cone and the plate below stand in for it.
    l.gaps.push([entry, panStart + 0.3]);
    // The floor leans to meet the cone over the last of the approach, and the spiral's samples
    // lie in the cone's own surface. Winding towards +side puts the centre, the low side, on +side,
    // and a positive roll lifts +side.
    l.banks.push((d) => {
      if (d < entry - 3 || d > panStart) return null;
      if (d <= entry) return (-sign * lean * (d - (entry - 3))) / 3;
      if (d <= spiralEnd) return -sign * lean;
      return (-sign * lean * (panStart - d)) / (panStart - spiralEnd);
    });

    // The cone, as rings about the centre. Height is set so the cone meets the track at the mouth.
    const y0 = mouth.pos[1] - 0.02;
    const height = (r: number): number => y0 - slope * (r0 - r);
    const rings = 12;
    const spokes = 56;
    const positions: number[] = [];
    const indices: number[] = [];
    // Left out where the track runs over the cone on its way in.
    const underTrack = (p: V3): boolean => {
      const rel: V3 = [p[0] - mouth.pos[0], 0, p[2] - mouth.pos[2]];
      const back = -(rel[0] * along[0] + rel[2] * along[2]);
      const across = rel[0] * mouth.side[0] + rel[2] * mouth.side[2];
      // The track's own floor stops up to half a unit short of the mouth, so the cone carries on under it.
      return back > 0.6 && Math.abs(across) <= w + 0.15;
    };
    const point = (r: number, k: number, lift = 0): V3 => {
      const a = (k / spokes) * Math.PI * 2;
      return [centre[0] + Math.cos(a) * r, height(r) + lift, centre[2] + Math.sin(a) * r];
    };
    const quad = (a: V3, b: V3, c2: V3, d: V3): void => {
      const mid: V3 = [(a[0] + b[0] + c2[0] + d[0]) / 4, 0, (a[2] + b[2] + c2[2] + d[2]) / 4];
      if (underTrack(mid)) return;
      const base = positions.length / 3;
      positions.push(...a, ...b, ...c2, ...d);
      // Wound so the face looks up, or inwards for the wall.
      indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    };
    for (let ring = 0; ring < rings; ring++) {
      const ra = hole + ((outer - hole) * ring) / rings;
      const rb = hole + ((outer - hole) * (ring + 1)) / rings;
      for (let k = 0; k < spokes; k++) quad(point(ra, k), point(ra, k + 1), point(rb, k), point(rb, k + 1));
    }
    for (let k = 0; k < spokes; k++) quad(point(outer, k), point(outer, k + 1), point(outer, k, shape.wall), point(outer, k + 1, shape.wall));
    l.extra.push({ positions, indices });

    // Under the hole: the pan's own slope carried back, with walls, so whatever falls behind the
    // start of the pan rolls forward onto it.
    const first = c.at(panStart + 0.3);
    const origin = add(first.pos, scale(first.dir, -0.3));
    const reach = hole + 2.4;
    const at = (back: number, across: number, lift = 0): V3 => add(add(add(origin, scale(first.dir, -back)), scale(first.side, across)), [0, lift, 0]);
    const tall = TUNING.liftWall;
    // It runs a unit on under the start of the pan, a hair below it, so there is no slot between them.
    const on = -1;
    const plate: V3[][] = [
      [at(reach, -panHalf, -0.01), at(on, -panHalf, -0.01), at(reach, panHalf, -0.01), at(on, panHalf, -0.01)],
      [at(reach, -panHalf), at(reach, panHalf), at(reach, -panHalf, tall), at(reach, panHalf, tall)],
      [at(on, -panHalf), at(reach, -panHalf), at(on, -panHalf, tall), at(reach, -panHalf, tall)],
      [at(reach, panHalf), at(on, panHalf), at(reach, panHalf, tall), at(on, panHalf, tall)],
    ];
    const pan: number[] = [];
    const panFaces: number[] = [];
    for (const [a, b, c2, d] of plate) {
      const base = pan.length / 3;
      pan.push(...a, ...b, ...c2, ...d);
      panFaces.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
    l.extra.push({ positions: pan, indices: panFaces });

    // The swirl slows towards the middle. At one speed all the way in, a marble settles into the
    // orbit where the cone's pull matches that speed: 16 a race circled just outside the hole for good.
    const [rim, middle] = shape.flow;
    l.water.push({
      segment: 'course',
      from: entry,
      to: spiralEnd,
      depth: () => shape.depth,
      flow: (d) => rim + ((middle - rim) * (d - entry)) / (spiralEnd - entry),
    });
    l.holds.push({ segment: 'course', from: from - 2, to: panStart + 2, free: true });
  };

/**
 * A pickup on the floor just laid: it starts `back` units before the pen, runs `length` along,
 * and lies between the two `across` offsets. A speed strip pushes, felt slows, a trampoline
 * throws upward once, and paint only changes a marble's colour.
 */
export const pickup =
  (kind: PadKind, o: { back: number; length: number; across: [number, number] }): Piece =>
  (l) => {
    const from = l.c.distance - o.back;
    l.pads.push({ kind, segment: 'course', from, to: from + o.length, across: o.across });
  };

/**
 * Fans beside the floor just laid, from `back` units before the pen for `length`. They do nothing
 * until the crowd turns them on; then they blow across the track, towards +side or -side.
 */
export const fans =
  (o: { back: number; length: number; towards: 1 | -1 }): Piece =>
  (l) => {
    const from = l.c.distance - o.back;
    l.fans.push({ segment: 'course', from, to: from + o.length, towards: o.towards });
  };

/**
 * Risk: a jump. A run-up that brings every marble to take-off speed, a level lip, a break in the
 * floor, and a landing lower down. A marble that does not make it falls off the course and goes
 * back to the checkpoint before the run-up, so it comes again at full speed.
 */
export const jump =
  (o: { run: number; drop: number; landing: number; landingDrop: number; gap?: number; fall?: number; speed?: number; half?: number; ease?: number }): Piece =>
  (l) => {
    const from = l.begin('runup');
    l.widen(o.half, o.ease);
    l.c.straight(o.run, o.drop);
    // A level lip, so the take-off is flat whatever the run-up's slope.
    l.c.straight(1, 0);
    const lip = l.c.distance;
    const gap = o.gap ?? TUNING.jumpGap;
    const fall = o.fall ?? TUNING.jumpFall;
    const speed = o.speed ?? TUNING.jumpSpeed;
    l.begin('jump');
    l.c.straight(gap, fall);
    const down = l.c.distance;
    l.begin('landing');
    l.c.straight(o.landing, o.landingDrop);
    l.gaps.push([lip, down]);
    // Assist through the gap too: it does nothing in the air, but no checkpoint may sit there.
    l.assists.push([from, down, speed]);
    l.tallWalls(from, l.c.distance, TUNING.jumpWall);
    // How far a marble at the least speed flies while it falls to the landing.
    const carry = speed * Math.sqrt((2 * fall) / -TUNING.gravity);
    if (carry < gap + 2 * TUNING.marbleRadius) l.warnings.push(`A jump of ${gap} is not cleared at ${speed}: a marble that slow carries ${carry.toFixed(2)}`);
    if (carry > gap + o.landing) l.warnings.push(`A jump's landing is ${o.landing} long and a marble at ${speed} carries ${carry.toFixed(2)} past the lip`);
  };

/** What a loop and a corkscrew share: turns about a level axis, with assist and taller walls. */
const orbitPiece =
  (name: string, o: { radius: number; advance: number; turns: number; side?: 1 | -1; drop?: number; speed?: number; lead?: number }): Piece =>
  (l) => {
    const from = l.begin(name);
    const pitch = Math.atan(o.advance / (2 * Math.PI * o.radius));
    // At the top the floor must push down on a marble: speed squared over the turn's radius, more than gravity.
    const least = Math.sqrt(-TUNING.gravity * o.radius) / Math.cos(pitch);
    const speed = o.speed ?? least * TUNING.loopMargin;
    l.c.orbit(o.radius, (o.side ?? 1) * o.advance, o.turns, o.drop ?? 0, (speed / least) ** 2);
    const to = l.c.distance;
    l.assists.push([from - (o.lead ?? TUNING.loopLead), to, speed]);
    l.tallWalls(from - 1, to + 1, TUNING.loopWall);
    // One turn on, the floor is `advance` along the axis. Measured across the floor that must clear its own width.
    const clear = o.advance * Math.cos(pitch) - 2 * l.half;
    if (clear < 0.4) l.warnings.push(`A ${name} moves ${o.advance} a turn, which leaves ${clear.toFixed(2)} between one turn of the floor and the next`);
  };

/** Feature: a vertical loop, the floor on the inside. It leaves beside where it came in. */
export const loop = (o: { radius?: number; advance?: number; side?: 1 | -1; drop?: number; speed?: number; lead?: number } = {}): Piece =>
  orbitPiece('loop', { ...o, radius: o.radius ?? TUNING.loopRadius, advance: o.advance ?? TUNING.loopAdvance, turns: 1 });

/**
 * Feature: a corkscrew, lying on its side: tighter than a loop and more than one turn. It is
 * wound gently. Stretched to 30 degrees a rolling marble will not follow it (a ball in a cylinder
 * swings back along the axis and ends against a wall) and what falls from the top lands beside
 * the floor, not on it: 10 to 18% of a field went off the course each pass.
 */
export const corkscrew = (o: { radius?: number; advance?: number; turns?: number; side?: 1 | -1; drop?: number; speed?: number; lead?: number } = {}): Piece =>
  orbitPiece('corkscrew', { ...o, radius: o.radius ?? TUNING.corkscrewRadius, advance: o.advance ?? TUNING.corkscrewAdvance, turns: o.turns ?? TUNING.corkscrewTurns });

/**
 * A card marker `ahead` units on from the pen. A card a viewer has armed fires when their marble
 * next rolls over one, so markers go where the effect can do something: the top of a straight,
 * the approach to a risky line, the run to the finish.
 */
export const cardMarker =
  (o: { ahead?: number } = {}): Piece =>
  (l) => {
    l.markers.push(l.c.distance + (o.ahead ?? 0));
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
    // The line is the back edge of that box. Its strip lies on the floor there.
    const g = l.frame(l.c.distance - 1.6);
    const side = norm([f.side[0], 0, f.side[2]]);
    const on = add(g.pos, scale(g.nrm, 0.012));
    l.line = {
      pos: [f.pos[0] - dir[0] * 0.8, g.pos[1], f.pos[2] - dir[2] * 0.8],
      dir,
      side,
      half: l.half,
      strip: [-0.06, 0.06].flatMap((along) => [-l.half, l.half].map((a) => add(add(on, scale(g.dir, along)), scale(g.side, a)))),
    };
    // The stands: rows across, behind the end of the track, rising away from it.
    const end = l.c.at(l.c.distance).pos;
    l.stand = { origin: add(add(end, scale(dir, TUNING.standGap)), [0, TUNING.marbleRadius, 0]), across: side, back: dir };
  };
