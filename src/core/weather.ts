import type { EventName, EventState } from './events.ts';
import { PRNG } from './rng.ts';
import { Creatures, RARE_SEA, isRare, type CallAt, type CreatureSky, type RareName } from './creatures.ts';
import { TUNING } from './tuning.ts';

/** The crowd's events at sea. A marble race offers none of them, and a regatta none but these. */
export const SEA_EVENTS = ['storm', 'fog', 'calm', 'cannons', 'wave', 'squall', ...RARE_SEA] as const;
export type SeaEventName = (typeof SEA_EVENTS)[number];
/** The sea's common events, the ones a vote may offer and a stand-in crowd calls: all but the rare set pieces. */
export const WEATHER_EVENTS: readonly SeaEventName[] = SEA_EVENTS.filter((name) => !isRare(name));
export const isSeaEvent = (name: string): name is SeaEventName => (SEA_EVENTS as readonly string[]).includes(name);

const W = TUNING.weather;
const ticks = (seconds: number): number => Math.round(seconds * TUNING.simHz);
const rad = (deg: number): number => (deg * Math.PI) / 180;

/** A place on the water, in the world's terms. */
interface Spot {
  x: number;
  z: number;
}

/** A shot or a strike: where it lands, when it was marked, and when it lands. */
export interface Fall extends Spot {
  marked: number;
  lands: number;
}

/** What the Stage draws of the weather, as plain numbers: world places and radii, nothing it must work out. */
export interface Sky {
  /** The storm's cell: its middle, its radius, and 0 while it is announced, 1 while it acts. */
  storm: [number, number, number, number] | null;
  /** The hole in the wind: middle, radius, announced or acting. */
  calm: [number, number, number, number] | null;
  /** The fog bank: middle, radius, and how thick, 0 to 1: it rolls in over the announcement and out at the end. */
  fog: [number, number, number, number] | null;
  /** Lightning and shots: x, z, and how far from marked (0) to landed (1); past 1 it has landed, and is shown a while after. */
  strikes: number[];
  shots: number[];
  /** Where the cannons stand on the shore, x and z each, while they are called. */
  cannons: number[];
  /**
   * The big wave's crest: its middle, the way it runs (radians from +Z towards +X), 0 while
   * announced and 1 while it acts, and how high it stands now (`crestHeight`).
   */
  wave: [number, number, number, number, number] | null;
  /** The squall's line: its middle, the way the course runs there, and 0 while announced, 1 while it acts. */
  squall: [number, number, number, number] | null;
  /** The rare set pieces (`creatures.ts`). */
  rare: CreatureSky;
}

/** A place on the course, by how far along it is: where it is and which way the course runs there. */
export interface Along extends Spot {
  dir: number;
}

/**
 * The weather a crowd calls on a regatta (rule 11): announced before it acts, one at a time,
 * acting on a place on the water and never on a named boat. Each is laid where the leaders will
 * be when it acts, so it falls on the front of the fleet first (the research's principle 2.4:
 * an even penalty mixes nothing), and the storm, the fog and the calm go along with the front as
 * it sails, a band of the field as rule 11 allows: the back closes up on the leaders meanwhile,
 * which is what mixes a field (rule 26). None holds a boat for good (rule 13).
 *
 * - `storm`: a cell drifting with the wind, laid ahead of the leaders. Inside it the wind is
 *   stronger and a boat's steering wanders; lightning strikes the thickest knot of the leaders in it,
 *   marked a moment first, and stalls those it lands among. Never more than one flash a second
 *   (WCAG 2.3.1 allows three).
 * - `fog`: a bank laid ahead of the leaders, drifting downwind. A boat in it further from its
 *   mark than it can see steers by guess, its aim wandering. Over the whole lake it fell on
 *   the back as much as the front, and hid the race from the camera.
 * - `calm`: a hole in the wind laid ahead of the leaders. A boat in it ghosts on at a share of
 *   its speed, and the current still carries it.
 * - `cannons`: shots from the shore at the thickest knot of the leaders, each marked where
 *   it will land; boats there are pushed aside and their sails lose their drive for a moment.
 *   Pushed alone, those ahead of a splash were pushed on: the front gained by it.
 * - `wave`: the one event for the back. A crest runs along the course from behind the last boat,
 *   faster than a boat sails, and carries on those it reaches until it breaks on the front quarter.
 *   It closes the field up and reorders nothing by itself (rule 26): what mixes is what comes after.
 * - `squall`: a line of hard wind and rain laid just ahead of the leader, which runs back down the
 *   course through the front of the fleet. Each boat it passes may be knocked flat (`over`): a
 *   capsized boat has no sail, drifts downwind and with the current, and is righted after a few
 *   seconds. It stops at the middle of the fleet, so it costs the front and spares the back.
 *
 * The Regatta asks it for the wind at a place, a boat's steering error, a push, and whether a
 * boat is struck. It keeps the event on the signboard as `Race` does for a marble race.
 */
