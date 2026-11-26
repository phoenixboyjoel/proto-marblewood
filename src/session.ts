import type { ChatLine } from './core/chat.ts';
import { FakeChat } from './core/chatters.ts';
import type { EventName } from './core/events.ts';
import { Lobby, type Entrant } from './core/lobby.ts';
import type { MarbleLook } from './core/looks.ts';
import type { DeckMessage, Phase, StageState } from './core/room.ts';
import { TUNING } from './core/tuning.ts';
import { link, type Link } from './link.ts';
import type { Stage } from './render/stage.ts';
import type { TickMessage } from './sim/worker.ts';
import { swatch } from './yours.ts';

/**
 * A channel's evening, on one page: a lobby opens, viewers join from chat, the race runs with
 * whoever is in, the result stands a while, and the lobby opens again. Here the chat is the
 * stand-in (core/chatters.ts) and, for a visitor at the page, a box to type in as one more
 * viewer. The lobby itself (core/lobby.ts) does not know which.
 *
 * On its own it goes round by the clock. With a room it waits for a host: a Deck (deck.ts) on
 * the same room opens the lobby, starts the race and the rest, and is told how things stand
 * (core/room.ts).
 *
 * This is the page standing in for the channel's room of docs/design.md. Every word it shows is
 * a working label: what a viewer reads is TODO(joel).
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

export class Session {
  private readonly hooks: Hooks;
  private readonly lobby: Lobby;
  private readonly fake: FakeChat;
  private readonly channel: Link | null;
  private toldAt = -Infinity;
  private phase: Phase = 'idle';
  /** Whether a new lobby opens by itself once a result has stood. Without a host it always does. */
  private auto: boolean;
  private round = 0;
  /** Who each marble is in the race being run. */
  private roster: Entrant[] = [];
  /** When the lobby closes, by the clock on the wall; null while it is open until the host starts the race. */
  private closes: number | null = null;
  private restUntil = 0;
  private lastNow = performance.now();
  /** The login the visitor last spoke as. */
  private me = '';
  private readonly pinged = new Map<number, number>();

  private readonly sign = document.createElement('div');
  private readonly chips = document.createElement('div');
  private readonly log = document.createElement('div');
  private readonly plates: HTMLDivElement[] = [];
  private readonly at = { x: 0, y: 0 };

  constructor(hooks: Hooks) {
    this.hooks = hooks;
    this.lobby = new Lobby(hooks.cap);
    this.fake = new FakeChat(hooks.seed, hooks.chatters);
    this.auto = hooks.room === null;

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

    this.channel = hooks.room === null ? null : link(hooks.room, 'stage', hooks.key);
    if (this.channel) this.channel.onmessage = (msg) => this.hear(msg);

    if (this.auto) this.open(performance.now(), hooks.lobbySeconds);
    else this.wait();
    // By a timer and not by frames: a Stage in a tab nobody is looking at draws nothing, and its
    // lobby still has to close, its chat still be heard and its host still be told.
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
      if (!said) return;
      this.me = as.toLowerCase();
      this.say({ user: this.me, name: as, text: said });
      text.value = '';
    });
    document.body.append(panel);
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

  private point(marble: number): void {
    this.hooks.stage.ping(marble, TUNING.pingSeconds);
    this.pinged.set(marble, performance.now() + TUNING.pingSeconds * 1000);
  }

  /** A line of chat, from anybody. */
  say(line: ChatLine): void {
    if (this.hooks.visitor) {
      const row = document.createElement('div');
      const who = document.createElement('b');
      who.textContent = `${line.name}  `;
      row.append(who, line.text);
      this.log.append(row);
      while (this.log.childElementCount > 8) this.log.firstElementChild?.remove();
    }
    const event = this.lobby.line(line);
    if (!event) return;
    if (event.type === 'joined') this.chips.prepend(this.chip(event.entrant));
    if (event.type === 'look' && event.index >= 0) {
      const dot = this.chips.querySelector<HTMLElement>(`[data-user="${event.user}"] i`);
      if (dot) dot.style.background = swatch(event.look);
    }
    if (event.type === 'ping') this.point(event.index);
  }

  /** What a Deck asked for. */
  private hear(msg: DeckMessage | StageState): void {
    const now = performance.now();
    if (msg.type === 'state') return;
    if (msg.type === 'open' && this.phase !== 'race') this.open(now, msg.seconds);
    if (msg.type === 'start' && this.phase === 'lobby' && this.lobby.entrants.length > 0) this.start();
    if (msg.type === 'end' && this.phase !== 'idle') this.wait();
    if (msg.type === 'auto') this.auto = msg.on;
    if (msg.type === 'kick') {
      this.lobby.kick(msg.user);
      this.chips.querySelector(`[data-user="${msg.user}"]`)?.remove();
    }
    if (msg.type === 'point' && (this.phase === 'race' || this.phase === 'result')) {
      const marble = this.roster.findIndex((e) => e.user === msg.user);
      if (marble >= 0) this.point(marble);
    }
    if (msg.type === 'event' && this.phase === 'race') this.hooks.event(msg.name);
    if (msg.type === 'course' && this.phase !== 'race') this.hooks.goto(msg.query);
    this.tell(now, true);
  }

  /** Tell whoever is hosting how things stand: at once when they have just asked for something, and otherwise now and then. */
  private tell(now: number, atOnce = false): void {
    if (!this.channel) return;
    if (!atOnce && now - this.toldAt < TUNING.roomTellSeconds * 1000) return;
    this.toldAt = now;
    const last = this.hooks.tick();
    const racing = this.phase === 'race' || this.phase === 'result';
    const state: StageState = {
      type: 'state',
      phase: this.phase,
      course: this.hooks.course,
      cap: this.lobby.cap,
      auto: this.auto,
      left: this.phase === 'lobby' && this.closes !== null ? Math.max(0, (this.closes - now) / 1000) : null,
      entrants: (racing ? this.roster : this.lobby.entrants).map((e) => ({ user: e.user, name: e.name, colours: e.look.colours })),
      waiting: this.lobby.waiting.length,
      raceSeconds: racing && last ? last.tick / TUNING.simHz : 0,
      home: racing && last ? last.finished : 0,
      podium: racing && last ? last.podium.map((marble) => this.name(marble) ?? `no. ${marble + 1}`) : [],
      health: this.hooks.health(),
    };
    this.channel.send(state);
  }

  /** No lobby and no race: whoever asks to play is for the next one. */
  private wait(): void {
    this.hooks.end();
    this.hooks.stage.reset(0);
    // Whoever raced has to ask again. Whoever was only waiting, in a lobby or behind a race, still is.
    if (this.phase !== 'lobby') this.lobby.entrants.length = 0;
    this.lobby.waiting.unshift(...this.lobby.entrants.splice(0));
    this.lobby.racing = true;
    this.roster = [];
    this.pinged.clear();
    this.phase = 'idle';
    this.chips.replaceChildren();
    this.chips.hidden = true;
    this.sign.hidden = false;
    this.sign.textContent = this.idleWords();
  }

  /** What the sign says while there is no lobby: waiting, or why no host can reach this Stage. */
  private idleWords(): string {
    const status = this.channel?.status();
    return status === 'refused' ? 'THIS STAGE HAS THE WRONG KEY\nopen it from the Deck again' : status === 'taken' ? 'ANOTHER STAGE HAS THIS ROOM' : status === 'connecting' ? 'FINDING THE ROOM ...' : 'WAITING FOR THE HOST';
  }

  private open(now: number, seconds: number | null): void {
    // Already open: only how long for changes. Nobody loses their place.
    if (this.phase === 'lobby') {
      this.closes = seconds === null ? null : now + seconds * 1000;
      return;
    }
    this.hooks.end();
    this.hooks.stage.reset(0);
    this.lobby.open();
    this.fake.opened();
    this.roster = [];
    this.pinged.clear();
    this.restUntil = 0;
    this.closes = seconds === null ? null : now + seconds * 1000;
    this.phase = 'lobby';
    this.chips.replaceChildren(...this.lobby.entrants.map((e) => this.chip(e)).reverse());
    this.sign.hidden = false;
    this.chips.hidden = false;
  }

  private start(): void {
    this.roster = this.lobby.close().slice();
    this.round++;
    this.hooks.stage.reset(this.roster.length);
    this.dress();
    const watch = this.roster.findIndex((e) => e.user === this.me);
    this.hooks.begin(this.roster.length, `${this.hooks.seed}-r${this.round}`, watch, watch >= 0 ? this.roster[watch].look : null);
    this.phase = 'race';
    this.sign.hidden = true;
    this.chips.hidden = true;
  }

  /** A few times a second, whether or not the page is being drawn: the chat, the clock, and word to the host. */
  private turn(now: number): void {
    // By the clock on the wall: a page that was not looked at for a while has the same chat.
    const dt = Math.min(2, (now - this.lastNow) / 1000);
    this.lastNow = now;
    for (const line of this.fake.lines(dt, this.lobby.racing)) this.say(line);
    const last = this.hooks.tick();

    if (this.phase === 'lobby') {
      const left = this.closes === null ? null : Math.max(0, (this.closes - now) / 1000);
      const waiting = this.lobby.waiting.length;
      this.sign.textContent = `LOBBY   !play to join${left === null ? '' : `   ${Math.ceil(left)} s`}\n${this.lobby.entrants.length} of ${this.lobby.cap} in${waiting > 0 ? `   ${waiting} for the next race` : ''}`;
      if (left !== null && left <= 0) {
        // Nobody to race: wait for somebody.
        if (this.lobby.entrants.length === 0) this.closes = now + 5000;
        else this.start();
      }
    } else if (this.phase === 'race' && last?.over) {
      this.phase = 'result';
      this.restUntil = now + TUNING.lobbyRestSeconds * 1000;
    } else if (this.phase === 'result' && this.auto && now > this.restUntil) {
      this.open(now, this.hooks.lobbySeconds);
    } else if (this.phase === 'idle') {
      this.sign.textContent = this.idleWords();
    }
    for (const [marble, until] of this.pinged) if (now > until) this.pinged.delete(marble);
    this.tell(now);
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
