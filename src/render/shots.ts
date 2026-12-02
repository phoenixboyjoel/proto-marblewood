import * as THREE from 'three';
import type { Sample, Track } from '../core/track.ts';
import { TUNING } from '../core/tuning.ts';

/**
 * The showpieces' own shots. The race camera goes with the leaders from one side, and from there
 * a loop is a marble going behind a ring and a jump is a gap in the floor. So each showpiece has
 * a place to be seen from, worked out from the course itself and from nothing an author wrote:
 * a loop and a corkscrew from ahead on the side they leave by, looking into them; a jump and a
 * gate from in front, looking back up the track at whoever is coming or waiting.
 *
 * A shot holds still. The Stage cuts to it when whoever it is watching comes to the piece, and
 * cuts back to the race camera when they have left it (`direct` in stage.ts). A gate's is shown
 * twice: for a few seconds as the leaders come to the bar, and again when the bar lifts.
 */
export interface Shot {
  /** What it is of: for the readout. */
  name: string;
  /** Where along the course the piece begins and ends, as distance from the start. */
  a: number;
  b: number;
  from: THREE.Vector3;
  at: THREE.Vector3;
  /** Everywhere it might be seen from, the place that looked clearest of the course's path first. `from` is one of them: the Stage moves it to whichever shows the marbles. */
  places: THREE.Vector3[];
  /** For a gate's shot, which of the track's gates it is of. */
  gate?: number;
  /** The course and the kit are not drawn nearer this shot's camera than this, if it is given: what stands close in front of it is left out, as the race camera leaves it out. */
  near?: number;
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * How much of the course stands between a camera and what it is looking at: the samples, other
 * than the piece's own, whose floor the line of sight passes through, and a share of those it
 * passes under, since a support may stand there.
 */
function blocked(track: Track, from: THREE.Vector3, at: THREE.Vector3, a: number, b: number): number {
  const line = new THREE.Line3(from, at);
  const p = new THREE.Vector3();
  const on = new THREE.Vector3();
  let count = 0;
  for (const s of track.samples) {
    const along = track.length - s.remaining;
    if (along > a - 2 && along < b + 2) continue;
    p.set(s.pos[0], s.pos[1], s.pos[2]);
    const t = line.closestPointToPointParameter(p, true);
    if (t < 0.08 || t > 0.92) continue;
    line.at(t, on);
    if (on.distanceTo(p) < s.half + 1.2) count += 1;
    else if (Math.hypot(on.x - p.x, on.z - p.z) < 1.2 && p.y > on.y) count += 0.25;
  }
  return count;
}

/** A helix of the course: where along it it is, and the upright line it winds round. */
export interface Helix {
  a: number;
  b: number;
  x: number;
  z: number;
}

/**
 * The helixes of a course, for the race camera to stand in the middle of (stage.ts). A helix
 * marks itself by name where it begins (pieces.ts) and the next mark is where it ends. The line
 * it winds round is the middle of the circle its path draws seen from above. Only one that goes
 * all the way round: less is a bend, and has no middle to stand in.
 */
export function helixes(track: Track): Helix[] {
  const out: Helix[] = [];
  const marks = Object.entries(track.marks).sort((p, q) => p[1] - q[1]);
  for (let i = 0; i < marks.length; i++) {
    if (marks[i][0].replace(/\d+$/, '') !== 'helix') continue;
    const a = marks[i][1];
    const b = marks[i + 1]?.[1] ?? track.length;
    const own = track.samples.filter((s) => track.length - s.remaining >= a && track.length - s.remaining <= b);
    if (own.length < 8) continue;
    // The circle nearest to all of them, x2 + z2 + Dx + Ez + F = 0 by least squares, about their middle.
    const mx = own.reduce((t, s) => t + s.pos[0], 0) / own.length;
    const mz = own.reduce((t, s) => t + s.pos[2], 0) / own.length;
    const sum = { x: 0, z: 0, xx: 0, zz: 0, xz: 0, xr: 0, zr: 0, r: 0 };
    for (const s of own) {
      const x = s.pos[0] - mx;
      const z = s.pos[2] - mz;
      const r = x * x + z * z;
      sum.x += x;
      sum.z += z;
      sum.xx += x * x;
      sum.zz += z * z;
      sum.xz += x * z;
      sum.xr += x * r;
      sum.zr += z * r;
      sum.r += r;
    }
    // Three equations in D, E and F, solved by Cramer's rule.
    const det = (m: number[][]): number => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const m = [
      [sum.xx, sum.xz, sum.x],
      [sum.xz, sum.zz, sum.z],
      [sum.x, sum.z, own.length],
    ];
    const v = [-sum.xr, -sum.zr, -sum.r];
    const d = det(m);
    if (Math.abs(d) < 1e-9) continue;
    const col = (k: number): number[][] => m.map((row, j) => row.map((c, q) => (q === k ? v[j] : c)));
    const x = mx - det(col(0)) / d / 2;
    const z = mz - det(col(1)) / d / 2;
    // All the way round: no quarter of the circle without a sample in it.
    const quarters = new Set(own.map((s) => Math.floor((Math.atan2(s.pos[2] - z, s.pos[0] - x) + Math.PI) / (Math.PI / 2)) % 4));
    if (quarters.size < 4) continue;
    out.push({ a, b, x, z });
  }
  return out;
}

/** The shots this course has, in the order a marble comes to them. `narrow` is half the camera's angle of view the narrower way of the window, in radians. */
export function featureShots(track: Track, narrow: number): Shot[] {
  const S = TUNING.shots;
  const out: Shot[] = [];
  const along = (s: Sample): number => track.length - s.remaining;
  const level = (v: readonly number[]): THREE.Vector3 => new THREE.Vector3(v[0], 0, v[2]).normalize();
  /** The least blocked of some places to stand; of two as good, the one on the race camera's side. */
  const best = (name: string, a: number, b: number, at: THREE.Vector3, places: THREE.Vector3[], gate?: number): void => {
    const side = new THREE.Vector3(8, 0, 9);
    const scored = places.map((place) => {
      place.y = Math.max(place.y, track.killY + 1.5);
      return { place, score: blocked(track, place, at, a, b) - (place.clone().sub(at).dot(side) > 0 ? 0.1 : 0) };
    });
    // A stable sort: of two as good, the one named first.
    scored.sort((p, q) => p.score - q.score);
    const ordered = scored.map((p) => p.place);
    const from = ordered[0];
    out.push(gate === undefined ? { name, a, b, from, at, places: ordered } : { name, a, b, from, at, places: ordered, gate });
  };

  /** A place in front of something: `ahead` of it and above, straight on or swung to one side or the other. */
  const front = (at: THREE.Vector3, ahead: THREE.Vector3): THREE.Vector3[] =>
    [0, S.frontSwing, -S.frontSwing].map((degrees) =>
      at
        .clone()
        .addScaledVector(ahead.clone().applyAxisAngle(UP, (degrees * Math.PI) / 180), S.frontAhead)
        .addScaledVector(UP, S.frontUp),
    );
  const point = (s: Sample): THREE.Vector3 => new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]);

  // A loop, a corkscrew and a jump mark themselves by name where they begin (pieces.ts), and the
  // next mark is where they end. A jump is its run-up, its gap and its landing.
  const marks = Object.entries(track.marks).sort((p, q) => p[1] - q[1]);
  const kind = (i: number): string => (marks[i]?.[0] ?? '').replace(/\d+$/, '');
  const where = (i: number): number => marks[i]?.[1] ?? track.length;
  const between = (a: number, b: number): Sample[] => track.samples.filter((s) => along(s) >= a && along(s) <= b).sort((p, q) => along(p) - along(q));
  for (let i = 0; i < marks.length; i++) {
    if (kind(i) === 'jump') {
      // From in front: the field comes down the run-up at the camera, and the gap is across the middle of the picture.
      const gap = between(where(i), where(i + 1));
      if (gap.length < 2) continue;
      const a = kind(i - 1) === 'runup' ? where(i - 1) : where(i);
      const b = kind(i + 1) === 'landing' ? where(i + 2) : where(i + 1);
      const over = point(gap[0]).lerp(point(gap[gap.length - 1]), 0.5);
      best('jump', a, b, over, front(over, level(gap[0].tan)));
      continue;
    }
    if (kind(i) === 'pan') {
      // Under a bowl: the field falls through the hole into a pan and runs out from under it, and
      // from above there is a bowl in the way. From in front and low, looking back up the pan.
      const pan = between(where(i), where(i + 1));
      if (pan.length < 2) continue;
      const under = point(pan[Math.floor(pan.length / 2)]);
      // The bowl's supports stand in a ring round it, and from anywhere in front one of them is
      // close to the camera and in the middle of the picture: what is that close is left out.
      best('pan', where(i), where(i + 1) + S.gateOn, under, front(under, level(pan[pan.length - 1].tan)));
      out[out.length - 1].near = S.panNear;
      continue;
    }
    if (kind(i) !== 'loop' && kind(i) !== 'corkscrew') continue;
    const a = where(i);
    const b = where(i + 1);
    const own = between(a, b);
    if (own.length < 3) continue;
    const box = new THREE.Box3();
    for (const s of own) box.expandByPoint(point(s));
    const ball = box.getBoundingSphere(new THREE.Sphere());
    const radius = ball.radius + 1.5;
    // Too big to hold in one picture without its marbles being specks: the race camera keeps it.
    if (radius > S.most) continue;
    // Both turn about a level axis and leave to one side of where they came in. The floor is on
    // the inside and the walls are tall, so from the side, or from the side it came in by, a
    // loop is a wooden band with nothing to be seen in it. From ahead, on the side it leaves by,
    // the camera looks into the ring, and down the barrel of a corkscrew.
    const heading = level(own[0].tan);
    const leaves = point(own[own.length - 1]).sub(point(own[0])).setY(0);
    leaves.addScaledVector(heading, -leaves.dot(heading));
    const far = (radius / Math.sin(narrow)) * S.fit;
    const rise = (S.orbitRise * Math.PI) / 180;
    const swing = ((kind(i) === 'loop' ? S.loopSwing : S.corkscrewSwing) * Math.PI) / 180;
    const sides = leaves.length() > 0.5 ? [leaves.normalize()] : [new THREE.Vector3().crossVectors(heading, UP), new THREE.Vector3().crossVectors(UP, heading)];
    best(
      kind(i),
      a,
      b,
      ball.center,
      sides.map((side) =>
        ball.center
          .clone()
          .addScaledVector(heading, far * Math.cos(rise) * Math.cos(swing))
          .addScaledVector(side, far * Math.cos(rise) * Math.sin(swing))
          .addScaledVector(UP, far * Math.sin(rise)),
      ),
    );
  }

  // A gate: from down the track, looking back at the bar and the marbles waiting behind it.
  track.gates.forEach((gate, k) => {
    const ahead = level(gate.tan);
    const at = new THREE.Vector3(gate.pos[0], gate.pos[1], gate.pos[2]).addScaledVector(ahead, -S.gateBack);
    best('gate', track.length - gate.remainingBack, track.length - gate.remainingAt + S.gateOn, at, front(at, ahead), k);
  });
  return out.sort((p, q) => p.a - q.a);
}
