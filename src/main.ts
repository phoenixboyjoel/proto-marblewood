import { buildCourseData, courseProblems, type CourseData } from './core/course-data.ts';
import { SCENARIOS, buildScenario, type ScenarioName } from './core/scenarios.ts';
import { hashStringToSeed, makeRandomSeedString } from './core/rng.ts';
import { TUNING } from './core/tuning.ts';
import { ENGINES, type EngineName } from './core/world.ts';
import type { MarbleLook } from './core/looks.ts';
import { cleanRoom } from './core/room.ts';
import { Stage } from './render/stage.ts';
import { Session } from './session.ts';
import { setScale } from './ui/dom.ts';
import type { CallMessage, PhotoMessage, ReadyMessage, RoundMessage, SplitMessage, StartMessage, TickMessage } from './sim/worker.ts';
import { loadFollow, loadLook, saveFollow, swatch } from './yours.ts';

/**
 * The Stage for Phase 0: the race, full window, nothing to click. Point an OBS Browser Source at
 * it, with a scenario, a course or a format named: an address with none of them is the front page
 * (boot.ts). Options: ?scenario=wide|machines|water|climb|river|rush|regatta|pileup|jam|loop-tube|loop-open|skip  ?n=300  ?seed=TEXT
 * ?engine=compat|simd|deterministic  ?hud=0 to hide the readout  ?cards=1 for bots playing cards
 * ?wood=0.5 makes that share of the field wood, which floats  ?events=1 for a stand-in crowd
 * ?photo=1 shows the photo of the finish however wide the win.
 * ?course=NAME races courses/NAME.json, a course saved from the editor (edit.html): as the file
 * is now on the dev server, and as it was when built in a build.
 * ?menu=1 is how the front page sends a visitor here: a way back, and the first three home with
 * a way to race again. Without it nothing on the Stage can be clicked.
 * ?ui=1.2 draws everything the Stage puts over the race that much bigger (0.5 to 2).
 */
const params = new URLSearchParams(location.search);

/**
 * A course made in the editor. `@editor` is the editor's own frame: the course is whatever is on
 * its page now, asked for and sent as a message, saved or not.
 */
async function loadCourse(name: string): Promise<CourseData> {
  const data: unknown =
    name === '@editor'
      ? await new Promise((resolve) => {
          window.addEventListener('message', (event) => {
            if (event.origin === location.origin && (event.data as { type?: string } | null)?.type === 'course') resolve((event.data as { course: unknown }).course);
          });
          window.parent.postMessage({ type: 'course?' }, location.origin);
        })
      : import.meta.env.DEV
        ? await fetch(`/__courses/${encodeURIComponent(name)}`).then((res) => {
            if (!res.ok) throw new Error(`There is no courses/${name}.json.`);
            return res.json();
          })
        : (await import('./saved.ts')).SAVED[name];
  if (data === undefined) throw new Error(`There is no course called ${name} in this build.`);
  const problems = courseProblems(data);
  if (problems.length > 0) throw new Error(`The course ${name} cannot be raced. ${problems.join('. ')}`);
  return data as CourseData;
}
const courseName = params.get('course');
let course: CourseData | null = null;
if (courseName) {
  try {
    course = await loadCourse(courseName);
  } catch (error) {
    const warn = document.querySelector<HTMLElement>('#warn')!;
    warn.hidden = false;
    warn.textContent = error instanceof Error ? error.message : String(error);
    throw error;
  }
}
// ?format=heats|endurance|relay runs a format, each on the course it was built for.
const asked = params.get('format');
const format = asked === 'heats' || asked === 'endurance' || asked === 'relay' ? asked : null;
const scenario: ScenarioName =
  format === 'heats'
    ? 'wide'
    : format === 'endurance'
      ? 'funnel'
      : format === 'relay'
        ? 'sprint'
        : // A course from the editor is raced by marbles, whatever scenario is named beside it.
          !course && (SCENARIOS as string[]).includes(params.get('scenario') ?? '')
          ? (params.get('scenario') as ScenarioName)
          : 'wide';
