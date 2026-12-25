import { DEALT } from './core/cards.ts';
import { buildCourseData, courseProblems, type CourseData } from './core/course-data.ts';
import { SCENARIOS, buildScenario, type ScenarioName } from './core/scenarios.ts';
import { regattaLake } from './core/regatta.ts';
import { SEA_COURSES, SEA_NAMES, type SeaCourseName } from './core/sea-courses.ts';
import type { SeaCourseData } from './core/sea.ts';
import { hashStringToSeed, makeRandomSeedString } from './core/rng.ts';
import { TUNING } from './core/tuning.ts';
import { ENGINES, type EngineName } from './core/world.ts';
import type { MarbleLook } from './core/looks.ts';
import { cleanRoom } from './core/room.ts';
import { Stage } from './render/stage.ts';
import { Session } from './session.ts';
import { cell, linkButton, photoFrame, signboard, splitBoard } from './ui/boards.ts';
import { dot, dress, el, places, setScale, typeFaces } from './ui/dom.ts';
import { PODIUM_LAND_SECONDS, podium, type PodiumRow } from './ui/podium.ts';
import { strip } from './ui/strip.ts';
import { titleCard } from './ui/title.ts';
import { Sound } from './sound.ts';
import type { EventName } from './core/events.ts';
import { countCard } from './ui/count.ts';
import { callLine } from './ui/call.ts';
import { Caller, type Call } from './caller.ts';
import { tower, type TowerRow } from './ui/tower.ts';
import { VIEWS, viewRow, type View } from './ui/views.ts';
import type { ArmMessage, CallMessage, PhotoMessage, ReadyMessage, RoundMessage, SplitMessage, StandingRow, StandingsMessage, StartMessage, TickMessage } from './sim/worker.ts';
import { loadLook, loadView, saveView, swatch } from './yours.ts';

/**
 * The Stage for Phase 0: the race, full window, nothing to click. Point an OBS Browser Source at
 * it, with a scenario, a course or a format named: an address with none of them is the front page
 * (boot.ts). Options: ?scenario=wide|machines|water|climb|river|rush|regatta|pileup|jam|loop-tube|loop-open|skip  ?n=300  ?seed=TEXT
 * ?engine=compat|simd|deterministic  ?hud=0 to hide the readout  ?cards=1 for bots playing cards
 * ?catchup=1 tries a steady push for the back of the field  ?drawtime=1 times each frame's drawing
 * ?size=1920x1080 draws at that many pixels whatever the window's size
 * ?wood=0.5 makes that share of the field wood, which floats  ?events=1 for a stand-in crowd
 * ?photo=1 shows the photo of the finish however wide the win.
 * ?finish=1 shows a close finish's photo and slowed replay, and the nearer final-leg camera, which are off by default.
 * ?course=NAME races courses/NAME.json, a course saved from the editor (edit.html): as the file
 * is now on the dev server, and as it was when built in a build.
 * ?menu=1 is how the front page sends a visitor here: a way back, and the first three home with
 * a way to race again. Without it nothing on the Stage can be clicked.
 * ?ui=1.2 draws everything the Stage puts over the race that much bigger (0.5 to 2).
 * ?tower=left puts the list of the first ten down the left, where a streamer's own picture is on
 * the right; ?tower=off leaves it out.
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
// ?sea=NAME sails a regatta on that sea course (src/core/sea-courses.ts); the lake if none.
const seaAsked = params.get('sea') ?? '';
const sea: SeaCourseName = (SEA_NAMES as string[]).includes(seaAsked) ? (seaAsked as SeaCourseName) : 'lake';
const wanted = Math.max(1, Math.min(1000, Number(params.get('n') ?? 300) || 300));
// A raft race draws whole crews, and a relay whole teams: the count is rounded down to fit.
const whole = scenario === 'rush' ? TUNING.raftCrew : format === 'relay' ? TUNING.relayLegs : 1;
const count = Math.max(whole, Math.floor(wanted / whole) * whole);
const seed = params.get('seed') ?? makeRandomSeedString();
const engine = Object.hasOwn(ENGINES, params.get('engine') ?? 'compat') ? ((params.get('engine') ?? 'compat') as EngineName) : 'compat';
const showHud = params.get('hud') !== '0';
const cards = params.get('cards') === '1';
const wood = Math.max(0, Math.min(1, Number(params.get('wood') ?? 0) || 0));
const events = params.get('events') === '1';
// ?catchup=1 tries the steady push for the back of the field, that strong. Not part of a race otherwise.
const catchUp = Math.max(0, Math.min(10, Number(params.get('catchup') ?? 0) || 0));
// ?shake=all shakes every marble that has stopped, as it was before only the front of a jam was shaken.
const shakeAll = params.get('shake') === 'all';
// Everything falls as if gravity were stageGravity times what the simulation has. With every
// speed and every wait kept in step with it, that is the same race played faster: twice the
// gravity is the race at 1.41 times the pace, four times is twice. So the simulation is not
// changed at all; it is run that much faster, and what is drawn between its ticks with it.
// ?gravity=1 is the pace the simulation was made at, and ?gravity=3 a heavier one to look at.
const gravityTimes = Math.max(0.25, Math.min(9, Number(params.get('gravity') ?? TUNING.stageGravity) || TUNING.stageGravity));
const pace = Math.sqrt(gravityTimes);
const tickMs = 1000 / (TUNING.simHz * pace);
const alwaysPhoto = params.get('photo') === '1';
/**
 * A close finish's photo, its slowed replay and the nearer camera on the final leg: off unless
 * the address says `?finish=1` (or `?photo=1`), or a host turns it on from the Deck (Joel,
 * 2026-12-18: a setting, not the default).
 */
