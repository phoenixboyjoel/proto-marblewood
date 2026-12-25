# Water for Ships: rendering, shared waves, effects, budgets, toy look

Research notes for the SHIPS push (12 to 300 self-sailing toy boats on a sea, with weather and
set pieces). Written 2026-12-18. Nothing here has been built or measured in this repository.
Where a claim comes from memory rather than a source fetched today, it says so.

## 0. Where we start

- `src/render/water.ts` draws water as a flat mesh whose fragment shader slides two copies of a
  value-noise picture along the current and cross-fades them (the two-phase flow trick, see 3.6),
  with depth from an attribute, foam where the noise is high or near a wall, alpha 0.72 to 0.92,
  `depthWrite: false`, not lit. Spray is one `THREE.Points` of 4000 recycled specks updated on
  the CPU. There is no wave height, no normal, no reflection.
- `src/core/regatta.ts`: boats are Rapier bodies held flat on a level lake (`lakeHalf` 30,
  `lakeLength` 92, `lakeDepth` 0.5); hull half-size 0.22 x 0.1 x 0.5, so a boat is about one unit
  long. Boats "slide and turn but cannot tip or sink". Poses are xyz + quaternion per boat per tick.
- `src/render/stage.ts`: one `WebGLRenderer`, `NeutralToneMapping`, one shadow-casting sun whose
  shadow map is redrawn on demand, rafts and sails already drawn as `InstancedMesh`, and a GPU
  timer (`EXT_disjoint_timer_query_webgl2`) behind `?drawtime=1` (line ~1535). That timer is the
  tool for every cost question below; nothing new is needed to measure.
- Constraints carried over from CLAUDE.md that shape every choice: `src/core` never imports
  three.js (rule 1); every number in `tuning.ts` (rule 3); `PMREMGenerator.fromScene` left the
  race undrawn (rule 18); water and the background are not put through the tone curve (rule 27);
  anything lit casts and takes shadows, markers are `MeshBasicMaterial` (rule 27); the Stage
  plays the simulation at 1.41x via `stageGravity` 2 (rule 32), and draws a few ticks behind the
  newest (rule 40).

Scale: at one unit a boat, a "sea" wave that reads as a wave to a viewer is roughly 3 to 15
units long and 0.05 to 0.4 high. A storm sea can go to amplitude ~0.6 on 20-unit swells; a
tsunami is a one-off.

---

## 1. Ranked recommendation (look per cost)

| # | Technique | Look gain | Cost | Verdict |
|---|-----------|-----------|------|---------|
| 1 | **One analytic wave function (4 to 8 Gerstner waves) in `src/core/waves.ts`, mirrored in GLSL**, displacing a dense grid in the vertex shader, analytic normals | Huge: the sea moves, boats bob in agreement | One grid draw call; vertex work ~N waves per vertex | Do first |
| 2 | **Analytic shading: Schlick fresnel + sky gradient by reflected vector + stylised sun glint + depth colour from the known floor** | Huge for the "finished" feel | Pure ALU, no extra passes | Do first |
| 3 | **Boat bob/pitch/roll from 3 to 4 probes on the same function** | Huge: the thing viewers watch | 300 x 4 evaluations a tick on the CPU; or zero CPU if done in the boat's vertex shader | Do first |
| 4 | **Crest/steepness foam + toon foam pattern (Voronoi/cell lines)** | Large: reads as stylised, hides tiling | ALU | Do first |
| 5 | **Instanced wake ribbons from a ring buffer texture + instanced Kelvin-V/bow quads** | Large: every boat leaves a mark, race readable | 2 draw calls total | Phase 2 |
| 6 | **Top-down foam/disturbance render target (ping-pong, 512 to 1024 square)** sampled by the water | Large: persistent wakes, whirlpool spirals, kraken splashes all share it | 2 small passes a frame | Phase 2, if 5 is not enough |
| 7 | Weather set: height fog via `onBeforeCompile`, lerped light/sky presets, instanced rain streaks, procedural ripple rings, bolt ribbon + flash | Large for storms | Mostly ALU, 2 to 3 draw calls | Phase 2 |
| 8 | Set pieces as extra terms in the shared function: whirlpool, solitary wave/tsunami, rapids flowmap | Large, and the sim feels them | ALU | Phase 2 to 3 |
| 9 | Caustics on a visible floor | Medium, only if the water is see-through | ALU on the floor material | Optional |
| 10 | FFT ocean (Tessendorf) | Small for this look, large for a realistic one | Several full-screen-ish passes + CPU readback problem for buoyancy | Do not |
| 11 | Planar reflection (`Water.js`, `Water2.js`, `Reflector`) | Medium | Draws the scene again (twice for Water2) | Do not |
| 12 | Screen-space reflection / refraction via scene copy | Medium | Extra full-screen pass + depth texture | Do not, for now |

