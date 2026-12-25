import { parse, type ChatLine } from './chat.ts';
import { EVENTS, PASSING, RARE, type EventName } from './events.ts';
import { Lobby, type Entrant, type LobbySnapshot } from './lobby.ts';
import { PRNG } from './rng.ts';
import { STAGE_VIEWS, type DeckMessage, type Phase, type StageReport, type StageState, type StageView, type ToStage } from './room.ts';
import { TUNING } from './tuning.ts';
import { Hype, Vote } from './vote.ts';

/**
 * A channel: its lobby, and where it is in the round of lobby, race and result. It is told what
 * was said in chat, what a Deck asked for and what a Stage reports, and it answers with what the
 * Stage is to do. It draws nothing and simulates nothing, and it does not know what carries its
 * messages.
 *
 * So it runs where there is something to run it: in the room on the server
 * (edge/src/room.ts), which is where a real chat can reach it, or in a Stage's own page when
 * there is no server. It keeps no clock of its own: whoever holds it calls `tick` at the time
 * `due` gives. It can be written down and read back, which is how it outlives the room going to
 * sleep.
 *
 * In a race it also holds the crowd's part (vote.ts): a vote between the events the Stage says it
 * could run, and the hype meter. Those are not written down.
 *
 * Times are milliseconds as Date.now() gives them, on the clock of whoever holds it.
 */
export interface ChannelSnapshot {
  lobby: LobbySnapshot;
  phase: Phase;
  auto: boolean;
  closes: number | null;
  restUntil: number;
  round: number;
  roster: Entrant[];
  lobbySeconds: number;
  /** How the host asked for the Stage's picture to be taken, if they have. Not in a channel written down before there were views. */
  view?: StageView | null;
  /** Whether the host turned the close finish on, if they have said. Not in a channel written down before there was a choice. */
  finish?: boolean | null;
}

const NO_HEALTH: StageState['health'] = { fps: 0, stepP95: 0, lateTicks: 0, ticks: 0, gpu: '', software: false, contextLost: false, audio: '' };

export class Channel {
  lobby: Lobby;
  phase: Phase = 'idle';
  /** Whether a new lobby opens by itself once a result has stood a while. */
  auto: boolean;
  /** When the open lobby closes; null while it is open until the host starts the race, or not open. */
  private closes: number | null = null;
  private restUntil = 0;
  private round = 0;
  /** Who each marble is in the race being run. */
  private roster: Entrant[] = [];
  private lobbySeconds: number;
  /**
   * How the host last asked for the Stage's picture to be taken, or null if they never have. A
   * Stage that arrives is told it; one never told keeps what its own address and keys say.
   */
  private view: StageView | null = null;
  /** Whether the host turned the close finish on, or null if they never said: kept and told to a Stage that arrives, as the view is. */
  private finish: boolean | null = null;
  /** The Stage's last word on its race. Not written down: a Stage says it again every second. */
  private report: StageReport | null = null;
  /** The vote that is open in the race being run, how many the race has had, and its hype meter. Not written down (vote.ts). */
  private vote: Vote | null = null;
  private votes = 0;
  private hype: Hype | null = null;
  /** When the channel last had the Stage call an event. */
  private calledAt = -Infinity;
  /** The cards already played in the race being run, as `marble:card`: the Stage is told of each once. Not written down. */
  private readonly played = new Set<string>();
  /** Set when anything that is written down has changed. Whoever holds the channel clears it once it is written. */
  dirty = false;

  constructor(options: { cap: number; lobbySeconds: number; auto: boolean }) {
    this.lobby = new Lobby(options.cap);
    // Not open until it is opened: whoever asks to play meanwhile is for the first race.
    this.lobby.racing = true;
    this.lobbySeconds = options.lobbySeconds;
    this.auto = options.auto;
  }