let closeFinish = alwaysPhoto || params.get('finish') === '1';
const menu = params.get('menu') === '1';
const uiScale = Math.max(0.5, Math.min(2, Number(params.get('ui') ?? 1) || 1));
const towerSide = params.get('tower') === 'left' ? 'left' : params.get('tower') === 'off' ? 'off' : 'right';
// ?chat=fake fills a lobby from a stand-in chat and runs race after race (session.ts). Marbles
// only: a format, a raft race and a regatta have no lobby yet. ?lobby=SECONDS is how long it is
// open, ?chatters=N how many made-up viewers there are.
// ?room=CODE has the Stage wait for a host: a Deck (?deck=1) on the same room, in this browser.
const room = cleanRoom(params.get('room') ?? '') || null;
const chat = (params.get('chat') === 'fake' || room !== null) && !format && scenario !== 'rush';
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

const track = course ? buildCourseData(course) : scenario === 'regatta' ? regattaLake(SEA_COURSES[sea]) : buildScenario(scenario);
// A raft race and a regatta seat nobody: their finishers are rafts and boats, not marbles.
// ?shadows=0 draws the race without shadows, as it was before there were any. ?light=0 lights it
// as it was before the warmer sun and the tone curve. ?playroom=0 stands it on the one green sheet
// there was before there was a room (?room is taken: it is the channel's room). ?grain=0 leaves the
// wood as flat paint.
const stage = new Stage(canvas, track, count, seed, scenario !== 'rush' && scenario !== 'stream' && scenario !== 'regatta', look, params.get('shadows') !== '0', params.get('light') !== '0', params.get('playroom') !== '0', params.get('grain') !== '0');
// ?drawtime=1 has each frame timed with the graphics card made to finish it: `stats().draw`. For measuring only.
stage.timed = params.get('drawtime') === '1';
// ?float=1 floats a regatta's boats: free bodies on the waves the Stage draws (docs/plan-physics-boats.md).
const afloat = scenario === 'regatta' && params.get('float') === '1';
// A regatta is sailed on open water with waves. ?waves=0 is the flat water there was before.
// ?swell=N: the waves N times as high as the course's own, in the simulation and as drawn.
const swell = params.get('swell') !== null ? Math.max(0, Number(params.get('swell')) || 0) * ((SEA_COURSES[sea] as SeaCourseData).swell ?? 1) : undefined;
if (scenario === 'regatta' && params.get('waves') !== '0') stage.openSea(SEA_COURSES[sea], swell);
// The flyover is flown over the sea alone, while the start is held for it.
const flyover = scenario === 'regatta' && params.get('waves') !== '0' && params.get('flyover') !== '0';
stage.flyover = flyover;
stage.flyoverRound = params.get('flyover') !== 'course';
stage.tempo = pace;
// ?shots=0 keeps the camera with the leaders all race, as it was before the showpieces had shots of their own.
stage.features = params.get('shots') !== '0';
stage.cameraPieces = params.get('pieces') !== '0';
stage.seaChase = params.get('seacam') !== '0';
stage.riverChase = params.get('rivercam') !== '0';
stage.riverWaterLook = params.get('riverwater') !== '0';
stage.tower = towerSide;
// ?sides=0 keeps the race camera on the one side it used to stand, whatever is in its way.
stage.sides = params.get('sides') !== '0';
// ?shots=fixed has each showpiece's shot stand where it was worked out to and go up whatever is in front of it, as it did.
stage.looks = params.get('shots') !== 'fixed';
// ?near=0 has the race camera stand as far from a small field as from a full one, as it did.
stage.small = params.get('near') !== '0';
// ?cutaway=0 has the race camera draw whatever stands close in front of it, as it did.
stage.cutaway = params.get('cutaway') !== '0';
// ?steep=0 has the race camera start low and stand anywhere for a small field, as it did.
stage.steep = params.get('steep') !== '0';
// ?helix=0 has the race camera stand beside a small field in a helix as anywhere else, as it did.
stage.helixMiddle = params.get('helix') !== '0';
// ?through=0 does not draw a hidden marble through what hides it.
stage.seeThrough = params.get('through') !== '0';
// A visitor from the front page has a marble of their own in the field: one of the marbles, picked
// by the seed, wearing the look they chose on the Your marble page and marked so they can find it.
// A race only: a format's entrants change places from round to round, and rafts and boats are not marbles.
// With a chat, theirs is the marble they joined with, if they did: it is set as each race begins.
let yours = menu && !chat && !format && scenario !== 'rush' && scenario !== 'stream' && scenario !== 'regatta' ? hashStringToSeed(`${seed}-yours`) % count : -1;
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
// ?size=1920x1080 draws the race at that many pixels whatever size the window is, to measure what a
// stream's picture costs from a small window. The page still lays itself out to the window.
const sized = /^(\d{3,4})x(\d{3,4})$/.exec(params.get('size') ?? '');
const fit = (): void => {
  if (sized) stage.resize(Number(sized[1]), Number(sized[2]));
  else stage.resize(window.innerWidth, window.innerHeight);
  setScale(window.innerWidth, window.innerHeight, uiScale);
};
window.addEventListener('resize', fit);
fit();

