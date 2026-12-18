import type { SeaCourseData } from './sea.ts';

/**
 * The sea courses, written as data (`sea.ts`). The built-in ones are not edited to try something
 * (rule 6): their results are recorded. A trial is a copy under another name.
 */
export const SEA_COURSES = {
  /**
   * The Regatta's lake as Step H built it: four buoys, the wind's coin free to walk, the finish at
   * the last buoy, which is upwind in the wind the race starts with. None of the later sea is on.
   */
  lake: {
    name: 'lake',
    half: 30,
    length: 92,
    wind: 180,
    swing: 'walk',
    pieces: [
      { kind: 'buoy', at: [0, 78] },
      { kind: 'buoy', at: [-22, 42] },
      { kind: 'buoy', at: [22, 42] },
      { kind: 'buoy', at: [0, 84] },
    ],
  },
  /**
   * The same water with the sea of the ships plan's step 2 on: gusts, wind shadow, boats of their
   * own character, carrying, and a wind that swings no more than 45 degrees either way of where it
   * started and not on the last leg. The beat up the lake ends at a gate wide enough for the
   * fleet to round side by side; the finish is a line at the foot of the lake, a run.
   */
  bay: {
    name: 'bay',
    half: 30,
    length: 92,
    wind: 180,
    swing: 'bounded',
    gusts: true,
    shadow: true,
    character: true,
    carry: true,
    pieces: [
      { kind: 'gate', from: [-6, 78], to: [6, 78] },
      { kind: 'buoy', at: [-22, 42] },
      { kind: 'buoy', at: [22, 42] },
      { kind: 'finish', from: [-12, 22], to: [12, 22] },
    ],
  },
} satisfies Record<string, SeaCourseData>;

export type SeaCourseName = keyof typeof SEA_COURSES;
export const SEA_NAMES = Object.keys(SEA_COURSES) as SeaCourseName[];