const wanted = Math.max(1, Math.min(1000, Number(params.get('n') ?? 300) || 300));
// A raft race draws whole crews, and a relay whole teams: the count is rounded down to fit.
const whole = scenario === 'rush' ? TUNING.raftCrew : format === 'relay' ? TUNING.relayLegs : 1;
const count = Math.max(whole, Math.floor(wanted / whole) * whole);
const seed = params.get('seed') ?? makeRandomSeedString();
const engine = (params.get('engine') ?? 'compat') in ENGINES ? ((params.get('engine') ?? 'compat') as EngineName) : 'compat';
const showHud = params.get('hud') !== '0';
const cards = params.get('cards') === '1';
const wood = Math.max(0, Math.min(1, Number(params.get('wood') ?? 0) || 0));
const events = params.get('events') === '1';
const alwaysPhoto = params.get('photo') === '1';
const menu = params.get('menu') === '1';
const uiScale = Math.max(0.5, Math.min(2, Number(params.get('ui') ?? 1) || 1));
// ?chat=fake fills a lobby from a stand-in chat and runs race after race (session.ts). Marbles
// only: a format, a raft race and a regatta have no lobby yet. ?lobby=SECONDS is how long it is
// open, ?chatters=N how many made-up viewers there are.
// ?room=CODE has the Stage wait for a host: a Deck (?deck=1) on the same room, in this browser.
const room = cleanRoom(params.get('room') ?? '') || null;
const chat = (params.get('chat') === 'fake' || room !== null) && !format && scenario !== 'rush' && scenario !== 'regatta';
// The race is a wooden playset. ?look=kit shows the Kenney kit as it comes, which the wood was made from.
const look = params.get('look') === 'kit' ? 'kit' : 'wood';
// Where the way back goes: the front page, in the look this race is in.
const home = look === 'kit' ? './?look=kit' : './';

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const hud = document.querySelector<HTMLElement>('#hud')!;
const warn = document.querySelector<HTMLElement>('#warn')!;
hud.hidden = !showHud;
// The readout has the top left corner, and what the Stage puts there starts under it.
document.documentElement.classList.toggle('mw-readout', showHud);

const track = course ? buildCourseData(course) : buildScenario(scenario);
// A raft race and a regatta seat nobody: their finishers are rafts and boats, not marbles.
const stage = new Stage(canvas, track, count, seed, scenario !== 'rush' && scenario !== 'regatta', look);
// A visitor from the front page has a marble of their own in the field: one of the marbles, picked
// by the seed, wearing the look they chose on the Your marble page and marked so they can find it.
// A race only: a format's entrants change places from round to round, and rafts and boats are not marbles.
// With a chat, theirs is the marble they joined with, if they did: it is set as each race begins.
let yours = menu && !chat && !format && scenario !== 'rush' && scenario !== 'regatta' ? hashStringToSeed(`${seed}-yours`) % count : -1;
let myLook = loadLook();
let session: Session | null = null;
/** What an entrant is called: its viewer's name where there is a chat, and its number where there is none. */
const called = (entrant: number): string => session?.name(entrant) ?? `no. ${entrant + 1}`;
const wearMine = (): void => {
  if (yours < 0) return;
  stage.setLook(yours, myLook);
  stage.setYours(yours);
};
wearMine();
const fit = (): void => {
  stage.resize(window.innerWidth, window.innerHeight);
  setScale(window.innerWidth, window.innerHeight, uiScale);
};
window.addEventListener('resize', fit);
fit();

/** How many marbles are in the race being run. With a chat it is however many joined. */
let field = count;
let prevP: Float32Array = new Float32Array(count * 3);
let prevR: Float32Array = new Float32Array(count * 4);
let currP: Float32Array = prevP;
let currR: Float32Array = prevR;
let prevM: Float32Array = new Float32Array(0);
let currM: Float32Array = prevM;
let prevRafts: Float32Array = new Float32Array(0);
let currRafts: Float32Array = prevRafts;
let currAt = performance.now();
let last: TickMessage | null = null;
const stepTimes: number[] = [];
const frameTimes: number[] = [];
let ticksSeen = 0;
let lateTicks = 0;

let worker: Worker | null = null;
let roundLabel = '';
let roundUntil = 0;

// The split board and the photo's frame. The words are working labels; what a viewer reads is
// TODO(joel), and so is what a marble is called: here it is its number.
const board = document.createElement('div');
board.style.cssText =
  // Sized by the window, so on a phone it is a corner of the race and not the whole of it.
  'position:fixed;right:min(24px,2vw);top:12%;min-width:min(210px,44vw);padding:0.6em 0.8em;border-radius:10px;font:600 clamp(10px,2.3vw,17px)/1.5 system-ui,sans-serif;' +
  'color:#3a2a12;background:#f6e6c4;border:3px solid #8a5a1e;box-shadow:0 5px 0 #5e3d12;';
