# Sea hazards for the ships: how games do them, and how to do them in a race nobody steers

Research for the Ships push (12 to 300 self-sailing boats, each carrying a viewer's marble, round
buoys on a sea course). Written 2026-12-18.

## How this was gathered, and its limits

- Every outside fact below comes from a web search, and the URL given is the page the search
  result quoted. Page fetches failed: `en.wikipedia.org`, `www.gamedeveloper.com` and
  `seaofthieves.wiki.gg` did not resolve from this session, so no page was read in full. A claim
  here is as good as the search snippet behind it, and most snippets are from fan wikis and
  guides, not from the developers.
- The session's web-search budget (shared by every agent in the turn) ran out before these
  were searched: Sid Meier's GDC talk on how players perceive odds, the findings of the CHI PLAY
  2024 racing-balance paper, Salen and Zimmerman on feedback loops, XCOM's hidden hit-chance
  adjustments, Crash Team Racing, Pirates Outlaws, Windbound, Sunless Skies, and any game's
  sandbar, cannon or doldrums mechanic. These are listed again under "Not verified".
- In-repo evidence (our own measurements) is cited by file and rule number. It is the strongest
  evidence here, because it is measured on our simulation.
- No figure is invented. Where a source gives no number, none is given.
- Names: games' own names for things (their monsters, items, places) are given only to say what
  was looked at. Nothing here suggests using them. The player-facing names of our hazards are
  `TODO(joel)` (CLAUDE.md, prototype rules). The kraken, the sirens, Charybdis and Moby-Dick are
  public-domain mythology and literature. They are inspiration, not names we have chosen.

## 1. Hazard by hazard: what games and old stories do

### Kraken (a giant grabbing creature)

