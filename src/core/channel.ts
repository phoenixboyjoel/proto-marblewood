import type { ChatLine } from './chat.ts';
import { Lobby, type Entrant, type LobbySnapshot } from './lobby.ts';
import type { DeckMessage, Phase, StageReport, StageState, ToStage } from './room.ts';
import { TUNING } from './tuning.ts';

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
  /** The Stage's last word on its race. Not written down: a Stage says it again every second. */
  private report: StageReport | null = null;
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
    return { lobby: this.lobby.snapshot(), phase: this.phase, auto: this.auto, closes: this.closes, restUntil: this.restUntil, round: this.round, roster: this.roster, lobbySeconds: this.lobbySeconds };
  }

  static restore(from: ChannelSnapshot): Channel {
    const channel = new Channel({ cap: from.lobby.cap, lobbySeconds: from.lobbySeconds, auto: from.auto });
    channel.lobby = Lobby.restore(from.lobby);
    channel.phase = from.phase;
    channel.closes = from.closes;
    channel.restUntil = from.restUntil;
    channel.round = from.round;
    channel.roster = from.roster;
    return channel;
  }

  /** When `tick` next has something to do, or null for never as things stand. */
  due(): number | null {
    if (this.phase === 'lobby') return this.closes;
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
    }
    return [this.lobbyAsItStands(now)];
  }

  private start(): ToStage[] {
    this.dirty = true;
    this.roster = this.lobby.close().slice();
    this.round++;
    this.closes = null;
    this.phase = 'race';
    return [{ type: 'run', round: this.round, roster: this.roster }];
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
    return [{ type: 'idle' }];
  }

  /** The clock has come round to `due`. */
  tick(now: number): ToStage[] {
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
    for (const said of lines.slice(0, TUNING.chatBatch)) {
      if (typeof said?.user !== 'string' || typeof said.name !== 'string' || typeof said.text !== 'string') continue;
      // A login is lower case letters, digits and underscores, whoever sent this.
      const user = said.user
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '')
        .slice(0, 25);
      const event = this.lobby.line({ user, name: said.name.slice(0, 40), text: said.text.slice(0, TUNING.chatLineLength) });
      if (!event) continue;
      if (event.type === 'ping') {
        out.push({ type: 'point', marble: event.index });
        continue;
      }
      this.dirty = true;
      if (event.type === 'joined') joined.push(event.entrant);
      if (event.type === 'look' && event.index >= 0) out.push({ type: 'look', user: event.user, look: event.look });
    }
    if (joined.length > 0) out.unshift({ type: 'joined', entrants: joined, left: this.left(now), waiting: this.lobby.waiting.length });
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
    if (msg.type === 'open' && this.phase !== 'race') return this.open(now, typeof msg.seconds === 'number' ? Math.max(1, Math.min(3600, msg.seconds)) : null);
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
    if (msg.type === 'event' && this.phase === 'race') return [{ type: 'event', name: msg.name }];
    if (msg.type === 'course' && this.phase !== 'race' && typeof msg.query === 'string') return [{ type: 'course', query: msg.query.slice(0, 200) }];
    return [];
  }

  /**
   * A Stage has arrived, or come back. It is told where things are. One that arrives in the
   * middle of a race has no race: the same marbles are run again from the start, and a result
   * it never showed is let go.
   */
  stageArrived(now: number): ToStage[] {
    this.report = null;
    if (this.phase === 'lobby') return [this.lobbyAsItStands(now)];
    if (this.phase === 'race') return [{ type: 'run', round: this.round, roster: this.roster }];
    if (this.phase === 'result') return this.auto ? this.open(now, this.lobbySeconds) : this.wait();
    return [{ type: 'idle' }];
  }

  /** The Stage is gone. What it last said about itself is no longer so. */
  stageLeft(): void {
    this.report = null;
  }

  /** The Stage's word on its race. */
  stageReport(report: StageReport, now: number): ToStage[] {
    this.report = report;
    if (Number.isFinite(report.cap) && report.cap >= 1 && report.cap !== this.lobby.cap) {
      this.lobby.cap = Math.min(1000, Math.floor(report.cap));
      this.dirty = true;
    }
    if (this.phase === 'race' && report.over === true && report.round === this.round) {
      this.phase = 'result';
      this.restUntil = now + TUNING.lobbyRestSeconds * 1000;
      this.dirty = true;
    }
    return [];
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
      health: this.report?.health ?? NO_HEALTH,
    };
  }
}