  snapshot(): ChannelSnapshot {
    return { lobby: this.lobby.snapshot(), phase: this.phase, auto: this.auto, closes: this.closes, restUntil: this.restUntil, round: this.round, roster: this.roster, lobbySeconds: this.lobbySeconds, view: this.view, finish: this.finish };
  }

  static restore(from: ChannelSnapshot): Channel {
    const channel = new Channel({ cap: from.lobby.cap, lobbySeconds: from.lobbySeconds, auto: from.auto });
    channel.lobby = Lobby.restore(from.lobby);
    channel.phase = from.phase;
    channel.closes = from.closes;
    channel.restUntil = from.restUntil;
    channel.round = from.round;
    channel.roster = from.roster;
    channel.view = from.view !== undefined && from.view !== null && STAGE_VIEWS.includes(from.view) ? from.view : null;
    channel.finish = typeof from.finish === 'boolean' ? from.finish : null;
    return channel;
  }

  /** When `tick` next has something to do, or null for never as things stand. */
  due(): number | null {
    if (this.phase === 'lobby') return this.closes;
    if (this.phase === 'race' && this.vote) return this.vote.closes;
    if (this.phase === 'result' && this.auto) return this.restUntil;
    return null;
  }

  private left(now: number): number | null {
    return this.closes === null ? null : Math.max(0, (this.closes - now) / 1000);
  }

  private lobbyAsItStands(now: number): ToStage {
    return { type: 'lobby', left: this.left(now), entrants: this.lobby.entrants.slice(), waiting: this.lobby.waiting.length };
  }

  private open(now: number, seconds: number | null): ToStage[] {
    this.dirty = true;
    this.closes = seconds === null ? null : now + seconds * 1000;
    // Already open: only how long for changes, and nobody loses their place.
    if (this.phase !== 'lobby') {
      this.lobby.open();
      this.roster = [];
      this.phase = 'lobby';
      this.vote = null;
      this.hype = null;
    }
    return [this.lobbyAsItStands(now)];
  }

  private start(): ToStage[] {
    this.dirty = true;
    this.roster = this.lobby.close().slice();
    this.round++;
    this.closes = null;
    this.phase = 'race';
    return this.run();
  }

  /** Race the roster, from the start: with no vote open and an empty meter. */
  private run(): ToStage[] {
    this.vote = null;
    this.votes = 0;
    this.calledAt = -Infinity;
    this.played.clear();
    this.hype = new Hype(this.roster.length);
    return [
      { type: 'run', round: this.round, roster: this.roster },
      { type: 'hype', ...this.hype.shown() },
    ];
  }

  /**
   * The meter of the race being run. A channel read back in the middle of a race has none, since
   * none is written down: it starts again, empty, and the race has its votes for what is left of it.
   */
  private meter(): Hype {
    this.hype ??= new Hype(this.roster.length);
    return this.hype;
  }

  /**
   * The crowd events the Stage last said it could run, in the race being run. None for a moment
   * after the channel has had one called: the Stage's word is up to a second old and it hears the
   * call later still, so a report made before it heard says things can be called that cannot.
   */
  private callable(now: number): EventName[] {
    if (now - this.calledAt < TUNING.eventHeardSeconds * 1000) return [];
    return this.phase === 'race' && this.report !== null && this.report.round === this.round && !this.report.over ? this.report.callable : [];
  }

  /** What a vote may offer: what can be called now and will still be there to call when the vote closes, and nothing rare. */
  private votable(now: number): EventName[] {
    return this.callable(now).filter((name) => !PASSING.includes(name) && !RARE.includes(name));
  }

  /** Luck for one thing in this race: the same room on the same race draws the same. */
  private luck(what: string): PRNG {
    return new PRNG(`crowd-${this.round}-${this.votes}-${what}`);
  }

  /** Have the Stage call an event. Nothing more can be called until the Stage has had time to hear it and say so. */
  private call(name: EventName, now: number): ToStage {
    this.calledAt = now;
    return { type: 'event', name };
  }

