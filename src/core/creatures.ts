import type { EventName } from './events.ts';
import { TUNING } from './tuning.ts';

/**
 * The rare set pieces at sea (rule 11, and Step 7 of `docs/plan-ships.md`): the kraken, the
 * white whale, the sea serpent, the sirens and the hurricane. Each is a crowd event like the
 * weather, announced before it acts and acting on a place, never on a named boat, but a vote
 * never offers one: the hype meter calls one when it can, a host may, and a race has one at
 * most, and only while the leaders are in the stretch of the course it is for (`rareFrom`).
 * Each lets go of every boat it takes (rule 13), and every number is in `TUNING.rare`.
 *
 * - `kraken`: a hold. Its arms rise in a band across the course where the leaders will be; each
 *   boat that sails into the band is held there, and when a share of the fleet is held, or after
 *   a while, they are all thrown on together. The one set piece that mixes the fleet, as a
 *   whirlpool does (rule 13: what mixes a regatta is a hold).
 * - `whale`: surfaces broadside across the leaders' line, throwing aside the boats over it, lies
 *   there as a solid body for a few seconds that the boats steer round, and dives.
 * - `serpent`: swims across the lake through the leaders' line; its body pushes the boats it
 *   meets aside, the way it is swimming.
 * - `sirens`: sing from a rock beside the course ahead of the leaders; a boat within hearing
 *   steers for the rock until it is close, then remembers itself and sails on.
 * - `hurricane`: the finale. The wind turns round the middle of the lake, so a boat on one side
 *   of it has a fair wind and one on the other must beat.
 */
export const RARE_SEA = ['kraken', 'whale', 'serpent', 'sirens', 'hurricane'] as const;
export type RareName = (typeof RARE_SEA)[number];
export const isRare = (name: string): name is RareName => (RARE_SEA as readonly string[]).includes(name);

const C = TUNING.rare;
const ticks = (seconds: number): number => Math.round(seconds * TUNING.simHz);

interface Spot {
  x: number;
  z: number;
}

/** A place on the course and which way the course runs there. */
interface Along extends Spot {
  dir: number;
}

/** What a set piece is told when it is called: where the race stands and the lake it is on. */
export interface CallAt {
  /** How far along the course the leader has come, and the whole course. */
  lead: number;
  length: number;
  /** Where the leaders will be in so many seconds. */
  ahead: (seconds: number) => Spot;
  /** The place so far along the course. */
  along: (made: number) => Along;
}

/** What the Stage draws of a set piece. */
export interface CreatureSky {
  /** The kraken's band: middle, the way the course runs, and 0 announced, 1 holding, 2 letting go; then how many it holds. */
  kraken: [number, number, number, number, number] | null;
  /** The river kraken's arms, as its race has them (`armSky` in rafts.ts): for each, its base, the way it runs, the way the river runs, and its length, ten numbers. */
  arms?: number[];
  /** The whale: middle, the way its body lies, and 0 announced (a spout), 1 surfaced, 2 diving, with how far through that it is. */
  whale: [number, number, number, number, number] | null;
  /** The serpent: its body from head to tail, x and z each, and the way it swims; empty while it is not in the water. */
  serpent: number[];
  serpentDir: number;
  /** The sirens' rock, and 0 announced, 1 singing. */
  sirens: [number, number, number] | null;
  /** The hurricane: its middle, its radius, and 0 announced, 1 blowing. */
  hurricane: [number, number, number, number] | null;
}

