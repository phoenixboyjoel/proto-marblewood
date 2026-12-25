/// <reference lib="webworker" />
import { CardBots, EventBots } from '../core/bots.ts';
import type { CardName } from '../core/cards.ts';
import { buildCourseData, type CourseData } from '../core/course-data.ts';
import { EVENTS, type EventName } from '../core/events.ts';
import { SEA_EVENTS, WEATHER_EVENTS, type Sky } from '../core/weather.ts';
import { Endurance, Heats, Relay, type Format } from '../core/formats.ts';
import { RaftRun, turn } from '../core/rafts.ts';
import { Regatta, regattaLake } from '../core/regatta.ts';
import { SEA_COURSES, type SeaCourseName } from '../core/sea-courses.ts';
import { buildScenario, type ScenarioName } from '../core/scenarios.ts';
import { TUNING } from '../core/tuning.ts';
import { loadRapier, Race, type EngineName } from '../core/world.ts';

/**
 * The simulation runs here on its own 60 Hz clock, so a throttled or stalled renderer never
 * slows a race. The page only draws what this sends.
 */
export interface StartMessage {
  type: 'start';
  scenario: ScenarioName;
  /** A course from the editor, raced in place of the scenario's own track. */
  course: CourseData | null;
  count: number;
  seed: string;
  engine: EngineName;
  /** Bots deal every marble two cards and play them. */
  cards: boolean;
  /** Every marble is dealt these cards, to be played from outside (`arm`). Null for none, and nothing where bots play. */
  deal: CardName[] | null;
  /** Share of the field made of wood. */
  wood: number;
  /** How hard the back of the field is pushed (`catchUp` in a race's options). 0 for the usual, which is not at all. A race only, not a format. */
  catchUp: number;
  /** Shake every stopped marble, as it was before only the front of a jam was shaken. A race only, not a format. */
  shakeAll?: boolean;
  /**
   * How many of its own seconds the simulation runs in one of ours. Over 1 is the trial of a
   * heavier gravity: the same race, tick for tick, played that much faster. Default 1.
   */
  pace?: number;
  /** A stand-in crowd calls events. */
  events: boolean;
  /** Run a format in place of one race. */
  format: 'heats' | 'endurance' | 'relay' | null;
  /** Show the photo of the finish however wide the win, to look at it. */
  photo: boolean;
  /** In a regatta, the sea course it is sailed on (`SEA_COURSES`). The lake if none. */
  sea?: SeaCourseName;
  /**
   * Seconds the race is held at its start before the first step, for the Stage's count. The boats
   * wait on the line and nothing in the simulation runs, so a race held is the same race. The
   * tools never hold. Only a regatta has one.
   */
  hold?: number;
  /** In a regatta, boats afloat: free bodies on the waves (`float` in `RegattaOptions`). */
  float?: boolean;
  /** In a regatta, toys pushed by the wind rather than sailing by the polar (`sailing` in `RegattaOptions`). */
  push?: boolean;
  /** In a regatta, whether its course's geysers go off (`?geysers=0` leaves them quiet). */
  geysers?: boolean;
  /** Afloat, whether the waves lift and push the boats: off where the Stage draws flat water (`?waves=0`). */
  waves?: boolean;
  /** The waves this many times as high as the course's own: `?swell=`. */
  swell?: number;
  /** A marble to report the place of in every tick: the viewer's own. -1 for none. A race only, not a format. */
  watch: number;
}

/** Call a crowd event in the race being run, as a host may. Nothing in a format, a raft race or a regatta. */
export interface CallMessage {
  type: 'call';
  name: EventName;
}

/** Arm one of a marble's cards in the race being run, as its viewer asked. Nothing in a format, a raft race or a regatta. */
export interface ArmMessage {
  type: 'arm';
  marble: number;
  card: CardName;
}

/** Sent when a round begins: who each marble on the track now is. */
export interface RoundMessage {
  type: 'round';
  /** A working label. What a viewer reads is TODO(joel). */
  label: string;
  entrants: number[];
  /** How many entrants there are in the whole session. */
  total: number;
}

