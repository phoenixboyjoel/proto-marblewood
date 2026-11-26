import './ui.css';
import { TUNING } from '../core/tuning.ts';

/**
 * The few things every piece of the Stage's UI is made with. The pieces themselves are beside this
 * file; none of them knows about the Stage or the simulation, so the sheet (ui.html) can show them
 * with made-up data. What they look like is ui.css.
 */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  if (cls) made.className = cls;
  if (text) made.textContent = text;
  return made;
}

/** A marble as a dot beside its name. `background` is any CSS background: a colour, or a look's swatch. */
export function dot(background: string): HTMLElement {
  const made = el('i', 'mw-dot');
  made.style.background = background;
  return made;
}

/** Write a piece of text only if it has changed: most of what is shown is the same from one frame to the next. */
export function say(where: HTMLElement, text: string): void {
  if (where.textContent !== text) where.textContent = text;
}

/**
 * Size everything to the page: 1 on a 1920x1080 Stage, and in proportion on any other, times what
 * the address asked for (?ui=1.2). Not below uiMinScale, or a phone's would be too small to read.
 */
export function setScale(width: number, height: number, asked = 1, root: HTMLElement = document.documentElement): number {
  const u = Math.max(TUNING.uiMinScale, Math.min(width / 1920, height / 1080)) * asked;
  root.style.setProperty('--u', u.toFixed(4));
  if (root === document.documentElement) current = u;
  return u;
}

/**
 * Dress everything in the wooden pieces, where they are: tools/wood-ui.ts copies them into
 * public/ui/wood, which is not in the repository. Where they are not, nothing changes, and the
 * plain boxes of ui.css are what is shown. Says which it was.
 *
 * The stylesheet is given the pieces' addresses from here, and does not name the files itself: a
 * file that is not there when the site is built would be left in it as a path that goes nowhere.
 */
export async function dress(root: HTMLElement = document.documentElement): Promise<boolean> {
  const at = (file: string): string => new URL(`./ui/wood/${file}`, document.baseURI).href;
  try {
    const res = await fetch(at('manifest.json'));
    // A dev server answers for a file it does not have with the front page: that is not a list of pieces.
    const said = res.ok ? ((await res.json()) as { pieces?: unknown }) : null;
    if (!said || !Array.isArray(said.pieces)) return false;
    for (const piece of said.pieces) if (typeof piece === 'string' && /^[a-z]+$/.test(piece)) root.style.setProperty(`--wood-${piece}`, `url("${at(`${piece}.png`)}")`);
    root.classList.add('wood');
    return true;
  } catch {
    return false;
  }
}

let current = 1;
/** The page's scale as last set: how many pixels one --u is. For the few sizes worked out in code. */
export const scale = (): number => current;

/** Where things are put: down the left, down the right, across the top, across the foot, and the bottom left corner. */
export interface Places {
  left: HTMLElement;
  right: HTMLElement;
  top: HTMLElement;
  foot: HTMLElement;
  corner: HTMLElement;
}

const made = new WeakMap<HTMLElement, Places>();
/** The five places on a page, made once. Things put in one stand in a column and never on each other. */
export function places(page: HTMLElement = document.body): Places {
  let all = made.get(page);
  if (!all) {
    all = { left: el('div', 'mw-col mw-left'), right: el('div', 'mw-col mw-right'), top: el('div', 'mw-col mw-top'), foot: el('div', 'mw-col mw-foot'), corner: el('div', 'mw-col mw-corner') };
    page.append(all.left, all.right, all.top, all.foot, all.corner);
    made.set(page, all);
  }
  return all;
}
