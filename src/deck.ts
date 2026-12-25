import type { CourseData } from './core/course-data.ts';
import { EVENTS } from './core/events.ts';
import { STAGE_VIEWS, cleanRoom, type DeckMessage, type StageState, type StageView } from './core/room.ts';
import { TUNING } from './core/tuning.ts';
import { ROOM_SERVER, link, newKey } from './link.ts';

/**
 * The Deck: where a streamer runs their channel's races. They pick a course, open the lobby,
 * start the race, call an event, point a marble out or take a viewer out, and see whether the
 * Stage in OBS is keeping up. It draws no race: the Stage does that.
 *
 * With a room server (link.ts) the Deck reaches a Stage anywhere, and the room is the Deck's own:
 * the first Deck to come to a room keeps a key for it in this browser, and gives the Stage a key
 * in its address. Without one it reaches a Stage only in this same browser. Either way there is
 * no login and no moderator: whoever holds the key is the host. Every word on it is a working
 * label, TODO(joel).
 */
const params = new URLSearchParams(location.search);
let room = cleanRoom(params.get('room') ?? '');
if (!room) {
  // A room of its own, in the address so that a reload is the same room.
  room = Math.random().toString(36).slice(2, 8);
  params.set('room', room);
  history.replaceState(null, '', `?${params.toString()}`);
}
const kit = params.get('look') === 'kit';
const home = kit ? './?look=kit' : './';

/** The saved courses, as front.ts has them: bundled in a build, read as files on the dev server. */
async function savedCourses(): Promise<string[]> {
  if (!import.meta.env.DEV) return Object.keys((await import('./saved.ts')).SAVED as Record<string, CourseData>);
  try {
    return (await (await fetch('/__courses')).json()) as string[];
  } catch {
    return [];
  }
}
/** Courses a field of marbles races: the built-in ones by name, then whatever is saved. */
const COURSES = [...['wide', 'climb', 'stunt', 'machines', 'river', 'water', 'sprint'].map((id) => ({ id, query: `scenario=${id}` })), ...(await savedCourses()).map((id) => ({ id, query: `course=${id}` }))];
// The faster physics build, where the browser has it: the test front.ts makes.
const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const button = (text: string, act: () => void): HTMLButtonElement => {
  const b = el('button', { type: 'button', className: 'pick' }, text);
  b.addEventListener('click', act);
  return b;
};

/** A key kept in this browser under a name, made the first time it is asked for. */
const kept = (name: string, fresh = false): string => {
  const at = `marblewood.${name}.${room}`;
  let key = '';
  try {
    key = (!fresh && localStorage.getItem(at)) || '';
    if (!key) {
      key = newKey();
      localStorage.setItem(at, key);
    }
  } catch {
    // A browser that keeps nothing: a key for as long as the page is open.
    key = newKey();
  }
  return key;
};
const stageKey = kept('stage');
const channel = link(room, 'deck', kept('host'), stageKey);
const send = (msg: DeckMessage): void => channel.send(msg);
// On the dev server a page is told which room server to use in its address: the Stage needs telling too.
const server = import.meta.env.DEV && params.get('server') ? `&server=${encodeURIComponent(params.get('server') ?? '')}` : '';
let state: StageState | null = null;
let heardAt = -Infinity;

// The Stage.
const status = el('p', { className: 'status' });
const course = el('select');
for (const c of COURSES) course.append(el('option', { value: c.query }, c.id));
course.value = COURSES.some((c) => c.query === 'course=grand') ? 'course=grand' : 'scenario=wide';
const address = el('input', { readOnly: true, ariaLabel: 'the address of the Stage, for OBS' });
const stageAt = (visitor: boolean): string =>
  `${location.origin}${location.pathname}?${course.value}&room=${room}&hud=0${simd ? '&engine=simd' : ''}${kit ? '&look=kit' : ''}${visitor ? '&menu=1' : ''}${server}${ROOM_SERVER ? `#key=${stageKey}` : ''}`;
const tryIt = el('a', { className: 'pick', target: '_blank', rel: 'noopener' }, 'Open the Stage in a new window');
const copy = button('Copy', () => {
  void navigator.clipboard?.writeText(address.value);
  address.select();
});
const addressed = (): void => {
  address.value = stageAt(false);
  tryIt.href = stageAt(true);
};
course.addEventListener('change', () => {
  addressed();
  // A Stage that is open goes to the course; one opened later is given it by its address.
  send({ type: 'course', query: course.value });
});
addressed();

