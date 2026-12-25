import { el } from './dom.ts';

/**
 * The count before a held start: a number on a plate, and nothing once the race is off. Numbers
 * only, since the word at the gun is Joel's to choose (TODO(joel)). Each number comes in with
 * the stylesheet's motion; nothing here has a clock.
 */
export function countCard(): { el: HTMLElement; set: (left: number) => void } {
  const card = el('div', 'mw-panel mw-count');
  const figure = el('b');
  card.append(figure);
  card.hidden = true;
  let showing = 0;
  return {
    el: card,
    set: (left) => {
      if (left === showing) return;
      showing = left;
      card.hidden = left <= 0;
      if (left <= 0) return;
      figure.textContent = String(left);
      // Taken off and put back, so each number plays its entrance from the beginning.
      figure.classList.remove('mw-count-in');
      void figure.offsetWidth;
      figure.classList.add('mw-count-in');
    },
  };
}
