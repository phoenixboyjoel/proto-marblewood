# Marblewood: tracks for 300, water, rafts and power-ups

Written 2026-11-22, after the wide-course build. It extends `design.md`; where the two disagree,
this is newer. Measurements quoted here are in `spikes/RESULTS.md`.

**The line that still holds:** we take mechanics and structures from the genre. We do not take
any game's courses, layouts, names, art, UI or sounds. Section 1 marks which is which.

## 1. What the genre already does, and what we do with it

Researched 2026-11-22 from the Marbles on Stream wiki, store page and about 250 patch notes,
marblemanager.fun, the Tumble Marble, Chat Arena, Livecade and Cozy Marbles pages, and the
Jelle's Marble Runs episode list. "Take" means the idea, built our way.

**Joining and running a race**

| Mechanic | Seen in | Marblewood |
|---|---|---|
| One chat command joins | Everyone except Marble Racing Manager | Take. Already the rule |
| Join window that starts early when full | Livecade | Take |
| Sub-only or follower-only lobbies | Marbles on Stream | Take, as a streamer toggle |
| Filler bots when a lobby is small | Tumble Marble | Take. Small channels need a field |
| Pick a numbered or saved marble on joining | Marbles on Stream | Take: `!play 2` picks loadout 2 |
| Sweeper that ends the race after the first finisher | Marbles on Stream | Take the timer; ours ranks stragglers by progress, no wall |
| Hard cap on marbles | Marbles on Stream (1000) | Take: 300 designed, 500 ceiling until measured higher |
| Track vote in chat | Marbles on Stream | Take, weighted by channel points if the streamer allows |
| Local leaderboards with point presets and export | Marbles on Stream | Take. Streamers run their own leagues |
| Energy, slots, account linking before you can race | Marble Racing Manager | **Leave.** This is what people complain about |
| A race decided by a formula, not physics | Marble Racing Manager | **Leave** |

**Formats**

| Format | Seen in | Marblewood |
|---|---|---|
| Single race, multi-track cup with points | All | Sprint and Grand Prix, already planned |
| Half the field cut each round | Tumble Marble, Livecade | Knockout, already planned |
| Laps with a lift back to the top | Marbles on Stream, Marbula One | Take later; needs the lift piece |
| Team race | Tumble Marble, Marbles on Stream | Take, and it is what rafts are for |
| Last marble standing on a collapsing or tilting floor | Several | Later, as a mini-form |
| Drop for a score (plinko) | Tumble Marble, Marbles on Stream | Plinko Drop, already planned |
| Last one still circling a funnel wins | Jelle's | **Take. No chat racer has it.** The slowest wins |
| Heats, then a final, in one session | Jelle's | **Take. No chat racer has it.** How 600 viewers fit 300 places |
| Relay: a finisher releases the next teammate | Jelle's | **Take later. No chat racer has it** |
| Long jump, high jump, curling, bowls | Jelle's | Filler rounds between races; Long Jump is planned |
| Water race, underwater race, rafting, surfing, diving | Jelle's (physical) | Section 3 and 4. No chat racer has water as more than a tank |
| Betting points on a marble | Tumble Marble, Marble Racing Manager | **Leave.** Twitch forbids Bits on outcomes, and it is not the game |
| Raffle and giveaway draws | Tumble Marble, Marbles on Stream | Later, as a streamer tool, clearly not a race |

**Track pieces**

| Piece idea | Seen in | Marblewood |
|---|---|---|
| Funnels, narrowers, splits, loops, moguls, jumps, tubes, lifts | Marbles on Stream builder | Take as generic pieces, under the width and gap rules |
| Boost pads, cannons, fans, sticky and mud zones | Marbles on Stream, Tumble Marble | Take: these are our pickups and surface strips |
| Pins, hammers, pendulums, spinners, bumpers, trapdoors | All | Take; they need kinematic bodies (step B) |
| Switch that alternates, or that chat sets | GraviTrax, Marbles on Stream | Take: the vote-controlled fork |
| Tip tube and volcano: hold a batch, release together | GraviTrax | **Take.** A regroup beat that looks like a toy, not a rule |
| Magnetic cannon: an arrival fires a waiting marble | GraviTrax | Take as a piece: a relay in miniature |
| Zipline, catapult, trampoline, seesaw, flip-flop | GraviTrax, wooden runs | Take; all fit the playset look |
| Swirl bowl with a bevelled exit | Wooden runs | Take; it is the dry version of the water bowl |
| Breakable bricks, sliding shelves, wind tunnels | Tumble Marble | Later |
| Portals | Chat Arena | **Leave.** Breaks "gravity is legal" and the skip cap |
| Destructible stacks, lasers, turrets, black holes | Marbles on Stream | **Leave.** Not a wooden playset |

