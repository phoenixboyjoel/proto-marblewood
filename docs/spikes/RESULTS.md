# Phase 0 results, 2026-11-22

Measured on Joel's PC (Node 24.13, Rapier 0.21.0, GeForce RTX 4070 Ti SUPER). Raw numbers:
`bench-latest.json`. Reproduce with `npm run bench -- --marbles 300 --seconds 30` and `npm run skip`.

## Against the gate

| Gate item | Result |
|---|---|
| 300 marbles hold 60 Hz in the worst case, step under half a frame (8.3 ms) | **Met in Node.** 99% of steps 3.5 to 7.5 ms depending on build and substeps; 0 of 1,800 steps over a whole frame; at most 1 over half a frame |
| Smooth in OBS on the creator's PC | **Not run.** Stage page is built; nobody has put it in OBS yet |
| Chat join working | **Not started.** Needs the Twitch developer application |
| One loop works | **Met**, with assist (below) |
| No tunnelling | **Met.** 0 of 300 marbles through the surface in 30 s of pile-up, with or without CCD |

So the physics half of the gate passes and the fallback to rail-and-spline tracks is not needed.
The gate as a whole is still open on OBS and Twitch.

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

## Not done

- Spike 4 (Twitch) and spike 5 (ring accuracy): both need the Twitch developer application.
- The Kenney Toy Car, Train, Watercraft and Pirate kits are not downloaded; nothing here uses them.
