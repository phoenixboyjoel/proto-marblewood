import type { Track } from './track.ts';
import { TUNING } from './tuning.ts';
import type { V3 } from './vec.ts';

/**
 * Where the boat track's hazards stand, worked out from the course alone, so the race
 * (`RaftRun` in rafts.ts) and the Stage place them alike. Nothing here needs the physics.
 */

/** Where a river's whirlpool turns: its middle on the water's floor, the way up there, and how far along the course it is. */
export interface RiverWhirl {
  at: V3;
  up: V3;
  distance: number;
}

/**
 * The boat track's whirlpool, in the middle of its pool (`boatTrack.whirl`), or null for a
 * course with no pool. The race and the Stage both place it from this.
 */
export function riverWhirl(track: Track): RiverWhirl | null {
  const pool = track.marks.pool;
  if (pool === undefined) return null;
  const distance = pool + TUNING.boatTrack.whirl.at;
  const k = Math.max(0, Math.min(track.samples.length - 1, Math.round(distance / TUNING.sampleSpacing)));
  const s = track.samples[k];
  return { at: s.pos, up: s.nrm, distance };
}

/** Where a river's geyser stands: on the water's floor, the way up there, and how far along the course it is. */
export interface RiverGeyser {
  at: V3;
  up: V3;
  distance: number;
}

/**
 * The boat track's geyser, `boatTrack.geyser.at` units into the run to the line and `across`
 * from its middle, or null for a course without that run. Its throw is worth what comes after
 * it, so it goes after the whirlpool (rule 13's lesson at sea).
 */
export function riverGeyser(track: Track): RiverGeyser | null {
  const out = track.marks.out;
  if (out === undefined) return null;
  const G = TUNING.boatTrack.geyser;
  const distance = out + G.at;
  const k = Math.max(0, Math.min(track.samples.length - 1, Math.round(distance / TUNING.sampleSpacing)));
  const s = track.samples[k];
  return { at: [s.pos[0] + s.side[0] * G.across, s.pos[1] + s.side[1] * G.across, s.pos[2] + s.side[2] * G.across], up: s.nrm, distance };
}
