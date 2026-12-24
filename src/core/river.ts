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

/** The battery on the inside bank of the river's first long bend: its guns, and the stretch it fires on, by how far along the course. */
export interface RiverBattery {
  guns: V3[];
  from: number;
  to: number;
}

/**
 * The boat track's cannons (`boatTrack.cannons`): two guns on the inside bank of the first long
 * bend, where the river is widest before the pool, firing on the leaders while the first of them
 * is in it. Null for a course without that bend.
 */
export function riverBattery(track: Track): RiverBattery | null {
  const from = track.marks.sweeper;
  const to = track.marks.pinch;
  if (from === undefined || to === undefined) return null;
  const C = TUNING.boatTrack.cannons;
  const at = (d: number) => track.samples[Math.max(0, Math.min(track.samples.length - 1, Math.round(d / TUNING.sampleSpacing)))];
  const mid = (from + to) / 2;
  const a = at(mid - 3).tan;
  const b = at(mid + 3).tan;
  const s = at(mid);
  // The inside of the bend, the way the river turns: the boats run down its outside (the
  // thalweg), and the race camera goes round out there, where a gun stood across the picture.
  const out = Math.sign((b[0] - a[0]) * s.side[0] + (b[2] - a[2]) * s.side[2]) || 1;
  const guns = C.at.map((share): V3 => {
    const p = at(from + (to - from) * share);
    const off = (p.half + C.off) * out;
    return [p.pos[0] + p.side[0] * off, p.pos[1] + C.lift, p.pos[2] + p.side[2] * off];
  });
  return { guns, from: from - C.early, to };
}
