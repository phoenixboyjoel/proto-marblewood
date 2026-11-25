import { COLOURS, type ChatLine } from './chat.ts';
import { PATTERNS } from './looks.ts';
import { PRNG } from './rng.ts';
import { TUNING } from './tuning.ts';

/**
 * A stand-in for a channel's chat: made-up viewers who say what real ones would, so the lobby
 * and the Stage can be built and looked at before there is a Twitch application to read a real
 * chat with. Most join while the lobby is open, a few set their marble first, a few turn up
 * late, some ask to be pointed out during the race, and all of them chatter, which is dropped.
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
}

export class FakeChat {
  private readonly rng: PRNG;
  private readonly chatters: Chatter[] = [];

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
      this.chatters.push({ user, name, played: false });
    }
  }

  private pick<T>(from: readonly T[]): T {
    return from[Math.floor(this.rng.next() * from.length) % from.length];
  }

  /** A lobby has opened: nobody has asked to play in it yet. */
  opened(): void {
    for (const chatter of this.chatters) chatter.played = false;
  }

  /** What was said in the last `dt` seconds, while the lobby is open or while a race is run. */
  lines(dt: number, racing: boolean): ChatLine[] {
    const out: ChatLine[] = [];
    const say = (chatter: Chatter, text: string): void => {
      out.push({ user: chatter.user, name: chatter.name, text });
    };
    for (const chatter of this.chatters) {
      if (!chatter.played) {
        // Most of them in the first half of a lobby; a straggler now and then once the race is on.
        if (this.rng.next() < (racing ? TUNING.chatLateJoin : TUNING.chatJoin) * dt) {
          if (this.rng.next() < TUNING.chatDressShare) say(chatter, `!marble ${this.pick(Object.keys(COLOURS))} ${this.pick(PATTERNS)}`);
          say(chatter, '!play');
          chatter.played = true;
        }
      } else if (racing && this.rng.next() < TUNING.chatPing * dt) {
        say(chatter, '!me');
      }
    }
    if (this.chatters.length > 0 && this.rng.next() < TUNING.chatChatter * dt) say(this.pick(this.chatters), this.pick(CHATTER));
    return out;
  }
}
