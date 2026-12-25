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

`regatta-ocean-names-finish.mp4` (2026-12-24): more boats in view, names on, and the finish.
0:00 to 0:14 is a strung-out stretch of the ocean, 12 boats afloat, seed `oc1`, race clock 0:35
to 0:49. First the camera as it was: 6.3 boats in view on average over that stretch, 4 or fewer
for 11% of it. Then the same stretch now: 7.8, and 4 or fewer for 1%. Over the whole race it is
9.8 in view on average, against 7.1 before. From 0:14, a whole race from a stand-in chat, from
the lobby: names over every boat from the start to the line. A vote, fog, the serpent, the
whirlpool (now a dark hollow with turning foam arms, not thin rings), the last geyser, the finish
with its banner, the winner's own shot as it crosses (named, with second and third), and the
podium. In this race's most strung-out stretch (about 1:14 to 1:26 of the clip), the leader is well
clear and the rest are spread over several seconds. There the camera holds the first three, named,
rather than all eleven as specks. 1280x720, 30 fps, rendered offline frame by frame, with the
page's sound.

`regatta-ocean-geyser-toss.mp4` (2026-12-24): the geysers toss the boats they throw. Ocean, 12
boats afloat, seed `oc1`. 0:00 to 0:04, the first geyser: two boats go up and over, rolling,
and come down further on with a splash. The column is churned water now, not a glass tube.
0:04 to 0:11, cannons called: the battery fires its volley, the balls trailing smoke. 0:11 to
0:19, the last geyser, between the last buoy and the finish: it catches the front of the pack
and throws several boats at once, then the finish and the winner's shot. The toss is drawn from
the race's own count of throws, so the race and its results are as they were. 1280x720, 30 fps,
rendered offline frame by frame; the page's sound.

`regatta-ocean-winner-toss.mp4` (2026-12-24): a whole race from a stand-in chat, names on, from
the lobby to the podium, with the boats a geyser throws tossed and the camera staying on the
winner. Ocean, 11 boats afloat, seed `oc1`. The first geyser throws FrostyAcorn21 up and over
(0:41). The last one, between the last buoy and the finish, throws four of the front of the pack
at once (1:27). Then the finish: the camera goes with the winner, TidyKettle, from as it crosses
into its berth, with the banner left out of that shot. Once all are home it looks over the
banner at the first three in their berths (1:34 on). In this race the field was home 3.6 s after
the winner, so the shot gave way to the berths then; in a race with a longer tail it holds seven
seconds. 1280x720, 30 fps, rendered offline frame by frame, with the page's sound.

`boat-track-river.mp4` (2026-12-24): the boats on a track. One whole race from a stand-in chat on
the river course (`?scenario=stream`, a working id), from the lobby to the podium. 8 boats, seed
`st1`. Nothing steers a boat: the current, the slope, the bends and the knocks between boats,
banks and rocks do it. The lobby shows the whole river from above. Then the run, a wide bend, a
pinch, rapids with rocks across the river (0:16 to 0:26), a drop into a pool with boulders, an
island splitting the river, a bend back, the line and the harbour, where the boats home glide to
berths in rows. The lead goes from SunnyLantern to JollyHeron to MistyOtter and back to
JollyHeron, who wins by 0.2 s. 1280x720, 30 fps, rendered offline frame by frame, with the
page's sound.

## boat-track-river-winner.mp4

The plain boat track (no obstacles), a whole race of eight boats from a stand-in chat, seed `st1`,
at 1280x720 from software rendering. It runs through the finish and the winner's shot. Nothing but
the winner is ringed while the shot is up, and no column of light hangs over the course once a
boat is home (commits d41763d and 915ced1 on `claude/practical-ride-32vnus`).

## boat-track-river-obstacles.mp4

The boat track with its four obstacles, a whole race of twelve boats from a stand-in chat, seed
`st1`, at 1280x720 from software rendering. In order: cannons on the inside bank of the first
long bend, the whirlpool in the pool, the kraken in the second long bend, and a geyser on the run
to the line. Then the finish and the winner's shot (commits 758bbc1 to b5fee24 on
`claude/practical-ride-32vnus`).

## boat-track-river-camera-water.mp4

The boat track with its new race camera and water: a whole race of twelve boats from a stand-in
chat, seed `st1`, at 1280x720 from software rendering. The camera stands low behind the boats on
the river's own line, looking down it to the next bend, from the first frame of the race. The water has the
sea's look, with foam at the banks, the drop and the rocks. The four obstacles, the finish and
the winner's shot are as in boat-track-river-obstacles.mp4 (commits 827671c to 913a04b on
`claude/practical-ride-32vnus`).

## boat-track-river-camera2.mp4

The boat track's camera and water after Joel's notes (2026-12-24): a whole race of twelve boats
from a stand-in chat, seed `st1`, 1280x720, software rendering. The camera stands back at a
middling height looking down the river, with the next bend or two in the picture. The water is
calm and clean, and the boats rock less. The whirlpool is out. The cannons, the kraken, the
geyser, the finish and the winner's shot are as before.

