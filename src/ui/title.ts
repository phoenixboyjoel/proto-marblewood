import { el } from './dom.ts';

/**
 * The title card: the course, shown as its race begins and gone `seconds` later. The showing and
 * the going are the stylesheet's, so nothing here has a clock. The words are the caller's.
 */
export function titleCard(seconds: number): { el: HTMLElement; show: (name: string, line: string) => void; hide: () => void } {
  const card = el('div', 'mw-panel mw-title');
  const name = el('b');
  const line = el('span');
  card.append(name, line);
  card.style.setProperty('--mw-title-seconds', `${seconds}s`);
  card.hidden = true;
  return {
    el: card,
    show: (title, under) => {
      name.textContent = title;
      line.textContent = under;
      // Hidden and shown again, so the card plays from its beginning each time.
      card.hidden = true;
      void card.offsetWidth;
      card.hidden = false;
    },
    hide: () => {
      card.hidden = true;
    },
  };
}