/** Sent as marbles go through a split line: the first few through, and how far behind the first each was. */
export interface SplitMessage {
  type: 'split';
  /** Which split, from 1, and how many the course has. */
  index: number;
  of: number;
  /** When the first marble went through, in seconds from the start. */
  seconds: number;
  /** The marble, the entrant it is, and its seconds behind the first. */
  through: { marble: number; entrant: number; gap: number }[];
}

/** Sent when a race is won by less than photoFinishSeconds: the field at the moment the winner crossed. */
export interface PhotoMessage {
  type: 'photo';
  positions: Float32Array;
  first: number;
  second: number;
  /** The winner's and the second marble's entrant numbers. */
  entrants: [number, number];
  seconds: number;
  /** How far back the second marble was as the winner crossed, in marble widths. */
  widths: number;
}

/** One marble on the tower. */
export interface StandingRow {
  marble: number;
  /** The entrant it is: itself in a race, and in a format whoever is racing as it this round. */
  entrant: number;
  /** From 1. */
  place: number;
  home: boolean;
  /** When it came home, in seconds from the start. 0 until it has. */
  seconds: number;
  /** How far it has still to go beyond what the leader has, in marble widths (in a regatta, in seconds at the leader's pace): behind the leader, and once the leader is home, from the line. */
  behind: number;
}

/**
 * Sent every towerEveryTicks of a race to a line, or of a regatta: how the field stands. A raft
 * race, an endurance round and a relay send none.
 */
export interface StandingsMessage {
  type: 'standings';
  /** Every marble, best first. */
  order: Uint16Array;
  /** The first towerRows, and after them the watched marble where it is not among them. */
  rows: StandingRow[];
  /** A regatta's rows say how far behind in seconds; a race's, in marble widths. */
  inSeconds?: boolean;
}

export interface ReadyMessage {
  type: 'ready';
  /** Which marbles are wood. */
  wood: boolean[];
}

