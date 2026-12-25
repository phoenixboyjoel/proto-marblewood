import { DEALT, EFFECT, type CardName } from './core/cards.ts';
import { Channel } from './core/channel.ts';
import type { ChatLine } from './core/chat.ts';
import { FakeChat } from './core/chatters.ts';
import type { EventName } from './core/events.ts';
import type { Entrant } from './core/lobby.ts';
import type { MarbleLook } from './core/looks.ts';
import type { DeckMessage, Phase, StageReport, StageState, StageView, ToStage, Wire } from './core/room.ts';
import { TUNING } from './core/tuning.ts';
import { ROOM_SERVER, link, type Link } from './link.ts';
import type { Stage } from './render/stage.ts';
import type { StandingsMessage, TickMessage } from './sim/worker.ts';
import { chatBox, chip } from './ui/boards.ts';
import { el, places, scale } from './ui/dom.ts';
import { hypeMeter } from './ui/hype.ts';
import { tags, type Tag } from './ui/tags.ts';
import { voteBoard } from './ui/vote.ts';
import { swatch } from './yours.ts';

/**
 * The Stage's side of a channel's evening: a lobby opens, viewers join from chat, the race runs
 * with whoever is in, the result stands a while, and the lobby opens again. The channel
 * (core/channel.ts) holds the lobby and says when; this page shows the lobby, runs the race it
 * is given, and says how the race went.
 *
 * Where the channel is:
 * - with a room server and a room in the address, in the room (edge/src/room.ts), and this page
 *   has a WebSocket to it;
 * - otherwise in this page, going round by the clock on its own, or with a room in the address
 *   waiting for a Deck in the same browser.
 * What this page does is the same either way.
 *
 * The chat is the stand-in (core/chatters.ts) and, for a visitor at the page, a box to type in
 * as one more viewer. Both are sent to the channel as chat, which is where a real chat will be
 * sent. Every word shown here is a working label: what a viewer reads is TODO(joel).
 *
 * In a race the channel may open a vote between crowd events and keeps a hype meter (core/vote.ts).
 * This page shows both as it is told they stand, and keeps the vote's clock between tellings.
 */
interface Hooks {
  stage: Stage;
  /** The most marbles in one race. */
  cap: number;
  seed: string;
  /** How many made-up viewers are in the stand-in chat. */
  chatters: number;
  lobbySeconds: number;
  /** Whether somebody is at the page, to be given a chat box. A Stage in OBS has nobody. */
  visitor: boolean;
  /** The room a Deck may be hosting this Stage from, or null for none. */
  room: string | null;
  /** The key the Deck gave this Stage in its address. Used only where there is a room server. */
  key: string;
  /** The course being raced, as its part of the address. */
  course: string;
  /** Run a race of `n` marbles. `watch` is the visitor's own marble, or -1, and `look` what it wears. */
  begin: (n: number, seed: string, watch: number, look: MarbleLook | null) => void;
  /** Drop the race that was run. */
  end: () => void;
  /** The simulation's latest word on the race being run, or null. */
  tick: () => TickMessage | null;
  /** Call a crowd event in the race being run. */
  event: (name: EventName) => void;
  /** Arm a marble's card in the race being run. */
  arm: (marble: number, card: CardName) => void;
  /** Load a different course, keeping everything else about this Stage. */
  goto: (query: string) => void;
  /** Take the picture this way from now on: the host asked. */
  view: (view: StageView) => void;
  /** The host turned the close finish on or off. */
  finish: (on: boolean) => void;
  health: () => StageState['health'];
}

/** A login as the channel reads it: lower case letters, digits and underscores. */
const login = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 25);

