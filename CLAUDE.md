# Marblewood (prototype)

Browser marble racing for Twitch streamers: a streamer captures the Stage page in OBS and viewers
race from chat, an extension or the website. Design and phases: `docs/design.md`. What the other
games of this kind are and why they work: `reports/Chat marble racers what works.md`. This repo is
Phase 0, the risk spikes. Results against the gate: `docs/spikes/RESULTS.md`.

Stage 0, entered 2026-11-22. `TODO(joel):` set the kill review date.

## Prototype rules (studio)

- No test suite, no CI, no release pipeline. Do not refactor for elegance.
- Strict TypeScript. Every new dependency is justified in its commit message.
- One concern per commit.
- Player-facing names, dates and copy are never invented. Leave `TODO(joel):`.

## The rules this codebase depends on

1. **`src/core/` never imports three.js or the DOM.** It runs in a Web Worker and in Node, and
   it is what becomes `packages/sim`. Rendering only reads the arrays it produces.
2. **Tracks, layouts and names are our own.** Kenney kit pieces are parts; no course, UI or sound
   is derived from an existing marble game.
3. **Every tuning number lives in `src/core/tuning.ts`.**
4. **Collision surfaces are welded and use `FIX_INTERNAL_EDGES`.** Kit tiles need
   `withoutEndCaps` first. The measurements behind both are in `docs/spikes/RESULTS.md`.
5. **A race track is never narrower than six marbles, and has no gap between a tenth of a marble
   and 1.7 marbles wide.** A gap too narrow to enter is still a pocket beside a wall or a
   divider. A change to a course is checked with `npm run race`, not by eye.
6. **A course is a list of pieces from `src/core/pieces.ts`, written as data**
   (`src/core/courses.ts`, `src/core/course-data.ts`). A new kind of track goes in as a piece, not
   as hand-placed geometry in a course, and is given an entry in `KINDS`, or no course and no
   editor can use it. The builder checks rule 5 and the race report prints anything it finds as a
   `RULE` line. The built-in courses are not edited to try something: the recorded results were
   measured on them. A trial is a copy, saved from the editor to `courses/NAME.json`.
7. **A moving piece never closes a marble against the track.** Moving pieces are kinematic: they
   go where their `pose` says and nothing pushes back, so a marble caught between one and a wall
   or the floor is forced through it. A piece must leave room or move away from what it could
   pin. A new one is checked by the `fell` and `resets` columns of `npm run race`.
8. **A card fires at a marker, never at the moment it is played** (`src/core/cards.ts`). Viewers
   see the race seconds late. A card's effect lives in `world.ts`, its numbers in `tuning.ts`,
   and a new or changed card is raced by the bots (`npm run race -- --cards`) before it is kept.
9. **Water is a depth and a current over a stretch of track, not a fluid** (`src/core/water.ts`),
   **and every body of it needs a way out.** A pool's last marbles stop at the lip unless the
   current carries them over; a swirl at one speed holds marbles in orbit for good. Both were
   found by marbles that never finished: check `unfinished` with `--census`. What water looks and
   sounds like is drawn from that and simulates nothing (`src/render/water.ts`): a picture carried
   by the current, and spray where the race says a marble went in.
10. **A dry field does not mix after the start.** Off the pad it is a heap let go at once; from
    then on it is a queue, and a queue keeps its order through a lift, pendulums, a bucket, a
    loop or a peg field (0.95 to 1.00 kept on every recorded course). What mixes is a pool behind
    a hold, a bowl with a pack, the balcony, and, a little, a pegboard steep enough to bounce
    down. The dry way to mix a field again is a hold twice the track's width, let go down such a
    pegboard that narrows back to the track (0.67 kept; `courses/grand.json` is the pattern). A
    hold near the line opens on a share of the field, not a short clock: a clock starts at the
    first marble, and one that got away alone then sets the race's length. Measured in
    `docs/spikes/RESULTS.md`.
    **A piece that needs a pack goes where there is one.** The balcony, the bowl and a peg field
    do their work on a crowd and nothing on a stream. Put them straight after a gate lifts, or
    put a short hold in front of them. Two courses were laid out wrong on this before racing.
11. **A crowd event is announced before it acts, one at a time, and never names a marble**
    (`src/core/events.ts`). Pickups are pieces (`pickup(...)` in `pieces.ts`), raced with
    `--no-pickups` and without it to see what they do.
    **A gate the crowd has called open is the event's**: it stays down until the announcement
    is over and lifts then, and "open gate" is offered only while the gate is not about to lift
    by itself. Left to itself the gate lifted inside the announcement and the event did nothing:
    with a dozen marbles, three calls in four or more on every course. An event that can be
    called only for a moment is in `PASSING`, and a vote does not offer it.