**Systems around the race**

| System | Seen in | Marblewood |
|---|---|---|
| Automatic race director camera | Marbles on Stream (2026) | Take; ours adds the per-viewer spotlight and ping |
| Seasons | Marbles on Stream (6 weeks) | Take later, per channel first |
| Cosmetic slots: skin, trail, spawn, finish and fall effects, pin, card | Marbles on Stream | Take the slots; ours are earned, with no rarity boxes |
| Skins that grow with use | Marbles on Stream | Take: a marble gains rings for races run on a channel |
| Channel-point redemptions that act in the race | Marbles on Stream, Tumble Marble | Take, already planned |
| Whole-field effects only the streamer can fire | Tumble Marble | Take: the Deck's event buttons |
| An effect bought between races queues for the next start | Livecade | Take |
| A non-racer's boost goes to last place | Livecade | **Take.** Spectators get a job and the back gets help |
| Viewers chip in to one pooled effect with a visible total | Crowd Control | **Take**, with channel points and chat, never money |
| Items picked by distance behind the leader, not rank | Kart racers | Take; section 5 uses distance |
| Cooldowns per effect, per user and global | Crowd Control | Take all three |
| Sports commentary, standings tables, replays, ceremonies | Jelle's | Take what a solo studio can: splits, photo finish, podium |
| Finished marbles fill stands and cheer | Jelle's (fans), Chat Arena | **Take.** Nobody leaves when their race ends |
| AI commentary | Marbles on Stream | Not now. `TODO(joel)`: it drew complaints there |

**Leave alone because they belong to someone:** the fire-wall sweeper and its name, any
named piece, mode or currency from Marbles on Stream, Marble Racing Manager's attribute set and
buffs, kart-style banana and shell items, Jelle's team names and event branding, GraviTrax product
names and tile shapes. The ideas above are generic; these expressions are not.

## 2. Tracks a full field can race on

### Rules, each one paid for by a failed run

| Rule | Why |
|---|---|
| Main flow never under six marbles wide (2.4 units) | One kit-width trough passes about one marble a second |
| No gap between a tenth of a marble and 1.7 marbles | A one-marble gap between a peg and a wall wedged six marbles for the whole race. Half a marble between a peg and a divider held four to seven a race until the stall timer freed them |
| Start from a heap, not a long grid | 28 rows finished in start order (0.96); a heap three deep gave 0.3 |
| One regroup gate around the middle | Leaders wait for the field; a 50 s spread becomes a pack again |
| A skip gains 1.5 times the ground covered | Otherwise every hop down a step counts |
| One skip gains at most a quarter of the course | A marble fell off the start onto the last straight and won in 12 s |
| Risky lines are low walls over a lower deck | Tunable: wall 0.08 high sends about 5% over |
| Loops and uphill stretches carry assist and no checkpoints | A pack loses its momentum to collisions |
| Tubes under 1.5 marbles wide, or over 3 | In between, two marbles wedge |
| Every course passes `npm run race` before anyone sees it | See the bounds below |

### What a course is made of

A race is three acts with a mixer between them. The wide course is the first one built this way.

| Beat | Job | Pieces |
|---|---|---|
| **Start** | Release everyone at once, already mixed | Heap pad, tipping hopper, drop chute |
| **Spread** | Let the fast get ahead | Wide ramps, banked sweepers, lanes with different lengths |
| **Mixer** | Shuffle the order | Peg fields, pegboard walls, whirl bowls, cascades of steps, bumper posts, spinners |
| **Risk** | Offer a gamble | Balcony over a lower deck, gap jumps, narrow fast lane beside a wide slow one |
| **Regroup** | Pull the field back together | Regroup gate, lift that carries a batch, tipping bucket |
| **Feature** | The thing the track is known for | Loop, corkscrew, helix, flume, funnel, big drop |
| **Finale** | Make the last ten seconds matter | A last mixer, a split with a short risky side, a wide run to the line |

### Acceptance bounds for a course (proposed; Joel sets the numbers)

Measured over five seeds at 300 marbles by `npm run race`. The wide course's current values are
in brackets.

