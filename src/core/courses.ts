import {
  balcony,
  bowl,
  buildCourse,
  cardMarker,
  cascade,
  corkscrew,
  fans,
  finishLine,
  flume,
  helix,
  jump,
  lanes,
  lift,
  loop,
  pegField,
  pendulums,
  pickup,
  ramp,
  regroupGate,
  spinners,
  splashPool,
  squeeze,
  startPad,
  sweeper,
  tippingBucket,
  wet,
} from './pieces.ts';
import type { Track } from './track.ts';
import { TUNING } from './tuning.ts';

/**
 * The first course built for a full field: 300 marbles start together and race. Nowhere is it
 * narrower than six marbles, so it never funnels the field into one lane. Working id only; the
 * player-facing name is TODO(joel).
 */
export function wideCourse(): Track {
  return buildCourse('wide', [0, 30, 0], [
    startPad({ run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 }),
    // Every gap a marble could enter is at least 1.7 marbles wide, between pegs and from peg to
    // wall. A gap of about one marble is a trap: the first layout wedged six marbles for good.
    pegField({ run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] }),
    cardMarker(),
    sweeper({ degrees: 180, radius: 6, drop: 2 }),
    cardMarker(),
    lanes({ run: 14, drop: 1.6, dividers: [-0.67, 0.67], pegs: { first: 3, gap: 2.4, count: 4, across: [-0.28, 0.28] } }),
    // The dam: leaders wait at the end of the lanes until most of the field is with them.
    regroupGate({ holdBack: 9 }),
    cascade({ steps: 4, tread: 1.6, treadDrop: 0.06, riser: 0.5, riserDrop: 0.6, exitHalf: 1.4, taperFrom: 6 }),
    // The risky line: over the upper deck's low wall and onto the deck below, further on.
    // The marker is where the low wall begins, so a Hop played for it has a chance.
    cardMarker({ ahead: 3 }),
    balcony({ run: 14, drop: 1, degrees: 180, radius: 1.5, turnDrop: 0.5 }),
    cardMarker(),
    squeeze({ run: 8, drop: 0.9, half: 1.2, ease: 7 }),
    helix({ degrees: -360, radius: 4, drop: 4, half: 1.6, ease: 4 }),
    cardMarker(),
    // The finale. Without it nothing changes place after the balcony. A short second hold bunches
    // the leaders, and the pegs straight after it decide which of them wins. Pegs alone do
    // nothing here: the field arrives strung out and passes through them in order.
    ramp({ name: 'pen', run: 8, drop: 0.7, half: 2.6, ease: 4 }),
    regroupGate({ holdBack: 9, maxWait: TUNING.finaleGateMaxWait }),
    pegField({ run: 10, drop: 1.4, first: 2, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] }),
    // The last marker: whatever is played here is played for the line.
    cardMarker(),
    finishLine({ run: 12, drop: 0.8 }),
  ]);
}

/**
 * The course for the moving pieces: spinners, a paddle lift, pendulums and a tipping bucket, one
 * after another so the race report can say what each does to the field. Working id only; the
 * player-facing name is TODO(joel).
 */
export function machineCourse(): Track {
  return buildCourse('machines', [0, 30, 0], [
    startPad({ run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 }),
    // Where the wide course has its first peg field. An arm's tip is 1.75 marbles from a wall.
    spinners({ run: 10, drop: 1.4, rows: [{ at: 3.5, across: [-1.3, 1.3] }, { at: 6.5, across: [0] }] }),
    cardMarker(),
    sweeper({ degrees: 180, radius: 6, drop: 2, half: 2, ease: 3 }),
    cardMarker(),
    ramp({ name: 'queue', run: 6, drop: 0.8 }),
    lift({ run: 8, climb: 3, landing: 1.5 }),
    cardMarker(),
    pendulums({ run: 12, drop: 1.6, at: [3, 6, 9] }),
    sweeper({ degrees: -180, radius: 6, drop: 2 }),
    cardMarker(),
    tippingBucket({ run: 10, drop: 1.2, at: 4, load: 30 }),
    pegField({ run: 10, drop: 1.4, half: 2.6, ease: 2, first: 3, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] }),
    cardMarker(),
    finishLine({ run: 12, drop: 0.8 }),
  ]);
}

/**
 * The water spike: the wide course with a flume where its lanes were, a splash pool with a sluice
 * at its lip where its middle gate was, and a bowl where its steps were. Working id only; the
 * player-facing name is TODO(joel).
 */