// The chat. A room on a server can be joined to a Twitch channel's chat by the channel's owner
// agreeing to it on Twitch; until then, and where there is no server, it is the stand-in.
const chatLine = el('p', { className: 'status' });
const chatNote = el('p', { className: 'lead' });
const chatLink = el('a', { className: 'pick go', target: '_blank', rel: 'noopener', hidden: true }, 'Continue on Twitch');
/** A tab opened as the button is pressed, for Twitch's page to go in: opened any later, a browser would stop it. */
let waiting: Window | null = null;
const chatButton = button('Connect Twitch chat', () => {
  chatNote.textContent = '';
  chatLink.hidden = true;
  if (state?.chat === 'twitch') {
    send({ type: 'twitch', connect: false });
    return;
  }
  waiting = window.open('', '_blank');
  send({ type: 'twitch', connect: true });
});

// The race.
const phase = el('p', { className: 'phase' });
const length = el('select');
for (const seconds of [15, TUNING.lobbySeconds, 45, 90]) length.append(el('option', { value: String(seconds) }, `${seconds} s`));
length.append(el('option', { value: '' }, 'until I start it'));
length.value = String(TUNING.lobbySeconds);
const open = button('Open the lobby', () => send({ type: 'open', seconds: length.value === '' ? null : Number(length.value) }));
const start = button('Start the race', () => send({ type: 'start' }));
const end = button('Stop', () => send({ type: 'end' }));
const auto = el('input', { type: 'checkbox' });
auto.addEventListener('change', () => send({ type: 'auto', on: auto.checked }));
const events = el('div', { className: 'picks' }, ...EVENTS.map((name) => button(name, () => send({ type: 'event', name }))));
// How the Stage's picture is taken. A viewer's own marble is not here: a host's Stage has none.
// The words are working ones (TODO(joel)).
const VIEW_WORDS: Record<StageView, string> = { race: 'Auto', high: 'High', free: 'Free' };
const views = el('div', { className: 'picks' }, ...STAGE_VIEWS.map((view) => button(VIEW_WORDS[view], () => send({ type: 'view', view }))));
// A close finish's photo, slowed replay and nearer final-leg camera: off until the host turns them on.
const finish = el('input', { type: 'checkbox' });
finish.addEventListener('change', () => send({ type: 'finish', on: finish.checked }));
const viewNote = el('p', { className: 'status' }, 'Free is worked on the Stage itself: drag to turn, wheel to come nearer, right-drag to move across. Press Free again to go back to the leaders.');
// The crowd's own: a vote between events, which also opens by itself, and the hype meter.
const crowd = el('p', { className: 'status' });
const ballot = button('Open a vote', () => send({ type: 'ballot' }));

// The viewers.
const count = el('h2');
const find = el('input', { placeholder: 'find a viewer', ariaLabel: 'find a viewer' });
const list = el('div', { className: 'viewers' });
let listed = '';
find.addEventListener('input', () => {
  listed = '';
  render();
});

// How the Stage is doing.
const health = el('p', { className: 'status' });
const trouble = el('p', { className: 'trouble' });

