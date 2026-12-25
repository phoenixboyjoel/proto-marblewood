import {
  Layout,
  balcony,
  bowl,
  cardMarker,
  cascade,
  corkscrew,
  fans,
  finishLine,
  flume,
  hairpin,
  helix,
  jump,
  lanes,
  braid,
  lift,
  loop,
  pegField,
  pendulums,
  pickup,
  ramp,
  regroupGate,
  slide,
  spinners,
  splashPool,
  squeeze,
  startPad,
  sweeper,
  tippingBucket,
  wet,
  type Piece,
} from './pieces.ts';
import type { PadKind, Track } from './track.ts';
import { TUNING } from './tuning.ts';
import type { V3 } from './vec.ts';

/**
 * A course as data: a name and a list of pieces, each a kind and its options. It is what the
 * courses in courses.ts are written in, what the dev editor (edit.html) reads and writes, and what
 * a saved course in courses/NAME.json holds. Being plain data it can be sent to the simulation's
 * worker, which a list of piece functions cannot.
 */
interface Kind<O> {
  make: (o: O) => Piece;
  /** One line on what it is for, for the editor. */
  about: string;
  /** The options a newly added one starts with: everything it cannot do without. */
  fresh: O;
  /** Options it also takes, each with a value to start from. */
  more: Partial<O>;
}

// The options are whatever the piece itself takes: `fresh` and `more` are checked against that, not the other way about.
const kind = <O>(make: (o: O) => Piece, about: string, fresh: NoInfer<O>, more: Partial<NoInfer<O>> = {}): Kind<O> => ({ make, about, fresh, more });

const width = { half: 2, ease: 3 };
const pegRows = { first: 3.5, rowGap: 1.6, count: 4, rows: [[-1.2, 0, 1.2], [-0.6, 0.6]] };
const orbitMore = { side: 1 as 1 | -1, drop: 0, speed: 9, lead: TUNING.loopLead };