| Measure | Bound | Now |
|---|---|---|
| Everyone finishes | 100% | 100% |
| First finisher | `TODO(joel)`: how long should a race feel? | 46 to 53 s |
| 90% home after the first | under 35 s | about 30 s |
| Resets | under 5% of the field | 2 to 4% |
| Marbles taking a skip | 3 to 15% | about 5% |
| Start order vs finish order | under 0.4 | 0.22 to 0.31 |
| Quarter-way order vs finish order | under 0.5 | 0.51 to 0.67 (misses; see below) |
| Of the first ten into the finale, how many finish top ten | `TODO(joel)`: proposed under 5 | 3.7 |
| Step time, 99th percentile | under 8.3 ms | 5.4 to 6.2 ms (re-measured in step B) |

Step A changed what the last rows mean. Measured piece by piece, the whole-field order is made
in the first 15% of a course and nothing after it changes it, so the quarter-way bound cannot be
met by adding pieces. What a late piece can do is keep the win open, which is the new row. The
other "Now" values predate the finale: the first finisher is now 59 to 63 s, 90% are home 28 s
after the first, resets are 1 to 4% and skips 4 to 7%. Detail in `spikes/RESULTS.md`, step A.

### What to build next for tracks

1. **Piece library.** Done 2026-11-22: `src/core/pieces.ts`, and the wide course is a list of
   pieces. The bowl came with water. The jump, the loop and the corkscrew were added
   2026-11-24, on a course of their own (`stunt`). The loop is an open floor seven marbles wide,
   not a tube: a tube that narrow would pass one marble a second.
2. **A second mixer late in the course.** Done, as a finale: a six-second gate and a peg field.
   It reopened the race for the win and did not move the quarter-way number. Pegs alone, and a
   second balcony, did nothing: both need a pack, and a late field is strung out.
3. **Moving pieces.** Done 2026-11-23: spinner, pendulum, paddle lift and tipping bucket, on a
   course of their own (`machines`). None of them mixes the whole field. The bucket is the one
   that moves the winner, and the lift is what lets a course climb. The see-saw is not built: it
   is a hinged body moved by the marbles, not a kinematic one.
4. **Two more courses** built from the library, each around a different feature. Done
   2026-11-23: `climb`, round the lift, and `river`, water with the bowl as its finale. Both pass
   on finishing, resets, skips and start order; climb's finale is weak and river sits on the
   spread bound.
5. **The dev editor** from the design doc. A first version, 2026-11-24: `edit.html` on the dev
   server. A course is now data (a list of pieces and their options), the built-in courses are
   written that way, and the editor adds, removes, reorders and tunes pieces, shows what the
   builder and the checks find as you type, races the course as it stands on the Stage, measures
   it over a few races against the bounds below, and saves it to `courses/NAME.json`, which
   `npm run race -- --course NAME` also measures. It is a list
   and a form beside a picture, not pieces dragged about in 3D: a course is a chain, each piece
   beginning where the last ended, so there is nowhere to drag one to. Detail in
   `spikes/RESULTS.md`.

## 3. Water

Water is a volume that pushes, floats and slows whatever is in it, plus a surface to look at. It
is not a fluid simulation.

| Part | What it does |
|---|---|
| **Flow** | A velocity along the channel's own path, with a profile across it (faster in the middle). Marbles are pushed towards it |
| **Buoyancy** | Lift in proportion to how much of the marble is under the surface. Glass sinks, wood floats: a marble's material decides which, in water modes only |
| **Drag** | Speed bleeds off in water, so a splash pool is a brake |
| **Surface** | A height by distance along the path, so water can be shallow on a slide and deep in a pool |
| **Look** | A scrolling surface shader, foam where the flow is fast, splashes on entry. `TODO: generate` foam and noise textures |

Water pieces, each named for what it does to the field:

| Piece | Motion | Why it is worth watching |
|---|---|---|
| **Flume** | A trough of running water; marbles ride the current downhill | Fast, smooth, and it carries a pack without jamming |
| **Speed slide** | Steep, straight, thin film of water | The fastest thing on any course |
| **Bowl** | Enter along the rim, orbit, drop through the middle | A mixer: who drops first is anyone's guess |
| **Funnel** | A cone on its side; marbles swing up each wall in turn | Big side-to-side arcs, visible from far away |
| **Half-pipe** | Up one wall, back down, out the side | A reversal: the pack briefly runs backwards |
| **Blaster** | Water jets push the field uphill | Uses the assist the prototype already has |
| **Lazy river** | Wide, slow, level loop with a current | A regroup stretch that is not a gate |
| **Rapids** | Rocks in a fast channel | A water peg field |
| **Waterfall** | A sheet of water over a drop to a pool | A legal skip, with a splash |
| **Splash pool** | Deep still water | A brake and a mixer before the next act |
| **Whirlpool** | A pool that drains through its centre to the track below | A slower, wetter bowl |
| **Wave** | A pulse of extra flow that runs down the channel | Crowd event: "Flood the flume" |