function render(): void {
  // Heard from lately, and with a Stage: a channel in the room answers whether or not it has one.
  const live = state !== null && state.stage && performance.now() - heardAt < 3500;
  const linked = channel.status();
  status.textContent =
    linked === 'refused'
      ? 'This room has another host. Take the room out of the address to be given one of your own.'
      : linked === 'connecting'
        ? 'Finding the room ...'
        : live
          ? `A Stage is on this room, racing ${COURSES.find((c) => c.query === state!.course)?.id ?? state!.course}. Chat: ${state!.chat === 'twitch' ? 'Twitch' : 'the stand-in'}.`
          : 'No Stage is on this room yet. Open one below, or put its address in an OBS browser source.';
  status.classList.toggle('off', !live);
  const s = live ? state : null;
  if (s && document.activeElement !== course && COURSES.some((c) => c.query === s.course) && course.value !== s.course) {
    course.value = s.course;
    addressed();
  }
  if (s && document.activeElement !== auto) auto.checked = s.auto;
  if (s && document.activeElement !== finish) finish.checked = s.finish === true;
  // What the room last said about its chat holds whether or not there is a Stage.
  const joined = linked === 'open' && state?.chat === 'twitch';
  chatLine.textContent = !ROOM_SERVER
    ? 'Chat is the stand-in: made-up viewers. Twitch chat needs the room server, which this page is not using.'
    : joined
      ? `Chat is from Twitch${state?.twitch ? `: ${state.twitch}` : ''}. ${
          state?.hearing
            ? 'Twitch is sending it now.'
            : state?.refused
              ? `Twitch would not send it (${state.refused}).`
              : state?.phase === 'idle'
                ? 'Twitch is asked for it while a lobby or a race is on.'
                : 'Twitch has been asked for it and is not sending yet.'
        }`
      : 'Chat is the stand-in: made-up viewers.';
  // Joined: the way to Twitch has been taken, and is put away.
  if (joined) {
    chatNote.textContent = '';
    chatLink.hidden = true;
  }
  chatButton.hidden = !ROOM_SERVER;
  chatButton.disabled = linked !== 'open' || s?.phase === 'race';
  chatButton.textContent = joined ? 'Disconnect Twitch chat' : 'Connect Twitch chat';
  phase.textContent = !s
    ? ''
    : s.phase === 'idle'
      ? 'Waiting for you to open the lobby.'
      : s.phase === 'lobby'
        ? `Lobby open${s.left === null ? '' : `, ${Math.ceil(s.left)} s left`}: ${s.entrants.length} of ${s.cap} in.`
        : s.phase === 'race'
          ? `Racing: ${s.raceSeconds.toFixed(0)} s, ${s.home} of ${s.entrants.length} home.${s.waiting > 0 ? ` ${s.waiting} joined for the next race.` : ''}`
          : `Result: ${s.podium.map((name, k) => `${k + 1} ${name}`).join(',  ')}.${s.waiting > 0 ? ` ${s.waiting} joined for the next race.` : ''}`;
  open.disabled = !s || s.phase === 'race';
  open.textContent = s?.phase === 'lobby' ? 'Set the clock again' : 'Open the lobby';
  start.disabled = !s || s.phase !== 'lobby' || s.entrants.length === 0;
  end.disabled = !s || s.phase === 'idle';
  course.disabled = s?.phase === 'race';
  // An event the course cannot run does nothing when asked for, so its button is not offered.
  events.querySelectorAll('button').forEach((b, k) => {
    b.disabled = s?.phase !== 'race' || (s.can !== undefined && !s.can.includes(EVENTS[k]));
  });
  ballot.disabled = !s || s.phase !== 'race' || !s.canVote;
  // Pressed is what the host last asked for. None pressed: never asked, and the Stage is as its own address has it.
  views.querySelectorAll('button').forEach((b, k) => {
    b.disabled = !s?.stage;
    b.classList.toggle('on', s?.view === STAGE_VIEWS[k]);
    b.setAttribute('aria-pressed', String(s?.view === STAGE_VIEWS[k]));
  });
  const vote = s?.vote ?? null;
  crowd.textContent =
    s?.phase !== 'race'
      ? ''
      : [
          vote ? `Vote: ${vote.choices.map((name, k) => `${name} ${vote.counts[k] ?? 0}`).join(', ')}; ${vote.left > 0 ? `${Math.ceil(vote.left)} s left` : 'counting late votes'}.` : 'No vote is open.',
          s.hype ? `Hype: ${s.hype.count} of ${s.hype.need}${s.hype.fired ? ', and it has called its event' : ''}.` : '',
        ].join('  ');

  const entrants = s?.entrants ?? [];
  count.textContent = `Viewers in the ${s?.phase === 'race' || s?.phase === 'result' ? 'race' : 'lobby'} (${entrants.length})`;
  // Built again only when who is listed changes: a list rebuilt four times a second cannot be clicked.
  const key = `${s?.phase ?? ''}|${find.value}|${entrants.map((e) => `${e.user}:${e.name}`).join(',')}`;
  if (key !== listed) {
    listed = key;
    const wanted = find.value.trim().toLowerCase();
    const racing = s?.phase === 'race' || s?.phase === 'result';
    list.replaceChildren(
      ...entrants
        .filter((e) => e.user.includes(wanted))
        .slice(0, 400)
        .map((e) => {
          const dot = el('i');
          dot.style.background = `conic-gradient(from 40deg, ${e.colours[0]} 0 40%, ${e.colours[1]} 40% 78%, ${e.colours[2]} 78% 100%)`;
          const point = button('Point out', () => send({ type: 'point', user: e.user }));
          point.hidden = !racing;
          return el('div', { className: 'viewer' }, dot, el('span', {}, e.name || `(taken out) ${e.user}`), point, button('Take out', () => send({ type: 'kick', user: e.user })));
        }),
    );
  }

  health.textContent = s ? `${s.health.fps.toFixed(0)} frames a second.  Steps: 95% under ${s.health.stepP95.toFixed(1)} ms of ${(500 / (TUNING.simHz * Math.sqrt(TUNING.stageGravity))).toFixed(1)}; ${s.health.lateTicks} of ${s.health.ticks} late.  ${s.health.gpu}.  Sound ${s.health.audio}.` : '';
  const problems: string[] = [];
  if (s?.health.software) problems.push('The Stage is drawing in software: turn on browser source hardware acceleration in OBS (Settings, Advanced).');
  if (s?.health.contextLost) problems.push('The Stage lost its graphics context. Reload the source.');
  if (s && s.health.audio !== 'running') problems.push('The Stage has no sound yet. In a browser window it starts at the first click on the page.');
  if (s && s.health.ticks > 600 && s.health.fps < 30) problems.push('The Stage is drawing under 30 frames a second. In a browser, a window that is hidden or behind another draws slowly; in OBS this is a real problem.');
  trouble.textContent = problems.join('  ');
  trouble.hidden = problems.length === 0;
}

