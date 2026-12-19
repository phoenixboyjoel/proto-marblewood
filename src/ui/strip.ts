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

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A count that ticks: when it changes, the new number rolls in from above, in a short roll. One
 * roll at most every `TICK_GAP_MS`, so the last seconds of a race of 300, when the count changes
 * every frame, read as a counter going and not as a shiver.
 */
const TICK_MS = 160;
const TICK_GAP_MS = 150;
function ticker(value: HTMLElement): (text: string) => void {
  let shown = '';
  let rolled = 0;
  return (text) => {
    if (text === shown) return;
    const first = shown === '';
    shown = text;
    say(value, text);
    const now = performance.now();
    if (first || still || now - rolled < TICK_GAP_MS || typeof value.animate !== 'function') return;
    rolled = now;
    value.animate([{ transform: 'translateY(-0.35em)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: TICK_MS, easing: 'ease-out' });
  };
}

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
  const racingTicks = ticker(racing);
  const homeTicks = ticker(home);
  bar.hidden = true;
  return {
    el: bar,
    set: (data) => {
      bar.hidden = false;
      say(name, data.course);
      round.parentElement!.hidden = data.round === '';
      say(round, data.round);
      racingTicks(String(data.racing));
      homeTicks(String(data.home));
      say(time, clock(data.seconds));
    },
  };
}