/** Every kind of piece a course may be made of. A new piece in pieces.ts is added here too. */
export const KINDS = {
  startPad: kind(startPad, 'Start: a walled pad that holds the field as a heap. Every course begins with one.', { run: 14, drop: 2.4, half: 2.6, wall: 1.5, columns: 11, layers: 3 }, { spacing: 0.45, lift: 0.3 }),
  ramp: kind(ramp, 'Spread: a plain straight. The fast get ahead. `half` changes the width over `ease` units.', { run: 8, drop: 1 }, { name: 'ramp', ...width }),
  squeeze: kind(squeeze, 'A straight that narrows the field. Never under six marbles wide.', { run: 8, drop: 0.9, half: 1.2, ease: 7 }),
  sweeper: kind(sweeper, 'Spread: a wide banked curve. Positive degrees turn towards +side.', { degrees: 180, radius: 6, drop: 2 }, width),
  helix: kind(helix, 'Feature: a sweeper that goes all the way round, or more.', { degrees: -360, radius: 4, drop: 4 }, width),
  hairpin: kind(hairpin, 'A tight flat turn that doubles the track back beside itself.', { degrees: 180, radius: 1.5, drop: 0.5 }, width),
  pegField: kind(pegField, 'Mixer: staggered rows of pegs. `rows` are offsets across the track, used in turn. Needs a pack.', { run: 10, drop: 1.4, ...pegRows }, { name: 'pegs', ...width }),
  lanes: kind(lanes, 'Spread: low dividers split the floor into lanes. `pegs` puts single pegs down the floor: against a divider, or well clear of it.', { run: 14, drop: 1.6, dividers: [-0.67, 0.67] }, { inset: 1.5, pegs: { first: 3, gap: 2.4, count: 4, across: [-0.45, 0.45] }, ...width }),
  braid: kind(braid, 'Spread: the floor opens wide and islands stand in it. On a river the water parts round each, fastest down the widest way.', { run: 24, drop: 1, half: 6, islands: [{ at: 5, length: 10, across: -2, half: 1.2 }, { at: 12, length: 9, across: 2.2, half: 1.2 }] }, { name: 'braid', ease: 5 }),
  regroupGate: kind(regroupGate, 'Regroup: a bar across the track at the pen. It holds the leaders until most of the field has caught up.', { holdBack: 9 }, { back: 0.5, share: TUNING.gateShare, maxWait: TUNING.gateMaxWait }),
  cascade: kind(cascade, 'Mixer: a flight of steps. `exitHalf` narrows the floor to the foot of them.', { steps: 4, tread: 1.6, treadDrop: 0.06, riser: 0.5, riserDrop: 0.6 }, { exitHalf: 1.4, taperFrom: 6 }),
  balcony: kind(balcony, 'Risk: two decks joined by a hairpin. Over the upper deck`s low wall is a skip onto the lower. Needs a pack.', { run: 14, drop: 1, degrees: 180, radius: 1.5, turnDrop: 0.5 }, { wall: TUNING.balconyWall, open: [2, 12], turnWall: TUNING.balconyTurnWall, over: false }),
  spinners: kind(spinners, 'Mixer: crosses turning flat on the floor. Each row is how far in it stands and where its spinners are.', { run: 10, drop: 1.4, rows: [{ at: 3.5, across: [-1.3, 1.3] }, { at: 6.5, across: [0] }] }, { arm: TUNING.spinnerArm, period: TUNING.spinnerPeriod, name: 'spinners', ...width }),
  pendulums: kind(pendulums, 'Mixer: balls swinging across the track, `at` units in.', { run: 12, drop: 1.6, at: [3, 6, 9] }, { swing: TUNING.pendulumSwing, period: TUNING.pendulumPeriod, name: 'pendulums', ...width }),
  lift: kind(lift, 'Feature: paddles push the field up a ramp in batches. It gives height back.', { run: 8, climb: 3, landing: 1.5 }, { lead: 1, holdBack: 6, spacing: TUNING.liftSpacing, speed: TUNING.liftSpeed }),
  tippingBucket: kind(tippingBucket, 'Regroup: a tray that collects `load` marbles and tips them off together.', { run: 10, drop: 1.2, at: 4, load: 30 }, { length: TUNING.bucketLength, maxWait: TUNING.bucketMaxWait, holdBack: 4, ...width }),
  flume: kind(flume, 'Feature: a channel of fast shallow water. Quick even where it is nearly level.', { run: 14, drop: 0.7 }, { depth: TUNING.flumeDepth, flow: TUNING.flumeFlow, name: 'flume', ...width }),
  slide: kind(slide, 'Feature: a water slide, a dished channel of running water. This is a straight one: give a sweeper or a helix `wet` with a `dish` for a bend.', { run: 12, drop: 1.6 }, { depth: TUNING.slideDepth, flow: TUNING.slideFlow, dish: TUNING.slideDish, wall: TUNING.outsideWallHeight, name: 'slide', ...width }),
  splashPool: kind(splashPool, 'Mixer and brake: deep, nearly still water. Put a gate at its lip or it regroups nobody.', { run: 10, drop: 0.3 }, { depth: TUNING.poolDepth, flow: TUNING.poolFlow, inRun: 2, outRun: 3 }),
  bowl: kind(bowl, 'Mixer: a wet cone the field circles and drops through. Needs a pack.', {}, {
    side: 1,
    approach: 6,
    approachDrop: 1.2,
    panRun: 6,
    panDrop: 0.9,
    shape: { radius: TUNING.bowlRadius, hole: TUNING.bowlHole, slope: TUNING.bowlSlope, turns: TUNING.bowlTurns, wall: TUNING.bowlWall, depth: TUNING.bowlDepth, flow: TUNING.bowlFlow },
  }),
  pickup: kind(
    (o: { kind: PadKind; back: number; length: number; across: [number, number] }) => pickup(o.kind, o),
    'A pickup on the floor just laid, from `back` units before the pen: speed, felt, trampoline or paint.',
    { kind: 'speed', back: 6, length: 4, across: [-1, 1] },
  ),
  fans: kind(fans, 'Fans beside the floor just laid. They blow across the track when the crowd turns them on.', { back: 5, length: 5, towards: -1 }),
  jump: kind(jump, 'Risk: a run-up, a break in the floor, and a landing lower down.', { run: 8, drop: 1.6, landing: 8, landingDrop: 0.8 }, { gap: TUNING.jumpGap, fall: TUNING.jumpFall, speed: TUNING.jumpSpeed, ...width }),
  loop: kind(loop, 'Feature: a vertical loop. Feed it a stream: nothing waits in front of one.', {}, { radius: TUNING.loopRadius, advance: TUNING.loopAdvance, ...orbitMore }),
  corkscrew: kind(corkscrew, 'Feature: a corkscrew on its side. Feed it a stream, and wind it at about 20 degrees.', {}, { radius: TUNING.corkscrewRadius, advance: TUNING.corkscrewAdvance, turns: TUNING.corkscrewTurns, ...orbitMore }),
  cardMarker: kind(cardMarker, 'A card marker at the pen, or `ahead` of it. Armed cards fire here.', {}, { ahead: 3 }),
  finishLine: kind(finishLine, 'Finale: the run to the line. Every course ends with one.', { run: 12, drop: 0.8 }, width),
};