export class Session {
  private readonly hooks: Hooks;
  /** The channel, when it is in this page. */
  private readonly local: Channel | null;
  /** To the room, when the channel is there; to a Deck in this browser, when the channel is here and has a room. */
  private readonly link: Link | null;
  private readonly fake: FakeChat;
  private phase: Phase = 'idle';
  private round = 0;
  /** Who each marble is in the race being run. */
  private roster: Entrant[] = [];
  private inLobby = 0;
  private waiting = 0;
  /** When the lobby closes, by this page's clock; null while it is open until the host starts the race. */
  private closes: number | null = null;
  private lastNow = performance.now();
  private toldAt = -Infinity;
  /** Whether the channel has been told that the race being run is over. */
  private toldOver = false;
  /** The login the visitor last spoke as. */
  private me = '';
  /** Whether the chat is this page's stand-in. Not when the room has a real one. */
  private standIn = true;
  private chat: ReturnType<typeof chatBox> | null = null;
  /** Marbles pointed out, and until when by this page's clock: the newest last. */
  private readonly pinged = new Map<number, number>();
  /** Who is in the lobby, oldest first, for the dock at sea (`Stage.setDock`). */
  private docked: Entrant[] = [];
  /** Marbles pointed out because their viewer played a card, and when: such a one stays until the card has fired. */
  private readonly carded = new Map<number, number>();

  private readonly sign = el('div', 'mw-panel mw-lobby');
  private readonly chips = el('div', 'mw-panel mw-chips');
  /** The vote board and the hype meter. Their words are working ones: TODO(joel). */
  private readonly voteBox = voteBoard(TUNING.voteChoices);
  private readonly meter = hypeMeter();
  /** The vote that is open, as the channel last said: when its clock reads nothing and when it closes, by this page's clock. */
  private voting: { choices: EventName[]; counts: number[]; shuts: number; closes: number } | null = null;
  /** When a board that says nobody voted is taken down, or 0. */
  private voteGone = 0;
  /** When the meter comes down, having called its event. 0 while it has not. */
  private meterGone = 0;
  /** The visitor's own marble in the race being run, or -1. */
  private watch = -1;
  /** Names over marbles: the visitor's own, whoever is pointed out, and the leaders. */
  private readonly tags = tags(Math.max(1 + TUNING.pingMax + TUNING.namedLeaders, TUNING.nameAllUpTo + 1), TUNING.tagStackRows);
  private readonly shown: Tag[] = [];
  private readonly at = { x: 0, y: 0 };

  constructor(hooks: Hooks) {
    this.hooks = hooks;
    this.fake = new FakeChat(hooks.seed, hooks.chatters);

    // Under the sign, and newest first, so whoever just joined sees their name; what does not fit is cut off at the bottom.
    places().top.append(this.sign, this.chips);
    // Along the foot, the board over the meter. Not at the top with the signboard: a board wide
    // enough to read is wider than the room between the strip and the tower.
    places().foot.append(this.voteBox.el, this.meter.el);
    if (hooks.visitor) this.chatBox();

    const remote = hooks.room !== null && ROOM_SERVER !== null;
    this.local = remote ? null : new Channel({ cap: hooks.cap, lobbySeconds: hooks.lobbySeconds, auto: hooks.room === null });
    this.link = hooks.room === null ? null : link(hooks.room, 'stage', hooks.key);
    if (this.link) this.link.onmessage = (msg) => this.hear(msg);
    this.apply([{ type: 'idle' }]);
    if (this.local) {
      const now = Date.now();
      this.apply(this.local.stageArrived(now));
      // With no host it opens by itself, now and after every race.
      if (this.local.auto) this.apply(this.local.deck({ type: 'open', seconds: hooks.lobbySeconds }, now));
    }
    // By a timer and not by frames: a Stage in a tab nobody is looking at draws nothing, and its
    // chat still has to be heard and its channel still be told.
    setInterval(() => this.turn(performance.now()), 250);
  }

  /** The chat as the visitor sees it, and a box to say something in it as one more viewer. */
  private chatBox(): void {
    this.chat = chatBox((as, said) => {
      if (!login(as) || !this.standIn) return false;
      this.me = login(as);
      this.said([{ user: this.me, name: as, text: said }]);
      return true;
    });
    places().corner.append(this.chat.el);
  }