/** How many marbles are in the race being run. With a chat it is however many joined. */
let field = count;
/**
 * The last few ticks, the oldest first, and how many have come this race: the number of the
 * newest. The race is played out from them at one tick in a tick's time, a few behind the
 * newest, and not drawn by when each happened to arrive: where the browser's timer is coarser
 * than a tick they come two at a time, and drawn by arrival the field jumped a tick's distance
 * twenty times a second.
 */
const recent: TickMessage[] = [];
/**
 * The ticks of the last few seconds, for the slowed replay of a close finish, and the replay:
 * the tick it is at (a fraction), the tick it ends at, and when it starts. Not playing: `at` < 0.
 */
const history: TickMessage[] = [];
const replay = { at: -1, from: -1, end: -1, startsAt: 0 };
const replayKeep = (): number => Math.ceil((TUNING.replay.before + TUNING.photoShowSeconds + 2) * TUNING.simHz * pace);
let arrived = 0;
/** The tick being drawn, as a number that runs on between ticks, and when it was last moved on. Under 0 before a race's first frame. */
let playing = -1;
let playedAt = 0;
let last: TickMessage | null = null;
/** How the field stood when the simulation last said. Null where it does not say: rafts, boats, an endurance round, a relay. */
let standing: StandingsMessage | null = null;
const stepTimes: number[] = [];
const frameTimes: number[] = [];
let ticksSeen = 0;
let lateTicks = 0;

let worker: Worker | null = null;
let roundLabel = '';
// The strip: the course, how many are racing and home, the clock, and a format's round.
const stripBox = strip();
/** The race's clock, in ticks. It stops when the race is over. */
let clockTicks = 0;
// The title card: the course, as each race on it begins. Its id and a count are working labels (TODO(joel)).
const title = titleCard(TUNING.titleCardSeconds);

// The split board and the photo's frame. The words are working labels; what a viewer reads is
// TODO(joel), and so is what a marble is called: here it is its number.
const ui = places();
typeFaces();
// The wooden pieces, where this machine has them; the plain boxes where it has not.
let dressed = false;
void dress().then((on) => {
  dressed = on;
});
const board = splitBoard();
let boardUntil = 0;
let boardIndex = 0;
const showSplit = (msg: SplitMessage): void => {
  // The clock for taking it down starts when the first marble goes through.
  if (msg.index !== boardIndex || msg.through.length === 1) boardUntil = performance.now() + TUNING.splitShowSeconds * 1000;
  boardIndex = msg.index;
  board.set(
    `SPLIT ${msg.index} OF ${msg.of}   ${msg.seconds.toFixed(1)} s`,
    msg.through.map((row, k) => ({ swatch: stage.colourOf(row.marble), name: `${k + 1}  ${called(row.entrant)}${row.marble === yours ? '  you' : ''}`, gap: k === 0 ? '' : `+${row.gap.toFixed(2)}` })),
  );
};

// The tower: the first ten, and the visitor's own marble under them when it is not one of them.
// What a race's gap is counted in, marble widths, is not said on it: that word is TODO(joel). A
// regatta's is in seconds, and says so.
const towerBox = tower(TUNING.towerRows);
const showStandings = (msg: StandingsMessage): void => {
  standing = msg;
  const row = (r: StandingRow): TowerRow => {
    const worn = stage.lookOf(r.marble);
    const gap = r.home ? `${r.seconds.toFixed(1)} s` : r.place === 1 ? '' : msg.inSeconds ? `+${r.behind.toFixed(1)} s` : `+${r.behind.toFixed(r.behind < 10 ? 1 : 0)}`;
    return { place: r.place, swatch: worn ? swatch(worn) : stage.colourOf(r.marble), name: called(r.entrant), gap, home: r.home, you: r.marble === yours };
  };
  const rows = msg.rows.map(row);
  towerBox.set(rows.slice(0, TUNING.towerRows), rows[TUNING.towerRows] ?? null);
};
const hideStandings = (): void => {
  standing = null;
  towerBox.set([], null);
};
// The podium. The first home is called out as it crosses the line, for a few seconds; when the
// race is over the first three stand until the next race. No words: a place is its number.
const stand = podium();
let stood: 'none' | 'winner' | 'all' = 'none';
let standUntil = 0;
let standShows = '';
/** Whether the second and third have landed on the podium this race, each with a note. */
let landed = false;
const hidePodium = (): void => {
  stand.hide();
  landed = false;
  stood = 'none';
  standShows = '';
};
const showPodium = (tick: TickMessage, now: number): void => {
  if (tick.podium.length === 0) return;
  if (tick.over) stood = 'all';
  else if (stood === 'none') {
    stood = 'winner';
    standUntil = now + TUNING.winnerSeconds * 1000;
  }
  if (stood === 'winner' && now > standUntil) {
    stand.hide();
    return;
  }
  // A raft and a format's entrant have no marble of their own to show, and no time on the tower.
  const plain = format !== null || scenario === 'rush';
  const rows: PodiumRow[] = tick.podium.slice(0, stood === 'all' ? 3 : 1).map((who, k) => {
    const worn = plain ? null : stage.lookOf(who);
    const row = plain ? undefined : standing?.rows.find((r) => r.marble === who && r.home);
    return {
      place: k + 1,
      swatch: plain ? null : worn ? swatch(worn) : stage.colourOf(who),
      name: scenario === 'rush' ? `raft ${who + 1}` : called(who),
      figure: row ? `${row.seconds.toFixed(1)} s` : '',
    };
  });
  const shows = JSON.stringify(rows);
  if (shows === standShows) return;
  standShows = shows;
  stand.set(rows);
  if (rows.length > 1 && !landed) {
    landed = true;
    PODIUM_LAND_SECONDS.slice(0, rows.length - 1).forEach((at, k) => setTimeout(() => sound.stinger('place', 2 - k), at * 1000));
  }
};

