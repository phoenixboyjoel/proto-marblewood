import { add, cross, norm, scale, type V3 } from './vec.ts';

/**
 * Lays a track's centre line out like a pen on paper: go straight, turn, go straight. Keeps the
 * distance travelled so widths, walls, banking and obstacles can be placed by distance or by a
 * named mark instead of by hand-worked coordinates.
 */
export class Course {
  readonly points: V3[];
  /** Distance along the course at each named mark. */
  readonly marks: Record<string, number> = {};
  /** Every turn laid, for banking: where it starts and ends and which way it goes. */
  readonly turns: { from: number; to: number; sign: number; radius: number }[] = [];
  distance = 0;
  /** The centre the last spiral wound about. */
  spiralCentre: V3 = [0, 0, 0];

  private pos: V3;
  private dir: V3;

  constructor(start: V3, heading: V3 = [0, 0, 1]) {
    this.pos = start;
    this.dir = norm([heading[0], 0, heading[2]]);
    this.points = [start];
  }

  /** The direction that counts as +side here: positive lateral offsets and positive turns go this way. */
  get side(): V3 {
    return norm(cross([0, 1, 0], this.dir));
  }

  mark(name: string): this {
    this.marks[name] = this.distance;
    return this;
  }

  /** Go straight for `run` along the ground, falling by `drop`. */
  straight(run: number, drop: number): this {
    const steps = Math.max(1, Math.round(run / 0.5));
    const from = this.pos;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.push([from[0] + this.dir[0] * run * t, from[1] - drop * t, from[2] + this.dir[2] * run * t]);
    }
    return this;
  }

  /** Turn through `degrees` (positive towards +side) on a circle of `radius`, falling by `drop`. */
  turn(degrees: number, radius: number, drop: number): this {
    const sign = Math.sign(degrees);
    const angle = (Math.abs(degrees) * Math.PI) / 180;
    const steps = Math.max(2, Math.round((angle * radius) / 0.5));
    const dir0 = this.dir;
    const side0 = scale(this.side, sign);
    const centre = add(this.pos, scale(side0, radius));
    const y0 = this.pos[1];
    const from = this.distance;
    for (let i = 1; i <= steps; i++) {
      const a = (angle * i) / steps;
      const p = add(add(centre, scale(side0, -radius * Math.cos(a))), scale(dir0, radius * Math.sin(a)));
      this.dir = norm(add(scale(dir0, Math.cos(a)), scale(side0, Math.sin(a))));
      this.push([p[0], y0 - (drop * i) / steps, p[2]]);
    }
    this.turns.push({ from, to: this.distance, sign, radius });
    return this;
  }

  /**
   * Wind about a fixed centre through `degrees` (positive towards +side), the radius going from
   * `r0` to `r1`, falling by `drop`. Not banked by `bank`: a spiral's floor is whatever it winds over.
   */
  spiral(degrees: number, r0: number, r1: number, drop: number): this {
    const sign = Math.sign(degrees);
    const angle = (Math.abs(degrees) * Math.PI) / 180;
    const steps = Math.max(8, Math.round((angle * (r0 + r1)) / 2 / 0.5));
    const dir0 = this.dir;
    const side0 = scale(this.side, sign);
    const centre = add(this.pos, scale(side0, r0));
    const y0 = this.pos[1];
    let before = this.pos;
    for (let i = 1; i <= steps; i++) {
      const a = (angle * i) / steps;
      const r = r0 + ((r1 - r0) * i) / steps;
      const p = add(add(centre, scale(side0, -r * Math.cos(a))), scale(dir0, r * Math.sin(a)));
      before = this.pos;
      this.push([p[0], y0 - (drop * i) / steps, p[2]]);
    }
    this.dir = norm([this.pos[0] - before[0], 0, this.pos[2] - before[2]]);
    this.spiralCentre = [centre[0], y0, centre[2]];
    return this;
  }

  /**
   * Banking for the curves laid so far: `angle` radians at full, eased in and out over `ease`.
   * Turns tighter than `minRadius` stay flat.
   */
  bank(angle: number, ease = 2, minRadius = 0): (distance: number) => number {
    const turns = this.turns.filter((t) => t.radius >= minRadius);
    return (d) => {
      for (const t of turns) {
        if (d <= t.from - ease || d >= t.to + ease) continue;
        const k = Math.min(1, (d - (t.from - ease)) / (2 * ease), (t.to + ease - d) / (2 * ease));
        // Lift the outside of the turn: a turn towards +side lifts the -side edge.
        return -t.sign * angle * k;
      }
      return 0;
    };
  }

  /** Position, travel direction and +side at a distance along the course. */
  at(distance: number): { pos: V3; dir: V3; side: V3 } {
    let run = 0;
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1];
      const b = this.points[i];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (run + l >= distance || i === this.points.length - 1) {
        const t = l > 0 ? Math.min(1, Math.max(0, (distance - run) / l)) : 0;
        const dir = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
        return { pos: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dir, side: norm(cross([0, 1, 0], dir)) };
      }
      run += l;
    }
    throw new Error('Course has no length');
  }

  private push(p: V3): void {
    this.distance += Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1], p[2] - this.pos[2]);
    this.pos = p;
    this.points.push(p);
  }
}
