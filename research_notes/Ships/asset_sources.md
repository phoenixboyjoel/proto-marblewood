# Ships: asset sources to fetch (Poly Haven, Sketchfab, a few others)

A sourcing list for the SHIPS push, for Joel to download on his own PC and integrate later.
Written 2026-12-18. Read with `models_and_assets.md` (same folder), which covers Kenney, KayKit,
Quaternius, Poly Pizza and the scripted-model route; this file does not repeat it.

## How far this was checked: read this first

- **No page in this list was opened.** From this machine polyhaven.com, api.polyhaven.com,
  sketchfab.com and api.sketchfab.com are all refused by the network (curl and WebFetch both).
  Every row comes from **web-search result titles and snippets**. The URL is the one the search
  engine returned for that page; the licence, author and triangle count are what the snippet
  said. So every licence below is **from search snippet, unverified**, unless marked otherwise.
- Poly Haven is the one exception in kind, not in degree: the whole site is CC0
  ([polyhaven.com/license](https://polyhaven.com/license), already cited in
  `models_and_assets.md`), so a Poly Haven row's licence does not depend on the snippet.
- A licence on Sketchfab is set per model and an author can change it later; the licence you
  downloaded under is the one that holds. **Joel: on download, screenshot or save the licence
  line on the page and note the date**, and keep it with the file (the LICENSING sidecar).
- Rows whose licence the snippet did not show say "not shown". They are leads, not candidates.

## Licence rules for this list

The files end up in a public web build, so anyone can fetch the GLB from the site.

| Licence on the page | Use? | Why |
|---|---|---|
| CC0 | **Yes** | No conditions. |
| CC BY (CC Attribution) | **Yes, with a credit line** | Credit the author and the source. Sketchfab's own developer guidelines: CC licences "require that anyone who uses the model must credit the author and the source (Sketchfab)" ([download API guidelines](https://api.sketchfab.com/developers/download-api/guidelines), via snippet). Record, per model: title, author, URL, licence and version, date, "changes: repainted / decimated / re-rigged". |
| CC BY-SA | Avoid unless needed | Allowed commercially, but our modified model must itself be released CC BY-SA. Usable for a prop we don't mind sharing; flag before use. |
| CC BY-NC, CC BY-NC-SA, CC BY-ND | **No** | NC bars commercial use; ND bars the repaint we will always do. |
| Sketchfab Standard (paid) and "Free Standard" | **No** | The licence agreement, as quoted by search: "you can't make the asset available as a stand-alone file, and you may not distribute the 3D asset incorporated in a derivative work if the derivative work is too similar to the 3D asset" ([sketchfab.com/licenses](https://sketchfab.com/licenses), via snippet, page not opened). A GLB served from our site is fetchable as a stand-alone file. Sketchfab's store FAQ also says "regardless of license, you cannot offer others the ability to download models you've purchased" ([store licence FAQ](https://help.sketchfab.com/en/articles/16152225-store-license-usage-faq), via snippet). Epic maps Sketchfab Standard to Fab's Standard licence, which prohibits "redistributing the asset for free on a standalone basis" ([Fab EULA](https://www.fab.com/eula?lang=en), via snippet). The **full text was not read**; the conservative reading is no. |
| Sketchfab Editorial | **No** | Non-commercial / editorial use only. |
| Any model with a **NoAI** notice | **No** | Contractual: "may not be used in datasets for, in the development of, or as inputs to generative AI programs" (Sketchfab's NoAI wording, quoted in snippets). Our pipeline has Claude writing scripts over models; keep clear. |
| AI-generated models | **Flag, do not use** | Marked in the rows where the snippet said so. |
| Fan art of someone's IP | **No** | Flagged where the title gives it away (One Piece, Lord of the Rings, Siren Head, Hunter x Hunter). |

**Poly Haven "Beach Vault":** several beach HDRIs are shown on the site as locked in a vault that
opens later (snippets for `seal_point_rocks`, `ocean_view_lookout`, `blue_lagoon_sunny`,
`ingwe_beach_sunny`). They are still CC0 once released; check whether they can be downloaded yet.

## Columns

`Lic` is the licence as the snippet gave it. `Anim` is whether the page says animated or rigged.
`Tris` is the triangle count if the snippet stated one. `Fit` is style fit against the low-poly
wooden-toy look: **3** flat/stylized low poly that would repaint to the palette; **2** usable with
work (decimate, repaint, simplify); **1** photoreal or heavy, reference or background only.
Unless marked otherwise, every Sketchfab row is **from search snippet, unverified**.

---

## 1. Hero boats: toy and stylized sailboats, pirate ships, rowboats, rafts

None of these will be the 300-instance racing boat (the scripted hull in `models_and_assets.md`
§2.1 still wins on provenance, instancing and palette). They are reference, odd one-offs, and
the big decorative ships.

| # | Name | URL | Author | Lic | Anim | Tris | Fit | For | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Toy Boat | https://sketchfab.com/3d-models/toy-boat-3c96a2a3f207411987c6151e680b72d2 | Pablo88 | CC BY | no | ~5.5k | 2 | Toy boat reference, prop | Snippet: "low poly toy boat". Closest thing to the brief by name. |
| 2 | Toy Sailboat | https://sketchfab.com/3d-models/toy-sailboat-ab45c034505c4d508a99e1b296ec03b6 | theredpea | not shown ("free download") | no | ~15.9k | 2 | Toy sailboat reference | Modelled in SketchUp; likely messy topology. Confirm licence. |
| 3 | Sailboat Low Poly | https://sketchfab.com/3d-models/sailboat-low-poly-767f97af37244eed8b777b866f4e2651 | rem.yza | CC BY | no | ~4.5k | 3 | Stylized sailboat, proportions reference | "simple shapes and flat colors ... stylized ocean scenes". Best stylized sailboat found. |
| 4 | Low-Poly Sailboat | https://sketchfab.com/3d-models/low-poly-sailboat-fdf38588937242f5b85efc87e028a876 | Kenepin | CC BY | no | ~5k | 2 | Sailboat | Blender-made. |
| 5 | VELERO lowpoly - sailboat lowpoly | https://sketchfab.com/3d-models/velero-lowpoly-sailboat-lowpoly-bb52c144e79f47489b05a859b50f1656 | Harold.Llanos | CC BY | no | ~1k | 3 | Light sailboat, background fleet | Lightest sailboat found. |
| 6 | Simple Low poly Boat | https://sketchfab.com/3d-models/simple-low-poly-boat-b8684a35976c448d8eca6b11240dd85f | Jewel John | CC BY | no | ~800 | 2 | Background boat | Author calls it "very basic". |
| 7 | Low poly sailing boat | https://sketchfab.com/3d-models/low-poly-sailing-boat-8828444e0ea145328b4dcdc98d62d0de | FristiCG | CC BY (snippet: "free to use as long as the original creator page gets credited") | no | not stated | 2 | Sailboat | Confirm exact licence. |
| 8 | Mini schooner pirateship sailboat | https://sketchfab.com/3d-models/mini-schooner-pirateship-sailboat-9dc7cc2b94584ed8bfa89af668887c18 | not shown | CC BY | no | not stated | 3 | Small pirate schooner, background prop | "low-poly small sized schooner ... useful as a background prop". Author name needed for credit. |
| 9 | Stylized Pirate Ship | https://sketchfab.com/3d-models/stylized-pirate-ship-1c62191534174bf7a67470fb02b97db1 | Maksim Batyrev | CC BY | no | ~31k | 2 | Big decorative pirate ship, wreck base | PBR textures (would be replaced). Includes a few props (a barrel). |
| 10 | Pirate ship | https://sketchfab.com/3d-models/pirate-ship-8608a3835012448e88affc5ef80e8f8e | levb1ar1969 | CC BY | no | 848 | 3 | Light pirate ship, distant fleet | Author asks: "Add my name to titles". |
| 11 | Low-Poly Pirate Ship | https://sketchfab.com/3d-models/low-poly-pirate-ship-4389618ad8e548b796126a86cfe73ef2 | CasModels | CC BY | no | ~6.8k | 2 | Pirate ship | Blender-made. |
| 12 | Pirate Ship (Low Poly) | https://sketchfab.com/3d-models/pirate-ship-low-poly-d9953f66583340c4879a3770f6d09a37 | Ana Vassallo | CC BY | no | ~9.8k | 2 | Pirate ship | |
| 13 | Pirate Ship | https://sketchfab.com/3d-models/pirate-ship-712b494468464413a5bd2332597ef840 | andy_hilaire | CC BY | no | ~888 | 3 | Toy-like pirate ship | Snippet: "pirate ship ride model" (fairground ride): toy-like by nature. |
| 14 | Pirate Ship LowPoly | https://sketchfab.com/3d-models/pirate-ship-lowpoly-15aaf52d00dd4c78a984bf97ed9d7967 | Tarun_xx | CC BY | no | ~13.2k | 2 | Pirate ship | Author notes commercial use allowed. |
| 15 | Stylized Low Poly Rowboat with Paddles | https://sketchfab.com/3d-models/stylized-low-poly-rowboat-with-paddles-f2c35c716f32474e96cce3625073e6b8 | Muyaya Concept | CC BY | no (oars separate) | not stated | 3 | Rowboat hazard/prop, rowing animation by code | FBX/OBJ/GLB/Blend. Best rowboat. |
| 16 | Wooden boat (lowpoly) | https://sketchfab.com/3d-models/wooden-boat-lowpoly-8d1d0220ae854945ae04aeb242e6a4bc | Zuckergelee (@knorke) | CC BY | no | ~1.1k | 3 | Rowboat | Oarlocks and bollard. |
| 17 | Simple Low-poly Row Boat | https://sketchfab.com/3d-models/simple-low-poly-row-boat-70f320ab009a4c7091daa0366217dd1f | martin.s.stoller | CC BY | no | ~1.6k | 3 | Rowboat | |
| 18 | Row Boat | https://sketchfab.com/3d-models/row-boat-d163bf57f22f430b96118b174b12a2d8 | Grifle | CC BY | no | ~384 | 3 | Very light rowboat | |
| 19 | Low-Poly Rowboat | https://sketchfab.com/3d-models/low-poly-rowboat-03be66684c9e4d47846696c9d0089c30 | Cas_Models | CC BY | no | ~1.5k | 3 | Rowboat | |
| 20 | Wooden Boat | https://sketchfab.com/3d-models/wooden-boat-627ba38e06aa4536b90706a8626c74d4 | donnichols | CC BY | no | ~8.8k | 2 | Old rowing boat with paddles | ~2,800 downloads. |
| 21 | Wooden Raft - Low Poly | https://sketchfab.com/3d-models/wooden-raft-low-poly-7cb433ac65c04688858398e404056931 | Le Moustick | CC BY | no | not stated | 3 | Raft | |
| 22 | Raft | https://sketchfab.com/3d-models/raft-4f639b65ace0414d812286df24e42c09 | oxxycodone | CC BY | no | ~452 | 3 | Raft | |
| 23 | Paper boat | https://sketchfab.com/3d-models/paper-boat-a6044b7158d249d6be65636a84853302 | vlad_rytikov | not shown | no | ~96 | 3 | Paper boat (a toy idea that fits the playroom) | Confirm licence. Trivial to remake by script. |
| 24 | Cartoon Paper Boat | https://sketchfab.com/3d-models/cartoon-paper-boat-263c5c3fd3ba4770bf580bc1a89c4cc3 | Kagelok | not shown | no | not stated | 3 | Paper boat | Confirm licence. |
| 25 | Ship Pinnace (Poly Haven) | https://polyhaven.com/a/ship_pinnace | not shown | CC0 | rigged | ~184k | 1 | Reference only | Photoreal and far too heavy. |
| 26 | Dutch Ship Medium (Poly Haven) | https://polyhaven.com/a/dutch_ship_medium | not shown | CC0 | no | ~69k | 1 | Reference, distant backdrop | Photoreal. `dutch_ship_large_01`, `dutch_ship_large_02` likewise. |

Rejected: "Pirate Lotr Ship" (Mitro123, a Lord of the Rings ship by its title), "Big wooden boat
from Hunter x Hunter" (fan art), "Low Poly Seamless Animated Pirate Flag" and "Stylized Low Poly
Pirate Ship Pack" by Raging Rocket (Sketchfab Store, paid Standard licence).

## 2. Sails and flags

| # | Name | URL | Author | Lic | Anim | Tris | Fit | For | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 27 | Animated Flag Lowpoly | https://sketchfab.com/3d-models/animated-flag-lowpoly-65754606bcc545f39911b1207e611424 | 00amza | CC BY | yes, 6-bone seamless loop | 160 | 3 | Team/viewer flags on masts, finish flags | FBX/GLB; texture swappable. Best pick: one draw per flag, any texture. |
| 28 | Pirate Flag animated | https://sketchfab.com/3d-models/pirate-flag-animated-e6b2c8a5be864ad6afba3bdfdde1aff2 | SusanKing (@krolzuzannapl) | CC BY | yes | ~5.1k | 2 | Pirate flag | Needs back faces drawn. Heavy for a flag. |
| 29 | Pirate Flag | https://sketchfab.com/3d-models/pirate-flag-0e2a0b5032f94984ba09c20cabc50e55 | EndingSoon | not shown | not stated | not stated | ? | Lead only | Confirm licence. |

Rejected: "Straw hat pirate's flag" (One Piece). Sails: nothing found worth taking; the
shape-key sail in `models_and_assets.md` §2.1 is the route.

## 3. Cannons

| # | Name | URL | Author | Lic | Anim | Tris | Fit | For | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 30 | Low Poly Pirate Assets | https://sketchfab.com/3d-models/low-poly-pirate-assets-6cc11f23f16043efbc69417bd5b96f5a | iedalton | CC BY | no | not stated | 3 | Cannons (also muskets, swords) | Best Sketchfab cannon lead. |
| 31 | Low poly canon | https://opengameart.org/content/low-poly-canon | not shown | CC0 (OpenGameArt) | no | not stated | 3 | Pirate cannon | Not Sketchfab, but CC0. Blender model. |
| 32 | Low poly cannons on wheels | https://trainedeye.itch.io/low-poly-cannons-on-wheels | trainedeye | CC0 1.0 (itch.io page per snippet) | no | not stated | 2 | Cannon, wheels | Materials are Poly Haven's (CC0). itch.io not reachable here. |
| 33 | Cannon 01 (Poly Haven) | https://polyhaven.com/a/cannon_01 | James Ray Cock (model, texture), Yann Kervran (rig) | CC0 | rigged | ~41k | 1 | Reference | Photoreal colonial ship cannon. |

## 4. Buoys and markers

| # | Name | URL | Author | Lic | Anim | Tris | Fit | For | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 34 | Low-Poly Buoy | https://sketchfab.com/3d-models/low-poly-buoy-8e7797a922304f7aab23ffe534a47839 | TepidGames | CC BY | no | 384 | 3 | Course buoys | Red top, white base. .blend only. Best buoy; also trivial to script (lathe). |
| 35 | Low Poly Ocean Buoy | https://sketchfab.com/3d-models/low-poly-ocean-buoy-e094ffeaea6f43c7a952bc8a66db22be | IdkCallMeJunia | CC BY | no | ~15k | 2 | Big marker buoy | Counts on the page conflict. |
| 36 | Stylized Low Poly Lifebuoy (Game Ready) | https://sketchfab.com/3d-models/stylized-low-poly-lifebuoy-game-ready-1cbc373d57e9471ab04f9e53949911d1 | Muyaya Concept | CC BY | no | ~100 | 3 | Life ring props, pickups | |
| 37 | Lifebuoy (low poly) | https://sketchfab.com/3d-models/lifebuoy-low-poly-c74a308a4e20451295c496647a0422eb | Akimkhan | CC BY | no | ~1.5k | 2 | Life ring | |
| 38 | Duck Buoy - Voxel 32x32 | https://sketchfab.com/3d-models/duck-buoy-voxel-32x32-76d44a7d3fbb4fa991031ec4d1e2b565 | Max3nce_3D | not shown | no | not stated | 2 | A rubber-duck buoy suits a bath-toy sea | Voxel style clashes; the idea is the find. Confirm licence. |
| 39 | Ocean Buoy (Poly Haven) | https://polyhaven.com/a/ocean_buoy | not shown | CC0 | no | not stated | 1 | Reference for a cage buoy with light and bell | Photoreal. |
| 40 | Lateral Sea Marker (Poly Haven) | https://polyhaven.com/a/lateral_sea_marker | not shown | CC0 | no | not stated | 1 | Reference for channel markers | Photoreal. |
| 41 | Lifebuoy (Poly Haven) | https://polyhaven.com/a/lifebuoy | not shown | CC0 | no | not stated | 1 | Reference | Photoreal. |

## 5. Lighthouse

| # | Name | URL | Author | Lic | Anim | Tris | Fit | For | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 42 | Low-Polly Lighthouse | https://sketchfab.com/3d-models/low-polly-lighthouse-efc08602dbff41d28ab59d29b36fdb05 | LimanOff | CC BY | no | ~294 | 3 | Lighthouse on an island | Lightest found. |
| 43 | Lighthouse, Low Poly | https://sketchfab.com/3d-models/lighthouse-low-poly-8cbfa6920c8e45a9a9abf37adb74dbf8 | FLAREMEDIA | CC BY | no | ~1k | 3 | Lighthouse | Best balance of detail and weight. |
| 44 | Low-Poly Lighthouse | https://sketchfab.com/3d-models/low-poly-lighthouse-e69e14f6308e4ff4a2175e20eed13761 | Kaniksu | CC BY (but tagged "cc0") | no | not stated | 3 | Lighthouse | Licence field and tags conflict: take the licence field (CC BY) unless the page says CC0. |
| 45 | Low Poly Lighthouse | https://sketchfab.com/3d-models/low-poly-lighthouse-0378c7a62e5f446f80c6514bf47b76d4 | MisterH (@TGVMisterH) | CC BY | no | ~10.4k | 2 | Lighthouse | |
| 46 | Cartoony lighthouse | https://sketchfab.com/3d-models/cartoony-lighthouse-1e88f06c6e164f91b7d1a458bd457ad5 | not shown | not shown | no | not stated | 3 | Lighthouse on a cube island (toy-like) | Confirm licence. |
| 47 | Low-Poly Lighthouse Scene (OpenGameArt) | https://opengameart.org/node/177949 | ultr4vis1tor | CC0 | no | not stated | 3 | Lighthouse scene | URL is the OGA node the search returned beside the summary of this CC0 scene; **match of URL to title not certain**. Author asks for credit, not required. .blend, ~1.6 MB, dated 2025-06-30. |

Rejected: "Low Poly Lighthouse Scene" by libblekibble (NoAI notice). "Lighthouse in the sky"
(also sold on CGTrader; licence unclear).

## 6. Rocks, reefs, coral

| # | Name | URL | Author | Lic | Anim | Tris | Fit | For | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 48 | Rocks - Low Poly Medieval, CC0 | https://sketchfab.com/3d-models/rocks-low-poly-medieval-cc0-7aa298b830fc4d6eafa1980adfe0f5cf | Avramania | **CC0** | no | 236 | 3 | Rocks, reefs, sandbar edges | Flat shaded, 1 unit = 1 m. Page links "all 189 free models in one download" from the same author: check those for more CC0 props. **Best CC0 Sketchfab find.** |
| 49 | Low poly rocks | https://sketchfab.com/3d-models/low-poly-rocks-b38c8fd9e36a49ef80cc135acc9b0865 | Joe McDowall (@joboto) | CC BY | no | not stated | 3 | Rocks | Untextured, so repaints cleanly. |
| 50 | Low Poly Rocks | https://sketchfab.com/3d-models/low-poly-rocks-9823ec262054408dbe26f6ddb9c0406e | Michael Hooper | CC BY (one snippet; another did not say) | no | not stated | 3 | Rocks | Confirm licence. |
| 51 | LOW POLY ROCK ASSET PACK | https://sketchfab.com/3d-models/low-poly-rock-asset-pack-839cbd60bf0245dea89285ffef1409c8 | TANDA (@davidreal2003) | CC BY | no | not stated | 3 | Rocks | |
| 52 | Lowpoly coral | https://sketchfab.com/3d-models/lowpoly-coral-864594b70b6740efa479f259de547fbc | assetfactory | not shown (the same author's coral pack is "Free Standard") | no | ~8.9k | 2 | Reef coral | Probably Free Standard like the pack; if so, **not usable**. |
| 53 | Low poly red coral | https://sketchfab.com/3d-models/low-poly-red-coral-2135043d1e9c45919cfba5011c5a6cae | assetfactory | not shown | no | not stated | 2 | Reef coral | As above. |
| 54 | Coral Reef | https://sketchfab.com/3d-models/coral-reef-9492bf6c1ab7471f99a87a32d21f12fe | libblekibble | CC BY | no | ~172k | 1 | Reference for a reef layout | Too heavy. Same author put NoAI on another model; check this page for it. |
| 55 | Boulder 01 (Poly Haven) | https://polyhaven.com/a/boulder_01 | not shown | CC0 | no | not stated | 1 | Reference / texture source | Photoreal. |
| 56 | Coast Rocks 05 (Poly Haven) | https://polyhaven.com/a/coast_rocks_05 | not shown | CC0 | no | not stated | 1 | Reference | Limestone with seaweed. Also `coast_rocks_03`, `rock_07`, `rock_09`. |

Rejected: "Low Poly Rocks" by Cosmo and "Lowpoly Coral Pack" by assetfactory (both "Free
Standard"), "Coral Rock" by oimolloy (~998k triangles).

## 7. Islands, sandbars, palm trees

| # | Name | URL | Author | Lic | Anim | Tris | Fit | For | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 57 | Low Poly Tropical Island Pack | https://sketchfab.com/3d-models/low-poly-tropical-island-pack-free-download-d0b0b16a0afc4537b0abaec4956b577d | Jackooooooooooooo | CC BY | no | not stated | 3 | Island, modular palms (straight and curved), small boat, rocks | Untextured: repaints straight to the palette. **Best island pick.** |
| 58 | Stylized Pirate Island Pack | https://sketchfab.com/3d-models/stylized-pirate-island-pack-low-poly-3d-assets-77d8d91e3fb14ef289850bc59d8683d6 | CG Lads | CC BY | no | not stated | 2 | Ships, docks, huts, palms | Bigger set; check style. |
| 59 | Low poly island | https://sketchfab.com/3d-models/low-poly-island-25e95bdd153b4e00afc8c586e38fb2e0 | alex.yefremov | CC BY | no | not stated | 3 | Island with stones | |
| 60 | Free Low Poly Simple Island | https://sketchfab.com/3d-models/free-low-poly-simple-island-4869ef6cd10347d7b6a4b904f60b7eb7 | arlosgrass | not shown | no | not stated | 3 | Island | Confirm licence. |
| 61 | Palm Tree Low Poly | https://sketchfab.com/3d-models/palm-tree-low-poly-6198f5dd302644a2bc5e1d31fef46fb0 | Connor_Appleton | CC BY | no | ~1.1k | 3 | Palm | |
| 62 | Palm tree Low Poly game ready | https://sketchfab.com/3d-models/palm-tree-low-poly-game-ready-5099e0d22c94437c9903079ec20ed08e | Valykor | CC BY | no | low (not stated) | 3 | Palm | Untextured. |
| 63 | Low Poly Palm Tree | https://sketchfab.com/3d-models/low-poly-palm-tree-58f448209beb43659e95ca0e1ad59ac2 | eucalyp555 | CC BY | no | not stated | 2 | Palm | Procedural textures (would be baked/replaced). |
| 64 | Palm tree for island | https://sketchfab.com/3d-models/palm-tree-for-island-baa6c8dd65d04ae59f59f86461b1be9c | ssavage2024 | CC BY | no | not stated | 2 | Palm with coconuts | |

Rejected: two palm trees by a user whose handle is a slur; not something the studio credits.

## 8. Wrecks, barrels, crates, treasure

| # | Name | URL | Author | Lic | Anim | Tris | Fit | For | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 65 | shipwreck low poly | https://sketchfab.com/3d-models/shipwreck-low-poly-dc14bf79a89042b097f04ab83102e856 | compost the second | CC BY | yes (rigged, animated sail) | ~4.7k | 3 | Wreck hazard | **Best wreck pick.** |
| 66 | Low Poly Ship Wreck | https://sketchfab.com/3d-models/low-poly-ship-wreck-cfeabbb43b564bd19451c2851731c72e | Martintiger4 | CC BY | no | ~7.2k | 2 | Wreck | |
| 67 | Low-Poly Shipwreck | https://sketchfab.com/3d-models/low-poly-shipwreck-a7f37a8588c747a3ac040bd362703951 | CatgirlNotLive | not shown | no | ~3.5k | 3 | Wreck with surroundings | Confirm licence. |
| 68 | Low Poly Treasure Chest Set | https://sketchfab.com/3d-models/low-poly-treasure-chest-set-8531db503d434c5fb2a52b9e9dd64858 | fongoose | CC BY | no | 384 | 3 | Treasure pickups | |
| 69 | Low Poly Treasure Chest | https://sketchfab.com/3d-models/low-poly-treasure-chest-b9bbd551360443ae920f189d241d4734 | dmitry.porotnikov | CC BY | no | 646 | 3 | Treasure | |
| 70 | Treasure Chest | https://sketchfab.com/3d-models/treasure-chest-790ad1544ccb4e2ebe3cce4fd32aeec4 | duck123acb | not shown | yes (open/close) | not stated | 3 | Treasure that opens | Confirm licence. |
| 71 | Pirate Asset Pack | https://sketchfab.com/3d-models/pirate-asset-pack-a9661a58bf70442a970b353489f8fe02 | FSkala | CC BY | no | not stated | 3 | Chest, sabre, rum bottle | |
| 72 | Treasure Chest (Poly Haven) | https://polyhaven.com/a/treasure_chest | Rico Cilliers | CC0 | no | ~103k | 1 | Reference | Smugglers Cove collection. |
| 73 | Wooden Crate 01 / 02 (Poly Haven) | https://polyhaven.com/a/wooden_crate_01 , https://polyhaven.com/a/wooden_crate_02 | not shown | CC0 | no | ~7k / ~5k | 1 | Floating debris reference | Photoreal. |
| 74 | Wooden Barrels 01 (Poly Haven) | https://polyhaven.com/a/wooden_barrels_01 | not shown | CC0 | no | not stated | 1 | Floating barrels reference | Photoreal. The Smugglers Cove collection (https://polyhaven.com/collections/smugglers_cove) is "a 17th century, tropical and nautical themed asset pack including props, plants and ships", 104 pieces, all CC0 on Poly Haven. |

Rejected: "Shipwreck" by MarkusProud (CC BY-NC), "Treasure Chest Stylized" by cordu (CC BY-NC).

## 9. Creatures

| # | Name | URL | Author | Lic | Anim | Tris | Fit | For | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 75 | Kraken / Kraken v2 (profile) | https://sketchfab.com/lawtrigg | lawtrigg | not shown | v2 "Animated" | not stated | ? | Kraken | Profile lists a downloadable "Kraken" and an animated "Kraken v2". Model page URL not returned. Lead only. |
| 76 | Low Poly Tentacle | https://sketchfab.com/3d-models/low-poly-tentacle-3d2739835bde4ef190188b3825d1e2ff | Emma-Lie Kamping (@Ellemieke25) | CC BY | no | 567 | 3 | Kraken tentacle, shader-bent and instanced | Fits the vertex-bend plan in `models_and_assets.md` §2.3. |
| 77 | Tentacle Arm | https://sketchfab.com/3d-models/tentacle-arm-edf8f110d807491bb8ba2ae8c3f1d348 | RavenBlox | CC BY | no | 216 | 3 | Tentacle | Very light. |
| 78 | Tentacle | https://sketchfab.com/3d-models/tentacle-007847ced64b4a3dabcbab6c40da6097 | leunamanuelgc | not shown | no | not stated | 2 | Tentacle | 2K PBR maps; ~2,200 downloads. Confirm licence. |
| 79 | Blue Ringed Octopus - Inktober Day 1 | https://sketchfab.com/3d-models/blue-ringed-octopus-inktober-day-1-ac85becda709471494d049ab346136f0 | not shown | CC BY | tagged animated (unconfirmed) | 668 | 3 | Small octopus, kraken stand-in | Check the animation is in the download. |
| 80 | Sea-Dragon | https://sketchfab.com/3d-models/sea-dragon-fc85d8300da44070891f0839c204567c | Jenosuke | CC BY | yes: attack, idle, move, death | ~2.2k | 3 | Sea serpent | **Best serpent pick.** |
| 81 | Sea monster animated | https://sketchfab.com/3d-models/sea-monster-animated-eef3cd2ece654265aaf0dcf9ea27cd53 | charliecatling | CC BY (one snippet; another said the line was cut off) | yes, swim | ~16k | 2 | Sea monster | Confirm licence. |
| 82 | Deep Sea Serpent | https://sketchfab.com/3d-models/deep-sea-serpent-bdd3f759b30a4f8287720e4bf15a2693 | Zuyura | not shown; listed as "3D model by", maybe not downloadable | yes, 2 swim | ~3.1k | 2 | Serpent (voxel style) | Lead only. |
| 83 | Sperm Whale - animated - marine mammals series | https://sketchfab.com/3d-models/sperm-whale-animated-marine-mammals-series-37dd875ead1b44318b682a978ed53983 | nolanfa | not shown (series siblings are CC BY) | yes, several | 634 | 3 | White whale (repaint white) | **Best whale pick** if the licence is CC BY. |
| 84 | Humpback Whale - animated - marine mammals series | https://sketchfab.com/3d-models/humpback-whale-animated-marine-mammals-219ed629c9394d869bbf19d443188423 | nolanfa | CC BY | yes | 618 | 3 | Whale | Shares an armature and animations with 83 and 85. |
| 85 | Dolphin - animated - marine mammals series | https://sketchfab.com/3d-models/dolphin-animated-marine-mammals-series-f4abb460956240f98b7a6f19cc3037a1 | nolanfa | CC BY | yes: swim, jump, splash, turn, breathe, idle, eat, hurt, attack, die | 738 | 3 | Dolphins leaping beside the fleet | **Best dolphin pick.** |
| 86 | Albino Sperm Whale | https://sketchfab.com/3d-models/albino-sperm-whale-1432dd79b3f340e6818d67e841cd06a2 | MysticKoko | not shown; "3D model by", maybe not downloadable | no | 192 | 3 | White whale | "inspired by the tale of Moby Dick". Lead only. |
| 87 | Low Poly Whale | https://sketchfab.com/3d-models/low-poly-whale-7b60f07c0c5c47ccbea6cce1540ebbbc | danzstar | CC BY | no | ~306 | 3 | Whale | "feel free to use this in projects". |
| 88 | Sperm Whale | https://sketchfab.com/3d-models/sperm-whale-5cd0c0d547c54f6b89be1dbfbe8f94f7 | Tkurks_Creations | CC BY | no | ~1.2k | 2 | Whale (blocky, Blockbench) | |
| 89 | Finn the Shark | https://sketchfab.com/3d-models/finn-the-shark-c60933a54ffd4a21a5853592daf19d55 | xeladoesart | CC BY | not stated | not stated | 3 | Shark / shark fin | "low poly stylised shark". |
| 90 | Low Poly Dolphin | https://sketchfab.com/3d-models/low-poly-dolphin-3a7112396c7642df9201094a9b3634b0 | mano1creative | CC BY | yes, rig and swim cycle | ~172 | 3 | Dolphin, many instances | |
| 91 | Sea Turtle Lowpoly Animated | https://sketchfab.com/3d-models/sea-turtle-lowpoly-animated-ea29d144296245c4bab3484575f2ffca | kenchoo | CC BY, derivative | yes | not stated | 2 | Turtle | Credit **both** kenchoo and the original "Sea turtle" by C.J..Goldman (CC BY). |
| 92 | Low-Poly Seagull (with Animation & Rigged) | https://sketchfab.com/3d-models/low-poly-seagull-with-animation-rigged-985024328902444c8270c0f09acc897e | simonaskLDE | CC BY | yes | ~580 | 3 | Gulls | **Best gull pick.** |
| 93 | Low-poly Seagull | https://sketchfab.com/3d-models/low-poly-seagull-7f16c26621d4475a8ae4e2603286a3e1 | anadaren | CC BY | no | ~756 | 3 | Gulls | |
| 94 | Seagull Low Poly | https://sketchfab.com/3d-models/seagull-low-poly-a9f5426fa3a949beb18289131c8f1dda | micaelsampaio | CC BY | no | ~1.1k | 3 | Gulls | |
| 95 | Flying Seagull | https://sketchfab.com/3d-models/flying-seagull-07dde3ea7d9048588d3c4edfd37ac20d | The lighthouse keeper (@geminga) | **CC BY-SA** | yes, 3 clips | not stated | 3 | Gulls | Share-alike: our edited gull would have to be CC BY-SA. Second choice. |
| 96 | Mermaid (Game Ready) | https://sketchfab.com/3d-models/mermaid-game-ready-028b1921a8944b58b7c7bb7cd4b134a7 | Sharpsterman | CC BY | no | ~61.7k | 1 | Siren on a rock (reference) | Realistic and heavy. |
| 97 | Mermaid | https://sketchfab.com/3d-models/mermaid-30534d0eff154f73b5afc16f90b4eb4b | CharlieCatling | CC BY | yes, rigged | ~103.8k | 1 | Reference | Heavy. |

Rejected: "Seagull" by kenchoo (commercial use only by buying on Fab), "Seagull" by Dayvable
(NoAI), "Seagull - Animated Low Poly", "SeaTurtle - Animated Low Poly" and "Shark - Animated Low
Poly" by WildPoly3D (CC BY-NC; commercial only via Patreon), "Model 9A Blacktip Shark" (CC BY-NC),
"Fin whale" (CC BY-NC), "Sea Serpent" by ArachnoBoy (CC BY-NC-SA), "Sea Dragon Lowpoly" by
LukasSI (NoAI), "Abyssal siren" and the siren "mermaid portrait" (**AI-generated**, per snippet),
every "Siren Head" model (someone else's creature), "Free Mermaid" by 3DKeneisha (~211k, rig sold
separately on Gumroad), "Rigged Mermaid" by PBR3D (Store).

## 10. Weather and FX helpers

| # | Name | URL | Author | Lic | Anim | Tris | Fit | For | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 98 | Clouds low poly | https://sketchfab.com/3d-models/clouds-low-poly-ec0f02c154354a8c93f727ce896ef2ad | Derpy CG (@willbotstudios) | **CC0** | no | not stated | 3 | Storm clouds, fog banks over the sea | **Best CC0 pick** in the list after the rocks. |
| 99 | Low-Poly Clouds pack | https://sketchfab.com/3d-models/low-poly-clouds-pack-2298341e0585451e83aa2a363f5949bf | Mahdi.G | CC BY | no | not stated | 3 | 17 clouds | |
| 100 | Cloud Low Poly #01 | https://sketchfab.com/3d-models/cloud-low-poly-01-1f7e39b63dea47bcaf6f888f34b02a80 | Game Green | CC BY | no | 924 | 3 | Cloud | |
| 101 | Low poly clouds | https://sketchfab.com/3d-models/low-poly-clouds-f653f67c8ea34b7b8f3dae162b7fff0f | jesus397 | CC BY | no | not stated | 3 | 4 clouds | |
| 102 | Tornado - Low Poly Stylized Vortex | https://sketchfab.com/3d-models/tornado-low-poly-stylized-vortex-c47fed4bef75417e9dd056a2f75b23fc | Jimmy Johansson | CC BY | not stated | ~1.3k | 3 | Hurricane / waterspout; a whirlpool by flipping it | Made for a board game: toy-like. |

Nothing usable found for lightning, whirlpool, waves or a tsunami as models; per rule 9 those are
shaders and effects anyway. Rejected: "Low Poly Cloud" by Hyungjung Kim (CC BY-NC).

## 11. Poly Haven HDRIs (all CC0)

HDRIs are fine for any style: they light the scene and need not be seen. The Stage stands in a
playroom (rule 28), so the playroom HDRI is the main one; the sky HDRIs are for a sea-only
look or for reflections on the water.

| # | Name | URL | Author | Res | For | Notes |
|---|---|---|---|---|---|---|
| H1 | Empty Play Room | https://polyhaven.com/a/empty_play_room | Greg Zaal | 24K | **The one the design doc names.** Room light and reflections for the playroom | Exists (search title "Empty Play Room HDRI • Poly Haven"). "sparse room with morning sun and fluorescent fixtures, medium contrast - carpeted floor, table tennis, curtains, brick and warm wood surfaces". |
| H2 | Approaching Storm | https://polyhaven.com/a/approaching_storm | not shown | 16K | Storm leg | Partly cloudy, low contrast, over a grassy park. |
| H3 | Quarry Cloudy | https://polyhaven.com/a/quarry_cloudy | not shown | 20K | Storm / gloom | "gloomy, low-contrast ... looming storm". Darkest found. |
| H4 | Seal Point Rocks | https://polyhaven.com/a/seal_point_rocks | not shown | 24K | Storm at sea | Rocky shore, storm clouds, sea spray, **a lighthouse**. Beach Vault: may be locked. |
| H5 | Overcast Soil (Pure Sky) | https://polyhaven.com/a/overcast_soil_puresky | not shown | 16K | Overcast / fog, sky only | Ground removed. |
| H6 | Kloofendal Overcast (Pure Sky) | https://polyhaven.com/a/kloofendal_overcast_puresky | not shown | 24K | Overcast, sky only | Cool diffuse light. |
| H7 | Cloudy Cliffside Road | https://polyhaven.com/a/cloudy_cliffside_road | not shown | 16K | Overcast over the ocean | Calmer. |
| H8 | Kloofendal 43d Clear | https://polyhaven.com/a/kloofendal_43d_clear | not shown | not shown | Sunny, clear | |
| H9 | Kloofendal 48d Partly Cloudy | https://polyhaven.com/a/kloofendal_48d_partly_cloudy | not shown | not shown | Sunny, some cloud | |
| H10 | Blue Lagoon Sunny | https://polyhaven.com/a/blue_lagoon_sunny | not shown | 24K | Sunny sea | Clear blue sky, hard midday sun. Beach Vault: may be locked. |
| H11 | Zula Beach | https://polyhaven.com/a/zula_beach | not shown | not shown | Sunny beach | Possibly vaulted. |
| H12 | Secluded Beach | https://polyhaven.com/a/secluded_beach | not shown | 16K | Sunny sea reflections | |
| H13 | Witsand Rocky Beach | https://polyhaven.com/a/witsand_rocky_beach | not shown | 24K | Surf at low tide | |
| H14 | Rogland Clear Night | https://polyhaven.com/a/rogland_clear_night | not shown | not shown | Night race, if one is wanted | |

Category pages for Joel to browse: [Coast & Water](https://polyhaven.com/hdris/coast-water)
(~154 HDRIs), [Pure Skies](https://polyhaven.com/hdris/pure-skies) (~59),
[Overcast](https://polyhaven.com/hdris/outdoor/overcast), [Interiors](https://polyhaven.com/hdris/interiors).

## 12. Poly Haven textures (all CC0)

Textures and HDRIs are where Poly Haven fits this game. Note rule 30: the wood grain is drawn in
the shader and the course has no texture coordinates, so a wood texture is most useful as a
**reference for the grain shader's colours and as the rug/floor/wall of the room**, not as a map
on the track. A photo texture on a 0.4-unit toy also aliases at stream resolution; use 1K.

| # | Name | URL | For | Notes |
|---|---|---|---|---|
| T1 | Wood Planks | https://polyhaven.com/a/wood_planks | Room floorboards, deck | Unpainted weathered floor. |
| T2 | Wood Peeling Paint Weathered | https://polyhaven.com/a/wood_peeling_paint_weathered | Painted wood (wrecks) | Tags: painted, chipped, peeling. |
| T3 | Weathered Brown Planks | https://polyhaven.com/a/weathered_brown_planks | Painted planks | |
| T4 | Worn Planks | https://polyhaven.com/a/worn_planks | Wrecks, old jetties | 8K, peeling paint. |
| T5 | Stained Pine | https://polyhaven.com/a/stained_pine | Varnished toy wood | 16K; varnished, knots. Closest to a varnished toy. |
| T6 | Wood Floor | https://polyhaven.com/a/wood_floor | Playroom floor | Satin finish oak. |
| T7 | Plank Flooring 03 / 04 | https://polyhaven.com/a/plank_flooring_03 , https://polyhaven.com/a/plank_flooring_04 | Playroom floor | 04 is varnished dark timber. |
| T8 | Fine Grained Wood | https://polyhaven.com/a/fine_grained_wood | Grain colour reference for the shader | |
| T9 | Walnut Veneer 02 / Sapele Veneer 02 | https://polyhaven.com/a/walnut_veneer_02 , https://polyhaven.com/a/sapele_veneer_02 | Grain reference, toy hulls | |
| T10 | Painted Planks (category) | https://polyhaven.com/textures/wood/boards-planks/painted-planks | Browse painted wood | |
| T11 | Sand 03 | https://polyhaven.com/a/sand_03 | Sandbars, beaches | CC0 stated in snippet. |
| T12 | Coast Sand 04 | https://polyhaven.com/a/coast_sand_04 | Beach with debris and coral | |
| T13 | Aerial Beach 02 | https://polyhaven.com/a/aerial_beach_02 | Rippled sand under shallow water | 8K. Ripples suit sandbars. |
| T14 | Coast Sand Rocks 02 / Sand Rocks Small 01 | https://polyhaven.com/a/coast_sand_rocks_02 , https://polyhaven.com/a/sand_rocks_small_01 | Shoreline | |
| T15 | Coastal Cliff 01 / 02 | https://polyhaven.com/a/coastal_cliff_01 , https://polyhaven.com/a/coastal_cliff_02 | Cliff faces on islands | |
| T16 | Rocky Terrain 02 | https://polyhaven.com/a/rocky_terrain_02 | Rocks | |

**No water, foam or wave texture was found on Poly Haven.** The water look is the shader's
(`water_rendering.md`); a foam or normal map would be made procedurally.

## 13. Poly Haven models: which still work

Poly Haven's models are photoscanned or photoreal PBR at 5k to 184k triangles. Against a
low-poly wooden toy look they are all **too photoreal** to use as they come. What is still
useful: the **Smugglers Cove** crates, barrels, chest and cannon as proportion references, and
their colour maps as a source for a palette; the buoys and the lateral marker as references for
shape and colour codes; the Dutch ships far off as a distant silhouette if a photoreal
background were ever wanted (it is not, in a playroom). None is a ship to race.

---

## Best pick per category (all subject to opening the page)

| Category | Pick | Licence |
|---|---|---|
| Toy/stylized sailboat | Sailboat Low Poly, rem.yza (#3); Toy Boat, Pablo88 (#1) as toy reference | CC BY |
| Pirate ship (decor) | Pirate ship, levb1ar1969 (#10), or the ride-model pirate ship (#13) | CC BY |
| Rowboat / raft | Stylized Low Poly Rowboat, Muyaya Concept (#15); Raft, oxxycodone (#22) | CC BY |
| Flag | Animated Flag Lowpoly, 00amza (#27) | CC BY |
| Cannon | Low poly canon, OpenGameArt (#31) | CC0 |
| Buoy | Low-Poly Buoy, TepidGames (#34) | CC BY |
| Lighthouse | Lighthouse, Low Poly, FLAREMEDIA (#43) | CC BY |
| Rocks / reef | Rocks - Low Poly Medieval, Avramania (#48) | **CC0** |
| Island / palms | Low Poly Tropical Island Pack (#57) | CC BY |
| Wreck | shipwreck low poly, compost the second (#65) | CC BY |
| Treasure | Low Poly Treasure Chest Set, fongoose (#68) | CC BY |
| Kraken | Low Poly Tentacle (#76), bent in the shader | CC BY |
| Serpent | Sea-Dragon, Jenosuke (#80) | CC BY |
| Whale / white whale | nolanfa's marine mammals series (#83, #84) | CC BY (83 to confirm) |
| Dolphin | nolanfa's dolphin (#85) | CC BY |
| Shark | Finn the Shark (#89) | CC BY |
| Turtle | Sea Turtle Lowpoly Animated (#91), two credits | CC BY |
| Gull | Low-Poly Seagull, simonaskLDE (#92) | CC BY |
| Mermaid / siren | **None fit.** Script or commission (`models_and_assets.md` §2.3) | |
| Clouds / storm | Clouds low poly, Derpy CG (#98); Tornado (#102) | CC0; CC BY |
| HDRI | `empty_play_room` (H1); `quarry_cloudy` / `approaching_storm` for storm; `kloofendal_43d_clear` for sun | CC0 |
| Texture | `stained_pine`, `wood_planks`, `sand_03`, `aerial_beach_02` | CC0 |

## Gaps

- **Almost nothing on Sketchfab is CC0** in this field. Three CC0 Sketchfab models found (#48,
  #98, and the conflicting #44); everything else usable is CC BY, so a credits page is needed if
  any of them ships.
- **Mermaid / siren:** nothing low poly and commercially usable. Several are AI-generated.
- **Kraken body:** only tentacles and an unconfirmed profile lead.
- **White whale:** only by repainting a whale; the white Moby Dick variants found are paid
  Store models.
- **Lightning, whirlpool, waves, tsunami, fog:** no models, and by rule 9 none are wanted.
- **Toy-specific boats:** one "Toy Boat", one "Toy Sailboat", paper boats. No bath-toy fleet
  exists to download; the scripted hull remains the plan.
- **Water/foam texture:** none on Poly Haven.
- **Verification:** every licence above needs a human to open the page. Sketchfab Standard's
  full text was not read; the "stand-alone file" clause is quoted from a search snippet.
