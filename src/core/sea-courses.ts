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
   * The same water with the sea of the ships plan's step 2 on: gusts, boats of their own
   * character, and a wind that swings no more than 45 degrees either way of where it started and
   * not on the last leg. A run up the lake to a gate wide enough for the fleet to round side by
   * side, a reach across past a whirlpool that holds the fleet until nine in ten are in it and
   * throws each boat on toward its next buoy, and a beat home to a line at the foot.
   * Wind shadow is off: on a crowd it jammed the beats, and it mixed less than the pool does.
   * Carrying is off: with it on, 300 boats were carried 66 times a race out of queues that clear
   * by themselves, and with it off all 300 finished.
   */
  bay: {
    name: 'bay',
    half: 30,
    length: 92,
    wind: 0,
    swing: 'bounded',
    gusts: true,
    character: true,
    pieces: [
      { kind: 'gate', from: [-12, 78], to: [12, 78] },
      { kind: 'buoy', at: [-22, 42] },
      { kind: 'whirlpool', at: [0, 42], radius: 5, share: 0.9, most: 25, after: 2 },
      { kind: 'buoy', at: [22, 42] },
      { kind: 'finish', from: [-12, 22], to: [12, 22] },
    ],
  },
  /**
   * The first course with the sea's hazards (step 4 of the ships plan). A run up the lake across a
   * reef, which slows whoever takes the straight line, to a gate at the top; a beat down the east
   * side, where a current runs the way the boats want and a sandbar lies across the middle of the
   * beat; a reach past a whirlpool that holds the fleet; a beat home. A bigger lake than the bay's.
   * The working id is ours; what viewers call it is TODO(joel).
   */
  shoals: {
    name: 'shoals',
    half: 32,
    length: 110,
    wind: 0,
    swing: 'bounded',
    gusts: true,
    character: true,
    pieces: [
      { kind: 'reef', at: [0, 36], radius: 6 },
      { kind: 'gate', from: [-12, 100], to: [12, 100] },
      { kind: 'current', from: [22, 94], to: [22, 36], half: 5, speed: 1.0 },
      { kind: 'sandbar', from: [4, 72], to: [14, 64], half: 1.0 },
      { kind: 'buoy', at: [24, 26] },
      { kind: 'whirlpool', at: [0, 44], radius: 5, share: 0.9, most: 25, after: 2 },
      { kind: 'buoy', at: [-24, 62] },
      { kind: 'finish', from: [-12, 14], to: [12, 14] },
    ],
  },
} satisfies Record<string, SeaCourseData>;

export type SeaCourseName = keyof typeof SEA_COURSES;
export const SEA_NAMES = Object.keys(SEA_COURSES) as SeaCourseName[];