board.hidden = true;
document.body.append(board);
let boardUntil = 0;
let boardIndex = 0;
const showSplit = (msg: SplitMessage): void => {
  // The clock for taking it down starts when the first marble goes through.
  if (msg.index !== boardIndex || msg.through.length === 1) boardUntil = performance.now() + TUNING.splitShowSeconds * 1000;
  boardIndex = msg.index;
  board.replaceChildren();
  const head = document.createElement('div');
  head.textContent = `SPLIT ${msg.index} OF ${msg.of}   ${msg.seconds.toFixed(1)} s`;
  head.style.cssText = 'font-weight:800;letter-spacing:.05em;border-bottom:2px solid #8a5a1e;margin-bottom:4px;white-space:pre';
  board.append(head);
  msg.through.forEach((row, k) => {
    const line = document.createElement('div');
    line.style.cssText = 'display:flex;align-items:center;gap:8px;font-variant-numeric:tabular-nums';
    const dot = document.createElement('span');
    dot.style.cssText = `width:0.85em;height:0.85em;border-radius:50%;background:${stage.colourOf(row.marble)};border:1px solid #3a2a12`;
    const name = document.createElement('span');
    name.textContent = `${k + 1}  ${called(row.entrant)}${row.marble === yours ? '  you' : ''}`;
    name.style.cssText = 'flex:1;white-space:pre';
    const gap = document.createElement('span');
    gap.textContent = k === 0 ? '' : `+${row.gap.toFixed(2)}`;
    line.append(dot, name, gap);
    board.append(line);
  });
  board.hidden = false;
};

const photoFrame = document.createElement('div');
photoFrame.style.cssText = 'position:fixed;box-sizing:border-box;border:5px solid #f6e6c4;outline:3px solid #8a5a1e;border-radius:4px;pointer-events:none;';
const photoLine = document.createElement('div');
photoLine.style.cssText = 'position:absolute;left:50%;top:0;bottom:0;width:0;border-left:2px dashed rgba(255,255,255,.85);';
const photoCaption = document.createElement('div');
photoCaption.style.cssText =
  'position:absolute;left:-5px;right:-5px;top:100%;margin-top:6px;padding:4px 10px;font:700 16px system-ui,sans-serif;letter-spacing:.04em;' +
  'color:#3a2a12;background:#f6e6c4;border:3px solid #8a5a1e;border-radius:6px;text-align:center;white-space:pre-wrap';
photoFrame.append(photoLine, photoCaption);
photoFrame.hidden = true;
document.body.append(photoFrame);
let photoUntil = 0;
const placePhoto = (): void => {
  const r = stage.photoRect();
  photoFrame.style.left = `${r.left}px`;
  photoFrame.style.top = `${r.top}px`;
  photoFrame.style.width = `${r.width}px`;
  photoFrame.style.height = `${r.height}px`;
};
window.addEventListener('resize', placePhoto);
const showPhoto = (msg: PhotoMessage): void => {
  stage.setPhoto(msg.positions, msg.first, msg.second);
  placePhoto();
  photoCaption.textContent = `PHOTO   ${called(msg.entrants[0])} beat ${called(msg.entrants[1])} by ${msg.seconds.toFixed(3)} s   ${msg.widths.toFixed(1)} widths`;
  photoFrame.hidden = false;
  photoUntil = performance.now() + TUNING.photoShowSeconds * 1000;
};
const hidePhoto = (): void => {
  stage.setPhoto(null);
  photoFrame.hidden = true;
  photoUntil = 0;
};

