import { viewRow } from './views.ts';
import { PRESETS } from '../core/looks.ts';
import { TUNING } from '../core/tuning.ts';
import { swatch } from '../yours.ts';
import { cell, chatBox, chip, linkButton, photoFrame, signboard, splitBoard } from './boards.ts';
import { dot, dress, el, places, typeFaces } from './dom.ts';
import { hypeMeter } from './hype.ts';
import { callLine } from './call.ts';
import { countCard } from './count.ts';
import { podium } from './podium.ts';
import { strip } from './strip.ts';
import { tags } from './tags.ts';
import { titleCard } from './title.ts';
import { tower, type TowerRow } from './tower.ts';
import { voteBoard } from './vote.ts';

/**
 * The UI sheet (ui.html): every piece the Stage puts over a race, with made-up data, on a
 * 1920x1080 Stage and beside it the same Stage at 1280x720 and 854x480, which is what most of a
 * stream's viewers get. A dev tool: it is not in a build.
 *
 * The small ones are kinder than a stream is. They are drawn fresh at their size; a stream is
 * the big one scaled down and then squeezed. What reads badly here will read worse there, and
 * what reads well here still wants seeing through OBS.
 */
const NAMES = ['JollyFerret', 'CobaltThimble', 'NimbleFerret13', 'PluckyRook71', 'FrostyLantern', 'LuckyOsprey26', 'DustyFerret', 'QuietPickle33', 'SunnyLantern16', 'HazelOtter12', 'a_very_long_viewer_name25', 'SaltyAcorn48', 'TidyBramble98', 'GentleSparrow', 'MossyQuill', 'AmberNettle85', 'VelvetComet', 'RustyThimble', 'WoollyPebble74', 'BriskAcorn93'];
const worn = (k: number): string => swatch(PRESETS[k % PRESETS.length].look);
type Scene = 'race' | 'vote' | 'finish' | 'lobby';
const SCENES: Scene[] = ['race', 'vote', 'finish', 'lobby'];
const SIZES: [number, number][] = [
  [1920, 1080],
  [1280, 720],
  [854, 480],
];

let scene: Scene = 'race';
let safe = true;
let side: 'left' | 'right' = 'right';

