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
