# Marblewood — scope and build plan

## Context

A streamer who plays a lot of Marbles on Stream and a second marble racer asked Joel for something
better. Joel's direction: build it in the browser with three.js (no Steam build), with a streamer
side, chat and Twitch Extension participation, a website for the richer features, store-bought or
free models for now, and more going on than the existing games: loops, curves, water slides,
mini-forms like sailing, marble customization, modes and power-ups driven through the extension.

Decided with Joel on 2026-11-22:

| Decision | Choice |
|---|---|
| Ownership | Phoenix Feather Studios product; any streamer can host; the creator launches it |
| Race size | 100–300 marbles is the design target |
| Economy v1 | Earned + channel points. No Bits or real money in v1 |
| Name | **Marblewood** |

**Originality line (binding on the build):** Marblewood shares the genre (chat marbles race down
tracks) and nothing else. No track, layout, UI, name or sound is derived from the existing games.
Store kits (CC0) supply pieces; the courses built from them are our own designs.

## Name and domains

Checked 2026-11-22 against registry RDAP / whois, validated with known-registered controls.

- **Unregistered:** marblewood.gg, .tv, .live, .games, .run, .fun, .lol, .show, .stream, .party,
  .quest, .app; playmarblewood.com, marblewoodgame.com, marblewoodrally.com.
- **Taken:** marblewood.com.
- **Recommend buying:** `marblewood.gg` (primary), `marblewood.tv` (redirect), `playmarblewood.com`.
  Joel buys; nothing was registered.
- **Not checked:** premium/reserved pricing, .io, USPTO/EUIPO trademark search, the Twitch
  username `marblewood`, social handles, Twitch extension name. A web search found no game called
  Marblewood. It is a real wood species and a common business name outside games.
- Runners-up, same check: Clatterwood (clean .com), Grain Prix (.gg/.tv free, .com taken), Mibs.

## What exists, and where Marblewood differs

| Game | What it is | Where it leaves room |
|---|---|---|
| **Marbles on Stream** (Pixel by Pixel) | Free Windows/Steam client on Unreal, 15 GB, Twitch-only `!play`, viewers have no control. Race, Laps, Grand Prix, Royale, Tilted, track builder, 6-week seasons, auto race director and AI commentary (2026) | Track builder is paid and maps expire each season (top complaint). Paid colour changes, loot boxes in the companion app, NFT/AI objections. A fall is a DNF per the fan glossary; out-of-bounds is set map by map |
| **Marble Racing Manager** (marblemanager.fun, same studio) — *probably the "Marbles Racing" he means, unconfirmed* | Browser, one OBS source, global race every 60 s. Viewer must link Twitch, own a marble, fill a slot, spend energy. Marbles have 5 purchasable stats, buffs, crates, a marketplace | Join friction, energy gates, stats you can buy |
| **Chat Arena Marble Race** (chatarena.win) | Browser OBS source, `!race`, Twitch and Kick, hazards | Thin |
| Tumble Marble, Marble Champions | Small installable games with `!join`, modes, power-ups | Low traction |

What follows from that:

- **Browser-based is not a differentiator**; two browser marble racers exist. Ours are the skip
  rule, finding your marble, the interaction layer, the playset look, water, and the mini-forms.
- **One chat message joins.** No account, slot, energy or linking needed to race.
- **Nothing that affects the race is sold or levelled.** No stats for money, no loot boxes, no
  energy, no crypto.
- **The fall rule is published** on each track card, not a per-map surprise.
- **Safe by default:** Twitch logins only, no avatars on stream, mod tools from the first pilot.
- **Free track building that never expires** is the clearest unmet demand: first job after launch.
- Which of his two games allows the skip is **unverified**. Ask him for a clip.

Sources: Steam store, reviews and patch notes for app 1170970, wiki.pixelbypixel.studio,
marblemanager.fun, chatarena.win. Not found: marble caps, typical race length, any Reddit signal.

**Researched again on 2026-11-29**, at length and with sources:
`reports/Chat marble racers what works.md` (notes behind it in `research_notes/`). Where it and
the table above disagree, it is the later word. Three things above are out of date:

