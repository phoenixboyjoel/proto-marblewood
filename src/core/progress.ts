import { TUNING } from './tuning.ts';
import { inBox, type Track } from './track.ts';
import { dot, len, type V3 } from './vec.ts';

/**
 * Where a marble is in the race. Progress comes from the track surface the marble is touching,
 * not from the nearest point in space, so stacked decks, forks and crossings cannot be confused.
 * It freezes in the air and is picked up again on landing: land further down and you keep it.
 */
export interface MarbleState {
  /** Path sample the marble last stood on, or -1 before it first touches the track. */
  sample: number;
  remaining: number;
  /** Smallest `remaining` reached since the last reset. */
  best: number;
  checkpoint: number;
  airTicks: number;
  noGainTicks: number;
  hoverTicks: number;
  finishedTick: number;
  resets: number;
  skips: number;
  skipGain: number;
  lastReset: ResetReason | null;
}

export type ResetReason = 'kill' | 'stuck' | 'skip-off';
export type ProgressEvent = 'none' | 'finished' | ResetReason;

export interface Rules {
  skips: 'legal' | 'off';
}

export function newMarbleState(track: Track): MarbleState {
  return {
    sample: -1,
    remaining: track.length,
    best: track.length,
    checkpoint: 0,
    airTicks: 0,
    noGainTicks: 0,
    hoverTicks: 0,
    finishedTick: -1,
    resets: 0,
    skips: 0,
    skipGain: 0,
    lastReset: null,
  };
}

/** The path sample a marble on the track surface belongs to, or -1 if none is close enough. */
export function matchSample(track: Track, pos: V3, vel: V3, st: MarbleState): number {
  const weight = TUNING.grabVerticalWeight - 1;
  const r = TUNING.marbleRadius;
  const continuing = st.sample >= 0 && st.airTicks < TUNING.airTicksForLanding;
  const prevSeg = continuing ? track.samples[st.sample].seg : -1;

  let bestAny = -1;
  let bestAnyD = Infinity;
  let bestCont = -1;
  let bestContD = Infinity;
  const speed = len(vel);

  for (const i of track.near(pos)) {
    const s = track.samples[i];
    // Offset from where a marble resting on this sample would be. Distance along the surface
    // normal counts extra, so a deck above or below is never mistaken for this one, and it is
    // the track's own normal, so this still works upside down in a loop.
    const dx = pos[0] - (s.pos[0] + s.nrm[0] * r);
    const dy = pos[1] - (s.pos[1] + s.nrm[1] * r);
    const dz = pos[2] - (s.pos[2] + s.nrm[2] * r);
    const off = dx * s.nrm[0] + dy * s.nrm[1] + dz * s.nrm[2];
    const k = off * weight;
    let d = Math.hypot(dx + s.nrm[0] * k, dy + s.nrm[1] * k, dz + s.nrm[2] * k);
    if (d > TUNING.grabRadius) continue;
    // Where two runs share ground, lean towards the one the marble is travelling along.
    if (speed > 0.5) d -= 0.1 * (dot(vel, s.tan) / speed);
    if (d < bestAnyD) {
      bestAnyD = d;
      bestAny = i;
    }
    if (
      continuing &&
      (s.seg === prevSeg || track.neighbours[prevSeg].includes(s.seg)) &&
      Math.abs(s.remaining - st.remaining) <= TUNING.continuityWindow &&
      d < bestContD
    ) {
      bestContD = d;
      bestCont = i;
    }
  }
  if (bestCont >= 0 || bestAny < 0 || st.sample < 0) return bestCont >= 0 ? bestCont : bestAny;

  // A fresh landing. Where the track crosses itself, two stretches are equally near; take the one
  // closest to where this marble already was in the race, so a hop on a crossing changes nothing.
  let pick = bestAny;
  let pickGap = Math.abs(track.samples[bestAny].remaining - st.remaining);
  for (const i of track.near(pos)) {
    const s = track.samples[i];
    const gap = Math.abs(s.remaining - st.remaining);
    if (gap >= pickGap) continue;
    const dx = pos[0] - (s.pos[0] + s.nrm[0] * r);
    const dy = pos[1] - (s.pos[1] + s.nrm[1] * r);
    const dz = pos[2] - (s.pos[2] + s.nrm[2] * r);
    const off = dx * s.nrm[0] + dy * s.nrm[1] + dz * s.nrm[2];
    const k = off * weight;
    if (Math.hypot(dx + s.nrm[0] * k, dy + s.nrm[1] * k, dz + s.nrm[2] * k) <= bestAnyD + 0.25) {
      pick = i;
      pickGap = gap;
    }
  }
  return pick;
}

/**
 * Advance one marble's race state by one tick. `touching` is whether it is in contact with the
 * track surface. Returns what happened; the caller moves the body on a reset.
 */
export function updateProgress(
  track: Track,
  st: MarbleState,
  pos: V3,
  vel: V3,
  touching: boolean,
  tick: number,
  rules: Rules,
): ProgressEvent {
  if (st.finishedTick >= 0 || st.hoverTicks > 0) return 'none';
  if (inBox(pos, track.finish)) {
    st.finishedTick = tick;
    st.remaining = 0;
    st.best = 0;
    return 'finished';
  }
  if (pos[1] < track.killY) return 'kill';

  const limit = TUNING.noProgressSeconds * TUNING.simHz;
  const match = touching ? matchSample(track, pos, vel, st) : -1;
  if (match < 0) {
    st.airTicks++;
    st.noGainTicks++;
    return st.noGainTicks > limit ? 'stuck' : 'none';
  }

  const s = track.samples[match];
  const gain = st.remaining - s.remaining;
  if (st.sample >= 0 && gain > TUNING.skipOffThreshold) {
    if (rules.skips === 'off') return 'skip-off';
    st.skips++;
    st.skipGain += gain;
  }
  st.airTicks = 0;
  st.sample = match;
  st.remaining = s.remaining;
  if (s.remaining < st.best - TUNING.gainEpsilon) {
    st.best = s.remaining;
    st.noGainTicks = 0;
    st.checkpoint = s.checkpoint;
  } else {
    st.noGainTicks++;
  }
  return st.noGainTicks > limit ? 'stuck' : 'none';
}

/** Put a marble's state back at its checkpoint. Returns where the body should hang. */
export function applyReset(track: Track, st: MarbleState, reason: ResetReason): V3 {
  const cp = track.samples[st.checkpoint];
  st.sample = st.checkpoint;
  st.remaining = cp.remaining;
  st.best = cp.remaining;
  st.airTicks = 0;
  st.noGainTicks = 0;
  st.hoverTicks = Math.round(TUNING.hoverSeconds * TUNING.simHz);
  st.resets++;
  st.lastReset = reason;
  return [cp.pos[0], cp.pos[1] + TUNING.hoverHeight, cp.pos[2]];
}
