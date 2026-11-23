import { balcony, buildCourse, cascade, finishLine, helix, lanes, pegField, ramp, regroupGate, squeeze, startPad, sweeper } from './pieces.ts';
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
    sweeper({ degrees: 180, radius: 6, drop: 2 }),
    lanes({ run: 14, drop: 1.6, dividers: [-0.67, 0.67], pegs: { first: 3, gap: 2.4, count: 4, across: [-0.28, 0.28] } }),
    // The dam: leaders wait at the end of the lanes until most of the field is with them.
    regroupGate({ holdBack: 9 }),
    cascade({ steps: 4, tread: 1.6, treadDrop: 0.06, riser: 0.5, riserDrop: 0.6, exitHalf: 1.4, taperFrom: 6 }),
    // The risky line: over the upper deck's low wall and onto the deck below, further on.
    balcony({ run: 14, drop: 1, degrees: 180, radius: 1.5, turnDrop: 0.5 }),
    squeeze({ run: 8, drop: 0.9, half: 1.2, ease: 7 }),
    helix({ degrees: -360, radius: 4, drop: 4, half: 1.6, ease: 4 }),
    // The finale. Without it nothing changes place after the balcony. A short second hold bunches
    // the leaders, and the pegs straight after it decide which of them wins. Pegs alone do
    // nothing here: the field arrives strung out and passes through them in order.
    ramp({ name: 'pen', run: 8, drop: 0.7, half: 2.6, ease: 4 }),
    regroupGate({ holdBack: 9, maxWait: TUNING.finaleGateMaxWait }),
    pegField({ run: 10, drop: 1.4, first: 2, rowGap: 1.6, count: 4, rows: [[-1.56, -0.52, 0.52, 1.56], [-1.04, 0, 1.04]] }),
    finishLine({ run: 12, drop: 0.8 }),
  ]);
}
