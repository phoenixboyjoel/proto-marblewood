# Ships: the simulation side

Research notes for the ship race (the Regatta grown into a race with hazards). Written
2026-12-18. Scope: sailing physics at the right fidelity, boat AI, cosmetic wave motion and
capsizes, course design, determinism and cost. Every recommendation is tied to evidence from
this repo (`src/core/regatta.ts`, `docs/spikes/RESULTS.md` Steps G and H, rules 7, 9, 10, 12,
13, 26 of `CLAUDE.md`) or a cited source.

**How the sources were read.** This session's network allowed web search but not fetching most
pages (Wikipedia, gamedeveloper.com, sailingworld.com, rapier.rs, red3d.com, gamma.cs.unc.edu
and others were refused). Every external claim below is from search-result text quoting or
summarising the page at the URL given, not from reading the page in full. Where a claim matters
to a decision, the "Not verified" list at the end says what to read before relying on it. No
numbers are invented: where a tuning number is needed, it is called out as one to set with the
bots.

---

## 0. What the Regatta is now, read closely

From `src/core/regatta.ts` and `tuning.ts`:

- Boats are Rapier dynamic bodies locked to the plane (`enabledTranslations(true,false,true)`,
  rotation about Y only). The sail is not a force: each tick the code **sets the velocity**
  (`setLinvel`) towards a target speed along the hull, capped by `boatAccel`, and kills
  sideways slip at rate `boatKeel`. Physics only resolves contacts. This matters: any current,
  gust or push is easiest added as a velocity term in the same place, not as a force.
- The polar is `pull(off)`: 0.85 running dead downwind, 1.0 on a beam reach, falling to 0.7 at
  the no-go edge (`boatNoGo: 135` measured from running, i.e. 45 degrees off the wind), and to
  zero 15 degrees past it. Wind speed is a constant (`boatSpeed: 5`); only its direction exists.
- AI: seek the buoy; if it is in the no-go zone, sail close-hauled on the current side and tack
  when the other side is better by more than 20 degrees or the wall is near; steer round any
  buoy within 2.5; a boat slower than 0.8 for 1.5 s bears away 80 degrees off the wind for 2.5 s
  (rule 13).
- Rounding a buoy is "came within `boatReach` (3) of it", from any side.
- Measured (Step H, 200 boats, ten races): every boat home; first 53 to 62 s; nine in ten home
  36 s after the first; last 106 to 140 s; lead changes 15 to 33; starting rows vs finish 0.34
  mean; sail luck vs finish 0.09; 74 escapes a race; step time 1.8 to 2.1 ms p99 at 200, 3.2 to
  3.4 ms at 300, budget 8.3 ms. Times are simulation seconds (rule 32).
- The long tail is explained in RESULTS: "A swing that puts the wind against the back of the
  fleet leaves it beating while the front has finished."