  /** What an entrant in the race being run is called. Null if there is no such entrant, or its name is not to be shown. */
  name(entrant: number): string | null {
    return this.roster[entrant]?.name || null;
  }

  /** Give every marble in the race the look its viewer has. */
  dress(): void {
    this.roster.forEach((entrant, marble) => this.hooks.stage.setLook(marble, entrant.look));
  }

  private chip(entrant: Entrant): HTMLElement {
    return chip(entrant.user, swatch(entrant.look), entrant.name);
  }

  /** Lines of chat, from anybody: shown to a visitor, and sent to the channel. */
  private said(lines: ChatLine[]): void {
    if (lines.length === 0) return;
    for (const line of lines.slice(-8)) this.chat?.log(line.name, line.text);
    if (this.local) this.apply(this.local.chat(lines, Date.now()));
    else this.link?.send({ type: 'chat', lines });
  }

  /** Something over the link: from the channel when it is in the room, from a Deck when it is here. */
  private hear(msg: Wire): void {
    if (msg.type === 'state' || msg.type === 'chat' || msg.type === 'report' || msg.type === 'twitch-url') return;
    if (this.local) {
      // Only a Deck speaks to a channel that is in this page.
      this.apply(this.local.deck(msg as DeckMessage, Date.now()));
      this.tell(performance.now(), true);
    } else {
      this.apply([msg as ToStage]);
    }
  }

  /** Point a marble out until `until`, as the newest of those pointed out. */
  private point(marble: number, until: number): void {
    this.pinged.delete(marble);
    this.pinged.set(marble, until);
  }

  /** The cards a marble has armed, as the words on its name. Working ids: TODO(joel). */
  private cardWords(bits: number): string {
    return DEALT.filter((card) => (bits & EFFECT[card]) !== 0).join(' ');
  }

  /** Take the vote board and the meter down: there is no race for them to be about. */
  private noCrowd(): void {
    this.carded.clear();
    this.voting = null;
    this.voteGone = 0;
    this.voteBox.hide();
    this.meter.el.hidden = true;
    this.meterGone = 0;
  }

  /** The vote board as the vote stands, with what is left on its clock. */
  private showVote(now: number): void {
    if (this.voteGone > 0 && now > this.voteGone) {
      this.voteGone = 0;
      this.voteBox.hide();
    }
    const vote = this.voting;
    if (!vote) return;
    // Never closed by the channel, which it would have been seconds ago: the way to it is gone.
    if (now > vote.closes + 5000) {
      this.voting = null;
      this.voteBox.hide();
      return;
    }
    const left = Math.ceil((vote.shuts - now) / 1000);
    this.voteBox.set(
      'VOTE',
      left > 0 ? `${left} s` : 'counting',
      '!vote 1',
      vote.choices.map((label, k) => ({ label, count: vote.counts[k] ?? 0 })),
    );
  }

