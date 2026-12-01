/**
 * Spike 2: the progress, skip and reset rules on a track built to confuse them.
 * Run with `npm run skip`. Prints one line per check and exits 1 if any fails.
 */
import { SKIP_POINTS, buildScenario } from '../src/core/scenarios.ts';
import { TUNING } from '../src/core/tuning.ts';
import { loadRapier, Race } from '../src/core/world.ts';

const R = await loadRapier('compat');
const track = buildScenario('skip');
const HZ = TUNING.simHz;
let failed = 0;
const check = (name: string, ok: boolean, detail: string): void => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} - ${detail}`);
};
const segOf = (sample: number): string => (sample < 0 ? '-' : track.segmentIds[track.samples[sample].seg]);
/** `remaining` at the end of the head segment, and where the tail first passes the crossing. */
const headEnd = track.samples[track.ranges[track.segmentIds.indexOf('head')][1] - 1].remaining;
const crossingFirstPass = Math.max(
  ...track.samples.filter((s) => Math.hypot(s.pos[0] - SKIP_POINTS.crossing[0], s.pos[2] - SKIP_POINTS.crossing[2]) < 0.2).map((s) => s.remaining),
);

// 1. A clean race: everyone finishes, nobody's progress is read off the wrong deck.
{
  const count = 24;
  const race = new Race(R, track, { count, seed: 'clean' });
  let wrongDeck = 0;
  let backwards = 0;
  let wrongArm = 0;
  const where: string[] = [];
  const branch = new Map<number, string>();
  const last = race.states.map((s) => s.remaining);
  // Two minutes. The tail is 26 units of dead-level floor one marble wide, which no course has:
  // most of the field is carried over it, and the last few are left to cross it on the shake
  // alone, at half a unit a second. Since only the front of a jam is sent up by the shake (rule
  // 31) 21 of 24 are home in 47 s, where it was 73 s, and the last takes 95 s, where it was 84 s;
  // 105 s since a marble thrown back has longer before it is reset (rule 42).
  for (let t = 0; t < 120 * HZ && race.finishOrder.length < count; t++) {
    const resetsBefore = race.states.map((s) => s.resets);
    race.step();
    for (let i = 0; i < count; i++) {
      const st = race.states[i];
      if (st.finishedTick >= 0 || st.sample < 0 || st.airTicks > 0 || st.hoverTicks > 0) continue;
      const s = track.samples[st.sample];
      const floorY = race.positions[i * 3 + 1] - TUNING.marbleRadius;
      // On the surface, the matched sample must be at the marble's own height.
      if (Math.abs(s.pos[1] - floorY) > 0.45) wrongDeck++;
      const seg = segOf(st.sample);
      if (seg === 'left' || seg === 'right') branch.set(i, seg);
      // Rolling back a little is fine; a jump backwards without a reset is a mismatch.
      const c = SKIP_POINTS.crossing;
      const atCrossing = Math.hypot(race.positions[i * 3] - c[0], race.positions[i * 3 + 2] - c[2]) < 1.5;
      if (st.resets === resetsBefore[i] && st.remaining > last[i] + 3 && atCrossing) {
        // A marble that turns onto the other arm of the open crossing really is back on the
        // earlier stretch (or, the other way, has cut the corner). The progress is right.
        wrongArm++;
      } else if (st.resets === resetsBefore[i] && st.remaining > last[i] + 3) {
        backwards++;
        if (where.length < 3) {
          const p = [0, 1, 2].map((k) => race.positions[i * 3 + k].toFixed(1)).join(', ');
          where.push(`${last[i].toFixed(1)} -> ${st.remaining.toFixed(1)} at (${p}) on ${seg}`);
        }
      }
      last[i] = st.remaining;
    }
  }
  const resets = race.states.reduce((n, s) => n + s.resets, 0);
  const lefts = [...branch.values()].filter((b) => b === 'left').length;
  check(
    'clean race finishes',
    race.finishOrder.length === count,
    `${race.finishOrder.length}/${count} finished in ${(race.tick / HZ).toFixed(1)} s, ${resets} resets, ${race.nudgeCount} nudges, ${wrongArm} took the wrong arm at the crossing`,
  );
  check('progress read from the right deck', wrongDeck === 0, `${wrongDeck} ticks matched to a deck at another height`);
  check('no backward jumps', backwards === 0, `${backwards} jumps back of more than 3 units without a reset${where.length ? ': ' + where.join('; ') : ''}`);
  console.log(`      fork split in that race: left ${lefts}, right ${branch.size - lefts}`);
  race.free();
}

// 1b. Each branch of the fork is recognised as itself. (Which way a marble goes is chaotic, so
//     this puts one in each branch rather than hoping the race does.)
for (const [want, x] of [
  ['left', 0.7],
  ['right', -1.1],
] as const) {
  // Roll to the end of the head segment first: a jump from deck 1 would be over the skip cap.
  const race = rollUntil((r) => segOf(r.states[0].sample) === 'head' && r.states[0].remaining < headEnd + 3);
  race.teleport(0, [x, 8.1, 10], [0, 0, 2]);
  for (let t = 0; t < HZ / 2; t++) race.step();
  const got = segOf(race.states[0].sample);
  for (let t = 0; t < 60 * HZ && race.states[0].finishedTick < 0; t++) race.step();
  check(`${want} branch is recognised`, got === want && race.states[0].finishedTick >= 0, `matched ${got}, finished ${race.states[0].finishedTick >= 0}`);
  race.free();
}

/** Run one marble until `when` is true, then hand control to the caller. */
function rollUntil(when: (race: Race) => boolean, nudges = true): Race {
  const race = new Race(R, track, { count: 1, seed: 'solo', nudges });
  for (let t = 0; t < 60 * HZ; t++) {
    race.step();
    if (when(race)) return race;
  }
  throw new Error('The marble never got there');
}

/** Run one marble until it is rolling on deck 1, then hand control to the caller. */
function onDeck1(skips: 'legal' | 'off', nudges = true): Race {
  const race = new Race(R, track, { count: 1, seed: 'solo', rules: { skips }, nudges });
  for (let t = 0; t < 30 * HZ; t++) {
    race.step();
    if (race.positions[2] > SKIP_POINTS.deck1Mid[2] && race.positions[1] > SKIP_POINTS.deck1FloorY[0]) return race;
  }
  throw new Error('The marble never reached deck 1');
}

// 2. Knocked from deck 1 onto deck 2 below: the gain is kept.
{
  const race = onDeck1('legal');
  const before = race.states[0].remaining;
  race.teleport(0, SKIP_POINTS.aboveDeck2, [0, 0, -2]);
  for (let t = 0; t < HZ; t++) race.step();
  const st = race.states[0];
  const gain = before - st.remaining;
  check('skip is kept', st.skips === 1 && st.resets === 0 && gain > 8, `gained ${gain.toFixed(1)} units, skips ${st.skips}, resets ${st.resets}`);
  for (let t = 0; t < 60 * HZ && st.finishedTick < 0; t++) race.step();
  check('skipper still finishes', st.finishedTick >= 0, `finished at ${(st.finishedTick / HZ).toFixed(1)} s`);
  race.free();
}

// 3. Same knock with skips off: sent back to the checkpoint it had before.
{
  const race = onDeck1('off');
  const before = race.states[0].remaining;
  race.teleport(0, SKIP_POINTS.aboveDeck2, [0, 0, -2]);
  for (let t = 0; t < HZ; t++) race.step();
  const st = race.states[0];
  check(
    'skips off sends the marble back',
    st.resets === 1 && st.lastReset === 'skip-off' && st.remaining >= before - 0.5,
    `reset ${st.lastReset}, now ${st.remaining.toFixed(1)} left (was ${before.toFixed(1)})`,
  );
  race.free();
}

// 4. Knocked off the course entirely: reset at a checkpoint no further on than it had reached.
{
  const race = onDeck1('legal');
  const before = race.states[0].best;
  race.teleport(0, SKIP_POINTS.offCourse);
  for (let t = 0; t < 3 * HZ && race.states[0].resets === 0; t++) race.step();
  const st = race.states[0];
  check(
    'falling to the floor resets',
    st.resets === 1 && st.lastReset === 'kill' && st.remaining >= before && st.remaining - before <= TUNING.checkpointSpacing + 0.5,
    `reset ${st.lastReset}, checkpoint is ${(st.remaining - before).toFixed(1)} units behind the best point`,
  );
  for (let t = 0; t < 90 * HZ && st.finishedTick < 0; t++) race.step();
  check('reset marble still finishes', st.finishedTick >= 0, `finished at ${(st.finishedTick / HZ).toFixed(1)} s`);
  race.free();
}

// 5. Dead stop on the level crossing, with the anti-jam shake off: reset after the no-progress
//    limit. (With the shake on, the marble is freed before the limit; the clean race covers that.)
{
  // Roll to just before the crossing, so stopping the marble there is not itself a skip.
  const race = rollUntil((r) => segOf(r.states[0].sample) === 'tail' && r.states[0].remaining < crossingFirstPass + 2, false);
  const p = SKIP_POINTS.crossing;
  race.teleport(0, [p[0], p[1] + TUNING.marbleRadius + 0.02, p[2]]);
  let resetAt = -1;
  const from = race.tick;
  for (let t = 0; t < 8 * HZ; t++) {
    race.step();
    if (race.states[0].lastReset === 'stuck') {
      resetAt = (race.tick - from) / HZ;
      break;
    }
  }
  check('a stalled marble is reset', resetAt > 0 && Math.abs(resetAt - TUNING.noProgressSeconds) < 1.5, `reset after ${resetAt.toFixed(1)} s`);
  race.free();
}

console.log(failed === 0 ? '\nAll checks passed.' : `\n${failed} check(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
