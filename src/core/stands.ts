import type { Stand } from './track.ts';
import { TUNING } from './tuning.ts';
import type { V3 } from './vec.ts';

/**
 * The stands. A marble that is home takes a seat and stays to watch: seats are numbered from the
 * best one, so the winner has the middle of the front row and each row fills from its middle
 * outwards. There is no last seat; rows go on up as long as marbles keep coming.
 */
export function seatPlace(k: number): { row: number; column: number } {
  const n = k % TUNING.standColumns;
  // 0, 1, -1, 2, -2, ... out from the middle.
  return { row: Math.floor(k / TUNING.standColumns), column: Math.ceil(n / 2) * (n % 2 === 1 ? 1 : -1) };
}

/** Where the centre of the marble in seat k is. */
export function seatAt(stand: Stand, k: number): V3 {
  const { row, column } = seatPlace(k);
  const a = (column - 0.5) * TUNING.standPitch;
  const b = row * TUNING.standDepth;
  return [
    stand.origin[0] + stand.across[0] * a + stand.back[0] * b,
    stand.origin[1] + row * TUNING.standRise,
    stand.origin[2] + stand.across[2] * a + stand.back[2] * b,
  ];
}

/** How many rows it takes to seat a field. */
export const standRows = (count: number): number => Math.ceil(count / TUNING.standColumns);