export class Creatures {
  private readonly count: number;
  private readonly lake: { x0: number; x1: number; z0: number; z1: number };
  /** Shared with the weather: a boat's push, and ticks its sail has no drive. */
  private readonly push: Float64Array;
  private readonly rocked: Int32Array;
  /** Whether this race has had its set piece. */
  had = false;
  /** Ticks each boat is held by the kraken, 0 for those it does not hold. */
  readonly seized: Uint8Array;
  /** Boats the sirens have let go of: once close to the rock a boat is not lured again. */
  private readonly freed: Uint8Array;
  private kraken: (Along & { made: number; first: number; let: number; holding: number; full: number }) | null = null;
  private whale: (Spot & { dir: number; surfaced: number }) | null = null;
  private serpent: { from: Spot; dir: number; head: number; trail: Spot[] } | null = null;
  private sirens: Spot | null = null;
  private hurricane: (Spot & { radius: number }) | null = null;
  /** What they did, for the report. */
  boatsSeized = 0;
  boatsThrown = 0;
  boatsLured = 0;

  constructor(count: number, lake: { x0: number; x1: number; z0: number; z1: number }, push: Float64Array, rocked: Int32Array) {
    this.count = count;
    this.lake = lake;
    this.push = push;
    this.rocked = rocked;
    this.seized = new Uint8Array(count);
    this.freed = new Uint8Array(count);
  }

  /** Whether a set piece may be called: none yet this race, and the leaders in the stretch it is for. */
  canCall(name: EventName, share: number): boolean {
    if (!isRare(name) || this.had) return false;
    const [from, to] = name === 'hurricane' ? C.hurricaneFrom : C.rareFrom;
    return share >= from && share <= to;
  }

  /** How long it may last at most. It may end sooner: the kraken when it has let go, the serpent when it has crossed. */
  seconds(name: RareName): number {
    return name === 'kraken' ? C.krakenReach + C.krakenMost + C.krakenSink : name === 'whale' ? C.whaleSeconds + C.whaleDive : name === 'serpent' ? C.serpentMost : name === 'sirens' ? C.sirenSeconds : C.hurricaneSeconds;
  }

  call(name: RareName, at: CallAt): void {
    this.had = true;
    const soon = TUNING.eventAnnounceSeconds;
    const pace = TUNING.boatSpeed * TUNING.weatherMadeGood;
    if (name === 'kraken') {
      // Across the course where the leaders will be a little after it rises.
      const made = Math.min(at.length - C.krakenDepth, at.lead + pace * (soon + C.krakenLead));
      this.kraken = { ...at.along(made), made, first: -1, let: -1, holding: 0, full: -1 };
    }
    if (name === 'whale') {
      const p = this.towards(at, soon + C.whaleLead);
      this.whale = { x: p.x, z: p.z, dir: p.dir + Math.PI / 2, surfaced: -1 };
    }
    if (name === 'serpent') {
      // From the wall on one side to the other, square across the course where the leaders will be.
      const p = this.towards(at, soon + C.serpentLead);
      // It starts as far off the course line as it swims while the leaders come to it, so they meet.
      const across = p.dir + Math.PI / 2;
      const reach = C.serpentSpeed * C.serpentLead;
      const from = this.inside({ x: p.x - Math.sin(across) * reach, z: p.z - Math.cos(across) * reach }, p, across);
      this.serpent = { from, dir: across, head: 0, trail: [] };
    }
    if (name === 'sirens') {
      // On a rock beside the course, ahead of the leaders, to the side with more water.
      const p = this.towards(at, soon + C.sirenLead);
      const side = p.x - (this.lake.x0 + this.lake.x1) / 2 > 0 ? -1 : 1;
      const x = p.x + Math.cos(p.dir) * C.sirenOff * side;
      const z = p.z - Math.sin(p.dir) * C.sirenOff * side;
      this.sirens = { x: Math.max(this.lake.x0 + 1.5, Math.min(this.lake.x1 - 1.5, x)), z: Math.max(this.lake.z0 + 1.5, Math.min(this.lake.z1 - 1.5, z)) };
    }
    if (name === 'hurricane') {
      const x = (this.lake.x0 + this.lake.x1) / 2;
      const z = (this.lake.z0 + this.lake.z1) / 2;
      this.hurricane = { x, z, radius: Math.min(this.lake.x1 - this.lake.x0, this.lake.z1 - this.lake.z0) * C.hurricaneShare };
    }
  }

