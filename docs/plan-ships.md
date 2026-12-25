# Marblewood: ships

Written 2026-12-18 on Joel's direction: Twitch integration waits; the work goes into quality and
fun, and the next push is ships, with obstacles at sea. It extends `design.md` and
`plan-tracks-water-powerups.md`; where they disagree, this is newer. Nothing here is built yet.

**The research behind it** is in `research_notes/Ships/` (six notes, each with its sources and a
"not verified" list). Every note was gathered from search results: most pages could not be
opened from the build machine, and the search budget ran out on three of them. Read a claim
there as "a source says", not as checked.

| Note | What it covers |
|---|---|
| `stream_ship_games.md` | Chat ship games, duck derbies, how SailGP and the America's Cup made sailing watchable |
| `hazard_design.md` | Each of the 17 obstacles, game by game and in myth; principles; a table of what each does to a self-sailing boat |
| `sailing_sim.md` | Wind shadow, gusts, current fields, boat AI, courses, and ten sim changes in order with their checks |
| `water_rendering.md` | A shared wave function, sea shading without render targets, wakes, weather, costs |
| `models_and_assets.md` | Licences (Kenney, KayKit, Quaternius, AI tools) and how to make the boats and creatures |
| `feel_and_polish.md` | Juice for a game nobody steers, the round as a ceremony, audio, suspense and how to measure it |
| `asset_sources.md` | Poly Haven and Sketchfab assets to download on Joel's PC, with links and licences |

**The line that still holds** (rule 2): we take mechanics and principles. No course, name, art,
UI or sound is taken from any game named in the notes.

## 1. What the research says, in short

1. **Nobody runs a chat ship race.** Every chat ship game found is a battle (ChatterShips,
   ViewerSea, Sea Raiders, Plunder!), and none publishes an audience. The nearest races are two
   small duck racers. The space is open; that it is wanted is not shown.
2. **People back a named racer, not the boat.** Charity duck derbies sell one adopted duck per
   person by the tens of thousands, and one gives a prize to the last duck. So the viewer's
   marble rides its boat, visibly, and the name is the hook, as in the marble race.
3. **Sailing became watchable when the race was drawn on the water.** SailGP and the America's
   Cup draw ladder lines across the course, the boundaries, distances and an animated wind field
   over the live picture, and credit them with casual viewers' understanding. Boats spread across
   open water where marbles follow a track, so a ship race needs this more than a marble race.
4. **Big sea hazards warn in several ways before they strike, and everything that grabs lets
   go.** A kraken darkens the water and its music starts first; a giant squid is marked by gulls;
   rogue waves are shown on the map. Ours cannot be dodged, so the warning is for suspense: it
   shows where and roughly when, so a viewer looks for their own boat (rules 8 and 11 already).
   Every holding hazard has a release (rules 7, 9 and 13 already).
5. **What mixes a field hits the front or helps the back; an even penalty changes nothing.**
   Our own measurements say so (rule 26), and so do Mario Kart's lightning and Pirates!' storms.
   Hazards that move a boat make stories; ones that only cost time do not.
6. **Wind shadow is the best new mechanic.** A boat's wind shadow reaches several lengths
   downwind. Running before the wind, the boats behind take the leaders' wind and close up;
   beating, the leaders shadow the rest and spread. A catch-up the viewer can see, not a
   hidden rubber band.
7. **The Regatta is less of a race than RESULTS.md says.** Its report reads the leader every
   tenth of a second by straight-line distance to the next buoy, and two boats on opposite tacks
   swap that without either gaining. Measured today on 200 boats, five races: 16 to 25 lead
   changes as reported; **3 to 6 when a new leader must hold for two seconds; 3 to 5 by progress
   along the leg**. That is about where the dry courses are. Fixing this is the first job.
8. **Audio is the biggest gap in looking finished**, and procedural sea sound in Web Audio is
   proven. Music must be ours (Twitch mutes matched audio in VODs), with an off switch.
9. **Suspense keeps viewers watching but does not bring new ones** (a Twitch study of CS:GO
   streams), and it can be measured: how much belief about the winner is expected to move.
