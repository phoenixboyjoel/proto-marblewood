import type { CardName } from './cards.ts';
import type { ChatLine } from './chat.ts';
import type { EventName } from './events.ts';
import type { Entrant } from './lobby.ts';
import type { MarbleLook } from './looks.ts';
import type { HypeShown, VoteShown } from './vote.ts';

/**
 * What a Deck, a Stage and whatever hears the chat say to the channel, and it to them. The
 * channel (channel.ts) holds the lobby and decides when a race begins; a Stage runs the race and
 * says how it went; a Deck asks for things and is shown how they stand.
 *
 * With a room server the channel is in the room (edge/src/room.ts) and these travel over a
 * WebSocket each. With none it is in the Stage's own page, and a Deck reaches it over a
 * BroadcastChannel, in the same browser only. The messages are the same either way.
 */
export const roomChannel = (room: string): string => `marblewood-room-${room}`;

/** A room's code as it may be in an address: letters, digits and dashes, 32 at most. */
export const cleanRoom = (room: string): string =>
  room
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 32);

/** From the Deck to the Stage. */
/**
 * A way a Stage's picture is taken that a host may ask for (stage.ts): by the race camera, from
 * high over the leaders, or by a hand at the Stage itself. Not a viewer's own marble: a Stage a
 * host runs has none.
 */
export type StageView = 'race' | 'high' | 'free';
export const STAGE_VIEWS: readonly StageView[] = ['race', 'high', 'free'];

export type DeckMessage =
  /** A Deck has opened and wants to know how things stand. */
  | { type: 'hello' }
  /** Open the lobby, for so many seconds or, with null, until the host starts the race. */
  | { type: 'open'; seconds: number | null }
  /** Close the lobby and run the race with whoever is in. */
  | { type: 'start' }
  /** Stop the race being run, or shut the lobby, and wait. */
  | { type: 'end' }
  /** Whether a new lobby opens by itself once a result has stood a while. */
  | { type: 'auto'; on: boolean }
  /** Take a viewer out, and keep them out for as long as the Stage is open. */
  | { type: 'kick'; user: string }
  /** Point a viewer's marble out, as `!me` does. */
  | { type: 'point'; user: string }
  /** Call a crowd event in the race being run. */
  | { type: 'event'; name: EventName }
  /** Open a vote between crowd events now, where the Stage has two it could run. Not `vote`: that is what the channel tells a Stage. */
  | { type: 'ballot' }
  /** Race a different course. The Stage loads it. */
  | { type: 'course'; query: string }
  /** How the Stage's picture is to be taken. Asked for again, the free view goes back to the leaders. */
  | { type: 'view'; view: StageView }
  /** Whether a close finish gets the photo, the slowed replay and the nearer camera on the final leg. Off until a host turns it on. */
  | { type: 'finish'; on: boolean }
  /** Join the room to a Twitch channel's chat, or leave it. Only a room on a server can: the answer to joining is a TwitchLink. */
  | { type: 'twitch'; connect: boolean };

/**
 * From the room to the Deck that asked to join a Twitch channel: where to send the host to agree
 * to it on Twitch, or why it cannot be done.
 */
export interface TwitchLink {
  type: 'twitch-url';
  url: string | null;
  why: string;
}

export type Phase = 'idle' | 'lobby' | 'race' | 'result';

