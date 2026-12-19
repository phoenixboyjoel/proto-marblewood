# Ships: models and assets

Research notes for the SHIPS push (12 to 300 self-sailing toy boats, each carrying a viewer's
marble, on a sea with hazards and creatures). Written 2026-12-18. Not a decision; a basis for one.

**What could be checked from here, and what could not.** This machine reaches github.com,
raw.githubusercontent.com, npm and PyPI. It cannot reach kenney.nl, quaternius.com, itch.io,
poly.pizza, polyhaven.com, sketchfab, opengameart or freesound, so the licence pages on those sites
were read only through search-engine summaries, not opened. Where a claim below rests on a
secondary source it says so. The web-search budget ran out before three.js's example models,
Sketchfab's licence types and OpenGameArt's licence menu were checked; those rows are marked
**unverified**. Every licence should be confirmed by Joel against the `License.txt` inside the zip
he downloads, which is the record that counts (LICENSING sidecar).

---

## 1. Sources, one by one

### 1.1 Kenney (kenney.nl): first choice for anything it has

- **Licence:** CC0 1.0 on every 3D kit checked. The Marble Kit already in `public/kit/License.txt`
  is the same licence. Kenney's pages list "License: Creative Commons CC0" for the Pirate Kit and
  the Nature Kit ([pirate kit](https://kenney.nl/assets/pirate-kit),
  [nature kit](https://kenney.nl/assets/nature-kit), read through search summaries; mirrored at
  [OpenGameArt: pirate kit](https://opengameart.org/content/pirate-kit) and
  [watercraft kit](https://opengameart.org/content/watercraft-kit), both listed CC0, "Credit
  Kenney.nl ... this is not mandatory").
- **Pirate Kit 2.1:** about 70 files; version history "1.0, 2.0 completely remade, 2.1 added
  fortress walls"; ships, treasure, trees, rocks, fortress walls; FBX, OBJ, glTF. Whether it has a
  separate cannon, cannonball, barrel and chest **could not be confirmed** (no file list reached
  us). Run `unzip -l kenney_pirate-kit_2.1.zip` on Joel's PC.
- **Watercraft Kit:** 40+ models of boats and ships, OBJ/FBX/glTF, a 1.7 MB zip
  ([itch](https://kenney-assets.itch.io/watercraft-kit),
  [OGA](https://opengameart.org/content/watercraft-kit)). Small modern craft (speedboats, rafts,
  canoes and the like), not sailing ships; good for buoys and odd craft, check the list.
- **Nature Kit:** about 330 models: trees, rocks, stones, terrain, waterfalls, plants
  ([kenney](https://kenney.nl/assets/nature-kit)). Rocks, cliffs and palm-ish trees for islands.
- **Style fit:** exact. Same author as the Marble Kit, same one-colormap swatch texturing, so the
  wood recolouring in `src/render/dressing.ts` (`woodColormap`) carries over almost directly.
- **Animation:** none to speak of. No creatures with rigs.
- **GitHub:** the official `KenneyNL` GitHub org exists and is reachable here, but holds Godot
  starter kits (MIT code, "3D Models ... (CC0 licensed)" in their READMEs, e.g.
  [Starter-Kit-Racing](https://github.com/KenneyNL/Starter-Kit-Racing),
  [Starter-Kit-3D-Platformer](https://github.com/KenneyNL/Starter-Kit-3D-Platformer)). No
  official repo of the Pirate or Watercraft Kit was found (`KenneyNL/Pirate-Kit` does not exist).
  Unofficial re-uploads exist on GitHub; we do not use them, provenance would be a stranger's
  repo. **Joel downloads the zips.**
- **Quality ceiling:** this is the catch. Kenney's pirate ships are clean but very simple; they
  will match the track and they will not by themselves be "a big step up". Use them as props and
  as a style reference, not as the hero boat.

### 1.2 KayKit (Kay Lousberg)

- **Licence:** the free tier is CC0. Verified from the official repos' own `LICENSE.txt`:
  > License: (Creative Commons Zero, CC0) http://creativecommons.org/publicdomain/zero/1.0/
  > This content is free to use in personal, educational and commercial projects.

  ([Adventurers LICENSE.txt](https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/HEAD/LICENSE.txt),
  [Dungeon Remastered LICENSE.txt](https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/HEAD/LICENSE.txt)).
  The paid EXTRA and SOURCE tiers on itch.io were not read; the licence file inside those zips
  decides them. **The design doc does not restrict KayKit and nothing found says it should.**
- **GitHub:** official org `KayKit-Game-Assets`, reachable from here by `git clone`. Repos
  confirmed: `KayKit-Character-Pack-Adventures-1.0`, `KayKit-Dungeon-Remastered-1.0`,
  `KayKit-Medieval-Hexagon-Pack-1.0`, `KayKit-Prototype-Bits-1.0`. Guessed names for pirate or
  nature packs did not exist. Formats FBX and glTF (+OBJ for props); one 1024 gradient atlas.
- **Ships:** **no KayKit pirate, ship or ocean pack was found.** Useful bits: Dungeon Remastered
  has barrels, chests, crates; the Adventurers have 75 animations but are people, not sea life.
- **Style fit:** good. Gradient-atlas, chunkier and softer than Kenney; reads as "finished".
  Mixing would need a colour pass to the wood palette.

### 1.3 Quaternius: the design doc is right, and more so than it knew

- **What changed:** quaternius.com now has a **Quaternius Asset License (QAL) v1.0, dated
  2026-08-28** ([quaternius.com/license.html](https://quaternius.com/license.html), read only
  through search summaries, the site is blocked here). As summarised, it allows free use in
  personal, educational and commercial games without credit, but bars "extracting, repackaging,
  sublicensing, selling, or otherwise redistributing the Assets as a standalone asset, asset
  pack, stock file, template, or similar product, whether free or paid, alone or bundled". It says
  later versions do not apply retroactively.
- **Conflict on the site itself:** the FAQ and most pack pages still say CC0; the newest packs
  (reported: "Bestiary - Dungeon Monsters Kit", "Characters - Fantasy Races") say QAL. Secondary
  sources: [Coarisfinia/khovax#1954](https://github.com/Coarisfinia/khovax/issues/1954), which
  treats new quaternius.com downloads as QAL and Poly Pizza copies already labelled CC0 as CC0.
- **Does a web build "redistribute"?** Under QAL, using a model inside a game is allowed; serving
  the GLB to browsers is arguably use, not redistribution "as a standalone asset". But anyone can
  download our GLBs from the site, and the public repo would hold them. That is the grey area the
  design doc names. **Keep the rule: no new Quaternius downloads.** Older copies that were CC0
  when obtained (OGA uploads such as the 2018 [LowPoly Ship Pack](https://opengameart.org/content/lowpoly-ship-pack),
  listed CC0; [Low Poly Pirate Pack](https://opengameart.org/content/low-poly-pirate-pack), CC0,
  props) are CC0 and CC0 is irrevocable, but only with a dated record of where and when, and
  the 2018 ship pack is cruder than what we want anyway.
- **Sea life:** a [Fish Pack Animated](https://quaternius.itch.io/lowpoly-animated-fish) tagged
  shark, whale, dolphin, manta (FBX/OBJ/Blend, a swim loop each). The best free animated whale and
  shark found, but its licence today is unknown (itch page not readable here). Only if Joel finds
  a dated CC0 copy.
- **Sketchfab copy** of Quaternius's Pirate Kit carries a NoAI notice, which is not CC0 terms;
  another reason to take nothing from there.

### 1.4 Poly Pizza (poly.pizza)

- Licence **per model**: a mix of CC0 (Kenney, Quaternius re-hosts) and CC-BY (much of the
  archived Google Poly), per a 2026 guide
  ([cinevva](https://app.cinevva.com/guides/free-3d-model-sites)); not verified on the site.
- **Google Poly archive** is CC-BY 3.0: "remixable creations were published under a CC-BY 3.0
  license", attribution required
  ([Google Poly help](https://support.google.com/poly/answer/7418679); also mirrored by
  [arodic/polygone.art](https://github.com/arodic/polygone.art), CC-BY). Quality is very uneven,
  styles do not match; a credits screen would be needed. Use only as a last resort for a single
  oddity, with the credit line recorded.

### 1.5 Poly Haven

- CC0 ([polyhaven.com/license](https://polyhaven.com/license),
  [FAQ](https://polyhaven.com/faq)). Photoreal scanned models and PBR textures, wrong style for
  the boats. **Useful for**: wood textures and the playroom HDRI the design doc already lists,
  and perhaps a water-normal or foam texture. Blocked here; Joel downloads.

### 1.6 Sketchfab, OpenGameArt: **unverified in this pass**

- Both host CC0 and CC-BY models among others; each model page states its own licence. Not
  checked here (blocked, and search budget spent). Rule if used: CC0 only, or CC-BY with the
  credit line recorded; never "Standard"/"Editorial"/NoAI; record the page and date. Style is
  inconsistent; a single hero model from a stranger is the hardest thing to match.

### 1.7 Smithsonian 3D (3d.si.edu)

- Open Access items are CC0 ("CC0 only applies to copyright"), in glTF/GLB and OBJ
  ([Open Access FAQ](https://dashboard.si.edu/openaccess/faq)). They are museum scans: whale
  fossils of 150k triangles up to gigabytes. **Wrong style, wrong weight.** At most a proportion
  reference for a whale or a ship's hull.

### 1.8 Mixamo

- Adobe's terms, as quoted on its community forum, allow royalty-free use in games but not
  redistributing the raw files; "copying or redistributing the original Mixamo content on your
  personal website" is not allowed
  ([Adobe community FAQ thread](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775)).
  The Additional Terms PDF was not read. Humanoid rigs only, so no use for tentacles or whales
  anyway, and a web build exposes the files. **Do not use.**

### 1.9 glTF sample models, three.js example models

- [KhronosGroup/glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets): each
  model has its own README; many are CC-BY 4.0 (the Fox: "© 2014, tomkranis. CC BY 4.0"). Test
  content, not game art. Nothing nautical of use.
- three.js `examples/models`: the repo's MIT licence covers code; the models come from many
  authors with terms not stated alongside them. **Unverified; do not ship them.**

### 1.10 Summary table

| Source | Licence (verified how) | GitHub mirror usable here | Ships / sea | Animation | Style fit |
|---|---|---|---|---|---|
| Kenney Pirate, Watercraft, Nature | CC0 (OGA + Kenney page via search) | No official repo | Simple ships, boats, rocks, trees, treasure | None | Exact |
| KayKit (free tier) | CC0 (repo LICENSE.txt, read) | Yes, `KayKit-Game-Assets` | None found; barrels, chests | People only | Good |
| Quaternius | QAL v1.0 for new downloads, CC0 for old copies (search + GitHub issue) | No | Ships (2018), animated fish/whale/shark | Swim loops | Good |
| Poly Pizza | Per model, CC0 or CC-BY (secondary) | No | Lots, mixed | Some | Mixed |
| Google Poly archive | CC-BY 3.0 (Google help) | polygone.art | Mixed | Rarely | Poor |
| Poly Haven | CC0 (licence page) | No | No (textures, HDRI) | No | Textures only |
| Smithsonian | CC0 (FAQ) | No | Scans | No | No |
| Mixamo | Use yes, redistribute no (forum) | No | No | Humanoid | No |
| Sketchfab, OGA | Per model, unverified | No | Many | Some | Mixed |

**There is no free, CC0, style-matched source of a kraken, sea serpent, mermaid, white whale or
siren**, animated or not. Those have to be made.

---

## 2. Making them by script: the main path

The studio already does this (`tools/make-models.py`, five pieces, Blender 5.2) and `bpy` 5.3.1 is
on PyPI (Python 3.13 only), so models can be built **and rendered to a picture for review** on
this machine, with the script as source. That is the one route that is legally clean, matches the
kit by construction, and can reach whatever quality we put in. What the current script does is
the floor: boxes, one 0.025 chamfer, flat shading, Kenney swatch UVs. A hero boat needs more.

### 2.1 A toy boat that reads as a toy

The target is not a ship model but **a wooden bath-toy boat**: a thick solid hull carved from one
block, a dowel mast, a cloth or thin-ply sail, painted bands, a round hole or cup where the marble
sits. That is easier than a galleon and matches the playset.

- **Hull by lofting.** Define 5 to 9 cross-sections (a U or a flat-bottomed V) along the length,
  scaled by a plan-view curve (pointed bow, square or rounded transom) and a sheer curve (the
  deck line rising to the bow). Build them as rings of the same vertex count and bridge
  (`bmesh.ops.bridge_loops`), cap the deck. 8 to 12 verts a section is plenty.
- **Then soften, the way toys are made:** a Bevel modifier with `segments=2..3`,
  `limit_method='ANGLE'`, width ~2 to 4 % of the hull's size, `harden_normals=True` and
  weighted normals, so faces stay flat and the edges catch a highlight. One chamfer at segment 1
  (today's script) reads as cut card; two or three segments read as sanded wood. Keep the
  bevel scale-consistent across all models (one number in the script per size class).
- **Planking without polygons:** the game already draws grain in the shader
  (`src/render/grain.ts`, `aGrain`/`aPlank` attributes). Give the hull a plank index per band of
  faces as a vertex attribute and let the shader draw seams, rather than modelling planks.
  Rule 30: nothing that moves is grained, since grain is in world space; a sailing boat moves,
  so either make the boat's grain object-space (a variant of the shader) or paint it flat with
  painted stripes, which is truer to a painted bath toy anyway.
- **Sails:** a quad grid 6x8 cut to a triangle (lateen) or trapezoid, displaced by a smooth
  belly: `offset = depth * sin(pi*u) * sin(pi*v)` with the belly forward of centre, a little
  twist toward the head. Solidify to ~1 cm so it has an edge to bevel. Do the belly as a
  **shape key** (full / slack / backed) so the game can blend by wind strength in three.js
  (`morphTargetInfluences`), which a self-sailing boat will want.
- **Rigging:** do almost none. Toy boats have a mast, a boom and at most one cord. Thin lines
  alias at 720p (rule 23's view of a stream). If wanted, curves with a bevel depth of a few mm,
  converted to mesh, 4 to 6 sides.
- **The marble seat:** a cup or ring sunk in the deck, sized to the marble (0.4 across), so the
  viewer's marble, with its pattern (rule 18), is the boat's passenger and is visible from the
  race camera's steep places.
- **Variety for 300 boats** comes from parameters, not models: 3 to 4 hull shapes x 3 sail
  shapes x paint (instance colour), drawn instanced like the marbles. Keep each boat under ~600
  triangles; 300 boats at 600 is 180k, comfortable.

### 2.2 Toy materials

- Base colour from a **small palette texture** (the Kenney swatch approach already in use), not
  per-object materials, so everything batches and stays on palette. KayKit's gradient atlas is
  the same idea with soft gradients baked in.
- **Painted wood:** roughness ~0.45 to 0.6 with a slight clearcoat feel (varnish) via a lower
  roughness on painted parts than on bare wood. `MeshStandardMaterial` cannot do clearcoat;
  `MeshPhysicalMaterial` can, at a cost; a roughness split is enough.
- **Bake ambient occlusion into vertex colours** (Blender: Cycles bake to a colour attribute, or
  a cheap custom AO by ray casting in bmesh). Multiplied with the palette in the shader it gives
  the contact darkness at mast foot, deck edge and hull waterline that makes low poly look
  finished. This is the single biggest step after bevels.
- Colour discipline from rule 27: neutral tone curve, so the palette is the colour seen.

### 2.3 Creatures without a rigger

| Creature | Simplest good way |
|---|---|
| Kraken tentacle | A tapered tube (lofted rings), drawn many times instanced; bent in the vertex shader (`onBeforeCompile`, replace `#include <begin_vertex>`), curl angle growing with the vertex's distance along the tube, driven by a time uniform and a per-instance phase. Suction cups are bumps on one side. No rig, any count. ([three.js Journey: modified materials](https://threejs-journey.com/lessons/modified-materials), [recreating tentacles](https://brandwegg.github.io/posts/recreating-tentacles), [Codevember tentacles](https://clicktorelease.com/code/codevember-2016/27)) |
| Sea serpent | Same trick: a long tube following a spline, the spline animated in the shader or on the CPU (one sine wave along it); head as a separate rigid mesh at the front. |
| Whale (and the white whale) | A rigid body plus a tail that bends: either the same vertex bend on the rear third, or a 4 to 6 bone chain made by script in Blender (armature, automatic weights, an `Action` with a fluke stroke), exported as a glTF skinned mesh and played by `AnimationMixer`. Breach and dive are whole-body motions done in code. |
| Shark fin, seagull | Rigid; a gull's wings as two shape keys (up/down) blended in code. |
| Mermaid / siren | The hardest; a figure needs a human sculpting eye. As a toy: a carved wooden figurehead-style mermaid on a rock, rigid, perhaps with a tail flick by a vertex bend. A rigid toy reads better than a poorly animated figure. Commission if it must move. |
| Whirlpool, waves, tsunami, storm | Not models: water shader and effects (rule 9 says water is drawn from the simulation and simulates nothing). |

Morph targets (shape keys) and skinned meshes both export from Blender's glTF exporter and are
standard in three.js; vertex-shader bends cost nothing and suit hundreds of instances.

### 2.4 Process so it does not drift

- One script per family (`make-boats.py`, `make-sea.py`), all sizes and colours as named
  constants, rendered by the same script to a turntable sheet PNG with Eevee (bpy) for review.
- The PROVENANCE note for the existing five pieces says "AI involvement: generated ... No human
  has modelled or reworked these shapes". A script written by Claude is AI-made output under
  the studio's LICENSING §6. The **human-authorship pass** must be real for the hero pieces:
  Joel (or an artist) choosing the profiles, adjusting proportions in Blender and feeding the
  numbers back into the script, recorded with what changed. The US Copyright Office's Part 2
  report (29 January 2025) holds that prompts alone are not authorship but a human's creative
  selection, arrangement or modification of output can be
  ([copyright.gov NewsNet 1060](https://copyright.gov/newsnet/2025/1060.html)). Not legal advice.

---

## 3. AI 3D generators

| Tool | Terms found | Notes |
|---|---|---|
| Meshy | Free plan output CC BY 4.0 (credit Meshy); paid plans own output, commercial ([Meshy help](https://help.meshy.ai/en/articles/9992001-can-i-use-my-generated-assets-for-commercial-projects), [ownership](https://help.meshy.ai/en/articles/10137554-what-is-the-ownership-of-the-generated-models)) | ToS body not read |
| Tripo | Conflicting: help says under ToS 5.2.1 Tripo retains rights to free-user outputs; paid plans commercial ([Tripo help](https://www.tripo3d.ai/help/privacy-policy/how-to-use-tripo-models-commercially)) | Paid only |
| Hyper3D Rodin | Commercial export "depending on your subscription plan" ([terms](https://hyper3d.ai/legal/terms)) | Full text not read |
| Hunyuan3D (Tencent) | Community licence; **Territory excludes the EU, UK and South Korea**; >1M MAU needs a licence ([LICENSE](https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE)) | Avoid unless the studio and all users are outside those, which a public website cannot promise |
| TRELLIS.2 (Microsoft) | Code and weights MIT ([HF model card](https://huggingface.co/microsoft/TRELLIS.2-4B)); DINOv3 encoder under Meta's own licence, nvdiffrast/nvdiffrec separately licensed | Needs a big GPU; self-hosted |
| Higgsfield | A `generate_3d` tool is connected to this session; its output terms were not checked | Check plan terms before any use |

**Quality for this game:** every one of these produces dense, triangulated, auto-UV'd meshes
with baked lighting-ish textures (tens to hundreds of thousands of triangles), soft lumpy edges,
and no clean flat faces. A toy look depends on crisp planes and consistent bevels, and a 300-boat
race on instancing and tiny palettes. Retopology and repainting to the palette would be most of
the work, and then the human-authorship pass on top. **Useful as concept sketches and as
proportion references for the creatures, not as shipped meshes.** If one is used, record tool,
plan, date, prompt and what a human changed (`ai_involvement`).

---

## 4. What makes low poly look finished

1. **One palette, one texel density.** Everything coloured from the same small swatch or gradient
   atlas (Kenney colormap, KayKit 1024 gradient atlas), so nothing looks borrowed. Recolour
   imported pieces to the wood palette as `dressing.ts` does today.
2. **Bevels that catch light**, at one consistent scale, with weighted/hardened normals. Bevelled
   edges remove "that cardboard low-poly feel"
   ([Creative Bloq](https://www.creativebloq.com/how-make-low-poly-buildings-games-10123111)).
3. **Baked AO / vertex-colour shading** in creases and at contacts.
4. **Silhouette first.** Exaggerate proportions (big sail, fat hull, short mast) so the boat reads
   at 30 to 50 pixels across (rule 38's numbers for a marble). Detail that does not change the
   silhouette is wasted at that size.
5. **Restrained saturation and soft specular**: oversaturation is the common failure
   ([Game Developer: How to make low poly look good](https://gamedeveloper.com/design/how-to-make-low-poly-look-good)).
   Colour, material and light carry more than geometry
   ([Rocketbrush](https://rocketbrush.com/blog/low-poly-art-in-games)).
6. **Gradient texturing** for cheap shading variation:
   [80.lv: gradient texturing as a standard workflow](https://80.lv/articles/elevating-gradient-texturing-to-a-standard-workflow-in-blender).
7. **Motion is polish**: a bob, a heel into the wind, a sail that fills, a wake. On a stream these
   read before any modelled detail.
8. Outlines/rim light: optional; the game's current look has none and adding one changes every
   piece. Not recommended for this push.

---

## 5. Recommended strategy (ranked by quality x legal safety)

| Object | Source | Why |
|---|---|---|
| **Racing boats (the hero)** | **Scripted in Blender (`tools/make-boats.py`)**, lofted hull, 2 to 3 segment bevels, shape-key sails, baked AO, palette UVs; human pass by Joel on proportions | Nothing free matches; scales to 300 instanced; clean provenance |
| Buoys, marks, start/finish, cannons, cannonballs, barrels, chests, lighthouse | Scripted (simple lathed shapes) first; Kenney Pirate Kit pieces if the zip has them | Lathe + bevel is trivial; Kenney is CC0 and same family |
| Rocks, reefs, sandbars, islands, palms | **Kenney Nature Kit + Pirate Kit**, repainted to the palette | CC0, exact style, 330+ pieces |
| Big decorative ships (wrecks, a pirate ship cannon battery) | Kenney Pirate Kit, repainted | CC0, matches |
| Barrels, crates, chests (extra variety) | KayKit Dungeon Remastered (free tier, CC0, cloneable here) | Verified CC0, reachable from this machine |
| Kraken, serpent, whale, white whale, shark fin, gulls | **Scripted** meshes; vertex-shader bends for tentacles/serpent, script-built bone chain for the whale tail, shape keys for gulls | No CC0 style-matched animated source exists |
| Mermaid / siren | Rigid carved-toy figure, scripted plus a human sculpt pass; or commission | Hardest; AI output would need full rework anyway |
| Water, waves, whirlpool, storm, fog, lightning, tsunami | Shaders and effects, not models (rule 9) | |
| Textures (wood, water normals, foam) | Poly Haven (CC0) or procedural | |
| **Avoid** | New Quaternius downloads (QAL), Mixamo, Unity/Fab, three.js example models, Hunyuan3D, free tiers of AI tools, CC-BY Google Poly unless a credits page exists | Redistribution, territory, attribution or unclear terms |

**For Joel to download** (this machine cannot): Kenney Pirate Kit 2.1, Watercraft Kit, Nature
Kit zips into `Q:\PFS-Media\source\_thirdparty\kenney\` with sidecars, and an `unzip -l` of each
so the scripts can be told which pieces exist. KayKit can be cloned here from GitHub.

**Open questions**: whether the Pirate Kit has a cannon and cannonball; the exact Watercraft
list; the text of QAL v1.0 read first-hand; whether any Quaternius fish pack copy Joel already
holds is a dated CC0 download; Higgsfield's 3D output terms.