10. **No free source matches our look for the creatures.** Kenney's Pirate and Watercraft kits
    are CC0 and match the playset, but are plain. No CC0 kraken, serpent, mermaid or white whale
    in a toy style was found. Quaternius has a licence of its own since August 2026 that forbids
    passing the files on: keep the rule of no new Quaternius downloads.

## 2. Decisions

**Joel took every default on 2026-12-18** ("go with the defaults"): ships beside the marble
courses, each viewer's marble rides its boat, a toy sea in a tray in the playroom, boats painted
flat with no grain, no music until there is a track we own. The choices are kept below as asked.

1. **Is the ship race a new kind of race beside the marble courses, or does the game become
   ships?** Default: beside them. The marble courses, lobby, vote and UI stay; a ship race is a
   course that is sea, run by the same channel, lobby and podium.
2. **Does each viewer's marble sail its boat?** Default: yes. The marble sits in a cup in the
   boat, in its own look, and `!play` and `!marble` work unchanged. Crews of several marbles
   (Raft Rush) stay a team format.
3. **What is the sea?** This sets the whole look. Default: (a).
   - (a) **A toy sea in the playroom**: a big shallow tray or paddling pool on the rug, glossy
     painted-looking water with chunky waves sized to the boats, wooden toy boats, toy creatures.
     A hurricane and a tsunami are a toy storm, which is funnier and keeps rule 28's room.
   - (b) **Bathwater**: clear, with caustics on a tiled or wooden floor below.
   - (c) **Open sea to the horizon**: the boats stay toys, the sea and sky are real-ish. The
     biggest drama for storms, and the furthest from the playset.
4. **Grain on boats.** Rule 30 says nothing that moves is grained. Default: boats are painted
   wood, flat, like a painted toy, and the rule stands.
5. **Player-facing names** for the mode, the hazards, the boats and any announcer lines:
   `TODO(joel)`, as always.
6. **Music.** It has to be ours. Default: none until a composer or a cleared track is found; the
   sound bed and stingers carry the race meanwhile.
7. **Assets.** Default, on Joel's word (2026-12-18): the boats and creatures are made by Blender
   script here (`bpy` installs from PyPI, so they can be built and rendered on the build machine),
   and the Poly Haven and Sketchfab list in `asset_sources.md` is downloaded on Joel's PC and
   wired in later. Also wanted from his PC: Kenney Pirate Kit, Watercraft Kit and Nature Kit.

## 3. The plan, in order

Each step ends in something that can be watched and measured, is raced by the bots at 12 and at
300 before it is kept (rule 34, twenty races where counts are small, rule 42), and is costed
with `?drawtime=1` on and off when it changes the drawing (rule 27). Every number is in
`tuning.ts`. The ship work goes in new files where it can (`src/core/sea*.ts`,
`src/render/sea*.ts`), so it merges cleanly with what is on Joel's PC and not yet on GitHub.

### Step 1. Measure the Regatta honestly

- `tools/regatta-report.ts`: lead changes by progress along the leg, held two seconds; the order
  at the quarter points as `npm run story` does; the share of the back half that reach the front
  quarter; boats stuck; first to nine in ten and to last. Re-record Step H's numbers.
- **Done when** the report shows both measures and RESULTS.md says which the old figures were.

### Step 2. The sea as a simulation: current, gusts, shadow, a course as data

- Speed over the water plus a current field, set in the one place `step()` sets a boat's speed
  (`src/core/sea.ts`). A zero field gives Step H's results exactly.
- A wind strength field: gusts and lulls that drift downwind and show on the water.
- Wind shadow, capped so the middle of 300 is never stopped (rule 13).
- A sea course written as data, like rule 6: marks, gates, rocks, zones (current, shallows,
  whirlpool) from a list of pieces in `src/core/sea-pieces.ts`, with an entry for each kind. The
  builder checks rule 12 (no gap narrower than a boat is long).
- Steering round static obstacles by a distance field per mark; each boat's first tack side and
  escape drawn from its seed; a boat stuck several seconds is carried, and any carry is a course
  bug.
- The last leg is never a beat in any wind the vote can give; a wind vote is not offered once
  the leader is on the last leg.