What water needs that the prototype lacks: force volumes in the simulation, a rule that pools
and bowls do not start the stall timer, and a surface renderer. What it must respect: the
width and gap rules, and the skip cap.

**First water spike:** one flume, one bowl and one splash pool on the wide course, 300 marbles,
through `npm run race`. Pass if the bounds in section 2 still hold and step time stays under budget.

Done 2026-11-23, and it passes, with 90% home exactly on the 35 s bound. The pool needed a
current over its lip and a sluice gate to be a regroup; the bowl needed a swirl that slows
towards the hole. The bowl is the first piece that shuffles a whole field, when the field
arrives together. Wood against glass decides races in a bowl. Detail in `spikes/RESULTS.md`,
step D.

## 4. Rafts and boats

Two different things, and they should not share an implementation.

| | **Raft** | **Boat** |
|---|---|---|
| What races | A raft carrying several marbles | One small boat per marble |
| How it is built | One rigid body with seats; the marbles in it are drawn riding and do not collide | The marble's own body, swapped for a hull shape while it is on water |
| What it is for | Team play: your raft's result is your result | Regatta: a fleet race where the crowd controls the wind |
| Field size | 300 marbles on 30 to 50 rafts | 100 to 300 boats |
| Risk | Rafts tipping; a wide body in a channel jams | Hulls are not spheres, so step time goes up |

- **Raft Rush** (team mode). Marbles are dealt onto rafts at the start. Rafts run a flume course
  with rapids and a waterfall. A raft that tips spills its crew, who swim (slow) to the next
  checkpoint and reboard. Crew can vote to lean left or right at forks.
- **Regatta** (mini-form). Boats on open water round a course of buoys. Wind is a force with a
  direction; chat votes swing it every 20 seconds. Sails are cosmetic slots.
- **Log ride** (piece, not a mode). A batch of marbles boards a log at a lift, rides a flume, and
  is thrown off at the splash. It is a regroup beat that looks like a ride.
- **Rubber-duck drift** (filler round). Everyone bobs down a lazy river; pure luck, thirty seconds.

**First raft spike:** 40 rafts of 6 on a straight flume with rapids. Measure step time and how
often a raft jams or tips. Rafts are the riskiest idea here; if they jam, they stay a log ride.

Done 2026-11-23. As first built they jammed: 14 to 18 of 40 got past the rocks. With hulls that
do not grip and no gap narrower than a raft is long, all 40 got home in 40 runs out of 40, and
fewer than one raft in a hundred went over. So rafts can be a mode. What is untested is
everything but a straight channel. Detail in `spikes/RESULTS.md`, step G.

## 5. Power-ups

Three kinds, and the difference matters with hundreds of players.

| Kind | Who triggers it | Who it affects | Example |
|---|---|---|---|
| **Card** | One viewer, armed before a marker | Mostly themselves | Boost, Hop |
| **Pickup** | Nobody: it sits on the track | Whoever rolls over it | Speed strip, bubble, sticky patch |
| **Event** | The crowd by vote, the streamer, or the hype meter | A stretch of track | Flood, fans, big marble |

### Rules that keep it fair and readable

- **Armed, not timed.** A card fires at the next marker on the track, because viewers are 2 to
  10 seconds behind.
- **Two cards a race, picked before the start.** Three hundred people spamming is noise.
- **Stronger at the back.** A card's effect scales with distance behind the leader, not rank: a
  Boost far off the pace is worth about twice one at the front. The comeback charge already in the
  design goes to the back half.
- **Spectators help the back.** A boost from someone who is not racing goes to whoever is last.
- **The crowd can pool.** Chat and channel points fill a visible meter towards one track event;
  if it does not fill before the stretch is passed, nothing is spent.
- **Three cooldowns:** per effect, per viewer, and one for the whole race so big effects are spaced.
- **Nothing targets a named player.** Effects hit an area or a position band ("the front ten"),
  never "that marble". No griefing, no dogpiles.
