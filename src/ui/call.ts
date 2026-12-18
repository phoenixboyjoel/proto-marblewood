import { el } from './dom.ts';

/**
 * The caller's line: one at a time, under the signboard. A line stays `seconds`; one that comes
 * while another is up waits until that one has been up `least`, and only the newest waits.
 * The clock is the page's, handed in; the words are the caller's.
 */
export function callLine(seconds: number, least: number): { el: HTMLElement; say: (text: string, now: number) => void; frame: (now: number) => void; clear: () => void } {
  const box = el('div', 'mw-panel mw-call');
  const line = el('span');
  box.append(line);
  box.hidden = true;
  let since = -1e9;
  let waiting = '';
  const put = (text: string, now: number): void => {
    line.textContent = text;
    since = now;
    // Taken off and put back, so the line plays its entrance from the beginning.
    box.hidden = true;
    void box.offsetWidth;
    box.hidden = false;
  };
  return {
    el: box,
    say: (text, now) => {
      if (box.hidden || now - since >= least * 1000) put(text, now);
      else waiting = text;
    },
    frame: (now) => {
      if (waiting && now - since >= least * 1000) {
        put(waiting, now);
        waiting = '';
      } else if (!box.hidden && !waiting && now - since >= seconds * 1000) box.hidden = true;
    },
    clear: () => {
      waiting = '';
      box.hidden = true;
    },
  };
}
