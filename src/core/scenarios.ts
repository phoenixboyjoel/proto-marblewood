import { bowlTrack, climbCourse, enduranceFunnel, machineCourse, riverCourse, sprintCourse, stuntCourse, waterCourse, wideCourse } from './courses.ts';
import { pathLength, shapeStops, shapedProfile, troughProfile, tubeProfile, type Shape } from './mesh.ts';
import { raftRushCourse, boatTrackCourse } from './rafts.ts';
import { regattaLake } from './regatta.ts';
import { arc, buildTrack, joined, line, type Track } from './track.ts';
import { norm, type V3 } from './vec.ts';

/**
 * Test tracks for the Phase 0 spikes, and the courses. `rush` is the raft course: it is raced by
 * rafts (src/core/rafts.ts), and `regatta` is the lake boats sail on (src/core/regatta.ts);
 * neither is raced by marbles.
 */
export type ScenarioName = 'wide' | 'machines' | 'water' | 'climb' | 'river' | 'stunt' | 'rush' | 'stream' | 'regatta' | 'funnel' | 'sprint' | 'bowl' | 'pileup' | 'jam' | 'loop-tube' | 'loop-open' | 'loop-tube-unassisted' | 'loop-open-unassisted' | 'skip';
export const SCENARIOS: ScenarioName[] = ['wide', 'machines', 'water', 'climb', 'river', 'stunt', 'rush', 'stream', 'regatta', 'funnel', 'sprint', 'bowl', 'pileup', 'jam', 'loop-tube', 'loop-open', 'skip'];

const shape = (half: number, wall: number): Shape => ({ half, wallL: wall, wallR: wall });

/**
 * A wide start pad that funnels a whole field into one trough. `abrupt` squeezes the funnel into
 * 1.5 units so the field arches and jams, which is the most contacts this game will ever have.
 */
function pileup(abrupt: boolean): Track {
  const funnelEnd = abrupt ? 6.5 : 10;
  const pts: V3[] = [];
  for (let z = 0; z <= 46; z += 0.5) {
    const y = z <= 5 ? 12 - 0.14 * z : z <= funnelEnd ? 11.3 - 0.21 * (z - 5) : 11.3 - 0.21 * (funnelEnd - 5) - 0.25 * (z - funnelEnd);
    const x = z > funnelEnd + 2 ? 1.2 * Math.sin((z - funnelEnd - 2) * 0.35) : 0;
    pts.push([x, y, z]);
  }
  const total = pathLength(pts);
  const dAt = (z: number): number => (z / 46) * total;
  const profile = shapedProfile(
    total,
    shapeStops([
      // Walls taller than the heap, so a marble below the track got there through the surface.
      // 3.1 wide: the wall starts to rise at 82% of the half-width, outside the outermost column.
      [dAt(0), shape(3.1, 3.2)],
      [dAt(5), shape(3.1, 3.2)],
      [dAt(funnelEnd), shape(0.35, 3.2)],
      [dAt(funnelEnd + 4), shape(0.35, 0.5)],
      [dAt(46), shape(0.35, 0.5)],
    ]),
  );
  const end = pts[pts.length - 1];
  return buildTrack({
    name: abrupt ? 'jam' : 'pileup',
    segments: [{ id: 'run', path: pts, next: [], profile }],
    finish: { min: [end[0] - 1.5, end[1] - 0.5, end[2] - 0.8], max: [end[0] + 1.5, end[1] + 1.5, end[2] + 1] },
    killY: end[1] - 3,
    // A wall across the uphill end of the pad. Without it the heap flows off the back.
    extra: [
      {
        positions: [-3.2, 11.8, -0.02, 3.2, 11.8, -0.02, 3.2, 15.4, -0.02, -3.2, 15.4, -0.02],
        indices: [0, 1, 2, 0, 2, 3],
      },
    ],
    spawn: { origin: [0, 11.55, 3.2], back: norm([0, 0.14, -1]), across: [1, 0, 0], columns: 12, layers: 5, spacing: 0.42, lift: 0.35 },
  });
}

