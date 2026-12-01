import { buildCourseData, type CourseData } from './course-data.ts';
import type { Track } from './track.ts';
import { TUNING } from './tuning.ts';

/**
 * The courses, each a list of pieces as data (course-data.ts). The dev editor opens any of them
 * as a starting point and saves what it makes of it to courses/NAME.json; these stay as they are,
 * because the results in docs/spikes/RESULTS.md were measured on them.
 */

/**
 * The first course built for a full field: 300 marbles start together and race. Nowhere is it
 * narrower than six marbles, so it never funnels the field into one lane. Working id only; the
 * player-facing name is TODO(joel).
 */
const WIDE: CourseData = {
  name: 'wide',
  pieces: [
    { piece: 'startPad', run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 },
    // Every gap a marble could enter is at least 1.7 marbles wide, between pegs and from peg to
    // wall. A gap of about one marble is a trap: the first layout wedged six marbles for good.
    { piece: 'pegField', run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] },
    { piece: 'cardMarker' },
    { piece: 'sweeper', degrees: 180, radius: 6, drop: 2 },
    { piece: 'cardMarker' },
    // The pegs stand hard against the dividers. At 0.28 across, half a marble off one, each peg and
    // its divider made a pocket: a marble coming down along the divider was pushed into it by the
    // peg and sat there until the stall timer put it back, four to seven a race.
    { piece: 'lanes', run: 14, drop: 1.6, dividers: [-0.67, 0.67], pegs: { first: 3, gap: 2.4, count: 4, across: [-0.45, 0.45] } },
    // The dam: leaders wait at the end of the lanes until most of the field is with them.
    { piece: 'regroupGate', holdBack: 9 },
    { piece: 'cascade', steps: 4, tread: 1.6, treadDrop: 0.06, riser: 0.5, riserDrop: 0.6, exitHalf: 1.4, taperFrom: 6 },
    // The risky line: over the upper deck's low wall and onto the deck below, further on.
    // The marker is where the low wall begins, so a Hop played for it has a chance.
    { piece: 'cardMarker', ahead: 3 },
    { piece: 'balcony', run: 14, drop: 1, degrees: 180, radius: 1.5, turnDrop: 0.5 },
    { piece: 'cardMarker' },
    { piece: 'squeeze', run: 8, drop: 0.9, half: 1.2, ease: 7 },
    { piece: 'helix', degrees: -360, radius: 4, drop: 4, half: 1.6, ease: 4 },
    { piece: 'cardMarker' },
    // The finale. Without it nothing changes place after the balcony. A short second hold bunches
    // the leaders, and the pegs straight after it decide which of them wins. Pegs alone do
    // nothing here: the field arrives strung out and passes through them in order.
    { piece: 'ramp', name: 'pen', run: 8, drop: 0.7, half: 2.6, ease: 4 },
    { piece: 'regroupGate', holdBack: 9, maxWait: TUNING.finaleGateMaxWait },
    { piece: 'pegField', run: 10, drop: 1.4, first: 2, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] },
    // The last marker: whatever is played here is played for the line.
    { piece: 'cardMarker' },
    { piece: 'finishLine', run: 12, drop: 0.8 },
  ],
};

/**
 * The course for the moving pieces: spinners, a paddle lift, pendulums and a tipping bucket, one
 * after another so the race report can say what each does to the field. Working id only; the
 * player-facing name is TODO(joel).
 */
const MACHINES: CourseData = {
  name: 'machines',
  pieces: [
    { piece: 'startPad', run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 },
    // Where the wide course has its first peg field. An arm's tip is 1.75 marbles from a wall.
    { piece: 'spinners', run: 10, drop: 1.4, rows: [{ at: 3.5, across: [-1.3, 1.3] }, { at: 6.5, across: [0] }] },
    { piece: 'cardMarker' },
    { piece: 'sweeper', degrees: 180, radius: 6, drop: 2, half: 2, ease: 3 },
    { piece: 'cardMarker' },
    { piece: 'ramp', name: 'queue', run: 6, drop: 0.8 },
    { piece: 'lift', run: 8, climb: 3, landing: 1.5 },
    { piece: 'cardMarker' },
    { piece: 'pendulums', run: 12, drop: 1.6, at: [3, 6, 9] },
    { piece: 'sweeper', degrees: -180, radius: 6, drop: 2 },
    { piece: 'cardMarker' },
    { piece: 'tippingBucket', run: 10, drop: 1.2, at: 4, load: 30 },
    { piece: 'pegField', run: 10, drop: 1.4, half: 2.6, ease: 2, first: 3, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] },
    { piece: 'cardMarker' },
    { piece: 'finishLine', run: 12, drop: 0.8 },
  ],
};

