# Rivals and neighbours of "Marbles on Stream": chat-played marble racers and other audience-played stream games (state of the world, 29 November 2026)

Reading notes for the report writer:

- Every figure carries the date it was read. "Read 2026-11-29" means I opened the page or API that day. "Via search summary" means the page itself was not opened and the figure comes from a search engine's summary of it: treat those as weaker.
- Steam concurrent players for a streamer-run game count the **streamers running it**, not their viewers. Twitch category figures count only streams filed under that category; overlay tools (Stream Avatars, Crowd Control) run under other categories and are invisible there.
- SullyGnome "year to date" figures are the page's own summary text for 2026. Its "30 days" window is 30 Oct to 29 Nov 2026.
- Steam review counts are the English-language count shown on the store page. Steam's review JSON endpoint redirected and could not be read, so all-language totals are missing.
- No private individuals are named. Studios and products only.

## 1. Chat-played marble racers: who exists, what they sell, who is alive

### Takeaway
Marbles on Stream is the only chat-played marble racer with measurable traction (about 170 streamers running it at any moment, about 2,400 average Twitch viewers, 73 seasons shipped). Everything else found is either a few weeks to a year old with single-digit reviews, a paid overlay with no public usage figures, or a TikTok gift game with no public figures at all.

### Cited Findings

