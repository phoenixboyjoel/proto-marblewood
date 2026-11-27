import { DEALT, type CardName } from './cards.ts';
import { COLOURS, type ChatLine } from './chat.ts';
import { PATTERNS } from './looks.ts';
import { PRNG } from './rng.ts';
import { TUNING } from './tuning.ts';

/**
 * A stand-in for a channel's chat: made-up viewers who say what real ones would, so the lobby
 * and the Stage can be built and looked at before there is a Twitch application to read a real
 * chat with. Most join while the lobby is open, a few set their marble first, a few turn up
 * late, some ask to be pointed out during the race, and all of them chatter, which is dropped.
 * When a vote is open most of them vote, leaning one way as a crowd does, and now and then one
 * cheers. One who is racing plays the cards they hold, whenever.
 *
 * It is not part of a race and is not reproducible: what it says depends on when it is asked.
 * The names are made of two word lists and are nobody's.
 */
const FIRST = ['mossy', 'brisk', 'quiet', 'lucky', 'rusty', 'sunny', 'tidy', 'woolly', 'amber', 'cobalt', 'dusty', 'frosty', 'gentle', 'hazel', 'jolly', 'misty', 'nimble', 'plucky', 'salty', 'velvet'];
const SECOND = ['otter', 'pebble', 'lantern', 'acorn', 'badger', 'comet', 'ferret', 'heron', 'kettle', 'marrow', 'nettle', 'osprey', 'pickle', 'quill', 'rook', 'sparrow', 'thimble', 'walnut', 'yarrow', 'bramble'];
/** Things said that are not commands. They are here to be dropped. */
const CHATTER = ['gl all', 'lets go', 'first', 'that loop though', 'o7', 'gg', 'come on', 'not again', 'so close'];

interface Chatter {
  user: string;
  name: string;
  /** Said `!play` for the race now open or running. */
  played: boolean;
  /** Voted in the vote now open, and cheered since the lobby last opened. */
  voted: boolean;
  cheered: boolean;
  /** The cards they have not played in the race now open or running. */
  held: CardName[];
}

export class FakeChat {
  private readonly rng: PRNG;
  private readonly chatters: Chatter[] = [];
  /** How many choices the open vote has, and how much this crowd likes each. */
  private choices = 0;
  private lean: number[] = [];

  constructor(seed: string, count: number) {
    this.rng = new PRNG(`${seed}-chat`);
    const taken = new Set<string>();
    while (this.chatters.length < count) {
      const a = this.pick(FIRST);
      const b = this.pick(SECOND);
      const tail = this.rng.next() < 0.5 ? String(Math.floor(this.rng.next() * 99)) : '';
      const name = `${a[0].toUpperCase()}${a.slice(1)}${b[0].toUpperCase()}${b.slice(1)}${tail}`;
      const user = name.toLowerCase();
      if (taken.has(user)) continue;
      taken.add(user);
      this.chatters.push({ user, name, played: false, voted: false, cheered: false, held: [] });
    }
  }

  private pick<T>(from: readonly T[]): T {
    return from[Math.floor(this.rng.next() * from.length) % from.length];
  }

  /** A lobby has opened: nobody has asked to play in it yet. */
  opened(): void {
    for (const chatter of this.chatters) {
      chatter.played = false;
      chatter.cheered = false;
      chatter.held = [...DEALT];
    }
  }

  /** Which choice one of this crowd votes for, from 1: more of them for what the crowd leans to. */
  private choose(): number {
    let at = this.rng.next() * this.lean.reduce((a, b) => a + b, 0);
    for (let k = 0; k < this.lean.length; k++) {
      at -= this.lean[k];
      if (at < 0) return k + 1;
    }
    return this.lean.length;
  }

  /**
   * What was said in the last `dt` seconds, while the lobby is open or while a race is run.
   * `vote` is how many choices the open vote has, or 0 when none is open.
   */
  lines(dt: number, racing: boolean, vote = 0): ChatLine[] {
    const out: ChatLine[] = [];
    const say = (chatter: Chatter, text: string): void => {
      out.push({ user: chatter.user, name: chatter.name, text });
    };
    if (vote !== this.choices) {
      // A new vote: nobody has voted in it, and the crowd has a mind of its own about it.
      this.choices = vote;
      this.lean = Array.from({ length: vote }, () => 0.15 + this.rng.next());
      for (const chatter of this.chatters) chatter.voted = false;
    }
    for (const chatter of this.chatters) {
      if (vote > 0 && !chatter.voted && this.rng.next() < TUNING.chatVote * dt) {
        say(chatter, `!vote ${this.choose()}`);
        chatter.voted = true;
      }
      if (racing && !chatter.cheered && this.rng.next() < TUNING.chatCheer * dt) {
        say(chatter, '!cheer');
        chatter.cheered = true;
      }
      if (!chatter.played) {
        // Most of them in the first half of a lobby; a straggler now and then once the race is on.
        if (this.rng.next() < (racing ? TUNING.chatLateJoin : TUNING.chatJoin) * dt) {
          if (this.rng.next() < TUNING.chatDressShare) say(chatter, `!marble ${this.pick(Object.keys(COLOURS))} ${this.pick(PATTERNS)}`);
          say(chatter, '!play');
          chatter.played = true;
        }
      } else if (racing && this.rng.next() < TUNING.chatPing * dt) {
        say(chatter, '!me');
      } else if (racing && chatter.held.length > 0 && this.rng.next() < TUNING.chatCard * dt) {
        // At no moment in particular: nobody in a stand-in chat plays well.
        say(chatter, `!${chatter.held.splice(Math.floor(this.rng.next() * chatter.held.length) % chatter.held.length, 1)[0]}`);
      }
    }
    if (this.chatters.length > 0 && this.rng.next() < TUNING.chatChatter * dt) say(this.pick(this.chatters), this.pick(CHATTER));
    return out;
  }
}
