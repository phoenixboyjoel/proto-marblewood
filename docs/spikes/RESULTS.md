# Phase 0 results, 2026-11-22

Measured on Joel's PC (Node 24.13, Rapier 0.21.0, GeForce RTX 4070 Ti SUPER). Raw numbers:
`bench-latest.json`. Reproduce with `npm run bench -- --marbles 300 --seconds 30` and `npm run skip`.

## Against the gate

| Gate item | Result |
|---|---|
| 300 marbles hold 60 Hz in the worst case, step under half a frame (8.3 ms) | **Met in Node.** 99% of steps 3.5 to 7.5 ms depending on build and substeps; 0 of 1,800 steps over a whole frame; at most 1 over half a frame |
| Smooth in OBS on the creator's PC | **Run in OBS by Joel (2026-11-25, below): he reports it works**, hosted from the Deck through the room. Not on the creator's PC, and no frame rate, late ticks or sound were recorded |
| Chat join working | **Built against a stand-in chat (2026-11-25, below); no Twitch yet.** Reading a real chat needs the Twitch developer application |
| One loop works | **Met**, with assist (below) |
| No tunnelling | **Met.** 0 of 300 marbles through the surface in 30 s of pile-up, with or without CCD |

So the physics half of the gate passes and the fallback to rail-and-spline tracks is not needed.
The gate as a whole is still open: on how smooth it is in OBS on the creator's PC, and on Twitch.

## Spike 1: physics

**Load, 300 marbles, 30 s, step time in ms** (a frame is 16.67)

| Build | Scenario | Substeps | p50 | p95 | p99 | max |
|---|---|---|---|---|---|---|
| compat | pile-up | 1 | 2.35 | 4.00 | 4.41 | 5.21 |
| compat | pile-up | 2 | 5.13 | 6.75 | 7.19 | 9.35 |
| compat | jam | 2 | 4.64 | 5.94 | 6.40 | 8.05 |
| simd | pile-up | 2 | 3.61 | 5.11 | 5.69 | 7.61 |
| simd | jam | 2 | 2.88 | 3.92 | 4.44 | 5.57 |
| deterministic | pile-up | 2 | 5.44 | 6.89 | 7.47 | 8.50 |
| deterministic | jam | 2 | 5.07 | 6.31 | 6.97 | 16.15 |

- The simd build is the fastest and the one to ship. The deterministic build costs nothing over
  compat here (identical results, similar times) but is not needed while only the Stage simulates.
- Same seed twice on this machine gives bit-identical positions after 10 s.
- These runs shared the CPU with the Stage page in a browser, so they are if anything pessimistic.

**Seams.** One marble down 14 Kenney `slant-a` tiles; ticks with a visible kick off the surface.

| How the slope is built | Kick ticks |
|---|---|
| Flat ramp, no `FIX_INTERNAL_EDGES` | 806 of 1,188 |
| Flat ramp with the flag | **0 of 984** |
| Kit tiles, a collider each | 638 of 1,130 |
| Kit tiles welded, with the flag | 659 of 1,147 |
| Kit tiles, end faces removed, welded, with the flag | **66 of 995** |
| Our own swept trough, with the flag | 125 of 995 |

- `FIX_INTERNAL_EDGES` is not optional. Without it every triangle edge is a bump.
- **Raw kit tiles cannot be used as collision.** Each tile is a closed block; once tiles are
  joined, the faces at their ends are buried but their top edges still cross the trough at every
  seam, and the flag does not help. `withoutEndCaps` in `src/core/mesh.ts` strips them.
- What is left in a trough is the marble rattling between the two sloped sides. It grows with
  bounce and with the number of triangle edges crossed, so the track uses the Min restitution
  rule at 0.1 and a coarse collision mesh (0.5 unit rings). **Not judged by eye yet.**

**Loops.** 20 marbles released as a train into one loop of radius 1.

| Loop | Finished | Fell out | Stalled |
|---|---|---|---|
| Tube 1.8 marbles wide, no assist | 7 | 0 | rest wedged at the mouth |
| Open trough, no assist | 12 | 6 | 2 |
| Tube 1.35 marbles wide, assist | **20** | 0 | 0 |
| Open trough, assist | **20** | 3 (reset, then finished) | 0 |

- One marble clears a loop on gravity alone. A pack does not: collisions bleed the train's speed
  and the back half stalls at the mouth.
- Assist (a minimum speed along the track inside a marked stretch) fixes it. It is in
  `SegmentDef.assist`.
- A tube wide enough for two marbles to sit side by side wedges under pressure. Tubes must be
  under about 1.5 marbles wide.
- No checkpoint may sit inside an assisted stretch, or a reset marble is dropped with no run-up.
  `buildTrack` enforces it.

## Spike 2: progress, skip and reset

`npm run skip`: 11 of 11 checks pass on a track with a switchback tower whose third deck sits
1.4 units under its first, a fork that rejoins, and a level loop that crosses itself at grade.

- 24 of 24 finish. Progress was never read off a deck at another height.
- Knocked from deck 1 onto deck 2: the 13.5 units gained are kept, and the marble still finishes.
- Same knock with skips off: sent back to its earlier checkpoint.
- Knocked to the floor: reset 2.8 units behind its best point, and still finishes.
- Dead stop with the shake off: reset after 4.0 s.

What the rule turned out to need, beyond the design doc:

- Match against the track's own surface normal, not world up, or it fails inside a loop.
- On a fresh landing where two stretches are equally near (a crossing), take the one closest to
  where the marble already was in the race.
- A skip is any single jump in progress over the threshold, airborne or not. On the open
  crossing marbles change arm without leaving the ground: 15 times in one 24-marble race.
- **An at-grade crossing is chaos.** Marbles that take the wrong arm re-run the loop. Keep them
  for Chaos tracks, or bridge them.

## Things the spikes found that change the design

1. **A single-file trough passes about one marble a second.** 300 marbles into one Kenney-width
   trough: 33 finished in 30 s. A 300-marble race on kit-width track is a five-minute queue in
   start order. Race tracks need to be several marbles wide, or the field must be released in
   waves. The kit has `straight-wide`, `curve-wide` and `bend` pieces at 1.7 wide; most of a race
   track will be our own swept pieces.
2. **A funnel into one lane arches and never clears.** The fix here is a shake: any marble with
   no progress for 0.75 s gets a small kick every 0.35 s. About 4,000 kicks in the 30 s pile-up.
   It works; whether it looks acceptable is a call for Joel's eyes.
3. **A stall reset must not fire on a queue.** Resetting every marble that waits 4 s sent
   hundreds back at once and produced 50 to 110 ms hitches. A marble touching another marble is
   now treated as queued, not stuck.
4. **The kit has no vertical loop**, corkscrew, pegboard, stairs, see-saw, lift, gate, arch or
   water piece (`kit-inventory.md`). The loop in these tests is our own swept geometry.

## Spike 3: Stage page

Built and running at `npm run dev`: simulation in a Web Worker on its own clock, interpolated
instanced rendering, HUD, software-rendering and context-loss warning, a rolling-noise audio bed
that follows the field's speed.

- Seen working in the app's browser pane on all five scenarios, no console errors.
- The simulation kept 60 ticks a second while the pane was hidden and rendering was throttled
  to 3 frames a second, which is the reason the simulation is not tied to the renderer.
- **Not measured:** frame rate (the pane was throttled), anything in OBS, audio reaching OBS.

To run it in OBS: add a Browser Source, URL `http://localhost:5192/?scenario=pileup&n=300`,
1920 by 1080, tick "Use custom frame rate" and set 60, leave "Shutdown source when not visible"
off. Read the HUD: render fps, late ticks, the gpu line (it must not say SwiftShader), and
whether the noise bed shows on the source's audio meter. Then the same on the creator's PC.

## A course a full field can race on

This is the course before the finale was added. The step A section below has the current numbers.

`npm run race -- --marbles 300 --races 5` on the `wide` course (`src/core/courses.ts`, 145 units:
start heap, peg field, banked sweeper, three lanes, regroup gate, cascade of steps, balcony
switchback, squeeze, banked helix, home straight). Five seeds, simd build. Raw: `race-latest.json`.

| Measure | Result |
|---|---|
| All 300 finish | Yes, every run |
| First finisher | 46 to 53 s |
| Half the field home | 68 to 70 s |
| 90% home | 79 to 81 s |
| Last marble | 83 to 96 s |
| Resets per race | 6 to 13 (1 to 3 of them falls) |
| Marbles that took a skip | 13 to 17 |
| Lead changes | 15 to 59 |
| Start order vs finish order (1 = identical) | 0.22 to 0.31 |
| Order a quarter in vs finish order | 0.50 to 0.61 |
| Step time, 99th percentile | 3.3 to 3.8 ms |

On the Stage in the app's browser pane, pane visible: 60 fps, worst frame 17 ms, step p95 4.6 ms.
That is Chromium on Joel's PC, not OBS.

How it got there, in the order the report forced it:

1. **Width.** Nowhere under 2.4 units (six marbles). The first version finished everyone, but
   took 110 s and left six marbles wedged for good.
2. **No gap of about one marble.** Those six were jammed between the outer pegs and the wall,
   a 0.38 gap for a 0.4 marble. Every gap a marble can enter is now at least 1.7 marbles; pegs
   0.9 apart also arched like the funnel did.
3. **Only a marble makes a queue.** The stall rule treated a peg as a neighbour, so wedged
   marbles were never reset.
4. **A long grid is a procession.** 28 rows on the pad finished in start order: correlation
   0.96. A heap three deep on the same pad, plus the gate, brought it to about 0.3.
5. **The regroup gate.** A bar at 45% holds the leaders until 60% of the field arrives or 14 s
   pass. In practice the 14 s runs out first, with about 80 marbles waiting. It is what turns a
   50 s time spread back into a pack.
6. **A skip is not a jump.** Counting any landing more than 2 units ahead called 227 marbles
   skippers for hopping down the cascade. A skip now has to gain 1.5 times the ground covered.
7. **Skips need a cap.** A marble spilled off the start pad, landed on the home straight 14
   units below, and won in 11.7 s. One skip may now gain at most a quarter of the course.
8. **The balcony.** The upper deck's wall on the side over the lower deck is 0.08 high. At 0.3
   nobody went over; at 0.08 about 5% do.

Still true: after the first quarter the order is half settled (0.5 to 0.6). More mixing later in
the course is the next lever, and it is a design choice how much.

## Step A: the piece library, and a finale (2026-11-22)

**The library.** `src/core/pieces.ts`. A course is now a list of pieces: `startPad`, `ramp`,
`squeeze`, `sweeper`, `helix`, `hairpin`, `pegField`, `lanes`, `regroupGate`, `cascade`,
`balcony`, `finishLine`. Each lays its stretch of the one continuous floor and adds what stands
on it. The wide course in `courses.ts` went from 140 lines of hand-placed geometry to 20.

- **Rebuilt, not redesigned.** Before anything was changed, the course built from pieces was
  compared with the hand-built one: 3,086 of 3,088 collision triangles identical to the last
  bit (the other two are the start pad's back wall, different in the last decimal place), and
  every peg, gate, progress sample, the spawn and the finish identical. Five races matched the
  old ones to the second until the first gate opened, then drifted apart inside the old ranges.
- **The builder checks rule 5** (six marbles wide, no gap between 0.5 and 1.7 marbles) and
  `npm run race` prints what it finds. It found one thing nobody had: the four pegs in the middle
  lane stood 0.58 marbles from a divider. They are moved 0.03 out, so the gap is half a marble.
- **Not built:** loop, corkscrew, funnel bowl and jump. The builder lays one unbroken wide floor.
  A jump needs a break in it, a loop or corkscrew needs the tube section the spike tracks use,
  and a bowl is not a strip of track at all. Each needs the builder to join separate stretches.

**A new reading: where the order is decided.** The race report now prints, for each piece, the
order marbles first pass it. `settled` is how close that order is to the finish (1 = decided).
`kept` is how much of the order survived the piece before (1 = it mixed nothing). Ten seeds on
the course as it was:

| Reaching | Settled | Kept through the piece before | Of the first ten here, finish top ten | Winner's place here |
|---|---|---|---|---|
| peg field (10%) | 0.62 | 0.65 (start pad) | 3.3 | 64th |
| sweeper | 0.89 | 0.68 (peg field) | 4.5 | 31st |
| lanes | 0.89 | 1.00 (sweeper) | 4.5 | 31st |
| cascade | 0.92 | 0.96 (lanes and gate) | 5.2 | 32nd |
| upper deck | 0.92 | 1.00 (cascade) | 5.2 | 31st |
| lower deck (59%) | 1.00 | 0.93 (balcony) | 9.6 | 1st or 2nd |
| squeeze, helix, home | 1.00 | 1.00 | 9.8 to 10 | 1st |

1. **The order is made at the start.** Only the pad and the first peg field mix the whole
   field, because only there is the whole field in one heap.
2. **The sweeper, the cascade, the squeeze and the helix mix nothing.** Every marble is the same
   marble on the same slope, so a strung-out field runs through them in order.
3. **The balcony decided the race.** The winner had taken the skip in 8 of 10 races.
4. **The last 40% of the course decided nothing at all.** Past the lower deck no place changed.

**What a late piece can and cannot do.** Added after the helix; five seeds each, except the
last row, which is the ten-seed run below:

| Added late | Whole-field order kept across it | Of the first ten into it, finish top ten | Cost |
|---|---|---|---|
| Peg field | 0.99 | 7.8 | Last marble 16 s later: it throttles the field |
| Second balcony | 0.97 | 10 | About 10 s longer; almost nobody went over it |
| Gate (14 s) then pegs, no middle gate | 1.00 | 4.8 | Quarter-way number worse, 0.67 |
| Gate (14 s) then pegs, both gates | 0.99 | 5.8 | First finisher 20 s later |
| **Gate (6 s) then wider pegs, both gates** | 0.98 | 3.7 | First finisher 9 s later |

- **A peg field does nothing to a field that is already strung out.** It needs a pack.
- **A balcony needs a pack too.** Marbles go over a low wall when a crowd shoves them.
- **A short hold and then pegs reopens the race for the win.** Six seconds collects the first
  16 to 35 marbles, and the pegs straight after decide which of them wins.

**The finale now on the wide course:** an 8 unit pen that widens to 5.2, a gate that holds for
`finaleGateMaxWait` (6 s), a 10 unit peg field, and 12 units to the line. Ten seeds each side:

| Measure | Before | With the finale |
|---|---|---|
| Course length | 145 | 163 |
| Everyone finishes | 10 of 10 races | 10 of 10 races |
| First finisher | 49.8 to 52.5 s | 58.6 to 63.3 s |
| 90% home, after the first | 28.8 s | 28.4 s |
| Last marble | 83.7 to 102.6 s | 93.4 to 106.1 s |
| Resets | 4 to 13 | 3 to 12 |
| Marbles that took a skip | 9 to 24 | 11 to 22 |
| Lead changes | 17 to 50 | 26 to 76 |
| Of the first ten past the helix, finish top ten | 10 | 3.7 |
| Winner's place leaving the helix | 1st | 11th |
| Winner had taken the balcony skip | 8 of 10 | 2 of 10 |
| Start order vs finish order | 0.23 to 0.32 | 0.23 to 0.32 |
| Quarter-way order vs finish order | 0.51 to 0.63 | 0.51 to 0.67 |
| Step time, 99th percentile | up to 5.2 ms | 3.3 to 6.1 ms |

- **The quarter-way number did not move, and no late piece will move it.** It is a rank
  correlation over all 300, and it only falls when most of the field is held in one heap. A
  finale reorders the twenty or thirty marbles it holds. Getting it under 0.5 means a longer
  hold at the middle gate or a second start, and both are a choice about how the race feels.
- **The finale takes back most of what the balcony skip earned.** A skipper now reaches the
  last gate first and waits for the pack. Whether the skip should still win races is a design
  choice; the hold length is the dial.
- Step times were taken with a browser running the same race on the same machine for part of
  the run. At most 4 of about 5,900 steps in a race went over half a frame.

**Not verified:** frame rate with the finale (the app's browser pane was hidden, which throttles
it; the finale was seen drawing correctly), anything in OBS, and how the six-second hold looks.

## Step B: moving pieces (2026-11-23)

**What was built.** The simulation has kinematic bodies: a moving piece goes where its `pose`
says and pushes marbles out of its way. Four pieces in `src/core/pieces.ts`, and a course that
uses them one after another (`machines`, a working id; 122.6 units, 14 moving pieces).

| Piece | What it is | How it stays safe |
|---|---|---|
| `spinners` | Crosses turning flat on the floor, neighbours opposite ways | Arm tips are held to the wedge rule: 1.75 marbles from a wall |
| `pendulums` | Balls on arms swinging across the track | At the ends of the swing the ball is above the marbles, so it cannot pin one to a wall |
| `lift` | Paddles that follow the floor up a ramp and sink into a level landing | Paddles come up out of the floor and go down into it; nothing is above them |
| `tippingBucket` | A tray that holds a batch against its lip, then tips under the floor | It tips away from the marbles; while down the track is open |

- A marble on the bucket's tray counts as on the track, and the queue for the lift and the
  bucket has no shake and no stall reset. Both are new rules in `world.ts`.
- The lift is the first piece that goes uphill, so a course can now be longer than its drop.
- **The wide course is untouched.** Its ten races come out the same in every outcome column.

**Does a full field race on it?** Ten seeds, 300 marbles:

| Measure | Bound (plan, section 2) | Machines course |
|---|---|---|
| Everyone finishes | 100% | 10 of 10 races |
| First finisher | `TODO(joel)` | 31.1 to 36.5 s |
| 90% home after the first | under 35 s | about 26 s |
| Last marble | | 66.7 to 70.1 s |
| Resets | under 5% | 0 to 1 a race |
| Marbles forced through the floor or off the course | | 0 |
| Marbles taking a skip | 3 to 15% | 0: the course has no risky line |
| Start order vs finish order | under 0.4 | 0.30 to 0.38 |
| Quarter-way order vs finish order | under 0.5 | 0.64 to 0.71 (misses, as the wide course does) |
| Of the first ten into the bucket, finish top ten | proposed under 5 | 5.4 (just misses) |
| Bucket tips a race | | 9 to 11 |
| Step time, 99th percentile | under 8.3 ms | 5.9 to 7.5 ms |

**What each piece does to the order.** Same reading as step A: `kept` is how much of the order
survives a piece (1 = it mixed nothing). Each piece was also taken out in turn, five seeds each.

| Piece | Order kept through it | With it taken out | What else changes |
|---|---|---|---|
| Spinners | 0.80 | 0.83 | The start pad drains more slowly; last marble 4 s later |
| Lift | 0.99 | cannot be taken out | Carries about 16 marbles a second (one census); the queue never passed about 40 |
| Pendulums | 0.99 | 1.00 | First finisher 2 s later |
| Tipping bucket | 0.99 | 1.00 | First finisher 3 s later, last marble 6 s later |
| Peg field after the bucket | 0.95 | not tried | Of the first ten into it, 5.8 finish top ten |

1. **None of the moving pieces mixes the whole field.** This is step A's finding again: only a
   heap gets shuffled, and these pieces pass a stream through in order.
2. **Spinners are a throttle more than a mixer.** The wide course's first peg field kept 0.68
   of the order; spinners in the same place keep 0.80, barely under the 0.83 of a bare floor.
   Turning them twice as fast mixed no better (0.80) and knocked 0 to 4 marbles a race off the
   course, so the speed stays at 2.4 s a turn.
3. **The bucket is the one piece that moves the winner.** Over ten seeds the eventual winner
   went into it about 9th and came out about 3rd. With the bucket taken out the winner was
   already about 3rd going in. This is means over few races and one of the three five-seed runs
   that had the bucket did not show it (7th in, 7th out), so treat it as likely, not settled.
4. **A narrow peg field before the line was the real bottleneck.** The first layout had the wide
   course's three-and-two peg rows there: 90% were home 40 s after the first. With no pegs it
   was 20 s; with the wider four-and-three rows now on the course it is 26 s.

**Under more load.** 500 marbles, two seeds: everyone finishes, nothing is forced through
anything, 0 to 1 resets. Step time is 10.2 to 10.6 ms at the 99th percentile, over the budget,
with about 500 to 600 steps a race over half a frame.

**Step time, and a correction to step A.** Step A recorded the wide course at 3.3 to 6.1 ms and
blamed the higher readings on a browser running alongside. Today the wide course reads 5.4 to
6.2 ms with the browser idle. The code from before step B and the code after it, run back to back
on the same three seeds twice, read 5.6 to 6.2 ms and 5.9 to 6.9 ms. So the kinematic work costs a
course without moving pieces at most a few tenths of a millisecond, inside the spread between
runs, and the 3.6 ms readings in step A were a quieter machine, not a faster build.

**Not built:** the see-saw. It moves under the marbles' own weight, so it is a hinged dynamic
body, not a kinematic one. The loop, corkscrew, bowl and jump from step A are still open.

**Not verified:** frame rate with moving pieces (the app's browser pane was hidden, which
throttles it; the four kinds were seen drawing and moving in screenshots), anything in OBS, and
how any of it looks at speed. That no piece can pin a marble is by design and by 0 forced
through in about 45 races, not by proof. Each of the five code commits was not typechecked on
its own; the final state passes typecheck, the skip check and the build.

## Step C: cards, played by bots (2026-11-23)

**What was built.** Markers on the track, and six cards in the simulation (`src/core/cards.ts`,
effects in `world.ts`). A card is armed and fires when its marble next rolls over a marker. Bots
(`src/core/bots.ts`) deal every marble two cards at random and play each at a random marker.
`npm run race -- --cards` races them; `?cards=1` shows them on the Stage.

| Card | What it does | Worth more at the back |
|---|---|---|
| Boost | 3 units a second added along the track | Yes, up to twice |
| Hop | 4 a second out of the floor, 1 along | No |
| Shield | For 4 s, a marble touching it is sent away along the floor at 1.5 | Lasts up to twice as long |
| Heavyweight, Featherweight | 3 times and 0.4 times the mass for 6 s | Lasts up to twice as long |
| Safety Net | The next fall resets with no hover | No |

"Worth more at the back" reaches twice at a quarter of the course behind the leader. The field
is so spread that the average card was worth 1.67.

**Does the course still pass with everyone playing?** Wide course, twenty seeds each side:

| Measure | Bound | No cards | Two random cards each |
|---|---|---|---|
| Everyone finishes | 100% | 20 of 20 | 20 of 20 |
| First finisher | | 58.5 to 63.3 s | 55.5 to 63.1 s |
| 90% home after the first | under 35 s | 28 s | 31 s |
| Resets | under 5% | 0.7 to 4%, mean 2.6% | 3 to 6.7%, mean 5.0% (at the limit) |
| Fell off the course | | 0 to 4 | 1 to 10 |
| Marbles taking a skip | 3 to 15% | 3 to 7% | 5 to 19%, mean 10.5% |
| Winner had taken a skip | | 3 of 20 | 8 of 20 |
| Start order vs finish order | under 0.4 | 0.20 to 0.32 | 0.20 to 0.35 |
| Quarter-way order vs finish order | under 0.5 | 0.51 to 0.67 | 0.46 to 0.59 |
| Of the first ten past the helix, finish top ten | proposed under 5 | 3.7 | 5.2 |
| Step time, 99th percentile | under 8.3 ms | 5.5 to 7.5 ms | 5.4 to 6.2 ms |

On the machines course, ten seeds: everyone finishes, 0 to 6 resets a race (0 to 1 without
cards), and 90% are home 31 s after the first (26 s without).

**Is it fair?** Cards are dealt at random, so if a card did nothing its holders would finish in
the middle (150.5) and take a third of the top-ten places and of the wins. Wide course, twenty
races, about 2,000 holders of each card. One standard error is 1.9 places, 0.03 of the top-ten
share, and 0.1 of the wins.

| Card | Mean place, from the middle | Share of top-ten places | Share of wins |
|---|---|---|---|
| Boost | 0.2 better | 0.38 | 0.45 |
| Hop | 2.7 better | 0.40 | 0.15 |
| Shield | 1.6 worse | 0.34 | 0.45 |
| Heavyweight | 2.1 worse | 0.23 | 0.25 |
| Featherweight | 2.1 better | 0.35 | 0.40 |
| Safety Net | 1.4 worse | 0.33 | 0.30 |

No card moves its holders more than 3 places in 300, and no share of wins is two standard
errors from a third. Twenty winners is too few to say more than that. The one number that stands
out is Heavyweight's top-ten share, 0.23: it was 0.30 with scaling off and 0.31 on the machines
course, so about 0.28 over all three, which is under a third by more than chance would usually give.

**Does a card do anything?** Fair could mean useless, so the report also counts places gained in
the five seconds after a card fires, against marbles that rolled over a marker with nothing armed.

| Card | Wide course | Wide, worth the same anywhere | Machines course |
|---|---|---|---|
| Nothing armed | 2.3 | 2.2 | -1.5 |
| Boost | 5.8 | 4.5 | 3.1 |
| Hop | 5.4 | 5.0 | 4.4 |
| Shield | 1.8 | 2.1 | 0.2 |
| Heavyweight | 2.5 | 2.6 | 0.1 |
| Featherweight | 2.7 | 2.2 | -3.4 |
| Safety Net | 2.3 | 2.6 | -1.7 |

1. **Boost and Hop work.** Each is worth about 3 to 6 places over doing nothing, for five seconds.
   By the finish it has washed out, unless it was played late: both take a little more than
   their third of the top ten.
2. **"Worth more at the back" does what it says.** A Boost gains 3.5 places over nothing with it,
   2.3 without.
3. **Hop is a second Boost, not a jump at the balcony.** Its holders skipped no more often than
   anyone else (11% against 10 to 12%). A hop goes up and forward; getting over the low wall
   needs to go sideways.
4. **Shield, the weights and Safety Net do nothing for the marble that plays them.** Featherweight
   costs two places on the machines course.
5. **Shield is the card that hurts the race.** Dealt alone to the whole field it gave 12 to 20
   resets and 44 to 63 skippers a race, and 90% home 11 s later. It is the reason resets sit at
   the limit and skips doubled: it pushes neighbours over the balcony's low wall. Its first
   version pushed straight away from itself and threw marbles resting on top of it over the
   walls: 21 to 39 fell in a race.
6. **Safety Net is almost never used.** About 100 marbles hold one in a race and 0.55 of them
   fall. It is a dead card for nearly everyone who takes it.
7. **Cards mix the field a little.** The quarter-way number moved from 0.58 to 0.51, the first
   thing since the start heap to move it. But the first ten past the helix now hold their places
   more often (5.2 against 3.7), most likely because a leader who saved a Boost for the last
   marker pulls clear.

**What this does not show.** The bots play at random. A viewer who saves a Boost for the last
marker, or times a Shield at a gate, is not measured here, and that is where a card could turn
out too strong. The five-second count is one window chosen once.

**Not verified:** cards on the Stage were seen as coloured shells in two screenshots, nothing
more. Frame rate with them is unmeasured (the browser pane is hidden). Each code commit was not
typechecked on its own.

## Step D: water (2026-11-23)

**What was built.** Water is a depth and a current over a stretch of track (`src/core/water.ts`).
A marble in it is lifted by how much of it is under the surface and dragged towards the water's
own speed. Marbles are glass, which sinks, or wood, which floats. Three pieces, and a course
that has all three (`water`, a working id): the wide course with a flume where its lanes were, a
splash pool where its middle gate was, and a bowl where its steps were.

| Piece | What it is | What went wrong first |
|---|---|---|
| `flume` | A thin film running at 6 a second over a straight | Nothing |
| `splashPool` | The floor dips 0.6 under a level surface and comes back up to a lip | 11 to 13 marbles a race stopped at the lip for good: the water thins to nothing there and the last ones out have nobody behind them. The current now carries them over |
| `bowl` | A wet cone entered along the rim, left through a hole in the middle onto a pan | 16 a race circled just outside the hole for good, held in orbit by a swirl of one speed. The swirl now slows towards the hole |

The bowl is the first piece that is not a strip of track. The builder can now leave a gap in the
floor, the centre line winds through the bowl as a spiral so a marble anywhere on the cone has a
place in the race, and nothing inside it counts as a skip.

**The water spike.** The plan's test: the three pieces on the wide course, 300 marbles, bounds
still met, step time in budget. Ten seeds:

| Measure | Bound | Water course |
|---|---|---|
| Everyone finishes | 100% | 10 of 10 races |
| First finisher | `TODO(joel)` | 61.7 to 67.4 s |
| 90% home after the first | under 35 s | 35.0 s: on the bound, not inside it |
| Resets | under 5% | 0 to 3 a race |
| Marbles taking a skip | 3 to 15% | 3 to 7% |
| Start order vs finish order | under 0.4 | 0.20 to 0.33 |
| Quarter-way order vs finish order | under 0.5 | 0.62 to 0.72 (misses, as every course has) |
| Of the first ten past the helix, finish top ten | proposed under 5 | 3.9 |
| Step time, 99th percentile | under 8.3 ms | 6.6 to 7.3 ms |

It passes, narrowly on one line. The course is 204 units against the wide course's 163, and the
step time is about a millisecond closer to the budget.

**What each piece does to the order.**

| Piece | Order kept through it | Note |
|---|---|---|
| Flume | 1.00 | Carries the field in order |
| Pool, then the sluice gate at its lip | 0.98 | The wide course's lanes and gate kept 0.96 |
| Bowl, in the course | 0.92 | The field reaches it as a stream |
| Bowl, alone, the whole field arriving together | 0.13 | A shuffle: the winner went in 77th |

1. **The bowl is the first piece that shuffles a whole field**, and only when the field arrives
   together. That is step A's finding from the other side: a heap mixes, a stream does not.
2. **Even in a stream the bowl reorders the front.** Of the first ten into it in the course,
   0.1 finished in the top ten, and the eventual winner went in 36th and came out 19th. First
   into an empty bowl is no advantage: a marble alone circles longer than one in a crowd.
3. **A pool on its own regroups nobody.** Without the sluice, each marble crawled through and
   90% were home 38 s after the first. With a regroup gate at the lip the pool is where the
   leaders wait, and it was 31 s (measured before the bowl went in).
4. **300 marbles pass the bowl in about 14 s** from the first one out.

**Is the material a stat?** Half the field in wood, ten seeds each:

| | Glass, mean place | Wood, mean place | Top-ten places, glass : wood |
|---|---|---|---|
| Flume, pool and sluice only | 148 | 153 | 54 : 46 |
| With the bowl | 121 | 180 | 71 : 29 |

Without the bowl there is no difference to see. With it, glass is 59 places ahead on average,
which is thirteen standard errors. Wood floats on the bowl's film, so the cone pulls it in less
and it circles longer. The race is also slower: 90% home 40 s after the first, against 35 s.
As built, in any course with a bowl, the material is a stat.

**Cards on the water course.** Ten seeds, two random cards each: everyone finishes, 5 to 10
resets a race, and 90% are home 37 s after the first, over the bound. No card's holders finish
more than 1.5 places from the middle.

**A hole in the rules, found by the card bots.** In one race a marble was shoved off the first
curve, fell onto the finish line and won in 23 seconds with no skip against its name. The finish
was checked before the skip cap. A marble more than a quarter of the course from the line is
now sent back like any other capped skip, and that race's first finisher is at 56.6 s. This was
on an earlier layout that put the line under the first curve; the rule would have failed on any
course that did.

**Not built:** the rest of the plan's water list (funnel, half-pipe, blaster, lazy river,
waterfall, whirlpool). A speed slide and rapids are made from these pieces on the river course
in step E. The water is a flat see-through sheet: no moving surface, foam or splashes.

**Not verified:** the water and the bowl were seen on the Stage in five screenshots, and the
camera follows the leaders, so the whole bowl was never in one picture. Its shape is checked by
3,000 marbles getting through it, not by eye. Frame rate is unmeasured (the browser pane is
hidden), and nothing has run in OBS.

## Step E: two more courses (2026-11-23)

Both are built from the piece library, with working ids. Each has pickups on it (step F); the
numbers below are with them, and without where it matters.

- **climb** (160 units, dry). Built round the lift: down, up again, and down a second time.
  Pad, pegs, bend, lanes, gate, balcony, bend, lift, tipping bucket, pegs, line.
- **river** (178 units, water). Pad, pegs, a wet bend, a pool with a sluice, balcony, a second wet
  bend, a steep speed slide, rapids, a six-second hold, the bowl, line.

**Both were laid out wrong the first time.** As first raced, five seeds each, both finished
cleanly and missed the same two bounds:

| | Marbles taking a skip | Of the first ten into the finale, finish top ten |
|---|---|---|
| climb, balcony after the lift | 0 to 2 a race | 6.6 |
| river, balcony after the rapids, bowl with no hold | 0 to 3 a race | 8.2: the winner led from a third of the way in |

The balcony and the bowl both need a pack, and both stood where the field was strung out. The
balcony now comes straight after the gate on both courses, and river's bowl has a six-second
hold in front of it. That is step A's finding a third time, and it is now rule 10 in `CLAUDE.md`.

**As they stand.** Ten seeds each, 300 marbles:

| Measure | Bound | climb | river |
|---|---|---|---|
| Everyone finishes | 100% | 10 of 10 | 10 of 10 |
| First finisher | `TODO(joel)` | 60.6 to 63.7 s | 55.6 to 57.9 s |
| 90% home after the first | under 35 s | 31 s | 35.3 s: just over |
| Resets | under 5% | 2 to 4% | 2 to 4% |
| Marbles taking a skip | 3 to 15% | 3 to 8% | 8 to 13% |
| Start order vs finish order | under 0.4 | 0.24 to 0.31 | 0.25 to 0.32 |
| Quarter-way order vs finish order | under 0.5 | 0.48 to 0.66 | 0.50 to 0.66 |
| Of the first ten into the finale, finish top ten | proposed under 5 | 6.5 | 4.1 |
| Step time, 99th percentile | under 8.3 ms | 6.5 to 6.9 ms | 6.5 to 7.2 ms |

- **climb's finale is the weak one.** The tipping bucket moves the eventual winner from 6th to
  4th; the first ten into it mostly stay the first ten. A hold in front of it, as on the wide
  course and on river, is the obvious next thing to try.
- **river's finale works.** The winner goes into the bowl about 7th. Hold, then bowl, does what
  hold, then pegs, does on the wide course.
- **river only makes its skip bound because of a pickup.** Marbles leave a pool on a gentle
  current and do not shove each other over the balcony's low wall: without the trampoline
  beside it, 0 to 5 a race skipped. With it, 23 to 39.
- **river is on the spread bound, not inside it**, as the water spike was. The water courses
  are longer, and the pool and the bowl each hold the field a little.
- Step times are from a second run of the same ten seeds with nothing else on the machine; every
  outcome matched the first.

**Not verified:** each course was seen on the Stage in two screenshots, which is enough to say
it draws and not enough to say it looks right. Their layouts are checked by a script that looks
for floor running into floor, and by 300 marbles finishing.

## Step F: pickups and crowd events (2026-11-23)

**What was built.** Pickups are patches on the floor, placed like any other piece: a speed strip,
felt, a trampoline, and paint, which only changes a marble's colour. Crowd events go up on a
signboard, start three seconds later, run for a while, and leave an eight-second cooldown; one at
a time. Five: tailwind (pushes the back half of the field), low gravity, open the gate, flood
(every current runs faster), and fans (blow across the track where a course has them). A
stand-in crowd calls one at random whenever the signboard is free, about six a race.
`npm run race -- --events`, `--no-pickups`; `?events=1` on the Stage.

**Pickups.** Ten seeds, each course with and without:

| | climb, without | climb, with | river, without | river, with |
|---|---|---|---|---|
| Marbles taking a skip | 8 to 14 | 10 to 24 | 0 to 5 | 23 to 39 |
| Fell off the course | 0 to 6 | 2 to 4 | 0 to 2 | 4 to 9 |
| Resets | 4 to 11 | 5 to 12 | 0 to 6 | 7 to 11 |
| Winner had taken a skip | 2 of 10 | 5 of 10 | 1 of 10 | 3 of 10 |

1. **The trampoline is the pickup that matters.** Beside the balcony's low wall it makes the
   gamble: 60 to 90 marbles a race bounce on it, and on river it is the only reason anyone
   skips. At a throw of 3.5 it put 14 marbles a race off the course on river; at 3, six.
2. **A speed strip everyone crosses changes nothing.** All 300 roll over climb's and the first
   finisher is at 62.1 s with it and without. River's first strip was on the speed slide, below
   the water's own speed, and did nothing at all: the two runs matched to the last digit.
3. **Felt has to be where marbles roll.** On the inside of a banked bend two a race touched
   it. On the outside, 220.

**Events, one kind at a time.** Climb, five seeds each, against no events (90% home 31 s after
the first, 8 resets, 3 falls, 18 skips, quarter-way order 0.58):

| Event | What it did |
|---|---|
| Tailwind | Closed the field: 90% home 23 s after the first. Quarter-way order 0.40, the first thing to put it under the 0.5 bound. Skips tripled to 54. On river, 29 s against 35 |
| Low gravity | First finisher 3 s later, 16 resets, 21 skips. Marbles bounce higher and go slower |
| Open the gate | Fired in three races of five. No change to see |
| Fans, blowing away from the balcony's low wall | Skips down from 18 to 15 |
| Flood (river) | Little: 7 resets, 5 falls, 90% home 35 s after the first |

**Every event at random.** Ten seeds each:

| Measure | Bound | climb | river |
|---|---|---|---|
| Everyone finishes | 100% | 10 of 10 | 10 of 10 |
| 90% home after the first | under 35 s | 28 s | 33 s |
| Resets | under 5% | 1 to 4% | 1 to 5% |
| Fell off the course | | 1 to 4 | 2 to 14 |
| Marbles taking a skip | 3 to 15% | 4 to 13% | 8 to 16% |
| Start order vs finish order | under 0.4 | 0.19 to 0.31 | 0.22 to 0.31 |
| Quarter-way order vs finish order | under 0.5 | 0.47 to 0.60 | 0.47 to 0.62 |
| Step time, 99th percentile | under 8.3 ms | 6.6 to 7.3 ms | 6.6 to 8.1 ms |

Both courses pass with events firing, and both come home more tightly than without, because of
the tailwind.

**It did not start that way.** As first tuned, 6 to 62 marbles a race fell off the course with
events on. Each cause was found by firing one event alone and asking where the falls were:

| Event | What went wrong | What changed |
|---|---|---|
| Low gravity at 0.45 | 17 a race bounced off | 0.65 |
| Open the gate | Called three seconds into the race, with nobody at the gate. The field never regrouped: 90% home 41 s after the first, 28 falls | Only a gate with half of what it waits for already at it |
| Fans at 5, towards the low wall | 16 a race blown clean over the lower deck | 2.5, and blowing the other way |
| Flood at twice the current | An 8-a-second slide became 16: 16 a race thrown off | 1.4 times |
| Tailwind in the bowl | Pushed round the cone at 6 a second, 114 a race went over its wall | No tailwind inside a bowl |

Nearly every fall on climb was at one place: the balcony's upper deck. Anything that adds
speed there, sideways or forwards, carries a marble over the lower deck instead of onto it.

**Cards on the two new courses.** Ten seeds each, two random cards a marble: everyone finishes
and no card's holders finish more than 3 places from the middle. But resets are 5 to 9% on
climb and 3 to 8% on river, and 90% are home 36 s after the first on both. That is over two
bounds, and it is the Shield again, as in step C.

**Not built:** the bubble and the magnet rail (they need a gap and a loop no course has); fork
left or right, open the second lane, the trapdoor, releasing the pendulum and the big marble.
There is no vote, no hype meter and no streamer button: the crowd here is a random number. Of
the plan's three cooldowns only the one for the whole race exists.

**Not verified:** how any of it looks in motion. The signboard and the pickups were seen on the
Stage in three screenshots: the board goes up, the patches are where they were placed. The
chime was not heard. The signboard's words are the working ids; what a viewer reads is
`TODO(joel)`. The step times with events were taken with other work on the machine.

## Step G: the raft spike (2026-11-23)

**The question.** The plan called rafts its riskiest idea: a wide rigid body in a channel may
jam, and if it does, rafts stay a ride and never become a mode. The spike: 40 rafts of 6 down a
straight channel with rapids, counting how many get home, how many stop for good, how many go
over, and the step time. `npm run rafts`.

**What was built.** `src/core/rafts.ts`, beside the race and not part of it. A raft is one rigid
body, 1 wide and 1.6 long. Its crew is drawn riding and is not in the physics, so 40 rafts are
40 bodies. The water lifts and drags each corner of the hull, which is what rights a raft or
fails to. The channel is 78 units long and 5.2 wide, with five rows of rocks.

**Do they jam?** Twenty runs of 40 rafts each. The rock layouts differ in the narrowest gap a
raft must pass.

| Hull | No rocks | Gap 2.35 | Gap 1.75 | Gap 1.05 |
|---|---|---|---|---|
| Grip 0.3, no keel (the first build) | 39.7 home, least 34 | 17.6 home, least 3 | 13.6 home, least 1 | not run |
| Grip 0.3, keel | not run | 39.6 home, least 34 | 37.9 home, least 19 | 26.8 home |
| Grip 0.05, no keel | not run | 40 in all 20 | 40 in all 20 | 6.6 home |
| **Grip 0.05, keel (now the default)** | 40 in all 20 | 40 in all 20 | 40 in all 20 | 24.8 home, least 18 |

1. **As first built, they jam badly.** A box hull that grips like wood spins in the current,
   catches a rock or a wall corner first, and the rafts behind lock against it like logs.
2. **Grip is what decides it.** A slippery hull slides off whatever it touches. At a grip of
   0.05 every raft got home in 40 runs out of 40 on the two wider layouts.
3. **A gap must be wider than a raft is long.** 1.75 against a length of 1.6 never jammed; 1.05,
   about one raft's width, jams whatever the hull. Nothing between those two was tried.
4. **A keel helps and is not enough on its own.** It keeps a raft pointing downstream. With it
   the last raft is home in 34 s instead of 43 s through the 1.75 gaps.
5. **A round hull is no cure.** With the same grip it did no better than a box (five runs: 13
   of 40 home through the widest gaps).
6. **They hardly ever go over.** On the default hull, 0.05 to 0.45 tips in a run of 40.
7. **Step time is not the risk.** 3.3 ms at the 99th percentile at worst, taken with other
   races running on the machine.

**The verdict the plan asked for.** Rafts do not have to stay a ride. They get down a channel
with rocks in it every time, on two conditions that are design choices and not luck: hulls that
do not grip, and no gap narrower than a raft is long. Raft Rush can be built on that.

**Not verified by the spike:** anything but a straight channel (Raft Rush, below, adds bends
and a waterfall). Gaps between 1.05 and 1.75 are untried. One run of 80 rafts got every raft home, but the spike's
start only has room for 40, so the back half started stacked on each other and it is not a
clean test.

## Step G: Raft Rush (2026-11-23)

**What was built.** A team mode on the spike's rafts: 300 marbles dealt at random onto 50 rafts
of six, and a raft's place is its crew's place. The course (`rush`, a working id, 168 units) is
calm water to start on, a run, a wide bend, rapids, a waterfall, a bend the other way, more
rapids, and the line. `npm run rafts -- --rush`; `?scenario=rush` on the Stage.

- **A raft that goes over spills its crew.** They swim to the next checkpoint at 1.5 a second,
  never less than three seconds, and reboard there.
- **A raft that stalls for eight seconds is carried** to the next checkpoint.
- **The current runs faster for rafts at the back**, by up to three quarters. See below.

**Twenty races:**

| Measure | Raft Rush |
|---|---|
| Every raft home | 20 of 20 races |
| First raft | 43.5 to 45.1 s |
| Nine rafts in ten home, after the first | 7 s |
| Last raft | 49.6 to 58.6 s |
| Crews spilled | 5 to 11 a race |
| Rafts carried round a stall | one, in twenty races |
| Rafts that left the channel | 0 |
| Starting rows vs finishing order | 0.21 to 0.65, mean 0.45 |
| Step time, 99th percentile | 2.0 to 2.7 ms |

1. **Rafts go round bends.** The one thing the spike had not tried: two half-turns of radius 8,
   and nothing wedged. One stall in twenty races.
2. **The waterfall is where crews spill**, as it should be, and a spill costs a raft places
   without ending its race.
3. **Left alone, rafts finish in the order they started.** They start in thirteen rows of four,
   and with a plain current the finishing order matched the starting rows at 0.75. Marbles had
   the same fault and a heap fixed it; rafts cannot start in a heap.
4. **The catch-up current is what makes it a race.** Ten races each:

| Current for the rafts furthest back | Starting rows vs finish | Nine in ten home, after the first | Crews spilled |
|---|---|---|---|
| No faster | 0.75 | 15 s | 1.9 |
| Half as fast again | 0.58 | 8 s | 3.5 |
| Three quarters faster (adopted) | 0.46 | 7 s | 7.1 |
| Twice as fast | 0.31 | 5.5 s | 8.3 |

   It is a rubber band, and it shows in the spill count: a faster current tips more rafts. At
   three quarters the order is still above the 0.4 that marble courses are held to.

**Not built:** leaning left or right at a fork (no course has a fork), viewers choosing a team
(crews are dealt at random, which is `TODO(joel)` to decide), swimmers shown in the water (a
spilled crew waits on its raft where it tipped, then appears at the checkpoint), and the log ride.

**Not verified:** Raft Rush was seen on the Stage in three screenshots: rafts with their crews
on the starting water and rounding the first bend. The waterfall, a spill and the finish were
not seen. Frame rate is unmeasured. Whether a raft's place being six marbles' place feels fair
to the viewers on it is a question for a stream, not a simulation.

## Step H: the Regatta (2026-11-23)

**The question.** The plan's worry was step time: a boat's hull is not a sphere, and 200 of
them might cost too much. `npm run regatta`; `?scenario=regatta` on the Stage.

**What was built.** `src/core/regatta.ts`, beside the race like the rafts. A lake 60 by 92, four
buoys to round in order, and one small boat for each marble. Nobody steers: each boat sails
itself to the next buoy. The wind is what the crowd would control. It swings 45 degrees one way
or the other every 20 seconds (a coin stands in for the vote), and a boat cannot point closer
than 45 degrees to it, so a buoy upwind has to be reached in zigzags. Boats are held flat on the
water: they slide, turn and bump, and cannot tip.

**Step time.** Ten races each:

| Fleet | Step time, 99th percentile | Budget |
|---|---|---|
| 100 boats | 1.0 ms | 8.3 ms |
| 200 boats | 1.8 to 2.1 ms | 8.3 ms |
| 300 boats | 3.2 to 3.4 ms | 8.3 ms |
| 200 boats with pointed bows | 2.3 to 2.6 ms | 8.3 ms |

It is not a risk. Boats held flat on open water touch each other far less than 300 marbles in a
trough do, and a pointed hull costs about a third of a millisecond more than a box.

**Is it a race?** 200 boats, ten races:

| Measure | Regatta |
|---|---|
| Every boat home | 10 of 10 races |
| First boat | 53 to 62 s |
| Nine boats in ten home, after the first | 36 s |
| Last boat | 106 to 140 s |
| Lead changes | 15 to 33 |
| Starting rows vs finishing order | 0.08 to 0.51, mean 0.34 |
| Luck of the sail vs finishing order | 0.09 |
| Times the wind swung | 5 to 7 |
| Times a boat went about | 510 to 1,370 |

1. **It is a race, and the wind is why.** The lead changes hands about twenty times, the start
   rows decide little, and the small luck each sail is given decides almost nothing.
2. **The wind's swings help more than they hurt.** With a steady wind dead against the first
   leg, the first boat is home 11 s later and nine in ten are home 56 s after it, not 36.
3. **The tail is long.** The last boat is over a minute behind the first. A swing that puts the
   wind against the back of the fleet leaves it beating while the front has finished.
4. **Solid buoys trapped boats.** As first built, a boat that had rounded one buoy with the next
   dead ahead through it sat pressed against it for the whole race, and with a steady wind six
   boats ended against a buoy they could not sail round without pointing into the wind. Boats
   now steer round a buoy close ahead, and one that has stopped bears away across the wind for
   two and a half seconds. That happens about 74 times a race in a fleet of 200.

**Not built:** the vote that swings the wind (a coin does it), sails as a cosmetic slot, any
sign of the wind on the Stage beyond a line in the readout, and waves or current on the lake.
Boats cannot tip, so nothing here is a spill.

**Not verified:** the regatta was seen on the Stage in three screenshots: the fleet, each boat
with its marble and a sail, working up the lake. A whole race was not watched, so whether the
zigzags read as sailing, and whether a boat bearing away looks like a mistake or a manoeuvre, is
unjudged. The page's readout said 30 frames a second in one of them and 12 in another; the pane
it runs in is hidden, so neither number means anything.

## Step I: three formats (2026-11-23)

**What was built.** `src/core/formats.ts`: ways of making a session out of races. Each runs on
the page with `?format=heats|endurance|relay` and in a report with `npm run formats -- NAME`.
Under them the race gained three things: a rule for when it is over (40 s after the first marble
home, or a cap; whoever is still out is placed by how far they got), marbles that can be held on
the start pad and let go, and water that runs down over time.

**Heats into a final.** 600 entrants dealt into two heats of 300 on the wide course; the first
150 home in each go to one final, with start places dealt afresh. Four sessions:

| Measure | Heats |
|---|---|
| A heat | 92 to 103 s |
| The final | 92 to 101 s |
| The whole session, with a 5 s pause between rounds | 5 minutes |
| The final winner's place in their heat | 23rd to 149th |
| Heat order vs final order, among finalists | -0.17 to 0.07 |
| Of the final's top ten, how many were top ten in their heat | 0 or 1 |

- **It works, and the final is a fresh race.** Where a marble came in its heat says nothing
  about where it comes in the final. One winner had qualified 149th of 150.
- **So a heat is a cut, not a seeding.** Half the field goes out and the other half starts
  level. Whether doing well in a heat should buy anything in the final is a choice.
- **Five minutes is one race's worth of waiting for a viewer who goes out in a heat.**

**Funnel endurance.** 300 marbles pour into a wide shallow funnel with a small hole and a swirl
that runs down over 45 s; the last to drop through has won. Ten rounds:

| Measure | Endurance |
|---|---|
| The round | 28 to 31 s |
| First drop | 13 to 14 s |
| Half the field gone | 21 s |
| Still circling at the cap | 0 |
| The last ten, from ten left to none | 1 to 4 s |
| Order onto the funnel vs result | 0.04 to 0.21 |
| Resets | 0 to 6 |

- **It is a round, and it is pure luck**, as intended: when a marble arrives says nothing about
  when it drops.
- **It is not the long last-marble duel the idea promises.** With 300 marbles the funnel drains
  as a crowd, and the end is the back of a queue at the hole: the last ten go in under four
  seconds. The duel belongs to a small field. A final of the last sixteen from a heat would be
  one; 300 at once is a thirty-second filler.

**Relay.** 300 marbles in 75 teams of four on a short course (61 units). The first of each team
races; as it crosses the line its team's next marble is let go from the pad. Ten rounds:

| Measure | Relay |
|---|---|
| Every team home | 10 of 10 |
| First leg | 13 to 16 s |
| First team home | 62 to 68 s |
| Nine teams in ten home, after the first | 18 s |
| Lead changes | 11 to 43 |
| Order after the first leg vs final order | 0.78 to 0.86 |
| The winning team's place after the first leg | 1st to 7th |
| Resets | 0 |

- **It works**, and the pad doing duty as the changeover holds up: nothing is reset, nothing
  falls.
- **The first leg decides most of it.** The first runners go as a crowd through the pegs and
  come out spread over several seconds. Everyone after that runs almost alone on an empty
  track and takes almost the same time, so the gaps from leg one are carried to the line. The
  later legs need something that varies: a card, an event, or a course where a marble alone can
  gain or lose.

**Step time.** 5.2 to 5.7 ms at the 99th percentile for heats, 5.3 to 7.8 ms for endurance (the
whole field on the funnel at once), 1.5 to 2.0 ms for the relay.

**Not built:** heats of anything but 300 dealt from 600; a small-field endurance final; relay
teams viewers choose; any of the three with cards or events on. Each format runs on one course
for the whole session.

**Not verified:** each was seen on the Stage in one or two screenshots: the relay's later
runners waiting on the pad while the first legs race, the field on the funnel, the heat's label
on the signboard. No round was watched to its end, the changeover between a heat and the final
was not seen, and nobody has judged whether a marble held floating over the pad reads as a
team-mate waiting.

## Step J: stands, split times, the photo finish (2026-11-24)

**What was built.**

- **A finish line.** `track.line` is a line across the floor at the back edge of the finish box.
  A marble is home when its centre crosses it, and the moment is worked out inside the tick from
  where the marble was a tick before and after (`Race.crossed`).
- **Stands.** `src/core/stands.ts`: rows of 24 seats behind the end of the track. A marble that
  is home flies to its seat in an arc and stays; the winner has the middle of the front row. The
  stands hop, as a wave along each row, each time another marble comes home. Finished marbles
  were already out of the physics, so none of this touches a race.
- **Split times.** Lines a quarter, half and three quarters of the way down a course. The Stage
  shows the first five through each, with how far behind the first each was.
- **The photo.** `Race.photo` is where every marble was at the moment the winner crossed. When
  the race is won by under 0.1 s the Stage draws it from straight above the line, in a corner,
  with the winner and the marble it beat ringed. `?photo=1` shows it whatever the margin.
- **`npm run finish`**, which reports how races end.

**Two faults in how a race was placed, found by building the line.**

1. **A finish that runs at an angle counted one side of the track home early.** The finish box
   is square to the world. On water, river, the bowl track and the funnel the last straight runs
   at about 43 degrees, so the box reached back past the line on one side. With the line, the
   first marble home is 0.4 s later on river (56.6 to 56.9 s, ten races) and
   0.3 s later on water (65.4 to 65.8 s). The bounds read the same: 90% are
   home 35.3 s after the first on river (was 35.3) and 35.2 s on water (was
   35.0); resets, skips and the order numbers are where they were, to within one marble a race. Both reports are re-recorded.
   The endurance round is within 0.7 s of what it was (its last drop was sometimes being read
   off the early finish) and is re-recorded too; its step time this time was 3.9 to 6.7 ms. Wide, climb, machines and sprint finish
   square, and wide is identical race for race.
2. **Marbles home in the same tick were placed by their number.** A lower number starts nearer
   the front of the pad. 18 to 64 marbles of 300 come home in the same sixtieth of a second as
   another, and 10 to 39 places a race went to the lower number. The line now settles them. The
   winner was never one of them in 35 races.

**How races end.** 300 marbles, the race called 40 s after the first marble home.

| Measure | wide (10) | climb (10) | river (10) | water (5) |
|---|---|---|---|---|
| Won by, seconds | 0.14 to 1.42 | 0.08 to 2.38 | 0.12 to 4.41 | 0.12 to 1.33 |
| Won by, marble widths | 1.7 to 16 | 0.9 to 25 | 1.6 to 40 | 1.5 to 14 |
| Photo finishes, at under 0.1 s | 0 | 2 | 0 | 0 |
| Marbles home in the same tick as another | 24 to 64 | 32 to 58 | 18 to 52 | 30 to 54 |
| Places the line settles | 12 to 39 | 17 to 32 | 10 to 24 | 12 to 26 |
| Where the leader at the first split finished | 1st to 42nd | 4th to 56th | 3rd to 114th | 24th to 103rd |
| Where the leader at the last split finished | 4th to 30th | 3rd to 12th | 1st to 31st | 3rd to 16th |
| Home when the race is called | 298 to 300 | 296 to 300 | 284 to 300 | 294 to 299 |

- **A photo finish is rare at a tenth of a second: 2 races in 35.** The middle race is won by
  0.87 s, about ten marble widths. Under a quarter of a second: 8 in 35. Second and third were
  closer than a tenth in 3 more. Where the line is drawn is a choice.
- **A split says who is in front, not who will win.** The leader three quarters of the way down
  won 1 race in 35 and made the first three in 4. That is the finale from step A doing its job,
  and it means the board never gives the result away.
- **The stands hold a field in 13 rows**, 10.6 units wide and 3 high.
- **On river the 40 seconds can run out on a crowd:** in one race 16 marbles were still out when
  it was called.

**On the Stage.** Seen in stills from the browser pane:

- The sprint course with `?photo=1`: the board showing split 3 with five marbles and their gaps,
  the line painted on the floor, the front row filling from the middle, the photo in its corner.
- Heats: at 96 s all 300 of heat 1 were seated and the camera had gone to the stands; five
  seconds on, heat 2 was on the pad with its label on the signboard.
- climb, seed `report-5`, `?engine=simd`: a real photo finish. The page said 0.088 s and 1.1
  widths, the same as the report in Node, and the photo showed the two ringed marbles that far
  apart at the line.

**Step time.** 6.1 to 6.4 ms at the 99th percentile on the wide course, run alone. Nothing a racing
marble does has changed.

**Not built:** names on the board (a marble is its number); any sound from the stands; splits
and a photo for rafts, boats, the endurance round or the relay; splits anywhere but the three
fixed shares; a photo for any place but first; a replay; stands on the hand-built test tracks.
The camera goes to the stands only once nobody is left racing.

**Not verified:** nothing was watched moving. The flight to a seat and the hop were seen as
stills only, so whether they read as a crowd is unjudged. The frame rate with the photo up (it
is a second pass over the scene) is not measured: the pane showed 30 frames a second when in
view and stopped drawing when it was not. Where the stands fall in the picture was seen on wide,
climb and sprint only; on wide they fill the bottom left as the leaders come home. Not run in
OBS.

## The pieces step A left: jump, loop, corkscrew (2026-11-24)

**What was built.** Three pieces in `src/core/pieces.ts`, and a course of them, `stunt`.

- **Jump.** A run-up that brings every marble to at least 5.5, a level lip, a break in the floor
  1.5 long, and a landing 0.8 lower.
- **Loop.** One turn of radius 2.5 about a level axis, the floor on the inside. Each turn moves
  the track 3.4 along the axis, which is what carries the way out past the way in.
- **Corkscrew.** The same thing wound tighter: radius 1.6, two turns, 3.7 along the axis each.
- Under them the course builder can wind about a level axis (`Course.orbit`), a floor can face
  somewhere other than the sky, and the collision surface can have its rings closer together
  where it curves hard.

**Each piece alone.** 300 marbles, three races, the piece 12 units after the start pad, so it
takes the field as a dense pack.

| Piece | Home | Resets | Fell inside it and landed further on |
|---|---|---|---|
| Jump | 300 of 300 | 0 | 0 |
| Loop | 300 of 300 | 0 | 1 to 6 |
| Corkscrew | 300 of 300 | 0 or 1 | 25 to 34 |

**What it took to get there.** Each of these is a number in `tuning.ts` now.

1. **A loop made of flat pieces throws marbles off.** With a ring every 0.5, the usual spacing,
   a loop of radius 2.5 is 31 flat pieces. One marble alone hopped off every join, lost the
   assist while it was in the air, and was read as landing: 79 to 91 "skips" and 12 to 19 resets
   a race. With a ring every 0.125 inside the turn: 18 to 26 and 0 to 2.
2. **Holding speed has to be well over the least.** The least speed is what keeps one marble on
   the floor at the top. At 1.3 times that, a quarter of a pack dropped off the top of the
   corkscrew. At 1.7 times, about one in ten of a dense pack; on the course, where the field
   arrives as a stream, 5 to 9 marbles a race.
3. **A corkscrew stretched to 30 degrees does not work, and the reason is physical.** A ball
   rolling inside a cylinder does not travel steadily along it: it swings back along the axis.
   One marble alone drifted to the wall in half a turn and was thrown out at the top. A field
   lost 10 to 18% off the course each pass, some of them more than once, because what falls from
   the top lands beside the floor and not on it. The finer surface and a leaning floor together
   cut the losses from 200 a race to 30; a grip that bled off sideways speed did not help and is
   not in the code. Wound at 20 degrees the same piece loses one marble a race at most.
4. **The floor leans.** In a turn about a level axis that also travels along it, the floor
   slopes sideways on the way up and the way down. It is rolled so that the turn and gravity
   together press straight into it at the speed the piece holds.

**The course.** `stunt`: pad, pegs, a bend, the jump, the loop, a bend, the corkscrew, then the
short hold and the pegs before the line. 160.8 units, 300 marbles, five races.

| Measure | Bound | stunt | with a gate before the loop |
|---|---|---|---|
| Everyone finishes | 100% | 100% | 100% |
| First finisher | TODO(joel) | 33 to 37 s | 49 to 52 s |
| 90% home after the first | under 35 s | 29 to 32 s | 23 to 24 s |
| Resets | under 5% | 0.3 to 2% | 0.7 to 1.3% |
| Marbles taking a skip | 3 to 15% | 1.7 to 3%: under | 5 to 10% |
| Start order vs finish order | under 0.4 | 0.29 to 0.34 | 0.29 to 0.30 |
| Quarter-way order vs finish order | under 0.5 | 0.65 to 0.70: misses | 0.59 to 0.68: misses |
| First ten into the last pegs who finish top ten | proposed under 5 | 5.0 | 3.2 |
| Step time, 99th percentile | under 8.3 ms | 5.1 to 6.2 ms | 7.3 to 9.3 ms: over in one race |

- **A loop and a corkscrew want a stream, not a pack.** It is the opposite of rule 10. With a
  gate after the jump the field went through them as a pack: three times as many fell (15 to 30
  a race against 5 to 9) and the steps while the pack was in the corkscrew went over budget. So
  the course has no gate in the middle, and still gets 90% home inside the bound.
- **None of the three changes who is winning.** Piece by piece, the order going into each is the
  order coming out (1.00 for all three). They are things to watch, not mixers. The winner was
  about 16th through all of them and 5th into the last pegs.
- **Nobody fails the jump.** The run-up guarantees the speed, so it is a sight and not a gamble.
  A longer gap or a lower take-off speed would make it one; neither was tried.
- **It is a short race**: the first marble is home in 35 s, against 60 on the wide course.

**The older courses.** Unchanged. The builder's new paths are only taken by a course that winds about a level axis: wide (five races) and river (three) came out identical, race for race, to their recorded reports. The other courses were not re-run.

**On the Stage.** Four stills of one race: the break in the floor at the jump, the loop standing
over the run-in with the field coming out of it round the bend, and the corkscrew's two turns.

**Not built:** a jump anyone can miss; a loop that is not a circle (a real one is tighter at the
top than at the bottom); a corkscrew as a closed tube, which is what a steep one would need,
along with progress rules for a marble on a tube's wall and a way to draw a tube you can see
into; cards, wood and events on this course.

**Not verified:** nothing was watched moving. From where the camera sat in the stills the
outside of the loop's floor and walls hid the marbles inside it, so whether a viewer can follow a
marble round a loop is unjudged. The frame rate is not measured (the loop and the corkscrew are about
3,300 of the course's 5,662 triangles). Not run in OBS. The piece tests were three races each.

## The dev course editor, first version (2026-11-24)

**What was built.**

- **A course is data.** `src/core/course-data.ts`: a course is a name and a list of pieces, each
  a kind and its options, with optional water over it and a note. `KINDS` lists the 25 kinds,
  what a new one starts with, and what else it takes. The nine built-in courses in `courses.ts`
  are written this way now. Data can go to the simulation's worker and into a file; a list of
  functions could do neither.
- **The editor**, `edit.html` on the dev server. On the left: the pieces in order, with how long
  each is and how far it falls; buttons to move, duplicate and remove; a form for the selected
  piece's options; the checks. On the right: the course, to fly round, with a tag on each piece
  and the selected one lit. Clicking the course selects the piece under the pointer. Every edit
  rebuilds the course (under 10 ms) and reruns the checks. Undo, and Ctrl+S to save.
- **Checks it shows as you type:** what is wrong with the data (a missing or misspelt option,
  something that is not a number); the builder's own `RULE` lines (width, wedge gaps, the stands,
  a jump that is not cleared, a loop that fouls itself); and two new ones. A turn tighter than
  the floor's half-width folds its inside edge over, and the builder now says so. And the course
  running through itself: two stretches well apart along the track that overlap on plan with
  less than 1.5 of height between them. The builder never looked for that, and it is the first
  thing that happens when a bend is added.
- **Race it.** The Stage opens in a frame over the picture and races the course as it stands,
  saved or not: it asks the editor's page for the course and is sent it as data.
- **Measure.** A worker races the course flat out with nothing drawn, for as many races as
  asked, and the panel marks each of the plan's bounds pass, over or under: everyone home, nine
  in ten home after the first, resets, skips, start order, quarter-way order, step time. Under
  that, piece by piece, how settled the order is and how much each piece mixed it, and where
  the resets happened and why ("corkscrew: fell off 2"). The seeds and the engine are the race
  report's, so the numbers are the ones `npm run race` prints. A race of 300 takes about 20 s.
  The bounds themselves are in `tuning.ts` now (`boundSpreadSeconds` and four more); they were
  only in the plan.
- **Save.** `courses/NAME.json`, one piece to a line, written through the dev server. The Stage
  races one with `?course=NAME`; `npm run race -- --course NAME` and `npm run finish -- --course
  NAME` measure one.
- No new dependency: the camera control is the one that ships with three.js.

**It is not drag-and-drop, and that is on purpose.** A course is a chain: each piece begins
where the one before it ended, on the heading it left. There is nowhere to drag a piece to;
what there is to choose is which piece comes next and what its numbers are. So the editor is a
list and a form beside a picture.

**What was checked.**

| Check | Result |
|---|---|
| The nine built-in courses as data against the same courses as code | Identical: every sample, peg, gate, moving piece's pose and collision triangle, by hash |
| The wide course, five races, against the recorded results | Identical race for race, apart from step times |
| Typecheck, the skip check, the build | Pass. The build does not contain the editor |
| The two new checks on the nine built-in courses | Nothing reported |
| A second 180 degree bend put after the first, nearly level | Reported as running through itself, in two places |
| The same bend falling 2.5 | Not reported: it passes underneath with room |
| A hairpin of radius 1 on a floor of half-width 2 | Reported by the builder |
| A loop on a floor 10 marbles wide | Reported by the builder (it fouls its own next turn) and as running through itself |
| A saved course, raced from Node (2 races, 300 marbles) and on the Stage | Raced; all home |
| A course with unsaved changes, raced from the editor | Raced as edited, not as last saved |
| Measure in the editor: a copy of `stunt`, two races of 300, against the recorded rows | Identical: first home 32.9 and 36.3 s, 90% after 32.4 and 31.5 s, resets 1 and 4, skippers 9 and 5, start order 0.34 and 0.29, quarter-way 0.66 and 0.67 |
| The same measuring code run in Node against the same rows | Identical |
| `npm run race` on `stunt` after it was made to share the rank calculation | Identical to the recorded rows, two seeds |
| Measure, stopped part way; the course edited after a measure | Stops and says so; the results stay and are marked as being for the course as it was |

The editor's controls (add a piece, move it earlier and later, duplicate, remove, edit a number,
a bad value, undo, rename, save, open a saved course and a built-in one, pick a piece by clicking
the course, turn and zoom the camera, race, leave a race) were each driven once by script in the
browser pane and read back.

**Not built:** dragging in 3D; a branch or a fork (a course is one line; so is the builder);
editing where a course starts; cards, wood, events and the census in the editor's Measure (those
are still `npm run race` only); the "first ten into the finale" row, which needs to be told which
piece the finale is; deleting or renaming a saved file from the editor; a course in a build (a saved course
is read through the dev server, so the built Stage cannot race one); a saved course does not
follow `tuning.ts` where a built-in one does (a copy of the finale gate's wait holds the number,
not the name).

**Not verified:** nobody has used it by hand. It was looked at in an 800 by 600 pane only. The frame rate of the picture is not
measured. The self-crossing check is a rule of thumb (samples a unit apart, 1.5 of height): it
was right on the cases above and has been tried on no others. The editor's Measure and the race
report work the same numbers out in two loops (the report's also runs cards and events): they
agree today on the rows above, and nothing but a comment keeps them agreeing. The step time
Measure shows is the browser's, on this machine, with whatever else it is doing. Only the wide course was re-raced;
the other eight were compared as built, not raced.

## A course made in the editor: `batches` (2026-11-24)

The first course that did not start as TypeScript: built in the editor from a copy of `sprint`,
measured there, saved to `courses/batches.json`. The id is a working one; the player-facing name
is `TODO(joel)`. It asks two things no built-in course does: what pendulums do to the pack
straight off the pad, and whether a tipping bucket can stand in for the gate in front of the
balcony, feeding it thirty marbles at a time.

Pad, pendulums, a bend the other way from the built-in courses, lanes with pegs, the bucket, a
narrowing, the balcony, a corkscrew, then the wide course's finale (pen, short hold, pegs, line).
158.8 units long, falling 14.9. Its lane pegs stand hard against the dividers, 0.45 across and
not the built-in courses' 0.28: see "Why the lanes hang marbles" below. The numbers here are for
the course as it is saved, with that change.

**Measured: five races of 300, seeds `report-0` to `report-4`.**

| Measure | Bound | Measured | |
|---|---|---|---|
| Everyone finishes | 100% | all home | pass |
| First finisher | not set (`TODO(joel)`) | 37.2 to 42.9 s | |
| 90% home after the first | under 35 s | 25.0 to 29.9 s | pass |
| Resets | under 5% | 0.0 to 0.7% | pass |
| Marbles taking a skip | 3 to 15% | 6.3 to 7.3% | pass |
| Start order kept | under 0.4 | 0.18 to 0.34 | pass |
| Quarter-way order kept | under 0.5 | 0.62 to 0.73 | **over** |
| Step time, 99th percentile | under 8.3 ms | 5.2 to 5.9 ms in the browser | pass |

`npm run race -- --course batches --races 5` gives the same range on every row
(`race-latest-course-batches.json`). That is the second course the editor's Measure has been
held against the race report on, and the first over five races. As first saved, with the pegs
at 0.28, it was held against it too, with the same result.

**Piece by piece** (means of five; kept is how much of the order the piece before left alone):

| From | Settled | Kept | Winner was |
|---|---|---|---|
| pendulums | 0.57 | 0.64 | 73rd |
| sweeper | 0.70 | 0.81 | 20th |
| lanes | 0.69 | 0.99 | 16th |
| bucket | 0.89 | 0.82 | 16th |
| narrows | 0.92 | 0.97 | 13th |
| deckB | 0.98 | 0.96 | 12th |
| corkscrew, pen | 0.98 | 1.00 | 12th |
| pegs | 0.98 | 1.00 | 5th |
| home | 1.00 | 0.98 | |

- **Pendulums work on the pack** (0.81 kept). The machines course meets them after its lift,
  as a stream; here they are the first thing the heap meets.
- **The lanes' pegs are the course's mixer** (0.82), and after them nothing moves much: the
  order going into the bucket is 0.89 of the finishing order.
- **The bucket feeds the balcony, and locks the order.** Batches of thirty put 6 to 7% of the
  field over the low wall, inside the bound. But a batch leaves in the order it arrived and the
  batches leave in turn (0.97 kept), so the field is never one pack again. The quarter-way miss
  is that: the built-in courses with no gate in the middle record the same (machines 0.64 to
  0.71, stunt 0.65 to 0.70), and those with one do better without meeting it either (wide 0.51
  to 0.67, climb 0.48 to 0.66). No course has yet held 0.5 in every race.
- **The corkscrew mixes nothing and drops nobody** in these five races.
- **The finale does its job for the front**: the winner is 12th into the pen and 5th out of the
  hold.

**What was tried on the way** (three races each, in the editor):

| Change | What it did |
|---|---|
| As first saved, lane pegs at 0.28 (five races) | Every bound but quarter-way passed there too: resets 2.0 to 3.3%, 26 of the 36 of them stalls in the lanes; skips 4.3 to 6.3%; quarter-way 0.61 to 0.68; the lanes kept 0.77 |
| Hairpin towards the lanes, as first laid | The corkscrew wound through the upper deck. The self-crossing check said so, twice; turned the hairpin outwards |
| Bucket `holdBack` 12, to stop "lanes: stalled" | 4 to 25 marbles never home. The stall timer had been what freed marbles hung at the lanes' pegs; with no timer there they stay. Undone |
| A plain stretch (8, then 12 long) for the queue, bucket `load` 40 | Stalls in the lanes unchanged (14 and 13 in three races, from 17); skips down to 2.3% in one race. Undone |
| Lane pegs at 0.34 across, not 0.28 | Stalls unchanged (12 in three races). Undone. It was the right idea and not far enough: see below |
| Lanes with no pegs | No stalls at all, resets 0 to 1%, skips 11.0 to 14.7%, 90% home 23 s after the first; but the lanes then mix nothing and quarter-way order is 0.72 to 0.77. Not kept |
| A peg field where the lanes were | Mixes nothing (0.98): the field reaches it as a stream. Quarter-way 0.88 to 0.91 and 90% home 37 to 39 s after the first. Not kept |

**Why the lanes hang marbles.** The stalls are the lanes', not this course's: with pegs down
them the lanes hang a few marbles every race on every course that has them (wide 4, 6 and 7 in
three races; climb 3 and 5 in two), and the stall timer puts them back. Left with no timer, four
marbles sat there for the whole race.

Each peg and the divider on its side make a pocket. The pegs stand 0.28 across in the middle
lane; the divider is at 0.67. Between a peg's edge and the divider's foot is 0.20, half a marble,
which the wedge rule passes as too narrow to enter. A marble does not have to enter it. It comes
down the lane along the divider, meets the peg off-centre, and the peg pushes it back and
*towards* the divider: it sits against both, with the slope holding it there. On the wide course
13 of the 17 marbles the stall timer reset in the lanes were within 0.1 along and 0.1 across of
that spot, uphill of one of the four pegs on the peg's own side. The other four were elsewhere
in the middle lane, and what held them is not known.

A peg pushes a marble away from the divider only when the peg's centre is further out than the
marble's, which runs 0.43 across when it is against the divider. Three races of `batches` at each
peg position:

| Pegs across | Gap to the divider | Stalled in the lanes | Resets | The lanes kept | Quarter-way |
|---|---|---|---|---|---|
| 0.28 (the built-in courses) | 0.20 | 4, 6, 7 | 6 to 10 | 0.77 | 0.64 to 0.68 |
| 0.34 | 0.14 | 12 in three races | 6 to 10 | not noted | 0.61 to 0.62 |
| 0.40 | 0.08 | 1, 0, 1 | 1 to 3 | 0.78 | 0.62 to 0.67 |
| 0.45 | 0.03 | 0, 0, 0 | 0 to 1 | 0.82 | 0.64 to 0.68 |
| 0.50 | none | 0, 0, 0 | 0 to 2 | 0.83 | 0.66 to 0.69 |
| 0.67, on the divider | none | 0, 0, 0 | 0 to 1 | 0.97 | 0.85 |

The pocket closes where the arithmetic says. Against the divider the pegs mix a little less
(0.82 from 0.77): some of what the pocket "mixed" was a held marble blocking the lane. On the
divider itself they mix nothing. `batches` has them at 0.45.

**Since changed.** Joel said to fix both courses: see "Wide and climb with the lane pegs moved"
below, where the pegs move, the wedge rule's band is widened to catch the pocket, and both
courses are re-recorded.

**Not verified:** nobody has watched this course race; it was measured with nothing drawn and
seen as a still picture in the editor. The pocket was found from where marbles were when they were
reset, and from the arithmetic; nobody has looked at a marble sitting in one. Peg positions were
raced on `batches` only, three races each. It was not raced with cards, events, wood or pickups. The
bucket against a gate in the same place was not measured; what is said about it comes from the
piece-by-piece table and from the built-in courses. Each variant above was three races. The
editor was driven by script, as before.

## Wide and climb with the lane pegs moved (2026-11-24)

The pocket found on `batches` (above, "Why the lanes hang marbles") was on the wide and climb
courses too. Their lane pegs now stand at 0.45 across, against the dividers, and everything
recorded on either course was run again with the same options and seeds: the race report plain,
with cards and with flat cards on wide; plain, with cards, with events and without pickups on
climb; the finish report on both; the heats. Sections above this one that quote numbers for wide
or climb were measured with the pegs at 0.28.

The wedge rule's band now starts at a tenth of a marble, not half (`wedgeGapMarbles`, rule 5).
A gap of 0.08 still held a marble in two races of three on `batches`; 0.03 held none in eight. No
built-in course and no saved one is reported under the new band; the old lane pegs are, four
times a course.

| Record | Races | Resets a race, before | After | Skippers, before | After | Quarter-way, before | After |
|---|---|---|---|---|---|---|---|
| wide | 20 | 2 to 12, mean 7.9 | 0 to 5, mean 2.1 | 3.0 to 7.3% | 4.0 to 8.0% | 0.51 to 0.67 | 0.52 to 0.67 |
| wide, cards | 20 | 9 to 20, mean 14.8 | 1 to 9, mean 4.8 | 5.0 to 19.3% | 9.3 to 17.0% | 0.46 to 0.59 | 0.44 to 0.58 |
| wide, flat cards | 20 | 8 to 19, mean 13.8 | 0 to 10, mean 3.2 | 7.3 to 14.3% | 6.0 to 17.0% | 0.43 to 0.58 | 0.46 to 0.64 |
| climb | 10 | 5 to 12, mean 8.4 | 2 to 8, mean 3.8 | 3.3 to 8.0% | 2.3 to 9.3% | 0.48 to 0.66 | 0.52 to 0.65 |
| climb, cards | 10 | 14 to 28, mean 22.2 | 7 to 16, mean 11.0 | 9.3 to 20.0% | 12.0 to 16.0% | 0.46 to 0.57 | 0.43 to 0.59 |
| climb, events | 10 | 4 to 13, mean 8.4 | 2 to 5, mean 3.6 | 3.7 to 13.3% | 4.3 to 18.3% | 0.47 to 0.60 | 0.39 to 0.62 |
| climb, no pickups | 10 | 4 to 11, mean 7.8 | 0 to 3, mean 1.0 | 2.7 to 4.7% | 1.3 to 8.7% | 0.51 to 0.63 | 0.51 to 0.63 |

- **Resets fell by half to seven eighths on every record.** With cards, races over the 5% bound
  on resets went from 8 of 20 to none on wide, and from 9 of 10 to 2 on climb.
- **Everyone is home in every race**, as before. In the finish report all ten wide races now have
  all 300 home inside its window, where three had 298 or 299; on climb five of ten do, where one
  did.
- **Order is where it was.** Quarter-way order on the plain courses is unchanged in the mean
  (0.58 and 0.59 on wide, 0.58 both times on climb) and start order is inside the same range. On
  these two courses the lanes mixed nothing before and mix nothing now (0.99 to 1.00 kept): the
  field reaches them strung out. The mixing the pegs lost on `batches` was not there to lose here.
- **How long a race takes is where it was.** First home on wide 57.5 to 63.1 s (58.5 to 63.3), 90%
  home 26.3 to 31.3 s after that (24.7 to 30.8). No race on either plain course is over 35 s.
- **Skips spread out, both ways.** More races have more skips, and a few have fewer. Plain climb
  has one race of ten under the 3% bound (2.3%) where it had none; without pickups it has four
  where it had two. With cards on wide, three and four races of twenty are over 15% where one and
  none were. Why moving the pegs does this was not looked into.
- **Finishes.** Wide now has two photo finishes in ten where it had none, and climb none where it
  had two; ten races say nothing about which is usual. The winner is never settled by the line
  in either, as before.
- **Heats** (four seeds): a session of two heats and a final runs 292 to 299 s, from 299 to 304.

**Not verified:** nobody has watched either course race since the change. The step times in these
records are not a clean measure: two reports ran at once, with a browser open beside them. Median
step time is higher than in the old records on most of them (4.1 to 4.6 ms on climb with events,
from 3.2 to 3.9) and the 99th percentile is not (7.4 ms at most, against 8.1 before and a budget
of 8.3); a run on a quiet machine would say whether any of that is the course. The cards and
events records were compared on these headline numbers only, not card by card.

## A front page, and the site on Vercel (2026-11-24)

**Built.** An address with no scenario, course or format in it is now a front page
(`src/front.ts`): a card for each course, in three rows. Tracks: wide, climb, stunt, machines and
any saved course that is dry (batches). Water slides: river, water and any saved course with water.
Other races: rush, regatta, heats, endurance, relay. A card is a picture of the course from above,
drawn from the track itself with its water in blue, its working id, and what is on it. A click
races it with 300 marbles. That race has a way back in a corner and, once three are home, who they
were with "Race again" and "Pick another". The Stage without `?menu=1` is unchanged: nothing on
it can be clicked.

Saved courses are bundled into a build. The front page's races use the SIMD physics build where
the browser has WebAssembly SIMD and the plain one where it has not. The front page loads without
the physics or the renderer: 3 KB of its own and 48 KB of course-building code.

**On Vercel.** Project `marblewood-proto`, https://marblewood-proto.vercel.app. It was built
here and only the built files were sent (`vercel build`, `vercel deploy --prebuilt`), so the
docs, the tools and the source are not on Vercel. It was meant to go up as a preview, which is
behind a Vercel login; a project's first deployment is made its production one, so the address
above answers anyone who has it. The two addresses with the account's name in them do ask for a
login. Joel's call the same day: it stays open.

**What it is not.** It is the Stage and nothing else: no chat, no rooms, no Twitch, no way to
set the number of marbles or anything else but the address. The design's hosting for the real
thing is still Cloudflare. Every word on the page is a working label: the course names are their
ids, and "Tracks", "Water slides", "Other races" and the notes on the cards are `TODO(joel)`.
The two courses under "Water slides" are the wide course with wet stretches and the river; a
course that is a slide from top to bottom does not exist yet.

| Check | Result |
|---|---|
| Front page on the dev server | 12 cards, each with its picture; no errors in the console |
| A click on batches | The Stage, readout hidden, the way back showing |
| First three home | The card names them (no. 116, 101, 219 in the race watched) with their colours, and offers the two ways on |
| "Race again" | The same course from the start, on a new seed |
| The way back | The front page |
| `npm run build`, then the built files served locally | Front page the same; batches, a saved course, races from the build; river races on the SIMD build |
| The deployed address | 200 for the page, its scripts, the worker, a physics build and a kit model, each the size of the local file |
| Rush, regatta and relay, from their cards' addresses | Each starts and runs; no errors in the console |
| `npm run typecheck` | Passes |

**Not verified:** no race has been run from the deployed address itself: what was raced is the
same build served locally. Nobody has used the page by hand, or on a phone, or in a browser
other than the app's own pane (Chromium, 800 by 600). The frame rate could not be read: the pane
was not drawing at full rate. The SIMD test is the one the wasm-feature-detect package makes,
typed from memory; it says yes in this Chromium, and a browser it says no in races on the plain
build. Rush, regatta and relay start from their cards and were not run to the end, so their
result cards are untried; heats and endurance were not opened. Sound starts only
after a click on the Stage. Putting a new build on the existing project
(`vercel build --prod`, `vercel deploy --prebuilt --prod`) has not been done yet.

## Water that looks and sounds like water (2026-11-24)

Until now water was a still, see-through blue sheet, and silent. The simulation under it is
unchanged: a depth and a current, lift and drag (step D).

**Built.**

- **A surface that moves** (`src/render/water.ts`). A streaked pattern made in the shader, with
  no textures, carried along the course at the speed of the current at each place: fast in a
  flume, slow in a pool. Lighter where the water is shallow, foam where it runs fast and along
  the walls. The current differs from place to place, so two copies of the pattern each slide a
  while and start again, faded across one another; one slid for good would shear without end.
- **Spray.** Drops thrown up where a marble goes in, more of them and higher the faster it was
  going; foam left on the surface behind a marble that breaks it. A marble right under the
  surface leaves nothing. One set of 4,000 points, used round and round.
- **Sound.** A burbling hiss that rises with the share of the field in the water, and a slap as
  marbles go in, louder for a faster entry and for more of them at once. Both are made from the
  noise the rolling sound already uses; recorded sound is `TODO: generate`.
- **What the page is told.** The simulation now sends how much of each marble is under water
  every tick (`Race.wet`), and each water surface carries the current, the depth and the width
  at its corners. Neither is read by the simulation.
- **Floating marbles on the front page.** Its two water races put a quarter of the field in
  wood, which floats. All glass, every marble runs along the bottom.

**Not built: a separate loss of speed on going in.** It was in the plan for this step. The drag
that is already there takes nearly two thirds of a marble's speed against the water in a third
of a second, for a marble right under (`waterDrag` 3), so a second, sudden loss would not be seen
beside it, and it would have meant measuring every water course again. What is seen as a marble hits
the water is the splash and what is heard is the slap.

| Check | Result |
|---|---|
| `water` and `river`, two races each, against the recorded rows | Identical: the new outputs change nothing in a race |
| River, flume and pool in the browser | The surface is streaked along the current; drops at each entry; foam trails in the flume; the pool's wood marbles float at the sluice |
| Raft Rush | Rafts ride the new surface; no spray, as nothing there is a marble in water |
| Console, on river, water and rush | No errors |
| `npm run typecheck`, `npm run build` | Pass |
| The site | Put up again from the new build (`vercel build --prod`, `vercel deploy --prebuilt --prod`); that way of updating it now has been done once |

**Wood, measured.** The river had not been raced with wood before.

| Course, share of wood | Races | Everyone home | Resets | Skippers | 90% home after the first | Quarter-way | Wood wins |
|---|---|---|---|---|---|---|---|
| river, 0.5 | 5 | yes | 10 to 16 | 12.7 to 15.0% | 38.1 to 43.0 s | 0.43 to 0.55 | 0 of 5 |
| river, 0.25 | 3 | yes | 6 to 13 | 12.0 to 14.0% | about 36 s | 0.47 to 0.54 | 0 of 3 |
| water, 0.25 | 3 | yes | 0 to 1 | 7.0 to 9.0% | about 38 s | 0.62 to 0.67 | 0 of 3 |

Wood is slower in water as it stands: a wooden marble's mean place is 189 of 300 at a half share
on the river and 217 at a quarter. With wood the river mixes more (quarter-way 0.43 to 0.55,
from 0.51 to 0.66) and its tail is longer (the all-glass river is 32 to 38 s). The river at 0.5
is recorded (`race-latest-river-wood.json`); the quarter shares were read off the report and not
kept. What a wooden marble should be worth is not decided here: the front page floats some for
the look of it.

**Not verified:** nothing of this has been seen moving at full rate. The pane it was checked in
was drawing one to four frames a second, so the surface's motion, the spray's flight and the
frame rate with them on are all unseen; what was checked is still pictures of each. The sound
has not been heard by anyone: the code runs without error and that is all that is known of it.
The cost of the water on a slow GPU or a phone is not measured. The bowl was seen once, at a
distance, and the funnel not at all. Spray is drawn as dots facing the camera, which will read worse
close up than from where the race camera sits.

## The slide, and a course built of it: `slides` (2026-11-24)

Every floor until now was flat between upright walls, so water on it was a wet road. A slide is
a dished floor: its edges stand above its middle, on the arc of a circle.

**Built.**

- **A dished floor** (`dishedProfile` in `mesh.ts`, `Layout.dish` in `pieces.ts`). The floor is
  laid in eight strips across so it can curve, eased from flat and back over two units.
- **A slide is water on a dish.** `wet` takes a `dish`: any piece that lays track becomes a slide
  with `"wet": {"depth": 0.3, "flow": 6, "dish": 0.5}`. The depth is the water's in the middle;
  up the sides the floor comes out of it, so the water lies in a band down the channel.
  `slide` is the straight one, as `flume` is the straight wet ramp. It is in `KINDS`, so the
  editor has it.
- **A marble up a bank is on the track.** Progress allowed 0.375 off the floor's own height
  before calling a marble airborne; on a dish that height now follows the floor.
- **Only a course with a dish in it changes.** Every ring of a mesh has the same number of
  points, so a course with a dished stretch anywhere is meshed with the denser floor throughout,
  and a course with none keeps the six-point section it had. Wide (two races) and river (one)
  are identical to their recorded rows.

**The slide on its own** (a straight, a bend each way, 300 marbles, two races): all home, no
resets, nobody over a wall.

| Where | Mean distance from the middle | Mean offset to one side | Furthest out |
|---|---|---|---|
| Flat ramp before it (half-width 2) | 1.05 | 0.02 | 2.38 |
| Slide, straight | 0.55 | -0.01 | 1.78 |
| Slide, bend one way | 0.87 | -0.84 | 1.80 |
| Slide, bend the other way | 0.87 | 0.85 | 1.80 |

On a straight the field gathers down the middle; in a bend all of it rides up the outside,
about 0.85 from the centre line and 0.12 higher, and swaps sides for the bend the other way.

**The course.** `courses/slides.json`, made in the editor from a copy of `sprint`. The id is a
working one. Pad, rapids (pegs in running water, on the pack), a slide straight, a slide bend,
another straight, a splash pool with a sluice, the narrows and the balcony, a slide dogleg, a
slide helix, a wet pen with a hold, the bowl, the line. 200.1 units long, falling 23.3.

It is not water from top to bottom, which is what was promised: the narrows, the balcony and the
run to the line are dry, about 50 of the 200 units. Water over the balcony's low wall was not tried.

| Measure | Bound | Five races of 300 | |
|---|---|---|---|
| Everyone finishes | 100% | all home | pass |
| First finisher | not set (`TODO(joel)`) | 65.2 to 67.1 s | |
| 90% home after the first | under 35 s | 20.7 to 23.0 s | pass |
| Resets | under 5% | 0.3 to 1.3% | pass |
| Marbles taking a skip | 3 to 15% | 7.0 to 10.7% | pass |
| Start order kept | under 0.4 | 0.15 to 0.20 | pass |
| Quarter-way order kept | under 0.5 | 0.50 to 0.60, mean 0.55 | **over** |
| Step time, 99th percentile | under 8.3 ms | 6.7 to 7.4 ms | pass |

These are the race report's (`race-latest-course-slides.json`). The editor's Measure gave the same
ranges on the first three seeds.

| Tried, three races each in the editor | Quarter-way | What else |
|---|---|---|
| First layout: slides, pool, balcony, helix, and pegs in water as the finale | 0.90 to 0.92 | A procession. Fast water carries everyone at one speed: every slide kept 1.00 of the order |
| Pegs moved to the pack off the pad; the bowl as the finale behind a 6 s hold | 0.53 to 0.57 | Start order from 0.36-0.39 to 0.16-0.23. The bowl kept 0.96: the leaders reached it strung out |
| The hold before the bowl 12 s, not 6 | 0.50 to 0.56 | The bowl keeps 0.92 to 0.94, and the winner is about 11th or 12th going into it. 90% home is sooner, not later: 21 to 23 s after the first, from 25 to 27 |

**What it showed.**

- **A slide does not mix.** It is the thing to watch, not the thing that decides: order through
  each slide is kept exactly. What mixes on this course is the rapids on the pack (0.73 kept),
  the pool with its sluice (0.76), the balcony (0.90) and the bowl (0.94).
- **The bowl decides the finish when it is given a pack.** The winner is on average 9th going
  into the pen and 12th into the bowl.
- **The balcony works straight after the pool**, with no trampoline: 7 to 11% skip. The river
  needed one.
- **With a quarter of the field in wood** (three races; the front page races it so): all home,
  resets 0 to 1, skippers 8.3 to 9.7%, quarter-way 0.42 to 0.57. No wooden marble won.

**Also fixed.** Saving a course in the editor had begun to reload the editor, losing the Measure
results on the page. The build's bundling of saved courses (`saved.ts`) had been loaded by the
dev front page, which made the dev server watch `courses/` and reload every open page on a save.
The dev front page now reads the course files through the dev server and never loads it. And the
split board, a fixed size, covered most of a small screen; it now scales with the window.

**Not verified:** nobody has watched this course race at full rate; it was seen in still pictures
from a pane drawing a few frames a second. The dish shows in those: water down the middle, dry
floor up the banks. The step time is close to the budget (median 4.5 to 4.9 ms against 2.3 to 4.0
on wide, 99th percentile up to 7.4 of 8.3) and was measured with a browser race running beside
it; the denser floor is the likely cost and was not separated out. Two marbles a race go over the
pool's wall ("pool: fell off 6" in three races) and are put back; why was not looked into. The
slide's numbers (dish 0.5, depth 0.3, flow 6) are first guesses that worked, not tuned. A dry
dish, a dished helix alone, and a slide under cards, events or pickups were not raced. The helix
was not looked at on screen.

## The look: the Kenney kit, and five pieces made to match it (2026-11-24)

Until now the Stage drew the collision surface in one flat tan, with coloured boxes for
everything that moves. None of the kit's 162 models was on screen.

**The kit is not wooden.** Rendered in Blender to see it: its track pieces are yellow inside and
purple outside, its supports slate grey, its banners yellow cloth on purple poles, its trees
charcoal. Every model takes its colour from one small texture of swatches. The design says
"wooden playset in a playroom" and the game is called Marblewood. Joel asked for the mock-up to
be the kit's assets or identical to them, so this is the kit's look as it is. A wooden one is a
change of that one texture and of two colours in `dressing.ts`; which it should be is Joel's.

**Built** (`src/render/dressing.ts`; none of it is collision, and no race result moves).

- **The floor painted as a kit track.** The kit's own track is one marble wide and ours is six
  or more, so the floor stays ours: yellow where a face is floor, purple where it is wall, the
  two colours read off the kit's texture. A face is floor when it faces the way the track's own
  floor does there, so a loop's floor is yellow all the way round and a dished slide's banks are
  yellow too.
- **Kit supports under the track.** The kit's one-post cradle under the floor about every
  eleven units, on a column of the kit's middles down to the kit's foot on the rug. A kit cradle
  takes a track one unit wide, so each is made as many times larger as the floor is wide there:
  the kit's support at the kit's proportions. None stands where another stretch of the course is
  beneath it, in a bowl, or where the floor is far from level.
- **Kit banners** over the front of the pad and eight units before the line.
- **Kit trees** on the rug, well back from the floor and away from the stands.
- **Kit bollards for pegs**, each at its peg's own size.
- **Five pieces the kit lacks, made in Blender to match** (`tools/make-models.py`,
  `public/models/`): the gate, the spinner, the pendulum, the lift paddle and the tipping bucket.
  Low-poly, every edge chamfered, flat shaded, coloured from the kit's texture with a flat swatch
  on faces that look up and a graded one down the sides, as the kit's are. Each is the size of
  the collision shape it stands for. The gate, paddle and bucket are one unit wide and stretched
  to the floor; the pendulum is used only at the length it was made for, and the plain shapes
  stay if the tuning moves.
- **The front page's course pictures** are in the same yellow and purple.

Everything arrives after the race has started: the track is painted at once, and the models load
beside it. A model that fails to load leaves plain shapes in its place.

| Check | Result |
|---|---|
| The kit, rendered in Blender | Seen: colours, chamfers, how a support stacks. Sizes and swatches read from the files |
| The five made pieces, rendered in a row with kit pieces | Same chamfer, shading and colours to the eye |
| wide, machines and slides in the browser | Yellow floor, purple walls and dividers; supports with their cradles beside the walls; banner over the pad and before the line; bollards; spinners, paddles, pendulums, bucket and gate all drawn as the made pieces, in place and at size |
| The stunt course's corkscrew | Its floor is yellow all the way round, its walls purple |
| Console | No errors or warnings |
| `npm run typecheck`, build, the site | Pass; the site serves the models |

| Tried | What it did |
|---|---|
| The kit's four-post support | A forest: sixty-odd tall posts behind every shot. The one-post support replaced it |
| Trees three to five times the kit's size, anywhere off the floor | One stood between the camera and the race, and one in front of the stands. Now two to three and a half times, seven units back, none by the stands |
| A banner over the line itself | It hung between the camera and the stands once the race was run. Moved eight units up the track |

**Provenance.** The five made models are generated: the script that makes them was written by
an AI assistant in this session, and no person has modelled or reworked them
(`public/models/PROVENANCE.txt`). The script is the source and no `.blend` is kept, so nothing
raw is on either drive. They are **not registered in `Q:\PFS-Media`**: its rules want an evidence
file and a human pass recorded for anything AI-made, and that is Joel's to do or to waive. The
kit's models are used as shipped.

**Not verified:** the frame rate, with a dozen more files to fetch and a few hundred more
copies of them to draw; it was seen in a pane drawing a few frames a second. How long the models take to
arrive on a slow connection. What "identical to the kit" comes to is my eye on two renders, not
a measurement. The underside of the floor is yellow where the kit's is purple; the camera never
goes under it. A support's cradle is tilted with the floor and its column is upright, so the two
do not quite meet on a slope. Supports under a loop, a corkscrew, a jump or a bowl are skipped,
so those stand on nothing. The editor's picture and the photo-finish inset are not dressed. Rafts,
boats, sails and the stands are still plain boxes, and pickups are flat patches. Climb, river,
water, batches and the three formats were not looked at in the new look.

## A wooden look beside the kit's (2026-11-24)

Joel asked to see wood next to the kit's yellow and purple. Both are now on the site, switched
on the front page ("Look: the kit / wood") or by `?look=wood` on a race.

**Built.**

- **The kit's shapes, repainted.** Every kit model takes its colour from the kit's one texture,
  so the wooden look is that texture with four pairs of its swatches repainted, made in the
  browser from the kit's own when a race starts (`woodColormap` in `dressing.ts`): the track's
  yellow to light wood, its purple to a darker wood, the supports' slate to a wood between the
  two, the trees' charcoal to green. No new file.
- **What was already a painted colour stays painted**: the gate, the spinners, the paddles, the
  bucket. A wooden toy has painted parts. The pendulum's ball was the kit's purple, so it is
  wood now, and the pegs and the banner's cloth, which were its yellow, are light wood.
- **The floor in boards.** In wood the floor is laid in boards half a unit long across the
  track, each a shade off its neighbours, the same boards every time the course is built.
- **The front page** draws its course pictures in whichever look it is in, and a race keeps its
  look when it is run again or left.

| Check | Result |
|---|---|
| machines in wood | Board floor, wooden walls and supports, green trees; the spinners still green, the paddles still orange; the pendulums' balls wood |
| slides in wood, with a quarter of the field in wood marbles | Water as before in a wooden channel; the sluice gate still blue |
| The front page's switch | "wood" repaints the pictures; every card's race carries the look; the way back from a race returns to the same look |
| The kit's look, on wide, after the change | As it was: yellow floor, purple walls, slate supports |
| Console | No errors |
| `npm run typecheck`, build, the site | Pass |

**Not verified:** wood was seen on machines and slides only. The wood colours are
mine, picked by eye in one sitting, and the boards are a shade of paint, not a grain. The same
frame-rate caveat as the kit look applies: unmeasured.

## The look is wood (2026-11-24)

Joel saw both and chose wood. It is the default now: a race is a wooden playset with nothing
asked. The switch is off the front page, which is back to a heading and the cards. `?look=kit`
on the front page or on a race still shows the Kenney kit's own colours.

Checked: the front page with no switch and its pictures in wood; a race from it in wood; the kit's
colours with `?look=kit`, on the page and carried into a race and back. Not verified: the same as
for the two looks above.

## How big each piece can go (2026-11-24)

Joel, having seen the site: the courses should be bigger and bolder. Before laying one out, each
set piece was raced on its own at several sizes to find where it stops holding a field. Pad, the
stunt course's feed (pegs and a bend, so the field arrives strung out), the piece, a run-out, the
line; 300 marbles, two races a size. A scratch script, not kept in the repo.

| Piece | Today | Raced at | Result |
|---|---|---|---|
| Jump, gap | 1.5 | 3 and 5 | All home; 0 or 1 marble off in a race |
| | | 8 | All home; 5 and 7 off (about 2%) |
| | | 12 | All home; 22 and 35 off (7 to 12%): over the reset bound on its own |
| Loop, radius | 2.5 | 4, 6 and 8 | All home; 0 or 1 off. At 8 the loop stands 16 high, forty marbles |
| Corkscrew | 2 turns, radius 1.6 | 4 turns | All home, nobody off |
| | | 4 turns, radius 2.5 | All home, nobody off; step time 7.8 and 8.2 ms against a budget of 8.3 |
| Helix | 1 turn, falling 4 | 3 turns, falling 12 | All home; 0 or 1 off |
| | | 5 turns at radius 5, falling 22 | All home, nobody off; step time 8.6 and 8.7 ms, over budget |
| Straight drop into a bend | about 1 in 10 | 6 in 10, 10 in 10 | All home; 0 or 1 off, into a bend of radius 6 |
| | | 16 in 12 | All home; 3 and 6 off, into a bend of radius 10 |
| Slide drop into a slide bend | 1.6 in 12 | 10 in 12 | All home, nobody off |
| Bowl, radius | 4.5 | 7 and 10 | All home, nobody off |

- **Everything has room.** The loop can be three times its size, the jump three to five times,
  the helix a three-turn tower, a drop can be 45 degrees, and the bowl twice as wide, with no
  change to how any of them is built.
- **The jump is the one with a ceiling**, between 8 and 12: long flights scatter sideways and
  some marbles miss the landing.
- **Step time is the other.** A long narrow piece that holds the whole field at once (five turns
  of helix, four of a wide corkscrew) is at or past the budget.
- A jump's speed was set so a marble at the least speed carries the gap, a marble's width and a
  fifth more; its landing was two and a half times the gap; from 5 up the landing was wider.

**Not verified:** two races a size, on one feed. Nothing here was raced as part of a course, with
a pack arriving, under cards or events, or looked at. The first runs of the two larger corkscrews
were wound into the start lane by the test's own layout and are not counted; the rows above are
the re-run, wound the other way. The top speeds the script printed were of marbles dropping onto
the pad and say nothing about the pieces; they are not quoted.

## A bigger course, `grand`, and a camera that shows it (2026-11-24)

Joel: bigger and bolder, and a race on a big course about 90 seconds. `courses/grand.json`, made
in the editor from a copy of `sprint`, to the sizes the last section found would hold. The id is
a working one.

Pad, a light peg field, a 45-degree plunge of ten units, a bend, a jump of 5 (today's is 1.5), a
floor to gather on with a hold for nearly the whole field, pendulums, the balcony, a dogleg, a
loop of radius 6 (twelve units tall; today's is 2.5), a long bend, a helix tower of three turns
falling 18, a second hold, pegs, the line. **382.9 units long, falling 53.4**: the longest dry
course before it was 163 long and fell about 20.

| Measure | Bound | Five races of 300 | |
|---|---|---|---|
| Everyone finishes | 100% | all home | pass |
| First finisher | about 90 s, Joel's for a big course | 99.6 to 102.9 s | ten seconds long |
| 90% home after the first | under 35 s | 27.0 to 31.2 s | pass |
| Resets | under 5% | 0.3 to 1.0% | pass |
| Marbles taking a skip | 3 to 15% | 4.3 to 8.0% | pass |
| Start order kept | under 0.4 | 0.25 to 0.36 | pass |
| Quarter-way order kept | under 0.5 | 0.74 to 0.77 | **over** |
| Step time, 99th percentile | under 8.3 ms | 7.3 to 8.1 ms | pass, narrowly |

The race report and the editor's Measure give the same ranges on all five seeds
(`race-latest-course-grand.json`).

**Tried on the way** (three races each, in the editor; several things changed in most passes, so
what did what is partly inference).

| Pass | Changed going in | Result |
|---|---|---|
| 1 | The first layout, with the jump straight after the balcony | The jump lost 40 marbles a race; alone, fed a stream, the same jump lost none or one. The bend after the loop lost 5 a race. Resets 17 to 21% |
| 2 | The jump moved up to straight after the first bend, where the field is strung out; pendulums on the pack in place of steps; a wider bend after the loop | No falls at the jump. The lanes threw 10 a race over their walls at this speed and mixed nothing. 90% home 44 to 58 s after the first |
| 3 | A plain wide floor in place of the lanes; the hold made to wait for 80% of the field; balcony and helix widened | Quarter-way order 0.37 to 0.45, the only time any course has been under 0.5. But 90% home 39 to 45 s after the first, resets 5 to 6%, skips 0.7 to 2.3% |
| 4 | A longer landing; felt after the loop; a steeper helix; the balcony part of the way back | Worse on most rows: 90% home 42 to 56 s, quarter-way 0.52 to 0.61. The course varies a good deal from one set of three races to the next |
| 5 | The hold waits for 92%; felt at the head of the gathering floor; the first pegs as wide as the pad; the narrow balcony again | Every bound but quarter-way order (0.69 to 0.80): 90% home 24 to 27 s after the first, resets under 1%. First home 104 to 110 s |
| 6 | A wide balcony with a trampoline beside its low wall, for pass 3's mixing with skips; two rows of pegs off the pad, not four; the last hold 10 s | Neither: skips 0.3 to 1.0%, quarter-way 0.73 to 0.79. First home 99 to 101 s |
| Kept | Pass 5's narrow balcony, with pass 6's pegs and last hold | The table above |

The census before pass 5 showed why the tail was long: the hold waited for 80%, so the marble
that marks "90% home" was always one that had missed it.

**What it showed.**

- **A jump is fed a stream, like a loop.** A pack off a balcony goes over in a heap and a
  seventh of it misses.
- **A hold has to wait for more than nine in ten**, or the 90%-home bound is being measured on
  the marbles it left behind.
- **Fast arrivals and a queue do not mix.** What comes off a jump or out of a loop at speed has
  to be slowed before it reaches anything waiting: felt on the floor did it both times.
- **Lanes are for a slow field.** At this speed their dividers are ramps.
- **The middle of the course mixes nothing**: order is kept through the jump, the hold, the
  pendulums, the loop and the helix. What decides it is the start, the balcony and the last
  pegs, where the winner comes from 16th. Pass 3 did mix, and what made it do so was not found.

**The camera** (`stage.ts`). It stood about fourteen units from the leaders at all times, so
nothing on a course could look big.

- **A race opens on the whole course**, held for two and a half seconds, then comes down to the
  leaders over three.
- **It stands back for the big pieces**: further off the faster the leaders are going and the
  further apart they are, up to a little over twice as far. Three times, tried first, made a
  marble a speck.
- **Supports under a loop's foot and a jump's run-up** (`dressing.ts`), which had none: a
  support was refused anywhere marbles are carried along, where what it needs to avoid is only
  where there is no floor. A jump's gap still gets none.
- **The editor takes a helix of several turns.** It had refused any number over 500 as a slip of
  the finger, and three turns is 1080 degrees.

Seen in the browser: the opening shot with the whole course in it (the plunge on tall columns,
the loop, the helix tower); the plunge and the first bend with the field on them; the hold with
the loop beyond it; the balcony's hairpin; the helix from above.

**Not verified:** all of it was seen in still pictures from a pane drawing a few frames a second,
so the camera's movement (the descent, the standing back and coming in) has not been watched. In
that pane the descent is slow, because the camera eases by the frame; at a normal frame rate it
should take the three seconds it is given, and that is not checked. Ten seconds over the 90 asked
for: a turn off the helix would take about seven, at the cost of the tallest thing on the course.
Step time is close to the budget and was measured with a browser race running beside it. The
course was not raced with cards, events, wood or pickups off. The upper turns of the helix stand
on nothing: a support cannot go where track is beneath it. No other course was made bigger.

## `grand`, trimmed to 90 seconds (2026-11-24)

Joel chose 90 seconds over the third turn of the helix. The course as it is saved now:

- **The helix is two turns**, falling 14, not three falling 18. That took the first marble home
  from about 101 s to about 96.
- **Four straights are shorter** (the flat after the plunge 8 to 5, the jump's landing 22 to 18,
  the gathering floor 14 to 12, the straight after the loop 14 to 11) **and the last hold is
  7 s, not 10.** That took the rest.

345.6 units long, falling 49.2.

| Measure | Bound | Five races of 300 | |
|---|---|---|---|
| Everyone finishes | 100% | all home | pass |
| First finisher | about 90 s | 88.0 to 89.8 s | on it |
| 90% home after the first | under 35 s | 29.1 to 31.3 s | pass |
| Resets | under 5% | 0.3 to 1.7% | pass |
| Marbles taking a skip | 3 to 15% | 3.7 to 7.3% | pass |
| Start order kept | under 0.4 | 0.23 to 0.31 | pass |
| Quarter-way order kept | under 0.5 | 0.73 to 0.79 | **over** |
| Step time, 99th percentile | under 8.3 ms | 4.4 to 4.8 ms | pass |

The race report and the editor's Measure agree on all five seeds; the recorded races are these
(`race-latest-course-grand.json`).

**A correction to the section above.** Its step time, 7.3 to 8.1 ms, was taken with a race
running in the browser beside the report, and so were the step times given for `slides`. This
one was taken with nothing else racing, and on a course ten per cent shorter: 4.4 to 4.8 ms. The
larger part of the difference is the machine being busy, not the course. `slides` has not been
measured again on a quiet machine, so how near the budget it is, is not known.

**Not verified:** the trimmed course was looked at once, in its opening shot, where the helix
is two turns; no race on it was watched. The jump's landing is shorter and a marble or two a race still goes
off the straight after the loop (four in five races). Everything listed as unverified above
still is.

## A big water course, `torrent`: the first to pass every bound (2026-11-24)

The water course at `grand`'s scale, for a race of about 90 seconds. `courses/torrent.json`, made
in the editor from a copy of `sprint`. The id is a working one.

Pad, rapids, a slide plunge of ten units at 45 degrees, a slide bend, a jump of 5 onto an apron
and into a pool twenty long with a sluice that waits for nearly the whole field, a narrowing
and the balcony with water running over both, a slide dogleg, a slide helix of three turns
falling 18, two slide straights round a slide bend, a wet pen with a hold, and a bowl of radius
8 (the others' is 4.5) before the line. 378.4 units long, falling 56.7.

Wet for all but the pad, the jump with its apron, and the run to the line: about 60 of 378
units are dry.

| Measure | Bound | Five races of 300 | |
|---|---|---|---|
| Everyone finishes | 100% | all home | pass |
| First finisher | about 90 s | 87.4 to 89.3 s | on it |
| 90% home after the first | under 35 s | 13.8 to 14.8 s | pass |
| Resets | under 5% | 0.3 to 1.0% | pass |
| Marbles taking a skip | 3 to 15% | 8.7 to 10.0% | pass |
| Start order kept | under 0.4 | 0.19 to 0.31 | pass |
| Quarter-way order kept | under 0.5 | 0.42 to 0.46 | **pass** |
| Step time, 99th percentile | under 8.3 ms | 5.4 to 7.1 ms | pass |

No course had held quarter-way order under 0.5 in every race before. The race report and the
editor's Measure agree on all five seeds (`race-latest-course-torrent.json`). With a quarter of
the field in wood, as the front page races it (three races): all home, resets 3 to 4,
skippers 9.7 to 11.3%, quarter-way 0.31 to 0.38, and no wooden marble won.

| Pass (three races each) | Changed going in | Result |
|---|---|---|
| 1 | The first layout: a pool twelve long, a helix of two turns, no second slide bend | First home 69 s. Quarter-way 0.43 to 0.49, but a dozen marbles a race were knocked out of the pool: it was asked to hold 276 marbles and was twelve long |
| 2 | The pool twenty long, and the jump and its landing made as wide as the pool; a third turn on the helix; two slide straights and a bend after it | First home 88 to 90 s. The jump lost 24 a race: off the dished bend, marbles drift sideways across a wide run-up and fly past the landing. Quarter-way 0.31 to 0.36, flattered by those resets |
| 3 | The jump narrow again (half-width 1.8), and an apron after its landing to widen the floor for the pool | Clean: resets about 1%. Quarter-way 0.52 to 0.54, just over |
| 4 | The hold before the bowl 16 s, not 12 | First home 89 s, 90% home 25 to 26 s after. Quarter-way still 0.52 |
| 5 | Water over the narrowing and the balcony (depth 0.15, flow 4) | Every bound. 90% home 14 to 15 s after the first, from 25; quarter-way 0.42 to 0.46; skips 8.7 to 9.0%. Kept |

**What it showed.**

- **A pool behind a hold that waits for nearly everyone is the best mixer there is.** The order
  marbles leave it in has almost nothing to do with the order they went in (0.18 kept).
- **Water over the balcony does three things at once**: it carries the pack through, so the field
  comes home twice as close together; it mixes on the way (0.64 kept onto the upper deck); and it
  puts more marbles over the low wall, with no trampoline.
- **The big bowl decides the race.** Behind a 16-second hold the winner goes in 35th on average
  and the bowl keeps 0.83 of the order: the finish is not known until it empties.
- **Resets look like mixing.** A marble put back loses places, so a course that drops marbles
  scores well on order for the wrong reason. Passes 1 and 2 both did. Order is only worth
  reading once resets are low.
- **A jump off a dished bend wants a narrow run-up**, to bring the field back to the middle
  before it leaves the ground.

Seen in the browser: the opening shot, with the plunge, the jump and pool, the helix and the
bowl all in the frame; the field on the balcony above a slide.

**Not verified:** no race on it has been watched; two of the three pictures taken were from a
pane too small to show much. The step time was taken with the editor's picture drawing beside
it. It was not raced with cards or events. Water over a balcony was tried at one depth and one
flow. Nine marbles in five races still go over the pool's wall. The dry courses were not given
any of this; `grand` still mixes nothing through its middle.

## `grand`'s middle, reworked: what mixes a dry field (2026-11-24)

`torrent` mixes because of water. `grand` is dry, and through its middle it kept the order it
had (quarter-way 0.73 to 0.79). The question was what, on a dry floor, can do what the pool does.

**Nothing on a dry course mixes after the start, bar the balcony.** Read off the recorded
tables, the share of the order each piece leaves alone:

| | The pad and what is straight after it | Everything else | The balcony |
|---|---|---|---|
| wide | 0.64, 0.68 | 0.98 to 1.00 | 0.93 |
| climb | 0.65, 0.70 | 0.98 to 1.00 | 0.91 |
| machines | 0.64, 0.80 | 0.99 (lift, pendulums, bucket); 0.95 through its last pegs | none |
| stunt | 0.65, 0.69 | 0.99 to 1.00 (jump, loop, corkscrew, the lot) | none |

The start mixes because 300 marbles are let go at once from a heap. After that a dry field is a
queue, and a queue through anything keeps its order.

**Tried on `grand`, after its hold** (three races each):

| What | The order it kept | Quarter-way | |
|---|---|---|---|
| Pegs on a steeper floor, to make the hold a second start pad | 0.95 | 0.81 to 0.83 | No. The field stands at the gate one marble deep and leaves as it stood |
| A narrow, tall-walled bin for the field to pile in before the gate | 0.98 | 0.89 | No, and worse: a narrower way out is a stricter queue. First home 103 s |
| A steep pegboard after the gate: 7 down in 12, six rows | 0.90 | 0.68 to 0.71 | Some |
| The pegboard taller: 10 down in 14, eight rows | 0.86 | 0.62 to 0.67 | Kept |

A pegboard steep enough that marbles bounce down it, not roll through it, gives each a different
time to the bottom. It is the only dry thing found that mixes a released pack, and it mixes it a
little. Nobody fell off it.

**The course as saved.** The pegboard after the hold, and a short strip of felt before the
balcony: the pack comes off the board fast, and without the felt eight marbles a race went over
the balcony's low wall and missed the deck below (resets up to 5.0%); with twice as much felt,
too few went over at all (skips down to 2.0%). 362.8 units long, falling 59.2.

| Measure | Bound | Five races of 300 | Before the rework |
|---|---|---|---|
| Everyone finishes | 100% | all home | all home |
| First finisher | about 90 s | 87.2 to 90.1 s | 88.0 to 89.8 s |
| 90% home after the first | under 35 s | 28.6 to 34.3 s | 29.1 to 31.3 s |
| Resets | under 5% | 0.7 to 2.7% | 0.3 to 1.7% |
| Marbles taking a skip | 3 to 15% | 3.3 to 8.3% | 3.7 to 7.3% |
| Start order kept | under 0.4 | 0.15 to 0.30 | 0.23 to 0.31 |
| Quarter-way order kept | under 0.5 | 0.62 to 0.73, **over** | 0.73 to 0.79 |
| Step time, 99th percentile | under 8.3 ms | 5.1 to 5.9 ms | 4.4 to 4.8 ms |

The race report and the editor's Measure agree on all five seeds; the recorded races are these.
Three of the five races are within about a second of the 35 s bound.

**What this means for the order bound.** A dry course can be brought to about 0.65 and no
further with the pieces there are; only a course with a pool in it has been under 0.5. Either
the bound is a water-course bound, or a dry course needs a piece that does not exist yet: one
that lets a held field go all at once, as the pad does, and not through a gate one row at a
time. That is Joel's to decide, and not built.

**Not verified:** the reworked course was looked at once, in its opening shot, and builds as
expected; no race on it was watched. Each trial was three races. The quarter-way figure moved by a tenth between two five-race runs of nearly the
same course, and part of any low figure on this course is marbles falling at the balcony and
being put back, which reads as mixing and is not. The pegboard was tried at two sizes.

## A dry release: a wide hold let go down a narrowing pegboard (2026-11-24)

The section above ended on a piece that did not exist: something to let a held dry field go all
at once, as the pad does. Joel asked for it. **It needed no new piece.** It is a layout of three
that exist, and `grand` now passes every bound, the first dry course to.

**What it is.** The floor the field gathers on is twice the track's width (ten across, the track
is 5.2), with the hold at its foot. The pegboard after the hold starts at that width and narrows
back to the track's over its length (`ease: 10` on a board 14 long). Behind a narrow gate the
field stands in a column and leaves as it stood. Behind a wide one it stands in a heap ten
across, and the board's funnel has to turn that heap back into a line: which marble gets into
the line first is not the one that arrived first.

In `courses/grand.json` that is three changes: `gather` is `half: 5` (was 2.6), the felt at its
head is as wide, and `board` eases in over 10 (was 2). The board itself is as it was: 10 down in
14, eight rows.

| Across the pegboard | Order kept | Quarter-way order kept |
|---|---|---|
| Narrow hold, as recorded above | 0.86 | 0.62 to 0.73 |
| Wide hold, the board narrowing | 0.67 | 0.33 to 0.44 |

The pad and the pegs after it keep 0.63, so this is about as good as a second start.

**The last hold had to change with it.** The funnel strings the pack out, and in some races one
marble gets clear of it. The last hold opened on a clock (so many seconds after the first marble
reached it), so that one marble set the length of the whole race.

| The last hold opens | First home | 90% home after the first |
|---|---|---|
| 12 s after the first marble arrives | 80.1 to 94.9 s | 24.5 to 38.5 s, over in some races |
| When 40% are there, or after 15 s | 83.8 to 98.5 s | 21.5 to 34.9 s |
| When half are there, or after 22 s | 93.1 to 103.0 s | 23.3 to 26.4 s |
| When a quarter are there, or after 22 s | 93.1 to 96.0 s | 23.6 to 26.4 s |
| When 15% are there, or after 22 s | 88.6 to 92.4 s | 27.3 to 30.6 s. Kept |

A hold that counts marbles gives the same race every time; a hold on a short clock does not. In
the recorded races it let go with exactly 45 marbles there, between 84.3 and 86.7 s.

**The course as saved.** 362.8 units long, falling 59.2, as before.

| Measure | Bound | Five races of 300 | Before | |
|---|---|---|---|---|
| Everyone finishes | 100% | all home | all home | pass |
| First finisher | about 90 s | 88.6 to 92.4 s | 87.2 to 90.1 s | on it |
| 90% home after the first | under 35 s | 27.3 to 30.6 s | 28.6 to 34.3 s | pass |
| Resets | under 5% | 1.0 to 3.3% | 0.7 to 2.7% | pass |
| Marbles taking a skip | 3 to 15% | 4.3 to 7.7% | 3.3 to 8.3% | pass |
| Start order kept | under 0.4 | 0.10 to 0.27 | 0.15 to 0.30 | pass |
| Quarter-way order kept | under 0.5 | 0.33 to 0.44 | 0.62 to 0.73 | **pass** |
| Step time, 99th percentile | under 8.3 ms | 4.8 to 5.1 ms | 5.1 to 5.9 ms | pass |

These are the race report's (`race-latest-course-grand.json`). After the board the order holds
as it did: 0.93 to 1.00 kept on every stretch to the last pegs, where the winner comes from
third on average.

**The editor's check for a course running through itself** (`crossings` in `course-data.ts`)
called the wide floor a crossing: two places six units apart on a floor ten across overlap on
plan. It now looks only at places further apart along the track than the two floors are wide.
`grand` and `batches` both come up clean.

Seen in the browser: the field held in a heap ten across at the gate; the pack on the balcony.

**Not verified:** the release down the board has not been watched; the two pictures taken are of
before it and after it. Two or three marbles a race fall off the board, and a marble put back
loses places, which reads as mixing: at one in a hundred it is a small part of the figure, and
how small was not measured. One width was tried (ten), and one length of funnel. Why the hold on
half the field gave a ten-second range and the hold on a quarter gave three was not looked into.
The kept setting was raced by the report only, not by the editor's Measure. Five races, one set
of seeds. Not raced with cards, events or wood. The changed check was not tried on a course that
does run through itself.

## A second big dry course, `timber`, built round the release (2026-11-25)

Joel asked for a second big dry course round the wide hold and narrowing pegboard. `courses/timber.json`,
written as data and checked in the editor. The id is a working one.

Pad, two rows of pegs, a bend, a 45-degree plunge of ten units, a bend back, the hold ten across
waiting for nearly the whole field, the pegboard narrowing below it, six steps, the balcony, a
lift climbing 5 over 14 (the others' climbs 3 over 8), a corkscrew of three turns (the stunt
course's has two), a last hold, pegs, the line. 292.0 units long, falling 40.3. It shares the
plunge, the release and the balcony with `grand` and has the steps, the lift and the corkscrew
where `grand` has pendulums, a jump, a loop and a helix.

| Measure | Bound | Five races of 300 | |
|---|---|---|---|
| Everyone finishes | 100% | all home | pass |
| First finisher | about 90 s | 89.9 to 91.4 s | on it |
| 90% home after the first | under 35 s | 23.2 to 25.6 s | pass |
| Resets | under 5% | 1.0 to 2.7% | pass |
| Marbles taking a skip | 3 to 15% | 9.0 to 13.3% | pass |
| Start order kept | under 0.4 | 0.07 to 0.26 | pass |
| Quarter-way order kept | under 0.5 | 0.31 to 0.46 | pass |
| Step time, 99th percentile | under 8.3 ms | 8.5 to 8.9 ms, on a busy machine | **not known** |

These are the race report's (`race-latest-course-timber.json`). Order kept across the pegboard
0.71, as on `grand` (0.67); the balcony keeps 0.90; the winner comes from second at the last pegs.

**The step time is not a measurement of the course.** Other programs were using several cores
while these were raced. `grand`, raced once in the middle of it, read 8.1 ms on a seed that read
5.1 the day before. By that ratio `timber` is somewhere near 5.5 ms, a tenth heavier than
`grand`, but that is arithmetic, not a reading.

**Tried again later the same day, and still not a clean reading.** One of the busy programs had
been closed; a game and a long-running script were still using a core or two each. Five more
races of `timber` read 8.7 to 9.1 ms. So the two courses were raced in turn, one race each on the
same seed, four times over:

| Round | `grand` | `timber` | `timber` over `grand` |
|---|---|---|---|
| 1 | 7.77 ms | 9.04 ms | 1.16 |
| 2 | 7.83 ms | 8.99 ms | 1.15 |
| 3 | 8.42 ms | 9.30 ms | 1.10 |
| 4 | 8.26 ms | 9.72 ms | 1.18 |

- **`timber` costs about 15% more a step than `grand`**, at the median as well as the 99th
  percentile (4.6 to 4.8 ms against 3.9 to 4.2), so it is the whole race and not one pile-up.
  What in it costs the extra was not looked for; it has eleven moving pieces to `grand`'s three.
- **On a quiet machine that would put it near 5.8 ms**, from `grand`'s 5.1. Still arithmetic.
- **On this machine as it was, neither course is inside the budget**: `grand` itself read 8.4 in
  one round. The bound is half a frame on a machine doing nothing else, and a streamer's is
  encoding video. That is the gate's own open question (the creator's PC), not this course's.

| Pass | Changed going in | Result |
|---|---|---|
| 1 (three races) | The first layout: a corkscrew of four turns before the hold, a jump after the lift. 359 long | All home. First home 103 to 105 s. Skips 17 to 19%, over. Quarter-way 0.30 to 0.34 |
| 2 (three) | The corkscrew moved to after the lift, three turns; no jump; more felt before the balcony. 322 long | First home still 102 to 103 s. Skips 6 to 13% |
| 3 (one, with the census) | The first bend and the plunge as wide as the pad | No change. The census showed why the hold opened at 43 s: a strip of felt on the straight before it. At 30 s, 77 marbles stood on that straight and 77 on the bend behind, with room on the hold's floor |
| 4 (three) | The hold's floor 18 long, not 12; the lift at 3.5 a second, not 2.5; the last hold on 10% | First home 96 to 97 s. Quarter-way 0.48 to 0.53, over. The hold opened no sooner |
| 5 (three) | The hold's floor 12 again; the felted straight taken out; less felt on the hold's floor; three straights shorter | The hold opens at 36 to 38 s. First home 87 to 89 s. One race lost 16 marbles, most off the pegboard |
| 6 (three) | The felt on the hold's floor back to five long | Resets 1.0 to 3.3%. Quarter-way 0.41 to 0.51 |
| 7 (three) | The lift at 2.5 again, the last hold on 15% | First home 92 to 93 s. Quarter-way 0.43 to 0.47 |
| 8 (five) | The lift at 3.5 | First home 89.8 to 91.8 s. Quarter-way 0.39 to 0.50: one race on the bound |
| 9 (five) | The hold thirteen across | Quarter-way 0.39 to 0.48, the pegboard keeping 0.76. No better; back to ten |
| 10 (five) | Less felt before the balcony (2.5 long, from 3) | Quarter-way 0.30 to 0.44. Skips 9.7 to 16.3%: one race over |
| 11 (five) | That felt 2.75 long | Skips 5.0 to 13.7%. Quarter-way 0.29 to 0.50 |
| 12 (five) | The first hold waits for 96% of the field, not 92% | Quarter-way 0.33 to 0.48. First home 91 to 93 s |
| Kept | The bend before the hold at radius 6, not 8 | The table above |

**What it showed.**

- **Felt on the run into a hold moves the queue onto the felt.** Marbles creep over it one at a
  time and the hold fills six seconds late. Felt belongs on the hold's own floor. (`grand` has
  felt before its hold too, but on a jump's landing, where what arrives is going much faster.)
- **The hold wants to be wide and short.** Longer mixed worse, though that pass changed two other
  things as well. Wider than ten did nothing.
- **Skips at the balcony are mixing.** The races with most marbles over the low wall are the
  ones that keep least order. The felt before the balcony sets both, and the skip bound and the
  order bound pull it opposite ways: 2.5 long put skips over, 3 put order on the bound.
- **A hold that waits for more of the field leaves fewer stragglers** to stay last from the
  quarter mark to the line. Going from 92% to 96% cost a second and may have gained a little
  order; the difference is inside what the races vary by.
- **Order kept moves a lot from race to race on one course**: 0.29 to 0.50 in five races of pass
  11. A bound that every race has to meet is read thinly by five races.

Seen in the browser: the opening shot with the whole course in it; the hold filling off the bend.

**Not verified:** the step time, as above. No race on it has been watched; the two pictures are
stills. Where marbles fall was listed once, in the editor, on pass 5 (the pegboard, then the
steps); on the course as kept it was not. Two passes close to the kept one touched 0.50 on
order, so a sixth race could be over. The lift at this height and speed, and a corkscrew fed by
a lift's batches, were raced only inside this course. Not raced with cards, events or wood. The
front page lists it under the dry tracks; the sketch on its card was not looked at.

## Your marble: looks, presets, and a marble of your own in the race (2026-11-25)

Joel: the one key thing missing is a menu where people customize their marble, with presets.
Until now a marble was a plain sphere in one random colour, called by its number, and nobody
had one of their own. This is the first slice of the Customization section of `docs/design.md`:
the body, and nothing else.

**A look is data** (`src/core/looks.ts`): a pattern, three colours, and two numbers from 0 to 1
(how far the pattern winds, how fine it is). The eight patterns are the design's bodies: swirl,
cat's-eye, onionskin, banded, speckled, steelie, wooden bead, clay. Thirteen presets. A look
changes nothing about how a marble races.

**How it is drawn** (`src/render/marble-look.ts`). The field is still one instanced sphere and
one draw. Each marble carries its look as four numbers and three colours, and the pattern is
worked out in the shader on the marble's own surface, before it is turned and placed, so it
rolls when the marble rolls. The simulation was already sending every marble's rotation and the
Stage was already using it; a plain sphere just did not show it. Glass and steel reflect a small
picture of a room drawn in a canvas.

- **Every marble in a field wears a look**, dealt from the seed, so a field is a crowd of
  different marbles and not one fancy one among plain ones.
- **A wooden marble, which floats, is drawn as a wooden bead**, and one that rolled through
  paint as purple clay: both were recolourings before.

**The Your marble page** (`src/marble.ts`, at `?marble=1`, reached from the front page): the
marble large and turning, the presets as pictures of themselves, then pattern, colours, two
sliders and a shuffle. A pattern that does not use a colour or a slider does not show it. The
choice is kept in the browser (`src/yours.ts`); there are no accounts.

**In a race from the front page one marble is yours**: one of the field, picked by the seed,
wearing the look you chose.

- **A ring and a pointer mark it**, drawn over everything, so it is found in a pack and behind
  a wall, and no smaller on the screen when the camera stands back.
- **A sign says where it stands** all race long ("YOU 121 of 300"), from the simulation's own
  standings, and the result card says where it came home.
- **The split board marks it** if it is one of the first five through.

Seen in the browser: the page at desktop and phone width with all thirteen presets; the swirl,
cat's-eye, onionskin, steelie and speckled patterns large; a preset picked, kept and read back;
the front page's dot; a race with the ring, the pointer and the sign; the result card saying
"you 212 of 300" once it was home; a heats session, a raft race, a water race with wooden
marbles and the editor's own race, none with an error.

**One thing that did not work.** A reflection made with three.js's PMREMGenerator from its
stand-in room, inside the Stage's constructor, left the whole race undrawn: the background and
nothing else, with no error. The same material with a picture for its reflection draws. Why was
not found.

**Not in this slice:** trails, emblems, nameplates, finish effects, anything earned or unlocked,
accounts, the chat command. In a format, a raft race or a regatta nobody has a marble of their
own. The camera does not follow yours. If yours is one of the wooden ones in a water race it
floats, whatever it looks like.

**Not verified:** what it costs to draw. The pane it was looked at in draws a frame or two a
second, so 300 patterned marbles at 60 frames a second, on this machine or a streamer's, has not
been measured or watched. The patterns were judged large and still; whether each reads at the
size a marble is in a race was not. Banded, wooden bead and clay were seen only as their preset
pictures. The marker was seen in two stills. The pattern, colour, slider and shuffle controls
were worked by a script and the look read back; nobody has used them by hand. The site was rebuilt and the new files are served; the page on the site itself
was not opened. Every word on the page and the sign is a working label.

## The camera can follow your marble (2026-11-25)

Joel asked for it after the Your marble page. A Follow button beside the "YOU 121 of 300" sign
on a front-page race. Pressed, the camera goes with the visitor's own marble in place of the
leaders, and stands nearer than it does to the leaders (0.6 of the distance, `cameraFollowClose`),
since one marble is small. The opening shot of the whole course is kept. Once the marble is home
the camera goes back to the leaders and the button goes away. What was asked last is kept in the
browser, so it holds from race to race. The Stage for OBS has no viewer and is unchanged.

Seen in the browser: the button, pressed and kept; two stills of a race on `grand` with the
ring in the middle of the frame, at the hold and on the pendulums, while the leaders were
elsewhere.

**Not verified:** the pane draws about a frame a second, and the camera eases by the frame, so
how near it stands and how it moves were not seen: in both stills it was still far off. What it
does when the marble is put back at a checkpoint, the hand-back to the leaders when the marble
gets home, and switching Follow off mid-race were not looked at. `cameraFollowClose` is a first
guess.

## Joining from chat, with a stand-in for the chat (2026-11-25)

The gate's third item is "chat join working", and it was not started: it waits on a Twitch
developer application. Everything but Twitch itself is built here against a stand-in, so that
what is left when the application exists is the wiring.

**The commands** (`src/core/chat.ts`), as in `docs/design.md`: `!play` joins, `!marble <colour>
<pattern>` sets a marble's look (either word, either order, a colour by name or as #rrggbb),
`!me` asks the Stage to point your marble out. A line that is none of these is dropped where it
is read and kept nowhere.

**The lobby** (`src/core/lobby.ts`): one marble a viewer, first come up to the cap. Whoever
joins past the cap, or while a race is running, is in the race after. A viewer's look is theirs
from race to race: dealt from their login the first time, so the same login is always the same
marble, changed with `!marble`, and fixed once the race they are in has begun. The lobby takes a
line as a login, a name and a text, and does not know where it came from.

**The stand-in chat** (`src/core/chatters.ts`): made-up viewers who join while the lobby is
open, some setting their marble first, a few turning up late, some saying `!me` in the race, and
all of them chattering. Run without a page for 25 seconds, 170 of 180 joined; 31 of 255 lines
asked for nothing and were dropped. Over a race of 90 seconds, 57 asked to be pointed out.

**On the Stage** (`?chat=fake`, and "chat lobby" on the front page):

- **A lobby is open** for 25 seconds: a sign with the countdown and how many are in, the names
  of who has joined with their marbles' colours, newest first, and the camera going slowly
  round the empty course.
- **The race runs with whoever joined**, as many marbles as there are viewers, each in its
  viewer's look.
- **Marbles have names**: on the split board, the photo's caption and the result, in place of
  "no. 12"; over the first three still racing; and over any marble whose viewer said `!me`,
  with the ring and the pointer, for six seconds. Eight can be pointed out at once.
- **The result stands** for twelve seconds after the race is over, and the lobby opens again
  with the late joiners already in it. It goes round for as long as the page is open.
- **A visitor has a chat box**: the stand-in chat going by, and a line to say something in it
  under a name of their own. Joined that way, their marble is the one the YOU sign and the
  Follow button are about. A Stage with no visitor (no `?menu=1`, as in OBS) has no box.

To do this the Stage can be made ready for another race of a different size without being
built again (`reset`), and a race page starts its simulation when it is told to and can drop it.
The tick now says when the race is over.

Seen in the browser: a lobby filling on `grand`, with the stand-in chat scrolling; a line typed
as a viewer joining in a blue swirl, and "YOU 5 of 164" when the race began; names over the
leaders and over pinged marbles; the split board and the result in names; a whole round on the
short course, lobby to result to the next lobby with 18 already in, and the second race; the
Stage with no visitor; an ordinary front-page race, unchanged.

**Not in this:** Twitch. Nothing here reads a real chat, and nothing was sent to one. No list
of names that are not shown, no bans, no way to hide a name: a name is cut to the shape of a
Twitch login and that is all. No Deck, so nobody opens or starts a lobby; it runs on a clock. A
format, a raft race and a regatta have no lobby. Channel points, the Watch page and the
extension are not started.

**Not verified:** the browser pane was hidden while this was looked at, so the page drew only
when a picture was taken of it. Nothing was watched moving: the camera circling the course, the
names following marbles, the lobby's clock. A full lobby of 300 was not run in the browser;
the largest seen was 164. Names over marbles were seen a few at a time and not in a pack, where
they will sit on top of each other. In a water race the wooden marbles are drawn in their
viewers' looks and not as wood. It was not raced with cards or events. The stand-in is not
reproducible from a seed. Every word on the lobby is a working label.

## The Deck: a host runs the Stage (2026-11-25)

Until now a lobby opened and closed on a clock. The Deck (`src/deck.ts`, at `?deck=1`, "Host a
channel" on the front page) is the streamer's page: it draws no race and runs one.

- **Stage.** Which course, the Stage's address to put in an OBS browser source, and a button to
  open a Stage in a window to try it. It says whether a Stage is on the room.
- **Race.** Open the lobby for 15, 25, 45 or 90 seconds or until started by hand; start the race
  with whoever is in; stop. A tick box has the next lobby open by itself when a race is done.
  One line says how things stand: how many are in and how long is left, how long the race has
  run and how many are home, or the first three by name.
- **Crowd events.** The five there are, called in the race being run. The Stage announces one
  on its signboard before it acts, as it does a crowd's.
- **Viewers.** Who is in the lobby or the race, with each marble's colours, and a box to find
  one. Point one out, as `!me` does. Take one out: they are gone from the lobby and from every
  race after, and a marble of theirs already racing races on with no name on it.
- **How the Stage is doing.** Frames a second, step time against the budget, late ticks, the
  graphics card and the sound, and in red: software drawing, a lost graphics context, no
  sound, or under 30 frames a second.

A Stage with `?room=CODE` in its address waits for a host ("WAITING FOR THE HOST") and does what
a Deck on that room asks. A Stage without one goes round on its clock as before.

**What they say to each other** is `src/core/room.ts`: nine messages from the Deck, and from
the Stage, four times a second, everything a host is shown. **How it travels is a stand-in.**
There is no server yet, so it goes over a BroadcastChannel, which reaches other pages of the
same site in the same browser and nothing else. A Deck in a browser will not reach a Stage in
OBS, and the Deck says so. In `docs/design.md` both talk to the channel's room on a server, and
there the messages can stay as they are.

- **The Stage's clock is a timer now, not its frames.** A browser draws nothing for a tab that
  is not being looked at, and a streamer looks at the Deck. A lobby run by frames never closed
  with the Stage in a background tab.
- **Changing course reloads the Stage** onto it, since a Stage is built for one course. Whoever
  was waiting has to join again.

Seen in the browser, with a Deck in one tab and a Stage in another: the Stage waiting for a
host and the Deck finding it; a lobby opened from the Deck and filling; a viewer taken out, off
the list while still talking in chat; the race started; a tailwind called and announced on the
Stage's signboard; a marble pointed out, with its ring and name; the Deck's line going from
lobby to race to "Result: 1 QuietNettle7, 2 NimbleMarrow, 3 MistyPebble71"; Stop; the course
changed to `timber` and the Stage coming back on it; a lobby open until started; the tick box.

**Not in this:** a server, so no Stage in OBS can be hosted yet. No login, no moderators, no
stage key: whoever opens the Deck on a room is its host. No choice of mode or ruleset, no
camera, no ban list kept beyond the page. The Stage's address shows the room's code to anyone
who sees it.

**Not verified:** in OBS, nothing. Taking a viewer out during a race; setting the clock again on
an open lobby; stopping mid-race; the next lobby opening by itself under a host: none was tried.
The warning for under 30 frames a second showed, because the Stage was in a background tab,
which is what it says may be the cause. Every word on the Deck is a working label.

## The channel's room, on Cloudflare, run here (2026-11-25)

A Deck reached a Stage only in the same browser, so never one in OBS. The room is what goes
between them: `edge/src/room.ts`, a Worker and a Durable Object for each room code, as
`docs/design.md` has it. **It is written and run on this machine. It is not on Cloudflare:**
that needs Joel's account.

**What the room is, as it stands: a relay with two keys and a lease.**

- **The host's key.** The first Deck to come to a room gives a key and the room is that Deck's;
  a Deck with any other key is turned away. The key is made in the browser and kept there.
- **The Stage's key.** The host's Deck sets it and puts it in the fragment of the Stage's
  address, which a browser sends to no server. A new one puts the Stage out.
- **One Stage a room.** The newest has it and the one before is put out.
- **Only our own pages.** A socket from a page of any other site is refused before it opens.
- **A key is the first thing a socket says**, never part of an address, and what is kept is its
  SHA-256. A socket that says anything else first, more than twenty things in a second, or
  anything over 400,000 characters, is put out.
- What a Deck and a Stage say to each other (`src/core/room.ts`) is passed across unread, and is
  what it was over the BroadcastChannel. The lobby still lives on the Stage.

**On the pages** (`src/link.ts`): with a room server they each hold a WebSocket to it, and come
back by themselves if it drops, a little later each time. Without one they use the
BroadcastChannel as before. Which it is, is decided when the site is built (`VITE_ROOM_URL`);
the site as it is now has none, and behaves as it did. A Stage tells its host how things stand
once a second now, not four times, and at once when it has just been asked for something.

**Tried against the room run here** (`npm run room`, which needs no account), from outside a
browser, eighteen things, all as they should be: a page from another site refused; a Stage
before any Deck, a Stage with the wrong key and a Deck with another host's key each turned
away; a Deck that says something other than a key first put out; messages across both ways,
word for word; a second Deck of the same host hearing the Stage; a newer Stage putting the older
out; a new Stage key putting the Stage out and the old key no longer working; ping answered;
forty messages in a moment put out.

**And through it in the browser**, a Deck in one tab and a Stage in another, each with its own
socket to the room: the Deck found the Stage, opened a lobby, started the race and called low
gravity, which the Stage announced. A change of course brought the Stage back on the new course
with its key still in its address. A Stage given a wrong key says so on its sign. The room's own
log shows the sockets. With no server named, the two still find each other as before.

**What it would cost, from Cloudflare's pricing page as read today.** The free plan has Durable
Objects of this kind (SQLite-backed, the only kind it has), with 100,000 requests and 13,000
GB-seconds of running time a day. An incoming WebSocket message counts as a twentieth of a
request, so a Stage speaking once a second is 180 requests an hour. A room that is asleep costs
no running time, but one with a Stage talking to it every second is not asleep. How many
GB-seconds an hour that is depends on the memory Cloudflare bills an object at, which was not
looked up. So: free to try, and how many hours of how many rooms the free plan carries is not
worked out.

**To put it on Cloudflare** (Joel's, since it is his account):

1. `npx wrangler login`
2. `npm run room:deploy`, which prints the room's address.
3. Put that address, as `wss://...`, in a file `.env.production.local` as `VITE_ROOM_URL=...`,
   and build and deploy the site as usual. The file is not committed.
4. If the site moves, its new address goes in `ORIGINS` in `edge/wrangler.jsonc`.

**Not in this:** Twitch login, roles, moderators. The room knows a key and not who anybody is,
so a room code nobody has claimed is anybody's. The lobby on the server, which is what a real
chat needs (Twitch sends chat to a server, not to a page). No limit on how many rooms there are.

**Not verified:** on Cloudflare, nothing: every check was against the local runtime. In OBS,
nothing. The room waking from its sleep with sockets still open; a dropped connection coming
back; two real machines. The cost in running time.

## The room, on Cloudflare (2026-11-25)

Joel logged wrangler in and said to deploy. The room is at
`wss://marblewood-room.barnyard-baash-signal.workers.dev`, and the site is built to use it: a
Deck on the site now reaches a Stage anywhere, OBS included.

- **The same eighteen things, tried against the deployed room** from outside a browser, giving
  the site's own address as where the page was from: all as they should be.
- **Two browsers, through Cloudflare.** A Deck in one browser and a Stage on the live site in
  another, which share nothing: the Deck found the Stage, opened a lobby (27 joined), started
  the race, and called a tailwind, which the Stage showed on its signboard.
- **The address is in the source** (`DEPLOYED` in `src/link.ts`), since it is no secret and a
  build then needs nothing set. The dev server still uses no room unless its address names one.

Two things about the account, for Joel:

- **The address has `barnyard-baash-signal` in it.** That is the account's workers.dev name,
  which every Worker on the account shares. Changing it, or giving the room a domain of its own,
  is done in Cloudflare and changes the address in `src/link.ts`.
- **wrangler's login asks for much more than this needs**: the whole account, billing included.
  A token that can only edit Workers, set as `CLOUDFLARE_API_TOKEN`, would do for deploying.

Deploying is run in a terminal Joel has logged in from: wrangler would not use that login from
a shell with nobody at it.

**Not verified:** in OBS, still nothing. The room waking from its sleep with sockets open, and a
dropped connection coming back, were not tried. The Stage in the second browser had no sound
until clicked, as any browser window has; the Deck says so. What an evening of this costs in
running time was not worked out, as above. The rooms made by the checks are still there, a key's
hash each, and nothing removes a room.

## In OBS (2026-11-25)

Joel put the Stage in an OBS browser source, hosted from the Deck through the room, and reports
that it works. That is the first time the Stage has been in OBS at all.

**What that does and does not settle.** The gate's item is "smooth in OBS on the creator's PC".
This was Joel's report of his own try, in one sentence: which machine, how many frames a second
the Deck showed, whether there were late ticks, whether the sound came through, and whether OBS
was recording or streaming at the time were not said and are not recorded here. So: it runs in
OBS and a Deck elsewhere can run it. How smooth, and on the creator's PC, is still open.

## The lobby is in the room (2026-11-25)

The lobby lived in the Stage's page, and the room passed messages across unread. Twitch sends
chat to a server, not to a page, so the lobby has to be where a server can reach it.

**The channel** (`src/core/channel.ts`) is the lobby and the round of lobby, race and result,
taken out of the Stage's page and made one thing. It is told three things, what was said in
chat, what a Deck asked for and what a Stage reports about its race, and it answers with what
the Stage is to do: show this lobby, run these marbles, point that one out. It has no clock, no
socket and no page of its own, so the same code runs in two places:

- **in the room on Cloudflare** (`edge/src/room.ts`), when the site has a room server and the
  Stage has a room in its address;
- **in the Stage's own page**, when there is no server: the front page's "chat lobby", and the
  dev server.

The Stage's session decides nothing about a lobby any more. It sends the chat it hears and how
its race is going, and does what it is told.

**What the room does with it.** The channel is written to the room's storage whenever it
changes, and read back when the room wakes. The room's own alarm closes a lobby when its clock
runs out. A Deck is shown how things stand whether or not a Stage is there.

**Three things that are new because of where it now is:**

- **A lobby outlives the Stage.** Changing course reloads the Stage; the lobby, its clock and
  everybody in it are still there when it comes back. Before, everybody had to join again.
- **A Stage that comes back in the middle of a race is given the same race again**, with the
  same marbles, as `docs/design.md` has it for a Stage that dies.
- **A lobby outlives the room going to sleep or being redeployed.**

**The chat is still the stand-in**, and it is the Stage that sends it, a few times a second.
That is the one part that is not where it will be: a real chat will come to the room from
Twitch and not through any page.

**Tried.**

- **The channel alone, in Node, 36 things**: joining before any lobby, a batch of chat, the
  clock being set again, taking a viewer out before and during a race, a look asked for
  mid-race, a Stage coming back, a report about some other race, the result by name, going
  round by itself, stopping, an empty lobby, a Stage that can draw only two, being written down
  and read back, and three whole rounds with the stand-in chat (176, 171 and 176 of 180
  joined).
- **The room run here, 33 things**, from outside a browser: the keys and the lease as before,
  and now the lobby opened by a Deck and given to the Stage, chat joining three in order, one
  taken out and unable to return, the race started with its roster, `!me`, an event, the Deck
  shown the race and the result, the room's own clock closing a two-second lobby, and a lobby
  of two found as it was left after the room was stopped and started again.
- **The deployed room, the same 33**, all as they should be. For the restart, the room was
  deployed again with a lobby open in it: the host was still its host, and the lobby, its clock
  and the look one viewer had asked for were as they were left.
- **In the browser, with no server**: the chat lobby going round twice by itself, with a viewer
  typed in and placed; and a Deck running a Stage in another tab, through a lobby, a viewer
  taken out, a race, an event, a marble pointed out, the result and Stop.
- **In the browser, through the room run here**: the same, and the two new things: a course
  changed with 33 in the lobby, which went on to 67 on the new course with the same clock; and
  a Stage reloaded six seconds into a race of 67, which ran the race again.
- **Through Cloudflare, two browsers**: a Deck in one and a Stage on the live site in another.
  The Deck found it, a lobby of 29 filled, the race ran, low gravity was called and shown on
  the Stage, and a marble was pointed out.

Written down, a channel with 176 in its lobby is about 77,000 characters. It is stored as text
in pieces of 90,000: Cloudflare's documentation gives 128 KiB as the most one value may be on
one kind of object, and did not say, where it was read, what it is on this kind.

**Not verified:** in OBS, since the lobby moved. A full lobby of 300 through the room. The room
actually going to sleep and waking on its own, as against being redeployed. A dropped connection
coming back in the middle of a lobby. Two Stages fighting over a room for longer than one
exchange. What it costs: a lobby with chat arriving writes the channel down up to four times a
second, each a few rows, against a free allowance of 100,000 rows a day, and that sum was not
done for a long evening.

## The room's way in for Twitch chat, tried with mock events (2026-11-25)

There is no Twitch application yet, so nothing here has talked to Twitch. What is built is the
half that does not need one: the address Twitch would send a channel's chat to, tried with
messages made here and signed as Twitch signs them.

**How Twitch sends chat** (its EventSub, read in its documentation today): a POST to an address
of ours for each chat message, with a message id, a timestamp and a signature, the signature
being an HMAC-SHA256, under a secret we gave it, of the id, the timestamp and the body. Before
it sends anything it checks the address is ours by sending a challenge to be sent back as it
came. It can also say it will send no more.

**What the room does** (`/twitch/ROOM` in `edge/src/room.ts`):

- **Not signed with the secret, or more than ten minutes old: refused.** The comparison is
  WebCrypto's own. With no secret set at all, the address answers that Twitch is not set up,
  which is how it stands on Cloudflare now.
- **A message that does not begin with `!` is dropped at the door.** It is read no further than
  that, kept nowhere, and no room is woken for it. Most of a chat is not commands, and each
  message from Twitch is a whole request, so this is also most of what it would cost.
- **The first time Twitch checks the address, the room is joined to that channel**, and takes
  chat from no other. From then on it does not take the stand-in's either: the Stage is told to
  keep its stand-in quiet and hides its chat box, and the Deck says "Chat: Twitch".
- **Whoever joined from the old chat is let go when the chat changes hands.** This was found by
  running it: three stand-in viewers who had asked to play before the room was joined to the
  mock channel turned up in the first lobby of mock Twitch viewers.
- **A command becomes a line of chat for the channel** (`src/core/channel.ts`): the login, the
  display name, the text. A display name with nothing in it we show falls back to the login.
- The same message sent twice is acted on once, for the last 500 a room has had.
- In a chat shared between channels, what was said in the other channel is not taken.
- Told it will send no more, the room goes back to its stand-in.

**`npm run twitch:mock`** (`tools/twitch-mock.ts`) is the stand-in for Twitch: `join`, `say`,
`crowd N` and `leave`, each sent as Twitch would send it. Against a room run here with
`npm run room -- --var TWITCH_EVENTSUB_SECRET:SECRET`.

**Tried against the room run here**, from outside a browser, 30 things, all as they should be:
no secret set; four ways of being wrongly signed or stale; chat before the room is joined; the
challenge; a challenge for a second channel; a command joining in the look asked for; chatter
going nowhere; a display name in Japanese; another channel's chat and a shared chat's other
half; the stand-in ignored; a race of the two who joined; `!me` sent twice pointing once; a
Stage arriving later; and Twitch leaving. The 33 from before still hold.

**And in the browser**, a Deck and a Stage through the room run here, with the mock tool as
Twitch: stand-in viewers queued, the room was joined, the lobby opened empty, twelve mock
viewers joined and were raced under their names, one said `!me` and was ringed, and when Twitch
left the Stage's chat box came back.

**What is left for real Twitch chat**, none of it built, because none of it can be tried
without an application:

1. A Twitch developer application (Joel's account).
2. Its client secret and the signing secret put on the room with `npx wrangler secret put`, by
   Joel: they are not typed here and not kept in this repository.
3. Consent: the account that reads the chat grants `user:read:chat` and `user:bot`, and the
   channel grants `channel:bot` or has that account as a moderator. For a first try both can be
   Joel's own account on his own channel.
4. Asking Twitch to send that channel's chat to `/twitch/ROOM`, and to stop when the lobby is
   not live.

**Not deployed.** The room on Cloudflare and the site are as they were before this section.

**Not verified:** against Twitch, anything. The shape of the mock messages is from Twitch's
documentation and has not been compared with a real one. The ten-minute rule and the advice to
drop repeats are as remembered from that documentation; the pages read today showed the
signature, the challenge and the leaving message, not those two. A room that sleeps forgets
which messages it has had. How many requests a busy chat's commands come to was not counted.

## The Twitch application is registered (2026-11-25)

Joel asked for it to be submitted. It was done in his own Chrome, signed in as him, with each
value put to him before Create was clicked.

| | |
|---|---|
| Name | Marblewood |
| Client ID | `t563l6ejxm5tj1ifibd0v4td3eg5gk` (public: Twitch says a client id may be in a page's source) |
| OAuth redirect URL | `https://marblewood-room.barnyard-baash-signal.workers.dev/twitch/callback` |
| Category | Game Integration |
| Client type | Confidential |

- **No client secret has been made.** That is the New Secret button on the application's page,
  and it is Joel's to press when the room is ready for it: the secret is shown once, and goes
  straight onto the room with `npx wrangler secret put`.
- **The redirect URL is an address the room does not answer yet.** It is where Twitch will send
  a streamer back after they agree to let Marblewood read their chat. It can be changed on the
  application's page, and has to be if the room's address changes.
- The account already had one application, `GameDevOS`, which was not touched.

**What is left for real Twitch chat**, now that there is an application to try it against:

1. Two secrets on the room, put there by Joel: the application's client secret, and a signing
   secret of our own choosing for what Twitch sends.
2. The consent step, at the redirect URL: the account that reads the chat grants
   `user:read:chat` and `user:bot`, the channel grants `channel:bot`.
3. Asking Twitch to send that channel's chat to `/twitch/ROOM`, and to stop.
4. Deploying the room and the site with the receiver in them, which has not been done.

**Not verified:** that the application works for anything. Nothing has asked Twitch for a token
with it.

## Joining a room to a Twitch channel: the consent step and the subscription (2026-11-25)

The two pieces that were left, written against Twitch's documentation as read today and tried
against a stand-in for Twitch's own servers. **Nothing here has been run against Twitch, and
none of it is deployed.**

**What happens**, when the host presses Connect Twitch chat on the Deck:

1. The room gives the Deck an address on Twitch, with the room's code and a word of the room's
   own in it. The word is good once and for ten minutes.
2. The channel's owner agrees there to three things, which are what Twitch asks of an
   application that has a channel's chat sent to a server: `user:read:chat` and `user:bot` (read
   the chat as them) and `channel:bot` (in their channel). Twitch asks every time.
3. Twitch sends them back to `/twitch/callback` with the word and a code. The room trades the
   code for a token, asks Twitch once whose it is, and checks all three things were agreed to.
4. The room asks Twitch, as the application, to send that channel's chat to `/twitch/ROOM`.
   Twitch checks that address with a challenge, and the room's answering it is what joins the
   room to the channel: the Deck then says whose chat it is.
5. Disconnect asks Twitch to stop, and the room is back to its stand-in.

- **The owner's token is not kept.** It is used for the one question, who are you, and dropped.
  What is kept is their Twitch id and login. What Twitch remembers is that they agreed.
- **A word that is not ours does nothing**, and does not spend the word the host is waiting on.
  A word that is ours is spent whatever comes of it.
- **A channel is connected to one room.** Twitch allows one such subscription for a channel, so
  connecting it to a second room moves it there.
- With no Twitch secrets on the room, the Deck is told Twitch is not set up.

**Tried against a stand-in for Twitch**, a small server run here that answers the four calls the
room makes and checks the address with a signed challenge as Twitch does: 30 things, all as they
should be. The address the Deck is given, piece by piece; a word that is not ours, a refusal on
Twitch, a spent word, a code Twitch rejects, and agreeing to too little, each turned away with a
page saying why and nothing asked of Twitch; agreeing, the subscription asked for with the right
channel, address and secret, the challenge answered, the Deck shown whose chat it is; the
owner's token used exactly once; a viewer's `!play` delivered and in the lobby; the same channel
moved to a second room; and disconnecting, with Twitch asked to stop. The 63 from before still
hold.

**In the browser**: the Deck's Chat line and button; pressing Connect gave the address on the
stand-in (as a link, since the pane this was tried in stops a tab opened by anything but a
person's own click); the owner's return was played from the command line; the Deck said "Chat
is from Twitch: mock_streamer"; Disconnect put it back.

**To try it for real**, in this order. The first two are Joel's, since they are his secrets:

1. On the application's page on Twitch, press New Secret. Then, in a terminal he is logged in
   from: `npx wrangler secret put TWITCH_CLIENT_SECRET --config edge/wrangler.jsonc`, and paste it
   when asked.
2. `npx wrangler secret put TWITCH_EVENTSUB_SECRET --config edge/wrangler.jsonc`, and paste any
   string of 10 to 100 letters and digits nobody could guess. It is ours to make up.
3. Deploy the room and the site.
4. On the live Deck: Connect Twitch chat, agree on Twitch as the channel's owner, open a lobby,
   and say `!play` in the channel's chat.

**Not verified:** against Twitch, anything. In particular:

- **Whether Twitch goes on sending once we hold no token of the owner's.** Its documentation
  says the subscription needs the owner to have granted those things, and that it is revoked
  when they take the grant back. It does not say, where it was read, that we must keep a token.
- **What Twitch's "already exists" answer looks like.** Its documentation says the answer
  carries the id of the subscription there already; the stand-in puts it at the top, as a guess.
  If Twitch puts it elsewhere, moving a channel to a second room will fail with a message.
- A room the channel was moved away from is not told, and goes on saying it has Twitch chat.
- Nothing stops asking Twitch while a lobby is not live, as `docs/design.md` wants: once
  connected, Twitch sends every message that channel's chat has, all the time. Commands are a
  small part of a chat, and the rest is dropped at the door without waking a room, but each
  message is still a request to the Worker, and how many of those the free plan allows a day
  was not looked up.
- A tab opened by the Connect button was not seen to open: only the fallback link was.

## Twitch chat only while there is a use for it (2026-11-25)

Two things the section before this one listed as not done. **Tried against the same stand-in for
Twitch's servers. Nothing here has been run against Twitch, and none of it is deployed.**

**Joined and hearing are now two things.** Joined is that the channel's owner agreed: the room
keeps their Twitch id and login, and takes no chat from the stand-in. Hearing is that Twitch is
sending. The room asks Twitch for the chat when a lobby opens, and asks it to stop when the room
has neither a lobby nor a race. So agreeing asks Twitch for nothing by itself; with a lobby
opening by itself after each race the chat is heard from one race to the next; and when the host
stops, or a result has stood with nothing to follow it, Twitch stops. The Deck says which: "Twitch
is sending it now", or "Twitch is asked for it while a lobby or a race is on". Those words are
working labels, `TODO(joel)`.

`docs/design.md` says "only while a lobby is live". This keeps the chat through the race as well,
because `!me` is said during a race and `!play` then joins the next one.

**A room a channel is taken from is told.** For each channel there is one small object on the
room server that remembers which room has it. Agreeing from a second room tells the first, which
asks Twitch to stop and goes back to its stand-in, and its Deck and Stage are told.

**When Twitch stops by itself.** Twitch says why. If the owner took back what they agreed to, or
their account is gone, the room has no channel. For any other reason (Twitch names, for one, too
many deliveries failing) the room stays joined and asks again when the chat is next wanted, which
is at once if a lobby is open.

**A challenge alone no longer joins a room** on a room server that has the application's secret.
That was how the mock joined one, and it still is where the server has only the signing secret,
which is how `npm run twitch:mock` is run. It closes one hole: a chat asked for and let go of
before Twitch had checked the address would have left the room joined to a channel it was not
hearing.

**Tried against the stand-in: 47 things, all as they should be**, with the 2, 30 and 33 from
before and the channel's own 36. New among them: agreeing with nothing on asks Twitch for
nothing; a lobby opening asks, the address is checked, and a viewer's `!play` is in the lobby;
setting the lobby's clock again does not ask twice; the race goes on being heard; stopping asks
Twitch to stop, with the room still joined and the Stage told nothing; a lobby opening again asks
again; Twitch giving up on the address is followed by asking again; the second room's agreeing
tells the first room's Deck and Stage; the second room hears only once it has a lobby; the first
room, agreed to again with its lobby still open, hears at once; the owner taking back what they
agreed to leaves the room with no channel, and a lobby after that asks Twitch for nothing.

**In the browser**: a Deck and a Stage on the room run here. After the owner's return was played
from the command line the Deck said "Chat is from Twitch: mock_streamer. Twitch is asked for it
while a lobby or a race is on."; Open the lobby changed it to "Twitch is sending it now."; Stop
changed it back, and the stand-in had been asked to stop. The link to Twitch and the line asking
the owner to agree had stayed on the Deck after they agreed; they are now put away.

**Not verified:**

- Against Twitch, anything, as before: whether it goes on sending with no token of the owner's
  held, and the shape of its "already exists" answer.
- **How long Twitch takes to start.** A lobby opens, the room asks, and Twitch checks the address
  before it sends anything. What is said in chat in that time is not heard. The stand-in takes
  150 ms; Twitch's time is not known, and a `!play` in the first moments of a lobby may be lost.
  If it is long, the answer is to ask a little before a lobby opens, or to keep hearing for a
  while after a result.
- **Whether Twitch minds being asked and told to stop once a round.** Each is two calls (a token
  for the application, then the asking). No limit on how often was looked up.
- What Twitch does with a chat said between being told to stop and stopping. The room takes it as
  it takes any chat with no lobby open.
- The reasons Twitch gives for stopping, beyond the two the room treats as the owner's doing,
  were taken from its documentation as read on the 25th and not seen.
- The object that remembers which room has a channel is one more Durable Object per channel,
  woken when a channel is joined or left. What that costs was not measured.
- A tab opened by the Connect button was still not seen to open: only the fallback link was.

## The Twitch work is deployed, with no secrets on the room yet (2026-11-25)

On Joel's word, the room (version `35f380e8`) and the site (`index-LyyA5zfn.js`) were deployed
together from commit `b5d2817`: the Twitch receiver, the consent step, and chat asked for only
while there is a lobby or a race. `wrangler secret list` showed no secrets on the room before the
deploy, so on the live room Twitch is switched off: the live Deck, asked to connect, says "Twitch
is not set up on this room server yet." Setting a secret takes effect by itself, with no deploy.

Checked on the live room and site: the 33 things about the lobby and the keys, all as they should
be; the Twitch address answering that Twitch is not set up; the Deck's Chat line and its answer,
in Chrome.

**Left, and Joel's:** `TWITCH_EVENTSUB_SECRET` and `TWITCH_CLIENT_SECRET`, as set out two
sections up. **Not verified:** anything against Twitch; OBS since the lobby moved into the room.

## The room's Twitch secrets are set (2026-11-25)

Joel set `TWITCH_EVENTSUB_SECRET` and `TWITCH_CLIENT_SECRET` on the room; `wrangler secret list`
names both. The live room now offers Twitch: a Deck asking to connect is given an address on
`id.twitch.tv` with the application's client id, the room's own `/twitch/callback` to come back
to, and the three scopes; and the address Twitch will post to answers something unsigned with
"Not from Twitch" where before it said Twitch was not set up.

A third secret is on the room under a name that is not one of ours. It does nothing; it is Joel's
to remove, and whether to make a new client secret because of it is his call.

**Not verified:** that the client secret is the right one, which only agreeing on Twitch shows;
and everything after that, which is the first run against Twitch itself and is Joel's to do as
the channel's owner: Connect Twitch chat on the live Deck, agree, open a lobby, say `!play`.

## Connected to Twitch for real (2026-11-25)

**Joel connected a Twitch channel from the live Deck, and reports that it worked.** This is the
first thing here run against Twitch itself. For the room to say a channel is connected, Twitch
has to have taken the code, said who agreed and that all three things were agreed to, and let
the application in with its own secret. So the client secret on the room is the right one, and
the consent step works against Twitch as it did against the stand-in.

**Not known from that**, and not seen by anyone but Joel: whether a lobby then got the channel's
chat (the Deck saying "Twitch is sending it now"), and whether a `!play` said in the channel put
a viewer in it. Those are what the gate asks, and its row is not changed until he says. Also
still open: how long Twitch takes to start sending after a lobby opens; whether it goes on
sending with no token of the owner's held; stopping and asking again from one round to the next.

The stray third secret is still on the room.

## A `!play` said on Twitch did not arrive (2026-11-25)

**Joel reports that a `!play` typed in the channel's chat put nobody in the lobby. The cause is
not found.** Nothing of his attempt could be seen from here: the room kept no log, and the Deck
he hosted from is not in a browser this session can read.

**Ruled out, by reading and by trying:** both secrets are on the room; Twitch's timestamps, which
carry nine decimal places, are read as times; the longest message taken is a hundred thousand
characters, far more than a chat message; the live room gives a Deck the right address on Twitch.

**Not ruled out:** that Twitch said no when asked for the chat, which the room swallowed without
a word; that Twitch asked and its check of the address failed; that a real chat message is not
shaped as the mocks are; and the plain ones, that there was no Stage on the room and so no lobby,
or that the chat typed in was not the channel that agreed.

**So that the next try says which**, not deployed: the room keeps what Twitch says when it
refuses (its status and message) and the Deck shows it, and the Deck tells "asked and not sending
yet" from "not asked". 50 things against the stand-in, all as they should be, with a refusal
among them. And the live room's log is being watched (`npx wrangler tail --config
edge/wrangler.jsonc`), where everything Twitch posts to the room shows as a line.

## The Deck's why-line is deployed (2026-11-25)

On Joel's word: the room (version `76616f91`) and the site (`index-DyiJ15C9.js`), from commit
`8a3b030`. The 33 things about the lobby and the keys hold on the live room, and it still hands a
Deck the right address on Twitch. The room's log went on being watched across the deploy.
**Not verified:** the why-line itself on the live Deck, which shows only when Twitch says no.

## The stream screen has a UI of its own (2026-11-26)

**What a viewer sees through OBS was a few brown boxes in the system's type. It is now a set of
pieces made to be read small, in wood where the bought pack is on the machine.** The research
behind it is `docs/ui-research.md`.

New on the Stage: a tower of the first ten (place, the marble's own swatch, name, how far behind
in marble widths or its time once home, and a visitor's own marble under a rule), a strip with the
course, how many are racing and home and the clock, and a title card as a race begins. Names over
marbles carry their place and go above one another where they would overlap. The split board, the
photo, the signboard, the lobby and a visitor's result are restyled and stand in five columns 5%
in from the edge. `?tower=left|off`, `?ui=SCALE`. The simulation says how the field stands four
times a second (`StandingsMessage`); the page works nothing out.

Seen, in a browser at 1630x926 and on the sheet at 1920x1080, 1280x720 and 854x480: a 300-marble
race on the wide course with events, a 60-marble sprint to its finish, a lobby and a race from the
stand-in chat, heats (the tower shows entrants), and the strip alone for endurance, the relay, the
rafts and the regatta, none with an error. The editor still races a course in its frame. A build
has no `ui.html` and carries the three wooden pieces.

**The sheet found two things laid over each other**: the photo of the finish over the foot of the
tower and over a visitor's result. The photo is 30% of the width, from 36%, and the result is in
the other corner.

**Not verified:**
- **The cost of it in frames.** The window was not in view and a browser draws a page nobody is
  looking at twice a second, so no frame rate was measured, before or after. Step times did not
  move (4.7 ms at the median for 300), but they do not see a message being posted.
- **A stream.** Nothing was seen through OBS or after an encode. The sheet's small Stages are
  drawn fresh at their size, which is kinder than a 1080 picture squeezed to 720.
- **A phone.** The tower is left out under 700 pixels wide; that was not looked at.
- **A Stage run from a Deck, and one with a real chat.** Only the stand-in chat was raced.
- **The site.** Nothing was deployed when this was written. It has been since: the next section.
- **The type through a stream.** The faces are in (`public/fonts`, SIL OFL, each with its
  licence): Fredoka for signs, Nunito for names, Inter for figures. Measured in a browser: Inter's
  and Nunito's digits are all one width, Fredoka's are not, so nothing that counts is in it.
  Fredoka for the signs is Joel's choice, over Lilita One, which was tried on the sheet and taken out.

## The stream screen's UI is on the site (2026-11-26)

On Joel's word: the site only (`index-DK0zJBAq.js`), from commit `789c9c1`. The room was not
touched; the standings are worked out in the page's worker.

**A folder git ignores does reach the site.** `vercel build` copies `public/` as it is on this
machine, and `vercel deploy --prebuilt` sends what was built, so the three wooden pieces went up.

| What | Result |
|---|---|
| `ui/wood/manifest.json`, `panel.png`, `sign.png`, `button.png` | 200, each the size of the local file; `panel.png` the same sha256 |
| The four fonts in `fonts/` | 200 as `font/woff2`, each the size of the local file; Fredoka the same sha256 |
| `ui.html`, `edit.html` | 404: the dev pages are not there |
| A 60-marble sprint on the live Stage, in Chrome at 1630x926 | `stats().ui` is `wood`, the three faces loaded, the strip, the split board and the tower of ten drawn in wood |

**Through OBS it reads well**, by Joel's word on 2026-11-26. That is his look at it and not a
measurement: which course, what size the capture was and whether it went through an encode to a
viewer were not said.

**Not verified:** the first seconds of that page's console (it was read only after the page had
loaded, and showed no error from then on); a race to its finish on the live site, a lobby there,
or a Stage run from a Deck; the frame rate; a viewer's picture at 720 or less; a phone. The wooden pieces are now served to
anyone with the address, which is the use the licence names and was read as allowing
(`docs/ui-research.md`): a reading, not legal advice.

## The crowd votes, and has a hype meter (2026-11-26)

**Events were called by a host's buttons or by a stand-in picking at random. Now chat votes
between them, and a meter that fills as viewers take part calls one of its own.** Joel's choices:
events in the race are what is voted on; the meter is filled by viewers who use a command, so
ordinary chat stays unread (rule 22); a vote opens by itself and the host can open one too.

What was built:

- **The vote and the meter are in the channel** (`src/core/vote.ts`, `channel.ts`), beside the
  lobby, where a real chat arrives. The Stage says each second which events it could run and how
  long it reckons until the first marble is home. The channel offers up to three, 5 s or more
  into a race, when that reckoning leaves room for a vote and its announcement (26 s).
- **`!vote 2`** in chat, one vote a viewer, anybody in the chat; a later vote replaces an
  earlier. **`!cheer`** does nothing but fill the meter. Both words are working ones.
- **A vote has two ends.** Its clock on the Stage runs 15 s; votes are counted for 8 s more,
  while the board reads "counting", because a viewer sees the Stage 2 to 10 s late.
- **The meter** counts each different viewer who votes, says `!me` or cheers, once a race. Full
  at half the field's number (never under 5), it calls one event when the signboard is next
  free, once a race.
- **On the Stage** (`src/ui/vote.ts`, `hype.ts`): the board over the meter along the foot. On
  the Deck: the vote as it stands, the meter, and a button to open a vote.
- **The stand-in chat votes and cheers**, leaning one way as a crowd does.

How it was checked:

| What | Result |
|---|---|
| The wide course, 300 marbles, 3 races with events, before and after `Race.canCall` was split out of `callEvent` | The same in every number but step times |
| The channel driven from a scratch script: 35 things about a vote, the meter, a host's vote, a Stage older than votes, and a channel read back mid-race | All as they should be |
| The UI sheet's vote scene at 1920x1080, 1280x720 and 854x480 | No piece over another, all inside the 5% margin, no text under 26px |
| A race from the stand-in chat (`?scenario=wide&chat=fake`, 300 chatters), twice | A vote opened about 6 s in, counted down, read "counting" for 8 s, and what it chose went up on the signboard; the meter filled, and called an event of its own after the vote's had cooled |
| The local room with the Twitch mock, a Deck and a Stage | A vote opened by itself and from the Deck's button; a changed vote moved; `vote 1` with no `!`, and `!vote 7`, did nothing; 40 votes sent at once from 40 viewers were counted 20 and 20, and the meter read 30 of 30 |

**Found on the way, and changed:**

- **The board does not fit at the top.** The design put it where the signboard is. On the sheet
  it lay over the end of the strip: a board wide enough to read is wider than the room between
  the strip and the tower. It is along the foot, over the meter.
- **The clock flickered** between "counting" and "1 s" once it had run out, each time a late
  vote was heard. The Stage now takes a clock that has run out as having run out before now.
- **At a quarter of the field the meter was full 13 s into a race**, from the votes of the first
  vote alone. It is half now. Neither number means much: the stand-in's keenness is made up.
- **A channel read back in the middle of a race had no meter**, and so no votes for the rest of
  the race. It starts an empty one.

**One vote was not counted, and it is not known why.** Through the local room, one `!vote 1`
from a viewer who had voted in an earlier vote of the same race was answered 204 and never
showed. The same sequence run twice more counted it, and so did every other mock vote, about 75
in all. The channel alone counts it in the scratch script.

**Not deployed** when this was written. It has been since: the next section.

**Not verified:**
- **A real Twitch chat.** Only the stand-in and the mock.
- **The signboard after a vote, through the room.** With the channel in the page it was seen.
  Through the room the browser pane was drawing no frames at the moment; what was seen is the
  Deck's vote button staying off for 17 s after each vote with a winner, which is an event
  announced, run and cooling.
- **A board that says nobody voted, and a level vote settled by luck**, on a Stage: both are in
  the scratch script only.
- **Every number**: 15 s, 8 s late, half the field. None is set against a real chat or a real
  stream's delay. A short course gets no vote by itself; that was reasoned, not raced.
- **The room asleep in the middle of a vote** on Cloudflare. Reading a channel back was tried in
  the scratch script, not in a room.
- **The cost of a busy vote on Cloudflare**: every counted vote is a message to the Stage and to
  each Deck. Not measured.
- **Frame rate, OBS, a phone**, as for the rest of the stream screen. The board and the meter
  were seen in the browser pane at 1024x768 and on the sheet.

## Votes and the hype meter are deployed, and the live room found a fault (2026-11-26)

On Joel's word: the room (version `79b31062`) and the site (`index-BNRageDt.js`), from commit
`b832ddf`.

**A race on the live site through the live room**, from a Deck and a Stage in Chrome, a new room,
156 marbles from the stand-in chat: the board and the meter came up in wood over the race; a
vote opened 14 s in, counted to 18 against 49 with late votes still landing while it read
"counting", and closed; the meter filled to 78 of 78. No error in the Stage's console from when
it was first read.

**The fault: the meter's event was called over the vote's winner, and lost.** The moment the
vote closed and its winner was called, the Deck read that the meter had called its event too.
The channel had taken the Stage's next report, made before the Stage had heard the winner
called, as saying something could still be called. The Stage refuses a second event while one
is up, so the meter was spent on nothing. The same out-of-date report could open a vote over an
event. With the channel in the page, and on the local room, the report is not that late, and
neither showed it.

**Fixed, and the fix is not deployed.** After it has an event called, the channel takes nothing
as callable for `eventHeardSeconds` (3 s). Checked in a scratch script, ten things: a report
made before the Stage heard calls nothing and opens nothing; the meter calls its event once the
first has cooled; a host's own call is covered too. The live room still has the fault until it
is deployed again.

**Also seen:** the vote opened 14 s into the live race, where it opened about 6 s in on the dev
server. The Stage's reckoning of how long until the first marble is home goes by the leader's
pace so far, which is fast off the start pad and slow at the first gate, so early in a race it
says too little. A vote opens later than it could; none opens too late.

**Not verified:** a real Twitch chat on the live room; the signboard after the live vote (not
looked at in time); the fix on the live room; frame rate, OBS, a phone. The room `votelive1126`
made for this is still on Cloudflare, idle, with eleven made-up viewers waiting in it.

## The fix is deployed, and held on the live room (2026-11-26)

On Joel's word: the room (version `b4befcc8`) and the site (`index-Bk_lU2NO.js`), from commit
`5eecb2a`.

The same race again on the live site through the live room, 170 marbles from the stand-in chat:

| When, in the race | What the Deck and the Stage showed |
|---|---|
| 6 s | A vote opened: lowGravity against tailwind |
| 21 s | The clock out, late votes still counted: 33 against 36, the meter at 80 of 85 |
| 29 s | The vote closed. The meter, full at 85 of 85, had **not** called its event |
| 47 s | The meter called its event, 18 s after the vote closed: the winner's event announced, run and cooled |
| 49 s, 56 s | The Stage's signboard read `TAILWIND ...` and then `TAILWIND`: the meter's event, happening |

No error in the Stage's console from when it was first read.

**Not verified:** a real Twitch chat; the signboard for the vote's own winner on the live Stage
(the first look at it was at 43 s, after that event had ended; the meter's was seen); frame rate,
OBS, a phone. The room `votelive1126` is still on Cloudflare, idle.

## Cards from chat (2026-11-26)

**Only bots held cards. Now every racer in a race from chat holds one Boost and one Hop, and
plays them with `!boost` and `!hop`.** Joel's choices: those two only, since the other four did
nothing for whoever played them and the Shield hurt the race (step C); the card shown on the
marble's name; no hand of cards anywhere yet.

What was built:

- **The race keeps the hand.** Every marble is dealt the two cards as a chat race begins, and
  the race says which each has armed (`Race.armedBits`). The channel passes a play to the Stage
  once for each card of each marble, counts it for the hype meter, and keeps no ledger.
- **A played card points its marble out**, as `!me` does, with the card on its name until it
  fires at the next marker, and for 12 s at most. A leader's name shows a card it has armed.
- **The leaders keep their names.** Nothing capped how many pointed-out marbles took a name, so
  enough `!me` would have left the leaders none. No more than eight do now, the newest.
- **The title card says the two commands** as a race begins. **The stand-in chat plays its
  cards**, at no moment in particular.

How it was checked:

| What | Result |
|---|---|
| The wide course, 300 marbles, 3 races with the bots' six cards, before and after | The same in every number but step times |
| A real race driven from a scratch script: cards armed for two marbles | Each fired at the next marker its marble rolled over; a card played twice, and one not held, were refused; nobody else had anything armed |
| The channel from a scratch script, ten things | A racer's card is passed on once; a second time, in the lobby, after the race, from somebody not racing or taken out, it is nothing |
| The sheet's race scene | The card is a painted tab on the end of the name, in the name's own 24px |
| A race from the stand-in chat, 105 marbles | Names carried `BOOST` and `HOP`, eight pointed out and the three leaders beside them, one leader with a card of its own; no error in the console |
| The local room with the Twitch mock | `!hop` from a mock racer showed on that marble's name on the Stage; `!boost` twice, one from somebody not racing, and `!shield` moved the meter by two viewers and no more |

**Does the course still pass with everyone holding only these two?** Wide course, five races of
300, bots playing both cards at random markers (`--cards --deal boost,hop`):

| Measure | Bound | No cards (step C) | Six cards (step C) | Boost and Hop |
|---|---|---|---|---|
| Everyone finishes | 100% | 20 of 20 | 20 of 20 | 5 of 5 |
| First finisher | | 58.5 to 63.3 s | 55.5 to 63.1 s | 56.6 to 61.1 s |
| 90% home after the first | under 35 s | 28 s | 31 s | 25.6 to 29.3 s |
| Resets | under 5% | mean 2.6% | mean 5.0% | 1.3 to 3.3%, mean 2.3% |
| Fell off the course | | 0 to 4 | 1 to 10 | 4 to 10 |
| Marbles taking a skip | 3 to 15% | 3 to 7% | 5 to 19% | 6 to 9.3% |
| Start order vs finish order | under 0.4 | 0.20 to 0.32 | 0.20 to 0.35 | 0.23 to 0.28 |
| Quarter-way order vs finish order | under 0.5 | 0.51 to 0.67 | 0.46 to 0.59 | 0.55 to 0.66 |

It passes what the course passed without cards, with fewer resets than the six cards gave.
**Two things to know:** more marbles fall off than with no cards (4 to 10 against 0 to 4), and
the quarter-way number is where it was with no cards. The little mixing the six cards gave is
not there with these two. Five races is few.

**Not deployed** when this was written. It has been since: the next section.

**Not verified:**
- **A person playing a card well.** The bots and the stand-in play at random. A viewer who saves
  a Boost for the last marker is not measured, and that is where a card could prove too strong.
  No hand was built for a visitor to try it with, by Joel's choice.
- **A real Twitch chat.**
- **How busy the screen is with a real chat.** The stand-in played about six cards a second, and
  eight names with cards beside three leaders is a lot to read. How keen real viewers are is not
  known.
- **A `!boost` seen firing on the Stage.** Its name was pointed out and then let go, which is
  what firing does; the shell that flashes was not caught in a picture. That an armed card fires
  was seen in the scratch race.
- **The step time of the five races.** The machine was running a browser at the same time; one
  race's 99th percentile read 10 ms against a bound of 8.3, the other four 6.3 to 6.5.
- **Frame rate, OBS, a phone.**

## Cards from chat are deployed (2026-11-26)

On Joel's word: the room (version `54dac0b3`) and the site (`index-CjPEl5Oa.js`), from commit
`435ff1e`.

A race on the live site through the live room, 162 marbles from the stand-in chat, looked at 14 s
and 26 s in: names on the Stage carried `BOOST` and `HOP`, six to eight pointed out at a time; a
leader's own name carried a card it had armed; a vote ran at the same time, and the meter was
full. No error in the Stage's console from when it was first read.

**A leader can still lose its name in a pack.** At 26 s the second and third marbles had none.
The cap leaves them room, but names are placed most wanted first, pointed-out marbles before
leaders, and a name that would lie over three others is left out. With the first ten level, the
leaders' names lay under the pointed-out ones. Their names are still on the tower. Putting the
leaders first would keep them, at the cost of a viewer's own pointed-out name: not changed.

**Not verified:** a real Twitch chat; a card seen firing on the live Stage; a person playing a
card; frame rate, OBS, a phone. The room `votelive1126` is still on Cloudflare, idle.

## The leaders' names come first (2026-11-26)

Joel's choice, after the live race above: a leader's name is placed before the names of marbles
pointed out, and among those the newest is placed first. A visitor's own is still first of all.

Seen in a race from the stand-in chat on the dev server, 167 marbles, at 11 s, 18 s and 26 s: the
first three all had their names each time, the last with the front of the field level and a
pointed-out name stacked under them. No error in the console.

**Deployed** on Joel's word: the site only (`index-B-88Qmfd.js`), from commit `d405135`. A race
on the live site from the stand-in chat, 181 marbles, with the channel in the page: at 17 s and
at 30 s the first three had their names, the second time in a pack with pointed-out names beside
them. At 30 s the signboard read `TAILWIND ...`, what the vote had just chosen. No error in the
console from when it was first read.
**Not verified:** a pointed-out viewer now loses their name where it would lie over three
others, leaders among them; how often that happens with a real chat is not known.

## What one marble's race is like, on every course (2026-11-26)

Joel put game play, the look, physics and the UI first, and game play first of those. Before
changing anything, every marble course was measured for what a viewer with one marble in it gets.
`npm run race` asks whether a course races; this asks a different thing, with a new tool,
`npm run story` (`tools/story-report.ts`).

Five races of 300 on each course, the report's seeds, no cards and no events. "At half" is the
moment the leader is halfway round, and so on. Order is how close the whole field's order then is
to the finish (1: nothing changes from there). Places moved is how far a marble's place then is
from where it finishes, on average, of 300. Back half to front quarter is the share of the back
half at halfway that finish in the front quarter: luck alone would give 25%.

| Course | First home, s | 90% home after, s | Order at half | at three quarters | at nine tenths | Places moved after half | after three quarters | after nine tenths | Back half to front quarter | Winner was, at three quarters | at nine tenths | Third behind, s | Resets |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| sprint | 14 | 35 | 0.55 | 0.73 | 0.78 | 64 | 44 | 39 | 8% | 1 | 1 | 1.5 | 1 |
| machines | 35 | 25 | 0.93 | 0.93 | 0.95 | 26 | 24 | 22 | 0% | 10 | 1 | 1.0 | 1 |
| batches | 40 | 28 | 0.73 | 0.91 | 0.96 | 48 | 29 | 19 | 2% | 12 | 1 | 1.2 | 1 |
| climb | 63 | 30 | 0.88 | 0.95 | 0.97 | 33 | 21 | 17 | 2% | 4 | 1 | 1.9 | 4 |
| stunt | 35 | 31 | 0.84 | 0.94 | 0.98 | 34 | 21 | 14 | 0% | 16 | 1 | 0.9 | 4 |
| wide | 61 | 29 | 0.88 | 0.93 | 0.98 | 32 | 23 | 14 | 3% | 14 | 2 | 1.2 | 3 |
| river | 57 | 35 | 0.92 | 0.95 | 0.96 | 27 | 20 | 18 | 1% | 7 | 2 | 2.1 | 8 |
| slides | 66 | 22 | 0.64 | 0.78 | 0.95 | 56 | 40 | 19 | 12% | 9 | 6 | 0.7 | 2 |
| water | 66 | 35 | 0.92 | 0.96 | 0.98 | 26 | 18 | 13 | 1% | 16 | 4 | 0.9 | 1 |
| stunt-lanes | 54 | 46 | 0.87 | 0.91 | 0.93 | 34 | 29 | 26 | 1% | 8 | 4 | 3.6 | 4 |
| timber | 91 | 24 | 0.71 | 0.96 | 0.96 | 47 | 21 | 20 | 8% | 4 | 5 | 0.6 | 6 |
| grand | 90 | 29 | 0.76 | 0.85 | 0.95 | 44 | 35 | 21 | 2% | 16 | 15 | 1.5 | 7 |
| torrent | 88 | 14 | 0.68 | 0.81 | 0.81 | 51 | 42 | 43 | 7% | 43 | 43 | 0.5 | 2 |
| machines + tailwind | 34 | 22 | 0.80 | 0.80 | 0.86 | 41 | 41 | 35 | 3% | 4 | 1 | 1.9 | 2 |
| climb + tailwind | 63 | 19 | 0.59 | 0.85 | 0.85 | 61 | 36 | 36 | 15% | 7 | 2 | 0.8 | 7 |
| stunt + tailwind | 34 | 23 | 0.81 | 0.91 | 0.97 | 38 | 26 | 18 | 0% | 13 | 1 | 1.2 | 6 |
| wide + tailwind | 60 | 18 | 0.55 | 0.78 | 0.82 | 63 | 42 | 39 | 13% | 11 | 1 | 1.2 | 3 |
| stunt-lanes + tailwind | 56 | 34 | 0.79 | 0.83 | 0.87 | 42 | 38 | 34 | 2% | 5 | 2 | 1.9 | 9 |
| grand + tailwind | 86 | 22 | 0.63 | 0.72 | 0.86 | 54 | 45 | 33 | 8% | 35 | 35 | 1.6 | 12 |

**For the win, most courses stay open late.** The finale's short hold and pegs do what step A
built them for: the winner comes from about 15th on `grand` and 43rd on `torrent` with a tenth of
the course to go. On `machines`, `batches`, `climb` and `stunt` the leader at nine tenths wins.

**For everybody else, the order freezes.** With the leader halfway, the field's order is 0.84 to
0.93 settled on the six older courses and 0.64 to 0.76 on the five newer. A marble in the back
half then reaches the front quarter 0 to 3 times in a hundred on eight of the twelve. After the
three-quarter mark a marble moves about 20 places of 300. Piece by piece (`npm run race`): on
`stunt` the order is 0.98 settled after the first sweeper, 15% of the way in, and the jump, the
loop and the corkscrew keep 1.00 of it; on `grand` nothing changes from 46% to 92% of the way.
The third quarter of a race has 0 to 5 lead changes on every course.

**Why**, from the earlier sections: a field strung out is a queue, and every piece that mixes
needs a pack. Nothing in the kit mixes marbles that arrive one after another.

### Tried: fast and slow lanes

A copy of `stunt` with three sets of lanes, each a speed strip down one side of the floor and
felt down the other (`docs/spikes/trials/stunt-lanes.json`; it is not in `courses/`, which would
put it on the front page).

1. **Lanes alone sorted nothing.** After a banked turn, a loop or a corkscrew every marble runs
   down the same side of the floor: of 300, 273 came off the sweeper on one side, and all three
   sets happened to have their felt there. 769 passes over felt, 35 over a strip.
2. **A peg field ahead of each set spreads the field across the floor** about evenly: four rows,
   419 passes over a strip and 384 over felt. Through one set of lanes a marble takes 0.9 s in
   the fast lane and 4.4 s in the slow one. (Spinners and pendulums in place of the pegs were
   faster and split the field lopsidedly; two rows of pegs, in between. One race each.)
3. **Pegs where the floor is still widening made pockets** (the builder said so: gaps 0.95
   marbles wide) and a queue behind the corkscrew threw marbles off it: 29 to 49 resets a race.
   With the widening moved ahead of the pegs and felt after the corkscrew, 1 to 10.

What it does, in the table above: after nine tenths a marble moves 26 places where it moved 14,
and after three quarters 29 for 21. **And what it does not:** from halfway nothing changed (34
places both ways), no back-half marble gets anywhere (1%), the finish is spread out (third is
3.6 s back, from 0.9), the first marble home takes 54 s for 35, and nine in ten are home 46 s
after it for 31. Each peg field throttles the field as the first one does.

**The reason is arithmetic.** The field is strung out over 30 to 45 seconds and a lane costs one
marble 4. That moves it about a dozen places. A marble at the back is 20 seconds from the front.

### Tried: closing the field up, with the tailwind there already is

The tailwind is a crowd event: for six seconds the back half of the field is brought up to a
speed of 6. Called by the stand-in whenever the signboard is free (`--events tailwind`), about a
third of the time:

| | wide | wide, tailwind | climb | climb, tailwind | grand | grand, tailwind |
|---|---|---|---|---|---|---|
| Order at half | 0.88 | 0.55 | 0.88 | 0.59 | 0.76 | 0.63 |
| Order at three quarters | 0.93 | 0.78 | 0.95 | 0.85 | 0.85 | 0.72 |
| Places moved after three quarters | 23 | 42 | 21 | 36 | 35 | 45 |
| Back half to front quarter | 3% | 13% | 2% | 15% | 2% | 8% |
| First home, s | 61 | 60 | 63 | 63 | 90 | 86 |
| 90% home after the first, s | 29 | 18 | 30 | 19 | 29 | 22 |

- **It does what the lanes could not, and costs no time.** The race is as long, the tail is ten
  seconds shorter, and a marble at the back has half the chance luck alone would give it, where
  it had a tenth.
- **It does nothing on `stunt`** (0% both ways): that course runs faster than 6, so nothing is
  pushed. A push that is a speed has to be set against each course's own.
- **With the lanes as well** the trial reads 0.83 at three quarters and 38 places, from 0.91 and
  29: lanes do more to a field that is closer together.
- On `grand` resets went from 7 to 12 a race.

**Not decided, and not built:** whether a push for the back should be part of every race, and if
so how strong and how it is shown. As it is, it is an event the crowd votes for.

**Not verified:**
- **Nobody watched a race for any of this.** Whether a frozen middle is dull, whether a marble
  moving 40 places reads as a race or as noise, and what a tailwind looks like when it is always
  blowing, are for looking at. The lanes were seen in two stills: a green lane beside a yellow
  one, behind a few pegs.
- **Five races a course.** The order figures move by a tenth or more from race to race.
- **Cards were off.** A Boost was worth 3 to 5 places for five seconds (step C), small beside
  these.
- **The first time the trial was opened with 300 marbles the race was not drawn**: the strip and
  the tower ran over a blank picture for twenty seconds. Opened again, three times, it drew. Not
  explained.
- The tailwind was tried as it is: on and off, on the back half, at one speed. A steady, gentle
  one was not.

## Tried: a steady push for the back of the field (2026-11-26)

The tailwind, on and off, did what lanes could not. So a steady one was built to try: every
marble behind the leader has speed added along the track each second, in proportion to how far
behind it is, the full strength at a quarter of the course or more. Nothing to the leader, to a
marble held at a gate or in a bowl, or to one already going 12. It is an option of a race and
**off unless asked for** (`catchUp` in `tuning.ts` is 0): the wide course with it off gives the
same numbers as before in every figure but step times.

Five races of 300 on six courses at three strengths (`npm run story -- --catchup N`):

| Course | Push | Order at half | Back half to front quarter | 90% home after the first, s | Resets a race |
|---|---|---|---|---|---|
| stunt | none / 0.5 / 1 / 2 | 0.84 / 0.82 / 0.85 / 0.84 | 0% / 0% / 0% / 0% | 31 / 30 / 26 / 21 | 4 / 2 / 3 / 4 |
| machines | none / 0.5 / 1 / 2 | 0.93 / 0.93 / 0.92 / 0.92 | 0% / 0% / 0% / 0% | 25 / 23 / 22 / 19 | 1 / 1 / 0 / 0 |
| wide | none / 0.5 / 1 / 2 | 0.88 / 0.85 / 0.81 / 0.64 | 3% / 4% / 7% / 11% | 29 / 21 / 20 / 19 | 3 / 5 / 10 / 12 |
| climb | none / 0.5 / 1 / 2 | 0.88 / 0.82 / 0.83 / 0.65 | 2% / 5% / 5% / 14% | 30 / 23 / 21 / 18 | 4 / 12 / 21 / 23 |
| grand | none / 0.5 / 1 / 2 | 0.76 / 0.82 / 0.81 / 0.77 | 2% / 1% / 2% / 2% | 29 / 25 / 23 / 20 | 7 / 10 / 10 / 12 |
| torrent | none / 0.5 / 1 / 2 | 0.68 / 0.53 / 0.23 / 0.08 | 7% / 16% / 23% / 27% | 14 / 13 / 11 / 9 | 2 / 3 / 4 / 4 |

1. **Closing the field up reorders nothing by itself.** On `stunt` and `machines` the tail came in
   by ten seconds and not a place changed: a queue closed up is still a queue. It mixes where a
   piece that needs a pack comes after: the balcony and the cascade on `wide` and `climb`, the
   pool and the bowl on `torrent`.
2. **One strength does not fit two courses.** At 2 it is about right on `wide`, nothing on
   `stunt`, and on `torrent` the finish is a draw from a hat: the order with a tenth of the course
   to go is 0.06 of the finish, and the winner comes from 121st.
3. **It is no better than the tailwind there already is, and rougher.** On `wide` the tailwind
   gave 0.55 and 13% with 3 resets; the push at 2 gives 0.64 and 11% with 12. On `climb`, 0.59 and
   15% with 7 against 0.65 and 14% with 23, which is 7.7% of the field and over the bound. The
   tailwind brings the back up to a speed and stops; the push goes on adding.
4. **`grand` did not move**, though its tail closed up by nine seconds. Its mixing is one release a
   third of the way in, where the field is gathered whatever was done to it before; it finished
   twelve seconds sooner because that hold fills sooner.

**So the push is not kept as a rule of the game.** It stays in as an option, off, so that these
numbers can be made again. What the three trials say together: the order is made where a pack
meets a piece that needs one, and nowhere else. A course has as much of a race in it as it has of
those, and the six older courses have one or two, early.

Seen on the Stage once, `?catchup=2` on `wide` at 38 s: the field bunched on the upper deck, no
error in the console.

**Not verified:** nothing was watched as a race. Five races each, one set of seeds. Only this form
of push was tried: a steady one that is a speed to be brought up to, as the tailwind is, was not.
Skips and falls were not counted here, only resets. Not raced with cards or events on.

## `wide`, reworked with a late release: `wide-release` (2026-11-26)

The three trials above said the order is made where a pack meets a piece that needs one. `wide`
has that twice, both in its first third. `courses/wide-release.json` is a copy of it with the
release from `grand` where the squeeze was, about two thirds of the way round: a floor ten across
to gather on, felt on it, a hold that waits for 92% of the field or 32 s, and a pegboard of eight
rows that falls 10 and narrows back to the track. Everything before and after is `wide`'s. 184.3
units long, where `wide` is 163.1. The id is a working one.

| Measure | Bound | `wide` | `wide-release`, five races of 300 | |
|---|---|---|---|---|
| Everyone finishes | 100% | all home | all home | pass |
| First finisher | | 58 to 63 s | 85.5 to 94.0 s | 29 s longer |
| 90% home after the first | under 35 s | 29 s | 21.4 to 24.6 s | pass |
| Resets | under 5% | 1.0% | 1.0 to 2.7% | pass |
| Marbles taking a skip | 3 to 15% | 3 to 7% | 7.0 to 8.3% | pass |
| Start order kept | under 0.4 | 0.20 to 0.32 | 0.06 to 0.19 | pass |
| Quarter-way order kept | under 0.5 | 0.51 to 0.67, over | 0.27 to 0.32 | **pass** |
| Step time, 99th percentile | under 8.3 ms | | 5.4 to 6.5 ms, with other races running beside it | pass |

And what one marble's race is like (`npm run story`):

| | `wide` | `wide-release` |
|---|---|---|
| Order at half | 0.88 | 0.43 |
| Order at three quarters | 0.93 | 0.77 |
| Order at nine tenths | 0.98 | 0.93 |
| Places a marble moves after half | 32 | 72 |
| after three quarters | 23 | 45 |
| Back half at halfway that finish in the front quarter | 3% | 11% |
| Lead changes in the third quarter of the course | 4 | 18 |
| Third behind the winner | 1.2 s | 0.9 s |

Piece by piece: the order is 0.41 to 0.44 settled all the way to the hold, at 62% of the course,
where on `wide` it was 0.87 from the first sweeper. The board keeps 0.72 of it and the helix
after the board 0.88, so it is 0.94 settled only at the pen, with the finale still to come. The
hold opened 67 to 72 s in with 276 or 277 marbles there in every race. Ten races for how they
end: won by 0.07 to 1.79 s, one photo finish.

**What sets how much it mixes is how much of the field is in the hold when it opens.** Six
variants, five races each:

| The release waits for | In the hold when it opened | First home | Order at half | Back half to front quarter |
|---|---|---|---|---|
| 92% or 32 s (kept) | 276 to 277 | 90 s | 0.43 | 11% |
| 80% or 24 s | 216 to 240 | 86 s | 0.64 | 8% |
| 92% or 32 s, with no gate at the lanes | 174 to 224, the clock ran out | 77 s | 0.69 | 6% |
| 60% or 16 s | 121 to 149 | 79 s | 0.82 | 3% |
| 80% or 24 s, with no gate at the lanes | 114 to 147, the clock ran out | 70 s | 0.86 | 0% |
| `wide` itself | | 61 s | 0.88 | 3% |

- **Under half the field in the hold is no release at all.** It costs nine to eighteen seconds
  and buys nothing.
- **The gate at the lanes earns its keep here**: it is what gets the field to the hold close
  enough together for the hold to fill before its clock runs out.
- A last hold that waits for 15% of the field in place of six seconds changed nothing.

**The price** is the wait. The first marble reaches the hold about 47 s in and it opens about
70 s in: 23 seconds with the leaders standing on the felt and the field arriving round them, in
a race that is half as long again as `wide`.

Seen in the browser, two stills of one race: at 58 s the field gathered on the wide floor behind
the hold; at 73 s all of it going down the pegboard together, which is a picture `wide` has not
got.

**The course is in `courses/`, so it is on the front page of the dev server, and would be on the
site at the next deploy.** It stands beside `wide` and does not take its place: Joel's choice,
2026-11-27. `wide` is still the course a Stage opens on and its records are as they were.

**Not verified:**
- **Nobody watched it as a race.** Whether 23 seconds of waiting is a lull or a gathering, and
  whether the release reads as the second start it is, is for looking at.
- Five races for each number, one set of seeds; the kept version twice, the same both times.
- Not raced with cards, events, wood or a chat. A vote's tailwind while the field stands at the
  hold was not tried.
- The step time was read with eleven other races running.
- **A course opened for the first time drew nothing, twice.** The strip and the tower ran over a
  blank picture for the whole race; the same address opened again drew. Both times it was the
  first page opened after a new file was written into `courses/` with the dev server up, which
  may be the dev server reloading part of the page. Not found out, and not seen in a build.

## The other older courses, each with the release (2026-11-27)

Joel asked for the same on the rest. Five more copies, each standing beside its original, the
release the one `wide-release` has (a floor ten across, felt, a hold for 92% or 32 s, eight rows
of pegs falling 10 and narrowing back). Where it goes is each course's own:

| Course | Where the release is | Why there |
|---|---|---|
| `water-release` | Where the squeeze was, as on `wide` | The course is `wide` with water in it |
| `climb-release` | After the bend that follows the balcony, before the lift | The lift's queue takes a pack; the bucket is still the finale |
| `river-release` | After the second wet bend, before the speed slide | The bowl at the end needs a pack and now gets one |
| `machines-release` | After the lift, with the pendulums straight after the board | As `grand` has them. It is a third of the way round, not late: the bucket and the pegs are this course's finale |
| `stunt-release` | In the finale's place, after the corkscrew, with felt first | A loop and a corkscrew are fed a stream, so nothing can gather before either |

Five races of 300 each, the report's seeds. Every one finishes everybody.

| Measure | Bound | water | climb | river | machines | stunt |
|---|---|---|---|---|---|---|
| First finisher, s | | 92.7 to 104.3 | 91.8 to 93.9 | 90.0 to 93.5 | 50.8 to 52.6 | 60.0 to 62.3 |
| 90% home after the first, s | under 35 | 22.7 to 30.7 | 19.6 to 21.8 | 23.9 to 28.8 | 25.8 to 26.8 | 8.7 to 12.6 |
| Resets | under 5% | 1.0 to 2.3% | 2.0 to 3.7% | 2.3 to 4.3% | 0.3 to 1.7% | 1.0 to 2.7% |
| Marbles taking a skip | 3 to 15% | 4.7 to 8.7% | 5.3 to 8.3% | 10 to 13% | none: it has no balcony | 1.3 to 2.3%: nor has it |
| Start order kept | under 0.4 | 0.09 to 0.29 | 0.09 to 0.22 | 0.08 to 0.19 | 0.17 to 0.26 | 0.20 to 0.29 |
| Quarter-way order kept | under 0.5 | 0.27 to 0.41 | 0.27 to 0.32 | 0.31 to 0.46 | 0.34 to 0.42 | 0.40 to 0.45 |
| Step time, 99th percentile, ms | under 8.3 | 4.9 to 7.2 | 5.1 to 6.9 | 5.0 to 6.9 | 5.9 to 6.4 | 6.6 to 7.5 |

What one marble's race is like, each beside its original (`npm run story`):

| | Order at half | at three quarters | Places moved after half | Back half to front quarter | First home, s |
|---|---|---|---|---|---|
| water, then with the release | 0.92, 0.54 | 0.96, 0.72 | 26, 63 | 1%, 10% | 66, 100 |
| climb | 0.88, 0.40 | 0.95, 0.72 | 33, 74 | 2%, 13% | 63, 93 |
| river | 0.92, 0.53 | 0.95, 0.83 | 27, 66 | 1%, 8% | 57, 93 |
| machines | 0.93, 0.64 | 0.93, 0.88 | 26, 56 | 0%, 4% | 35, 52 |
| stunt | 0.84, 0.50 | 0.94, 0.60 | 34, 66 | 0%, 8% | 35, 61 |

- **It carries over.** On every course the order at halfway falls from about 0.9 to about 0.5,
  and a marble at the back has a chance where it had none.
- **Every race is 17 to 36 seconds longer.** `river` gains most: its pool and sluice were already
  one wait, and this is a second.
- **`stunt-release` ends on the release.** The whole field comes down the board to the line
  together: nine in ten are home within 9 to 13 s of the first, and third is 0.2 s behind the
  winner. Its hold never filled: the clock ran out each time, with 227 to 265 there, so the
  leaders stand the full 32 s on a course that takes 61. `water-release` ran its clock out too
  (232 to 266 there).
- **`machines-release` mixes least** (0.64, 4%): its release is early, and behind it a lift, a
  bucket and pegs keep what order they are given.
- **Skips on `machines` and `stunt` are under the 3% bound, as they were**: the bound is a
  balcony's and neither has one.

**None runs through itself.** That check is the editor's (`crossings`) and the tools do not make
it, so it was run by hand on all six new courses: clean. The builder had no warning for any.

Seen in the browser, each once with 300 marbles at about the moment its hold opens: all five
draw, with no error in the console. `stunt-release` at 55 s has the field gathered below the
corkscrew, and at 61 s all of it on the board. On `water-release` the Stage's own step time read
7.7 ms at the 95th percentile at that moment, with nothing else running.

**They are in `courses/`**, so they are on the dev server's front page and would be on the site at
the next deploy: eleven saved courses where there were five.

**Not verified:**
- **Nobody watched any of them as a race**, and the wait is the thing to judge. On
  `stunt-release` it is half the race.
- Five races each, one set of seeds. How each ends (`npm run finish`) was run for `wide-release`
  only.
- No tuning: each has the release as `wide-release` has it. A shorter clock on `stunt-release`
  and `water-release`, where the hold never fills, was not tried.
- Not raced with cards, events, wood or a chat.
- `water-release`'s step time on the Stage is close to the budget; it was read once.
- The front page's sketch for each was not looked at.

## The look: a way to cost a change, then shadows (2026-11-27)

Joel moved the work to the look. As it stood: one sun and a sky light, no shadows, no tone curve,
a flat green floor under everything, one camera. Shadows first.

**Costing a change.** Nothing here could say what a change costs to draw: the Stage's frame
count needs a window somebody is looking at, and the tools run in one nobody is. `?drawtime=1`
times each frame's drawing two ways (the page waiting for the card to finish; the card's own
clock) and takes its frames from a timer, so a hidden tab draws. `?size=1920x1080` fixes the
picture's size.

**Shadows.** One sun casts them (three.js r187, its default filter) into one 2048-square picture
laid round where the camera is looking: 16 units each way when the camera is close, up to 96 when
it stands back to show the whole course, in steps, and moved a whole dot at a time so edges do
not crawl. The course, the kit's models, pegs, gates, moving pieces, the stands, rafts and the
marbles cast and take shadows; paint on the floor, water and markers do neither. The sky light
casts none, so a shadow is dimmer and not black. `?shadows=0` turns them off.

Drawing one frame, ms, 1920x1080, 300 marbles, an RTX 4070 Ti SUPER in Chrome. Each figure is the
last 240 frames of a 25 s run; where there are several runs, the range:

| | Page's side, median | 95th | Card's clock, median | 95th |
|---|---|---|---|---|
| `wide`, no shadows (3 runs) | 0.3 to 0.4 | 0.5 to 0.6 | 0.35 to 1.06 | 0.4 to 5.0 |
| `wide`, shadows (3 runs) | 0.6 | 0.9 to 1.0 | 0.47 to 0.73 | 2.0 to 3.6 |
| `machines`, shadows | 0.7 | 1.1 | 0.97 | 3.9 |
| `torrent`, shadows | 0.7 | 1.1 | 0.74 | 2.9 |
| `rush` (rafts), shadows | 0.6 | 1.1 | 0.28 | 1.3 |
| `sprint`, 40 marbles, with the photo up | 0.6 | 1.3 to 1.5 | 0.35 to 0.61 | 1.6 to 3.5 |

- **Shadows add about a quarter of a millisecond a frame here**, on the page's side, where a frame
  at 60 a second has 16.7. The card's own clock is too noisy on this machine to show the
  difference: it moves more from run to run than shadows move it.
- Without shadows, 3840x2160 costs what 1920x1080 does (0.3 to 0.4 ms): this card is not the
  limit at any size, so **it cannot say what a weak one would pay**. It can only say before and
  after.

Seen as stills, wood and kit looks: the supports and trees stand on the floor instead of over
it; the walls shade the lanes; each marble has a shadow under it and a hopping one's shadow
leaves it; pegs, gates and rafts cast. No stripes on the floors, no shadow standing off from its
marble. No error in the console on `wide`, `machines`, `torrent`, `grand`, `rush`, `regatta`,
`sprint`.

**One fault found and mended.** The photo of the finish is a second picture of the same frame
with its own marbles, frozen where they were. It first showed the shadows of the live marbles
going over the line and none for its own. It now has the shadows drawn again for itself, close
in, with what its camera sees: the course and the frozen marbles.

**Not verified:**
- **Nothing was watched moving.** Whether edges shimmer as the camera follows, and whether the
  shadows visibly change when the picture steps to a wider size as the camera pulls back, cannot
  be told from stills.
- What it costs on a weak or built-in card, which is what the question is really about. Nothing
  here but this machine.
- 3840x2160 with shadows; the frame rate with a visible window, before or after; OBS; a phone.
- Heats, endurance, relay, the editor's race and the front page were not opened with shadows on.
  The regatta was opened once and not compared with before.
- The shadow's numbers (its softness, its reach, the two offsets that stop stripes) were set by
  eye on a few stills of five courses and not tuned.
- Water takes no shadow, so a wall's shadow stops at a pool's edge. Seen, not judged.
- The rest of the look is as it was: no tone curve, the same light, the same floor.

## The look: a warmer light and a tone curve (2026-11-27)

The race was lit by a nearly white sun and a white sky, with no tone curve: clean, pale and flat,
and its new shadows grey.

**Tried, on one frozen frame** (the same picture drawn again with each, so only the light
differs), `grand` and `machines`, 300 marbles:

| | What it did |
|---|---|
| ACES curve | Paler and greyer all over; the marbles lose their colour |
| AgX curve | Greyer still |
| Neutral curve (Khronos) | Colours keep their hue; the darks a little deeper, the brightest rolled off |
| A warmer sun and bluer sky, no curve | Hardly different from before: still pale |
| The same lights with the neutral curve | The wood goes golden, the shadows blue-grey: this is the one kept |

- **The curve is what makes it rich, not the light's colour.** The same warm lights without it
  looked almost as pale as the old ones.
- A sun warmer or stronger than the one kept (`ffdcae` at 3.0) turned the wood orange and the
  green rug olive.

**Kept** (`light` in `tuning.ts`): sun `ffe4c0` at 2.6 (was `fff2dc` at 2.2), sky `eef3ff` over
the same ground colour at 1.6 (was white at 1.5), the neutral curve. The Your marble page is lit
the same. `?light=0` is the old light.

**Cost**, `wide`, 300 marbles, 1920x1080, shadows on, the last 240 frames of 25 s, two runs each
way: the page's side 0.4 ms at the median before and 0.5 after (95th 0.7, and 0.7 to 0.8). The
readout moves in steps of 0.1 ms, so that is one step.
- The card's own clock read 3.2 to 4.2 ms both ways in this sitting, several times what it read
  the day before for the same page. Why was not found (something else may have had the card). It
  says nothing here.
- The page's side read 0.4 today for what read 0.6 the day before (shadows on, old light). **These
  figures move between sittings by as much as either change costs**: compare runs made together.

Seen as stills: `machines`, `grand`, `torrent`, `rush`, `sprint` with the photo up, the kit look,
the Your marble page. The plates of the UI still stand out over it. No error in the console on
`torrent`, `sprint`, `wide` or the Your marble page.

**Not verified:**
- **Nothing was watched moving, and nobody but me has judged it.** The numbers were picked by me
  from screenshots. Whether it is the look wanted is Joel's eye.
- Through a stream: a warmer, slightly darker picture after OBS and Twitch's video, and whether
  the names and plates read as well over it.
- The rug goes a little olive under the warm sun. Seen, left: the room is the next step.
- Heats, endurance, relay, the regatta, the editor's race and the front page were not opened. The
  editor's own picture of a course still has the old light.
- A marble's dot in the tower against the marble on the track was not compared.
- What it costs on a weak card.

## The look: a room (2026-11-27)

The design says a wooden playset in a playroom, on a rug, toy-scale. What was drawn was a green
sheet 400 units square under a cream sky, and the kit's trees made it read as outdoors.

**Looked for first:** the asset index has rooms, carpets and toys only in Synty packs, which the
design already rules out for a website. So the room is made in code, like the course's paint.

**Made** (`src/render/room.ts`, sizes in `room` in `tuning.ts`). A marble is 0.4 across here and
about 16 mm in the hand, so a unit is about 4 cm, and everything is sized from that:
- Floorboards 12 cm wide, a picture that repeats, each board cut at its own places and a shade
  off the next.
- A rug under the whole course, 16 units beyond it every way: a pale edge with some thickness, a
  teal field, one thin stripe. The supports and the trees stand on it.
- Four walls 45 units beyond the rug: skirting board, paint to a rail at a metre, paint above.
- Building blocks 5 cm across, in twos and threes on the rug, clear of the course and the stands.

The room is as big as the course needs, so it is not one room: `sprint` stands in a small one and
`grand` in a hall.

**Three things that went wrong on the way:**
- The boards first went on 300 units past the walls, for a camera that had stood back through
  one. From the high camera that opens a race on `grand` they showed as a brown strip over the
  top of the far wall. The floor now stops at the walls.
- Walls lit like everything else came out grey: a wall gets only the sky's light unless it faces
  the sun. And a lit wall on the sun's side would cast its shadow across the floor. They are flat
  paint now, each wall a shade off the next, which is what shows the corners.
- The rug's colour was tried four ways on one frame. The old sage goes olive under the warm sun
  and sits close to the wood; a dusty blue sets the wood off most but is the water's colour; a
  teal between them was kept, and a paler one was the other good choice.

**Cost**, `wide`, 300 marbles, 1920x1080, shadows and the new light on, the last 240 frames of 25 s,
two runs each way, made together: the page's side 0.5 ms at the median without the room and 0.6
to 0.7 with it (95th 0.8, and 0.9 to 1.0). The card's own clock read about 4 ms both ways, as it
did all this sitting, and says nothing.

Seen as stills: `machines`, `grand`, `torrent`, `rush`, `regatta`, `sprint` to the stands and
with the photo up, the kit look, and `?playroom=0`. No error in the console.

**Not verified:**
- **Nothing was watched moving.** Floorboards far off are where a picture on a floor shimmers as
  a camera moves; it is filtered for that, and stills cannot say whether that is enough.
- **Through a stream.** A floor with boards on it gives the video more to carry than a flat green
  sheet did, in every frame the camera moves. What that does to the picture at a streamer's
  bitrate is not known, and OBS is the only check.
- The colours are mine, picked from screenshots. The rug, the walls and the floor are a matter of
  taste and Joel has not seen them.
- A block can land where a tree stands: they are placed apart from each other only by chance.
  None was seen to.
- No camera was seen to stand back through a wall. It would see a room with a side cut away and
  nothing under its own feet; that is untried. The top of the far wall is in `grand`'s opening
  shot, and is hard to tell from the colour behind it.
- Heats, endurance, relay, the editor's race and the front page were not opened.
- What it costs on a weak card.
- The design's own list (toy chest, shelf, bed leg, window) is not made: those want models.

## The look: shots of the showpieces (2026-11-27)

There was one camera: the whole course for 2.5 s, then down to the leaders and with them from
one side to the end. From there a loop is a marble going behind a ring.

**Made:** a place to see each showpiece from, worked out from the course itself, and a rule for
when to cut to it and back (`src/render/shots.ts`, `direct` in `stage.ts`).

**Where to stand was found by trying.** Each was looked at from four to six places, on
`stunt-release`, with a field going through:

| Piece | From the side | What was kept |
|---|---|---|
| Loop | A wooden band. The floor is inside and the walls are tall: no marble is seen | From ahead, 55 degrees round to the side it leaves by: the camera looks into the ring |
| Corkscrew | Two bands, the same | From ahead, 30 degrees round to the side it leaves by: down the barrel |
| Jump | The run-up's tall walls hide the field, and supports stand in front | From in front and above: the field comes at the camera and the gap is across the picture |
| Gate | Not tried | From in front and above, looking back at the bar and who waits behind it |

The first rule written, side-on to all three, was wrong for every one of them.

**When to cut was got wrong twice:**
- Cutting for the first of the leaders, and back four seconds later: on `grand` the first was
  alone, 38 units ahead of the rest after the balcony, and the loop's shot showed one marble
  hidden at the top of the ring, then the race camera took it away as the others arrived.
- Holding the shot from the first of eight to the last: the same loop, empty for twelve seconds.
- Kept: the shot goes up for the second of the eight leaders and comes down after the sixth.
  It is held at least 4 s, at most 12 unless it is of a gate, and held on if the next showpiece
  is under 2.5 s away, since a second of the race camera between two shots is a flicker.

**What the camera did, unprompted, in whole races** (seconds, 300 marbles, seed `look`):

| Course | Shots |
|---|---|
| `stunt-release` | jump 10 to 16, loop 16 to 20, corkscrew 20 to 26, gate 26 to about 58 |
| `grand` | jump 10 to 16, gate 16 to 41, loop 55 to 61, gate 75 to 94 |
| `wide-release` | gate 12 to 31, gate 39 to 73, gate from 77 |

- **On a course with a release the camera is on a gate for most of the race**, because that is
  where the leaders are. It is the same wait the race camera showed, seen from in front and held
  still. Whether half a minute of one still shot is right is for Joel's eye.
- Every saved course has one to three gates; four have a loop or a corkscrew; three have a jump.

No change to what a frame costs: the shots are worked out when the window is sized.

**Not verified:**
- **Nobody has watched a cut.** All of this is from stills taken through races.
- **The viewer's own marble.** When a visitor asks the camera to go with their marble, the shots
  key on that marble alone. Written, not run.
- Only three courses were watched through. The other eight saved courses and the built-in
  scenarios with showpieces (`stunt`, `loop-tube`, `loop-open`) were not opened; on any of them a
  support or another stretch of track may stand in a shot. The rule picks the least blocked of
  the places it tries, by the path's samples, and does not know where the supports are.
- `grand`'s loop is twice the size of `stunt-release`'s, so its shot stands twice as far off and
  its marbles are small in it.
- Heats, endurance, relay, rafts and the regatta; a tall or narrow window; the names over the
  marbles during a shot.
- No shot yet for a helix, a bowl, a pool, the balcony, or the finish. The design's spotlight on
  one viewer's marble is not made either.

## The look: wood grain (2026-11-27)

The wood was flat paint: one colour to a board on the floor, one to the walls, the kit's swatches
on the supports. It read as painted card.

**Made:** grain drawn in the shader over what is already painted (`src/render/grain.ts`). Long
streaks along the wood, a third of a marble wide and a few units long, over a slower, broader
grain. It takes the colour up to an eighth either way of what it was painted. No picture of wood
is loaded. On the course each board has its own grain, running along the board; on a wall it
runs along the track; on the supports, banners, trees and nothing else of the kit, up and down.

- The first strength tried (a twelfth either way) could be seen on the supports and hardly at
  all on the floor. The one kept is half as strong again.
- The fine grain fades out where a streak is under about two dots of the picture wide, so from
  across the room only the broad grain is drawn.
- The moving pieces, the gates, the pegs and the stands have none. The grain is placed by where a
  thing is in the room, so on a moving piece it would stay still while the piece went through it.

**Cost**, `wide`, 300 marbles, 1920x1080, two runs each way made together: the page's side 0.7 to
0.8 ms at the median without it and 0.8 with it (95th 1.1 to 1.3, and 1.2). Nothing to tell
apart.
- **This is the change that card cannot speak for.** The grain is sums done for every dot of
  wood in the picture, which is most of the picture, and that is what a weak or built-in card is
  slow at. `?grain=0` is there for that.

Seen as stills: `machines` near and at its opening, `grand`, `torrent`, the kit look (which has
none, as meant). No error in the console.

**Not verified:**
- **Nothing was watched moving.** Grain is the kind of fine pattern that crawls as a camera
  moves; the fade is meant to stop that and stills cannot show whether it does.
- Through a stream: fine detail on the floor under every marble is more for the video to carry.
- A weak card, as above.
- The strength and the size are mine, from screenshots.
- The pegs and the moving pieces are flat paint beside grained wood. Seen in passing, not judged.
- Heats, endurance, relay, rafts, the regatta, the editor's race and the front page.

## Physics: what a race is made of, and the shake (2026-11-27)

Joel moved the work to the physics. Before changing anything: what the marbles are doing, counted
over one whole race of 300 on each of three courses (seed `feel`).

| | `wide` | `stunt-release` | `grand` |
|---|---|---|---|
| Standing still (under 0.3 units a second), share of all marble-time | 15% | 27% | 10% |
| of which at a closed gate | 1% | 12% | 5% |
| of which anywhere else | 13% | 16% | 4% |
| In the air | 14% | 17% | 10% |
| Speed when moving, median, units a second | 2.5 | 2.5 | 3.4 |
| the fastest hundredth | 5.6 | 9.9 | 13.3 |
| Shakes in the race | 5,983 | 5,916 | 2,549 |

- **Nearly all the standing still that is not at a gate is the heap at the start**: on `wide`,
  2,900 of 3,000 marble-seconds are on the pad and in the first peg field. Three hundred marbles
  take about half a minute to get through it.
- **That is also where the shake is.** A marble that gains nothing for 0.75 s is sent up and
  along, and again every 0.35 s (it stops a field arching in a gap, and was never judged by
  eye). Nine in ten of a race's 6,000 shakes were on the pad and in the first pegs: twenty a
  marble, each a hop of a third of a marble's height, by every marble in the heap, waiting or
  not. A heap in which every marble hops three times a second is not a heap of marbles.
- A marble is 0.4 across and the median moving speed is six of its own widths a second. Gravity
  is 9.81 units, so a marble falls its own width in 0.29 s; a real 16 mm marble does it in 0.06.
  Everything falls five times as slowly as its size says it should. That is a choice about how
  the game feels and every course is built on it. Noted, not touched.

**Changed: only the front of a jam is sent up.** A marble touching another that is further down
the track is waiting behind it. Tried on `wide`, three races, same seeds:

| Who is shaken | Shakes that send a marble up | 90% home | Last home |
|---|---|---|---|
| Every stopped marble, as before | 5,870 | 89.5 | 95.2 |
| Only those with nobody 0.1 ahead; the rest left alone | 1,010 | 105.5 | 116.8 |
| Nobody 0.2 ahead | 880 | 91.9 | 102.4 |
| Nobody 0.3 ahead | 1,270 | 92.2 | 98.5 |
| Nobody 0.35 ahead | 1,770 | 88.9 | 95.5 |
| Nobody 0.35 ahead; the rest shoved along the floor (kept) | 1,615 | 89.6 | 95.6 |

- "Ahead" by how far round the course each has got did not work: that is known to the nearest
  sample, half a unit, and 0.25 and 0.35 gave the same race to the digit. It is measured from
  where the two marbles are, along the track.
- Leaving the waiting marbles alone looked right on `wide` at 0.35 and was not: on
  `stunt-release` the back of the field came home 6.7 s later (90% at 78.7 against 73.4). The
  shake at the back is what keeps a heap flowing. So the ones behind still get it, along the
  floor and to the side, with nothing upward.

**Old against new on seven courses**, 300 marbles, two races each (`wide` three), means:

| Course | Sent up, old | Sent up, new | First home | 90% home | Last home |
|---|---|---|---|---|---|
| `wide` | 5,870 | 1,615 | 59.9 to 59.8 | 89.5 to 89.6 | 95.2 to 95.6 |
| `stunt-release` | 6,210 | 1,390 | 61.5 to 61.4 | 73.4 to 75.7 | 82.6 to 83.6 |
| `grand` | 2,830 | 880 | 90.9 to 93.0 | 119.4 to 118.7 | 127.4 to 125.3 |
| `torrent` | 280 | 180 | 88.2 to 88.6 | 102.4 to 103.9 | 107.0 to 108.1 |
| `machines` | 1,450 | 610 | 36.0 to 35.1 | 59.9 to 60.9 | 68.6 to 65.4 |
| `timber` | 2,230 | 860 | 90.6 to 91.9 | 113.9 to 115.9 | 119.7 to 121.2 |
| `slides` | 2,300 | 650 | 65.5 to 65.6 | 88.0 to 88.2 | 91.7 to 91.9 |

- **A third to three quarters fewer marbles sent up, nobody unfinished on any of them, and every
  time within about two seconds of what it was.** Resets and falls moved both ways by a few.
- The `race-latest` files for these seven are from these runs, with the new shake.

**Not verified:**
- **Nobody has seen it.** I can count hops and cannot see a heap. A marble shoved along the floor
  every third of a second may look like a crowd pressing forward or like a twitch; that is for
  Joel's eye, with `?shake=all` to set the old one beside it.
- Two races a course is enough to see nothing broke and not enough to say a time moved by two
  seconds or did not.
- How the order of a race changes was not compared (the `kept` and `settled` figures), and
  **every result recorded before today was raced with the old shake.**
- `climb`, `river`, `water`, `batches`, the four other release courses, the formats and the test
  scenarios were not raced. Rafts and boats have their own rules and are not touched.
- Step time was not compared. The new test asks the physics which marbles touch this one, once
  for each shake.
- Not looked at: the one 59.7 ms step seen in one race in Node, the rattle between the sides of a
  trough, marble on marble bounce, and whether marbles roll as fast as they travel.

## Physics: a trial of heavier gravity (2026-11-27)

Joel asked to see a heavier gravity behind a switch.

**Gravity cannot be changed alone.** A jump's take-off speed is a number of its own (5.5), and at
that speed a marble carries 2.2 units over a gap that needs 1.9; at twice the gravity it carries
1.6 and falls short. The shake, the Hop and Boost cards, the water's speed, the lift and the
moving pieces' periods are numbers of their own too.

**Changed in step with everything else, a heavier gravity is the same race played faster.** If
gravity is N times, every speed the square root of N times and every wait divided by that, each
marble goes exactly where it went before, sooner. So the trial changes nothing in the simulation:
`?gravity=N` on the Stage runs it the square root of N times as fast, and draws between its ticks
at that pace. No course can break and no recorded result moves.

| `?gravity=` | Pace | A marble falls its own width in | `wide`, last marble home |
|---|---|---|---|
| 1 (as it is) | 1 | 0.29 s | 95 s |
| 2 | 1.41 | 0.20 s | 67 s |
| 3 | 1.73 | 0.16 s | 55 s |
| 4 | 2 | 0.14 s | 48 s |
| a real 16 mm marble (25) | 5 | 0.06 s | 19 s |

The last column is the 95 s divided by the pace, not a race run.

**Whether the simulation keeps up**, `wide`, in Chrome on this machine, ticks done in 20 s
against ticks wanted:

| | Step, median | Ticks done |
|---|---|---|
| 300 marbles, as it is | 5.0 ms | 99% |
| 300, twice | 5.1 ms | 99% |
| 300, three times | 4.9 ms | 95% |
| 300, four times | 4.9 ms | 81% |
| 300, four times, the simd build (`&engine=simd`) | 3.8 ms | 95% |
| 100, four times | 1.8 ms | 98% |

- **Twice the gravity holds with a full field. Four times does not**: at that pace a tick has
  8.3 ms and a step takes 5, in a browser. To look at four times, use `&n=100`.
- So a real marble's gravity is out of reach for 300 marbles at any setting of this trial, and
  would be whatever was done to the numbers: the work to be done each second is the same.

**Not verified:**
- **Nobody has watched it.** This is a switch made so that Joel can.
- How smooth it is. Past a pace of about 1.5 the ticks reach the page in twos, and the page
  draws between them as if they came evenly. Not looked at.
- The Stage's clock, the split times and the times on the tower count the simulation's seconds,
  so with the trial on they run fast. A lobby, a vote, how long a shot or a card's flash is held,
  and the water's picture and sound keep to real seconds and do not speed up with the race.
- What a race would need if a heavier gravity were kept: every number of speed and time in
  `tuning.ts` and in every course moved in step, or the pace kept as it is here and the clock
  made to count real seconds. Not started.

## The UI: a race had no ending (2026-11-27)

Joel moved the work to the UI. Looked at first: the front page, the Deck, and whole races from a
stand-in chat on the Stage.

**What was wrong at the end of a race.** Everyone came home, the camera went to the stands, the
tower listed ten times, and a few seconds later the next lobby opened. Nothing said who had won.
Over the stands stood the names of whoever had played a card that never fired, still marked
`BOOST HOP`. And the hype meter, once full, stayed on the foot of the screen for the rest of the
race.

**Made:**
- **The winner is called out** as the first marble crosses the line: its place, its dot, its
  name, large, and its time, at the top of the screen for 6 s.
- **The podium** when the race is over: the first three with their times, until the next race.
  For a raft race the rafts; for a format its entrants, without dots or times.
- **Names over the first three where they sit in the stands**, in place of the stale card names.
- **The hype meter comes down** 5 s after it has called its event.
- The visitor's result card (front-page races) no longer repeats the first three: it has how
  their own marble did and the two ways on.

The podium has no words on it, so nothing a viewer reads was made up: a place is its number.

**Two things found on the way:**
- At the top, between the strip and the tower, there is room for a board 640 wide on a 1920
  Stage. The first podium was 1,000 and lay over both; at 700 with the time beside the name,
  `SunnyKettle60` was cut to `SunnyKettl...`. The winner's time is now under the name.
- **The meter can stand full for a long time before it does anything.** In one race it filled
  at 19 s and called its event at 57 s: a vote and the vote's event were in the way, and nothing
  else could be called. For 38 s it said `full`. That is as built (rule 24) and not changed here.
- The front page's empty pictures in my screenshots were not a fault: it draws one a frame, and a
  window nobody is looking at is given no frames.

Seen: the winner call, the podium, the names in the stands and the next lobby clearing them, on
`sprint` from the stand-in chat, twice; the meter coming down, in a logged race on `wide`. The
first layout on the UI sheet.

**Not verified:**
- Nobody has watched it, and nothing was seen through a stream.
- **The UI sheet with the podium as it now is.** The browser would not take a picture of that
  page after the first, so the kept layout was seen on the Stage only, at one size, and not at
  1280x720 or 854x480 beside it.
- A plain race with no chat (names are `no. 7`), a raft race, the regatta, the three formats, and
  a visitor's race from the front page with the result card under it: written, not opened.
- The podium with the photo of the finish and an event's signboard all up at once, and on a
  narrow or tall window.
- A name longer than about sixteen letters is cut short on the podium, as on the tower.
- Not touched: the Deck, the front page, the Your marble page, a hand of cards, a spotlight on
  one viewer, sounds for any of this.

## The day's work is on the site (2026-11-27)

Joel said to deploy. The site was built here and sent built, as before (`vercel build --prod`,
`vercel deploy --prebuilt --prod`), from commit `ccc5d97`; its page script is `index-DsoFs1EA.js`.
The room was not deployed: nothing in it changed.

What went up that was not there before: the six courses with the release, the steady push for the
back (off unless asked for), shadows, the warmer light and the tone curve, the room, the
showpieces' shots, the wood grain, the shake that sends up only the front of a jam, the gravity
trial, and the podium.

Checked on https://marblewood-proto.vercel.app after it went up: `stunt-release` raced with the
room, shadows and grain drawn, the camera on the jump's shot (`stats().shot`), the wooden UI's
pieces (`stats().ui` says `wood`), and a race from the stand-in chat ran. `ui.html` and
`edit.html` are not there, as meant. No error in the console.

**Not verified:** the podium and the winner's call were not caught on the live site (it is the
same build that showed them here); the Deck against the live room with this build; a phone.

## Four things left for Joel's eye, done from what could be read and measured (2026-11-27)

The last note ended with four things that wanted Joel's eye. He said to do it. I cannot watch a
race, so each was settled from what could be read or counted, and each can be put back.

**1. Gravity: the Stage now plays at twice.** The studio's own marble spec
(`vault/10-Projects/_legacy-Projects/SimulatedCreations/SimulatedCreations - Physics Spec.md`,
locked, "do not regress") has this exact fault as its first: gravity too weak reads as floaty,
and a ball must cross 900 of a 1920-high picture in 0.55 to 0.75 s; theirs took 1.4 and was
fixed.

| Gravity | The same share of the picture, at the nearest the race camera stands (6.1 units) |
|---|---|
| 1, as it was | 1.12 s |
| 2, now | 0.79 s |
| 2.2 to 4.1 | 0.75 to 0.55 s: the spec's band |

- That spec is of a flat picture of falling balls, and this is a race seen from a camera that
  moves. It is the nearest thing to Joel's own word on it, not the same question.
- **Two is short of the band, and is what the simulation affords.** Ticks done of ticks wanted,
  300 marbles on `wide` in Chrome here: twice, 99% (both builds); two and a quarter, 91% and 95%
  (plain build, simd), in a sitting where the machine was busier and one step took 219 ms; three
  times, 95%; four times, 81% and 95%.
- How it is done is rule 32: nothing in the simulation changes, the Stage plays it 1.41 times as
  fast. A race on `wide` that took 95 s takes 67. **The Stage's times are now real seconds; the
  tools' and everything recorded above are the simulation's.**
- The camera stands back by the leaders' speed in the race's own time, so the framing is as it
  was tuned. Checked: 20 real seconds showed 0:19.8 on the Stage's clock.

**2. The gate shots: no more half a minute of one still picture.** A shut gate's shot is held
8 s as the leaders come to the bar; then the race camera has the wait; the shot goes up again
when the bar lifts. On `wide-release` (real seconds): gate 8 to 16, race camera to 18, the
release 18 to 22; second gate 28 to 36, race camera for 16 s, then its release and the third
gate after it, 51 to 67.

**3. The room's colours: kept.** Looked at again beside the UI: the teal rug is the wood's
opposite and sets the track off; the plates are yellow and stand clear of both; the lower wall
is the rug's colour paler. A paler rug was the other good choice. This one is taste, and
nothing was found to decide it by.

**4. The heap at the start: calmer both ways.** Waiting marbles on the pad and in the first
pegs, first 30 s of a race on `wide`:

| | Old shake | New |
|---|---|---|
| Going up faster than 0.6 a second, share of the time | 4.2% | 0.5% |
| Moving along the floor faster than 0.6 | 13.7% | 9.4% |
| Mean speed up or down | 0.21 | 0.08 |
| Mean speed along the floor | 0.32 | 0.25 |

The worry was that shoving the waiting marbles along the floor had swapped a hop for a twitch.
It did not: they move less along the floor as well.

**Not verified:**
- **Still nobody has watched any of it.** Twice the gravity is chosen from a document and a
  budget, not from how it looks.
- How smooth the faster pace is: the ticks do not reach the page evenly, and it draws between
  them as if they did. And what it does to a streamer's PC, which is now asked for 85 steps a
  second and not 60.
- At the faster pace: votes, lobbies and how long a shot is held keep to real seconds, so there
  are fewer of them to a race. Not looked at.
- The gate shots on any course but `wide-release`; the formats, rafts and the regatta at the new
  pace.
- **None of this is on the site**, which still plays at the old pace.

## The faster pace and the gate shots are on the site (2026-11-27)

Joel said to deploy. Built here and sent built, from commit `8d3ddf3`; the page script is
`index-Bm3hSRnA.js`. The room was not deployed: nothing in it changed.

Checked on https://marblewood-proto.vercel.app, `wide-release`, 300 marbles, the simd build:
30 real seconds showed 0:29.8 on the Stage's clock, with 99.3% of the ticks the new pace wants
(step 4.0 ms at the median, 5.1 at the 95th). The gate's shot was up from 7.4 to 15.4 s, the race
camera to 17.9, the shot again for the release to 22.0, and the next gate's from 27.5. No error
in the console.

**Not verified:** the same as before it went up. Nobody has watched it; a phone; the Deck
against the live room with this build.

## A dozen marbles (2026-11-29)

The research (`reports/Chat marble racers what works.md`) found that the median channel running
a game of this kind has 16 viewers, and that a host's chat of 5 to 15 is typical. Every course,
hold and shot here was made and measured with 300. So: what is a race of twelve?

**It races well.** 44 races of twelve on nine courses, and three each of one, three and five
marbles on two: nobody unfinished. Times in the simulation's seconds (a Stage second is 1.41 of
them), means of 4 or 5 races of twelve against the 300 recorded above:

| Course | 12: first home | 12: last home | 300: first | 300: last |
|---|---|---|---|---|
| `wide` | 46.1 | 54.8 | 59.8 | 95.6 |
| `stunt-release` | 38.0 | 45.7 | 61.4 | 83.6 |
| `machines` | 36.0 | 48.4 | 35.1 | 65.4 |
| `slides` | 56.3 | 60.2 | 65.6 | 91.9 |
| `grand` | 67.8 | 83.9 | 93.0 | 125.3 |
| `timber` | 68.8 | 79.1 | 91.9 | 121.2 |
| `torrent` | 79.7 | 87.6 | 88.6 | 108.1 |

`wide` with 30: 48.5 and 57.1. With 100: 56.0 and 72.8. Also raced with twelve: `wide-release`
(56.4, 65.9) and `climb` (49.5, 68.3).

- **The whole field is home within 4 to 19 s of the winner**, where 300 take 20 to 36.
- **The start decides nothing.** How much of the starting order is kept at the line, on `wide`:
  -0.05 with twelve, 0.16 with 30, 0.32 with 100, 0.37 with 300. Ten races of twelve: the marble
  leading at the first split won one of them and came last in another. Rules 10 and 26, that a
  dry field does not mix, are rules about a queue; twelve marbles are not a queue.
- **Hardly any waiting at gates.** The first marble to each gate, one race each:

  | Course | 12: waited | share of its race | 300: waited | share |
  |---|---|---|---|---|
  | `wide` | 3.2 s | 7% | 20.0 s | 34% |
  | `wide-release` | 13.2 s | 25% | 51.4 s | 56% |
  | `stunt-release` | 5.5 s | 15% | 32.0 s | 53% |
  | `grand` | 6.3 s | 10% | 33.8 s | 37% |

  With 300 every gate ran to its clock. With twelve a gate opens on its share within seconds.
  **The leader of a full field spends a third to a half of its race standing at a gate.**
- A win is by a third of a second to three seconds (median about one), and none of ten was a
  photo finish by the rule (under a tenth of a second); one seen on the Stage later was, at 0.053.
- **It is short.** On the Stage, at its pace, twelve on `wide` were first home in 33 to 35 real
  seconds and all home by about 40. The shortest courses are under half a minute.

**What the screen got wrong for a small field, and now does not:**
- Only the first three had names. In a field of 16 or fewer every racing marble is now named, in
  the order they stand. Being named on the screen is what the research says a viewer joins for.
- The camera went with the first eight, which of twelve is most of the field strung out, and
  looked at their middle: often empty track. It goes with a quarter of the field now, at least
  three and at most eight.
- The lobby said `13 of 300 in`. It says `13 in` until the lobby is half full.
- With more names up, some lay over the strip and the split board. The plates now stand over
  the names.

Seen on the Stage from the stand-in chat with 12, 13 and 15 marbles on `wide`, and with 242 to
check the big field is as it was: the first three and whoever was pointed out.

**Still wrong, and not small:**
- **The race camera stands on one side whatever is in the way.** In two stills of a twelve-marble
  race the marbles were behind a stretch of track above them, with their names and rings hanging
  in front of wood. With 300 some of the field is always in view; with twelve none may be. This
  is the fault that costs a small race most.
- When twelve string out, the camera is with the first three and the other nine viewers cannot
  see their marble. Nothing here answers that yet.
- A lobby of 25 s, a race of 35 and 12 s of result is a round in which under half is racing.

**Not verified:**
- Nobody has watched a small race, and no real chat has run one.
- Twelve on `river`, `water`, `batches` and the other release courses; the formats; rafts.
- Votes and the hype meter with a dozen viewers: they ran, and whether a vote among twelve
  means anything was not looked at.
- Sixteen names at once in a tight pack: three rows of names stack and the rest are left out.
  Seen with twelve at a finish, where it read well; not seen in a hold.

## The race camera can be hidden from what it follows (2026-11-29)

Found in stills of a twelve-marble race: the leaders behind a stretch of track above them, their
names hanging in front of wood. The race camera stood off to one fixed side.

**Counted first.** Five times a second, a line from the camera to the top of each of the first
four marbles it follows, against the course's surface and the kit's supports, banners and trees.
The leaders count as in sight when half of them are. The race camera only, with the showpieces'
shots off (`&shots=0`), the same race each way:

| | Old camera | New |
|---|---|---|
| `grand`, 12 marbles, 60 s | in sight 65% of the time | 78 to 79%, 5 to 7 cuts |
| `wide`, 300 marbles, 60 s | 85% | 91%, 5 cuts |

**What was tried:**
- Four sides at the old height, cutting to the best when the leaders had been hidden 0.6 s, and
  holding 3 s: 71% to 79% on `grand` (by an earlier, slightly different test of what is seen).
- Four more places, the same sides from twice as steep. A tall wall hides whatever runs beside
  it from every low place: from 30 degrees up, a marble within 1.6 units of a wall 1.1 high.
  Kept.
- Reacting after 0.4 s and holding 2 s: 83% in sight, and 11 cuts in 50 s against 5 to 7. Not
  kept: four points more for twice the cuts.
- **It never looked for somewhere better and found nowhere** (`views.nowhere` was 0 in every
  run). What is left hidden is the wait before it moves and the three seconds it then stays.

**Also seen in these stills, and not changed:** with twelve marbles and the camera standing
back for their speed, a marble is small in the picture, about 16 dots of 1080. With 300 the pack
is the subject; with twelve each marble is.

**Not verified:**
- **Nobody has watched it cut.** Five to seven cuts a minute between places round the leaders,
  with the showpieces' shots as well, may be restless. `?sides=0` is the old camera.
- One race each way on two courses, and the count moves by a few points between runs of the
  same race (the camera's place depends on when frames come). The old camera's 65% and the
  first trial's 71% are the same race by two tests.
- What the looking costs. It is a few lines against every triangle of the course five times a
  second; no frame time was measured with it on and off.
- The viewer's own marble being followed; the formats, rafts and the regatta; the other courses.

## The small field and the camera's sides are on the site (2026-11-30)

Joel said to deploy. Built here and sent built, from commit `7815d2d`; the page script is
`index-CcufIsKn.js`. The room was not deployed: nothing in it changed. The research report and
its notes are in the repository and not in the build (`reports/` and `research_notes/` answer
404 on the site).

Checked on https://marblewood-proto.vercel.app with a race of eight from the stand-in chat on
`wide`: the lobby said `5 in` and not `of 300`; six names were up at once; the race camera had
been asked 66 times whether it could see the leaders, could 46 times, and had moved four times.
No error in the console.

**Seen there, and a fault:** the picture taken was a gate's shot in which no marble could be
seen: they were coming down a stretch hidden behind the track above, with their names at the top
of the screen. The race camera now looks to see whether it can see; **a showpiece's shot does
not**, and stands where it was worked out to stand whatever is in front of it.

**Not verified:** nobody has watched it; a phone; the Deck against the live room with this build.

## A showpiece's shot can show nothing (2026-11-30)

Found on the live site: a gate's shot with no marble in it. The marbles were coming to the gate
under a stretch of track, their names over wood. The race camera had learned to look the day
before; a showpiece's shot had not. It was a place worked out once, by a rough test against the
course's path, and put up whatever was in front of it.

**Counted first.** Five times a second while a shot is up: is it showing the race? A marble is
shown when it is in the picture, inside the middle 90% of it, and a line from the camera to its
top meets nothing of the course or the kit. A shot is showing the race with one of the marbles
it is watching (the leaders: three of twelve, eight of 300) or three of the rest of the field.
Checked against pictures taken from a loop's place and a corkscrew's with twelve going through:
where the test said nothing was shown there was nothing to see, and where it said two, two.

Twelve marbles, three races each way (seeds `sa`, `sb`, `sc`; `timber` one race):

| Course | Shots as they were: showing the race | Shots that look |
|---|---|---|
| `stunt` | 176 of 264 looks, 67% | 195 of 219, 89% |
| `wide` | 176 of 246, 72% | 185 of 211, 88% |
| `grand` | 319 of 430, 74% | 306 of 329, 93% |
| `timber` | 88 of 117, 75% | 86 of 100, 86% |

With 300 a shot always showed the race, before and after (`stunt` 78 of 80, `wide` 102 of 102,
`grand` 142 of 145; before, 80 of 80 and 141 of 141): the field streams through a piece long
after the leaders. **This was a fault of the small race**, which is the usual one (rule 34).

**What was wrong, by what the traces showed:**
- **A place chosen blind.** The second gate on `wide` was looked at from a place the course
  stood in front of: none of three leaders shown as they came to it, and two of the field. From
  another of the same shot's places, two of three at once. The rough test had scored the hidden
  place the clearer.
- **A shot held on nothing.** The leaders of twelve are through a loop in a second and a half.
  Its shot was held four at the least, and then held on because the next showpiece was near: on
  the one race traced marble by marble, 4.7 s of loop and 3.7 s of corkscrew with no marble
  shown in either, a third of a race of about twenty-five seconds.
- **A shot held over the next one's turn.** A shot is held on when the next showpiece is under
  two and a half seconds off, to save a flicker of the race camera. "Next" skipped a showpiece
  the leaders were already in: the loop's shot was held for the gate, and the corkscrew's went
  up with the leaders 15 units into its 22.

**What it does now** (rule 36):
- A shot goes up when one of its places shows the race, from the first that does in the order
  they were chosen by eye. Another place is taken only for showing a third more of the leaders:
  first tried as "whichever shows most", the jump's shot left its straight-on place in both
  races of `stunt` it was tried on.
- It does not go up while none shows it. The race camera has the race meanwhile.
- When it has shown nothing for 0.6 s, and been up three, it comes down, and is not tried again
  for three.
- It is not held over a showpiece the leaders have come to.
- With twelve the shots were up a little less: on `stunt` 14.6 s a race against 17.6, on `wide`
  14.1 against 16.4, on `grand` 21.9 against 28.7. The order of shots on `stunt` is as it was
  (jump, loop, corkscrew, gate), each now going up as the one before comes down.

**Tried and not kept:**
- Asking for a third of the leaders before a shot went up, and nothing of the rest of the field.
  On the one race of twelve it was tried on, the loop's and the corkscrew's shots never went up.
- Moving a shot to another of its places while it was up. It moved half a second before the
  shot came down, in two races of the three whose cuts were logged.

**What the looking costs**, which the entry above left unmeasured. On `grand` with 300, one
race of 66 s, on this machine, with a second race running in another tab: the shots' looking took 0.23 ms a frame on average and 5 ms at
the worst; the race camera's, which is already on the site, 0.26 ms a frame and 14 to 20 ms at
the worst, when it tries all eight of its places at once. A line is tried against every
triangle of the course (9,500 on `grand`) and every copy of the kit's models (about 380), a
quarter of a millisecond each. **A frame at 60 a second is 16.7 ms: the race camera's search
drops one or two, a few times a minute, on a fast desktop.**

**Not verified:**
- **Nobody has watched it.** Whether a shot that comes down after three seconds, or does not go
  up, reads as a fault of its own.
- **A weaker machine.** The cost above is this desktop's. A streamer's, also running OBS, was
  not tried, and nothing here makes the looking cheaper.
- 0.4 s of the race camera between a loop's shot given up and a corkscrew's going up: seen in
  the one race of twelve whose cuts were logged with the code as it now is. Two cuts that close
  are a flicker; the three races of 300 logged had none.
- Marbles in the stands count as "the rest of the field" if a shot's picture takes them in. Not
  looked for.
- Three races a course at twelve and one at 300; the counts move by ten points between races of
  the same course. `torrent`, `slides`, `machines` and the release courses but one run of
  `stunt-release`; the viewer's own marble being followed; the formats.
- With many marbles in the picture and all hidden, a shot asks about 24 of them and no more.
  One that would have found three shown among the rest is given up. Not seen; not ruled out.

## Making the cameras' looking cheap (2026-11-30)

The entry above measured what the looking cost: the race camera's search of its eight places
took 14 to 20 ms on `grand`, a dropped frame a few times a minute on a fast desktop, and that
camera was already on the site.

**Why it cost that.** Each line from a camera to a marble was asked of the meshes themselves
(three.js's `Raycaster`), which tries it against every triangle of the course and every copy of
every model of the kit, and gathers and sorts every hit when all that is wanted is whether there
is one. On `grand` that is 22,340 triangles a line.

**What it is now** (`src/render/solid.ts`, rule 37). Nothing a camera's line is tried against
moves. So the triangles are put once, where they stand, into a grid of boxes two units across
(42 by 33 by 63 of them on `grand`), and a line is walked box by box and tried only against the
triangles in the boxes it passes through, stopping at the first it meets. No new dependency:
under 200 lines.

**It answers the same.** Both ways asked the same questions during a race of 300, from the race
camera's eight places and every place of every shot, to 30 marbles picked at random, twice a
second:

| Course | Lines asked | Blocked | Answers that differed |
|---|---|---|---|
| `grand` | 21,600 | not counted | 0 |
| `stunt` | 28,800 | 16,306 | 0 |

**What it costs.**

| | Asked of the meshes | Asked of the grid |
|---|---|---|
| One line, `grand` | 0.54 ms | 0.002 ms |
| One line, `stunt` | 0.31 ms | 0.0016 ms |
| The shots' looking, a frame, `grand` with 300 | 0.23 ms, worst 5 ms | 0.015 ms, worst 0.4 ms |
| The race camera's, a frame | 0.26 ms, worst 14 to 20 ms | 0.004 ms, worst 0.2 ms |

Making the grid takes 11 ms on `grand`, once, at the first line asked after the kit has arrived:
five seconds into the race, when the camera first looks.

**Not verified:**
- **A weaker machine**, still. The looking is some hundred times cheaper, and what a frame
  costs there to draw was never measured either.
- The two ways were compared on `grand` and `stunt` only. On the others the grid is trusted
  because it is the same triangles.
- The machine was busy with other things during these timings (its processor at 44%): the
  same race had hundreds of late ticks with this change and more without it. The per-line
  times are ratios of the same questions asked back to back, and should hold.
- A kit that arrives after the camera has first looked has the grid made a second time. Not
  seen to happen; not prevented.
- Nobody has watched the race with it. Nothing about the picture should have changed.

## The shots that look and the cheaper looking are on the site (2026-11-30)

Joel said to deploy. Built here and sent built, from commit `9ab8d50`; the page script is
`index-BE91nLNO.js`. The room was not deployed: nothing in it changed. `reports/`,
`research_notes/`, `ui.html`, `edit.html` and `docs/` answer 404 on the site; the wooden UI's
pieces are there (`stats().ui` says `wood`).

Checked on https://marblewood-proto.vercel.app with one race of twelve on `grand` (seed `sa`,
`?drawtime=1`): it ran to the podium with no error in the console. `stats().views.shots` is
there, so the new Stage is what is served: a shot was showing the race in 40 of 48 looks, waited
once to go up and was given up twice; the race camera could see the leaders in 56 of 62.

**Not verified:**
- That one race is all that was run on the site. For its first 40 s the tab drew about a frame
  a second (the browser was holding it back), so the counts are of fewer looks than a race has
  and say little by themselves.
- Nobody has watched it on the site: the shots going up and coming down, on a stream, on a
  weaker machine, on a phone.
- The Deck against the live room with this build.

## A marble in a small race was a speck (2026-11-30)

Noted when the camera learned to look: with twelve marbles a marble was about 16 dots across of
1080. The race camera stood back by how fast the leaders went and how far apart they were, as
tuned for a pack of 300, and three leaders of twelve are usually four to seven units apart.

**Counted first.** Ten times a second through a race of twelve, how big each marble the camera
goes with is in the picture, in dots of a 1080-high picture (a marble is 0.4 across; the camera
sees 50 degrees), and whether it is in the picture at all. The race camera only; a showpiece's
shot is counted apart.

| 12 marbles | First marble, race camera | Leaders in a shot |
|---|---|---|
| `grand` | 20 dots (leaders 16 to 24) | 40 |
| `wide` | 22 (17 to 25) | 41 |
| `stunt` | 21 (17 to 29) | 39 |
| `timber` | 22 (15 to 26) | 30 |

The race camera stood at 1.5 to 1.8 times its base distance all race, and had 10 to 12 of the
twelve in the picture: most of the picture was empty track. A shot showed a marble twice as
big. The studio's own notes on marble videos say the same of its earlier work: the subject was
2% of the picture's width where the ones that are watched have it at 8%
(`SimulatedCreations - Format Strategy.md`); 21 dots is 1.1%.

**What it does now** (rule 38), in a field of 16 or fewer:
- **It stands as near as keeps those it goes with in the picture**: worked out each frame from
  where they are in the picture from the side it stands on, never nearer than three quarters of
  its base distance and never further than it stood before.
- **It goes with the first and whoever of the leaders is within five units of it** (one out to
  eight counts for less). Held to all three leaders, on `grand` they were under 20 dots a fifth
  of the time: three of twelve were strung over a third of the course.
- **It stands back twice as fast when one gets away**, and keeps them inside the middle 60% of
  the picture. As first tried (the middle 75%, the old speed) the first marble was at the
  picture's edge 8% of the time on `wide`, where the old camera never had it there.
- **It looks a little under them**, a tenth of the picture's height. The first is nearest the
  camera and lowest in the picture, which is where the vote board stands.

| 12 marbles | First marble, before | Now | Of the field in the picture, before | Now |
|---|---|---|---|---|
| `grand` | 20 dots | 33 to 35 | 9.9 to 11.1 | 6.5 to 7.5 |
| `wide` | 22 | 48 to 51 | 11.9 | 9.0 to 10.3 |
| `stunt` | 21 | 43 to 52 | 9.6 | 7.9 to 8.8 |
| `timber` | 22 | 45 to 46 | 11.3 | 8.7 to 9.0 |

Two or three races a course (seeds `sa`, `sb`, `sc`), some with the shots on and some off.

- The first marble is well inside the picture (the middle 85%) in 99 to 100% of looks.
- **The camera can see them as often as before**: on `grand`, 82% and 81% of looks on two
  seeds, against 81% and 78% with the old camera on the same races.
- **How often the first marble is where the vote board stands**: 8% of looks on `wide` and 1% on
  `stunt` with the old camera; 34% and 17% stood nearer; 11% and 7% looking under them. Never
  where the meter is.
- **A field of 300 is as it was**: 20.5 dots both ways on `wide`, the same distances. A field of
  30 is part of the way: 28 dots against 20.
- Seen in stills of races from the stand-in chat on `wide` and `grand` with 7 to 10 marbles: a
  marble's pattern can be told (stripes, speckles, a swirl), which it could not before; names
  stand clear of each other more often, since the marbles are further apart in the picture.

**Tried and not kept:**
- The middle 75% of the picture and the old speed back: the first at the edge 8 to 9% of looks.
- Only one of the two (a wider margin, or the faster way back): 93 to 97% well inside.
- Never nearer than nine tenths: 38 dots on `wide` for no fewer at the edge.

**Also seen, and not changed:**
- **A showpiece's shot has the same fault.** A gate's shot showed the leaders at the very foot
  of the picture, one half out of it and under the meter; a loop's showed names and no marbles.
  A shot counts a marble as shown anywhere inside 90% of the picture, the foot included.
- A gate's bar hides the marbles waiting behind it from the race camera's low places, and the
  cameras do not know the bar is there (rule 37).
- When the last two racing are far apart, the camera is with the first of them only.

**Not verified:**
- **Nobody has watched it move.** Stood nearer, everything crosses the picture about twice as
  fast, the camera stands back twice as quickly when one gets away, and who it goes with
  changes as a leader drops out of reach. Any of these may read as restless. `?near=0` is the
  camera as it was.
- Whether fewer of the field in the picture is the better trade. Each of twelve viewers wants
  their own marble: bigger marbles, and two or three fewer of them shown.
- The counts move by several points between races of the same course. Two or three races each,
  and the last change (looking under them) was measured on one race a course.
- `torrent`, `slides`, `machines`, the release courses; the formats, whose leaders are not
  listed in the order they stand, so "the first" there is whoever is listed first; rafts and
  the regatta, which have more than 16 and should be as they were, not looked at.
- Fields of 17 to 63, but one race of 30.
- The viewer's own marble being followed is not changed and was not run.
- A stream, a weaker machine, a phone. It draws nothing more than before.

## A shot showed the leaders at the foot of the picture (2026-11-30)

Seen in stills while the race camera was being brought nearer: a gate's shot with the leaders at
the very foot of the picture, one half out of it and under the hype meter. A shot counted a
marble as shown anywhere inside 90% of the picture, the foot included.

**Counted first.** Ten times a second while a shot is up, with twelve marbles: where each leader
that can be seen is in the picture. "Clear of the foot" is no lower than six tenths of the way
down from the middle (the meter's top is at three quarters). One race a course, seed `sa`.

| 12 marbles, all shots | A leader clear of the foot | Leaders at the foot only | A leader under the meter |
|---|---|---|---|
| `grand` | 59% of looks | 14% | 16% |
| `wide` | 71% | 8% | 9% |
| `stunt` | 36% | 15% | 17% |
| `timber` | 58% | 4% | 11% |

A second run of the same races gave 58, 77, 39 and 55%.

**Where the leaders were, look by look.** At a gate on `grand` they come down from the top of the
picture, wait at the bar a third of the way down from the middle, and go; everything after the
bar is in the bottom third. On `stunt` the gate opens almost at once for twelve, and the shot
went up with the field already passing the bar: its leaders were at the foot or out of the
picture for 93 to 98% of the six seconds it was up.

**What it does now:**
- **The foot does not count.** A marble lower than six tenths down is not shown (`foot` in
  `shots` in `tuning.ts`). A shot whose marbles are all down there gives way like any other.
- **A gate's shot looks at the bar** (`gateBack` 0, from 3). Those waiting stand in the middle
  of the picture and the run after the bar has the lower half of it.

| 12 marbles | A leader clear of the foot, all shots: before | Now | A gate's shot: before | Now | A gate's shot showing nobody: before | Now |
|---|---|---|---|---|---|---|
| `grand` | 59% | 74% | 59% | 81% | 4% | 0% |
| `wide` | 71% | 78% | 71% | 78% | 4% | 1% |
| `stunt` | 36% | 60% | 2% | 61% | 45% | 3% |
| `timber` | 58% | 66% | 56% | 67% | 17% | 4% |

By the Stage's own count, which now leaves the foot out, a shot was showing the race in 84 to
94% of looks on a third run (seed `sb`). With 300 it was 186 of 186 on `grand` and 99 of 99 on
`wide`, and a leader was clear of the foot in 84% and 80% of looks. In a still of the gate on
`wide` with 300 the bar is across the middle of the picture, the field behind it above.

**Tried and not kept:**
- The foot rule alone moved nothing: a shot that goes up is held three seconds, and the leaders
  are through a gate's picture in one or two.
- A shot from in front going up only for a marble still in the upper part of the picture.
  Measured no change by itself, and taken out again.

**Still wrong:**
- **A marble leaving a shot from in front passes under the meter**, however the shot is aimed:
  a leader was under it in 6 to 18% of looks after the change, as before. A gate seen from a
  little to one side would send them out by a corner; the side places exist and are used only
  when the course is in the way. Not tried: the angles were chosen by eye.
- **The loop on `grand` is too big for twelve.** Its shot stands far enough back to hold the
  whole ring, and a leader in it was under 20 dots across in 82 to 84% of sightings (17 at the
  middle). With 300 the ring is full of them and it reads; with twelve it is a ring.
- A jump's landing is at the foot of its shot, under the vote board when one is up.
- The vote board, when it is up, covers the middle of the lower third. Nothing here knows it.

**Not verified:**
- **Nobody has watched it.** Above all a gate with 300 waiting: the crowd now stands in the
  upper half of the picture where it had the middle. One still was looked at.
- One race a course for each count, and the counts move by several points between races.
- The release courses, whose gates are the point of them; `torrent`, `slides`, `machines`.
- A gate on a slope, where three units behind the bar and the bar are at different heights.
- `?shots=fixed` is no longer quite the shots as they were: a gate's looks at the bar there too.

## The nearer camera and the gate's shot are on the site (2026-11-30)

Joel said to deploy. Built here and sent built, from commit `7c496f3`; the page script is
`index-BLOYH1ge.js`. The room was not deployed: nothing in it changed. `reports/`,
`research_notes/`, `ui.html`, `edit.html` and `docs/` answer 404 on the site, and the wooden
UI's pieces are there.

Checked on https://marblewood-proto.vercel.app:
- A race of ten from the stand-in chat on `wide` ran to the podium with no error in the console.
  In a still of the gate's shot the bar is across the middle of the picture. A shot was showing
  the race in 33 of 44 looks, the race camera could see who it went with in 76 of 85.
- Two races of twelve on `wide` (seed `sa`), with the nearer camera and with `?near=0`: 13 late
  ticks and 20, a frame drawn in 1.0 and 1.3 ms at the 95th percentile. The nearer camera costs
  nothing to draw.

**Seen there, and not looked into:**
- In one still the race camera, stood nearer, had a support a third of the picture wide in the
  foreground, and the three leaders' rings showed with the marbles themselves behind the track's
  wall. The camera asks whether a line to a marble's top is clear; it does not ask how much of
  the picture something near it takes up.
- The chat race counted 156 late ticks. The two plain races straight after counted 13 and 20, so
  it is not the camera; whether it is the lobby, the chat or the browser was not found.

**Not verified:**
- Nobody has watched it on the site: the nearer camera moving, the shots, on a stream, a weaker
  machine or a phone.
- Three races were run there, all on `wide`.
- The Deck against the live room with this build.

## The race camera behind a support (2026-11-30)

Seen on the site in one still: the race camera, stood nearer for a small field, with a support a
third of the picture wide in front of the leaders.

**Counted first.** Ten times a second with the race camera up and twelve marbles: 84 lines
through the picture, and the share of them that meet the course or the kit within six tenths of
the way to what the camera looks at. And lines to the top and to the middle of each marble it
goes with. Shots off, seed `sa`.

| 12 marbles | A quarter of the picture covered: old camera | Nearer camera | Leaders' tops in sight | Their middles |
|---|---|---|---|---|
| `grand` | 1% of looks | 8% | 83% | 77% |
| `wide` | 2% | 6% | 86% | 80% |
| `stunt` | 0% | 0% | 79% | 64% |
| `timber` | 0% | 2% | 85% | 82% |

So it is a cost of standing nearer. Four tenths of the picture or more: never with the old
camera, 4% and 2% on `grand` and `wide` with the nearer one.

**Tried first, and not kept: picking another side.** The camera counted what stood in front of
each place it might stand and took it off what the place was worth. 8% became 6% on `grand` and
6% became 5% on `wide`. What covers the picture comes and goes as the camera travels, and when
it stays (once for 2.6 s on `grand`, twice for under a second on `wide`) the camera has usually
just moved and is holding its place for three seconds.

**What it does now** (rule 39): **the scenery close in front of the race camera is not drawn.**

- **As the camera's near distance, a share of how far off it stands** (0.45, 0.35, 0.25 tried):
  a quarter of the picture covered in no look at any of them. But back from a pack of 300 the
  cut was 8.7 units out, and on `grand` it took marbles out of the picture in 6% of looks, 115
  at once.
- **As a fixed 3.6 units**: still 68 marbles at once with 300, and one or two with twelve.
- **As a clipping plane on the course's and the kit's materials, 3.6 units out, for a small
  field only.** Kept. The marbles are always drawn; a field of 300 is never cut (the cut stayed
  at nothing through a race of 300 on `grand`).

| 12 marbles | A quarter of the picture covered: before | Now | 15% covered: before | Now |
|---|---|---|---|---|
| `grand` | 8% | 0% | 11% | 2% |
| `wide` | 6% | 0% | 11% | 2% |
| `stunt` | 0% | 0% | 1% | 0% |
| `timber` | 2% | 0% | 3% | 0% |

- **In two pairs of stills on `grand`**, the same moment drawn both ways: one where the picture
  was 99% the back of a wall and is now the leader on the track; one where a support had the
  left half of the picture and is gone.
- The leaders are in sight a little more on `wide` (tops 93%, middles 89%, in three runs; 86
  and 80 before) and no less elsewhere. The counts move by five points between runs.
- A frame still draws in 1 to 2 ms at the 95th percentile. No error in the console in races of
  12 and 300, with the shots on, and one from the stand-in chat with the photo.

**Still wrong:**
- **A marble inside the cut is drawn without what it stands on.** One to four marbles were
  within 3.6 units of the camera in 3% of looks on `grand` and 1% on `timber`; never on `wide`
  or `stunt`. Not seen in a still.
- **Something cut through shows its cut edge**, and nothing inside it: seen at the foot of one
  still of a spiral, as a slab ending in the air.
- **A marble behind a wall with only its top showing still counts as seen**: the leaders'
  middles are in sight 4 to 8 points less often than their tops. Not changed.
- The 156 late ticks counted on the site in a race from the stand-in chat: the same race here
  counted 8. Not found, and not the camera.

**Not verified:**
- **Nobody has watched it.** Scenery leaving the picture as the camera goes by it may read as a
  fault of its own; the stills cannot say. `?cutaway=0` draws everything.
- One race a course for most counts, on four courses; the release courses, `torrent`, `slides`,
  `machines` and the formats not run.
- Water, moving pieces and gate bars are not marked to be cut, and whether one of them ever
  stands that close was not looked for. Kit models whose material is shared with something
  not meant to be cut would have that cut too; none was seen.
- The viewer's own marble being followed, where the camera stands nearer still.
- Fields of 17 to 63, where the cut is part of the way out.
- A weaker machine; a card that handles a clipping plane differently.

## The cutaway on the site, and why it was made to reach further (2026-11-30)

Joel said to deploy. Built here and sent built, from commit `f3c74da`; the page script was
`index-BhRSgF9m.js`. Checked on the site: two races, no error in the console, a frame drawn in
1.5 to 1.9 ms at the 95th percentile.

**And in a still of the second, from the stand-in chat on `wide`, a support stood in the middle
of the picture in front of the leaders**, a fifth of the picture wide: the fault the cutaway was
for, with the cutaway on. From its width it was about four units from the camera, just past a
cut at 3.6.

**Counted again**, this time what is left in the middle of the picture (its centre quarter) as
well as in the whole, for a cut at several distances, in one race each. Share of looks with 15%
or more covered:

| 12 marbles | Whole picture: no cut | At 3.6 | Middle: no cut | At 3.6 | At 4.7 | At 6 |
|---|---|---|---|---|---|---|
| `grand` | 9% | 2% | 11% | 6% | 3% | 1% |
| `wide` | 3% | 2% | 5% | 4% | 3% | 1% |
| `timber` | 3% | 0% | 3% | 2% | 1% | 0% |
| `wide`, from the chat | 8% | 3% | 8% | 6% | 3% | 0% |

A cut at 3.6 clears the picture as a whole and leaves most of what is in the middle of it. A
cut at 6 clears the middle, but a marble is then inside the cut, with nothing drawn under it, in
9 to 27% of looks (0 to 4% at 3.6, 3 to 5% at 4.7): the first of the field comes towards the
camera.

**What it does now:** never less than 3.6; as far as 6 when no marble in the picture is within
two units of where that would cut (`cutFor`). It is at the full 6 in half to two thirds of
looks, 5.2 to 5.4 on average.

| 12 marbles | Whole picture, 15% covered: no cut | Now | Middle, 15% covered: no cut | Now | A marble inside the cut |
|---|---|---|---|---|---|
| `grand` | 8% | 1% | 11% | 4% | 3% of looks, 4 at most |
| `wide` | 3% | 2% | 5% | 3% | never |
| `stunt` | 2% | 0% | 4% | 0% | never |
| `timber` | 0% | 0% | 0% | 0% | never |
| `wide`, from the chat | 10% | 1% | 13% | 3% | never |

A quarter of the whole picture covered: in no look on any of them. In stills of the race from
the chat on `wide` at the moment that failed on the site, the leaders are in plain sight.

**Tried and not kept:** a cut of 6 that comes in for a marble with no least distance. It was
under 3.6 in 9 to 21% of looks, and a quarter of the picture was covered again in up to 5%.

A field of 300 is still never cut; a field of 30 is cut to 4.25 at most. No error in the
console in races of 12, 30 and 300.

**Sent to the site again the same evening**, on the same word from Joel: built from `c911c8b`,
the page script `index-uOQAyGjo.js`; the room not deployed. In four stills of the race from the
chat on `wide` there, at and after the moment that had failed, the leaders are in plain sight.
In the last a support a tenth of the picture wide stands beside the leader, past the cut. No
error in the console; a frame drawn in 1.7 ms at the 95th percentile.

**Not verified:**
- **Nobody has watched it.** The cut now moves in and out as marbles come near the camera, so
  scenery at its edge comes and goes; whether that shows was not seen in a still.
- One race a course for each count; the runs differ by several points.
- The chat races counted about a hundred late ticks in Chrome, on the site and here, with the
  cutaway and before it; the same races in the app's own browser count about ten. Not found.
- The rest of what the entry above lists.

## A hundred late ticks in Chrome: the race was being drawn unevenly (2026-11-30)

Races counted about a hundred late ticks in a Chrome tab, on the site and here, and about ten in
the app's own browser. A late tick was one that reached the page more than a tick and a half
after the one before.

**Timed, in both browsers.** For every tick: how far behind its schedule the worker was when it
woke to step it, and how long the page took to hear it. A race from the stand-in chat on `wide`.

| | Chrome tab | The app's browser |
|---|---|---|
| Worker behind schedule on waking, median | 11.2 ms | 2.5 ms |
| The same, 95th percentile | 15.1 ms | 4.8 ms |
| Wakes that had two ticks to step at once | 767 | 10 |
| Page hearing a tick after it was sent, median | 0.3 ms | 0.1 ms |
| A step, 95th percentile | 0.8 ms | 0.6 ms |

**It is the timer, not the simulation and not the page.** The worker steps when a timer wakes
it. A tick is 11.8 ms at the Stage's pace; in that Chrome tab the timer came round about every
15.6 ms, which is Windows' own period when a browser is not keeping its timers fine. Chrome
does not keep them fine for a window behind another one (the tab was drawing a frame a second,
as such a window does) and, by its own rules, for a laptop on its battery. So the worker woke
late and sent ticks in ones and twos, in step with nothing. A step took under a millisecond
either way: nothing was slow.

**What that did to the picture.** The page drew the field between the last two ticks to arrive,
by how long ago the last had come. Worked out from the times the ticks arrived, a millisecond at
a time:

| | Chrome tab | The app's browser |
|---|---|---|
| The moment of the race shown, against where it should be (5th to 95th) | 5.6 ms behind to 5.5 ahead | 2.5 behind to 2.1 ahead |
| Jumps of over half a tick, a second | 19.9 | 0.3 |

Twenty times a second the field jumped a tick's distance: with the camera near, about five dots
for a marble at speed. Small, and all the time.

**What it does now** (rule 40): each tick says when it was due, and the picture is the race as
it stood 36 ms before now by that clock, between the two ticks that moment falls between.

| The same count after, from the real schedule | Chrome tab | The app's browser |
|---|---|---|
| Jumps of over half a tick, a second | 0 | 0.1 |
| The picture waiting for a tick that had not come | 0.02% of the time | 0.26% |
| Drawn 24 ms behind instead | 3.4% | 0.29% |
| Drawn 48 ms behind instead | 0% | 0.23% |

What is left in the app's browser is one stall of a tenth of a second as a race begins, with
the camera still on the whole course.

**A late tick now means what a viewer would see**: one that came after the picture had got to
it and had to wait. One plain race of twelve counted 17 by the new count in each browser, all
but a few of them in that stall at the start.

Raced after the change without an error in the console: twelve and 300 marbles, a race from the
stand-in chat, the rafts, the regatta and the heats, which send their ticks from three separate
loops.

**Not verified:**
- **Nobody has watched it**, in a window where the timer is coarse or anywhere else. The jumps
  were worked out from when ticks arrived, not seen. A window in front on a desktop should have
  had fine timers already and should look as it did.
- **OBS.** Whether its browser source keeps its timers fine was not found out, so whether a
  stream had the jumps is not known. It has no reason to now.
- That the tab's timer was coarse because its window was behind another is what the frame rate
  says; the window was not brought to the front to see the count fall.
- A laptop on its battery, where Chrome's own rules say the same will happen: not tried.
- Everything is drawn 36 ms later than before. Sound is not: the rolling and the splashes are
  made from the newest tick, three ticks ahead of the picture. Not listened to.
- The room and the Deck are told the race's state from the newest tick, as before.

## The even drawing on the site, and a better way of doing it (2026-11-30)

Joel said to deploy. Built here and sent built, from commit `0b7480d`; the page script was
`index-ATZqear-.js`. On the site in the same Chrome tab the race from the stand-in chat on
`wide` counted 16 late ticks, where it had counted 83 to 156; no error in the console.

**A plain race on `grand` there counted 78, so it was timed again here.** With twelve marbles,
after a race's first second no tick came more than 24 ms after it was due and the picture never
waited: the count is the stall as a race begins. **With 300 marbles in the same tab it did
wait, 24% of the time.** There a step takes 5 to 9 ms and the timer still comes every 15.6: the
ticks came a median 21 ms after they were due, 57 at the 95th percentile and up to 250.
Thirty-six milliseconds behind the schedule is not behind enough for that, and 60 was not
either (6% of the time).

**Three ways of playing the same ticks out, worked out from when they arrived** (300 marbles on
`grand`, the Chrome tab), as a screen showing 60 frames a second would have it and one showing
144:

| | Frames with the race standing still | Frames at 1.75 times the speed or more | Speed, 5th to 95th percentile |
|---|---|---|---|
| As it was, by arrival | 2.4% at 60, 9.0% at 144 | 1.2%, 15.5% | 0.34 to 1.57; 0 to 2.06 |
| 36 ms behind the schedule | 1.8%, 7.9% | 0.7%, 0.7% | 0.71 to 1.41; 0 to 1.71 |
| Played out, three behind, six at most | 0.5%, 0.6% | 0.2%, 0.1% | 1 to 1; 1 to 1 |

**What it does now** (rule 40): the picture starts three ticks behind the newest and moves on
by as long as has gone by, one tick in a tick's time. Come up with the newest, it waits, and is
that much further behind afterwards, so it finds how far behind the ticks' lateness needs.
After a stall it is put six behind. No clock is shared with the worker: a tick does not need to
say when it was due, and that was taken out again.

**Measured as drawn**, the tick being shown at each frame, in the same Chrome tab:

| | The race standing still | Speed, 5th to 95th | Behind the newest tick | Late ticks |
|---|---|---|---|---|
| 300 on `grand` | 0.2% of frames | 1 to 1 | 2.8 to 5.9 ticks | 103 |
| From the chat on `wide` | never | 1 to 1 | 2.7 to 3.6 | 0 |

A late tick is now one that came while the picture was waiting for it. Rafts, the regatta, the
heats and a plain race of twelve ran without an error in the console; each counted 14 to 35,
which is the stall as a race begins with four pages racing at once.

**Not verified:**
- **Nobody has watched it.** All of this is worked out from when ticks came and which was being
  shown; no jump was seen before and no smoothness after.
- A window in front on a desktop, where the timer is fine: it should look as it did, three
  ticks later. Not looked at.
- OBS, and a laptop on its battery: as in the entry above.
- What it is behind by never shrinks in a race: after one long stall the picture is six ticks,
  71 ms, behind until the race ends. The sound is made from the newest tick, so it leads the
  picture by that. Not listened to.
- The stall as a race begins, a tenth of a second or more, is under the opening shot. Where it
  comes from was not looked for.

**Sent to the site again the same evening**, on the same word from Joel: built from `0becf00`,
the page script `index-E61vWwxi.js`; the room not deployed. In the same Chrome tab there the
race from the chat on `wide` counted no late tick (83 to 156 before any of this, 16 with the
first way), and 300 on `grand` counted 44 in its first 52 seconds. No error in the console; a
frame drawn in 1.2 to 1.6 ms at the 95th percentile.

**Seen in a still of that race from the chat, and not looked into:** at 21 seconds, with the
shots on, a pillar a third of the picture wide stands at the left with the two leaders' rings
at its edge and the marbles themselves not to be seen. The same place on the course as the
still that began the work on the cutaway. Whether a showpiece's shot was up, where nothing is
cut away, was not read at that moment.

## What hid the leaders was the wall beside them (2026-11-30)

Twice on the site a still of the race on `wide` at about 21 seconds showed the leaders' rings
with no marbles in them and a pillar beside. It looked like the pillar.

**It was not.** Timed through that race here with the shots on: each time under half the
leaders had been out of sight for 0.3 s or more (four times, the longest 1.5 s), the line to a
marble's middle was stopped within a unit and a half of the marble itself, and most often a
tenth of a unit from it. That is the wall of the track it was rolling beside: the outside of
the banked turn at six seconds, the outside of the spiral at 20 to 24. Stills at those moments
show a ring on a wall. With the race camera up, the leaders' middles were out of sight in 23%
of looks; in a showpiece's shot, 2%.

**What each of the camera's eight places could see**, worked out for all eight at every look
through a race of twelve (the camera's place depends on its side and nothing else, so what it
would have seen from each is known): the share of looks with half the leaders' middles in
sight.

| 12 marbles | As the camera went | From some place or other | Each low place, held all race | Each steep place, held all race |
|---|---|---|---|---|
| `grand` | 84% | 100% | 77, 79, 91, 86 | 88, 91, 95, 91 |
| `wide` | 89% | 100% | 76, 84, 78, 81 | 87, 93, 86, 89 |
| `stunt` | 74% | 92% | 74, 67, 63, 74 | 82, 83, 79, 80 |
| `timber` | 78% | 95% | 79, 67, 70, 85 | 89, 88, 88, 92 |

**Any one steep place, never left, saw the leaders more often than the camera did by choosing
among all eight**, on every course, and each steep place beat each low one on three courses of
four. From 30 degrees up a wall 1.1 high hides what runs within 1.6 units of it; from 60 it
hides almost nothing.

**Ways of choosing, played over the same logs** (share in sight, cuts):

| | `grand` | `wide` | `stunt` | `timber` |
|---|---|---|---|---|
| As now | 89%, 5 | 81%, 5 | 71%, 4 | 75%, 6 |
| Judging by a marble's middle, not its top | 90%, 5 | 83%, 4 | 78%, 4 | 81%, 4 |
| Knowing the next two seconds when choosing | 91%, 2 | 92%, 4 | 78%, 3 | 86%, 6 |
| Starting steep, free to go low | 90%, 5 | 83%, 4 | 73%, 4 | 81%, 4 |
| Steep places only | 94%, 2 | 87%, 3 | 81%, 1 | 87%, 2 |

Even told what was coming, the camera free to stand low did no better than one that keeps to
the steep places. So that is what a small field's camera now does (rule 38).

**Measured with it, as drawn:**

| 12 marbles | Leaders in sight, before | Now | Cuts, before | Now |
|---|---|---|---|---|
| `grand` | 84% | 95% | 7 | 5 |
| `wide` | 89% | 87% | 3 | 1 |
| `stunt` | 74% | 78% | 3 | 1 |
| `timber` | 78% | 91% | 5 | 0 |

In stills of the race from the chat on `wide`, at 21 seconds the two leaders are in plain sight
on the spiral, seen from above with its walls round them. A field of 300 stands as it did.

**Not verified:**
- **Nobody has watched it, and this changes the look.** A small race is now seen from 60 degrees
  up, more from above than beside. It shows the marbles; whether it shows the course as well,
  or flattens a drop or a climb, is for an eye. `?steep=0` is the low camera.
- One race a course. `wide` came out two points lower, which is within what two runs of the
  same race differ by; it is not a gain there.
- `stunt` is still hidden a fifth of the time with the shots off: its loop and corkscrew, which
  with the shots on have shots of their own.
- The release courses, `torrent`, `slides`, `machines`, the formats.
- Fields of 17 and over stand low as before; whether 17 to 63 should stand steep was not tried.

**On the site (2026-12-01).** Joel said to deploy. Built here and sent built, from commit
`13a831b`; the page script is `index-WsNvGf2o.js`. The room was not deployed. `reports/`,
`research_notes/`, `ui.html`, `edit.html` and `docs/` answer 404 there.

Checked there in two races, with the shots on and no error in the console:
- From the stand-in chat on `wide`: in a still at 23.8 seconds the leaders are in plain sight
  on the spiral, seen from above. The race camera could see who it went with in 44 of 55 looks,
  with 2 cuts; no late tick.
- Twelve on `grand`: 116 of 131 looks, 2 cuts; 13 late ticks, which is the stall as it began.
  In a still at 38 seconds the leader is in sight in the corkscrew, from above.
- In a still of the first at 19.6 seconds the camera stands well back over leaders that have
  strung out, and the marbles are small again: the camera standing back when one gets away
  (rule 38), not looked into here.
- In that race a showpiece's shot was showing the race in 24 of 37 looks. One race; not looked
  into.

## The small field's camera standing back (2026-12-01)

In a still on the site the camera stood well back over twelve marbles and they were small
again. Rule 38 has it stand back when one of those it goes with gets away.

**Counted first**, with the steep camera, shots off, seed `sa`: how big the first marble is and
how far back the camera stands, ten times a second.

| 12 marbles | First marble, 10th to 90th percentile | Under 30 dots | Camera past its usual distance | The first marble from where the camera looks, median |
|---|---|---|---|---|
| `grand` | 25 to 46 dots | 22% of looks | 27% | 2.8 units |
| `wide` | 31 to 45 | 6% | 12% | 3.2 |
| `stunt` | 27 to 44 | 25% | 19% | 2.8 |
| `timber` | 31 to 48 | 7% | 20% | 2.9 |

When it stood back the first marble was about four units from where the camera was looking,
and the leaders it went with were close together (1.2 to 3.3 units apart). **It is not the
leaders stringing out.** Where the camera looks comes after them at 2.5 a second, so at eight
units a second it is three units behind, and the camera stood back to keep in the picture a
marble that was ahead of where it was looking.

**Tried on `grand`:**

| | Under 30 dots | First marble well inside the picture | Camera's movement changing, 95th percentile | Leaders in sight |
|---|---|---|---|---|
| As it was | 22% | 98.2% | 2.6 units a second in a tenth | 89% |
| Coming after them at 3.5 a second | 8% | 98.8% | 3.1 | 88% |
| At 4 | 5% | 99.1% | 4.1 | 85% |
| At 5 | 2% | 99.8% | 5.5 | 85% |
| Letting them have the middle 75% of the picture, not 60% | 11% | 98.0% | 2.3 | 90% |
| At 5, and 75% | 2% | 99.5% | 4.6 | 86% |

Coming after them faster is what works, and it makes the camera's own movement more sudden:
twice as much at its worst at 5. **Kept: 3.5 a second, and the middle 70% of the picture.**

| 12 marbles | Under 30 dots, before | Now | First marble, median, before | Now | Of the field in the picture, before | Now |
|---|---|---|---|---|---|---|
| `grand` | 22% | 5% | 36 dots | 41 | 4.6 | 4.1 |
| `wide` | 6% | 0% | 37 | 43 | 8.4 | 7.5 |
| `stunt` | 25% | 3% | 35 | 38 | 7.9 | 7.1 |
| `timber` | 7% | 3% | 39 | 43 | 8.6 | 7.9 |

The first marble is well inside the picture in 98 to 100% of looks, as before, and the camera
can see the leaders as often (88 to 92%). The camera's movement changes about a fifth more at
its worst on `grand` (2.9 against 2.6); on `stunt` twice, in a race where it cut twice and had
not before.

**Not verified:**
- **Nobody has watched it.** A camera that comes after the leaders faster follows their starts
  and stops more closely. Whether 3.5 reads as lively or as unsteady is for an eye; the count of
  its movement is a stand-in.
- One race a course, and the before and after are separate races of the same seed.
- **A still that was not explained.** In one race from the stand-in chat on `wide`, at 15.7
  seconds the camera stood far back with the leaders small at the top of the picture. The same
  stretch traced in another such race had the camera at its nearest throughout. The field from
  the chat is different every time, so it could not be run again.
- The fit lets a marble be 70% of the way out from where the camera looks, and the camera then
  looks a fifth under it: one above where it looks can be nine tenths of the way up the
  picture. Seen in that still; the first marble is well inside in 98% of looks or more.
- About one marble fewer of the field is in the picture.
- Fields of 17 to 63, where the camera comes after them part of the way faster.

**On the site (2026-12-01).** Joel said to deploy. Built here and sent built, from commit
`219b0dc`; the page script is `index-MFu7wzdJ.js`. The room was not deployed. `reports/`,
`research_notes/`, `ui.html`, `edit.html` and `docs/` answer 404 there.

Checked there in three races, the shots on, no error in the console, a frame drawn in 1.2 to
1.3 ms at the 95th percentile:
- From the stand-in chat on `wide`: at 16 seconds the leaders are near and can be told apart.
  The race camera could see who it went with in 71 of 83 looks, 1 cut; a shot was showing the
  race in 47 of 47; no late tick.
- Twelve on `grand`: 99 of 114 looks, 2 cuts; a shot 93 of 100; 14 late ticks, the stall as it
  began.
- 300 on `wide`: the pack from the low place it always had; 68 of 77 looks; a shot 74 of 74.

**Seen there, and not looked into:** in a still of the first at 23.3 seconds the three leaders'
names stand at the edge of the spiral and the marbles are not to be seen. They look to be on
its lower turn with the upper turn over them. From above nothing looks under a deck; that is
the price of keeping to the steep places, and how often it is paid was not counted.

## Marbles under a deck (2026-12-01)

In a still on the site the three leaders' names stood at the edge of a spiral with no marbles
to be seen: on its lower turn, under the upper one. The steep camera looks over a wall and
cannot look under a deck.

**Counted**, with the steep camera and the shots off, twelve marbles, seed `sa`: for each of the
camera's eight places at every look, whether it could see the leaders, and for the place it was
in, how far above the marble the first thing in the way was (over 1.5 units: a deck above it;
under: a wall beside it).

| 12 marbles | Leaders in sight | Looks hidden | By a deck above | By a wall | All four steep places blind at once | A low place sees them then |
|---|---|---|---|---|---|---|
| `grand` | 93% | 38 | 22 | 16 | 0.2% of looks | all of them |
| `wide` | 91% | 33 | 9 | 24 | never | |
| `stunt` | 85% | 40 | 28 | 12 | 4.2% | 45% |
| `timber` | 92% | 40 | 26 | 14 | 3.5% | 17% |

A deck above is half to two thirds of what still hides them. But some other steep place nearly
always sees them: it is the camera not having moved yet. Each spell is short, 0.5 to 1.3
seconds, three or four in a race.

**Ways of choosing, played over the logs** (in sight, cuts):

| | `grand` | `wide` | `stunt` | `timber` |
|---|---|---|---|---|
| As now: hidden 0.6 s, then stay 3 s | 94%, 2 | 88%, 3 | 85%, 1 | 92%, 2 |
| Going low when no steep place sees them | 94%, 2 | 88%, 3 | 85%, 1 | 92%, 2 |
| Hidden 0.4 s | 93%, 5 | 89%, 3 | 82%, 2 | 93%, 2 |
| Stay 2 s | 93%, 3 | 88%, 3 | 85%, 1 | 92%, 2 |
| Hidden 0.2 s, stay 1.5 s | 95%, 9 | 98%, 4 | 89%, 3 | 93%, 4 |

Going low gains nothing. Moving sooner gains a point or loses one. Only moving at once and
often does better, and on `grand` it cuts nine times for one point. **The camera has no more to
give here.**

**What was done instead** (rule 41): a marble the course hides is drawn through it, as a flat
disc in its own colour, for a field of 16 or fewer.

- In two pairs of stills on `stunt`, the same moment with and without: behind the outside wall
  of a banked turn, four marbles that were not there are; inside a loop's band, five. The
  marbles in plain sight look the same in both.
- In a still of the loop's shot in a race from the stand-in chat, which had shown names and no
  marbles, each name has its disc.
- First tried 45% paler than the marble's colour: the discs were all nearly white. Kept at 30%.
- A frame still draws in 1.0 to 1.6 ms at the 95th percentile. Races of 12 (with the photo), 30
  and 300 ran without an error; 30 and 300 draw no discs.

**Not verified:**
- **Nobody has watched it, and it is a look.** A marble showing through wood is plain to see
  and is not how a wooden toy behaves. Whether it reads as help or as a fault is Joel's to say.
  `?through=0` turns it off.
- A disc is the marble's first colour only: two marbles that differ in pattern and share that
  colour look alike while hidden. The name over each is what tells them apart.
- Where a marble sits in water or touches a wall, whether an edge of its disc shows. Not seen in
  the stills looked at; not looked for closely.
- Through a stream: a pale flat disc on dark wood should survive an encode better than most of
  the picture, and was not tried.
- Rafts and boats: their marbles are not drawn through anything differently, and those races
  have more than 16.
- The viewer's own marble being followed.

**On the site (2026-12-01).** Joel said to deploy. Built here and sent built, from commit
`9f2116f`; the page script is `index-WrNimMPs.js`. The room was not deployed. `reports/`,
`research_notes/`, `ui.html`, `edit.html` and `docs/` answer 404 there.

Checked there in two races on `stunt`, the shots on, no error in the console, a frame drawn in
1.5 to 1.6 ms at the 95th percentile:
- From the stand-in chat, ten marbles: in a still of the corkscrew's shot at 15.8 seconds three
  marbles inside it show through its wall as discs, each under its name; in another at 21
  seconds, one more. The race camera could see who it went with in 31 of 31 looks; a shot was
  showing the race in 43 of 59; 3 late ticks.
- 300 marbles: no discs, as meant; a shot showing the race in 76 of 76 looks.

## A mode where the player steers (2026-12-01)

Joel sent a reel of a Roblox game, Race Marbles, as an idea for a side mode. Four frames of it
were read; a web search found no page for the game. Each of 50 players is a marble seen from
behind, steering down an obstacle course of five stages; gates give a choice of lane, one safe
and others not; there is a bar of items; between stages a player picks one of several cards
that change the marble for the rest of the run.

Nothing was built. It cannot be played through a stream, which a viewer sees 2 to 10 seconds
late (`docs/design.md`, rule 3 there): it would be a mode of the site, in a visitor's own
browser. One visitor steering against the field as it rolls now needs steering in the
simulation and a camera behind the marble. Many steering in one race needs networking that does
not exist. The courses, names, items and look would be our own (rule 2).

## Everything tried at once, and what it found (2026-12-01)

Seven agents were sent to try everything and change nothing: the tools on every built-in and
saved course, the formats, rafts and the regatta; the Stage on every scenario, every saved
course, fields of 1 to 100 and 62 addresses with options; rounds from the stand-in chat and the
Deck; the front page, the Your marble page, the editor, the UI sheet and the site's status
codes. Each fault they reported was then checked by running it or reading its code.

**Faults confirmed, and what was done:**

| Fault | Cause | Now |
|---|---|---|
| A relay's podium was three runners of the winning team | `standings` lists every marble team by team | A format says who is on its podium; a relay's is the last runner of each of the first three teams. In the browser: no. 12, no. 10, no. 11, three teams of four |
| Raft Rush and the Regatta never ended on the Stage | The worker said `over: false` for both, always | Both end as a marble race does (`ended`). In the browser: clock held at 0:34.8 and 0:41.7, three on the podium |
| The visitor's chat box was not sent by Enter | A form with two text boxes and no button | Enter sends it. Typed `!play` and Enter in the browser: the line is in the chat, once, and the box is empty |
| A lobby that opened by itself ignored the length chosen on the Deck | The length was used for the one lobby the Deck opened | It is kept. On the Deck: 15 s chosen, and the lobby after the race ran 15 s |
| The vote board said "no votes" beside votes | Shown whenever nothing was called | With votes cast it says "not run", a working word. Read in code only: the case was not made to happen |
| A Deck's event buttons were all live in a race | The Deck was not told what the course could run | The channel tells it (`can`). On the Deck, racing `wide`: tailwind and lowGravity live, openGate, flood and fans not |
| "1 marbles" on the title plate | | "1 marble" |
| `?engine=toString` was taken as an engine | Looked up with `in` | Looked up as its own name |
| `npm run race -- --scenario bogus` crashed with a TypeError | | race, finish and story name it and list the scenarios |
| `npm run skip` failed one check of 11 | Below | Passes |
| Twelve marbles on `grand` were reset 19 times in eight races | Below | None, with the stall rule and a taller hairpin wall; `grand` itself does not have the wall yet |

**Reported and not faults:** step times at 300 over budget (the machine was busy: quiet, the
bench has no step over a frame, `grand` is 7.7 to 8.0 ms at the 99th percentile and `timber`
8.6 to 8.7, both under what is recorded); `stunt` ending with marbles not home (`Race.over`,
rule 14: the race tool has nobody unfinished); result files not saying how big the field was
(they do; they do not say which shake).

### The skip check

Its clean race had 23 of 24 home in the 90 seconds it allowed. The track ends in 26 units of
dead-level floor one marble wide, which no course has. Most of the field is carried over it and
the last few cross it on the shake alone, at half a unit a second.

| 24 marbles, seed `clean` | 21 home by | Last home | Resets |
|---|---|---|---|
| The shake as it was (`shake: all`) | 73 s | 83.6 s | 39 |
| Rule 31 | 47 s | 94.8 s | 5 |
| Rule 31 and rule 42 | | 104.8 s | 17 |

The check was given two minutes. It is a limit on a track made to confuse the progress rules,
not a measure of a race.

### Twelve on `grand`

Every reset of eight races of twelve (seeds `report-0` to `report-7`), by where the marble was:
the last peg field 9 and the pen before it 2, all "stuck"; the balcony's hairpin 8, all falls.
Two races of 300 had 8 resets, none in those places. A marble of twelve was reset fifteen
times as often as a marble of 300.

**The last pegs.** Traced a quarter of a second at a time. The marble comes off the helix at
8.5 units a second, alone, and meets the first peg row at that speed; a field of 300 reaches
the same row in a queue. It is thrown back two or three units up a floor that falls 1.4 in 10,
comes to rest against a wall, and rolls back. It passes where it had got to four to six seconds
after it first got there. The stall rule counts from the furthest a marble has been and allows
four seconds: every one of these was sent to its checkpoint while moving at one to four units
a second, within a unit and a half of that point.

| Tried, twelve marbles, eight races | Stuck at the pen and last pegs | Falls at the hairpin |
|---|---|---|
| As it was | 11 | 8 |
| Felt across the pen, 2 units | 5 | 8 |
| The same, 3 units | 4 | 8 |
| And felt before the balcony, 4 units | 4 | 3 |
| The last peg field falling 3 in 10 | 3 to 5 | 1 |
| Falling 5 in 10 | 19 marbles fell off the pen | 3 |
| The stall limit 6 s for every marble | 1 | 8 |
| 8 s for every marble | 0 | 8 |
| 8 s for a marble thrown a unit back, 4 s for the rest (kept) | 0 | 8 |

Felt does little because a fast marble is in the air over it: it leaves the banked helix 0.4
above the floor of the pen and lands six units on, and it jumps the slope change into the
narrows. A longer limit for every marble moved every race of 300, since the same number sets
when a queued marble is let off; the limit for a thrown-back marble alone does not.

**The rule kept, on every course** (17: six built in, eleven saved):

| | Courses whose races came out identical | Stuck resets, before | After | Unfinished, before | After |
|---|---|---|---|---|---|
| Twelve marbles, four races each | 12 | 8 | 1 | 0 | 0 |
| 300 marbles, one race each | 12 | 8 | 3 | 31 | 23 |

At 300 the five that changed are `water`, `river`, `machines-release`, `river-release` and
`water-release`. Resets over all 17 went from 80 to 75. **A result recorded on those five
before 2026-12-01 was raced with the old rule; `grand`, `wide`, `stunt`, `machines`, `climb`,
`timber`, `torrent`, `slides`, `batches` and the other three `-release` courses came out the
same, marble for marble, in the race tried.**

**The hairpin.** The marble comes down the upper deck at 9.9 units a second, meets the outside
wall where the turn begins, goes 1.1 units up it and over: the wall is 0.6. Twelve also fall
there on `climb`, `river`, `climb-release`, `river-release` and `timber` (one to three in four
races), and 300 do on several (one to nine a race).

| `grand`, twelve marbles, eight races, with the stall rule | Falls at the hairpin | All resets |
|---|---|---|
| The wall as it is, 0.6 | 8 | 8 |
| As tall as a sweeper's, 1.1 | 3 | 3 |
| 1.6 | 0 | 0 |

With the wall at 1.6, two races of 300 on `grand` had 9 resets against 8, nobody unfinished,
the first home at 90.8 and 93.2 s against 92.6 and 93.3, and steps of 8.2 to 8.4 ms at the 99th
percentile against 8.0 to 8.2.

The wall is an option of the balcony (`turnWall`) that no course asks for.
`docs/spikes/trials/grand-twelve.json` is `grand` with it. **`grand` is as it was**: putting the
wall in moves what is recorded on it from the hairpin on, and the other balcony courses would
want it too. That is Joel's to say.

**Not verified:**
- **Nobody has watched any of it.** Every check was a script reading numbers or the page's text.
- One race of 300 a course for the stall rule, and four of twelve. "Identical" is of those races.
- The taller wall at 300: two races, on one course. Nothing of how it looks: a wall a unit
  taller round a hairpin is in the way of a camera that stands low, and the cameras were not
  tried against it.
- Whether eight seconds is ever too long: a marble thrown back into a place it cannot leave
  waits four seconds more for its reset. None was seen.
- "not run" on the vote board, and the Deck's buttons against a room on the server: the room
  has not been given the change (rule 21), and until it is the buttons stay as they were.
- Reported by the agents and not looked into (the first two were, on 2026-12-02: see "Votes
  and the meter with a dozen marbles"): a full hype meter calling an event the Stage
  could no longer run; votes seldom opening by themselves in a small field; a reloaded Stage
  losing its lobby and race; `torrent` the weakest course for the race camera (leaders in sight
  72 to 76% of the time); shots on `grand` showing the race 64 to 81% of the time with one to
  three marbles; `?course=nosuch` leaving an uncaught error under its message;
  `?scenario=nosuch` racing `wide` without a word; the UI sheet's tower hidden under 700 px and
  a thirteen-letter name cut by 6 px there; in the editor, `?course=grand` putting `grand` in
  the name box so that Save would write over it, "Save *" staying after an undo, a gap's `RULE`
  line printed twice, and no check for rule 16.
- OBS, a phone, a weaker machine, sound, the frame rate, saving in the editor, a real chat.

## The taller hairpin wall in `grand` (2026-12-01)

Joel said to put it in. `courses/grand.json` has `turnWall: 1.6` on its balcony, and the trial
copy is gone: the course is the trial that was kept.

| `grand` | Before | With the wall |
|---|---|---|
| Twelve marbles, eight races: resets | 19 before the stall rule, 8 after it, all falls at the hairpin | 0 |
| First home, last home (means) | 68.3 s, 83.8 s | 66.7 s, 83.2 s |
| Unfinished, `RULE` lines | 0, none | 0, none |
| 300 marbles, two races: resets | 2 and 6 | 3 and 6 |
| First home | 92.6 and 93.3 s | 90.8 and 93.2 s |
| Ninety in a hundred home | 117.6 and 119.8 s | 117.9 and 120.6 s |
| Unfinished | 0 | 0 |
| Order settled at the board, the hairpin, the lower deck | 0.50, 0.88, 0.96 | 0.52, 0.89, 0.96 |
| Start order kept to the finish | 0.03 and 0.15 | 0.12 and 0.11 |
| Steps, 99th percentile | 8.5 and 6.9 ms | 8.1 and 8.5 ms |
| 300 marbles, five races (`npm run story`): first home | 90.1 s | 91.5 s |
| Resets a race | 6.8 | 5.2 |
| Third and tenth behind the winner | 1.51 and 3.2 s | 0.71 and 2.2 s |

On the Stage, twelve marbles, seed `wall`: the race camera could see the leaders in 139 of 154
looks (90%), against 130 of 146 (89%) without the wall; a showpiece's shot was showing the race
in 106 of 123 looks (86%), against 109 of 126 (87%). No error on the page. The course is drawn
from the surface the marbles roll on, so the wall that is raced is the wall that is drawn.

`race-latest-course-grand.json` and `story-latest-course-grand.json` are of the course with the
wall. **What is recorded on `grand` before this, from the hairpin on, was raced without it.**

**Not verified:**
- **Nobody has looked at it.** The wall is a unit taller round a hairpin a camera passes; the
  counts say the cameras see as much, not what the wall looks like.
- Two races of 300 and eight of twelve, one seed on the Stage.
- The other balcony courses (`climb`, `river`, `timber` and the `-release` copies) have the
  same fall with twelve, one to three in four races, and do not have the wall. The built-in
  ones are in code (`src/core/courses.ts`) and what is recorded was measured on them (rule 6).
- The site has none of today's changes.

## The day's fixes on the site (2026-12-01)

Joel said to deploy. Built from `300e0dc` and put on https://marblewood-proto.vercel.app by hand;
the page's script is `index-DTmTyffr.js`. The room was not touched: it is the version it was.

- `/`, `?deck=1`, `?marble=1`, the script and the wooden pieces' manifest answer 200. `reports/`,
  `research_notes/`, `ui.html`, `edit.html`, `docs/` and `courses/grand.json` answer 404.
- On the site, in Chrome: a field of one reads "1 marble" and `?engine=toString` is `compat`;
  Raft Rush with 60 held its clock at 0:34.3 with three rafts on the podium; a relay of twelve
  ended with no. 12, no. 10 and no. 11 on the podium, three teams; twelve on `grand`, seed
  `wall`, all came home with no reset, the first at 49.7 s, as on this machine. No error in the
  console. The wooden pieces are on (`ui: wood`).

**Not verified:**
- **Nobody has watched it.** One still was looked at, of the leaders on a sweeper.
- On the site: the chat box, the vote board, the regatta. They were tried on this machine.
- The Deck's buttons and the lobby's length on the site work for a Stage in the same browser
  only. Through the room they wait for the room to be given the change, which is Joel's word
  and his terminal.
- The Chrome tab was not in front for the whole of the `grand` race, so what its cameras saw
  was not counted there.

## The taller hairpin wall in the other courses that needed it (2026-12-01)

Joel said to put it in the others. Twelve courses besides `grand` have a balcony, not the five
named when he was asked. The wall went into the five where marbles fell at the hairpin: `climb`
and `river` (built in, `src/core/courses.ts`), `timber`, `climb-release` and `river-release`.
The other seven were raced and nothing fell at theirs, so they are as they were.

**The wall alone**: the same code and the same seeds (`report-N`), with the wall and without.

| | Twelve, eight races: falls at the hairpin | All resets | 300, two races: falls at the hairpin | All resets |
|---|---|---|---|---|
| `climb` | 1, then 0 | 1, then 0 | 12, then 0 | 18, then 2 |
| `river` | 5, then 0 | 5, then 0 | 2 and one stuck, then 0 | 5, then 3 |
| `timber` | 5, then 0 | 8, then 1 | 1, then 0 | 13, then 11 |
| `climb-release` | 5, then 0 | 5, then 0 | 12, then 1 | 22, then 5 |
| `river-release` | 5, then 0 | 5, then 0 | 7, then 0 | 16, then 11 |

| Means | Twelve: first home | Last home | 300: first home | Ninety in a hundred home |
|---|---|---|---|---|
| `climb` | 50.5, then 51.6 s | 65.3, then 64.5 s | 63.0, then 63.4 s | 96.2, then 94.5 s |
| `river` | 48.7, then 49.2 | 61.7, then 60.2 | 58.9, then 57.4 | 96.8, then 95.7 |
| `timber` | 67.7, then 67.8 | 79.1, then 79.1 | 91.9, then 91.6 | 115.8, then 115.8 |
| `climb-release` | 65.9, then 64.1 | 76.7, then 75.7 | 96.3, then 94.9 | 117.0, then 116.7 |
| `river-release` | 65.2, then 60.6 | 73.4, then 70.4 | 94.5, then 95.3 | 120.6, then 121.4 |

Nobody of twelve was left unfinished either way, and no course has a `RULE` line. On `timber`
the two falls of twelve from the upper deck went with the hairpin's; one fall at the cascade is
left. A race does not come out the same with the wall even where nobody fell: the first three
home are different marbles in every race tried.

**Not home when the race was called** (rule 14), 300 marbles: on `climb`, five races, 13
without the wall and 8 with; on `river`, two races, 30 and 34; nobody on the other three.

**The balcony's skip.** The wall alone, 300 marbles: on `climb`, five races, 8.4 marbles a race
took a skip without the wall and 13.8 with it; on `climb-release`, five races, 13.4 and 13.8;
on `timber`, two races, 32.5 and 31.5. On `climb` about as many more skip as used to fall at
the hairpin (six a race). Where they go over was not traced. **Twenty races say there is no
rise: see the section after the next.** The new recorded files show fewer
skippers than the files they replace (`climb` 11.9 a race against 18.5, `climb-release` 13.8
against 21.2): that is whatever else changed since those were made, not the wall.

**The seven left as they are** (`wide`, `water`, `batches`, `slides`, `torrent`, `wide-release`,
`water-release`): twelve marbles, eight races each, were not reset once on any of them. 300, two
races each: no fall at a hairpin; resets elsewhere 1, 3, 2, 7, 7, 7 and 12 (six of `slides`'
seven from the upper deck, which is the balcony's risk and not the hairpin).

**On the Stage**, seed `wall`, one race each way:

| | Race camera could see the leaders: without the wall | With | A shot was showing the race: without | With |
|---|---|---|---|---|
| `climb`, twelve | 153 of 159 looks, 96% | 159 of 162, 98% | 26 of 29 | 25 of 28 |
| `river`, twelve | 99 of 117, 85% | 112 of 117, 96% | 58 of 58 | 61 of 61 |
| `timber`, twelve | 145 of 148, 98% | 155 of 163, 95% | 98 of 116, 84% | 88 of 89, 99% |
| `climb`, 300 | 271 of 278, 97% | 274 of 287, 95% | 57 of 57 | 56 of 56 |

No error on the page in any of them. With the wall, 300 on `climb` were reset twice in that
race; without it, 16 times.

**The recorded files are of the courses with the wall**: `race-latest-climb.json` and
`race-latest-river.json` (ten races of 300 each), `race-latest-course-timber.json` (two),
`race-latest-course-climb-release.json` and `race-latest-course-river-release.json` (five each),
and the five `story-latest` files (five races each).

| Recorded now, 300 marbles | Races | First home | Ninety in a hundred | Resets a race (was) | Unfinished | Skippers a race | Story: first home, resets a race |
|---|---|---|---|---|---|---|---|
| `climb` | 10 | 62.0 s | 94.9 s | 1.1 (3.8) | 0 | 11.9 | 61.9 s, 1.0 |
| `river` | 10 | 57.8 | 95.6 | 1.9 (8.6) | 0 | 34.1 | 57.3, 1.8 |
| `timber` | 2 | 91.6 | 115.9 | 5.5 (6.5) | 0 | 31.5 | 92.0, 5.6 |
| `climb-release` | 5 | 95.6 | 117.2 | 3.8 (7.2) | 0 | 13.8 | 95.5, 3.8 |
| `river-release` | 5 | 94.0 | 121.1 | 6.8 (9.8) | 0 | 29.0 | 94.0, 6.8 |

The race reports were run twice and came out the same race for race. Order
settled at the upper deck, the hairpin and the lower deck: `climb` 0.91, 0.92, 0.97; `river`
0.93, 0.93, 0.96; `timber` 0.70, 0.85, 0.95; `climb-release` 0.43, 0.43, 0.45; `river-release`
0.54, 0.54, 0.55.

**Step times are not a clean measure today.** At the 99th percentile the new race reports read
6.9 to 8.7 ms on `climb`, 6.9 to 9.1 on `river`, 10.6 and 10.8 on `timber`, 7.4 to 10.4 on
`climb-release` and 7.2 to 7.7 on `river-release`. `timber` without the wall, raced in the same
hour, read 10.4 to 12.9 ms, where a quiet machine gave 8.6 to 8.7 earlier in the day; with the
wall, 10.8 to 13.5, and one race at 116 ms. No cost of the wall can be told from that.

**The files they replace were older than the wall in more than the wall**: `climb`'s and
`river`'s race reports were of 2026-11-24, with the shake as it was (rule 31) and the stall rule
as it was (rule 42). The table above is the wall's doing; the difference between an old file
and a new one is all three. The other files of these courses (`-cards`, `-events`,
`-nopickups`, `-wood`, the `finish-latest` and the `story` trials with a tailwind or a push)
were not made again and are of the courses without the wall. **What is recorded on these five
before this, from the hairpin on, was raced without it.**

**Not verified:**
- **Nobody has looked at it.** One still was taken, of 300 on `climb` away from the hairpin.
- The cameras: one race each way. The differences are within what one race differs from another.
- Two races of 300 each way for the wall alone, and eight of twelve.
- What the wall costs a step, if anything: the machine was busy (above).
- Why more marbles skip on `climb` with the wall. (They do not: twenty races, below.)
- The site had `grand`'s wall and not these. It was given them the same day (below).

## The five courses' wall on the site (2026-12-01)

Joel said to deploy. Built from `e955368` and put on https://marblewood-proto.vercel.app by hand;
the page's script is `index-DFbbj-6_.js`. The room was not touched: it is the version it was.

- `/`, the scripts and the wooden pieces' manifest answer 200. `reports/`, `research_notes/`,
  `ui.html`, `edit.html`, `docs/`, `CLAUDE.md` and `courses/grand.json` answer 404. The courses
  the site serves have the wall: four saved ones and the two built in.
- On the site, in Chrome, twelve marbles, seed `wall`, one race each of `climb`, `river`,
  `timber`, `climb-release` and `river-release`: all twelve home and no reset in any. No error
  in the console. The wooden pieces are on (`ui: wood`).
- 300 on `climb`, seed `wall`: all 300 home, 2 resets, the clock held at 1:11.8. The build
  before this one (`300e0dc`, still at its own address), raced beside it for the same 50
  seconds, had 16 resets where this one had 2, as on this machine.

**The machine was busier still** (Unity, two game builds and Roblox Studio running; the
processors at 91%). The first race of 300 on the site ran at half pace, steps at 13.5 ms in the
middle and 56 at the 95th percentile. A race in Node at the same moment read 23.9 ms at the 99th
percentile without the wall and 15.8 with it, where the same races read 10 to 12 an hour before.
Raced again a few minutes later, the old build and the new one side by side: steps of 6.2 and
9.4 ms (middle, 95th) on the old, 6.0 and 8.2 on the new, and the same number of ticks in the
same time. So the slow race was the machine, and nothing here says the wall costs a step.

**Not verified:**
- **Nobody has watched it.** One still was looked at, of 300 on `climb` before the balcony.
- The Chrome tab was not in front, so it drew about a frame a second and what the cameras saw
  was not counted on the site. They were counted on this machine (above).
- One race a course on the site, one seed.
- `timber`'s first race on the site read steps of 12.6 ms at the 95th percentile with twelve
  marbles; raced again it read 1.5. Taken as the machine, not traced.
- What the wall costs a step on a quiet machine.

## The skips on `climb` with the wall: there is no rise (2026-12-01)

Joel said to trace why more marbles skip on `climb` with the taller hairpin wall. Twenty races
of 300 each way (seeds `report-0` to `report-19`), every skip and every reset logged with where
the marble left the floor and where it came down:

| A race of 300, mean and its standard error | `climb`, no wall | `climb`, wall | `climb-release`, no wall | `climb-release`, wall |
|---|---|---|---|---|
| Skips counted | 10.2 ± 1.1 | 11.3 ± 1.1 | 12.4 ± 0.9 | 12.8 ± 1.2 |
| Over the low wall, 2 to 10 units along the upper deck | 2.8 ± 0.4 | 3.0 ± 0.4 | 3.0 ± 0.4 | 3.1 ± 0.4 |
| Off the upper deck's last four units, to the lower deck | 2.6 ± 0.7 | 3.3 ± 0.7 | 4.0 ± 0.7 | 4.3 ± 0.9 |
| Counted round the hairpin | 4.8 ± 0.7 | 4.9 ± 0.6 | 5.4 ± 0.6 | 5.4 ± 0.8 |
| Falls at the hairpin and the deck's end | 9.1 ± 1.1 | 0.1 ± 0.1 | 8.8 ± 1.0 | 0.3 ± 0.1 |
| Resets anywhere else | 0.9 ± 0.2 | 1.1 ± 0.2 | 2.4 ± 0.4 | 3.1 ± 0.4 |

**The wall changes the falls and nothing else that twenty races can tell.** The 8.4 and 13.8 of
five races were a low five and a high five: a race of 300 on `climb` has from 1 to 19 skips
(standard deviation 5), so a mean of five is good to about ± 2, and the four fives of each
twenty read 8.4, 10.2, 9.2, 12.8 without the wall and 13.8, 10.0, 10.6, 10.6 with it. The
marbles that fell do not go over the inside instead. They stay on the course.

**What fell, with 300, was squeezed out, not thrown.** The falls come while the pack is in the
hairpin (one of 182 before 34 s), from marbles leaving the floor at 4.8 units a second with ten
others within a unit and a half. Twelve fall there by speed (9.9 units a second, above); 300 by
the crowd. The same wall stops both.

**What the count of skips is made of.** With the wall, on `climb`:

| | Share of the skips counted | Gains | Moved, straight | Off the floor |
|---|---|---|---|---|
| Over the low wall, mid-deck: the gamble the balcony is for | 27% | 18 units | 2.2 | 0.6 s |
| Off the deck's last four units, by the hairpin | 29% | 9.6 | 1.5 | 1.0 s |
| Counted round the hairpin | 44% | 3.9 | 2.1 | 2.1 s |

The last are mostly not skips. Six more races, measuring the path each marble travelled while
off the floor and whether another marble was under it: of 39 counted round the hairpin, 34 were
riding on another marble for half that time or more, their path was 3.6 units to the straight
line's 2.1, and 8 are still skips when the gain is set against the path. A marble carried on
the pack round a bend this tight is off the floor (it touches no track), comes down four units
on by the track's middle, and has moved two in a straight line: the skip rule (`progress.ts`,
a gain over 1.5 times what was moved) reads the bend as a shortcut. Of 25 off the deck's end,
22 are still skips by the path and 4 were riding; of 18 mid-deck, all 18 and none.

So about two in five of the skippers counted on `climb` did not skip (34 of 82 in those six
races), and what the reports call skippers there (11.9 a race recorded) is nearer 7, or 2.3% of
the field, under the 3% the bounds ask for. **The rule was not changed**: with skips legal a counted skip does nothing to a
race (it is in the reports, the editor's measure and the debug HUD), and changing how it is
counted moves the skippers recorded on every course with a tight bend and a pack. Joel, asked
the same day whether to change it: no, keep it.

**Not the cause, though looked at:** how full the hairpin is. The pack there is as big with the
wall as without (118 to 145 marbles in the deck's last six units and the hairpin, the same
number race for race in five races), stays as long and passes at the same 17 marbles a second. On `climb` the
hairpin holds about 70 marbles for 16 seconds and on `climb-release` for 8, one race each: the
lift backs `climb`'s field up behind it.

**Not verified:**
- That the wall changes the skips by nothing: twenty races each way would show a difference of
  three a race and would not show one of one.
- The marbles off the deck's end were not followed further than the counts above: whether they
  go over the low wall's last two units, where it rises, or over the full wall on the pack's
  back.
- The other balcony courses' skippers were not taken apart this way. `timber` and `river`
  record 30 and more a race.
- What measuring by the path would do to the skip check (`npm run skip`) or to a race with
  skips off, which only that check is.
- Nobody has watched it.

## Votes and the meter with a dozen marbles (2026-12-02)

Two of the faults the agents reported (2026-12-01), looked into: votes seldom opening by
themselves in a small field, and a full meter calling an event the Stage could no longer run.
Both were made to happen without a page: a scratch script runs the channel, the stand-in chat
and a real race on a made-up clock, as the Stage's session does, at the Stage's pace. Twelve
marbles from 20 made-up viewers, eight races a course. Times here are real seconds (rule 32)
unless they say otherwise.

**Votes: a vote is two thirds as long as a short race.**

| Twelve marbles, eight races | First home | Races with a vote, clock 15 s (as it is) | Clock 10 s | Clock 8 s |
|---|---|---|---|---|
| `wide` | 29 to 37 s | 1 | 7 | 8 |
| `climb` | 32 to 39 s | 1 | 7 | 8 |
| `grand` | 45 to 54 s | 8 | 8 | 8 |
| `timber` | 46 to 54 s | 8 | 8 | 8 |
| `torrent` | 55 to 61 s | 8 | 8 | 8 |

- A vote's clock runs 15 s, votes are counted for 8 s more, and its event is announced for 3: 26 s
  in all. None opens in a race's first 5 s. On `wide` and `climb` that leaves a few seconds
  in which one can open, and in some races none.
- **The Stage's reckoning of how long until the first is home reads low early in a race.** It
  takes the leader's pace so far as its pace to the line, and the start is the fastest part of a
  course. At 5 s it read 22 to 27 s on `wide` where 25 to 30 were left, and 22 to 27 on `climb`
  where 30 to 32 were (four races of each); with 170 marbles on `climb-release`, 21 to 25 where
  51 to 54 were. So at the moment a vote could open, the channel reckons there is no room.
- **Then the meter takes the turn.** It needs six of a dozen and is full 7 to 22 s in. With no
  vote open it calls its event at once, nothing can be called for about 12 s after, and by then
  there is no room for a vote by any reckoning.
- On the three longer courses every race had one vote, opened at 5 s and closed at 28. The meter,
  full at 7 to 13 s, waits behind the vote, its event and the cooling: it calls at 40 s. One
  vote and one meter's event a race, never two votes. (Once, on `torrent`, the meter was full
  at 4.5 s, called first, and the vote opened at 17 s.)
- With 167 to 178 marbles from 180 viewers (`grand`, `timber`, `climb-release`, three races
  each) it is the same: one vote at 5 to 11 s, the meter's event at 40 to 46.
- In the browser, once: twelve on `grand` from the stand-in chat. A vote opened about 6 s in,
  read "counting", closed 3 against 8, and the signboard read `tailwind ...` and then
  `tailwind`. All twelve home, no error on the page.

**Nothing about a vote's length was changed here** (it was afterwards, on Joel's word: the
section after this). The clock is one of the numbers Joel has not set against a real chat (rule 24). At 10 s a viewer ten seconds behind the Stage still has eight to
vote in; at 8 s, six. Also seen and left: the room a vote needs counts the announcement as 3
real seconds, and at the Stage's pace it is 2.1.

**The meter's fault was "open gate", and it was nearly always a dud.** A gate can be called open
from when half of what it waits for is at it until it lifts by itself. The event is announced
for 3 s of the simulation before it acts, and it then lifted whichever gate could be lifted at
that moment. The seconds in this table are the simulation's.

| How long "open gate" could be called for, a gate | Twelve marbles, three races | 300 marbles, one or two races |
|---|---|---|
| The built-in `wide`, `water`, `river`, `stunt`; `batches` | 0.4 to 5.5 s | Never: the gate's longest wait is up before half are there |
| `climb` | 1.0 to 1.7 s | 1.2 s |
| `grand`, `timber`, `torrent`, `slides` | 0.1 to 3.3 s | 2.8 to 11.6 s |
| The six `-release` copies | 0.3 to 8.5 s | 0.1 to 15.8 s |
| Share of that time in which the gate lifted by itself inside the announcement | 74 to 100% on every course but `stunt-release` (55%) | 20 to 80%, and all of it on `climb` |

A dozen marbles reach a gate inside two seconds, so the gate had lifted before the announcement
was over and the event came to nothing: the signboard said so, nothing happened, and a meter
that had called it was spent. In 40 races from the stand-in chat it happened once (`climb`, the
meter at 10.3 s). With 300 on `timber`, called at the first moment it could be: two calls of
four did nothing.

**What was done** (`src/core/world.ts`, `events.ts`, `channel.ts`):

- **A gate the crowd has called open is the event's.** It stays down until the announcement is
  over and lifts then, whatever arrives meanwhile.
- **It is offered only while the gate is not about to lift by itself**: at the rate marbles have
  come to it so far, enough will not be there before the announcement is over, nor its longest
  wait. No new number.
- **A vote does not offer it** (`PASSING` in `events.ts`). A vote lasts 23 s and the gate would
  be up before the votes were counted. A full meter and a host still call it.

| Called whenever it could be | Before | Now |
|---|---|---|
| Twelve, three races on each of 16 courses: calls | 90 | 17, on nine courses; none on `wide`, `water`, `climb`, `stunt`, `batches`, `slides`, `torrent` |
| Calls that did nothing | Most (above) | 0 of 17 |
| 300 on `timber`, two races: calls that did nothing | 2 of 4 | 0 of 4 |
| 300 on `grand`, `timber`, two races: each gate lifted | | 6.8 to 8.8 s sooner than alone; first home 7 to 8 s sooner |
| 300 on `climb-release`, `wide-release`: the later gates | | 9 to 13 s sooner; first home 11 to 12 s sooner |
| 300 on `climb` | Callable 1.2 s | Not callable |

Nobody was left unfinished by a call (`climb` has one of 300 either way). Resets with 300, alone and then called: 9 and 9, 11 and 10, 5
and 8, 12 and 1. The channel alone, told that tailwind, low gravity and a gate could be called:
its vote offered the two and not the gate; told only tailwind and a gate, it opened none.

**What is left of it with twelve:** where "open gate" is still offered, the gate would have
lifted by itself a second or two later anyway, and held for the announcement it lifts up to 3 s
*later* than alone. On `grand`, every gate called, the first was home at 71.2 s of the
simulation against 66.0 (three races, and the races differ from the first gate on). The
reckoning is rough: one marble well ahead of the rest makes the rate look slow.

**Not verified:**
- **Nobody has watched any of it.** One race in the browser, read as text.
- The Stage refusing an event the channel called (a word a second old) was looked for and not
  seen in about 170 races. It can still happen; the agents' report may have been that.
- The stand-in chat's keenness is made up, and so is every count of votes and when a meter fills.
- Eight races a course, one seed of chat. Twelve marbles and 300; nothing between.
- `npm run race -- --events` at 300, and the recorded `-events` files, which are of open gate as
  it was.
- The room on the server has none of this (rule 21), nor has the site.

## A vote's clock is 10 s (2026-12-02)

Joel, asked whether to shorten it from 15: yes. `voteSeconds` is 10; votes are still counted
for 8 s after, so a vote and its announcement take 21 s where they took 26. Raced again with
the gate changes in, the same way: twelve marbles from 20 made-up viewers, eight races a
course, real seconds.

| Twelve marbles, eight races | First home | Races with a vote | It opened at | Votes cast | The meter's event |
|---|---|---|---|---|---|
| `wide` | 30 to 35 s | 7 (was 1) | 5 s | 7 to 11 | 35 s in six races, 22 s in one, never in one |
| `climb` | 32 to 37 s | 7 (was 1) | 5 to 6 s | 6 to 11 | 35 s in seven, 10 s in one |
| `grand` | 44 to 51 s | 8 | 5 s, once 17 | 6 to 12 | 35 s, once 4.8 |
| `timber` | 44 to 50 s | 8 | 5 s | 6 to 11 | 35 s |
| `torrent` | 54 to 59 s | 8 | 5 s | 6 to 11 | 35 to 37 s |

- The race in eight with no vote, on `wide` and on `climb`, is one where the reckoning read
  under 21 s at 5 s and the meter then called first.
- **On the two short courses the meter's event now comes as the first marble is home or just
  after** (35 s against 30 to 37): it acts on the back of the field. Before, it came at 8 to 22 s
  in the seven races of eight that had no vote.
- With 172 to 177 marbles from 180 viewers on `grand`, three races: a vote at 5 s every race, 72
  to 81 votes cast where 90 to 100 were at 15 s, the meter's event at 35 s.
- No event was refused and no "open gate" did nothing, in 43 races.
- In the browser, once: twelve on `wide` from the stand-in chat. The board came up 5.7 s into
  the race reading `10 s`, counted down, read "counting" for 8 s, closed 2 against 8; the
  signboard read `tailwind ...` then `tailwind`, and 6 s after it was gone `lowGravity ...`,
  the meter's. All twelve home, no error on the page.

**Not verified:**
- **Whether 10 s is long enough for real viewers.** The stand-in votes at a made-up rate and
  sees the Stage with no delay; a viewer ten seconds behind has eight seconds, by arithmetic.
- Nobody has watched it. One race in the browser, read as text.
- Eight races a course, one seed of chat; twelve and about 175 marbles, nothing between.
- The room on the server still has a 15 s clock (rule 21). The site was given this the same
  day (below).

## The 10 s vote and the gate changes on the site (2026-12-02)

Joel said to deploy. Built from `f3c3947` and put on https://marblewood-proto.vercel.app from
built files, as before. The page's script is `index-ZIS4lsM9.js`. **The room was not touched**:
it has the 15 s clock, the old "open gate", and a vote that may offer it. A Stage with no room
in its address has the channel in its page, so the front page's races and `?chat=fake` have the
changes; a Stage reached through the Deck on the site has the room's.

- The build: 199 files, 18 MB: the page, 17 scripts and styles, 7 fonts, the kit, 6 models, the
  four wooden pieces. No `ui.html`, `edit.html`, `docs`, `reports` or course files.
- On the site: the page and its script 200; `ui/wood/manifest.json` 200; `reports/`,
  `research_notes/`, `ui.html`, `edit.html`, `docs/`, `CLAUDE.md`, `courses/grand.json`,
  `docs/spikes/RESULTS.md` and `src/core/tuning.ts` all 404. The tuning script served reads
  `voteSeconds:10`.
- Twelve on `wide` from the stand-in chat, on the site: the board came up about 6 s into the
  race reading `10 s`, counted down, read "counting" with late votes still landing, and closed 5
  against 7; the signboard read `tailwind ...` and then `tailwind`. The wooden look was on.
- Twelve on `grand`, the same way: a vote from about 6 s to 24 s, `tailwind` on the signboard
  at 25 s, and 6 s after it had gone `lowGravity`, the meter's.
- No error on either page.

**Not verified:**
- **Nobody has watched it.** Both races were read as text, in a tab that was not in front.
- How many came home on `wide` was not read in time. On `grand` ten of twelve were home when the
  looking stopped, 62 s into the race; whether the last two came home was not seen.
- The console was listened to from just after each page loaded, not from before.
- "Open gate" was not called in either race, so the change to it was not seen on the site.
- The room, a real chat, OBS, a phone.

## The cameras on `torrent`, and on `grand` with one to three marbles (2026-12-02)

Two more of the agents' reports (2026-12-01): `torrent` the weakest course for the race camera,
and the shots on `grand` showing little of a race of one to three. Both were made to happen,
in the browser pane with `?drawtime=1`, one race a case.

**Where the looks that saw nothing were.** `stats().views` says how often the race camera could
see the leaders; it did not say where it could not. `stats().unseen` now does: how far round the
course the first of those watched was at each such look, which place the camera stood in, and
each shot's own count.

| Looks that saw nothing | All | In the helix | At the bowl's pan and the line |
|---|---|---|---|
| `torrent`, twelve, seed `cam` | 43 of 207 | 20 | 18 |
| `torrent`, twelve, seed `cam2` | 34 of 204 | 28 | 3 |
| `grand`, one marble | 30 of 137 | 19 | |
| `grand`, two | 38 of 132 | 26 | |
| `grand`, three | 20 of 121 | 9 | |

- **A helix.** A marble goes round one in about five seconds. Each place the race camera may
  stand in is on the marble's side of the helix for a quarter of a turn, and a place is held
  three seconds at the least: the camera was always a turn behind. Letting it stand low
  (`?steep=0`) did nothing: 27 looks in `torrent`'s helix saw nothing, against 20.
- **A bowl.** The field falls through the hole into a pan under the bowl and runs out to the
  line. From above, the bowl is in the way: `torrent`'s finish, with twelve, was their
  see-through discs (rule 41).
- **A shot and one marble.** A shot that showed nothing came down after three seconds at the
  soonest. One marble is over a jump in two.

**What was done:**

- **In a helix a small field's race camera stands in the middle of it** (`helixes` in
  `shots.ts`, `amid` and `helixFor` in `stage.ts`, `cameraHelix` in `tuning.ts`): on the line
  the helix winds round, six units over those it goes with, turning to look at them. From there
  the turn below is in sight all the way round, under the turn above and over its own inside
  wall. A cut in and a cut out. It asks as it does anywhere whether it can see them, and one it
  cannot see from is given up for the race. `?helix=0` is the camera as it was.
- **The pan under a bowl has a shot of its own**, from in front and low, as a gate has. The
  bowl's supports stand in a ring round it and one was in the middle of the picture from each of
  the three places tried, so a shot may now leave out of the picture what stands within some
  distance of it (`near`, 7 units for the pan), as the race camera does (rule 39).
- **In a field of three or fewer a shot that shows nothing comes down after 1.6 s**, not 3.

| One race each, before and now | Race camera could see the leaders | A shot was showing the race |
|---|---|---|
| `torrent`, twelve, seed `cam` | 164 of 207 (79%), now 174 of 180 (97%) | 52 of 62 (84%), now 78 of 91 (86%) |
| `torrent`, twelve, seed `cam2` | 170 of 204 (83%), now 141 of 147 (96%) | 59 of 66 (89%), now 114 of 123 (93%) |
| `torrent`, twelve, seed `cam3`, `?helix=0` against not | 121 of 150 (81%), now 145 of 150 (97%) | 108 of 118 both ways |
| `grand`, one marble | 107 of 137 (78%), now 129 of 140 (92%) | 49 of 72 (68%), now 53 of 70 (76%) |
| `grand`, two | 94 of 132 (71%), now 139 of 144 (97%) | 63 of 86 (73%), now 66 of 81 (81%) |
| `grand`, three | 101 of 121 (83%), now 114 of 125 (91%) | 83 of 99 (84%), now 84 of 99 (85%) |

- No look in a helix saw nothing, in any race since.
- The pan's shot was showing the race in 22 to 55 of 25 to 58 looks on `torrent`, and in 16 to
  38 of 19 to 44 on `water`, `river`, `slides` and `water-release` with twelve.
- The jump's shot on `grand`, one marble: 6 of 14 looks showed it, now 6 of 9; with two, 11 of
  19, now 6 of 9. **The loop's is as it was**: 7 of 16 and 8 of 16 with one marble. Inside the
  ring one marble is behind the band half the time, and nothing here changes that.
- Elsewhere, twelve marbles, now: `grand` 139 of 142 and 101 of 120; `wide` 95 of 98 and 63 of
  77; `water` 86 of 93; `slides` 99 of 101; `water-release` 98 of 102; `river` 58 of 71.
- 300 on `torrent`: the pan's shot showed the race in 55 of 55 looks, the field pouring out from
  under the bowl down to the line. The pack's own camera is not changed by any of this: 90 of
  114.
- A frame's drawing, twelve on `torrent`: 0.7 ms in the middle and 1.1 at the 95th percentile,
  with the helix's camera and without.
- No error on any page. Stills were looked at: the helix from its middle (six to eight marbles
  in the picture, large, on the water), and the pan from in front with twelve and with 300.

**Not verified:**
- **Nobody has watched it move, and here that is the whole question.** In the middle of a helix
  the camera turns with the leaders, once round in about five seconds. Stills cannot say
  whether that is a good ride or a sickening one.
- One race a case. A count of looks differs from run to run of the same race by a few (the
  jump's shot on `torrent` read 14 of 17, then 8 of 17, then 15 of 18, in a pane with four
  tabs).
- `rise` (6), `panNear` (7) and `fewHold` (1.6) are first values. A helix of a low pitch, or
  with something standing in its middle, was not met; the camera would give it up.
- The pan's shot comes down after twelve seconds like any other but a gate's: with 300 that is
  before most of the field is home. What the race camera shows then was not looked at.
- In the pane's stills the course's title card was up in the middle of races. The card is an
  animation of the stylesheet's and the pane was hidden; taken to be that, and not looked into.
- Not on the site. (It was put there the same day: below.)

## The helix camera and the pan's shot on the site (2026-12-02)

Joel said to deploy, so that he can watch the helix there. Built from `49babc2` and put on
https://marblewood-proto.vercel.app from built files, as before. The page's script is
`index-8V39Szit.js`. The room was not touched, and nothing here is the room's.

- The build: 199 files, 18 MB, as the last one. No `ui.html`, `edit.html`, `docs`, `reports` or
  course files.
- On the site: the page's script and `ui/wood/manifest.json` 200; `reports/`,
  `research_notes/`, `ui.html`, `edit.html`, `docs/`, `CLAUDE.md`, `courses/grand.json`,
  `docs/spikes/RESULTS.md` and `src/render/stage.ts` all 404. The tuning script served has
  `cameraHelix`.
- Twelve on `torrent` on the site, seed `cam`, `?drawtime=1`: the race camera could see the
  leaders in 147 of 150 looks (98%), none of the three that saw nothing in the helix or at the
  pan; a shot was showing the race in 64 of 77 (the pan's in 22 of 25). All twelve home, the
  wooden look on, no error on the page.

To look at: `?course=torrent&n=12` and `?course=grand&n=12` on the site, and the same with
`&helix=0` for the camera as it was.

**Not verified:**
- **Nobody has watched it.** One race, read as numbers, in a tab that was not in front and with
  frames from a timer.
- The console was listened to from just after the page loaded.
- `grand`, a field of one to three, 300, OBS, a phone: not tried on the site.

## The views: Auto, Follow, High and Free (2026-12-02)

Joel watched the helix's camera on the site: it is good, and it stays. He asked how the other
marble games handle their cameras, and for a free camera and a higher angle beside Follow.

**What the others do** (`reports/Marble game cameras.md`; notes in `research_notes/Marble game
cameras/`; three researchers, no game was run):

- **The same three everywhere, and no fourth.** The games that document a camera have an
  automatic one, a follow on one marble, and a free one. Marbles on Stream: an automatic
  director (September 2026), a snap to a marble (the keys 1 to 0 for the first ten places, a
  click, or F), a free "spectator" camera (WASD, right mouse to look, TAB to unlock it), and a
  cinematic look. Tumble Marble: the leader or any player, zoom, and a free camera by dragging
  or WASD. Marble Race Creator: Free, Select and Auto on one toggle.
- **No marble game offers a high or whole-track view as a mode.** No minimap, overview or
  picture in a picture was found in any of them; two small games frame the whole field by
  themselves. One host of the incumbent asked for a wide view, "not super close up". Whether
  small marbles read from high up on a stream, nobody has shown.
- **A free camera that the race leaves behind is the complaint**, and every free camera found
  is fixed to the world: one that goes with the field is new, and nobody's players have tried
  it. The incumbent's was too slow
  to keep up, its snap came in too close and reset the zoom, and working the camera by hand at
  all was what hosts asked to be rid of, five times in five years, before the director.
- **Only the host has the camera.** No game lets a viewer change it.
- **In a browser, a free camera is drag to turn, right-drag or two fingers to move, wheel or
  pinch to zoom** (three.js's own controls and Sketchfab's agree).
- **A browser source in OBS takes keys badly.** It is worked through OBS's Interact window, and
  reports say the keyboard there is unreliable; a control panel docked beside it is the way
  hosts are given control. That is what the Deck is.
- Not found: how long any game holds a shot, how high any overview stands, or any guidance on
  spinning cameras and sickness.

**What was built** (`view`, `fromHigh`, `fromHand` and `rejoin` in `stage.ts`; `src/ui/views.ts`;
`cameraHigh` and `cameraFree` in `tuning.ts`):

| View | What it is |
|---|---|
| Auto | The race camera and the showpieces' shots, as before. Its working name was Race |
| Follow | The visitor's own marble, as before. Offered only while they have one racing |
| High | From high over the middle of the leaders (about 70 degrees up) and 24 units off or more, coming after them. It never cuts and has no shots |
| Free | The camera in the viewer's hand: drag to turn, wheel or pinch to bring it nearer, right-drag or two fingers to move it across |

- **The free view goes along with the leaders** while it is only turned or brought nearer, since
  being left behind is what was complained of. **Moved across, it stays where it was put**, to
  watch a place the field is coming to. Free pressed again sends it back to the leaders, from as
  far off and the same way round.
- A row of four buttons on a visitor's page (`?menu=1`), under their chip; the keys 1 to 4 on
  any Stage; and `?camera=auto|follow|high|free` for a Stage nobody is at. What was chosen last is kept in the browser, and whoever had asked to follow their
  marble still does.
- Every race opens as it always has (the whole course, then down to the leaders), and the view
  is taken up after that.
- The hand's controls are three.js's own `OrbitControls`, which the editor already uses: no new
  dependency.

**Checked**, in the browser pane on `grand` with twelve: the row is there and one button is
pressed; High holds the gate, the field and the pegs after it in one picture; Free turned and
zoomed by a drag and the wheel and went on with the leaders; moved across (by made-up pointer
events, since the pane's own drag has no right button) it stood still for six seconds while the
field went through, and Free pressed again took it back to the leaders; the key 1 chose Auto;
Follow left the row when the visitor's marble was home. The row is on the UI sheet, 24px. No
error on the page.

**Not verified:**
- **Nobody has used it.** Whether the free view feels right in the hand, and whether High is
  high enough or too far to tell the marbles apart, are for Joel's eyes. A marble from 24 units
  is small.
- A phone: the touch controls are three.js's and were not tried.
- The free view with a chat box open, 300 marbles in High, and either view in a lobby.
- **A host cannot change the view from the Deck**, and a Stage in OBS has no row: only its
  address and, through OBS's Interact window, the keys and the mouse. The research says that is
  the weak place. (The Deck was given the buttons the same day: see "A host chooses the Stage's
  view from the Deck".)
- The words on the buttons are working ones.
- Not on the site.

## The views on the site (2026-12-02)

Joel said to deploy, to try High and Free there. Built from `177f602` and put on
https://marblewood-proto.vercel.app from built files, as before. The page's script is
`index-QiHxEIyE.js`. The room was not touched, and nothing here is the room's.

- The build: 199 files, 18 MB, as the last. No `ui.html`, `edit.html`, `docs`, `reports`,
  `research_notes` or course files.
- On the site: the page's script and `ui/wood/manifest.json` 200; `reports/`,
  `research_notes/`, `ui.html`, `edit.html`, `docs/`, `CLAUDE.md`, `courses/grand.json`, the
  camera report and `src/ui/views.ts` all 404. The tuning script served has `cameraHigh`.
- Twelve on `grand` on the site, with `?menu=1`: the row read Auto pressed; High pressed, the
  picture was the gate, the field and the pegs from high up; Free pressed and the wheel turned,
  the picture came in close and went on with the leaders; the key 1 chose Auto and the key 2
  Follow. The wooden look on, no error on the page.

To try: any course from the front page (the row is under the YOU chip), or
`?course=grand&n=12&menu=1`. On a Stage with no row, the keys 1 to 4 or
`?camera=auto|follow|high|free`.

**Not verified:**
- **Nobody has used it by hand.** On the site the buttons and keys were pressed by script and
  the wheel was a made-up event; no drag was tried there.
- Touch on a phone. 300 marbles in High. Either view through OBS.
- The console was listened to from just after the page loaded.
- What this browser keeps as the last view chosen was put back to Auto afterwards.

## A host chooses the Stage's view from the Deck (2026-12-02)

Joel said to add the buttons. A Stage in OBS has no row of its own, and the research found that
keys reach a browser source badly; the Deck is the panel a host already has open.

- **The Deck has a Camera row: Auto, High and Free** (`src/deck.ts`). Not Follow: that is a
  visitor's own marble, and a host's Stage has none. Free is worked on the Stage itself, with the
  mouse (in OBS, through its Interact window); pressed again on the Deck, it sends the camera
  back to the leaders. The words are working ones.
- **It is a request to the channel like any other** (`view` in `room.ts`, `channel.ts`). The
  channel keeps what the host last asked for, writes it down, tells the Stage, and tells a Stage
  that arrives later. **Until a host has asked, it says nothing**: a Stage is then as its own
  address and keys have it, so `?camera=high` in an OBS address still holds. Once asked, the
  host's word is over the address.
- The Stage does not keep a host's choice in its own browser: it is the channel's to remember.
- `stats().view` on the Stage says which view the picture is being taken by.

**Checked:**

| | |
|---|---|
| The channel alone, by script: fifteen things | All as they should be: nothing told or written down until asked; the Stage told, the Deck shown, a later Stage told; `follow` and a made-up view not taken; read back from what was written; a channel written down before there were views, or with a view that is not one, has none; Free asked twice is told twice |
| A Deck and a Stage in the browser pane, twelve on `grand` | No button pressed and all three live once the Stage was there. High pressed: the Stage read `high` and the Deck showed High pressed. Lobby opened and the race started from the Deck: still `high`, no shot up. Free: `free`. Auto: `race`, Auto pressed. No error on either page |
| `npm run typecheck`, the room's code with it | Passes |

**Not verified:**
- **Through the room on the server.** The room there does not know the request (rule 21): on the
  site a Deck's Camera buttons do nothing until the room is deployed, and they are not on the
  site at all until the site is.
  (Both were deployed the next day: see below.)
- OBS, and working the free view through its Interact window.
- A Stage reloaded in the middle of things, with the channel in the room: by script only.
- Nobody has pressed them but a script. The picture was not looked at this time: the Stage was a
  tab behind another.

## The Deck's Camera buttons on the site and the room (2026-12-03)

Joel said to deploy both. The site was built from `340157b` and put on
https://marblewood-proto.vercel.app from built files, as before; the page's script is
`index-XjN6g6xs.js`. **The room was deployed too**, from Joel's terminal (`npm run room:deploy`),
as version `edb2513a`: the first room deploy since `54dac0b3`. It carries everything the room
had been waiting for: the Deck's event buttons offered only where the course can run them
(`can`), the lobby length a host chose kept for the lobbies after it, the vote's clock at 10 s,
a vote that does not offer "open gate", and the host's view.

- The build: 199 files, 18 MB, as the last. On the site the page's script, the Deck's script
  and `ui/wood/manifest.json` 200; `reports/`, `research_notes/`, `ui.html`, `edit.html`,
  `docs/`, `CLAUDE.md`, `courses/grand.json` and `edge/src/room.ts` 404.
- **A Deck on the site and a Stage it opened, through the room on Cloudflare**, in two tabs of
  one browser: the Deck said a Stage was on the room, racing `grand`, chat the stand-in; its
  Camera buttons were live with none pressed, and the Stage read `race`. High on the Deck: the
  Stage read `high` and the Deck showed High pressed. Free: `free`. Auto: `race`, Auto pressed.
  High again, then the Stage reloaded: it came back `high`, told by the room. All five event
  buttons off outside a race. No error on either page.

The Stage's address, with its key, was handed from one tab to the other inside the browser and
not read out. The test room is left idle on Cloudflare, as `votelive1126` is.

**Not verified:**
- **Nobody has used it by hand**, and nobody has looked at the picture: both tabs were read as
  text.
- OBS, and working the free view through its Interact window.
- A race run from the Deck through the room, and the vote, the meter and "open gate" on the
  room since this deploy: not tried in this check.
- A real Twitch chat.

## The Regatta, measured honestly (2026-12-18)

The ships plan (`docs/plan-ships.md`, Joel's defaults agreed 2026-12-18) starts here, because its
research found the Regatta's lead changes were counted wrong. `tools/regatta-report.ts` took the
leader to be the boat nearest its next buoy and counted every switch, a tenth of a second apart.
On a beat two boats on opposite tacks swap that every zigzag without either gaining.

**What changed.** A boat's place is now how far along the course it has come
(`Regatta.made`): the legs it has finished, by the straight lines from the middle of the start
through each buoy, and how far along this leg it is. `standings()` ranks by it, so the Stage's
tower does too. The report counts lead changes two ways: `leads`, every change of the boat
furthest along, as the marble tools count them, and `held`, only where the new leader stays in
front for two seconds. It adds the order at the leader's quarter, half and three quarters set
against the finish (`order`), the share of the back half then that finish in the front quarter
(`hope`), and `stuck`, boats that gained nothing for ten seconds at some point.

**The old figures.** The same five races of 200 as Step H, counted the old way and two new ways
(a scratch script, before the change): 16 to 25 lead changes as reported; 3 to 6 held for two
seconds; 3 to 5 by progress along the leg, held. **Step H's "15 to 33 lead changes" were mostly
boats on opposite tacks.**

**Now, 200 boats, five races:**

| Measure | Result |
|---|---|
| Lead changes held two seconds | 3 to 5 |
| Lead changes by progress, every change | 20 to 31 (still flickers: progress along a beat rises and falls with each tack) |
| Order at the leader's quarter / half / three quarters vs finish | 0.17 to 0.60 / 0.54 to 0.89 / 0.67 to 0.97 |
| Back half at halfway that finish in the front quarter | 0 to 12% (25% would be pure luck) |
| First home / nine in ten / last | 53 to 61 s / 79 to 103 s / 106 to 140 s |
| Boats that gained nothing for ten seconds | 37 to 85 a race |
| Step time, 99th percentile | 2.2 to 2.7 ms |

**Twelve boats, twenty races:** 0 to 6 held lead changes, 2.4 on average; order at halfway 0.59 on
average; back half at halfway into the front quarter 7%; first home 53 to 62 s and the last 7 s
after on average; nobody stuck. **Each boat's sail luck (4%) set against the finish: 0.33 on
average**, against 0.09 with 200. In a small fleet that is spread thin the luckiest sail wins
more often than not: a thing for Step 2 to fix.

**Where the boats stop.** In one race of 200, 69 of the 85 boats that went ten seconds without
gaining did so at the first buoy and just past it, 35 to 50 s in: a jam rounding the windward
mark. Most of the rest were at the last buoy.

**So:** the Regatta is a race of a few real lead changes, its order mostly settled by halfway,
like the dry marble courses. The wind is not yet doing what Step H thought. The `held` measure is
the one to judge the ships work by.

## The bay: a sea course, and a whirlpool that mixes the fleet (2026-12-18)

Step 2 of the ships plan. A sea course is now data (`src/core/sea.ts`, `src/core/sea-courses.ts`):
buoys, gates, a finishing line, rocks, bands of current and whirlpools, checked by `buildSea` as a
marble course is by its builder (rule 12's gaps, gate widths, every whirlpool letting go).
`npm run regatta -- --sea NAME` races one; `?scenario=regatta&sea=NAME` puts it on the Stage. The
lake is the old Regatta exactly: 0 differences in twenty races of 12 and two of 200.

**What was tried, at 12 boats over twenty races** (order at halfway against the finish; a back-half
boat's chance of the front quarter; each boat's sail luck against the finish):

| Course | Held leads | Order at half | Back half to front quarter | Luck | Last home after first |
|---|---|---|---|---|---|
| lake | 2.35 | 0.59 | 7% | 0.32 | 7.4 s |
| bay as first laid out: gusts, wind shadow, boats' own character, a narrow gate | 3.0 | 0.90 | | 0.45 | 13.2 s |
| bay without the whirlpool | 2.6 | 0.36 | 15% | 0.27 | 11.7 s |
| **bay** | **3.55** | **0.23** | **24%** | **0.23** | **7.4 s** |

**Gusts, wind shadow and less luck in the sails do not mix a regatta.** The first bay was more
settled than the lake. What mixes it is a hold, as on a marble course (rules 10 and 26): a
whirlpool on the reach, which forms once a boat has rounded the second mark, holds every boat that
reaches it, and lets them all go when nine in ten of those racing are in or 25 s have gone by,
each thrown on towards its next buoy. Caught on the beat before it, it held the first boats there
and the finish split in two; formed later, it does what a hold does. Where it stood mattered less
than when it formed: on the run it took order at halfway to 0.02.

**At 300 the beats jam, and carrying a boat out of a jam is not needed.** With wind shadow on and
a gate 12 wide, 144 boats a race were carried (15 s without gain, moved 3 units on). A gate 24 wide
took that to 80, no shadow to 52 to 60; a least time between tacks changed nothing. Whatever the
wind's direction it stayed at 66 to 88. With carrying off, every boat finished: the queues clear
by themselves, and a carry was a boat jumping forward out of one. The bay has carrying off, and so
has no teleports. What it did need was found by a boat that never finished: pinned on the west
wall with its buoy upwind, it bore away from the buoy, into the wall, every two and a half
seconds. Bearing away now goes to the side with open water (rule 13); the lake's races are the
same to the tick.

**The bay, 300 boats, five races:** all home in every race; first 52 to 56 s, nine in ten 96 to
123 s, last 131 to 166 s; order at halfway -0.02 to 0.5 (0.17 on average); back half to the front
quarter 5 to 36%; 159 to 197 boats go ten seconds without gaining at some point, most of them in
the whirlpool or the queue for the gate. **The tail is long**: 80 to 110 s from first to last. A
fleet of 300 on a lake 60 wide is a crowd at every mark. Step 8 should try a bigger sea for a
full channel, not a narrower course.

## The shoals: reefs, sandbars and a current (2026-12-18)

Step 4 of the ships plan. Two new pieces of a sea course (`src/core/sea.ts`): a **reef**, a
circle of shallows where a boat's drive is halved (`reefDrag`), and a **sandbar**, a bank a boat
runs aground on and is held for `sandbarSeconds` (2.5 s), then let off and not grounded again for
`sandbarClear` (4 s), so it is never held twice running. `buildSea` keeps a sandbar four boat
lengths from every mark, or a whole queue would ground at a buoy. A whirlpool now takes only the
boats on its own leg (`after`): one passed close by on an earlier leg had held a boat that had not
yet rounded the mark before it. The bay's results are the same (last home after first 7.33 s
against 7.35). The report counts `aground` and `reefSeconds`.

**The shoals** (`sea-courses.ts`, name `TODO(joel)`): a beat up a current on the east side, a
sandbar across the inside of the first reach, a reef off the second mark, and the bay's whirlpool
on the last reach. Each, raced in and out, at 12 boats over twenty races:

| Shoals with | Held leads | Order at half | Back half to front quarter | Last home after first |
|---|---|---|---|---|
| marks only | 2.5 | 0.56 | 10% | 15.7 s |
| the whirlpool | 4.1 | 0.39 | | |
| reef, sandbar and current, no whirlpool | 4.25 | 0.53 | | |
| **all of it** | **5.75** | **0.19** | **18%** | **15.7 s** |

**The reef, the sandbar and the current change who leads, and not the order the race ends in.**
Each adds lead changes (2.5 to 4.25 held leads) and leaves order at halfway where it was (0.56 to
0.53): a boat that grounds loses two or three places and has them back by the next mark, since
the boats it lost them to grounded too or sailed into the reef. It is rule 26 at sea: what costs
one boat a few seconds does not mix a field strung out over fifteen. They are worth having for
what they are to watch: seven groundings a race and seventy boat-seconds on the reef, each a
moment in somebody's race. **The whirlpool still does the mixing**, and with the shallows in
front of it a little more of it (0.39 alone, 0.19 with them), since the field reaches it in a
different order from the one it left the start in.

**At 300, five races:** all home in every race, none carried; first 75 to 102 s, nine in ten 132
to 172 s, last 178 to 237 s; order at halfway 0.28 to 0.58; 165 to 316 groundings a race and 740
to 3,200 boat-seconds on the reef. The beat up the current is a crowd (266 to 705 escapes, boats
bearing away from a dead stop): the tail is 100 to 140 s, longer than the bay's. As there, a full
channel wants a bigger sea (Step 8).

**On the Stage:** the reef is pale water over a darker bottom, the sandbar a low bank of sand with
surf round it, the current a band of chevrons moving with it (`src/render/marks.ts`). All three are
unlit, like the rest of the sea (rule 27). Their cost in a frame is for Joel's PC (`?drawtime=1`).

## A round that sounds and moves like one: Step 5 (2026-12-18)

Step 5 of the ships plan: the sound, the start, the caller, motion in the UI, and measures of what a
race is like to watch.

**The sound is made, not recorded** (`src/sound.ts`), from noise and oscillators in Web Audio, so
there is no file to license and nothing for Twitch to match in a VOD. There are three buses under
one master and a compressor:
- **Beds that follow the race:** the marbles rolling and the water as before; at sea, a wash
  rising and falling with two slow swells, laps against the hulls and creaks whose rate follows the
  size of the fleet, wind in the rigging that follows the gusts, and a drone while a whirlpool holds.
- **One-shots for its moments:** a sail flapping as boats tack, a knock as one runs aground, a
  ship's bell for a new leader, a pip for each of the last three seconds, and the gun with a horn
  at sea.
- **Three stingers of our own on a music bus:** the final leg, the winner, and each place landing
  on the podium. `?music=0` turns them off alone; `?sound=0` silences everything; `?volume=0.5`
  plays it at half.

`stats().sound` reads the level leaving the page. A minute of `shoals` recorded from the page sat
at -32 dBFS mean and -11 at its loudest, the beds at -35 to -40, with nothing clipping. **How it
sounds has not been heard**: the build machine has no ears. That, and how it sits under a
streamer's voice in OBS, are for Joel's PC.

**The bell was too often at first.** It rang for a new leader once it had led 0.8 s, at most
every 4 s, and rang nine times in the first minute of a 12-boat race. At 1.5 s and 6 s it rings
for the lead changes a viewer would call one.

**A regatta waits on its line for a count** (`startHoldSeconds`, 4 real seconds). The worker sends
the race as it stands and steps nothing, so the race is the same and the tools, which never hold,
are unchanged. The Stage counts the last three on a card with a pip each, then fires the gun.

**The caller** (`src/caller.ts`) reads the ticks for a race's moments, and the page puts some of
them up as one line at a time under the signboard (`src/ui/call.ts`):
- a new leader that has held the lead;
- the leader turning for home;
- a whirlpool taking hold and letting go;
- boats aground, gathered over five seconds;
- the first three home, which have the podium and no line.

The words are working labels (`TODO(joel)`). The race report runs the same caller.

**The tower's rows slide** to their new place, with a triangle up or down on the place for a
moment. **The podium comes in** with a small overshoot, and the second and third land in turn,
each with a note. **Between a race and the lobby** the picture comes up out of the page's colour
(`dipSeconds`), so the camera's cut reads as a change of scene. A whole round with a stand-in chat
was watched through, from lobby to race, podium, lobby and race again, with no error.

**What a regatta is like to watch.** These are new columns in `npm run regatta`, at 12 boats over
twenty races, in the simulation's seconds (the Stage plays them 1.41 times as fast):

| Course | Belief moves a second, all race | Last third | Longest dead air | Calls a minute | Boats with a moment |
|---|---|---|---|---|---|
| lake | 0.10 | 0.10 | 27.4 s (worst 42) | 3.7 | 70% |
| bay | 0.13 | 0.21 | 13.9 s (worst 27) | 8.5 | 90% |
| shoals | 0.12 | 0.15 | 17.8 s (worst 24) | 8.5 | 97% |

**How the columns are worked out:**
- **Belief moves** is Ely, Frankel and Kamenica's surprise, read off a plain model: each boat's
  progress wanders as much as the race shows it does. The model cannot see a hold coming, so a
  whirlpool letting go reads as a jolt. That is the bay's last third.
- **Dead air** is the longest stretch with nothing for the caller to say, up to the first boat
  home.
- **A moment** is a boat called as leader, run aground, or in the first three past a quarter of
  the way.

**What they show:** a course with a hold and shallows has a viewer's belief move more late on,
half the dead air of the lake, and nearly every boat with a moment of its own (rule 34's dozen).
The lake's longest silence, about 19 real seconds, is what weather and the crowd's events
(Step 6) are for.

## The crowd's weather at sea: Step 6 (2026-12-18)

Five crowd events for a regatta, in `src/core/weather.ts` and through `events.ts` like the marble
race's (rule 11): announced for three seconds, one at a time, and acting on a place on the water,
never a named boat. A marble race offers none of them, and a regatta none but these.
- **`storm`**: a cell of strong wind with rain, in which a boat's aim wanders. Lightning strikes
  the thickest knot of the leaders in it about every 1.6 s, marked on the water 0.7 s before it
  lands. That is under one flash a second, where WCAG 2.3.1 allows three. A struck boat sits
  for 2.5 s, drawn knocked down on its side and righted.
- **`fog`**: a bank where a boat further from its mark than it can see (8 units) steers by guess.
- **`calm`**: a hole in the wind. A boat in it ghosts at 15% of its speed, and the current still
  carries it.
- **`cannons`**: a battery each side of the lake fires four shots at the leaders' thickest knot.
  Each is marked where it will land. Boats there are pushed aside, and their sails lose their
  drive for 1.5 s.
- **`wave`**: a crest rises ten units of the course behind the last boat and runs along the
  course at 6 a second. It carries each boat it reaches 2.5 a second faster along its leg, and
  breaks on the front quarter. It is the one event for the back.

**Where each one acts.** The storm, the fog and the calm go with the front, laid along the course
where the leaders will be when it acts. Three tries came first:
- **Laid at the leaders' place and velocity.** Just after a rounding that put the cell behind them.
- **Left lying where the leaders would be.** Every boat sailed through it in turn, the back as
  much as the front: an even penalty, which mixes nothing.
- **Strikes and shots aimed at the whole fleet's thickest knot.** They fell on the boats chasing a
  strung-out front, and the front gained by every event.

Pushed alone, those ahead of a splash were pushed on. That is why a shot also takes the sail's
drive.

**What each did.** From `npm run regatta -- --event NAME`, called when the leader is a third of
the way round, beside the same seed raced without it. 12 boats, twenty races each, in the
simulation's seconds:
- **cost** is how far behind the front quarter at the call stands two seconds after the event,
  in seconds of sailing;
- **back** is the same for the back half;
- **kept** is how much of the order at the call the finish keeps, against the same without the
  event.

| Course | Event | cost | back | kept | kept without | longest dead air |
|---|---|---|---|---|---|---|
| lake | storm | 2.5 | 3.0 | 0.24 | 0.38 | 24.9 s |
| lake | fog | 2.2 | 2.4 | 0.46 | 0.38 | 26.5 s |
| lake | calm | 14.7 | 14.2 | 0.49 | 0.38 | 29.4 s |
| lake | cannons | 0.5 | 0.9 | 0.51 | 0.38 | 27.4 s |
| lake | wave | -0.5 | -1.2 | 0.36 | 0.38 | 27.3 s |
| bay | storm | 3.1 | 2.7 | 0.21 | 0.17 | 13.4 s |
| bay | fog | 2.3 | 2.1 | 0.15 | 0.17 | 15.6 s |
| bay | calm | 9.1 | 8.8 | 0.00 | 0.17 | 15.6 s |
| bay | cannons | 0.0 | 0.1 | 0.30 | 0.17 | 13.7 s |
| bay | wave | -0.1 | -0.5 | 0.14 | 0.17 | 13.8 s |
| shoals | storm | 2.2 | 1.8 | 0.12 | 0.11 | 16.8 s |
| shoals | fog | 1.8 | 2.2 | 0.16 | 0.11 | 17.4 s |
| shoals | calm | 9.9 | 8.9 | 0.22 | 0.11 | 18.8 s |
| shoals | cannons | 0.4 | 0.3 | 0.12 | 0.11 | 18.0 s |
| shoals | wave | -0.2 | -1.2 | 0.00 | 0.11 | 17.0 s |

Every boat finished every race.

**At 300 on the bay**, eight races each:
- **storm**: the front quarter lost 4.2 s and the back half 3.4 s. The finish kept 0.23 of the
  order at the call, against 0.17 without it.
- **calm**: the front lost 8.0 s and the back 5.4 s. The finish kept 0.26.
- **fog and cannons**, raced twice each: they cost 1.4 s and 1.7 s, and the finish kept about
  0.32.
- **wave**, raced four times: 222 boat-seconds on the crest, and the back half gained 0.1 s. The
  finish kept 0.19, the same as without it. A crest three units deep passes each boat of a field
  strung round the course in a second or so; to close up 300 it would have to be the whole back
  half deep, which is a current, and rule 26 says that alone reorders nothing.

**No event mixes the field by itself**, at either size, and for two reasons:
- **At 12 boats** the fleet is about ten units long. A storm cell twelve in radius covers all of
  it, so everyone pays nearly the same.
- **At 300** the fleet is strung round the course. The front pays a little more, and it is far
  enough ahead not to be caught.

The lake's storm and the bay's calm are the only ones that moved the order past chance. This is
rule 26 again, at sea: closing a field up reorders nothing, and an even penalty mixes nothing.
What mixes a regatta stays the hold (rule 13).

**What the events do is fill the race.** The caller now counts an event put up and an event
acting as moments. The signboard says them, so they add no line. With a stand-in crowd calling
them (`--events`), at 12 boats over twenty races:

| Course | Longest dead air, without | With a crowd | Worst, without | Worst, with | Calls a minute, without | With |
|---|---|---|---|---|---|---|
| lake | 27.4 s | 17.2 s | 42.2 s | 23.0 s | 3.7 | 9.2 |
| bay | 13.9 s | 12.3 s | 27.0 s | 20.0 s | 8.5 | 13.6 |
| shoals | 17.8 s | 13.5 s | 23.9 s | 21.6 s | 8.5 | 14.1 |

The price is about nine seconds of race, most of it the calm's.

**How they look and sound**, drawn from `Weather.sky` and simulating nothing:
- **storm**: a dark patch on the water, 420 streaks of rain, and a bolt with a flash where
  lightning lands, after a yellow ring that pulses faster as it comes.
- **calm**: pale glassy water.
- **fog**: five drifting layers that roll in over the announcement and out at the end.
- **cannons**: a cannon floating at each edge of the water, balls on an arc, and a column of
  spray where each lands. On the shore beyond the wall no camera on the fleet saw them; from the
  race camera near a small field, the batteries are still mostly out of the picture.
- **wave**: a hump of water with foam along its top.
- **The sounds**, made in Web Audio: rain, thunder, the cannon, a splash, and a foghorn. The calm
  takes the wind's sound away.

All of it was seen in software here. How it looks at speed, what it costs to draw, and how it
sounds are for Joel's PC. `window.game.call('storm')` on the Stage calls one by hand, and
`?events=1` has a stand-in crowd call them.

## The rare set pieces at sea: Step 7 (2026-12-18)

Five crowd events kept rare by conditions, as the research advised, and not by odds
(`src/core/creatures.ts`):
- one a race at most;
- only while the leader is between a fifth and three quarters of the way round (the
  hurricane, between 45% and 85%);
- never offered by a vote, and not called by the stand-in crowd;
- a full meter calls one whenever the Stage says one can be called (`RARE` in `events.ts`,
  `crowd` in `channel.ts`).

Each is announced, acts on a place and never on a named boat, and lets go of every boat it
takes (rules 11 and 13). What each does:
- **kraken**: a band across the course where the leaders will be. Every boat that sails into it
  is held. When three quarters of those still racing are held, or 15 s after the first, all are
  thrown on together, spread a little.
- **whale**: its spout goes along with where the leaders will be through the announcement. It
  breaches under their thickest knot, throws aside the boats over it, and lies there 4 s as
  something to steer round.
- **serpent**: swims across the course, timed to meet the leaders. Its body pushes the boats it
  meets aside, the way it swims.
- **sirens**: sing from a rock beside the course ahead of the leaders. A boat within 11 units
  steers for the rock until it is within 1.8, then sails on.
- **hurricane**: the wind turns round the middle of the lake, 20 degrees in towards it, at 1.1
  times its strength. Each boat has its own wind there.

**Four placements failed first:**
- **The kraken let go on nine in ten after up to 25 s, as the whirlpool does.** It held the
  lake's leaders 20 s and lengthened races by 24 s.
- **The whale was placed on the straight line between the marks.** Boats round a mark wide, so
  the leaders passed 8 to 10 units off and it threw no one.
- **The serpent swam from the wall.** It crossed the line before the leaders came.
- **The hurricane blew at 1.35 times the wind.** Everyone gained 5 s alike.

**What each did**, raced with `npm run regatta -- --event NAME` beside the same seed without it:
- called when the leader is a third of the way round; the hurricane at a half (`--at 0.5`);
- 12 boats, twenty races each, in the simulation's seconds;
- **took** is boats held (the kraken), lured (the sirens) or thrown (the rest), a race.

| Course | Piece | cost | back | kept | kept without | took | longest dead air |
|---|---|---|---|---|---|---|---|
| lake | kraken | 12.7 | 11.4 | 0.13 | 0.38 | 8.9 | 19.2 s |
| lake | whale | 1.5 | 1.7 | 0.39 | 0.38 | 4.2 | 18.2 s |
| lake | serpent | 1.3 | 1.1 | 0.32 | 0.38 | 6.8 | 18.7 s |
| lake | sirens | 1.1 | 1.4 | 0.49 | 0.38 | 12.0 | 18.6 s |
| lake | hurricane | 0.7 | 1.7 | 0.59 | 0.59 | 0 | 20.2 s |
| bay | kraken | 1.8 | 0.9 | 0.11 | 0.17 | 9.0 | 9.5 s |
| bay | whale | 0.8 | 0.6 | 0.12 | 0.17 | 4.5 | 10.9 s |
| bay | serpent | 0.8 | 1.1 | 0.07 | 0.17 | 5.2 | 11.3 s |
| bay | sirens | 1.1 | 0.8 | 0.14 | 0.17 | 11.7 | 11.0 s |
| bay | hurricane | -2.1 | -1.8 | 0.35 | 0.23 | 0 | 12.8 s |
| shoals | kraken | 2.6 | 1.1 | 0.07 | 0.11 | 9.1 | 16.8 s |
| shoals | whale | 0.3 | 0.5 | 0.09 | 0.11 | 2.5 | 16.3 s |
| shoals | serpent | 0.0 | 1.3 | 0.16 | 0.11 | 4.3 | 18.2 s |
| shoals | sirens | -0.3 | -0.1 | 0.06 | 0.11 | 10.2 | 16.4 s |
| shoals | hurricane | -2.7 | -3.5 | 0.16 | 0.19 | 0 | 16.3 s |

Every boat finished every race. Without an event the longest dead air is 27.4 s on the lake,
13.9 s on the bay and 17.8 s on the shoals.

**At 300 on the bay, four races each.** Without an event the finish kept 0.19 of the order at
the call.

| Piece | Front lost | Back lost | Kept | Took |
|---|---|---|---|---|
| kraken | 9.0 s | 6.1 s | 0.16 | 103 held |
| whale | 1.0 s | 0.1 s | 0.08 | 38 thrown |
| serpent | 0.8 s | -1.7 s | 0.05 | 86 thrown |
| sirens | 3.9 s | 1.8 s | 0.04 | 172 lured |
| hurricane | 0.3 s | 1.5 s | 0.37 | none |

Four races is few, and one race's "kept" moves by 0.1 or more: read the fleet-sized ones as a
direction.

**What they show:**
- **The kraken is the set piece that mixes, as a hold should** (rule 13). On the lake at 12 the
  finish keeps 0.13 of the order at the call, against 0.38 without it, and on every course it
  keeps less. Its price is the wait: the lake's leaders lose about 12 s.
- **The whale, the serpent and the sirens each cost the front a second or two at 12, near
  evenly.** At 300 they fall on the front harder than on the back, and the sirens hardest.
- **The hurricane changes little but the picture:** a ring of wind turns everyone's legs alike
  at this size.
- **Every one shortens the longest silence**, the lake's from 27 s to 18 to 20 s.

**How they look and sound.** The creatures are toys made by `tools/make-creatures.py`
(Blender's bpy from PyPI, 2,932 triangles, occlusion baked in, no grain), lit and casting
shadows. What is drawn of each:
- **kraken**: eight arms rising from a band of dark water across the course, swaying, then
  sinking when it lets go.
- **whale**: a spout that goes along with the leaders, then the whale's back, then its dive.
- **serpent**: a head and humps along its trail.
- **sirens**: a carved siren on her rock, with rings of song spreading over the water.
- **hurricane**: a wheel of cloud over the lake, its arms winding in to a clear eye.

**Each has its own shot while it acts.** The camera stands on the side it was already on, 1.6
times the piece's size off, and cuts back to the race after (rule 29). `?pieces=0` keeps the
race camera.

**The sounds**, made in Web Audio:
- kraken: a rumble and a low minor chord on the music's bus;
- whale: a breath of spray, then a wavering call;
- serpent: a hiss;
- sirens: a phrase of song every few seconds;
- hurricane: a howl, with the wind up.

Each was seen in software here, from 12 boats on the bay, with `window.game.call(NAME)`. How
they look at speed, what they cost to draw, and how they sound are for Joel's PC.

## Two more sea courses, and the finishing pass: Step 8 (2026-12-18)

**Two courses, written as data** (`src/core/sea-courses.ts`, working ids, names `TODO(joel)`):
- **isles**: two islands across the lake halfway up the run, with a strait between them as wide
  as the bay's gate. Then a beat down the west side through a scatter of rocks, a reach past a
  whirlpool, and a beat home.
- **ocean**: a bigger water for 300 (88 by 150 against the bay's 60 by 92). A run up across a
  reef to a wide gate, then a beat down the east side in rapids: a current running the boats'
  way at 1.4, with rocks standing in it. Then a reach past a whirlpool, and a beat home.

**They found two faults in the steering round rocks**, which no recorded course had. Neither
moves a recorded result:
- **The chart of the way round the rocks never finished on a lake longer than 64.** It compared
  a double against the float32 it stored, with a tolerance finer than a float32's spacing there.
  A Stage on such a course would have hung its worker.
- **A boat steered by the chart all the way went about 400 to 700 times a race**, against 45 to
  64 elsewhere. The chart gives sixteen ways, and on a beat the one it gave flicked from one side
  of the wind to the other. Now a boat uses the chart only while a rock stands across its line to
  the mark, and only where the way round can be sailed. Otherwise it beats as on any course and
  steers off a rock close ahead.

**isles was first laid out with a second run up and a beat back through the islands.** At 12 the
first was home in 114 s, with 39 s of dead air at its longest. Cut to the shoals' pattern, it is
62 s.

**12 boats, ten races each, in the simulation's seconds:**

| Course | First home | Last | Tacks | Stuck | Held leads | Order at half | Longest dead air | With a crowd |
|---|---|---|---|---|---|---|---|---|
| bay | 50.4 | 55.9 | 45 | 0.1 | 3.1 | 0.3 | 15.3 s | |
| shoals | 83.5 | 98.4 | 64 | 1.2 | 4.8 | 0.2 | 16.9 s | |
| isles | 62.2 | 68.7 | 45 | 0 | 4.0 | 0.3 | 19.1 s | 13.9 s |
| ocean | 94.3 | 103.8 | 53 | 0.5 | 4.2 | 0.2 | 34.5 s | 18.3 s |

"With a crowd" is `--events`, the stand-in crowd calling the weather. Every boat finished every
race. **ocean is long for a dozen**: a little over a minute and a half at the Stage's pace, with
half a minute of silence on its long legs unless the crowd fills it. It is the course for a big
fleet, and the bay and isles are the ones for twelve.

**300 boats, four races each.** All 300 home in every race.

| Course | First | Last | Stuck | Order at half | Longest dead air |
|---|---|---|---|---|---|
| bay (recorded) | 53.4 | 146.5 | 179 | 0.2 | |
| shoals (recorded) | 89.8 | 200.8 | 204 | 0.4 | |
| isles | 63.8 | 153.8 | 153 | 0.3 | 16.2 s |
| ocean | 94.1 | 189.1 | 174 | 0.1 | 16.7 s |

"Stuck" is boats that gained nothing for ten seconds at some point: the queues at the marks, as
on every course at 300.

**Each set piece on them, at 12, ten races each.** The hurricane was called at half way, the rest
at a third. The finish kept the order at the call: on isles, 0.19 without an event; on ocean, 0.27.

| Course | Piece | cost | back | kept | took |
|---|---|---|---|---|---|
| isles | kraken | 1.5 | 0.3 | 0.04 | 9.0 held |
| isles | whale | 1.0 | 0.3 | 0.04 | 4.3 thrown |
| isles | serpent | 0.8 | 1.2 | -0.03 | 4.5 thrown |
| isles | sirens | 0.7 | 1.3 | 0.09 | 10.6 lured |
| isles | hurricane | 1.0 | 2.0 | 0.19 | |
| ocean | kraken | 2.1 | 0.5 | 0.13 | 9.0 held |
| ocean | whale | 0.6 | 0.1 | 0.20 | 2.2 thrown |
| ocean | serpent | 1.1 | 1.3 | 0.04 | 10.5 thrown |
| ocean | sirens | -0.3 | -0.4 | 0.35 | 10.4 lured |
| ocean | hurricane | -4.6 | -5.4 | 0.38 | |

Every boat finished every race. On ocean the hurricane is a following wind for most of its turn,
and everyone gains alike.

**The finishing pass:**
- **An island is drawn as one** (`island` in `src/render/marks.ts`). A rock of radius
  `islandFrom` (4) or more is a beach, a green mound with a stone on it, and two palms, in flat
  paint.
- **Every sea course is on the front page, each card a chart of its water**: the marks, the line
  sailed through them, and what lies in the water, from the course's own data. They were the same
  blue pill five times.
- **The caller calls the final leg on a marble course too**, at `finalShare` (0.85) of the way
  round, from a new `share` in the tick. On wide with 12 it came 7 s before the first was home.
  The sound, the podium, the tower's motion and the dip between race and lobby were already the
  same for every race.
- **A marble race keeps the start it has, with no count and gun.** Its field is a heap let go at
  tick 0, partly in the air: held for a count, it would hang there.

Not done here: the assets in `research_notes/Ships/asset_sources.md` (Poly Haven, Sketchfab and
the Kenney kits) are downloaded on Joel's PC. This machine's network does not reach those sites.

## What step 5 left: the photo at sea, the replay, the final leg (2026-12-18)

**Since made a setting, off by default** (Joel, 2026-12-18: "This should be settings, this
shouldn't be the default"). The photo of a close finish, its slowed replay and the nearer camera
on the final leg are shown only on a Stage with `?finish=1` (or `?photo=1`), or once a host has
ticked "Show a close finish" on the Deck. The channel keeps that choice, writes it down, and
tells a Stage that arrives later, as it does the view (rule 44). The caller still calls the final
leg; only the camera stays where it was. What follows was measured with them on.

- **A regatta has its photo of the finish** (`snapSea` in `src/render/stage.ts`, `judgeSeaPhoto`
  in `src/main.ts`). Boats are drawn by the fleet as they are now, so the photo cannot be drawn
  later from where they were, as the marbles' is. Instead:
  - While the leader is within `photoSeaNear` (1.6) of the line, the Stage renders a still from
    straight over it, each frame, so the one kept is the last before it crosses. The finish line
    runs up the middle, the winner and the boat behind are ringed, and the next mark's ring is
    left out.
  - The still is shown in the photo's frame when that boat is home second within
    `photoSeaSeconds`.
  - The gap is timed by the ticks the two were home on (`podiumTicks` in the tick). Timed by the
    drawn ticks, it read 1.54 s for a 0.5 s finish: the drawn ticks jump after a stall, and in
    software rendering taking the still was one.
  - **0.2 s, a boat's length, is one race in four.** Gaps between first and second over twenty
    races of a dozen: under 0.35 s in 6 on the bay, 12 on the shoals and 11 on isles; under
    0.2 s, 5, 6 and 5.
- **A close finish is played again, slowly** (`replay` in `tuning.ts` and `main.ts`). Whenever the
  photo is shown, marbles or boats, the picture plays the kept ticks again, under a REPLAY sign
  (a working word):
  - from 2.5 s before the winner crossed to 0.6 s after the second, at 0.35 of the speed;
  - starting 1.2 s after the photo goes up, with a cut there and back (`cutNow`);
  - the race goes on in the worker meanwhile, and the photo stays up until the replay is over.
  - Seen here on wide and on the bay. How it feels at 60 frames a second is for Joel's PC.
- **The race camera comes in on the final leg** (`finale`, `cameraFinal` 0.85), easing in as
  slowly as it always does. This is from the caller's final leg, which a marble course now has
  too (step 8).
- **The strip's counts tick**: a new count rolls in from above in 160 ms, at most one roll every
  150 ms, and none under prefers-reduced-motion.
- **`npm run story` measures suspense, dead air and calls a minute**, with the regatta report's
  measure (now `tools/suspense.ts`) and the Stage's own caller. Five races of a dozen each:

| Course | Suspense | Last third | Longest dead air (worst) | Calls a minute |
|---|---|---|---|---|
| wide | 0.147 | 0.176 | 14.3 s (17.6 s) | 6.5 |
| stunt | 0.139 | 0.246 | 17.9 s (19.2 s) | 5.5 |

  These are close to the sea's: the bay has 15 s of dead air with no crowd, isles 19 s. A
  marble course has the vote, the meter and its events to fill it (rule 24).

- **A regatta's lobby is a dock** (`src/render/dock.ts`, `setDock` and `dockCamera` in
  `stage.ts`, `dock` in `tuning.ts`). While the lobby is open, a pier runs across the foot of
  the lake. Each viewer who joins has a berth there, kept for as long as they are in the lobby:
  - a newcomer's boat sails in bow first from off to one side over `arriveSeconds` (2.4) and
    then lies head to wind, with its rider painted in the viewer's look;
  - one who leaves sails off, and a changed look is repainted at once;
  - the camera follows the newest arrival for `followSeconds` (4), and otherwise sweeps along
    the berths that are taken, never the empty ones;
  - the pier is made in code (planks, posts and a rail, lit), so there is no file to license.
  It holds as many boats as fit across the lake at `spacing` (1.3), about forty-five on a lake
  32 across each side; the rest of a big lobby are in its list and not at the dock. It is put
  away when the race starts or the round goes idle. Seen here on the bay with a stand-in chat:
  boats moored with riders, and the race starting cleanly after it. At 60 frames a second, and
  in OBS, it is for Joel's PC.

- **A regatta opens on a flyover** (`flown` in `stage.ts`, `flyover` in `tuning.ts`). The start
  is held 8 s longer, and over them the camera flies a path from the start line through each
  mark in the order it is sailed. It stands 11 behind the path and 9 over the water, eases away
  and in, and ends over the boats on the line as the count begins. At sea it is the opening:
  held on the whole course from where a marble course's opening stands, the room's beams were
  in front of the lake for the first seconds of every regatta, so the race camera now goes on
  from where the flyover leaves it. Seen here on the bay, and after a lobby on isles.
  `stats().shot` reads `flyover` while it is up; `?flyover=0` holds the start as before. Whether
  8 s is too long between the lobby and the gun is for a real round on Joel's PC.

Still not done from step 5: a crowd in the sound, which wants CC0 recordings chosen by ear.

## Boats collide: the feel of the fleet as bodies (2026-12-18)

Joel asked for the boats to collide, fun but realistic, funky but solid. They already touched:
each hull is a Rapier box, and nothing kept them apart. But the helm set every boat's spin every
step, so a bump moved a boat and never turned it.

**The measure** is `npm run regatta -- --feel`, off unless asked for, so the Stage pays nothing.
It records:
- bumps between boats;
- what a bump did to each boat: its change of velocity at impact, its speed half a second
  later, and how far it turned beyond its helm in that half second;
- the biggest group of boats touching at once;
- the time boats spent stalled against one another, and the longest any one boat was;
- how fast a free boat gathers or loses way;
- its turning circle in a hard turn.

**What changed:**
- **A hit's spin carries on** (`boatKnockShare` 0.2 of it, at most `boatKnockMost`, dying over
  `boatKnockKeep` 0.25 s). The body's angular damping is gone, since the helm sets the spin
  anyway. Kept damped, the helm's own turn was read as a bump's and fought the helm: bumps
  turned boats 25 to 40 degrees and some never finished. Kept whole, a light narrow hull
  spun a fifth of a turn from a touch.
- **Only a hit counts**: a step that changed a boat's velocity by `boatKnockFrom` (0.6) or more.
  Counting every touch, a crush of 300 spun boats into the wind, and they stalled twice as often.
- **Hulls bounce at 0.5**, where they were 0.3.
- **A boat is stopped when it makes no way forward through the water.** One bow to bow with
  another on the next leg was pushed back down the lake at 2 units a second for twenty seconds.
  By its speed it was never stopped, and the whirlpool held the field for it.
- **A boat rounds a buoy on the side it can sail.** One came at a finish buoy from outside the
  line, was steered head to wind by it, and stopped there again and again for twenty seconds.
  This is buoys only: going wide round a rock put a boat on the next one, in circles.
- **A boat beating goes about before a rock** with less than 2.5 of room ahead, when the other
  side has twice that, and never goes about onto a blocked side. `room` now measures to a
  rock's edge, not its middle, where an island read as open water to a boat lying against it.

All four of the last were found by the measure, in races where the new bumps put a boat
somewhere the steering had never been tried.

**Before and after.** Ten races of 12 on each course; three of 300 on the bay and on isles. The
before column is the same measure on the physics as it was.

| | before | after |
|---|---|---|
| 12 boats, bumps a boat a minute | 10 to 27 | 10 to 27 |
| 12 boats, turned by a bump, median / worst tenth | 4 to 5° / 14 to 22° | 6 to 7° / 19 to 28° |
| 12 boats, speed kept half a second after a bump (median) | 0.93 to 0.96 | 0.91 to 0.95 |
| 12 boats, longest a boat was stuck against others | 1.3 to 2.6 s | 1.1 to 2.6 s |
| 12 boats, last home: bay / isles / shoals / ocean / lake | 55.9 / 68.7 / 98.4 / 103.8 / 65.4 | 53.0 / 69.0 / 93.7 / 101.7 / 64.3 |
| 300 boats, last home: bay / isles | 145.1 / 158.9 | 128.2 / 150.3 |
| 300 boats, boat-seconds stuck against others: bay / isles | 2888 / 2487 | 2423 / 2619 |
| 300 boats, longest a boat was stuck: bay / isles | 6.1 / 4.2 s | 4.1 / 3.9 s |
| 300 boats, times a stopped boat bore away | 250 to 280 | 950 to 1050 |
| Free boat's change of speed, 99th percentile | about 7 a second each second | the same |
| Turning circle in a hard turn, median | 2.6 to 2.8 (1.8 on the lake) | 2.4 to 2.9 (1.9) |

Every boat finished every race, with and without the crowd's weather and the kraken, at 12 and
at 300. Tacks a race are as they were. A boat gathers way from a stop to full speed in under a
second. It turns in a circle two to three boat lengths across, so it turns in arcs, and keeps
its speed through a bump, which momentum means here. Bearing away is now three to four
times as common in a crush of 300: it is how a boat shoved backwards in a pack gets going.

Where the bumps are, on the Stage with 30 boats, is a pack jostling round the first mark.
How it looks at 60 frames a second is for Joel's PC.

**Seen on the way, not changed**: a whirlpool waits for a share of the fleet (`share` 0.9). With
12 boats, two that skirt it leave it waiting its full `most` (25 s) for an eleventh. One race
of isles was 30 s longer for it, before and after. Whether boats must zigzag upwind is Joel's
to decide, and is as it was.

## A whirlpool counts the boats already past it (2026-12-18)

What was seen on the way above, fixed at Joel's word ("Both, whirlpool first"). A whirlpool lets
go when its share of the boats still racing has come in. A boat that had sailed round it without
being caught was counted as still to come, which it never would be. Now a boat counts as in if
it is held, if it is past the whirlpool's next mark, or if it is on that leg nearer the mark
than the whirlpool is (`letGo` in `src/core/regatta.ts`).

Twenty races on each of four courses at 12 boats:
- Whirlpools left to their clock (`most`): from 1 to 0.
- The longest wait on isles: from 25.0 s to 6.6 s.
- Every other result came out as it was, and the 300-boat races were identical.

## Capsizing: the squall (2026-12-18)

The second of Joel's two ("Both, whirlpool first"), and the last of Step 6. **`squall`** is a
crowd event like the rest (rule 11), and a vote may offer it; the word is a working id. Its line
of hard wind and rain is laid three units of the course ahead of the leader through the
announcement. When it acts it runs back down the course at 4 a second. Each boat it passes goes
over with an even chance, drawn by the weather's seeded rng.

**A capsized boat** has no sail and no helm for 4 s. Its way through the water dies, and it
drifts downwind at 0.8 a second, besides the current and any whirlpool. Then it is righted and
sails on. It is drawn over to 100 degrees, its sail on the water, in half a second, and up in
1.2 s (`capsizeRoll`, `capsizeTurn`). This is the research's recommendation (sailing_sim §3.2):
a capsize is a state, not physics, like a raft's spill.

**Where it stops.** The line blows out at the boat halfway down the fleet (`squallReach`), so
what it costs, it costs the front. At 12 boats that is about a second and a half, too short to
be seen. So it stays where it blew out, raining and on the signboard, until the last boat it put
over is up.

From `npm run regatta -- --event squall`, called when the leader is a third of the way round,
beside the same seed raced without it, in the simulation's seconds. 12 boats, twenty races each:
- **cost** is how far behind the front quarter at the call stands two seconds after the event,
  in seconds of sailing;
- **back** is the same for the back half;
- **kept** is how much of the order at the call the finish keeps, against the same without the
  event;
- **places a capsize** is where a capsized boat finished less where it would have, per capsize.

| Course | capsized a race | places a capsize | cost | back | kept | kept without | longest dead air |
|---|---|---|---|---|---|---|---|
| lake | 3.4 | 3.0 | 2.0 | 1.2 | 0.34 | 0.40 | 18.3 s |
| bay | 3.4 | 2.1 | 1.2 | 1.0 | 0.14 | 0.33 | 10.4 s |
| shoals | 3.4 | 1.5 | 1.7 | 0.5 | -0.02 | 0.30 | 18.1 s |

**At 300 on the bay**, four races:
- 81 boats capsized a race, and each capsize cost its boat 20 places.
- The front quarter lost 1.7 s; the back half lost nothing.
- The finish kept 0.10 of the order at the call, against 0.17 without it.

Every boat finished every race. With a stand-in crowd calling all six events (`--events`), six
races on the bay, it was called three times, and every boat finished.

**It is the first common event at sea that hits the front harder than the back on every course,
and that moved the order on all three.** The storm, the fog and the calm fall on a fleet of 12
nearly evenly (Step 6, above). A capsize singles out boats where the others pay nothing, and
only in the front half. It is still not a hold: on the lake, the course with no hold of its own,
the finish kept 0.34 against 0.40. What mixes a regatta is still the whirlpool (rule 13).

**How it looks**, seen in software at 12 boats on the bay with `window.game.call('squall')`. The
line is a dark band of water across the course with the storm's rain over it, faint through the
announcement and dark once it acts. A capsized boat lies on its side with its sail flat on the
water, the marble with it, and comes up again. Rain and wind play while it acts. How it looks at
60 frames a second, and whether the line reads from the high view, is for Joel's PC.

## Boats afloat, step 1: the float (2026-12-18)

Joel's new direction: boats run on the marbles' physics, plus buoyancy. The plan is
`docs/plan-physics-boats.md`, and the research behind it is `research_notes/Ships/physics_boats.md`.

**What changed.** Each boat is a free rigid body of mass 1, with its weight 0.08 low in the hull.
The water holds it up at four points under the hull: lift to the wave's height there, damped
against the point's own rise. Its rocking is damped, and a capped torque (the "cheat keel")
rights it.
- **The sail** is a force at the mast, towards the speed the polar gives through the water.
- **The keel** is a sideways force under the hull.
- **The helm** is a torque towards the turn asked for.
- **The water's velocity** is the current, a whirlpool's draw, a shot's push, and the waves'
  own flow (`waveFlow` in `src/core/waves.ts`). So the waves the Stage draws now lift and
  carry the boats.
- **The holds** (whirlpool, sandbar, strike, capsize) set a boat's way and turn and leave its
  heave, pitch and roll to the water.

It is all behind `float`: `npm run regatta -- --float`, and `--flat` for no waves. The
held-flat race is unchanged: twenty races at 12 on the bay came out identical, row for row and
in the feel measures. Nothing is on the Stage yet (step 2).

**Found on the way, each measured before it was kept:**
- **Calls into the physics.** Forces put on one at a time cost about 15 calls into WASM a boat
  a substep. Summed in JS and put on as one force and one torque, the 99th-percentile step
  went from 10.2 ms to 5.85 at 300.
- **A helm that turns slowly is beaten by a pack.** At a time constant of 1/8 s the turning
  circle grew from 2.45 to 3.3 and bumps turned boats three times as far. At 1/30 s, capped at
  120 rad/s², both are back near the flat model.
- **The stall check reads the way through the water the boat is on.** Afloat, a wave's flow
  of about 0.4 a second carries the boat back and forth; left out, boats bore away twice as
  often.
- **A hull collides with taller sides than it floats on** (`sides` 0.35, against the hull's
  0.1). As deep as it is drawn, a hull tipped by a pack rode up onto the next.
- **A whirlpool of 250 boats does not fit in a pool of radius 5.** 250 hulls cover about 110
  square units; the ring they are held on is 47. Held flat they overlap. Afloat they were
  forced up and under each other, and went over. Now the rings spread as the pool fills
  (`packing`): flips went from about 22 to 17 a race. Afloat, the crowd turns wider than the
  pool is drawn.
- **Upside down, the keel's pull was nothing.** It went as the sine of the lean, and a boat on
  its back stayed there up to 28 s. Past a quarter turn it now pulls in full about the boat's
  length. A boat still over after 2 s is righted where it is (`overSeconds`, counted as
  `righted`): the longest a boat is over is now 2.0 s.

**At 12 boats, twenty races on each course** (simulation seconds):

| Course | Last home, flat → afloat | Escapes | order50 | hope50 | Dead air | Bumps a boat-minute | Turned by a bump | Turning circle | Lean, median / 99% | Heave 99% |
|---|---|---|---|---|---|---|---|---|---|---|
| lake | 64.3 → 66.0 | 0.8 → 1.25 | 0.56 → 0.61 | 0.08 → 0.09 | 26.7 → 23.5 | 28 → 42 | 6.0° → 3.5° | 1.84 → 2.0 | 3.3° / 12° | 0.06 |
| bay | 53.8 → 55.6 | 0.55 → 1.35 | 0.16 → 0.20 | 0.23 → 0.20 | 14.2 → 14.1 | 20 → 28 | 6.9° → 3.9° | 2.45 → 2.68 | 3.3° / 19° | 0.09 |
| shoals | 94.6 → 97.7 | 3.0 → 5.4 | 0.16 → 0.19 | 0.21 → 0.21 | 17.1 → 16.8 | 17 → 24 | 7.4° → 3.5° | 2.50 → 2.55 | 3.5° / 17° | 0.09 |
| isles | 67.3 → 69.0 | 1.05 → 3.9 | 0.41 → 0.29 | 0.11 → 0.17 | 18.2 → 19.0 | 26 → 33 | 6.4° → 3.9° | 2.33 → 2.77 | 3.3° / 13° | 0.07 |
| ocean | 103.1 → 104.7 | 3.6 → 4.45 | 0.02 → 0.05 | 0.25 → 0.26 | 34.9 → 31.6 | 10 → 18 | 6.5° → 3.0° | 3.07 → 3.34 | 3.3° / 20° | 0.10 |

Every boat finished every race. No boat flipped or sank. Every whirlpool let go on its share,
none on its clock, and the longest wait was 1 to 4 s longer.

**At 300 boats, three races:**

| | bay, flat | bay, afloat | isles, flat | isles, afloat |
|---|---|---|---|---|
| First / last home | 53.7 / 128.2 | 61.7 / 152.1 | 63.8 / 150.3 | 68.3 / 152.3 |
| Step, 99th percentile | 3.7 ms | 5.6 ms | 4.0 ms | 5.9 ms |
| Times a stopped boat bore away | 952 | 2097 | 1054 | 1496 |
| Longest jam | 3.2 s | 12.7 s | 3.6 s | 7.0 s |
| Flipped a race / righted in place | — | 21 / 7 | — | 13 / 4 |

Every boat finished. None sank. Every whirlpool ran to its clock at 300, flat as well as afloat:
that was so before.

**The squall afloat**, twenty races at 12 boats:

| Course | Front quarter lost, flat → afloat | Back half lost | Order kept, with / without |
|---|---|---|---|
| lake | 2.0 → 1.35 s | 1.2 → 1.24 s | 0.38 / 0.45 |
| bay | 1.2 → 1.41 s | 1.0 → 0.85 s | 0.06 / 0.31 |
| shoals | 1.7 → 1.73 s | 0.5 → 0.56 s | 0.07 / 0.17 |

At 300 on the bay, three races: 84 capsized a race; the front lost 1.26 s and the back nothing;
every boat finished. It still costs the front more than the back on every course, if only just
on the lake.

**What breaks, or nearly does.**
- **300 boats are slower to clear.** The bay's last boat is home 24 s later, and its longest
  jam went from 3 to 13 s. The jams are at the buoys either side of the whirlpool. The helm and
  the sail are forces now, and a pack presses back.
- **The step costs half as much again** at 300. It is inside the budget, but not by as much.
- **Boats flip in a whirlpool of 300**, and are righted.
- **A bump does less than it did**: it turns a boat about half as far, and shoves it a fifth as
  much. The flat model's bump was tuned to turn boats (rule 13). Afloat, a hit's spin belongs
  to the body, and the keel and the helm take it back out. This is for step 5's tuning.

## Boats afloat, step 2: the Stage draws them as they float (2026-12-18)

`?float=1` on a regatta's Stage floats its boats.
- **Each boat is drawn at the pose the simulation gives it**: heave, pitch and roll are the
  water's, with nothing added. Only a lightning strike's or a capsize's roll is still drawn on
  top, since those are states (rule 13).
- **Each marble sits up its boat's own mast**, set by the worker, not up the world's.
- **The sea is drawn at the simulation's clock.** Each tick carries `seaTime`, and the Stage puts
  its waves there, between the two ticks it draws. So the waves drawn are the waves the boats
  are on, and in the replay they run back with the boats.
- **Through the start's hold** the simulation does not step. The waves run on from 0, and the
  race starts with them where the hold left them (`waveFrom`), each boat set on the wave under
  it. Until then the boats ride the drawn waves as before.
- `?waves=0` floats the boats on flat water.

**Checked in numbers.** Over 40 s of the bay at 12 boats, a boat's heave goes with the wave
under it at the Stage's sea time with a correlation of 0.49, and at the tick's own time with
0.26. The rest is the hull itself: it spans the wave over its length and has its own heave. At
the start, a boat stood at −0.076 on a wave of −0.078. Seen in software at 12 boats, the race
runs afloat with no errors, and looks from the race camera much as it did flat. How it moves
at 60 frames a second is for Joel's PC.

## Boats afloat, step 3: the hazards act on the hull (2026-12-18)

Behind `float`, as before. Held flat, nothing changes.

- **A blow.** What the weather or a creature adds to a boat's push in a step is also an impulse
  on the hull, 0.05 over its centre of mass (`shoveAt`). This covers a cannon's blast, the
  kraken's throw, the whale's throw and wash, and the serpent's shove. The boat is shoved at
  once and rocks; the push goes on in the water, as it did.
- **A lay-over.** A capsize and a lightning strike lay the boat over to leeward, about its own
  length, to the angle each was drawn at (100° and 80°). The keel is off until the state ends,
  then rights it. The side is chosen as the boat goes over: worked from the wind as it was,
  a boat lying on its side when the wind swung was thrown onto its back. Nothing is drawn on
  top of it any more.
- **The big wave's crest is water.** The boats ride it at each point under the hull, as they
  ride the waves (`crestHeight` in `weather.ts`). It has the drawn crest's own shape: put
  through the mesh's own transform in three.js, its 2,585 points stood where the function
  says, in five directions. The crest's height was eased in the renderer; it is now eased in
  the simulation and drawn from it (`Sky.wave[4]`), so the boats ride what is drawn.

**What each does to a boat afloat**, four races at 12 on each course where it could be called:

| Event | Boats laid past 45° | Deepest lean | Flipped |
|---|---|---|---|
| cannons | 0 to 25% | 44 to 61° | none |
| whale | 0 to 10% | 42 to 51° | none |
| serpent | 0 to 8% | 35 to 66° | none |
| kraken | 4 to 17% | 51 to 68° | none |
| the wave | 8 to 48% | 61 to 80° (pitched up its face) | none |
| squall | 23 to 48% | 108° (laid at 101°, as asked) | only those it capsized |

**What each costs the front and the back**, ten races at 12 on the bay, held flat → afloat:

| Event | Front quarter lost | Back half lost | Order kept (without: 0.42 flat, 0.41 afloat) |
|---|---|---|---|
| cannons | 0.70 → 0.39 s | 0.38 → 0.43 s | 0.40 → 0.37 |
| the wave | −0.16 → −0.08 s | −0.59 → −0.69 s | 0.23 → 0.33 |
| squall | 1.39 → 1.41 s | 0.91 → 0.74 s | 0.04 → −0.07 |
| kraken | 2.09 → 1.97 s | 1.02 → 0.99 s | 0.23 → 0.30 |
| whale | 0.75 → 1.54 s | 0.87 → 0.79 s | 0.04 → 0.10 |
| serpent | 0.62 → 0.60 s | 0.88 → 1.13 s | 0.11 → 0.10 |

Every boat finished every race, flat and afloat. At 300 on the bay afloat, with a stand-in
crowd calling events (two races: fog twice; fog, the wave and cannons), every boat finished
and none sank. The 99th-percentile step was 6.3 and 6.6 ms, and 5 and 12 boats flipped and
were righted.

**Flagged.**
- **Cannons now cost the front less than the back** (0.39 s against 0.43). Held flat, the
  front lost twice what the back did. A blow now moves a boat with the pushed water at once,
  where the push used to drag at it, and a boat shoved along its course loses little.
- **The whale now costs the front twice as much** as it did.
- **A capsized boat comes up in about 0.3 s**; the drawn capsize took 1.2 s. This is for
  step 5, with how hard a blow rocks a boat.

## Boats afloat, step 4: tacking or pushed by the wind (2026-12-18)

Joel's open question, which the plan left open: should a toy boat zigzag upwind, or be pushed
by the wind? Real toys give no third way. A keeled pond yacht does sail upwind and goes about.
A toy with no keel cannot hold a course into the wind at all, and every sea course has a beat
home. So the second model is the one games use. A toy **pushed by the wind** (`sailing:
'push'`, `--push`, `?sailing=push`) is fastest running before it and slowest straight into it,
at 0.45 of that (`pushUpwind`). It is never stopped by the wind, so it points at its mark and
never goes about. Both models race afloat on the same code.

**Twenty races at 12 boats on each course, afloat; tacking → pushed:**

| Course | First home | First to last | Lead changes held | Order settled at halfway | Back half to front quarter | Speed decides place (`luckToFinish`) | Suspense | Dead air |
|---|---|---|---|---|---|---|---|---|
| lake | 59.1 → 62.8 | 6.5 → 4.3 s | 2.6 → 3.0 | 0.63 → 0.76 | 0.07 → 0.03 | 0.36 → 0.69 | 0.10 → 0.07 | 22.4 → 26.2 |
| bay | 49.7 → 51.1 | 6.0 → 3.8 s | 3.2 → 2.6 | 0.18 → 0.70 | 0.19 → 0.07 | 0.32 → 0.66 | 0.13 → 0.09 | 14.0 → 13.4 |
| shoals | 86.2 → 86.6 | 10.9 → 6.8 s | 5.2 → 4.8 | 0.29 → 0.24 | 0.17 → 0.26 | 0.33 → 0.37 | 0.13 → 0.10 | 16.7 → 17.8 |
| isles | 60.3 → 64.6 | 7.0 → 3.5 s | 3.8 → 3.2 | 0.48 → 0.63 | 0.11 → 0.13 | 0.38 → 0.71 | 0.12 → 0.07 | 19.0 → 21.4 |
| ocean | 96.7 → 100.3 | 8.3 → 5.4 s | 5.3 → 4.3 | 0.06 → 0.32 | 0.27 → 0.18 | 0.10 → 0.52 | 0.10 → 0.07 | 31.9 → 42.5 |

Every boat finished every race, both ways. Pushed, no boat ever went about, and boats bore
away from a stop almost never.

**At 300 on the bay, two races pushed** (against tacking afloat, step 1):
- every boat finished;
- the last boat home at 127 s against 152;
- the longest jam 4 to 6 s against 13;
- the order at halfway 0.36 against 0.22;
- the 99th-percentile step 5.3 to 5.5 ms.

**What the numbers say.** Pushed by the wind, every boat sails the same straight line to the
mark. The race becomes a procession that the faster boat wins:
- the order settles earlier on four courses of five;
- a boat's own speed decides its place twice as much;
- suspense falls by a quarter to a third on every course;
- the fleet comes home closer together.

Tacking is what mixes a regatta besides its holds: the choice of side, and the wind swinging
for one side or the other. Pushed, a crowd of 300 clears the marks more easily.

**Not measured, and Joel's to judge:** how readable a beat is on a stream. That was the case
against the zigzag; the Stage has ladder lines for it. **Tacking stays the default until he
chooses.** `?sailing=push` shows the other.

## Boats afloat, step 5: feel tuning (2026-12-18)

Three changes to the floating boat, each found by measuring:
- **A rounded hull** (`float.round` 0.2: Rapier's round cuboid, the same box with its edges
  rounded). With square corners, boats at 300 locked corner to corner at the marks.
- **A bump's spin carried into the helm**, as on the flat model (rule 13). Afloat, the helm had
  set the turn every step, and a bump's turn was steered out at once.
- **A boat laid over rises during the last stretch of its state** (the last 1.2 s of a capsize,
  the last 0.8 s of a strike). Before, it rose after the state ended, so a capsized boat lay
  flat until it was free and then righted abruptly.

**Tried and not kept:**
- A rudder half as strong (15). It turned more after a bump, but the turning circle widened
  and the race was slower.
- A bouncier hull (`boatBounce` 0.8), which changed almost nothing.
- "A bump turns a boat half as far afloat" was a misreading of the median. At the 90th
  percentile, afloat and flat both turn 21 to 26°. What differs is the shove: 0.9 at the 90th
  percentile afloat, against 1.9 flat. A body of mass 1 in water moves less than a flat boat.

**Twenty races at 12 boats, afloat: held flat → step 4 → step 5**

| Course | Last home | Escapes from a stop | Longest jam (s) | Order settled at halfway | Held lead changes | Dead air |
|---|---|---|---|---|---|---|
| lake | 64.3 → 65.6 → 64.4 | 0.80 → 1.75 → 0.50 | 0.86 → 1.24 → 0.91 | 0.56 → 0.63 → 0.56 | 2.5 → 2.7 → 3.9 | 26.7 → 22.4 → 21.3 |
| bay | 53.8 → 55.8 → 53.7 | 0.55 → 1.20 → 0.15 | 0.74 → 1.09 → 0.84 | 0.16 → 0.18 → 0.29 | 3.0 → 3.2 → 3.3 | 14.2 → 14.0 → 14.0 |
| shoals | 94.6 → 97.1 → 92.8 | 3.00 → 4.65 → 1.50 | 1.42 → 2.01 → 1.63 | 0.16 → 0.29 → 0.30 | 6.3 → 5.2 → 5.1 | 17.1 → 16.7 → 17.1 |
| isles | 67.3 → 67.2 → 66.8 | 1.05 → 2.90 → 0.95 | 0.98 → 1.52 → 1.04 | 0.41 → 0.48 → 0.37 | 3.9 → 3.8 → 4.2 | 18.2 → 19.0 → 19.5 |
| ocean | 103.1 → 105.0 → 104.7 | 3.60 → 4.25 → 3.50 | 1.02 → 1.19 → 0.99 | 0.02 → 0.06 → 0.05 | 5.1 → 5.3 → 4.9 | 34.9 → 31.9 → 31.4 |

- Every boat finished every race.
- Over the five courses, a boat leant 3.3 to 3.5° at the median and 12 to 16° at the 99th
  percentile.
- None flipped or sank.
- The 99th-percentile step was 2.1 to 4.4 ms. A single step over 100 ms came up on some
  courses, and held flat has the same (232 ms on isles): it is this machine, not the boats.

Afloat now races as held flat does, and stops and jams are as rare. On the bay the order at
halfway is a little more settled than held flat (0.29 against 0.16). On the lake, isles and
ocean it is the same or more open.

**Three races at 300, afloat** (held flat → step 1 → step 5):
- **Last home**:
  - bay: 128.2 → 152 → 123.9 s;
  - isles: 150.3 → 152 → 136.4 s.
- **Longest jam**: bay 3.2 → 12.7 → 7.8 s; isles 3.6 → 7.0 → 6.3 s.
- **Flips a race**: bay 21 → 17; isles 13 → 12. These are boats tipped past 90° in the crush
  at a mark, all righted.
- **99th-percentile step**: 5.7 ms on both, against 3.7 and 4.0 held flat. That is inside the
  budget (`overHalfFrame` 0).
- Every boat finished.

**The squall afloat, beside the same seed without it, on the bay:**
- **12 boats, 10 races**: the squall cost the front 1.50 places and the back 0.77, against 1.39
  and 0.91 held flat. The order it kept was 0.09 against 0.04. Every boat finished. One to
  five boats a race were laid over, at 101°, and all rose again with none righted by the rule.
- **300 boats, 2 races**: it cost the front 1.85 places and the back nothing. 90 to 111 boats
  went past 90°, 4 to 8 of them righted by the rule. Every boat finished, the last at 124 s.

**Whirlpools:** the bay's whirlpool is in every bay race above, and it let go of every boat.

**Not decided here:** whether floating becomes the regatta's default. The numbers say it can:
- every boat finishes, at 12 and at 300;
- the races are as open as held flat;
- a full fleet afloat comes home sooner than one held flat;
- steps cost about half as much again at 300.

What they cannot say is how it looks and feels at 60 fps on Joel's PC (`?float=1`), so the
default stays held flat until he has seen it.

## What the sample race showed, fixed (2026-12-19)

A video of one regatta (bay, 12 boats afloat) showed four faults.

1. **The tower's gaps near the finish.** Boats a second behind read "+27" to "+47". Two causes:
   - the gap was in marble widths, beside times in seconds;
   - a leg was measured to the middle of the line it ends at, so a boat crossing near one end of
     the bay's 24-unit finish read 7 units short.

   Now a leg that ends at a line is measured to the line. The tower says seconds at the leader's
   pace. Checked against when each boat really finished (4 races), it is out by 0.3 s at the
   median and 1.2 s at the 90th percentile. With the middle-of-the-line measure it was out by
   2.1 s at the 90th percentile. The races themselves are unchanged: first, last, tacks and
   escapes are identical over 20 races on bay, isles and shoals. Lead changes counted from the
   standings fall a little (bay 25.4 to 23.8), because there is less false churn at the lines.
2. **The heap at the finish.** A boat home was switched off where it crossed. Every boat home
   stood on the line, the rest sailed through them, and the podium covered the heap. Now a boat
   home glides on over 3 s to a berth past the finish:
   - rows run straight across the lake, the first home in the middle of the front row;
   - each boat is turned to face back over the course;
   - 300 fit on every sea course, no two closer than a boat.

   Once all are home, the camera looks at the first three from over the course, clear of the
   podium. This is drawing only: 20 bay races are identical.
3. **"12 marbles"** on the title plate of a regatta now reads boats. It is a working word,
   TODO(joel).
4. **Fog.** It was drawn up to three times a boat's height at 0.62 a layer: a white-out. Now it
   lies low and thin, the hulls sit in it, and the marbles and sails stand clear. It is called
   once a race. With the stand-in crowd calling, 3 bay races in 20 had two fogs, and fog was up
   72% of the worst race to the first boat home. Now none has two; it is up 14% of a race on
   average and 40% at most.

## Afloat: the swell, and the tower held (2026-12-19)

**Swell.** Afloat, every sea course had the same waves. A course now says how high its own are
(`swell` in `sea-courses.ts`, times the waves in `tuning.ts`), and `?swell=N` / `--swell N`
multiply that to try. Twelve boats, 20 races each, `--float`; 300, three races each:

| course, swell | lean, 99th % | first | last | 300: last | 300: stuck a race | 300: boats over a race (righted by the rule) |
|---|---|---|---|---|---|---|
| lake ×1 | 12.4° | 59.3 | 64.4 | 118.2 | 173 | 0 |
| lake ×0.6 | 10.4° | 59.2 | 63.3 | 118.3 | 157 | 0 |
| ocean ×1 | 13.1° | 96.7 | 104.7 | 161.5 | 166 | 22 (8) |
| ocean ×2 | 23.8° | 98.1 | 106.3 | | | |
| ocean ×2.5 | 27.7° | 98.9 | 106.9 | 155.8 | 112 | 32 (8) |
| ocean ×3 | 31.1° | 99.0 | 106.2 | 154.6 | 98 | 44 (11) |

No boat of twelve went over at any height, and every boat came home. Bigger waves break up the
jams of 300 at the marks (stuck and escapes down by a third at ×2.5) and put more boats over in
them. The lake is now ×0.6 and the ocean ×2.5; bay, shoals and isles stay ×1. On video the ocean at
×3 reads as rough water, with boats pitching and every one still easy to pick out. Held flat
(without `float`) nothing changes: the waves are only a floating boat's.

**The tower held.** Two boats side by side swapped places on every count of the tower. With 12
on bay, its first ten rows moved 400 times a minute, and 111 of those moves swapped straight back
within two seconds. Now a boat is shown past another only once it is half a boat's length further round
(`towerHold`): 186 moves a minute, 15 swapped back, the rows 0.64 places from the true order on
average, and never a boat shown behind one two units ahead of it. The race, the caller and the
order the Stage follows are as they were.

## A crowded buoy is rounded wider (2026-12-19)

At 300, every boat aimed at the middle of the buoy, came within `boatReach` (3) of it to have
rounded it, and pressed in on it. Those that had rounded it were boxed in the middle by those
that had not: on bay afloat, the worst jams were 8 s at buoy 1 by the west wall, and the jam
seconds there and at the buoy after it were most of the race's. Now the radius a buoy is rounded
at grows with the boats round it: the buoy's radius and `boatReachCrowd` (0.5) times the
square root of the boats within the pack's edge and a boat's length, never less than 3. A pack
of a hundred is rounded at 5.5, about where its edge is. Three races each, 300 boats:

| course | last home | jammed, boat-seconds | stuck | escapes | order at halfway |
|---|---|---|---|---|---|
| bay afloat | 123.9 → 102.5 | 3761 → 1695 | 236 → 85 | 1495 → 674 | 0.36 → 0.29 |
| bay | 128.2 → 112.7 | 2423 → 1312 | 214 → 135 | 952 → 545 | 0.29 → 0.28 |
| isles afloat | 136.4 → 121.0 | 3276 → 1969 | 181 → 134 | 1173 → 747 | 0.26 → 0.30 |
| isles | 150.3 → 139.7 | 2619 → 1417 | 198 → 145 | 1054 → 627 | 0.40 → 0.34 |
| shoals afloat | 152.8 → 137.4 | 4557 → 2778 | 229 → 155 | 1634 → 972 | 0.33 → 0.28 |
| ocean afloat | 155.8 → 139.2 | 2219 → 1562 | 112 → 56 | 693 → 512 | 0.05 → 0.03 |
| lake afloat | 118.3 → 109.8 | 2451 → 1596 | 157 → 66 | 850 → 529 | 0.54 → 0.57 |

Everyone home on every course. Boats over in the floating jams are about the same (bay 17 to
18 a race, ocean 32 to 36). Twelve boats never crowd a buoy enough to widen it: 20 races on bay,
held flat and afloat, are identical to the boat.

**Tried and not kept: bearing away towards the mark.** At 300 on bay, a few boats stopped in the
pack at the gate as the wind swung, bore away down the lake (to the side away from the nearest
buoy, there being as much open water either way), were carried by the boats that had rounded to
buoy 1, and came back for the gate twenty seconds later. With as much water either way, bearing
away to the side nearer the mark instead brought the last boat home sooner on four courses of
seven (isles 139.7 to 129.9, shoals 137.4 to 129.9) and later on the ocean (139.2 to 150.8), and
on nearly every course more boats stopped more often: escapes on bay afloat 674 to 961 a race,
jammed boat-seconds 1695 to 2534. A boat that bears away towards its mark from a pack sails back
into the pack. Twelve were all but unchanged.

## Not done

- Spike 4 (Twitch): the application is registered and the room's way in for chat is built and
  tried with mock events; reading a real chat is not done. Spike 5 (ring accuracy): not started.
- The Kenney Toy Car, Train, Watercraft and Pirate kits are not downloaded; nothing here uses them.
