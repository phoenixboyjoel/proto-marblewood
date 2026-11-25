import { KINDS, courseProblems, crossings, layCourse, type CourseData, type KindName, type Laid } from '../core/course-data.ts';
import { COURSES } from '../core/courses.ts';
import type { RaceMeasure } from '../core/measure.ts';
import { TUNING } from '../core/tuning.ts';
import type { MeasureMessage, MeasureStart } from './measure-worker.ts';
import { EditorView } from './view.ts';

/**
 * The dev course editor: http://localhost:5192/edit.html while `npm run dev` is up. A course is a
 * list of pieces; this adds, removes, reorders and tunes them, shows what the builder makes of it
 * and what rules it breaks, races it on the Stage, measures it over a few races with nothing
 * drawn, and saves it to courses/NAME.json. It is a dev tool and is not in a build. `?course=NAME` opens a saved course, or a built-in one by its id.
 */
type Loose = { piece: string } & Record<string, unknown>;
interface Draft {
  name: string;
  start?: [number, number, number];
  pieces: Loose[];
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const copy = <T>(value: T): T => structuredClone(value);
const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/;
const PADS = ['speed', 'felt', 'trampoline', 'paint'];

let course: Draft = copy(COURSES.wide) as Draft;
course.name = 'wide-copy';
let selected = 0;
let laid: Laid | null = null;
let dirty = false;
const undo: string[] = [];
/** The field last typed in. A run of edits to one field is one step to undo. */
let editing = '';

const panel = document.querySelector<HTMLElement>('#panel')!;
const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const viewport = document.querySelector<HTMLElement>('#viewport')!;
const raceFrame = document.querySelector<HTMLIFrameElement>('#race')!;
const raceBar = document.querySelector<HTMLElement>('#racebar')!;
const view = new EditorView(canvas, document.querySelector<HTMLElement>('#labels')!);
const fit = (): void => view.resize(viewport.clientWidth, viewport.clientHeight);
window.addEventListener('resize', fit);
fit();

// The panel, top to bottom.
const nameBox = el('input', { size: 16, title: 'Working id: lowercase letters, digits and dashes. The player-facing name is not set here.' });
const fromBox = el('select');
const saveButton = el('button', {}, 'Save');
const undoButton = el('button', { title: 'Ctrl+Z outside a field' }, 'Undo');
const raceButton = el('button', {}, 'Race it');
const marblesBox = el('input', { type: 'number', value: '300', min: '1', max: '1000', title: 'Marbles in the race' });
marblesBox.style.width = '64px';
const measureButton = el('button', { title: 'Race it flat out, with nothing drawn, and mark the numbers against the bounds' }, 'Measure');
const racesBox = el('input', { type: 'number', value: '3', min: '1', max: '20', title: 'Races to measure. The first is seed report-0, as in npm run race' });
racesBox.style.width = '48px';
const measuredNote = el('div', { className: 'hint' }, 'Not measured yet. Measure races the course with nothing drawn: about twenty seconds a race for 300 marbles.');
const measuredBox = el('div', { id: 'measured' });
const status = el('div', { id: 'status' });
const summary = el('div', { className: 'hint' });
const problemsBox = el('div', { id: 'problems' });
const list = el('div', { id: 'list' });
const kindBox = el('select');
for (const kind of Object.keys(KINDS)) kindBox.append(el('option', { value: kind }, kind));
kindBox.value = 'ramp';
const addButton = el('button', {}, 'Add after the selected piece');
const addRow = el('div', { className: 'row' }, kindBox, addButton);
addRow.style.marginTop = '6px';
const about = el('p', { id: 'about' });
const form = el('div', { id: 'form' });
panel.append(
  el('h1', {}, 'Course editor'),
  el('div', { className: 'row' }, 'Start from', fromBox),
  el('div', { className: 'row' }, 'Name', nameBox, saveButton, undoButton),
  el('div', { className: 'row' }, raceButton, 'with', marblesBox, 'marbles', el('button', { onclick: () => view.fit() }, 'See it all')),
  el('div', { className: 'row' }, measureButton, 'over', racesBox, 'races'),
  status,
  summary,
  el('h2', {}, 'Checks'),
  problemsBox,
  el('h2', {}, 'Measured'),
  measuredNote,
  measuredBox,
  el('h2', {}, 'Pieces'),
  list,
  addRow,
  el('h2', {}, 'The selected piece'),
  about,
  form,
  el('p', { className: 'hint' }, 'Click a piece in the list or on the course to select it; double-click it in the list to look at it. Distances are along the track. Across the track, + is the side a positive turn bends towards. What each option does is in the comment over the piece in src/core/pieces.ts.'),
);

const say = (text: string): void => {
  status.textContent = text;
};

/** Remember the course as it is, before changing it. */
const remember = (): void => {
  editing = '';
  const now = JSON.stringify(course);
  if (undo[undo.length - 1] === now) return;
  undo.push(now);
  if (undo.length > 200) undo.shift();
};

const changed = (): void => {
  dirty = true;
  rebuild();
};

/** Height of the floor at a distance along the course, to say how far a piece falls. */
const heightAt = (distance: number): number => {
  if (!laid) return 0;
  let best = laid.track.samples[0];
  for (const s of laid.track.samples) if (Math.abs(laid.track.length - s.remaining - distance) < Math.abs(laid.track.length - best.remaining - distance)) best = s;
  return best.pos[1];
};

/**
 * Numbers too big to be meant: a slip of the finger must not build a million pegs. A turn is in
 * degrees, and a helix of several turns is meant: that may be ten turns either way.
 */
function tooBig(value: unknown, key = ''): boolean {
  if (typeof value === 'number') return Math.abs(value) > (key === 'degrees' ? 3600 : 500);
  if (Array.isArray(value)) return value.some((v) => tooBig(v));
  if (value && typeof value === 'object') return Object.entries(value).some(([k, v]) => tooBig(v, k));
  return false;
}

function rebuild(): void {
  const problems = courseProblems(course);
  course.pieces.forEach((p, i) => {
    if (tooBig(p)) problems.push(`Piece ${i + 1} (${p.piece}) has a number in it too big to be meant`);
  });
  let fresh: Laid | null = null;
  if (problems.length === 0) {
    try {
      fresh = layCourse(course as CourseData);
      if (!fresh.track.collider.positions.every((v) => Number.isFinite(v))) throw new Error('some number in it puts the track nowhere');
    } catch (error) {
      fresh = null;
      problems.push(`It cannot be built: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (fresh) {
    laid = fresh;
    view.show(
      fresh,
      course.pieces.map((p, i) => `${i + 1} ${typeof p.name === 'string' ? p.name : p.piece}`),
      selected,
    );
    problems.push(...fresh.track.warnings.map((w) => `RULE  ${w}`), ...crossings(fresh.track));
  }

  problemsBox.replaceChildren(...(problems.length === 0 ? [el('div', { className: 'ok' }, 'Nothing found. The rules a race checks (does everyone finish, resets, skips) need a race.')] : problems.map((p) => el('div', {}, p))));
  const t = fresh?.track;
  summary.textContent = t
    ? `${t.length.toFixed(1)} units long, falls ${(t.samples[0].pos[1] - t.samples[t.samples.length - 1].pos[1]).toFixed(1)}, ${course.pieces.length} pieces, ${t.collider.indices.length / 3} triangles`
    : 'Showing the last course that could be built.';
  saveButton.textContent = dirty ? 'Save *' : 'Save';
  undoButton.disabled = undo.length === 0;
  raceButton.disabled = !fresh;
  buildable = fresh !== null;
  measureButton.disabled = !buildable && !measuring;
  renderMeasured();
  renderList(fresh !== null);
}

// Measuring: a worker races the course flat out and sends each race's numbers as it ends.
let buildable = false;
let measuring: Worker | null = null;
let measured: RaceMeasure[] = [];
/** What was measured: the course as text, how many marbles and how many races were asked for. */
let measuredOf = { course: '', count: 0, races: 0 };
let measuringNow = '';

const spread = (values: number[], digits: number, unit = ''): string => {
  if (values.length === 0) return 'never';
  const low = Math.min(...values).toFixed(digits);
  const high = Math.max(...values).toFixed(digits);
  return low === high ? `${low}${unit}` : `${low} to ${high}${unit}`;
};
const meanOf = (values: number[]): number => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);

function renderMeasured(): void {
  if (measuredOf.races === 0) return;
  const stale = JSON.stringify(course) !== measuredOf.course;
  measuredNote.textContent =
    `${measured.length} of ${measuredOf.races} ${measuredOf.races === 1 ? 'race' : 'races'}, ${measuredOf.count} marbles, seeds report-0 on.` +
    (measuring ? `  ${measuringNow}` : measured.length < measuredOf.races ? '  Stopped.' : '') +
    (stale ? '  The course has changed since: these are for the course as it was.' : '') +
    (measuredOf.count === 300 ? '' : '  The bounds are for 300 marbles.');
  if (measured.length === 0) return void measuredBox.replaceChildren();
  const n = measuredOf.count;
  const numbers = (pick: (m: RaceMeasure) => number | null): number[] => measured.map(pick).filter((v): v is number => v !== null);
  const [skipLow, skipHigh] = TUNING.boundSkipShare;
  const within = (values: number[], low: number, high: number): string => (values.length < measured.length ? 'misses' : values.every((v) => v >= low && v < high) ? 'pass' : values.some((v) => v >= high) ? 'over' : 'under');
  const after = numbers((m) => (m.first === null || m.ninety === null ? null : Math.round((m.ninety - m.first) * 10) / 10));
  const resets = measured.map((m) => (m.resets / n) * 100);
  const skips = measured.map((m) => (m.skippers / n) * 100);
  const quarter = numbers((m) => m.quarterToFinish);
  const steps = measured.map((m) => m.stepP99);
  const budget = 500 / TUNING.simHz;
  const rows: [string, string, string, string][] = [
    ['Everyone finishes', '100%', measured.every((m) => m.unfinished === 0) ? 'all home' : `${spread(measured.map((m) => m.unfinished), 0)} not home`, measured.every((m) => m.unfinished === 0) ? 'pass' : 'misses'],
    // How long a race should feel is TODO(joel): there is no bound to mark this against.
    ['First finisher', 'not set', spread(numbers((m) => m.first), 1, ' s'), ''],
    ['90% home after the first', `under ${TUNING.boundSpreadSeconds} s`, spread(after, 1, ' s'), within(after, -Infinity, TUNING.boundSpreadSeconds)],
    ['Resets', `under ${TUNING.boundResetShare * 100}% of the field`, spread(resets, 1, '%'), within(resets, -Infinity, TUNING.boundResetShare * 100)],
    ['Marbles taking a skip', `${skipLow * 100} to ${skipHigh * 100}%`, spread(skips, 1, '%'), within(skips, skipLow * 100, skipHigh * 100)],
    ['Start order kept', `under ${TUNING.boundStartOrder}`, spread(measured.map((m) => m.gridToFinish), 2), within(measured.map((m) => m.gridToFinish), -Infinity, TUNING.boundStartOrder)],
    ['Quarter-way order kept', `under ${TUNING.boundQuarterOrder}`, spread(quarter, 2), within(quarter, -Infinity, TUNING.boundQuarterOrder)],
    ['Step time, 99th percentile', `under ${budget.toFixed(1)} ms`, `${spread(steps, 1, ' ms')} here`, within(steps, -Infinity, budget)],
  ];
  const table = (head: string[], body: (string | number)[][], verdicts = false): HTMLTableElement =>
    el(
      'table',
      {},
      el('tr', {}, ...head.map((h) => el('th', {}, h))),
      ...body.map((cells) => el('tr', {}, ...cells.map((c, k) => el('td', verdicts && k === cells.length - 1 ? { className: c === 'pass' ? 'pass' : c === '' ? '' : 'miss' } : {}, String(c))))),
    );
  const parts: HTMLElement[] = [table(['Measure', 'Bound', 'Measured', ''], rows, true)];

  // Piece by piece, by the order marbles first pass each mark, averaged over the races.
  const marks = measured[0].marks.map((first) => {
    const all = measured.map((m) => m.marks.find((k) => k.mark === first.mark)).filter((k) => k !== undefined);
    const kept = all.map((k) => k.kept).filter((v): v is number => v !== null);
    return [first.mark, first.at.toFixed(1), meanOf(all.map((k) => k.settled)).toFixed(2), kept.length ? meanOf(kept).toFixed(2) : '', meanOf(all.map((k) => k.frontTen)).toFixed(1), meanOf(all.map((k) => k.winnerWas)).toFixed(1)];
  });
  if (marks.length > 0) {
    parts.push(
      el('p', { className: 'hint' }, 'By the order marbles pass the start of each piece. Settled: how close that order is to the finish (1 is decided). Kept: how much of the order the piece before left alone (1 mixed nothing). Front ten: how many of the first ten there finish top ten.'),
      table(['From', 'At', 'Settled', 'Kept', 'Front ten', 'Winner was'], marks),
    );
  }
  const tally = (pick: (m: RaceMeasure) => Record<string, number>): [string, number][] => {
    const sum: Record<string, number> = {};
    for (const m of measured) for (const [key, count] of Object.entries(pick(m))) sum[key] = (sum[key] ?? 0) + count;
    return Object.entries(sum).sort((a, b) => b[1] - a[1]);
  };
  const lost = tally((m) => m.resetsAt);
  if (lost.length > 0) parts.push(el('p', { className: 'hint' }, `Resets over ${measured.length} ${measured.length === 1 ? 'race' : 'races'}, by where: ${lost.map(([where, count]) => `${where} ${count}`).join(', ')}.`));
  const stuck = tally((m) => m.stuckAt);
  if (stuck.length > 0) parts.push(el('p', { className: 'hint' }, `Never home, by where they were left: ${stuck.map(([where, count]) => `${where} ${count}`).join(', ')}.`));
  measuredBox.replaceChildren(...parts);
}

const stopMeasuring = (): void => {
  measuring?.terminate();
  measuring = null;
  measureButton.textContent = 'Measure';
  measureButton.disabled = !buildable;
};
measureButton.addEventListener('click', () => {
  if (measuring) {
    stopMeasuring();
    return renderMeasured();
  }
  const count = Math.max(1, Math.min(1000, Number(marblesBox.value) || 300));
  const races = Math.max(1, Math.min(20, Math.round(Number(racesBox.value)) || 3));
  measured = [];
  measuredOf = { course: JSON.stringify(course), count, races };
  measuringNow = 'Starting.';
  measuring = new Worker(new URL('./measure-worker.ts', import.meta.url), { type: 'module' });
  measureButton.textContent = 'Stop';
  measuring.onmessage = (event: MessageEvent<MeasureMessage>) => {
    const msg = event.data;
    if (msg.type === 'progress') measuringNow = `Race ${msg.run + 1}: ${msg.seconds.toFixed(0)} s in, ${msg.home} home.`;
    if (msg.type === 'race') measured.push(msg.measure);
    if (msg.type === 'failed') say(`Measuring stopped: ${msg.why}`);
    if (msg.type === 'done' || msg.type === 'failed') stopMeasuring();
    renderMeasured();
  };
  const start: MeasureStart = { course: copy(course) as CourseData, count, races, cap: 180 };
  measuring.postMessage(start);
  renderMeasured();
});

function renderList(current: boolean): void {
  list.replaceChildren(
    ...course.pieces.map((p, i) => {
      const span = current && laid && laid.spans[i] ? laid.spans[i] : null;
      const long = span ? span[1] - span[0] : 0;
      // Rounded first, so a level piece reads 0.0 and not -0.0.
      const down = span ? Math.round((heightAt(span[0]) - heightAt(span[1])) * 10) / 10 : 0;
      const size = span && long >= 0.05 ? `${long.toFixed(1)} long  ${down < 0 ? `${(-down).toFixed(1)} up` : `${down.toFixed(1)} down`}` : '';
      const row = el('div', { className: i === selected ? 'piece on' : 'piece' }, el('span', { className: 'what' }, `${i + 1}  ${p.piece}${typeof p.name === 'string' ? `  "${p.name}"` : ''}${p.wet ? '  (wet)' : ''}`), el('span', { className: 'size' }, size));
      row.addEventListener('click', () => select(i, false));
      row.addEventListener('dblclick', () => view.fit(i));
      if (i === selected) {
        const act = (label: string, title: string, run: () => void): HTMLButtonElement =>
          el('button', {
            title,
            onclick: (e: MouseEvent) => {
              e.stopPropagation();
              remember();
              run();
              renderForm();
              changed();
            },
          }, label);
        row.append(
          act('↑', 'Move earlier', () => {
            if (i === 0) return;
            [course.pieces[i - 1], course.pieces[i]] = [course.pieces[i], course.pieces[i - 1]];
            selected = i - 1;
          }),
          act('↓', 'Move later', () => {
            if (i === course.pieces.length - 1) return;
            [course.pieces[i + 1], course.pieces[i]] = [course.pieces[i], course.pieces[i + 1]];
            selected = i + 1;
          }),
          act('⧉', 'Duplicate', () => {
            course.pieces.splice(i + 1, 0, copy(p));
            selected = i + 1;
          }),
          act('✕', 'Remove', () => {
            course.pieces.splice(i, 1);
            selected = Math.max(0, Math.min(course.pieces.length - 1, i));
          }),
        );
      }
      return row;
    }),
  );
}

function select(i: number, scroll: boolean): void {
  selected = i;
  editing = '';
  view.select(i);
  renderList(true);
  renderForm();
  if (scroll) list.children[i]?.scrollIntoView({ block: 'nearest' });
}
view.onPick = (i) => select(i, true);

/** One field of the selected piece. `example` says what kind of value it holds; `needed` that it cannot be left out. */
function field(piece: Loose, key: string, example: unknown, needed: boolean): HTMLElement {
  const has = key in piece;
  const label = el('label', { className: has ? '' : 'unset' }, el('span', {}, key));
  const set = (value: unknown): void => {
    const here = `${selected}:${key}`;
    if (editing !== here) remember();
    editing = here;
    if (value === undefined) delete piece[key];
    else piece[key] = value;
    label.className = key in piece ? '' : 'unset';
    changed();
  };
  if (key === 'kind') {
    const box = el('select');
    for (const pad of PADS) box.append(el('option', { value: pad }, pad));
    box.value = String(piece[key]);
    box.addEventListener('change', () => set(box.value));
    label.append(box);
    return label;
  }
  const number = typeof example === 'number';
  const text = typeof example === 'string';
  const box = el('input', number ? { type: 'number', step: '0.1' } : { type: 'text' });
  const show = (value: unknown): string => (number || text ? String(value) : JSON.stringify(value));
  if (has) box.value = show(piece[key]);
  else box.placeholder = `not set  (such as ${show(example)})`;
  box.addEventListener('input', () => {
    const raw = box.value.trim();
    box.classList.remove('bad');
    if (raw === '') {
      if (needed) box.classList.add('bad');
      else set(undefined);
      return;
    }
    if (number) {
      const value = Number(raw);
      if (Number.isFinite(value)) set(value);
      else box.classList.add('bad');
    } else if (text) {
      set(raw);
    } else {
      try {
        set(JSON.parse(raw));
      } catch {
        box.classList.add('bad');
      }
    }
  });
  label.append(box);
  return label;
}

function renderForm(): void {
  const piece = course.pieces[selected];
  if (!piece || !(piece.piece in KINDS)) {
    about.textContent = '';
    form.replaceChildren();
    return;
  }
  const kind = KINDS[piece.piece as KindName] as { about: string; fresh: Record<string, unknown>; more: Record<string, unknown> };
  about.textContent = kind.about;
  const fields = [
    ...Object.entries(kind.fresh).map(([key, example]) => field(piece, key, example, true)),
    ...Object.entries(kind.more).map(([key, example]) => field(piece, key, example, false)),
    // Water over the piece: any piece that lays track may run wet.
    field(piece, 'wet', { depth: TUNING.flumeDepth, flow: TUNING.flumeFlow }, false),
    field(piece, 'note', 'why it is here', false),
  ];
  form.replaceChildren(...fields);
}

addButton.addEventListener('click', () => {
  remember();
  const kind = kindBox.value as KindName;
  // Not after the finish line: a course ends with it.
  const at = Math.min(selected + 1, course.pieces[course.pieces.length - 1]?.piece === 'finishLine' ? course.pieces.length - 1 : course.pieces.length);
  course.pieces.splice(at, 0, { piece: kind, ...copy(KINDS[kind].fresh) });
  selected = at;
  renderForm();
  changed();
  view.fit(selected);
});

undoButton.addEventListener('click', () => {
  const last = undo.pop();
  if (!last) return;
  course = JSON.parse(last) as Draft;
  selected = Math.min(selected, course.pieces.length - 1);
  nameBox.value = course.name;
  renderForm();
  changed();
});

nameBox.addEventListener('input', () => {
  course.name = nameBox.value.trim();
  dirty = true;
  nameBox.classList.toggle('bad', !NAME.test(course.name) || RESERVED.test(course.name));
  saveButton.textContent = 'Save *';
});

/** One piece to a line, so a change to a course reads as a change to its pieces. */
const courseText = (c: Draft): string => {
  const head = [`  "name": ${JSON.stringify(c.name)}`, ...(c.start ? [`  "start": ${JSON.stringify(c.start)}`] : [])];
  return `{\n${head.join(',\n')},\n  "pieces": [\n${c.pieces.map((p) => `    ${JSON.stringify(p)}`).join(',\n')}\n  ]\n}\n`;
};

async function save(): Promise<void> {
  if (!NAME.test(course.name) || RESERVED.test(course.name)) return say('A name is lowercase letters, digits and dashes, 40 at most.');
  const problems = courseProblems(course);
  if (problems.length > 0) return say('Not saved: see Checks.');
  try {
    const res = await fetch(`/__courses/${course.name}`, { method: 'PUT', body: courseText(course) });
    const body = (await res.json()) as { saved?: string; error?: string };
    if (!res.ok) return say(`Not saved: ${body.error ?? res.status}`);
    dirty = false;
    saveButton.textContent = 'Save';
    say(`Saved ${body.saved}. Measure it with: npm run race -- --course ${course.name}`);
    void listCourses();
  } catch (error) {
    say(`Not saved: ${String(error)}. Saving needs the dev server (npm run dev).`);
  }
}
saveButton.addEventListener('click', () => void save());

function open(next: Draft, said: string): void {
  remember();
  course = next;
  selected = 0;
  dirty = false;
  nameBox.value = course.name;
  nameBox.classList.remove('bad');
  renderForm();
  rebuild();
  view.fit();
  say(said);
}

async function openSaved(name: string): Promise<boolean> {
  try {
    const res = await fetch(`/__courses/${name}`);
    if (!res.ok) return false;
    const data = (await res.json()) as Draft;
    open(data, `Opened courses/${name}.json`);
    return true;
  } catch {
    return false;
  }
}

function openBuiltIn(name: string): void {
  const next = copy(COURSES[name]) as Draft;
  // A copy under its own name: the built-in courses are the ones the recorded results were measured on.
  next.name = `${name}-copy`;
  open(next, `A copy of the built-in course ${name}. Saving it writes courses/${next.name}.json.`);
}

async function listCourses(): Promise<string[]> {
  let saved: string[] = [];
  try {
    saved = (await (await fetch('/__courses')).json()) as string[];
  } catch {
    // No dev server: only the built-in courses are offered.
  }
  fromBox.replaceChildren(el('option', { value: '' }, 'choose a course'), ...saved.map((n) => el('option', { value: `saved:${n}` }, `${n}  (saved)`)), ...Object.keys(COURSES).map((n) => el('option', { value: `built:${n}` }, `${n}  (built in)`)));
  return saved;
}
fromBox.addEventListener('change', () => {
  const [where, name] = fromBox.value.split(':');
  if (dirty && !window.confirm('Leave the course you are editing? It has changes that are not saved.')) {
    fromBox.value = '';
    return;
  }
  if (where === 'saved') void openSaved(name);
  if (where === 'built') openBuiltIn(name);
  fromBox.value = '';
});

// Racing it: the Stage, in a frame over the view, asks this page for the course as it is now.
window.addEventListener('message', (event) => {
  if (event.origin !== location.origin || event.source !== raceFrame.contentWindow) return;
  if ((event.data as { type?: string } | null)?.type === 'course?') raceFrame.contentWindow?.postMessage({ type: 'course', course: copy(course) }, location.origin);
});
const stopRace = (): void => {
  raceFrame.hidden = true;
  raceBar.hidden = true;
  raceFrame.src = 'about:blank';
};
const startRace = (): void => {
  const n = Math.max(1, Math.min(1000, Number(marblesBox.value) || 300));
  raceFrame.src = `./?course=@editor&n=${n}&engine=simd`;
  raceFrame.hidden = false;
  raceBar.hidden = false;
};
raceBar.append(el('button', { onclick: startRace }, 'Race again'), el('button', { onclick: stopRace }, 'Back to editing'));
raceButton.addEventListener('click', startRace);

window.addEventListener('keydown', (e) => {
  const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    void save();
  } else if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !typing) {
    e.preventDefault();
    undoButton.click();
  }
});
window.addEventListener('beforeunload', (e) => {
  if (dirty) e.preventDefault();
});

nameBox.value = course.name;
renderForm();
rebuild();
const asked = new URLSearchParams(location.search).get('course');
void listCourses().then(async (saved) => {
  if (!asked) return;
  if (saved.includes(asked)) await openSaved(asked);
  else if (asked in COURSES) openBuiltIn(asked);
  else return say(`There is no course called ${asked}.`);
  // Nothing to go back to: the course just opened is where this session starts.
  undo.length = 0;
  undoButton.disabled = true;
});

// Debug hook, as on the Stage.
Object.assign(window, { editor: { course: () => course, laid: () => laid } });