const photoBox = photoFrame();
document.body.append(photoBox.el);
let photoUntil = 0;
const placePhoto = (): void => photoBox.place(stage.photoRect());
window.addEventListener('resize', placePhoto);
const showPhoto = (msg: PhotoMessage): void => {
  stage.setPhoto(msg.positions, msg.first, msg.second);
  placePhoto();
  photoBox.caption.textContent = `PHOTO   ${called(msg.entrants[0])} beat ${called(msg.entrants[1])} by ${msg.seconds.toFixed(3)} s   ${msg.widths.toFixed(1)} widths`;
  photoBox.el.hidden = false;
  photoUntil = performance.now() + TUNING.photoShowSeconds * 1000;
  // Sent as the second crosses, so the newest tick is the second's; the winner's is the margin before it.
  if (last) planReplay(last.tick - Math.round(msg.seconds * TUNING.simHz * pace), last.tick);
};
/**
 * A regatta's photo (`snapSea`): taken as the winner is drawn crossing, against whichever boat is
 * then first of those still racing, and shown when that boat is home second within
 * photoSeaSeconds. `taken` is the tick it was taken at, -1 before, and `done` once it is decided.
 */
const seaPhoto = { taken: -1, first: -1, second: -1, done: false };
const judgeSeaPhoto = (to: TickMessage): void => {
  if (seaPhoto.done) return;
  if (to.podium.length === 0) {
    // Taken again each frame the leader is near the line, so the one kept is the last before it crosses.
    const [first, second] = to.leaders;
    if (first !== undefined && second !== undefined && stage.fromFinish(first) < TUNING.photoSeaNear && stage.snapSea(first, second)) {
      seaPhoto.taken = to.tick;
      seaPhoto.first = first;
      seaPhoto.second = second;
    }
    return;
  }
  if (seaPhoto.first !== to.podium[0]) {
    // Someone else won from out of the picture: the photo is taken at the line, late, against whoever is behind.
    const second = to.podium[1] ?? to.leaders[0] ?? -1;
    if (second < 0 || !stage.snapSea(to.podium[0], second)) {
      seaPhoto.done = true;
      return;
    }
    seaPhoto.taken = to.tick;
    seaPhoto.first = to.podium[0];
    seaPhoto.second = second;
  }
  if (to.podium.length < 2 || !to.podiumTicks) return;
  seaPhoto.done = true;
  // By the ticks they were home on: the drawn ticks jump after a stall, and taking the photo is one.
  const seconds = (to.podiumTicks[1] - to.podiumTicks[0]) / (TUNING.simHz * pace);
  if (to.podium[1] !== seaPhoto.second || !(alwaysPhoto || seconds < TUNING.photoSeaSeconds)) return;
  stage.showSeaPhoto(true);
  placePhoto();
  photoBox.caption.textContent = `PHOTO   ${called(seaPhoto.first)} beat ${called(seaPhoto.second)} by ${seconds.toFixed(2)} s`;
  photoBox.el.hidden = false;
  photoUntil = performance.now() + TUNING.photoShowSeconds * 1000;
  planReplay(to.podiumTicks[0], to.podiumTicks[1]);
};
/** The replay of a finish between the ticks the winner and the second were home on, once the photo is up. */
const planReplay = (winner: number, second: number): void => {
  const rate = TUNING.simHz * pace;
  replay.from = Math.round(winner - TUNING.replay.before * rate);
  replay.end = Math.round(second + TUNING.replay.after * rate);
  replay.at = -1;
  replay.startsAt = performance.now() + TUNING.replay.wait * 1000;
};
const endReplay = (): void => {
  if (replay.at >= 0 && photoUntil > 0) photoUntil = Math.max(photoUntil, performance.now() + TUNING.replay.wait * 2000);
  replay.at = -1;
  replay.from = -1;
  replaySign.set('', false);
};
const hidePhoto = (): void => {
  stage.setPhoto(null);
  stage.showSeaPhoto(false);
  photoBox.el.hidden = true;
  photoUntil = 0;
};

