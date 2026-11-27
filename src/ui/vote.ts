import { el, say } from './dom.ts';

export interface VoteRow {
  /** What is voted for. A working id: the word a viewer reads is TODO(joel). */
  label: string;
  count: number;
}

/**
 * The vote board: what the crowd is choosing between, numbered as it is voted for, how each
 * stands, and how long is left. A bar is that choice's share of the votes, and its count is
 * beside it, so nothing is told by a bar alone. Up to `most` choices.
 *
 * `clock` is written by the caller: seconds, or that the clock has run out and late votes are
 * still being counted. A viewer sees it late, and the caller knows by how much it allows for.
 */
export function voteBoard(most: number): { el: HTMLElement; set: (title: string, clock: string, hint: string, rows: VoteRow[]) => void; hide: () => void } {
  const board = el('div', 'mw-panel mw-vote');
  const head = el('div', 'mw-vote-head');
  const title = el('b');
  const clock = el('span', 'mw-figure');
  const hint = el('span', 'mw-hint');
  head.append(title, clock, hint);
  board.append(head);
  const rows = Array.from({ length: most }, (_, k) => {
    const row = el('div', 'mw-vote-row');
    const name = el('span', 'mw-name');
    const bar = el('span', 'mw-bar');
    const fill = el('i');
    bar.append(fill);
    const count = el('span', 'mw-gap');
    row.append(el('span', 'mw-place', String(k + 1)), name, bar, count);
    board.append(row);
    return { row, name, fill, count };
  });
  board.hidden = true;
  return {
    el: board,
    set: (heading, time, how, list) => {
      board.hidden = false;
      say(title, heading);
      say(clock, time);
      say(hint, how);
      const total = list.reduce((n, row) => n + row.count, 0);
      rows.forEach((made, k) => {
        const row = list[k];
        made.row.hidden = !row;
        if (!row) return;
        say(made.name, row.label);
        say(made.count, String(row.count));
        made.fill.style.width = `${total > 0 ? (100 * row.count) / total : 0}%`;
      });
    },
    hide: () => {
      board.hidden = true;
    },
  };
}