  /**
   * Open a vote between up to voteChoices of the events the Stage could run. By itself only once
   * the race is under way and the Stage reckons the first marble further from home than a vote
   * and its event's announcement take; a host who asks is not held to that.
   */
  private openVote(now: number, asked: boolean): ToStage[] {
    const can = this.votable(now);
    if (this.vote || can.length < 2 || !this.report) return [];
    const room = TUNING.voteSeconds + TUNING.voteLateSeconds + TUNING.eventAnnounceSeconds;
    if (!asked && (this.report.raceSeconds < TUNING.voteFirstSeconds || this.report.ahead < room)) return [];
    this.votes++;
    const luck = this.luck('choices');
    const from = can.slice();
    const choices: EventName[] = [];
    while (choices.length < TUNING.voteChoices && from.length > 0) choices.push(from.splice(Math.floor(luck.next() * from.length) % from.length, 1)[0]);
    this.vote = new Vote(choices, now);
    return [{ type: 'vote', ...this.vote.shown(now) }];
  }

  /**
   * The crowd's part of a race, looked at whenever the Stage reports and when a vote is due to
   * close: close the vote and call what it chose, or have a full meter call its event, or open a
   * vote. One thing at a time, as the signboard has it.
   */
  private crowd(now: number): ToStage[] {
    if (this.phase !== 'race') return [];
    const hype = this.meter();
    const can = this.callable(now);
    if (this.vote) {
      if (now < this.vote.closes) return [];
      const vote = this.vote;
      this.vote = null;
      const luck = this.luck('level');
      // The most voted that can still be run: a host may have called something meanwhile.
      const winner = vote.ranked(() => luck.next()).find((name) => can.includes(name)) ?? null;
      const out: ToStage[] = [{ type: 'voted', winner, counts: vote.counts() }];
      if (winner) out.push(this.call(winner, now));
      return out;
    }
    if (hype.full && !hype.fired) {
      if (can.length === 0) return [];
      hype.fired = true;
      const luck = this.luck('hype');
      // A full meter calls a rare set piece when the Stage says one can be called: that is what keeps them rare.
      const rare = can.filter((name) => RARE.includes(name));
      const from = rare.length > 0 ? rare : can;
      return [{ type: 'hype', ...hype.shown() }, this.call(from[Math.floor(luck.next() * from.length) % from.length], now)];
    }
    return this.openVote(now, false);
  }

  /** No lobby and no race. Whoever raced has to ask again; whoever was only waiting, in a lobby or behind a race, still is. */
  private wait(): ToStage[] {
    this.dirty = true;
    if (this.phase !== 'lobby') this.lobby.entrants.length = 0;
    this.lobby.waiting.unshift(...this.lobby.entrants.splice(0));
    this.lobby.racing = true;
    this.roster = [];
    this.closes = null;
    this.phase = 'idle';
    this.vote = null;
    this.hype = null;
    return [{ type: 'idle' }];
  }

  /** The clock has come round to `due`. */
  tick(now: number): ToStage[] {
    if (this.phase === 'race') return this.crowd(now);
    if (this.phase === 'lobby' && this.closes !== null && now >= this.closes) {
      if (this.lobby.entrants.length > 0) return this.start();
      // Nobody to race: wait for somebody.
      this.closes = now + 5000;
      this.dirty = true;
      return [this.lobbyAsItStands(now)];
    }
    if (this.phase === 'result' && this.auto && now >= this.restUntil) return this.open(now, this.lobbySeconds);
    return [];
  }