- **Sea of Thieves.** The warning is the sea turning black and a music cue. The ink slows a ship
  to a crawl. One source says the music shifts about 30 seconds before it strikes. Up to eight
  tentacles rise. A tentacle can grab and hold a player. The kraken leaves when enough tentacles
  are destroyed, after about 15 real minutes, or when the ship sails out of the ink. Its body is
  never seen. ([digitaltrends](https://digitaltrends.com/gaming/sea-of-thieves-how-to-defeat-the-kraken),
  [ibtimes](https://www.ibtimes.com/sea-thieves-how-find-fight-kraken-3495101),
  [gamesradar](https://www.gamesradar.com/sea-of-thieves-kraken-guide), as summarised by search;
  fan sources, possibly dated.)
- **Sea of Thieves, rarity.** It spawns only in open water away from islands, only one at a time
  on a server, and not while another world event is active. No spawn rate has been published.
  Coverage calls it "fairly rare". One forum player logged five in about eight hours and found
  that high. ([ibtimes](https://www.ibtimes.com/sea-thieves-how-find-fight-kraken-3495101),
  [windowscentral](https://www.windowscentral.com/sea-thieves-kraken-how-find-and-kill-kraken),
  [forum](https://www.seaofthieves.com/forum/post/1127231))
- **The Wind Waker's giant squid.** It is hidden until it rises, but a flock of circling seagulls
  always marks where it is. Sailing near it pulls the boat into a whirlpool. If the boat reaches
  the centre, it is sucked up and spat out to the edge of that part of the sea: it is moved, not
  killed or trapped. ([zeldawiki](https://zeldawiki.wiki/wiki/Big_Octo_(Great_Sea)),
  [zeldadungeon](https://www.zeldadungeon.net/wiki/Big_Octo))
- **Atlas.** A summoned late-game boss. Only its tentacles can be hit, and it calls up waves of
  ghost ships. ([pcgamer](https://www.pcgamer.com/atlas-mmo/); from a guide based on a Steam
  user's tips.)
- **Sonic & All-Stars Racing Transformed, Ocean View.** On the last lap the course runs into the
  sea, the racers become boats, and there is a giant squid among the hazards.
  ([sonicretro](https://info.sonicretro.org/Ocean_View))
- **Folklore.** Erik Pontoppidan's *Natural History of Norway* (Danish 1752 to 1753, English
  1755) gave the most detailed early account: an octopus of enormous size, reputed to pull ships
  down, drawn from sighting reports and from Olaus Magnus. Melville cites "the great Kraken of
  Bishop Pontoppodan" in *Moby-Dick*.
  ([wikipedia via search](https://Www.Wikipedia.org/wiki/Kraken),
  [Cambridge history](https://www.hist.cam.ac.uk/node/202),
  [archive.org scan](https://archive.org/details/naturalhistoryNc1Pont))

### Sea monsters in general (sharks, a great shark, things in the dark)

- **Sea of Thieves' giant shark.** Tense music is the cue. It rises behind the ship, in open
  water only, and sailing close to land makes it swim off (sources disagree on whether it
  despawns). ([seaofthieves.fandom](https://seaofthieves.fandom.com/wiki/Megalodon),
  [ibtimes](https://ibtimes.com/sea-thieves-how-find-hunt-megalodon-3492342))
- **Maelstrom (a 16-ship naval battle royale).** Sea monsters fill the water over time, as its
  version of the shrinking zone, and wreck a ship in one hit.
  ([pcgamer](https://www.pcgamer.com/its-battle-royale-at-sea-in-fantasy-naval-combat-game-maelstrom),
  [gamegrin](https://www.gamegrin.com/news/maelstrom-attempts-a-battle-royale-at-sea/))
- **Subnautica.** Players report that a leviathan's roar was heard echoing through an area before
  the creature was seen, and complained when an update made that harder. This is player
  testimony, not a developer statement.
  ([steam thread](https://steamcommunity.com/app/264710/discussions/0/350542683201420979),
  [unknownworlds forum](https://forums.unknownworlds.com/discussion/comment/2354645))
- **Sunless Sea.** Terror rises in darkness and far from light. Turning the ship's light off
  raises terror but lowers the chance of drawing monsters: one choice, two hazards traded.
  Failbetter's director says they suggest "something terrible scuttling in the darkness" with
  lighting and sound and let fear do the rest.
  ([sunlesssea wiki](https://sunlesssea.fandom.com/wiki/Terror?oldid=3992),
  [mobygames](https://www.mobygames.com/game/71093),
  [inverse](https://www.inverse.com/article/22600-sunless-sea-failbetter-games-zubmariner-interview))
- **Raft.** A shark circles and bites the raft's outer edges. Armour on the outer pieces stops it.
  ([progameguides](https://progameguides.com/raft/how-to-stop-shark-attacks-in-raft/),
  [raft wiki](https://raft.fandom.com/wiki/Threats?diff=4976))

### The white whale (Moby-Dick)

- **The source.** On 20 November 1820 a sperm whale rammed and sank the whaleship *Essex* in
  the Pacific. Melville's attack on the *Pequod* in *Moby-Dick* (1851) follows that story
  closely, and he also drew on a real white sperm whale known as Mocha Dick.
  ([history.com](https://www.history.com/this-day-in-history/november-20/american-vessel-sunk-by-sperm-whale),
  [smithsonian](https://www.smithsonianmag.com/smart-news/inside-the-terrifying-true-story-of-the-sperm-whale-that-sank-the-whale-ship-essex-and-inspired-herman-melvilles-moby-dick-180985362/),
  [history.com, Mocha Dick](https://www.history.com/articles/was-there-a-real-moby-dick))
- **In games.** The searches found whales as prey (Black Flag's harpooning), not as a hazard
  that rams a ship ([ubisoft](https://news.ubisoft.com/en-us/article/2ld4JIABg5aOvoiUlJlUWF/deep-dive-into-the-naval-gameplay)).
  No game's ramming whale was found. The nearest analogue is a big creature that surfaces behind
  a ship after a music cue (the giant shark above).

### Sirens and mermaids

- **The Odyssey, Book 12.** The sirens, then the strait between Scylla (a six-headed monster
  that takes one sailor per head) and Charybdis (a whirlpool that threatens the whole ship).
  Odysseus keeps to Scylla's side and loses six men rather than the ship. After the wreck he
  survives by clinging to the mast.
  ([sparknotes](https://www.sparknotes.com/lit/odyssey/section7/),
  [Pope translation on Gutenberg, via scribd](https://www.scribd.com/document/635422940/TheOdysseyBook12),
  full texts at [standardebooks](https://standardebooks.org/ebooks/homer/the-odyssey/william-cullen-bryant/text/book-12)
  and [sacred-texts](https://sacred-texts.com/cla/homer/ody/ody12.htm)). The wax in the
  sailors' ears and Charybdis swallowing the sea three times a day were not confirmed by any
  search snippet. Check them against a full text before using them.
- **Sea of Thieves' mermaid statues.** They stand in the shallows around islands and are found
  by "the deep hum of their mermaid song": a lure heard before it is seen.
  ([medium guide](https://medium.com/golden-sands-blogpost/ultimate-guide-to-the-shrouded-spoils-6903061b45ce),
  [neowin](https://www.neowin.net/news/sea-of-thieves-shrouded-spoils-major-update-rolls-in-with-fog-and-some-serious-overhauls))
- No game was found in which a siren steers a ship off course. That behaviour, the one we want,
  is from the myth alone.

### Whirlpool (Charybdis, the maelstrom)

- **Black Flag's waterspouts.** On the minimap they are an orange circle. Getting close does
  heavy damage. Inside, a guide's advice is to slow to half sail to steer better, and to brace if
  pulled to the centre. Players say they wander and sometimes come in groups. The remake has two
  kinds. ([primagames](https://primagames.com/eguides/assassins-creed-iv-black-flag-eguide/reference-analysis/naval-guide),
  [steam thread](https://steamcommunity.com/app/242050/discussions/0/666827316276205805),
  [ubisoft](https://news.ubisoft.com/en-us/article/2ld4JIABg5aOvoiUlJlUWF/deep-dive-into-the-naval-gameplay))
- **The Wind Waker's cyclones.** Approaching one sucks the boat in. If the player fails, the boat
  is blown to a random place. Beaten, it becomes a way to travel: the hazard turns into a warp.
  ([gamerguides](https://gamerguides.com/the-legend-of-zelda-the-wind-waker/guide/walkthrough/hyrule-and-the-forsaken-fortress/the-tower-of-the-gods-outside-and-outset-island),
  [zeldawiki](https://zeldawiki.wiki/wiki/Cyclos))
- **Sail Forth: Maelstrom.** An expansion built round "colossal vortexes" from a tempest
  ([epic store](https://store.epicgames.com/p/sail-forth-maelstrom-e0ceec)). How they play was not
  found.
- **Poe, "A Descent into the Maelström" (1841).** A hurricane drives a fishing boat into the
  whirlpool. The fisherman sees that objects of different shapes and sizes go down at different
  rates (larger faster, spheres fastest) and survives by lashing himself to a barrel.
  ([wikipedia via search](https://en.wikipedia.org/wiki/A_Descent_into_the_Maelstr%C3%B6m),
  [ebsco](https://www.ebsco.com/research-starters/literature-and-writing/descent-maelstrom-edgar-allan-poe),
  [text at lit2go](https://etc.usf.edu/lit2go/147/the-works-of-edgar-allan-poe/5262/a-descent-into-the-maelstrom/)).
  A real-world note from the same search: only small craft are in danger in a real maelstrom
  ([wikipedia, Whirlpool](https://en.wikipedia.org/wiki/Whirlpool)).

### Storms, lightning, hurricane

- **Sea of Thieves.** A storm is a dark cloud roaming the sea, visible from far off. In it the
  wheel pulls to one side, an unanchored ship spins, and rain fills the hull. Lightning can strike
  through the hull. The flash comes before the thunder. Players disagree on how accurate the
  lightning is. ([wiki](https://seaofthieves.wiki.gg/wiki/Storms),
  [wiki, Lightning](https://seaofthieves.wiki.gg/wiki/Lightning),
  [forum](https://www.seaofthieves.com/es/community/forums/post/916856), all as summarised by
  search)
- **Sid Meier's Pirates! (2004).** Storms sit at the centres of low-pressure areas shown by clouds.
  They give strong winds that usually help a ship sail in any direction, and they also threaten
  any ship passing underneath: a storm is a gamble, not only a cost. The 1987 game lists storms,
  shoals and reefs as hazards to watch.
  ([wikipedia via search](https://en.wikipedia.org/wiki/Sid_Meier%27s_Pirates!_(2004_video_game)),
  [1987 entry](https://Www.wikipedia.org/wiki/Sid_Meier%27s_Pirates!))
- **Black Flag Resynced.** Lightning can fall into the water and do area damage
  ([ubisoft](https://news.ubisoft.com/en-us/article/2ld4JIABg5aOvoiUlJlUWF/deep-dive-into-the-naval-gameplay)).
  One report says the remake's storms came too often, and a later patch fixed the weather
  ([gamesradar](https://www.gamesradar.com/games/assassin-s-creed/the-terrible-weather-in-assassins-creed-black-flag-resynced-is-fixed-in-a-new-patch-that-also-adds-hints-for-a-notorious-boss-fight/)).
  A hazard can be overused.
- **Mario Kart's lightning.** Mostly given to racers in the back half. It shrinks the racers ahead
  of the user (in Mario Kart 8, those ahead only), and in several games how long each stays small
  depends on rank: last recovers first, the leader last.
  ([mariowiki](https://www.mariowiki.com/Lightning_Bolt),
  [mariokart fandom](https://mariokart.fandom.com/wiki/Lightning))
- **Mario Kart's thundercloud.** In the arcade games it sticks to a racer and goes off after a set
  time; one source says it can be passed on. In Mario Kart Wii it starts at once, speeds the
  holder up and cannot be thrown. ([mariowiki](https://mariowiki.com/Thunder_Cloud),
  [mariokart fandom](https://mariokart.fandom.com/wiki/Thunder_Cloud))
- **FTL.** A storm beacon halves the reactor, and it does the same to the enemy, so a storm can
  level a fight. ([ftl wiki](https://ftl.fandom.com/wiki/Plasma_Storm),
  [steam thread](https://steamcommunity.com/app/212680/discussions/0/1621724915808989055))
- **Hurricane.** No game's hurricane was found as its own mechanic. Poe's hurricane is what
  drives the boat into the maelstrom: one hazard delivering the boat to another (see above).

### Big waves, rogue waves, tsunami

- **Black Flag's rogue waves.** They come in storms and are announced, and shown on the minimap.
  Meeting one head on and bracing just before it hits avoids damage and losing crew overboard.
  ([primagames](https://primagames.com/eguides/assassins-creed-iv-black-flag-eguide/reference-analysis/naval-guide),
  [steam thread](https://steamcommunity.com/app/242050/discussions/0/666827316276205805))
- **Hydro Thunder Hurricane.** Secret routes are reached by timing a leap off a moving wave, and a
  wave machine's effect is first seen on the next lap.
  ([gamesradar](https://www.gamesradar.com/au/hydro-thunder-hurricane-review))
- **Riptide GP2.** Calm water is easy; bigger waves can be used for tricks or can wreck control,
  and a reviewer says the physics can have a big effect on the result.
  ([thexboxhub](https://www.thexboxhub.com/?p=12808),
  [steam](https://store.steampowered.com/app/257790))
- **Wave Race 64.** On one lake the tide goes out over the race, so the obstacles differ each lap:
  a pier blocks the way on the first lap and can be passed under later. One user review is the
  source, and another site gives the same text for a different course.
  ([mobygames review](https://www.mobygames.com/game/3541/wave-race-64-kawasaki-jet-ski/user-review/2699138/),
  [djcube](https://djcube.co.uk/wave-race-64/))
- **Uncharted 3.** The cruise ship sequence: the water system drove the ship, and the ship moved
  everything on it. A developer said it could have been faked on an animation curve but the
  simulation made it feel real. ([gamesradar](https://gamesradar.com/e3-2011-uncharted-3-and-the-leaky-cruise-ship),
  [cgw](https://www.cgw.com/Publications/CGW/2012/Volume-35-Issue-2-Feb-Mar-2012-/Drakes-Deception.aspx))
- No game's tsunami that carries a whole field forward was found.

### Fog

- **Sea of Thieves.** Fog rolls in at random and badly cuts sight. Players are told to use the
  crow's nest to see rocks and islands: fog is dangerous because of what it hides.
  ([neowin](https://www.neowin.net/news/sea-of-thieves-shrouded-spoils-major-update-rolls-in-with-fog-and-some-serious-overhauls),
  [pcgamer](https://www.pcgamer.com/sea-of-thieves-latest-free-update-adds-ominous-fog-and-loads-of-skeletons))
- **DREDGE.** Panic rises after dark. High panic brings hallucinations, including rocks that are
  not there and things that damage the boat. Rest, daylight and lights bring it down.
  ([casualgameguides](https://casualgameguides.com/walkthroughs/dredge/night-panic-aberrations-explained),
  [gamegrin](https://gamegrin.com/articles/six-things-i-wish-i-knew-before-playing-dredge),
  [gamepressure](https://www.gamepressure.com/dredge-pc/how-to-reduce-the-level-of-panic/zc10a6d)).
  The developers' talk on using the unseen ([gamedeveloper](https://www.gamedeveloper.com/production/leveraging-the-unseen-to-turn-players-worst-fears-against-them-in-dredge))
  could not be read.
- **Wave Race 64.** The calmest course is a misty lake ([giantbomb](https://www.giantbomb.com/games/3030-11969/)).
  Fog there is mood, not a mechanic.

### Rocks, reefs, sandbars

- Pirates! (1987) lists shoals and reefs among a captain's hazards
  ([wikipedia via search](https://Www.wikipedia.org/wiki/Sid_Meier%27s_Pirates!)).
- In Sea of Thieves, rocks matter most in fog (above).
- In DREDGE, panic makes rocks that are not there (above).
- No game's sandbar mechanic (grounding, then floating off) was found before the search budget ran
  out.

### Rapids and currents

- Black Flag Resynced has fast-moving currents in caves
  ([ubisoft](https://news.ubisoft.com/en-us/article/2ld4JIABg5aOvoiUlJlUWF/deep-dive-into-the-naval-gameplay)).
  Maelstrom has swift currents and a closing ring of "deadwater"
  ([mmohuts](https://mmohuts.com/?p=222818)).
- Our own water (rule 9, `src/core/water.ts`) and rafts (rule 12) are the nearest measured
  evidence: a current is depth and speed over a stretch, and every body of it needs a way out.

### Cannons

- Black Flag's advice is to watch enemy shots and brace before they land, which only works
  because a shot can be seen coming
  ([gamingtrend](https://gamingtrend.com/news/dont-dive-into-the-drink-dive-into-naval-combat-in-assassins-creed-black-flag-resynced/)).
- Atlas's ghost ships appear suddenly and block routes
  ([mein-mmo](https://mein-mmo.de/en/ghost-ships-conquer-the-sea-in-atlas,309149)).
- No game's shore cannon firing at a racing field was found.

### Doldrums (no wind)

- No video game with a becalmed mechanic was found. A tabletop adventure offers a choice: go round
  and lose time, or push through by oars or effort, with a survival track for a long calm
  ([a5e.tools](https://a5e.tools/node/3586)). Real sailors row small boats short distances and
  wait for the breeze to fill in by reading the weather
  ([slashgear](https://www.slashgear.com/1943650/can-you-sail-a-sailboat-with-no-wind),
  [pbo](https://www.pbo.co.uk/cruising/sailing-without-an-engine-how-i-jury-rigged-an-alternative-70098)).
- Our own regatta measurement is the relevant evidence. A boat cannot sail into the wind; with a
  steady wind and solid buoys, six boats sat pressed against a buoy all race. Boats now steer
  round a buoy close ahead and bear away when stopped (`docs/spikes/RESULTS.md`, Step H; rule 13).
  A calm is the same kind of dead stop for every boat at once.

### Battle-royale storms (a closing hazard as a clock)

- Fortnite shows the next safe circle on the map before the storm moves, has ten phases that
  shrink and hurt more as they go, and Epic has retuned the timing again and again after player
  complaints. ([epic docs](https://dev.epicgames.com/documentation/fortnite/using-basic-storm-controller-devices-in-fortnite-creative),
  [alphr](https://www.alphr.com/games/1009621/fortnite-battle-royale-the-storm-tips/),
  [pcgamesn](https://www.pcgamesn.com/fortnite/storm-circle-late-game-changes),
  [techradar](https://www.techradar.com/gaming/consoles-pc/fortnites-storm-circles-are-getting-nerfed-because-theyre-too-fast))

## 2. Principles

### 2.1 Telegraph for spectators: announce, then act

- A threat must be visible before it lands: an enemy needs "some kind of theatrics" to say damage
  is coming, usually a wind-up
  ([gamedeveloper](https://gamedeveloper.com/design/enemy-attacks-and-telegraphing)). Clarity plus
  enough time to react is what makes a telegraph work
  ([bugnet](https://bugnet.io/blog/how-to-design-enemy-attack-telegraphs)). Sound cues and colour
  coding are telegraphs too ([gamedeveloper, ARPG readability](https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs)).
  A misleading telegraph should still be clear; an unclear one feels random and unfair
  ([wayline](https://www.wayline.io/blog/the-art-of-the-fakeout-combat-design)).
- The sea games above all announce: black water and music before the kraken, music before the
  giant shark, seagulls over the hidden squid, a skull cloud over an active fort, a storm visible
  from far off, a rogue wave announced and on the minimap, a waterspout as an orange circle, the
  mermaid statues' song. Sources: the sections above, and the skull cloud
  ([gamesradar](https://gamesradar.com/games/action/sea-of-thieves-world-events)).
- Several put a far signal before a near one: a cloud on the horizon, then the event; a song, then
  the statue. That is two stages of warning.
- For an audience, Reeves, Benford, O'Malley and Fraser (CHI 2005) classify interfaces by whether
  the manipulations and their effects are hidden or shown. Shown manipulations with effects not
  yet revealed is the "suspenseful" quadrant
  ([nottingham eprints](https://eprints.nottingham.ac.uk/252),
  [doi](https://dx.doi.org/https://doi.org/10.1145/1054972.1055074)). A crowd vote shown on the
  Stage, whose effect comes seconds later, is that quadrant.
- Ours: rule 8 (a card fires at a marker, since viewers see the race late) and rule 11 (a crowd
  event is announced before it acts). Rule 11 also records that a gate lifting by itself inside
  the announcement made the event do nothing in three calls of four with a dozen marbles. A hazard
  must not be overtaken by what the course would have done anyway.
- What fits nobody-steers: the telegraph is not for dodging. The boats cannot react, and the
  viewers are 2 to 10 s late. It is for anticipation: "whose boat is going to be in it?" The
  warning should show where the hazard will be and roughly when, so viewers can find their own
  boat against it.

### 2.2 Fairness of random disasters in a race of luck

- Mario Kart's makers say outright that its catch-up is meant to be unfair. Hideki Konno tied the
  blue shell to wanting "a race where everyone was in it until the end"; Kosuke Yabuki said
  "sometimes life isn't fair" and that without it "it feels like something's missing"
  ([kotaku](https://kotaku.com/the-maker-of-mario-kart-justifies-the-blue-shell-5780082),
  [gamedeveloper](https://gamedeveloper.com/design/-sometimes-life-isn-t-fair-i-mario-kart-i-director-defends-blue-shell-game-design)).
  Only snippets were read.
- Its items are dealt by position (or, in newer games, by distance behind the leader): the back
  gets the strong ones, the front gets weak ones
  ([mariowiki, MK8](https://www.mariowiki.com/Mario_Kart_8_item_probability_distributions),
  [nintendosoup](https://nintendosoup.com/in-depth-analysis-reveals-how-mario-kart-worlds-item-system-works/amp/),
  [wikibooks](https://en.wikibooks.org/wiki/Mario_Kart_DS/Items)).
- Lightning scales by rank: one event, everyone hit, the leader worst
  ([mariowiki](https://www.mariowiki.com/Lightning_Bolt)). That reads as fair because it is one
  rule for all, and it mixes because it falls harder on the front.
- Research on racing-game balance is thin. A 2014 CHI PLAY paper says there is little work on it
  outside shooters ([doi](https://unpaywall.org/10.1145%2F2658537.2658701)). A 2024 CHI study of
  seven balancing mechanics with eight pairs of players found that how fair a mechanic feels
  depends on its details and context
  ([doi](https://doi.org/10.1145/3613904.3642441)); its detailed findings were not read. Critics
  call rubber banding a betrayal of competition
  ([avclub](https://www.avclub.com/5-games-totally-ruined-by-rubberbanding-ai)), but in a
  nobody-steers race there is no skill for it to cancel.
- What fits: viewers do not own a skill that a disaster can rob. They own a boat. A disaster feels
  unfair when it picks one marble out ("why me?"), and fair when it is a place or a rule anyone
  could have been in. Rule 11 already forbids an event naming a marble.

### 2.3 Disasters that make stories beat disasters that subtract time

- Valve's Left 4 Dead director exists to "generate dramatic game pacing", in build-up, peak and
  relax ([valve pdf](https://cdn.fastly.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf),
  [valve wiki](https://developer.valvesoftware.com/wiki/L4D2_Director_Scripts)).
- RimWorld's storytellers are named pacing presets: one raises tension on a rising curve with
  threats on a cycle, one fires at random, one leaves long gaps
  ([rimworld wiki](https://rimworldwiki.com/wiki/AI_storytellers),
  [Randy](https://rimworldwiki.com/wiki/Randy_Random)). Community-measured numbers, not quoted.
- The memorable sea hazards change where a ship is, not just how fast it goes: the squid spits the
  boat to the edge of the sea; the cyclone blows it somewhere random; the storm in Pirates! gives
  a strong wind in any direction as well as damage; Poe's fisherman survives by noticing what
  floats. A "minus N seconds" event leaves the order as it was, and makes no picture.
- Our own measurement agrees from the other side: a speed strip everyone crosses changed nothing
  (Step F in `docs/spikes/RESULTS.md`). A hazard that hits every boat the same is invisible in the
  result.

### 2.4 A hazard should mix the field, and closing it up is what mixes it

- Rule 26, measured: a field mixes only as far as it is closer together than what a piece can cost
  one marble. A push for the back half closed the field (tailwind: 90% home 23 s after the first
  against 31 s, quarter-way order 0.40 against 0.58 on `climb`, Step F), and closing a field up
  reorders nothing by itself.
- Regatta, measured: wind swings help more than they hurt; with a steady wind dead against the
  first leg, nine in ten were home 56 s after the first rather than 36. The tail is long because a
  swing can put the wind against the back while the front has finished
  (`docs/spikes/RESULTS.md`, Step H).
- From games: Mario Kart's lightning hits the leader hardest; FTL's storm cripples both sides;
  Pirates! storms help and hurt. A hazard that mixes either falls hardest on the front, or is a
  gamble whose odds are the same for all but whose outcome spreads boats apart where they were
  close.
- What fits a self-sailing fleet: put area hazards where the leaders will be when they act (they
  are announced first, so this is a choice of place, not a targeting of marbles), or make them
  catch-up by nature (a current or a wave that carries the back of the fleet forward, as our
  tailwind did).

### 2.5 No hazard may hold a self-sailing boat for good

- Ours: rules 7, 9, 13 and 31, each written after something trapped marbles or boats. A pool's
  last marbles stopped at its lip; a swirl at one speed held marbles in orbit for good; boats sat
  against a buoy with the wind ahead all race.
- From games, every grabbing or sucking hazard has an exit: the kraken leaves after a set time or
  when the ship is out of the ink; the squid and the cyclone throw the boat out; the giant shark
  goes when the ship nears land. In the myths Odysseus survives Charybdis on the mast, and Poe's
  fisherman on a barrel.
- What fits: every hazard has a time limit or a release built into it, and the release is
  measured the way rule 9 asks: `unfinished` with `--census`, and the regatta's own "every boat
  home".

### 2.6 Escalation through a race: calm, storm, finale

- Fortnite's ten storm phases shrink and hurt more as they go
  ([epic docs](https://dev.epicgames.com/documentation/fortnite/using-basic-storm-controller-devices-in-fortnite-creative)).
  Maelstrom fills its sea with monsters over time ([pcgamer](https://www.pcgamer.com/its-battle-royale-at-sea-in-fantasy-naval-combat-game-maelstrom)).
  Sonic & All-Stars Racing Transformed changes the course from lap to lap and sends the last lap
  into the sea ([sonicretro](https://info.sonicretro.org/Ocean_View),
  [pocketgamer](https://www.pocketgamer.com/sonic-all-stars-racing-transformed/hands-on-with-sonic-all-stars-racing-transformed-the-ever-changing-racer-for-3ds/)).
  Wave Race 64's tide changes the course each lap (single source, above).
- Left 4 Dead's relax phase is as deliberate as its peak (valve wiki, above). Black Flag
  Resynced's storms coming too often had to be patched (gamesradar, above).
- Ours: a race has one vote, and the hype meter's event comes after it (rule 24). At a dozen
  boats a race is short, so there is room for little: a calm opening, one built-in hazard mid
  race, the vote, and a finale.

### 2.7 Rarity tiers: a kraken should feel special

- Sea of Thieves keeps its kraken rare by conditions, not only odds: open water, one per server,
  and never while another world event is on (ibtimes, above). Its skull cloud has a stronger,
  rarer red variant ([gameskinny](https://www.gameskinny.com/o7jwc/sea-of-thieves-red-skull-cloud-event-explained)).
  The squid in Wind Waker has six fixed places on a chart (zeldadungeon, above).
- Mario Kart 64's blue shell was its rarest item (wikibooks/mariowiki, above).
- What fits: common hazards built into courses (rocks, sandbars, currents), uncommon ones the
  crowd votes for (storm, fog, calm, waves), and rare ones (the grabbing creature, the whale)
  allowed only under conditions: a long enough course, the hype meter full, not in the last
  race's memory. The conditions are ours to choose; no source gives odds to copy.

### 2.8 Combining hazards

- Sea of Thieves' fog matters because of the rocks it hides; DREDGE's dark brings rocks that are
  not there; Sunless Sea's light trades terror against monsters; Sea of Thieves' giant shark can
  arrive during a kraken (sources above); Poe's hurricane delivers the boat to the maelstrom.
- What fits: a pair works when one hazard changes how the other is met (fog makes the steering
  worse near rocks; a storm's wind drives boats toward a whirlpool's edge). Two that only add their
  costs are a longer race, not a better one. Rule 11's one-at-a-time applies to crowd events; a
  vote event over a built-in hazard is a pair the course chose.

## 3. Table: what each hazard could do to a self-sailing boat

Suggestions, grounded in the sources above. Mechanics use what `src/core/regatta.ts` already has:
a boat sails itself to the next buoy, cannot point within the no-go angle of the wind, and bears
away when stopped. No number here is measured; each needs `npm run regatta` at 12 and at 300.

| Hazard | What it does to a boat (suggested) | How it is told before it acts | How it could mix the field | Grounded in |
|---|---|---|---|---|
| Rocks | Solid, like a buoy; a boat that hits one stops and bears away | Seen on the course from the start | Little alone; a hazard only with fog or a current pushing toward it | Pirates! reefs; SoT fog and rocks; rule 13 |
| Reef | Shallow patch: slows a boat crossing it, does not stop it | Pale water over it, always visible | A shortcut across the reef against a longer clean line: boats sort by which they take | Pirates! shoals and reefs; our felt (rule 16) as a slowing patch |
| Sandbar | Grounds a boat for a short fixed time, then floats it off; or appears only at low water | Visible bar; if tidal, the water level drops before it shows | A tide that exposes it midway changes the course for the back of the fleet, not the front | Wave Race 64's tide (single source); rule 9 (a way out) |
| Rapids | A current along a channel: fast downstream, depth over the stretch | White water drawn from the current | Carries a bunched queue at one speed; mixes nothing unless a pack piece follows | Rule 9, rule 17; Black Flag currents |
| Whirlpool | A flow field that pulls in and round, and throws a boat out on a set side after at most one turn | A ring of swirl on the water for the whole race, or opening during the announcement | Boats enter in order and leave together, flung onward: a hold that releases | Black Flag spouts; Wind Waker squid and cyclone; Poe; rule 9 (orbits held marbles for good) |
| Storm | A moving area: strong wind inside (often helpful), and the steering made noisy | Dark cloud visible from far off, then rain | A gamble: boats inside go faster in a random direction; mixes where boats are close | Pirates! 2004 storms; SoT storms |
| Lightning | Strikes stall the struck boat briefly; inside the storm only | Flash before thunder; storm already announced; strike point marked a moment first | Strikes land where the most boats are, which is the pack near the front, so it falls hardest on the leaders | Mario Kart lightning by rank; SoT lightning; Black Flag area strikes |
| Hurricane | The finale form of the storm: the wind turns round a centre and drives boats along a ring | A wall of cloud closing in, then the announcement | Carries the whole fleet round; whoever is on the right side of it gains | Poe (hurricane into maelstrom); Fortnite's storm as a closing clock |
| Big wave / tsunami | A wave front crossing the course: boats it overtakes are carried forward with it for a stretch | The sea draws back, a line on the horizon, a horn | A front that starts behind the fleet carries the back up to the front: the sea's tailwind | Black Flag rogue waves; Hydro Thunder wave routes; our tailwind (rule 26) |
| Fog | Boats steer to a buoy they cannot yet see: aim drifts until it is close | A bank of fog visible on the course, rolling in | Spreads the boats across the water; costs the boats that drift, at random | SoT fog; DREDGE |
| Doldrums | The wind drops to nothing; boats drift on any current, or row slowly | The sails go slack and the water goes glassy; the vote's wording | Halts the front first if it starts at the front, and the back catches up; a field closer together | Tabletop becalmed rules; our regatta (wind against the back left a long tail) |
| Cannons (shore) | A shot lands in a marked spot; a boat there is pushed aside, not stopped | Puff of smoke, then the splash marker, then the splash | Fired at the place where the pack will be: hits the crowd, so the front more | Black Flag brace (projectiles seen coming) |
| Kraken | Tentacles rise in a marked patch; a boat in one is held a fixed time, then tossed onward | Water darkens, then music, then tentacles break the surface | Holds those it catches and lets them go together; rare | SoT kraken; Wind Waker squid; Atlas; Pontoppidan |
| Sea monster (other) | One creature crosses the course; boats near it are pushed off their line | A fin or shadow, a sound before it is seen | A wake of disturbed boats across the pack | SoT giant shark; Subnautica's roar (players' account); Raft |
| White whale | Surfaces in the course: a solid body for a moment, then dives, leaving a wake | Spout on the horizon, a long sound, then the back breaks the water | Rams the line the leaders sail; the wake pushes boats sideways | The *Essex* and *Moby-Dick* |
| Sirens | A lure: boats in range steer toward a point off the line (rocks) for a set time, then resume | Song heard first, then a figure on the rocks | Takes boats off the best line in a band of the course, so whoever is in that band loses | The Odyssey; SoT statue song |

Rules from our own code that every row must keep: a hazard never closes a boat against something
it cannot leave (rule 7, rule 13); anything that holds or circles a boat lets it go (rule 9); a
hazard announced by the crowd is announced before it acts and never names a boat (rule 11); every
number for it is in `tuning.ts` (rule 3); it is raced by the tools before it is kept (rule 8).

## 4. What is evidence and what is suggestion

### Backed by evidence

- Sea games telegraph their big hazards early and in more than one channel: colour of the water,
  music, a cloud, birds, a song, a minimap mark. (Sea of Thieves, Wind Waker, Black Flag; fan
  sources, cited above.)
- The grabbing and sucking hazards in those games all end: after a time, when the ship leaves the
  area, or by throwing the ship out. (Sea of Thieves, Wind Waker; cited above.)
- Mario Kart's designers made catch-up deliberately, and its lightning falls hardest on the
  leader; they defend it as unfair on purpose. (Kotaku, mariowiki; snippets only.)
- Pirates! storms help and hurt at once; FTL storms hit both sides.
- Fortnite's and Maelstrom's closing hazards escalate through a match; Black Flag Resynced's
  storms came too often and were patched down.
- The kraken in Sea of Thieves is kept rare by conditions; no odds are published.
- Our own: a tailwind for the back closes the field (Step F); closing the field reorders nothing
  by itself (rule 26); a steady wind against the fleet lengthened the regatta's tail and swings
  shortened it (Step H); solid buoys trapped boats until they learned to bear away (rule 13);
  water that circles held marbles for good (rule 9); an event overtaken by the course did nothing
  (rule 11).

### Suggested, not yet tested

- That a wave front from behind the fleet works as the sea's tailwind.
- That a whirlpool should throw boats out on a fixed side after at most one turn.
- That area hazards be placed where the pack will be when they act, so they fall on the front
  without naming anyone.
- The three rarity tiers and the conditions for the rare ones.
- The pairs (fog with rocks, storm with whirlpool) and the hurricane as a finale.
- Every row of the table. None has been built or raced.

### Not verified

- Full texts of any page (fetches failed); the wax and the three-times-a-day details of the
  Odyssey; Poe's cylinder passage; exact Mario Kart item tables.
- Not searched, budget spent: Sid Meier's talk on perceived odds, the 2024 CHI racing-balance
  findings, feedback loops in *Rules of Play*, XCOM's hidden adjustments, Crash Team Racing,
  Pirates Outlaws, Windbound, Sunless Skies, and any game's sandbar, shore cannon or doldrums.
- No game found that does a ramming whale, a tsunami that carries a field, sirens that steer a
  ship, or a becalmed race.