export function waterCourse(): Track {
  return buildCourse('water', [0, 30, 0], [
    startPad({ run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 }),
    pegField({ run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] }),
    cardMarker(),
    sweeper({ degrees: 180, radius: 6, drop: 2 }),
    cardMarker(),
    // Nearly level: the current does the carrying.
    flume({ run: 14, drop: 0.7 }),
    splashPool({ run: 10, drop: 0.3 }),
    // A sluice at the pool's lip. On its own the pool slows each marble and regroups nobody.
    regroupGate({ holdBack: 9 }),
    // Where the wide course has its steps. The pan narrows to the balcony's width on the way out.
    bowl({ side: -1 }),
    ramp({ name: 'chute', run: 6, drop: 0.8, half: 1.4, ease: 5 }),
    cardMarker({ ahead: 3 }),
    balcony({ run: 14, drop: 1, degrees: 180, radius: 1.5, turnDrop: 0.5 }),
    cardMarker(),
    squeeze({ run: 8, drop: 0.9, half: 1.2, ease: 7 }),
    helix({ degrees: -360, radius: 4, drop: 4, half: 1.6, ease: 4 }),
    cardMarker(),
    ramp({ name: 'pen', run: 8, drop: 0.7, half: 2.6, ease: 4 }),
    regroupGate({ holdBack: 9, maxWait: TUNING.finaleGateMaxWait }),
    pegField({ run: 10, drop: 1.4, first: 2, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] }),
    cardMarker(),
    finishLine({ run: 12, drop: 0.8 }),
  ]);
}

/**
 * Funnel endurance: the field pours into a wide shallow bowl with a small hole and a swirl that
 * runs down. Whoever drops last has won. Raced by the endurance format (src/core/formats.ts).
 */
export function enduranceFunnel(): Track {
  return buildCourse('funnel', [0, 30, 0], [
    startPad({ run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 }),
    ramp({ run: 6, drop: 0.9, half: 2, ease: 3 }),
    bowl({ shape: TUNING.funnel }),
    finishLine({ run: 6, drop: 0.6, half: 2, ease: 3 }),
  ]);
}

/** A short course for the relay: a leg is about a quarter of a race. No gate: a gate waits for a field, and a relay has none. */
export function sprintCourse(): Track {
  return buildCourse('sprint', [0, 30, 0], [
    startPad({ run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 }),
    pegField({ run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] }),
    sweeper({ degrees: 180, radius: 6, drop: 2 }),
    ramp({ name: 'dash', run: 10, drop: 1.2 }),
    finishLine({ run: 8, drop: 0.7 }),
  ]);
}

/**
 * A dry course built round the three pieces that leave the ground: a jump, a loop and a
 * corkscrew. It has no gate in the middle: a gate in front of a loop sends a pack through it,
 * and a pack drops three times as many marbles off the top and costs steps over budget. The one
 * hold is the short one before the last pegs. The floor is seven marbles wide from the jump to
 * the pen, because that is the width the loop and the corkscrew clear themselves by. Working id
 * only; the player-facing name is TODO(joel).
 */
export function stuntCourse(): Track {
  return buildCourse('stunt', [0, 30, 0], [
    startPad({ run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 }),
    pegField({ run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] }),
    cardMarker(),
    sweeper({ degrees: 180, radius: 6, drop: 2 }),
    cardMarker(),
    jump({ run: 8, drop: 1.6, landing: 8, landingDrop: 0.8, half: 1.4, ease: 6 }),
    ramp({ name: 'runin', run: 6, drop: 0.8 }),
    cardMarker(),
    // Both wind away from the track already laid.
    loop({ side: -1 }),
    ramp({ name: 'breather', run: 6, drop: 0.6 }),
    sweeper({ degrees: -180, radius: 6, drop: 2 }),
    cardMarker(),
    corkscrew({ side: 1 }),
    ramp({ name: 'pen', run: 8, drop: 0.7, half: 2.6, ease: 4 }),
    regroupGate({ holdBack: 9, maxWait: TUNING.finaleGateMaxWait }),
    pegField({ run: 10, drop: 1.4, first: 2, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] }),
    cardMarker(),
    finishLine({ run: 12, drop: 0.8 }),
  ]);
}

/** The bowl on its own, to tune it. A test track, not a course. */
export function bowlTrack(): Track {
  return buildCourse('bowl', [0, 30, 0], [
    startPad({ run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 }),
    ramp({ run: 8, drop: 1.2, half: 2, ease: 3 }),
    bowl(),
    finishLine({ run: 12, drop: 1, half: 2, ease: 4 }),
  ]);
}

/**
 * A dry course built round the lift: down, up again, and down a second time, so it is as long as
 * the wide course in two thirds of the height. The balcony comes straight after the gate, because
 * it needs a pack; the tipping bucket is the finale, because it was the one moving piece that
 * changed who won. Working id only; the player-facing name is TODO(joel).
 */
