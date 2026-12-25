# The boat track

Written 2026-12-24. Joel, on the regatta: "it's not clear the track of which the balls should be
going. Look at the other games, there's a track and it's clear. The marbles are steered by
physics and by track. So let's do that", and then: "Mimic how the other racing games do it,
collisions and all ... a wide ish track but a path for them to follow."

## What changes

The boat race moves off the open lake and onto a river: a wide channel of running water
between banks, built from the same pieces as a marble course (`boatTrackCourse` in
`src/core/rafts.ts`, scenario `stream`, a working id; the name is `TODO(joel)`). Nothing steers
a boat. The current carries it, the slope and the bends move it, and it knocks into the other
boats, the banks and the rocks as a solid body. No helm, no tacking, no buoys.

The open-sea regatta stays in the code as it is (`?scenario=regatta`), with Joel's "tacking
stays" (2026-12-19) for it. Whether the river replaces it as the boat race the front page offers
is Joel's choice; until he says, both run.

## How it is built

A boat on the river is a raft of the raft spike (`RaftRun`) with the toy boat's hull and one
viewer aboard. The raft's lessons hold (rule 12): a hull does not grip, and no gap is narrower
than a boat is long. What had to change for a boat:

| Change | Why, measured with `npm run rafts -- --stream` |
|---|---|
| The water lifts a boat across a raft's width, not its own (`stance`) | Lifted across its own 0.44, two to seven boats a race went over in the pinch and the rapids. Across 1.0, none in five |
| The water drags a boat a quarter as hard as a raft (`drag`) | At a raft's drag a boat is a cork at the current's speed: whoever led early led to the line, one starting slot winning eleven races in twelve, the lead changing three times or none |
| The fastest water swings to the outside of a bend (`thalweg`) | Down the middle everywhere, even at a quarter of the drag one slot won seven in twelve |
| A boat home glides to a berth in a harbour past the line (`keepHome`) | Taken out at the line, a boat vanished; left to float, the boats home heaped at the harbour's end |
| The first row of rapids rocks leaves the middle open | The pinch brings the field down the middle, and a rock there pinned boats against it |

## The course

Calm water to start on, a run, a wide bend (radius 10), a pinch (half-width 2.2 of the river's
3.2) where boats bump, rapids with rocks across the whole width, a lip and a drop into a wide
pool (4.6) with two boulders, an island that splits the river unevenly and joins it again, a bend
the other way, the line, and the harbour. 179 units; the first boat home in about 36 real seconds.

## Where it stands (20 races each, simulation seconds)

| | 12 boats | 30 boats |
|---|---|---|
| Home | 240 of 240 | 600 of 600 |
| First home | 49.7 to 53.9 | 49.4 to 52.2 |
| Last home after the first | 3.4 s on average | 5.0 s |
| Went over or were carried on | 2 | 15 |
| Stalls of five seconds | 4 | 42, all in the rapids or the pinch |
| Order at halfway against the finish (1 is the same) | 0.40 | 0.56 |
| Lead changes held a second | 4.8 a race | 4.6 |
| Starting slots the winners came from | 10 of 12 | 13 of 30 |

A dozen race well. Thirty crowd at the pinch and the first rocks; the usual race is a dozen
(rule 34), so that is left until a bigger field is wanted.

## The whirlpool (2026-12-24)

The pool's two boulders gave way to a whirlpool, the river's hold. It forms as the leader comes
within 12 units, stills the river's current in its reach, draws boats in, carries round those
within its radius, and lets them all go together, thrown on downstream, once it holds three in
four of those racing or twelve seconds after the first went in. Twenty races of 12 each way:

| | With | Without |
|---|---|---|
| Home | 240 of 240 | 240 of 240 |
| Held, and for how long | 9 (8 once), 6 to 12 s | |
| First home | 55 to 63 | 49 to 53 |
| Order at halfway against the finish | 0.09 | 0.29 |
| Lead changes | 8.4 a race | 4.7 |
| Starting slots the winners came from | 11 of 12 | 10 of 12 |

The price is the leaders' wait, as with any hold: the first boat home is six to ten seconds
later.

## The cannons, the kraken and the geyser (2026-12-24)

Each stands where the river is wide, is placed from the course alone (`src/core/river.ts`), and
is drawn by the sea's renderer for it from what the race sends, so the river and the sea look
alike. Twenty races of 12, each against the same seeds without it:

| | With | Without | What it does |
|---|---|---|---|
| Cannons, inside bank of the first bend | 6 or 7 shots a race, 32 boats pushed | | Fill the bend. The order at halfway against the finish was 0.05 with them and 0.08 without, inside the noise: as at sea, they mix nothing by themselves |
| Kraken, second bend | Holds all 12 for 4 to 5 s | | A hold. The first boat home is 2.5 s later |
| Geyser, run to the line | 1 to 5 thrown (3.3); 5.2 with the kraken before it | | Changes the winner in 4 races of 20 |