  /** Do what the channel says. */
  private apply(what: ToStage[]): void {
    const stage = this.hooks.stage;
    const until = (left: number | null): number | null => (left === null ? null : performance.now() + left * 1000);
    for (const msg of what) {
      if (msg.type === 'idle') {
        this.noCrowd();
        this.hooks.end();
        stage.reset(0);
        this.docked = [];
        stage.setDock(null);
        this.roster = [];
        this.pinged.clear();
        this.phase = 'idle';
        this.chips.replaceChildren();
        this.chips.hidden = true;
        this.sign.hidden = false;
        this.sign.textContent = this.idleWords();
      } else if (msg.type === 'lobby') {
        if (this.phase !== 'lobby') {
          this.noCrowd();
          this.hooks.end();
          stage.reset(0);
          this.fake.opened();
          this.roster = [];
          this.pinged.clear();
          this.phase = 'lobby';
        }
        this.closes = until(msg.left);
        this.inLobby = msg.entrants.length;
        this.waiting = msg.waiting;
        this.chips.replaceChildren(...msg.entrants.map((e) => this.chip(e)).reverse());
        this.docked = msg.entrants.slice();
        this.dock();
        this.sign.hidden = false;
        this.chips.hidden = false;
      } else if (msg.type === 'joined') {
        this.closes = until(msg.left);
        this.inLobby += msg.entrants.length;
        this.waiting = msg.waiting;
        for (const entrant of msg.entrants) this.chips.prepend(this.chip(entrant));
        this.docked.push(...msg.entrants);
        this.dock();
      } else if (msg.type === 'look') {
        const dot = this.chips.querySelector<HTMLElement>(`[data-user="${login(msg.user)}"] i`);
        if (dot) dot.style.background = swatch(msg.look);
        const at = this.docked.findIndex((e) => login(e.user) === login(msg.user));
        if (at >= 0) {
          // A new look is a new boat at the pier: the old one leaves and the new one comes in.
          this.docked[at] = { ...this.docked[at], look: msg.look };
          this.dock();
        }
      } else if (msg.type === 'gone') {
        const chip = this.chips.querySelector(`[data-user="${login(msg.user)}"]`);
        if (chip) {
          chip.remove();
          this.inLobby--;
        }
        this.docked = this.docked.filter((e) => login(e.user) !== login(msg.user));
        this.dock();
      } else if (msg.type === 'run') {
        if (msg.roster.length === 0) continue;
        this.roster = msg.roster.slice(0, this.hooks.cap);
        this.round = msg.round;
        this.toldOver = false;
        this.pinged.clear();
        this.noCrowd();
        stage.setDock(null);
        stage.reset(this.roster.length);
        this.dress();
        const watch = this.roster.findIndex((e) => e.user === this.me);
        this.watch = watch;
        this.hooks.begin(this.roster.length, `${this.hooks.seed}-r${this.round}`, watch, watch >= 0 ? this.roster[watch].look : null);
        this.phase = 'race';
        this.sign.hidden = true;
        this.chips.hidden = true;
      } else if (msg.type === 'point') {
        if (this.phase !== 'race' && this.phase !== 'result') continue;
        stage.ping(msg.marble, TUNING.pingSeconds);
        this.point(msg.marble, performance.now() + TUNING.pingSeconds * 1000);
      } else if (msg.type === 'named') {
        if (this.roster[msg.marble]) this.roster[msg.marble] = { ...this.roster[msg.marble], name: msg.name };
      } else if (msg.type === 'event') {
        if (this.phase === 'race') this.hooks.event(msg.name);
      } else if (msg.type === 'card') {
        if (this.phase !== 'race' || !this.roster[msg.marble]) continue;
        this.hooks.arm(msg.marble, msg.card);
        // Pointed out, so its viewer sees it was taken: with the card on its name until it fires.
        const heard = performance.now();
        stage.ping(msg.marble, TUNING.pingSeconds);
        this.point(msg.marble, heard + TUNING.cardTagSeconds * 1000);
        this.carded.set(msg.marble, heard);
      } else if (msg.type === 'vote') {
        if (this.phase !== 'race') continue;
        // A clock that has run out ran out before now: put a moment ago, or a turn of this page begun
        // just before this was heard would read a second left on it.
        const heard = performance.now();
        const shuts = msg.left > 0 ? heard + msg.left * 1000 : heard - 1000;
        this.voting = { choices: msg.choices, counts: msg.counts, shuts, closes: Math.max(heard, shuts) + msg.late * 1000 };
        this.voteGone = 0;
        this.showVote(heard);
      } else if (msg.type === 'voted') {
        const vote = this.voting;
        this.voting = null;
        // What it chose goes up on the signboard, and the board comes down for it. Nothing chosen: say so a moment.
        if (msg.winner || !vote) this.voteBox.hide();
        else {
          // Votes were cast and what they chose could no longer be run: that is not "no votes".
          // Both are working words: TODO(joel).
          this.voteBox.set(
            'VOTE',
            msg.counts.some((n) => n > 0) ? 'not run' : 'no votes',
            '',
            vote.choices.map((label, k) => ({ label, count: msg.counts[k] ?? 0 })),
          );
          this.voteGone = performance.now() + TUNING.voteShowSeconds * 1000;
        }
      } else if (msg.type === 'hype') {
        // Once it has called its event it is full and stays full: shown a moment more, then taken down.
        if (msg.fired && this.meterGone === 0) this.meterGone = performance.now() + TUNING.hypeFiredSeconds * 1000;
        if (this.phase === 'race' && !(this.meterGone > 0 && performance.now() > this.meterGone)) this.meter.set('HYPE', msg.count, msg.need, msg.fired || msg.count >= msg.need ? 'full' : '!cheer');
      } else if (msg.type === 'course') {
        this.hooks.goto(msg.query);
      } else if (msg.type === 'view') {
        this.hooks.view(msg.view);
      } else if (msg.type === 'finish') {
        this.hooks.finish(msg.on);
      } else if (msg.type === 'source') {
        // A real chat: nothing made up here is said, and there is no box to say it in.
        this.standIn = !msg.twitch;
        if (this.chat) this.chat.el.hidden = msg.twitch;
      }
    }
  }

