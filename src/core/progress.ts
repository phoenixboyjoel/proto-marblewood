import { dishHeight } from './mesh.ts';
import { TUNING } from './tuning.ts';
import { inBox, pastLine, type Sample, type Track } from './track.ts';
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
  /**
   * Whether, since it last gained, the marble has been thrown back along the track: a marble
   * that met a peg at speed, not one that has stopped. It is given longer to come back
   * (`knockedSeconds`) before it is called stuck.
   */
  knocked: boolean;
  hoverTicks: number;
  finishedTick: number;
  resets: number;
  skips: number;
  /** Skips that came from a fall and a landing, as opposed to cutting across on the ground. */
  airSkips: number;
  skipGain: number;
  /** Where the marble last touched the track. */
  lastGround: V3;
  lastReset: ResetReason | null;
}

export type ResetReason = 'kill' | 'stuck' | 'skip-off' | 'skip-cap';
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
    knocked: false,
    hoverTicks: 0,
    finishedTick: -1,
    resets: 0,
    skips: 0,
    airSkips: 0,
    skipGain: 0,
    lastGround: [0, 0, 0],
    lastReset: null,
  };
}

/** The path sample a marble on the track surface belongs to, or -1 if none is close enough. */
/**
 * How far a marble is from belonging to a path sample. Measured from where a marble resting on
 * the sample would be, in the track's own axes: anywhere across the floor's width is free,
 * distance along the track counts once, and distance off the surface counts extra, so a deck
 * above or below is never mistaken for this one. Using the track's own normal keeps this right
 * upside down in a loop.
 */
function sampleDistance(s: Sample, pos: V3): number {
  const r = TUNING.marbleRadius;
  const dx = pos[0] - (s.pos[0] + s.nrm[0] * r);
  const dy = pos[1] - (s.pos[1] + s.nrm[1] * r);
  const dz = pos[2] - (s.pos[2] + s.nrm[2] * r);
  const along = dx * s.tan[0] + dy * s.tan[1] + dz * s.tan[2];
  let off = dx * s.nrm[0] + dy * s.nrm[1] + dz * s.nrm[2];
  const lateral = Math.abs(dx * s.side[0] + dy * s.side[1] + dz * s.side[2]);
  // On a dished floor the surface is higher towards the sides: a marble up a bank is on it.
  const rise = s.dish > 0 ? dishHeight(s.half, s.dish, lateral) : 0;
  off -= rise;
  // In water a marble may float: anywhere from the floor up to the surface is on the track.
  if (s.depth > 0) off -= Math.max(0, Math.min(off, s.depth - rise));
  // A trough's own 0.35 is covered by the grab radius; only wider floors need the allowance.
  const across = Math.max(0, lateral - Math.max(0, s.half - 0.35));
  return Math.hypot(along, across, off * TUNING.grabVerticalWeight);
}