- Character by how a boat sails (tacks often or seldom, hunts gusts), not by how fast it is.
- **Done when** lead changes by the honest measure are clearly above Step 1's, the tail from
  first to last is under Step H's, nobody is unfinished, and step p99 stays well under budget at
  300.

### Step 3. The look of the sea and the boats (the first big step in quality)

- One wave function in `src/core/waves.ts`, 4 to 8 Gerstner waves, used by the simulation and
  copied into the sea's shader. The sea: a displaced grid, fresnel, a sky gradient, a sun glint,
  depth colour from the floor, crest foam; no reflection render targets (`Water.js` and
  `Water2.js` draw the scene again) and no `PMREMGenerator.fromScene` (rule 18).
- Boats pitch, roll and bob from four samples of the same waves, drawn only; the physics stays
  flat, so recorded results stand.
- New boats made by Blender script (extending `tools/make-models.py`): a lofted hull with real
  bevels, a cup for the marble, a sail with full, slack and backed shapes blended by the wind,
  a few hull and sail shapes, painted per boat, one instanced draw.
- Wakes for the whole fleet in about two draws (trail ribbons and a wake quad per boat), foam
  rings at hulls, bow spray.
- **Readable sailing:** the wind drawn on the water, ladder lines across the course, the marks
  and the next mark of the leaders; the tower ranked by progress along the course.
- The race camera, the high view and the follow view for a fleet on open water; the photo of the
  finish at the line.
- **Done when** a screenshot reads as a finished game to someone who has not seen it, and
  `?drawtime=1` shows the sea's cost on Joel's PC.

**Step 3 so far (2026-12-18).** Done: the boat (`tools/make-boats.py`, `public/models/boat.glb`),
drawn per boat with its sail set by the wind (`src/render/boats.ts`); the waves
(`src/core/waves.ts`) and the sea drawn from them (`src/render/sea.ts`), with the boats and their
marbles riding them; the marks as floats, posts and rocks, and the whirlpool turning while it holds
(`src/render/marks.ts`); wakes (`src/render/wakes.ts`); the wind and its gusts on the water. Not
yet: ladder lines and each leader's next mark; the cameras for open water (the race camera trails
fast boats at the top of the picture); the photo at the line; a sail's backed and slack shapes and
a second hull (done since, below); seating chat's marbles in the boats (a regatta has no lobby yet); and what all of it
costs on Joel's PC (`?drawtime=1`, with `?waves=0` beside it).

**Slack and backed sails, and a second hull (2026-12-24).** Both are bent in the vertex shaders of
`src/render/boats.ts`, not made in Blender (Blender's `bpy` does install from PyPI here, which
was not tried until afterwards), since a shape key per
state would be three more attributes for the one the shader can work out. A sail head to wind is
slack and flaps, a ripple running aft from the mast that grows towards the leech; a sail is backed
while its boom is still out on the side the wind now comes from (swinging across after a tack) or
its boat is going astern, and then its belly turns towards the wind and it creases. Every other
boat is a skiff (`hullOf`): the same hull narrowed at both ends, its bow drawn out forward of the
mast and its freeboard a little lower, so from above a dozen is six round toys and six slim
skiffs; its trim is bent with it. Numbers in `sailLook` in `tuning.ts`. On the bay, 12 boats
afloat, the sails went slack in the whirlpool, where boats are turned every way, and at the mark
roundings; backed at the gun, as boats held at the line gathered way from going astern. Neither
lasts long, and at the race camera's distance a sail is a few dots: the states read in the closer
shots (the start's flyover, a set piece's shot, the photo, the dock). Drawn only: nothing in the
race reads them, and no result changes.

### Step 4. Hazards built into the course, and the first sea course

- Rocks, reefs (slow, not stop), sandbars (ground for a fixed time, then float off), rapids (a
  current down a channel), and the whirlpool as a hold: it draws boats in and round until a share
  of the fleet is in, then throws them out together down a run (rules 9, 10 and 26).
- Every hazard in three beats: the tell, the act, and something that stays.
- One original course that uses them, laid out where a pack is (rule 10: what needs a pack goes
  where there is one).
- **Done when** the course passes the bounds at 12 and 300, each hazard's effect on order is in
  the report, and no boat is unfinished or carried.

