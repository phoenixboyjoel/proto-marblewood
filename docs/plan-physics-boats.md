# Boats with marble physics: the plan

2026-12-18. Joel: "focus on boats for now, but boats with marble physics in the water and
everything." Read as: a boat runs on the same physics a marble does: a rigid body with mass and
momentum, gravity, bounces and collisions. Buoyancy is added, so a boat bobs, tips, is shoved by
waves and hazards, and knocks into others as a body, not by a script that sets its velocity.
Marble courses stay as they are.

This plan is written before the work and kept up to date with it. The results go in
`docs/spikes/RESULTS.md`, one section a step.

## What the boats are now

`src/core/regatta.ts`. Each boat is a Rapier body that is **held flat**:
- Its height, pitch and roll are locked.
- Every tick the code **sets** its velocity: the sail's polar (`pull`), a speed servo
  (`boatAccel`), the keel as a damp on sideways slip (`boatKeel`), plus the water's current.
- The helm **sets** its spin (`boatTurn`).
- A bump is Rapier's, but its spin is book-kept by hand (`spin`, `boatKnock*`, rule 13).

The waves (`src/core/waves.ts`) are drawn only. The renderer pitches and rolls each boat by
sampling them at four points (`seaFeel` in `src/render/boats.ts`). The research for the ships
work recommended exactly this: keep the physics planar and make the motion cosmetic
(`research_notes/Ships/sailing_sim.md` §3.1). Joel's new direction overrides that.

## What changes

A floating boat (`float` in `RegattaOptions`; `--float` on `npm run regatta`; `?float=1` on the
Stage when step 2 lands) is a free rigid body.

