import { loadLook, swatch } from './yours.ts';
import { buildCourseData, type CourseData } from './core/course-data.ts';
import { COURSES } from './core/courses.ts';
import { buildScenario, type ScenarioName } from './core/scenarios.ts';
import { regattaLake } from './core/regatta.ts';
import { SEA_COURSES, SEA_NAMES } from './core/sea-courses.ts';
import type { Track } from './core/track.ts';

/**
 * The saved courses. A build has them bundled (saved.ts). On the dev server they are read as the
 * files are now, the way the editor reads them, and saved.ts is never loaded: loaded, it would
 * have the dev server watch courses/ and reload every open page, the editor among them, each
 * time the editor saved one.
 */
async function savedCourses(): Promise<Record<string, CourseData>> {
  if (!import.meta.env.DEV) return (await import('./saved.ts')).SAVED;
  const out: Record<string, CourseData> = {};
  try {
    const names = (await (await fetch('/__courses')).json()) as string[];
    for (const name of names) {
      const res = await fetch(`/__courses/${encodeURIComponent(name)}`);
      if (res.ok) out[name] = (await res.json()) as CourseData;
    }
  } catch {
    // No course files to be had: the built-in courses are still there.
  }
  return out;
}
const SAVED = await savedCourses();

/**
 * The front page: pick a course and it races. Dry tracks in one row, water in the next, the other
 * kinds of race in a third. A click is the whole of it; everything else about a race is still an
 * option in the address (see main.ts).
 *
 * Every word a visitor reads here is a working label: the course names are their ids, and the
 * headings and the notes are TODO(joel).
 */
interface Entry {
  id: string;
  /** What to add to the address to race it. */
  query: string;
  note: string;
  track: () => Track;
}

/** What a piece is called on a card. A kind that is not here is not worth a word: a ramp, a marker. */
const WORDS: Record<string, string> = {
  pegField: 'pegs',
  lanes: 'lanes',
  cascade: 'steps',
  balcony: 'balcony',
  helix: 'helix',
  spinners: 'spinners',
  pendulums: 'pendulums',
  lift: 'lift',
  tippingBucket: 'bucket',
  flume: 'flume',
  slide: 'slide',
  splashPool: 'pool',
  bowl: 'bowl',
  jump: 'jump',
  loop: 'loop',
  corkscrew: 'corkscrew',
};

/** A course's card says what is on it, in the order a marble meets it. */
const features = (course: CourseData): string => {
  const words = course.pieces.map((p) => (p.wet && !(p.piece in WORDS) ? 'slide' : WORDS[p.piece])).filter((w) => w !== undefined);
  return [...new Set(words)].join(', ');
};
const wet = (course: CourseData): boolean => course.pieces.some((p) => p.wet !== undefined || p.piece === 'flume' || p.piece === 'slide' || p.piece === 'splashPool' || p.piece === 'bowl');

/**
 * A quarter of the field in a water race is wood, so that some of it floats: all glass, every
 * marble runs along the bottom and the water is only something seen through. Wood is slower in
 * water as it stands (no wooden marble won in six races), so this is for the look of it and
 * says nothing about what a wooden marble should be worth.
 */
const FLOATING = '&wood=0.25';
const builtIn = (id: string): Entry => ({ id, query: `scenario=${id}${wet(COURSES[id]) ? FLOATING : ''}`, note: features(COURSES[id]), track: () => buildCourseData(COURSES[id]) });
const saved = Object.entries(SAVED).map(([id, course]): Entry & { wet: boolean } => ({ id, query: `course=${id}${wet(course) ? FLOATING : ''}`, note: features(course), track: () => buildCourseData(course), wet: wet(course) }));
const other = (id: string, query: string, note: string, scenario: ScenarioName): Entry => ({ id, query, note, track: () => buildScenario(scenario) });

const ROWS: { title: string; entries: Entry[] }[] = [
  { title: 'Tracks', entries: [...['wide', 'climb', 'stunt', 'machines'].map(builtIn), ...saved.filter((s) => !s.wet)] },
  { title: 'Water slides', entries: [...['river', 'water'].map(builtIn), ...saved.filter((s) => s.wet)] },
  // Every sea course, the lake first as the regatta it was. What each is called is TODO(joel).
  { title: 'At sea', entries: SEA_NAMES.map((name) => ({ id: name === 'lake' ? 'regatta' : name, query: name === 'lake' ? 'scenario=regatta' : `scenario=regatta&sea=${name}`, note: 'boats under sail', track: () => regattaLake(SEA_COURSES[name]) })) },
  {
    title: 'Other races',
    entries: [
      other('rush', 'scenario=rush', 'rafts of six', 'rush'),
      other('heats', 'format=heats', 'two heats and a final', 'wide'),
      other('endurance', 'format=endurance', 'the last marble in the funnel wins', 'funnel'),
      other('relay', 'format=relay', 'teams of four', 'sprint'),
      // A lobby that fills from a stand-in chat, race after race, with a box to join it from.
      SAVED.grand ? { id: 'chat lobby', query: 'course=grand&chat=fake', note: 'join from a stand-in chat', track: () => buildCourseData(SAVED.grand) } : other('chat lobby', 'scenario=wide&chat=fake', 'join from a stand-in chat', 'wide'),
    ],
  },
];

