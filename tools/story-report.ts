/**
 * What one marble's race is like. `npm run story -- --scenario wide --races 5`.
 *   --scenario NAME   default wide
 *   --course NAME     courses/NAME.json, a course saved from the editor, in place of a scenario
 *   --marbles N       default 300
 *   --races N         seeds to run, default 5; the same seeds as `npm run race`
 *   --events KINDS    a stand-in crowd calls these events whenever the signboard is free
 *   --catchup N       try the steady push for the back of the field, that strong
 *
 * `npm run race` asks whether a course races and where the field's order is made. This asks what
 * a viewer with one marble in it gets. At the moments the leader is a quarter, a half, three
 * quarters and nine tenths of the way round, it takes the order of the whole field and sets it
 * against the finish:
 *   order        how close the order then is to the finish (1 = nothing changes from there)
 *   winnerWas    the winner's place then
 *   tenKept      of the first ten then, how many finish in the first ten
 *   move         how many places a marble moves between then and the finish, on average
 *   hope         of the back half then, the share that finish in the front quarter (a quarter by luck alone)
 *   fall         of the front tenth then, the share that finish in the back half
 * And of the finish: by how much it is won, how far back third and tenth are, how long nine in
 * ten take to come home after the first, and lead changes in each quarter of the leader's way.
 * And as the regatta report has them (`tools/suspense.ts`, `src/caller.ts`): `suspense`, how far
 * belief in who wins moves in a second, over the race and over its last third; `deadAir`, the
 * longest stretch before the first is home with nothing for the Stage's caller to say; and
 * `calls`, how many it said a minute.
 *
 * Writes docs/spikes/story-latest.json for the wide course and story-latest-NAME.json otherwise,
 * with the events and the catch-up on the end of the name when either is on.
 */
import { writeFileSync } from 'node:fs';
import { EventBots } from '../src/core/bots.ts';
import { EVENTS, type EventName } from '../src/core/events.ts';
import { rankCorrelation } from '../src/core/measure.ts';
import { buildScenario, SCENARIOS, type ScenarioName } from '../src/core/scenarios.ts';
import { TUNING } from '../src/core/tuning.ts';
import { loadRapier, Race } from '../src/core/world.ts';
import { courseTrack } from './course-file.ts';
import { Caller } from '../src/caller.ts';
import { beliefMoves } from './suspense.ts';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const saved = arg('course', '');
const scenario = saved ? `course-${saved}` : arg('scenario', 'wide');
const marbles = Number(arg('marbles', '300'));
const races = Number(arg('races', '5'));
const eventKinds = arg('events', '')
  .split(',')
  .filter((name): name is EventName => (EVENTS as readonly string[]).includes(name));
const catchUp = Number(arg('catchup', '0')) || 0;
const HZ = TUNING.simHz;
const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;

const R = await loadRapier('simd');
if (!saved && !(SCENARIOS as string[]).includes(scenario)) {
  console.error(`There is no scenario "${scenario}". There are: ${SCENARIOS.join(', ')}.`);
  process.exit(1);
}
const track = saved ? courseTrack(saved) : buildScenario(scenario as ScenarioName);
console.log(`${scenario}: ${r1(track.length)} units long${eventKinds.length > 0 ? `, events: ${eventKinds.join(', ')}` : ''}${catchUp > 0 ? `, catch-up: ${catchUp}` : ''}`);

