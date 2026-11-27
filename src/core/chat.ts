import { DEALT, type CardName } from './cards.ts';
import { PATTERNS, type Pattern } from './looks.ts';

/**
 * What a viewer can say in chat that Marblewood acts on. A line that is not one of these is
 * dropped where it is read and kept nowhere.
 *
 * A line is the shape a chat message arrives in, whoever sends it: the stand-in chat
 * (chatters.ts) now, Twitch later. `user` is the login, which is who they are; `name` is what
 * is shown.
 */
export interface ChatLine {
  user: string;
  name: string;
  text: string;
}

export type Command =
  | { command: 'play' }
  | { command: 'me' }
  | { command: 'marble'; colour: string | null; pattern: Pattern | null }
  /** A vote for a choice on the vote board, counted from 1 as it is there. The word is a working one: TODO(joel). */
  | { command: 'vote'; choice: number }
  /** Nothing but being there: it fills the hype meter. The word is a working one: TODO(joel). */
  | { command: 'cheer' }
  /** Play one of the cards a racer holds: `!boost`, `!hop`. The words are the cards' working ids: TODO(joel). */
  | { command: 'card'; card: CardName };

/** Colour words `!marble` takes, as #rrggbb. A colour may also be given as #rrggbb. */
export const COLOURS: Record<string, string> = {
  red: '#d8362b',
  orange: '#f07a1c',
  yellow: '#f2c81c',
  gold: '#e0a72a',
  green: '#2f9d4a',
  lime: '#8fd036',
  teal: '#1fa39a',
  cyan: '#2cc4e0',
  blue: '#2a6fd6',
  navy: '#1d2a66',
  purple: '#7a3fc4',
  violet: '#9a5cf0',
  pink: '#f06aa8',
  magenta: '#d62f9c',
  brown: '#8a5a2b',
  white: '#f6f1e4',
  grey: '#9aa0a8',
  gray: '#9aa0a8',
  black: '#2c2118',
};

/** Other things a pattern is called. */
const ALSO: Record<string, Pattern> = { cat: 'catseye', cats: 'catseye', catseye: 'catseye', "cat's-eye": 'catseye', 'cats-eye': 'catseye', onion: 'onionskin', bands: 'banded', band: 'banded', speckle: 'speckled', spots: 'speckled', steel: 'steelie', metal: 'steelie', wooden: 'wood', bead: 'wood' };

const HEX = /^#[0-9a-f]{6}$/;

/** The command in a line of chat, or null if there is none. A command is the first word, and starts with `!`. */
export function parse(text: string): Command | null {
  const words = text.trim().toLowerCase().split(/\s+/);
  if (words[0] === '!play') return { command: 'play' };
  if (words[0] === '!me') return { command: 'me' };
  if (words[0] === '!cheer') return { command: 'cheer' };
  const card = DEALT.find((name) => words[0] === `!${name}`);
  if (card) return { command: 'card', card };
  if (words[0] === '!vote') {
    // A whole number and nothing else: `!vote 2`. Which numbers there are is the vote's to say.
    const choice = /^[1-9]$/.test(words[1] ?? '') ? Number(words[1]) : 0;
    return choice > 0 ? { command: 'vote', choice } : null;
  }
  if (words[0] !== '!marble') return null;
  let colour: string | null = null;
  let pattern: Pattern | null = null;
  // A colour and a pattern, either way round, either left out. A word that is neither is passed over.
  for (const word of words.slice(1, 5)) {
    if (colour === null && (word in COLOURS || HEX.test(word))) colour = COLOURS[word] ?? word;
    else if (pattern === null) pattern = PATTERNS.find((p) => p === word) ?? ALSO[word] ?? null;
  }
  return { command: 'marble', colour, pattern };
}

/**
 * A name as it may be shown on a Stage: letters, digits and underscores, 25 at most, as a Twitch
 * login is. This is the shape only. A list of names that are not shown at all, and a streamer's
 * own bans, are not here yet.
 */
export function cleanName(name: string): string {
  return name.replace(/[^A-Za-z0-9_]/g, '').slice(0, 25);
}
