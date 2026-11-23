/**
 * Every number the spikes turn. Units are Kenney Marble Kit units: one tile is 1.0, a marble is
 * 0.4 across. Restitution values start from the studio's marble-sim spec
 * (vault/10-Projects/_legacy-Projects/SimulatedCreations/SimulatedCreations - Physics Spec.md).
 */
export const TUNING = {
  simHz: 60,
  /** Physics steps per sim tick. 2 means Rapier runs at 120 Hz. */
  substeps: 2,
  solverIterations: 4,
  gravity: -9.81,
  marbleRadius: 0.2,
  marbleDensity: 2.5,
  marbleRestitution: 0.42,
  marbleFriction: 0.35,
  /**
   * Marble-on-track bounce. The track uses the Min combine rule, so this is the value that
   * applies; marble-on-marble keeps marbleRestitution. Higher values make marbles rattle
   * between the sides of a trough at speed (measured in tools/bench.ts).
   */
  trackRestitution: 0.1,
  trackFriction: 0.6,
  /** A regroup gate lifts when this share of the field has reached it, or after this long. */
  gateShare: 0.6,
  gateMaxWait: 14,
  /** Banking of wide curves, radians. */
  curveBank: 0.2,
  /** Height of the low wall on a balcony deck. Lower means more marbles go over it. */
  balconyWall: 0.08,
  /** Pegs are the bouncy thing on a track; they average with the marble's own bounce. */
  pegRestitution: 0.6,
  /** Spacing of the collision surface's rings along the track. */
  meshSpacing: 0.5,
  /** How hard an assisted stretch pushes a marble that is below its least speed, per second. */
  assistAcceleration: 25,
  linearDamping: 0.02,
  angularDamping: 0.05,
  ccd: true,

  /** Progress: how far from a path sample a grounded marble may be and still belong to it. */
  grabRadius: 0.75,
  /** Vertical distance counts this much more than horizontal when matching a deck. */
  grabVerticalWeight: 2,
  /** Ticks off the track before a landing is treated as a fresh landing (a possible skip). */
  airTicksForLanding: 6,
  /** A grounded marble may move this far along the track per tick without it being a jump. */
  continuityWindow: 1.5,
  /** Spacing of path samples along a segment. */
  sampleSpacing: 0.25,
  /** A checkpoint every this many units of track. */
  checkpointSpacing: 4,
  /** Gain smaller than this does not count as progress. */
  gainEpsilon: 0.05,
  /** No gain for this long resets the marble. */
  noProgressSeconds: 4,
  /**
   * No gain for this long and the marble gets a shake, repeated every nudgeEverySeconds. A field
   * squeezed into a narrow trough arches like sand in a funnel and never clears on its own.
   */
  nudgeAfterSeconds: 0.75,
  nudgeEverySeconds: 0.35,
  nudgeSpeed: 1.6,
  /** How long a reset marble hangs above its checkpoint before it is released. */
  hoverSeconds: 1.5,
  hoverHeight: 0.6,
  /** With skips off, a landing that gains more than this is sent back. */
  skipOffThreshold: 2,
  /** The most of a course one skip may gain. Further than this and the marble is sent back. */
  skipCapShare: 0.25,
} as const;

export type Tuning = { -readonly [K in keyof typeof TUNING]: (typeof TUNING)[K] };
