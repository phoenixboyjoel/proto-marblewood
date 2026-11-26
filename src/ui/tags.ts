import { el, say } from './dom.ts';

export interface Tag {
  /** Which marble it is on: a tag keeps its row from frame to frame by this. */
  marble: number;
  /** Where the marble is on the page, in pixels. */
  x: number;
  y: number;
  name: string;
  /** Its place, from 1, or 0 to show none. */
  place: number;
}

/**
 * Names over marbles. At most `most` of them, given most wanted first: one that would lie on
 * another is put a row higher, up to `rows` rows, and past that it is not shown. A tag keeps the
 * row it had while it can, so two marbles side by side do not swap rows every frame.
 *
 * Called once a frame, so it reads nothing from the page: a tag is measured only when its words
 * change, and `lift` and `tall` are given in pixels by the caller.
 */
export function tags(most: number, rows: number, page: HTMLElement = document.body): { set: (list: Tag[], lift: number) => void } {
  const made = Array.from({ length: most }, () => {
    const tag = el('div', 'mw-panel mw-tag');
    const place = el('span', 'mw-place');
    const name = el('span', 'mw-name');
    tag.append(place, name);
    tag.hidden = true;
    page.append(tag);
    return { tag, place, name, wide: 0, tall: 0, words: '' };
  });
  const rowOf = new Map<number, number>();
  const put: { left: number; right: number; top: number; bottom: number }[] = [];
  return {
    set: (list, lift) => {
      put.length = 0;
      const seen = new Set<number>();
      made.forEach((m, k) => {
        const want = list[k];
        if (!want) {
          m.tag.hidden = true;
          return;
        }
        const words = `${want.place}|${want.name}`;
        if (words !== m.words) {
          m.words = words;
          m.place.hidden = want.place <= 0;
          m.tag.classList.toggle('mw-bare', want.place <= 0);
          say(m.place, String(want.place));
          say(m.name, want.name);
          // The only time the page is measured: when what a tag says has changed.
          m.tag.hidden = false;
          m.wide = m.tag.offsetWidth;
          m.tall = m.tag.offsetHeight;
        }
        const left = want.x - m.wide / 2;
        const step = m.tall + 4;
        const free = (row: number): boolean => {
          const top = want.y - lift - m.tall - row * step;
          return !put.some((p) => left < p.right && left + m.wide > p.left && top < p.bottom && top + m.tall > p.top);
        };
        const kept = rowOf.get(want.marble);
        let row = kept !== undefined && free(kept) ? kept : -1;
        for (let r = 0; row < 0 && r < rows; r++) if (free(r)) row = r;
        if (row < 0) {
          m.tag.hidden = true;
          return;
        }
        seen.add(want.marble);
        rowOf.set(want.marble, row);
        const top = want.y - lift - m.tall - row * step;
        put.push({ left, right: left + m.wide, top, bottom: top + m.tall });
        m.tag.hidden = false;
        m.tag.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
      });
      for (const marble of rowOf.keys()) if (!seen.has(marble)) rowOf.delete(marble);
    },
  };
}