  /** How the race stands, for the channel. */
  private report(): StageReport {
    const last = this.hooks.tick();
    const racing = (this.phase === 'race' || this.phase === 'result') && last !== null;
    return {
      type: 'report',
      course: this.hooks.course,
      cap: this.hooks.cap,
      round: racing ? this.round : 0,
      over: racing && last.over,
      raceSeconds: racing ? last.tick / (TUNING.simHz * this.hooks.stage.tempo) : 0,
      home: racing ? last.finished : 0,
      podium: racing ? last.podium.slice(0, 3) : [],
      callable: racing && !last.over ? last.callable : [],
      ahead: racing ? last.ahead : 0,
      health: this.hooks.health(),
    };
  }

  /**
   * Tell the channel how the race stands, now and then and at once when it is over; and when the
   * channel is here and a Deck may be listening, tell the Deck how the channel stands.
   */
  private tell(now: number, atOnce = false): void {
    if (!atOnce && now - this.toldAt < TUNING.roomTellSeconds * 1000) return;
    this.toldAt = now;
    const report = this.report();
    if (this.local) {
      this.apply(this.local.stageReport(report, Date.now()));
      this.link?.send(this.local.state(Date.now()));
    } else {
      this.link?.send(report);
    }
  }

  /** The lobby at sea: who is in it, to the dock. Nothing where there is no sea. */
  private dock(): void {
    if (this.phase !== 'lobby') return;
    this.hooks.stage.setDock(this.docked.map((e) => ({ key: `${login(e.user)}|${JSON.stringify(e.look)}`, look: e.look })));
  }

  /** What the sign says while there is no lobby: waiting, or why no host can reach this Stage. */
  private idleWords(): string {
    const status = this.link?.status();
    return status === 'refused' ? 'THIS STAGE HAS THE WRONG KEY\nopen it from the Deck again' : status === 'taken' ? 'ANOTHER STAGE HAS THIS ROOM' : status === 'connecting' ? 'FINDING THE ROOM ...' : 'WAITING FOR THE HOST';
  }