export class Weather {
  event: EventState | null = null;
  readonly eventLog: EventState[] = [];
  private allowedFrom = 0;
  private readonly rng: PRNG;
  private readonly count: number;
  /** Where each event acts, set when it is called so its tell can be drawn through the announcement. */
  private storm: (Spot & { radius: number }) | null = null;
  private calm: (Spot & { radius: number }) | null = null;
  private fog: (Spot & { radius: number }) | null = null;
  private readonly strikes: Fall[] = [];
  private readonly shots: Fall[] = [];
  private cannonsAt: Spot[] = [];
  /** How far along the course the wave's crest is, or -1 when there is none. */
  private crest = -1;
  private crestAt: Along | null = null;
  /** How high the crest stands now: it rises to its height as it acts, and to less while it is announced. */
  private crestHigh = 0;
  /** How far along the course the squall's line is, or -1 when there is none, and which boats it has passed. */
  private squall = -1;
  private squallAt: Along | null = null;
  /** Whether the squall's line has blown out: it stays on the signboard until the boats it put over are up. */
  private blown = false;
  private readonly passed: Uint8Array;
  /** Ticks each boat still lies capsized by the squall: no sail, drifting. */
  readonly over: Int32Array;
  /** Each boat's capsizes this race, for the report. */
  readonly capsizes: Uint8Array;
  boatsCapsized = 0;
  /** Each boat's wandering aim, its phase and how fast it turns, for fog and the storm. */
  private readonly wander: Float64Array;
  private readonly wanderRate: Float64Array;
  /** Each boat's push from a shot, x and z, dying away. */
  readonly push: Float64Array;
  /** Ticks each boat still sits stalled by lightning, and ticks its sail has no drive after a shot. */
  readonly struck: Int32Array;
  private readonly rocked: Int32Array;
  /** How fast the wave carries each boat on along its leg this tick, 0 for most. */
  readonly carry: Float64Array;
  /** What it has done, for the report: boats struck, boats pushed, and boat-ticks carried by the wave. */
  boatsCarried = 0;
  strikesLanded = 0;
  boatsStruck = 0;
  boatsPushed = 0;
  /** The walls of the lake, for the cannons: its half-width and the z of each end, in world terms. */
  private readonly lake: { x0: number; x1: number; z0: number; z1: number };