Every boat finished in every race. With all four the first boat home is at 58 to 65 s of the
simulation, against 49 to 53 on the plain river.

## Forks and wide water (2026-12-25)

Joel, 2026-12-24: "Ok now it feels TOO linear, there's a middle ground", and earlier, "a wide ish
track but a path for them to follow". The river keeps its banks and its line, and now leaves the
field room on it:

- **A fork in the first bend**: an island down the bend (`island` on a turn). The inside arm is
  shorter and narrower, the outside longer, wider and where the bend's fast water is.
- **Wide water below the drop**: the pool and the low divider gave way to 36 units of river 14
  wide with three islands of different sizes in it (`braid`, `boatTrack.wide`), then 8 units
  narrowing back before the kraken's bend (`narrows`).
- **The water parts round an island** (`parted` in rafts.ts): beside one it runs down the middle
  of the arm, the narrower arm slower; in front of one it pushes sideways off the nose.
- **The current wanders**, a little, from side to side in two slow waves from where the seed puts
  them (`boatTrack.wander`). Without it the river was an attractor: the start's own jitter was
  gone by the first bend, and in twenty races the same boats took the same side of every island.

Twenty races of 12 (simulation seconds), against the same seeds before:

| | Before | Forks and wide water |
|---|---|---|
| Home | 240 of 240 | 240 of 240 |
| Stuck, put back | 0, 0 | 0, 0 |
| First home | 67.1 | 73.5 |
| Order at halfway against the finish | 0.16 | 0.15 |
| Lead changes | 7.5 a race | 5.4 |
| Starting slots the winners came from | 11 of 12 | 11 of 12 |
| Went over (righted where they were) | 45 | 84, the extra at the kraken |

Each island's arms, in places gained between going in and coming out, per boat:

| Island | Arm | Boats | Places |
|---|---|---|---|
| Fork (first bend) | outside | 177 | -0.01 |
| | inside | 63 | +0.06 |
| Wide water, first | left / right | 120 / 120 | -0.65 / +0.65 |
| Wide water, second | left / right | 139 / 101 | +0.58 / -0.84 |
| Wide water, third | left / right | 138 / 102 | -0.05 / +0.07 |

Before the narrower arm was slowed in proportion (`islands.narrow` 0.5), the fork's inside arm
gained 5.4 places a boat. The wide water's narrower arms cost under a place.

## Wide water that spreads the field (2026-12-25)

Joel, on the clip of `river2`: "Yes, fix both", to spreading the boats across the wide water and
keeping the camera on the leaders. Nearly every boat had gone down one side of the islands in a
line: in a straight current nothing parts a queue. Now where the river widens its water fans out,
each line of it keeping half its share of the width (`boils.fan`), and where it is wide it boils:
a sideways push at up to half the river's speed in two waves, 6 and 9 units long, running down it
in 2.5 and 4 s and leaning across it, from places the seed picks (`boatTrack.boils`). Only from
the pool to the kraken's bend: let act wherever the river is wider than its own width, it slowed
boats in the rapids. The wide water's islands stand 10, 20 and 30 units in, nearer its middle
(-0.2, 0.3, -0.3 across), so the water has room to spread the field before the first.

20 races of 12, the same seeds, before and after:

| | Before | After |
|---|---|---|
| Spread across the river before each wide island | 1.8 / 2.1 / 2.4 | 2.7 / 3.2 / 3.5 |
| Boats of 12 on an island's less used side | 3.4 / 3.7 / 3.6 | 3.5 / 3.7 / 3.9 |
| Places between an island's two sides | 1.3 / 1.4 / 0.1 | 0.0 / 0.3 / 0.0 |
| Lead changes a race | 5.4 | 6.6 |
| Order at halfway against the finish | 0.15 | 0.14 |
| Home, stuck, put back | 240, 0, 0 | 240, 0, 0 |
| Went over | 84 | 70 |
| Thrown boats that won | 3 | 5 |

The field uses the width, but it still leans to one side together, so how many take each side
hardly moved. Tried and not kept: the fan in full (boats rode the banks, a fifth of them within a
unit of one), boils at 0.8 (no better), and taking the wander out of the wide water (no change).

Found while measuring: a boat thrown off the kraken's bend fell eleven units onto the harbour,
past the line, and never finished. One that comes down more than 40 further on than it left the
water is put back (`back.ahead`; a geyser's throw onto the lower deck gains about 25).

The camera: at the rapids the race camera looked back towards the last boat close behind until
the leaders ran off the top of the picture. It now looks back no further than keeps the leaders in
the upper half (`riverChase.top`). Boats under the hype meter per sample, `river8` and `river3`:
0.32 and 0.16 (0.25 and 0.30 before). The geyser's shot goes up only for a boat among the first
four (`geyserShot.leaders`).

## Next

1. A camera that shows what is coming: from the race camera's steep places the river reads, but
   the next piece is seldom in the picture.
2. Joel's: which boat race the front page offers, whether the river keeps all four obstacles or
   the kraken is called by a full meter as at sea, and the river's name.
