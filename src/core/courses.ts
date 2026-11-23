import { Course } from './course.ts';
import { blendStops, sweep, wideProfile, type Mesh } from './mesh.ts';
import { buildTrack, type Peg, type Track } from './track.ts';
import { TUNING } from './tuning.ts';
import { add, scale, type V3 } from './vec.ts';

/**
 * The first course built for a full field: 300 marbles start together and race. Nowhere is it
 * narrower than four marbles, so it never funnels the field into one lane. Working id only; the
 * player-facing name is TODO(joel).
 *
 * In order: start pad, peg field, banked sweeper, three lanes, a cascade of steps, a balcony
 * switchback (the low wall on the upper deck is the risky line: go over it and you land on the
 * deck below, further on), a squeeze, a banked helix, and the run to the line.
 */
export function wideCourse(): Track {
  const c = new Course([0, 30, 0]);
  c.mark('pad').straight(14, 2.4).mark('pegs').straight(10, 1.4).mark('sweeper').turn(180, 6, 2).mark('lanes').straight(14, 1.6).mark('cascade');
  for (let i = 0; i < 4; i++) c.straight(1.6, 0.06).straight(0.5, 0.6);
  c.mark('deckA').straight(14, 1).mark('hairpin').turn(180, 1.5, 0.5).mark('deckB').straight(14, 1);
  c.mark('squeeze').straight(8, 0.9).mark('helix').turn(-360, 4, 4).mark('home').straight(12, 0.8).mark('end');
  const m = c.marks;
  const total = c.distance;

  // Floor half-width along the course.
  const half = blendStops<{ half: number }>([
    [m.pad, { half: 2.6 }],
    [m.pegs, { half: 2.6 }],
    [m.pegs + 3, { half: 2 }],
    [m.cascade + 6, { half: 2 }],
    [m.deckA, { half: 1.4 }],
    [m.squeeze, { half: 1.4 }],
    [m.squeeze + 7, { half: 1.2 }],
    [m.helix, { half: 1.2 }],
    [m.helix + 4, { half: 1.6 }],
    [m.home, { half: 1.6 }],
    [m.home + 4, { half: 2 }],
    [m.end, { half: 2 }],
  ]);
  const halfAt = (d: number): number => half(d).half;

  // The upper deck drops its wall on the side facing the lower deck; the lower deck's wall on
  // that side reaches up to meet it, so a marble that goes over lands on the deck below.
  const low = (from: number): ((d: number) => number) => {
    const ramp = blendStops<{ k: number }>([
      [from + 2, { k: 0 }],
      [from + 3, { k: 1 }],
      [from + 11, { k: 1 }],
      [from + 12, { k: 0 }],
    ]);
    return (d) => ramp(d).k;
  };
  const lowA = low(m.deckA);
  const lowB = low(m.deckB);
  const deckLength = m.hairpin - m.deckA;
  const dropToB = (d: number): number => {
    // The upper deck runs back along the same line, so the point above is as far from the
    // hairpin on the other side.
    const above = m.hairpin - (d - m.deckB) * (deckLength / (m.squeeze - m.deckB));
    return c.at(above).pos[1] - c.at(d).pos[1];
  };
  const inTurn = (name: 'sweeper' | 'helix', d: number): boolean => {
    const end = name === 'sweeper' ? m.lanes : m.home;
    return d > m[name] - 1 && d < end + 1;
  };

  const profile = wideProfile(total, (d) => {
    const h = halfAt(d);
    // The start pad holds a heap three deep, so its walls are taller than the heap.
    const pad = d < m.pegs + 2 ? 1.5 : 0.6;
    let wallL = pad;
    let wallR = pad;
    let reachR = 0;
    // The outside wall of a fast curve is taller.
    if (inTurn('sweeper', d)) wallL = 1.1;
    if (inTurn('helix', d)) wallR = 1.1;
    const a = lowA(d);
    if (a > 0) wallR = 0.6 + (TUNING.balconyWall - 0.6) * a;
    const b = lowB(d);
    if (b > 0) {
      wallR = 0.6 + (dropToB(d) + TUNING.balconyWall - 0.6) * b;
      reachR = 0.2 * b;
    }
    return { half: h, wallL, wallR, reachR };
  });

  // Pegs: staggered rows across the floor after the start, and a few down the middle lane.
  const pegs: Peg[] = [];
  const peg = (d: number, across: number): void => {
    const f = c.at(d);
    pegs.push({ pos: add(add(f.pos, scale(f.side, across)), [0, 0.3, 0]), radius: 0.12, halfHeight: 0.35 });
  };
  // Every gap a marble could enter is at least 1.7 marbles wide, between pegs and from peg to
  // wall. A gap of about one marble is a trap: the first layout wedged six marbles for good.
  for (let row = 0; row < 4; row++) {
    const d = m.pegs + 3.5 + row * 1.6;
    for (const across of row % 2 === 0 ? [-1.2, 0, 1.2] : [-0.6, 0.6]) peg(d, across);
  }
  for (let i = 0; i < 4; i++) peg(m.lanes + 3 + i * 2.4, i % 2 === 0 ? -0.25 : 0.25);

  // Two low dividers split the floor into three lanes without taking any width away.
  const divider = (across: number): Mesh => {
    const path: V3[] = [];
    for (let d = m.lanes + 1.5; d <= m.lanes + 12.5; d += 0.5) {
      const f = c.at(d);
      path.push(add(f.pos, scale(f.side, across)));
    }
    return sweep(path, (s) => {
      const height = 0.45 * Math.min(1, s * 8, (1 - s) * 8);
      return [
        [-0.07, 0],
        [0, height],
        [0.07, 0],
      ];
    });
  };

  // A wall across the uphill end of the pad, or the back rows roll off it.
  const s0 = c.at(0);
  const corner = (across: number, up: number): V3 => add(add(s0.pos, scale(s0.side, across)), [0, up, -0.02]);
  const backWall: Mesh = {
    positions: [...corner(-2.8, -0.2), ...corner(2.8, -0.2), ...corner(2.8, 2.2), ...corner(-2.8, 2.2)],
    indices: [0, 1, 2, 0, 2, 3],
  };

  const front = c.at(m.pad + 13.4);
  const end = c.at(total - 0.8).pos;
  let lowest = Infinity;
  for (const p of c.points) lowest = Math.min(lowest, p[1]);

  return buildTrack({
    name: 'wide',
    segments: [{ id: 'course', path: c.points, next: [], profile, halfAt, sweep: { bank: c.bank(TUNING.curveBank, 2, 3) } }],
    extra: [divider(-0.67), divider(0.67), backWall],
    pegs,
    // The dam: leaders wait at the end of the lanes until most of the field is with them.
    gates: [{ segment: 'course', distance: m.cascade - 0.5, holdBack: 9, share: TUNING.gateShare, maxWait: TUNING.gateMaxWait }],
    marks: m,
    finish: { min: [end[0] - 2.3, end[1] - 0.6, end[2] - 0.8], max: [end[0] + 2.3, end[1] + 1.6, end[2] + 2] },
    killY: lowest - 3,
    // A heap three deep, not a long grid: a long grid finishes in the order it started.
    spawn: { origin: front.pos, back: scale(front.dir, -1), across: front.side, columns: 11, layers: 3, spacing: 0.45, lift: 0.3 },
  });
}
