import type { EventName } from './events.ts';

/**
 * What a Deck and a Stage say to each other. In docs/design.md they both talk to the channel's
 * room, on a server; in the prototype there is no server, and they talk to each other directly
 * over a BroadcastChannel, which reaches other pages of the same site in the same browser and
 * nothing else. So this is the shape of the messages and not how they will travel: there is no
 * login, no role and no stage key here, and none is needed while both pages are one person's.
 */
export const roomChannel = (room: string): string => `marblewood-room-${room}`;

/** A room's code as it may be in an address: letters, digits and dashes, 32 at most. */
export const cleanRoom = (room: string): string =>
  room
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 32);

/** From the Deck to the Stage. */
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
  /** Race a different course. The Stage loads it, and whoever was waiting has to join again. */
  | { type: 'course'; query: string };

export type Phase = 'idle' | 'lobby' | 'race' | 'result';

/** From the Stage to the Deck, a few times a second: everything a host is shown. */
export interface StageState {
  type: 'state';
  phase: Phase;
  /** The course being raced, as its part of the address: `course=grand`, `scenario=wide`. */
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
