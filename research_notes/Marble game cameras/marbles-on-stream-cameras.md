# Marbles on Stream: the camera system (as of 2 December 2026)

Scope: Marbles on Stream, Pixel by Pixel Studios, Steam app 1170970. Research done 2026-12-02.

How to read the sources. "Steam news" items were read in full from Steam's public news feed for the
app (`https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1170970&count=400&maxlength=0`,
385 items, 2019 to 2026-10-29), and the quotes from them are exact. Each is cited by the URL the feed
gives for it. Steam discussion threads were read through a page summariser, so their short quotes and
dates are as that tool reported them and were not checked against the raw page. Nothing here comes
from running the game. The newest update found is the Season 73 patch of 2026-10-29; nothing later
was in the feed.

Source keys used below:

- S73-patch (2026-10-29): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302233437
- S73-mini (2026-10-27): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302228999
- S73 (2026-10-27, "Marbles Season 73, the Haunting!"): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114050043
- S72-notes (2026-09-15, "Update Notes for Season 72"): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068
- S72 (2026-09-15, "Marbles Season 72, the Next Frontier"): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705026
- Aug27 (2026-08-27): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1842212951301502
- Aug8 (2026-08-09): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1840310314348451
- S71 (2026-08-05): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1840310314338213
- S70 (2026-06-23): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1835871199316127
- S34 (2022-06-02): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4469272893490750188
- S22 (2021-03-31): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4023377846273081107
- S19 (2020-10-01): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/3807188575849571585
- S16-mid (2020-05-01): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/3127131079130419910
- S13 (2019-11-09): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/2448197582025670887

## What camera modes does the host have during a race?

### Takeaway
Four things are documented: an automatic "race director" camera (new 2026-09-15), a follow/snap
camera on a chosen marble (number keys, F, or clicking a marble), a free "spectator" camera flown
with WASD, and CineCam, a custom cinematic camera with saved loadouts and lens presets. No source
names a fixed, overhead or whole-track mode, and no source names "follow last place" as a mode the
host can pick: the last-marble chase is something the director does by itself.