## boat-track-river-geyser-throw.mp4

The boat track with the geyser's throws done by the physics (Joel, 2026-12-24): a whole race of
twelve boats, seed `rafts-5`, 1280x720, software rendering. The run to the line now doubles back
beside itself, lower down. At about 0:39 the geyser on the upper deck throws boats up. One goes
over the low bank and comes down on the lower deck, and no. 5 goes from 4th to the lead and
wins. Nothing aims the throw. Commits 85b7bcb to 4860a5c on `claude/practical-ride-32vnus`.

## boat-track-river-cannons.mp4

The boat track after Joel's note on 2026-12-24: the flickering wood fixed, names that glide to a new
row, and cannons that move boats by physics. A whole race of twelve, seed `rafts-5`, 1280x720,
software rendering (so no anti-aliasing: edges shimmer more than they will on a real card). The
cannons now stand on the straight after the kraken. From 0:34 they fire into the field it has just
let go, and each splash throws the boats nearest it up and apart. The geyser follows at 0:38. Commits
be9abf3 to a3e8207 on `claude/practical-ride-32vnus`.

## boat-track-river-geyser-lower-deck.mp4

The boat river, 12 boats from a stand-in chat (seed `river8`, race `river8-r1`, the Stage's own
Rapier build), lobby cut. HazelRook70 is in 12th when the geyser throws it at 0:41.1; it comes
down on the lower deck at 0:42.0, taking 1st, and holds it to win in 47.6 s. Nothing aimed the
throw: the seed was chosen, the flight is the physics's. Plain names over the boats; the geyser's
shot follows the boats it throws and goes back to the race camera for the finish.

## boat-track-river-fling-winner.mp4

The boat river, 12 boats from a stand-in chat (race `river19-r1`, the Stage's build), lobby cut,
cannons at 40%. MistyComet, 8th, is thrown by the geyser at 0:41.7, falls over the edge of the upper
deck and touches the lower deck's water at 0:43.1 (put upright where it landed), is 1st from
0:43.2 and wins in 48.0 s. The shot follows it from the column to the water and goes back to the
race camera, which has it crossing the line. Made after the tower, podium and camera were made to
name a boat by the marble aboard it: in the clips before this one (`boat-track-river-*`) the
tower and podium could name another boat than the one in the picture.

## boat-track-river-geyser-edge.mp4

The boat river with the geyser moved near the edge of the upper deck (7b3ce60) and the cannons
at 40%, 12 boats from a stand-in chat (race `river8-r1`, the Stage's build), lobby cut.
WoollySparrow14, last of 12, is thrown by the geyser at 0:40.8, touches the lower deck's water at
0:42.2, is 1st from 0:42.4 and wins in 46.6 s; the camera has it crossing the line. Board, names,
podium and picture checked against each other at 0:05, the throw and the line. Nothing aimed
the throw: the seed was chosen.

## boat-track-river-kraken-arms.mp4

The boat river on e01459a: the kraken by its arms (3e7f4f3) and no drawn hop on a throw
(Joel, 2026-12-25: "Remove the fake hop"). Race `river2-r1`, 12 boats from a stand-in chat,
lobby cut; times are the race clock on screen. From 0:27 an arm falls across the river and the
field piles against it; shorter arms come down among them from each bank. At 0:30.8 to 0:31.1 an
arm rising beside the near bank carries NimblePickle32 up at the right edge of the picture and
throws it on past the bar: 8th to 1st by 0:31.7, and it wins in 43.3 s. At 0:37.9 the geyser
throws HazelBramble29 onto the lower deck, drawn only where the race has it: 7th to 2nd by 0:39.5,
2nd at the line. Board, banner and podium agree.

## boat-track-river-close-finish.mp4

The boat river (`?scenario=stream&n=12&seed=river8&chat=fake`), on code at 617acc8: the geyser
every 8 s, the kraken by its arms, its shot drawing back to keep its boats in the picture and over
the hype meter, no geyser shot near the line, and the race camera on the leaders alone on the run
to the line. Picked as the closest finish of `river1`..`river16` raced in the tool on the Stage's
build with a full lead pack (0.1 s between first and second; `river15` dead-heats at 47.7 but
nothing happens in it). GentleOtter wins in 46.9 s, HazelRook70 0.1 s behind, seen crossing.

## boat-track-river-forks.mp4

The boat river with forks and wide water (`?scenario=stream&n=12&seed=river2&chat=fake`), on
code at 9f046a5: an island down the first bend (0:04 to 0:10), and below the drop the river opens
14 wide with three islands, each with grass and the bigger two a tree, the field spreading round
them (0:22 to 0:28). The current wanders a little from race to race, so who goes which side
changes. Then the kraken, the cannons, the geyser (every 8 s) and the line. Picked as the closest
finish of `river1`..`river16` in the tool on the Stage's build: MistyOtter 53.0 s, PluckyWalnut
and MossyRook91 53.1 s.