  /**
   * Where the leaders will be in `seconds`, and which way they will be going: by where they are
   * and the marks ahead (`ahead`), not the straight lines between the marks, which a boat
   * rounding a mark wide is units away from.
   */
  private towards(at: CallAt, seconds: number): Along {
    const p = at.ahead(seconds);
    const q = at.ahead(seconds + 0.5);
    const dir = Math.hypot(q.x - p.x, q.z - p.z) > 0.01 ? Math.atan2(q.x - p.x, q.z - p.z) : at.along(at.lead).dir;
    return { x: p.x, z: p.z, dir };
  }

  /** Walk back from `p` along `dir` to the lake's edge, a little in from it. */
  private inside(far: Spot, p: Spot, dir: number): Spot {
    const at = { ...far };
    const dx = Math.sin(dir);
    const dz = Math.cos(dir);
    for (let k = 0; k < 400; k++) {
      if (at.x > this.lake.x0 + 0.5 && at.x < this.lake.x1 - 0.5 && at.z > this.lake.z0 + 0.5 && at.z < this.lake.z1 - 0.5) break;
      at.x += dx * 0.5;
      at.z += dz * 0.5;
      if (Math.hypot(at.x - p.x, at.z - p.z) < 1) break;
    }
    return at;
  }

  /**
   * Once a tick while `name` is the event. `acting` once the announcement is over. Returns true when
   * it is over early.
   */
  step(name: RareName, tick: number, acting: boolean, where: (i: number) => Spot, made: (i: number) => number, racing: number[], ahead: (seconds: number) => Spot, untilActs: number): boolean {
    if (!acting) {
      // The whale's spout goes along with where the leaders will be when it surfaces: a few
      // seconds ahead, a boat about to round a mark is units from any guess made when it was called.
      if (name === 'whale' && this.whale) {
        const p = ahead(untilActs + C.whaleLead);
        this.whale.x = p.x;
        this.whale.z = p.z;
      }
      return false;
    }
    const dt = 1 / TUNING.simHz;
    if (name === 'kraken' && this.kraken) {
      const k = this.kraken;
      if (k.let >= 0) return tick >= k.let + ticks(C.krakenSink);
      let holding = 0;
      for (const i of racing) {
        const m = made(i);
        if (this.seized[i] === 0 && m >= k.made - C.krakenDepth / 2 && m <= k.made + C.krakenDepth / 2) {
          this.seized[i] = 1;
          this.boatsSeized++;
          if (k.first < 0) k.first = tick;
        }
        if (this.seized[i]) holding++;
      }
      k.holding = holding;
      // It lets go a while after a share of those still racing are held, as a whirlpool does, or
      // after a longer while: let go the moment the share was in, a dozen were held for a second.
      if (k.full < 0 && holding > 0 && holding >= C.krakenShare * racing.length) k.full = tick;
      if (holding > 0 && ((k.full >= 0 && tick - k.full >= ticks(C.krakenHold)) || tick - k.first >= ticks(C.krakenMost))) {
        k.let = tick;
        for (const i of racing) {
          if (!this.seized[i]) continue;
          this.seized[i] = 0;
          // Thrown on along the course, each a little differently.
          const spread = ((i * 2654435761) % 1000) / 1000 - 0.5;
          const a = k.dir + spread * C.krakenSpread;
          this.push[i * 2] += Math.sin(a) * C.krakenThrow;
          this.push[i * 2 + 1] += Math.cos(a) * C.krakenThrow;
          this.boatsThrown++;
        }
      }
      return false;
    }
    if (name === 'whale' && this.whale) {
      const w = this.whale;
      if (w.surfaced < 0) {
        // It breaches under the thickest knot of the leaders near where its spout was seen, and
        // the boats over it are thrown aside, away from its back.
        w.surfaced = tick;
        const leaders = racing.slice(0, Math.max(3, Math.ceil(racing.length * TUNING.weather.aimShare)));
        let best = -1;
        let most = 0;
        for (const i of leaders) {
          const p = where(i);
          if (Math.hypot(p.x - w.x, p.z - w.z) > C.whaleSnap) continue;
          let near = 0;
          for (const j of leaders) {
            const q = where(j);
            if (Math.hypot(p.x - q.x, p.z - q.z) <= C.whaleLength) near++;
          }
          if (near > most) {
            most = near;
            best = i;
          }
        }
        if (best >= 0) {
          const p = where(best);
          w.x = p.x;
          w.z = p.z;
        }
        for (const i of racing) {
          const p = where(i);
          const [along, across] = this.local(p, w, w.dir);
          if (Math.abs(along) > C.whaleLength + C.whaleBlast || Math.abs(across) > C.whaleWidth + C.whaleBlast) continue;
          const side = Math.sign(across) || 1;
          this.push[i * 2] += Math.cos(w.dir) * side * C.whaleThrow;
          this.push[i * 2 + 1] -= Math.sin(w.dir) * side * C.whaleThrow;
          this.rocked[i] = Math.max(this.rocked[i], ticks(C.whaleRock));
          this.boatsThrown++;
        }
      }
      if (tick - w.surfaced < ticks(C.whaleSeconds)) {
        // Lying there it is solid: a boat that comes against it is put out of it.
        for (const i of racing) {
          const p = where(i);
          const [along, across] = this.local(p, w, w.dir);
          if (Math.abs(along) > C.whaleLength || Math.abs(across) > C.whaleWidth) continue;
          const side = Math.sign(across) || 1;
          this.push[i * 2] += Math.cos(w.dir) * side * C.whaleShove * dt;
          this.push[i * 2 + 1] -= Math.sin(w.dir) * side * C.whaleShove * dt;
        }
      }
      return false;
    }
    if (name === 'serpent' && this.serpent) {
      const s = this.serpent;
      s.head += C.serpentSpeed * dt;
      const head = { x: s.from.x + Math.sin(s.dir) * s.head, z: s.from.z + Math.cos(s.dir) * s.head };
      // It swims in a wave: the body follows where the head has been.
      const sway = Math.sin(s.head * C.serpentWaves) * C.serpentSway;
      head.x += Math.cos(s.dir) * sway;
      head.z -= Math.sin(s.dir) * sway;
      s.trail.unshift(head);
      const keep = Math.ceil(C.serpentLength / (C.serpentSpeed * dt));
      if (s.trail.length > keep) s.trail.length = keep;
      for (const i of racing) {
        const p = where(i);
        for (let k = 0; k < s.trail.length; k += 6) {
          const b = s.trail[k];
          if (Math.hypot(p.x - b.x, p.z - b.z) > C.serpentReach) continue;
          // Pushed the way it swims, and a little out from its body.
          if (this.rocked[i] === 0) this.boatsThrown++;
          this.push[i * 2] += Math.sin(s.dir) * C.serpentShove * dt + (p.x - b.x) * C.serpentShove * dt;
          this.push[i * 2 + 1] += Math.cos(s.dir) * C.serpentShove * dt + (p.z - b.z) * C.serpentShove * dt;
          this.rocked[i] = Math.max(this.rocked[i], ticks(C.serpentRock));
          break;
        }
      }
      // Over when its tail has left the lake.
      const tail = s.trail[s.trail.length - 1];
      const out = (q: Spot): boolean => q.x < this.lake.x0 || q.x > this.lake.x1 || q.z < this.lake.z0 || q.z > this.lake.z1;
      return s.trail.length >= keep && out(tail) && out(head);
    }
    return false;
  }

