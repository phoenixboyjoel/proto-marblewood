import { CARDS, CARDS_PER_RACE, type CardName } from './cards.ts';
import { EVENTS, type EventName } from './events.ts';
import { PRNG } from './rng.ts';
import type { Race } from './world.ts';

/**
 * Stand-ins for viewers: every marble takes cards at random and plays each at a marker chosen at
 * random. Nobody plays well, which is the point. A card that changes results in these hands is
 * strong; one that does nothing here may still be worth something to a player who times it.
 */
export class CardBots {
  /** What each marble was dealt. The race's own list empties as cards are armed. */
  readonly dealt: CardName[][] = [];
  private readonly plans: { card: CardName; marker: number; armed: boolean }[][] = [];
  private readonly race: Race;

  constructor(race: Race, seed: string | number, deal: readonly CardName[] = CARDS) {
    this.race = race;
    const rng = new PRNG(`${seed}-bots`);
    const markers = race.track.markers.length;
    for (let i = 0; i < race.count; i++) {
      const deck = deal.slice();
      const cards: CardName[] = [];
      for (let k = 0; k < CARDS_PER_RACE && deck.length > 0; k++) cards.push(deck.splice(Math.floor(rng.next() * deck.length), 1)[0]);
      this.dealt.push(cards);
      this.plans.push(cards.map((card) => ({ card, marker: Math.floor(rng.next() * Math.max(1, markers)), armed: false })));
      race.setLoadout(i, cards);
    }
  }

  /** Once a tick: arm each card when its marble has reached the marker before the one it chose. */
  step(): void {
    for (let i = 0; i < this.plans.length; i++) {
      for (const plan of this.plans[i]) {
        if (plan.armed || this.race.markersPassed[i] < plan.marker) continue;
        plan.armed = true;
        this.race.arm(i, plan.card);
      }
    }
  }
}

/**
 * A stand-in for the crowd: whenever the signboard is free it calls an event at random from
 * those allowed. Events the track has nothing for are passed over.
 */
/** What a stand-in crowd needs of a race: a marble race and a regatta both have it. */
export interface Callable {
  readonly event: unknown;
  readonly finishOrder: readonly number[];
  readonly count: number;
  readonly tick: number;
  callEvent(name: EventName): boolean;
}

export class EventBots {
  private readonly rng: PRNG;
  private readonly race: Callable;
  private readonly allowed: readonly EventName[];

  constructor(race: Callable, seed: string | number, allowed: readonly EventName[] = EVENTS) {
    this.race = race;
    this.rng = new PRNG(`${seed}-events`);
    this.allowed = allowed;
  }

  /** Once a tick. */
  step(): void {
    if (this.race.event || this.race.finishOrder.length >= this.race.count) return;
    // About one try a second; a call during the cooldown is simply refused.
    if (this.race.tick % 60 !== 0) return;
    const first = Math.floor(this.rng.next() * this.allowed.length);
    for (let k = 0; k < this.allowed.length; k++) {
      if (this.race.callEvent(this.allowed[(first + k) % this.allowed.length])) return;
    }
  }
}