const onMessage = (event: MessageEvent<TickMessage | ReadyMessage | RoundMessage | SplitMessage | PhotoMessage>): void => {
  const msg = event.data;
  if (msg.type === 'ready') {
    stage.setWood(msg.wood);
    // Theirs keeps the look they chose, whatever it is made of, and so does everybody's from a chat.
    wearMine();
    session?.dress();
  }
  if (msg.type === 'round') {
    // A new round: paint each marble as the entrant it now is, and say which round it is.
    stage.paint(msg.entrants, msg.total);
    roundLabel = msg.label;
    roundUntil = performance.now() + 4000;
    board.hidden = true;
    hidePhoto();
  }
  if (msg.type === 'split') showSplit(msg);
  if (msg.type === 'photo') showPhoto(msg);
  if (msg.type !== 'tick') return;
  const now = performance.now();
  // A tick that arrives more than half a tick late means the simulation fell behind real time.
  if (last && now - currAt > (1000 / TUNING.simHz) * 1.5) lateTicks++;
  prevP = last ? currP : msg.positions;
  prevR = last ? currR : msg.rotations;
  prevM = last ? currM : msg.movers;
  currM = msg.movers;
  prevRafts = last ? currRafts : msg.rafts;
  currRafts = msg.rafts;
  currP = msg.positions;
  currR = msg.rotations;
  currAt = now;
  last = msg;
  ticksSeen++;
  stepTimes.push(msg.stepMs);
  if (stepTimes.length > 600) stepTimes.shift();
};
/**
 * Run a race of `n` marbles on a new simulation. Whatever race was being run is dropped. `watch`
 * is the visitor's own marble, or -1, and with a chat `worn` is the look it joined in.
 */
const begin = (n: number, raceSeed: string, watch: number, worn: MarbleLook | null = null): void => {
  worker?.terminate();
  field = n;
  yours = watch;
  if (worn) myLook = worn;
  last = null;
  prevP = new Float32Array(n * 3);
  prevR = new Float32Array(n * 4);
  currP = prevP;
  currR = prevR;
  prevM = new Float32Array(0);
  currM = prevM;
  board.hidden = true;
  hidePhoto();
  results.hidden = true;
  resultsFor = '';
  you.hidden = true;
  youDot.style.background = swatch(myLook);
  if (chat) stage.setYours(watch);
  worker = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = onMessage;
  const start: StartMessage = { type: 'start', scenario, course, count: n, seed: raceSeed, engine, cards, wood, events, format, photo: alwaysPhoto, watch };
  worker.postMessage(start);
};
/** Drop the race that was run, and everything on the page that was about it. */
const end = (): void => {
  worker?.terminate();
  worker = null;
  last = null;
  board.hidden = true;
  hidePhoto();
  results.hidden = true;
  resultsFor = '';
  you.hidden = true;
};

// A rolling-noise bed whose loudness follows the field's speed, to prove audio reaches OBS.
const audio = new AudioContext();
const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
const data = noise.getChannelData(0);
for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
const source = audio.createBufferSource();
source.buffer = noise;
source.loop = true;
const filter = audio.createBiquadFilter();
filter.type = 'bandpass';
filter.frequency.value = 420;
const gain = audio.createGain();
gain.gain.value = 0;
source.connect(filter).connect(gain).connect(audio.destination);
source.start();
window.addEventListener('pointerdown', () => void audio.resume());

// Water: a hiss that rises with how much of the field is in it, and a slap as marbles go in.
// Made from the same noise as the rolling; recorded sound is TODO: generate.
const stream = audio.createBufferSource();
stream.buffer = noise;
stream.loop = true;
stream.playbackRate.value = 1.31;
const streamFilter = audio.createBiquadFilter();
streamFilter.type = 'bandpass';
streamFilter.frequency.value = 1500;
streamFilter.Q.value = 0.6;
const streamGain = audio.createGain();
streamGain.gain.value = 0;
// A slow swell in its pitch, so it burbles and does not hiss like a tap.
const swell = audio.createOscillator();
swell.frequency.value = 0.6;
const swellDepth = audio.createGain();
swellDepth.gain.value = 420;
swell.connect(swellDepth).connect(streamFilter.frequency);
swell.start();
stream.connect(streamFilter).connect(streamGain).connect(audio.destination);
stream.start();
let splashAt = 0;
const splashSound = (strength: number): void => {
  // A pack going in is one sound, not three hundred.
  if (audio.state !== 'running' || audio.currentTime < splashAt) return;
  splashAt = audio.currentTime + 0.07;
  const burst = audio.createBufferSource();
  burst.buffer = noise;
  burst.playbackRate.value = 0.7 + Math.random() * 0.6;
  const tone = audio.createBiquadFilter();
  tone.type = 'bandpass';
  tone.frequency.value = 900 + Math.random() * 900;
  tone.Q.value = 0.8;
  const level = audio.createGain();
  const now = audio.currentTime;
  level.gain.setValueAtTime(0.0001, now);
  level.gain.exponentialRampToValueAtTime(Math.min(0.3, 0.05 + 0.25 * strength), now + 0.012);
  level.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
  burst.connect(tone).connect(level).connect(audio.destination);
  burst.start(now, Math.random() * 1.5, 0.32);
};

