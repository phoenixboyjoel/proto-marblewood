/**
 * Crowd events: what a vote, the streamer or the hype meter sets off. An event is announced
 * first, then runs for a while, then nothing else may run until a cooldown has passed. It acts
 * on a stretch of track or a band of the field, never on a named marble. These are working ids;
 * what a viewer reads on the signboard is TODO(joel). The ones from `storm` on are a regatta's, and its
 * alone (`src/core/weather.ts`): a marble race refuses them, and a regatta refuses the rest.
 */
export const EVENTS = ['tailwind', 'lowGravity', 'openGate', 'flood', 'fans', 'storm', 'fog', 'calm', 'cannons', 'wave', 'squall', 'kraken', 'whale', 'serpent', 'sirens', 'hurricane'] as const;
export type EventName = (typeof EVENTS)[number];

/**
 * Events that can be called only for a moment: a gate may be lifted early for a few seconds, and
 * then it has lifted by itself. A vote takes longer than that, so it does not offer them: the
 * choice would be gone before the votes were counted. A full meter and a host call them at once.
 */
export const PASSING: readonly EventName[] = ['openGate'];

/**
 * The rare set pieces at sea (`creatures.ts`): a vote never offers one, and a full meter calls one
 * when the Stage says one can be called. Kept rare by conditions, as the research advised, not by odds.
 */
export const RARE: readonly EventName[] = ['kraken', 'whale', 'serpent', 'sirens', 'hurricane'];

/** What is on the signboard now. */
export interface EventState {
  name: EventName;
  /** Ticks: when it was called, when it starts, and when it ends. */
  called: number;
  starts: number;
  ends: number;
}
