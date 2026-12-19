# Feel and polish for a watched, auto-played ship race

Research notes for the Ships push (2026-12-18). The question: what makes a game nobody steers feel
finished and fun to watch through a stream, and what that means for self-sailing toy boats carrying
viewers' marbles past whirlpools, cannons, storms and sea monsters. The notes cover game feel,
broadcast presentation, audio and licensing, overlay motion, what makes chat games look cheap, and
suspense research. They end with a prioritised checklist, and each item gives its evidence.

## How this was done, and its limits

- About 35 web searches. Page fetches were refused for most hosts in this session
  (gamedeveloper.com, kenney.nl, legal.twitch.com, kit.edu). **So nearly every finding here comes
  from search-result summaries, not from the page itself.** Where a summary quotes a page, the quote
  is given. Where the summary was the only source, that is said.
- The session's web-search budget ran out before three planned lines of research: Mario Kart TV's
  automatic highlight reels, what gets clipped on Twitch, and text-to-speech announcers in chat
  games. Those are listed under Gaps.
- No talk or video was watched. That includes "Juice it or lose it", "The art of screenshake",
  Jelle's Marble Runs, Fall Guys and SailGP.
- The earlier research in `research_notes/Chat marble racers what works/` and
  `research_notes/Marble game cameras/` already covers marble broadcasts, sound and cameras. Those
  findings are cited here by file, not searched again.
- Repository numbers come from `docs/spikes/RESULTS.md` as it stands. A time from a tool is in the
  simulation's seconds (rule 32).

---

## 1. Game feel and juice: what transfers to a game nobody controls

### Findings