export interface TickMessage {
  type: 'tick';
  tick: number;
  stepMs: number;
  positions: Float32Array;
  rotations: Float32Array;
  /** Leading marbles still racing, leader first. */
  leaders: number[];
  finished: number;
  resets: number;
  nudges: number;
  skippers: number;
  /** Whether each of the track's gates has lifted. */
  gateOpen: boolean[];
  /** xyz then xyzw for each of the track's moving pieces. */
  movers: Float32Array;
  /** EFFECT bits per marble: which card effects are on it now. */
  effects: Uint8Array;
  /** EFFECT bits per marble: the cards it has armed that have not fired yet. */
  armed: Uint8Array;
  /** How much of each marble is under water, 0 dry to 255 right under. All dry on a raft or a boat. */
  wet: Uint8Array;
  cardsFired: number;
  /** What is on the signboard, and whether it has started. */
  event: { name: EventName; running: boolean } | null;
  /** The crowd events that could be called now (`Race.canCall`), looked at every towerEveryTicks. None in a format, a raft race or a regatta. */
  callable: EventName[];
  /**
   * A reckoning of the seconds until the first marble is home, at the pace the leader has kept so
   * far: what a vote is given room by. 0 once one is home, and where there is no race to a line.
   */
  ahead: number;
  /** In a race to a line, how far round the course the first marble still racing is, 0 to 1. 0 elsewhere. */
  share: number;
  /** xyz then xyzw per raft, in a raft race, or per boat in a regatta; empty otherwise. */
  rafts: Float32Array;
  /** In a regatta, the way the wind is going, in degrees from +Z towards +X. */
  wind: number | null;
  /** In a regatta, each whirlpool: 0 calm, 1 holding boats, 2 let go. Empty otherwise. */
  whirls: number[];
  /** In a regatta, each geyser's state and how far through it (`Regatta.ventStates`): pairs. Absent otherwise. */
  vents?: number[];
  /** In a regatta with gusts, each patch's x, z (from the lake's origin) and strength. Empty otherwise. */
  gusts: number[];
  /** In a regatta, the mark the leader is sailing for (an index into the sea's marks), or -1. */
  nextMark: number;
  /** In a regatta, how many times a boat has run aground so far. */
  groundings?: number;
  /** Seconds until the start, while a race is held at it (`hold`); 0 once it is racing. */
  countdown?: number;
  /** In a regatta afloat, the waves' clock in seconds: the Stage draws its sea at it, so the waves drawn are those the boats ride. */
  seaTime?: number;
  /** In a regatta, the weather to draw (`Weather.sky`). */
  sky?: Sky;
  /** In a regatta, how far over each boat struck by lightning or capsized is drawn, 0 upright to 255 as far as a capsize. */
  knocked?: Uint8Array;
  /** In a regatta, how many times a geyser has thrown each boat this race: the Stage tosses a boat when its count goes up. */
  geysered?: Uint8Array;
  /** On a boat river, how many times each boat has come down on the water after a flight: the Stage splashes it as its count goes up. Its flight is the race's own, and drawn as it is. */
  landed?: Uint8Array;
  /** On a boat river, the boat each marble rides: the crews are dealt at random, so marble 5 is seldom aboard boat 5. */
  hullOf?: Uint16Array;
  /**
   * The first three home, best first: marbles in a race, rafts in a raft race, boats in a
   * regatta, and in a format the entrants standing first once the whole session is over.
   */
  podium: number[];
  /** In a regatta, the tick each of the podium's boats was home on. */
  podiumTicks?: number[];
  /** Where the watched marble stands, from 1, and whether it is home. Null when none is watched. */
  watched: { place: number; home: boolean } | null;
  /** Whether the race is over (`Race.over`, and `ended` of a raft race or a regatta), or the whole session in a format. */
  over: boolean;
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const TICK_MS = 1000 / TUNING.simHz;

/** Calls an event in the race this worker is running, once there is one. */
let call: ((name: EventName) => void) | null = null;
/** Arms a marble's card in it. */
let arm: ((marble: number, card: CardName) => void) | null = null;

ctx.onmessage = async (event: MessageEvent<StartMessage | CallMessage | ArmMessage>) => {
  const msg = event.data;
  if (msg.type === 'call') {
    call?.(msg.name);
    return;
  }
  if (msg.type === 'arm') {
    arm?.(msg.marble, msg.card);
    return;
  }
  if (msg.type !== 'start') return;
  const tickMs = TICK_MS / (msg.pace ?? 1);
  // Every time said to the page is in real seconds: a second of the simulation takes less than one at a pace over 1.
  const perSecond = TUNING.simHz * (msg.pace ?? 1);
  // How many at the front the camera goes with: a share of the field, within bounds.
  const front = Math.max(TUNING.leadersLeast, Math.min(TUNING.leadersMost, Math.round(msg.count * TUNING.leadersShare)));
  const R = await loadRapier(msg.engine);
  if (msg.scenario === 'rush' || msg.scenario === 'stream') {
    // A raft race: the rafts are simulated, and each marble is drawn on its seat. On the boat
    // track a boat is a raft with one aboard, the toy boat's hull, and stays afloat once home.
    const boats = msg.scenario === 'stream';
    const crew = boats ? 1 : TUNING.raftCrew;
    const sim = new RaftRun(R, buildScenario(msg.scenario), { count: Math.max(1, Math.floor(msg.count / crew)), seed: msg.seed, rush: true, ...(boats ? { half: TUNING.boatHalf, crew: 1, keepHome: true, bends: true, drag: TUNING.boatTrack.drag, whirl: false, geyser: msg.geysers !== false, cannons: true, kraken: true, spinDamping: TUNING.boatTrack.spin, putBack: true } : {}) });
    const marbles = sim.count * crew;
    const hullOf = new Uint16Array(marbles);
    sim.crews.forEach((on, r) => on.forEach((marble) => (hullOf[marble] = r)));
    const started: ReadyMessage = { type: 'ready', wood: new Array<boolean>(marbles).fill(false) };
    ctx.postMessage(started);
    let due = performance.now();
    const turnOver = (): void => {
      const now = performance.now();
      if (now - due > 250) due = now;
      let steps = 0;
      while (now >= due && steps < 3) {
        const t0 = performance.now();
        sim.step();
        const stepMs = performance.now() - t0;
        due += tickMs;
        steps++;
        const positions = new Float32Array(marbles * 3);
        const rotations = new Float32Array(marbles * 4);
        for (let r = 0; r < sim.count; r++) {
          const q = { x: sim.poses[r * 7 + 3], y: sim.poses[r * 7 + 4], z: sim.poses[r * 7 + 5], w: sim.poses[r * 7 + 6] };
          sim.crews[r].forEach((marble, k) => {
            const seat = turn(q, sim.seats[k]);
            positions.set([sim.poses[r * 7] + seat[0], sim.poses[r * 7 + 1] + seat[1], sim.poses[r * 7 + 2] + seat[2]], marble * 3);
            rotations.set([q.x, q.y, q.z, q.w], marble * 4);
          });
        }
        // The camera follows the crews of the two leading rafts still on the water; on the boat
        // track, the leaders as a race's camera has them.
        const afloat = [];
        for (let r = 0; r < sim.count; r++) if (sim.finishedTick[r] < 0) afloat.push(r);
        afloat.sort((a, b) => sim.remaining[a] - sim.remaining[b]);
        if (boats && sim.tick % TUNING.towerEveryTicks === 0) {
          // The tower, as a regatta's: the boats home in order, then the rest by how far they
          // have to go, behind by seconds at the pace the leader has kept.
          const standing = [...sim.finishOrder, ...afloat];
          const first = standing[0];
          const done = (b: number): number => sim.track.length - sim.remaining[b];
          const leaderTicks = sim.finishedTick[first] >= 0 ? sim.finishedTick[first] : sim.tick;
          const pace = leaderTicks > 0 ? done(first) / (leaderTicks / perSecond) : 0;
          const row = (boat: number, k: number): StandingRow => {
            const home = sim.finishedTick[boat] >= 0;
            // A boat is named by the marble aboard it: the crews are dealt at random, so boat 5
            // need not carry marble 5. Told by the boat's number, the tower, the podium and the
            // camera named and followed another boat than the one the names over the boats said.
            const marble = sim.crews[boat][0];
            return { marble, entrant: marble, place: k + 1, home, seconds: home ? sim.finishedTick[boat] / perSecond : 0, behind: home || pace <= 0 ? 0 : Math.max(0, (done(first) - done(boat)) / pace) };
          };
          const rows = standing.slice(0, TUNING.towerRows).map(row);
          const at = standing.findIndex((b) => sim.crews[b][0] === msg.watch);
          if (at >= TUNING.towerRows) rows.push(row(standing[at], at));
          const all = Uint16Array.from(standing, (b) => sim.crews[b][0]);
          const stands: StandingsMessage = { type: 'standings', order: all, rows, inSeconds: true };
          ctx.postMessage(stands, [all.buffer]);
        }
        const rafts = sim.poses.slice();
        const out: TickMessage = {
          type: 'tick',
          tick: sim.tick,
          stepMs,
          positions,
          rotations,
          leaders: boats ? afloat.slice(0, front).map((r) => sim.crews[r][0]) : afloat.slice(0, 2).flatMap((r) => sim.crews[r]).slice(0, 8),
          finished: sim.finishOrder.length * crew,
          resets: sim.spills,
          nudges: sim.portages,
          skippers: 0,
          gateOpen: [],
          movers: new Float32Array(0),
          effects: new Uint8Array(marbles),
          armed: new Uint8Array(marbles),
          wet: new Uint8Array(marbles),
          cardsFired: 0,
          event: null,
          callable: [],
          ahead: 0,
          share: 0,
          rafts,
          wind: null,
          whirls: sim.whirlState(),
          sky: sim.riverSky() ?? undefined,
          vents: sim.ventStates(),
          landed: sim.landed.slice(),
          geysered: sim.geysered.slice(),
          hullOf: boats ? hullOf : undefined,
          gusts: [],
          nextMark: -1,
          podium: boats ? sim.finishOrder.slice(0, 3).map((r) => sim.crews[r][0]) : sim.finishOrder.slice(0, 3),
          podiumTicks: sim.finishOrder.slice(0, 3).map((r) => sim.finishedTick[r]),
          watched: null,
          over: sim.ended(),
        };
        ctx.postMessage(out, [positions.buffer, rotations.buffer, rafts.buffer]);
      }
      setTimeout(turnOver, 1);
    };
    turnOver();
    return;
  }
  if (msg.scenario === 'regatta') {
    // A regatta: the boats are simulated, and each marble is drawn riding its own.
    const sea = SEA_COURSES[msg.sea ?? 'lake'];
    // The ticks the race waits at its start: each is sent as the race stands, and none is stepped.
    const hold = Math.round(((msg.hold ?? 0) * 1000) / tickMs);
    // Afloat, the waves run through the hold, and the boats start on them where the hold left them.
    const sim = new Regatta(R, regattaLake(sea), { count: msg.count, seed: msg.seed, sea, float: msg.float ?? false, waves: msg.waves !== false, swell: msg.swell, sailing: msg.push ? 'push' : 'tack', waveFrom: hold / TUNING.simHz, geysers: msg.geysers !== false });
    // The crowd's weather: called from outside (a vote, the meter, a host), or by a stand-in crowd.
    call = (name) => void sim.callEvent(name);
    const crowd = msg.events ? new EventBots(sim, msg.seed, WEATHER_EVENTS) : null;
    let callable: EventName[] = [];
    let ahead = 999;
    const started: ReadyMessage = { type: 'ready', wood: new Array<boolean>(msg.count).fill(false) };
    ctx.postMessage(started);
    const deck = TUNING.boatHalf[1] + TUNING.marbleRadius;
    let due = performance.now();
    let held = hold;
    const sail = (): void => {
      const now = performance.now();
      if (now - due > 250) due = now;
      let steps = 0;
      while (now >= due && steps < 3) {
        const t0 = performance.now();
        // Stepped: the tower is told only of a race that is moving.
        const stepped = held === 0;
        if (stepped) {
          crowd?.step();
          sim.step();
        } else held--;
        const stepMs = performance.now() - t0;
        due += tickMs;
        steps++;
        const positions = new Float32Array(msg.count * 3);
        const rotations = new Float32Array(msg.count * 4);
        const knocked = new Uint8Array(msg.count);
        const stall = TUNING.weather.strikeStallSeconds * TUNING.simHz;
        const [over, up] = TUNING.weather.knockSeconds;
        const flat = TUNING.weather.capsizeSeconds * TUNING.simHz;
        const [goes, rights] = TUNING.weather.capsizeTurn;
        // 255 is the furthest over a boat is drawn, a capsize's; a strike is drawn less far.
        const most = Math.max(TUNING.weather.knockRoll, TUNING.weather.capsizeRoll);
        for (let b = 0; b < msg.count; b++) {
          if (sim.floating) {
            // On the deck as the boat lies: up the boat's own mast, not the world's.
            const [qx, qy, qz, qw] = [sim.poses[b * 7 + 3], sim.poses[b * 7 + 4], sim.poses[b * 7 + 5], sim.poses[b * 7 + 6]];
            positions.set([sim.poses[b * 7] + deck * 2 * (qx * qy - qw * qz), sim.poses[b * 7 + 1] + deck * (1 - 2 * (qx * qx + qz * qz)), sim.poses[b * 7 + 2] + deck * 2 * (qy * qz + qw * qx)], b * 3);
          } else positions.set([sim.poses[b * 7], sim.poses[b * 7 + 1] + deck, sim.poses[b * 7 + 2]], b * 3);
          rotations.set(sim.poses.subarray(b * 7 + 3, b * 7 + 7), b * 4);
          // Afloat, a strike and a capsize lay the hull over in the water, and nothing is drawn on top.
          if (sim.floating) continue;
          // Struck: over on its side quickly, held there, and up again before it sails on.
          const left = sim.weather.struck[b];
          if (left > 0) knocked[b] = Math.round(((255 * TUNING.weather.knockRoll) / most) * Math.min(1, (stall - left) / (over * TUNING.simHz), left / (up * TUNING.simHz)));
          // Capsized: over until the sail lies on the water, held, and righted before it sails on.
          const flatLeft = sim.weather.over[b];
          if (flatLeft > 0) knocked[b] = Math.max(knocked[b], Math.round(((255 * TUNING.weather.capsizeRoll) / most) * Math.min(1, (flat - flatLeft) / (goes * TUNING.simHz), flatLeft / (rights * TUNING.simHz))));
        }
        if (stepped && sim.tick % TUNING.towerEveryTicks === 0) {
          callable = SEA_EVENTS.filter((name) => sim.canCall(name));
          // How long until the first is home, at the pace the leader has kept so far, as a race reckons it.
          const done = sim.made(sim.standings()[0]);
          ahead = sim.finishOrder.length > 0 ? 0 : done > 1 ? Math.min(999, ((sim.courseLength - done) / done) * (sim.tick / perSecond)) : 999;
          // The tower, as a race's: every boat by how far along the course it has come (rule 13's
          // honest measure), those home first. How far behind is said in seconds, at the pace the
          // leader has kept: in marble widths, a boat a second back read "+27" beside times in seconds.
          const standing = sim.shownStandings();
          const first = standing[0];
          const lead = sim.made(first);
          const leaderTicks = sim.finishedTick[first] >= 0 ? sim.finishedTick[first] : sim.tick;
          const pace = leaderTicks > 0 ? lead / (leaderTicks / perSecond) : 0;
          const row = (boat: number, k: number): StandingRow => {
            const home = sim.finishedTick[boat] >= 0;
            return { marble: boat, entrant: boat, place: k + 1, home, seconds: home ? sim.finishedTick[boat] / perSecond : 0, behind: home || pace <= 0 ? 0 : Math.max(0, (lead - sim.made(boat)) / pace) };
          };
          // Held, a boat shown behind another can be a little ahead of it: its gap is never shown less than the row above's.
          const rows = standing.slice(0, TUNING.towerRows).map(row);
          for (let k = 1; k < rows.length; k++) if (!rows[k].home) rows[k].behind = Math.max(rows[k].behind, rows[k - 1].home ? 0 : rows[k - 1].behind);
          const at = standing.indexOf(msg.watch);
          if (at >= TUNING.towerRows) rows.push(row(msg.watch, at));
          const all = Uint16Array.from(standing);
          const stands: StandingsMessage = { type: 'standings', order: all, rows, inSeconds: true };
          ctx.postMessage(stands, [all.buffer]);
        }
        const rafts = sim.poses.slice();
        const order = sim.standings().filter((b) => sim.finishedTick[b] < 0);
        const out: TickMessage = {
          type: 'tick',
          tick: sim.tick,
          stepMs,
          positions,
          rotations,
          // The camera holds as many of these as fit (`seaFit` in stage.ts): all of a small fleet.
          leaders: order.slice(0, sim.count <= TUNING.nameAllUpTo ? TUNING.nameAllUpTo : 8),
          finished: sim.finishOrder.length,
          resets: sim.escapes,
          nudges: sim.tacks,
          skippers: 0,
          gateOpen: [],
          movers: new Float32Array(0),
          effects: new Uint8Array(msg.count),
          armed: new Uint8Array(msg.count),
          wet: new Uint8Array(msg.count),
          cardsFired: 0,
          event: sim.event ? { name: sim.event.name, running: sim.tick >= sim.event.starts } : null,
          callable,
          ahead,
          share: 0,
          rafts,
          wind: Math.round((sim.wind * 180) / Math.PI),
          whirls: sim.whirls.map((w) => (w.let >= 0 ? 2 : w.formed >= 0 ? 1 : 0)),
          vents: sim.ventStates(),
          gusts: sim.gusts ? Array.from(sim.gusts.state) : [],
          nextMark: order.length > 0 ? sim.mark[order[0]] : -1,
          groundings: sim.groundings,
          countdown: (held * tickMs) / 1000,
          ...(sim.floating ? { seaTime: held > 0 ? (hold - held) / TUNING.simHz : sim.seaTime() } : {}),
          sky: sim.weather.sky(sim.tick),
          knocked,
          geysered: sim.geysered.slice(),
          podium: sim.finishOrder.slice(0, 3),
          podiumTicks: sim.finishOrder.slice(0, 3).map((boat) => sim.finishedTick[boat]),
          watched: null,
          over: sim.ended(),
        };
        ctx.postMessage(out, [positions.buffer, rotations.buffer, rafts.buffer]);
      }
      setTimeout(sail, 1);
    };
    sail();
    return;
  }
  const track = msg.course ? buildCourseData(msg.course) : buildScenario(msg.scenario);
  // A format runs its own races, one after another; without one there is the single race.
  const format: Format | null =
    msg.format === 'heats'
      ? new Heats(R, track, { entrants: msg.count * 2, heat: msg.count, seed: msg.seed })
      : msg.format === 'endurance'
        ? new Endurance(R, track, { count: msg.count, seed: msg.seed })
        : msg.format === 'relay'
          ? new Relay(R, track, { count: msg.count, seed: msg.seed })
          : null;
  const single = format ? null : new Race(R, track, { count: msg.count, seed: msg.seed, woodShare: msg.wood, ...(msg.catchUp > 0 ? { catchUp: msg.catchUp } : {}), ...(msg.shakeAll ? { shake: 'all' as const } : {}) });
  call = single ? (name) => void single.callEvent(name) : null;
  const bots = single && msg.cards ? new CardBots(single, msg.seed) : null;
  // Dealt to be played from outside: every marble the same cards.
  if (single && msg.deal && !bots) for (let i = 0; i < msg.count; i++) single.setLoadout(i, msg.deal);
  arm = single && !bots ? (marble, card) => void (Number.isInteger(marble) && marble >= 0 && marble < msg.count && single.arm(marble, card)) : null;
  const crowd = single && msg.events ? new EventBots(single, msg.seed) : null;
  const ready: ReadyMessage = { type: 'ready', wood: (format ? format.race : single!).materials.map((m) => m === 'wood') };
  ctx.postMessage(ready);
  const total = msg.format === 'heats' ? msg.count * 2 : msg.count;
  let shown = -1;
  // Splits and the photo belong to a race to a line. An endurance round and a relay are not one.
  const timed = msg.format !== 'endurance' && msg.format !== 'relay';
  let splitShown = '';
  let photoRound = -1;
  let callable: EventName[] = [];
  let ahead = 0;

  let next = performance.now();
  const loop = (): void => {
    const now = performance.now();
    // After a long stall, do not try to catch up; carry on from now.
    if (now - next > 250) next = now;
    let steps = 0;
    while (now >= next && steps < 3) {
      const t0 = performance.now();
      bots?.step();
      crowd?.step();
      if (format) format.step();
      else single!.step();
      const stepMs = performance.now() - t0;
      next += tickMs;
      steps++;
      const race = format ? format.race : single!;
      if (format && format.round !== shown) {
        shown = format.round;
        const round: RoundMessage = { type: 'round', label: format.label, entrants: format.entrants.slice(), total };
        ctx.postMessage(round);
      }
      if (timed) {
        const round = format ? format.round : 0;
        const who = (marble: number): number => (format ? format.entrants[marble] : marble);
        // The furthest split anyone has reached, and the first few through it so far.
        let k = race.splits.length - 1;
        while (k >= 0 && race.splitOrder[k].length === 0) k--;
        if (k >= 0) {
          const through = race.splitOrder[k].slice(0, TUNING.splitRows);
          const key = `${round}-${k}-${through.length}`;
          if (key !== splitShown) {
            splitShown = key;
            const ticks = race.splitTicks[k];
            const split: SplitMessage = {
              type: 'split',
              index: k + 1,
              of: race.splits.length,
              seconds: ticks[through[0]] / perSecond,
              through: through.map((marble) => ({ marble, entrant: who(marble), gap: (ticks[marble] - ticks[through[0]]) / perSecond })),
            };
            ctx.postMessage(split);
          }
        }
        if (photoRound !== round && race.finishOrder.length >= 2) {
          photoRound = round;
          const margin = race.margin();
          if (margin && race.photo && (msg.photo || margin.seconds < TUNING.photoFinishSeconds)) {
            const [first, second] = race.finishOrder;
            const photo: PhotoMessage = { type: 'photo', positions: race.photo.slice(), first, second, entrants: [who(first), who(second)], seconds: margin.seconds / (msg.pace ?? 1), widths: margin.widths };
            ctx.postMessage(photo);
          }
        }
      }
      if (timed && race.tick % TUNING.towerEveryTicks === 0) {
        const standing = race.standings();
        const lead = race.states[standing[0]].remaining;
        const row = (marble: number, k: number): StandingRow => {
          const state = race.states[marble];
          const home = state.finishedTick >= 0;
          return { marble, entrant: format ? format.entrants[marble] : marble, place: k + 1, home, seconds: home ? race.crossed[marble] / perSecond : 0, behind: (state.remaining - lead) / (TUNING.marbleRadius * 2) };
        };
        const rows = standing.slice(0, TUNING.towerRows).map(row);
        // The watched marble is one of a single race's: a format's entrants change marbles from round to round.
        const at = format ? -1 : standing.indexOf(msg.watch);
        if (at >= TUNING.towerRows) rows.push(row(msg.watch, at));
        const order = Uint16Array.from(standing);
        const stands: StandingsMessage = { type: 'standings', order, rows };
        ctx.postMessage(stands, [order.buffer]);
      }
      const positions = race.positions.slice();
      const rotations = race.rotations.slice();
      const movers = race.moverPoses.slice();
      const effects = race.effects.slice();
      const armed = race.armedBits.slice();
      const wet = race.wet.slice();
      const order = format ? null : race.standings();
      const leaders = order ? order.filter((i) => race.states[i].finishedTick < 0).slice(0, front) : format!.leaders();
      const watching = order !== null && msg.watch >= 0 && msg.watch < msg.count;
      if (single && order && race.tick % TUNING.towerEveryTicks === 0) {
        callable = EVENTS.filter((name) => single.canCall(name));
        const lead = race.states[order[0]].remaining;
        const done = track.length - lead;
        // Too early to say is a long way off, not no time at all.
        ahead = race.finishOrder.length > 0 ? 0 : done > 1 ? Math.min(999, (lead / done) * (race.tick / perSecond)) : 999;
      }
      const out: TickMessage = {
        type: 'tick',
        tick: race.tick,
        stepMs,
        positions,
        rotations,
        leaders,
        finished: race.finishOrder.length,
        resets: race.states.reduce((n, s) => n + s.resets, 0),
        nudges: race.nudgeCount,
        skippers: race.states.reduce((n, s) => n + (s.skips > 0 ? 1 : 0), 0),
        gateOpen: race.gateOpen.slice(),
        movers,
        effects,
        armed,
        wet,
        cardsFired: race.fired.length,
        event: race.event ? { name: race.event.name, running: race.tick >= race.event.starts } : null,
        callable,
        ahead,
        share: order && leaders.length > 0 ? Math.max(0, Math.min(1, 1 - race.states[leaders[0]].remaining / track.length)) : 0,
        rafts: new Float32Array(0),
        wind: null,
        whirls: [],
        gusts: [],
        nextMark: -1,
        podium: format ? (format.over ? format.podium() : []) : race.finishOrder.slice(0, 3),
        watched: watching ? { place: order.indexOf(msg.watch) + 1, home: race.states[msg.watch].finishedTick >= 0 } : null,
        over: format ? format.over : race.over(),
      };
      ctx.postMessage(out, [positions.buffer, rotations.buffer, movers.buffer, effects.buffer, armed.buffer, wet.buffer]);
    }
    setTimeout(loop, 1);
  };
  loop();
};
