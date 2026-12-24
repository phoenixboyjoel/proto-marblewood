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