- A stream's viewers join Marble Racing Manager with one emote now. The account, the energy and
  the bought stats are for the people who manage marbles, and it has about five streamers.
- Viewers of Marbles on Stream are not wholly without a say: a boost, a jump and a strike can be
  bought with channel points where the host sets them up, Bits call random events, and viewers
  can let a chaser loose on the leaders. Five of 1,575 reviews mention any of it.
- Free track building is its oldest grievance, but four channels in five use the genre for under
  ten hours a month and will not build a track. The louder ask from streamers is chat from
  YouTube and Kick.

What the report adds that this section did not have: the game is hired mostly as a way to give
a prize away; the median channel that runs it has 16 viewers; nothing in what viewers praise is
about control; and every game of this kind that has lasted gives a viewer something light to
keep (a look, a level, a rank).

## The product

| Surface | Who | What it does |
|---|---|---|
| **Stage** `/stage` | OBS Browser Source | The 3D race and the authoritative simulation. No controls on screen |
| **Deck** `/host` | Streamer + mods | Track / mode / ruleset, lobby, start, camera, events, kick/ban, Stage health |
| **Chat** | Every viewer | `!play`, `!me`, `!marble`, vote commands. Works with nothing installed, on mobile too |
| **Watch page** `/watch/<channel>` | Viewers, phone or desktop | Join, loadout, cards, votes, ping, standings. Reached by a QR code on the Stage lobby |
| **Extension** | Viewers on Twitch desktop | The same interaction UI over the video, plus the marker ring if it proves accurate |
| **Site** | Everyone | Marketing, Twitch login, locker, leaderboards, streamer onboarding |

Every extension action has a chat or Watch-page equivalent, so nobody needs the extension to play.

### Rules that define the feel

1. **Gravity is legal (the skip rule).** Fall off, land lower on the track, keep the gain.
   - Progress is tracked from the piece a marble is touching: each piece carries its own spline
     and remaining distance to the finish, so forks, crossings and stacked decks are unambiguous.
     Progress freezes in the air and re-acquires on landing.
   - The floor and anything off-course are kill volumes. A finish needs the finish volume.
   - Reset when a marble hits a kill volume or gains no progress for N seconds; it returns to its
     best checkpoint with a short hover penalty. Ruleset: Skips Legal or Off.
   - Tracks are built vertically with deliberate risky lines, signposted on the track card.
2. **You can always find your marble.**
   - **Ping:** `!me` or a button makes the Stage itself draw a beam and nameplate on your marble.
     It is in the video, so it works on every device with no latency problem.
   - Camera director: pack cam, authored feature cams at loops and jumps, and a spotlight cam that
     features individual viewers with a lower-third.
   - Stretch: the extension ring on your marble over the video (gated by Phase 0 spike 5).
3. **Latency-honest interaction.** Viewers see the stream 2–10 s late, so nothing is a reflex.
   Cards are *armed* and fire at the next authored marker on the track. Votes open at authored
   points far enough ahead of the leader. Loadouts lock before the start.
4. **Wooden playset in a playroom.** Blocks, rails, pegs and painted pieces on a rug, toy-scale.

Race end: N seconds after the first finisher (ruleset) plus a hard cap; unfinished marbles rank by
progress. Lobby: one marble per user, first come up to the cap, late joins queue for the next race.

### Track piece families

Wood rails and troughs, curves, switchbacks, loops and corkscrews, funnels, drops and gap jumps,
pegboards, xylophone stairs, see-saws, spinners, pendulum hammers, marble lifts, trampolines,
gated forks, and **water**: flume troughs, slides, splash pools, whirlpool funnels, waterfalls.
Water is a force volume (flow along a spline, buoyancy, drag) plus a shader, so a water slide can
sit in any track, not only in a water mode.

### Modes

| Tier | Modes |
|---|---|
| Pilot | **Sprint** |
| Depth | **Grand Prix** (3–5 tracks, points), **Knockout** (bottom % cut each round) |
| Water and mini-forms | **Flume Run** (all-water course), **Regatta** (marbles in wooden boats, crowd votes the wind), **Plinko Drop**, **Long Jump** |
| Later | Last Marble Rolling, Sumo bowl, Funnel Derby (slowest wins), Bowls (viewer sets angle and power), Maze Tilt, Team Relay, Heats and Finals, Time Trial vs a channel ghost |