const onMessage = (event: MessageEvent<TickMessage | ReadyMessage | RoundMessage | SplitMessage | PhotoMessage | StandingsMessage>): void => {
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
    stage.finale = false;
    endReplay();
    board.el.hidden = true;
    hidePhoto();
    hideStandings();
  }
  if (msg.type === 'standings') showStandings(msg);
  if (msg.type === 'split') showSplit(msg);
  if (msg.type === 'photo' && closeFinish) showPhoto(msg);
  if (msg.type !== 'tick') return;
  const now = performance.now();
  // Late: the picture had caught the newest up, and was waiting for this one when it came.
  if (playing >= 0 && playing + (now - playedAt) / tickMs >= arrived) lateTicks++;
  recent.push(msg);
  if (recent.length > TUNING.play.most + 2) recent.shift();
  history.push(msg);
  // Kept while a replay is due or playing: the ticks it plays must still be here when it does.
  if (history.length > replayKeep() && replay.from < 0) history.shift();
  arrived++;
  last = msg;
  ticksSeen++;
  stepTimes.push(msg.stepMs);
  if (stepTimes.length > 600) stepTimes.shift();
};
/** How big the field is, for the title plate: a regatta's is boats. Working words: TODO(joel). */
const fieldOf = (n: number): string => {
  const one = scenario === 'regatta' || scenario === 'stream' ? 'boat' : 'marble';
  return n === 1 ? `1 ${one}` : `${n} ${one}s`;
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
  hideStandings();
  hidePodium();
  counted = 0;
  countdown.set(0);
  caller = new Caller(finishMark);
  Object.assign(seaPhoto, { taken: -1, first: -1, second: -1, done: false });
  history.length = 0;
  endReplay();
  stage.finale = false;
  line.clear();
  recent.length = 0;
  arrived = 0;
  playing = -1;
  board.el.hidden = true;
  hidePhoto();
  results.hidden = true;
  resultsFor = '';
  you.hidden = true;
  youDot.style.background = swatch(myLook);
  if (chat) stage.setYours(watch);
  // With a chat every marble holds the two cards, and how to play them is said as the race begins.
  title.show(course ? course.name : scenario, chat ? `${fieldOf(n)}   ${DEALT.map((card) => `!${card}`).join('   ')}` : fieldOf(n));
  worker = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = onMessage;
  const start: StartMessage = { type: 'start', scenario, course, count: n, seed: raceSeed, engine, cards, deal: chat ? [...DEALT] : null, wood, catchUp, shakeAll, pace, events, format, photo: alwaysPhoto, watch, sea, float: afloat, waves: params.get('waves') !== '0', swell, push: params.get('sailing') === 'push', geysers: params.get('geysers') !== '0', hold: scenario === 'regatta' ? TUNING.startHoldSeconds + (flyover ? TUNING.flyover.seconds : 0) : 0 };
  worker.postMessage(start);
};
/** Drop the race that was run, and everything on the page that was about it. */
const end = (): void => {
  worker?.terminate();
  worker = null;
  last = null;
  hideStandings();
  hidePodium();
  stripBox.el.hidden = true;
  title.hide();
  line.clear();
  countdown.set(0);
  board.el.hidden = true;
  hidePhoto();
  results.hidden = true;
  resultsFor = '';
  you.hidden = true;
};

// What the Stage sounds like (`src/sound.ts`).
const sound = new Sound(params);

const pct = (values: number[], p: number): number => {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};

// The signboard: an event is announced here before it does anything. The words are the working
// ids; what a viewer should read is TODO(joel).
const sign = signboard();
// Up while the picture is the replay of a finish. The word is a working label: TODO(joel).
const replaySign = signboard();
let signed = '';

// For a visitor from the front page: a way back, and once three are home, how their own marble
// did and a way to race again. The words are working labels (TODO(joel)).
const results = el('div', 'mw-panel mw-results');
results.hidden = true;
const back = menu ? linkButton('‹ Courses', home) : null;
// Where the visitor's own marble is, all race long. The words are working labels (TODO(joel)).
const you = el('div', 'mw-panel mw-yours');
const youDot = dot(swatch(myLook));
const youPlace = el('span');
// How the race is seen: by the race camera, unless they ask for their own marble, a high view or
// the camera in their own hand. What they asked last is kept. ?camera=auto|follow|high|free asks
// for a Stage that nobody is at, and is not kept. The words are working labels (TODO(joel)).
const askedView = (params.get('camera') === 'auto' ? 'race' : params.get('camera')) as View | null;
let view: View = askedView !== null && VIEWS.includes(askedView) ? askedView : loadView();
/** Whether the visitor has a marble still racing: only then can it be followed. */
let mine = false;
const choose = (to: View, keep = true): void => {
  if (to === 'follow' && !mine) return;
  // Asked for again, the free view goes back to the leaders from wherever it had been left.
  if (to === 'free' && view === 'free') stage.rejoin();
  view = to;
  // What a host asked for from the Deck is the channel's to remember, not this browser's.
  if (keep) saveView(to);
  views.set(to);
};
const views = viewRow({ race: 'Auto', follow: 'Follow', high: 'High', free: 'Free' }, choose);
views.set(view);
views.offer('follow', false);
// And by the keys 1 to 4, in the row's order, for a Stage with no row: not while something is being typed.
window.addEventListener('keydown', (event) => {
  const at = event.target as HTMLElement | null;
  if (at && (at.tagName === 'INPUT' || at.tagName === 'TEXTAREA' || at.isContentEditable)) return;
  const k = ['1', '2', '3', '4'].indexOf(event.key);
  if (k >= 0 && !event.ctrlKey && !event.metaKey && !event.altKey) choose(VIEWS[k]);
});
you.append(youDot, youPlace);
you.hidden = true;

