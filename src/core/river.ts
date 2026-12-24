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
 * The boat track's geyser, `boatTrack.geyser.at` units along the balcony's upper deck and
 * `across` from its middle towards the low bank, over which the lower deck runs; or null for a
 * course without a balcony. Its throw is worth what comes after it, so it goes after the holds
 * (rule 13's lesson at sea).
 */
export function riverGeyser(track: Track): RiverGeyser | null {
  const deck = track.marks.deckA;
  const lower = track.marks.deckB;
  if (deck === undefined || lower === undefined) return null;
  const G = TUNING.boatTrack.geyser;
  const distance = deck + G.at;
  const at = (d: number) => track.samples[Math.max(0, Math.min(track.samples.length - 1, Math.round(d / TUNING.sampleSpacing)))];
  const s = at(distance);
  // Which side the lower deck is on, by the point on it beside the geyser (as far from the turn
  // on the other side): towards it is towards the low bank.
  const b = at(lower + Math.max(0, (track.marks.hairpin ?? lower) - distance)).pos;
  const toward = Math.sign((b[0] - s.pos[0]) * s.side[0] + (b[2] - s.pos[2]) * s.side[2]) || 1;
  const across = G.across * toward;
  return { at: [s.pos[0] + s.side[0] * across, s.pos[1] + s.side[1] * across, s.pos[2] + s.side[2] * across], up: s.nrm, distance };
}

/** The river's battery: its guns, and the stretch it fires on, by how far along the course. */
export interface RiverBattery {
  guns: V3[];
  from: number;
  to: number;
}

/**
 * The boat track's cannons (`boatTrack.cannons`): two guns on the high bank of the straight run
 * from the kraken's bend to the geyser, firing on whatever boats are on it. The kraken lets the
 * whole field go together just before it, so they fire into a crowd, and nothing after them but
 * the geyser undoes what they do. In the first long bend, as they stood at first, the kraken's
 * hold gathered up everything they had done (Joel, 2026-12-24: "cannon does nothing on the
 * track it feels"). Null for a course without that run.
 */
export function riverBattery(track: Track): RiverBattery | null {
  const geyser = riverGeyser(track);
  const out = track.marks.out;
  const lower = track.marks.deckB;
  if (!geyser || out === undefined || lower === undefined) return null;
  const C = TUNING.boatTrack.cannons;
  const at = (d: number) => track.samples[Math.max(0, Math.min(track.samples.length - 1, Math.round(d / TUNING.sampleSpacing)))];
  const from = out - C.before;
  const to = geyser.distance - TUNING.boatTrack.geyser.radius - C.clear;
  // Away from the lower deck: the guns stand on the high bank, and fire across the run towards
  // the low one, so what they knock aside is knocked towards the lower deck, as the geyser's is.
  const beside = at(lower + Math.max(0, (track.marks.hairpin ?? lower) - geyser.distance)).pos;
  const guns = C.at.map((share): V3 => {
    const p = at(from + (to - from) * share);
    const away = -(Math.sign((beside[0] - p.pos[0]) * p.side[0] + (beside[2] - p.pos[2]) * p.side[2]) || 1);
    const off = (p.half + C.off) * away;
    return [p.pos[0] + p.side[0] * off, p.pos[1] + C.lift, p.pos[2] + p.side[2] * off];
  });
  return { guns, from, to };
}

/** Where the river's kraken rises: the middle of its band, the way the river runs there, and how far along the course it is. */
export interface RiverKraken {
  at: V3;
  dir: number;
  distance: number;
  half: number;
}

/**
 * The boat track's kraken (`boatTrack.kraken`), `at` of the way round the second long bend, or
 * null for a course without it. Its throw is undone by nothing after it but the geyser's.
 */
export function riverKraken(track: Track): RiverKraken | null {
  const from = track.marks.sweeper2;
  const to = track.marks.out;
  if (from === undefined || to === undefined) return null;
  const distance = from + (to - from) * TUNING.boatTrack.kraken.at;
  const s = track.samples[Math.max(0, Math.min(track.samples.length - 1, Math.round(distance / TUNING.sampleSpacing)))];
  return { at: s.pos, dir: Math.atan2(s.tan[0], s.tan[2]), distance, half: s.half };
}