/**
 * The water spike: the wide course with a flume where its lanes were, a splash pool with a sluice
 * at its lip where its middle gate was, and a bowl where its steps were. Working id only; the
 * player-facing name is TODO(joel).
 */
const WATER: CourseData = {
  name: 'water',
  pieces: [
    { piece: 'startPad', run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 },
    { piece: 'pegField', run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] },
    { piece: 'cardMarker' },
    { piece: 'sweeper', degrees: 180, radius: 6, drop: 2 },
    { piece: 'cardMarker' },
    // Nearly level: the current does the carrying.
    { piece: 'flume', run: 14, drop: 0.7 },
    { piece: 'splashPool', run: 10, drop: 0.3 },
    // A sluice at the pool's lip. On its own the pool slows each marble and regroups nobody.
    { piece: 'regroupGate', holdBack: 9 },
    // Where the wide course has its steps. The pan narrows to the balcony's width on the way out.
    { piece: 'bowl', side: -1 },
    { piece: 'ramp', name: 'chute', run: 6, drop: 0.8, half: 1.4, ease: 5 },
    { piece: 'cardMarker', ahead: 3 },
    { piece: 'balcony', run: 14, drop: 1, degrees: 180, radius: 1.5, turnDrop: 0.5 },
    { piece: 'cardMarker' },
    { piece: 'squeeze', run: 8, drop: 0.9, half: 1.2, ease: 7 },
    { piece: 'helix', degrees: -360, radius: 4, drop: 4, half: 1.6, ease: 4 },
    { piece: 'cardMarker' },
    { piece: 'ramp', name: 'pen', run: 8, drop: 0.7, half: 2.6, ease: 4 },
    { piece: 'regroupGate', holdBack: 9, maxWait: TUNING.finaleGateMaxWait },
    { piece: 'pegField', run: 10, drop: 1.4, first: 2, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] },
    { piece: 'cardMarker' },
    { piece: 'finishLine', run: 12, drop: 0.8 },
  ],
};

/**
 * Funnel endurance: the field pours into a wide shallow bowl with a small hole and a swirl that
 * runs down. Whoever drops last has won. Raced by the endurance format (src/core/formats.ts).
 */
const FUNNEL: CourseData = {
  name: 'funnel',
  pieces: [
    { piece: 'startPad', run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 },
    { piece: 'ramp', run: 6, drop: 0.9, half: 2, ease: 3 },
    { piece: 'bowl', shape: TUNING.funnel },
    { piece: 'finishLine', run: 6, drop: 0.6, half: 2, ease: 3 },
  ],
};

/** A short course for the relay: a leg is about a quarter of a race. No gate: a gate waits for a field, and a relay has none. */
const SPRINT: CourseData = {
  name: 'sprint',
  pieces: [
    { piece: 'startPad', run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 },
    { piece: 'pegField', run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] },
    { piece: 'sweeper', degrees: 180, radius: 6, drop: 2 },
    { piece: 'ramp', name: 'dash', run: 10, drop: 1.2 },
    { piece: 'finishLine', run: 8, drop: 0.7 },
  ],
};

/**
 * A dry course built round the three pieces that leave the ground: a jump, a loop and a
 * corkscrew. It has no gate in the middle: a gate in front of a loop sends a pack through it,
 * and a pack drops three times as many marbles off the top and costs steps over budget. The one
 * hold is the short one before the last pegs. The floor is seven marbles wide from the jump to
 * the pen, because that is the width the loop and the corkscrew clear themselves by. Working id
 * only; the player-facing name is TODO(joel).
 */