// Where each thing stands. Down the left: the way back, the strip and the visitor's chip. The tower is down
// the side the address says, and the split board down the other. Across the top: the signboard.
// A visitor's result is in the bottom left corner, clear of the photo in the bottom right, or with
// a chat at the top, where the lobby's sign was: the chat box has that corner.
if (back) ui.left.append(back);
ui.left.append(stripBox.el);
if (yours >= 0 || chat) ui.left.append(you);
if (menu) ui.left.append(views.el);
if (towerSide !== 'off') ui[towerSide].append(towerBox.el);
ui[towerSide === 'left' ? 'right' : 'left'].append(board.el);
// The caller's line, under the signboard. The words are working labels: TODO(joel).
const line = callLine(TUNING.caller.lineSeconds, TUNING.caller.lineLeastSeconds);
ui.top.append(sign.el, replaySign.el, line.el, stand.el);
ui.corner.append(title.el);
// The count before a held start: the last three seconds, a pip each, and the gun.
// The race's moments as the caller hears them (`src/caller.ts`): a sound for each, and a line for some.
// At sea the finish is the last of the course's marks; elsewhere there is no final leg to call.
const finishMark = scenario === 'regatta' ? SEA_COURSES[sea].pieces.filter((p) => p.kind === 'buoy' || p.kind === 'gate' || p.kind === 'finish').length - 1 : -1;
let caller = new Caller(finishMark);
/** The line for a call, or nothing. A leader is named only where a marble is its own entrant. */
const callFor = (call: Call): string => {
  if (call.kind === 'lead') return format === null && scenario !== 'rush' ? `LEAD   ${called(call.who)}` : '';
  if (call.kind === 'final') return 'FINAL LEG';
  if (call.kind === 'whirl') return call.holding ? 'WHIRLPOOL' : 'WHIRLPOOL LETS GO';
  if (call.kind === 'aground') return call.boats === 1 ? 'AGROUND' : `${call.boats} AGROUND`;
  return '';
};
const countdown = countCard();
ui.top.append(countdown.el);
let counted = 0;
/** Whether fog was on the signboard last frame, so its horn sounds once as it is called. */
let fogged = false;
/** Whether the last frame drew a race (or the lobby), for the dip between them. */
let shownRace = false;
if (menu) (chat ? ui.top : ui.corner).append(results);
let resultsFor = '';
const showResults = (podium: number[], watched: TickMessage['watched']): void => {
  const key = `${podium.join(',')}|${watched?.home ? watched.place : ''}`;
  if (key === resultsFor) return;
  resultsFor = key;
  const again = new URL(location.href);
  // A named seed would run the same race over again.
  again.searchParams.delete('seed');
  results.replaceChildren(
    // The first three are on the podium, over the race. Here: how the visitor's own did, and the ways on.
    ...(watched ? [cell(swatch(myLook), watched.home ? `you  ${watched.place} of ${field}` : 'you  still racing', true)] : []),
    linkButton('Race again', again.href),
    linkButton('Pick another', home),
  );
  results.hidden = false;
};