const SHARES = [0.25, 0.5, 0.75, 0.9];
interface Then {
  /** Seconds into the race. */
  at: number;
  order: number;
  winnerWas: number;
  tenKept: number;
  move: number;
  hope: number;
  fall: number;
}
interface Row {
  seed: string;
  first: number;
  ninetyAfterFirst: number | null;
  unfinished: number;
  resets: number;
  winBy: number;
  thirdBehind: number;
  tenthBehind: number;
  /** Lead changes while the leader was in each quarter of the course. */
  leadChanges: number[];
  suspense: number;
  suspenseLate: number;
  deadAir: number;
  calls: number;
  then: (Then | null)[];
}
const rows: Row[] = [];
for (let run = 0; run < races; run++) {
  const seed = `report-${run}`;
  const race = new Race(R, track, { count: marbles, seed, ...(catchUp > 0 ? { catchUp } : {}) });
  const crowd = eventKinds.length > 0 ? new EventBots(race, seed, eventKinds) : null;
  const snaps: (number[] | null)[] = SHARES.map(() => null);
  const snapAt: number[] = SHARES.map(() => 0);
  let leader = -1;
  const leadChanges = [0, 0, 0, 0];
  // What a viewer sees: the caller as the Stage has it, and each marble's progress once a second.
  const caller = new Caller(-1);
  const progress: Float64Array[] = [];
  let lastCall = 0;
  let deadAir = 0;
  let calls = 0;
  for (let t = 0; t < 180 * HZ && race.finishOrder.length < marbles; t++) {
    crowd?.step();
    race.step();
    if (t % 6 !== 0 || race.finishOrder.length > 0) continue;
    const order = race.standings();
    const done = 1 - race.states[order[0]].remaining / track.length;
    const seconds = race.tick / HZ;
    const heard = caller.hear({ tick: race.tick, leaders: [order[0]], finished: 0, nudges: 0, whirls: [], nextMark: -1, share: done, event: race.event ? { name: race.event.name, running: race.tick >= race.event.starts } : null }, seconds);
    if (heard.length > 0) {
      deadAir = Math.max(deadAir, seconds - lastCall);
      lastCall = seconds;
      calls += heard.length;
    }
    if (t % HZ === 0) progress.push(Float64Array.from(race.states, (state) => track.length - state.remaining));
    if (leader >= 0 && order[0] !== leader) leadChanges[Math.min(3, Math.max(0, Math.floor(done * 4)))]++;
    leader = order[0];
    SHARES.forEach((share, k) => {
      if (snaps[k] || done < share) return;
      snaps[k] = order;
      snapAt[k] = t / HZ;
    });
  }
  const final = race.standings();
  const firstHome = race.finishOrder.length > 0 ? race.crossed[race.finishOrder[0]] / HZ : race.tick / HZ;
  deadAir = Math.max(deadAir, firstHome - lastCall);
  const [suspense, suspenseLate] = beliefMoves(progress, track.length);
  const placeOf = new Map(final.map((marble, place) => [marble, place] as const));
  const home = race.finishOrder.length;
  const crossed = (place: number): number => (place < home ? race.crossed[final[place]] / HZ : NaN);
  const ninth = Math.ceil(marbles * 0.9) - 1;
  rows.push({
    seed,
    first: r1(crossed(0)),
    ninetyAfterFirst: ninth < home ? r1(crossed(ninth) - crossed(0)) : null,
    unfinished: marbles - home,
    resets: race.states.reduce((n, s) => n + s.resets, 0),
    winBy: r2(crossed(1) - crossed(0)),
    thirdBehind: r2(crossed(2) - crossed(0)),
    tenthBehind: r2(crossed(9) - crossed(0)),
    leadChanges,
    suspense,
    suspenseLate,
    deadAir: r1(deadAir),
    calls: r1(calls / (firstHome / 60)),
    then: snaps.map((snap, k) => {
      if (!snap) return null;
      const back = snap.slice(Math.floor(marbles / 2));
      const front = snap.slice(0, Math.floor(marbles / 10));
      return {
        at: r1(snapAt[k]),
        order: r2(rankCorrelation(snap, final)),
        winnerWas: snap.indexOf(final[0]) + 1,
        tenKept: snap.slice(0, 10).filter((marble) => (placeOf.get(marble) ?? marbles) < 10).length,
        move: r1(snap.reduce((sum, marble, place) => sum + Math.abs((placeOf.get(marble) ?? place) - place), 0) / marbles),
        hope: r2(back.filter((marble) => (placeOf.get(marble) ?? marbles) < marbles / 4).length / back.length),
        fall: r2(front.filter((marble) => (placeOf.get(marble) ?? 0) >= marbles / 2).length / front.length),
      };
    }),
  });
  race.free();
}

const mean = (values: number[]): number => (values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : NaN);
const of = (pick: (row: Row) => number | null): number[] => rows.map(pick).filter((v): v is number => v !== null && Number.isFinite(v));
console.table(
  SHARES.map((share, k) => {
    const at = (pick: (then: Then) => number): number => mean(of((row) => (row.then[k] ? pick(row.then[k]) : null)));
    return {
      'leader at': `${Math.round(share * 100)}%`,
      seconds: r1(at((x) => x.at)),
      order: r2(at((x) => x.order)),
      winnerWas: r1(at((x) => x.winnerWas)),
      tenKept: r1(at((x) => x.tenKept)),
      move: r1(at((x) => x.move)),
      hope: r2(at((x) => x.hope)),
      fall: r2(at((x) => x.fall)),
    };
  }),
);
const summary = {
  first: r1(mean(of((row) => row.first))),
  ninetyAfterFirst: r1(mean(of((row) => row.ninetyAfterFirst))),
  winBy: `${Math.min(...of((row) => row.winBy))} to ${Math.max(...of((row) => row.winBy))}`,
  thirdBehind: r2(mean(of((row) => row.thirdBehind))),
  tenthBehind: r1(mean(of((row) => row.tenthBehind))),
  leadChanges: [0, 1, 2, 3].map((quarter) => r1(mean(rows.map((row) => row.leadChanges[quarter])))).join(' / '),
  unfinished: rows.reduce((n, row) => n + row.unfinished, 0),
  resets: r1(mean(rows.map((row) => row.resets))),
  suspense: Math.round(mean(rows.map((row) => row.suspense)) * 10000) / 10000,
  suspenseLate: Math.round(mean(rows.map((row) => row.suspenseLate)) * 10000) / 10000,
  deadAir: r1(mean(rows.map((row) => row.deadAir))),
  deadAirWorst: r1(Math.max(...rows.map((row) => row.deadAir))),
  calls: r1(mean(rows.map((row) => row.calls))),
};
console.log(
  `first home ${summary.first} s | 90% home ${summary.ninetyAfterFirst} s after | won by ${summary.winBy} s | third ${summary.thirdBehind} s back, tenth ${summary.tenthBehind} s | lead changes by quarter ${summary.leadChanges} | resets ${summary.resets} | unfinished ${summary.unfinished}\nsuspense ${summary.suspense} (last third ${summary.suspenseLate}) | dead air ${summary.deadAir} s, worst ${summary.deadAirWorst} s | calls ${summary.calls} a minute`,
);
writeFileSync(
  new URL(`../docs/spikes/story-latest${scenario === 'wide' ? '' : `-${scenario}`}${eventKinds.length > 0 ? `-${eventKinds.join('-')}` : ''}${catchUp > 0 ? `-catchup${catchUp}` : ''}.json`, import.meta.url),
  JSON.stringify({ when: new Date().toISOString(), scenario, marbles, events: eventKinds, catchUp, length: track.length, shares: SHARES, summary, rows }, null, 2),
);
