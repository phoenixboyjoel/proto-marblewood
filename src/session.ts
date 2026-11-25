import type { ChatLine } from './core/chat.ts';
import { FakeChat } from './core/chatters.ts';
import { Lobby, type Entrant } from './core/lobby.ts';
import type { MarbleLook } from './core/looks.ts';
import { TUNING } from './core/tuning.ts';
import type { Stage } from './render/stage.ts';
import type { TickMessage } from './sim/worker.ts';
import { swatch } from './yours.ts';

/**
 * A channel's evening, on one page: a lobby opens, viewers join from chat, the race runs with
 * whoever is in, the result stands a while, and the lobby opens again. Here the chat is the
 * stand-in (core/chatters.ts) and, for a visitor at the page, a box to type in as one more
 * viewer. The lobby itself (core/lobby.ts) does not know which.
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
  /** Run a race of `n` marbles. `watch` is the visitor's own marble, or -1, and `look` what it wears. */
  begin: (n: number, seed: string, watch: number, look: MarbleLook | null) => void;
  /** Drop the race that was run. */
  end: () => void;
}

const SIGN = 'font:600 17px/1.5 system-ui,sans-serif;color:#3a2a12;background:#f6e6c4;border:3px solid #8a5a1e;border-radius:10px;box-shadow:0 5px 0 #5e3d12;';

export class Session {
  private readonly hooks: Hooks;
  private readonly lobby: Lobby;
  private readonly fake: FakeChat;
  private round = 0;
  /** Who each marble is in the race being run. */
  private roster: Entrant[] = [];
  private closes = 0;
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
    this.open(performance.now());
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

  /** What an entrant in the race being run is called. Null if there is no such entrant. */
  name(entrant: number): string | null {
    return this.roster[entrant]?.name ?? null;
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
    if (event.type === 'ping') {
      this.hooks.stage.ping(event.index, TUNING.pingSeconds);
      this.pinged.set(event.index, performance.now() + TUNING.pingSeconds * 1000);
    }
  }

  private open(now: number): void {
    this.hooks.end();
    this.hooks.stage.reset(0);
    this.lobby.open();
    this.fake.opened();
    this.roster = [];
    this.pinged.clear();
    this.restUntil = 0;
    this.closes = now + this.hooks.lobbySeconds * 1000;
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
    this.sign.hidden = true;
    this.chips.hidden = true;
  }

  /** Once a frame: hear the chat, run the lobby's clock, and put the names where their marbles are. */
  frame(now: number, last: TickMessage | null): void {
    // By the clock on the wall, not by frames: a page drawing slowly has the same chat.
    const dt = Math.min(2, (now - this.lastNow) / 1000);
    this.lastNow = now;
    for (const line of this.fake.lines(dt, this.lobby.racing)) this.say(line);

    if (!this.lobby.racing) {
      const left = Math.max(0, (this.closes - now) / 1000);
      const waiting = this.lobby.waiting.length;
      this.sign.textContent = `LOBBY   !play to join   ${Math.ceil(left)} s\n${this.lobby.entrants.length} of ${this.lobby.cap} in${waiting > 0 ? `   ${waiting} for the next race` : ''}`;
      if (left <= 0) {
        // Nobody to race: wait for somebody.
        if (this.lobby.entrants.length === 0) this.closes = now + 5000;
        else this.start();
      }
    } else if (last?.over) {
      if (this.restUntil === 0) this.restUntil = now + TUNING.lobbyRestSeconds * 1000;
      else if (now > this.restUntil) this.open(now);
    }

    // Names on the Stage: the leaders, and whoever asked to be pointed out.
    const named = new Map<number, string>();
    if (this.lobby.racing && last) {
      for (const marble of last.leaders.slice(0, TUNING.namedLeaders)) if (this.roster[marble]) named.set(marble, this.roster[marble].name);
      for (const [marble, until] of this.pinged) {
        if (now > until) this.pinged.delete(marble);
        else if (this.roster[marble]) named.set(marble, this.roster[marble].name);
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