let lastFrame = performance.now();
let hudAt = 0;
// The next frame: when the browser is ready to show one. Being timed, by a timer instead: a window
// that is not in view is given no frames at all, and a timer still comes round, about once a second.
const again = (): void => {
  if (stage.timed) setTimeout(() => frame(performance.now()), 50);
  else requestAnimationFrame(frame);
};
const frame = (now: number): void => {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  frameTimes.push(now - lastFrame);
  if (frameTimes.length > 240) frameTimes.shift();
  lastFrame = now;

  if (!board.el.hidden && now > boardUntil) board.el.hidden = true;
  // The photo stays up while its replay plays, and a little after.
  if (photoUntil > 0 && now > photoUntil && replay.from < 0) hidePhoto();
  // Between a race and the lobby the camera cuts from one place to another: the picture comes up
  // out of the page's colour there, so the cut reads as a change of scene and not a reload.
  if ((last !== null) !== shownRace) {
    shownRace = last !== null;
    if (chat) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TUNING.dipSeconds * 1000, easing: 'ease-out' });
  }
  if (last) {
    // Played on by as long as has gone by: a tick in a tick's time. It starts `behind` the newest.
    // Come up with the newest, it waits there, and is that much further behind from then on:
    // what it is behind by grows to whatever the ticks' lateness needs. More than `most` behind,
    // after a stall, it is put at `most`.
    playing = playing < 0 ? arrived - TUNING.play.behind : playing + (now - playedAt) / tickMs;
    playedAt = now;
    playing = Math.max(arrived - TUNING.play.most, Math.min(arrived, playing));
    // The two ticks it falls between, of those kept.
    const oldest = arrived - (recent.length - 1);
    const along = Math.max(0, playing - oldest);
    const k = Math.max(0, Math.min(recent.length - 2, Math.floor(along)));
    let from = recent[k];
    let to = recent[Math.min(recent.length - 1, k + 1)];
    let alpha = Math.max(0, Math.min(1, along - k));
    // The slowed replay of a close finish: the picture plays the kept ticks over again, slowly.
    if (replay.from >= 0 && replay.at < 0 && now >= replay.startsAt) {
      replay.at = Math.max(replay.from, history[0]?.tick ?? replay.from);
      replaySign.set('REPLAY', false);
      stage.cutNow();
    }
    if (replay.at >= 0) {
      replay.at += (dt * 1000 * TUNING.replay.speed) / tickMs;
      const first = history[0]?.tick ?? 0;
      const j = Math.floor(replay.at) - first;
      if (replay.at >= replay.end || j < 0 || j + 1 >= history.length) {
        endReplay();
        stage.cutNow();
      } else {
        from = history[j];
        to = history[j + 1];
        alpha = replay.at - Math.floor(replay.at);
      }
    }
    const replaying = replay.at >= 0;
    stage.setGates(last.gateOpen);
    stage.setMovers(from.movers, to.movers, alpha);
    // Afloat, the sea is drawn at the simulation's clock, and the boats as it lies them once it runs.
    stage.seaClock = to.seaTime !== undefined && from.seaTime !== undefined ? from.seaTime + (to.seaTime - from.seaTime) * alpha : null;
    stage.afloat = afloat && to.tick > 0;
    stage.home = to.podium;
    stage.setRafts(from.rafts, to.rafts, alpha, scenario === 'regatta' || scenario === 'stream' ? TUNING.boatHalf : TUNING.raftHalf, scenario === 'regatta' || scenario === 'stream', last.wind);
    stage.setWhirls(last.whirls);
    stage.setVents(last.vents ?? []);
    stage.setWind(last.wind, last.gusts);
    stage.setNextMark(last.nextMark);
    stage.setEffects(last.effects);
    stage.setWet(last.wet);
    const showing = last.event ? `${last.event.name}${last.event.running ? '' : ' ...'}` : '';
    if (!last.over) clockTicks = last.tick;
    stripBox.set({ course: course ? course.name : scenario, racing: field - last.finished, home: last.finished, seconds: clockTicks / (TUNING.simHz * pace), round: roundLabel });
    if (showing !== signed) {
      if (last.event && !signed.startsWith(last.event.name)) sound.chime();
      signed = showing;
      sign.set(showing, last.event !== null && !last.event.running);
    }
    const left = last.countdown && last.countdown > 0 ? Math.ceil(last.countdown) : 0;
    if (left !== counted) {
      if (left > 0 && left <= 3) sound.pip(left === 1);
      if (left === 0 && counted > 0) sound.gun();
      counted = left;
      countdown.set(left <= 3 ? left : 0);
    }
    stage.draw(from.positions, from.rotations, to.positions, to.rotations, alpha, replaying ? to.leaders : last.leaders, dt);
    if (scenario === 'regatta' && !replaying && closeFinish) judgeSeaPhoto(to);
    showPodium(last, now);
    // Three home is a result; fewer when there are fewer to come home.
    if (menu && last.podium.length >= Math.min(3, scenario === 'rush' ? field / TUNING.raftCrew : field)) showResults(last.podium, last.watched);
    // Their own marble can be followed while it races. Once it is home it is in the stands, and
    // the race is still on: back to the leaders.
    mine = last.watched !== null && !last.watched.home;
    views.offer('follow', mine);
    stage.setFollow(view === 'follow' && mine);
    stage.view = view === 'high' ? 'high' : view === 'free' ? 'free' : 'race';
    if (last.watched) {
      you.hidden = false;
      youPlace.textContent = `YOU  ${last.watched.place} of ${field}${last.watched.home ? '  home' : ''}`;
    }
    // Mean speed of the field, from the last two ticks.
    let moved = 0;
    for (let i = 0; i < field * 3; i += 3) moved += Math.hypot(to.positions[i] - from.positions[i], to.positions[i + 1] - from.positions[i + 1], to.positions[i + 2] - from.positions[i + 2]);
    const speed = (moved / field) * TUNING.simHz * pace;
    const atSea = scenario === 'regatta';
    // A gust is its x, its z and its strength: the wind is as strong as the gusts on the water.
    let gusts = 0;
    for (let g = 2; g < last.gusts.length; g += 3) gusts += Math.abs(last.gusts[g]) / (last.gusts.length / 3);
    stage.setSky(last.sky);
    stage.setKnocked(last.knocked);
    stage.setGeysered(last.geysered);
    stage.hullOf = last.hullOf ?? null;
    stage.setLanded(last.landed);
    // The weather's sounds: rain while the storm or the squall acts, the wind gone in the calm, and each strike and shot.
    const sky = last.sky;
    const calmed = sky?.calm && sky.calm[3] > 0;
    sound.frame(dt, { rolling: speed, wet: stage.water.wet / field, sea: atSea, fleet: field, wind: calmed ? 0 : Math.min(1, gusts + (sky?.storm && sky.storm[3] > 0 ? 0.6 : 0) + (sky?.rare.hurricane && sky.rare.hurricane[3] > 0 ? 0.8 : 0) + (sky?.squall && sky.squall[3] > 0 ? 0.6 : 0)), whirl: last.whirls.includes(1), rain: !!(sky?.storm && sky.storm[3] > 0) || !!(sky?.squall && sky.squall[3] > 0) });
    const weathered = stage.weatherHeard();
    if (weathered.strikes > 0) sound.thunder();
    if (weathered.fired > 0) sound.cannon();
    if (weathered.shots > 0) sound.splash(0.9);
    const creatures = stage.creaturesHeard();
    if (creatures) {
      if (creatures.kraken > 0) sound.krakenRise();
      if (creatures.krakenLet > 0) sound.krakenLet();
      if (creatures.spout > 0) sound.spout();
      if (creatures.breach > 0) sound.whaleCall();
      if (creatures.serpent > 0) sound.hiss();
      if (creatures.sirens > 0) sound.sirenSong();
      if (creatures.hurricane > 0) sound.howl();
    }
    if (last.event?.name === 'fog' && !last.event.running && !fogged) sound.foghorn();
    fogged = last.event?.name === 'fog';
    for (const call of caller.hear(last, clockTicks / (TUNING.simHz * pace))) {
      sound.play(call);
      if (call.kind === 'final' && closeFinish) stage.finale = true;
      const text = callFor(call);
      if (text) line.say(text, now);
    }
    line.frame(now);
    // Louder for a faster entry and for more marbles going in together.
    if (stage.water.splashes > 0) sound.splash(Math.min(1, stage.water.hardest / 8 + stage.water.splashes / 40));
  } else if (chat) {
    // No race on: the lobby is open, and the camera goes round the course.
    stage.idle(dt);
    sound.frame(dt, null);
  }
  session?.frame(last, standing);

  if (showHud && now - hudAt > 250 && last) {
    hudAt = now;
    const fps = 1000 / (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length);
    hud.textContent = [
      `${course ? `course ${course.name}` : scenario}  ${field} marbles  seed ${seed}  ${engine}${format ? `  format ${format}: ${roundLabel}` : ''}`,
      `sim step  p50 ${pct(stepTimes, 0.5).toFixed(2)}  p95 ${pct(stepTimes, 0.95).toFixed(2)}  max ${Math.max(...stepTimes).toFixed(2)} ms  (budget ${(tickMs / 2).toFixed(1)})`,
      `render ${fps.toFixed(0)} fps  worst frame ${Math.max(...frameTimes).toFixed(0)} ms  late ticks ${lateTicks}/${ticksSeen}`,
      `finished ${last.finished}  resets ${last.resets}  skipped ${last.skippers}  nudges ${last.nudges}  t ${(last.tick / (TUNING.simHz * pace)).toFixed(1)} s${cards ? `  cards played ${last.cardsFired}` : ''}`,
      `gpu ${stage.gpu.name}`,
      `audio ${sound.state}${sound.state === 'suspended' ? ' (click the page for sound)' : ''}`,
      ...(last.wind === null ? [] : [`wind going ${last.wind} degrees (0 is up the lake); resets are boats bearing away, nudges are tacks`]),
    ].join('\n');
  }
  const problems = [];
  if (stage.gpu.software) problems.push('Software rendering: turn on browser source hardware acceleration in OBS (Settings, Advanced).');
  if (stage.contextLost) problems.push('The graphics context was lost. Reload this source.');
  warn.hidden = problems.length === 0;
  warn.textContent = problems.join(' ');

  again();
};
if (chat) {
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
    arm: (marble, card) => {
      const said: ArmMessage = { type: 'arm', marble, card };
      worker?.postMessage(said);
    },
    view: (to) => choose(to, false),
    finish: (on) => {
      closeFinish = on;
      if (!on) stage.finale = false;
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
      audio: sound.state,
    }),
  });
} else {
  begin(count, seed, yours);
}
again();