- **Everything is announced on the Stage first.** A signboard and a sound, then the effect.
- **One event at a time, with a cooldown.** The streamer's ruleset sets how often.
- **Nothing that affects the race is bought.** Unchanged from the design.

### Cards

| Card | Effect | Note |
|---|---|---|
| Boost | A shove along the track | Scales with position |
| Hop | A jump, for trying a balcony or a gap | The skip cap still applies |
| Bumper Shield | Others bounce off you for a few seconds | |
| Heavyweight | More mass: you plough through a pack | Slower on blasters |
| Featherweight | Less mass: quick off the line, easily knocked | Floats in water modes |
| Safety Net | Your next fall resets with no hover penalty | |
| Ghost | Pass through other marbles briefly | Later |
| Magnet | Drawn towards the marble ahead | Later |
| Grip Wax | Stick to banked curves and loops | Later |
| Life Ring | Water only: pop to the surface and ride the fastest flow | With water |
| Outboard | Rafts and boats only: a burst of thrust | With rafts |

### Pickups on the track

Speed strip, slow felt, trampoline pad, bubble (carries you over the next gap), paint splash
(recolours you for the race, cosmetic), magnet rail (holds you through a loop). Pickups are track
pieces, so a course designer places them and bots test them.

### Crowd events

Fork left or right, release the pendulum, flood the flume, fans on, trapdoor, big marble, low
gravity, tailwind for the back half, open the second lane, raise the regroup gate early, swing
the wind (Regatta), send a wave.

### Build order for power-ups

1. Markers on the track and an effect system in the simulation (boost, hop, mass, shield).
   Done 2026-11-23.
2. Position scaling, then bots: 300 marbles all playing both cards at random must still pass
   the course bounds, and the winner's share of card users must be near the field's share.
   Done 2026-11-23. It passes, with resets at the 5% limit because of the Shield. No card's
   holders finish more than 3 places from the middle. Boost and Hop gain places when played;
   Shield, the two weights and Safety Net do nothing for the marble that plays them. Detail in
   `spikes/RESULTS.md`, step C.
3. Pickups as pieces. Done 2026-11-23: speed strip, felt, trampoline, paint. The trampoline
   beside a balcony is the one that changes a race.
4. Events, with the signboard on the Stage. Done 2026-11-23: tailwind, low gravity, open the
   gate, flood, fans, called by a stand-in crowd. Both new courses pass their bounds with events
   firing. The streamer's buttons came with the Deck. Votes and the hype meter were built on
   2026-11-26, in the channel and not the simulation: `docs/spikes/RESULTS.md`.
5. Only then the room, the Watch page and the extension buttons that trigger them. From chat,
   done 2026-11-26: every racer holds a Boost and a Hop and plays them with `!boost` and `!hop`.
   The other four are not dealt. `docs/spikes/RESULTS.md`.

## 6. Order of work

Each step ends in something to run and a number to read.

| Step | What | Read |
|---|---|---|
| A | Piece library; rebuild the wide course from it; second mixer. **Done 2026-11-22**, except the loop, corkscrew, bowl and jump pieces | Race report unchanged or better |
| B | Kinematic pieces: spinner, pendulum, lift, tipping bucket. **Done 2026-11-23** | Race report on a course using them |
| C | Effect system and the first six cards, driven by bots. **Done 2026-11-23** | Fairness numbers above |
| D | Water volumes; flume, bowl, splash pool. **Done 2026-11-23** | Water spike |
| E | Two more courses, one of them water. **Done 2026-11-23**: `climb` and `river` | Race report each |
| F | Pickups and crowd events. **Done 2026-11-23**: four pickups, five events | Race report with events firing |
| G | Rafts spike, then Raft Rush or the log ride. **Done 2026-11-23**: rafts need not jam, and Raft Rush runs with 50 rafts of six | Raft spike |
| H | Regatta. **Done 2026-11-23**: 200 boats cost 2 ms a step | 200 boats, step time |
| I | Formats nobody has: heats into a final, funnel endurance, relay. **Done 2026-11-23**: all three run as rounds | Each as a playable round |
| J | Stands for finished marbles, split times, photo finish. **Done 2026-11-24**: all three are on the Stage, and the finish is now a line | On the Stage |

All ten steps are done. What is left needs something from outside: the OBS run and the Twitch
application from Phase 0 are still open, and they block putting any of this on a stream.

