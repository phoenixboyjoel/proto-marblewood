# Cameras in marble racing games and simulators other than Marbles on Stream (as of December 2026)

Method note for the report writer. Every finding below was read from the linked page on 2026-12-02 through a
fetch tool that summarises pages, so quoted phrases are as that tool returned them and should be checked against
the page before being printed as verbatim quotes. Findings marked "(search snippet only)" came from a search
result summary because the page itself could not be fetched. Nothing here was verified by running a game.
Older information carries its date.

## 1. For each game: what camera modes exist, and what does each show?

### Takeaway
The stream and chat racers that document a camera at all converge on the same small set: an automatic camera
on the leader (or on the whole field), a follow camera on one chosen marble, and a free camera. The richest
documented mode list is in a marble run sandbox, Marble on Rails, which adds author-placed fixed cameras, side
and rear tracking cameras, a rotating camera and a random-switching mode; Marble World has follow, first person,
leader jump keys and (later) saved camera positions, but no automatic leader camera as of April 2022.

### Cited Findings

Stream / chat racers and neighbours

- Tumble Marble (itch.io, GDevelop, "A marble game for streamers, played by your Twitch chat", twelve modes;
  update v2.0 dated 14 Mar 2026, v3.0 and v4.0 about autumn 2026). The page lists three camera behaviours: the
  camera can "follow the leader or any player, zoom in and out", and the host can "switch to the free camera and
  look anywhere on the course" by "dragging it or with the arrow keys / WASD, even before the race starts". No
  mode names beyond "free camera" are given. — [Tumble Marble on itch.io](https://biversen.itch.io/tumble-marble)
- Marble Race Creator (Ugly Pixels; HTML5, Windows, macOS, Linux; newest devlog 0.5.118, 30 Jan 2024). Its own
  names: "Camera: toggles between Free mode/Select mode/Auto mode." "Free mode allows to move the camera freely
  using mouse or swiping." "Select mode allows to follow a ball by selecting it." "Auto mode allows to
  automatically follow the ball when it passes the start line or checkpoint." (description as mirrored on RAWG,
  listing dated Feb 2022) — [RAWG listing](https://rawg.io/games/marble-race-creator)
- Marble Race Creator devlog 0.2.73 (16 Mar 2022): "Added new Checkpoint module. It allows the camera to
  automatically follow balls during a race." — [Devlog 0.2.73](https://uglypixels.itch.io/marble-race-creator/devlog/358474/update-to-version-0273)
- Marble Race Creator users refer to a "follow race leader camera" (comment, about 2023). — [itch.io comment](https://itch.io/post/8579812)
- The current itch.io page for Marble Race Creator documents no camera; it lists "Mouse" as input and points to
  in-game help. — [Marble Race Creator on itch.io](https://uglypixels.itch.io/marble-race-creator)
- Marble Mayhem (free browser 3D spectator marble race on Cinevva's arcade, up to 50 names). One automatic
  camera and nothing else: "the camera follows the race leaders"; it should "smoothly move the perspective camera
  behind and slightly above the current leaders"; "the camera should do the work and require no controls". The
  join screen shows "a wide elevated view of the course"; the results screen moves "to a view of the lower course
  and finish gate"; the HUD reads "LIVE • Camera following the leaders". Date of the page not found. — [Marble Mayhem](https://app.cinevva.com/arcade/marble-mayhem)
- Ball Blitz Racing (TikTok Live racing game, full 3D, Windows/macOS/Android, US$14.99, v2.0 on 7 Jul 2026).
  One automatic camera that frames the field: "This system features hands-free camera movement that ensures all
  the balls in the race are shown." No follow or zoom modes are mentioned; the game is described as "Fully
  Automated". — [Ball Blitz Racing on itch.io](https://livegameyouplay.itch.io/ball-blitz-racing-tiktok-live-game)
- Race Day Rampage: Streamer Edition (Xform Games / STREAMSIX, Steam, 20 Sep 2022; a chat racer with cars, not
  marbles). "Cinematic camera controls let you zoom in on individual racers" "or you can zoom out and watch the
  race from afar"; the streamer is "the Race Director". No automatic or follow camera is mentioned. — [Steam store page](https://store.steampowered.com/app/2025330/Race_Day_Rampage_Streamer_Edition)
- Stream Racer (LUVI GAMES, Steam; early access 19 Jun 2020, page lists release 14 Oct 2026; cars, not
  marbles): the store page says nothing about a camera. — [Steam store page](https://store.steampowered.com/app/1333410/Stream_Racer)
- Marble Champions (Luc Versleijen / Neonchimp Games, Steam; the page fetched on 2026-12-02 gives release
  24 Jul 2025). Has a "Marble Show" mode: "Watch marbles race in a hands-off mode designed for fun, party
  environments, and stream-ready entertainment." Camera behaviour is not described. — [Steam store page](https://store.steampowered.com/app/2715940/Marble_Champions)
- Roll 'n' Watch (Steam, 6 Jul 2024, eight marbles, automated races, no user reviews): "Spectator Mode: Enjoy
  the race from multiple camera angles and get close-up views of the action." Angles are not named. — [Steam store page](https://store.steampowered.com/app/2944010)
- Marble (open source, Godot 4.4, MIT; name marbles and watch procedural races): the only camera control listed
  is "`Tab` to follow an other marble." — [README](https://github.com/MechanicalFlower/Marble/blob/main/README.md)
- Bloxy Marble Racing (Roblox; guide last updated 06/11/2026 for v3.1). Players steer their own marble; a
  Spectate Mode exists for those waiting: "If you join the queue while a race is in progress, Spectate Mode will
  automatically start." Spectators cycle through racers; "A heads-up display will appear at the bottom of the
  screen showing the current racer's name, Score and Rank." The racing camera itself is not described. — [Short Guide](https://devforum.roblox.com/t/bloxy-marble-racing-short-guide/3894252)
- Bloxy Marble Racing v3.0 (31/07/2026): "New spectate HUD which shows the name and stats of the racer that is
  currently being spectated"; "Spectate Mode now waits if the race is starting". — [Update Log](https://devforum.roblox.com/t/bloxy-marble-racing-update-log/3892898)

Marble run / marble race sandboxes and simulators

- Marble World (Vector Interactive, Steam early access since 7 May 2021; "Host your own marble races",
  "Includes a Twitch integration where viewers can join"). The store page describes no camera. — [Steam store page](https://store.steampowered.com/app/1491340/Marble_World)
- Marble World free camera: "You can hold down the right mouse button to look around, and using the W/A/S/D keys
  to move around." (developer, 10 Feb 2022) — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3050610473984206327)
- Marble World follow camera and first person: "If you select a marble, you can click the camera button on the
  pop-up window to follow it :)" "(then you can scroll to zoom in-out, zooming in far enough enables first person
  view)" (developer, 28 Apr 2024) — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/4360123736209218047/)
- Marble World already had a follow camera in June 2021: "The game does already have a marble following camera."
  and "The upcoming racing patch will include positional camera's. (And maybe a record option, depending on how
  the experiments go)" (developer, 17 Jun 2021) — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3105775128765615910/)
- Marble World race mode: a key jumps the camera to the current leader, "but you have to hit it each time the
  order changes" (player, 29 Mar 2022); "Currently there's no automatic mode for following the first marble, but
  i've noted it down to look into :)" (developer, 4 Apr 2022). — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3178985258879387313/)
- Marble World by January 2024: "During racing, I have the keys to follow the leader and then up-down the
  leaderboard." (player) — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/6208841892243921354/)
- Marble World follow mode handles occlusion by moving in: "In follow marble mode, whenever an object occludes
  the marble" "the camera is positioned closer to the marble so it is no longer occluding." (player, 22 Nov
  2023) — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/4030220670866457141/)
- Marble World saved camera positions appear to exist by March 2025, but a player could not work them: "Also
  unsure how to use the camera positions after setting them up," "I assumed the number keys related to the number
  of the camera position," "to my dismay that did not work." (no reply) — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/592890632801948854/)
- Marble on Rails (dbitware, Steam, 1 Sep 2022; marble run simulation with Edit Mode and View Mode). The store
  page lists the View Mode cameras by key: "1-5 Camera Switching. Fixed camera to be set when editing course.";
  "6 Ball tracking side angle camera. operated by WS, cursor keys."; "7 Ball tracking rear angle camera, operated
  with WS and cursor keys."; "8 Rotational camera."; "0 Fixed camera, ball tracking. With zoom. Zoom size can be
  changed with up/down cursor keys."; "V Switch camera in sequence."; "B Switching the ball in focus";
  "Period(.) Random camera switching mode." In Edit Mode: "You can edit up to five camera positions to be used in
  View Mode." — [Steam store page](https://store.steampowered.com/app/2120140)
- Marble Run Simulator (SvenFrankson, browser, Babylon.js; Itch then Poki). Two automatic modes, named "Ball" and
  "Landscape": "Camera automatic modes (Ball and Landscape) disconnects on player input."; "Camera mode now has a
  separate always visible window." (developer, 6 Feb 2024) — [Babylon.js forum thread](https://forum.babylonjs.com/t/marble-run-simulator-2024/47259)
- Marble Race Generator (hawslc, Unity, 2D, "inspired by Algodoo marble races", HTML5 and Windows): the page
  documents no camera; a user says the camera is moved by holding the right mouse button (about 2022). — [itch.io page](https://hawslc.itch.io/marble-race-generator)
- Smart Marble Race (ricercarg, Unity prototype, four marbles, 2025): "The camera following is down with
  cinemachine, and a script for switching the cinemachine target object." "On the LHS, we can select the marble in
  focus." — [Devlog](https://ricercarg.itch.io/simulation-project-2-smart-marble-race/devlog/928145/p2-race-manager-and-ui)

Player-steered marble games (camera around one's own marble)

- Marble It Up (official post, 2 Sep 2020): "Auto Camera follows the marble's motion to allow for most levels to
  be completed without any manual camera control"; "Auto Camera automatically pans downward when falling, making
  specific aerial movement easier"; "Auto Camera can always be overridden by manual camera control"; introduced as
  "a feature intended to make playing via touch controls even smoother!" — [Marble It Up update post](https://marbleitup.com/2020/09/02/auto-camera-and-archive-the-marble-it-update/)
- Marble Blast (browser port at marbleblast.vaniverse.io, discussed on Hacker News about 2025): the port has a
  "Free camera" option; one player "tried both "Free camera" enabled/disabled, it didn't change anything"; the
  camera is turned by click and drag or "the right hand on your arrow keys to move the camera around." — [Hacker News thread](https://hn.svelte.dev/item/44361480)
- MBHaxe (Haxe port of Marble Blast Gold, Ultra and Platinum) lists a replay system: you can record a run and
  watch it later (search snippet only; how the replay camera behaves is not stated). — [MBHaxe repository](https://github.com/RandomityGuy/MBHaxe)
- MarbleGP (DustbinGames, Steam, 3 Nov 2024; up to 16 marbles, player-steered, split screen for four): the only
  view control named is "Rearview". — [Steam store page](https://store.steampowered.com/app/3035300/MarbleGP)
- MarbleRun65 (browser marble platformer, devlog Feb 2025) "supports three camera modes": "AutoFreeLook Camera: A
  dynamic CinemachineFreeLook camera for immersive gameplay."; "StaticFreeLook Camera" with "a configurable
  "distance" zoom setting"; "Static Camera: A standard virtual camera for a fixed view." — [Devlog](https://mswhite2910.itch.io/marblerun65/devlog/892071/enhanced-camera-options-ui-functionality-in-marblerun65)
- Marble's Marbles (single-player platformer, Steam, 7 Jan 2026): "Adjust the camera to get the perfect view as
  you roll, bounce, and balance your way". No modes named. — [Steam store page](https://store.steampowered.com/app/4137920/Marbles_Marbles/)

Algodoo

- A February 2026 tutorial for Algodoo marble race makers builds an "Auto Camera" that frames the whole field
  rather than the leader: "We do this by calculating a bounding box around all marbles."; the camera pans to the
  box's centre and zooms out as the field spreads, both smoothed ("use lerp to smoothly move the camera toward
  that point"). — [Lunnidoo: Making simple auto follow camera](https://lunnidoo.pages.dev/blog/2-making-simple-auto-follow-camera)

### Inferences
- Three automatic strategies recur: follow the leader (Tumble Marble, Marble Mayhem, Marble Race Creator's
  users' "follow race leader camera"), frame the whole field (Ball Blitz Racing, the Algodoo tutorial), and
  switch target at checkpoints (Marble Race Creator's Auto mode). No game found documents a director that mixes
  them or cuts to set-piece shots; Marble on Rails' "Random camera switching mode" over author-placed cameras is
  the nearest thing.
- A "follow any chosen marble" mode is close to universal where spectating exists (Tumble Marble, Marble Race
  Creator Select mode, Marble World, Marble on Rails "B", Marble "Tab", Bloxy spectate, Smart Marble Race).
- Author-placed fixed cameras exist in the sandboxes (Marble on Rails, Marble World's camera positions) and in
  none of the chat racers found.

### Gaps
- Marble Racing Manager: only aggregator listings were found (an idle/browser game credited to Pixel by Pixel
  Studios); nothing about its camera. [Kotaku listing](https://kotaku.com/games/marble-racing-manager). Not found.
- Marble Clash: no game of that name found on Steam, Roblox or itch.io. Not found.
- Marble It Up and Marble Blast spectator or replay cameras: not found. Only the Auto Camera (Marble It Up) and
  the existence of a replay system (MBHaxe) and a "Free camera" option (web port) were found.
- Marble World's current mode list was pieced together from forum posts between 2021 and 2025; no official
  control list or patch note for cameras was found, and whether an automatic leader camera was added after April
  2022 is not known. The developer's Trello roadmap was not read.
- Roll 'n' Watch and Marble Champions: the camera angles are advertised but not described.
- Roblox marble racing experiences other than Bloxy Marble Racing: not searched in depth.
- Kick or YouTube-live specific marble racers: none found beyond the TikTok Live games above.

## 2. How are modes switched: keys, mouse, on-screen buttons, settings, chat commands?

### Takeaway
Switching is done by the host with keys or an on-screen toggle; no source found describes a viewer switching the
camera by chat command. Exact keys are documented only for Marble on Rails, Marble (Godot), Bloxy Marble Racing
and, partly, Marble World.

### Cited Findings
- Marble on Rails: number keys 1 to 5 for the author's fixed cameras, 6 side tracking, 7 rear tracking, 8
  rotational, 0 fixed camera tracking the ball with zoom, "V Switch camera in sequence.", "B Switching the ball in
  focus", "Period(.) Random camera switching mode."; also "The viewpoint can be switched using the buttons, and
  the marbles to be gazed at can be changed." — [Steam store page](https://store.steampowered.com/app/2120140)
- Marble Race Creator: one on-screen "Camera" control that "toggles between Free mode/Select mode/Auto mode";
  Select mode picks its target by selecting a ball. — [RAWG listing](https://rawg.io/games/marble-race-creator)
- Marble World: follow is started from a button, not a key: select a marble and "click the camera button on the
  pop-up window". — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/4360123736209218047/)
- Marble World in a race: keys exist "to follow the leader and then up-down the leaderboard"; asked how to get
  back to the free camera without stopping the race, the only answer was "Press escape." (players, Jan and Mar
  2024). — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/6208841892243921354/)
- Marble World: zoom level is the switch between third and first person ("zooming in far enough enables first
  person view"). — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/4360123736209218047/)
- Marble (Godot): "`Tab` to follow an other marble." — [README](https://github.com/MechanicalFlower/Marble/blob/main/README.md)
- Bloxy Marble Racing spectate: "tap the screen, press Space, or (A for Xbox, X for PlayStation) on a controller
  to cycle through racers." — [Short Guide](https://devforum.roblox.com/t/bloxy-marble-racing-short-guide/3894252)
- Tumble Marble: the free camera is entered by "dragging it or with the arrow keys / WASD"; how the host picks
  "the leader or any player" is not stated. Its chat commands (!join, !leave, !bet1 to !bet8, !run, !drop and
  others) include none for the camera. — [Tumble Marble on itch.io](https://biversen.itch.io/tumble-marble)
- Marble Run Simulator: a "separate always visible window" for camera mode, and the automatic modes drop out by
  themselves when the player touches the camera ("disconnects on player input"). — [Babylon.js forum thread](https://forum.babylonjs.com/t/marble-run-simulator-2024/47259)
- Marble It Up: "Auto Camera can quickly be toggled via the pause menu or the settings menu". — [Marble It Up update post](https://marbleitup.com/2020/09/02/auto-camera-and-archive-the-marble-it-update/)
- Smart Marble Race: the followed marble is chosen from a list on the left of the screen. — [Devlog](https://ricercarg.itch.io/simulation-project-2-smart-marble-race/devlog/928145/p2-race-manager-and-ui)

### Inferences
- Two patterns for leaving an automatic camera: an explicit key (Marble World's Escape) and "any manual input
  takes over" (Marble Run Simulator, Marble It Up's Auto Camera, and apparently Tumble Marble, where dragging
  starts the free camera). The second needs no key to be learned.
- Marble World players repeatedly guessed that number keys would select saved cameras (2022, 2023, 2025 threads
  cited in section 6); Marble on Rails does exactly that. Number keys for fixed cameras look like the expected
  convention.

### Gaps
- No documentation found of any marble racer letting viewers change the camera (chat command, extension or web
  page). Whether that is because none do, or because it is undocumented, is not known.
- Exact Marble World key names for "follow the leader" and "up-down the leaderboard" were not found (one player
  guessed "/" or backslash in 2022; unconfirmed).
- Tumble Marble's and Marble Race Creator's exact keys or buttons beyond the above: not found.

## 3. What is the default camera, and is it automatic?

### Takeaway
Where a default is stated or implied, hands-off watch games default to an automatic camera (leaders or whole
field), and build-first sandboxes default to a manual free camera. Most pages do not state the default.

### Cited Findings
- Marble Mayhem: automatic and the only camera; "the camera should do the work and require no controls"; before
  the race "a wide elevated view of the course". — [Marble Mayhem](https://app.cinevva.com/arcade/marble-mayhem)
- Ball Blitz Racing: "hands-free camera movement that ensures all the balls in the race are shown". — [Ball Blitz Racing on itch.io](https://livegameyouplay.itch.io/ball-blitz-racing-tiktok-live-game)
- Marble World: the starting state is a manual free camera (a new player in July 2021: "we just get a static view
  of the room"; developer: move with WASD, look with right mouse). — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3050610473984206327)
- Marble World had no automatic leader camera as of 4 Apr 2022: "Currently there's no automatic mode for
  following the first marble". — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3178985258879387313/)
- Marble Race Creator: "Auto mode allows to automatically follow the ball when it passes the start line or
  checkpoint" is one of three toggled modes; which is the default is not stated. — [RAWG listing](https://rawg.io/games/marble-race-creator)
- Bloxy Marble Racing: spectating starts by itself for anyone who queues during a race. — [Short Guide](https://devforum.roblox.com/t/bloxy-marble-racing-short-guide/3894252)
- Marble It Up: the Auto Camera's default state is not stated in the post. — [Marble It Up update post](https://marbleitup.com/2020/09/02/auto-camera-and-archive-the-marble-it-update/)

### Inferences
- Tumble Marble lists "follow the leader" first and describes the free camera as something the host can "switch
  to", which suggests leader-follow is the default, but the page does not say so.

### Gaps
- Default camera for Tumble Marble, Marble Race Creator, Marble on Rails, Roll 'n' Watch, Marble Champions,
  Race Day Rampage and Stream Racer: not stated on any page found.

## 4. Does the game offer a free camera? How does it move, and who gets it?

### Takeaway
Free cameras are common and always belong to whoever runs the program (the host or the single player). Two
styles exist: drag-to-pan with WASD/arrows (Tumble Marble, Marble Race Creator) and a fly camera with WASD plus
right-mouse look (Marble World, Marble on Rails). No game found gives each remote viewer a free camera.

### Cited Findings
- Tumble Marble: free camera by "dragging it or with the arrow keys / WASD, even before the race starts", plus
  "zoom in and out". — [Tumble Marble on itch.io](https://biversen.itch.io/tumble-marble)
- Marble Race Creator: "Free mode allows to move the camera freely using mouse or swiping." — [RAWG listing](https://rawg.io/games/marble-race-creator)
- Marble World: WASD to move, hold right mouse to look (developer). — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3050610473984206327)
- Marble World: W and S move along the view direction rather than across the floor, and the scroll wheel sets
  camera speed rather than zoom: "Why does `W` and `S` zoom in and out."; a player's advice: "It helps me to
  imagine that the camera controls are more like flying rather than using a modeling program." "I rebound up to
  Space and down to Shift". — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/7007112969440112438/)
- Marble World scroll wheel is camera speed by design: "As for the camera speed, the input expects a key that can
  submit negative and positive values (scrollwheel)" (developer, Aug 2021). — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3031473435688679468/)
- Marble on Rails: "You can change the camera direction by dragging the screen with the mouse."; "You can use the
  keyboard (WSADQE, cursor keys) to move the viewpoint as desired."; "Right-click and drag to rotate around the
  gazing point. If there is no gazing point, rotate the camera."; view presets "XY", "YZ", "XZ", "SIDE" and
  "Reset" and a zoom seek bar. — [Steam store page](https://store.steampowered.com/app/2120140)
- Marble Race Generator: camera moved by holding the right mouse button; "its so hard to scroll on laptop" (user
  comments). — [itch.io page](https://hawslc.itch.io/marble-race-generator)
- Race Day Rampage: the camera belongs to the streamer as "Race Director"; viewers join as racers through a
  mobile app or "!play". — [Steam store page](https://store.steampowered.com/app/2025330/Race_Day_Rampage_Streamer_Edition)
- Roblox: the engine's built-in Freecam is available only to an experience's owners and editors, not to ordinary
  players (search snippet only). — [Roblox docs: Free camera mode](https://create.roblox.com/docs/workspace/camera/free-camera)

### Inferences
- In every chat racer found, viewers see only the host's captured picture; the camera is a host tool. A viewer
  getting their own camera would be new among the games surveyed, as far as their documentation shows.
- A fly camera (move along the view direction, scroll for speed) drew sustained complaints in Marble World from
  players expecting a map-style or CAD-style camera (pan in the ground plane, scroll to zoom, orbit a point).
  See section 6.

### Gaps
- Orbit-around-a-point free cameras in a marble racer: Marble on Rails rotates round a "gazing point"; none
  found in the chat racers.
- Touch controls for a free camera: only Marble Race Creator's "swiping" was found.

## 5. Does it offer a high or overview angle (top-down, isometric, whole-track view, minimap)?

### Takeaway
Overview framing appears as an automatic whole-field camera (Ball Blitz Racing, the Algodoo auto camera), a wide
establishing view before the start (Marble Mayhem), or a zoom-out by the host (Race Day Rampage, Tumble Marble).
No minimap or picture-in-picture was found in any game surveyed.

### Cited Findings
- Ball Blitz Racing keeps every ball in shot. — [Ball Blitz Racing on itch.io](https://livegameyouplay.itch.io/ball-blitz-racing-tiktok-live-game)
- Algodoo auto camera: one bounding box round all marbles; wider spread gives a wider shot. — [Lunnidoo tutorial](https://lunnidoo.pages.dev/blog/2-making-simple-auto-follow-camera)
- Marble Mayhem: "a wide elevated view of the course" on the join screen only. — [Marble Mayhem](https://app.cinevva.com/arcade/marble-mayhem)
- Race Day Rampage: "you can zoom out and watch the race from afar". — [Steam store page](https://store.steampowered.com/app/2025330/Race_Day_Rampage_Streamer_Edition)
- Marble on Rails: orthogonal view presets ("XY", "YZ", "XZ", "SIDE") and a "Rotational camera". — [Steam store page](https://store.steampowered.com/app/2120140)
- Marble Run Simulator: an automatic "Landscape" mode beside the "Ball" mode. — [Babylon.js forum thread](https://forum.babylonjs.com/t/marble-run-simulator-2024/47259)
- Marble World players asked for one: a comment in the pinned roadmap thread requests a stationary overhead
  camera (as summarised by the forum search page). — [Steam forum search, "camera", page 2](https://steamcommunity.com/app/1491340/discussions/search/?q=camera&p=2)
- Marble World, on the race camera not on the leader: "would love to keep the camera locked if not on the leader,
  then at least on something near the majority of the pack" (player, 14 Jul 2022). — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3178985258879387313/)

### Inferences
- "Show the whole field" is solved by camera framing in these games, not by a second view. A minimap or
  picture-in-picture would be a differentiator rather than an expectation, on this evidence.
- The "pack" request in Marble World is a third target beside leader and single marble: the bulk of the field.

### Gaps
- Minimap, picture-in-picture, split screen for spectating: not found in any marble racer. (Split screen exists
  for local players in MarbleGP, Marble Race and Marble Champions, which is a different thing.)
- What "Landscape" shows in Marble Run Simulator is not described.

## 6. What do players, streamers or reviewers praise or complain about?

### Takeaway
Almost all camera feedback found is from Marble World, and almost all of it is requests: an automatic camera on
the leader, fixed cameras switchable by number key, a way to keep the pack in view, and a less awkward free
camera. The one recurring bug report elsewhere is a leader camera that picks the wrong marble.

### Cited Findings
- Wrong marble followed (Marble Race Creator, about 2023): "sometimes the follow race leader camera is bugged and
  find a marble that is not in first."; reply: "This has been a problem for the marbleking too." — [itch.io comment](https://itch.io/post/8579812)
- Automatic leader camera wanted (Marble World, 26 Mar 2022): "Is there a way to have the marble cam always
  follow the first place marble automatically?"; follow-up: "I imagine it might have value for streaming as
  well." — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3178985258879387313/)
- Leader camera that switches at checkpoints, and a steadier marble view (Marble World, 5 Jul 2022): "Auto First
  Camera. The camera swaps to the leader whenever they cross a checkpoint for easy viewing"; "Locked Camera. When
  spectating from a marble's view the camera doesn't always point in the right direction". — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3408678077960695278/)
- A buyer's condition (Marble World, Jun 2021): a commenter would buy the game with "1st place camera follow"
  (as summarised by the forum search page). — [Steam forum search, "camera", page 2](https://steamcommunity.com/app/1491340/discussions/search/?q=camera&p=2)
- Fixed cameras for watching races together (Marble World, 12 Nov 2022): a group who "recently got into marble
  racing through Glasscar on YouTube" struggle with camera work and ask about "the placement of fixed cameras,
  that you could switch between", "Allowing people to easily follow the marbles around the courses, without being
  fixed on one marble."; developer: "Yep! This is on the to-do list :)". — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/6204299339029672414/)
- Same request, 29 Aug 2023: "please add cameras with hotkeys where you can move the camera." "It would really
  improve the racing experience and take marble racing to another level!" — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3816291905699423181/)
- Same request, 17 Jun 2023: "is there a placeable camera, that you can possibly switch to via hotkey?" "I want to
  be able to switch between key places in the tracks i make". — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/6333797474865580029/)
- Cameras that pan with the field (Marble World, 17 Jun 2025): "Please make an option for cameras to follow
  marbles like on a swivel". — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/603033381338365315/)
- Occlusion in follow mode (Marble World, Nov 2023): the camera jumps closer when something hides the marble;
  the poster wants a fixed distance with the occluding objects hidden instead; "+1, this is very helpful for
  testing tracks and not having to run your own chase cam." — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/4030220670866457141/)
- Free camera controls (Marble World, 13 Apr 2024): "Camera controls are a pain."; "It's really annoying to have
  to move your camera back to horizontal in order to move across the build surface." — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/7007112969440112438/)
- Free camera controls (Marble World, Nov 2021 to Jan 2022): the camera is called "a bit unwieldy", with requests
  for middle-mouse panning, orbit and zoom as in 3D modelling software (as summarised by the forum search
  page). — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3191359376168377375/)
- Marble World (19 Jan 2023): "Still not keen on the camera manipulation ."; "by the time a reposition the camera
  where I need it, I've forgotten what I was trying to do."; a "spot camera for races" would be "a cool feature"
  "especially if one could export said camera than view it later or stitch video's together". — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3770109979123558485/)
- Marble World early requests (8 Jun 2021): "a follow cam, single marble. camera cycle."; "positional cameras,
  static or follow"; "record option for playback, maybe to edit a race video". — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/3105775128765615910/)
- A third-party machine summary of Marble World's Steam reviews lists "camera control is awkward" among the more
  frequent complaints (snapping inside walls, clipping, poor follow behaviour) and a first-person marble view
  among things players are enthusiastic about. This is an aggregate, not individual quotes. — [Vaporlens](https://vaporlens.app/app/1491340/marble_world.md)
- Marble Race Creator (about 2023): "the game is zoomed in when i open it how can i fix this". — [Marble Race Creator on itch.io](https://uglypixels.itch.io/marble-race-creator)
- Marble Run Simulator (16 Jan 2024): "Make option to select a ball to be followed be camera"; "Allow zoom would
  be nice on the first link (touch too)". — [Babylon.js forum thread](https://forum.babylonjs.com/t/marble-run-simulator-2024/47259)
- Ball Blitz Racing: a buyer complained of "Very bad picture Quality when streaming."; the developer's answer was
  to make the game window as large as possible. A picture-size problem, not a camera one. — [Ball Blitz Racing on itch.io](https://livegameyouplay.itch.io/ball-blitz-racing-tiktok-live-game)
- Player-steered marble games, on not wanting to operate a camera at all: a developer said a one-handed control
  scheme "would really need some kind of Auto-Camera, to do the camera work for you." (Marble Odyssey, 15 Sep
  2019); a player: "I would much rather be focused on trying to finesse the trackball controller than to drive
  the camera view." (10 Jun 2022). — [Steam discussion](https://steamcommunity.com/app/995310/discussions/0/2952595757881724484)

### Inferences
- The demand, in order of how often it was raised in the one forum with volume: (1) automatic follow of first
  place; (2) author-placed fixed cameras on number keys; (3) follow one chosen marble; (4) keep the pack in view;
  (5) record or replay. Requests (1) and (2) each recur over three or more years.
- A leader camera is only as good as the ranking under it: the one bug report about a leader camera is that it
  followed a marble that was not first.
- Hiding what is in the way rather than moving the camera in was asked for by Marble World players in 2023.
- No praise for a specific camera mode was found in any primary source for these games. Absence of praise here
  reflects what forums are used for; it is not evidence that the cameras are disliked.

### Gaps
- No streamer reviews or articles discussing the camera of Tumble Marble, Marble Race Creator, Marble Champions,
  Roll 'n' Watch or Ball Blitz Racing were found. Tumble Marble's page has no comments.
- Steam reviews themselves were not read (only the third-party summary); Reddit threads were not found by search.
- Marble on Rails user feedback: not searched.

## 7. YouTube marble race channels (simulated) and real-marble broadcasts: camera conventions

### Takeaway
Text sources on the conventions of simulated marble race channels are nearly absent; the one concrete source
shows an Algodoo maker's auto camera framing the whole field with smoothed pan and zoom. The real-marble
broadcasts are described in secondary sources only as several cameras at different angles with slow-motion
replays and on-screen positions and times; no source found describes their overhead or tracking shots.

### Cited Findings
- Algodoo (2D): a maker's tutorial (2 Feb 2026) sets the camera to the centre of a bounding box round all
  marbles and zooms by the field's spread, both eased; its stated aim is a camera that will "automatically follow
  a group of marbles". — [Lunnidoo tutorial](https://lunnidoo.pages.dev/blog/2-making-simple-auto-follow-camera)
- Tools built for that audience copy the same options: Marble Race Generator is "inspired by Algodoo marble
  races"; Marble Race Creator offers Free, Select and Auto camera modes. — [Marble Race Generator](https://hawslc.itch.io/marble-race-generator); [RAWG listing for Marble Race Creator](https://rawg.io/games/marble-race-creator)
- Viewers of a 3D marble race channel (Glasscar, named by a Marble World player) who then tried to watch races
  in a sandbox found operating the camera the hard part and asked for switchable fixed cameras. — [Steam discussion](https://steamcommunity.com/app/1491340/discussions/0/6204299339029672414/)
- Jelle's Marble Runs (real marbles): the makers "have set up an array of high-quality cameras to track the
  marbles as they roll", recording "at different angles and even capturing slow-motion instant replays to time
  each marble" (Study Breaks, 22 Jun 2019). — [Study Breaks](https://studybreaks.com/tvfilm/jelles-marble-runs-youtube/)
- Jelle's Marble Runs: "The filming uses multiple camera angles, slow-motion replays and professional-grade
  graphics" "showing race positions and lap times." (Substack article, 25 Apr 2025). — [That's Baffling](https://thatsbaffling.substack.com/p/the-brothers-who-made-marbles-go)
- Jelle's Marble Runs: "Each video is produced in the form of a sporting event with commentary provided by
  American Greg Woods."; the standalone marble runs are released "without commentary". — [Wikipedia](https://en.wikipedia.org/wiki/Jelle%27s_Marble_Runs)
- The channel copies sports coverage, with leaderboards, action replays and commentary (ACMI; search snippet
  only). — [ACMI](https://www.acmi.net.au/stories-and-ideas/acmi-recommends-marble-olympics/)
- Jelle said the MarbleLympics videos took up to three full days to edit, in Final Cut Pro X (Shropshire Star,
  6 Jul 2017; search snippet only, the page refused the fetch). — [Shropshire Star](https://www.shropshirestar.com/entertainment/lifestyle/2017/07/06/captivating-competition-and-even-a-torch-lighting-ceremony-welcome-to-the-marblelympics)
- Viewer reaction to real-marble race camera work, both ways (search snippets only; neither page could be
  fetched): a commenter on a Sand Marble Rally post credited "excellent camera work and superb play-by-play"; a
  MetaFilter commenter said the camera movement "started giving me nausea". — [Boing Boing BBS](https://bbs.boingboing.net/t/sand-marble-racing/104090); [MetaFilter](https://metafilter.com/194889/The-new-e-Sport)
- Commentary is not required for the appeal: a 2016 Vice article notes that some viewers find races "without
  commentary" calming, "like accidental ASMR videos." — [Vice](https://www.vice.com/en/article/inside-the-hypnotic-world-of-youtube-marble-racers)

Short paragraph on real-marble practice, for the report: secondary sources describe Jelle's Marble Runs as
filmed with several cameras at different angles that follow the marbles, cut together afterwards with
slow-motion replays, on-screen positions and times, and commentary added in the edit; an early series took up
to three days to edit per video (2017). The races are recorded and edited, not live, so every cut and replay is
chosen after the result is known. No source found gives the number of cameras, or describes overhead shots,
hand-held tracking shots or onboard cameras.
[Study Breaks](https://studybreaks.com/tvfilm/jelles-marble-runs-youtube/);
[That's Baffling](https://thatsbaffling.substack.com/p/the-brothers-who-made-marbles-go);
[Wikipedia](https://en.wikipedia.org/wiki/Jelle%27s_Marble_Runs)

### Inferences
- The real-marble broadcasts and a live chat racer differ in one way that matters for cameras: the broadcast is
  edited with hindsight (replays, the right angle for each moment), while a live game has to choose its shot
  without knowing what happens next. A replay after the finish is the part of that grammar a live game can copy
  directly.
- The two viewer reactions found to real-marble camera work point at the same variable: a moving camera that
  follows well is praised, and one that moves too much makes some viewers ill. This is two comments, not a
  finding about audiences.
- For 2D simulated races the natural camera is "everything in frame, eased"; a leader-follow only becomes
  necessary when the course is too long to fit, which is the 3D case.

### Gaps
- No text source was found in which a simulated marble race channel (Algodoo or Unity/3D) describes its camera
  practice, and none in which viewers of such channels discuss it. The conventions asked about (fixed wide shot,
  leader follow, split screen, top-down) could be established only by watching the videos, which this research
  did not do. YouTube pages, video descriptions and comments were not read.
- Jelle's Marble Runs' own account of its filming (behind-the-scenes videos, interviews with the makers, the fan
  wiki's production pages) was not found by search. The claims above rest on a student publication, a Substack
  article and Wikipedia.
- The Boing Boing, MetaFilter and Shropshire Star items are from search result snippets and were not read in
  full; treat their wording as unverified.
