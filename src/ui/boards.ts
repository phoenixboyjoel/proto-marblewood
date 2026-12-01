import { dot, el, say } from './dom.ts';

/**
 * The boards the Stage puts up: the signboard, the split board, the frame of the photo, a
 * visitor's result and chip, the lobby's sign and names, and a visitor's chat box. Each is its
 * element and the few things that can be done to it. Every word is given by the caller.
 */

/** The signboard. `soon` is an event that has been announced and has not started. */
export function signboard(): { el: HTMLElement; set: (text: string, soon: boolean) => void } {
  const sign = el('div', 'mw-panel mw-sign');
  sign.hidden = true;
  return {
    el: sign,
    set: (text, soon) => {
      sign.hidden = text === '';
      say(sign, text);
      sign.classList.toggle('mw-soon', soon);
    },
  };
}

export interface BoardLine {
  swatch: string;
  name: string;
  gap: string;
}

/** The split board: a heading, and the first few through. */
export function splitBoard(): { el: HTMLElement; set: (head: string, lines: BoardLine[]) => void } {
  const board = el('div', 'mw-panel mw-board');
  board.hidden = true;
  return {
    el: board,
    set: (head, lines) => {
      board.replaceChildren(
        el('div', 'mw-board-head', head),
        ...lines.map((row) => {
          const line = el('div', 'mw-line');
          line.append(dot(row.swatch), el('span', 'mw-name', row.name), el('span', 'mw-figure', row.gap));
          return line;
        }),
      );
      board.hidden = false;
    },
  };
}

/** The frame round the photo of the finish, and its caption. The page puts it where the Stage draws the photo. */
export function photoFrame(): { el: HTMLElement; caption: HTMLElement; place: (r: { left: number; top: number; width: number; height: number }) => void } {
  const frame = el('div', 'mw-photo');
  const caption = el('div', 'mw-panel mw-photo-caption');
  frame.append(el('div', 'mw-photo-line'), caption);
  frame.hidden = true;
  return {
    el: frame,
    caption,
    place: (r) => {
      frame.style.left = `${r.left}px`;
      frame.style.top = `${r.top}px`;
      frame.style.width = `${r.width}px`;
      frame.style.height = `${r.height}px`;
    },
  };
}

/** One of the first three, or the visitor's own, on the result. No swatch where there is none to show. */
export function cell(swatch: string | null, text: string, strong = false): HTMLElement {
  const made = el('span', 'mw-cell');
  if (strong) made.style.fontWeight = '800';
  if (swatch !== null) made.append(dot(swatch));
  made.append(text);
  return made;
}

export function linkButton(text: string, href: string): HTMLAnchorElement {
  const a = el('a', 'mw-btn', text);
  a.href = href;
  return a;
}

/** A name in the lobby. `user` is how it is found again when its look changes or it leaves. */
export function chip(user: string, swatch: string, name: string): HTMLElement {
  const made = el('span', 'mw-chip');
  made.dataset.user = user;
  made.append(dot(swatch), name);
  return made;
}

/** A visitor's chat box: the last lines, and a name and a line to say. `said` is given both, and says whether the line was taken. */
export function chatBox(said: (name: string, text: string) => boolean): { el: HTMLFormElement; log: (name: string, text: string) => void } {
  const panel = el('form', 'mw-panel mw-chat');
  const log = el('div', 'mw-chat-log');
  const row = el('div', 'mw-chat-row');
  const name = Object.assign(el('input'), { value: 'you', maxLength: 25, ariaLabel: 'your name in chat' });
  const text = Object.assign(el('input'), { placeholder: '!play   !marble blue swirl   !me', ariaLabel: 'say in chat' });
  row.append(name, text);
  panel.append(log, row);
  panel.addEventListener('submit', (event) => {
    event.preventDefault();
    const line = text.value.trim();
    if (line && said(name.value.trim() || 'you', line)) text.value = '';
  });
  // A form with two boxes and no button is not sent by Enter, so Enter sends it here.
  panel.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    panel.requestSubmit();
  });
  return {
    el: panel,
    log: (who, line) => {
      const made = el('div');
      made.append(el('b', '', `${who}  `), line);
      log.append(made);
      while (log.childElementCount > 8) log.firstElementChild?.remove();
    },
  };
}