## 7. Not verified, and what is Joel's to decide

**Not verified**

- The wide course has run in Node and in the app's browser pane. It has not run in OBS.
- Nobody has watched a full race and judged it by eye. The shake (about 5,000 kicks a race) and
  the regroup gate work by the numbers; whether they look right is unjudged.
- Water, rafts, boats, pickups and events are designs. None of it is built or measured.
- Cards are measured in bots' hands only. A viewer who times one well is not measured, and that
  is where a card could prove too strong.
- The moving pieces have raced in Node and been seen in screenshots. Nobody has watched them at
  speed, and with 500 marbles the step time goes over budget (10 ms against 8.3).
- Rafts have run a course with bends, rapids and a waterfall, in numbers and three screenshots.
  The pool and the bowl are untried with rafts.
- The Regatta's step time is settled (2 ms for 200 boats). How it looks is not: nobody has
  watched a whole one.
- The stands, the split board and the photo have been seen as stills, never moving, and never
  in OBS. The frame rate with the photo up is not measured.
- The jump, loop and corkscrew have raced in Node and been seen in four stills. From where the
  camera sat, the loop's own floor hid the marbles inside it.
- The editor has been driven by script in the browser pane and by nobody's hand. Whether it is
  pleasant to build a course in is unjudged.
- Research gaps: what each of Tumble Marble's 14 power-ups does, Marbles on Stream's typical race
  length, whether it has portals or checkpoints in its builder, and most of Jelle's per-event
  rules (the fan wiki blocked reading). The water-ride list is general knowledge.
- The "take" and "leave" calls in section 1 are a judgement about what is generic, not legal advice.

**Joel's to decide**

- How long a race should feel. It sets every course's length.
- Whether the regroup gate is a standard beat or a per-track choice.
- Whether glass sinking and wood floating in water modes counts as a stat (it is free and chosen,
  but it does change the race). Measured in step D: no difference through a flume and a pool,
  59 places of 300 in glass's favour through a bowl. Either the bowl treats both alike, or the
  material is a stat and should be offered as one.
- Where a bowl belongs. Alone it is a shuffle; in a stream it only reorders the front. Before
  the line it would decide the race by itself.
- Whether rafts deal crews at random or let viewers pick a team. Built as random.
- What a heat should be worth. As built the final starts level: a marble's heat place says
  nothing about its final place.
- Whether funnel endurance is for the whole field or a few. With 300 it is a thirty-second
  filler decided by luck; the last-marble duel only happens with a handful.
- What makes a relay's later legs matter. As built the first leg decides most of it (0.82).
- How close a photo finish is. At a tenth of a second it happened in 2 races of 35; at a
  quarter, 8. And whether second and third get one too.
- What a marble is called on the split board and the photo. It is its number now.
- Where the splits are, and where the stands stand. Splits are at a quarter, half and three
  quarters; the stands are behind the end of the track and the camera goes to them only when
  the race is over.
- Whether the jump should be a gamble. As built the run-up guarantees the speed and nobody
  misses; a longer gap would change that.
- Whether a gate may stand in front of a loop. It closes the field up (90% home 23 s after the
  first, against 31 s) and costs falls and step time. The course is built without one.
- What to do about the Regatta's long tail. The last boat is over a minute behind the first.
  A catch-up, a time limit after the first boat home, or a shorter course would each fix it.
- How hard Raft Rush's catch-up current pulls. Without one, rafts finish in the order they
  started; at three quarters faster for the back it is a race, and a rubber band. It also tips
  more rafts.
- AI commentary: in or out.
- The acceptance bounds in section 2, and which of the two late measures counts: the whole
  field's order (needs a longer hold or a second start) or the race for the win (met now).
- How long the finale gate holds. Six seconds keeps the win open and costs the balcony skippers
  most of their lead; shorter gives the skip back.
- What to do with the four cards that do nothing in a bot's hands. Shield is the one that hurts
  the race (it pushes neighbours off the course). Safety Net is used by about one holder in 200.
  The weights may only matter once there is water. Hop works, but as a second Boost.
- Which events to keep. Tailwind does the most good: it closes the field and is the only thing
  that has put the quarter-way number under its bound. Open the gate does almost nothing once
  it is made safe. The words on the signboard are yours to write.
- Whether spinners earn their place. As built they slow the start and mix almost nothing; a peg
  field in the same spot mixes more. They may still be worth it for how they look.
