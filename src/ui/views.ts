import { el } from './dom.ts';

/**
 * The views of a race a viewer may choose between: the race camera and its shots; their own
 * marble; from high over the leaders; and by hand. What each is is the Stage's (stage.ts).
 */
export type View = 'race' | 'follow' | 'high' | 'free';
export const VIEWS: readonly View[] = ['race', 'follow', 'high', 'free'];

/**
 * The row of buttons that choose the view, one pressed at a time. The words are the caller's.
 * `offer` shows or hides one: nobody can follow a marble they have not got. The row knows
 * nothing of the camera: it says what was pressed and shows what it is told.
 */
export function viewRow(words: Record<View, string>, chosen: (view: View) => void): { el: HTMLElement; set: (view: View) => void; offer: (view: View, on: boolean) => void } {
  const row = el('div', 'mw-panel mw-views');
  const buttons = new Map<View, HTMLButtonElement>();
  for (const view of VIEWS) {
    const button = el('button', 'mw-btn', words[view]) as HTMLButtonElement;
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => chosen(view));
    buttons.set(view, button);
    row.append(button);
  }
  return {
    el: row,
    set: (view) => {
      for (const [name, button] of buttons) button.setAttribute('aria-pressed', String(name === view));
    },
    offer: (view, on) => {
      const button = buttons.get(view);
      if (button) button.hidden = !on;
    },
  };
}