  /** A few times a second, whether or not the page is being drawn: the chat, the clock, and word to the channel. */
  private turn(now: number): void {
    // By the clock on the wall: a page that was not looked at for a while has the same chat.
    const dt = Math.min(2, (now - this.lastNow) / 1000);
    this.lastNow = now;
    const open = this.voting !== null && now < this.voting.closes ? this.voting.choices.length : 0;
    if (this.standIn) this.said(this.fake.lines(dt, this.phase !== 'lobby', open));
    if (this.local) this.apply(this.local.tick(Date.now()));

    const last = this.hooks.tick();
    if (this.phase === 'race' && last?.over) {
      this.phase = 'result';
      // The race is over: nothing is left to vote for, and the photo of the finish may want the meter's room.
      this.noCrowd();
    }
    this.showVote(now);
    if (this.meterGone > 0 && now > this.meterGone) this.meter.el.hidden = true;
    // The channel is told the moment a race is over, so the next lobby is not kept waiting.
    const over = this.phase === 'result' && !this.toldOver;
    if (over) this.toldOver = true;
    this.tell(now, over);

    if (this.phase === 'lobby') {
      const left = this.closes === null ? null : Math.max(0, (this.closes - now) / 1000);
      // How many the race can hold is said only once the lobby is half full: "13 of 300" reads as an empty room.
      const room = this.inLobby * 2 >= this.hooks.cap ? ` of ${this.hooks.cap}` : '';
      this.sign.textContent = `LOBBY   !play to join${left === null ? '' : `   ${Math.ceil(left)} s`}\n${this.inLobby}${room} in${this.waiting > 0 ? `   ${this.waiting} for the next race` : ''}`;
    } else if (this.phase === 'idle') {
      this.sign.textContent = this.idleWords();
    }
    for (const [marble, played] of this.carded) {
      // Its card has fired, or it has none after all: pointed out a moment more, and no longer. A second's grace, for the race to have heard.
      if (now - played < 1000 || (last && last.armed[marble] !== 0)) continue;
      this.carded.delete(marble);
      const until = this.pinged.get(marble);
      if (until !== undefined) this.pinged.set(marble, Math.min(until, now + 1500));
    }
    for (const [marble, until] of this.pinged) if (now > until) this.pinged.delete(marble);
  }

  /**
   * Once a frame: put the names where their marbles are. Most wanted first, since one that would
   * lie on another is moved up or left out: the visitor's own until it is home, the leaders, and
   * whoever was pointed out, the newest first. The leaders before those pointed out is Joel's
   * choice (2026-11-26): the other way, a leader in a pack had no name. `standing` is where each
   * marble's place is read from.
   */
  frame(last: TickMessage | null, standing: StandingsMessage | null): void {
    this.shown.length = 0;
    if (this.phase === 'result' && last) {
      // The race is over: the first three, where they sit in the stands. Whoever played a card that never fired is no longer pointed out.
      last.podium.slice(0, 3).forEach((marble, k) => {
        const name = this.name(marble);
        if (name && this.hooks.stage.screenOf(marble, this.at)) this.shown.push({ marble, x: this.at.x, y: this.at.y, name, place: k + 1, card: '' });
      });
    } else if (this.phase === 'race' && last) {
      const mine = this.watch >= 0 && !last.watched?.home ? [this.watch] : [];
      // In a small field every marble still racing is named, in the order they stand; in a big one, the first few.
      const small = this.roster.length <= TUNING.nameAllUpTo && standing !== null;
      const leaders = small ? standing.order.slice(last.finished) : last.leaders.slice(0, TUNING.namedLeaders);
      // And the first three home keep their names, with their places, where they are in the picture:
      // the winner lost its name as it crossed, and a close shot of it showed a boat with none.
      const home: number[] = standing ? [...standing.order.slice(0, Math.min(3, last.finished))] : [];
      home.forEach((marble, k) => {
        const name = this.name(marble);
        if (name && this.hooks.stage.screenOf(marble, this.at)) this.shown.push({ marble, x: this.at.x, y: this.at.y, name, place: k + 1, card: '' });
      });
      // No more than pingMax of those pointed out, the newest of them first.
      const pointed = [...this.pinged.keys()].slice(-TUNING.pingMax).reverse();
      for (const marble of new Set([...mine, ...leaders, ...pointed])) {
        if (home.includes(marble)) continue;
        const name = this.name(marble);
        if (!name || !this.hooks.stage.screenOf(marble, this.at)) continue;
        // A leader's place is this tick's: the standings are a quarter of a second old, and a pack changes places faster.
        const led = leaders.indexOf(marble);
        const place = led >= 0 ? last.finished + led + 1 : standing ? standing.order.indexOf(marble) + 1 : 0;
        this.shown.push({ marble, x: this.at.x, y: this.at.y, name, place, card: this.cardWords(last.armed[marble] ?? 0) });
      }
    }
    this.tags.set(this.shown, TUNING.tagLift * scale());
  }
}
