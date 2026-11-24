/**
 * Cards: what one viewer plays for their own marble. A card is armed, not timed: it fires when
 * the marble next rolls over a marker on the track, because a viewer sees the race seconds late.
 * These are working ids. The names a player sees are in docs/plan-tracks-water-powerups.md.
 */
export const CARDS = ['boost', 'hop', 'shield', 'heavy', 'feather', 'net'] as const;
export type CardName = (typeof CARDS)[number];

/** How many cards a marble takes into a race. */
export const CARDS_PER_RACE = 2;

/** Bits of a marble's effect flags, for drawing. */
export const EFFECT = { boost: 1, hop: 2, shield: 4, heavy: 8, feather: 16, net: 32, paint: 64 } as const;
