import { el, say } from './dom.ts';

/** How long a row takes to slide to its new place. */
const TOWER_SLIDE_MS = 380;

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
 * has not changed is not touched. A racer that has changed place slides there from where it was,
 * with a mark up or down on its place for a moment: what changed is what the simulation said, twice.
 */
export function tower(rows: number): { el: HTMLElement; set: (list: TowerRow[], pinned: TowerRow | null) => void } {
  const box = el('div', 'mw-panel mw-tower');
  const row = (): { el: HTMLElement; set: (data: TowerRow | null) => void; key: string } => {
    const line = el('div', 'mw-row');
    const place = el('span', 'mw-place');
    const swatch = el('i', 'mw-dot');
    const name = el('span', 'mw-name');
    const gap = el('span', 'mw-gap');
    line.append(place, swatch, name, gap);
    let worn = '';
    const made = {
      el: line,
      key: '',
      set: (data: TowerRow | null): void => {
        line.hidden = data === null;
        made.key = data ? `${data.name}|${data.swatch}` : '';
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
    return made;
  };
  const lines = Array.from({ length: rows }, row);
  const rule = el('div', 'mw-rule');
  const own = row();
  box.append(...lines.map((l) => l.el), rule, own.el);
  box.hidden = true;
  return {
    el: box,
    set: (list, pinned) => {
      const shown = box.hidden ? -1 : 0;
      box.hidden = list.length === 0;
      // Where each racer stood the last time, to move its row there and slide it to where it is now.
      const was = new Map(lines.map((line, k) => [line.key, k]));
      lines.forEach((line, k) => line.set(list[k] ?? null));
      rule.hidden = pinned === null;
      own.set(pinned);
      const pitch = lines.length > 1 ? lines[1].el.offsetTop - lines[0].el.offsetTop : 0;
      if (shown < 0 || pitch <= 0) return;
      lines.forEach((line, k) => {
        const from = was.get(line.key);
        if (from === undefined || from === k || line.key === '') return;
        line.el.animate([{ transform: `translateY(${(from - k) * pitch}px)` }, { transform: 'none' }], { duration: TOWER_SLIDE_MS, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
        // A mark on the place, for a moment: up or down, a shape and not a colour (rule 23).
        const up = from > k;
        line.el.classList.remove('mw-up', 'mw-down');
        void line.el.offsetWidth;
        line.el.classList.add(up ? 'mw-up' : 'mw-down');
      });
    },
  };
}
