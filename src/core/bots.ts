import { CARDS, CARDS_PER_RACE, type CardName } from './cards.ts';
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