export function matchSample(track: Track, pos: V3, vel: V3, st: MarbleState): number {
  const continuing = st.sample >= 0 && st.airTicks < TUNING.airTicksForLanding;
  const prevSeg = continuing ? track.samples[st.sample].seg : -1;
  const speed = len(vel);

  // A marble rolling along is almost always a few samples on from where it was. Look there
  // first; the wide search below is for landings and for moving between segments.
  if (continuing) {
    const [first, end] = track.ranges[prevSeg];
    let best = -1;
    let bestD = Infinity;
    for (let i = Math.max(first, st.sample - 8); i < Math.min(end, st.sample + 14); i++) {
      const s = track.samples[i];
      if (Math.abs(s.remaining - st.remaining) > TUNING.continuityWindow) continue;
      const d = sampleDistance(s, pos);
      if (d <= TUNING.grabRadius && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) return best;
  }

  let bestAny = -1;
  let bestAnyD = Infinity;
  let bestCont = -1;
  let bestContD = Infinity;
  const candidates = track.near(pos);

  for (const i of candidates) {
    const s = track.samples[i];
    let d = sampleDistance(s, pos);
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
  for (const i of candidates) {
    const s = track.samples[i];
    const gap = Math.abs(s.remaining - st.remaining);
    if (gap >= pickGap) continue;
    if (sampleDistance(s, pos) <= bestAnyD + 0.25) {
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
  // Home is in the box and over the line. On a finish that runs at an angle the box reaches back
  // past the line at one side, and without the line that side would finish early.
  if (inBox(pos, track.finish) && (!track.line || pastLine(pos, track.line) >= 0)) {
    // The line only counts for a marble that raced to it. One that falls onto it from a deck
    // above has skipped like any other: with cards on, a marble shoved off the first curve
    // landed on the line and won in 23 seconds with no skip against its name.
    if (st.sample >= 0 && st.remaining > track.length * TUNING.skipCapShare) return 'skip-cap';
    st.finishedTick = tick;
    st.remaining = 0;
    st.best = 0;
    return 'finished';
  }
  if (pos[1] < track.killY) return 'kill';

  const limit = (st.knocked ? TUNING.knockedSeconds : TUNING.noProgressSeconds) * TUNING.simHz;
  const match = touching ? matchSample(track, pos, vel, st) : -1;
  if (match < 0) {
    st.airTicks++;
    st.noGainTicks++;
    return st.noGainTicks > limit ? 'stuck' : 'none';
  }

  const s = track.samples[match];
  const gain = st.remaining - s.remaining;
  // A skip gains far more track than the marble actually travelled: it left the course and
  // rejoined further on. A jump off a step also lands ahead, but it covered that ground.
  const moved = Math.hypot(pos[0] - st.lastGround[0], pos[1] - st.lastGround[1], pos[2] - st.lastGround[2]);
  const roaming = track.free.some(([front, back]) => s.remaining >= front && st.remaining <= back);
  if (st.sample >= 0 && !roaming && gain > TUNING.skipOffThreshold && gain > moved * 1.5) {
    if (rules.skips === 'off') return 'skip-off';
    // One fall may not skip more than a set share of the course. Without this a marble that
    // spilled off the start pad landed on the last straight and won in 12 seconds.
    if (gain > track.length * TUNING.skipCapShare) return 'skip-cap';
    st.skips++;
    st.skipGain += gain;
    if (st.airTicks >= TUNING.airTicksForLanding) st.airSkips++;
  }
  st.lastGround = pos;
  st.airTicks = 0;
  st.sample = match;
  st.remaining = s.remaining;
  if (s.remaining < st.best - TUNING.gainEpsilon) {
    st.best = s.remaining;
    st.noGainTicks = 0;
    st.knocked = false;
    st.checkpoint = s.checkpoint;
  } else {
    st.noGainTicks++;
    if (!st.knocked && s.remaining > st.best + TUNING.knockedBack) st.knocked = true;
  }
  return st.noGainTicks > (st.knocked ? TUNING.knockedSeconds : TUNING.noProgressSeconds) * TUNING.simHz ? 'stuck' : 'none';
}

/**
 * Put a marble's state back at its checkpoint. Returns where the body should hang. `spread`
 * (-1 to 1) places it across the floor's width, so marbles reset together do not all drop onto
 * the same spot.
 */
export function applyReset(track: Track, st: MarbleState, reason: ResetReason, spread = 0): V3 {
  const cp = track.samples[st.checkpoint];
  const across = spread * Math.max(0, cp.half - 0.3);
  st.sample = st.checkpoint;
  st.lastGround = cp.pos;
  st.remaining = cp.remaining;
  st.best = cp.remaining;
  st.airTicks = 0;
  st.noGainTicks = 0;
  st.knocked = false;
  st.hoverTicks = Math.round(TUNING.hoverSeconds * TUNING.simHz);
  st.resets++;
  st.lastReset = reason;
  return [cp.pos[0] + cp.side[0] * across, cp.pos[1] + cp.side[1] * across + TUNING.hoverHeight, cp.pos[2] + cp.side[2] * across];
}