The path in one line: **a shared Gerstner sum in core, a single opaque-looking stylised water
material that needs no render targets, boats posed from the same function, then instanced wakes
and weather, each costed with `?drawtime=1` on and off.**

---

## 2. The sea surface

### 2.1 Sum of sines vs Gerstner vs FFT

- **Sum of sines** (GPU Gems 1 ch.1, Mark Finch): height is a sum of directional sines; the chapter
  argues this is physically grounded and pairs mesh displacement with a dynamic normal map.
  Easiest to invert (height at x,z is a direct evaluation).
  https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models
  (could not fetch today: host blocked in this session; content below is from memory and from the
  search snippets).
- **Gerstner / trochoidal waves** (same chapter; Gerstner 1802, https://en.wikipedia.org/wiki/Trochoidal_wave):
  each wave also moves points horizontally toward the crests, so crests sharpen and troughs
  flatten. This is the look that says "sea" rather than "jelly". From memory of the chapter:

  ```
  P(x,z,t) = ( x + Σ Qi Ai Di.x cos(wi Di·(x,z) + φi t),
               Σ Ai sin(wi Di·(x,z) + φi t),
               z + Σ Qi Ai Di.y cos(wi Di·(x,z) + φi t) )
  Qi = Q / (wi Ai N)     with Q in [0,1]; Q = 1 summed over N waves is the sharpest before loops
  wi = 2π / Li,  speed from deep-water dispersion: ωi = sqrt(g wi)
  ```
  Parameters past that bound make loops over crests (noted in the search results and in every
  implementation). The chapter's advice (memory): pick a median wavelength and draw the others
  from half to twice it, amplitude proportional to wavelength, directions within a cone around
  the wind. Catlike Coding's "Waves" tutorial is the clearest walkthrough of the same math,
  combining several waves and steepness: https://catlikecoding.com/unity/tutorials/flow/waves/
  (Licence of its code not checked).
- **FFT ocean** (Tessendorf, "Simulating Ocean Water", 2001). Sea of Thieves builds on it:
  "an implementation of the FFT technique described in [Tessendorf 2001]", and stylises on top,
  blending deep and sub-surface colours by view angle, sun direction and a wave-peak mask taken
  from the FFT choppiness offsets (SIGGRAPH 2018 talk, Ang, Catling, Cifariello Ciardi, Kozin,
  https://dl.acm.org/doi/10.1145/3214745.3214820 ; PDF at history.siggraph.org could not be
  fetched here). Web implementations: jbouny/fft-ocean for three.js (**MIT**, verified LICENSE,
  2014, old three.js API) https://github.com/jbouny/fft-ocean ; dli/waves (**MIT**, verified)
  https://github.com/dli/waves ; Acerola's sum-of-sines + FFT Unity project (**MIT**, verified)
  https://github.com/GarrettGunnell/Water .
  **Why not for us:** the displacement lives in GPU textures, so boats need a GPU readback
  (stalls, and latency) or a CPU FFT duplicate; it needs several render passes a frame; and it is
  realism we would then spend effort stylising away. A toy sea wants big readable swells, which
  4 to 8 hand-picked Gerstner waves give directly.

**Recommendation:** Gerstner, 4 waves for calm, up to 8 for storm, all parameters in `tuning.ts`.
Change sea state by lerping amplitude/steepness/wavelength tables over a few seconds, never by
swapping sets (a swap pops).

### 2.2 The mesh

The lake is bounded (60 x 92 units today). A single `PlaneGeometry` displaced in the vertex
shader is enough; no projected grid or clipmap is needed at this size. Vertex spacing must be
under about a quarter of the shortest wave you displace geometrically (shorter detail goes in
the normals only). For 3-unit waves that is ~0.5 to 0.75 units: a 128 x 192 grid (~49k
triangles). If the sea later becomes "endless", use 2 to 3 concentric rings snapped to grid
spacing around the camera (a poor man's clipmap; Crest uses LOD rings, MIT,
https://github.com/wave-harmonic/crest).

Set `frustumCulled = false` or give the geometry a bounding box padded by the max amplitude,
or the displaced edge vanishes at screen borders.

### 2.3 Shading without render targets

The whole look can be ALU in one fragment shader, no `Reflector`, no PMREM:

```glsl
// n: normal from the Gerstner derivatives (vertex) + 2 scrolled detail normals (fragment)
vec3 V = normalize(cameraPosition - vWorld);
float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);         // Schlick
vec3 R = reflect(-V, n);
vec3 sky = mix(uHorizon, uZenith, smoothstep(-0.05, 0.6, R.y));         // same colours as the room's light
float depth = vWaterY - floorHeight(vWorld.xz);                          // analytic: we built the floor
vec3 body = mix(uShallow, uDeep, 1.0 - exp(-depth * uAbsorb));
// Sea of Thieves-like "light through the crest": brighter, greener body where crests face the sun
float sss = pow(max(dot(V, -uSunDir), 0.0), 4.0) * clamp(vCrest, 0.0, 1.0);
body += uSubsurface * sss;
vec3 col = mix(body, sky, fres);
// stylised glint: hard-edged, not a smooth lobe, so it reads at 720p
float g = pow(max(dot(R, uSunDir), 0.0), 400.0);
col += uSun * smoothstep(0.3, 0.5, g);
```

Notes:
- **Depth colouring from the depth buffer** (Roystan's toon water, Unity; code is **public domain
  / Unlicense**, verified on IronWarrior/ToonWaterShader https://github.com/IronWarrior/ToonWaterShader ;
  tutorial https://roystan.net/articles/toon-water/) needs a depth texture of the scene behind the
  water, i.e. a depth pre-pass or `WebGLRenderTarget` with `depthTexture`. We do not need it: the
  floor of our sea is ours, so depth is a function. Same for shoreline foam: distance to an island
  or a wall is a function or a small baked distance texture.
- **Intersection foam round boats and buoys**: instead of a depth buffer, draw one instanced
  foam-ring quad per boat (and per buoy), lying on the surface at the waterline, `MeshBasicMaterial`
  style (unlit, rule 27). One draw call for 300.
- Rule 27: the current water is not lit and skips the curve. A displaced sea without lighting
  looks flat; the shading above is "lit by hand" (uniforms from `light` in `tuning.ts`), so the
  water can stay a `ShaderMaterial` outside three's lighting and still match the sun. Whether
  the sea **takes** the sun's shadow (boats' shadows on the water) is a choice: it is a strong
  toy-scale cue. It needs `#include <shadowmap_pars_fragment>` etc. or a `MeshStandardMaterial`
  patched with `onBeforeCompile`. Test both.
- **Cheap reflections without `PMREMGenerator.fromScene`:** (a) the analytic sky gradient above;
  (b) a tiny hand-made equirect or 6-face `CubeTexture` of the room (painted once, shipped as an
  image) sampled with `R`; (c) for the boats' own reflections, nothing: at stream bitrate they are
  invisible under the glint. `PMREMGenerator.fromEquirectangular` on a static image is a different
  path from `fromScene`, but since rule 18 records a failure in this family, keep (a) unless (b) is
  tested on the Stage.
- **Tone curve**: rule 27 keeps water out of the curve. Keep that; author the water colours in the
  same space the current shader uses (it writes light and lets `colorspace_fragment` convert).

### 2.4 Toon foam

- **Crest foam** from the Gerstner horizontal compression (the Jacobian; with Gerstner a cheap proxy
  is `Σ Qi Ai wi sin(phase)` which peaks on crests). Threshold it, do not fade it, for a toy look.
- **Surface pattern**: Wind Waker's foam is a cellular line pattern. Two routes found:
  Voronoi lines scrolled by a flow (Daniel Ilett, URP, https://danielilett.com/2020-04-05-tut5-3-urp-stylised-water/),
  or overlapping circles with no texture (Godot Shaders, CC0 port of a Shadertoy,
  https://godotshaders.com/shader/wind-waker-2d-water-shader-godot-4/ ; licence stated on the page,
  not checked line by line). A Wind Waker analysis: https://medium.com/@gordonnl/the-ocean-170fdfd659f1 .
  Layer the pattern twice (white lines, plus a larger darker copy), as the UNM breakdown describes:
  https://njasi.github.io/UNM-CS512-HW6/ .
- A 3x3 Voronoi in the fragment shader at 1080p over most of the screen is the most expensive thing
  in this list per pixel. Bake the cell pattern to a 256 or 512 tileable texture once (in code at
  start-up into a `DataTexture`, so nothing is a bought asset) and sample it twice with scrolled UVs.

---

## 3. One wave function for the simulation and the shader

### 3.1 Shape

```
src/core/waves.ts        (no three.js)
  export interface Wave { dirX, dirZ, length, amp, steep, phase0 }
  export class Sea {
    waves: Wave[]            // from tuning.ts, lerped between sea states
    t: number                // SIM time (ticks * dt), not the page's clock
    displace(x, z, out)      // Gerstner offset at a rest position
    heightAt(x, z): number   // height of the surface ABOVE (x,z), see 3.2
    normalAt(x, z, out)
    extras: Whirlpool[] | Swell[]  // set-piece terms, see section 5
  }
src/render/sea.ts
  - builds the GLSL from the same table: uniforms uDir[8], uK[8], uA[8], uQ[8], uPhase[8]
  - phases computed on the CPU per frame (see pitfalls) and uploaded
```

The GLSL and the TypeScript are two copies of one formula; keep them side by side in review and
add a debug view (`?sea=probe`) that draws small spheres at `heightAt` for a few points: if they
float on the drawn surface, the copies agree. This is the check, not by eye on the boats.

The tick the Stage draws is a few ticks behind the newest (rule 40). The sea's time uniform must
be the **sim time of the tick being drawn** (interpolated as the marbles are), not
`performance.now()`, or boats and sea drift apart by up to six ticks of wave motion, and the
1.41x pace of rule 32 is applied for free.

### 3.2 Height under a point with Gerstner

Gerstner moves points sideways, so `displace(x,z).y` is the height of the water that *started*
at (x,z), not the height *at* (x,z). The Godot devlog and the three.js tutorial found in search
make the same point (https://reeboolabs.itch.io/godot-water-kit/devlog/1824674/boats-on-gerstner-waves-in-godot-4-one-wave-function-in-the-shader-and-in-gdscript ,
https://www.shanebrumback.com/tutorials/threejs-gerstner-waves-buoyancy.html ). Fix with a
fixed-point iteration, 2 to 3 steps is usually enough when steepness is modest:

```ts
heightAt(x: number, z: number): number {
  let px = x, pz = z;
  for (let i = 0; i < 3; i++) {
    this.displace(px, pz, d);        // d = offset of the point that started at (px,pz)
    px = x - d.x; pz = z - d.z;      // move the guess so that px + d.x ≈ x
  }
  this.displace(px, pz, d);
  return this.level + d.y;
}
```

For buoyancy-only probes where exactness does not matter, skipping the iteration with low Q is
acceptable; the error is largest exactly on sharp crests, which is where a boat visibly sinks into
or hovers over the surface. Use the iteration.

### 3.3 Buoyancy for 300 boats

How games do it:
- **Assassin's Creed III**: per fxguide, ship flotation "is effectively determined by a bunch of
  giant buoyant spheres"; a later Ubisoft Singapore recap gives 12 spheres on the ship skeleton.
  No GDC talk located; sources are secondary
  (https://www.fxguide.com/fxfeatured/assassins-creed-iii-the-tech-behind-or-beneath-the-action/ ,
  https://www.gamedeveloper.com/design/q-a-making-waves-in-i-assassin-s-creed-iii-i- ). The same
  game reportedly spent ~70% of console resources on the ocean (designer interview,
  https://gamesbeat.com/assassins-creed-iii-interview/ ). That is a warning about ambition, not a
  budget for us.
- **Crest** (MIT, verified LICENSE) exposes a query API for buoyancy and drag; queries are batched
  and read back asynchronously from the GPU (from memory of its docs; search confirmed only "an API
  for querying the water which can be used for physics like buoyancy and drag",
  https://crest.readthedocs.io/ ).
- **Sea of Thieves**: no Rare source on buoyancy was found. Forum threads are player speculation.
- General pattern (pontoons/probes, force ∝ submerged depth at each probe, off-centre forces give
  pitch and roll): https://claudijo.itch.io/pirate-sea-jam/devlog/580422/part-2-buoyancy-and-water-dynamics .

**For Marblewood, two levels, pick by what the race needs:**

**Level A, visual only (recommended first).** Keep Rapier boats flat in xz exactly as now (the
regatta's results stay valid, rule-6 spirit: recorded results were measured on the old lake). Pose
each boat for drawing from 4 probes: bow, stern, port, starboard at the hull's half-sizes.

```
hB, hS, hP, hSb = heightAt(4 probe points)          // in the hull's yaw frame
y     = (hB + hS + hP + hSb) / 4 + freeboard
pitch = atan2(hB - hS, 2 * halfLength)
roll  = atan2(hP - hSb, 2 * halfBeam)
smooth y, pitch, roll with a critically damped spring (toy boats are light; damping hides
sampling noise and makes a hull "settle" after a wave instead of copying it)
```
This can run in either place:
- **in core, after the Rapier step**, written into the existing `poses` array (the boat then *is*
  where it is drawn, the camera's sight tests and `watched` agree, and cards/events can read
  pitch). 300 boats x 4 probes x 3 iterations x 8 waves ≈ 29k sin+cos pairs a tick. That is an
  estimate of operation count, not a measurement: measure with `npm run regatta -- --boats 300`
  step time before and after.
- **in the boat's vertex shader** (each instance evaluates the same GLSL at its 4 probes and
  builds its own matrix). Zero CPU, but the sim and the camera do not know the boat's height.
  Fine for the hull wobble; wrong for anything the race reads.

**Level B, the sea pushes (later, for storms/tsunami/whirlpool).** Add horizontal forces in core
from the same function: the surface slope under the boat (`normalAt`) times a gain gives a
downhill drift, the orbital velocity of Gerstner (`Σ ω A cos(...) D`) gives a surge on crests,
and set-piece terms (section 5) add swirl or a shove. Rapier stays 2D-ish (locked rotations, y
ignored); only the force changes. This keeps rule 13 ("anything that sails itself needs a way out
of a dead stop") checkable with the existing regatta tool, and avoids full 3D rigid-body
buoyancy for 300 bodies, which would make capsizing a physics question rather than a design one.

### 3.4 Pitfalls of a shared function

- **Float32 phase precision.** `sin(k·x - ω t)` with t in the thousands loses precision in GLSL
  float32 and the sea starts to stutter after a long session (the Stage runs race after race).
  Compute each wave's phase offset on the CPU in float64, wrap it to [0, 2π), upload per-wave
  phases, and use `sin(k·x + phase_i)` in the shader.
- **Determinism.** `Math.sin` is "implementation-approximated" in ECMAScript. The Worker and Node
  are both V8 so they agree with each other; a Stage in Firefox or Safari may differ in the last
  bits. If any race outcome depends on wave forces (Level B) and must replay identically across
  browsers (`?engine=deterministic`), use a fixed polynomial sin/cos in `waves.ts`. Level A
  (visual) does not care.
- **Same parameters, different evaluation order** gives sub-millimetre differences between CPU
  and GPU; invisible. Different *parameters* (e.g. the shader reads a uniform that was not
  re-uploaded after a sea-state lerp) is the real failure: upload the whole table every frame.
- Gerstner with summed steepness over 1 makes loops; the shader shows self-intersecting crests and
  `heightAt` stops converging. Clamp in code, not just in tuning comments.

---

## 4. Wakes, spray and particles

### 4.1 Wakes for 300 boats

Options found (all small GitHub projects, not verified beyond their READMEs/PR text; useful as
ideas, check licences before reading code):
- Stored-path shader summing wave contributions from the last 64 stern positions
  (https://github.com/senne-debacker/wake) - per pixel cost grows with boats x samples: fine for
  one player boat, **not** for 300.
- Trail data in float textures, shader finds the nearest segment
  (https://github.com/doughtnerd/TranquilityEngine/pull/223).
- Analytic Kelvin V, arms at ≈19.47° from the track (https://en.wikipedia.org/wiki/Kelvin_wake_pattern ;
  https://github.com/goldflag/ship-game/pull/455).
- Ping-pong height field (iWave-style) - true dispersion, more cost.

**Recommended for 300:**
1. **Ribbon trails, one draw call.** A `DataTexture` of 300 rows x 32 columns (RGBA float32:
   x, z, age, strength) written as a ring buffer from the boats' poses each tick (that is 38 KB a
   tick to upload; or upload only the new column with `texSubImage2D` via
   `renderer.copyTextureToTexture`/`needsUpdate` on a small texture). One `InstancedMesh` of a
   32-segment strip, 300 instances; the vertex shader reads its row, offsets each segment sideways
   by a width that grows with age, and lifts it onto the sea with the same Gerstner displacement.
   Fragment: toon foam pattern masked by age and edge. Width and opacity scale with boat speed,
   so a stalled boat leaves nothing.
2. **Kelvin V and bow wave as one instanced textured quad per boat**, parented to the hull's yaw,
   alpha from speed. 300 quads, 1 draw call. The V does not need to be physically right; it needs
   to read at 720p.
3. **Option 6 of the table (foam render target)** only if trails need to interact (cross each
   other, be swirled by a whirlpool, be erased by a wave). A 1024 x 1024 half-float ping-pong over
   the lake at ~0.09 units a texel: each frame, decay + advect by the current, then stamp boats as
   instanced points/quads into it. The sea samples it once. This is also where kraken thrashes,
   whale breaches and lightning strikes leave foam, with no new system each.

Transparency: draw wakes after the sea, `depthWrite: false`, `polygonOffset` or a lift of 0.01
to avoid z-fighting with the displaced surface.

### 4.2 Spray, splashes and particles

- The existing `Spray` uses `THREE.Points`. Point sprites have a maximum size that is
  implementation-defined (`gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)`); a big splash close to
  the camera can be clamped. I could not verify the limit on ANGLE/D3D11 (OBS on Windows); query
  it on the target machine. For large particles (bow spray sheets, crest spray, waterspout debris)
  use an `InstancedMesh` of camera-facing quads; `InstancedBufferAttribute`s for start position,
  velocity, birth time, and compute the position in the vertex shader from `t - birth` with
  gravity (closed-form ballistic). Then the CPU only writes a particle once, at birth (ring
  buffer index), not every frame like the current `Spray.update`.
- Budget particles by count, not by effect: one pool of e.g. 8k quads shared by all effects keeps
  it one draw call. Overdraw is the real cost of spray (big translucent quads near the camera),
  not the count: cap screen size in the vertex shader.

### 4.3 Whirlpool

Make it part of the shared function so boats feel it (Level B) and the sea draws it:

```
r = distance(p, C);  s = smoothstep(R, 0, r)
height  -= D * s*s                                // the funnel
foam angle: a = atan(p - C) + uSpin * t + k * log(r + 0.1)
foam    += smoothstep(0.6, 0.9, sin(a * arms)) * s   // spiral arms
sim:  tangential force = spin * s / max(r, r0); inward = pull * s
```
Rule 9 applies directly: "a swirl at one speed holds marbles in orbit for good". A whirlpool needs
an exit: spin that decays over its life, or an inward pull that ends in a "drain" that spits the
boat out downstream. Check `unfinished` with the census tool.

### 4.4 Waterspout / tornado

A tapered open cylinder (24 x 32 segments), twisted in the vertex shader (`angle += height * twist
+ t * spin`, radius wobble from 1D noise of height and time), fragment: two scrolling noise
layers, alpha falling off at the silhouette (`1 - |dot(n, V)|` inverted) and at top/bottom. Base:
a ring of spray quads from the particle pool and a foam stamp in the foam RT. Two draw calls. Lit?
No: rule 27, unlit, no shadow (a shadow from an alpha-blended mesh needs a custom depth material).

### 4.5 Big wave / tsunami

One extra travelling term in the shared function, not a mesh: a solitary wave
`A · sech²((dot(p, D) - c t - x0) / w)` added to height, with a Gerstner-like forward offset on
the front to steepen it. Crest foam from its slope; spray quads emitted on the CPU along the crest
line, which is known analytically (`dot(p, D) = c t + x0`). If a curling lip is wanted, add a
separate mesh strip riding the crest (alpha-blended, foam-textured); a true breaking wave is not
reachable with a heightfield. In the sim (Level B) the term gives every boat it passes a shove;
rule 7's spirit applies (a moving thing must not pin a boat against a wall).

### 4.6 Rapids / currents

The current `water.ts` already uses the two-phase flow cross-fade. That is the flowmap technique
from Valve (Alex Vlachos, "Water Flow in Portal 2", SIGGRAPH 2010; from memory, not fetched).
three.js has it in `Water2.js` (`flowMap`, `flowSpeed`, two offsets half a cycle apart; verified in
node_modules r187) but `Water2` also renders a `Reflector` and a `Refractor`, i.e. the scene twice
more. Lift only the flow math. For rapids on the sea, the flow vector field comes from core (the
same field that pushes boats) baked into a small texture each time it changes.

---

## 5. Weather and lighting

- **Height fog.** Patch `fog_pars_*`/`fog_fragment` via `onBeforeCompile` (per material, chaining
  existing callbacks) or globally through `THREE.ShaderChunk`. Wooden Raft's height fog adds a
  world-height term to the stock distance term: https://woodenraft.games/blog/height-fog-implementation-three-js ;
  a simpler Y-threshold version: https://tympanus.net/codrops/2026/07/10/the-sleepers-creating-an-atmospheric-webgl-experience-with-lightweight-techniques/ ;
  per-material patching pattern: https://discourse.threejs.org/t/xzfog-horizontal-distance-fog-for-three-js-top-down-isometric-games/87619 .
  Pitfall from a found PR: toggling `scene.fog` flips the `USE_FOG` define and recompiles every
  material (a hitch mid-race). Keep fog **always on** and animate density from 0. The sea's
  `ShaderMaterial` needs `fog: true` and the fog chunks added by hand.
- **Day to storm.** Lerp a small set of uniforms and light values from `tuning.ts` over 5 to 10 s:
  sun colour/intensity down, hemisphere sky to grey-blue, fog density up, sea colours desaturated,
  wave table to the storm set, foam threshold down, clear colour to the storm sky. No new lights.
  Keep the sun's direction fixed: moving it forces a shadow-map redraw every frame
  (`shadowMap.autoUpdate = false` in `stage.ts`).
- **Storm sky.** Within a playroom, "sky" is the room. Darken the room's walls (flat paint, rule 28)
  and add a slowly scrolling cloud layer as a large unlit dome or a ceiling plane with 2-octave
  noise; Sea of Thieves avoided raymarched clouds (talk abstract).
  `Sky.js`/`SkyMesh.js` (Preetham model, verified in r187) is for an outdoor horizon; it does not fit
  a room and would also fight rule 27's light.
- **Rain.** One `InstancedMesh` of thin quads (or `LineSegments`) in a box that follows the camera,
  positions wrapped with `mod()` in the vertex shader on `t`, stretched along velocity, so the CPU
  writes nothing per frame. Plus **ripple rings in the sea shader**: a cellular grid, each cell a
  random-phase expanding ring, added to the normal. Plus a grey cast. Two draw calls total.
- **Lightning.** `LightningStrike`/`LightningStorm` (yomboprime, PR https://github.com/mrdoob/three.js/pull/15397 )
  are **not in three r187** (verified: absent from `examples/jsm/geometries` and `objects` in
  node_modules); a forum post dates removal to r153. The r152 file is MIT (three.js licence) and
  could be learned from. Simpler: recursive midpoint displacement of a segment (5 to 6 levels,
  random branch at each level with small probability), drawn as a camera-facing ribbon with an
  additive core and a wider soft halo, alive ~150 to 300 ms with 2 to 3 re-strikes.
  Flash: spike the hemisphere light and the room's wall colour for 1 to 3 frames, decay over
  ~0.2 s; do not add a shadow-casting light (a second shadow map). Put a foam stamp and spray
  where it hits the sea.
  **Photosensitivity:** a game made for streams must not exceed three general flashes in any one
  second (WCAG 2.3.1, https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html ,
  from memory). Rate-limit flashes in the director, keep the flash a brightening, not a full white
  screen, and put the limit in `tuning.ts`.

---

## 6. Performance

What is known, without invented numbers:
- **OBS Browser Source** is CEF. Hardware acceleration for it arrived on Windows in OBS 22
  (https://www.shacknews.com/article/106851/obs-studio-22-brings-new-features-and-improvements-for-streaming-and-recording);
  Linux reports were of very low WebGL frame rates (https://github.com/obsproject/obs-studio/pull/1759).
  Reports conflict about whether acceleration helps, and an issue reports browser sources dropping
  to 1 to 2 fps when OBS loses focus under Windows Efficiency Mode
  (https://github.com/obsproject/obs-studio/issues/12982). The source's FPS setting should match
  the output (custom FPS 60 or 30); one user fixed judder by setting 30
  (https://obsproject.com/forum/threads/browser-source-very-slow-and-cpu-heavy.133655/). These
  are forum reports, not measurements.
- **Fill rate is the risk, not vertices.** At 1920x1080 the sea covers most of ~2.07M pixels. Every
  extra noise octave, Voronoi or texture fetch in the sea's fragment shader is paid on nearly every
  pixel, plus whatever is drawn over it translucent (wakes, foam rings, spray, rain). Rules of thumb:
  keep the sea opaque (no blending, depth write on) so boats under/behind can be early-z rejected;
  bake patterns to textures; keep per-pixel Gerstner out of the fragment shader (normals from the
  vertex shader + 2 detail normal fetches).
- **Draw calls.** Every new system above is 1 to 2 calls if instanced. The full list: sea 1, foam
  rings 1, wake ribbons 1, wake Vs 1, particles 1, rain 1, bolt 1, whirlpool 0 (in the sea),
  waterspout 2, foam RT 2 small passes. Boats and sails are already instanced. A shadow-casting
  boat costs again in the shadow pass when the shadow map is redrawn; the sea itself should not
  cast.
- **Measure** with the existing `?drawtime=1` (GPU `TIME_ELAPSED` by the card's own clock) and
  `?size=1920x1080`, each new piece on and off, at 12 and 300 boats, calm and storm. Also measure
  the Worker's step time with `npm run regatta -- --boats 300` before and after `waves.ts`.
  Then once in OBS on a streamer-grade PC with NVENC or x264 recording: a machine with a
  fast card (CLAUDE.md says this one is) is not the check.
- What other three.js projects achieved: I found no credible published numbers for "big ocean +
  hundreds of units in three.js under OBS". The three.js `webgl_shaders_ocean` example uses
  `Water.js` + `Sky.js` and publishes no budget. Several recent GitHub "full ocean" repos turned up
  in search (FFT + clouds + lightning in WebGL2/WebGPU) with no measurements; some describe
  themselves as AI-generated. Do not take them as evidence of what runs.
- Quality switches the Stage can drop under load, in order of cost saved per look lost: rain count,
  foam RT resolution (or off), wake ribbon segments 32 to 16, spray pool size, detail normal fetch,
  sea grid density.

---

## 7. What makes water read as a toy

Little of this is documented by the studios; the game references below could not be sourced for
rendering detail (searches on Toybox Turbos, Captain Toad, Astro Bot water returned no technical
breakdowns; Toybox Turbos runs on Codemasters' Ego engine and has water you can fall into, per
https://www.gamesradar.com/toybox-turbos-review/ ; Micro Machines' bath level had cars ride a
sponge across the bath, per https://m.hexus.net/gaming/news/pc/76273-codemasters-announces-toybox-turbos-modern-micro-machines/ ).
What follows is design reasoning, not sourced fact:

1. **Scale cues do most of the work.** Waves sized to the boats (not to real ships), a visible rim
   (a tub, a paddling pool, a wooden tray) on the rug of rule 28, room objects past the shore. A
   realistic sea in a playroom reads as a hole in the floor.
2. **Chunky, few, slow waves** (4 to 6 Gerstner, long period) rather than many small ones; real
   oceans' fine chop is what says "big". Fine detail in normals only, and coarse.
3. **Saturated, clean colours and hard-edged highlights**: a glossy-plastic or lacquered look
   (high fresnel floor, crisp glint, thresholded foam). Matches the warm sun and neutral curve.
4. **Foam as shapes, not noise**: rounded cell lines, foam rings round hulls, stylised wake Vs.
5. **Two directions for Joel to choose between** (a look decision, not mine; `TODO(joel)`):
   - *Painted wooden sea*: the surface is a wooden toy's carved waves, the procedural grain of
     rule 30 on it, paint over, foam as painted white crests; the waves still move. Most coherent
     with "wooden playset". Note rule 30 says nothing that moves is grained: grain placed by rest
     position (before displacement) moves with the surface and would not swim, but it is a change
     to that rule's reasoning and needs his word.
   - *Real water in a toy world*: bathwater/paddling-pool water, translucent near the rim with
     caustics on the floor of the tub (Evan Wallace's WebGL Water, **MIT** verified,
     https://github.com/evanw/webgl-water ; caustics article linked from the demo). Translucency
     costs blending and a visible floor.
6. **Tilt-shift depth of field** is a known "miniature" cue, but it is a full-screen post pass
   with a depth texture, and blur at stream bitrates turns to mush; a viewer needs to read boats and
   names (rule 23). Not recommended; scale cues achieve the same more cheaply.

---

## 8. Licences of code worth reading

| Source | Licence | Verified how |
|---|---|---|
| three.js incl. `Water.js`, `Water2.js`, `Sky.js`, old `LightningStrike.js` (r152) | MIT | `node_modules/three/LICENSE` |
| jbouny/fft-ocean (three.js FFT) | MIT | raw LICENSE fetched |
| dli/waves (WebGL FFT ocean) | MIT | raw LICENSE fetched |
| evanw/webgl-water (caustics, heightfield) | MIT | header of index.html fetched |
| GarrettGunnell/Water (sum of sines, FFT) | MIT | raw LICENSE fetched |
| wave-harmonic/crest (Unity ocean, buoyancy queries) | MIT | raw LICENSE fetched |
| IronWarrior/ToonWaterShader (Roystan toon water) | Unlicense (public domain) | raw LICENSE fetched |
| Godot Shaders Wind Waker water | page states CC0 | search snippet only |
| Catlike Coding Waves | not checked | - |
| `waternormals.jpg` used by three's ocean example | covered by three.js repo licence? not checked separately | - |

## 9. Could not verify

- The GPU Gems chapter and the Sea of Thieves PDF could not be opened (hosts blocked in this
  session: developer.nvidia.com, history.siggraph.org). Equations in 2.1 are from memory and match
  secondary sources.
- No primary source on Sea of Thieves buoyancy, on Assassin's Creed III/IV ocean beyond interviews,
  or on how BotW, Wind Waker, Captain Toad, Astro Bot, Tearaway, Kirby's Epic Yarn, LEGO games or
  Toybox Turbos render water. Wind Waker notes are fan analyses.
- OBS Browser Source GPU behaviour is from forum and issue reports; no benchmark.
- The `ALIASED_POINT_SIZE_RANGE` limit under ANGLE/D3D11.
- Operation counts in 3.3 are arithmetic, not timings.