**Step 4 done (2026-12-18).** Reefs, sandbars and the current on a course, the whirlpool kept to
its own leg, and `shoals`, raced at 12 and 300 with nobody unfinished or carried; each hazard's
effect is in RESULTS.md. Rapids are a current in a narrow channel and need no piece of their own.
Not done: the tell for a sandbar (a boat cannot see one coming; it is drawn, which is the tell for
a viewer) and a sound for each (Step 5).

### Step 5. A whole round that feels finished: ceremony and sound

- The round as a ceremony: lobby with boats arriving at a dock, a flyover of the course, a
  countdown and a start gun, the race, the final leg, the finish and its photo, a slowed replay
  when the margin is close, the podium, results, and a designed way back to the lobby.
- Sound for every state: a procedural sea bed, wind, hull and sail sounds following the fleet,
  one-shots and stingers for each hazard, crowd swells on lead changes and close finishes, from
  CC0 sources with a provenance file. Music off until it is ours (decision 6), with a switch.
- An announcer strip, one line at a time, calling lead changes, climbs, a hazard about to act
  and the final leg; lines are `TODO(joel)`.
- UI motion: rows slide, numbers tick, cards ease in.
- Suspense, surprise and dead air added to `npm run story`, and to the regatta report.
- **Done when** a round with the screen covered still says what is happening, and one watched
  end to end has no frame that reads as a reload.

**Step 5 done (2026-12-18), but for what is listed here.** Done:
- the sound (`src/sound.ts`): beds, one-shots and stingers made in Web Audio, a music bus with a
  switch, and the level in `stats().sound`;
- the held start, with its count and gun;
- the caller and its line (`src/caller.ts`, `src/ui/call.ts`);
- the tower's rows sliding, the podium's entrance and landings, and the dip between race and lobby;
- suspense, dead air and moments in `npm run regatta`.