export function climbCourse(): Track {
  return buildCourse('climb', [0, 30, 0], [
    startPad({ run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 }),
    pegField({ run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] }),
    cardMarker(),
    sweeper({ degrees: 180, radius: 6, drop: 2 }),
    cardMarker(),
    lanes({ run: 14, drop: 1.6, dividers: [-0.67, 0.67], pegs: { first: 3, gap: 2.4, count: 4, across: [-0.28, 0.28] } }),
    // A speed strip down the left lane: the fast line is a choice a marble makes by where it rolls.
    pickup('speed', { back: 11, length: 8, across: [-1.9, -0.8] }),
    regroupGate({ holdBack: 9 }),
    ramp({ name: 'narrows', run: 5, drop: 0.7, half: 1.4, ease: 4 }),
    // They blow away from the balcony's low wall. Blowing towards it, they sent 13 marbles a race
    // clean over the lower deck and off the course.
    fans({ back: 5, length: 5, towards: -1 }),
    cardMarker({ ahead: 3 }),
    balcony({ run: 14, drop: 1, degrees: 180, radius: 1.5, turnDrop: 0.5 }),
    // A trampoline on the upper deck, beside its low wall: a bounce here may clear it.
    pickup('trampoline', { back: 28.7, length: 2, across: [0.4, 1.2] }),
    cardMarker(),
    sweeper({ degrees: -180, radius: 6, drop: 2, half: 2, ease: 4 }),
    // Felt on the outside of the bend, where the field runs wide. The inside is clear for whoever
    // holds it: on the inside, where it was first laid, two marbles a race touched it.
    pickup('felt', { back: 13, length: 7, across: [0.3, 1.8] }),
    ramp({ name: 'queue', run: 4, drop: 0.4 }),
    pickup('paint', { back: 3, length: 1.2, across: [-1.9, 1.9] }),
    lift({ run: 8, climb: 3, landing: 1.5 }),
    cardMarker(),
    tippingBucket({ run: 10, drop: 1.2, at: 4, load: 30 }),
    pegField({ run: 10, drop: 1.4, half: 2.6, ease: 2, first: 3, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] }),
    cardMarker(),
    finishLine({ run: 12, drop: 0.8 }),
  ]);
}

/**
 * A water course: a slide round the first bend, a pool with a sluice, the balcony straight after
 * it while the field is still a pack, a second wet bend into a steep speed slide and rapids, then
 * a short hold and the bowl before the line. Working id only; the player-facing name is TODO(joel).
 */
export function riverCourse(): Track {
  return buildCourse('river', [0, 30, 0], [
    startPad({ run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 }),
    pegField({ run: 10, drop: 1.4, half: 2, ease: 3, first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] }),
    cardMarker(),
    wet({ depth: TUNING.flumeDepth, flow: TUNING.flumeFlow }, sweeper({ degrees: 180, radius: 6, drop: 2 })),
    splashPool({ run: 10, drop: 0.3 }),
    regroupGate({ holdBack: 9 }),
    ramp({ name: 'narrows', run: 5, drop: 0.7, half: 1.4, ease: 4 }),
    // A speed strip on the side away from the balcony's low wall: the fast line is the safe one.
    pickup('speed', { back: 4.5, length: 4, across: [-1.3, -0.4] }),
    cardMarker({ ahead: 3 }),
    balcony({ run: 14, drop: 1, degrees: 180, radius: 1.5, turnDrop: 0.5 }),
    // Marbles leave a pool too gently to shove each other over the low wall: under 1% skipped.
    // The trampoline beside it is what makes the gamble here.
    pickup('trampoline', { back: 28.7, length: 2, across: [0.4, 1.2] }),
    pickup('paint', { back: 3, length: 1.2, across: [-1.3, 1.3] }),
    cardMarker(),
    wet({ depth: TUNING.flumeDepth, flow: TUNING.flumeFlow }, sweeper({ degrees: -180, radius: 6, drop: 2, half: 2, ease: 4 })),
    // The speed slide: steep, straight and wet. Tall walls, because nothing on a course is faster.
    wet({ depth: TUNING.flumeDepth, flow: 8, wall: TUNING.outsideWallHeight }, ramp({ name: 'slide', run: 12, drop: 3 })),
    // Rapids: pegs in running water, to take the speed off again.
    wet(
      { depth: TUNING.flumeDepth, flow: 4, wall: TUNING.outsideWallHeight },
      pegField({ name: 'rapids', run: 10, drop: 0.8, first: 2.5, rowGap: 1.8, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] }),
    ),
    fans({ back: 8, length: 6, towards: -1 }),
    // A short hold, so the leaders go into the bowl together. Alone, a leader passes straight through it.
    regroupGate({ holdBack: 9, maxWait: TUNING.finaleGateMaxWait }),
    cardMarker(),
    bowl({ side: 1 }),
    cardMarker(),
    finishLine({ run: 12, drop: 1, half: 2.6, ease: 4 }),
  ]);
}