### Customization

Patterns are procedural shader parameters per instance, so variety costs no textures.

| Layer | Options |
|---|---|
| Body | Glass swirl, cat's-eye, onionskin, banded, speckled, steelie, wooden bead, clay; 3 colours, twist, scale |
| Core | Emblem inside the glass; sub / VIP / mod flair automatic |
| Trail | Sawdust, sparkle, bubbles, paint streak, confetti |
| Nameplate | Colour, frame, earned title |
| Finish | Celebration effect, podium stamp, jingle |
| Channel | Streamer's palette on blocks and flags; a channel marble unlocked on that channel only |
| Team | Band colour in team modes |

Quick path: `!marble <colour> <pattern>`. Earned by races run, placements, achievements ("fell off
and still podiumed"), per-channel loyalty, and streamer-defined channel-point rewards.
Later: saved loadouts, recap cards, channel emote cores and streamer logo upload (both need image
moderation), and marble classes (Peewee / Shooter / Steelie as a free choice, never sold).

### Power-ups and crowd play (ruleset: Pure / Party / Chaos)

- **Personal cards**, two per race, picked pre-race, limited charges, armed then fired at the
  next marker. First set: Boost, Hop (try a skip on purpose), Bumper Shield, Heavyweight,
  Featherweight, Safety Net (free reset). Later: Ghost, Magnet, Grip Wax.
- **Crowd events**, voted in chat, Watch page or extension, shown as a wooden signboard on Stage:
  fork left/right, release the pendulum, flood the flume, fans on, trapdoor, big marble, low
  gravity, tailwind for the back half.
- **Hype meter:** unique chatters (not message count) fill it and fire an event.
- **Channel points:** Marblewood creates the rewards on the channel (Affiliate/Partner only) and
  the streamer picks which are on: Spotlight me, Mega marble next race, start with a Hop, rename,
  weight the track vote, golden trail today.
- **Streamer powers** on the Deck: fire any event, spotlight a marble.
- Charges come from join streaks, a comeback charge for the back half, and channel points. The
  room checks every use against a ledger; the Stage applies the effect.

## Architecture

```
Twitch chat + redemptions --EventSub webhooks--> Worker --> ChannelRoom (Durable Object per broadcaster ID)
Watch page / Extension <---WebSocket---> ChannelRoom <---WebSocket---> Stage (authoritative sim)
Deck (streamer, mods)  <---WebSocket---> ChannelRoom
Worker: Twitch login, roles, D1 (profiles, loadouts, ledger, bans), extension JWT check
```

- **Stage is the only authority.** Simulation in a Web Worker on its own 60 Hz clock; the renderer
  interpolates. The Stage proves its channel with a revocable **stage key** in the URL fragment,
  minted and rotated on the Deck; one Stage lease per room, newest wins.
- **If the Stage dies mid-race** (OBS reload, crash): the race is voided and re-run with the same
  roster and refunded charges. So cross-machine determinism is not required.
- **Viewers do not simulate.** They watch the video; data rides on top. Timed data is stamped
  against a Stage clock and delayed *in each client* by that viewer's measured latency.
- **Three auth paths:** site cookie (same origin), extension JWT, stage key. WebSocket upgrades
  check `Origin`. Room state lives in DO storage; clients reconnect with jitter; no deploys during
  a live stream.
- **EventSub by webhook**, subscribed only while a lobby is live, HMAC-checked and de-duplicated.
  Chat lines that are not commands are dropped, never stored. Ingest sits behind a platform
  adapter so Kick and YouTube can be added later.
- **Stack**
  - three.js r187, `WebGLRenderer` (matches `vault/99-Agent/proposals/ADR-0003-standards-webgl-over-webgpu.md`).
    `InstancedMesh` marbles, merged static track, PMREM environment, blob shadows, instanced SDF
    labels for top N and spotlight only. Detect software rendering and context loss; report both.
  - Rapier 0.21 (Apache-2.0), exact version pinned. Colliders welded into one trimesh with
    `FIX_INTERNAL_EDGES`, primitives for rails and tubes, spline assist on loops, CCD on marbles.
  - Vite + strict TypeScript, Node 24. Preact for Deck / Watch / Site / Extension UI, one shared
    component set. Extension build stays unminified (Twitch policy). Stage has no UI framework.
  - **All on Cloudflare, one origin:** Worker with static assets, Durable Objects, D1.
- **Repo:** `C:\PFS\projects\marblewood` (code `MARBLE`), one git repo, npm workspaces:

| Path | Contents |
|---|---|
| `packages/sim` | Pure TS, **never imports three.js**: track graph schema, piece definitions (spline, collider, connectors, markers), Rapier world, fixed step, progress / skip / reset, race end, modes, card and event effects, seeded RNG. Runs in a Worker and in Node |
| `packages/protocol` | Message types and validators shared by every surface |
| `packages/play-ui` | Shared Preact interaction UI: join, loadout, cards, votes, ping, standings |
| `apps/web` | Vite multi-page: `/` site, `/watch/<channel>`, `/locker`, `/host`, `/stage` |
| `apps/extension` | Overlay, config and live-config views wrapping `play-ui`; zipped for Twitch |
| `apps/edge` | Worker, `ChannelRoom`, D1 migrations, EventSub webhook, auth |
| `tools/bots` | Headless Node races: step time, finish spread, DNF rate, skip rate, stuck spots, lead changes |
| `tools/track-editor` | Dev-only piece snapper (`?edit`) that writes track JSON |
| `content/` | Tracks, piece defs, tuning numbers, cosmetics, card tables. No tuning constants in code |

### Reuse from the studio

| Need | Start from |
|---|---|
| DO + hibernating WebSocket skeleton only (it has no auth, Origin check or rate limit, and scans every socket per message) | `C:\PFS\projects\barnyard-baash\tools\signal\src\index.js`, `wrangler.jsonc` |
| Vite / tsconfig boilerplate, `?seed` `?debug` `?tune`, `window.game` | `C:\PFS\projects\_proto-standards-and-practices\` |
| Seeded sim split from render, bot balance runner | `C:\PFS\projects\still-available\` (`npm run sim`), `C:\PFS\projects\sun-bell\tools\bots\` |
| Rapier in production, replay proofs, moderated lounge (2D; patterns only) | `Q:\Projects\Infini-Golf\` |
| Marble feel numbers (restitution 0.42 / 0.55, 8 substeps, 5/7 rolling note) | `C:\PFS\vault\10-Projects\_legacy-Projects\SimulatedCreations\SimulatedCreations - Physics Spec.md` |

The studio has no Twitch code, no 3D physics, no marble prototype, and no wooden-toy, track, boat
or playroom assets in the asset index.

## Assets

**Use now (store / free, nothing generated):**

| Asset | Use | Licence |
|---|---|---|
| Kenney Marble Kit (150+ pieces, GLB) | Core track pieces, marbles, supports, banners | CC0 |
| Kenney Toy Car Kit, Train Kit | Extra wooden track and playset pieces | CC0 |
| Kenney Watercraft Kit, Pirate Kit | Boats and props for Regatta | CC0 |
| Poly Haven `empty_play_room` HDRI, wood textures | Lighting, block and floor materials | CC0 |
| Kenney Impact Sounds and other Kenney audio | Clacks, UI | CC0 |

Sources go to `Q:\PFS-Media\` with sidecars per `Q:\PFS-Media\LICENSING.md`; only web-ready GLBs
live in the repo. Avoid Unity Asset Store and Fab packs and new Quaternius downloads (terms
restrict redistributing raw files, which a web build does). Sonniss audio only after a licence
read on web delivery. The pilot runs with no music unless it is cleared for Twitch VODs.

**To generate or commission later (not in this build):**

- Brand: wordmark, key art, favicon, Twitch extension icon and store screenshots, trailer.
- Track pieces the kit lacks: loops and corkscrews (confirm against the zip), funnels, flume
  troughs, splash pools, waterfalls, marble lifts, xylophone stairs, pegboards, pendulums,
  see-saws, start gate, finish arch, podium, marble-sized sailboats, buoys.
- Playroom dressing: rug, toy chest, shelf, bed leg, window.
- UI art: signboard frames, nameplates, power-up cards, mode icons, about 60 core emblems, trail
  sprites, cosmetic thumbnails.
- Audio: marble-on-wood roll loops at 3 speeds, glass clicks, splashes, gate release, crowd
  stingers, lobby / race / finals / podium music. Announcer lines could use the local Kokoro model
  at `Q:\PFS-Media\tools\kokoro-82m-v1`; the lines themselves are `TODO(joel)`.
- Water foam and noise textures.
- Anything AI-made needs the human-authorship pass and `ai_involvement` record (LICENSING §6).

## Phases

Each phase ends in something playable. No dates here; Joel sets them.

**Phase 0 — Risk spikes** in `C:\PFS\projects\_proto-marblewood` (prototype rules: no tests, no CI)
1. **Physics, worst case:** 300 marbles in a start pile-up and a funnel jam on welded Kenney
   pieces, Worker at 60 Hz, toy-scale units; log step time, tunnelling, edge bumps; one loop works.
2. **Progress and skip:** piece-based progress on a test track with a fork, a crossing and two
   stacked decks; kill volumes; no-progress reset.
3. **OBS:** Stage as a Browser Source at 1080p60 with audio, running while hidden; software
   rendering detected. Repeat on the creator's streaming PC while it encodes.
4. **Twitch:** register the app; webhook EventSub; `!play` on a real channel reaches the Stage;
   one redemption on a reward Marblewood created. Fix the full OAuth scope list here so streamers
   consent once.
5. **Ring accuracy** (parallel, gates only the ring): a bare overlay tracking one dot on a test
   channel; measure the error across latency modes and a camera cut.
- **Gate:** 300 marbles hold 60 Hz in the worst case with step time under half a frame, smooth in
  OBS on the creator's PC, chat join working. If physics misses, move to rail-and-spline tracks.

**Phase 1 — Pilot slice** (graduate to `projects/marblewood`)
Stage, Deck, room with stored state, stage key and lease, D1. Twitch login with streamer and mod
roles. `!play`, `!me`, `!marble`. Sprint. Piece definitions for a small fixed piece set, the dev
editor and the bot runner, then 3 original tracks tuned by bots. Camera director with spotlight
and ping. Race-end rule, results and podium, void-and-rerun. Stage health on the Deck. Global name
denylist, hide-name, ban sync, kick. Run it on the creator's stream.

**Phase 2 — Depth and the Watch page**
Viewer login, locker, per-channel leaderboards. Grand Prix and Knockout. 6 more tracks. Watch page
with QR join. Cards, crowd votes (chat and Watch page), hype meter, charge ledger, Party and
Chaos rulesets.

**Phase 3 — Extension**
Desktop overlay wrapping the same UI; config and live-config; Marblewood-created channel-point
rewards; the ring if spike 5 passed (Stage must fill the canvas). Simulated-socket load test of
one room here, while sharding is still cheap to add. Submit for review early with the streamer
allowlist set to the creator: Hosted Test is visible only to test accounts, so a real-audience
pilot needs a reviewed release.

**Phase 4 — Water and mini-forms**
Water volumes and flume pieces, Flume Run, Regatta, Plinko Drop, Long Jump.

**Phase 5 — Public launch**
Streamer onboarding wizard with an OBS check; privacy and terms pages (copy is `TODO(joel)`);
data deletion on request and on revoke; encrypted token storage; streamer offboarding (remove
subscriptions and created rewards); per-channel kill switch and socket rate limits; cookie-free
analytics; marketing site; extension allowlist opened (needs re-review).

Phases 4 and 5 can swap; that is Joel's call once the pilot is running.

**After launch, in order:** (1) public track builder, free and non-expiring, with moderation;
(2) Kick and YouTube adapters; (3) season teams and auto-cut photo-finish clips.
**Backlog:** mobile extension view, picture-in-picture leader inset and slow-mo finish, 3D
my-marble cam on the site, Bits for cosmetics only, desktop wrapper, tournaments.

## Calls I made that Joel can veto

- **All hosting on Cloudflare** instead of the studio's usual Vercel, because the room needs
  Durable Objects and one origin removes the cross-host auth work.
- **A dead Stage voids the race** rather than resuming it.
- **Lobby cap is first come.** No sub or VIP priority (it brushes against "nothing is sold").
- **Marblewood posts little in chat** (lobby open, top 3) from a studio bot account that the
  streamer can mute. Joel would need to create that account.
- **Marble classes, saved loadouts, recap cards, logo upload, global progression** are after the
  pilot, not in it.
- **Minimal data:** Twitch ID, login, marble, stats, bans. No chat is stored.

## Risks and what is unverified

| Risk | Handling |
|---|---|
| Marbles hopping on seams, tunnelling, loops failing | Spike 1; welded colliders, primitives, CCD, spline assist |
| 300 marbles at 60 Hz is an estimate | Phase 0 gate, measured in the worst case on the creator's PC |
| OBS Browser Source frame rate, audio, hardware acceleration | Spike 3; fallback is window capture of an app-mode browser |
| EventSub app-token chat scopes, redemption ownership rules | Spike 4 against live Twitch docs |
| The ring marking the wrong marble in a pack | Spike 5; ping is the primary answer; ring ships only if accurate |
| One Durable Object fanning out to thousands of sockets | Position feed goes to racers only; load test in Phase 3 |
| Extension review time, policy, and re-review on allowlist changes | Submit early; no Bits; no wagering mechanics ever |
| Whether the extension needs the WebSocket domain allowlisted, and extension PubSub limits | Check in Phase 3; PubSub not relied on |
| A host could rig results | Leaderboards are per channel |
| Offensive usernames on stream | Global denylist, hide-name, ban sync, streamer kick |
| Kenney Marble Kit piece list not inspected | Open the zip in Phase 0 before any track design |
| Costs | Not estimated. Cloudflare and domain prices need Joel's check before purchase |
| COPPA / age: a toy look is not a children's product, but this is not legal advice | Joel to confirm before public launch |

## Verification

- `npm run typecheck` and lint clean in every workspace.
- `npm run bench -w tools/bots -- --marbles 300 --scenario pileup` prints step-time percentiles.
- `npm run sim -w tools/bots -- --track <id> --races 200` reports DNF rate, skip rate, finish
  spread and stuck spots; a track ships only inside agreed bounds.
- Unit tests in `packages/sim`: progress on forks, crossings and stacked decks; skip; reset; race
  end; mode scoring; ledger.
- Local end to end: `wrangler dev`, Stage and Deck in two browsers, 300 fake joins through a dev
  endpoint, a full Sprint, then kill the Stage mid-race and confirm the void-and-rerun.
- Twitch: Twitch CLI mock EventSub events against the local Worker, then a test channel, then the
  creator's channel.
- OBS: Stage in a Browser Source, record 5 minutes, check dropped frames and audio.
- Extension: local test, then Hosted Test with test accounts, then the reviewed allowlisted release.

## First actions after approval

1. Scaffold `C:\PFS\projects\_proto-marblewood`; save this as `docs/design.md`; draft ADRs
   (renderer, physics, authority model, hosting) into `C:\PFS\vault\99-Agent\proposals\`.
2. Download and register the Kenney kits; inventory the Marble Kit pieces.
3. Run spikes 1–3, then 4 once the Twitch app exists; report against the gate.
4. **Joel:** buy the domains; register the Twitch developer application; put the questions below
   to the creator.

## Questions for the creator

- Is the second game Marble Racing Manager? Which of the two allows the fall-and-skip, and can he
  send a clip?
- What specifically annoys him about each?
- Typical and peak marbles per race, and how long a race should feel.
- Does he want viewers affecting the race every night, or only sometimes?
- His streaming PC (GPU, single or dual PC) and whether the game can fill the whole canvas.