channel.onmessage = (msg) => {
  if (msg.type === 'twitch-url') {
    // Where to agree on Twitch, into the tab that was opened for it; or why it cannot be done.
    if (msg.url) {
      if (waiting && !waiting.closed) waiting.location.href = msg.url;
      else {
        chatLink.href = msg.url;
        chatLink.hidden = false;
      }
      chatNote.textContent = 'Agree on Twitch, as the owner of the channel, and come back here.';
    } else {
      waiting?.close();
      chatNote.textContent = msg.why;
    }
    waiting = null;
    return;
  }
  if (msg.type !== 'state') return;
  state = msg;
  heardAt = performance.now();
  render();
};
// Without word from a Stage for a few seconds, say so.
setInterval(render, 1000);
send({ type: 'hello' });

const page = document.querySelector<HTMLElement>('#front')!;
document.querySelector<HTMLElement>('#stage')!.hidden = true;
document.documentElement.classList.add('front');
document.title = 'Deck - Marblewood';
page.classList.add('locker', 'deck');
page.append(
  el('a', { className: 'back', href: home }, '‹ Courses'),
  el('h1', {}, 'Deck'),
  el('p', { className: 'lead' }, `Run a channel's races from here. Room ${room}.`),
  el('h2', {}, 'Stage'),
  status,
  el('div', { className: 'line' }, el('label', {}, 'Course ', course), tryIt),
  el('div', { className: 'line' }, address, copy),
  el(
    'p',
    { className: 'lead' },
    ROOM_SERVER ? 'This address has the Stage\'s key in it. Anyone who has it can put a Stage on your room: do not show it on stream.' : 'For now the Deck reaches a Stage only in this same browser: a Stage in OBS will not hear it.',
  ),
  el('h2', {}, 'Chat'),
  chatLine,
  el('div', { className: 'line' }, chatButton, chatLink),
  chatNote,
  el('h2', {}, 'Race'),
  phase,
  el('div', { className: 'line' }, el('label', {}, 'Lobby open for ', length), open, start, end),
  el('label', { className: 'line' }, auto, ' Open the next lobby by itself when a race is done'),
  el('h2', {}, 'Camera'),
  views,
  viewNote,
  el('label', { className: 'line' }, finish, ' Show a close finish: the photo, a slowed replay, and the camera nearer on the final leg'),
  el('h2', {}, 'Crowd events'),
  events,
  el('div', { className: 'line' }, ballot),
  crowd,
  count,
  el('div', { className: 'line' }, find),
  list,
  el('h2', {}, 'How the Stage is doing'),
  health,
  trouble,
);
page.hidden = false;
render();
