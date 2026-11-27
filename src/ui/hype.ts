import { el, say } from './dom.ts';

/**
 * The hype meter: how many different viewers have done something in this race, of how many fill
 * it. The count is written beside the bar. Every word is the caller's, and a working one:
 * TODO(joel).
 */
export function hypeMeter(): { el: HTMLElement; set: (label: string, count: number, need: number, hint: string) => void } {
  const meter = el('div', 'mw-panel mw-hype');
  const name = el('b');
  const bar = el('span', 'mw-bar');
  const fill = el('i');
  bar.append(fill);
  const figure = el('span', 'mw-figure');
  const how = el('span', 'mw-hint');
  meter.append(name, bar, figure, how);
  meter.hidden = true;
  return {
    el: meter,
    set: (label, count, need, hint) => {
      meter.hidden = false;
      say(name, label);
      say(figure, `${count} of ${need}`);
      say(how, hint);
      fill.style.width = `${need > 0 ? Math.min(100, (100 * count) / need) : 0}%`;
    },
  };
}