- **Swink's definition of game feel is about control.** Game feel is "real-time control of
  virtual objects in a simulated space, with interactions emphasized by polish". Polish is the
  audiovisual layer that "sells" an interaction, for example whether a thing seems heavy, light or
  sticky ([Wikipedia, Game feel](https://www.wikipedia.org/wiki/Game_feel);
  [Swink ch. 1 PDF](https://puccjogos.github.io/balanceamento-2017-1s/materiais/GameFeel_Chap1.pdf)).
  A Marblewood viewer has no real-time control, so **only the polish third of Swink's definition
  applies**: making weight, impact and material legible.
- **"Juice it or lose it"** (Martin Jonasson and Petri Purho, 2012) starts from a plain Breakout
  clone and layers on effects until it is fun: tweening, squash, particles, screen shake, sound
  and animation ([summary list, Bayreuth lecture PDF](https://medienwissenschaft.uni-bayreuth.de/wp-content/uploads/GxD-10-Game-Feel.pdf);
  [gamejuice resource page](https://gamejuice.pages.dev/resources/juice-it-or-lose-it)). These
  sources are secondary. One gives the venue as Nordic Game Jam 2012, another as GDC.
- **"The art of screenshake"** (Jan Willem Nijman, Vlambeer, INDIGO Classes 2013) is about 45
  minutes. It adds about 30 small tweaks to a dull shooter. A lecture outline lists animation and
  sound, bigger explosions, **permanence** (smoke and debris that stay), a game-over screen "for
  meaning", and slow motion ([Game Developer coverage, via search](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games);
  [Bayreuth PDF](https://medienwissenschaft.uni-bayreuth.de/wp-content/uploads/GxD-10-Game-Feel.pdf)).
  The exact list was not verified against the talk.
- **Too much juice is worse than a moderate amount.** Kao (2020), *Entertainment Computing* 34:
  3,018 participants played one action RPG at four levels of juiciness. Per a summary, medium and
  high juiciness beat both none and extreme on all measures
  ([X-MOL listing](https://www.x-mol.com/paper/1307980428882448384);
  [Improbable Research summary](https://improbable.com/tag/rpg/)). A CHI 2024 follow-up by Kao and
  colleagues speaks of "too much of a good thing" in amplified feedback
  ([Imperial Spiral](https://spiral.imperial.ac.uk/entities/publication/253c32f5-d124-4a23-88b5-9aaaf114608d)).
  The full papers were not read.
- **Academic framing of juiciness.** Hicks, Dickinson, Holopainen and Gerling, DiGRA 2018, build a
  framework from a survey of developers and treat juiciness as amplified feedback
  ([DiGRA](https://dl.digra.org/index.php/dl/article/view/936)). Hicks' thesis includes user
  studies of 40, 32 and 36 participants ([CORE](https://core.ac.uk/download/492524999.pdf)). A 2025
  paper by Meiners, Reich, Hicks, Alexandrovsky and Gerling names **"lushness"**: decorative
  visuals that are not interactive, a concept next to juiciness
  ([KIT record, via search](https://publikationen.bibliothek.kit.edu/1000180225/158028424)). That
  is the category a spectator game lives in, but its findings were not read.
- **Hit-stop.** Sakurai describes hit-stop as both fighters pausing briefly to heighten impact, and
  says he uses it heavily in Smash. In Smash, characters held in hit-stop also vibrate
  ([Source Gaming on Famitsu col. 490](https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/);
  [SSB Wiki, Hitlag](https://www.ssbwiki.com/Hitlag)). Frame counts found in blogs are not
  authoritative and are not repeated here.
- **Screen shake.** Guides advise a short shake in proportion to the action
  ([gamejuice screen-shake guide](https://gamejuice.pages.dev/articles/screen-shake-guide)). No
  primary source was found for a specific duration.

### What transfers, and what does not (inference)

| Technique | For a race nobody steers | Why |
|---|---|---|
| Anticipation (telegraph before the hit) | **Yes, most important** | Viewers watch late (rule 8, rule 11). A hazard that is announced and visibly winding up is readable through delay and compression. Spectator research below supports showing the cause as well as the effect. |
| Impact feedback (flash, splash column, squash on the boat, a sound on the frame) | Yes | This is Swink's "polish selling weight". It costs nothing in the simulation. |
| Follow-through and permanence (wake, smoke drifting, debris floating, a scorched sail) | Yes | Nijman's "permanence". A viewer arriving late still sees that something happened. |
| Camera shake | **Small, rare, and from the shot camera only** | Kao: extreme is worse than moderate. A stream encoder spends bits on whole-frame motion, so shake costs picture quality for viewers. That is an inference: no source was searched. Keep it to a few big events (cannon near the camera, a lightning strike, the kraken surfacing). |
| Global hit-stop or slow-motion during the live race | **No** | The Stage plays ticks in real time a few behind the newest (rule 40). Freezing the world lets the picture fall behind the simulation, and the channel's clock, the vote and the splits run on. Slow motion belongs in replays and in the photo of the finish, where time is free. |
| Local "hit-stop" on a struck boat only (a few frames of vibration and squash while the world goes on) | Maybe | It is Sakurai's vibration without the freeze. It is purely visual. Try it and cost it with `?drawtime=1` (rule 27). |
| Squash and stretch on boats and marbles at impact or landing | Yes, mildly | This is the toy look: wood that bends a little reads as a toy. It changes nothing in the simulation (rule 18's spirit). |

---

## 2. Presenting a race to spectators

### Findings

- **Real marble racing:** several fixed cameras, cuts between them, slow-motion replays used both
  for drama and to settle times, on-screen positions and lap times, a commentator, piped-in crowd
  noise and team chants. The makers credit competition, a side to root for, and treating it as a
  real sport (`research_notes/Chat marble racers what works/watching_marble_races.md`, citing
  [Study Breaks](https://studybreaks.com/tvfilm/jelles-marble-runs-youtube/),
  [That's Baffling](https://thatsbaffling.substack.com/p/the-brothers-who-made-marbles-go),
  [Sports Illustrated](https://www.si.com/more-sports/2020/03/22/marble-racing-jelle-coronavirus-sports-greg-woods-commentator),
  [Boston Globe](https://www.bostonglobe.com/2020/03/25/sports/this-time-no-sports-marble-racing-has-become-all-rage/)).
  The channel's own toy line ships an app that "uses a voice to announce races"
  ([jellesmarbleruns.com](https://jellesmarbleruns.com/?p=1031), from the same notes).
- **Sailing on TV was made readable by drawing on the water.** Stan Honey's LiveLine for the
  America's Cup tracked boats to about 2 cm five times a second and laid ahead-behind lines,
  laylines and boundaries on live helicopter footage. Before it, graphics appeared only in an
  animated view of the race. It won a technical Emmy
  ([phys.org, 2013](https://phys.org/news/2013-06-technology-america-cup-sport-masses.html);
  [The Week](https://theweek.com/articles/460300/nfls-yellow-firstdown-line-nautical-edition);
  [Sail-World](https://www.sail-world.com/-96712/)). Honey conceded that some sailing fans prefer
  the picture without graphics.
- **SailGP** draws boundaries, start, mooring and **ladder lines** and **animated wind fields** on
  the water. Its content chief says the ladder lines are "the most precise indications in the
  sport of who is winning" for the casual viewer, and credits audience growth to the understanding
  they bring. In Season 5 the overlays went onto chase-boat cameras as well, so the viewer stays
  "in the AR world" ([SailGP, LiveLine explained](https://sailgp.com/news/23/watch-liveline-graphics-boundaries-ladder-lines-sail-racing/);
  [SVG Europe, Season 5](https://www.svgeurope.org/blog/headlines/sailgp-season-5-enhanced-liveline-graphics-bring-augmented-reality-to-chase-boats/);
  [SVG, 2022](https://www.sportsvideo.org/2022/05/03/wind-in-her-sails-sailgps-on-its-plans-to-exploit-even-more-data-points-for-fan-engagement-in-the-upcoming-season/)).
  These are the company's own claims. No independent study of viewers was found.
- **Spectator design taxonomy.** Reeves, Benford, O'Malley and Fraser (CHI 2005) sort public
  interfaces by whether a performer's *manipulations* and their *effects* are hidden or revealed.
  The four kinds are secretive, expressive, magical and suspenseful
  ([Nottingham repository](https://eprints.nottingham.ac.uk/252);
  [Bath](https://researchportal.bath.ac.uk/en/publications/designing-the-spectator-experience/)).
- **Information asymmetry.** Cheung and Huang's study of StarCraft spectators argues that
  designers should manage what spectators know compared with players, so that spectators get
  invested ([Escapist write-up](https://www.escapistmagazine.com/?p=83454)). A GDC 2019 UX talk
  makes the same point: spectators can know positions the players do not
  ([Pirker slides](https://pt.slideshare.net/JohannaPirker/tackling-audience-experiences-in-games-gdc19-ux)).
- **Fall Guys** rounds are judged against "Round Pillars": simple, replayable, and able to produce
  "one-in-a-million moments". One round's design post gives a target of roughly 80% skill and 20%
  chaos ([Mediatonic, Snowball Survival](https://mediatonicgames.com/blog/behind-the-beans-the-story-of-snowball-survival);
  [Game Developer Q&A, via search](https://gamedeveloper.com/design/q-a-designing-for-seasons-in-bumbling-platform-royale-i-fall-guys-i-)).
  **Not found:** anything on its round intros or its qualified and eliminated cards.
- **Mario Kart** opens each race with a start signal: a held count with lights, or numbers on
  screen in the DS game. Some courses in 8 add a special pre-race animation. Mario Kart 8 had
  "Mario Kart TV" for replays ([Super Mario Wiki](https://www.mariowiki.com/Lakitu_(Mario_Kart_referee));
  [Giant Bomb](https://giantbomb.com/wiki/Objects/Lakitus_Start_Signal)). No source explaining the
  pre-race flyover was found.
- **Horse-race callers.** Tom Durkin: "Predictability is the enemy of drama"
  ([CBS News](https://www.cbsnews.com/news/tom-durkin-finds-plot-in-every-horse-race/)). Callers
  identify positions and "point out any sudden moves", and their excitement rises into close
  finishes ([Wikipedia, Race caller](https://www.Wikipedia.org/wiki/Race_caller)). Greg Woods, the
  marble commentator, compares his calls of lead changes to a horse-race caller's
  (`watching_marble_races.md`).
- **Sports commentary research.** Bryant, Comisky and Zillmann (1977), "Drama in sports commentary",
  and Comisky, Bryant and Zillmann (1977), "Commentary as a substitute for action", are the
  founding experiments (both in *Journal of Communication* 27). Later work cites them for
  commentary being a factor in enjoying televised sport
  ([reference list, Springer](https://link.springer.com/content/pdf/10.1007%2FBF02686627.pdf);
  [Hannover journal](https://openjournals.hs-hannover.de/jskms/article/download/44/14/58)).
  **Their results were not verified in this session.**

### The arc of a round (synthesis)

Every source that presents a race well wraps it in a fixed ceremony: a start signal, a mid-race
state that says who leads, a decisive finish with a slowed or held picture, a podium, and a
standings graphic. This is what Marblewood has now, read from `CLAUDE.md` and `src/`, and what is
missing:

| Beat | Marblewood now | Missing for "finished" |
|---|---|---|
| Lobby | Lobby with join count; plates over names (rules 19 and 34) | A lobby scene with life in it: boats bobbing at the dock, each new joiner's boat sliding in with a sound. Being seen join is the whole hook (prior report). |
| Intro | Title card (`src/ui/title.ts`) | A **course flyover** of 4 to 6 s using the showpiece shots the course already has (`shots.ts`), with the course name and what is ahead ("Kraken waters", the hazard icons). A named course, never an invented player-facing name: `TODO(joel)`. |
| Countdown | Not seen in the Stage code read | A visible and audible 3-2-1 with a horn. On water: a start gun and a line drawn on the water (SailGP's start line). |
| Race | Race camera, showpiece shots, tower, names, vote, meter | Ladder lines or a position ribbon on the water; a wind field on the water for sailing; **an announcer strip** calling lead changes, hazards and comebacks. |
| Final stretch | Nothing distinct | A "final leg" cue: the music lifts (Mario Kart's final lap, §3), the camera tightens, the tower collapses to the top three. |
| Finish | Winner called; photo of the finish (rule 15) | A **slowed replay of the last seconds** when the margin is small, played after the line, not during the race (§1). |
| Podium | Podium (rule 33) | A podium entrance with motion: each place lands in turn with a sound. A short personal line for each viewer's own boat ("you finished 14th, up 9"), which waits on the Watch page (rule 25). |
| Results to next lobby | Result card with `?menu=1` | A transition card between rounds (a wipe in the wood style), so the stream never shows a cut that looks like a reload. |

---

## 3. Audio

### Findings

- **The current audio is a proof that audio reaches OBS**: a noise bed that follows the field's
  speed, a water stream, splashes and one tone (`src/main.ts`, about lines 392-470, whose comment
  says so). Nothing in it carries race state, music or crowd.
- **Prior marble-sound findings** (`watching_marble_races.md`): viewers treat uncommentated races
  as ASMR; real broadcasts add crowd noise and chants; a ball game's sound designer makes faster
  rolling "brighter and louder", uses two or three layers with variations, random pitch and volume,
  and warns that overlapping identical samples cause phasing. A player of another marble game
  complained that it "lacks sound".
- **Dynamic music in racing.** In Mario Kart the last lap usually switches to a faster version of
  the course music, often a key higher, after a "Final Lap" jingle. The convention tells players
  how much is left without a timer
  ([Splice on Mario Kart 8](https://splice.com/blog/mario-kart-8-game-audio-fantastic/);
  [Giant Bomb, Music Speed Up](https://giantbomb.com/wiki/Concepts/Music_Speed_Up);
  [Super Mario Wiki, Final Lap](https://www.mariowiki.com/PipeProject:Music/Drafts/Final_Lap!_(Mario_Kart:_Double_Dash!!))).
  Mario Kart 8's music also remixes by location on the same theme
  ([Siliconera](https://www.siliconera.com/2014/05/26/mario-kart-8s-music-integral-game-ever/)).
- **Procedural sea sound in the browser is proven.** Tez, Selfridge and Reiss (AES Convention 2022)
  built a real-time procedural ocean-wave model in the Web Audio API from filtered noise. In a
  listening test it could outperform other synthesis methods in perceived believability
  ([AES e-Library 21678](https://www.aes.org/e-lib/browse.cfm?elib=21678); paywalled, abstract
  only). A generative noise machine built on Web Audio warns that it is processor-hungry
  ([whitecaps](https://www.github.com/jeffreypierce/whitecaps)). Tutorials say filtered noise
  suits wind, rain and water textures but not realistic one-shot effects
  ([DEV](https://dev.to/hexshift/how-to-generate-procedural-audio-textures-in-the-browser-no-samples-needed-332l)).
  **Not found:** a Web Audio thunder method.

### Legal sources for a web game

| Source | Licence as found | Use in Marblewood | Verified how |
|---|---|---|---|
| Kenney audio (Interface Sounds, 100 files; RPG Audio, 50 files) | CC0 | Safe for UI ticks, wood knocks and creaks. Kenney is already the studio's kit. | kenney.nl listing via search ([Interface Sounds](https://kenney.nl/assets/interface-sounds), [RPG Audio](https://kenney.nl/assets/rpg-audio)). Other Kenney audio packs were not checked. |
| Sonniss GDC bundles | Worldwide, non-exclusive, royalty-free, commercial use; no attribution (2020 bundle, per blog); **2024 terms forbid AI training** | Likely the best source of cannons, thunder, waves, creaks and gulls. **But a web game sends each file to every visitor's browser, and whether that counts as forbidden redistribution was not verified.** Read the official licence (sonniss.com/gdc-bundle-license) before use. | Third-party copy of the licence and blogs ([licence mirror](https://scrubby.duckdns.org/Sonniss.com%20-%20GDC%202023%20-%20Game%20Audio%20Bundle/License.pdf), [BPB 2020](https://bedroomproducersblog.com/2020/09/22/sonniss-gdc-2020-bundle/), [BPB 2024](https://bedroomproducersblog.com/2024/06/27/sonniss-gdc-2024/)) |
| Freesound | **Per file.** CC0, CC-BY, CC-BY-NC and the old Sampling Plus all occur, and an uploader can change a file's licence later. | Filter to CC0, and record each file's ID and licence on the day it is downloaded (as `public/models/PROVENANCE.txt` does for models). Never use NC or Sampling Plus. | Search ([example ship-sound set](https://freesound.org/s/91071)) |
| OpenGameArt | Per asset | Same discipline as Freesound. | **Not checked in this session.** |
| Procedural (Web Audio) | Ours | Sea bed, wind, rain and swell: no files and no licence questions, and it can follow the simulation (swell height, storm strength). | AES paper above |
| Music | Must be owned or licensed for broadcast **and for VODs** | Commission it, or use CC0. Ship a music-off switch for streamers. | Twitch below |

**Twitch and music.** Twitch says to include music only with the necessary rights. It scans VODs
and clips and mutes or deletes matched audio. A mute is not a DMCA notice, but a notice can follow
([Twitch Creator Camp](https://twitch.tv/creatorcamp/paths/getting-started-on-twitch/copyrights-and-your-channel);
[Twitch music guidelines](https://legal.twitch.com/legal/music/), not opened). Buying a game does
not grant a right to broadcast its music. Streamers turn licensed game music off, and some games
ship a "streamer mode" ([Epidemic Sound blog](https://www.epidemicsound.com/blog/twitch-streaming-and-music/);
[Kapwing](https://www.kapwing.com/resources/twitch-dmca-guidelines-what-you-need-to-know/)). No
current (2024-26) Twitch text on game soundtracks was found.

### What a finished sea race should sound like (inference built on the above)

- **Bed (always there, procedural):** swell and lapping water from the simulation's wave height,
  with wind in the rigging that follows the regatta's wind speed. In a storm, rain and a lower,
  heavier swell.
- **Field layer (aggregate, not per boat):** wood creak and sail flaps whose density follows how
  many boats are near the camera. Rule of thumb from the earlier notes: 300 copies of one sample
  phase, so build the field from counts.
- **Event one-shots (sampled, with pitch and volume varied):** cannon boom, then a whistle, then a
  splash column. Lightning: flash first, thunder after a delay that grows with distance. A
  whirlpool's rising drone. The kraken's surfacing. Whale song. A siren's song (needs an original
  composition, since any melody can be matched). Gulls only in calm weather.
- **Stingers (music, short):** start horn, lead change, "final leg", photo finish, winner fanfare,
  podium landing. Each crowd event (rule 11) gets an announce stinger and an act stinger.
- **Music intensity tied to race state:** calm at the start, a layer added when the field is close
  together or a hazard is live, a lift for the final leg (Mario Kart), a cut to the bed alone over
  a photo finish, and the fanfare at the line.
- **Crowd:** a small toy-audience murmur that swells on a lead change, a near miss and a close
  finish. This is the commentator-free version of a caller's reaction (earlier notes).
- **Mix for a stream:** the Stage is one source in OBS under a streamer's voice. Keep beds low,
  duck everything under stingers, and give a master volume and a music volume as URL parameters
  that the Deck can set (rule 44's pattern). No source was searched for this; it is the
  practical reading of rule 20 and rule 44.

---

## 4. UI motion for stream overlays

- Repository rule 23 already sets readability: 24px names at 1080, pale plates, nothing told by
  colour alone, 5% margins. It is grounded in `docs/ui-research.md`. The general streamer-blog
  advice found here agrees (bold sans-serif, high contrast, test on a phone) and adds nothing firm:
  the blogs disagree on minimum sizes and several promote the same template shop
  ([streamhub](https://streamhub.world/streamer-blog/software/3962-best-practices-for-designing-readable-and-accessible-stream-overlays/);
  [Socialive](https://support.socialive.us/support/solutions/articles/67000696654-creating-graphic-overlays-to-enhance-and-brand-recorded-content)).
- **Easing is the one animation principle UI writers agree on.** Willenskomer argues that Disney's
  twelve principles mostly do not fit UI, but that UI without easing "feels clunky and weird"
  ([UX in Motion](https://medium.com/ux-in-motion/ui-animation-principles-disney-is-dead-8bf6c66207f9);
  [Adobe](https://blog.adobe.com/en/publish/2016/11/08/redesigning-the-12-principles-of-animation-for-motion-design)).
  Others map anticipation, follow-through and arcs onto UI
  ([IxDF](https://ixdf.org/literature/article/ui-animation-how-to-apply-disney-s-12-principles-of-animation-to-ui-design)).
- For mobile viewers, a streamer blog recommends simple slides and fades over complex motion
  ([streamhub](https://streamhub.world/streamer-blog/software/4462-best-practices-for-designing-readable-stream-alerts-for-mobile-viewers/)).
  This is weak evidence, but it agrees with the encoder argument in §1.
- **Not found:** any source on number tickers, rank-change animations on a tower, or animation
  timings that hold up through stream compression. Treat these as design choices to test in OBS at
  720p, not as researched rules.

Practical reading: a tower row that changes place should **slide** to its new place with
ease-out, not jump, with an arrow up or down for a second (a shape as well as a colour, per rule 23).
A time or place number ticks to its new value. Cards enter with a small overshoot and leave
faster than they came. One easing family runs everywhere, kept in `ui.css` as variables. A vote
bar that grows smoothly reads as alive; a jumping one reads as a bug.

---

## 5. What makes a chat game read as cheap or finished

- **The failures on record are not about presentation.** Coded by hand, negative Marbles on Stream
  reviews are about sign-in, money, off-Twitch use, a confusing interface, conduct, crashes and
  NFTs ("Chat marble racers what works", §The failures on record). Its English Steam reviews are
  "Very Positive", and one reviewer praises it as "low effort" on screen in a good sense
  ([Steam](https://store.steampowered.com/app/1170970/Marbles_on_Stream/);
  [gamebrain](https://gamebrain.co/game/marbles-on-stream)).
- **Kukoro**, "Overwhelmingly Positive": praised for streamer-viewer interaction, varied mini-games,
  avatar customisation and humour; criticised for mini-games that are shallow or confusing, and
  for lost progress ([Vaporlens summary](https://vaporlens.app/app/1166990/kukoro_stream_chat_games);
  [gamebrain](https://gamebrain.co/game/kukoro-stream-chat-games)).
- **Staleness is the streamer complaint.** Ludwig runs it rarely because it "gets stale"; a host
  wanted a self-running cinematic camera for when they step away
  (`streamer_side.md`). Itch.io is full of chat games marked "Prototype"; commenters treat Twitch
  hooks as a bonus ([Slime Splatter](https://spooksyvt.itch.io/slime-splatter);
  [StreamBois](https://lioncatdevstudio.itch.io/streambois)).
- **No review that uses "feels like a prototype" or "cheap" about a chat game's presentation was
  found.** So there is no direct evidence on which polish features viewers notice. What follows is
  inference.

**Inference: what "finished" means here.** The games people praise never show a state nobody
designed. Every wait has something moving, every transition is a designed card, and sound never
stops. The cheap signals a viewer or streamer would catch, as this research reads them:

1. Dead air: a black or frozen frame, silence, or a lobby with nothing moving.
2. A hard cut that looks like a page reload between rounds.
3. UI that jumps or pops in without easing.
4. Events with no visible cause, or a cause with no visible effect.
5. Placeholder words. CLAUDE.md marks many working labels `TODO(joel)`; each is a visible prototype
   tell until Joel names it.
6. A finish without ceremony.
7. One sound repeated identically.

---

## 6. Fun for a spectator of a luck race: suspense, surprise, and how to measure them

### Findings

- **Suspense and surprise have a formal definition.** Ely, Frankel and Kamenica, "Suspense and
  Surprise", *Journal of Political Economy* 123(1), 2015. **Suspense** is how much the viewer's
  belief about the outcome is expected to move next period. **Surprise** is how far it just moved.
  They apply it to sports and game shows
  ([JPE](https://www.journals.uchicago.edu/doi/10.1086/677350);
  [EconPapers](https://econpapers.repec.org/RePEc:ucp:jpolec:doi:10.1086/677350)).
- **Suspense keeps Twitch viewers watching but does not bring new ones.** Simonov, Ursu and Zheng,
  "Suspense and Surprise in Media Product Design: Evidence from Twitch.tv" (CS:GO; *Journal of
  Marketing Research* 2023, per a catalogue record). A one-standard-deviation rise in round-level
  suspense raises the probability of continuing to watch by 0.27 percentage points. No detectable
  effect of suspense or surprise on joining a stream
  ([CEPR DP17353](https://repec.cepr.org/repec/cpr/ceprdp/DP17353.pdf);
  [IDEAS](https://ideas.repec.org/p/cpr/ceprdp/17353.html)).
- **Minute-by-minute football audiences respond to suspense, surprise and shock**, beyond outcome
  uncertainty measured the traditional way. About 50,000 minute-observations, Premier League
  (Buraimo, Forrest, McHale and Tena, *Economic Inquiry* 58(2), 2020
  ([Liverpool repository](https://livrepository.liverpool.ac.uk/3063874/);
  [EconPapers](https://econpapers.repec.org/RePEc:bla:ecinqu:v:58:y:2020:i:2:p:881-896))).
  One live-sports analysis found that one SD more suspense raised viewing by 2.53 to 2.91%, while
  surprise had no effect. **This came from a search summary, and which paper it belongs to was not
  confirmed.**
- **Suspense as it unfolds predicts enjoyment.** Peterson and Raney (2008), 161 participants and
  seven basketball games ([Buffalo](https://researchconnect.buffalo.edu/en/publications/reconceptualizing-and-reexamining-suspense-as-a-predictor-of-medi/)).
  Knobloch-Westerwick et al. (2009) on spectators' suspense
  ([Deep Blue](https://deepblue.lib.umich.edu/handle/2027.42/78673?show=full)). Madrigal et al.
  (2011) argue that the payoff of suspense depends on the favoured side winning (via search summary).
- **Competitiveness and outcome uncertainty raise esports viewing** in CS:GO; one working paper
  finds the effect in CS but not in Dota 2
  ([Gasparetto, Leeds Beckett](https://eprints.leedsbeckett.ac.uk/id/eprint/9725);
  [Patten](https://joepatten.github.io/assets/blog/ESPORTS_Viewership.pdf)).
- **Real marble racing:** fans name upsets and comebacks, yet in Marbula One's first season
  qualifying mostly decided who scored ("Chat marble racers what works";
  [Randal Olson](https://randalolson.com/2020/05/24/a-data-driven-look-at-marble-racing)).

### What the repository already shows

- On the older courses the dry field's order freezes. With the leader halfway it is 0.84 to 0.93
  settled. **The third quarter of a race has 0 to 5 lead changes on every course.** A back-half
  marble reaches the front quarter 0 to 3 times in a hundred on eight of twelve courses. A late
  release (`wide-release`) gave 18 third-quarter lead changes against 4
  (`docs/spikes/RESULTS.md`, story section).
- Photo finishes under 0.1 s: 2 races in 35. The leader at three quarters won 1 in 35
  (`RESULTS.md`, Step J). So late uncertainty exists, but at the front only.
- The regatta's lead "changes hands about twenty times", "and the wind is why" (`RESULTS.md`,
  Step H). **That is the best suspense number in the repository, and it belongs to boats.** It
  supports making Ships a sailing format.

### How to measure fun in a bot-raced prototype (proposal)

The story and finish tools (`tools/story-report.ts`, `tools/finish-report.ts`) already give
order-settledness, hope, fall, margin, photo finishes and lead changes by quarter. Missing pieces:

1. **A suspense trace by Ely, Frankel and Kamenica.** For each boat, estimate its win probability
   every second. A cheap first estimate: the share of N replays from that moment (other seeds)
   that the boat wins, or a fitted model of distance to go and speed. Suspense at t is the expected
   variance of the next second's probabilities; surprise at t is the sum of absolute changes.
   Report the mean, the final-third mean, and the longest stretch below a threshold ("dead air").
   This is the measure the Twitch and football papers found tied to audience behaviour.
2. **Per viewer, not just per race.** A viewer roots for one boat (Madrigal: payoff depends on your
   side). Measure each boat's best place reached, places gained, seconds in the top three, and
   "had a moment": was it named by the announcer, hit by a hazard, or did it pass for a place in
   view? The share of the field with at least one moment is the measure for a 12-boat race
   (rule 34).
3. **Hazards' effect on order.** For each hazard kind: places changed per encounter and lead
   changes caused. A hazard that changes nothing is pure spectacle, which is fine but should be
   known. One that always ruins the same boats is unfair.
4. **Dead-air seconds** on the Stage itself: seconds with no lead change, announcement, hazard,
   shot or vote. A presentation measure, computed from the events the Stage already has.
5. Live, later: **viewer retention across a race**, not joins (Simonov et al.). If Twitch ever
   gives per-minute numbers for a channel, a dip at a dull mid-race is the signal.

---

## Prioritised polish checklist for a chat ship race

P0 is needed before Ships can be called finished. P1 makes it feel premium. P2 is nice to have.
"Evidence" points to the sections above. Each item respects CLAUDE.md: simulation numbers in
`tuning.ts`; drawing only reads the simulation; player-facing words are `TODO(joel)`.

### P0: foundations of "finished"

1. **Sound for every state of a round.** A procedural sea bed, a field layer, event one-shots and
   stingers, from licensed or CC0 sources with a provenance file. Evidence: §3 (sea audio is
   feasible in Web Audio; "lacks sound" is a recorded complaint; broadcasts layer crowd and
   commentary); §5 (silence is dead air). Check: a full round with the screen covered still says
   what is happening.
2. **Music that is ours, with a streamer music-off switch,** and a volume set from the Deck.
   Evidence: §3 (Twitch mutes matched VOD audio; buying a game grants no broadcast right).
3. **Every hazard in three beats: tell, act, aftermath.** A visible wind-up of at least the rule-11
   announcement length (fuse, gathering cloud, swirl forming, a shadow under the water), then the
   act with an impact frame, then something that stays (smoke, wreckage, a scorched sail, a calm
   patch). Evidence: §1 (anticipation, permanence, Nijman); §2 (Reeves et al.: expressive design
   shows cause and effect); rule 8 (viewers are late).
4. **The ceremony arc with designed transitions:** lobby with joiners visibly arriving, course
   flyover, countdown and start gun, race, final leg, finish, podium, results, then a transition
   card back to the lobby. No frame anyone would read as a reload. Evidence: §2 (every presented
   race uses a fixed ceremony); §5 (hard cuts and dead air read as unfinished).
5. **Readable sailing: a wind field and ladder lines on the water.** The animated wind shows why
   boats move; ladder lines or a position ribbon show who is ahead without the tower. Evidence: §2
   (LiveLine's Emmy; SailGP's own account of what casual viewers read). The regatta's wind is
   already what makes it race (`RESULTS.md` Step H).
6. **No global slow motion or hit-stop in the live race.** Keep slowed time for replays and the
   photo. Evidence: §1 plus rule 40.
7. **Lightning and flashes within photosensitivity limits.** No more than three flashes in any
   second, and no large saturated-red flashes. Source: WCAG 2.3.1, "Three Flashes or Below
   Threshold" (https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html,
   known standard, **not opened in this session**). A stream reaches a public audience, and a
   storm effect is where this would go wrong.

### P1: feels premium

8. **An announcer strip** (text, one line at a time, on the board places of rule 23). It calls lead
   changes, a boat climbing many places, a hazard about to strike ("the kraken stirs ahead of the
   leaders"), near misses, and the final leg. It names marbles, unlike crowd events (rule 11),
   because naming is the hook (prior report). Evidence: §2 (commentary credited by the makers;
   callers point out moves; the makers' own toy has a voice). A voice (TTS or recorded) is P2 and
   unresearched here.
9. **Dynamic music intensity**: layers that follow suspense (field close, hazard live) and a lift
   for the final leg; the bed alone over a photo finish. Evidence: §3 (Mario Kart's final lap;
   suspense findings in §6).
10. **A slowed replay of the finish** when the margin is under a threshold (the photo rule's
    0.1 s, or wider), shown before the podium. Evidence: §2 (Jelle's use slow-mo replays for drama
    and timing); §6 (photo finishes are rare: 2 in 35, so make them count). Needs a tick ring
    buffer on the Stage. It reads recorded ticks, so the simulation is untouched.
11. **Eased UI everywhere**: tower rows slide with an up or down arrow, numbers tick, cards enter
    with a small overshoot. Evidence: §4 (easing is the agreed principle).
12. **Dramatic irony from information asymmetry**: show the viewer the danger before the boats
    reach it (a fin circling, a fog bank on the course ahead, the kraken's shadow), with the shot
    system's rules (rule 36: only when it shows the race). Evidence: §2 (Cheung and Huang;
    Reeves' "suspenseful").
13. **Crowd reactions** in the audio, swelling on lead changes, near misses and close finishes.
    Evidence: §3 (piped-in crowd in the broadcasts).
14. **A personal result for every viewer** ("14th, up 9, survived the whirlpool"), on the Watch page
    when it exists. On the Stage only the visitor's own (rule 25). Evidence: §6 (payoff depends on
    your side; per-viewer moments).
15. **Measure suspense**: add the Ely-Frankel-Kamenica trace, per-boat moments, the effect of each
    hazard on order, and dead-air seconds to `npm run story`. Gate new hazards on them as rule 8
    gates cards. Evidence: §6.

### P2: delight

16. Mild squash on boats and marbles at impacts and landings, and a local shake on a struck boat
    without a world freeze. Cost it with `?drawtime=1`. Evidence: §1 (Sakurai; Kao's moderation).
17. A camera kick for the largest events only, from the shot camera. Evidence: §1 (Kao; an
    encoder inference).
18. Persistent wakes and foam, and gulls that scatter when a cannon fires. Evidence: §1 ("lushness"
    and permanence).
19. A highlight reel between races: the biggest swing, the hazard with the most victims, the
    finish. **Unresearched here** (Mario Kart TV not searched).
20. A voiced announcer: browser TTS, or recorded lines. **Unresearched here**; the risks are
    licence (voice), cost and monotony.

---

## Gaps and what could not be verified

- No talk or video was watched. The lists of techniques in Jonasson and Purho's and in Nijman's
  talks are second-hand.
- Kao (2020) results come from summaries. Bryant, Comisky and Zillmann (1977) results were not
  found. The "2.53 to 2.91% per SD of suspense" figure was not tied to a confirmed paper.
- Sonniss: whether shipping its files inside a website counts as redistribution was not verified.
  Read the official licence before any file goes in `public/`.
- The current Twitch music guidelines text could not be opened. Whether "Soundtrack by Twitch"
  still exists is contradictory in the sources.
- Not searched (search budget exhausted): Mario Kart TV highlight reels, what gets clipped on
  Twitch, TTS announcers in chat games, Fall Guys intro and elimination presentation, Marbles on
  Stream's own audio and winner presentation, OpenGameArt licences, a Web Audio thunder method,
  number tickers and rank animation in broadcast graphics.
- No source measured which polish features chat-game viewers notice. Section 5's list of cheap
  signals is inference.
- The WCAG flash threshold is cited from knowledge of the standard, not from a page opened here.