**Marbles on Stream (the reference, Pixel by Pixel Studios)**
- Free to play on Steam, Windows, in-app purchases, requires a Twitch account; viewers type `!play`; 84% positive of 1,578 English reviews, 93% of 16 in the last 30 days (read 2026-11-29) — [Steam store page](https://store.steampowered.com/app/1170970/Marbles_on_Stream/)
- Release date conflict: the store page shows 28 Mar 2018; Steam's appdetails API returns 6 Nov 2019 (read 2026-11-29) — [Steam store page](https://store.steampowered.com/app/1170970/Marbles_on_Stream/); [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=1170970&cc=us&l=en)
- Steam concurrents: 203 current, 214 24-hour peak (2026-11-29); October 2026 average 166, peak 290; every month of 2025 and 2026 averages between 146 and 180; all-time peak 584 in December 2021 — [SteamCharts](https://steamcharts.com/app/1170970)
- Steam API current players 198 at 22:44 UTC 2026-11-29 — [Steam Web API](https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=1170970)
- Twitch, 30 days to 2026-11-29: 2.4K average viewers (down 7.6%), 87 average channels, 1.7M hours watched, 3.6K streamers, peak 37.5K, 99th by average viewers. 2026 to date: 20.8M hours watched, average 2,603 viewers — [SullyGnome](https://sullygnome.com/game/Marbles_On_Stream)
- All-time Twitch peak 100,141 viewers on 2019-10-13 (read 2026-11-29) — [TwitchTracker](https://twitchtracker.com/games/509511)
- Still shipping: Season 73 began 27 Oct 2026 (runs to 7 Dec), patches on 27 and 29 Oct 2026; 385 Steam news items in total; seasons arrive roughly every six weeks back to at least 2022 — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1170970&count=60&maxlength=300)
- Seasons run 6 weeks; a viewer earns season points by placement; a viewer may hold timers with at most 3 streamers at once or earns nothing — [Marbles on Stream wiki, Racing](https://wiki.pixelbypixel.studio/racing)
- Discord server "Pixel by Pixel Studios" (shared by Marbles on Stream and Marble Racing Manager): about 30,198 members, 5,709 online (read 2026-11-29 22:46 UTC) — [Discord invite API](https://discord.com/api/v9/invites/pixelbypixelstudios?with_counts=true)
- Twitch only as of 10 Nov 2026. The developer said YouTube was "in the future plans" on 1 Apr 2021, and a forum officer said on 3 Jun 2024 that Kick and YouTube were targeted for end of 2024; neither had shipped by Season 73 — [CommunityGames guide](https://www.communitygames.io/guides/marbles-on-stream-kick-youtube) (a competitor's page, citing Steam forum posts)
- What is sold: coins, used for cosmetics; a developer reply lists free ways to earn coins, including by streaming the game (thread dated 28 Oct 2020) — [Steam discussions search](https://steamcommunity.com/app/1170970/discussions/search/?q=marble+manager)
- Its partner programme ran on Captain.tv (the Stream Raiders company) until March 2025 — [Stream Raiders fan wiki copy of the shutdown announcement](https://streamraiders.fandom.com/wiki/Sunset)

**The rest of the field**

| Game | Platform, install | Price | Viewer joins by | Viewer control in race | What is sold | Traction (date) | Alive? |
|---|---|---|---|---|---|---|---|
| Marble Racing Manager | Browser; Twitch | Free | Account for managers; "one emote" for stream viewers | None in the race itself; hype and redemptions change the next race | Crystals (a $4.99 pack is recorded), weekly pass, cosmetics | 2.4K managers; Twitch 30-day average 2 viewers, 5 streamers (2026-11-29) | Yes, patched 2026-11-29 |
| Chat Arena Marble Race | Browser source; Twitch and Kick together | Free | `!race` (page also says `!join`) | None | Chat Arena+ at $4.99 a month, cosmetic only | Site counters all read 0 (2026-11-29); nothing else public | Unknown; no dates on site |
| Avalanche (CommunityGames.io) | Browser source; Kick, Twitch, YouTube in one lobby | $9 a month or $90 a year, paid by streamer | Typing `play` | None ("Nobody steers anything, including you") | Subscription for the whole game set | No usage figures; up to 500 marbles | Yes, guide dated Nov 2026 |
| Tumble Marble | Windows download, itch.io; Twitch | Pay what you want, $0 allowed | `!join` | 14 power-ups by chat command, limited per race; bets (`!bet1` to `!bet8`); teams | Nothing | No rating count shown; v4.0 devlog "48 days ago" (about 12 Oct 2026) | Yes |
| Marble Champions | Steam, Windows | $14.99 | `!join` (added 6 Aug 2025) | None stated | The game | 9 reviews, 0 concurrent (2026-11-29) | Last update 17 Sep 2025; dormant |
| King Of The Chat | Steam, Windows overlay; Twitch Affiliate or Partner needed | $39.99 | Spending channel points or Bits | Marbles earn points in a plinko, spent attacking a throne | The game | 1 review, 0 concurrent (2026-11-29) | Last update 12 Apr 2025; dormant |
| Livecade Marble Race | Browser source; TikTok Live | "Get started free", pricing page not read | Comment or like | Gifts boost own marble, drop a banana or fire a shell at the leader, shake the pack | Not stated on page | No usage figures; "Updated November 2026" | Yes |
| TT Interactive Marble Race | Hosted page, needs TikFinity desktop app; TikTok Live | Free | Comment, like or follow | Same four gift actions | Nothing | None | © 2026, otherwise undated |
| CasinoHub Chat Races | Browser source; Twitch, Kick, YouTube | Free | One command, `!race` by default | None | Nothing stated; a toolkit for casino streamers | None | Article dated 20 Aug 2026 |
| QuackNana Marble Race | Open source; YouTube | Free | Typing `enter` | Super Chats, stickers, gifts and new members get a golden marble and a boost | Nothing | None | Unknown |

- Marble Racing Manager row — [site](https://marblemanager.fun); [patch notes](https://marblemanager.fun/patch-notes); [SullyGnome](https://sullygnome.com/game/Marble_Racing_Manager)
- Chat Arena row — [Chat Arena](https://chatarena.win); [Chat Arena marble race](https://chatarena.win/marble-race)
- Avalanche row — [Avalanche](https://www.communitygames.io/games/avalanche)
- Tumble Marble row — [itch.io page](https://biversen.itch.io/tumble-marble)
- Marble Champions row — [Steam store page](https://store.steampowered.com/app/2715940/Marble_Champions/); [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=2715940&count=60&maxlength=300); [Steam Web API players](https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=2715940)
- King Of The Chat row — [Steam store page](https://store.steampowered.com/app/3523820/King_Of_The_Chat/); [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=3523820&count=60&maxlength=300)
- Livecade row — [Livecade marble race](https://livecade.io/games/marble-race/)
- TT Interactive row — [wgmojo.gg](https://wgmojo.gg/widgets/games/marble-race)
- CasinoHub row — [CasinoHub article](https://www.casinohub.app/blog/chat-marble-races-for-streams)
- QuackNana row (via search summary, repository not opened) — [GitHub](https://github.com/lightmaker2012remake-cmyk/quacknanamablerace)

**Chat racers that are not marbles but sit in the same slot**
- Stream Racer (cars, Steam, free): 85% positive of 287 reviews; left Early Access 14 Oct 2026 after entering it 19 Jun 2020; 7 concurrent at 22:44 UTC 2026-11-29 — [Steam store page](https://store.steampowered.com/app/1333410/Stream_Racer/); [Steam Web API](https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=1333410)
- Stream Racer on Twitch, 30 days to 2026-11-29: 24 average viewers, 185 streamers, 17.5K hours watched; 2026 to date 159.1K hours — [SullyGnome](https://sullygnome.com/game/Stream_Racer)
- Stream Racer shipped five updates between 10 and 29 Oct 2026: 10 languages, grids of up to 250, a driver designed in a companion app who "ride[s] along in every race you join, on any channel", and tripled race "Fuel" — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1333410&count=60&maxlength=300)
- Poco Loco (vehicles, Steam, free, Twitch and Kick, up to 100 players, community track builder): Early Access 14 Oct 2026, 7 reviews, 0 concurrent on 2026-11-29, 30 news posts in seven weeks, sells "PocoPoints" for cosmetics (a horn at 124 PP on sale) — [Steam store page](https://store.steampowered.com/app/5262490/Poco_Loco/); [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=5262490&count=60&maxlength=300)
- Gear Heads (itch.io, Twitch, pay what you want): chat picks cars, colours and abilities; last devlog February 2025 — [CommunityGames alternatives guide](https://www.communitygames.io/guides/marbles-on-stream-alternatives)
- Race on Stream! ($0.99, released 13 Nov 2026) and Fighters on Stream (free, 2026) exist on Steam; 0 concurrent for the first on 2026-11-29 — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5317080&cc=us&l=en)

### Inferences
- Marbles on Stream's Steam concurrency has been flat to slightly rising for two years (146 in Jan 2025, 166 in Oct 2026). It is not declining, and nobody has taken share from it.
- The gap Marbles on Stream has left open for at least five years is platform: no Kick, no YouTube. Three browser products (Chat Arena, Avalanche, CasinoHub) were built into exactly that gap. None publishes a usage number, which I read as none having a number worth publishing; that is an inference, not a finding.
- The two paid installable marble games with chat joining added on (Marble Champions at $14.99, King Of The Chat at $39.99) have 9 and 1 reviews. A price on the streamer plus an install has not worked for a newcomer in this genre.
- Kick casino streamers are a distinct customer for chat races: the race is a way to hand out loyalty points between bonus rounds. It is a buyer the Twitch-first products do not serve, and one a Twitch-first game may not want.

### Gaps
- No Roblox chat-played marble racer was found. I did not search Roblox directly; Roblox has no Twitch chat bridge I know of, but that is unverified.
- itch.io download counts and rating counts are not shown publicly for Tumble Marble or Gear Heads.
- Chat Arena, Avalanche, Livecade: no usage, revenue, Discord or launch dates found. Chat Arena's homepage counters read 0, which may be a rendering failure rather than a real zero.
- StreamsCharts returned HTTP 403; no figures from it.
- All-language Steam review totals were not obtained.
- Livecade's pricing page was not read.

## 2. How is Marble Racing Manager doing?

### Takeaway
It launched in browser early access around 31 October to 1 November 2025, is patched almost daily, and has a small, heavily engaged core (about 2,400 accounts, 69,000 races a day) but almost no Twitch presence: 5 streamers and 2 average viewers over the last 30 days. I found no independent player commentary on its energy, stats or market at all.

### Cited Findings
- Launch: listing sites give 31 Oct 2025 (Kotaku) and 1 Nov 2025 (Grouvee, Gamescribe), early access, browser only (via search summary; no developer announcement found) — [Kotaku listing](https://kotaku.com/games/marble-racing-manager); [Grouvee](https://www.grouvee.com/games/457982-marble-racing-manager/)
- The site's own counters (read 2026-11-29): 2.4K managers, 17.4M races run, 69.2K races today, 2.7K marbles on trays, 124 marbles racing, 4 live streamer sessions, 2.1K battles fought, 33 teams, 1.6K tracks built, 751.7M gold paid out, 96.6M gold burned — [marblemanager.fun](https://marblemanager.fun)
- Self-description: "A living marble racing economy"; "Viewers join with one emote"; "No accounts to explain, no links to click" for stream viewers; "In-game currencies have no cash value"; footer says it "is built with Lovable" — [marblemanager.fun](https://marblemanager.fun)
- Twitch category "Marble Racing Manager", 30 days to 2026-11-29: 2 average viewers, 5 streamers, 1.6K hours watched, 179 hours streamed, peak 60. 2026 to date: 67.1K hours watched, peak 341, 3.6K hours broadcast — [SullyGnome](https://sullygnome.com/game/Marble_Racing_Manager)
- Patch notes list 823 changes; newest entry 29 Nov 2026 — [patch notes](https://marblemanager.fun/patch-notes)
- Energy: marbles "burn 1 energy per race and regen on the bench"; races run once a minute, about 1,440 a day; a Battery Factory building produces energy. Extra marbles cost crystals: "2, then 7, then 12, then 5 more than the last" — [how to play](https://marblemanager.fun/how-to-play)
- Real money: "New Subtember Pack in the Crystal Shop ($4.99): 1,100 Crystals plus a Resource Cache" (30 Aug 2026); a Crystal Shop button was added to the top bar on 8 Sep 2026; "delayed purchase delivery is shown as pending instead of a failed payment" (23 Oct 2026) — [patch notes](https://marblemanager.fun/patch-notes)
- Market: energy spent listing an item is no longer refunded when the order expires (16 Sep 2026); auctions for resold flair (31 Oct 2026); half of market tax funds a gold burn — [patch notes](https://marblemanager.fun/patch-notes); [marblemanager.fun](https://marblemanager.fun)
- Streamer side: "Streamer Wars" Round 4 sign-ups opened 25 Nov 2026; a viewer guide to joining on Twitch was added only on 15 Oct 2026; a "welcome bonus for new viewers" on 9 Nov 2026 — [patch notes](https://marblemanager.fun/patch-notes)
- Viewers can "stack hype to multiply rewards for the whole room" — [how to play](https://marblemanager.fun/how-to-play)
- Twitch Drops exist as a mechanism (crates, crystals, flairs; requires linking a Twitch account at a link page) but no campaign was running on 2026-11-29 — [drops page](https://marblemanager.fun/drops)
- None of the latest 60 Marbles on Stream Steam news posts (Oct 2022 to Oct 2026, first 300 characters each) mentions it — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1170970&count=60&maxlength=300)
- A Steam forum search of the Marbles on Stream hub for "marble manager" returned no thread about the game (read 2026-11-29) — [Steam discussions search](https://steamcommunity.com/app/1170970/discussions/search/?q=marble+manager)
- An aggregator shows 8.8 from 61 ratings, with no written reviews (via search summary) — [Ocean of Games](https://ocean-of-games.com/game/388747/marble-racing-manager)

### Inferences
- 69.2K races a day at one race a minute per track is about 48 tracks running around the clock. With 2.4K accounts and 2.7K marbles on trays this is an idle economy game played by a small core, not a stream game with an audience. The 4 live streamer sessions on the homepage agree.
- Twitch hours watched for 2026 to date (67.1K) against the last 30 days (1.6K) means the category averaged roughly 6K to 7K hours a month earlier in the year and now runs at about a quarter of that. Twitch viewing has fallen through 2026. This is arithmetic on SullyGnome's two figures, not something the page states.
- The studio did not cross-promote it in Marbles on Stream's Steam news, so it has been grown apart from the 3.6K streamers a month who run the main game. Whether that is deliberate is unknown.
- The studio's energy keeps turning up as a brake on reach: Marbles on Stream limits a viewer to three streamers at once, and Marble Racing Manager meters every race. Both protect an economy at the cost of casual joining. This is my reading.
- The streamer-facing onboarding (viewer guide, welcome bonus, chat bot check) all arrived in October and November 2026, a year after launch. The game was built as an economy first and a stream game second.

### Gaps
- **What players say about its energy, stats and marketplace: nothing found.** No Reddit thread, no Steam thread, no press review. The opinion lives in the Discord, which I cannot read. This key question is unanswered.
- Revenue, paying-player share, daily active users: not published.
- How marble stats affect race results: the page that would say so was not reachable from the pages I read.
- The launch date rests on aggregator listings read through search summaries, not a developer post.
- A fan encyclopedia claims "tens of thousands of active managers by early 2026"; it is unsourced and contradicts the site's own 2.4K, so I have not used it — [shapes.inc](https://shapes.inc/fandom/marble-racing-manager)

## 3. The main non-marble chat-played games: facts, hook, and what brings viewers back

### Takeaway
The neighbours with traction are free or cheap for the streamer, need nothing from the viewer but a chat line, and each has one reason to return that is not the round itself: a persistent avatar (Stream Avatars), cross-channel levels (Kukoro), a shared level streak (Words on Stream), or seasons and cosmetics (Marbles on Stream). The one that built a full free-to-play economy with account linking, Stream Raiders, reached 1.7 million players and still closed as "nowhere near profitable".

### Cited Findings

| Game | Platform, price | Viewer joins by | Hook | What brings viewers back | Traction (date) |
|---|---|---|---|---|---|
| Stream Avatars | Steam, $14.99 paid by streamer; DLC $4.99; Twitch, YouTube, Kick, Facebook, Trovo, Chzzk, DLive, TikTok (limited) | Chatting; `!commands` | Every chatter is a walking avatar on the stream; duels, boss fights, basketball | Stream currency spent on avatar looks, kept per channel; branded events | 95% of 1,324 reviews; 1,096 concurrent, 24-hour peak 1,251 (2026-11-29); Oct 2026 average 961; all-time peak 2,158 (Jan 2022) |
| Words on Stream | Browser, free; Twitch | Typing guesses in chat | Whole chat unscrambles words together against a level target | Levels and a streak the channel builds together | Twitch 30 days: 387 average viewers, 27 channels, 1K streamers, 279.3K hours; 2026 to date 4.3M hours (2026-11-29) |
| Kukoro: Stream chat games | Steam, $4.99 paid by streamer; Twitch | `!Kukoro` | A set of minigames where chat controls characters; up to 1,000 players in one | XP, levels, skins, pets, emotes, dances that work "on every channel"; monthly high scores | 97% of 920 reviews; 6 concurrent, 2026 monthly averages 12 to 27; Twitch 30 days: 80 average viewers, 448 streamers; 2026 to date 929.4K hours, peak 53,316 (2026-11-29) |
| Gartic on Stream | Browser, free | Guessing in chat | Chat guesses the streamer's drawing | Not stated | Twitch 30 days: 21 average viewers, 72 streamers; 2026 to date over 390K hours (2026-11-29) |
| Crowd Control | Free desktop app plus Twitch extension; Pro and Max subscriptions for streamer; Twitch, TikTok | Extension or link | Viewers pay to change the streamer's game | Nothing persistent for the viewer; 50 free coins per session | "over 200 game integrations" (June 2026); no usage figures published; 0 Steam concurrent (the Steam app is not how it is used) |
| Jackbox Party Packs | Paid by streamer ($15 to $30 a pack) | Room code at jackbox.tv, or the Audience Kit Twitch extension | Audience of up to 10,000 votes on answers | A new pack each year; nothing persistent | Not measured here |
| Twitch Plays Pokémon | A stream; free | Typing button names | Whole chat drives one game | The shared story | First run from 12 Feb 2014: 1,165,140 participants (Guinness), peak 121,000 simultaneous, 55M views |
| Stream Raiders | Web and mobile, free; account | Account, then placing units | Viewers place units in a streamer's battle every 30 minutes | Collection, battle pass, loot the streamer hands out | 1,721,019 lifetime players; 3K players and 100+ streamers at closure. **Closed 31 Mar 2025** |
| Cult of the Lamb integration | Built into a paid game, Twitch extension | Clicking in the extension; raffle to become a follower | Viewers vote on events and become named cult members | The viewer's follower lives on in the streamer's save | No usage figures found |
| Pokémon Community Game | Free Twitch extension | `!pokecatch` in chat | Catch, trade and battle across any channel running it | A personal Pokédex that persists across channels; weekly missions | 10.8M hours watched in Oct 2022 across streams using it (only figure found) |

- Stream Avatars row — [Steam store page](https://store.steampowered.com/app/665300/Stream_Avatars/); [SteamCharts](https://steamcharts.com/app/665300); [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=665300&count=60&maxlength=300)
- Stream Avatars ran paid-partner events inside streamers' overlays: Arknights: Endfield (22 Jan 2026) and Marvel Rivals (10 Oct 2026); added Chzzk, Kick emotes and seven languages on 22 Aug 2026 — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=665300&count=60&maxlength=300)
- Stream Avatars' Twitch category is negligible (2026 to date: about 6K hours, average 4 viewers) because it is an overlay, not a category — [SullyGnome](https://sullygnome.com/game/Stream_Avatars)
- Words on Stream row — [SullyGnome](https://sullygnome.com/game/Words_On_Stream); [wos.gg](https://wos.gg)
- Words on Stream's own claims (undated): "100% ONLINE AND FREE", over 300 thousand players or streamers, over 180 thousand hours watched weekly; made by Onrizon, which also runs Gartic on Stream, Gartic Show and Stream Pairs — [wos.gg](https://wos.gg)
- Kukoro row — [Steam store page](https://store.steampowered.com/app/1166990/Kukoro_Stream_chat_games/); [SteamCharts](https://steamcharts.com/app/1166990); [SullyGnome](https://sullygnome.com/game/Kukoro_Stream_chat_games)
- Kukoro: Early Access 6 Nov 2020, full release 2 Feb 2024; last Steam news post 20 Sep 2024; the developer disabled AFK mode in the Twitch category in Nov 2023 "to maintain a cleaner and more active Twitch category" — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1166990&count=60&maxlength=300)
- Gartic on Stream row — [SullyGnome](https://sullygnome.com/game/Gartic_On_Stream)
- Crowd Control row: 100 coins equal $1, bought by card or exchanged for Bits; channel points convert to coins; TikTok gifts link straight to effects; revenue split not disclosed, partners get a "higher revenue cut" — [Crowd Control feature list, June 2026](https://crowdcontrol.live/blog/every-crowd-control-feature-as-of-june-2026)
- Crowd Control, older: supported more than 100 games in May 2023 (via search summary) — [TechCrunch](https://techcrunch.com/2023/05/01/crowd-control-interactive-stream/amp/); streamers saw "a significant increase in Twitch Bits" with the extension active, per Twitch in 2019 (via search summary) — [Twitch blog](https://blog.twitch.tv/en/2019/02/15/the-evolution-of-speedrunning-crowd-control-caf6e259e848/)
- Jackbox row (via search summary) — [Jackbox streamer's guide](https://jackboxgames.com/the-jackbox-party-pack-5-streamers-guide/); [Audience Kit extension](https://www.jackboxgames.com/the-jackbox-audience-kit-twitch-extension-is-now-available/); prices from [Two Average Gamers, 14 Jan 2026](https://www.twoaveragegamers.com/best-twitch-integration-games-in-2026-let-your-chat-ruin-your-life/)
- Twitch Plays Pokémon row; democracy mode (votes over about 30 seconds) was added six days in, on 18 Feb 2014, because anarchy stalled; Twitch made a "Twitch Plays" directory in January 2016 — [Wikipedia](https://en.wikipedia.org/wiki/Twitch_Plays_Pok%C3%A9mon)
- Stream Raiders row — [fan wiki copy of the developer's announcement](https://streamraiders.fandom.com/wiki/Sunset); gameplay from a player's account — [playgamesmore.com](https://playgamesmore.com/retro-this-week-game-rtwig-3-24-25-3-30-2025/)
- Cult of the Lamb row (via search summary): votes resolve in about 15 seconds — [Tubefilter, 19 Aug 2022](https://tubefilter.com/2022/08/19/twitch-integration-streaming-cult-of-the-lamb-interactive/); [MIDiA case study](https://midiaresearch.com/case-studies/cult-of-the-lamb)
- Pokémon Community Game row (via search summary) — [Dot Esports](https://dotesports.com/pokemon/news/what-is-the-pokemon-community-game-on-twitch); [Pro Game Guides](https://progameguides.com/pokemon/the-pokemon-community-game-on-twitch-explained-and-how-to-use/)
- A January 2026 roundup of chat-integrated games names no title newer than 2022 other than Crowd Control integrations (Lethal Company, Hades) — [Two Average Gamers](https://www.twoaveragegamers.com/best-twitch-integration-games-in-2026-let-your-chat-ruin-your-life/)
- Other small Steam titles in the genre, all at 0 to 3 concurrent on 2026-11-29: ChatTDT: Tower Defense Twitch ($7.99, Jul 2024), Little Fighters on Stream ($3.99, Jan 2025), UFOs On Stream ($3.99, Apr 2025), Find Together on Stream ($4.99, Mar 2024), Boom Bears on Stream ($9.99, Feb 2022), 100-Player Twitch Chat Party Pack ($15, Apr 2020), Stream Games ($4.99, Jul 2018) — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=3060850&cc=us&l=en); [Steam Web API players](https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=3060850)

### Inferences
- By streamers running it at once, Stream Avatars (about 1,000) is roughly six times Marbles on Stream (about 170). It is the largest audience-participation product found, it costs $14.99, and it is not a game with rounds: it is a persistent presence for each chatter. Its 2026 average is down about 20% from January 2023 (1,210 to 961), a slow decline, not a collapse.
- Kukoro shows the split between host count and reach: 6 concurrent on Steam, yet 448 streamers in a month and a 53,316-viewer peak. A chat game is run for twenty minutes by many streamers, not left on. Steam concurrency undercounts this kind of game; monthly streamer count is the better number.
- I found no breakout chat-played game launched in 2024 to 2026. The newest entries with any traction are a 2020 game that left Early Access in October 2026 (Stream Racer, 287 reviews) and a seven-week-old one (Poco Loco, 7 reviews). The category is old products holding steady.
- The retention devices that recur among the survivors are identity that follows the viewer across channels (Kukoro, Stream Racer's driver, Pokémon Community Game, Stream Avatars within a channel) and seasons (Marbles on Stream). None of the survivors relies on energy or a marketplace.

### Gaps
- "Dead by Daylight style extensions": I found no data on a Dead by Daylight Twitch extension. I substituted Cult of the Lamb, which is the best-documented in-game viewer extension; no usage numbers exist for it either.
- "Pogostuck style" games: not researched; nothing surfaced.
- Pokémon Community Game: no current channel count or viewer figure; the one number is from 2022 and second-hand.
- Crowd Control: no streamer count, effect count or revenue published. Subscription prices not on the page read.
- Words on Stream: whether anything is sold (subscription, ads) is not stated on its homepage. Its self-reported figures are undated.
- Jackbox: no audience-play usage figures.

## 4. Interactive games on TikTok Live and YouTube Live: what they are, what earns, and whether Twitch would allow it

### Takeaway
On TikTok the standard interactive game is a browser overlay in which a free comment or like enters you and a paid gift acts on the race: boost yourself, or hit the leader. That exact mechanic, paid item use during the race, is permitted on Twitch through Bits. What Twitch forbids for Bits is paying for a random loot box, a wager, a prize draw entry, or access to the game at all. No source gives real earnings for any interactive game.

### Cited Findings
- The TikTok marble race pattern, as two separate vendors ship it: comment or like joins free; a Rose boosts the sender's own marble; a second gift drops a banana ahead of the leader; a third fires a shell at the leader; a fourth shakes every marble. Every action can be rebound to a gift, comment, like or follow with a minimum gift size — [Livecade](https://livecade.io/games/marble-race/); [TT Interactive](https://wgmojo.gg/widgets/games/marble-race)
- Livecade caps a race at 80 marbles with profile photos, a 15 to 120 second lobby (default 45), four maps — [Livecade](https://livecade.io/games/marble-race/)
- Team-versus-team gifting is the other pattern: viewers "send TikTok gifts to boost their animal forward in a race", each gift counting for a country or team; that game is sold to streamers at $39.99 — [developer devlog, about July 2025](https://fartisart.itch.io/tiktok-animal-race/devlog/986280/how-to-earn-money-on-tiktok-with-interactive-live-games-hint-try-big-tiktok-animal-race)
- TikTok's economics: a coin is about $0.01 to the buyer and a diamond about $0.005 to the creator; TikTok keeps roughly 50% to 70% of a gift; TikTok took $6 billion in in-app purchases in 2024 (including Douyin), up from $4.4 billion — [Naavik, 15 Jun 2025](https://naavik.co/digest/converting-tiktoks-engagement-into-billions/)
- TikTok's own top-earning live formats, per the same analysis, are creator-versus-creator battles with gifting leaderboards, MVP titles, win streaks and "sniping" (large gifts in the final seconds), plus recognition of top gifters. The article does not rank mechanics by revenue — [Naavik](https://naavik.co/digest/converting-tiktoks-engagement-into-billions/)
- A TikTok-commissioned Ipsos study estimated over 60,000 US live creators earn more than the median part-time monthly income from gifts in 2025 (via search summary) — [Tubefilter, 2 Dec 2025](https://www.tubefilter.com/2025/12/02/tiktok-live-ipsos-virtual-gifting-data-study/amp/)
- A calculator site claims battles raise gift revenue 3 to 5 times and concedes TikTok publishes no such figure (via search summary; unverified) — [ttcalculator.net](https://ttcalculator.net/learn/tiktok-live-battles/)
- TikTok's LIVE Monetization Guidelines make ineligible "Content that is largely passive, repetitive, unattended, or lacking meaningful viewer engagement", content "operated primarily through automated systems", and gift baiting (via search summary; the official page did not render when fetched) — [TikTok LIVE Monetization Guidelines](https://www.tiktok.com/live/creators/en-US/rules_and_guidance/live_monetization_guidelines)
- YouTube: an open-source marble race reads live chat, enters anyone typing `enter`, and gives Super Chats, Super Stickers, gifts and new members a golden marble and a boost (via search summary) — [GitHub](https://github.com/lightmaker2012remake-cmyk/quacknanamablerace)
- YouTube chat is also served by the multi-platform browser products (Avalanche, CasinoHub) and by Stream Avatars — [Avalanche](https://www.communitygames.io/games/avalanche); [Stream Avatars](https://store.steampowered.com/app/665300/Stream_Avatars/)
- Twitch, Bits in Extensions, prohibited uses (section 6.2, read 2026-11-29): "To obtain access to a pay-to-play game"; "Where Bits can be exchanged for loot boxes with unknown items that are determined randomly or by chance"; "To provide the end user with an entry into a sweepstakes or contest"; "For engaging in 'wagering' or 'betting,' on gameplay events, contests of chance"; gambling "that provide[s] a reward with a monetary value" — [Twitch Extensions Guidelines and Policies](https://dev.twitch.tv/docs/extensions/guidelines-and-policies/)
- Twitch, permitted Bits uses (section 6.1): activating broadcaster or community experiences, unlocking digital consumables, enriching free-to-play games, and voting — [Twitch Extensions Guidelines and Policies](https://dev.twitch.tv/docs/extensions/guidelines-and-policies/)
- Twitch, section 5: "Extensions may not allow items to be exchanged for money or other commerce instruments"; "Awarding loot boxes that include an element of randomness is permitted" when the contents have no monetary value and are not sold — [Twitch Extensions Guidelines and Policies](https://dev.twitch.tv/docs/extensions/guidelines-and-policies/)
- Bits spent in an extension are "shared between the broadcaster and the Extension developer"; no percentage is given on the page — [Twitch Extensions monetization docs](https://dev.twitch.tv/docs/extensions/monetization/)
- Paid effects already operate on Twitch: Crowd Control sells coins (100 for $1) and accepts Bits; King Of The Chat spawns a marble for channel points or Bits — [Crowd Control](https://crowdcontrol.live/blog/every-crowd-control-feature-as-of-june-2026); [King Of The Chat](https://store.steampowered.com/app/3523820/King_Of_The_Chat/)

### Inferences
- Gift-to-boost and gift-to-attack-the-leader read as "activating community experiences" and "digital consumables" under Twitch's section 6.1, so the TikTok marble mechanic would be allowed with Bits. Sold crates with random contents for Bits (6.2.4), Bits bets on a race (6.2.6), and a Bits-gated entry to a race with a prize (6.2.1, 6.2.5) would not. This is my reading of the policy text, not a Twitch ruling.
- These rules bind Bits and extensions. A browser game that takes card payments on its own site, as Marble Racing Manager does for crystals, is outside them; I did not find a Twitch rule that governs what a third-party site sells to viewers, and did not read Twitch's Community Guidelines on gambling.
- TikTok's unattended-content rule is aimed at the always-on automated race streams that are a natural fit for a marble game. A Stage that runs itself with no streamer present would be at risk of losing monetisation there.
- The mechanics TikTok has tuned hardest are all about visible spending: leaderboards of gifters, last-second sniping, team totals. They pay for attention to the giver, more than for advantage in the game.

### Gaps
- **No earnings figure for any interactive game on any platform.** Every claim found was a vendor's marketing.
- The body of Twitch's Bits Acceptable Use Policy did not render; I have only the extension policy. A developer-forum quotation says it bars "using Bits as a bet or wager" (via search summary) — [Twitch developer forum](https://discuss.dev.twitch.com/t/can-i-use-bits-to-buy-a-virtual-money-in-a-gambling-game/21371)
- TikTok has no published developer revenue share for third-party games that I could find; the vendors earn by selling or subscribing the tool to the streamer.
- YouTube: no usage or earnings figures; no first-party interactive-game programme found.
- Kick's rules were not researched.

## 5. Which of these games died, and why, by their own account?

### Takeaway
Stream Raiders is the documented death, and its developer's reason is unambiguous: the game was "nowhere near profitable" after six years, 1.7 million players and $2.47 million paid out to streamers. The small paid marble games did not die so much as stop: two updates and silence.

### Cited Findings
- Stream Raiders: announced 30 Jan 2025, closed 31 Mar 2025. The developer wrote: "After 6 years of bringing Captains and their viewers together, Stream Raiders is going to be shut down in two months"; "Raiders is nowhere near profitable"; "over the last two years we've worked really hard to find a sustainable path forward"; "The team had to take a few months off without pay"; "we were not able to get enough revenue to sustain the full company" — [fan wiki copy of the developer's Discord announcement](https://streamraiders.fandom.com/wiki/Sunset)
- Its lifetime figures from the same post: 1,721,019 players, 19,601,552 battles, 415,815,141 units placed, "$2,472,600+ paid out to streamers"; at closure "3k players and 100+ streamers who still play" — [same](https://streamraiders.fandom.com/wiki/Sunset)
- In winding down, revenue share to streamers was raised to 60% for Affiliates and 70% for Partners, and purchases that paid only the company were switched off — [same](https://streamraiders.fandom.com/wiki/Sunset)
- The same company's "Nitro: Stream Racing and Chat Plays Chess have less than 100 players combined and will be turned off immediately" — [same](https://streamraiders.fandom.com/wiki/Sunset)
- A former partner streamer said publicly that things "were not handled well" behind the scenes and pushed people out of the partner programme (via search summary) — [post on X](https://x.com/Griver84/status/1885372691718275418)
- A player's account describes it as "completely free to play, for both viewers and the streamer", with a battle every 30 minutes and units placed every five — [playgamesmore.com](https://playgamesmore.com/retro-this-week-game-rtwig-3-24-25-3-30-2025/)
- Stream Raiders' Twitch category in 2026: about 1,700 hours watched, average 5 viewers — [SullyGnome](https://sullygnome.com/game/Stream_Raiders)
- King Of The Chat ($39.99): two changelogs, 11 and 12 Apr 2025, then nothing; 1 review — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=3523820&count=60&maxlength=300)
- Marble Champions ($14.99): released 24 Jul 2025, chat joining added 6 Aug 2025, last update 17 Sep 2025; 9 reviews — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=2715940&count=60&maxlength=300)
- Gear Heads: last devlog February 2025 — [CommunityGames alternatives guide](https://www.communitygames.io/guides/marbles-on-stream-alternatives)
- Kukoro: last Steam news post 20 Sep 2024, though still played (448 streamers in 30 days) — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1166990&count=60&maxlength=300); [SullyGnome](https://sullygnome.com/game/Kukoro_Stream_chat_games)

### Inferences
- $2.47 million to streamers over six years, at a share that was below 60% before the wind-down, implies gross spending in the single-digit millions across 1.7 million players: a few dollars a player over the game's life. A staffed studio with live operations could not live on that. The exact share before February 2025 is not in the source, so this is an order of magnitude only.
- Stream Raiders fell from 1.7 million lifetime players to 3,000 active. The format (a battle every 30 minutes, something to do every five) demanded attention through a whole stream and a commitment across weeks; it recruited widely and kept few.
- The lesson for a small studio is about cost base more than design: Marbles on Stream, with about 170 concurrent streamers, has run for 73 seasons; Stream Raiders, with a bigger player count at its peak, could not carry a venture-funded team.
- Kukoro shows the opposite end: a finished $4.99 product, no updates for two years, still used by hundreds of streamers a month. A chat game does not need live operations to stay in use.

### Gaps
- Dixper, Mixer's MixPlay and other dead interactive platforms were not researched.
- No postmortem found for any small marble game; their developers have said nothing public about why they stopped.
- The Stream Raiders announcement is a fan wiki's transcription of a Discord post. I could not read the original.

## 6. What separates the ones with traction from the ones without

### Takeaway
Traction goes with zero cost and zero setup for the viewer, a free or under-$15 price for the streamer, and something of the viewer's that persists. It does not go with browser versus install, and it has not, so far, gone with account-linked economies.

### Cited Findings
- With traction, and how each is set up: Marbles on Stream (free, streamer installs, `!play`, seasons and cosmetics, coins sold) — [Steam](https://store.steampowered.com/app/1170970/Marbles_on_Stream/); Stream Avatars ($14.99 to streamer, viewer just chats, currency and avatar persist, eight platforms) — [Steam](https://store.steampowered.com/app/665300/Stream_Avatars/); Words on Stream (free, browser, guesses in chat) — [wos.gg](https://wos.gg); Kukoro ($4.99 to streamer, `!Kukoro`, cross-channel levels) — [Steam](https://store.steampowered.com/app/1166990/Kukoro_Stream_chat_games/)
- Without: King Of The Chat ($39.99, needs Affiliate, entry costs channel points or Bits; 1 review) — [Steam](https://store.steampowered.com/app/3523820/King_Of_The_Chat/); Marble Champions ($14.99 single-player game with `!join` added; 9 reviews) — [Steam](https://store.steampowered.com/app/2715940/Marble_Champions/); Marble Racing Manager (free, account, energy, market; 5 streamers in 30 days) — [SullyGnome](https://sullygnome.com/game/Marble_Racing_Manager)
- Closed: Stream Raiders (free, account, viewer-paid with revenue share to streamers) — [announcement copy](https://streamraiders.fandom.com/wiki/Sunset)
- Streamer counts over the same 30 days to 2026-11-29: Marbles on Stream 3.6K, Words on Stream 1K, Kukoro 448, Stream Racer 185, Gartic on Stream 72, Marble Racing Manager 5 — [SullyGnome: Marbles](https://sullygnome.com/game/Marbles_On_Stream); [Words](https://sullygnome.com/game/Words_On_Stream); [Kukoro](https://sullygnome.com/game/Kukoro_Stream_chat_games); [Stream Racer](https://sullygnome.com/game/Stream_Racer); [Gartic](https://sullygnome.com/game/Gartic_On_Stream); [Manager](https://sullygnome.com/game/Marble_Racing_Manager)
- Marbles on Stream pays streamers in kind: "You can stream marbles to your community and earn free coins" — [Steam discussions](https://steamcommunity.com/app/1170970/discussions/search/?q=marble+manager)
- Stream Raiders paid streamers cash, $2.47M in total — [announcement copy](https://streamraiders.fandom.com/wiki/Sunset)
- Stream Avatars sells its streamers' screens to game publishers as event space (Marvel Rivals, Arknights: Endfield, 2026) — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=665300&count=60&maxlength=300)

### Inferences
Each line below is my synthesis of the findings above.

- **Free or paid.** Free to the viewer in every case with traction. For the streamer, free or up to $14.99 works; $39.99 does not. A subscription on the streamer ($9 a month, Avalanche) has no evidence either way.
- **Install or browser.** Not decisive. The three biggest by streamer count are an install (Marbles on Stream), an install (Stream Avatars) and a browser page (Words on Stream). Browser matters for reach to Kick and YouTube, where the incumbent is absent.
- **One command or account linking.** One chat line, with no account, in every case with traction. Accounts appear only as an optional layer for the committed (Marbles on Stream's Steam linking, Stream Racer's companion app). The two products that put an account and an economy first are the one that closed and the one with 5 streamers.
- **Persistent progress.** Present in every survivor, and light: a look, a level, a season rank. The heavy version (energy, stats that are bought, a market) has not been shown to grow a stream audience.
- **Streamer tools.** The survivors give the streamer control of the room: sub-only joining, track or game choice, track builders (Marbles on Stream, Stream Racer, Poco Loco), custom bosses (Stream Avatars).
- **Who pays.** Three models are alive: the streamer buys once (Stream Avatars, Kukoro, Jackbox); the viewer buys cosmetics (Marbles on Stream); the viewer pays per effect with a share to the streamer (Crowd Control). Viewer-paid with cash revenue share was Stream Raiders' model and it did not cover a studio. Paying the streamer in the game's own coins costs the developer nothing and has lasted seven years.
- **Longevity over launch.** Nothing launched since 2024 has traction yet. The category rewards staying cheap enough to run for years.

### Gaps
- No revenue figure for any surviving product. "Traction" here means usage, not income; Stream Raiders had usage and no profit, and the same could be true of others.
- The comparison set is small and confounded: Marbles on Stream also had a 100,141-viewer moment in 2019 that none of the others had.

## 7. Is anyone doing a marble racer with real viewer control during the race, and how was it received?

### Takeaway
Yes, in four small forms, and none has a public reception to speak of: Tumble Marble (14 chat power-ups, free, no ratings shown), the TikTok gift racers (boost yourself, banana or shell the leader; no figures), Marbles on Stream's own side modes (chat tilts the board; viewers release Pluto on the leaders), and King Of The Chat (1 review). Nobody has shipped per-viewer cards, votes on course events, or steering in a marble race with an audience large enough to judge it.

### Cited Findings
- Marbles on Stream's main race gives the viewer no control: its wiki says "There is no !boost command", and that `!boost`, `!thrust` and `!drift` do not work in lap races, while `!pit` works on some lap tracks — [Marbles on Stream wiki](https://wiki.pixelbypixel.studio/racing)
- Marbles on Stream does have collective control in side modes: chat tilts the board together in Tilted mode, and viewers can "unleash Pluto to chase the leaders" — [Steam store page](https://store.steampowered.com/app/1170970/Marbles_on_Stream/)
- Season 73 (27 Oct 2026) added building your own Tilted tiles, zombie waves the community fights, and "new Pluto surprises": the studio is still investing in the collective modes — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1170970&count=60&maxlength=300)
- Tumble Marble: 14 power-ups used by chat command, a limited number per race; optional channel-point power-ups for Affiliates and Partners, marked experimental; betting on marbles with `!bet1` to `!bet8`; team races with `!red` and `!blue`; twelve modes including plinko, pinball and king of the hill — [itch.io](https://biversen.itch.io/tumble-marble)
- TikTok gift racers: a gift boosts your own marble, drops a banana ahead of the leader, fires a shell at the leader, or shakes everyone — [Livecade](https://livecade.io/games/marble-race/); [TT Interactive](https://wgmojo.gg/widgets/games/marble-race)
- Marble Racing Manager: control is between races, not in them: hype stacks to multiply rewards, and redemptions fire "session effects, gift bombs and power-ups that visibly change the next race" (second phrase via search summary of the site) — [how to play](https://marblemanager.fun/how-to-play); [marblemanager.fun](https://marblemanager.fun/)
- King Of The Chat: marbles earn points in a plinko and spend them attacking whoever holds the throne — [Steam](https://store.steampowered.com/app/3523820/King_Of_The_Chat/)
- The browser rivals advertise having no control: "Nobody steers anything, including you" — [Avalanche](https://www.communitygames.io/games/avalanche); Chat Arena lists no in-race action — [Chat Arena marble race](https://chatarena.win/marble-race)
- Outside marbles, the evidence on voting is old and consistent: Twitch Plays Pokémon needed a 30-second vote mode within six days — [Wikipedia](https://en.wikipedia.org/wiki/Twitch_Plays_Pok%C3%A9mon); Cult of the Lamb resolves a vote in about 15 seconds (via search summary) — [Tubefilter](https://tubefilter.com/2022/08/19/twitch-integration-streaming-cult-of-the-lamb-interactive/)
- A fan-run summary states that in Marbles on Stream a viewer who has just joined has a real chance of beating a veteran, since the physics decides (via search summary; unvetted source) — [shapes.inc](https://shapes.inc/fandom/marbles-on-stream)

### Inferences
- The persistence of the "!boost" myth, to the point that the official wiki has to deny it, says viewers reach for a button during a race. That is weak evidence of demand, and it is the only evidence of demand I found.
- The incumbent has kept its main race free of control for seven years and put control into separate modes where the whole chat acts together. Whether that is a finding about what works or a limit of its design is not knowable from outside.
- Where individual control exists and is paid (TikTok), it is aimed at the leader. That is a catch-up mechanic paid for by the crowd; it also means the best position to be in is second.
- Stream delay is the unaddressed problem in every product found. None of the pages read mentions it. A power-up fired on what a viewer sees lands seconds late, which may be why the shipped designs use effects that do not need timing (a boost, a hazard dropped "ahead of the leader", a shake).
- **The reception question has no answer in public data.** Per-viewer cards plus crowd votes in a marble race, on Twitch, is unoccupied. Unoccupied is not the same as wanted: the only products that tried individual control are too small to have proved or disproved it.

### Gaps
- No reviews, ratings, download counts or streamer testimony for Tumble Marble's power-ups, which is the closest existing design to what is being considered.
- No data on how often Marbles on Stream's Tilted mode or Pluto is used against the plain race.
- No figures on gift volume in the TikTok racers, so no evidence on whether attack-the-leader items earn or annoy.
- I did not watch any stream of these games; everything here is from store pages, vendor pages and trackers.
