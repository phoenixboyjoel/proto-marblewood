# UI research: stream screens of chat marble racers, and UI packs (2026-11-26)

Done before designing the stream screen. What was seen is marked **seen**; what a source states is
**stated**, with its address; the rest is marked as inference or not verified. We take conventions
and avoid problems. No layout, art or wording of another game is used (CLAUDE.md rule 2).

## Where Marblewood stood

Every piece of UI was plain DOM in brown and cream, system fonts, a 3px border and a solid drop
shadow, styled by inline strings in `src/main.ts` and `src/session.ts`. No shared stylesheet, no UI
image, icon or font file. On the Stage: a debug HUD, the red bar, the split board, the photo of the
finish, the event signboard, and with a chat the lobby sign, joined names and name tags for the
first three and anyone pinged. No leaderboard beyond the first three, no clock or count outside the
debug HUD, no title card, no card or vote display.

## Marbles on Stream (Pixel by Pixel, Steam 1170970)

**The race screen. Seen** in three frames of a stream video about two years old
(`i.ytimg.com/vi/5NUU0UHLpa4/hq1.jpg`, `hq2.jpg`, `hq3.jpg`, 480 pixels wide), not described in
any written source:

- A strip along the top left: the track, marbles in out of the cap (`498/500`), joins
  (`!PLAY: 2,492`), the Grand Prix race (`GP: 2/3`), a clock.
- Top right: the record holder and time in small type, and under it a list of ten, each a numbered
  badge and a name, down the right edge.
- One name tag over the marble the camera is on.
- As a race begins, the track's name as a lower-third, bottom left.
- At the end, the winner's marble on a lit podium with its name tag.
- The type is small: at 480p the list cannot be read.
- The streamer's own webcam sat on top of the top-left strip.

**The menus. Seen** in the store's screenshots: pill buttons along the top, a grid of mode tiles
with a picture and a big label, track cards carrying play count, average time and record, a preview
of the chosen track beside season and local records, `Viewer`/`Bots`, a cap of 500, one red Play.

**Stated:**

- Name colour marks standing: mod green, founder hot pink, VIP pink, subscriber blue, non-sub
  white, developer purple, community support orange, record holder yellow
  (steamcommunity.com/app/1170970/discussions/0/3147430975626828807). Eight colours, colour alone.
- Hold a key to show every name (guide.mlh.com, marble races). Inference: few are shown otherwise.
- A 2020 review: a viewer's profile picture shown when the camera is on their marble, with no way
  to turn it off, and aiming at one marble in a crowd "near impossible"
  (steamcommunity.com/app/1170970/reviews).
- Patch notes (store.steampowered.com news for the app; steampeaks.com/app/1170970): a race
  director that varies shots and holds on a chosen marble; keys 1 to 0 that snap to the first ten;
  podiums for Race and Laps; winner portraits with a comparison to the record; CSV files of the
  race for a streamer's own OBS layout; overlay presets by resolution and a key that hides the UI;
  an optional `!there` that marks a viewer's marble for a moment. We have `!me`.
- Commands: `!play`, `!vote N`, `!pit`, `!target NAME` (wiki.pixelbypixel.studio).

**Not found:** the current race screen's layout, sizes or row count; how a track vote is drawn;
any setting for name size.

## Others

- **Marble Racing Manager** (marblemanager.fun, same studio by its footer). Stated: one browser
  source with a race grid, placements, prize callouts, a hype meter and sound alerts; "Type
  :emote: in chat to join"; a race every 60 seconds with a countdown in the header (seen on the
  front page); a refusal message for each way a join can fail.
- **Tumble Marble** (biversen.itch.io/tumble-marble). Seen: a leaderboard down the left, rows of
  place, dot, name, share and an up or down arrow, then "+60 more"; the host's buttons on the
  right. Stated: results list the whole field; standings between races show the last place and
  points beside the total.
- **Chat Arena** (chatarena.win). Stated: viewers stand round the edges, the race takes the middle
  only while it runs, the winner is called out on screen and in chat.
- **Livecade Marble Race** (livecade.io). Stated: a tag over each marble with place and name; a
  ranking of 3 to 12 rows, set by the streamer.
- **Stream Avatars** (docs.streamavatars.com, nametag settings). Stated: tags that collide stack
  upward and hide above a set height; hide after inactivity; fade or cut; a maximum name length.
  The only written rules against clutter found.
- **Crowd Control** (crowdcontrol.live). Stated: the overlay shows the effect that ran, those
  running and their time left; a scale setting; hide usernames.
- **Jackbox** (jackboxgames.com). Stated: a filter, a moderator page that removes things before
  they reach the screen, longer timers to allow for a stream's delay.

## Reading a screen through a stream

- Twitch's cap is commonly given as 6000 kbps (third-party guides; Twitch's page did not load).
- Size: guides put the floor at 18 to 24 px on a 1080-high picture, "20px+ is safer", bold only
  (streamskins.net/blog/overlays-obs). 24 px lands near 16 px for a 720p viewer.
