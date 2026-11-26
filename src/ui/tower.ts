import { el, say } from './dom.ts';

export interface TowerRow {
  place: number;
  /** A CSS background for the marble's dot. */
  swatch: string;
  name: string;
  /** How far behind the leader, or the time it came home in. Already words: the tower decides nothing. */
  gap: string;
  home: boolean;
  /** The viewer's own marble. */
  you: boolean;
}

/**
 * The tower: the first `rows` of a race, best first, and under a rule one more row for the
 * viewer's own marble when it is not among them. Its rows are made once and rewritten; a row that
 * has not changed is not touched.
 */
export function tower(rows: number): { el: HTMLElement; set: (list: TowerRow[], pinned: TowerRow | null) => void } {
  const box = el('div', 'mw-panel mw-tower');
  const row = (): { el: HTMLElement; set: (data: TowerRow | null) => void } => {
    const line = el('div', 'mw-row');
    const place = el('span', 'mw-place');
    const swatch = el('i', 'mw-dot');
    const name = el('span', 'mw-name');
    const gap = el('span', 'mw-gap');
    line.append(place, swatch, name, gap);
    let worn = '';
    return {
      el: line,
      set: (data) => {
        line.hidden = data === null;
        if (!data) return;
        say(place, String(data.place));
        if (data.swatch !== worn) {
          worn = data.swatch;
          swatch.style.background = worn;
        }
        say(name, data.name);
        say(gap, data.gap);
        line.classList.toggle('mw-home', data.home);
        line.classList.toggle('mw-you', data.you);
      },
    };
  };
  const lines = Array.from({ length: rows }, row);
  const rule = el('div', 'mw-rule');
  const own = row();
  box.append(...lines.map((l) => l.el), rule, own.el);
  box.hidden = true;
  return {
    el: box,
    set: (list, pinned) => {
      box.hidden = list.length === 0;
      lines.forEach((line, k) => line.set(list[k] ?? null));
      rule.hidden = pinned === null;
      own.set(pinned);
    },
  };
}
