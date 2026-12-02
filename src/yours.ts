import { VIEWS, type View } from './ui/views.ts';
import { PRESETS, readLook, type MarbleLook } from './core/looks.ts';

/**
 * The visitor's own marble: the look they chose on the Your marble page, kept in their browser.
 * There are no accounts in the prototype, so it is theirs on this browser and nowhere else.
 */
const KEY = 'marblewood.look';

/** The look they chose, or the first preset if they have not chosen one or it cannot be read. */
export function loadLook(): MarbleLook {
  try {
    const kept = localStorage.getItem(KEY);
    const look = kept ? readLook(JSON.parse(kept)) : null;
    if (look) return look;
  } catch {
    // A browser that will not keep it, or something else in its place: the first preset.
  }
  return PRESETS[0].look;
}

export function saveLook(look: MarbleLook): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(look));
  } catch {
    // Not kept. It is still the look for as long as this page is open.
  }
}

const FOLLOW = 'marblewood.follow';
const VIEW = 'marblewood.view';

/**
 * The view of a race they last asked for. Whoever asked for the camera to go with their marble,
 * before there were other views to ask for, is still following it.
 */
export function loadView(): View {
  try {
    const kept = localStorage.getItem(VIEW) as View | null;
    if (kept !== null && VIEWS.includes(kept)) return kept;
    return localStorage.getItem(FOLLOW) === '1' ? 'follow' : 'race';
  } catch {
    return 'race';
  }
}

export function saveView(view: View): void {
  try {
    localStorage.setItem(VIEW, view);
  } catch {
    // Not kept.
  }
}

/** A look as a CSS background, for a dot beside a name: its three colours and a glint. Not the pattern. */
export function swatch(look: MarbleLook): string {
  const [a, b, c] = look.colours;
  return `radial-gradient(circle at 34% 30%, rgba(255,255,255,.75) 0 12%, transparent 30%), conic-gradient(from 40deg, ${a} 0 40%, ${b} 40% 78%, ${c} 78% 100%)`;
}