Not done:
- a crowd in the sound (a procedural crowd sounded like wind on paper: it wants CC0 recordings,
  chosen by ear on Joel's PC).

Done since, on 2026-12-18 (RESULTS, "What step 5 left"):
- the regatta's own photo of the finish;
- a slowed replay of a close finish, for marbles and boats;
- a lobby at sea: boats come in to a dock as viewers join (`src/render/dock.ts`);
- a flyover of each sea course while its start is held (`flown` in `stage.ts`);
- the camera coming in on the final leg;
- the strip's numbers ticking;
- suspense, dead air and calls in `npm run story`.

How it sounds is unheard; that is for Joel's PC and OBS.

### Step 6. Weather and the crowd's hazards

- Storm cells (strong wind inside, rain, noisy steering), lightning inside a storm (a struck boat
  stalls; at most three flashes a second, WCAG 2.3.1, the limit in `tuning.ts`), fog (a boat
  steers to a mark it cannot yet see), doldrums (wind to nothing, current only), a big wave that
  starts behind the fleet and carries the back forward, shore cannons that land on a marked spot
  where the pack will be and push boats aside.
- Through the existing events and vote (`events.ts`): announced before they act, never naming a
  boat, `PASSING` for anything callable only for a moment.
- Capsizing as an event: no sail, drifting, drawn rolled over, then righted, like a raft's spill.
- **Done when** each is raced with and without it, moves places by the measures of Step 5, and
  hits the front at least as hard as the back.

**Step 6 done (2026-12-18), but for** the hurricane (Step 7's finale) and capsizing as an event
of its own. Storm with lightning, fog, calm, cannons and the big wave are crowd events at sea
(`src/core/weather.ts`), drawn by `src/render/weather.ts`, heard in `src/sound.ts`, and raced
with `npm run regatta -- --event NAME` and `--events`. A boat struck by lightning is drawn
knocked down and righted, which is the capsize's look. What they do, from
`docs/spikes/RESULTS.md`:
- each falls on the front at least as hard as on the back, and the wave on the back;
- **none mixes the field by itself.** At 12 boats the fleet is ten units long, so a cell
  covers all of it, and at 300 it is strung out round the course. Either way the cost is close to
  even. The lake's storm and the bay's calm are the only ones that moved the order past chance;
- what they do is fill the race: a crowd calling them took the lake's longest silence from 27 s
  to 17 s.
The mixing at sea stays the hold's (rule 13). How the weather looks at speed, and what it costs
to draw, are for Joel's PC.

**Capsizing done (2026-12-18)**, as the crowd event `squall`. A line of wind and rain runs back
from just ahead of the leader to the middle of the fleet. Each boat it passes goes over with an
even chance; a capsized boat has no sail for 4 s, drifts downwind and with the current, is drawn
on its side, and is righted. It costs the front quarter more than the back half on every course
(at 12: 2.0 against 1.2 s on the lake, 1.7 against 0.5 s on shoals; at 300, 1.7 against 0.0 s). It
moved the order on all three, down to a finish that kept nothing of the order at the call on
shoals, and it is still not a hold. Every boat finished. Numbers in `docs/spikes/RESULTS.md`.

### Step 7. Rare set pieces

- The kraken (tentacles rise in a marked patch, hold who they catch a fixed time, toss them on
  together), the white whale (surfaces in the leaders' line, a solid moment and a wake), sirens
  (boats in a band steer toward rocks for a set time, then resume), a sea serpent crossing the
  course, and a hurricane as a finale (the wind turning round a centre).
- At most one rare one a race, allowed by conditions (open water, no other event live), not
  only by odds.
- Creatures by Blender script: tentacles and serpent bent in the vertex shader with no rig, the
  whale's tail on a short bone chain. A mermaid or siren as a carved figure on the rocks.
- **Done when** each is raced like the cards (rule 8), at 12 and 300, and seen from its own
  shot (rule 29).

**Step 7 done (2026-12-18).** All five are in (`src/core/creatures.ts`, `src/render/creatures.ts`,
`tools/make-creatures.py`):
- each was raced like the weather, at 12 boats over twenty races on three courses and at 300 on
  the bay;
- each has its own shot while it acts.

The kraken is the one that mixes, as a hold. The rest cost the front a second or two at 12,
more at 300, and fill the race. How they look at speed, what they cost to draw, and how they
sound are for Joel's PC.

**The creatures move like creatures (2026-12-24).** Still no bones: each is bent in its vertex
shader (`bent` in `src/render/creatures.ts`, numbers in `rareLook.bend`), and its shadow the same
way. A kraken's arm curls more towards its tip than at its base, walked up its length in eight
steps: a little while it rises and writhes, hooked over the band while it holds, whipped back as
it lets go; each arm a little differently. The arms curl in across the course, not along it:
along it, the race camera behind the fleet looked down each hook and saw a straight horn. The
whale's flukes stand out of the water and beat while it lies there, and come up higher as it
dives (lying where it was drawn, its tail was under the water). The serpent's humps rise and fall
in a wave running back along it, each leaning into its bend, and its head bobs and casts. Drawn
only: no race result moves.

**Bigger, longer, rounder, and one body (2026-12-24, Joel: "Fix all three").** The kraken's arms
stand 4.6 high, not 3.2, and thicker; it holds on `krakenHold` (3 s) after three in four of those
racing are in, where it used to let go at once, and its shot runs through the throw. Raced on the
ocean with 12 boats afloat, eight seeds before and after: it catches 11.6 boats, not 9; the first
home is 1.7 s later (99.8 to 101.5), the last 1.6 s; it costs the front 4.7 s, not 1.6, and the
back 2.4; the order it keeps falls from 0.28 to 0.07; everyone finishes. With 300 nothing moved:
there its 15 s limit lets go before the share is in. The whale is made again with a whale's lines
(a rounded body tapering to a narrow stock with knuckles, a blunt rounded head, a hump, a narrow
jaw, flippers, notched flukes) in the same paint, by `tools/make-creatures.py` run with `bpy` from
PyPI. The serpent's body is one tube along its trail, built each frame, its back always out of
the water: humps drawn one by one read as strips. Its shot travels with it, and every set piece's
shot comes down once no boat has been near it for 0.8 s: the serpent's stood five seconds on an
empty sea.

**The race camera at sea (2026-12-24).** It stands low behind the leaders along the way they are
going, turned after them over 2.5 s so a tack does not swing it, five units back and a share of
how far apart those it goes with are, and keeps up with them closely (`seaChase`). It stood at a
corner over them, from the steep places made for a floor between walls, and a boat was a speck
with no horizon. It eases back out of a shot over 1.2 s. `?seacam=0` is the old camera.

**Three more (2026-12-24, Joel: "Fix those three next").** The kraken's shot stood its span off
and the catch was a third of the picture: it stands from `krakenFrame` (5.5) now, and once the
kraken throws, it goes with the thrown boats for 1.8 s before easing back. A boat sailed into the
whale: it was only a push, and its flukes stand wider than its body. It is now solid as drawn
(four posts along it, flukes widest) while it lies there and half its dive. Ocean, 12 afloat,
eight seeds before and after: first home 101.0 to 100.2 s, last 108.3 to 107.4, its cost to the
front 0.9 to 1.75 s and the back's 0.36 to 0.35; all home. With 300, nothing moved. The race camera
at sea held three or four of twelve, since it went with the first and those within a small
field's 5 to 8 units of it; at sea that is 9 to 15 units, it stands back to 11 for them, and it
stands and looks a little to the right, so the boats are left of the middle, clear of the tower.

**More boats in view, and a finish to read (2026-12-24, Joel: "Keep more boats in view", and
"nick what they are doing best and do it for ours").** The race camera at sea went with the
leaders within 15 units of the first, of the first eight, and once the fleet was strung out
that was three or four boats of twelve. It now holds as many of the leaders as fit (`seaFit` in
`stage.ts`): the first k, from all of a small fleet down, tried with a camera of its own at each
distance up to 14 units and from six views (straight behind, higher, and swung round towards
the side, up to near broadside), clear of the tower. `stats().inView` counts the boats racing
in the picture; the ocean, 12 afloat, seed `oc1`, counted every fifth of a second before the
first boat home:

| | boats in view | strung out, at 35 s | 4 or fewer in view |
|---|---|---|---|
| before | 7.1 | 4.1 | 24% of the race |
| allowed back to 16 units, from behind | 10.5 | 9.5 | 4% |
| back to 12, with the views | 9.3 | 4.7 | 8% |
| back to 14, with the views (kept) | 9.8 | 7.4 | 4% |

At 16 units the boats were specks. At 14 they are small in the strung-out stretches, and the
names over them in a race from chat are what make them followable: that is how the marble games
with chat do it. The finish was the other thing to read. Boats coming at it from one side aimed
a boat's length in from its end post, and piled up there for up to three seconds, some just
outside the line, while the tower had them all but home: the winner shown first went to fourth
and back. They aim `lineInset` (4) in now, and the jam is gone; on the ocean the last boat home
comes 2.4 s sooner, and the bay, the lake and the isles are as they were or a second sooner at
the back. The finish has a chequered banner from post to post, over the waves that hid its
floats; near the finish the camera holds the posts too; and the winner has a shot of its own as
it crosses, near and from ahead (`winnerShot`, four seconds), under the podium's name and time.
How it won ("from 8th at the whirlpool") would need words, which are Joel's: `TODO(joel)`.

Then, from the same note. **The winner's shot** first went with the winner, and the winner goes
on into the berths past the line: four seconds in, the camera stood among the boats there. Put
past the end post, the post's float filled the picture and the winner left it. It now stands
still, 3.5 behind where the winner crossed and 2.5 towards the middle of the line, and turns
with it: the winner goes on under the banner with those chasing it coming in behind. The winner
had no name in it, since names went only on boats still racing; the first three home now keep
theirs, with their places. **The whirlpool** was drawn with arms that turned faster nearer its
middle, by the race's clock over the distance from it, so they wound tighter every second; by
the time the leaders came to it, 50 seconds in, they were finer than a dot of the picture and
read as thin white rings. Each spiral now turns as a whole, over a dark hollow shaded lighter on
its far side, with a ring of churned water round its edge, and while it holds boats the race
camera holds the whole of it (and for three seconds after it lets them go). **Where they are
going**: a column of light stands over the mark the leader is sailing for, as well as the ring
on the water.

**Geysers (2026-12-24).** Joel's list of obstacles from 2026-12-18 left geysers out by mistake;
they are in now, as a piece of a sea course (`geyser` in `src/core/sea.ts`, `erupt` in
`regatta.ts`, `geyser` in `tuning.ts`). The nearest earlier idea was the Blaster of
`plan-tracks-water-powerups.md`, water jets pushing a marble field uphill, never built. A geyser
is a vent in a ring of rock that does nothing until a boat within `reach` (5 units) of it will,
going as it is, be over it when the warning ends. Then it warns: the water over it bubbles and a
ring round it pulses for `warn` (1.5 s). Then it erupts: a column of water `height` 7 high stands
over it for `show` (1.6 s) with spray falling from it, and every boat over the vent while it
stands is thrown on towards its next mark, once, a push of `throw` (10 units a second) that dies
away as the cannons' does. It rests for `rest` (3 s) and can warn again. Warned by distance
alone, it went off as the leaders came up and was over before they were on it. The builder keeps a geyser clear of rocks and buoys. Each geyser's first eruption of a race has a shot of its own,
from the side the race camera is on (`shotBack`, `shotUp`, `shotLook` in `geyserLook`); after
that the race camera stays with the leaders, since with 300 a geyser goes off every few
seconds. `?geysers=0` on the Stage and `--no-geysers` on `npm run regatta` turn them off.

The ocean has two, on the lines the boats were seen to sail: one on the run down from the gate,
and one on the last leg, between the last buoy and the finish. Raced afloat, same seeds with and
without:

| | first home | last home | order at halfway | lead changes | longest silence | boats thrown |
|---|---|---|---|---|---|---|
| 12 boats, 8 races, without | 99.1 s | 106.6 s | 0.12 | 38.9 | 31.0 s | |
| 12 boats, 8 races, with | 94.8 s | 105.8 s | -0.09 | 40.6 | 26.9 s | 10.4 a race |
| 300 boats, 3 races, without | 98.9 s | 139.2 s | 0.03 | 69.7 | 30.4 s | |
| 300 boats, 3 races, with | 95.5 s | 135.6 s | -0.11 | 73.7 | 26.1 s | 125 a race |

The race is about four seconds shorter for the first boat home and less for the last, since a
throw is forward. A throw puts a boat 9 units ahead of where it would have been ten seconds later,
two to three seconds of sailing, and the boats round it are not moved (`gain` measured beside the
same seed with the geysers quiet). **What a throw is worth depends on what comes after it.** The
first geyser is before the whirlpool, whose hold lets everyone go together, and a boat it threw
finished no better: 1.4 places worse of 12 where a boat not thrown was 1.1 worse, and 40 worse of
300 where any boat's finish moves about 100 places either way when the same seed is raced with
something changed. Thrown on the last leg, a boat finished 1.7 places better of 12 and 29 better
of 300. Sixteen races at 12 and two at 300. The first one is there for the sight of it on the
way down the course; the second is the one that can change a finish. The second was first put
where the fleet did not go, and threw two boats in sixteen races: where a boat sails on a leg is
learnt from the race, not the chart. Nothing is left unfinished, no rule is broken, and no boat is held. It has no sound (sound is on
hold), and its name is a working one, `TODO(joel)`.

**And two more (2026-12-24, Joel: "Fix those two as well").** The opening flew the course from
the start line to the finish, and the camera then flew back to the boats: six seconds of empty
water before a boat. It now goes round the fleet waiting on the line, from a little ahead of
beside them, low, round to behind them looking up the course, where the race camera takes over
(`flyoverRound`; `?flyover=course` is the old flight). The cannons' smoke and splashes covered
the boats when the camera came back from the gun, low behind them: smoke and splashes now thin
away between 5.5 and 2.5 units from the camera, a splash is smaller and paler, and the gun's own
cloud is six smaller puffs, not nine. The gun's shot still shows the gun firing and the trail.

**The cannons show where a shot comes from (2026-12-24).** The batteries stood at the lake's walls,
and from the race camera only the balls and the splashes showed: on the ocean a battery was 34
units from where its balls landed. Now each battery is a gun on a raft, square across the course
from where the leaders will be and `cannonOff` (12) from it, or at the water's edge if that is
nearer (only where they are drawn: the simulation never used it). A gun kicks back, flashes and
throws out smoke when it fires, and each ball leaves a line of smoke behind it, an arc back to the
gun. The first two balls of a volley are seen from over the shoulder of the first one's gun, out
to where they land among the fleet (`?pieces=0` keeps the race camera), about three seconds; the
place is chosen once for the volley. From the race camera the later balls still mostly land at
the foot of the picture and arc in from beyond it: that is what the shot is for. A gun at the
water's edge is seen from along the shore instead, since behind it is the shore. Raced with the
cannons called on the ocean, 12 boats afloat over six seeds: every result the same.

### Step 8. Courses and the finishing pass

- Two more original sea courses, each built round its set pieces, raced at 12 and 300.
- The downloaded assets from `asset_sources.md` and the Kenney kits wired in where they beat the
  scripted ones, each with its licence and provenance.
- A pass over the marble courses with what Steps 3 and 5 made: the sound, the ceremony and the
  UI motion apply to every race, not only ships.
- **Done when** Joel has watched a full round of each course on his PC and in OBS.

**Step 8, as far as it goes here (2026-12-18).** Done:
- two courses, `isles` and `ocean`, raced at 12 and 300 and with each set piece;
- islands drawn as islands;
- every sea course on the front page, each card a chart;
- the final leg called on marble courses;
- two faults in steering round rocks fixed.

Left for Joel's PC: the downloaded assets, and watching a full round of each course there and in
OBS.

## 4. What cannot be checked from the build machine

- Frame rate and the sea's cost: the build machine draws in software. Every `?drawtime=1` figure
  that counts is from Joel's PC.
- OBS, sound reaching OBS, and a stream's compression of the sea and the rain.
- The weather at speed: the storm's rain (420 streaks), five layers of fog, the wave's crest,
  and what each costs to draw (`?drawtime=1` with `window.game.call('storm')` and the rest).
- The set pieces at speed and their cost to draw (`window.game.call('kraken')` and the rest; the
  hurricane only once the leader is 45% round), whether each one's own shot is well placed, and
  how their sounds sit under a voice.
- The two new courses watched end to end (`?scenario=regatta&sea=isles`, `&sea=ocean`), the
  islands and the rapids among them, and ocean's 300 at the Stage's pace.
- The assets of `asset_sources.md`, downloaded and wired in where they beat the scripted ones.
- Whether the cannons read at speed and through a stream's compression. On the build machine's
  frames they do now (2026-12-24, below); the smoke's cost to draw is for `?drawtime=1`.
- Whether viewers want a ship race at all. That is for a stream.

**Boats tossed by a geyser (2026-12-24, Joel: "Toss boats in the air").** In the geysers' clip
the boats a geyser threw slid on beside the column, and nobody could tell who was hit; the
column was a smooth, pale tube that read as glass. Now the race's own count of each boat's
throws goes to the Stage with the tick, and a boat whose count goes up is tossed: 3.2 over the
water and down over 1.3 s, rolling once, with a splash where the race has it land. It is drawn
only, so every result recorded with the geysers stands. The geyser's shot stands three quarters
from the side, 9 off: from behind, the boats tossed went away from the camera and were small by
the time they came down. It stays up until every boat tossed is down. The column is churned
water: lumps rushing up it, white where they stand out and at its top, ragged at its edges.

**Staying on the winner (2026-12-24, Joel: "Stay on the winner").** The winner's shot stood
still while the winner glided on to its berth, so it was close for about a second; then the
camera pulled back to the berths, and the finish banner lay across the row of boats. The shot
now goes with the winner for seven seconds (`winnerShot.seconds`, one value to tune), 4.2 behind
it, 2.2 towards the middle of the line and 3.2 up, eased after it so its glide and the waves do
not shake the picture; lower, a wave crest near the camera filled a corner of it. The banner
is left out while the shot is up: the camera follows the winner under it, and it lay across the
top of the picture. The view of
the berths once all are home stands 6 back and 7 up, not 9 and 8: its sight line to the boats
crossed the line at about 2.7 over the water, where the banner is, and now crosses it at about
3.5, over the banner.