const pct = (values: number[], p: number): number => {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};

// The signboard: an event is announced here before it does anything. The words are the working
// ids; what a viewer should read is TODO(joel).
const sign = document.createElement('div');
sign.style.cssText =
  'position:fixed;left:50%;top:12%;transform:translateX(-50%);padding:10px 26px;border-radius:10px;font:700 28px system-ui,sans-serif;' +
  'letter-spacing:.06em;color:#3a2a12;background:#f1cf8a;border:4px solid #8a5a1e;box-shadow:0 6px 0 #5e3d12;';
sign.hidden = true;
document.body.append(sign);
let signed = '';
const chime = (): void => {
  const tone = audio.createOscillator();
  const level = audio.createGain();
  tone.frequency.value = 660;
  level.gain.setValueAtTime(0.2, audio.currentTime);
  level.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);
  tone.connect(level).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.4);
};

// For a visitor from the front page: a way back, and the first three home with a way to race
// again. The words are working labels (TODO(joel)), and a marble is called by its number.
const signStyle = 'font:600 17px/1.5 system-ui,sans-serif;color:#3a2a12;background:#f6e6c4;border:3px solid #8a5a1e;border-radius:10px;box-shadow:0 5px 0 #5e3d12;';
const linkStyle = 'font:700 16px system-ui,sans-serif;color:#3a2a12;background:#f1cf8a;border:2px solid #8a5a1e;border-radius:8px;padding:6px 14px;text-decoration:none;';
const results = document.createElement('div');
results.style.cssText = `position:fixed;left:50%;bottom:28px;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px 18px;max-width:92vw;padding:10px 16px;${signStyle}`;
results.hidden = true;
if (menu) {
  const back = document.createElement('a');
  back.href = home;
  back.textContent = '‹ Courses';
  back.style.cssText = `position:fixed;left:14px;top:14px;${linkStyle}`;
  document.body.append(back, results);
}
// Where the visitor's own marble is, all race long. The words are working labels (TODO(joel)).
const you = document.createElement('div');
you.style.cssText = `position:fixed;left:14px;top:60px;display:flex;align-items:center;gap:8px;padding:4px 12px 4px 6px;white-space:pre;font-variant-numeric:tabular-nums;${signStyle}`;
const youDot = document.createElement('span');
youDot.style.cssText = `width:22px;height:22px;border-radius:50%;background:${swatch(myLook)};border:2px solid #3a2a12`;
const youPlace = document.createElement('span');
// The camera goes with the leaders unless they ask for their own marble; what they asked last is kept.
let following = loadFollow();
const followButton = document.createElement('button');
followButton.type = 'button';
followButton.textContent = 'Follow';
const showFollow = (): void => {
  followButton.setAttribute('aria-pressed', String(following));
  followButton.style.cssText = `${linkStyle}padding:2px 10px;margin-left:4px;cursor:pointer;${following ? 'background:#3a2a12;color:#f6e6c4;' : ''}`;
};
followButton.addEventListener('click', () => {
  following = !following;
  saveFollow(following);
  showFollow();
});
showFollow();
you.append(youDot, youPlace, followButton);
you.hidden = true;
if (yours >= 0 || chat) document.body.append(you);
let resultsFor = '';
const showResults = (podium: number[], watched: TickMessage['watched']): void => {
  const key = `${podium.join(',')}|${watched?.home ? watched.place : ''}`;
  if (key === resultsFor) return;
  resultsFor = key;
  const again = new URL(location.href);
  // A named seed would run the same race over again.
  again.searchParams.delete('seed');
  const link = (text: string, href: string): HTMLAnchorElement => {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = text;
    a.style.cssText = linkStyle;
    return a;
  };
  results.replaceChildren(
    ...podium.map((who, place) => {
      const cell = document.createElement('span');
      cell.style.cssText = 'display:flex;align-items:center;gap:6px;white-space:pre;font-variant-numeric:tabular-nums';
      // In a race a marble keeps its own colour; a raft and a format's entrant have none here.
      if (!format && scenario !== 'rush') {
        const dot = document.createElement('span');
        dot.style.cssText = `width:14px;height:14px;border-radius:50%;background:${stage.colourOf(who)};border:1px solid #3a2a12`;
        cell.append(dot);
      }
      cell.append(`${place + 1}  ${scenario === 'rush' ? `raft ${who + 1}` : called(who)}`);
      return cell;
    }),
    ...(watched
      ? [
          (() => {
            const cell = document.createElement('span');
            cell.style.cssText = 'display:flex;align-items:center;gap:6px;white-space:pre;font-variant-numeric:tabular-nums;font-weight:800';
            const dot = document.createElement('span');
            dot.style.cssText = `width:14px;height:14px;border-radius:50%;background:${swatch(myLook)};border:1px solid #3a2a12`;
            cell.append(dot, watched.home ? `you  ${watched.place} of ${field}` : 'you  still racing');
            return cell;
          })(),
        ]
      : []),
    link('Race again', again.href),
    link('Pick another', home),
  );
  results.hidden = false;
};

