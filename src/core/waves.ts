import { TUNING } from './tuning.ts';

/**
 * The waves on open water: a few Gerstner waves, summed. A point of the still surface is moved
 * round a little circle by each, so crests come out sharper than troughs, as on water. The sea's
 * shader is written from the same list (`src/render/sea.ts`), and the boats are pitched and rolled
 * by sampling it, so what bobs is what is drawn. Nothing here touches the simulation: the boats
 * race flat, and every result recorded stands.
 */

export interface Wave {
  /** Which way it travels, as a unit vector in x and z. */
  dx: number;
  dz: number;
  /** Wavenumber (2π over the length), angular speed, half its height, and its share of sharpness. */
  k: number;
  w: number;
  a: number;
  q: number;
}

/** The waves, from `seaWaves` in tuning.ts, each `swell` times as high. Deep water: a wave of length L goes at √(gL/2π). */
export function seaWaves(swell = 1): Wave[] {
  const list = TUNING.seaWaves;
  return list.map(([deg, length, tall]) => {
    const height = tall * swell;
    const rad = (deg * Math.PI) / 180;
    const k = (2 * Math.PI) / length;
    const a = height / 2;
    return { dx: Math.sin(rad), dz: Math.cos(rad), k, w: Math.sqrt(Math.abs(TUNING.gravity) * k), a, q: TUNING.seaSteep / (k * a * list.length) };
  });
}

/**
 * The height of the surface over x, z at time t, near enough: the height of the point that started
 * at x, z. A Gerstner wave moves points sideways as well, by a fraction of a wave's height, which
 * does not show under a boat.
 */
/**
 * How fast the water at the surface over x, z is moving across at time t, x and z: forward under
 * a crest and back in a trough, as the water in a wave goes round. A floating boat's hull is
 * dragged by it (`float` in `regatta.ts`).
 */
export function waveFlow(waves: readonly Wave[], x: number, z: number, t: number): [number, number] {
  let vx = 0;
  let vz = 0;
  for (const v of waves) {
    const s = v.a * v.w * Math.sin(v.k * (v.dx * x + v.dz * z) - v.w * t);
    vx += s * v.dx;
    vz += s * v.dz;
  }
  return [vx, vz];
}

export function waveHeight(waves: readonly Wave[], x: number, z: number, t: number): number {
  let y = 0;
  for (const v of waves) y += v.a * Math.sin(v.k * (v.dx * x + v.dz * z) - v.w * t);
  return y;
}
