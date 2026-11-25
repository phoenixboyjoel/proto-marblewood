import { PRNG } from './rng.ts';

/**
 * What a marble looks like, as data: a pattern, three colours and two numbers. It is what a
 * viewer chooses on the Your marble page (src/marble.ts), what is kept in their browser, and what
 * would go over the wire to a Stage. Nothing here changes how a marble races.
 *
 * The patterns are the bodies in docs/design.md. How each is drawn is src/render/marble-look.ts.
 */
export const PATTERNS = ['swirl', 'catseye', 'onionskin', 'banded', 'speckled', 'steelie', 'wood', 'clay'] as const;
export type Pattern = (typeof PATTERNS)[number];

export interface MarbleLook {
  pattern: Pattern;
  /** As #rrggbb: the body, the second colour, the accent. A pattern uses as many as it has a use for. */
  colours: [string, string, string];
  /** How far the pattern winds round the marble, 0 to 1. */
  twist: number;
  /** How fine the pattern is, 0 to 1. */
  scale: number;
}

const look = (pattern: Pattern, a: string, b: string, c: string, twist = 0.4, scale = 0.4): MarbleLook => ({ pattern, colours: [a, b, c], twist, scale });

/**
 * Ready-made looks to start from. The ids are working ones and are not shown: a preset is its
 * picture. What each is called, if anything, is TODO(joel).
 */
export const PRESETS: { id: string; look: MarbleLook }[] = [
  { id: 'swirl-red', look: look('swirl', '#d8362b', '#f6f1e4', '#f2b21c', 0.5, 0.3) },
  { id: 'swirl-sea', look: look('swirl', '#1f7fbf', '#7fdcc8', '#f6f1e4', 0.7, 0.5) },
  { id: 'cat-green', look: look('catseye', '#dff3e4', '#1f9d55', '#f2e14a', 0.5, 0.2) },
  { id: 'cat-violet', look: look('catseye', '#e9e2f7', '#6a3fc4', '#ff7ab0', 0.3, 0.6) },
  { id: 'onion-candy', look: look('onionskin', '#f6f1e4', '#e0457b', '#2a6fd6', 0.6, 0.4) },
  { id: 'onion-moss', look: look('onionskin', '#e8dfb8', '#4f7d2a', '#b5451f', 0.3, 0.7) },
  { id: 'band-bee', look: look('banded', '#f2b21c', '#2c2118', '#f6f1e4', 0.2, 0.5) },
  { id: 'band-ice', look: look('banded', '#bfe6f5', '#2a6fd6', '#f6f1e4', 0.5, 0.3) },
  { id: 'speck-night', look: look('speckled', '#1d2440', '#f2e14a', '#f6f1e4', 0.4, 0.6) },
  { id: 'speck-egg', look: look('speckled', '#bfe6dc', '#7a5230', '#2c2118', 0.4, 0.3) },
  { id: 'steel', look: look('steelie', '#cfd3da', '#cfd3da', '#cfd3da') },
  { id: 'wood-oak', look: look('wood', '#c58a4a', '#8a5a2b', '#8a5a2b', 0.4, 0.4) },
  { id: 'clay-brick', look: look('clay', '#b5532f', '#b5532f', '#b5532f', 0.4, 0.5) },
];

/** What a wooden marble, which floats, is drawn as: no two quite the same brown. */
export const woodLook = (marble: number): MarbleLook => {
  const shade = 0.3 + (marble % 5) * 0.03;
  return look('wood', hsl(0.08, 0.5, shade + 0.1), hsl(0.07, 0.55, shade - 0.06), '#8a5a2b', 0.2 + (marble % 7) * 0.1, 0.3 + (marble % 3) * 0.2);
};

/** What a marble that rolled through paint is drawn as for the rest of the race. */
export const PAINTED: MarbleLook = look('clay', '#7b5cff', '#7b5cff', '#7b5cff', 0, 0.2);