### Cited Findings
- Automatic race director (2026-09-15). "New auto camera race director with more varied shots, better handling of blocked views, race highlights, and manual takeover whenever you want." — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068)
- What the director shows, per the season post: "The new race auto-camera follows the action with varied angles, group coverage, selected-marble spotlights, and finish-area attention. It checks for obstructions and includes last-marble firewall chases." — [S72](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705026)
- Individual director shots listed in the notes: "Chase shot of the final marble with the firewall"; "Steady, gently orbiting shot of the finish area as marbles finish"; "Laps: longer shots, better group framing and smoother transitions"; "Laps and Tilted courses: the camera now understands lap progress and the final circuit." — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068)
- Marble spotlight inside auto: "Selecting a marble gives it a short spotlight, then the camera goes back to auto." — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068)
- Follow a ranked marble: a moderator in 2023 wrote "All tracks will follow a marble" and "1-10 will follow any marble in the top 10 list this is available once the race starts." — [Steam thread, 2023-03-02](https://steamcommunity.com/app/1170970/discussions/0/3772365358799383374/)
- Follow any marble by aiming: the same moderator, 2021: keys 1-0 follow a marble and F targets a marble while aiming at it. — [Steam thread, 2021-10-17](https://steamcommunity.com/app/1170970/discussions/0/4814903332727258056/)
- Follow by clicking: "Click marbles through see-through scenery" (so marbles are selected by clicking). — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068)
- A "player follow camera" already existed in November 2019: "Updated turn pieces to have more accurate positions for the player follow camera." — [S13](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/2448197582025670887)
- Free camera: the developer account in 2020: "WASD for the camera controls." and "TAB unlocks the cam before a race has started." — [Steam thread, 2020-02-08](https://steamcommunity.com/app/1170970/discussions/0/1745644504179549704)
- The studio calls it the "spectator camera" and "free-camera" in 2026: "CineCam settings panel stays visible while you move the spectator camera" — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068); "Fixed ... snap-to-marble, missing keybindings ... TAB/free-camera conflicts" — [S71](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1840310314338213)
- CineCam: a user in 2024 describes "the custom camera mode", "The mode that can be accessed by pressing 'C'", with a "Three Loadout Camera Selection menu (press 'X' to toggle)" and a black letterbox. — [Steam thread, 2024-02-16](https://steamcommunity.com/app/1170970/discussions/0/7953989649980644314/)
- CineCam presets and loadouts, 2026: "CineCam upgrades — Added Clean Close-Up, Tilt Shift, and Wide Clarity presets, per-loadout autofocus, copy/paste/reset support, and saved category layouts for each loadout." — [S71](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1840310314338213)
- CineCam existed by October 2020: "Cine cam should now transition between levels." — [S19](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/3807188575849571585)
- "B cam" on lap tracks (2023): the moderator describes a "B cam feature which is only available on Lap tracks": "Hit B and it will switch to the Camera." — [Steam thread, 2023-03-02](https://steamcommunity.com/app/1170970/discussions/0/3772365358799383374/)
- Per-track automated cameras before the director (2022): "Automated Camera for Paperclip and Tony's Canoli Derby." — [S34](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4469272893490750188)
- Other modes have their own cameras in 2026: "New Tilted camera movement options"; "Royale camera shake only happens for big impacts nearby" — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068); Pluto chase has "smoother impact-to-camera transitions, and manual orbit control around Pluto" — [S73](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114050043); "Added snap-to-Pluto functionality" — [Aug27](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1842212951301502)

### Inferences
- The host's camera in a race is one camera with layers, not a menu of exclusive modes: the director runs; selecting a marble interrupts it briefly; flying the camera takes over; CineCam is a look (lens, focus, letterbox) laid over whichever is active. The notes read this way ("manual takeover whenever you want", "carry lens and visual preferences into automatic coverage") but no source states the model outright.
- "Follow the leader" is the same feature as "follow a top-10 marble": pressing 1 follows first place. No source describes a mode that stays on whoever is leading as the lead changes, other than the director.

### Gaps
- Follow last place as a selectable mode: not found. The only last-place coverage found is the director's own "Chase shot of the final marble with the firewall".
- Follow a specific viewer by typing a name or picking from a list: not found. Selection is by number key (top 10), by aiming with F, or by clicking the marble.
- Fixed track cameras that a track author places: not found in any source, though S34's "Automated Camera for Paperclip and Tony's Canoli Derby" and the lap-track "B cam" suggest some tracks carried authored camera behaviour. What those cameras showed is not described anywhere found.
- What the lap-track "B cam" shows: not found. Whether B still exists as a binding after September 2026: not found.

## How are they controlled? Exact keys, buttons and chat commands

### Takeaway
Documented keys: WASD moves the free camera, right mouse looks, TAB unlocks/toggles the free camera,
Shift plus mouse wheel changes fly speed, 1 to 0 snap to places 1 to 10, F targets the marble under
the aim, clicking a marble selects it, mouse wheel sets distance, B was "Auto Cam", C opens CineCam,
X toggles its loadout menu, ESC shows an in-race key reference. Most of these come from forum posts
dated 2020 to 2025; the studio's wiki documents none of them. The only camera-adjacent chat command
found is `!there`.

### Cited Findings
- WASD moves; TAB unlocks the camera before a race starts; ESC during a race shows "a quick reference to some of the controls" (developer account). — [Steam thread, 2020-02-08](https://steamcommunity.com/app/1170970/discussions/0/1745644504179549704)
- Right mouse button changes where the camera looks (user, same thread, 2020-02-08). — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/1745644504179549704)
- TAB and right-click still camera controls in October 2026: "Fixed Tab and right-click camera controls while viewing Tilted results." — [S73-patch](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302233437)
- Fly speed: "Press a direction key like W, hold down SHIFT and scroll back and forth with your mousewheel" (user, 2020-05-09). — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/2246677986017207986/)
- Snap to place: "press 1 to 0 on the top of your keyboard to snap to 1st to 10th" (moderator, 2021-05-04). — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/3127164056427650940/)
- Before there is a top ten: "1–0 keys snap to random marbles when there's no top 10 yet" (2026-09-15). — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068)
- F: "press F this will target the marble before the race starts" (moderator, 2023-03-02). — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/3772365358799383374/)
- Mouse wheel under the director: "Mouse wheel changes camera distance while auto camera stays on." — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068)
- B: "there is a "Auto Cam" Keybind (B) but it does nothing" (user, 2025-01-25). — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/603020374162070622/)
- C and X for CineCam (user, 2024-02-16). — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/7953989649980644314/)
- Left Alt shows every marble's name (third-party organiser guide, undated): "use Left Alt to display all the names of your marbles." — [MLH guide](https://guide.mlh.com/overview/event-types/digital-events/additional-mini-events/marble-races)
- Keys are rebindable at least in part: S71 lists "missing keybindings" among fixes, and a user calls B a "Keybind". — [S71](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1840310314338213); [Steam thread, 2025-01-25](https://steamcommunity.com/app/1170970/discussions/0/603020374162070622/)
- `!there` (2026-10-27): "Streamers can enable !there hints, showing a viewer's marble and a temporary location marker. Choose who can use hints, from everyone to selected subscriber tiers or VIPs, or leave them disabled." — [S73](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114050043)
- Viewers otherwise have no control of the picture. A studio-adjacent regular in 2020: "What you describe would require a camera be created for each marble in a race", in answer to a viewer asking to "watch my own marble". — [Steam thread, 2020-03-24](https://steamcommunity.com/app/1170970/discussions/0/1866119961558814634/)
- A soft viewer influence on the director (2026-10-27): "recently chatting participants can receive a modest coverage preference." — [S73](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114050043)
- The studio wiki's home, racing and track-builder pages contain no controls, hotkeys or camera text. The racing page lists chat commands `!play`, `!pit`, `!thrust`, `!drift` and says "There is no !boost command"; it does not mention `!there`. — [wiki home](https://wiki.pixelbypixel.studio/); [wiki racing](https://wiki.pixelbypixel.studio/racing); [wiki track builder](https://wiki.pixelbypixel.studio/track-builder)

### Inferences
- `!there` is off unless the streamer turns it on, and is gated by audience tier: the notes give "leave them disabled" as one of the choices. The notes do not say which choice is the shipped default.
- In the Season 73 post the `!there` bullet sits under "Let chat lend a hand", next to bullets about the season's new co-operative zombie mode ("help hosts follow the whole army"). It may belong to that mode and not to races. The post does not say which modes it works in.

### Gaps
- Whether `!there` moves the camera to the viewer's marble, or only draws a marker in whatever the camera is already showing: not stated. The notes say it shows "a viewer's marble and a temporary location marker".
- Which modes `!there` works in: not stated.
- A current, official key list: not found. The wiki has none; the in-game ESC reference was not seen. Every key above except TAB, right-click, 1-0 and the mouse wheel rests on forum posts from 2020 to 2025 and may have changed with the Season 71 engine move ("UE5.8 stability pass").
- How "manual takeover" is triggered (any camera input, TAB, or a toggle) and how the host hands back to auto: not stated.
- Whether B still toggles auto camera after Season 72: not found.

## What is the default, and has it changed? What did the September 2026 director replace?

### Takeaway
The notes never use the word "default" and never say what the director replaced. What the record
shows: from 2019 to mid-2026 the host steered by hand (free camera plus snap/follow), with an "Auto
Cam" on B that worked only on some tracks and was reported broken in 2024 and 2025; a moderator said
flatly in 2021 that there was no automated camera. Since 2026-09-15 the wording ("then the camera
goes back to auto", "while auto camera stays on") treats auto as the resting state.

### Cited Findings
- 2021-10-17, moderator: "there is no Automated Camera" and "The game is for the Streamer to interactive with and not to be automated in anyway." — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/4814903332727258056/)
- 2021-05-01, user: "there isn't an automated camera system". — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/3127164056427650940/)
- 2022-06-02: "Automated Camera for Paperclip and Tony's Canoli Derby" (two named tracks). — [S34](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4469272893490750188)
- 2023-02-28, user: "some tracks like the funnel have the function to auto follow the leader" and "nothing indicates which tracks do and don't." Moderator reply: the "B cam feature ... is only available on Lap tracks". — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/3772365358799383374/)
- 2024-02-28, user: "I cannot activate the automatic camera" (pressing B); another: "it's the same for me". A moderator sent them to Discord. — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/4306075118779694122/)
- 2025-01-25, user: "there is a "Auto Cam" Keybind (B) but it does nothing". No reply. — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/603020374162070622/)
- 2025-07-14, user: "Right now, to injoy watching you have to manually keep selecting marbles and adjusting the camera." No reply. — [Steam thread](https://steamcommunity.com/app/1170970/discussions/0/582769417678657164/)
- 2026-06-23: "Camera Movement has evolved. Now follows largest tightest group." — [S70](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1835871199316127)
- 2026-09-15, headline: "Smarter auto camera: a new race director that follows the action for you." — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068)
- 2026-09-15: the director "checks for obstructions and includes last-marble firewall chases". — [S72](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705026)
- 2026-10-27, first revision after six weeks: "Race and Laps cameras recover more reliably around walls, glass, tight starts, caves, and enclosed courses. Optional recovery cuts handle blocked views and long transitions, with controls for their timing." and "Improved turns, handoffs, Laps climbing views, and Royale combat framing reduce distracting camera changes. Finish coverage stays with the closing action, and recently chatting participants can receive a modest coverage preference." — [S73](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114050043)
- 2026-10-27, same day: "Improved automatic camera smoothness, racer tracking, battle framing, and obstacle recovery. Smoothed finish-camera transitions and manual zoom adjustments." — [S73-mini](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302228999)

