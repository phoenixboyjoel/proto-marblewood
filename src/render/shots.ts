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