- 4:2:0 video blurs solid red text; white and blue stay sharp (obsproject.com forum, 123738).
- Broadcast safe areas: action 93%, title 90% (SMPTE ST 2046-1).
- Twitch gives no pixel numbers for what its player covers. Its extension guide says only that some
  areas "may cause conflicts with the video player UI" (dev.twitch.tv/docs/extensions/designing).
  A panel extension is 318 by 496 px; a component's height is a share of the player's.
- A streamer's webcam is usually in a corner and chat down a side (streamskins.net; seen above).
- Colour: never colour alone; about eight colours is the ceiling for telling categories apart
  (gameaccessibilityguidelines.com; Okabe-Ito).

## What we take, and what we do differently

Take: a list of the first ten, a strip with the course, the count and the clock, a title card as a
race begins, tags on a few marbles and not all, a find-me ping, a refusal said out loud.

Differently: type no smaller than 24 px at 1080 and bold; dark ink on a pale plate; no red text; a
place and a swatch beside every name, never a colour alone; the list on whichever side the streamer
says, or off; everything inside a 5% margin; no profile pictures; a wooden playset's look.

## UI packs

Licences were read on their pages on 2026-11-26 unless marked. A website serves its image, font
and sound files to anyone, so a licence that forbids passing the files on is a question each time.

| Pack | Licence | Verdict |
|---|---|---|
| Kenney UI Pack 2.0, UI Pack Adventure, Board Game Icons, Cursor Pack, Interface Sounds, UI Audio, Impact Sounds (kenney.nl) | CC0 | Clear. Flat colour, no wood. Hand-made |
| **Wood theme game GUI**, Robert Brooks (gamedeveloperstudio.itch.io/wood-theme-game-gui) | The studio's own (gamedeveloperstudio.com/license.php) | **Chosen.** $20.00 minimum, `wood_ui_itch.zip`, 18 MB, PNG and SVG, "No generative AI was used", updated about a month before. Planks in three tones, plank headers, paper, painted buttons, meters, toggles, about 140 icons |
| 2D UI Cartoony Wooden pack, muin_chesty (itch.io) | CC0 | Clear. 20 PNGs of varnished pieces; no panels or icons |
| Wood theme Game UI FREE, SunGraphica (itch.io) | CC BY 4.0, credit "SunGraphica" | Clear. Lashed logs and stone: a camp, not a playset |
| Free Game GUI, pzUH (itch.io) | "CC0" in a comment only | Candy-coloured, not wood |
| Cozy Garden, Wooden Puzzle UI Kit, Fun Hyper Casual UI, Cartoon UI and Icon pack (itch.io) | Various | AI-assisted by their own pages; two also forbid redistribution |
| Free Casual GUI, Unco Games | Unity projects only | No |
| Tiny Swords, Timber Toons, Admurin Wood, Crusenho | Various | Pixel art |
| game-icons.net | CC BY 3.0, credit per author | Clear. Silhouettes for emblems |
| Phosphor, Tabler, Lucide | MIT, MIT, ISC | Clear. For the Deck |
| Sonniss GDC bundle | Royalty-free, "may not supply the sound effects as files" | A question for a website |

The chosen pack's licence, in its words: the holder may use an asset "in commercial and personal
derivative works", of which "a Video Game, a software application, a website" are examples, and
"may NOT redistribute, share or make available for download any asset obtained from this site in
any form other than their intended use in derivative works". Our reading: images served as part of
the game's own page are the intended use; the files are not passed on, so they stay out of git.
That is a reading and not legal advice.

**Fonts** (SIL OFL, self-hosted in `public/fonts`): Rubik for everything, 800 for the course's
name and the signs, 700 for names, labels and figures (Joel's choice on 2026-12-24, from three
single-face mock-ups; it replaced Fredoka for display, Nunito for names and Inter for figures,
whose mix never read as one design). Latin, Latin Extended, Cyrillic and Cyrillic Extended, from
`@fontsource/rubik` 5.3.1. Measured in a browser: its default digits are not all one width, and
with `tabular-nums` they are (ten of each digit, 265.2 px at 40 px every one), so every figure
that counts has it. It runs wider than Nunito: a 25-letter test name is cut short on the sheet, as
it was before. A Twitch login is letters, digits and underscore.

**No pack fills:** a list of ten built of blocks, a lower-third, a card the size of a playing card,
swatch and pattern pickers, a frame for a QR code. Those are made.

## Not verified

- The Marbles on Stream race screen as it is now. The frames are from about 2024 and 480 px wide.
- Posts on X and Bluesky could not be read; packs "going round on Twitter" were found through
  itch.io. OpenGameArt pages and itch.io's browse pages refused to load.
- Whether any Kenney pack other than UI Pack, Board Game Icons and Cursor Pack ships vector files.
- What is in the chosen zip: names, slice margins, how clean the SVGs are.
- The screens of Stream Raiders, Words on Stream and Jelle's Marble Runs: nothing usable found.