### Inferences
- "Smarter auto camera" implies an auto camera of some kind already existed in September 2026; the Season 70 line ("Now follows largest tightest group") is the likeliest description of it. In the Season 70 post that line sits directly under the heading "Tilted Revamp", so it may describe the Tilted mode's camera only. The source does not settle which.
- The chatter preference belongs to the Season 73 revision (2026-10-27), not to the director as first shipped on 2026-09-15: it appears only in the Season 73 post.
- The first month's fixes show where a director like this fails first: blocked views (walls, glass, caves, enclosed courses), tight starts, too many cuts ("reduce distracting camera changes"), and leaving the finish too early ("Finish coverage stays with the closing action").

### Gaps
- An explicit statement of the default camera at race start, before or after September 2026: not found.
- What "race highlights" means in the director (replays, or live cuts to incidents): not stated.
- What "looks for overtakes" corresponds to in the notes: the phrase is not in either Season 72 post as retrieved; the nearest wording is "follows the action" and "race highlights". The briefing's summary of the director may draw on a source not found here.
- Any host or viewer reaction to the director since September 2026: not found (see the complaints section).

## Is there a free camera for the track builder or for spectating, and how does it move?

### Takeaway
For spectating a race: yes, a fly camera (WASD, right mouse to look, TAB to unlock, Shift plus wheel
for speed). For editors: the only text found is one line saying the Tilted Sandbox editor has "camera
orbit or zoom". Nothing was found on how the race track builder's camera moves.