function fill(frame: HTMLElement): void {
  const at = places(frame);
  const other = side === 'left' ? 'right' : 'left';

  if (scene === 'lobby') {
    const sign = el('div', 'mw-panel mw-lobby', 'LOBBY   !play to join   14 s\n101 of 300 in   3 for the next race');
    const chips = el('div', 'mw-panel mw-chips');
    for (let k = 0; k < 48; k++) chips.append(chip(`u${k}`, worn(k), NAMES[k % NAMES.length]));
    at.top.append(sign, chips);
    const chat = chatBox(() => true);
    ['!play', 'lets go', '!marble blue swirl', 'that loop though', '!me', 'gg'].forEach((line, k) => chat.log(NAMES[k], line));
    at.corner.append(chat.el);
    return;
  }

  const home = scene === 'finish';
  const bar = strip();
  bar.set({ course: 'wide', racing: home ? 0 : 212, home: home ? 300 : 88, seconds: home ? 96.4 : 83.4, round: '' });
  const you = el('div', 'mw-panel mw-yours');
  you.append(dot(worn(3)), el('span', '', home ? 'YOU  57 of 300  home' : 'YOU  57 of 300'));
  const views = viewRow({ race: 'Auto', follow: 'Follow', high: 'High', free: 'Free' }, (to) => views.set(to));
  views.set('race');
  views.offer('follow', !home);
  at.left.append(linkButton('‹ Courses', '#'), bar.el, you, views.el);

  const rows: TowerRow[] = NAMES.slice(0, TUNING.towerRows).map((name, k) => {
    const in_ = home || k < 3;
    return { place: k + 1, swatch: worn(k), name, gap: in_ ? `${(61.2 + k * 0.4).toFixed(1)} s` : `+${(k * 3.7).toFixed(k * 3.7 < 10 ? 1 : 0)}`, home: in_, you: false };
  });
  const list = tower(TUNING.towerRows);
  list.set(rows, { place: 57, swatch: worn(3), name: 'you', gap: home ? '74.9 s' : '+212', home, you: true });
  at[side].append(list.el);

  // A vote and the signboard are never up together: what a vote chooses goes on the signboard after it.
  // The board is along the foot, over the meter: at the top it is wider than the room between the strip and the tower.
  if (scene === 'vote') {
    const vote = voteBoard(TUNING.voteChoices);
    vote.set('VOTE', '12 s', '!vote 1', [
      { label: 'tailwind', count: 41 },
      { label: 'lowGravity', count: 14 },
      { label: 'flood', count: 127 },
    ]);
    const meter = hypeMeter();
    meter.set('HYPE', 38, 75, '!cheer');
    at.foot.append(vote.el, meter.el);
  } else {
    const sign = signboard();
    sign.set(home ? '' : 'tailwind ...', !home);
    at.top.append(sign.el);
    // The caller's line, under the signboard, with a name of the longest a viewer may have.
    if (!home) {
      const line = callLine(TUNING.caller.lineSeconds, TUNING.caller.lineLeastSeconds);
      line.say(`LEAD   ${NAMES[10]}`, 0);
      at.top.append(line.el);
    }
  }

  if (home) {
    // The first three, one of them with the longest name a viewer may have.
    const stand = podium();
    stand.set([NAMES[0], NAMES[10], NAMES[2]].map((name, k) => ({ place: k + 1, swatch: worn(k), name, figure: `${(61.2 + k * 0.4).toFixed(1)} s` })));
    at.top.append(stand.el);
    const result = el('div', 'mw-panel mw-results');
    result.append(cell(worn(3), 'you  57 of 300', true), linkButton('Race again', '#'), linkButton('Pick another', '#'));
    at.corner.append(result);
    const photo = photoFrame();
    // Where the Stage draws it: Stage.photoRect.
    const wide = Math.round(1920 * 0.3);
    const tall = Math.round((wide * 9) / 16);
    photo.place({ left: Math.round(1920 * 0.95) - wide, top: Math.round(1080 * 0.87) - tall, width: wide, height: tall });
    photo.caption.textContent = `PHOTO   ${NAMES[0]} beat ${NAMES[1]} by 0.031 s   0.4 widths`;
    photo.el.hidden = false;
    frame.append(photo.el);
    return;
  }

  const board = splitBoard();
  board.set(
    'SPLIT 2 OF 3   41.6 s',
    NAMES.slice(0, TUNING.splitRows).map((name, k) => ({ swatch: worn(k), name: `${k + 1}  ${name}`, gap: k === 0 ? '' : `+${(k * 0.21).toFixed(2)}` })),
  );
  at[other].append(board.el);

  const title = titleCard(TUNING.titleCardSeconds);
  title.show('wide', '300 marbles');
  at.corner.append(title.el);
  // The count before a held start, which a regatta has; here beside the race it would not be up.
  const count = countCard();
  count.set(2);
  at.top.append(count.el);

  // Two side by side, which stack; one with a long name, which is cut; one pointed out, which has no place.
  // Three have played a card that has not fired yet: one of them both of theirs.
  const names = tags(1 + TUNING.pingMax + TUNING.namedLeaders, TUNING.tagStackRows, frame);
  names.set(
    [
      { marble: 0, x: 900, y: 560, name: NAMES[0], place: 1, card: '' },
      { marble: 1, x: 960, y: 572, name: NAMES[1], place: 2, card: 'boost' },
      { marble: 2, x: 1010, y: 566, name: NAMES[2], place: 3, card: '' },
      { marble: 10, x: 640, y: 760, name: NAMES[10], place: 41, card: 'hop' },
      { marble: 11, x: 1180, y: 420, name: NAMES[11], place: 0, card: 'boost hop' },
    ],
    TUNING.tagLift,
  );
}

const sheet = document.querySelector<HTMLElement>('#sheet')!;
function draw(): void {
  const button = (text: string, on: boolean, act: () => void): HTMLButtonElement => {
    const made = el('button', '', text);
    made.type = 'button';
    made.setAttribute('aria-pressed', String(on));
    made.addEventListener('click', () => {
      act();
      draw();
    });
    return made;
  };
  const bar = el('div', 'bar');
  bar.append(
    ...SCENES.map((s) => button(s, scene === s, () => (scene = s))),
    button('5% margin', safe, () => (safe = !safe)),
    button(`tower ${side}`, false, () => (side = side === 'left' ? 'right' : 'left')),
    button('wood', document.documentElement.classList.contains('wood'), () => document.documentElement.classList.toggle('wood')),
  );
  sheet.replaceChildren(bar);
  // The big one is fitted to the window; the small ones are their own size, pixel for pixel.
  const room = Math.max(320, document.documentElement.clientWidth - 32);
  for (const [w, h] of SIZES) {
    const shown = Math.min(w, room);
    const holder = el('div', 'holder');
    holder.style.width = `${shown}px`;
    holder.style.height = `${Math.round((shown * h) / w)}px`;
    const frame = el('div', 'frame');
    frame.style.transform = `scale(${shown / 1920})`;
    holder.append(frame);
    sheet.append(el('div', '', `${w} x ${h}${shown < w ? `, shown ${shown} wide` : ''}`), holder);
    fill(frame);
    if (safe) frame.append(el('div', 'safe'));
  }
}
// The wooden pieces, if this machine has them, and then the sheet either way.
typeFaces();
void dress().then(draw);
window.addEventListener('resize', draw);
// Sizes on the sheet are measured once a face has come.
document.fonts.addEventListener('loadingdone', draw);