/** A colour as #rrggbb from a hue, a saturation and a lightness, each 0 to 1. The hue wraps. */
export function hsl(h: number, s: number, l: number): string {
  const hue = ((h % 1) + 1) % 1;
  const a = s * Math.min(l, 1 - l);
  const part = (n: number): string => {
    const k = (n + hue * 12) % 12;
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(Math.max(0, Math.min(1, v)) * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${part(0)}${part(8)}${part(4)}`;
}

/** A #rrggbb colour as a hue, a saturation and a lightness, each 0 to 1. */
export function toHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, Math.min(1, s), l];
}

/** A look with its pattern, its colour, or both changed: what `!marble blue swirl` asks for. */
export function lookWith(base: MarbleLook, colour: string | null, pattern: Pattern | null): MarbleLook {
  const next = pattern ?? base.pattern;
  if (colour === null) return { ...base, pattern: next, colours: [...base.colours] };
  const [h, s, l] = toHsl(colour);
  // A cat's-eye is clear glass with the colour inside it; the rest are the colour through and through.
  if (next === 'catseye') return { ...base, pattern: next, colours: [hsl(h, Math.min(0.3, s), 0.88), colour, base.colours[2]] };
  return { ...base, pattern: next, colours: [colour, hsl(h + 0.1, s, Math.min(0.8, l + 0.2)), base.colours[2]] };
}

/** Patterns a marble nobody chose a look for may be given, each as often as it is listed. Wood is left for the marbles that float. */
const DEALT: Pattern[] = ['swirl', 'swirl', 'swirl', 'catseye', 'catseye', 'catseye', 'onionskin', 'onionskin', 'banded', 'banded', 'speckled', 'speckled', 'clay', 'steelie'];

/** A look made up from a stream of random numbers: what Shuffle gives, and what the rest of a field wears. */
export function randomLook(rng: PRNG): MarbleLook {
  const pattern = DEALT[Math.floor(rng.next() * DEALT.length) % DEALT.length];
  const h = rng.next();
  const away = 0.08 + rng.next() * 0.42;
  const pale = rng.next() < 0.5;
  const twist = rng.next();
  const scale = rng.next();
  if (pattern === 'steelie') {
    const metal = hsl(h, rng.next() < 0.7 ? 0.04 : 0.35, 0.78);
    return look(pattern, metal, metal, metal, twist, scale);
  }
  // A cat's-eye is clear glass with colour inside it; the rest are coloured through.
  const body = pattern === 'catseye' ? hsl(h, 0.3, 0.88) : pattern === 'clay' ? hsl(h, 0.5, 0.5) : hsl(h, 0.75, 0.45 + rng.next() * 0.15);
  const second = pattern === 'catseye' ? hsl(h + away, 0.8, 0.45) : hsl(h + away, 0.7, 0.55);
  const accent = pale ? '#f6f1e4' : hsl(h + 0.5, 0.6, 0.3);
  return look(pattern, body, second, accent, twist, scale);
}

/** A look for every entrant in a session. An entrant keeps its look whichever race and place on the pad it is given. */
export function fieldLooks(seed: string, total: number): MarbleLook[] {
  const rng = new PRNG(`${seed}-looks`);
  return Array.from({ length: total }, () => randomLook(rng));
}

const HEX = /^#[0-9a-f]{6}$/i;

/** A look read back from somewhere it was kept, or null if what is there is not one. */
export function readLook(value: unknown): MarbleLook | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const pattern = PATTERNS.find((p) => p === v.pattern);
  const colours = v.colours;
  if (!pattern || !Array.isArray(colours) || colours.length !== 3 || !colours.every((c) => typeof c === 'string' && HEX.test(c))) return null;
  const unit = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.4);
  return { pattern, colours: [colours[0], colours[1], colours[2]] as [string, string, string], twist: unit(v.twist), scale: unit(v.scale) };
}