export type KindName = keyof typeof KINDS;
type OptionsOf<K extends KindName> = (typeof KINDS)[K] extends Kind<infer O> ? NonNullable<O> : never;

/** Running water over a piece: see `wet` in pieces.ts. */
export interface Wet {
  depth: number;
  flow: number;
  wall?: number;
  /** How far the floor's edges stand above its middle. With one, the piece is a slide. */
  dish?: number;
}

/** One piece of a course: its kind, its options, and optionally water over it and a note on why it is there. */
export type PieceData = { [K in KindName]: { piece: K; wet?: Wet; note?: string } & OptionsOf<K> }[KindName];

export interface CourseData {
  /** A working id. The player-facing name is TODO(joel). */
  name: string;
  /** The top of the start pad, on the floor. Left out, it is COURSE_START. */
  start?: V3;
  pieces: PieceData[];
}

export const COURSE_START: V3 = [0, 30, 0];

const pieceOf = (data: PieceData): Piece => {
  const { piece, wet: water, note: _note, ...options } = data;
  // The options were checked against this kind when the data was written (in TypeScript) or read (courseProblems).
  const made = (KINDS[piece].make as (o: unknown) => Piece)(options);
  return water ? wet(water, made) : made;
};

/** A course laid out, and what the editor shows about it. */
export interface Laid {
  track: Track;
  /** Where each piece begins and ends along the course. One that lays no track begins and ends at the pen. */
  spans: [number, number][];
}

export function layCourse(data: CourseData): Laid {
  const layout = new Layout(data.start ?? COURSE_START);
  const spans: [number, number][] = [];
  for (const piece of data.pieces) {
    const from = layout.c.distance;
    pieceOf(piece)(layout);
    spans.push([from, layout.c.distance]);
  }
  return { track: layout.build(data.name), spans };
}

export const buildCourseData = (data: CourseData): Track => layCourse(data).track;

