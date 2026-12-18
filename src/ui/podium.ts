import { dot, el } from './dom.ts';

/** When the second and the third land after the podium's three are shown, as in `ui.css`. */
export const PODIUM_LAND_SECONDS = [0.25, 0.6];

/**
 * The podium: who came home first, large, and under it the second and the third. Shown with one
 * row, it is the winner being called out as they cross the line; with three, the result of the
 * race. It has no words of its own: a place is its number, and the time is the caller's. It comes
 * in with the stylesheet's motion, and the second and the third land one after the other
 * (`PODIUM_LAND_SECONDS`, which the page's sound keeps time with).
 */
export interface PodiumRow {
  place: number;
  /** The marble's dot: any CSS background. Null where there is none to show, as for a raft. */
  swatch: string | null;
  name: string;
  /** The time or the gap, already written out. Empty for none. */
  figure: string;
}

export function podium(): { el: HTMLElement; set: (rows: PodiumRow[]) => void; hide: () => void } {
  const board = el('div', 'mw-panel mw-podium');
  board.hidden = true;
  // The first has its time under its name: beside it, on the one line the board has room for, a name of thirteen letters was cut short.
  const line = (row: PodiumRow, under = false): HTMLElement[] => {
    const made = el('div', 'mw-podium-row');
    made.append(el('span', 'mw-place', String(row.place)));
    if (row.swatch !== null) made.append(dot(row.swatch));
    made.append(el('span', 'mw-name', row.name));
    if (!row.figure) return [made];
    if (!under) made.append(el('span', 'mw-figure', row.figure));
    return under ? [made, el('div', 'mw-figure mw-podium-time', row.figure)] : [made];
  };
  // How many rows it showed last: the second and third land in turn once, not again when a time is filled in.
  let had = 0;
  return {
    el: board,
    set: (rows) => {
      if (rows.length === 0) {
        board.hidden = true;
        had = 0;
        return;
      }
      const rest = el('div', 'mw-podium-rest');
      if (had > 1) rest.classList.add('mw-landed');
      had = rows.length;
      rest.append(...rows.slice(1).flatMap((row) => line(row)));
      board.replaceChildren(...line(rows[0], true), ...(rows.length > 1 ? [rest] : []));
      board.hidden = false;
    },
    hide: () => {
      board.hidden = true;
      had = 0;
    },
  };
}