| | Held flat (now) | Afloat |
|---|---|---|
| Height, pitch, roll | locked | free: gravity, and the water at four points under the hull |
| Mass | density of a box | 1, with the weight `ballast` low in the hull |
| The sail | sets the velocity | a force at the mast (`sail` over the middle), towards the speed the polar gives, through the water. So a boat squats and heels as it drives |
| The keel | damps sideways slip | a sideways force at `keel` under the middle |
| The helm | sets the spin | a torque towards the turn it asks for (`rudder`, `rudderMost`). A bump's spin is the body's own, and the helm turns it back |
| The current, a whirlpool's draw, a shot's push | added to the velocity | the water's velocity. The sail and keel act on the boat's way **through** it, so moving water carries a boat with no extra code |
| The waves | drawn only | they lift the hull (height at each point) and drag it (the water's orbital velocity, `waveFlow`). So a boat rides them, and is carried a little under a crest |
| Righting | none needed | a capped righting torque (`right`), the "cheat keel" every floating-boat game was found to use |
| Held states (whirlpool, sandbar, strike, kraken, capsize) | set velocity | still set the way across the water and the turn (`hold`), but keep heave, pitch and roll, which are the water's |

**What stays:**
- The polar and the tacking logic, until Joel decides (below).
- How a boat finds its way: the chart, rounding, the stall rule.
- The course data and the hazards' rules.
- The events (rule 11), the caller, the tower and every measure.
- Marble races are not touched. A held-flat regatta must give the same results bit for bit
  while floating is behind its flag.

## The open question this may settle: tacking or pushed by the wind

Joel has the upwind zigzag open. Floating boats may lean it one way. A toy pushed by the wind
is a body the wind shoves downwind, and its keel turns some of that across; with physics, that
is natural to model. But it is not assumed here.
- **What is true of real toys** (search summaries, `research_notes/Ships/physics_boats.md`): a
  keel-less toy cannot hold a course across or against the wind. A keeled pond yacht can, and
  free-sailing vane yachts race upwind and go about at the bank.
- **For spectators**, sailing broadcasts say a beat is hard to read without ladder lines, which
  the Stage has (`seaLadder`). Wind Waker and Breath of the Wild moved away from upwind friction.
- **So step 4 builds both as options and races them**: the polar as now, and a "wind push"
  model where the sail's force is along the wind and the keel's grip is what turns it.
  Both are measured on the same courses, and **Joel chooses**. Until he does, the polar stays.

## Steps, each with its check

1. **Float.** Done 2026-12-18: `docs/spikes/RESULTS.md`, "Boats afloat, step 1". The forces above, behind `float`, measured against the held-flat baseline.
   Done when:
   - every boat finishes, at 12 on all five sea courses and at 300 on bay and isles;
   - the held-flat results are unchanged;
   - nothing sinks or stays flipped;
   - steps stay inside the budget at 300.
2. **Drawn as it floats.** Done 2026-12-18 (`?float=1`; RESULTS, "Boats afloat, step 2"). The worker sends the body's own pose; the Stage stops adding its
   cosmetic tilt for a floating boat, and runs the sea's clock from the simulation's, so the
   wave drawn is the wave the boat is on. A boat's wake, the dock and the photo read the same
   pose. Check: screenshots in software here; feel at 60 fps on Joel's PC.
3. **Hazards as forces.** Done 2026-12-18 (RESULTS, "Boats afloat, step 3"): blows, lay-overs, the crest. Lightning lays a boat over rather than knocking it with a blow. Each kept in its rules, but acting through the body:
   - cannons and the whale as impulses at a point (a boat rocks and is shoved);
   - the wave event as a real crest in the height the boats sit on, as well as its carry;
   - the squall heels a boat over with a gust force, and the capsize state takes it from
     there, so the roll is the body's;
   - lightning as a knock-down impulse.
   Check: `--event NAME` beside the same seed, as for every event, at 12 and 300. Each must still
   cost the front at least as much as the back, and everyone must finish.
4. **Tacking or pushed by the wind**, as above. Built and raced 2026-12-18 (RESULTS, "Boats afloat, step 4"): pushed, the race is a procession that the faster boat wins, and tacking mixes it. Tacking stays: Joel's choice, 2026-12-19.
5. **Feel tuning** against the measures below, then a default. Tuned 2026-12-18 (RESULTS, "Boats afloat, step 5"): rounded hull, bumps carry spin, rise at the end of a lay-over; the numbers hold at 12 and 300, and the default waits for Joel to see `?float=1`. **Joel, 2026-12-19: keep both as they are**: held flat stays the default and floating stays behind `?float=1` and `--float`; tacking stays the upwind model. If the numbers hold, floating
   becomes the default for regattas and held-flat stays behind `?float=0` and `--flat-boats`,
   as the camera and the light keep their old forms. Joel is told the numbers first.

## How fun and feel are measured, before and after

Every number is from `npm run regatta`, 20 races at 12 boats on each sea course, and 3 races
at 300 on bay and isles. The before is recorded below.

- **Does it still race**: everyone home; first and last home; boats stuck; `escapes` (a boat
  that stopped and bore away).
- **Is it still a race worth watching**:
  - `leads` and `held` (lead changes, raw and held 2 s);
  - `order50` (how much of the finishing order is settled at halfway: lower is more open);
  - `hope50` (the back half's chance of the front quarter);
  - `suspense` (belief moves), `deadAir` and `calls` a minute;
  - `moment` (the share of boats with a moment of their own).
- **How it feels as bodies** (`--feel`): bumps a boat-minute, what a bump does (`shove`,
  `slowed`, `turned`), piles and jams, `gain99`, turning circle (`radius`).
- **New, afloat**:
  - `lean`, median and 99th percentile, in degrees;
  - `heave99`, how far a boat rides up and down;
  - `flips` (boats ever past 90°) and `sunk`.
  - Both of the last two are faults.
- **Cost**: `stepP99` and `stepMax` at 300 against the budget (`overHalfFrame`).

The before, held flat, 2026-12-18 (20 races at 12, 3 at 300, simulation seconds):

| Course | Boats | First | Last | Leads | Held | order50 | hope50 | Dead air | Bumps a boat-minute | Turned by a bump (median) | Radius | stepP99 ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lake | 12 | 58.9 | 64.3 | 18.4 | 2.5 | 0.56 | 0.08 | 26.7 | 28.4 | 6.0° | 1.84 | 2.6 |
| bay | 12 | 49.1 | 53.8 | 12.7 | 3.0 | 0.16 | 0.23 | 14.2 | 20.3 | 6.9° | 2.45 | 2.0 |
| shoals | 12 | 83.5 | 94.6 | 26.0 | 6.3 | 0.16 | 0.21 | 17.1 | 16.9 | 7.4° | 2.50 | 1.6 |
| isles | 12 | 60.0 | 67.3 | 19.6 | 3.9 | 0.41 | 0.11 | 18.2 | 26.2 | 6.4° | 2.33 | 1.8 |
| ocean | 12 | 95.1 | 103.1 | 24.9 | 5.1 | 0.02 | 0.25 | 34.9 | 9.9 | 6.5° | 3.07 | 1.6 |
| bay | 300 | 53.7 | 128.2 | 46.7 | 4.3 | 0.29 | 0.20 | 11.6 | 103.4 | 11.4° | 2.42 | 3.7 |
| isles | 300 | 63.8 | 150.3 | 37.7 | 5.7 | 0.40 | 0.15 | 14.9 | 109.2 | 10.9° | 2.53 | 4.0 |

Every boat finished every race.

## What could go wrong, and what is watched for it

From the research (`research_notes/Ships/physics_boats.md`):
- **Bobbing on a spring.** Damp the heave at each point, as a share of critical damping
  (`heave`).
- **Flipping, or staying flipped.** A box floats as well upside down: the first run left a
  flipped boat upside down for the rest of the race. Hence the weight low in the hull and the
  righting torque, and `flips`.
- **Climbing and stacking.** Low hull friction and vertical sides; watch `pile` and the
  heave at 300.
- **Waves deciding races invisibly.** Cap what the waves do; they shove and tilt but must not
  stop a boat dead (Windbound's complaint).
- **A stuck boat**, the genre's first complaint: `stuck` and `escapes`.
- **Breaking what holds now.** At each step:
  - every boat finishes, at 12 and 300;
  - the whirlpool still lets go on its share;
  - the squall still costs the front more than the back;
  - the held-flat race is unchanged.

Anything that breaks is flagged in the step's report, not fixed quietly.
