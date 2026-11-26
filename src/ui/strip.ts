import { el, say } from './dom.ts';

export interface StripData {
  /** The course's working id. Its name for a viewer is TODO(joel). */
  course: string;
  racing: number;
  home: number;
  seconds: number;
  /** A format's round, or '' for none. */
  round: string;
}

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;

/** The strip: which course, how many are racing and how many are home, and the clock. The labels are TODO(joel). */
export function strip(): { el: HTMLElement; set: (data: StripData) => void } {
  const bar = el('div', 'mw-panel mw-strip');
  const name = el('div', 'mw-strip-name');
  const stat = (label: string, cls = ''): HTMLElement => {
    const box = el('div', `mw-stat ${cls}`);
    const value = el('b');
    box.append(el('small', '', label), value);
    bar.append(box);
    return value;
  };
  bar.append(name);
  const round = stat('round', 'mw-round');
  const racing = stat('racing');
  const home = stat('home');
  const time = stat('time');
  bar.hidden = true;
  return {
    el: bar,
    set: (data) => {
      bar.hidden = false;
      say(name, data.course);
      round.parentElement!.hidden = data.round === '';
      say(round, data.round);
      say(racing, String(data.racing));
      say(home, String(data.home));
      say(time, clock(data.seconds));
    },
  };
}
