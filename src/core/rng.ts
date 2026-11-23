// pfs: ts/PRNG @ 2026-11-22 (rev 39b5db3) - copied from
// _proto-standards-and-practices/src/core/rng.ts (itself from cinder-circuit/src/core/PRNG.ts).
// Changed: seed-string prefix.

/**
 * Deterministic seeded PRNG (sfc32) plus a string-to-seed hash. Every random choice in a race
 * goes through one of these, so a seed reproduces the starting grid.
 */
export function hashStringToSeed(str: string): number {
  // FNV-1a 32-bit.
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export class PRNG {
  private a = 0;
  private b = 0;
  private c = 0;
  private d = 0;

  constructor(seed: number | string = 1) {
    const s = typeof seed === 'string' ? hashStringToSeed(seed) : seed >>> 0;
    // Splitmix-style expansion into four words so nearby seeds diverge fast.
    let x = (s || 1) >>> 0;
    const next = (): number => {
      x = (x + 0x9e3779b9) >>> 0;
      let z = x;
      z = Math.imul(z ^ (z >>> 16), 0x21f0aaad) >>> 0;
      z = Math.imul(z ^ (z >>> 15), 0x735a2d97) >>> 0;
      return (z ^ (z >>> 15)) >>> 0;
    };
    this.a = next();
    this.b = next();
    this.c = next();
    this.d = next();
    for (let i = 0; i < 12; i++) this.next();
  }

  /** Raw uint32. */
  nextUint(): number {
    const t = (this.a + this.b) >>> 0;
    this.a = (this.b ^ (this.b >>> 9)) >>> 0;
    this.b = (this.c + (this.c << 3)) >>> 0;
    this.c = ((this.c << 21) | (this.c >>> 11)) >>> 0;
    this.d = (this.d + 1) >>> 0;
    const t2 = (t + this.d) >>> 0;
    this.c = (this.c + t2) >>> 0;
    return t2;
  }

  /** Float in [0,1). */
  next(): number {
    return this.nextUint() / 4294967296;
  }

  /** Integer in [lo,hi] inclusive. */
  int(lo: number, hi: number): number {
    if (hi <= lo) return lo;
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  /** Fisher-Yates, in place, returns the same array. */
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }
}

const SEED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Human-typable race seed, e.g. RACE-7K2Q. */
export function makeRandomSeedString(): string {
  let s = '';
  for (let i = 0; i < 4; i++) s += SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
  return `RACE-${s}`;
}