/** Whether a value has the shape of an example: a number for a number, a list of the same for a list. */
function like(example: unknown, value: unknown): boolean {
  if (typeof example === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (typeof example === 'string') return typeof value === 'string';
  if (Array.isArray(example)) return Array.isArray(value) && value.every((v) => example.length === 0 || like(example[0], v));
  if (example && typeof example === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    return Object.entries(example).every(([k, e]) => k in value && like(e, (value as Record<string, unknown>)[k]));
  }
  return false;
}

/**
 * What is wrong with a course read from a file or typed into the editor, as sentences; empty if
 * it can be built. A course in TypeScript does not need this: the compiler has checked it.
 */
export function courseProblems(value: unknown): string[] {
  const out: string[] = [];
  const data = value as Partial<CourseData> | null;
  if (!data || typeof data !== 'object') return ['A course is an object with a name and a list of pieces'];
  if (typeof data.name !== 'string' || data.name === '') out.push('The course has no name');
  if (data.start !== undefined && !like([0], data.start)) out.push('`start` is three numbers');
  if (!Array.isArray(data.pieces)) return [...out, 'The course has no list of pieces'];
  data.pieces.forEach((p: unknown, i) => {
    const where = `Piece ${i + 1}`;
    if (!p || typeof p !== 'object') return void out.push(`${where} is not a piece`);
    const { piece, wet: water, note, ...options } = p as Record<string, unknown>;
    if (typeof piece !== 'string' || !(piece in KINDS)) return void out.push(`${where}: there is no piece called ${String(piece)}`);
    const k = KINDS[piece as KindName] as Kind<Record<string, unknown>>;
    for (const [name, example] of Object.entries(k.fresh)) {
      if (!(name in options)) out.push(`${where} (${piece}) needs \`${name}\``);
      else if (!like(example, options[name])) out.push(`${where} (${piece}): \`${name}\` should look like ${JSON.stringify(example)}`);
    }
    for (const [name, v] of Object.entries(options)) {
      if (name in k.fresh) continue;
      if (!(name in k.more)) out.push(`${where} (${piece}) has no option called \`${name}\``);
      else if (!like(k.more[name], v)) out.push(`${where} (${piece}): \`${name}\` should look like ${JSON.stringify(k.more[name])}`);
    }
    if (water !== undefined && !like({ depth: 0, flow: 0 }, water)) out.push(`${where} (${piece}): \`wet\` should look like {"depth":${TUNING.flumeDepth},"flow":${TUNING.flumeFlow}}`);
    if (note !== undefined && typeof note !== 'string') out.push(`${where} (${piece}): \`note\` is text`);
  });
  const kinds = data.pieces.map((p) => (p as { piece?: unknown } | null)?.piece);
  if (out.length === 0 && kinds[0] !== 'startPad') out.push('A course begins with a startPad');
  if (out.length === 0 && kinds[kinds.length - 1] !== 'finishLine') out.push('A course ends with a finishLine');
  return out;
}

/**
 * Places where the course runs through itself: two stretches of floor, well apart along the
 * track, that overlap on plan with too little height between them for the lower one's walls and a
 * marble. The builder does not look for this; a course in the editor is bent into itself easily.
 * A bowl is left out: its line through the cone winds beside itself on purpose.
 */
export function crossings(track: Track): string[] {
  const clear = 1.5;
  const apart = 6;
  // One sample about every unit of track.
  const picked: { d: number; pos: V3; half: number }[] = [];
  let next = 0;
  for (const s of track.samples) {
    const d = track.length - s.remaining;
    if (d < next) continue;
    next = d + 1;
    if (track.free.some(([front, back]) => s.remaining >= front && s.remaining <= back)) continue;
    picked.push({ d, pos: s.pos, half: s.half });
  }
  const out: string[] = [];
  let reportedUntil = -Infinity;
  for (let i = 0; i < picked.length; i++) {
    const a = picked[i];
    if (a.d < reportedUntil) continue;
    for (let j = i + 1; j < picked.length; j++) {
      const b = picked[j];
      // Two places on one wide floor overlap on plan for as far along it as it is wide: a floor
      // ten across was reported as running through itself six units on.
      if (b.d - a.d < Math.max(apart, a.half + b.half + 2)) continue;
      if (Math.abs(a.pos[1] - b.pos[1]) >= clear) continue;
      if (Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]) >= a.half + b.half - 0.05) continue;
      out.push(`The course runs through itself: ${a.d.toFixed(0)} units in meets ${b.d.toFixed(0)} units in`);
      // One line for each place, not one for every sample of it.
      reportedUntil = a.d + 8;
      break;
    }
  }
  return out;
}
