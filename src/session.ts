import { Channel } from './core/channel.ts';
import type { ChatLine } from './core/chat.ts';
import { FakeChat } from './core/chatters.ts';
import type { EventName } from './core/events.ts';
import type { Entrant } from './core/lobby.ts';
import type { MarbleLook } from './core/looks.ts';
import type { DeckMessage, Phase, StageReport, StageState, ToStage, Wire } from './core/room.ts';
import { TUNING } from './core/tuning.ts';
import { ROOM_SERVER, link, type Link } from './link.ts';
import type { Stage } from './render/stage.ts';
import type { TickMessage } from './sim/worker.ts';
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
  /** Load a different course, keeping everything else about this Stage. */
  goto: (query: string) => void;
  health: () => StageState['health'];
}

const SIGN = 'font:600 17px/1.5 system-ui,sans-serif;color:#3a2a12;background:#f6e6c4;border:3px solid #8a5a1e;border-radius:10px;box-shadow:0 5px 0 #5e3d12;';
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
  private panel: HTMLFormElement | null = null;
  private readonly pinged = new Map<number, number>();

  private readonly sign = document.createElement('div');
  private readonly chips = document.createElement('div');
  private readonly log = document.createElement('div');
  private readonly plates: HTMLDivElement[] = [];
  private readonly at = { x: 0, y: 0 };

  constructor(hooks: Hooks) {
    this.hooks = hooks;
    this.fake = new FakeChat(hooks.seed, hooks.chatters);

    this.sign.style.cssText = `position:fixed;left:50%;top:14px;transform:translateX(-50%);padding:8px 22px;white-space:pre;text-align:center;font-variant-numeric:tabular-nums;${SIGN}font-size:clamp(14px,2.6vw,22px);font-weight:800;letter-spacing:.04em;`;
    // Under the sign, and newest first, so whoever just joined sees their name; what does not fit is cut off at the bottom.
    this.chips.style.cssText = `position:fixed;left:50%;top:104px;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;align-content:flex-start;gap:6px;width:min(880px,86vw);max-height:30vh;overflow:hidden;padding:10px;box-sizing:border-box;${SIGN}font-size:14px;`;
    document.body.append(this.sign, this.chips);
    for (let k = 0; k < TUNING.pingMax + TUNING.namedLeaders; k++) {
      const plate = document.createElement('div');
      plate.style.cssText = `position:fixed;left:0;top:0;padding:1px 8px;white-space:pre;pointer-events:none;${SIGN}font-size:13px;border-width:2px;box-shadow:0 2px 0 #5e3d12;`;
      plate.hidden = true;
      this.plates.push(plate);
      document.body.append(plate);
    }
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
    const panel = document.createElement('form');
    panel.style.cssText = `position:fixed;left:14px;bottom:14px;width:min(300px,36vw);display:flex;flex-direction:column;gap:6px;padding:8px;${SIGN}font-size:13px;`;
    this.log.style.cssText = 'height:9.2em;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;line-height:1.3;word-break:break-word';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:6px';
    const field = 'min-width:0;font:inherit;padding:4px 6px;border:2px solid #8a5a1e;border-radius:6px;background:#fff8e6;color:#3a2a12;';
    const name = Object.assign(document.createElement('input'), { value: 'you', maxLength: 25, ariaLabel: 'your name in chat' });
    name.style.cssText = `${field}width:4.5em;`;
    const text = Object.assign(document.createElement('input'), { placeholder: '!play   !marble blue swirl   !me', ariaLabel: 'say in chat' });
    text.style.cssText = `${field}flex:1;`;
    row.append(name, text);
    panel.append(this.log, row);
    panel.addEventListener('submit', (event) => {
      event.preventDefault();
      const said = text.value.trim();
      const as = name.value.trim() || 'you';
      if (!said || !login(as) || !this.standIn) return;
      this.me = login(as);
      this.said([{ user: this.me, name: as, text: said }]);
      text.value = '';
    });
    document.body.append(panel);
    this.panel = panel;
  }

  /** What an entrant in the race being run is called. Null if there is no such entrant, or its name is not to be shown. */
  name(entrant: number): string | null {
    return this.roster[entrant]?.name || null;
  }

  /** Give every marble in the race the look its viewer has. */
  dress(): void {
    this.roster.forEach((entrant, marble) => this.hooks.stage.setLook(marble, entrant.look));
  }

  private chip(entrant: Entrant): HTMLSpanElement {
    const chip = document.createElement('span');
    chip.dataset.user = entrant.user;
    chip.style.cssText = 'display:flex;align-items:center;gap:5px;padding:1px 9px 1px 4px;background:#fbefd3;border:1px solid #8a5a1e;border-radius:999px;white-space:pre';
    const dot = document.createElement('i');
    dot.style.cssText = `width:14px;height:14px;border-radius:50%;border:1px solid #3a2a12;background:${swatch(entrant.look)}`;
    chip.append(dot, entrant.name);
    return chip;
  }

  /** Lines of chat, from anybody: shown to a visitor, and sent to the channel. */
  private said(lines: ChatLine[]): void {
    if (lines.length === 0) return;
    if (this.hooks.visitor) {
      for (const line of lines.slice(-8)) {
        const row = document.createElement('div');
        const who = document.createElement('b');
        who.textContent = `${line.name}  `;
        row.append(who, line.text);
        this.log.append(row);
      }
      while (this.log.childElementCount > 8) this.log.firstElementChild?.remove();
    }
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

  /** Do what the channel says. */
  private apply(what: ToStage[]): void {
    const stage = this.hooks.stage;
    const until = (left: number | null): number | null => (left === null ? null : performance.now() + left * 1000);
    for (const msg of what) {
      if (msg.type === 'idle') {
        this.hooks.end();
        stage.reset(0);
        this.roster = [];
        this.pinged.clear();
        this.phase = 'idle';
        this.chips.replaceChildren();
        this.chips.hidden = true;
        this.sign.hidden = false;
        this.sign.textContent = this.idleWords();
      } else if (msg.type === 'lobby') {
        if (this.phase !== 'lobby') {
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
        this.sign.hidden = false;
        this.chips.hidden = false;
      } else if (msg.type === 'joined') {
        this.closes = until(msg.left);
        this.inLobby += msg.entrants.length;
        this.waiting = msg.waiting;
        for (const entrant of msg.entrants) this.chips.prepend(this.chip(entrant));
      } else if (msg.type === 'look') {
        const dot = this.chips.querySelector<HTMLElement>(`[data-user="${login(msg.user)}"] i`);
        if (dot) dot.style.background = swatch(msg.look);
      } else if (msg.type === 'gone') {
        const chip = this.chips.querySelector(`[data-user="${login(msg.user)}"]`);
        if (chip) {
          chip.remove();
          this.inLobby--;
        }
      } else if (msg.type === 'run') {
        if (msg.roster.length === 0) continue;
        this.roster = msg.roster.slice(0, this.hooks.cap);
        this.round = msg.round;
        this.toldOver = false;
        this.pinged.clear();
        stage.reset(this.roster.length);
        this.dress();
        const watch = this.roster.findIndex((e) => e.user === this.me);
        this.hooks.begin(this.roster.length, `${this.hooks.seed}-r${this.round}`, watch, watch >= 0 ? this.roster[watch].look : null);
        this.phase = 'race';
        this.sign.hidden = true;
        this.chips.hidden = true;
      } else if (msg.type === 'point') {
        if (this.phase !== 'race' && this.phase !== 'result') continue;
        stage.ping(msg.marble, TUNING.pingSeconds);
        this.pinged.set(msg.marble, performance.now() + TUNING.pingSeconds * 1000);
      } else if (msg.type === 'named') {
        if (this.roster[msg.marble]) this.roster[msg.marble] = { ...this.roster[msg.marble], name: msg.name };
      } else if (msg.type === 'event') {
        if (this.phase === 'race') this.hooks.event(msg.name);
      } else if (msg.type === 'course') {
        this.hooks.goto(msg.query);
      } else if (msg.type === 'source') {
        // A real chat: nothing made up here is said, and there is no box to say it in.
        this.standIn = !msg.twitch;
        if (this.panel) this.panel.hidden = msg.twitch;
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
      raceSeconds: racing ? last.tick / TUNING.simHz : 0,
      home: racing ? last.finished : 0,
      podium: racing ? last.podium.slice(0, 3) : [],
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
    if (this.standIn) this.said(this.fake.lines(dt, this.phase !== 'lobby'));
    if (this.local) this.apply(this.local.tick(Date.now()));

    const last = this.hooks.tick();
    if (this.phase === 'race' && last?.over) this.phase = 'result';
    // The channel is told the moment a race is over, so the next lobby is not kept waiting.
    const over = this.phase === 'result' && !this.toldOver;
    if (over) this.toldOver = true;
    this.tell(now, over);

    if (this.phase === 'lobby') {
      const left = this.closes === null ? null : Math.max(0, (this.closes - now) / 1000);
      this.sign.textContent = `LOBBY   !play to join${left === null ? '' : `   ${Math.ceil(left)} s`}\n${this.inLobby} of ${this.hooks.cap} in${this.waiting > 0 ? `   ${this.waiting} for the next race` : ''}`;
    } else if (this.phase === 'idle') {
      this.sign.textContent = this.idleWords();
    }
    for (const [marble, until] of this.pinged) if (now > until) this.pinged.delete(marble);
  }

  /** Once a frame: put the names where their marbles are. */
  frame(last: TickMessage | null): void {
    // Names on the Stage: the leaders, and whoever asked to be pointed out.
    const named = new Map<number, string>();
    if ((this.phase === 'race' || this.phase === 'result') && last) {
      for (const marble of [...last.leaders.slice(0, TUNING.namedLeaders), ...this.pinged.keys()]) {
        const name = this.name(marble);
        if (name) named.set(marble, name);
      }
    }
    const marbles = [...named.keys()];
    this.plates.forEach((plate, k) => {
      const marble = marbles[k];
      const shown = marble !== undefined && this.hooks.stage.screenOf(marble, this.at);
      plate.hidden = !shown;
      if (!shown) return;
      plate.textContent = named.get(marble) ?? '';
      plate.style.transform = `translate(${Math.round(this.at.x)}px, ${Math.round(this.at.y - 22)}px) translate(-50%, -100%)`;
    });
  }
}