  constructor(count: number, seed: string | number, lake: { x0: number; x1: number; z0: number; z1: number }) {
    this.count = count;
    this.rng = new PRNG(`${seed}-weather`);
    this.lake = lake;
    this.wander = new Float64Array(count);
    this.wanderRate = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      this.wander[i] = this.rng.next() * Math.PI * 2;
      this.wanderRate[i] = 0.6 + this.rng.next() * 0.8;
    }
    this.push = new Float64Array(count * 2);
    this.struck = new Int32Array(count);
    this.rocked = new Int32Array(count);
    this.carry = new Float64Array(count);
    this.passed = new Uint8Array(count);
    this.over = new Int32Array(count);
    this.capsizes = new Uint8Array(count);
    this.creatures = new Creatures(count, lake, this.push, this.rocked);
  }

  /** The rare set pieces, which share the signboard, the push and the sail's drive. */
  readonly creatures: Creatures;

  /** The rare set piece on the signboard, if one is. */
  private get rare(): RareName | null {
    return this.event && isRare(this.event.name) ? this.event.name : null;
  }

  /** Whether the set piece on the signboard is acting. */
  private rareActing(tick: number): boolean {
    return this.rare !== null && tick >= this.event!.starts && tick < this.event!.ends;
  }

  /** Where a boat lured by the sirens steers for, if anywhere. */
  lure(tick: number, i: number, x: number, z: number): Spot | null {
    return this.creatures.lure(i, x, z, this.rare === 'sirens' && this.rareActing(tick));
  }

  /** The way the wind blows at a place in the hurricane, or null where it blows as everywhere. */
  windDir(tick: number, x: number, z: number): number | null {
    return this.creatures.windDir(x, z, this.rare === 'hurricane' && this.rareActing(tick));
  }

  /** Whether the kraken holds boat i. */
  seized(i: number): boolean {
    return this.creatures.seized[i] > 0;
  }

  /** What a boat steers round while it is there. */
  solid(tick: number): { x: number; z: number; radius: number }[] {
    return this.creatures.solid(this.rare, this.rareActing(tick), tick);
  }

  private running(name: SeaEventName, tick: number): boolean {
    return this.event !== null && this.event.name === name && tick >= this.event.starts && tick < this.event.ends;
  }

  /** Whether a sea event could be called now: none is up or cooling down, and the race is on. */
  canCall(name: EventName, tick: number, racing: boolean, share = 0.5): boolean {
    if (name === 'fog' && W.fogOnce && this.eventLog.some((e) => e.name === 'fog')) return false;
    return isSeaEvent(name) && racing && this.event === null && tick >= this.allowedFrom && (!isRare(name) || this.creatures.canCall(name, share));
  }

  /**
   * Call it: up on the signboard now, acting after the announcement, at the place `ahead` says
   * the leaders will be by then.
   */
  call(name: EventName, tick: number, racing: boolean, ahead: (seconds: number) => Spot, last = 0, at: CallAt | null = null): boolean {
    if (!isSeaEvent(name) || !this.canCall(name, tick, racing, at ? at.lead / Math.max(1, at.length) : 0.5)) return false;
    const starts = tick + ticks(TUNING.eventAnnounceSeconds);
    if (isRare(name)) {
      if (!at) return false;
      this.event = { name, called: tick, starts, ends: starts + ticks(this.creatures.seconds(name)) };
      this.eventLog.push(this.event);
      this.creatures.call(name, at);
      return true;
    }
    const seconds = name === 'storm' ? W.stormSeconds : name === 'fog' ? W.fogSeconds : name === 'calm' ? W.calmSeconds : name === 'wave' ? W.waveSeconds : name === 'squall' ? W.squallSeconds : W.cannonSeconds;
    this.event = { name, called: tick, starts, ends: starts + ticks(seconds) };
    this.eventLog.push(this.event);
    if (name === 'storm') this.storm = { ...ahead(TUNING.eventAnnounceSeconds + W.stormLead), radius: W.stormRadius };
    if (name === 'calm') this.calm = { ...ahead(TUNING.eventAnnounceSeconds + W.calmLead), radius: W.calmRadius };
    if (name === 'fog') this.fog = { ...ahead(TUNING.eventAnnounceSeconds + W.fogLead), radius: W.fogRadius };
    // The wave rises behind the last boat; it is drawn there through the announcement, and starts to run when it acts.
    if (name === 'wave') this.crest = Math.max(0, last - W.waveBehind);
    // The squall is put just ahead of the leader in `step`, and kept there until it acts.
    if (name === 'squall') {
      this.passed.fill(0);
      this.blown = false;
    }
    if (name === 'cannons') {
      // Beside where the leaders will be, one battery each side of the course, square across it
      // and `cannonOff` from it, or at the water's edge if that is nearer. Drawn only: on the open
      // ocean a battery at the wall stood 34 units from where its balls landed, out of the race
      // camera's picture and too small to read in a shot of its own.
      const at = ahead(TUNING.eventAnnounceSeconds);
      const on = ahead(TUNING.eventAnnounceSeconds + 1);
      const run = Math.hypot(on.x - at.x, on.z - at.z);
      const [ax, az] = run > 1e-3 ? [-(on.z - at.z) / run, (on.x - at.x) / run] : [1, 0];
      const off = W.cannonOff;
      const inside = (x: number, z: number): Spot => ({ x: Math.min(this.lake.x1 - 0.6, Math.max(this.lake.x0 + 0.6, x)), z: Math.min(this.lake.z1 - 0.6, Math.max(this.lake.z0 + 0.6, z)) });
      this.cannonsAt = [inside(at.x + ax * off, at.z + az * off), inside(at.x - ax * off, at.z - az * off)];
    }
    return true;
  }

  /**
   * Once a tick, before the boats sail. `where` gives each boat's place, `racing` whether it is
   * still racing, `front` the racing boats best first, and `windDir` the wind's direction.
   */
  step(tick: number, where: (i: number) => Spot, racing: (i: number) => boolean, front: number[], windDir: number, ahead: (seconds: number) => Spot, made: (i: number) => number = () => 0, along: (made: number) => Along = () => ({ x: 0, z: 0, dir: 0 })): void {
    const dt = 1 / TUNING.simHz;
    this.carry.fill(0);
    for (let i = 0; i < this.count; i++) {
      this.wander[i] += this.wanderRate[i] * dt * (this.running('storm', tick) ? W.stormWanderRate : W.fogWanderRate);
      const k = Math.exp(-dt / W.blastSeconds);
      this.push[i * 2] *= k;
      this.push[i * 2 + 1] *= k;
      if (this.struck[i] > 0) this.struck[i]--;
      if (this.rocked[i] > 0) this.rocked[i]--;
      if (this.over[i] > 0) this.over[i]--;
    }
    const e = this.event;
    if (!e) return;
    // The storm, the fog and the calm go along with the front of the fleet, a little ahead of it,
    // at no more than a boat's best speed, and blown a little downwind. Left lying where the leaders
    // would be, every boat that came by while it lasted sailed through it, the back as much as the
    // front: an even penalty, which mixes nothing.
    const lead = front.length > 0 ? ahead(W.cellLead) : null;
    for (const cell of [this.storm, this.fog, this.calm]) {
      if (!cell) continue;
      if (lead) {
        const dx = lead.x - cell.x;
        const dz = lead.z - cell.z;
        const d = Math.hypot(dx, dz);
        const go = Math.min(d, W.cellSpeed * dt);
        if (d > 0) {
          cell.x += (dx * go) / d;
          cell.z += (dz * go) / d;
        }
      }
      cell.x += Math.sin(windDir) * W.stormDrift * dt;
      cell.z += Math.cos(windDir) * W.stormDrift * dt;
    }
    // Lightning and shots go where the leaders are: the thickest knot of the front quarter. Aimed
    // at the thickest knot of the whole fleet, they fell on the boats chasing a strung-out front,
    // and the front gained by every event.
    const leaders = front.slice(0, Math.max(3, Math.ceil(front.length * W.aimShare)));
    if (this.running('storm', tick) && this.storm && (tick - e.starts) % ticks(W.strikeEverySeconds) === 0) {
      const at = this.thickest(this.storm, W.strikeRadius, where, racing, leaders) ?? this.thickest(this.storm, W.strikeRadius, where, racing, front);
      if (at) this.strikes.push({ ...at, marked: tick, lands: tick + ticks(W.strikeWarnSeconds) });
    }
    if (this.running('cannons', tick) && (tick - e.starts) % ticks(W.cannonSeconds / W.cannonShots) === 0) {
      const lead = this.thickest(null, W.blastRadius, where, racing, leaders);
      if (lead) this.shots.push({ ...lead, marked: tick, lands: tick + ticks(W.cannonFlight) });
    }
    for (const fall of this.strikes) {
      if (fall.lands !== tick) continue;
      this.strikesLanded++;
      for (let i = 0; i < this.count; i++) {
        if (!racing(i)) continue;
        const p = where(i);
        if (Math.hypot(p.x - fall.x, p.z - fall.z) > W.strikeRadius) continue;
        this.struck[i] = ticks(W.strikeStallSeconds);
        this.boatsStruck++;
      }
    }
    for (const fall of this.shots) {
      if (fall.lands !== tick) continue;
      for (let i = 0; i < this.count; i++) {
        if (!racing(i)) continue;
        const p = where(i);
        const dx = p.x - fall.x;
        const dz = p.z - fall.z;
        const d = Math.hypot(dx, dz);
        if (d > W.blastRadius) continue;
        // Out from where it landed: a boat right on the spot goes whichever way the rng says.
        const a = d > 0.05 ? Math.atan2(dx, dz) : this.rng.next() * Math.PI * 2;
        const strength = W.blastSpeed * (1 - (0.5 * d) / W.blastRadius);
        this.push[i * 2] += Math.sin(a) * strength;
        this.push[i * 2 + 1] += Math.cos(a) * strength;
        this.rocked[i] = ticks(W.blastRockSeconds);
        this.boatsPushed++;
      }
    }
    const rare = this.rare;
    if (rare && this.creatures.step(rare, tick, this.rareActing(tick), where, made, front, ahead, Math.max(0, (e.starts - tick) / TUNING.simHz))) e.ends = Math.min(e.ends, tick + 1);
    if (this.crest >= 0) {
      if (this.running('wave', tick)) {
        this.crest += W.waveSpeed * dt;
        // It breaks on the front quarter: it carries the back up to the pack, not the leaders away.
        const breaks = front.length > 0 ? made(front[Math.min(front.length - 1, Math.floor(front.length * W.waveBreak))]) : 0;
        for (const i of front) {
          const m = made(i);
          if (m <= this.crest && m > this.crest - W.waveWidth) {
            this.carry[i] = W.waveCarry;
            this.boatsCarried++;
          }
        }
        if (this.crest >= breaks && front.length > 0) e.ends = Math.min(e.ends, tick + 1);
      }
      this.crestAt = along(this.crest);
      const high = TUNING.weather.waveLook[2] * (this.running('wave', tick) ? 1 : W.waveAnnounced);
      this.crestHigh += (high - this.crestHigh) * Math.min(1, dt * W.waveRise);
    }
    if (e.name === 'squall' && front.length > 0) {
      if (tick < e.starts) this.squall = made(front[0]) + W.squallAhead;
      else if (this.running('squall', tick) && !this.blown) {
        // It runs back down the course; each boat it passes is knocked flat or not, once.
        this.squall -= W.squallSpeed * dt;
        for (const i of front) {
          if (this.passed[i] || made(i) < this.squall) continue;
          this.passed[i] = 1;
          if (this.rng.next() >= W.squallChance) continue;
          this.over[i] = ticks(W.capsizeSeconds);
          this.capsizes[i]++;
          this.boatsCapsized++;
        }
        // It blows itself out at the middle of the fleet: what it costs, it costs the front. With a
        // dozen boats that is a second and a half, too short to be seen; so it stays where it blew
        // out, raining, until the last boat it put over is righted.
        if (this.squall < made(front[Math.min(front.length - 1, Math.floor(front.length * W.squallReach))])) {
          this.blown = true;
          e.ends = Math.min(e.ends, tick + ticks(W.capsizeSeconds));
        }
      }
      this.squallAt = along(this.squall);
    }
    const keep = (falls: Fall[]): void => {
      for (let k = falls.length - 1; k >= 0; k--) if (tick > falls[k].lands + ticks(W.fallShowSeconds)) falls.splice(k, 1);
    };
    keep(this.strikes);
    keep(this.shots);
    if (tick >= e.ends) {
      this.event = null;
      this.storm = null;
      this.calm = null;
      this.fog = null;
      this.cannonsAt = [];
      this.crest = -1;
      this.crestAt = null;
      this.crestHigh = 0;
      this.squall = -1;
      this.squallAt = null;
      this.creatures.end();
      this.allowedFrom = tick + ticks(TUNING.eventCooldownSeconds);
    }
  }

  /**
   * The place with the most racing boats within `radius` of it, among `among`, inside `inside` if
   * given: a boat's own place, so it lands on water where a boat is. Null if there is none.
   */
  private thickest(inside: (Spot & { radius: number }) | null, radius: number, where: (i: number) => Spot, racing: (i: number) => boolean, among: number[]): Spot | null {
    let best: Spot | null = null;
    let most = 0;
    for (const i of among) {
      if (!racing(i)) continue;
      const p = where(i);
      if (inside && Math.hypot(p.x - inside.x, p.z - inside.z) > inside.radius) continue;
      let near = 0;
      for (const j of among) {
        if (!racing(j)) continue;
        const q = where(j);
        if (Math.hypot(p.x - q.x, p.z - q.z) <= radius) near++;
      }
      if (near > most) {
        most = near;
        best = { x: p.x, z: p.z };
      }
    }
    return best;
  }

  /** How much of its drive a boat's sail has: none for a moment after a shot lands by it. */
  drive(i: number): number {
    return this.rocked[i] > 0 || this.over[i] > 0 ? 0 : 1;
  }

  /** How much of the wind there is here: more in the storm, little in the calm. */
  windAt(tick: number, x: number, z: number): number {
    if (this.rare === 'hurricane') return this.creatures.windAt(x, z, this.rareActing(tick));
    if (this.storm && this.running('storm', tick) && Math.hypot(x - this.storm.x, z - this.storm.z) < this.storm.radius) return W.stormWind;
    if (this.calm && this.running('calm', tick)) {
      const d = Math.hypot(x - this.calm.x, z - this.calm.z) / this.calm.radius;
      // Soft at its edge, so a boat sailing in slows and does not hit a wall of still air.
      if (d < 1) return W.calmShare + (1 - W.calmShare) * Math.max(0, (d - 0.7) / 0.3);
    }
    return 1;
  }

  /**
   * How far off its course a boat steers, in radians: in the storm its aim wanders; in fog it
   * wanders while its mark is further than it can see, and less as the mark comes nearer.
   */
  steer(tick: number, i: number, x: number, z: number, toMark: number): number {
    if (this.storm && this.running('storm', tick) && Math.hypot(x - this.storm.x, z - this.storm.z) < this.storm.radius) return rad(W.stormSteer) * Math.sin(this.wander[i]);
    if (this.fog && this.running('fog', tick) && toMark > W.fogSight && Math.hypot(x - this.fog.x, z - this.fog.z) < this.fog.radius) return rad(W.fogDrift) * Math.min(1, (toMark - W.fogSight) / W.fogSight) * Math.sin(this.wander[i]);
    return 0;
  }

  /** What the Stage draws. */
  /** The big wave's crest where it stands now, for the water under a floating boat: x, z, the way it runs, its height. Null if there is none. */
  crestNow(): [number, number, number, number] | null {
    return this.crestAt ? [this.crestAt.x, this.crestAt.z, this.crestAt.dir, this.crestHigh] : null;
  }

  sky(tick: number): Sky {
    const e = this.event;
    const acting = (name: SeaEventName): number => (this.running(name, tick) ? 1 : 0);
    let thick = 0;
    if (e && e.name === 'fog') {
      const rise = ticks(TUNING.eventAnnounceSeconds);
      thick = Math.max(0, Math.min(1, tick < e.starts ? 1 - (e.starts - tick) / rise : (e.ends - tick) / rise));
    }
    const falls = (list: Fall[]): number[] => list.flatMap((f) => [f.x, f.z, (tick - f.marked) / Math.max(1, f.lands - f.marked)]);
    return {
      storm: this.storm ? [this.storm.x, this.storm.z, this.storm.radius, acting('storm')] : null,
      calm: this.calm ? [this.calm.x, this.calm.z, this.calm.radius, acting('calm')] : null,
      fog: this.fog ? [this.fog.x, this.fog.z, this.fog.radius, thick] : null,
      strikes: falls(this.strikes),
      shots: falls(this.shots),
      cannons: this.cannonsAt.flatMap((c) => [c.x, c.z]),
      wave: this.crestAt ? [this.crestAt.x, this.crestAt.z, this.crestAt.dir, acting('wave'), this.crestHigh] : null,
      squall: this.squallAt ? [this.squallAt.x, this.squallAt.z, this.squallAt.dir, acting('squall')] : null,
      rare: this.creatures.sky(this.rare, this.rareActing(tick), tick),
    };
  }
}

/**
 * How far the big wave's crest lifts the water over x, z: the shape it is drawn with
 * (`src/render/weather.ts`, `waveLook`), a hump `length` across the course and `depth` along it,
 * full in the middle and nothing at its ends, with a steep face the way it runs and a long back.
 * Its middle stands a fifth of its depth behind `x`, `z`. Afloat, the boats ride it.
 */
export function crestHeight(crest: readonly [number, number, number, number], x: number, z: number): number {
  const [cx, cz, dir, high] = crest;
  if (high <= 0) return 0;
  const [length, depth] = TUNING.weather.waveLook;
  const fx = Math.sin(dir);
  const fz = Math.cos(dir);
  // From its middle: how far ahead along the way it runs, and how far across.
  const rx = x - (cx - fx * depth * 0.2);
  const rz = z - (cz - fz * depth * 0.2);
  const ahead = rx * fx + rz * fz;
  const side = rx * fz - rz * fx;
  const u = side / length + 0.5;
  const v = ahead / depth + 0.5;
  if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return 0;
  const smooth = (a: number, b: number, t: number): number => {
    const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  const along = v < 0.7 ? smooth(0, 0.7, v) : 1 - smooth(0.7, 1, v);
  return along * high * Math.sin(u * Math.PI);
}