let lastFrame = performance.now();
let hudAt = 0;
const frame = (now: number): void => {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  frameTimes.push(now - lastFrame);
  if (frameTimes.length > 240) frameTimes.shift();
  lastFrame = now;

  if (!board.hidden && now > boardUntil) board.hidden = true;
  if (photoUntil > 0 && now > photoUntil) hidePhoto();
  if (last) {
    const alpha = Math.min(1, (now - currAt) / (1000 / TUNING.simHz));
    stage.setGates(last.gateOpen);
    stage.setMovers(prevM, currM, alpha);
    stage.setRafts(prevRafts, currRafts, alpha, scenario === 'regatta' ? TUNING.boatHalf : TUNING.raftHalf, scenario === 'regatta');
    stage.setEffects(last.effects);
    stage.setWet(last.wet);
    const showing = last.event ? `${last.event.name}${last.event.running ? '' : ' ...'}` : now < roundUntil ? roundLabel : '';
    if (showing !== signed) {
      if (last.event && !signed.startsWith(last.event.name)) chime();
      signed = showing;
      sign.hidden = showing === '';
      sign.textContent = showing.toUpperCase();
      sign.style.opacity = last.event && !last.event.running ? '0.8' : '1';
    }
    stage.draw(prevP, prevR, currP, currR, alpha, last.leaders, dt);
    // Three home is a result; fewer when there are fewer to come home.
    if (menu && last.podium.length >= Math.min(3, scenario === 'rush' ? field / TUNING.raftCrew : field)) showResults(last.podium, last.watched);
    if (last.watched) {
      // Once it is home it is in the stands, and the race is still on: back to the leaders.
      stage.setFollow(following && !last.watched.home);
      followButton.hidden = last.watched.home;
      you.hidden = false;
      youPlace.textContent = `YOU  ${last.watched.place} of ${field}${last.watched.home ? '  home' : ''}`;
    }
    // Mean speed of the field, from the last two ticks.
    let moved = 0;
    for (let i = 0; i < field * 3; i += 3) moved += Math.hypot(currP[i] - prevP[i], currP[i + 1] - prevP[i + 1], currP[i + 2] - prevP[i + 2]);
    const speed = (moved / field) * TUNING.simHz;
    gain.gain.setTargetAtTime(Math.min(0.25, speed * 0.03), audio.currentTime, 0.1);
    streamGain.gain.setTargetAtTime(stage.water.wet > 0 ? Math.min(0.16, 0.02 + 0.2 * Math.sqrt(stage.water.wet / field)) : 0, audio.currentTime, 0.25);
    // Louder for a faster entry and for more marbles going in together.
    if (stage.water.splashes > 0) splashSound(Math.min(1, stage.water.hardest / 8 + stage.water.splashes / 40));
  } else if (chat) {
    // No race on: the lobby is open, and the camera goes round the course.
    stage.idle(dt);
    gain.gain.setTargetAtTime(0, audio.currentTime, 0.2);
    streamGain.gain.setTargetAtTime(0, audio.currentTime, 0.2);
  }
  session?.frame(last);

  if (showHud && now - hudAt > 250 && last) {
    hudAt = now;
    const fps = 1000 / (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length);
    hud.textContent = [
      `${course ? `course ${course.name}` : scenario}  ${field} marbles  seed ${seed}  ${engine}${format ? `  format ${format}: ${roundLabel}` : ''}`,
      `sim step  p50 ${pct(stepTimes, 0.5).toFixed(2)}  p95 ${pct(stepTimes, 0.95).toFixed(2)}  max ${Math.max(...stepTimes).toFixed(2)} ms  (budget ${(500 / TUNING.simHz).toFixed(1)})`,
      `render ${fps.toFixed(0)} fps  worst frame ${Math.max(...frameTimes).toFixed(0)} ms  late ticks ${lateTicks}/${ticksSeen}`,
      `finished ${last.finished}  resets ${last.resets}  skipped ${last.skippers}  nudges ${last.nudges}  t ${(last.tick / TUNING.simHz).toFixed(1)} s${cards ? `  cards played ${last.cardsFired}` : ''}`,
      `gpu ${stage.gpu.name}`,
      `audio ${audio.state}${audio.state === 'suspended' ? ' (click the page for sound)' : ''}`,
      ...(last.wind === null ? [] : [`wind going ${last.wind} degrees (0 is up the lake); resets are boats bearing away, nudges are tacks`]),
    ].join('\n');
  }
  const problems = [];
  if (stage.gpu.software) problems.push('Software rendering: turn on browser source hardware acceleration in OBS (Settings, Advanced).');
  if (stage.contextLost) problems.push('The graphics context was lost. Reload this source.');
  warn.hidden = problems.length === 0;
  warn.textContent = problems.join(' ');

  requestAnimationFrame(frame);
};
if (chat) {
  // The chat box has the bottom of the page: the result goes at the top, where the lobby's sign was.
  results.style.bottom = 'auto';
  results.style.top = '112px';
  const number =(key: string, fallback: number, most: number): number => Math.max(1, Math.min(most, Number(params.get(key) ?? fallback) || fallback));
  session = new Session({
    stage,
    cap: count,
    seed,
    chatters: number('chatters', Math.round(count * 0.6), 2000),
    lobbySeconds: number('lobby', TUNING.lobbySeconds, 600),
    visitor: menu,
    room,
    // The Stage's key, from the fragment of its address, where the Deck put it and no server sees it.
    key: new URLSearchParams(location.hash.slice(1)).get('key') ?? '',
    course: courseName ? `course=${courseName}` : `scenario=${scenario}`,
    begin,
    end,
    tick: () => last,
    event: (name) => {
      const said: CallMessage = { type: 'call', name };
      worker?.postMessage(said);
    },
    goto: (query) => {
      // The same Stage on another course: everything in the address but which course.
      const next = new URLSearchParams(location.search);
      next.delete('course');
      next.delete('scenario');
      next.delete('seed');
      for (const [key, value] of new URLSearchParams(query)) if (key === 'course' || key === 'scenario') next.set(key, value);
      // The whole address spelt out, so the fragment with the Stage's key goes with it.
      const there = new URL(location.href);
      there.search = next.toString();
      location.href = there.href;
    },
    health: () => ({
      fps: frameTimes.length > 0 ? 1000 / (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length) : 0,
      stepP95: pct(stepTimes, 0.95),
      lateTicks,
      ticks: ticksSeen,
      gpu: stage.gpu.name,
      software: stage.gpu.software,
      contextLost: stage.contextLost,
      audio: audio.state,
    }),
  });
} else {
  begin(count, seed, yours);
}
requestAnimationFrame(frame);

// Debug hook, as in the studio's other web prototypes.
Object.assign(window, {
  game: {
    scenario,
    count,
    seed,
    engine,
    stats: () => ({
      stepP50: pct(stepTimes, 0.5),
      stepP95: pct(stepTimes, 0.95),
      stepMax: Math.max(...stepTimes),
      fps: 1000 / (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length),
      worstFrame: Math.max(...frameTimes),
      lateTicks,
      ticksSeen,
      finished: last?.finished ?? 0,
      resets: last?.resets ?? 0,
      split: board.hidden ? null : board.textContent,
      photo: photoFrame.hidden ? null : photoCaption.textContent,
      gpu: stage.gpu,
      audio: audio.state,
    }),
  },
});