const STUNT: CourseData = {
  name: 'stunt',
  pieces: [
    { piece: 'startPad', run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 },
    { piece: 'pegField', run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] },
    { piece: 'cardMarker' },
    { piece: 'sweeper', degrees: 180, radius: 6, drop: 2 },
    { piece: 'cardMarker' },
    { piece: 'jump', run: 8, drop: 1.6, landing: 8, landingDrop: 0.8, half: 1.4, ease: 6 },
    { piece: 'ramp', name: 'runin', run: 6, drop: 0.8 },
    { piece: 'cardMarker' },
    // Both wind away from the track already laid.
    { piece: 'loop', side: -1 },
    { piece: 'ramp', name: 'breather', run: 6, drop: 0.6 },
    { piece: 'sweeper', degrees: -180, radius: 6, drop: 2 },
    { piece: 'cardMarker' },
    { piece: 'corkscrew', side: 1 },
    { piece: 'ramp', name: 'pen', run: 8, drop: 0.7, half: 2.6, ease: 4 },
    { piece: 'regroupGate', holdBack: 9, maxWait: TUNING.finaleGateMaxWait },
    { piece: 'pegField', run: 10, drop: 1.4, first: 2, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] },
    { piece: 'cardMarker' },
    { piece: 'finishLine', run: 12, drop: 0.8 },
  ],
};

/** The bowl on its own, to tune it. A test track, not a course. */
const BOWL: CourseData = {
  name: 'bowl',
  pieces: [
    { piece: 'startPad', run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 },
    { piece: 'ramp', run: 8, drop: 1.2, half: 2, ease: 3 },
    { piece: 'bowl' },
    { piece: 'finishLine', run: 12, drop: 1, half: 2, ease: 4 },
  ],
};

/**
 * A dry course built round the lift: down, up again, and down a second time, so it is as long as
 * the wide course in two thirds of the height. The balcony comes straight after the gate, because
 * it needs a pack; the tipping bucket is the finale, because it was the one moving piece that
 * changed who won. Working id only; the player-facing name is TODO(joel).
 */
const CLIMB: CourseData = {
  name: 'climb',
  pieces: [
    { piece: 'startPad', run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 },
    { piece: 'pegField', run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] },
    { piece: 'cardMarker' },
    { piece: 'sweeper', degrees: 180, radius: 6, drop: 2 },
    { piece: 'cardMarker' },
    { piece: 'lanes', run: 14, drop: 1.6, dividers: [-0.67, 0.67], pegs: { first: 3, gap: 2.4, count: 4, across: [-0.45, 0.45] } },
    // A speed strip down the left lane: the fast line is a choice a marble makes by where it rolls.
    { piece: 'pickup', kind: 'speed', back: 11, length: 8, across: [-1.9, -0.8] },
    { piece: 'regroupGate', holdBack: 9 },
    { piece: 'ramp', name: 'narrows', run: 5, drop: 0.7, half: 1.4, ease: 4 },
    // They blow away from the balcony's low wall. Blowing towards it, they sent 13 marbles a race
    // clean over the lower deck and off the course.
    { piece: 'fans', back: 5, length: 5, towards: -1 },
    { piece: 'cardMarker', ahead: 3 },
    { piece: 'balcony', run: 14, drop: 1, degrees: 180, radius: 1.5, turnDrop: 0.5, turnWall: TUNING.balconyTurnWall },
    // A trampoline on the upper deck, beside its low wall: a bounce here may clear it.
    { piece: 'pickup', kind: 'trampoline', back: 28.7, length: 2, across: [0.4, 1.2] },
    { piece: 'cardMarker' },
    { piece: 'sweeper', degrees: -180, radius: 6, drop: 2, half: 2, ease: 4 },
    // Felt on the outside of the bend, where the field runs wide. The inside is clear for whoever
    // holds it: on the inside, where it was first laid, two marbles a race touched it.
    { piece: 'pickup', kind: 'felt', back: 13, length: 7, across: [0.3, 1.8] },
    { piece: 'ramp', name: 'queue', run: 4, drop: 0.4 },
    { piece: 'pickup', kind: 'paint', back: 3, length: 1.2, across: [-1.9, 1.9] },
    { piece: 'lift', run: 8, climb: 3, landing: 1.5 },
    { piece: 'cardMarker' },
    { piece: 'tippingBucket', run: 10, drop: 1.2, at: 4, load: 30 },
    { piece: 'pegField', run: 10, drop: 1.4, half: 2.6, ease: 2, first: 3, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] },
    { piece: 'cardMarker' },
    { piece: 'finishLine', run: 12, drop: 0.8 },
  ],
};

