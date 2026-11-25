import type { Mesh } from './mesh.ts';
import type { Sample } from './track.ts';
import { TUNING } from './tuning.ts';
import type { V3 } from './vec.ts';

/**
 * Water is not a fluid here. It is a stretch of track with a depth and a current: a marble in it
 * is lifted by how much of it is under the surface, and dragged towards the speed of the water.
 * Still water is a brake; running water carries.
 */

/** What a marble is made of, which decides whether it sinks. Only matters in water. */
export type Material = 'glass' | 'wood';

/** How much of a marble is under the surface at this sample: 0 dry, 1 fully under. */
export function submerged(s: Sample, pos: V3): number {
  if (s.depth <= 0) return 0;
  const r = TUNING.marbleRadius;
  // Height of the marble's lowest point above the floor.
  const bottom = (pos[0] - s.pos[0]) * s.nrm[0] + (pos[1] - s.pos[1]) * s.nrm[1] + (pos[2] - s.pos[2]) * s.nrm[2] - r;
  return Math.max(0, Math.min(1, (s.depth - bottom) / (2 * r)));
}

/**
 * The change in a marble's velocity from one tick in the water at this sample, or null if it is
 * dry. The current runs along the track and is slower by the walls. `flood` multiplies it.
 */
export function waterPush(s: Sample, pos: V3, vel: V3, material: Material, flood = 1): V3 | null {
  const under = submerged(s, pos);
  if (under <= 0) return null;
  const dt = 1 / TUNING.simHz;
  const lateral = (pos[0] - s.pos[0]) * s.side[0] + (pos[1] - s.pos[1]) * s.side[1] + (pos[2] - s.pos[2]) * s.side[2];
  const edge = Math.min(1, Math.abs(lateral) / Math.max(0.1, s.half));
  const current = s.flow * flood * (1 - TUNING.waterEdgeSlow * edge * edge);
  // Drag pulls the marble towards the water's own velocity.
  const grip = Math.min(1, TUNING.waterDrag * under * dt);
  const lift = -TUNING.gravity * (material === 'wood' ? TUNING.buoyancyWood : TUNING.buoyancyGlass) * under * dt;
  return [
    (s.tan[0] * current - vel[0]) * grip,
    (s.tan[1] * current - vel[1]) * grip + lift,
    (s.tan[2] * current - vel[2]) * grip,
  ];
}

/**
 * A water surface to draw, and what the water is doing at each corner of it, five numbers a
 * corner: how far along the course it is (rising the way the race runs), how far across, the
 * current, the depth, and the floor's half-width there. A renderer moves its picture of the water
 * by the current; nothing in the simulation reads this.
 */
export interface WaterMesh extends Mesh {
  flow: number[];
}

/** The water's surface over a run of samples, as a strip to draw. */
export function surfaceMesh(samples: Sample[]): WaterMesh {
  const positions: number[] = [];
  const indices: number[] = [];
  const flow: number[] = [];
  samples.forEach((s, i) => {
    for (const across of [-s.half, s.half]) {
      positions.push(
        s.pos[0] + s.side[0] * across + s.nrm[0] * s.depth,
        s.pos[1] + s.side[1] * across + s.nrm[1] * s.depth,
        s.pos[2] + s.side[2] * across + s.nrm[2] * s.depth,
      );
      flow.push(-s.remaining, across, s.flow, s.depth, s.half);
    }
    if (i > 0) {
      const a = (i - 1) * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  return { positions, indices, flow };
}