  /** Where `p` is from `o` along `dir` and across it. */
  private local(p: Spot, o: Spot, dir: number): [number, number] {
    const dx = p.x - o.x;
    const dz = p.z - o.z;
    return [dx * Math.sin(dir) + dz * Math.cos(dir), dx * Math.cos(dir) - dz * Math.sin(dir)];
  }

  /** Where a boat lured by the sirens steers for, or null: within hearing, while they sing, until it comes close. */
  lure(i: number, x: number, z: number, singing: boolean): Spot | null {
    if (!singing || !this.sirens || this.freed[i]) return null;
    const d = Math.hypot(x - this.sirens.x, z - this.sirens.z);
    if (d > C.sirenReach) return null;
    if (d < C.sirenNear) {
      this.freed[i] = 1;
      this.boatsLured++;
      return null;
    }
    return this.sirens;
  }

  /** The way the wind blows here in the hurricane, or null outside it or when there is none. */
  windDir(x: number, z: number, blowing: boolean): number | null {
    const h = this.hurricane;
    if (!blowing || !h) return null;
    const dx = x - h.x;
    const dz = z - h.z;
    const r = Math.hypot(dx, dz);
    if (r > h.radius || r < 0.5) return null;
    // Round the middle, against the clock seen from above, and a little in towards it.
    return Math.atan2(dx, dz) + Math.PI / 2 + (C.hurricaneIn * Math.PI) / 180;
  }