/** A straight lead-in, a run-in that flattens out, one vertical loop, and a run-out. */
function loop(open: boolean, assisted: boolean): Track {
  // A tube 1.8 marbles wide lets two marbles wedge side by side and lock under pressure; the
  // unassisted run keeps that width to show it. 1.35 marbles wide leaves no room to wedge.
  const tubeRadius = assisted ? 0.27 : 0.36;
  const radius = 1;
  const shift = 1.1;
  const leadIn = line([0, 9, -8.66], [0, 4, 0], 12);
  const runIn: V3[] = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    runIn.push([0, 4 * (1 - t) * (1 - t), 13.86 * t]);
  }
  const circle: V3[] = [];
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    circle.push([(shift * a) / (Math.PI * 2), radius * (1 - Math.cos(a)), 13.86 + radius * Math.sin(a)]);
  }
  const runOut = line([shift, 0, 13.86], [shift, -0.6, 20], 8);
  const path = joined(leadIn, runIn, circle, runOut);
  const loopStart = pathLength(leadIn) + pathLength(runIn);
  const loopEnd = loopStart + pathLength(circle);
  // Top of a loop of radius 1 needs about 3.1 to stay on an open trough; hold a margin over it.
  const assist = assisted ? (d: number): number => (d > loopStart - 2.5 && d < loopEnd ? 4.5 : 0) : undefined;
  return buildTrack({
    name: `loop-${open ? 'open' : 'tube'}${assisted ? '' : '-unassisted'}`,
    segments: [
      { id: 'loop', path, next: [], profile: open ? troughProfile(1, 0.45) : tubeProfile(tubeRadius), sweep: { frame: 'transport' }, assist },
    ],
    finish: { min: [shift - 1, -1.2, 19], max: [shift + 1, 0.8, 20.6] },
    killY: -4,
    spawn: { origin: [0, 4.6, -1.04], back: norm([0, 5, -8.66]), across: [1, 0, 0], columns: 1, layers: 1, spacing: 0.45, lift: 0.26 },
  });
}

/** Where the at-grade crossing sits on the skip track. */
export const SKIP_POINTS = {
  deck1Mid: [0, 9.75, 3.5] as V3,
  aboveDeck2: [3, 9.65, 3.5] as V3,
  offCourse: [-3, 9.5, 3.5] as V3,
  crossing: [0, 6.5, 19] as V3,
  /** Height bands, by floor height, that tell the two stacked decks apart. */
  deck1FloorY: [9.5, 10] as [number, number],
  deck3FloorY: [8.1, 8.6] as [number, number],
};

/**
 * Everything that confuses "nearest point on the track": a switchback tower whose third deck
 * sits right under its first, a fork that rejoins, and a level loop that crosses itself at grade.
 */
