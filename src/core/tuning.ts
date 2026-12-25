/**
 * Every number the spikes turn. Units are Kenney Marble Kit units: one tile is 1.0, a marble is
 * 0.4 across. Restitution values start from the studio's marble-sim spec
 * (vault/10-Projects/_legacy-Projects/SimulatedCreations/SimulatedCreations - Physics Spec.md).
 */
export const TUNING = {
  simHz: 60,
  /** Physics steps per sim tick. 2 means Rapier runs at 120 Hz. */
  substeps: 2,
  solverIterations: 4,
  gravity: -9.81,
  /**
   * How many times that gravity the Stage shows a race at. Nothing in the simulation is changed
   * for it: with every speed and every wait kept in step, a heavier gravity is the same race
   * played faster, so the Stage plays the simulation the square root of this many times as fast
   * (1.41 for 2), and counts its clock in real seconds. The tools race in the simulation's own
   * seconds, which are that much longer than a second on the Stage.
   * At 1 a marble falls its own width in 0.29 s, five times as long as a real one its size, and
   * half the picture in over a second: the studio's own marble spec calls a fall that slow
   * floaty and wants half the picture in 0.55 to 0.75 s. That needs 2.2 to 4 here. Two is as
   * far as 300 marbles keep up with in a browser on Joel's machine: docs/spikes/RESULTS.md.
   */
  stageGravity: 2,
  marbleRadius: 0.2,
  marbleDensity: 2.5,
  marbleRestitution: 0.42,
  marbleFriction: 0.35,
  /**
   * Marble-on-track bounce. The track uses the Min combine rule, so this is the value that
   * applies; marble-on-marble keeps marbleRestitution. Higher values make marbles rattle
   * between the sides of a trough at speed (measured in tools/bench.ts).
   */
  trackRestitution: 0.1,
  trackFriction: 0.6,
  /** A regroup gate lifts when this share of the field has reached it, or after this long. */
  gateShare: 0.6,
  gateMaxWait: 14,
  /** The hold before a finale is short: long enough to bunch the leaders, not the field. */
  finaleGateMaxWait: 6,
  /** Banking of wide curves, radians. Eased in and out over curveBankEase; tighter turns stay flat. */
  curveBank: 0.2,
  curveBankEase: 2,
  curveBankMinRadius: 3,
  /** Track piece dimensions (src/core/pieces.ts). Walls, and the taller wall outside a fast curve. */
  wallHeight: 0.6,
  outsideWallHeight: 1.1,
  pegRadius: 0.12,
  pegHalfHeight: 0.35,
  /** The low ridges that split a floor into lanes. */
  dividerHeight: 0.45,
  dividerHalfWidth: 0.07,
  /**
   * Course rules: the least width of the main flow, and the band of gap widths that wedges, in
   * marbles. Under a tenth of a marble a gap is shut. The band began at half a marble, as too
   * narrow to enter; but a peg that far from a divider pushes a marble coming down the divider
   * into the gap, and it sits there. Measured in docs/spikes/RESULTS.md.
   */
  minWidthMarbles: 6,
  wedgeGapMarbles: [0.1, 1.7],
  /**
   * Moving pieces (src/core/pieces.ts). They are kinematic: they push marbles and nothing pushes
   * them back, so none of them may close a marble against the track.
   */
  moverFriction: 0.4,
  moverRestitution: 0.2,
  /** How far a moving piece keeps off the floor. */
  moverClearance: 0.04,
  /** A piece that travels further than this in one physics step is being put back, not moved. */
  moverJump: 1,
  /** Spinner: a cross turning flat on the floor. Arm length, bar section, seconds per turn. */
  spinnerArm: 0.6,
  spinnerHalfHeight: 0.2,
  spinnerHalfWidth: 0.06,
  spinnerPeriod: 2.4,
  /** Pendulum: a ball swinging across the track. Pivot height, ball radius, degrees each way, seconds per swing. */
  pendulumHeight: 3.2,
  pendulumBob: 0.3,
  pendulumSwing: 35,
  pendulumPeriod: 4,
  /** Lift: paddles that push the field up a ramp. Gap between paddles, their speed, the wall beside them. */
  liftSpacing: 1.6,
  liftSpeed: 2.5,
  liftWall: 1.2,
  paddleHalfHeight: 0.25,
  paddleHalfThickness: 0.05,
  /** How far a paddle or a bucket stops short of each wall. Less than half a marble. */
  paddleSideGap: 0.08,
  /**
   * Tipping bucket: a tray that holds a batch against its lip, then tips to let it go. Length,
   * lip height, degrees nose-up while it fills and nose-down when tipped, then the seconds it
   * takes to tip, stays down, and comes back.
   */
  bucketLength: 2.4,
  bucketLip: 0.4,
  bucketRest: 4,
  bucketSink: 12,
  bucketTiming: [0.35, 1.2, 0.6],
  /** A bucket tips this long after its first marble even if it is not full. */
  bucketMaxWait: 2.5,
  /**
   * Cards (src/core/cards.ts). A card is worth more further back: at this share of the course
   * behind the leader, or more, it is worth twice what it is at the front.
   */
  cardBackShare: 0.25,
  /** Boost: speed added along the track. */
  boostSpeed: 3,
  /** Hop: speed added out of the floor, and along the track. */
  hopUp: 4,
  hopForward: 1,
  /** Shield: seconds it lasts, and the speed a marble touching it is sent away at. */
  shieldSeconds: 4,
  shieldKick: 1.5,
  /** Heavyweight and Featherweight: seconds they last, and how many times a marble's mass. */
  cardMassSeconds: 6,
  heavyMass: 3,
  featherMass: 0.4,
  /** How long a Boost or a Hop shows on the Stage. */
  cardFlashSeconds: 0.6,
  /**
   * Water (src/core/water.ts). Drag is how fast a marble under water takes up the water's own
   * speed, per second. The current by a wall is slower than mid-channel by waterEdgeSlow.
   */
  waterDrag: 3,
  waterEdgeSlow: 0.4,
  /** Lift on a marble fully under water, as a share of its weight. Under 1 sinks, over 1 floats. */
  buoyancyGlass: 0.4,
  buoyancyWood: 1.5,
  /** Flume: a thin fast film. Depth and speed of the water. */
  flumeDepth: 0.22,
  flumeFlow: 6,
  /**
   * Slide: a dished channel of running water. How far its edges stand above its middle, the
   * depth of water in the middle and its speed. The floor of a course with a slide in it is laid
   * in this many strips across, so it can curve.
   */
  slideDish: 0.5,
  slideDepth: 0.3,
  slideFlow: 6,
  dishSegments: 8,
  /** A floor goes from flat to dished, and back, over this much track. */
  dishEase: 2,
  /**
   * The Stage plays the race out from the ticks it has, one tick in a tick's time. It starts
   * `behind` the newest, in ticks, and after a stall is never more than `most` behind. A tick is
   * 11.8 ms at the Stage's pace and a browser's timer, where it is not being kept fine (a window
   * behind another, a laptop on its battery), comes round every 15.6: the ticks then arrive in
   * ones and twos, and with 300 marbles up to a quarter of a second late. A viewer is seconds
   * behind already.
   */
  play: { behind: 3, most: 6 },
  /** The Stage's camera holds on the whole course for this long as a race begins, then takes this long to come down to the leaders. */
  cameraOpenSeconds: 2.5,
  cameraDescendSeconds: 3,
  /**
   * The showpieces' own shots (src/render/shots.ts). The cut to one is made `lead` units before
   * the first of the leaders reaches the piece, and the cut back `tail` units after the last of
   * them leaves it, but never before the shot has been held `seconds`, nor after `longest`
   * unless it is of a gate. A shut gate's shot is held `gateSeconds` and then given back to the
   * race camera until the bar lifts, when it goes up again for the release. It is held on, too, if the next showpiece is under `rest`
   * seconds off at the leaders' pace: a second of the race camera between two shots is a flicker.
   * A loop or a corkscrew that will not fit a ball of `most`
   * gets no shot; in the picture it would be all piece and its marbles specks. Either is seen
   * from `fit` times as far off as just holds it, `orbitRise` degrees above level, and swung
   * `loopSwing` or `corkscrewSwing` degrees from dead ahead towards the side it leaves by. A jump
   * and a gate are seen from `frontAhead` down the track and `frontUp` above, swung `frontSwing`
   * degrees to a side if the course is in the way. A gate's shot looks `gateBack` behind the bar
   * and is held until the leaders are `gateOn` past it. It looked three behind, at who was
   * waiting: they stood a third of the way down the picture, and all that came after the bar was
   * at its foot, under the meter. Now it looks at the bar.
   * The angles were found by trying each from six places with a field going through:
   * docs/spikes/RESULTS.md.
   * A shot looks before it goes up and while it is up (`direct` in stage.ts). A marble is shown
   * when it is in the picture, no nearer its edge than `inside` of the way out from the middle,
   * with nothing of the course in front of it, and no lower than `foot` below the middle: the
   * vote and the meter stand along the foot, and a shot counted a marble under them as shown.
   * A shot is showing the race when it shows one of
   * those it is watching, or `few` of the rest of the field, for which it asks about no more
   * than `ask` of them. How often it looks, how long it may show nothing, and how long before it
   * moves again are `cameraSides`'.
   * In a field of `few` or fewer a shot that shows nothing may come down after `fewHold`
   * seconds, not three: one marble is over a jump in two, and the shot stood on an empty jump.
   * The pan under a bowl is seen from in front like a gate, with what stands within `panNear` of
   * the camera left out of the picture: the bowl's supports stand in a ring round it.
   */
  shots: { lead: 5, tail: 3, seconds: 4, rest: 2.5, longest: 12, gateSeconds: 8, most: 14, fit: 1.05, orbitRise: 15, loopSwing: 55, corkscrewSwing: 30, frontAhead: 11.5, frontUp: 6.5, frontSwing: 35, gateBack: 0, gateOn: 10, inside: 0.9, foot: 0.6, few: 3, ask: 24, panNear: 7, fewHold: 1.6 },
  /** Splash pool: depth at the deepest, and the slow current that keeps it draining. */
  poolDepth: 0.6,
  poolFlow: 2.5,
  /**
   * Bowl: a wet cone the field enters along the rim, circles, and leaves through a hole in the
   * middle. Radius of the line it enters on, radius of the hole, rise per unit outwards, turns
   * of the way through it, height of its outer wall, its film of water, and the swirl's speed at
   * the rim and at the hole.
   */
  bowlRadius: 4.5,
  bowlHole: 1.3,
  bowlSlope: 0.3,
  bowlTurns: 1.25,
  bowlWall: 1,
  bowlDepth: 0.15,
  bowlFlow: [3, 1.2],
  /** The track's half-width where it meets the bowl, and of the pan that catches what falls through. */
  bowlEntryHalf: 1.2,
  bowlPanHalf: 3,
  /**
   * Pickups: patches on the floor that act on whatever rolls over them. Speed strip: the speed it
   * brings a marble up to, and how hard. Felt: the share of speed it takes off each second, and
   * the speed below which it leaves a marble alone. Trampoline: the speed it throws a marble up at.
   */
  stripSpeed: 7,
  stripAcceleration: 20,
  feltDrag: 2.5,
  feltFloor: 1.2,
  trampolineUp: 3,
  /**
   * Crowd events (src/core/events.ts). Seconds on the signboard before one starts, and seconds
   * after one ends before the next may be called.
   */
  eventAnnounceSeconds: 3,
  eventCooldownSeconds: 8,
  /**
   * After the channel has an event called, how long it takes the Stage's word on what can be
   * called to be out of date. A Stage reports once a second and hears the call a moment after it
   * is made. On the live room, with none of this, a full hype meter called its event on a report
   * made before the Stage had heard a vote's winner called: the meter's event was refused, and
   * the meter was spent.
   */
  eventHeardSeconds: 3,
  /** Tailwind: the back half of the field is brought up to this speed, this hard, for this long. */
  tailwindSpeed: 6,
  tailwindAcceleration: 12,
  tailwindSeconds: 6,
  /**
   * A steady push for the back of the field. Off (0) unless a race asks for it with `catchUp` in
   * its options: it is being tried, and every recorded result was raced without it. The strength
   * is speed added along the track each second to a marble catchUpShare of the course or more
   * behind the leader, and in proportion to one nearer. Nothing to the leader, to a marble held
   * at a gate or in a bowl, or to one already going catchUpTop.
   */
  catchUp: 0,
  catchUpShare: 0.25,
  catchUpTop: 12,
  /** Low gravity: this share of gravity, for this long. At 0.45, 17 marbles a race bounced off the course. */
  lowGravity: 0.65,
  lowGravitySeconds: 6,
  /** Flood: every current runs this many times as fast, for this long. At 2, a fast slide threw 16 a race off. */
  floodFlow: 1.4,
  floodSeconds: 8,
  /** Fans: speed added across the track each second, where a course has fans, for this long. At 5, 16 a race went over the wall. */
  fanPush: 2.5,
  fanSeconds: 6,
  /**
   * Rafts (src/core/rafts.ts). Half-size of the hull across, up and along, and its density. The
   * water lifts each corner of the hull by raftLift for every unit it is under, up to
   * raftDraftLimit; raftDraft is how deep it rides at rest. raftDrag is how hard each corner is
   * pulled to the water's speed.
   */
  raftHalf: [0.5, 0.08, 0.8],
  raftDensity: 4,
  raftLift: 31,
  raftDraft: 0.08,
  raftDraftLimit: 0.3,
  raftDrag: 1.5,
  raftAngularDamping: 1.5,
  /**
   * How much a hull grips hulls, walls and rocks. This is what decides whether rafts jam: at 0.3
   * forty of them got 11 to 16 past a row of rocks, at 0.05 all forty in twenty runs of twenty.
   */
  raftFriction: 0.05,
  /** How many times harder the water resists a hull going sideways than ahead. It keeps a raft pointing downstream. */
  raftKeel: 4,
  /** The radius of a round hull, tried in the spike and no better than a box. */
  raftRound: 0.65,
  /** The spike's channel: depth and speed of its water, and the radius of a rock. */
  raftWater: 0.5,
  raftFlow: 3.5,
  raftRock: 0.25,
  /** A raft that makes no headway for this long has stalled. */
  raftJamSeconds: 5,
  /**
   * Raft Rush. How many marbles ride a raft, how far apart a raft course's checkpoints are, how
   * fast a spilled crew swims to the next one, the least a spill costs, and how long a raft may
   * stall before its crew carries it to the next checkpoint.
   */
  raftCrew: 6,
  raftCheckpoint: 8,
  raftSwimSpeed: 1.5,
  raftSpillSeconds: 3,
  raftPortageSeconds: 8,
  /**
   * The current runs faster for a raft the further it is behind the leader: by this share more at
   * a quarter of the course behind, or further. Without it rafts finish in the order of their
   * starting rows.
   */
  raftCatchUp: 0.75,
  /**
   * An island in a course's floor (`island` in pieces.ts): `height` over the floor, its sides
   * leaning in to `shoulder` of its width at the top, and full height where it is `1/rise` of its
   * widest. Its half-width along it is the sine of how far along, to the power `round`: under 1 it
   * is blunt, over it pointed.
   */
  island: { height: 1.3, shoulder: 0.8, rise: 8, round: 0.6 },
  /**
   * How an island is drawn (`src/render/islands.ts`): `earth` banks and a `grass` top, raised
   * `dome` in its middle over `crown` of its width, in rings every `step` along it; on one `treeFrom`
   * half-width or more, a tree of `tree` times its half-width. Drawn as the course's wood, an
   * island read as a board lying in the water.
   */
  islandLook: { earth: 0x8a6a48, grass: 0x6f9a4a, dome: 0.12, crown: 0.45, step: 0.5, treeFrom: 1.2, tree: 0.9 },
  /**
   * The boat track (`boatTrackCourse` in rafts.ts): the river's usual `half` width, narrowed to
   * `pinch` before the rapids and widened to `pool` below the drop; its current, `flow`, a
   * second; its `bank`, the walls' height; and the half-width across which the water lifts a
   * boat, its `stance`, wider than the hull (rafts.ts). Past the line, a `harbour` that long,
   * whose current is `harbourFlow`, for the boats home to float on into. Its sails are drawn
   * filled by a breeze `breeze` radians off its stern (stage.ts), and move nothing.
   */
  boatTrack: {
    half: 3.2,
    pinch: 2.2,
    pool: 4.6,
    /**
     * The first bend forks round an island (Joel, 2026-12-24: "it feels TOO linear, there's a
     * middle ground"): the floor `half` wide there, and the island `across` towards the inside,
     * `half` wide at its widest and `inset` in from each end. The inside arm is the shorter way
     * and the narrower, so its water is slower (`islands.narrow`).
     */
    fork: { half: 4.4, island: { across: 1.1, half: 0.85, inset: 4 } },
    /**
     * Below the drop the river opens into wide water `half` wide over `run`, with islands standing
     * in it, each `at` units in and `length` long (`braid` in pieces.ts). The field spreads round
     * them, each boat by where the current and the others put it.
     */
    /** The run from the wide water back to the river's own width before the kraken's bend, narrowing all the way. */
    narrows: { run: 8, drop: 0.3, ease: 8 },
    wide: {
      run: 36,
      drop: 1.4,
      half: 7,
      ease: 6,
      islands: [
        { at: 10, length: 8, across: -0.2, half: 1.3 },
        { at: 20, length: 8, across: 0.3, half: 1.4 },
        { at: 30, length: 4, across: -0.3, half: 0.9 },
      ],
    },
    flow: 3.5,
    bank: 1.1,
    stance: 0.5,
    harbour: 12,
    harbourFlow: 0.6,
    /**
     * The run to the line, doubled back beside itself (a `balcony` in pieces.ts, `over` the
     * river's banks): two decks `run` long, each losing `drop`, joined by a turn of `radius`
     * losing `turnDrop`. The upper deck's bank beside the lower is `wall` high between `open`
     * along it (the water stands `raftWater` deep), and the lower's reaches up to it, so a
     * boat thrown over the low bank lands on the lower deck, further on.
     */
    balcony: { run: 14, drop: 1, degrees: 180, radius: 3.5, turnDrop: 0.8, wall: 0.75, open: [2, 12] as [number, number], turnWall: 1.6 },
    breeze: 0.5,
    /**
     * How hard the water drags a boat towards its own speed, as a share of `raftDrag`. At the
     * raft's own, a boat was a cork at the current's speed: whoever led early led to the line,
     * the same starting place winning eleven races in twelve. At a quarter, a drop and a bend
     * carry a boat on and a knock costs it: twelve races were won from nine starting places.
     */
    drag: 0.25,
    /**
     * Where the fastest water runs: out towards a bend's outside, `share` of the half-width at
     * most, reached in a bend of `radius` or tighter, its sharpness read over `window` units
     * either side. Down the middle, the middle of the front row led from start to line.
     */
    thalweg: { share: 0.6, radius: 10, window: 4 },
    /**
     * The water round an island (`parted` in rafts.ts): beside one it runs down the middle of the
     * arm a boat is in, and the narrower arm runs at its share of the wider's width to the power
     * `narrow`; within `nose` upstream of one, and `reach` either side of it, the water parts
     * sideways at up to `part` of the river's speed, most at the nose.
     */
    islands: { narrow: 0.9, nose: 3, reach: 1, part: 0.5 },
    /**
     * The current wanders from side to side (`parted` in rafts.ts): at up to `share` of its speed,
     * in two waves `waves` units long, drifting down the river at `drift` a second, each from a
     * place along it this race's seed picks. Steady, the river erased where each boat started: in
     * twenty races the same boats went the same side of every island.
     */
    wander: { share: 0.15, waves: [17, 29] as [number, number], drift: 1.2 },
    /**
     * The wide water's water (`parted` in rafts.ts): where the river widens it fans out, `fan` of
     * the way to each line of it keeping its share of the width, and where it is wide it boils,
     * pushing sideways at up to `share` of the river's speed, in `waves` each [length, period
     * in seconds, across] (a wave runs down the river at length / period a second, slower than
     * the boats, so each passes through it, and leans across it), each from a place this race's seed picks, as much as the
     * river is wider than its own width; from the pool to the kraken's bend only. Through a
     * straight current nothing parted a queue and the field went down one side in a line. In 20
     * races of 12: the field's spread across the river before the wide islands 2.7 to 3.5, from
     * 1.8 to 2.4; lead changes 6.6 a race, from 5.4. The fan in full put a fifth of the field
     * within a unit of a bank; boils at 0.8 did no better than 0.5.
     */
    boils: { fan: 0.5, share: 0.5, waves: [[6, 2.5, 9], [9, 4, -13]] as readonly (readonly [number, number, number])[] },
    /**
     * How hard a boat's rocking and turning die away (`spinDamping` in rafts.ts), where a raft's
     * is `raftAngularDamping`, 1.5. At 1.5 a boat's tilt changed at 60 degrees a second or more a
     * twentieth of the time and it read as choppy; at 8, 27, and it turned a third less sharply.
     */
    spin: 8,
    /**
     * A boat that leaves the water (`putBack` in rafts.ts): out of it for `flight` seconds or more
     * is a flight; out of it for `dry` seconds, fallen off the course, or over, it is put back
     * where it was last afloat and upright and held there `seconds`. It is out of the water when
     * its middle is more than `clear` over where the water would float it. One that comes down
     * more than `ahead` further along the course than it left it (a geyser's throw onto the lower
     * deck gains about 25) has fallen onto another part of it, and is put back too.
     */
    back: { flight: 0.3, dry: 3, seconds: 1.5, clear: 0.3, ahead: 40 },
    /**
     * The whirlpool in the pool (`riverWhirl`, `turnWhirl` in rafts.ts): `at` units into the pool,
     * forming as the leader comes within `ahead` of it. In its `reach` the river's current gives
     * way to it and it draws a boat in at `draw`; within its `radius` a boat goes round at `spin`,
     * held to it by `grip`, until it holds `share` of those racing or `most` seconds have gone by
     * since the first, and then lets them all go together, thrown on downstream at `throw`.
     */
    whirl: { at: 8, ahead: 12, reach: 4.6, radius: 1.8, draw: 4, spin: 2.6, grip: 6, share: 0.75, most: 12, throw: 3 },
    /**
     * The geyser on the balcony's upper deck (`riverGeyser`, `erupt` in rafts.ts): `at` units
     * along it, `across` from its middle towards the low bank, of `radius`. It warns and erupts
     * as a sea geyser does (`geyser`), once every `every` seconds whoever is over it. Erupting, it is a column of water `high` over the
     * river at its tallest, rising at `speed` up its middle and nothing at its edge, and spreading
     * out at `spread` of that at its edge; it drags whatever part of a hull is in it towards that
     * at `grip` a second. It stands near the deck's edge over the lower deck (Joel, 2026-12-24:
     * "Move the geyser"): at 1.2 across, in 20 races of 12 with the cannons at 40%, it put 3 boats
     * onto the lower deck and 2 won; at 2.4, 9 and 5, the winners thrown from 11th, 10th, 11th,
     * 7th and 8th. All 240 home both ways. **It erupts every 8 seconds** (Joel, 2026-12-25: "Erupt
     * less often"): with the kraken by its arms the field came to it in a tighter pack, and at 5 a
     * boat it threw onto the lower deck won 11 races of 20. In 60 races of 12: every 7, 19 races
     * won so (4 it caught nobody); every 8, 15 (6); every 9, 12 (11). All 720 home each way.
     */
    geyser: { at: 9, across: 2.4, radius: 1.8, high: 4, speed: 9, spread: 0.45, grip: 10, every: 8 },
    /**
     * The geyser's shot on the river (`direct` in stage.ts): `back` behind it along the upper deck,
     * `aside` across towards and past the lower deck, `up` over the water, first looking `ahead` of
     * it, `look` up and `toward` the lower deck, so that both decks are in the picture. Up when the race says a boat is in the column, it turns after the boats it
     * threw at `follow` (the one thrown furthest from the column, going along with it by
     * `carry` of how far it has gone), each until `after` seconds after it lands or `most` after it was thrown,
     * and is never up longer than `longest`, nor again within `gap` of coming down. Stood at 9 across
     * it was over the lower deck, and a boat landing there came down under the picture; held for the geyser, not its boats, it stood on an
     * empty geyser while the winner crossed the line. Not up, and taken down, once the first boat
     * is within `clear` of the line: on its own clock it threw the back of the field as the winner
     * came to the line, and the shot stood on them while the winner crossed it (Joel, 2026-12-24:
     * "Stay on the winner"). Up only for a boat among the first `leaders` racing, and goes after
     * only those: thrown at the back of the field, it stood on the last boats while the leaders
     * were elsewhere, and, up for a leader, it turned after a boat at the back thrown later.
     */
    geyserShot: { back: 3, aside: 14, up: 8, ahead: 2, look: 1, toward: 3.5, follow: 5, carry: 0.7, after: 0.8, most: 2.6, longest: 6, gap: 2, clear: 16, leaders: 4 },
    /**
     * The cannons on the high bank of the run from the kraken's bend to the geyser (`riverBattery`,
     * `fire` in rafts.ts): guns `at` those shares of the stretch from `before` short of the run to
     * `clear` short of the geyser's column, `off` beyond the bank and `lift` over the floor. While
     * a boat is on that stretch they fire, a shot every `every` seconds at the thickest knot of the
     * boats on it, where they will be after the sea's `cannonFlight`. A shot is a ball of `ball`
     * times a boat's mass on its arc; where it lands, the water is thrown up `up` and out `out`
     * (units a second, at its middle, falling away to none at `radius`) for `seconds`, and drags whatever part of
     * a hull is in it towards that speed at `grip`, as the geyser's column does. A ball that lands
     * on a boat gives it its own momentum, where it hits. A gun is drawn `size` times life: the
     * sea's `cannonSize` is for its high view, and from the river's low camera a gun that big
     * filled a third of the picture as it went by. `ball`, `up` and `out` are 40% of what they
     * were first (0.6, 9, 6), Joel's choice (2026-12-24): at full strength nearly every boat was
     * hit and the first half of a race barely mattered to who won.
     */
    cannons: { at: [0.3, 0.75], before: 4, clear: 1, off: 1.6, lift: 0.9, every: 1.2, size: 1, ball: 0.24, radius: 2.2, up: 3.6, out: 2.4, seconds: 0.35, grip: 10 },
    /**
     * The kraken in the second long bend (`riverKraken`, `seize` in rafts.ts), by its arms alone:
     * `at` of the way round it. It is announced as the first boat comes within `ahead`; an arm
     * rises standing on the bank over `rise` seconds and falls across the river in `fall`, its tip
     * `tipGap` short of the far bank, and lies there, a bar at the water's surface. The boats within
     * `back` upstream of it are held. It lies `hold` seconds after it holds `share` of those racing,
     * or `most` seconds after the first came to it, then lifts back up standing in `lift` and sinks
     * in `sink`. Every `slap.every` seconds from `slap.after` after the first came to it, a shorter
     * arm, `slap.reach` of the river's width, rises from each bank in turn and comes down on the
     * middle of those held, never nearer the bar than `slap.clear`: up in `up`, down in `fall`,
     * lying `lie`, back up in `lift`, under in `sink`. Each arm is three capsules of radius `girth`
     * from base to tip, as thick as it is drawn, lying `above` over the water: a hull floats from a
     * little under the surface to 0.12 over it, so the tip still stops one, and a boat the thickest
     * part drives under is 0.2 high over a bed 0.5 down and clears it. Its arms are drawn across
     * `span`, the river's width there (the sea's are `krakenSpan`), and `draw` as thick as a sea
     * kraken's tentacle is drawn.
     */
    kraken: { at: 0.45, ahead: 14, rise: 1.2, fall: 0.6, tipGap: 0.1, back: 5, share: 0.75, hold: 3, most: 12, lift: 1, sink: 1.5, span: 6.4, girth: [0.4, 0.29, 0.14], above: 0.15, draw: 2.6, slap: { reach: 0.6, every: 1.6, after: 0.8, clear: 1.4, up: 0.5, fall: 0.35, lie: 0.4, lift: 0.6, sink: 0.5 } },
  },
  /**
   * Floating boats (`float` in regatta.ts, docs/plan-physics-boats.md): each boat is a body free to
   * heave, pitch and roll, held up by the water at `points` under its hull. A point carries a
   * quarter of the boat's weight when it is `hy` under the surface (half the hull's depth) and
   * more as it goes deeper, up to `deepest` times that; its vertical speed is damped by `heave`
   * (a share of critical damping). The weight sits `ballast` under the hull's middle. The sail
   * pushes at `sail` over the middle and the keel holds at `keel` under it, so a boat heels as it
   * drives. The helm turns the boat by turning its spin towards what it asks at `rudder` a second,
   * never by more than `rudderMost` radians a second each second. `roll` and `pitch` damp the
   * boat's rocking a second. Mass is 1: every force here is per unit of mass.
   */
  float: {
    points: [
      [0.17, 0.4],
      [-0.17, 0.4],
      [0.17, -0.4],
      [-0.17, -0.4],
    ] as [number, number][],
    deepest: 3,
    heave: 0.5,
    ballast: 0.08,
    sail: 0.3,
    keel: 0.12,
    /** Half the height of the hull's sides as they collide: taller than the hull that floats (`boatHalf`). */
    sides: 0.35,
    /** The radius the hull's edges are rounded to as it collides, within its size. */
    round: 0.2,
    /** The share of a whirlpool's water its boats can cover: the rings widen past the pool when there are more. */
    packing: 0.5,
    rudder: 30,
    rudderMost: 120,
    roll: 1.5,
    pitch: 1.5,
    /** The keel's righting, beyond what the ballast gives: radians a second each second at a boat on its side. */
    right: 30,
    /** How hard the weather lays a boat over (a capsize, a lightning strike): as `right`. */
    heel: 60,
    /** While it is laid over, its rocking is damped this many times as hard, so it lies where it is put. */
    heelDamp: 4,
    /** How sharply the lay-over closes on its angle: full strength this far short of it, in the cosine of the lean. */
    heelGain: 8,
    /** A shove from the weather (a cannon, a creature) is put on the hull this far over its centre of mass, so it rocks. */
    shoveAt: 0.05,
    /** A boat upside down this many seconds is righted where it is (`ride.righted`). */
    overSeconds: 2,
    /** A boat more than this far under the still water is lifted back to it: a fault, counted. */
    sunk: 1.5,
    /** A boat leaning further than this from upright, in degrees, has flipped, for the report. */
    flipAt: 90,
  },
  /**
   * Regatta (src/core/regatta.ts). The lake: half its width, its length, the depth of its water.
   * A boat: half-size of the hull across, up and along; its speed with the wind across it, how
   * fast it gathers and loses way, how hard the keel stops it sliding sideways, how fast it
   * turns, and how much one boat's sail may differ from another's in a race.
   */
  lakeHalf: 30,
  lakeLength: 92,
  lakeDepth: 0.5,
  boatHalf: [0.22, 0.1, 0.5],
  boatSpeed: 5,
  boatAccel: 6,
  boatKeel: 6,
  boatTurn: 2.2,
  boatLuck: 0.04,
  /** How far off running before the wind a boat can still point, in degrees. Past this the sail does not pull. */
  boatNoGo: 135,
  /** A toy pushed by the wind (`sailing: 'push'`): its speed straight into the wind, as a share of its speed before it. */
  pushUpwind: 0.45,
  /** A buoy's radius, how near a boat must pass to have rounded it, and the room each boat has on the start line. */
  boatBuoy: 0.5,
  /**
   * Where a boat goes once it is home: rows of berths past the finish, across the lake, the first
   * home in the middle of the front row. Left where it crossed, every boat home stood on the line
   * and those behind sailed through them in a heap at the buoy. `from` past the line, `across`
   * between berths, `back` between rows, `margin` from the walls, and the `seconds` the glide takes.
   */
  boatBerth: { from: 3, across: 1.3, back: 1.8, margin: 1.5, seconds: 3 },
  /** Where the Stage's camera stands once every boat is home: `back` from the first three's berths over the course, `up` over them, looking `beyond` them. */
  berthView: { back: 6, up: 7, beyond: 2.5 },
  boatReach: 3,
  /** How much wider than `boatReach` a crowded buoy is rounded: this times the square root of the boats round it (`reach` in regatta.ts). */
  boatReachCrowd: 0.5,
  boatSpacing: 1.3,
  /** A boat slower than this for this long has stopped; it bears away for this long to get going. */
  boatStalled: 0.8,
  boatStallSeconds: 1.5,
  boatAwaySeconds: 2.5,
  /** A boat beating goes about when a rock or island is nearer than this ahead and the other side has more room. */
  boatTackRoom: 2.5,
  /**
   * A bump (`spin` in regatta.ts): how bouncy a hull is; how long, in seconds, the spin a bump
   * gives a boat takes to die to a third; and the share of the spin the physics gave it that is
   * kept, never more than `boatKnockMost` radians a second, and only from a hit that changed the
   * boat's velocity by `boatKnockFrom` or more in its step. Before 2026-12-18 a hull was 0.3 and
   * the spin was gone by the next step.
   */
  boatBounce: 0.5,
  boatKnockKeep: 0.25,
  boatKnockShare: 0.2,
  boatKnockMost: 1,
  boatKnockFrom: 0.6,
  /**
   * The report's measure of how boats bump and turn (`Feel` in regatta.ts): how many bumps it
   * follows, how long after one it looks, how often it samples a boat, and the least turn, in
   * radians a second, that counts as turning.
   */
  feelSamples: 4000,
  feelAfter: 0.5,
  feelEvery: 6,
  feelTurning: 0.5,
  /** The wind swings this often, by this many degrees, one way or the other. */
  regattaWindSeconds: 20,
  /**
   * The sea (src/core/sea.ts). A gap between two solid things, or one and a wall, is either shut
   * (under seaGapTouching) or at least seaGapBoats boat lengths wide (rule 12: with rafts, a gap
   * wider than a raft was long never jammed; one about a raft wide did).
   */
  seaGapBoats: 1.5,
  seaGapTouching: 0.05,
  /**
   * Gusts and lulls: how many patches drift over the lake, how much stronger or weaker each makes
   * the wind at its middle, how wide one is, how fast it drifts, and the weakest the wind can get.
   * Working numbers: not yet set against a race.
   */
  gustCount: 10,
  gustStrength: 0.3,
  gustRadius: 7,
  gustSpeed: 4,
  gustLeast: 0.4,
  /**
   * Wind shadow: how far behind a boat downwind its shadow reaches (sailing sources put it at six
   * to ten boat lengths), how wide it is at the boat and how fast it widens, how much of the wind
   * it takes right behind the boat, and the least share of the wind any boat is left.
   */
  windShadowLength: 6,
  windShadowWidth: 0.6,
  windShadowSpread: 0.15,
  windShadowTake: 0.35,
  windShadowLeast: 0.55,
  /** With character on, how far in degrees a better tack must be before a boat goes about: each boat's own, between these. */
  boatTackEager: [8, 35],
  /** With carrying on, a boat that has come no further along the course for this long is carried this far along its leg. */
  boatCarrySeconds: 15,
  boatCarry: 3,
  /**
   * The waves on a regatta's water (`src/core/waves.ts`): each the way it travels (degrees from +Z
   * towards +X), its length and its height from trough to crest, in units, and how sharp its crest
   * is (0 round, 1 a cusp, shared out over all of them). A toy sea: a boat is 1 long, and the
   * longest wave is three boats. Drawn only: the boats are held flat in the simulation.
   */
  seaWaves: [
    [10, 3.1, 0.09],
    [-25, 1.9, 0.06],
    [40, 1.3, 0.035],
    [-60, 0.83, 0.022],
    [75, 0.57, 0.014],
  ] as [number, number, number][],
  seaSteep: 0.55,
  /** The least time the race camera stands on one side at sea before going round behind the boats again. */
  seaCameraHold: 6,
  /**
   * How a boat river's water looks (`riverSurface` in render/water.ts): how high its ripples stand
   * for its light, how plain the lines down it are, how far from a bank its rim and from a rock its
   * foam reaches, how much of the sky it shows at the most, and how bright the sun's glint is.
   * Kept low: with the sea's (ripple 0.07, glint 0.9 and foam all along the banks) it was choppy.
   */
  riverLook: { ripple: 0.015, streak: 0.22, bank: 0.12, rock: 0.45, sky: 0.35, glint: 0.25 },
  /**
   * The river's race camera (`riverChase` in stage.ts): on the river's own line `back` behind
   * the last of the leaders it goes with, and `spread` of their length further, to `most`; `up`
   * over its floor, `aside` across it; looking `lookAhead` of the way from their middle to the
   * water `ahead` of the first of them, so the next bend and the drop are in the picture. It
   * comes after them at `follow`. From straight over them, as the marbles' steep places stood,
   * the drop and the banks were flat and the next bend out of the picture; from low and close
   * behind them (back 5, up 2.8, tried next) it was a corridor, oppressive, and made the course
   * look smaller than it is. Between the two, the pack and the next bend or two are in the
   * picture, with the room past the course, as the other games show theirs. The boats racing
   * within `reach` behind the last of those it goes with are kept above `foot` (the height in the
   * picture, -1 its foot, where the hype meter and a vote stand) by looking back towards the last
   * of them, by no more than `tilt` of the way: they came up under the meter. Sampled twice a
   * second over a race each on `river8` and `river3`, boats under the meter were 0.68 and 0.50 a
   * sample with no tilt, 0.22 at 0.6, 0.12 and 0.04 at 1; boats in the picture 9.1 to 9.6 of 12.
   * Not within `finish` of the line, where it goes with the leaders alone: looking back for the
   * rest, the winner was small at the top of the picture as it crossed. It stands `across` of the
   * way towards the side of the river those it goes with are on, no nearer a bank than `margin`,
   * easing there at `acrossFollow`: on the middle line, an island in the wide water stood in front
   * of it and filled the picture. Where the river is `wide` or more across its half, a boat within
   * `under` of where it stands is not looked back for: in the wide water boats came up beside it,
   * and it looked straight down onto them. Boats under the meter per sample, river8 and river3:
   * 0.25 and 0.30 on the course with the wide water, 0.12 and 0.04 on the river before it.
   * It looks back no further than keeps every one it goes with under `top` in the picture (1 its
   * top): let look all the way back to the last boat close behind, at the rapids it stood on the
   * 11th and 12th while the leaders ran off the top. Nor out past `side` either way (1 the
   * picture's edge): after the hairpin, looking back round it, the leaders went off the edge.
   * And it looks less far ahead (`lookAhead`) where that would put one of them out past `side` or
   * `top`: just past the hairpin it stands round the bend from them, beside them. It turns back
   * to them at `turnBack`, not `follow`: at `follow` it went on looking back for half a second
   * with the leaders at the picture's edge.
   */
  riverChase: { back: 10, spread: 0.4, most: 15, up: 7, aside: 0, ahead: 16, lookAhead: 0.5, follow: 3, reach: 14, foot: -0.68, tilt: 1, finish: 16, across: 1, margin: 1.5, acrossFollow: 1, under: 5, wide: 5, top: 0.5, side: 0.7, turnBack: 12 },
  /**
   * The race camera at sea (`seaChase` in stage.ts): behind the leaders by `back` units and `apart`
   * of how far apart those it goes with are, to `most`, and over them by `up` of that; the way it
   * faces turns after theirs over `turn` seconds, so a tack does not swing it; it comes after them
   * at `follow` a second, and eases back out of a shot over `easeOut` seconds. A boat up to
   * `together` units from the first counts towards where it looks, then less, then not at all
   * (a small field's marbles, eight); and it stands and looks `aside` of its distance to the right,
   * or the left, so the boats are clear of the tower.
   * It holds as many of the leaders as fit (`seaFit` in stage.ts), worked out every `fitEvery`
   * seconds: the first k, at the least distance from `back` to `fitMost` in steps of `fitStep`,
   * from one of `views` (a swing round from behind, in radians towards the tower's side, and a
   * height, as `up`), taking a later one only `fitBetter` nearer, that has them all within
   * `inside` of the picture's edges, under `top`, and clear of the tower (right of `towerFrom`
   * and over `towerBelow`, in the picture's -1 to 1). It goes out at `outRate`, in at `inRate`,
   * and round and up or down at `swingRate` a second.
   */
  seaChase: {
    back: 5, apart: 0.5, most: 16, up: 0.45, turn: 2.5, easeOut: 1.2, follow: 6, together: [9, 15] as [number, number], aside: 0.14,
    fitEvery: 0.25, fitStep: 0.5, fitMost: 14, fitBetter: 1,
    views: [[0, 0.45], [0, 0.8], [0.5, 0.6], [0.9, 0.6], [0.9, 0.9], [1.3, 0.7]] as [number, number][],
    inside: 0.88, top: 0.8, towerFrom: 0.32, towerBelow: -0.15,
    outRate: 1.5, inRate: 0.5, swingRate: 0.6, finishNear: 22, poolNear: 26, poolKeep: 3, poolEdge: 0.8,
  },
  /** How far apart the ladder lines are drawn across the wind, from the leader's next mark. */
  seaLadder: 6,
  /** How far apart a boat's hull reads the waves, along it and across it, to pitch and roll by them. */
  seaFeel: [0.45, 0.2] as [number, number],
  /**
   * A whirlpool: how far out from its edge, in its own radii, its water draws boats in and how fast
   * at its edge; how fast a boat goes round in it; how fast it is thrown out when it lets go.
   */
  /**
   * The crowd's weather at sea (`src/core/weather.ts`), each acting for its seconds after the
   * usual announcement. The storm: a cell this wide, laid where the leaders will be this long
   * after it starts, drifting downwind; inside it the wind is this much stronger and a boat's aim
   * wanders this many degrees; lightning every so often, marked this long before it lands, stalls
   * the boats this near for this long. Fog: a boat further than this from its mark steers up to
   * this many degrees off. The calm: a hole this wide, laid ahead of the leaders, with this share
   * of the wind. The cannons: shots this many, landing this long after they are marked, pushing
   * the boats this near out at this speed, dying away over this long. A landed shot or strike is
   * drawn this long after. Not set against a stream: see docs/spikes/RESULTS.md.
   */
  /** Laid where the leaders will be: the share of their speed made good along the course. */
  weatherMadeGood: 0.7,
  weather: {
    /** Lightning and shots land among this share of the fleet at the front, three at the least. */
    aimShare: 0.25,
    /** The storm, fog and calm go with the front: centred this many seconds ahead of the leaders, moving at most this fast. */
    cellLead: 1.5,
    cellSpeed: 6,
    stormSeconds: 14,
    stormRadius: 12,
    stormLead: 2,
    stormDrift: 0.6,
    stormWind: 1.2,
    stormSteer: 30,
    stormWanderRate: 2.5,
    strikeEverySeconds: 1.6,
    strikeWarnSeconds: 0.7,
    strikeRadius: 2,
    strikeStallSeconds: 2.5,
    /** A struck boat is drawn knocked down this far on its side, in degrees, going over and coming up in these seconds. Drawn only. */
    knockRoll: 80,
    knockSeconds: [0.35, 0.8],
    fogSeconds: 18,
    fogSight: 8,
    fogRadius: 16,
    fogLead: 2,
    fogDrift: 45,
    fogWanderRate: 0.8,
    /**
     * How the fog is drawn: layers of mist from `lift` over the water, `step` apart, each `opacity`
     * thick and the higher ones thinner by `thin` a layer. Drawn up to twice a boat's height, at 0.62
     * a layer, it was a white-out the race was lost in; laid low and thin, the water is fogged, the
     * hulls sit in it and the marbles and sails stand clear.
     */
    fogLook: { lift: 0.04, step: 0.07, opacity: 0.3, thin: 0.12 },
    /** Fog is called once a race at most: twice, it hid the boats for most of a short race. */
    fogOnce: true,
    calmSeconds: 12,
    calmRadius: 11,
    calmLead: 2,
    calmShare: 0.15,
    cannonSeconds: 8,
    cannonShots: 4,
    cannonFlight: 1.4,
    /**
     * How far off the course line a battery stands, square across it, unless the water's edge is
     * nearer. Drawn only; at 9 a beat's boats sailed through the raft.
     */
    cannonOff: 12,
    blastRadius: 3,
    blastSpeed: 3.5,
    blastSeconds: 0.8,
    blastRockSeconds: 1.5,
    fallShowSeconds: 1.2,
    /**
     * The big wave: its crest starts `waveBehind` units of the course behind the last boat and
     * runs along the course at `waveSpeed` a second, carrying each boat within `waveWidth` behind
     * it on at `waveCarry` more along its leg. It breaks when it reaches the boat a share
     * `waveBreak` of the way down the fleet, or after `waveSeconds`.
     */
    waveSeconds: 20,
    waveBehind: 10,
    waveSpeed: 6,
    waveWidth: 3,
    waveCarry: 2.5,
    /** The crest stands this share of its height while announced, and closes on its height this much a second. */
    waveAnnounced: 0.4,
    waveRise: 2,
    waveBreak: 0.25,
    /**
     * The squall: its line is laid `squallAhead` units of the course ahead of the leader and runs
     * back down the course at `squallSpeed` a second once it acts. Each boat it passes is knocked
     * flat with a chance of `squallChance`; it blows out when it reaches the boat a share
     * `squallReach` of the way down the fleet, or after `squallSeconds`. A capsized boat lies
     * over for `capsizeSeconds` with no sail, drifting downwind at `capsizeDrift` besides the
     * current, its way through the water dying at `capsizeDrag` a second.
     */
    squallSeconds: 16,
    squallAhead: 3,
    squallSpeed: 4,
    squallChance: 0.5,
    squallReach: 0.5,
    capsizeSeconds: 4,
    capsizeDrift: 0.8,
    capsizeDrag: 2,
    /** A capsized boat is drawn over this far, in degrees, its sail on the water, going over and coming up in these seconds; the squall's line this long across the course and this deep along it. Drawn only. */
    capsizeRoll: 100,
    capsizeTurn: [0.5, 1.2] as [number, number],
    squallLook: [14, 4] as [number, number],
    /** How the wave's crest is drawn: its length across the course, its depth along it, and its height. Drawn only. */
    waveLook: [12, 3.6, 1.1],
    /** How much bigger than life a cannon on the shore is drawn, to be read from the high view. */
    cannonSize: 1.6,
    /**
     * Where a shot comes from, drawn only (`src/render/weather.ts`): the battery's smoke, `puffs`
     * of it about `smokeSize` across, lasting `smokeSeconds`; a puff `trailSize` across left on the
     * ball's path every `trailEvery` seconds, lasting `trailSeconds`, so the path points back to the shore when the battery is out of the
     * picture; the gun's kick, `recoil` units. The first `followed` balls of each volley have a shot
     * (`?pieces=0` keeps the race camera), `behind` units behind the gun and `aside` to its side, `up`
     * over it; for a battery at the water's edge, `beside` along the shore from it and `out` over
     * the water;
     * looking `toward` of the way from the battery to where the first lands, held until the last
     * splash is `held` through.
     * A splash is `splashSize` of a column 0.9 across at its foot, growing by `splashGrow`, at
     * `splashOpacity`. Smoke and splashes nearer the camera than `clearFar` thin away, and are gone
     * at `clearNear`: low behind the boats, the race camera went through them and saw nothing else.
     */
    cannonLook: { puffs: 6, smokeSeconds: 2.2, smokeSize: 0.36, trailEvery: 0.045, trailSeconds: 1.8, trailSize: 0.24, splashSize: 0.7, splashGrow: 0.6, splashOpacity: 0.7, clearNear: 2.5, clearFar: 5.5, recoil: 0.35, followed: 2, behind: 5.5, aside: 1.5, beside: 8, out: 3, up: 5, toward: 0.65, held: 0.8 },
  },
  /**
   * The rare set pieces at sea (`src/core/creatures.ts`). One a race at most, only while the
   * leader is between `rareFrom` of the course (the hurricane, `hurricaneFrom`), and never offered
   * by a vote. Distances in units, times in seconds of the simulation, pushes in units a second.
   */
  rare: {
    rareFrom: [0.2, 0.75],
    hurricaneFrom: [0.45, 0.85],
    /** The kraken: a band this deep across the course, this far ahead of where the leaders are when it rises. */
    krakenLead: 2,
    krakenDepth: 2.5,
    /** It lets go when this share of the boats still racing are held, or this long after the first. */
    krakenShare: 0.75,
    /** How long it holds on once that share is in, so a viewer sees the catch before the throw. */
    krakenHold: 3,
    krakenMost: 15,
    /** How long after it rises boats may still be reaching it, past which it lets go of any it holds. */
    krakenReach: 12,
    krakenSink: 1.5,
    /** Thrown on along the course this hard, spread over this many radians. */
    krakenThrow: 4,
    krakenSpread: 0.9,
    /** The whale: half its length and half its width, how far round it the breach throws boats, and how hard. */
    whaleLead: 1,
    whaleLength: 2.6,
    whaleWidth: 0.9,
    whaleBlast: 1.5,
    whaleThrow: 4.5,
    /** It surfaces under the thickest knot of the leaders within this of where it was marked. */
    whaleSnap: 6,
    whaleRock: 1.2,
    /** How long it lies there, how hard it puts a boat out of it each second, and how long it takes to dive. */
    whaleSeconds: 4,
    whaleShove: 40,
    whaleDive: 1.5,
    /** Where along it (head forward) it is solid, and how wide: the drawn whale's outline. */
    whalePosts: [[1.9, 0.85], [0.7, 0.9], [-0.6, 0.85], [-2.5, 1.1]] as [number, number][],
    /** The serpent: how fast it swims, how long its body is, how far it reaches, and how it sways. */
    serpentLead: 2,
    serpentSpeed: 5,
    serpentLength: 7,
    serpentReach: 1.4,
    serpentShove: 30,
    serpentRock: 0.6,
    serpentWaves: 0.9,
    serpentSway: 0.8,
    serpentMost: 30,
    /** The sirens: this far ahead and this far to the side of the course; heard this far, and let go of this close. */
    sirenLead: 2,
    sirenOff: 8,
    sirenReach: 11,
    sirenNear: 1.8,
    sirenSeconds: 12,
    /** The hurricane: its radius as a share of the lake's shorter side, how much stronger its wind, and how far in it turns, in degrees. */
    hurricaneShare: 0.48,
    hurricaneWind: 1.1,
    hurricaneIn: 20,
    hurricaneSeconds: 14,
  },
  /**
   * How the rare set pieces are drawn (`src/render/creatures.ts`), and their shot: the camera
   * stands `shot` times the piece's size off on the side it was already on, `shotUp` of that
   * high. Drawn only.
   */
  /**
   * How a regatta's sails and hulls are drawn (`src/render/boats.ts`), drawn only. A slack sail
   * flaps by `flap` at its leech, `flapSpeed` radians a second; a backed one creases by `crease`.
   * A sail is backed while its boom is still more than `swingFrom` radians out on the side the
   * wind now comes from, or while its boat goes astern faster than `astern`; slack and backed come
   * and go at `slackEase` and `backEase` a second. The skiff is `skiffEnds` as wide at its ends,
   * `skiffBow` longer forward of the mast, and `skiffLow` lower in the freeboard.
   */
  sailLook: { flap: 0.1, flapSpeed: 14, crease: 0.06, swingFrom: 0.12, astern: 0.08, slackEase: 5, backEase: 8, skiffEnds: 0.74, skiffBow: 0.35, skiffLow: 0.03 },
  rareLook: {
    arms: 8,
    krakenSpan: 11,
    /** How big a picture the kraken's shot takes: from its span off, the catch was a third of the picture wide. */
    krakenFrame: 5.5,
    /** Once it throws, its shot goes with the boats thrown, coming after them at `throwFollow`, for `throwSeconds`. */
    throwFollow: 3,
    throwSeconds: 1.8,
    armHeight: 4.6,
    /** How thick an arm is drawn, as a share of how tall it stands. */
    armGirth: 0.7,
    whaleSize: 1,
    serpentSize: 1.4,
    sirenSize: 1.6,
    shot: 1.6,
    shotUp: 0.75,
    /**
     * A set piece's shot travels with it at this rate a second; comes down once no boat has been
     * within `shotNear` of its size of it for `shotEmpty` seconds, though never in under `shotLeast`.
     */
    shotFollow: 2.5,
    shotNear: 0.6,
    /**
     * On the river the kraken's shot draws back from where it stands by up to `fitMost` times, in
     * steps of `fitStep`, and turns `fitTurn` of the way towards the middle of the boats within
     * `fitNear` of what it looks at, until every one of them is in the picture: no further out
     * than `fitSide` of its half width, under `fitTop`, and over the hype meter (`riverChase.foot`
     * and `fitAbove` more). It eases there at `fitFollow`. Stood still, an arm's throw left the
     * picture by its edge and the back of the pile was under the meter.
     */
    fitMost: 2.4,
    fitStep: 0.1,
    fitTurn: 0.5,
    fitNear: 9,
    fitSide: 0.86,
    fitTop: 0.8,
    fitAbove: 0.06,
    fitFollow: 2.5,
    shotEmpty: 0.8,
    shotLeast: 3,
    /**
     * How the creatures bend, drawn only (`bend` in src/render/creatures.ts). A kraken's arm
     * curls along its length by `curl` radians over its height while it rises, `hold` while it
     * holds (hooked over the band) and `toss` (backwards, a whip) as it lets go; it writhes from
     * side to side by `writhe` of its height at the tip, a wave going up it `writheSpeed` radians
     * a second. The whale's tail beats up and down by `beat` units at the flukes, `beatSpeed`
     * radians a second, its flukes lifted by `flukeUp` while it lies there and by `fluke` as it dives. The serpent's body is one tube
     * `serpentGirth` thick (times its size), its middle `humpBase` over the water, rising and falling
     * by `humpRise` in a wave running back along it at `humpSpeed`, `humpLength` radians to a unit of its length.
     */
    bend: { curl: 1.2, hold: 3.2, toss: -1.6, writhe: 0.16, writheSpeed: 2.6, beat: 0.35, beatSpeed: 2.2, flukeUp: 0.55, fluke: 1.1, humpBase: 0.1, humpRise: 0.18, humpSpeed: 4, humpLength: 1.6, serpentGirth: 0.24 },
  },
  /**
   * The lobby at sea (`src/render/dock.ts`): a pier across the foot of the lake, `z` from the foot
   * and `depth` deep, its deck `height` over the water, planks `plank` wide and posts every
   * `postEvery`; berths `spacing` apart, the end ones `edge` in from the walls, a boat lying `gap`
   * off the pier. A boat sails in from `arriveFrom` (across, up the lake) in `arriveSeconds`.
   * The lobby's camera stands `back` up the lake from the pier and `up` over it, looks at the boat
   * that came in last for `followSeconds`, and otherwise sweeps along those at the pier in
   * `sweepSeconds`. Drawn only.
   */
  dock: {
    z: 1.2,
    depth: 1.6,
    height: 0.35,
    plank: 0.5,
    postEvery: 2.5,
    spacing: 1.3,
    edge: 2,
    gap: 0.15,
    arriveFrom: [3, 10] as [number, number],
    arriveSeconds: 2.4,
    back: 9,
    up: 4.5,
    followSeconds: 4,
    sweepSeconds: 40,
  },
  /** A rock at least this wide (its radius) is drawn as an island: a beach, a green mound, palms. Drawn only. */
  islandFrom: 4,
  /** A boat over a reef sails at this share of its speed. */
  reefDrag: 0.5,
  /** How long a boat is aground on a sandbar, and then how long it may cross bars without grounding again. */
  sandbarSeconds: 2.5,
  sandbarClear: 4,
  whirlDrawReach: 2,
  whirlDraw: 2.5,
  whirlSpin: 4,
  whirlThrow: 6,
  /**
   * A geyser (`geyser` in sea.ts, `erupt` in regatta.ts): set off by a boat within `reach` of its
   * edge that, going as it is, will be over it as the warning ends (no sooner than `due` of it),
   * it bubbles for `warn` seconds, then erupts for `show` seconds, throwing each boat over it
   * then, or sailing into it, on towards its next mark at `throw` (added to the push, which dies
   * away), and rests `rest` seconds more before a boat can set it off again.
   */
  geyser: { reach: 5, warn: 1.5, due: 0.6, throw: 10, show: 1.6, rest: 3 },
  /**
   * A boat a geyser throws is tossed (`setGeysered` in stage.ts): up `high` over the water and
   * down again over `seconds`, rolling `turns` times, with a splash as hard as a marble going in
   * at `splash`. Drawn only: where it comes down is where the race has it.
   */
  geyserToss: { seconds: 1.3, high: 3.2, turns: 1, splash: 7 },
  /**
   * How a geyser is drawn (`src/render/geysers.ts`): the vent's rock ring, the column's foot, top
   * and height, a bubble and a drop of spray; and its shot, `shotBack` off, `shotSide` of that to
   * the side of the way the boats are going, `shotUp` over the water, looking `shotLook` up the
   * column and `shotAhead` on the way they go. On the river the ring round its reach pulses while it
   * warns from `riverPulse[0]` to that and `[1]` more, at `[2]` radians a second: at the sea's pulse,
   * up to 0.85 and twice as fast, it flashed white at the foot of the race camera.
   */
  geyserLook: { riverPulse: [0.25, 0.15, 2.5] as [number, number, number], vent: 0.7, foot: 0.75, top: 1.3, height: 7, bubble: 0.12, drop: 0.13, shotBack: 9, shotUp: 2.6, shotLook: 2, shotSide: 0.95, shotAhead: 3 },
  regattaSwing: 45,
  /**
   * When a race is over: this long after the first marble home, or at the cap, whichever comes
   * first. Whoever is still out is placed by how far they got. Formats run one race after
   * another with a pause between.
   */
  raceEndSeconds: 40,
  raceCapSeconds: 180,
  roundPauseSeconds: 5,
  /**
   * Funnel endurance: the last marble still circling wins. A wider, shallower bowl with a small
   * hole, whose swirl runs down to funnelFloor of its speed over funnelDrainSeconds, so that
   * every orbit fails in the end. The round is called at funnelCapSeconds whatever is left.
   */
  funnel: { radius: 6, hole: 1, slope: 0.22, turns: 1.5, wall: 1.2, depth: 0.15, flow: [4, 2.4] },
  funnelDrainSeconds: 45,
  funnelFloor: 0.15,
  funnelCapSeconds: 90,
  /** Relay: marbles to a team. A finisher lets its team's next marble go. */
  relayLegs: 4,
  relayCapSeconds: 300,
  /**
   * The stands: where a marble goes once it is home. Rows of standColumns seats behind the end
   * of the track, standGap past it, each row standDepth further back and standRise higher. A
   * marble takes standFlightSeconds from the line to its seat, in an arc standArc high.
   */
  standColumns: 24,
  standPitch: 0.44,
  standDepth: 0.44,
  standRise: 0.25,
  standGap: 1.6,
  standFlightSeconds: 0.7,
  standArc: 1.5,
  /**
   * Each time a marble comes home the stands hop for standCheerSeconds, standHop high, as a wave
   * along each row: a seat hops standWave of a hop later than the one beside it.
   */
  standHop: 0.18,
  standCheerSeconds: 1.2,
  standHopsPerSecond: 3,
  standWave: 0.12,
  /** Split times are taken at these shares of the way down a course. */
  splitShares: [0.25, 0.5, 0.75],
  /**
   * The marker on a viewer's own marble: the ring's inner and outer edge and the pointer's height
   * above the marble, in marble radii, and the distance from the camera inside which it is drawn
   * at that size. Further off it is scaled up to stay the same size on the screen.
   */
  yoursRing: [1.5, 1.9],
  yoursPointer: 3.4,
  yoursNear: 14,
  /**
   * A marble of a small field that the course hides is drawn through it, flat, in its own first
   * colour made this much paler: enough to tell it from the marble itself and to show on dark wood.
   */
  throughPale: 0.3,
  /** How much nearer the camera stands to one marble it is following than to the leaders: one marble is small. */
  cameraFollowClose: 0.6,
  /** On the final leg the race camera stands this share of its distance from the leaders, coming in as slowly as it always does. */
  cameraFinal: 0.85,
  /**
   * Stood near a small field, the race camera does not draw the course or the kit close in front
   * of it. It passes supports and goes under decks, and what is a few units from it is a third
   * of the picture wide and in front of the race. Nothing nearer than the first of `cameraNear`
   * is drawn, and nothing nearer than the second unless a marble in the picture is within
   * `cameraNearClear` of where that would cut: at the first alone, a support just past it stood
   * in the middle of the picture; at the second always, a marble had nothing under it in a
   * tenth to a quarter of looks. The marbles are always drawn. Not for a pack: from that far
   * back the old camera had little in front of it, and what is cut there is a deck with a
   * hundred marbles on it.
   */
  cameraNear: [3.6, 6],
  cameraNearClear: 2,
  /**
   * A small field. With twelve marbles each one is the subject, and stood back as for a pack a
   * marble was about 20 dots across of 1080. In a field of `upTo` or fewer the race camera
   * stands as near as keeps those it goes with inside `inside` of the picture, never nearer than
   * `least` of its usual distance nor further than it would for a pack. From there up to
   * `packFrom` marbles it goes over to the pack's distance by degrees. When one of them gets
   * away it stands back at `out` a second, twice as fast as for a pack: stood this near, that
   * one is at the picture's edge at once. And in a field of `upTo` or fewer it goes with the
   * first and whoever of the leaders is within `together` of it, the nearer of the two numbers
   * in full and the further not at all: three leaders strung over half a course, held in one
   * picture, were specks again. It looks `lift` under them, in half-heights of the picture: the
   * first is the nearest to the camera and the lowest in the picture, and stood this near it
   * was behind the vote board a third of the time on one course. And it comes after them at
   * `follow` a second, where a pack's camera comes at 2.5: where it looks trails a marble at
   * speed, the first of them was three or four units from it, and the camera stood back to keep
   * that one in the picture, a fifth of the time on two courses.
   */
  cameraSmall: { upTo: 16, packFrom: 64, least: 0.75, inside: 0.7, out: 4, together: [5, 8], lift: 0.2, follow: 3.5 },
  /**
   * The race camera's side (stage.ts). It stands off to one side of the leaders, and the course
   * may be between them: a deck above, a support, a tall wall. Every `every` seconds it is asked
   * whether it can see them; when under half have been in sight for `hidden` seconds it tries
   * the other places it may stand and cuts to the best, if that shows `gain` more of them. It then stays
   * at least `hold` seconds, or a course that hides them from everywhere would have it jumping.
   */
  cameraSides: { every: 0.2, hidden: 0.6, hold: 3, gain: 0.34 },
  /**
   * A helix and a small field. A marble goes round one in about five seconds, and each place
   * the race camera may stand in is on its side of the helix for a quarter of that, held three
   * seconds at the least: it was hidden half the time it was in one. So there the camera stands
   * in the middle of the helix, `rise` over those it goes with, and turns to look at them: from
   * the middle the turn below is in sight all the way round, under the turn above and over its
   * own inside wall. It goes in once the first of them is `in` round the helix and not for the
   * last `out` of it.
   */
  cameraHelix: { rise: 6, in: 1, out: 3 },
  /**
   * The views a viewer may choose in place of the race camera (stage.ts). High: from the way
   * `from` points, over the middle of the leaders, `least` units off and `per` more for each
   * unit they are spread over, coming after them at `follow` a second; it holds still and does
   * not cut. Free: by hand, no nearer what it looks at than `nearest` nor further than
   * `furthest`, and no lower than `floor` degrees above level, or it would be under the floor.
   */
  cameraHigh: { from: [2.2, 10, 3], least: 24, per: 2, follow: 2.5 },
  cameraFree: { nearest: 2, furthest: 220, floor: 4 },
  /**
   * The lobby: how long it is open before a race, how long a result stands before the next one
   * opens, and how fast the camera circles the course meanwhile, in radians a second.
   */
  lobbySeconds: 25,
  lobbyRestSeconds: 12,
  lobbyOrbit: 0.12,
  /** How often a Stage tells its channel how its race stands, in seconds. It says at once when the race is over. */
  roomTellSeconds: 1,
  /** The most marbles in a race until a Stage says how many it can draw. */
  roomCap: 300,
  /** The most lines of chat taken in one go, and the longest line read, in characters. */
  chatBatch: 200,
  chatLineLength: 200,
  /** How long a marble stays pointed out after `!me`, how many can be at once, and how many of the leaders carry their names. */
  pingSeconds: 6,
  pingMax: 8,
  namedLeaders: 3,
  /**
   * A small field. Most channels that run a game like this have a dozen or so viewers
   * (reports/Chat marble racers what works.md), so a race of twelve is the usual one and not the
   * odd one. In a field of nameAllUpTo or fewer every marble racing has its name over it: being
   * named on the screen is what a viewer joins for. And the leaders the camera goes with are a
   * leadersShare of the field, never under leadersLeast nor over leadersMost: eight of a field of
   * twelve is most of it, strung out, and their middle is empty track.
   */
  nameAllUpTo: 16,
  leadersShare: 0.25,
  leadersLeast: 3,
  leadersMost: 8,
  /**
   * The stand-in chat (chatters.ts). The chance each second that a viewer who has not joined
   * does, while the lobby is open and while a race is on; the share who set their marble first;
   * the chance each second that one who is racing says `!me`; and lines of idle chatter a second.
   */
  chatJoin: 0.14,
  chatLateJoin: 0.004,
  chatDressShare: 0.3,
  chatPing: 0.004,
  chatChatter: 1.2,
  /**
   * A vote between crowd events (src/core/vote.ts). How many are offered; how long its clock runs
   * on the Stage, and how long after that votes are still counted, since a viewer sees the Stage
   * 2 to 10 seconds late; how far into a race the first may open; and how long a vote nobody
   * voted in says so. One opens only when the Stage reckons the first marble is further from
   * home than a whole vote and its event's announcement take.
   *
   * The clock is 10 s, Joel's choice (2026-12-02). At 15 a vote and its announcement took 26 s, a
   * dozen marbles are home in 29 to 39 s on the short courses, and one race in eight had a vote.
   */
  voteChoices: 3,
  voteSeconds: 10,
  voteLateSeconds: 8,
  voteFirstSeconds: 5,
  voteShowSeconds: 3,
  /**
   * The hype meter: full when this share of the field's number of different viewers have done
   * something in the race, and never at fewer than hypeLeast, or five people could fill it. At
   * 0.25 the stand-in chat filled it with the votes of its first vote, 13 s into a race. Neither
   * number has been set against a real chat.
   */
  hypeShare: 0.5,
  hypeLeast: 5,
  /**
   * The stand-in chat and a vote: the chance each second that a viewer who has not voted in the
   * open vote does, and that one who has not cheered in this race does.
   */
  chatVote: 0.03,
  chatCheer: 0.004,
  /**
   * Cards from chat. A marble whose viewer has played a card is pointed out with the card on its
   * name until the card fires, and for no longer than cardTagSeconds: a marker may be a long way
   * off. And the chance each second that a stand-in viewer who is racing plays a card they hold.
   */
  cardTagSeconds: 12,
  chatCard: 0.03,
  /** How many marbles a split shows, and for how long. */
  splitRows: 5,
  splitShowSeconds: 6,
  /** A win by less than this many seconds is a photo finish. The photo stays up this long. */
  photoFinishSeconds: 0.1,
  photoShowSeconds: 8,
  /**
   * The slowed replay of a close finish, whenever the photo is shown (marbles or boats): from
   * `before` real seconds ahead of the winner crossing to `after` past the second, played at
   * `speed`, `wait` seconds after the photo goes up. The picture is the replay meanwhile; the
   * race goes on, and the picture comes back to it when the replay is done.
   */
  replay: { before: 2.5, after: 0.6, speed: 0.35, wait: 1.2 },
  /**
   * A regatta's photo, taken by the Stage just before the winner crosses: shown when the second
   * boat is home within photoSeaSeconds (real) of the first. That is about a boat's length, and
   * one race in four of a dozen on the bay, shoals and isles; at 0.35 it was a third to a half of
   * them. Framed at least photoSeaLeast either way of the line's middle, the rings photoSeaRing
   * times a marble's.
   */
  photoSeaSeconds: 0.2,
  photoSeaLeast: 2.2,
  photoSeaRing: 2.4,
  /** While the leader is this near the finish line the photo is taken again each frame, so the last before it crosses is kept. */
  photoSeaNear: 1.6,
  /**
   * What the Stage puts over the race (src/ui). The tower shows this many of the leaders and is
   * told how they stand every towerEveryTicks; a course's title card stays titleCardSeconds; names
   * over marbles stack tagStackRows high before one is left out, and stand tagLift pixels above
   * their marble on a 1080-high Stage; and nothing is drawn smaller than uiMinScale of the size it
   * has on one, or a phone's would be too small to read.
   */
  towerRows: 10,
  towerEveryTicks: 15,
  /** A regatta's tower shows a boat past another once it is this much further round the course: half a boat's length. */
  towerHold: 0.5,
  /**
   * The winner's shot at sea (`stage.ts`): held for `seconds` from the first boat home crossing,
   * going with it (eased at `follow` a second) from `back` behind it along the way it crossed,
   * `aside` towards the middle of the line and `up` over the water, looking `look` over it.
   */
  winnerShot: { seconds: 7, back: 4.2, aside: 2.2, up: 3.2, look: 0.3, follow: 4 },
  /** The column of light over the mark the leader is sailing for (`SeaMarks`): radius at its top, height, and how bright at its foot. */
  nextBeacon: { wide: 0.5, tall: 10, bright: 0.95 },
  /** The finish's chequered banner between its posts (`banner` in marks.ts): how tall, and how high its middle is over a float's top. */
  finishBanner: { tall: 0.32, up: 2.0 },
  /** How far in from its ends a boat aims at a line (a gate, the finish): see `regatta.ts`. */
  lineInset: 4,
  titleCardSeconds: 5,
  /**
   * A regatta is held on its start line this long, in real seconds, while the Stage counts down
   * the last three and fires the gun. The simulation does not run meanwhile, so it is the same race.
   */
  startHoldSeconds: 4,
  /**
   * The flyover at sea (`flown` in stage.ts): this many real seconds over the course, from `from`
   * up the lake on the start line through each mark in turn, standing `back` behind the path and
   * `up` over the water and looking `ahead` along it. The start is held this much longer for it.
   * It is the opening at sea: the race camera goes on from where it ends.
   */
  flyover: { seconds: 8, from: 14, back: 11, up: 9, ahead: 5 },
  /**
   * The opening at sea as it is flown now (`flown` in stage.ts): round the middle of the fleet on
   * the line, from `turnFrom` radians off the way up the course (a little ahead of beside them,
   * `near` off and `lowFrom` over the water) round to behind them, `far` off and `up` of that over
   * the water, its sight going `ahead` up the course. Flown over the course, the first six seconds
   * were empty water.
   */
  flyoverRound: { turnFrom: 1.2, near: 10, far: 7.5, lowFrom: 2, up: 0.45, ahead: 5 },
  /** Between a race and the lobby the picture comes up out of the page's colour over this long. */
  dipSeconds: 0.7,
  /**
   * The podium (src/ui/podium.ts): the first marble home is called out for winnerSeconds, and
   * when the race is over the first three stand until the next one. The hype meter, once it has
   * called its event, is taken down after hypeFiredSeconds: full, it has nothing more to say.
   */
  winnerSeconds: 6,
  hypeFiredSeconds: 5,
  tagStackRows: 3,
  tagLift: 30,
  /** The share of the way a name over a marble moves to its new row each frame (src/ui/tags.ts). */
  tagEase: 0.2,
  uiMinScale: 0.5,
  /**
   * Shadows (src/render/stage.ts). One sun casts them, into a square picture shadowMapSize across
   * that is laid over the ground round where the camera is looking: shadowReach times as far
   * across, each way, as the camera stands from it, never under shadowLeast nor over shadowMost.
   * A marble is 0.4 across, so at the least a marble's shadow is 25 dots of the picture wide and at
   * the most 4. shadowFrom is how far off the sun is put, which only has to clear the course.
   */
  shadowMapSize: 2048,
  /**
   * How far outside the floor's edge a support's cradle stands, each side (src/render/dressing.ts),
   * and how far above the rug its foot. Made exactly as wide as the floor, a cradle's arms lay in
   * the face of the wall, and the two flickered as the camera moved (Joel, 2026-12-24).
   */
  supportClear: 0.08,
  supportLift: 0.02,
  shadowReach: 1.1,
  shadowLeast: 16,
  shadowMost: 96,
  shadowFrom: 150,
  /**
   * The light (src/render/stage.ts, and the Your marble page, which shows a marble as a race
   * does). A warm sun and a sky a little blue, so what the sun reaches is warm and a shadow is
   * cool. `curve` is the tone curve: the brightest is rolled off instead of cut short, the dark
   * is a little deeper, and a colour keeps the hue it was painted. `lightBefore` is the light as
   * it was until 2026-11-27, flatter and with no curve, kept behind ?light=0 to set beside it.
   */
  light: { sun: 0xffe4c0, sunPower: 2.6, sky: 0xeef3ff, ground: 0xb89b72, skyPower: 1.6, curve: true },
  lightBefore: { sun: 0xfff2dc, sunPower: 2.2, sky: 0xffffff, ground: 0xb89b72, skyPower: 1.5, curve: false },
  /**
   * Wood grain (src/render/grain.ts). `fine` is how many streaks there are to a unit across the
   * grain, and `long` how many times one changes in a unit along it: a streak is an eighth of a
   * unit wide, a third of a marble, and a couple of units long. `depth` is how far the fine grain
   * takes the colour either way of what it was painted, both ways together; `broad` is the same
   * for the slow grain under it, which is `broadScale` times as coarse.
   */
  grain: { fine: 9, long: 0.35, depth: 0.24, broad: 0.12, broadScale: 0.2 },
  /**
   * The room the playset stands in (src/render/room.ts), in units. A marble is 0.4 across here
   * and about 16 mm in the hand, so a unit is about 4 cm: a floorboard 12 cm wide, a skirting
   * board 12 cm, a rail at a metre, a wall 2.6 m, a building block 5 cm.
   * The rug reaches rugMargin beyond the course every way, which has to be more than the trees
   * stand off from it (14, in dressing.ts): the supports and the trees stand on the rug. Its edge
   * is rugBorder wide and rugThick thick; a stripe rugStripe wide runs rugStripeIn inside that.
   * The walls stand wallMargin beyond the rug, and the boards stop at them.
   */
  room: {
    rugMargin: 16,
    rugCorner: 6,
    rugBorder: 2.5,
    rugStripeIn: 1.5,
    rugStripe: 0.6,
    rugThick: 0.12,
    wallMargin: 45,
    wallTall: 64,
    skirting: 3,
    rail: 24,
    railTall: 1,
    board: 3,
    anisotropy: 8,
    blocks: 18,
    block: 1.2,
  },
  /**
   * A loop is one turn about a level axis, and a corkscrew is the same thing wound tighter,
   * stretched along its axis and turned more than once. Each turn moves the track loopAdvance
   * (or corkscrewAdvance) along the axis, which is what takes the way out past the way in. Both
   * carry assist from loopLead before the first turn, because a pack loses its speed to
   * collisions: the least speed is what holds a marble to the floor at the top, times loopMargin.
   * At a margin of 1.3 a quarter of a pack dropped off the top of a corkscrew; at 1.7, one in ten.
   */
  loopRadius: 2.5,
  loopAdvance: 3.4,
  corkscrewRadius: 1.6,
  corkscrewAdvance: 3.7,
  corkscrewTurns: 2,
  loopMargin: 1.7,
  loopLead: 3,
  loopWall: 0.9,
  /**
   * Inside a loop the collision surface has a ring this often, not every meshSpacing. At 0.5 a
   * loop of radius 2.5 is 31 flat pieces and a marble at speed hops off every join, which loses
   * it the assist and reads as a landing.
   */
  loopMeshSpacing: 0.125,
  /**
   * A jump: a break in the floor jumpGap long, the landing jumpFall lower. The run-up brings
   * every marble to at least jumpSpeed, which carries it well past the gap.
   */
  jumpSpeed: 5.5,
  jumpGap: 1.5,
  jumpFall: 0.8,
  jumpWall: 1.1,
  /** Height of the low wall on a balcony deck. Lower means more marbles go over it. */
  balconyWall: 0.08,
  /**
   * The wall round the outside of a balcony's hairpin, for a course that asks for a taller one
   * (`turnWall`). Twelve marbles run free down the upper deck at ten units a second and went
   * over the usual wall once a race on `grand`; over one as tall as a sweeper's (1.1), three
   * times in eight races; over this, never.
   */
  balconyTurnWall: 1.6,
  /** Pegs are the bouncy thing on a track; they average with the marble's own bounce. */
  pegRestitution: 0.6,
  /** Spacing of the collision surface's rings along the track. */
  meshSpacing: 0.5,
  /** How hard an assisted stretch pushes a marble that is below its least speed, per second. */
  assistAcceleration: 25,
  linearDamping: 0.02,
  angularDamping: 0.05,
  ccd: true,

  /** Progress: how far from a path sample a grounded marble may be and still belong to it. */
  grabRadius: 0.75,
  /** Vertical distance counts this much more than horizontal when matching a deck. */
  grabVerticalWeight: 2,
  /** Ticks off the track before a landing is treated as a fresh landing (a possible skip). */
  airTicksForLanding: 6,
  /** A grounded marble may move this far along the track per tick without it being a jump. */
  continuityWindow: 1.5,
  /**
   * What a course is held to in a race of 300, from the plan (proposed; Joel sets the numbers):
   * nine in ten home this long after the first, resets and marbles taking a skip as shares of
   * the field, and how much of the start order and of the quarter-way order the finish may keep.
   * `npm run race` prints the measures; the editor's Measure marks each against these.
   */
  boundSpreadSeconds: 35,
  boundResetShare: 0.05,
  boundSkipShare: [0.03, 0.15],
  boundStartOrder: 0.4,
  boundQuarterOrder: 0.5,
  /** Spacing of path samples along a segment. */
  sampleSpacing: 0.25,
  /** A checkpoint every this many units of track. */
  checkpointSpacing: 4,
  /** Gain smaller than this does not count as progress. */
  gainEpsilon: 0.05,
  /** No gain for this long resets the marble. */
  noProgressSeconds: 4,
  /**
   * A marble thrown back this far from the furthest it had got has this long, not
   * noProgressSeconds, to get past that point again. A marble running free meets a peg at eight
   * units a second, where a crowd queues, and is thrown two or three units back up a shallow
   * floor; coming back takes it four to six seconds, and it was sent to its checkpoint while it
   * was still rolling: once a race of twelve on `grand`.
   */
  knockedBack: 1,
  knockedSeconds: 8,
  /**
   * No gain for this long and the marble gets a shake, repeated every nudgeEverySeconds. A field
   * squeezed into a narrow trough arches like sand in a funnel and never clears on its own.
   */
  nudgeAfterSeconds: 0.75,
  nudgeEverySeconds: 0.35,
  nudgeSpeed: 1.6,
  /**
   * Only the front of a jam is sent up. A marble touching another that is nudgeAheadBy or more
   * further down the track is waiting behind it: it gets the same shake along the floor and none
   * of it upward. A marble is 0.4 across, so at 0.35 that is one with another almost straight
   * ahead of it; two side by side, as in an arch across a gap, are both the front.
   * Sending up every marble that had stopped made the whole heap at the start hop, 6,000 times a
   * race. Leaving the ones behind alone altogether brought the back of the field home seven
   * seconds later. Measured in docs/spikes/RESULTS.md.
   */
  nudgeFront: true,
  nudgeAheadBy: 0.35,
  /** How long a reset marble hangs above its checkpoint before it is released. */
  hoverSeconds: 1.5,
  hoverHeight: 0.6,
  /** With skips off, a landing that gains more than this is sent back. */
  skipOffThreshold: 2,
  /** The most of a course one skip may gain. Further than this and the marble is sent back. */
  skipCapShare: 0.25,
  /**
   * The Stage's sound (`src/sound.ts`): the levels of each bed and one-shot under one master,
   * and a compressor's threshold in dB and ratio. Not set against a stream: the build machine has
   * no ears, and what counts is how it sits under a streamer's voice in OBS.
   */
  sound: {
    master: 0.9,
    music: 0.8,
    squeeze: [-18, 4],
    roll: 0.25,
    stream: 0.16,
    sea: 0.22,
    swellHz: [0.11, 0.17],
    lap: 0.05,
    wind: 0.09,
    windHz: 760,
    drone: 0.18,
    rain: 0.07,
    thunder: 0.35,
    cannon: 0.3,
    foghorn: 0.11,
    kraken: 0.3,
    whale: 0.18,
    hiss: 0.08,
    siren: 0.06,
    howl: 0.14,
    creak: 0.035,
    flap: 0.06,
    bell: 0.12,
    bellHz: 523,
    thud: 0.22,
    pip: 0.16,
    gun: 0.4,
    horn: 0.12,
    stinger: 0.1,
    stingerHz: 392,
  },
  /**
   * The caller (`src/caller.ts`): a new leader is called once it has held the lead this long, no
   * more often than this, and not in the first seconds, when the start sorts itself out; boats
   * aground are gathered over this long into one call; a line stays up this long, or this long at
   * the least when another is waiting.
   */
  caller: {
    leadHoldSeconds: 1.5,
    leadGapSeconds: 6,
    quietStartSeconds: 6,
    groundGapSeconds: 5,
    /** On a marble course, the final leg is called when the first marble still racing is this far round. */
    finalShare: 0.85,
    lineSeconds: 3,
    lineLeastSeconds: 1.5,
  },
} as const;

export type Tuning = { -readonly [K in keyof typeof TUNING]: (typeof TUNING)[K] };