/**
 * The look is wood (src/render/dressing.ts). ?look=kit puts the page, and the races it starts,
 * in the Kenney kit's own colours, to see what the wood was made from; nothing on the page
 * offers it.
 */
const look = new URLSearchParams(location.search).get('look') === 'kit' ? 'kit' : 'wood';
/** The floor and the wall of each look, as the race paints them, for the pictures on the cards. */
const colours = look === 'wood' ? { floor: '#e6c48d', wall: '#b5804c' } : { floor: '#ffc044', wall: '#a878e8' };

/** The course from above: the floor as wide as it is, water where it is wet, a dot where it starts. */
function sketch(canvas: HTMLCanvasElement, track: Track): void {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const g = canvas.getContext('2d');
  if (!g || track.samples.length < 2) return;
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const s of track.samples) {
    x0 = Math.min(x0, s.pos[0] - s.half);
    x1 = Math.max(x1, s.pos[0] + s.half);
    z0 = Math.min(z0, s.pos[2] - s.half);
    z1 = Math.max(z1, s.pos[2] + s.half);
  }
  // A course is long one way: lay its long side along the card's.
  const turned = z1 - z0 > x1 - x0;
  const long = turned ? z1 - z0 : x1 - x0;
  const short = turned ? x1 - x0 : z1 - z0;
  const pad = 10;
  const scale = Math.min((width - pad * 2) / long, (height - pad * 2) / short);
  const at = (p: readonly number[]): [number, number] => {
    const a = turned ? p[2] - z0 : p[0] - x0;
    const b = turned ? x1 - p[0] : p[2] - z0;
    return [(width - long * scale) / 2 + a * scale, (height - short * scale) / 2 + b * scale];
  };
  g.scale(ratio, ratio);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // All of the edge, then all of the floor over it: drawn piece by piece, each edge covers the floor before it.
  for (const edge of [true, false]) {
    for (let i = 1; i < track.samples.length; i++) {
      const a = track.samples[i - 1];
      const b = track.samples[i];
      // Two samples far apart are not joined by floor: a jump's gap, or the next segment.
      if (Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]) > 3) continue;
      g.strokeStyle = edge ? colours.wall : b.depth > 0 ? '#3aa0dc' : colours.floor;
      g.lineWidth = Math.max(2, b.half * 2 * scale) + (edge ? 3 : 0);
      g.beginPath();
      g.moveTo(...at(a.pos));
      g.lineTo(...at(b.pos));
      g.stroke();
    }
  }
  // The start is the sample with the most track still ahead of it, wherever it comes in the list.
  const [sx, sy] = at(track.samples.reduce((first, s) => (s.remaining > first.remaining ? s : first)).pos);
  g.fillStyle = '#3a2a12';
  g.beginPath();
  g.arc(sx, sy, 4, 0, Math.PI * 2);
  g.fill();
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

/**
 * The faster physics build needs WebAssembly SIMD, which every current browser has and an old one
 * may not. This is the smallest module that uses it (the test the wasm-feature-detect package
 * makes); a browser that will not take it races on the plain build.
 */
const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));

const front = document.querySelector<HTMLElement>('#front')!;
document.querySelector<HTMLElement>('#stage')!.hidden = true;
document.documentElement.classList.add('front');
document.title = 'Marblewood';
const sketches: [HTMLCanvasElement, Entry][] = [];
// The way to the Your marble page: the marble they chose, as a dot. The words are working labels.
const mine = el('a', { className: 'mine', href: `./?marble=1${look === 'kit' ? '&look=kit' : ''}` }, el('i'), 'Your marble');
mine.querySelector('i')!.style.background = swatch(loadLook());
front.append(
  el('div', { className: 'top' }, el('h1', {}, 'Marblewood'), el('div', { className: 'top' }, el('a', { className: 'mine', href: `./?deck=1${look === 'kit' ? '&look=kit' : ''}` }, 'Host a channel'), mine)),
  el('p', { className: 'lead' }, 'Pick a course. 300 marbles race it, and one of them is yours.'),
  ...ROWS.filter((row) => row.entries.length > 0).flatMap((row) => [
    el('h2', {}, row.title),
    el(
      'div',
      { className: 'row' },
      ...row.entries.map((entry) => {
        const canvas = el('canvas');
        sketches.push([canvas, entry]);
        // The front page's races have no readout, and a way back.
        return el('a', { className: 'card', href: `./?${entry.query}&menu=1&hud=0${simd ? '&engine=simd' : ''}${look === 'kit' ? '&look=kit' : ''}` }, canvas, el('strong', {}, entry.id), el('span', {}, entry.note));
      }),
    ),
  ]),
);
front.hidden = false;

// One course built and drawn a frame, so the page is there at once and fills in.
const next = (): void => {
  const job = sketches.shift();
  if (!job) return;
  try {
    sketch(job[0], job[1].track());
  } catch (error) {
    // A card without its picture still races.
    console.warn(`No sketch of ${job[1].id}:`, error);
  }
  requestAnimationFrame(next);
};
requestAnimationFrame(next);