  /** What was said in chat. Whatever is not a command is dropped here and kept nowhere. */
  chat(lines: readonly ChatLine[], now: number): ToStage[] {
    const out: ToStage[] = [];
    const joined: Entrant[] = [];
    let voted = false;
    let hyped = false;
    for (const said of lines.slice(0, TUNING.chatBatch)) {
      if (typeof said?.user !== 'string' || typeof said.name !== 'string' || typeof said.text !== 'string') continue;
      // A login is lower case letters, digits and underscores, whoever sent this.
      const user = said.user
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '')
        .slice(0, 25);
      const text = said.text.slice(0, TUNING.chatLineLength);
      // A vote and a cheer are anybody's who is in the chat, racing or not, while a race is on.
      const crowd = this.phase === 'race' && user && !this.lobby.isOut(user) ? parse(text) : null;
      if (crowd?.command === 'vote') {
        if (this.vote && now < this.vote.closes && this.vote.cast(user, crowd.choice)) {
          voted = true;
          if (this.meter().add(user)) hyped = true;
        }
        continue;
      }
      if (crowd?.command === 'cheer') {
        if (this.meter().add(user)) hyped = true;
        continue;
      }
      const event = this.lobby.line({ user, name: said.name.slice(0, 40), text });
      if (!event) continue;
      if (event.type === 'ping') {
        out.push({ type: 'point', marble: event.index });
        if (this.phase === 'race' && this.meter().add(user)) hyped = true;
        continue;
      }
      if (event.type === 'card') {
        // A card is played in a race, once. Said again, or outside one, it is nothing.
        const key = `${event.index}:${event.card}`;
        if (this.phase !== 'race' || this.played.has(key)) continue;
        this.played.add(key);
        out.push({ type: 'card', marble: event.index, card: event.card });
        if (this.meter().add(user)) hyped = true;
        continue;
      }
      this.dirty = true;
      if (event.type === 'joined') joined.push(event.entrant);
      if (event.type === 'look' && event.index >= 0) out.push({ type: 'look', user: event.user, look: event.look });
    }
    if (joined.length > 0) out.unshift({ type: 'joined', entrants: joined, left: this.left(now), waiting: this.lobby.waiting.length });
    // One word on the vote and one on the meter for the lot, however many lines moved them.
    if (voted && this.vote) out.push({ type: 'vote', ...this.vote.shown(now) });
    if (hyped && this.hype) out.push({ type: 'hype', ...this.hype.shown() });
    return out;
  }

  /**
   * The chat has changed hands, from a stand-in to a real one or back. Whoever asked to play in
   * the old one is let go: they are not in the new one's chat. A race being run is left to finish.
   */
  newChat(now: number): ToStage[] {
    this.dirty = true;
    this.lobby.waiting.length = 0;
    if (this.phase !== 'lobby') return [];
    this.lobby.entrants.length = 0;
    return [this.lobbyAsItStands(now)];
  }

  /** What a Deck asked for. */
  deck(msg: DeckMessage, now: number): ToStage[] {
    if (msg.type === 'open' && this.phase !== 'race') {
      const seconds = typeof msg.seconds === 'number' ? Math.max(1, Math.min(3600, msg.seconds)) : null;
      // The length a host chose is the length of the lobbies that open by themselves after it. One
      // open until the host starts it is not: a lobby nobody is to start has to have a clock.
      if (seconds !== null) this.lobbySeconds = seconds;
      return this.open(now, seconds);
    }
    if (msg.type === 'start' && this.phase === 'lobby' && this.lobby.entrants.length > 0) return this.start();
    if (msg.type === 'end' && this.phase !== 'idle') return this.wait();
    if (msg.type === 'auto') {
      this.auto = msg.on === true;
      this.dirty = true;
    }
    if (msg.type === 'kick' && typeof msg.user === 'string') {
      this.dirty = true;
      const marble = this.roster.findIndex((e) => e.user === msg.user);
      this.lobby.kick(msg.user);
      if (this.phase === 'lobby') return [{ type: 'gone', user: msg.user }];
      // A marble already racing races on, with no name on it.
      if (marble >= 0) return [{ type: 'named', marble, name: '' }];
    }
    if (msg.type === 'point' && (this.phase === 'race' || this.phase === 'result')) {
      const marble = this.roster.findIndex((e) => e.user === msg.user);
      if (marble >= 0) return [{ type: 'point', marble }];
    }
    if (msg.type === 'event' && this.phase === 'race') return [this.call(msg.name, now)];
    if (msg.type === 'ballot' && this.phase === 'race') return this.openVote(now, true);
    if (msg.type === 'course' && this.phase !== 'race' && typeof msg.query === 'string') return [{ type: 'course', query: msg.query.slice(0, 200) }];
    if (msg.type === 'view' && STAGE_VIEWS.includes(msg.view)) {
      this.view = msg.view;
      this.dirty = true;
      return [{ type: 'view', view: msg.view }];
    }
    if (msg.type === 'finish' && typeof msg.on === 'boolean') {
      this.finish = msg.on;
      this.dirty = true;
      return [{ type: 'finish', on: msg.on }];
    }
    return [];
  }

  /**
   * A Stage has arrived, or come back. It is told where things are. One that arrives in the
   * middle of a race has no race: the same marbles are run again from the start, and a result
   * it never showed is let go.
   */
  stageArrived(now: number): ToStage[] {
    this.report = null;
    // And how its picture is to be taken, if the host has said.
    const view: ToStage[] = [...(this.view === null ? [] : [{ type: 'view', view: this.view } as const]), ...(this.finish === null ? [] : [{ type: 'finish', on: this.finish } as const])];
    if (this.phase === 'lobby') return [this.lobbyAsItStands(now), ...view];
    if (this.phase === 'race') return [...this.run(), ...view];
    if (this.phase === 'result') return [...(this.auto ? this.open(now, this.lobbySeconds) : this.wait()), ...view];
    return [{ type: 'idle' }, ...view];
  }

  /** The Stage is gone. What it last said about itself is no longer so. */
  stageLeft(): void {
    this.report = null;
  }

  /** The Stage's word on its race. */
  stageReport(report: StageReport, now: number): ToStage[] {
    // A Stage older than votes says neither of these, and one that is not ours could say anything.
    const callable = Array.isArray(report.callable) ? EVENTS.filter((name) => report.callable.includes(name)) : [];
    this.report = { ...report, callable, ahead: Number.isFinite(report.ahead) ? report.ahead : 0 };
    if (Number.isFinite(report.cap) && report.cap >= 1 && report.cap !== this.lobby.cap) {
      this.lobby.cap = Math.min(1000, Math.floor(report.cap));
      this.dirty = true;
    }
    if (this.phase === 'race' && report.over === true && report.round === this.round) {
      this.phase = 'result';
      this.restUntil = now + TUNING.lobbyRestSeconds * 1000;
      this.dirty = true;
      // A vote still open has nothing left to choose for.
      this.vote = null;
    }
    return this.crowd(now);
  }

  /** Everything a host is shown. */
  state(now: number): StageState {
    const racing = this.phase === 'race' || this.phase === 'result';
    const about = racing && this.report?.round === this.round ? this.report : null;
    return {
      type: 'state',
      stage: this.report !== null,
      // The channel does not know who sends it chat. Whoever holds it and does, says so.
      chat: 'stand-in',
      twitch: null,
      hearing: false,
      refused: '',
      phase: this.phase,
      course: this.report?.course ?? '',
      cap: this.lobby.cap,
      auto: this.auto,
      left: this.phase === 'lobby' ? this.left(now) : null,
      entrants: (racing ? this.roster : this.lobby.entrants).map((e) => ({ user: e.user, name: e.name, colours: e.look.colours })),
      waiting: this.lobby.waiting.length,
      raceSeconds: about?.raceSeconds ?? 0,
      home: about?.home ?? 0,
      podium: (about?.podium ?? []).map((marble) => this.roster[marble]?.name || `no. ${marble + 1}`),
      vote: this.phase === 'race' && this.vote ? this.vote.shown(now) : null,
      canVote: !this.vote && this.votable(now).length >= 2,
      can: this.callable(now),
      hype: racing && this.hype ? this.hype.shown() : null,
      view: this.view,
      finish: this.finish,
      health: this.report?.health ?? NO_HEALTH,
    };
  }
}
