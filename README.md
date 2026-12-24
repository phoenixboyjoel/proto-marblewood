# Sample race video

`regatta-bay-12-float.mp4`: one regatta on the bay course, 12 boats afloat (`?float=1`), tacking,
seed `v1`. The squall is called at 0:20 and the wave at 0:34; nothing else is scripted.
The video is 54 s long, 1280x720 at 30 fps, H.264 with AAC sound.

Drawn frame by frame on a fixed clock (the page's and the sim worker's timers faked), from branch
`claude/practical-ride-32vnus` at 1a5f12a. The sound is the Stage's own generated sound, rendered offline
on the same clock and normalised to -16 LUFS. Media only: this branch shares no history with the code.

## regatta-ocean-creatures.mp4 (2026-12-24)

The ocean course, 12 boats afloat (`?sea=ocean&n=12&float=1&seed=oc1`), from commit 188ae1f. Three
races of the same seed, each with one rare creature called: the kraken (its arms curl in across
the course and hook over the leaders, then whip back as it lets go), the whale (flukes up, beating),
the serpent (swimming in a wave, its head bobbing). Each is its own shot, as on the Stage. 1280x720,
30 fps, rendered offline frame by frame; the sound is the page's own.

## regatta-ocean-12-float.mp4 (2026-12-24)

A whole race on the ocean course, 12 boats afloat (`?sea=ocean&n=12&float=1&seed=oc1`), from
commit d0abe45: the creatures bending, the cannons' rafts, smoke and shot, the slack and backed
sails and the skiffs. The kraken is called on the first long leg and the cannons after it (by
`window.game.call`, as a crowd would); the whirlpool holds and lets go as the course has it; the
race ends on the podium. A race has one rare creature, so the last seven seconds are the whale from
a second race of the same seed, called in the kraken's place. 1280x720, 30 fps, rendered offline
frame by frame; the sound is the page's own.

## regatta-ocean-creatures-v2.mp4 (2026-12-24)

The creatures after Joel's "fix all three", from commit 8f55cdb, ocean course, 12 boats afloat
(`seed=oc1`): the bigger kraken holding on through the catch and the throw, the whale made with a
whale's lines, the serpent as one body. The race camera at sea now stands low behind the boats,
and each clip starts with a few seconds of ordinary racing; the type is Rubik. Three races of the
same seed, one creature each. 1280x720, 30 fps, rendered offline frame by frame; the page's sound.

## regatta-ocean-12-float-v2.mp4 (2026-12-24)

The whole ocean race again, 12 boats afloat (`seed=oc1`), from commit 8f55cdb: the low race
camera behind the boats, the fixed creatures (the kraken holding through the catch and the throw),
the cannons, the whirlpool, the podium, and Rubik for the type. As before, the kraken and the
cannons are called by hand, and the last seconds are the whale from a second race of the same seed,
since a race has one rare creature. 1280x720, 30 fps, rendered offline frame by frame.

## regatta-ocean-creatures-v3.mp4 (2026-12-24)

After Joel's "fix those three next", from commit c4a4753, ocean course, 12 boats afloat
(`seed=oc1`): the race camera holding most of the fleet, left of the tower; the kraken's shot near
enough that the catch fills the picture, running through the throw with the boats thrown; the
whale solid, the boats going round it; the serpent. Three races of the same seed, one creature
each. 1280x720, 30 fps, rendered offline frame by frame; the page's sound.

## regatta-ocean-opening-cannons.mp4 (2026-12-24)

After Joel's "fix those two as well", from commit 7cabdf6, ocean course, 12 boats afloat
(`seed=oc1`): the opening going round the fleet on the line, the countdown and the start (0:00 to
0:15), then a volley of cannons, the gun's shot and back to the boats, with the smoke and splashes
near the camera thinned away (0:15 on). 1280x720, 30 fps, rendered offline frame by frame; the
page's sound.

## regatta-ocean-geysers.mp4 (2026-12-24)

The geysers, from commit ca5d3d9, ocean course, 12 boats afloat (`seed=oc1`), one race. First
the geyser on the run down from the gate: it bubbles as the boats come up, erupts under the
leaders and throws them on, in its own shot (0:00 to 0:06). Then the one on the last leg, between
the last buoy and the finish: the fleet comes round the buoy, the geyser bubbles, and the column
goes up in the front of the pack. Watch the tower change as it does (0:07 on). 1280x720, 30 fps,
rendered offline frame by frame; the page's sound. The geysers have none of their own yet.