  /** How strong the hurricane's wind is here, as a share of the usual: 1 outside it. */
  windAt(x: number, z: number, blowing: boolean): number {
    const h = this.hurricane;
    if (!blowing || !h || Math.hypot(x - h.x, z - h.z) > h.radius) return 1;
    return C.hurricaneWind;
  }

  /** What a boat steers round while it is there: the whale's back, as three discs, and the serpent's head. */
  solid(name: RareName | null, acting: boolean, tick: number): { x: number; z: number; radius: number }[] {
    if (!acting) return [];
    // The whale is solid as drawn, flukes and head too, and until it is half down: as three posts
    // a body's width apart, a boat sailed in under the flukes, which stand wider than its body.
    if (name === 'whale' && this.whale && this.whale.surfaced >= 0 && tick - this.whale.surfaced < ticks(C.whaleSeconds + C.whaleDive * 0.5)) {
      const w = this.whale;
      return C.whalePosts.map(([along, radius]) => ({ x: w.x + Math.sin(w.dir) * along, z: w.z + Math.cos(w.dir) * along, radius }));
    }
    return [];
  }

  end(): void {
    this.seized.fill(0);
    this.kraken = null;
    this.whale = null;
    this.serpent = null;
    this.sirens = null;
    this.hurricane = null;
  }

  sky(name: RareName | null, acting: boolean, tick: number): CreatureSky {
    const k = this.kraken;
    const w = this.whale;
    let whale: CreatureSky['whale'] = null;
    if (w) {
      if (!acting || w.surfaced < 0) whale = [w.x, w.z, w.dir, 0, 0];
      else {
        const t = (tick - w.surfaced) / TUNING.simHz;
        whale = t < C.whaleSeconds ? [w.x, w.z, w.dir, 1, Math.min(1, t / 0.8)] : [w.x, w.z, w.dir, 2, Math.min(1, (t - C.whaleSeconds) / C.whaleDive)];
      }
    }
    const s = this.serpent;
    return {
      kraken: k ? [k.x, k.z, k.dir, !acting ? 0 : k.let >= 0 ? 2 : 1, k.holding] : null,
      whale,
      serpent: s && acting ? s.trail.filter((_, n) => n % 4 === 0).flatMap((p) => [p.x, p.z]) : [],
      serpentDir: s ? s.dir : 0,
      sirens: this.sirens ? [this.sirens.x, this.sirens.z, acting && name === 'sirens' ? 1 : 0] : null,
      hurricane: this.hurricane ? [this.hurricane.x, this.hurricane.z, this.hurricane.radius, acting ? 1 : 0] : null,
    };
  }
}
