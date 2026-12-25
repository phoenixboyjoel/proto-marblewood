import { TUNING } from '../core/tuning.ts';
import { el, say } from './dom.ts';

export interface Tag {
  /** Which marble it is on. */
  marble: number;
  /** Where the marble is on the page, in pixels. */
  x: number;
  y: number;
  name: string;
  /** Its place, from 1, or 0 to show none. */
  place: number;
  /** A card its viewer has played that has not fired yet, as the word to show, or '' for none. */
  card: string;
}

/**
 * Names over marbles. At most `most` of them, given most wanted first: one that would lie on
 * another is put just above it, and one that is still not clear after `rows` tries is not shown.
 * The most wanted keep their places and the others move round them, so two marbles side by side
 * swap only when which of them is ahead does. A tag moved up off another glides there, and back
 * down when it is clear (`tagEase`): put straight there, two tags side by side swapped rows from
 * one frame to the next as their marbles came together and apart.
 *
 * Called once a frame, so it reads nothing from the page: a tag is measured only when its words
 * change, and `lift`, how far over its marble a tag stands, is given in pixels by the caller.
 */
export function tags(most: number, rows: number, page: HTMLElement = document.body): { set: (list: Tag[], lift: number) => void } {
  const made = Array.from({ length: most }, () => {
    const tag = el('div', 'mw-panel mw-tag mw-plain');
    const place = el('span', 'mw-place');
    const name = el('span', 'mw-name');
    const card = el('span', 'mw-card');
    tag.append(place, name, card);
    tag.hidden = true;
    page.append(tag);
    return { tag, place, name, card, wide: 0, tall: 0, words: '' };
  });
  const put: { left: number; right: number; top: number; bottom: number }[] = [];
  // How far each marble's tag is drawn above where it would stand alone, in pixels.
  const raised = new Map<number, number>();
  // A tag measured before its type face came is the wrong width: have each measured again.
  document.fonts.addEventListener('loadingdone', () => {
    for (const m of made) m.words = '';
  });
  return {
    set: (list, lift) => {
      put.length = 0;
      made.forEach((m, k) => {
        const want = list[k];
        if (!want) {
          m.tag.hidden = true;
          return;
        }
        const words = `${want.place}|${want.name}|${want.card}`;
        if (words !== m.words) {
          m.words = words;
          m.place.hidden = want.place <= 0;
          m.tag.classList.toggle('mw-bare', want.place <= 0);
          say(m.place, String(want.place));
          say(m.name, want.name);
          m.card.hidden = want.card === '';
          m.tag.classList.toggle('mw-carded', want.card !== '');
          say(m.card, want.card);
          // The only time the page is measured: when what a tag says has changed.
          m.tag.hidden = false;
          m.wide = m.tag.offsetWidth;
          m.tall = m.tag.offsetHeight;
        }
        const left = want.x - m.wide / 2;
        let top = want.y - lift - m.tall;
        let clear = false;
        for (let tries = 0; tries < rows && !clear; tries++) {
          const under = put.find((p) => left < p.right && left + m.wide > p.left && top < p.bottom && top + m.tall > p.top);
          if (under) top = under.top - m.tall - 4;
          else clear = true;
        }
        m.tag.hidden = !clear;
        if (!clear) return;
        put.push({ left, right: left + m.wide, top, bottom: top + m.tall });
        const alone = want.y - lift - m.tall;
        const was = raised.get(want.marble);
        const up = was === undefined ? alone - top : was + (alone - top - was) * TUNING.tagEase;
        raised.set(want.marble, up);
        m.tag.style.transform = `translate(${Math.round(left)}px, ${Math.round(alone - up)}px)`;
      });
    },
  };
}