/**
 * A water course: a slide round the first bend, a pool with a sluice, the balcony straight after
 * it while the field is still a pack, a second wet bend into a steep speed slide and rapids, then
 * a short hold and the bowl before the line. Working id only; the player-facing name is TODO(joel).
 */
const RIVER: CourseData = {
  name: 'river',
  pieces: [
    { piece: 'startPad', run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 },
    { piece: 'pegField', run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] },
    { piece: 'cardMarker' },
    { piece: 'sweeper', degrees: 180, radius: 6, drop: 2, wet: { depth: TUNING.flumeDepth, flow: TUNING.flumeFlow } },
    { piece: 'splashPool', run: 10, drop: 0.3 },
    { piece: 'regroupGate', holdBack: 9 },
    { piece: 'ramp', name: 'narrows', run: 5, drop: 0.7, half: 1.4, ease: 4 },
    // A speed strip on the side away from the balcony's low wall: the fast line is the safe one.
    { piece: 'pickup', kind: 'speed', back: 4.5, length: 4, across: [-1.3, -0.4] },
    { piece: 'cardMarker', ahead: 3 },
    { piece: 'balcony', run: 14, drop: 1, degrees: 180, radius: 1.5, turnDrop: 0.5, turnWall: TUNING.balconyTurnWall },
    // Marbles leave a pool too gently to shove each other over the low wall: under 1% skipped.
    // The trampoline beside it is what makes the gamble here.
    { piece: 'pickup', kind: 'trampoline', back: 28.7, length: 2, across: [0.4, 1.2] },
    { piece: 'pickup', kind: 'paint', back: 3, length: 1.2, across: [-1.3, 1.3] },
    { piece: 'cardMarker' },
    { piece: 'sweeper', degrees: -180, radius: 6, drop: 2, half: 2, ease: 4, wet: { depth: TUNING.flumeDepth, flow: TUNING.flumeFlow } },
    // The speed slide: steep, straight and wet. Tall walls, because nothing on a course is faster.
    { piece: 'ramp', name: 'slide', run: 12, drop: 3, wet: { depth: TUNING.flumeDepth, flow: 8, wall: TUNING.outsideWallHeight } },
    // Rapids: pegs in running water, to take the speed off again.
    { piece: 'pegField', name: 'rapids', run: 10, drop: 0.8, first: 2.5, rowGap: 1.8, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]], wet: { depth: TUNING.flumeDepth, flow: 4, wall: TUNING.outsideWallHeight } },
    { piece: 'fans', back: 8, length: 6, towards: -1 },
    // A short hold, so the leaders go into the bowl together. Alone, a leader passes straight through it.
    { piece: 'regroupGate', holdBack: 9, maxWait: TUNING.finaleGateMaxWait },
    { piece: 'cardMarker' },
    { piece: 'bowl', side: 1 },
    { piece: 'cardMarker' },
    { piece: 'finishLine', run: 12, drop: 1, half: 2.6, ease: 4 },
  ],
};

/** Every course above, by its working id: what the editor offers to start from. */
export const COURSES: Record<string, CourseData> = { wide: WIDE, machines: MACHINES, water: WATER, climb: CLIMB, river: RIVER, stunt: STUNT, funnel: FUNNEL, sprint: SPRINT, bowl: BOWL };

export const wideCourse = (): Track => buildCourseData(WIDE);
export const machineCourse = (): Track => buildCourseData(MACHINES);
export const waterCourse = (): Track => buildCourseData(WATER);
export const enduranceFunnel = (): Track => buildCourseData(FUNNEL);
export const sprintCourse = (): Track => buildCourseData(SPRINT);
export const stuntCourse = (): Track => buildCourseData(STUNT);
export const bowlTrack = (): Track => buildCourseData(BOWL);
export const climbCourse = (): Track => buildCourseData(CLIMB);
export const riverCourse = (): Track => buildCourseData(RIVER);
