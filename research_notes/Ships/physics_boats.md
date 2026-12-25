# Ships: boats as floating rigid bodies

These notes back `docs/plan-physics-boats.md`, written 2026-12-18.

**How the sources were read.** This session's network refused page fetches: gamedeveloper.com,
rapier.rs and habrador.com. Web search worked. So every external claim below comes from search
result text about the page at the URL given, not from reading the page. The Rapier facts are
different: they were read in the installed package
(`node_modules/@dimforge/rapier3d-compat`, 0.21) and in the Rust source of `rapier3d` 0.30.1.
The stability numbers are worked from standard formulas.

## 1. How games float a boat

- **Kerner, "Water interaction model for boats in video games"** (Avalanche, Just Cause 3;
  https://www.gamedeveloper.com/programming/water-interaction-model-for-boats-in-video-games
  and its part 2).
  - Buoyancy is computed per submerged hull triangle against a height field.
  - Part 2 adds viscous drag, pressure drag, a slamming force and air resistance.
  - Stability needed **strong linear and angular damping, scaled by how much of the hull is
    under water**: a barrel "would very quickly stop bouncing". This is a cheat he states
    openly.
  - Far more than 300 toys need. What to take from it is the list of terms and the damping.
- **Point "pontoons" or "probes"** are what everyone else uses:
  - Unreal's Water plugin (`BuoyancyData`: coefficient, `MaxBuoyantForce`, `BuoyancyDamp`
    on vertical velocity, `MaxWaterForce` for currents);
  - Crest's Floating Object (force points; a maximum force; drag added to the body's own);
  - the Roblox float-point scripts, Godot's buoyancy addons, Bevy's Pirate Sea Jam, and
    Photon Quantum's deterministic boat sample.
  - The recurring failures are the same everywhere: **oscillation, or sinking**. The fix is
    always damping vertical velocity, relative to the water.
  - Pirate Sea Jam: without drag a pontoon boat is "an object attached to an invisible spring".
  - Photon's sample drives the buoyancy and the water's shader from one cheap sum of sines,
    as `src/core/waves.ts` and `src/render/sea.ts` already share one.
- **Drag in the hull's frame is anisotropic**: little forward, much sideways (the keel), and
  vertical drag doubling as heave damping. An older Crest prefab had 1 forward, 2 sideways,
  3 up. No canonical numbers turned up; they are set by feel.
- **Keeping it upright**.
  - A hull is stable when its metacentric height is positive. A low weight (ballast) raises
    it and stiffens the roll.
  - Games add a capped righting torque. Stormworks players call keels "effectively cheat
    blocks".
  - Sea of Thieves snaps a ship back, and made being rocked an exaggerated hit reaction
    ("Rock the Boat"). **Capsizing is an event, not physics.**
- **Collisions between boats**: low friction and vertical sides, or boats climb each other.
- **Waves must not decide a race unseen**: Windbound drew complaints of boats jack-knifing and
  stopping dead in waves. So cap the wave forces.
- **Duck-race streams** (Duck Race, Quack the Planet, Wild River Run): the top complaint is
  ducks getting stuck. This is rule 13's dead stop.

## 2. Rapier, read in the source

- `addForceAtPoint` adds to the body's force and to its torque about the centre of mass where
  it is at the time of the call. **`resetForces` clears forces but not torques**: call
  `resetTorques` too, or the torque grows every step.
- A user force is held for the whole `world.step()`, through every internal solver substep.
  The regatta steps twice a tick (1/120 s each), so the buoyancy is recomputed before each
  step. A stale pose acts like a delay, and a delay pumps a stiff spring.
- Rapier's own damping is implicit, so it is stable. But it is the same in every direction:
  it slows sailing as much as heave, and yaw as much as roll. So it is kept as a small safety
  net, and the water's drag is a force of our own.
- The weight is lowered with `ColliderDesc.setMassProperties(mass, centreOfMass, inertia,
  frame)`.
- Sleep is turned off for boats on waves (`setCanSleep(false)`).
- Setting the velocity every tick overwrites momentum, so a floating boat is pushed by forces
  and the held states keep their own velocity.
- Each call into WASM costs something. Summing in JS and making one `addForce` and one
  `addTorque` call is the cheapest pattern, if the cost at 300 boats calls for it.
- **No published figure** for milliseconds a step at 300 bodies turned up. It is measured here
  with `npm run regatta`.
- `Math.sin` is only approximated by the ECMAScript standard. Wave sampling is the same within
  one engine on one machine, but not certainly across engines. The regatta makes no promise
  across machines now.

## 3. Numbers for this hull

The hull is 0.44 wide, 0.2 high and 1.0 long, half under water.
- **Heave**: ω = √(g/draft) ≈ 9.9 rad/s, a period of 0.63 s. ω·dt ≈ 0.08 at 1/120 s, far
  inside the explicit limit of 2.
- **Roll**: about 7.5 rad/s with the weight at mid-height, about 9.3 with ballast low.
  Pitch is about 9.4.
- **Probe placement**. Four probes at the corners make the roll about three times too stiff.
  Gauss points are better: ±0.127 across, and 0 and ±0.387 along, with weights 8/18 and
  5/18. They match the area and moments of the waterplane exactly. Worth trying if the roll
  feels wrong.
- **Damping**:
  - heave damping about 0.3 to 0.5 of critical (2·ζ·m·ω); with ζ ≈ 0.3, a dropped boat bobs
    two or three times;
  - damp vertical motion against the water's vertical velocity, not against zero, or boats
    look glued to the swell.
- **Wave orbital velocity**:
  - a surface particle of a wave of height A moves at A·ω, with ω = √(g·k);
  - for the lake's longest wave (λ 3, A 0.09) that is about 0.41 units a second;
  - ideal waves carry nothing on average. A drift downwind would have to be added on purpose
    (Stokes drift, about ω·k·A², about 0.08 here).
  - Waves shorter than the hull average out across its points, so a boat rides the swell and
    not the chop.

## 4. Tacking, or pushed by the wind

- Real toy boats:
  - Keeled pond yachts with vane steering sail upwind and go about by themselves. Model yacht
    racing has done this for a century, so a zigzag is true to a toy.
  - A toy with no keel cannot hold a course across the wind, let alone into it.
- Games: Wind Waker's Swift Sail and Assassin's Creed III's sailing take the upwind trouble
  away. Players of Sailwind complained of minutes spent on a tack.
- Spectators: broadcast sailing says a beat is hard to read. SailGP uses ladder lines.

The plan does not decide this. It builds both, measures them, and leaves the choice to Joel.