function skip(): Track {
  const start = joined(line([0, 11.5, -7], [0, 10.3, -2], 8), line([0, 10.3, -2], [0, 10, 0], 4));
  const tower = joined(
    line([0, 10, 0], [0, 9.5, 7], 12),
    arc(1.5, 7, 1.5, Math.PI, 0, 9.5, 9.3),
    line([3, 9.3, 7], [3, 8.8, 0], 12),
    arc(1.5, 0, 1.5, 0, -Math.PI, 8.8, 8.6),
    line([0, 8.6, 0], [0, 8.1, 7], 12),
  );
  const head = joined(start, tower);
  const headLen = pathLength(head);
  const startLen = pathLength(start);

  const bezier = (c: V3): V3[] => {
    const a: V3 = [0, 8.1, 7];
    const b: V3 = [0, 7.5, 13];
    const out: V3[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], u * u * a[2] + 2 * u * t * c[2] + t * t * b[2]]);
    }
    return out;
  };
  const left = bezier([1.4, 7.8, 10]);
  const right = bezier([-2.2, 7.8, 10]);
  const leftLen = pathLength(left);
  const rightLen = pathLength(right);
  // Each branch drops its inner wall only while the two troughs still overlap (centre lines less
  // than a trough apart: the first and last eighth of each curve). Open any longer and marbles
  // roll off the inner edge into the gap between the branches.
  const branch = (pts: V3[], length: number, innerIsLeft: boolean) => {
    const openIn = pathLength(pts.slice(0, 4));
    const openOut = pathLength(pts.slice(21));
    return shapedProfile(length, (d) => {
      const inner = d < openIn || d > length - openOut ? 0 : 0.4;
      return { half: 0.35, wallL: innerIsLeft ? inner : 0.4, wallR: innerIsLeft ? 0.4 : inner };
    });
  };

  const tail = joined(
    line([0, 7.5, 13], [0, 6.5, 16], 6),
    line([0, 6.5, 16], [0, 6.5, 22], 12),
    arc(3, 22, 3, Math.PI, -Math.PI / 2, 6.5, 6.5, 48),
    line([3, 6.5, 19], [-3, 6.5, 19], 12),
    line([-3, 6.5, 19], [-8, 5.3, 19], 10),
  );
  const tailLen = pathLength(tail);
  const drop = pathLength(line([0, 7.5, 13], [0, 6.5, 16], 6));
  const cross1 = drop + 3;
  const cross2 = drop + 6 + 1.5 * Math.PI * 3 + 3;
  const tailProfile = shapedProfile(tailLen, (d) => {
    const nearCrossing = Math.abs(d - cross1) < 0.6 || Math.abs(d - cross2) < 0.6;
    return shape(0.35, nearCrossing ? 0 : 0.4);
  });

  return buildTrack({
    name: 'skip',
    segments: [
      {
        id: 'head',
        path: head,
        next: ['left', 'right'],
        profile: shapedProfile(
          headLen,
          shapeStops([
            [0, shape(0.9, 0.7)],
            [startLen - 2, shape(0.9, 0.7)],
            [startLen, shape(0.35, 0.7)],
            [startLen + 3, shape(0.35, 0.4)],
            [headLen, shape(0.35, 0.4)],
          ]),
        ),
      },
      { id: 'left', path: left, next: ['tail'], profile: branch(left, leftLen, true) },
      { id: 'right', path: right, next: ['tail'], profile: branch(right, rightLen, false) },
      { id: 'tail', path: tail, next: [], profile: tailProfile },
    ],
    finish: { min: [-9, 4.8, 18.3], max: [-7.4, 6.4, 19.7] },
    killY: 3.5,
    spawn: { origin: [0, 10.6, -3.2], back: norm([0, 1.2, -5]), across: [1, 0, 0], columns: 3, layers: 1, spacing: 0.45, lift: 0.3 },
  });
}

export function buildScenario(name: ScenarioName): Track {
  switch (name) {
    case 'wide':
      return wideCourse();
    case 'machines':
      return machineCourse();
    case 'water':
      return waterCourse();
    case 'climb':
      return climbCourse();
    case 'river':
      return riverCourse();
    case 'stunt':
      return stuntCourse();
    case 'rush':
      return raftRushCourse();
    case 'stream':
      return boatTrackCourse();
    case 'regatta':
      return regattaLake();
    case 'funnel':
      return enduranceFunnel();
    case 'sprint':
      return sprintCourse();
    case 'bowl':
      return bowlTrack();
    case 'pileup':
      return pileup(false);
    case 'jam':
      return pileup(true);
    case 'loop-tube':
      return loop(false, true);
    case 'loop-open':
      return loop(true, true);
    case 'loop-tube-unassisted':
      return loop(false, false);
    case 'loop-open-unassisted':
      return loop(true, false);
    case 'skip':
      return skip();
  }
}