12. **A raft's hull does not grip, and no gap on a raft course is narrower than a raft is long**
    (`src/core/rafts.ts`). With a grip of 0.3, forty rafts got 14 to 18 past a row of rocks; with
    0.05, all forty every time. Rafts are raced by `RaftRun`, beside `Race`; the `rush` scenario
    is theirs and marbles cannot race it.

    **The boat track is a river raced by boats on the current** (`boatTrackCourse` and `RaftRun`
    in `src/core/rafts.ts`, `?scenario=stream`, `docs/plan-boat-track.md`; Joel, 2026-12-24: "a
    wide ish track but a path for them to follow", "collisions and all"). A boat is a raft with
    the toy boat's hull and one aboard; nothing steers it. **The water drags it a quarter as hard
    as a raft, and runs fastest out towards a bend's outside** (`boatTrack.drag`, `thalweg`): at
    a raft's drag, down the middle, a boat was a cork and one starting slot won eleven races in
    twelve. It is lifted across a raft's width (`stance`), or it went over in every crowd. A boat
    home glides to a berth in the harbour past the line. Measured with `npm run rafts -- --stream`.
    **The river forks round islands and opens into wide water** (Joel, 2026-12-24: "it feels TOO
    linear, there's a middle ground"). An island is a piece (`island` in `pieces.ts`, `braid` for
    wide water with islands, `island` on a turn for a fork), solid, drawn as an island by
    `src/render/islands.ts` and not painted as the course. **The water parts round it and runs
    slower down the narrower arm** (`parted` in rafts.ts, `boatTrack.islands`): the first bend's
    inside arm is shorter, and at the arms' widths alone it was a shortcut that gained a boat 5.4
    places; slowed by its share of the wider's width to the power 0.9 the two arms are even.
    **The current wanders** (`boatTrack.wander`), a little, in two slow waves from a place the
    seed picks: steady, the river erased where each boat started, and in twenty races the same
    boats went the same side of every island. In 20 races of 12 with everything else as it was:
    all 240 home, none stuck or put back; the fork's arms 0.06 places apart; winners from 11 of 12
    starting slots; order at halfway 0.15 of the finish (0.16 before); lead changes 5.4 a race
    (7.5 before); the first boat home 6 s later on a course 6 units longer. A boat goes over at
    the kraken about twice as often (84 in all, 45 before): the field comes to its bar more
    abreast.
    **In the wide water the water fans out and boils** (`boatTrack.boils`, from the pool to the
    kraken's bend and nowhere else; Joel, 2026-12-25, "Yes, fix both"): where the river widens
    each line of it keeps half its share of the width, and where it is wide it pushes sideways in
    two waves that boats overtake, leaning across it. Through a straight
    current nothing parted a queue, and nearly the whole field went down one side in a line. In
    20 races of 12 against the same seeds: the field's spread across the river before each wide
    island 2.7, 3.2 and 3.5 (1.8, 2.1 and 2.4 before); lead changes 6.6 a race (5.4); order at
    halfway 0.14 of the finish (0.15); all 240 home, none stuck or put back; 70 over (84). The
    share that takes the less used side of each island hardly moved (3.5 to 3.9 boats of 12, 3.4
    to 3.7 before): the field still leans to one side together. Each island's two sides are
    within 0.3 places of each other (1.3 and 1.4 before).
    **In the wide water the race camera stands over the side the leaders are on**
    (`riverChase.across`) and does not look down for a boat nearly under it (`under`): on the
    middle line an island filled the picture, and boats beside it turned the picture to the water.
    **It looks back for the boats close behind no further than keeps those it goes with in the
    upper half of the picture and well in from its sides** (`riverChase.top`, `side`): let look
    all the way back, at the rapids it stood on the 11th and 12th while the leaders ran off the
    top, and after the hairpin the leaders went off its edge (Joel, 2026-12-25). Nor does it
    look so far ahead down the river: just past the hairpin it stands round the bend, beside them.
    **The winner's shot is the sea's** (`winnerShot`), taken across the river's own line. **While
    it is up nothing but the winner is pointed out** (Joel, 2026-12-24): a viewer's `!me` or card
    ringed the boat in third beside the winner, and the ring read as the winner's. At sea, the
    leader's mark is not lit once the winner is home: its column of light was a haze over the shot.
    **The river's whirlpool is out of the river for now** (Joel, 2026-12-24: "the whirlpool
    sucks"; `whirl` off in the worker, `--whirl` on `npm run rafts`), its code kept
    (`turnWhirl` in rafts.ts, `riverWhirl` in `src/core/river.ts`, `boatTrack.whirl`). It formed in the pool as the leader comes, holds the
    boats that reach it going round, and lets them all go together on three in four of those
    racing or after twelve seconds (rules 9 and 10). In twenty races of twelve it held nine and
    let them go in 6 to 12 s; the lead changed 8.4 times a race, not 4.7, and the order at
    halfway was 0.09 of the finish, not 0.29. `--no-whirl` races without it.
    **The river's other obstacles stand where it is wide, each placed from the course alone in
    `river.ts`, and each drawn by the sea's renderer for it from what the race sends**: cannons on
    the high bank of the straight from the kraken's bend to the geyser (`riverBattery`), the kraken in the second
    (`riverKraken`, a hold made by its arms), and a geyser on the run to
    the line (`riverGeyser`), after both holds so its throw stands, seen from behind and above
    along the run (from the side, as at sea, a post stood across the shot). **The kraken is its
    arms and nothing else** (`seize` in rafts.ts; the relay's ask, 2026-12-25: the kraken by the
    geyser's rule). One rises on a bank and falls across the river, a bar the current presses the
    field against; shorter arms come down on the crowd from each bank in turn; it lifts its arm on
    a share of the field. Each arm is a kinematic body of three capsules, drawn where it is
    (`riverArms` in `src/render/creatures.ts`), and nothing moves a boat but an arm touching it: it
    stopped them all with a brake and threw them on at a set speed before. An arm comes down onto
    the water, never the bed, and never nearer the bar than a boat (rule 7). In 20 races of 12 it
    held 12.7 boats for 5.5 s, came down among them 3.4 times a race and threw 11 boats clear of
    the water in all; all finished, none stuck or put back. The order at halfway was 0.19 of the
    finish and the lead changed 7.9 times a race, against 0.16 and 7.95 held by the brake.
    **The cannons fire into the crowd the kraken lets go, and what a shot does is the water's**
    (`fire` in rafts.ts; Joel, 2026-12-24: "cannon does nothing on the track it feels"). In the
    first long bend, pushing boats out at a set speed, they moved nothing the kraken's hold did not
    gather up again. Now where a ball lands the water is thrown up and out for a moment and drags
    each part of a hull in it, as the geyser's column does, and a ball that lands on a boat gives
    it its momentum. In 20 races of 12 a shot caught about 35 boats a race and threw 8 to 20 of
    them clear of the water; all finished. Raced beside the same seeds without them, the finishing
    order kept 0.03 of its order (0.86 at a hundredth the strength), and nearly every boat is hit,
    so it is a mix, not a slot's advantage. **They are at 40% of that** (Joel, 2026-12-24: at
    full strength the first half of a race barely mattered). In 20 races on the Stage's build at
    full strength a shot threw a boat onto the course further on 10 times, and 3 of them won; at
    40%, none: a shot still catches about 45 boats a race and knocks them about, but throws none
    clear. `npm run rafts -- --stream` counts both kinds of fling (`cannonSkipped`, `skipped`).
    `--no-cannons`, `--no-kraken`, `--no-geysers`.
    **The geyser's throw is the physics's, never aimed** (Joel, 2026-12-24: flung off the track
    and landing lower down on it, "not scripted"). The run to the line is a balcony laid `over`
    the banks (`boatTrack.balcony`), and the geyser stands on its upper deck by the low bank.
    Erupting it is a column of water that drags whatever part of a hull is in it towards its
    own speed (`erupt` in rafts.ts), and the Stage draws the flight as the race has it, **and
    nothing more** (Joel, 2026-12-25: "Remove the fake hop"): the sea's drawn toss (`geyserToss`)
    had been added to every river throw, 3.2 boat lengths and a roll, and the marble it lifted
    was another boat's, since the marbles are dealt to boats at random (`hullOf` in the tick).
    A real throw rises a median 1.9 boat lengths, 3.3 onto the lower deck, at most 6.4. It keeps
    its own clock: set off by the first boat, it threw the leaders and a skip won 14 races of
    20. **It goes off every 8 s** (Joel, 2026-12-25: "Erupt less often"): with the kraken by its
    arms the field came to it closer together, and at 5 s a boat it threw won 11 races of 20. In
    60 races at 8 s a thrown boat won 15 and it caught nobody in 6; all 720 finished. A boat that comes down on no water, or falls off, is put back where it was last afloat
    and upright; one that comes down upside down is righted where it is (`putBack`,
    `boatTrack.back`). **It stands near the edge of the deck over the lower deck** (`across` 2.4
    of the deck's 3.2; Joel, 2026-12-24: "Move the geyser"). In 20 races of 12 with the cannons
    at 40%: at 1.2 across, 3 boats landed on the lower deck and 2 won; at 2.4, 9 landed and 5 won,
    thrown from 11th, 10th, 11th, 7th and 8th. The rest came down on the deck they left, and
    about half of those lost places; all 240 finished. `npm run rafts -- --stream` counts the flights and the places they were worth. A
    change to how often it happens is to the course or the geyser, never to one throw.
    **The geyser's shot is for the boats it throws, not the geyser** (`riverToss` in `stage.ts`,
    `boatTrack.geyserShot`): up when the race says a boat is in the column, out past the lower
    deck and high enough that both decks are in the picture, turning to follow the boats it threw
    until they are down. Held for the geyser, it stood on an empty geyser while the winner crossed
    the line; stood over the lower deck, a boat landing there came down under the picture. **It
    goes up only for a boat among the first four racing, and follows only those**
    (`geyserShot.leaders`): thrown at the back of the field, it showed the last boats while the
    leaders were elsewhere (Joel, 2026-12-25).
    **A seed tried in a tool is raced on the Stage's Rapier build** (`compat`; the raft spike's
    default): a boat race this chaotic is another race on another build.
    **The river's race camera stands back at a middling height on the river's own line, looking
    down it past the boats** (`chaseRiver` in `stage.ts`, `riverChase` in `tuning.ts`;
    `?rivercam=0` for the marbles' camera): from the small field's steep places (rule 38) the
    drop and the banks were flat and the next bend was out of the picture; low and close behind
    them it was a corridor, oppressive, and the course looked smaller than it is (Joel). Between
    the two, the pack and the next bend or two are in the picture. It is behind the boats from
    the first frame. **Its water is calm and clean** (`riverSurface` in `src/render/water.ts`,
    `riverLook`; `?riverwater=0`): a smooth surface, flat clear colour, a few soft lines carried
    down by the current, and foam only at the rocks and the drop. With the sea's ripples, glint
    and foam along the banks it was choppy (Joel). **A boat's rocking and turning die away at
    `boatTrack.spin`** (8, a raft's 1.5): at 1.5 they jittered. Its guns are drawn life size: the
    sea's, big for its high view, filled a third of the picture.

13. **Anything that sails itself needs a way out of a dead stop** (`src/core/regatta.ts`). A boat
    cannot drive into the wind, so one pressed against a buoy or a wall with the wind ahead stays
    there for good. Boats steer round a buoy close ahead and bear away when they have stopped.
    They bear away to the side with open water: away from the buoy alone, one boat bore into a
    wall every two and a half seconds for a whole race.
    **A sea course is data** (`src/core/sea.ts`, `src/core/sea-courses.ts`), checked by `buildSea`
    for rule 12 and for every whirlpool letting go, and raced with `npm run regatta -- --sea NAME`.
    **What mixes a regatta is a hold, as on a marble course**: gusts, wind shadow and a boat's
    own character left the order settled. A whirlpool that forms after the leaders are by,
    holds those that reach it and lets them all go on a share of the fleet did it (order at
    halfway 0.59 on the lake, 0.23 on `bay`). **A boat is not carried out of a queue**: at 300
    the queues at the marks clear by themselves, and a carry is a boat seen to jump. **A crowded buoy
    is rounded wider** (`reach` in `regatta.ts`, `boatReachCrowd`): the pack round it is rounding it,
    and aimed at the buoy alone, 300 boxed in those that had already rounded it. A dozen never
    crowd one enough to change anything.
    **The crowd's weather at sea is `src/core/weather.ts`**: storm, fog, calm, cannons, the
    wave and the squall, events like a marble race's (rule 11), drawn by `src/render/weather.ts` from
    `Weather.sky` and simulating nothing there. A battery of cannons is drawn on a raft beside the course,
    smoking, its balls trailing smoke, and the first two of a volley have a shot over its gun: at
    the walls, from the race camera, the balls came from nowhere. Each acts where the leaders will be and goes with
    them: left lying on the course, the back sailed through it as much as the front. **None mixes
    the fleet by itself**, at 12 or 300; what each does is fill the race (the lake's longest
    silence 27 s to 17 s with a crowd calling them). **The squall is the capsize**: a line run
    back from the leader to the middle of the fleet puts boats over at random (`over`), no sail
    and drifting until they are righted. It costs the front and spares the back, and is still
    not a hold. Raced with `npm run regatta -- --event NAME`
    beside the same seed without it, or `--events` for a stand-in crowd.
    **The rare set pieces are `src/core/creatures.ts`**: kraken, whale, serpent, sirens,
    hurricane. One a race, only in the stretch each is for, never offered by a vote: a full meter
    calls one (`RARE` in `events.ts`). Each acts on the leaders by where they are predicted to be
    (`ahead`), not by the straight lines between the marks, which a boat rounding a mark wide is
    units from. The kraken is a hold and mixes; the rest do not. **The kraken holds on
    `krakenHold` after its share is in**: let go the moment it was, a dozen were held for a second
    and nobody saw the catch. Each has its own shot while it
    acts (`?pieces=0` keeps the race camera), which travels with a creature that swims and comes
    down once no boat has been near it for a moment; the kraken's runs through the throw. The toys
    are made by `tools/make-creatures.py` (Blender's `bpy` installs from PyPI here), and
    bent in their vertex shaders, shadows too (`bent` in `src/render/creatures.ts`): a kraken's arm
    curls in across the course, since one curled along it was a straight horn from the race camera.
    **The serpent's body is one tube built along its trail each frame**, its back always out of
    the water: drawn as humps it read as loose strips. **The whale is solid as drawn while it
    lies there** (`whalePosts`, colliders put up by `creatureSolids` in `regatta.ts`): only a
    push, a boat afloat sailed in under its flukes. The kraken's shot stands near enough that the
    catch fills the picture (`krakenFrame`), and goes with the boats it throws for a moment.
    **The race camera at sea stands low behind the leaders, along the way they are going**
    (`seaChase` in `stage.ts` and `tuning.ts`; `?seacam=0` for the old one), as near as holds
    those it goes with, and eases back out of a shot rather than cutting. **It holds as many of
    the leaders as fit** (`seaFit`): the first k, for k from the whole of a small fleet down,
    tried with a camera of its own at each distance up to `fitMost` and from each of `views`
    (swung round from behind, stood higher), clear of the tower. Going by who was near the first,
    it held three or four of a strung-out twelve; allowed to stand back as far as held them all,
    they were specks. `stats().inView` counts the boats racing that are in the picture. It
    stands a little to the side away from the tower (`aside`), so the boats are clear of it.
    Near the finish it holds the finish's posts as well, and while a whirlpool holds boats it
    holds the whole pool (`seaHeldToo`). **The camera stays on the winner** (Joel, 2026-12-24):
    from as it crosses, for `winnerShot.seconds`, it goes with it from behind and above, towards
    the middle of the line, on under the banner and into its berth, with the banner left out
    while it is up: the camera passed under it, and it lay across the top of the picture. Held still, the winner glided
    out of a close shot in about a second; put ahead of it, the camera went into the berths among
    the boats; stood past the end post, the post filled the picture. Once all are home the camera
    looks over the banner at the berths (`berthView`): from further back its sight line crossed
    the line at the banner's height, and the banner lay over the row of boats. The first three home keep their names and places
    over them while the rest race (`frame` in `session.ts`): the winner lost its name as it
    crossed. **The mark the leader sails for has a column of light over it** (`nextBeacon`), and
    **a whirlpool is a dark hollow with foam arms turning as a whole**: arms that turned faster
    nearer the middle wound tighter every second of the race and read as fine white rings.
    **The opening at sea goes round the fleet on the line** (`flyoverRound`; `?flyover=course` for
    the flight over the course): flown over the course, the first six seconds were empty water.
    **Cannon smoke and splashes thin away near the camera** (`clearNear`, `clearFar`): low
    behind the boats, it went through a shot's trail and splash and saw nothing else. The steep places were for
    a floor between tall walls, which the sea has not got: from them the boats were small, seen
    from above, with no horizon. Low, a rock between it and the boats can stand in the way.
    **A boat steers by the chart round rocks only while a rock is in its way** (`rockBetween`):
    steered by it all the way, a beat went about 400 to 700 times a race. A rock of radius
    `islandFrom` or more is drawn as an island.
    **A regatta's lobby is a dock** (`src/render/dock.ts`): each viewer in the lobby has a berth,
    and a newcomer's boat sails in to it; the camera follows the newest, else sweeps the taken
    berths. It is drawn from the lobby the Session holds and decides nothing about it (rule 19).
    **Boats collide, and a hit turns a boat** (`spin` in `regatta.ts`, `boatKnock*` in
    `tuning.ts`). The helm sets each boat's spin every step, so a share of what a hit gave it is
    carried on and dies away. Only a hit counts: in a pack every boat leans on its neighbours,
    and that spin turned boats into the wind. **A boat is stopped when it makes no way forward
    through the water**, not when it is still: one pushed backwards bow to bow by another was
    never stopped by its speed. It rounds a buoy on the side it can sail, and goes about before
    a rock, never onto a side a rock blocks. How the boats feel as bodies is measured by
    `npm run regatta -- --feel`: every result recorded before these changes (2026-12-18) was
    raced without them.
    **A leg that ends at a line ends anywhere on it** (`made`): measured to the line's middle, a
    boat crossing near an end read seven units short. **A boat aims at a line `lineInset` in from
    its ends**: aimed a boat's length in, a fleet coming at the finish from one side piled up round
    its end post for seconds, some just outside the line, with the tower calling them all but
    home. The finish has a chequered banner between its posts, above the waves that hid its floats. The tower says how far behind in seconds at
    the leader's pace. **A boat home glides on to a berth** in rows across the lake past the
    finish, the first in the middle of the front row; left on the line, the boats home were a heap
    the rest sailed through. Once all are home the camera looks at the first three there. **Fog is
    laid low and thin, and called once a race**: drawn high and thick, it hid the race.
    **A geyser warns, then erupts and throws the boats over it on towards their next mark**
    (`geyser` in `sea.ts`, `erupt` in `regatta.ts`). Its throw is worth what comes after it:
    before a hold it is undone, so one meant to change a finish goes after the last hold, on the
    line the boats were seen to sail, which is not the line on the chart. Each geyser's first
    eruption of a race has its own shot, three quarters from the side, up until every boat it
    tossed is down. **A boat thrown is tossed**: up and over, rolling, and down with a splash
    (`geyserToss`), drawn from the race's own count of throws and changing nothing in it; slid on
    along the water, nobody could see who was hit. Seen from behind, the boats tossed went away
    from the camera. The column is churned water (`churn` in `src/render/geysers.ts`): a smooth,
    pale tube read as glass. `?geysers=0`, `--no-geysers`.
14. **A format is a class in `src/core/formats.ts` that owns its races.** It says which entrant
    each marble on the track is, and the page and the report ask it and nothing else. A race is
    over by `Race.over()`, not when the last straggler is home; a raft race and a regatta end
    the same way (`ended`), or the Stage's clock runs on and no podium stands. **A format says
    who is on its podium** (`podium`): a relay's standings list every marble team by team, so
    its first three are one team's runners; its podium is the last runner of each of the first
    three teams.
15. **A marble is home when its centre crosses the line** (`track.line`), **timed inside the
    tick, and then it is in the stands** (`src/core/stands.ts`). The finish box alone counted one
    side of an angled finish home early, and marbles home in the same tick were placed by their
    number. The page shows splits and the photo from `Race.splitOrder`, `Race.crossed` and
    `Race.photo` and decides nothing itself.
16. **A loop or a corkscrew is fed a stream, and nothing waits in front of one** (`loop`,
    `corkscrew` in `pieces.ts`). Each holds a marble at 1.7 times the speed that keeps it on the
    floor at the top, on a collision surface ringed every 0.125 inside the turn: at the usual 0.5
    a marble hops off every join. A gate before the loop tripled the falls and put steps over
    budget. A corkscrew is wound at about 20 degrees; at 30 a rolling marble will not follow it.
    A jump is the same: fed the pack off a balcony it lost 40 marbles a race, and fed a stream,
    none. And what leaves any of them fast is slowed (felt on the floor) before it meets a queue.

17. **A slide is water on a dished floor, and a dish anywhere changes the floor everywhere**
    (`wet` with a `dish`, `slide` in `pieces.ts`). A course with a dished stretch is meshed with
    the denser floor from end to end, so adding a slide to a course moves every result recorded on
    it. A slide carries the field at one speed and mixes nothing: give it a pack piece before or
    after (rule 10). The best one found is a pool behind a hold that waits for nine in ten or
    more, with water running over the balcony after it: `courses/torrent.json` is the pattern.

18. **What a marble looks like is data, and changes nothing about how it races**
    (`src/core/looks.ts`). A pattern is drawn in the marble shader on the marble's own surface, so
    it rolls (`src/render/marble-look.ts`): a new one goes in `PATTERNS`, in the shader's branches
    in the same order, and in the page's tables (`src/marble.ts`). The field stays one instanced
    draw. The viewer's own marble is a marble in the field with a look and a marker; where it
    stands comes from the simulation (`watched` in the tick), not the page. Do not make the
    marbles' reflection with `PMREMGenerator.fromScene` in the Stage: it left the race undrawn.
19. **A line of chat is a login, a name and a text, whoever sent it** (`src/core/chat.ts`), **and
    the lobby does not know who did** (`src/core/lobby.ts`). The stand-in chat
    (`src/core/chatters.ts`) and Twitch, when there is one, feed the same lobby. A line that is
    not a command is dropped where it is read and kept nowhere. A look is fixed when the race its
    marble is in begins.
    **The channel decides and the Stage does** (`src/core/channel.ts`). The channel holds the
    lobby and the round of lobby, race and result; it is told chat, a Deck's requests and a
    Stage's reports, and answers with what the Stage is to do. It has no clock, socket or DOM of
    its own, so the same code runs in the room on the server and in a Stage's page when there is
    no server. The Stage's `Session` (`src/session.ts`) decides nothing about a lobby.
20. **A Deck and a Stage talk in the messages of `src/core/room.ts`, and for now over a
    BroadcastChannel**: other pages of the same site in the same browser, and nothing else. It is
    the shape of the messages that is meant to last, not the way they travel. **The session's
    clock is a timer, not the page's frames**: a tab nobody is looking at draws nothing, and a
    streamer looks at the Deck.
21. **The room (`edge/src/room.ts`) holds the channel, writes it down whenever it changes, and
    lets in only who has a key.** A key is the first thing a socket says, never part of an address the
    server sees, and is kept as its hash. Pages reach it through `src/link.ts`: a built site uses
    the deployed room (`DEPLOYED` there), the dev server none unless `?server=` names one. The room
    is run here with `npm run room`. It is on Joel's Cloudflare account, and a change to it is
    deployed only when he says so.
22. **Chat from Twitch comes to the room, signed, and is not trusted until the signature is
    checked** (`/twitch/ROOM` in `edge/src/room.ts`). What does not begin with `!` is dropped
    there, unread, and wakes no room. A room takes chat from one place: joined to a Twitch
    channel, it does not read the stand-in. The secrets are Joel's, put on the room with
    `wrangler secret put`: never typed here, never in a file in this repository.
    A room is joined to a channel by its owner agreeing on Twitch, asked for from the Deck; the
    owner's token is used once, to learn who agreed, and not kept.
    **Joined is not hearing.** Twitch is asked for the chat when a lobby opens and asked to stop
    when the room has neither a lobby nor a race (`listen` in the room, the last thing `settle`
    does, since it waits on Twitch and nothing of the race should). A channel is joined to one
    room, and the room it is taken from is told. A mock joins a room by a challenge alone only
    where the room server has no `TWITCH_CLIENT_SECRET`.
23. **What the Stage puts over the race is made in `src/ui` and looks as `src/ui/ui.css` says, and
    it is made to be read through a stream.** A 1080-high picture is 720 or less for most viewers:
    a name is never under 24px on a 1080-high Stage and is bold, ink is dark on a pale plate
    (but the names over the racers, which are plain, pale letters outlined in dark, with no plate:
    Joel, 2026-12-24, "Yes, plain names"; a plate on every racer crowded the boats), no
    text is red, nothing is told by a colour alone, and everything stands 5% in from every edge.
    Every size is a number of `--u`, 1 on a 1920x1080 Stage. A piece is put in one of five places
    (`places` in `dom.ts`), each a column, and never placed by hand over another. A piece knows
    nothing of the Stage or the simulation, so the sheet (`ui.html`) can show it with made-up
    data; a new piece goes on the sheet. The tower and the names show what the simulation said
    (`StandingsMessage`) and work nothing out. Why: `docs/ui-research.md`.
    **The wooden look is a bought pack and none of it is in this repository** (Robert Brooks'
    "Wood theme game GUI"; its licence forbids passing the files on). `npm run ui:wood` copies the
    pieces from the media drive into `public/ui/wood`, which git ignores; a page without them
    shows plain boxes, and `window.game.stats().ui` says which. A build made on this machine
    carries the pieces to the site, which is the use the licence allows.
    The type is one face, Rubik (Joel's choice, 2026-12-24, over Fredoka, Nunito and Inter mixed),
    800 for the course's name and the signs and 700 for everything else, in `public/fonts` with its
    licence, added by `typeFaces` in `dom.ts`. Its digits are one width only with
    `font-variant-numeric: tabular-nums`, which every figure that counts has.
24. **A vote and the hype meter are the channel's, and neither is written down**
    (`src/core/vote.ts`, `channel.ts`). Only the Stage knows what its course can run, so each
    second it says which events it could call (`Race.canCall`) and how long it reckons until the
    first marble is home; the channel opens a vote between two or more of those, by itself only
    with room left for a whole vote, or when the Deck asks (`ballot`, which is not the `vote` the
    channel tells a Stage). After it has an event called, the channel takes nothing as callable
    for `eventHeardSeconds`: the Stage's word is a second old, and on the live room a full meter
    called its event over a vote's winner and lost it. **A vote has two ends**: when its clock on the Stage reads nothing,
    and `voteLateSeconds` later, when votes stop being counted, since a viewer sees the Stage
    late. One vote a viewer, anybody in the chat; a later one takes the place of an earlier.
    The meter counts a viewer once a race and fires once a race, or a few people could fill it
    again and again. Writing either down would be a write for every line of chat; a channel read
    back in the middle of a race starts an empty meter. **The board and the meter stand along
    the foot**: at the top, a board wide enough to read is wider than the room between the strip
    and the tower. `!vote N`, `!cheer`, and every word on both are working ones, `TODO(joel)`.
    The numbers (`voteSeconds`, `hypeShare` and the rest) have not been set against a real chat.
    **A vote's clock is 10 s, Joel's choice (2026-12-02), for the sake of a dozen marbles.** They
    are home in 29 to 39 s on the short courses. At 15 s a vote and its announcement took 26, and
    on `wide` and `climb` one race in eight had a vote, the meter's event taking its place; at
    10 s it is seven in eight, and every race on the longer courses either way. The Stage's
    reckoning of how long until the first is home reads low early in a race, which is what
    closes the last of the room. A race has one vote, not two: the meter's event comes after it.
25. **In a race from chat every racer holds one Boost and one Hop** (`DEALT` in
    `src/core/cards.ts`), **played with `!boost` and `!hop`.** The other four cards are not
    dealt: in a bot's hands they did nothing for whoever played them, and the Shield hurt the
    race. The race keeps each marble's hand and says what is armed (`Race.armedBits`); the
    channel passes each play on once and keeps no ledger of charges. A played card points its
    marble out, with the card on its name until it fires. Names are placed most wanted first:
    a visitor's own, then the leaders', then those of marbles pointed out, the newest first and
    no more than `pingMax` of them. The leaders before the pointed out is Joel's choice
    (2026-11-26): the other way, a leader in a pack had no name. No hand is shown
    anywhere: that waits for the Watch page. The words are the cards' working ids, `TODO(joel)`.
26. **A field mixes only as far as it is closer together than what a piece can cost one marble.**
    Past the start a dry field is strung out over 30 to 45 seconds. Fast and slow lanes behind a
    peg field cost one marble 4 s more than another, which moves it about a dozen places of 300
    and gives nobody at the back a chance (`docs/spikes/trials/stunt-lanes.json`). What closes
    the field up is what mixes it: a hold, or a push for the back half (a tailwind took a
    back-half marble's chance of the front quarter on `wide` from 3% to 13%, and shortened the
    race's tail). **Closing a field up reorders nothing by itself**: a queue closed up is still a
    queue. A steady push for the back (`catchUp`, off; `--catchup N`, `?catchup=N`) took ten
    seconds off the tail of `stunt` and `machines` and changed no place; it mixes only where a
    piece that needs a pack comes after, and how much differs wildly from course to course.
    **What a release does is set by how much of the field is in the hold when it opens**: on
    `courses/wide-release.json`, the wide course with `grand`'s release two thirds of the way
    round, 92% there left the order 0.43 settled at halfway, 75% left it 0.64, and under half
    left it where `wide` has it, 0.86. The price is the leaders' wait: about 23 s. Each older
    course has a copy with the release in it (`NAME-release.json`), standing beside the original
    (Joel, 2026-11-27). A loop and a corkscrew are fed a stream (rule 16), so on `stunt-release`
    the release comes after both and is the finale. **The check for a course running through
    itself is the editor's alone** (`crossings` in `course-data.ts`): a course written as data
    and raced only with the tools has not had it.
    **After a banked turn, a loop or a corkscrew every marble runs down the same
    side of the floor**: lanes side by side sort nothing unless something scatters the field
    across it first. What one marble's race is like is measured with `npm run story`, beside
    `npm run race`, and a trial that is not kept goes in `docs/spikes/trials/`, not `courses/`:
    every file in `courses/` is on the front page and in a build.
27. **One sun casts the shadows, and what is solid is told by what it is drawn with** (`shade` and
    `light` in `src/render/stage.ts`). A thing drawn with a lit material (`MeshStandardMaterial`)
    casts a shadow and takes one. Flat paint, water and whatever is drawn over the picture (the
    line, a pad's patch, the rings and pointers) are not lit and do neither, so a new marker is
    made with a `MeshBasicMaterial`. The shadows are one picture laid round where the camera is
    looking, wider as the camera stands further off (numbers in `tuning.ts`), drawn once a frame;
    and once more for the photo of the finish, whose marbles are where they were and not where
    the race is now. **A change to how the race is drawn is costed with `?drawtime=1`, on and
    off**: a frame count says nothing in a tab nobody is looking at, and this machine's card is
    too fast for one anyway. `?shadows=0` is the race as it was drawn before.
    **The light is `light` in `tuning.ts`: a warm sun, a sky a little blue, and the neutral tone
    curve**, which leaves a colour its hue. The film curves (ACES, AgX) turned the marbles grey,
    and a marble's colours are how a viewer knows it. Water and the colour behind everything are
    not put through the curve; flat paint and markers are. The Your marble page uses the same
    light. `?light=0` is the light as it was before.
28. **The playset stands in a room, and the room is made in code** (`src/render/room.ts`, sizes
    in `room` in `tuning.ts`): floorboards, a rug under the course, four walls, a few building
    blocks. The studio's asset index has rooms and carpets only from packs whose licence keeps
    them off a website. The room is as big as the course needs. **The supports and the trees
    stand on the rug**, so the rug reaches further from the course than the trees do
    (`rugMargin`). The rug's parts lie at one height and none over another: laid one on the
    other, they flicker from far off. **A wall is flat paint, drawn from inside only**: lit, it
    stood between the sun and the floor, and lit by the sky alone it came out grey; drawn from
    both sides, it would hide the race from a camera that had stood back through it.
    `?playroom=0` is the one green sheet there was before (`?room` is the channel's room).
29. **The race camera goes with the leaders, and a showpiece has a shot of its own**
    (`src/render/shots.ts`, `direct` in `stage.ts`, numbers in `shots` in `tuning.ts`). A shot
    holds still; the camera cuts to it and cuts back, and the race camera has gone on with the
    leaders meanwhile. **A loop and a corkscrew are seen from ahead, on the side they leave by**:
    their floor is on the inside and their walls are tall, so from the side, or from the side
    they are entered by, they are a wooden band with nothing to be seen in it. A jump and a gate
    are seen from in front. **A shot goes up for the body of the leaders, not the first of them**
    (the second to the sixth of eight): the first is often alone and well ahead, and a shot that
    went up for it showed an empty loop until the others came. A shot is worked out from what the
    track knows of itself (the marks `loop`, `corkscrew`, `jump` and `pan` that those pieces leave, and
    the gates), never from a name an author gave a piece: a new showpiece gets its shot by a rule
    in `shots.ts`. **A shut gate's shot is not held for the wait**: eight seconds as the leaders
    come to the bar, then the race camera, then the shot again when the bar lifts. `?shots=0`
    keeps the camera with the leaders all race.
30. **Wood grain is drawn in the shader, over the paint** (`src/render/grain.ts`, numbers in
    `grain` in `tuning.ts`). There is no picture of wood: the grain is worked out from where a
    point of the surface is, so the course needs no texture coordinates, which it does not have.
    Each face of the course says which way its grain runs and which board it is of (`aGrain` and
    `aPlank`, set in `paintedCourse`): along a board on the floor, along the track on a wall.
    The fine grain is left out where a streak would be under about two dots of the picture wide.
    **Nothing that moves is grained**: the grain is placed by where a thing stands in the room,
    and a moving piece would pass through its own grain. Only the wooden look has it.
    `?grain=0` leaves the wood as flat paint.
31. **A marble that has stopped is shaken, and only the front of a jam is sent up by it**
    (`nudge*` in `tuning.ts`, `behindAnother` in `world.ts`). A field squeezed through a gap
    arches and never clears without the shake. A marble with another touching it almost straight
    ahead is waiting, not holding anything up: it gets the shake along the floor and none of it
    upward. Sent up like the rest, the whole heap at the start hopped, 6,000 times a race; left
    alone altogether, the back of the field came home seven seconds later. Which marble is ahead
    is told from where the two are, not from how far round each has got, which is only known to
    the nearest sample. `--shake all` on `npm run race`, and `?shake=all` on the Stage, are the
    shake as it was. **Every result recorded before 2026-11-27 was raced with the old shake.**
32. **Gravity, every speed and every wait are one choice.** Gravity is 9.81 units and a marble
    0.4 across, so everything falls five times as slowly as a real marble its size. Change
    gravity alone and the jumps fall short (a jump's speed, the shake, the cards and the water's
    speed are all numbers of their own). Change all of them in step and nothing about the race
    changes but how fast it is played: twice the gravity is the same race at 1.41 times the pace.
    **So the Stage plays the simulation faster, and nothing in the simulation is changed**:
    `stageGravity` in `tuning.ts` is 2, which is 1.41 times the pace. The studio's own marble
    spec calls the fall as it was floaty; two is as far as 300 marbles keep up with here, and
    short of what the spec asks. **A time on the Stage is in real seconds** (its clock, the
    splits, the tower, the podium, what the channel is told); **a time from a tool is in the
    simulation's**, which are 1.41 times as long, and so is every time recorded in
    `docs/spikes/RESULTS.md`. `?gravity=1` is the pace the simulation was made at, and
    `?gravity=3` a heavier one to look at; four is more than 300 marbles keep up with.
33. **A race ends on the podium** (`src/ui/podium.ts`, `showPodium` in `main.ts`). The first
    marble home is called out as it crosses, for `winnerSeconds`; when the race is over the first
    three stand on the board until the next race, and their names stand over them where they sit
    in the stands (`frame` in `session.ts`). The podium has no words: a place is its number. It
    stands at the top, between the strip and the tower, and is no wider than the room there
    (640 of `--u`): a wider one lay over both. So the winner's time is under the name, not
    beside it, where a name of thirteen letters was cut short. The hype meter comes down
    `hypeFiredSeconds` after it has called its event; until it can call one it stays up, full.
34. **The usual race is a dozen marbles, not three hundred.** The median channel that runs a game
    like this has 16 viewers (`reports/Chat marble racers what works.md`). A dozen race well on
    every course: nobody unfinished, the order at the start counts for nothing, and the first
    marble waits a few seconds at a gate where the first of 300 waits half its race. So a course
    is raced at 12 as well as at 300 before it is kept (`npm run race -- --marbles 12`), and
    what is put on the screen is tried with a small field too. For one: **in a field of
    `nameAllUpTo` or fewer every racing marble has its name over it**; the leaders the camera
    goes with are a share of the field (`leadersShare`), not always eight; the lobby does not
    say "of 300" until it is half full; and the plates stand over the names, never under them.
35. **The race camera looks to see whether it can see** (`keepInSight`, `seen` and `SIDES` in
    `stage.ts`, numbers in `cameraSides`). It stood on one side of the leaders whatever was in
    the way, and a deck above, a support or a tall wall hid them a third of the time on `grand`.
    Now a line is drawn from the camera to the top of each of the first few it follows, against
    the course's own surface and the kit stood round it; when under half have been in sight for
    a moment it tries its other places and cuts to the best. There are eight: four sides, and
    the same four from twice as steep, since a tall wall hides what runs beside it from every
    low place. It holds a place three seconds at the least: held for two it saw a little more
    and cut twice as often. `stats().views` counts how often it was asked, could see, moved,
    and found nowhere better. `?sides=0` keeps it on the one side.
36. **A showpiece's shot goes up only when it shows the race, and comes down when it stops**
    (`shows`, `placeFor` and `direct` in `stage.ts`, numbers in `shots` and `cameraSides`). A shot
    was a place worked out once from the course's path and put up whatever was in front of it.
    With a dozen marbles it showed none of them for a quarter to a third of the time it was up:
    a gate's with the field still behind a deck, a loop's for seconds after the field had gone
    through. Now it asks, as the race camera does. A marble is shown when it is in the picture,
    not at its edge **nor at its foot**, where the vote and the meter stand (rule 24), with
    nothing of the course in the way; a shot shows the race with one of
    those it is watching, or three of the rest of the field. It goes up from the first of its
    places that does (they are in the order they were chosen by eye; another is taken only for
    showing a good deal more), not at all while none does, and comes down when it has shown
    nothing for a moment, though never in under three seconds (1.6 in a field of three or
    fewer: one marble is over a jump in two). It does not change its place
    while it is up. **A shot is not held over a showpiece the leaders have already come to**:
    held for the one after, a loop's shot stood a second into a corkscrew's.
    **A gate's shot looks at the bar, not behind it.** Seen from in front, marbles come down the
    picture and leave by its foot: looking three units behind the bar, those waiting stood a
    third of the way down and everything after the bar was at the foot. A marble leaving a shot
    from in front still passes under the meter; nothing here stops that.
    `stats().views.shots` counts how often a shot was asked and was showing the race, waited to
    go up, and was given up. `?shots=fixed` is the shots as they were, but for where a gate's looks.
37. **What is in a camera's way is asked of `src/render/solid.ts`, not of the meshes.** The
    course's triangles and the kit's are put once into a grid of boxes, and a line from a camera
    to a marble is tried only against those in the boxes it passes through, stopping at the
    first it meets. Asked of the meshes, each line was tried against every triangle and every
    copy of every model: half a millisecond a line on `grand`, and 14 to 20 ms when the race
    camera tried all its places at once, which is a dropped frame. **Only what never moves is in
    it**: a moving piece or a gate's bar is not, and by the cameras' reckoning hides nothing.
    Something new that stands still and could hide a marble is added with `solid.add`.
38. **In a small field each marble is the subject, and the race camera stands near enough to
    show it** (`fit` and `draw` in `stage.ts`, numbers in `cameraSmall` in `tuning.ts`). Stood
    back as for a pack, the first of twelve was 20 to 22 dots across of 1080, half that for
    most viewers, and its pattern is how a viewer knows it. In a field of 16 or fewer the camera
    stands as near as keeps those it goes with inside the middle of the picture, never nearer
    than three quarters of its usual distance: 33 to 52 dots. **It goes with the first and
    whoever of the leaders is near it**, not with all three: strung over a third of a course
    and held in one picture they were specks again. **It looks a little under them**: the first
    is the nearest to the camera, so the lowest in the picture, and the foot of the picture is
    where the vote and the meter stand (rule 24). The price is that fewer of the field are in
    the picture: 7 to 10 of twelve, where there were 10 to 12. From 16 marbles to 64 it goes
    over to the pack's distance by degrees, and a field of 300 is as it was. `?near=0` is the
    camera as it was.
    **And it keeps to its four steep places** (`steepOnly`): stood near, what hides a marble is
    the wall of the track it is rolling beside, a unit from it, and from a low place nothing
    looks over that. Any one steep place, held all race, saw the leaders of twelve more often
    than all eight with the camera choosing among them. `?steep=0` lets it stand low again.
    **And it comes after them a little faster than a pack's camera does** (`follow`, 3.5 a
    second against 2.5). Where the camera looks trails a marble at speed; the first was three or
    four units from it, and the camera stood back to keep that one in the picture. At 5 the
    camera's own movement was twice as sudden at its worst; at 3.5, a fifth more.
39. **Stood near a small field, the race camera leaves out the scenery close in front of it**
    (`cutAway`, `cutFor` and `cuttable` in `stage.ts`, `cameraNear` in `tuning.ts`). It goes by
    supports and under decks, and what is a few units off is a third of the picture wide: at its
    worst the whole picture was the back of a wall. The course and the kit are not drawn within
    3.6 units of it, by one clipping plane on their materials, **and not within 6 unless a
    marble in the picture is within two units of where that would cut**: at 3.6 alone a support
    just past the cut stood in the middle of the picture, and at 6 always a marble had nothing
    under it in a tenth to a quarter of looks. **The marbles are always drawn**: as
    the camera's own near distance, the cut took marbles out of the picture, 68 at once with
    300. **It is a distance, not a share of how far off the camera stands, and it is for a small
    field only**: back from a pack a share cut out a deck with a hundred marbles on it, and the
    old camera had little in front of it there. Not during a showpiece's shot, the opening or
    the photo. The camera's own test of what is in its way starts where the cut does. Scenery
    that should be cut is marked with `cuttable` when it is added to `solid`. Picking another
    side when something stood in front was tried first and did little: it comes and goes as the
    camera travels. `?cutaway=0` draws everything, as before.
40. **The Stage plays the race out from the ticks it has, one tick in a tick's time, a few
    behind the newest** (`recent`, `playing` and `frame` in `main.ts`, `play` in `tuning.ts`). It
    does not draw by when a tick arrived. A tick is 11.8 ms at the Stage's pace. A browser's
    timer, where it is not being kept fine (a window behind another, a laptop on its battery),
    comes round every 15.6 ms, so the worker wakes late and sends ticks in ones and twos; with
    300 marbles they come up to a quarter of a second late. Drawn between the last two to
    arrive, the field jumped a tick's distance twenty times a second there. Now the picture
    starts three ticks behind the newest and moves on by as long as has gone by. **When it
    catches the newest up it waits, and is that much further behind from then on**, so what it
    is behind by settles at whatever the ticks' lateness needs; after a stall it is never more
    than six behind. Drawn a fixed 36 ms behind the simulation's own schedule, tried first, the
    picture stood waiting a quarter of the time with 300. **A late tick (`stats().lateTicks`)
    is one that came while the picture was waiting for it**, which is what a viewer would see;
    it used to count any tick more than half a tick after the one before. What else a tick
    carries (gates, effects, the leaders, the standings) is the newest's, three to six ticks
    ahead of the marbles drawn.
41. **A marble of a small field that the course hides is drawn through it** (`through` in
    `stage.ts`, `throughPale` in `tuning.ts`). The same spheres in the same places, flat, in the
    marble's first colour made a little paler, kept only where what is already drawn is nearer:
    under a deck, behind a wall, inside a loop's band. It is drawn after the course and before
    the marbles, so a marble in front of another still hides it; that is why the marbles are
    drawn last (`renderOrder`), and anything new that is solid and should hide a marble's disc
    is drawn before them. For a field of 16 or fewer only: a pack seen through the course is a
    smear, and its camera stands low and far, where less is hidden. **The camera could not do
    this**: stood steep, the leaders are still hidden 7 to 15% of the time, about half of it by a
    deck over them; some other place nearly always sees them, but each spell is half a second to
    a second, and a camera that cut for each cut two to four times as often for a few points.
    `?through=0` draws no discs.
42. **A small field runs free where a full one queues, and a course is looked at for that.**
    Twelve marbles meet a peg row or a hairpin at eight to ten units a second; 300 reach the same
    place in a queue. On `grand` twelve were sent to a checkpoint 19 times in eight races, fifteen
    times as often a marble as 300, and nobody was left unfinished, which is all rule 34 looked
    for: **a course raced at 12 is read for its resets as well.** Two things were found.
    **A marble thrown back is not stuck** (`knocked` in `progress.ts`, `knockedBack` and
    `knockedSeconds` in `tuning.ts`): off a peg at speed it goes two or three units back up a
    shallow floor and takes four to six seconds to pass where it had got to, and the stall rule
    sent it to its checkpoint while it was rolling. One thrown a unit back has eight seconds, not
    four. A marble that has only stopped still has four, and a race with no marble thrown back
    comes out as it did before. **A balcony's hairpin can have a taller outside wall**
    (`turnWall`, `balconyTurnWall`): a free marble goes up the usual one and over. The six
    courses where marbles fell there have it (Joel, 2026-12-01): `grand`, `climb`, `river`,
    `timber`, `climb-release` and `river-release`. Twelve are not reset there at all, and 300
    hardly ever (one fall in ten races on the last five, where there were 35). The seven other
    balcony courses do not have it: nothing fell at their hairpin, twelve or 300. Felt before
    the place did less: a fast marble is in the air over the patch.
    **A count of skips or resets wants twenty races, not five**: 300 on `climb` have from 1 to
    19 skips a race, and five races each way showed the wall adding five a race where twenty
    showed none. **And the skippers a report counts are not all skips**: a marble carried on the
    pack round a tight bend is off the floor, comes down further on by the track's middle than
    it moved in a straight line, and is counted. On `climb` that is about two in five.
    **The rule stays as it is** (Joel, 2026-12-01): a counted skip changes nothing in a race,
    so a course's skippers are read with that in mind, and the rule is not to be "fixed".
43. **In a helix a small field's race camera stands in the middle of it, and a bowl's pan has a
    shot from in front** (`helixes` in `shots.ts`, `amid` and `helixFor` in `stage.ts`,
    `cameraHelix` in `tuning.ts`). A marble goes round a helix in about five seconds; each place
    the camera may stand in is on its side of the helix for a quarter of that and is held three
    seconds, so half the looks that saw nothing on `torrent` and `grand` were in the helix, and
    standing low did not help. From the line the helix winds round, over those it goes with, the
    turn below is in sight all the way round. It still asks whether it can see them, and gives
    a helix up for the race if it cannot. `?helix=0` is the camera as it was. **Under a bowl
    the field is hidden from above**, and `torrent`'s line is there: the pan is seen from in
    front like a gate. **A shot may leave out what stands close in front of it** (`near` on a
    `Shot`), as the race camera does: the bowl's supports ring it, and one was in the middle of
    the picture from every place tried. **Where a camera could not see is in `stats().unseen`**
    (how far round the course, and which place it stood in): `views` says how often, and the
    cause was found only once it was known where.
44. **A viewer may choose the view: Auto, Follow, High or Free** (`view` in `stage.ts`,
    `src/ui/views.ts`, `cameraHigh` and `cameraFree` in `tuning.ts`). Auto is the race camera and
    its shots; Follow, the visitor's own marble; High, from high over the leaders and well back,
    with no cuts; Free, the camera in the viewer's hand (three.js's `OrbitControls`). The other
    marble games have the first, the second and the last, and none offers a high or whole-track
    view as a mode (`reports/Marble game cameras.md`). **The free view goes along with the leaders while
    it is turned or brought nearer, and stays where it is put once it is moved across**: a free
    camera the race leaves behind was the complaint about the incumbent's. Asked for again, it
    goes back to the leaders. Every race opens as it always has, and the view is taken up after
    that. The row of buttons is a visitor's (`?menu=1`); any Stage takes the keys 1 to 4 and
    `?camera=`. The helix's camera (rule 43) stays: Joel, having watched it, 2026-12-02.
    **A host chooses Auto, High or Free on the Deck**, since keys reach a Stage in OBS badly: a
    request to the channel like any other (`view` in `room.ts`), which keeps it, writes it down
    and tells a Stage that arrives later. **Until a host has asked, the channel says nothing**,
    and a Stage is as its own address has it; once asked, the host's word is over the address.
    `stats().view` says which view is on.

45. **What the Stage sounds like is made, not recorded** (`src/sound.ts`, levels in `sound` in
    `tuning.ts`): noise and oscillators in Web Audio, so there is no file to license and nothing
    for Twitch to match in a VOD. Beds follow the race; a moment has a one-shot; the stingers
    are music, and are on a bus of their own that a streamer can turn off (`?music=0`). A
    recording goes in only CC0, with its source and licence written down, as for a model.
    **A race's moments are the caller's** (`src/caller.ts`): it reads the ticks for a new leader
    that has held the lead, the final leg, a hazard acting, the first three home, and the sound
    and the line under the signboard both act on what it calls. It decides nothing about the
    race, and `npm run regatta` runs the same caller to measure dead air. Its words are working
    labels, `TODO(joel)`. Nothing here has been heard on the build machine: a change to the
    sound is listened to on Joel's PC and in OBS before it is called done.
## Commands

- `npm run dev` serves the front page on http://localhost:5192: a list of courses, and a click
  races one (`src/front.ts`). With `?deck=1` it is the Deck, where a host runs a Stage that has
  `?room=CODE` in its address, in the same browser (`src/deck.ts`). With `?marble=1` it is the Your marble page, where a visitor picks
  a look that is kept in their browser (`src/marble.ts`, `src/yours.ts`). The same address with a scenario, a course or a format is the Stage,
  with nothing to click
  (`?scenario=wide|machines|water|climb|river|stunt|rush|stream|regatta|funnel|sprint|bowl|pileup|jam|loop-tube|loop-open|skip`,
  `?n=300`, `?seed=TEXT`, `?engine=compat|simd|deterministic`, `?hud=0`, `?cards=1` for bots
  playing cards, `?events=1` for a stand-in crowd calling events, `?finish=1` to show a close finish's photo, its slowed replay and the nearer final-leg camera, which are off by default (Joel, 2026-12-18) and which a host turns on from the Deck (`finish` in `room.ts`, kept by the channel as the view is), `?photo=1` to show the photo of the finish (and its slowed replay, `replay` in `tuning.ts`; at sea a still taken over the line, `snapSea`)
  however wide the win, `?format=heats|endurance|relay` for a format
  on its own course, `?catchup=2` to try the steady push for the back of the field, `?wood=0.5` for that share of
  the field in wood, which floats, `?course=NAME` to race `courses/NAME.json` in place of a scenario,
  `?menu=1` for the way back, the result card and the visitor's own marked marble that the front page's races have,
  `?chat=fake` for a lobby filled from a stand-in chat, race after race, whose viewers also vote, cheer and play their cards (`?lobby=SECONDS` it is open, `?chatters=N` made-up viewers; with `?menu=1`, a chat box to join from), `?ui=1.2` to draw what the Stage puts over the race that much bigger, `?tower=left|off` for the list of the first ten down the left or not at all, `?look=kit` for
  the Kenney kit's own colours in place of the wood, `?shadows=0` for no shadows, `?light=0` for the light as it was, `?playroom=0` for the green sheet in place of the room, `?shots=0` for no shots of the showpieces, `?shots=fixed` for shots that go up without looking (rule 36), `?sides=0` to keep the race camera on the one side it used to stand, `?near=0` to have it stand as far from a small field as from a full one (rule 38), `?cutaway=0` to have it draw whatever stands close in front of it (rule 39), `?steep=0` to let it stand low beside a small field (rule 38), `?helix=0` to keep it out of the middle of a helix (rule 43), `?camera=auto|follow|high|free` for the view (rule 44; the keys 1 to 4 choose it too), `?through=0` for no discs where a small field's marbles are hidden (rule 41), `?grain=0` for the wood as flat paint, `?shake=all` for the shake as it was (rule 31), `?gravity=1` for the pace the simulation was made at, before the Stage played it as twice the gravity (rule 32), `?sound=0` for silence, `?volume=0.5` for half as loud and `?music=0` for no stingers (rule 45), `?pieces=0` for no shot of a sea set piece, `?seacam=0` for the sea's race camera as it was (stood at a corner over the boats), `?rivercam=0` for the boat river's race camera as it was (the marbles', from steep over the boats) and `?riverwater=0` for its water as the marble courses draw it, `?flyover=0` for no flyover of a sea course while its start is held (`?flyover=course` for the flight over the course, in place of the turn round the fleet), `?sea=NAME` for a regatta on a sea course from `src/core/sea-courses.ts` (lake, bay, shoals, isles, ocean) and `?waves=0` for the flat lake, `?geysers=0` for a sea course's geysers quiet, `?swell=2` for waves twice the course's own height, `?float=1` for a regatta's boats afloat, free bodies on the waves it draws (`docs/plan-physics-boats.md`; off by default and tacking kept, Joel's choice 2026-12-19), `?sailing=push` for toys pushed by the wind that never tack, `?drawtime=1` to
  time each frame's drawing and `?size=1920x1080` to draw at that many pixels whatever the
  window's size: see Debugging)
- The course editor is http://localhost:5192/edit.html while `npm run dev` is up (`?course=NAME`
  opens a saved course, or a copy of a built-in one). It adds, removes, reorders and tunes
  pieces, lists what the builder and the checks find, races the course as it stands, measures it
  over a few races against the bounds (`src/core/measure.ts`, the same numbers as `npm run race`),
  and saves it to `courses/NAME.json`. It is a dev tool: it is not in a build, and saved courses are read
  and written through the dev server. A build has the saved courses as they were when it was built
  (`src/saved.ts`)
- `npm run typecheck` before calling anything done. It checks the room too (`edge/tsconfig.json`)
- `npm run room` runs the channel's room on http://localhost:8787 with no Cloudflare account. A
  Deck at `?deck=1&server=ws://localhost:8787` (dev server only) then reaches a Stage through it.
  `npm run twitch:mock -- --room CODE --secret SECRET join|say "TEXT"|crowd N|leave` stands in for
  Twitch against a room run with `npm run room -- --var TWITCH_EVENTSUB_SECRET:SECRET`.
  `npm run room:deploy` puts it on Cloudflare. It has to be run in a terminal Joel has logged in
  from (`npx wrangler login`): wrangler will not use that login from a shell with nobody at it
- The site is the Vercel project `marblewood-proto` (https://marblewood-proto.vercel.app, open to
  anyone with the address, which Joel chose on 2026-11-24). It is put there by hand, from built files, so nothing but the build
  leaves this machine: `vercel build --prod` then `vercel deploy --prebuilt --prod`. `vercel
  build` rewrites `package-lock.json`; put it back (`git checkout -- package-lock.json`)
- `npm run bench -- --marbles 300` physics under load, seams, loops; writes `docs/spikes/bench-latest.json`
- `npm run skip` the progress, skip and reset rules on the confusing track
- `npm run race -- --marbles 300 --races 5` does a full field actually race on a course: finish
  times, resets, skips, and how far finish order is from start order, then piece by piece how
  much of the finishing order is already decided there. `--census` shows where the field is
  every ten seconds and where anything is stuck. `--scenario machines` races the course with the
  moving pieces; `--without spinner,pendulum,bucket` leaves kinds of them out. `--cards` has
  every marble play two cards at random and adds a table of how each card's holders finished
  (`--flat`: no card worth more at the back; `--deal boost,hop`: only those cards). `--wood 0.5`
  makes that share of the field wood and adds how each material finished. `--events` has a
  stand-in crowd call events (`--events tailwind,fans` for only those); `--no-pickups` races a
  course as if it had none. `--course NAME` races `courses/NAME.json`, a course saved from the
  editor, and writes `race-latest-course-NAME.json`. Writes
  `docs/spikes/race-latest.json` for the wide course and `race-latest-NAME.json` for any other,
  with `-cards` on the end when cards are played
- `npm run rafts -- --rocks wide|mid|tight|none` the raft spike: 40 rafts down a channel with
  rocks, how many get home, stall, or go over. `--friction 0.3 --keel 1` is the hull that jams.
  `--stream` races the boat track (12 boats, one aboard each; `--drag`, `--nobends` to try the
  others). `--rush` races Raft Rush instead: 50 rafts of six on the raft course, with spills and the
  catch-up current (`--catchup 0` turns it off). Writes `docs/spikes/rafts-latest-HOW.json`
- `npm run regatta -- --boats 200` the Regatta: boats sail themselves round buoys in a wind that
  swings. Step time, when boats get home, lead changes. `--calm` holds the wind steady,
  `--hull pointed` gives the boats bows. `--float` floats them: free bodies held up by the water and pushed by forces (`docs/plan-physics-boats.md`), with `--flat` for no waves and `--swell 2` for waves twice the course's own height. `--push` has toys pushed by the wind, slowest into it and never stopped by it, in place of the polar's tacking. `--sea NAME` races a sea course; `--no-geysers` races a sea course with its geysers quiet. `--event NAME` calls one
  sea event a third of the way round and sets each race beside the same seed without it (what it
  cost the front and the back, how much of the order it kept); `--events` has a stand-in crowd
  call them. `--feel` measures the boats as bodies: bumps, what a bump does to a boat, piles,
  jams, how fast a boat gathers way and how tightly it turns (`Feel` in `src/core/regatta.ts`).
  `window.game.call(NAME)` calls one on the Stage. Writes `docs/spikes/regatta-latest.json`
- `npm run formats -- heats|endurance|relay` runs a format as a session: heats into a final on
  the wide course, the last marble circling a funnel, teams of four on the sprint course. Writes
  `docs/spikes/format-NAME.json`
- `npm run finish -- --scenario NAME --races 10` (or `--course NAME`) how races end: the winning margin in seconds
  and marble widths, photo finishes, how many places the line settles, where each split's leader
  finished. Writes `docs/spikes/finish-latest.json` or `finish-latest-NAME.json`
- `npm run story -- --scenario NAME --races 5` (or `--course NAME`) what one marble's race is like:
  at the moments the leader is a quarter, half, three quarters and nine tenths of the way round,
  how close the field's order is to the finish, how many places a marble still moves, the share
  of the back half that reach the front quarter, and where the winner was; how close the
  finish is; and suspense, dead air and calls a minute, as `npm run regatta` has them. `--events tailwind` has a stand-in crowd call that event; `--catchup N` tries the
  steady push for the back (and on `npm run race` too). `npm run race -- --shake all` races with
  the shake as it was before rule 31; the report's `nudges` are the shakes that sent a marble up
  and `shoves` the ones that did not. Writes
  `docs/spikes/story-latest.json` or `story-latest-NAME.json`
- http://localhost:5192/ui.html while `npm run dev` is up is the UI sheet: every piece the Stage
  puts over a race, with made-up data, at 1920x1080 and beside it at 1280x720 and 854x480. A dev
  tool, not in a build. The small ones are kinder than a stream is: OBS is the real check
- `npm run ui:wood` copies the wooden UI's pieces into `public/ui/wood` from the pack's zip on the
  media drive (rule 23). Run it once on a machine, and again when `tools/wood-ui.ts` names a new piece
- `npm run kit` rewrites `docs/spikes/kit-inventory.md` from `public/kit`

Tools run straight from TypeScript on Node 24 (type stripping), so imports carry `.ts` and the
code uses no enums or parameter properties.

## Debugging

`window.game.stats()` on the Stage returns step times, frame rate, late ticks (rule 40), the GPU string, the
audio state, `shot`, which showpiece's own shot is up (null while the camera is with the race), and
`views`, how often the race camera could see the leaders (rule 35) and, in its `shots`, how often a
showpiece's shot was showing the race (rule 36), and `unseen`, where the looks that saw nothing were (rule 43). The HUD shows all but the last. A red bar means software rendering or a lost context.

With `?drawtime=1` it also returns `draw`, how long a frame took to draw as the page sees it (with
the card made to finish first), and `card`, the same by the card's own clock where the browser
has one: the median, the 95th percentile and the worst of the last 240 frames, in ms. While it is
on, frames come from a timer (about 18 a second), so a hidden tab can be measured and nothing
about it says how smooth the race is. `?size=WxH` fixes the picture's size for a measurement; what
the page lays over the picture (the photo's frame, the names) is then out of place.

## Assets

The race is dressed as the kit (`src/render/dressing.ts`): the floor in the kit's two colours,
the kit's supports, banners, trees and bollards round it, and five pieces the kit lacks made to
match by `tools/make-models.py` into `public/models/` (run it in Blender; the script is the
source, and `public/models/PROVENANCE.txt` says how they were made). The kit's own look is yellow and
purple. The game's is wood, Joel's choice on 2026-11-24: the same shapes repainted as a wooden
playset. `?look=kit` still shows the kit as it comes.

`public/kit/` is the Kenney Marble Kit 2.0 (CC0), GLBs as shipped. The source zip and its
provenance are at `Q:\PFS-Media\source\_thirdparty\kenney\marble_kit\`. Nothing raw goes on C:.