// Debug hook, as in the studio's other web prototypes.
Object.assign(window, {
  game: {
    scenario,
    count,
    // Call a crowd event, as a vote or a host would: for trying one by hand.
    call: (name: EventName) => {
      const said: CallMessage = { type: 'call', name };
      worker?.postMessage(said);
    },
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
      split: board.el.hidden ? null : board.el.textContent,
      photo: photoBox.el.hidden ? null : photoBox.caption.textContent,
      replay: replay.at >= 0,
      gpu: stage.gpu,
      // Which showpiece's own shot is up, or null while the camera is with the race.
      shot: stage.shotName,
      // The view the picture is being taken by: race, follow, high or free (rule 44).
      view,
      // How often the race camera was asked whether it could see the leaders, how often it could, and how often it changed side.
      views: { ...stage.views, shots: { ...stage.views.shots } },
      // Where the race camera could not see them, as distance round the course, and each shot's own count (rule 35, rule 36).
      unseen: stage.unseen,
      // At sea, how many boats still racing were in the last picture, and how many clear of the tower.
      inView: { ...stage.inView },
      // What a frame costs to draw, in ms, over the last frames timed. Null unless ?drawtime=1.
      draw: stage.drawTimes.length > 0 ? { p50: pct(stage.drawTimes, 0.5), p95: pct(stage.drawTimes, 0.95), max: Math.max(...stage.drawTimes), frames: stage.drawTimes.length } : null,
      // The same by the graphics card's own clock, where the browser has one.
      card: stage.cardTimes.length > 0 ? { p50: pct(stage.cardTimes, 0.5), p95: pct(stage.cardTimes, 0.95), max: Math.max(...stage.cardTimes), frames: stage.cardTimes.length } : null,
      audio: sound.state,
      // How loud the Stage is as it leaves, in dB of full scale: its mean and its peak, now.
      sound: sound.level(),
      ui: dressed ? 'wood' : 'plain',
    }),
  },
});