/** From the channel to a Deck, about once a second and when something changes: everything a host is shown. */
export interface StageState {
  type: 'state';
  /** Whether a Stage is there. Without one the lobby still fills, and there is nothing to race it on. */
  stage: boolean;
  /** Where the chat is coming from: the stand-in, or a Twitch channel the room has been joined to. */
  chat: 'stand-in' | 'twitch';
  /** The Twitch channel's login, when the room has been joined to one by its owner agreeing to it. */
  twitch: string | null;
  /** Whether Twitch is sending that channel's chat now. It is asked to only while there is a lobby or a race. */
  hearing: boolean;
  /** Why Twitch would not send it when last asked, in Twitch's words; empty when it did not say no. */
  refused: string;
  phase: Phase;
  /** The course the Stage has, as its part of the address: `course=grand`, `scenario=wide`. Empty with no Stage. */
  course: string;
  cap: number;
  auto: boolean;
  /** Seconds until the lobby closes; null when it is open until the host starts the race, or not open. */
  left: number | null;
  /** In the lobby, who is in; in a race, who each marble is, in marble order. */
  entrants: { user: string; name: string; colours: [string, string, string] }[];
  /** How many have joined for the race after this one. */
  waiting: number;
  /** In a race: seconds since it began, how many are home, and the first three home by name. */
  raceSeconds: number;
  home: number;
  podium: string[];
  /** The vote that is open, or null. */
  vote: VoteShown | null;
  /** Whether a vote could be opened now: a race is on, none is open, and the Stage has two events it could run. */
  canVote: boolean;
  /** The events the Stage says its course could run now. Absent from a room older than this, which says nothing of it. */
  can?: EventName[];
  /** The hype meter of the race being run, or null. */
  hype: HypeShown | null;
  /** How the host last asked for the Stage's picture to be taken; null when they have not, and the Stage is as its own address and keys have it. Absent from a room older than this. */
  view?: StageView | null;
  /** Whether the host has turned the close finish on (`finish`); null when they have not said, and the Stage is as its own address has it. Absent from a room older than this. */
  finish?: boolean | null;
  health: {
    fps: number;
    stepP95: number;
    lateTicks: number;
    ticks: number;
    gpu: string;
    software: boolean;
    contextLost: boolean;
    audio: string;
  };
}

/** From whatever hears the chat to the channel: what was said. The stand-in chat now, Twitch later. */
export interface ChatMessage {
  type: 'chat';
  lines: ChatLine[];
}

/** From the Stage to the channel, about once a second and at once when a race is over. */
export interface StageReport {
  type: 'report';
  course: string;
  /** How many marbles this Stage can draw in one race. */
  cap: number;
  /** Which race this is about, as the channel numbered it. 0 when there is none. */
  round: number;
  over: boolean;
  raceSeconds: number;
  home: number;
  /** The first three home, as marbles. */
  podium: number[];
  /** The crowd events that could be called now: only the Stage knows what its course has, and whether one is up. */
  callable: EventName[];
  /** The Stage's reckoning of the seconds until the first marble is home. */
  ahead: number;
  health: StageState['health'];
}

/** From the channel to the Stage. */
export type ToStage =
  /** No lobby and no race. */
  | { type: 'idle' }
  /** The lobby as it stands: sent when it opens, when its clock is set, and to a Stage that has just arrived. `left` is seconds until it closes, or null for until the host starts the race. */
  | { type: 'lobby'; left: number | null; entrants: Entrant[]; waiting: number }
  /** More have joined, in this order, after everybody already in. */
  | { type: 'joined'; entrants: Entrant[]; left: number | null; waiting: number }
  /** Somebody in the open lobby changed their look. */
  | { type: 'look'; user: string; look: MarbleLook }
  /** Somebody was taken out of the open lobby. */
  | { type: 'gone'; user: string }
  /** Race these, each marble the entrant in its place. */
  | { type: 'run'; round: number; roster: Entrant[] }
  /** Point a marble out. */
  | { type: 'point'; marble: number }
  /** What a marble in the race is called from now on: nothing, when its viewer was taken out. */
  | { type: 'named'; marble: number; name: string }
  /** Call a crowd event in the race. */
  | { type: 'event'; name: EventName }
  /** A viewer plays one of their marble's cards. Sent once for each card of each marble; the race says whether it is still held. */
  | { type: 'card'; marble: number; card: CardName }
  /** A vote has opened, or its count has changed. */
  | ({ type: 'vote' } & VoteShown)
  /** The vote is over. `winner` is what it chose, which follows as an event, or null when nobody voted or nothing voted for can be run any more. */
  | { type: 'voted'; winner: EventName | null; counts: number[] }
  /** The hype meter of the race being run: sent as the race begins and whenever it moves. */
  | ({ type: 'hype' } & HypeShown)
  /** Load a different course. */
  | { type: 'course'; query: string }
  /** Take the picture this way from now on: the host asked. */
  | { type: 'view'; view: StageView }
  /** Show a close finish with the photo, the slowed replay and the nearer final-leg camera, or not: the host asked. */
  | { type: 'finish'; on: boolean }
  /** Where the chat is coming from. With a real one the Stage keeps its stand-in quiet: what it sent would not be read. */
  | { type: 'source'; twitch: boolean };

/** Everything that travels between the pages and the channel. */
export type Wire = DeckMessage | StageState | ChatMessage | StageReport | ToStage | TwitchLink;