**A caution about the headline number.** `tools/regatta-report.ts` counts a lead change when
`standings()[0]` changes, sampled every six ticks, and `standings()` ranks boats on the same leg
by straight-line distance to the next buoy. On a beat, two boats on opposite tacks swap that
distance every time they zigzag, without either gaining on the other. Real racing measures
progress upwind along the wind axis (that is what velocity made good is: speed towards or away
from the wind, [Wikipedia: Velocity made good](https://en.wikipedia.org/wiki/Velocity_made_good)).
So part of "15 to 33 lead changes" may be the metric, not the race. **Before changing the sim,
add a second lead measure**: progress = buoys rounded plus, on the current leg, the distance
already made good along the line from the previous buoy to the next, and count a change only
when the new leader holds it for a second or two. If lead changes fall a lot under that measure,
the real baseline is lower than recorded.

---

## 1. Sailing physics at the right fidelity

### 1.1 What the real models are

- **Polar diagram.** A polar is boat speed at each true wind angle and wind speed; routing
  software computes courses from it ([Wikipedia: Polar diagram (sailing)](https://en.wikipedia.org/wiki/Polar_diagram_(sailing)),
  [LuckGrib on polars](https://routing.luckgrib.com/intro/polars.html)). The best upwind angle
  is where a line from the origin is tangent to the curve, the highest VMG point; sail closer to
  the wind and VMG drops with boat speed ([NauticEd: polar plots](https://sailing-blog.nauticed.org/how-do-polar-plots-work-on-a-sailboat/),
  [Wikipedia: VMG](https://en.wikipedia.org/wiki/Velocity_made_good)). `pull()` is already a
  one-wind-speed polar. What it lacks is the second axis, wind strength.
- **Apparent wind** is the vector sum of the true wind and the headwind from the boat's own
  motion: A = W − V ([Wikipedia: Apparent wind](https://en.wikipedia.org/wiki/Apparent_wind)).
  It matters for fast boats (it swings the wind forward as speed rises). With boats at a
  constant fraction of a constant wind speed, it changes nothing a viewer can see. **Do not
  model it.**
- **Heel, leeway, keel lift.** Forces on sails: [Wikipedia: Forces on sails](https://en.wikipedia.org/wiki/Forces_on_sails).
  Leeway and keel lift were not found in a source this session. The repo's `boatKeel` (damp
  sideways velocity) is the standard arcade stand-in for a keel; leave it.
- **Hydrodynamic resistance.** Avalanche's Just Cause 3 boat articles note that a boat with
  buoyancy alone "looks like it is mounted on a spring", and add viscous resistance, pressure
  drag and slamming force ([Game Developer, Kerner, part 2](https://www.gamedeveloper.com/programming/water-interaction-model-for-boats-in-video-games-part-2)).
  Relevant only to boats that actually float in 3D, which these should not (section 3).

### 1.2 How games simplify it

- **Sail Forth** (Festive Vector, 2022): store copy describes "stylized physics" built on
  buoyancy and wind force with "custom tweaks" to keep it "casually playable and not overly
  simulation-focused"; reviewers praise the sailing as its strongest feature
  ([Wikipedia: Sail Forth](https://en.wikipedia.org/wiki/Sail_Forth),
  [TechRaptor review](https://techraptor.net/gaming/reviews/sail-forth-review)).
- **The Wind Waker**: wind blows in one of eight directions; a tailwind gives top speed and
  sailing against it is "difficult". Having to change the wind by song was found tedious, and
  the HD remake's Swift Sail turns the wind to wherever the boat faces
  ([Zelda Wiki: Wind's Requiem](https://zeldawiki.wiki/wiki/Wind%27s_Requiem),
  [Zelda Wiki: Swift Sail](https://zeldawiki.wiki/wiki/Swift_Sail)). Lesson for us: upwind
  zigzag is a cost players resent when they steer; here nobody steers, so the zigzag is free
  spectacle, but long beats are still where the tail comes from.
- **Pirate Sea Jam devlog** (indie): wrote its own simplified sailing physics instead of an
  engine, worried complex physics would be non-deterministic across platforms
  ([itch.io devlog part 10](https://claudijo.itch.io/pirate-sea-jam/devlog/737807/part-10-sailing-physics-simulation);
  only the search summary was read).
- **Virtual Regatta** offshore: whole-race routing against forecast winds with per-boat polars;
  third-party routers have a "Virtual Regatta mode" copying its calculation, polars from its
  servers ([SailGrib: routing for virtual regattas](https://sailgrib.com/en/apps/sailgrib-wr/aide/routing/routing-for-virtual-regattas/)).
  Whether Virtual Regatta Inshore models boat-to-boat wind shadow was **not found** in any source.
- **Virtual Skipper** models a wind shadow; its wiki says the wake extends "3 to 5 mast heights"
  downwind ([VSK wiki: Wind shadow](https://vsk.fandom.com/wiki/Wind_shadow), summary only).
- **Sea of Thieves, AC4 Black Flag, Sailaway, America's Cup sims**: no source on their sailing
  model was found. Sea of Thieves' SIGGRAPH 2018 talk is about rendering the water (FFT ocean)
  ([SIGGRAPH history](https://history.siggraph.org/?p=84316)); its ships sink by flooding, and a
  player-reported capsize was "snapped back" by the game ([SoT wiki: Ships](https://seaofthieves.wiki.gg/wiki/Ships),
  [forum post](https://www.seaofthieves.com/fr/community/forums/post/956685)). Black Flag drew on
  The Wind Waker and Sid Meier's Pirates! ([Softpedia](https://news.softpedia.com/news/Assassin-s-Creed-4-Was-Inspired-by-Sid-Meier-s-Pirates-and-Wind-Waker-427367.shtml)).

**Verdict on fidelity.** The Regatta's model (velocity set from a one-speed polar, sideways
slip damped) is at the right level. Add wind **strength** as a field (gusts, lulls, shadows,
doldrums, storm) and a **current** field (rapids, whirlpools, waves). Both slot into the one
line that sets the target speed and the one that sets the velocity. Skip apparent wind, leeway
and real heel.

### 1.3 Wind shadow ("dirty air"): a direction-dependent pack effect

What sailors report:

- A shadow reaches about 10 boat lengths to leeward in light air and as little as six when it
  is windy ([Sailing World, via search](https://www.sailingworld.com/?p=66300)); 8 to 10 in
  lighter conditions ([Windcheck](https://windcheckmagazine.com/article/dont-lurk-in-wind-shadows));
  in heavy air flow re-forms "after maybe five lengths", and in 7 knots of wind "you may see
  only 5 knots in the wind shadow" ([Canadian Boating, Speed & Smarts](https://canadianboating.ca/speed-smarts/speed-smarts-light-and-heavy-air-differences-part-1/)).
- Directly behind on a dead run the shadow is narrow: one tank study found drive back to nearly
  100% one boat length either side of the centreline ([Richards, AFMC 18](https://people.eng.unimelb.edu.au/imarusic/proceedings/18/279%20-%20Richards.pdf), summary only).
- A fleet's shadows together "cast a wider slow zone than you may think"
  ([Sailing World, via search](https://www.sailingworld.com/?p=64725)); runs "offer a great
  chance to catch up to or pass boats ahead" ([Sail-World, Speed & Smarts](https://www.sail-world.com/-53264)).

**Why this is the most useful mechanic on the list.** A shadow falls downwind of the boat that
casts it. On a **run**, the boats behind are upwind of the leaders, so the back steals the
front's wind: the field closes up. On a **beat**, the leaders are upwind and shadow the boats
behind: the field spreads. It is a catch-up effect on runs and a spreading effect on beats,
by physics, not by a rubber band. Rule 26 says "what closes the field up is what mixes it" and
that the tailwind push for the back half took a back-half marble's chance of the front quarter
on `wide` from 3% to 13%. A run with shadows is the same kind of push, and viewers can see why
it happens. Two cautions from rule 26: closing up reorders nothing by itself, so a run must be
followed by something that needs a pack (a gate, a narrow passage, a whirlpool hold); and the
beat makes the tail worse, so the **last leg should not be a beat**.

**Implementation sketch.** Put boats in a uniform grid (cell about the shadow length). For each
boat, look in the cells upwind; for each boat within the shadow length and inside a narrow cone
on the wind line, multiply its own wind by a reduction that falls off with distance and angle.
Cap the total reduction so the middle of a 300-boat pack is slowed, not stopped (rule 13: a
boat with no wind cannot get out). Lengths: the sources give 5 to 10 boat lengths; the hull is
1.0 long, so the bots should try a few values in that range. The reduction per boat and the
cap are numbers to set with the bots, not from a source. Cost: one grid rebuild a tick and a
handful of neighbours per boat; it is the same shape as the marble race's neighbour work
(`behindAnother`, rule 31), and well under the 5 ms of headroom left at 300 boats.

### 1.4 Gusts, lulls, shifts

- Gusts show as darker ruffled patches of water ([RYA / capsize sources via search](https://www.rya.org.uk/Keelboat-recovery));
  coaching is "sail the puffs, avoid the lulls" ([Yachting NZ coaching tips](https://www.yachtingnz.org.nz/sites/default/files/2018-10/coaches%20and%20officials%20-%20Resources%20-%20Coaching%20Tips%202%20from%20wayne.pdf)).
- Shifts are oscillating or persistent; on a half-mile beat an oscillation comes about every five
  to eight minutes, often around 10 degrees, and a shift of about 40 degrees is big enough that
  no boat speed makes up for being on the wrong side
  ([Sailing World: Windshift rules of thumb](https://www.sailingworld.com/how-to/windshift-rules-of-thumb/)).
  The Regatta's 45 degrees every 20 s is a much larger, much faster shift than real racing.
  That is a game choice (the crowd's vote), and Step H says it helps: steady wind put the first
  boat home 11 s later and nine in ten 56 s after it, not 36.

**Recommendation.** Keep the crowd's swing. Add a gust field: a few soft blobs of extra or less
wind that drift downwind across the lake, generated from the race seed. A gust is spatial luck,
so it moves boats past each other without favouring the back or the front, and it is visible
(darker water drawn where the field says). It is also where capsizes come from (section 3).
Cost is a few blobs evaluated per boat per tick.

### 1.5 Current and flow fields: rapids, whirlpools, rivers

- **Model.** Boat velocity over ground = velocity through the water + current at its position.
  In `step()`, subtract the current from the body's velocity, apply sail and keel to the
  through-water part as now, add the current back. That is the whole change; a field is any
  function `(x, z, tick) -> (cx, cz)`. The marble race already treats water as "a depth and a
  current over a stretch of track, not a fluid" (rule 9, `src/core/water.ts`); this is the
  same idea on open water.
- **Whirlpool: a Rankine vortex** is solid-body rotation inside a core radius R and a free
  vortex outside: v = Γr/(2πR²) inside, Γ/(2πr) outside, no radial component
  ([Wikipedia: Rankine vortex](https://en.wikipedia.org/wiki/Rankine_vortex),
  [Trieste notes](https://moodle2.units.it/pluginfile.php/207077/mod_resource/content/2/rankine-vortex-notes.pdf)).
  **Rule 9 already found the trap:** "a swirl at one speed holds marbles in orbit for good". A
  pure Rankine vortex has no inflow, so a boat caught in it orbits forever, and a boat sailing
  against it can sit still. A whirlpool needs (a) a radial inflow term so boats are drawn to
  the core, and (b) a way out at the core: spit the boat out downstream, or hold it there. The
  funnel endurance format (Step I) is the marble version: a swirl that runs down over 45 s.
- **A whirlpool is the ship course's hold.** Rule 10 says the dry way to mix a field is a hold
  let go down something that scatters, and that a hold "opens on a share of the field, not a
  short clock". A whirlpool that keeps every boat that reaches its core circling until a share
  of the fleet is in it, then lets them all out down a run, is that hold, and it reads as a
  monster of the sea rather than a gate. Rule 26: "what a release does is set by how much of the
  field is in the hold when it opens" (92% there left the order 0.43 settled at halfway, 75%
  left 0.64, under half left it as it was). The same bot test applies.
- **Rapids / river** are a band with a current along it, faster in the middle and slower by the
  edges, as `waterPush` already does with `waterEdgeSlow`. Rocks in them are static colliders.
  Rule 12 applies directly: hull grip 0.05 (the Regatta already uses it) and **no gap narrower
  than a boat is long** (the hull is 1.0 long; rafts jammed at a gap of about one raft's width
  and never at a gap a little wider than one raft's length).
- **Sandbar, reef, doldrums** are fields too: a sandbar or reef is a zone of drag (a lower
  target speed); doldrums are a zone of no wind. Each needs a way out by rule 13: a minimum
  wind floor, a current through it, or a drift.
- **Hurricane.** A rotating wind field is the same Rankine formula applied to wind direction and
  strength. That tropical-cyclone wind profiles are commonly modelled this way was **not
  verified** this session.

---

## 2. Autonomous boat AI

### 2.1 Steering

Reynolds splits motion into action selection, steering and locomotion, and gives obstacle
avoidance (a cylinder projected ahead), separation, and **flow field following** (look up the
flow vector at the predicted position and steer towards it); behaviours combine as a weighted
sum ([Reynolds 1999, GDC](https://ics-websites.science.uu.nl/docs/vakken/mcrws/papers_new/Reynolds%20-%201999%20-%20Steering%20behaviors%20for%20autonomous%20characters.pdf),
[lecture slides](https://diana.ms.mff.cuni.cz/pogamut_files/lectures/2015-2016/steeringBehaviors-slides.pdf),
[The Nature of Code ch. 5](https://natureofcode.com/autonomous-agents/)). The slides note
obstacle avoidance uses only local information and struggles with head-on contacts and local
traps.

**Navigating round obstacles.** Supreme Commander 2 used flow fields (a vector per grid cell
towards the goal) with local steering; the details are in Elijah Emerson's Game AI Pro chapter
([howtorts: basic flow fields](https://howtorts.github.io/2014/01/04/basic-flow-fields.html),
[Wildfire Games forum](https://wildfiregames.com/forum/topic/16018-supreme-commander-2-pathfinding/)).
Whether it was full Continuum Crowds ([Treuille et al. 2006](https://grail.cs.washington.edu/projects/crowd-flows/78-treuille.pdf))
is disputed by those sources.

**Recommendation.** For a course with rocks and reefs, compute once per mark, when the course
is built, a grid distance field round the static obstacles to that mark (Dijkstra or fast
marching on a grid of about one boat length). Each tick a boat reads the field's direction at
its position and uses it where the code now uses `bearing`. All the existing sailing logic
(beat if it is in the no-go zone, tack, bear away when stuck) stays as it is. The field ignores
wind, so it is computed once; the polar handles wind locally. A wind-aware field is what
weather routers build with isochrones (envelopes of where a boat can be after each time step;
James 1957, Hagiwara 1989, [Copernicus GMD 2016 review](https://oceanrep.geomar.de/id/eprint/34267/1/gmd-9-1597-2016.pdf)).
That is overkill for a lake whose wind the crowd swings every 20 s, and an optimal router would
make every boat take the same line, which is the opposite of what a race needs.

### 2.2 Tacking and laylines

A layline is the line from which a boat can fetch the mark on its next tack; overstanding it
is the classic mistake; tack on headers and sail the lifts; treat the last shift before the
mark as persistent; boats in the bottom third should stay off the laylines because boats that
reach them early lose ground ([Wikipedia: Layline](https://en.wikipedia.org/wiki/Layline),
[Windcheck: five layline dilemmas](https://windcheckmagazine.com/article/five-familiar-layline-dilemmas),
[Offshore Sailing: wind shifts](https://www.offshoresailing.com/racing-tactics-wind-shifts/)).
The Regatta's rule (tack when the other side is better by 20 degrees, or the wall is near) is a
layline with hysteresis. It is adequate. The 510 to 1,370 tacks a race are the visible cost: a
boat whose tack threshold is small zig-zags constantly, which may or may not read as sailing
(RESULTS: "whether the zigzags read as sailing ... is unjudged").

### 2.3 Local avoidance for hundreds of boats

ORCA gives each agent half the responsibility for a pairwise avoidance and solves a small
linear program per agent; RVO2 is its C++ library (Apache 2.0), which does no global planning:
the application sets each agent's preferred velocity ([RVO2](https://gamma.cs.unc.edu/RVO2/),
[ORCA](https://gamma.cs.unc.edu/ORCA/), [github.com/snape/rvo2](https://github.com/snape/rvo2)).
It produces smooth, polite crowds. **It is the wrong tool here.** Boats that never touch do not
make a race; contact is part of the show, and Rapier resolves it already at 3.4 ms for 300. What
is worth taking from Reynolds is weak **separation** (so boats do not raft up into one block
pressed against a buoy) using the same grid as the wind shadow. Spatial hashing for neighbour
queries is the standard way to make this linear ([Reynolds 2000](https://www.cs.princeton.edu/courses/archive/spr01/cs598b/papers/reynolds00.pdf)).

### 2.4 Deadlocks

Reactive steering stalls where goal attraction and obstacle repulsion cancel (a U-shaped
pocket, a head-on obstacle), and symmetric approaches deadlock; fixes are a detect-and-escape
behaviour, a symmetry-breaking perturbation, or handing over to a global planner, none
guaranteed ([Runestone: local minima traps](https://runestone.academy/ns/books/published/airobotics200/sec_local_minima_traps.html),
[Behaviour-based navigation, arXiv 1703.03161](https://arxiv.org/pdf/1703.03161)). The Regatta
already has detect-and-escape (rule 13). For a course with hazards, add the two others:

1. **Symmetry breaking**: a boat's escape side and its first tack side are drawn from its own
   seed, not computed the same way for everyone.
2. **Last resort, carried**: Raft Rush carries a raft stalled for eight seconds to the next
   checkpoint, and it happened once in twenty races. Do the same, count it, and treat a count
   above zero as a course bug to find (rule 9's `--census` habit).
3. **The global planner** is the obstacle distance field of 2.1: a boat that escapes and then
   reads the field does not steer back into the same pocket.

### 2.5 Character without skill

The Regatta gives each boat a sail luck of ±4% and it correlates 0.09 with the finish; it
"decides almost nothing". That is right for fairness, and it means the fleet has no character.
Personality should change **how a boat sails, not how fast it is in expectation**:

- **Tack threshold** (often vs long tacks). Viewers see it; sailors call the long-tack style
  "banging a corner", which wins big or loses big. The layline sources above say boats in the
  bottom third should stay off the laylines, i.e. a cautious boat and a gambling boat differ
  in variance, not mean.
- **Gust hunting**: some boats bias their heading towards stronger wind (section 1.4).
- **Risk to hazards**: how close a boat will pass a whirlpool's edge or a reef.

Each should be checked with the bots like the sail luck was: correlation of the trait with
finish place near zero, spread of finish place higher for the gamblers. Mario Kart's catch-up
is the counter-example: its item odds depend on distance or position behind the leader
([MarioWiki: MK8 item distributions](https://www.mariowiki.com/Mario_Kart_8_item_probability_distributions)),
and players read that as rigged ([Cheat Code Central](https://www.cheatcc.com/articles/why-mario-kart-s-rubber-band-ai-feels-rigged-not-just-hard/)).
The repo's own Raft Rush catch-up current worked (order 0.75 to 0.46, tail 15 s to 7 s) but
raised spills; a visible physical cause (a run with shadows, a current) is preferable to a
hidden speed boost for the back.

---

## 3. Waves, pitch and roll, capsizes, holds

### 3.1 Keep the physics planar; make the motion cosmetic

- Plenty of games compute water as a sum of sine or Gerstner waves; GPU Gems ch. 1 argues the
  parameters are physical, so they can be scripted, and runs the whole thing on the GPU so it
  never competes with physics for CPU ([GPU Gems ch. 1, Finch](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models)).
  Unreal's buoyancy plugin keeps a self-contained copy of the Gerstner parameters for the
  physics thread, mirroring the renderer's height function ([Unreal docs](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/Buoyancy/FBuoyancyGerstnerWaveData)).
  A common hobby method samples four points (bow, stern, port, starboard) per hull each frame
  ([Roblox dev forum](https://devforum.roblox.com/t/need-help-with-ship-buoyancy/1935467),
  search summaries).
- **Recommendation**: the simulation stays flat (rule 1: `src/core` has no three.js; rule 9:
  what water looks like simulates nothing). The renderer evaluates the same few wave functions at
  bow, stern, port and starboard of each boat and derives heave, pitch and roll, either on the
  CPU per frame for 300 boats or in the instanced boat shader. Heel from the sail is added in
  the same place: proportional to the sail's current pull and the local wind strength.
- A tsunami or big wave can be both: a moving band in the **sim** that adds a current along its
  direction (the "surf": boats in the band are carried at about the band's speed), and the
  same band's height in the **renderer**. A wave from behind the fleet reaches the back first
  and carries it up to the front: it closes the field like the tailwind of rule 26. It should
  be followed by something that needs a pack.

### 3.2 Capsizing and righting as an event

- Real dinghies capsize in a gust if the sheet is not eased; ruffled dark water warns of the
  gust; righting takes "only a few seconds if you're lucky" (anecdotal); recovery technique
  varies with wind ([RYA keelboat recovery](https://www.rya.org.uk/Keelboat-recovery),
  [Wikipedia: Capsizing](https://en.wikipedia.org/wiki/Capsizing),
  [Y&Y forum](https://www.yachtsandyachting.com/Forum/printer_friendly_posts.asp?TID=13907)).
  No measured righting time was found.
- Raft Rush is the repo's evidence: rafts tip in the physics, and a spill costs places without
  ending the race (5 to 11 spills a race; the waterfall is where they happen "as it should be").
- **Recommendation**: capsize is a state, not physics. A boat in a strong gust, a breaking wave
  band, a lightning strike or a cannon hit rolls a chance (seeded) to go over; while over it has
  no sail force, drifts with the current, and is drawn rolled; after a set time it rights and
  sails on. The renderer animates the roll. Count capsizes a race and places lost per capsize,
  as Raft Rush counts spills.

### 3.3 Grabbed (kraken), held, struck

- Rapier bodies can be switched to kinematic or have their velocity set to zero each tick. A
  grabbed boat is simplest held: the AI sets its target velocity to the tentacle's anchor and
  nothing else. Rule 7 matters if tentacles are bodies: a kinematic piece that closes a boat
  against a rock forces it through. Keep the grab as a state on the boat, not a moving collider.
- Rule 11: a crowd event is announced before it acts and never names a marble. The kraken, a
  cannon volley or lightning should strike **a place** (announced, then shown, then acting),
  and whoever is there is affected. That also keeps it from being a blue shell aimed at the
  leader.
- Sirens are an attractor added to the steering (an override of the boat's goal direction for a
  while). Under rule 13 an attractor next to rocks must not pin boats against them: the escape
  must outrank it.

---

## 4. Course design

- **Real courses are laid relative to the wind.** A committee sets the course on the average
  wind direction in an oscillating breeze, and a line square to the wind is fair
  ([race committee deck](https://docs.google.com/presentation/d/1QhePHzk80xaRiFMpIHSBfjFNln4RUXF4/htmlpresent));
  a cross-current can make one tack longer even with the first mark dead upwind, and a shift on
  the first leg changes the geometry ([Windcheck: course geometry](https://windcheckmagazine.com/article/check-out-the-course-geometry));
  World Sailing's Race Management Manual covers the windward leg and adjusting for current
  ([RMM](https://www.sailing.org/tools/documents/RMManual08August2018-[24186].pdf); only the
  table of contents was seen). Windward-leeward courses are the common form
  ([US Sailing](https://ussailing.org/wp-content/uploads/2024/12/Leeward-and-Windwar.pdf)).
- **What follows for the game.** Real committees re-lay marks so no side is favoured. Here the
  crowd swings the wind on purpose, so the course is fixed and the wind is not; Step H shows
  that makes a race. The tail is the cost. Three ways to cut it, all from evidence in this repo:
  1. **No beat on the last leg.** Keep the finishing leg a run or a reach in every wind the
     vote can give, or stop offering a wind vote once the leader is on the last leg. With
     shadows (1.3) a run also closes the field.
  2. **A hold before the last legs** that lets go on a share of the fleet (rule 10, rule 26):
     a whirlpool, a harbour boom, a lock. Price measured on marbles: the leaders wait about
     23 s.
  3. **A current for the back half** (Raft Rush: order 0.75 to 0.46, tail 15 s to 7 s, more
     spills). Least preferred, as above.
- **Chokepoints make contact; contact makes overtakes only with a pack.** Rule 10: what mixes is
  a pool behind a hold, a bowl with a pack; a queue keeps its order through everything else.
  Rule 26: a field mixes only as far as it is closer together than what a piece costs one
  marble. A reef passage or rapids placed where the fleet is strung out will sort nothing;
  placed after a run with shadows or a whirlpool release, it will.
- **Gaps** obey rule 12: none narrower than a boat is long.

---

## 5. Determinism and cost

- Rapier's WASM build is cross-platform deterministic in its deterministic packages, with
  snapshot hashes matching across machines; `Math.sin` and `Math.cos` are **not**
  cross-platform deterministic; the standard builds are deterministic only on one machine
  ([Rapier JS determinism](https://rapier.rs/docs/user_guides/javascript/determinism),
  [npm @dimforge/rapier3d](https://npmjs.com/package/@dimforge/rapier3d)). The repo already
  ships `@dimforge/rapier3d-deterministic-compat` (`?engine=deterministic`). `regatta.ts`
  calls `Math.atan2/sin/cos/hypot` throughout its AI, so a regatta replayed on another machine
  may diverge even on the deterministic engine. That only matters if two machines must agree
  (a server-side race, a replay); within one Stage it does not.
- **Cost.** 300 boats are 3.2 to 3.4 ms p99 of 8.3 ms (60 Hz, 2 substeps). Analytic fields
  (vortex, bands, gust blobs) cost a few multiply-adds per boat per feature; grid fields (the
  obstacle distance field) are one lookup; the wind shadow and separation are one grid build a
  tick and a few neighbours each. None should come near the headroom; measure with
  `npm run regatta -- --boats 300`.
- Fixed step: keep everything on the tick, events included, so the bots and the Stage race the
  same thing (rule 8's markers for cards are the pattern: an event acts at a known tick).

---

## 6. Recommendations, in order, each with its check

Run each with `npm run regatta` at 300 and at 12 boats (rule 34), twenty races where counts are
small (rule 42: "a count of skips or resets wants twenty races, not five").

| # | Change | Evidence | Judge it by |
|---|---|---|---|
| 0 | A lead measure on progress made good, with a hold time | 2.2 and the report's use of straight-line distance | Lead changes under both measures; adopt the new one as baseline |
| 1 | Velocity through water + current field in `step()` | rule 9; `waterPush` | Nothing changes with a zero field (same results as Step H) |
| 2 | Wind strength field: gusts and lulls drifting downwind | 1.4 | Lead changes, order at quarter points (as `npm run story` does), luck-of-position vs finish |
| 3 | Wind shadow, capped | 1.3 | Gap first-to-90% and first-to-last on runs vs beats; back-half to front-quarter share; stuck boats = 0 |
| 4 | Last leg never a beat (course or vote rule) | Step H tail cause | Last boat and 90% tail vs 36 s / 106 to 140 s baseline |
| 5 | Whirlpool as a hold that releases on a share | rules 9, 10, 26 | Order settled at halfway vs share in the hold; unfinished = 0; leaders' wait |
| 6 | Obstacle distance field per mark; rocks, reefs, sandbars | 2.1, rule 12 | Escapes, carried boats (target 0), unfinished |
| 7 | Capsize state from gusts, waves, strikes | 3.2, Raft Rush spills | Capsizes a race; places lost per capsize; correlation with start rows |
| 8 | Personalities that change variance, not mean | 2.5, sail luck 0.09 | Trait vs finish correlation ~0; finish spread higher for gamblers |
| 9 | Area-targeted events (kraken, cannon, lightning, fog) announced first | rule 11 | Share of fleet affected per call; places moved; never zero affected |
| 10 | Cosmetic pitch, roll, heel in the renderer | 3.1 | `?drawtime=1` on and off (rule 27) |

Metrics already in `tools/regatta-report.ts`: first, nine-in-ten, last, lead changes, starting
rows vs finish, luck vs finish, swings, tacks, step p99. To add: escapes and carried, stuck
(no progress for N seconds), capsizes, per-hazard places gained/lost (as the cards table in
`npm run race -- --cards`), order settled at quarter points, back half to front quarter.

---

## Not verified

- No page was read in full; all external claims are from search-result text. Read before
  relying on: the Sailing World shadow article (cone shape), Kerner's Just Cause 3 articles,
  Emerson's Game AI Pro flow field chapter, Reynolds 1999, the Rapier determinism page.
- How Sail Forth, Sailaway, Virtual Regatta (offshore and inshore), Sea of Thieves, AC4 and any
  America's Cup game model their sailing: no developer source found. Whether any of them model
  boat-to-boat wind shadow: only Virtual Skipper's wiki says it does.
- Leeway and keel lift figures: none found.
- A measured capsize or righting time: none found.
- Whether hurricanes are modelled with a Rankine-type profile.
- Whether the Regatta's lead-change count is inflated by its distance measure: a hypothesis
  from reading the code, to be checked by running both measures.
- Hosts the session could not reach (to allow if pages must be read): en.wikipedia.org,
  www.sailingworld.com, vsk.fandom.com, claudijo.itch.io, rapier.rs, gamma.cs.unc.edu,
  www.gamedeveloper.com, arxiv.org.