### Cited Findings
- Race free camera keys: see the controls section. — [Steam thread, 2020-02-08](https://steamcommunity.com/app/1170970/discussions/0/1745644504179549704); [Steam thread, 2020-05-09](https://steamcommunity.com/app/1170970/discussions/0/2246677986017207986/)
- A 2021 user on how it handles: "the controls aren't very smart, just handle like a bad FPS." — [Steam thread, 2021-05-01](https://steamcommunity.com/app/1170970/discussions/0/3127164056427650940/)
- Speed tuning history: "Adjusted Camera Pivot Speed for Smoothness", "Adjusted Camera Slowest Speed to Have speed better for panning" (2020-05-01); "Updated Camera Scroll Speeds" (2021-03-31). — [S16-mid](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/3127131079130419910); [S22](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4023377846273081107)
- Tilted Sandbox editor (2026-09-15): "Return to your editing draft after a run, and use Undo without losing your camera orbit or zoom." — [S72](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705026)
- The wiki's track-builder page says only "Use intuitive building tools" and has no camera or controls text. — [wiki track builder](https://wiki.pixelbypixel.studio/track-builder)

### Inferences
- The Tilted Sandbox editor uses an orbit-and-zoom camera, not a fly camera: the notes name "orbit" and "zoom" as the camera state Undo used to lose.

### Gaps
- Race track builder camera (fly, orbit, keys): not found in the wiki, Steam news or the threads read.
- Whether a viewer can spectate with their own camera (for instance in the mobile app): a 2020 thread asked for it and was told it would need the full simulation on the viewer's device; nothing later was found. — [Steam thread, 2020-03-24](https://steamcommunity.com/app/1170970/discussions/0/1866119961558814634/)

## Is there any high, wide or whole-track view (minimap, overview camera, picture-in-picture)?

### Takeaway
Not found. A keyword scan of all 385 Steam news items (minimap, mini-map, overview, picture-in-picture,
top-down) returned no camera feature, and no thread read mentions one. The closest things are the
director's "group coverage" and the 2025 request for a wider standing view, which went unanswered.

### Cited Findings
- The director frames groups, not the whole track: "varied angles, group coverage, selected-marble spotlights, and finish-area attention." — [S72](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705026)
- Season 70: "Now follows largest tightest group." — [S70](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1835871199316127)
- A 2025 request asks for exactly the wide view: an auto-director "done so there is a nice view maintained of the marble track (not super close up)." — [Steam thread, 2025-07-14](https://steamcommunity.com/app/1170970/discussions/0/582769417678657164/)
- A 2021 user says the only way to see more is by hand: with no automated camera the host must manually zoom out. — [Steam thread, 2021-05-01](https://steamcommunity.com/app/1170970/discussions/0/3127164056427650940/)

### Inferences
- Position information is carried by the top-10 list (the thing keys 1-0 index into) and by names over marbles (Left Alt), not by a map. This is an inference from the controls; no source describes the race HUD.

### Gaps
- Minimap, overview camera, picture-in-picture: not found. The scan was by keyword over news text, so a feature described in other words, or one never written up in a Steam post, would be missed. The game's HUD was not looked at.

## What do streamers and viewers complain about or ask for?

### Takeaway
Before September 2026 the standing complaint was that the host had to work the camera by hand, and
the standing request was an automatic camera: asked for in 2021, 2023, 2024 and twice in 2025. The
finer complaints are that snapping to a marble goes too close and resets the zoom, that the free
camera is too slow to keep up, and that aiming at one marble in a crowd is hard. No reaction to the
new director was found.

### Cited Findings
- Wants hands-off running: "is it possible to have the game run automatically on a cinematic camera when I am not controlling the game by hand?" and, after being told no, "its also a VERY good feature for a food break or to have running while you play something else". — [Steam thread, 2021-10-17](https://steamcommunity.com/app/1170970/discussions/0/4814903332727258056/)
- Wants auto-follow of first place: "make the camera automatic move/follow to the 1st one". — [Steam thread, 2025-01-25](https://steamcommunity.com/app/1170970/discussions/0/603020374162070622/)
- Wants a director, and wants it wide: "you have to manually keep selecting marbles and adjusting the camera"; "a nice view maintained of the marble track (not super close up)". — [Steam thread, 2025-07-14](https://steamcommunity.com/app/1170970/discussions/0/582769417678657164/)
- Snap is too close and loses the zoom: "snapping is very annoying since it snaps really close"; changing marble resets the zoom; the player info panel "automatically opens" and should be optional. — [Steam thread, 2021-05-04](https://steamcommunity.com/app/1170970/discussions/0/3127164056427650940/)
- Free camera too slow: "The last patch changed the camera movement speed and it is way too slow." "Even with holding down shift i cant keep up with marbles." The fix (Shift plus wheel) was not shown anywhere the user had looked: they said it should be on the input page. — [Steam thread, 2020-05-09](https://steamcommunity.com/app/1170970/discussions/0/2246677986017207986/)
- Undiscoverable controls: the first camera thread exists because a user could not find how to move the camera at all. — [Steam thread, 2020-02-08](https://steamcommunity.com/app/1170970/discussions/0/1745644504179549704)
- Inconsistent auto behaviour between tracks: "nothing indicates which tracks do and don't." — [Steam thread, 2023-02-28](https://steamcommunity.com/app/1170970/discussions/0/3772365358799383374/)
- Auto Cam key not working: "I cannot activate the automatic camera." — [Steam thread, 2024-02-28](https://steamcommunity.com/app/1170970/discussions/0/4306075118779694122/)
- Picking a marble in a crowd (Steam review, 2020-09-07, not recommended): "Free aiming to target a specific marble is finicky at best and near impossible to do in a crowd." The same review objects that focusing on a viewer's marble shows their profile picture on stream. — [Steam reviews, top rated](https://steamcommunity.com/app/1170970/reviews/?browsefilter=toprated&filterLanguage=english&p=1)
- CineCam settings could get stuck with no reset: a moderator in 2024, "We might need to add a reset button for this issue"; "Added Cinecam settings reset" shipped 2026-08-27. — [Steam thread, 2024-02-22](https://steamcommunity.com/app/1170970/discussions/0/7953989649980644314/); [Aug27](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1842212951301502)
- Viewers want to watch their own marble: "watch my own marble or use my own skin I bought" (2020). — [Steam thread, 2020-03-24](https://steamcommunity.com/app/1170970/discussions/0/1866119961558814634/)

### Inferences
- The studio's position moved from "not to be automated in anyway" (moderator, 2021) to shipping a director as a headline feature (2026). The requests that preceded it asked for two different things the director had to serve at once: follow first place, and keep a wide view of the track.
- `!there` (October 2026) answers the 2020 "watch my own marble" request in the cheapest form: a marker on the shared picture, not a camera per viewer.

### Gaps
- Reactions to the September 2026 director or to `!there`: not found. The Steam threads found on the camera all predate it (newest: 2025-07-14).
- Reddit: two searches returned no Reddit thread about this game's camera.
- Discord (the studio's main support channel, where moderators send people): not read; it needs an account.
- Steam reviews: only the 11 "top rated" English reviews were read (one camera mention). The public review feed for the app returned the store front page instead of data, so recent reviews were not scanned.
- Stream footage (Twitch, YouTube): not examined.

## Camera settings: distance, speed, smoothing, field of view, cinematic options

### Takeaway
Documented settings: camera distance by mouse wheel (works under the director), free-camera speed by
Shift plus wheel, field of view and "camera-motion options" in game settings, timing controls for the
director's recovery cuts, and CineCam loadouts with lens presets, autofocus and per-loadout mouse
sensitivity whose look carries into the automatic camera. No numbers (ranges, defaults) are published
anywhere found.

### Cited Findings
- Distance: "Mouse wheel changes camera distance while auto camera stays on." — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068)
- Manual zoom smoothing: "Smoothed finish-camera transitions and manual zoom adjustments." — [S73-mini](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302228999)
- Fly speed: Shift plus mouse wheel while holding a direction key (2020). — [Steam thread, 2020-05-09](https://steamcommunity.com/app/1170970/discussions/0/2246677986017207986/)
- Field of view and motion: "Added access to game settings from the Hall journal, including field of view and camera-motion options." "Hall camera controls now respect your mouse sensitivity and inversion settings." — [S73-patch](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302233437)
- Director cut timing is adjustable: "Optional recovery cuts handle blocked views and long transitions, with controls for their timing." — [S73](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114050043)
- CineCam look carries into auto: "Save horizontal and vertical mouse sensitivity with each CineCam loadout, and carry lens and visual preferences into automatic coverage." — [S73](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114050043)
- CineCam presets: "Clean Close-Up, Tilt Shift, and Wide Clarity presets, per-loadout autofocus, copy/paste/reset support, and saved category layouts for each loadout." — [S71](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1840310314338213)
- CineCam panel behaviour: "CineCam settings panel stays visible while you move the spectator camera" and "CineCam settings stay tucked away after you hide them." — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068); [S72](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705026)
- CineCam persistence bugs in 2026: "Fixed an issue with Cinecam settings persisting incorrectly" (2026-08-09); "Added Cinecam settings reset" (2026-08-27). — [Aug8](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1840310314348451); [Aug27](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1842212951301502)
- Camera shake is limited: Royale "camera shake only happens for big impacts nearby"; "lighter, less frequent camera shake around significant nearby impacts." — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068); [S72](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705026)
- Tilted mode: "adjustable zoom speed" (2026-08-05) and "New Tilted camera movement options" (2026-09-15). — [S71](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1840310314338213); [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068)
- Render Studio is a separate cosmetics photo tool, not a race camera: "make images and videos of marble cosmetics with camera presets, lighting, transparent backgrounds, turntables and batch exports", found under Settings > Creator > Content Creation. — [S72-notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1843481262705068)

### Inferences
- The names "Tilt Shift" and "per-loadout autofocus" imply CineCam has depth-of-field and focus controls, and the 2024 letterbox mention implies an aspect bar. No source lists CineCam's individual settings.
- Letting the wheel set distance without leaving auto is the studio's answer to the old complaint that snapping to a marble went too close and reset the zoom; no source says so.

### Gaps
- The list of CineCam settings, their ranges and defaults: not found.
- What the "camera-motion options" are (smoothing, shake, motion reduction): not stated.
- Any setting for how often the director cuts, apart from recovery-cut timing: not found.
- Whether the director can be turned off as a setting, or restricted to one behaviour (for instance leader only): not found.
- SteamDB's copy of the Season 72 notes could not be read (HTTP 403); the same notes were read from Steam's own feed instead.
