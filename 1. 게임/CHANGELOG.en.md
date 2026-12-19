# Changelog

Version-by-version changes to the DUELS game client (`1. 게임/`).
The format follows [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/),
and the version policy follows [2. 개발/2. 릴리스 절차.md](../2.%20개발/2.%20릴리스%20절차.md).

Categories: `Added` / `Changed` / `Balance` / `Fixed` / `Removed`

## [Unreleased]

Changes not yet released are collected here. They move down into a version section upon release.

## [0.229.0] — 2026-12-19

### Added

- Achievement rewards — clearing an achievement tier now gives gems on the spot (I 2 · II 3 · III 5 · IV 10 · V 20). The gems show in the unlock toast and on the achievement cards. Tiers cleared before this update don't pay out.
- Weapon gem prices ("Price (gems)") can now be changed under Balance on the admin page — whole numbers of 1 or more, only for weapons that already have a gem price. The new price applies to the shop, purchases and the server (substitute gems for bundles), and appears in the Balance tab of the patch notes.

### Changed

- One gem now costs ₩100 instead of ₩200 — gem bundles on the charge screen cost half as much.

### Balance

- ▼ Weapon prices raised (gems) — BURST RIFLE 35 → 50, SNIPER 70 → 85, RPG 45 → 65, PAINTBALL GUN 350 → 450, FLAME THROWER 275 → 375, MINIGUN 400 → 500, BOW 15 → 20, BOMB LAUNCHER 350 → 425, SPRAY 5 → 10, POWERGUN 60 → 75, DOUBLE HANDGUN 120 → 150, WARHORN 50 → 80, MEDIKIT 200 → 300, GRENADE 10 → 20, KNIFE 30 → 45, SCYTHE 40 → 55, SPRING 100 → 125, LANDMINE 55 → 75, STOPPER 150 → 175, NEEDLES 80 → 85. Weapons you already own stay yours.

## [0.228.0] — 2026-12-18

### Added

- Needles (slot 3, release date TBD — admin account only): stick a needle plate on a floor, wall or object you aim at. Two seconds after placing, the needles shoot out for 2 seconds, vanish, and come back 2 seconds later, over and over. While they are out, anyone other than the person who placed them — teammates included — takes 3 damage on touching them (once per person each time they rise). 100 per match: they don't refill between rounds, and placed Needles stay after a round ends (they disappear when a new match starts). No pick-up and no wait between placements (one per click). While holding them, a see-through plate shows where they will go. Damage, count, timings, stab radius and placement range can be changed under Balance on the admin page, and the server uses the changed damage. Temporary price: 80 gems.

## [0.227.0] — 2026-12-16

### Added

- More membership perks — Daily Shop: 4 slots with Premium, 5 with Pro; Showcase: 5 slots with either; Bio: 80 characters with Premium, 100 with Pro. When a membership ends, skins already on your Showcase and your current Bio stay as they are, and joining mid-day only adds the missing Daily Shop slots (the existing ones stay).

### Changed

- The Daily Shop now has 3 slots (4 with Premium, 5 with Pro). Today's slots stay as they are; the change applies from tomorrow.

## [0.226.0] — 2026-12-15

### Added

- Admins can now grant a membership from [Grants] on the admin page — look up an account to see its current state, pick a tier (Premium or Pro) and a number of days (default 30) to grant it (extends from the end if still active, and today's gems arrive right away), or [Revoke] it (requires two clicks).

## [0.225.0] — 2026-12-15

### Added

- Membership — buy Premium (₩10,000) or Pro (₩25,000) for 30 days from [Membership] on the top bar (buying again while active extends from the end). Premium gives 5 gems a day, room for 10 custom backgrounds and 5 Shard RPG protection purchases a day; Pro gives 10 gems a day, 15 custom backgrounds and 10 protection purchases a day. Both add an exclusive mark next to your name (Premium: golden shield, Pro: prismatic diamond). Daily gems arrive the first time you log in each day.

### Changed

- You can now keep up to 5 custom backgrounds (10 or 15 with a membership).

## [0.224.0] — 2026-12-15

### Added

- Profile customization — press [Customize] at the top right of your profile to set a background theme, a bio and a showcase. All 10 background themes are animated scenes (Aurora, Abyss and Sunset from the start; Cherry Blossom Lv.5, Snowy Night Lv.10, Neon City Lv.20, Embers Lv.35, Thunderstorm Lv.50; Galaxy at a peak rank of Diamond and Golden Palace at a peak rank of Master or higher). The bio is a 60-character line under your name (checked for profanity), and the showcase displays 4 skins you own as cards glowing in their rarity color. Others see your customization at the top of your match history too.
- Profile backgrounds — buy 5 Gem Shop backgrounds (Fireworks, Firefly Forest, Digital Rain, Crystal Cave, Jellyfish Sea — 50 gems each) or build your own custom background (sky top/bottom, glow and particle colors, glow position, a centerpiece — sun, moon, planet or halo — particles — snow, petals, bubbles, embers, stars, rain, hearts or sparkles — a pattern and the amount). Each custom background costs 50 gems, up to 3 a day.

## [0.223.1] — 2026-12-14

### Fixed

- 2-step verification emails had no Date or Message-ID header, so some mail servers could reject them (Gmail's inbound server actually did).

## [0.223.0] — 2026-12-14

### Added

- 2-Step Verification — turn it on in Settings → Account by entering your email address and the code sent to it. Once on, logging in also asks for your registered email address and the code (6 capital letters and numbers) sent there. Each code expires after 1 minute and must be requested again (a countdown bar shows the time left); you can request a new one every 15 seconds, and a code locks after 5 wrong tries. Turning it off asks for your password. The admin page login works the same way, and an admin can turn it off for you if you lose access to your email.

## [0.222.2] — 2026-12-14

### Changed

- Rebuilt MOONBEAM MEDKIT (divine) — instead of the same box as MOONLIGHT MEDKIT, it's now a round silver pocket-watch moon locket (night-sky enamel, eight moon phases, a moonstone pearl, a silver crescent lid with a glowing four-point star, a swinging star charm). Using it flips the lid wide open as the pearl shines, and it spins in when drawn. The third-person model matches.
- CRYSTAL GRENADE's explosion is far more spectacular — a crystal lattice dome, a giant crystal flower blooming in the center, geode fragments that fly out and bounce, crystal spikes rising in two waves, crystals shattering one after another into drifting glitter, and a dedicated blast sound.
- ENERGY LAUNCHER's explosion and reload are far more spectacular — the blast has a plasma core, glowing plasma shells, gyro rings, lightning bolts in every direction, a light pillar and a dedicated sound; the reload ejects spent capsules, links the new pack to the chamber with electricity, lights the capsules and ammo gauge one by one, and sends light racing down the accelerator.
- In-match notices (bandage torn off, medkit HP limit, etc.) now appear just below the crosshair in refined lettering on a frosted-glass pill.

### Fixed

- Medkit skins looked small and pushed to one side in the shop preview and card images — hidden parts (the bandage and the bandaging arm) were counted in their size.

## [0.222.1] — 2026-12-14

### Balance

- ▼ Medkit — can only be used at 100 HP or less (max 200). Above that, both quick and careful heals are blocked and "You can only use the Medkit at 100 HP or less" appears (the charge is kept).

### Fixed

- The new divine skins CRYSTAL GRENADE and ENERGY LAUNCHER were missing from the shop list and couldn't be equipped.
- VOID STOPPER was hard to see — the obsidian chain now glows a brighter violet, and the chain in your hand, in flight and wrapped around legs are all thicker.

## [0.222.0] — 2026-12-13

### Added

- Settings → Account now has "Match History Visibility" — choose whether your match history (past matches, summary, spectating) is visible to Everyone / Friends only / Only me. When hidden, other players only see your name and rank with a locked card. The server enforces it, so it can't be bypassed.
- New divine skin "CRYSTAL GRENADE" — a geode cracked around its middle, bristling with crystals and held by silver straps. Aiming pries the crack open and grows the crystals, pulling the pin splits the stone with a crystal chime, and the thrown grenade trails crystal dust before bursting into crystal spikes rising from the ground.
- New divine skin "ENERGY LAUNCHER" (Bomb Launcher) — a white plasma cannon matching the Energy Sniper, Energy Pistol and Energy Grenade: an open accelerator barrel wrapped in glowing coils, a glass cell chamber of plasma capsules, an ammo gauge and spinning reactor windows. Firing flashes the coils and launches a plasma orb that bursts in a blue shockwave, with its own draw and reload animations and sounds.

## [0.221.0] — 2026-12-13

### Added

- 24 new achievements (84 in total) — Rank: Pro Division, Flawless Ranked, Ranked Streak, Promotions, Best Ranked Gain, Season Regular · Growth: Daily Streak, Pass Quests, Weapon Quests, plus 8 Shard RPG achievements (Upgrades, Peak, Harvest, Decisions, Shattered Crystals, Ill-Fated Upgrades, Shield's Blessing, Forges) · Collection: Rare and Super Rare Collections, One-Weapon Collection, Wider Wardrobe, Gems Spent, Shard Trades, Roulette. 27 new titles come with them.

### Changed

- Early Access is now called "Shard RPG". Its rules and numbers are unchanged.

## [0.220.0] — 2026-12-13

### Added

- Season Pro and Elite titles and borders — the moment you reach Pro (3600+ RP · ranked top 500) or Elite (5000+ RP · top 100) during a season, you get the "Season N Pro" / "Season N Elite" title and a matching avatar border (Elite also gets the Pro ones). Pro is platinum, Elite is pearl aurora, and the border shows on your avatar in the account bar, profile, leaderboards, clubs, friends and the match-found card. The Achievements window has a new "Borders" tab, and a lobby notice tells you when you earn one.
- 40 new achievements (60 in total) — 1v1 and team wins, shutouts, clutch wins, total and single-match damage, headshots in a match, Unbroken, ranked matches, Pro and Elite seasons, attendance, weapon progress steps, Versatile, achievement hunting, Heroic and Divine collections, title collection, plus one "Mastery" achievement per weapon (cleared by weapon progress, with a weapon-only title at tier IV). The Achievements window has a new "Weapons" group.

## [0.219.3] — 2026-12-13

### Changed

- The rainbow rank look on Weapon Progress (weapon leaderboard ranks 1–100) is much flashier — glossy rainbow numbers with a sweeping highlight, a rainbow glow behind them and twinkling sparkles around them. The weapon's card and detail panel get a spinning rainbow border, the detail panel a shifting rainbow aurora, and the rank badge a rainbow-rimmed pill.

## [0.219.2] — 2026-12-13

### Changed

- Grenade and Scythe progress and leaderboards now count differently — the Grenade counts enemies hit (1 per enemy) and the Scythe counts dashes (previously throws and kills). Existing counts are kept.
- Admin page: "Give to bots" on the bot account card — give bots levels, win streaks, per-weapon counts or kills (one bot or all, optionally randomized per bot).

## [0.219.1] — 2026-12-13

### Changed

- Weapon Progress rank colors — your kill/use count glows rainbow for #1–100 on that weapon's leaderboard, galaxy for #101–500 (a purple nebula with twinkling stars) and diamond for #501–1000 (icy facets with a sweeping glint).

## [0.219.0] — 2026-12-13

### Added

- Weapon leaderboard rewards — every day at noon KST you get gems for your rank on each weapon board at that moment (#1 100 · #2 50 · #3 25 · #4–10 15 · #11–100 10 · #101–500 5 · #501–1000 3). Each weapon pays separately and a notice shows what you got. Weapon boards now show the top 1000, with a "Reward in" countdown and each rank's gems.

### Changed

- Stopper and Mine progress and leaderboards now count differently — the Stopper counts enemies bound and the Mine counts enemy step-ons (previously throws and placements). Existing counts are kept.

### Balance

- ▼ Medkit — if an enemy hits you while you're wrapping a bandage (careful heal), it's torn off and the charge is lost.

## [0.218.0] — 2026-12-12

### Added

- Weapon leaderboards — a new "Weapons" tab on the leaderboard. Pick a weapon to see the top 500 by kills with it (or by uses for throwables, placeables and usables).
- If you're in the top 500 for a weapon, its kill or use count glows rainbow in the Weapon Progress window, along with your rank.

## [0.217.0] — 2026-12-06

### Added

- Club tags — when a club leader sets a 2–5 character tag (on creation or in club settings), every member's name shows as "TAG/ name" (e.g. WAK/ name) everywhere: your name in the menu, profile, match intro card, scoreboard, leaderboard, friends, party, match history, spectating and the club screen. It goes away when you leave. Your login ID doesn't change. Tags must be unique and can't look like staff.

## [0.216.0] — 2026-12-06

### Added

- Change name — rename yourself (your login ID) in Settings → Account. Enter your password again and click twice to confirm; you can change it once every 30 days. Friends, club, match history and items come with you, and the old name stays reserved for 30 days. You can't rename during a match, matchmaking or a party with friends.
- Change password — in Settings → Account, enter your current password and pick a new one. Other devices and browsers are logged out. Forgot your password? An admin can give you a temporary one.
- Report result notices — a card appears at the top right of the start menu when a report lowers your Trust, when a wrong report gives it back, and when an admin handles a report you made. Who reported you is never shown.

## [0.215.3] — 2026-12-06

### Fixed

- Admin balance patches differed when running two servers — one server can now follow another server's balance (`DUELS_BALANCE_SOURCE`). It pulls the source's patch history every 5 seconds so weapon values and patch notes match, and patches are made only on the source server.

## [0.215.2] — 2026-12-06

### Changed

- New sound for a player going down — instead of an electronic tone, you now hear a short groan (one of three), the knees hitting the floor, a heavy thud as the body drops, gear rattling and the dropped gun bouncing on the floor. It varies a little every time and sounds muffled when it happens far away.

## [0.215.1] — 2026-12-06

### Balance

- ▲ GRENADE — can be thrown much farther (fall gravity 0.5 → 0.2, 2.5× the distance for the same throw). It also never explodes before touching the ground (the floor or the top of cover): if its timer runs out in the air, it explodes the moment it lands, and hitting an enemy directly no longer sets it off — it bounces off their body and drops (no more direct-hit damage).

## [0.215.0] — 2026-12-06

### Added

- Knife backstab sound and motion — landing a backstab now plays a motion and sound unique to each knife. The default knife drives in, twists and rips out; the KARAMBIT hooks and pulls, then spins twice on its ring; the NEON KNIFE overloads in a flicker and flicks out; the VOID KNIFE drains the void into its blade; the BALISONG flips open like a butterfly as it pulls out and locks; the CRYSTAL KNIFE bursts into shards that snap back together; and the MOONLIGHT KNIFE draws a crescent and raises its blade.

## [0.214.0] — 2026-12-06

### Added

- Song maker — admins can now compose the start menu background music themselves under Admin page › "Songs". Place notes on the keyboard grid for the melody and bass (drag to lengthen them), pick a chord for each bar, and switch on cells for the drums. Choose sounds (5 melody, 4 bass, 4 chord and 3 drum sounds), key, scale, tempo, swing, reverb and delay, and preview the song while you build it. Saved songs (up to 30) can be picked as the menu background music, where their 1–16 bar loop repeats seamlessly.

### Changed

- The admin page's "Menu background music" card moved from the Operations screen to the new "Songs" screen, and songs you made are listed there too.

## [0.213.0] — 2026-12-06

### Added

- Scheduled server maintenance — when an admin sets a start time and duration, the top of the start menu shows "Server maintenance scheduled — when, about how long" from then on. From 10 minutes before the start, new matches can't begin (matches in progress can finish); at the start time the maintenance screen appears, and it lifts on its own when the time is up.

### Changed

- Being reported now lowers your Trust by 3. Within one match it only drops once no matter how many people report you, and it comes back if an admin dismisses the report. As before, finishing matches earns it back.

## [0.212.0] — 2026-12-06

### Added

- Maintenance notice — before a server update, the top of the screen shows "Server maintenance soon" with a countdown. New matches can't start in the meantime, but matches in progress can finish (updates used to cut them off instantly). Admins start and cancel it under Admin page › Operations › "Maintenance notice", and the deploy script (`4. 배포/deploy.sh`) waits for all matches to end before updating.
- Player reports — the results screen of ranked and Normal matches against people now has a "Report" button. Pick someone from the match, choose a reason (cheating, abuse, offensive name, trolling, other) and add a note; reports collect in Admin page › Accounts › "Reports". One report per person per match, up to 20 a day, and nothing is punished automatically.

### Fixed

- When a round ended on time, the two screens could disagree on who won — each player now shares their HP at the moment their timer ran out, and everyone decides with the same numbers. During that brief wait (usually under a second) you can't shoot, and damage taken afterwards doesn't count.

## [0.211.1] — 2026-12-06

### Changed

- Performance (older devices) — small body parts and held guns on player models no longer cast shadows, flat transparent effects are drawn in one pass, and the per-frame HUD only rewrites values that actually changed.

### Fixed

- When a match was found, the slower computer started its countdown later, letting the faster player move and shoot first — the countdown now makes up the time spent building the map, so both sides start together.
- If the server restarted or the internet dropped, you stayed on "searching" forever in the queue, or alone in front of a frozen opponent for up to 10 minutes in a match — you now return to the lobby with "Lost connection to the match server — back to the lobby" (no Trust penalty).
- Typing in the login ID/password, map name or poll question changed the ranked team size (T), map (M) or bot difficulty (N), and pressing M on the results or ban screen restarted the match so the next Esc counted as leaving mid-match (Trust penalty) — these shortcuts now only work in the start menu.
- After switching languages in Settings, the "님" next to your name and the lobby's Enter hint stayed in the previous language; admins also saw the "find a Normal match" hint after logging in.
- Older English patch-note entries now use the in-game English weapon and rank names instead of Korean ones.
- A modified client could send damage to itself or its own teammates — the server now only relays hits aimed at the enemy team.
- Server — requests containing NaN or Infinity (e.g. number fields in a profile save) dropped without a response, and so did poll creation when the question wasn't text.

## [0.211.0] — 2026-12-05

### Added

- Production server setup (`4. 배포/`) — a single Docker Compose stack brings up HTTPS (automatic domain certificates), the game server and automatic account-database backups. Account data is stored separately from the code, so updates never touch it.

### Fixed

- On a fresh server, anyone who signed up first with the admin username became an admin — the admin username can no longer be registered; the server creates that account from a configured password.

## [0.210.0] — 2026-12-05

### Added

- Settings › General › Graphics — choose the render resolution (100 · 75 · 50%) and turn shadows on or off. Lower them if the game stutters on a laptop or a low-end PC. Changes apply instantly, and the defaults match the previous look (100% · on).

### Changed

- Performance — the first-person weapon view no longer recalculates 100-plus hidden weapon and skin models (about 13,000 parts) every frame, and hidden explosion and kill effect particles are skipped too (about 22ms → 4ms per frame in the Shooting Range). While you're on the start menu, the 3D world hidden behind it is no longer drawn, so the game barely uses your computer there.
- Loading and server — game files are now sent compressed, cutting the first download from about 7.9MB to 2.9MB, and later visits only fetch files that changed (about 31KB). The online-player count now rides along with the server status check, and status and profile checks pause while the tab is hidden (they run again as soon as you come back).

## [0.209.0] — 2026-12-05

### Added

- Skin wishlist — tap ♥ on a skin card in the Store (or "Wishlist" in the preview) to wishlist it. When a wishlisted skin shows up in the Daily Shop, a banner tells you on the start menu and the Store button gets a ♥ badge until you open the Store. Wishlisted slots in the Daily Shop get a "Wishlisted" tag, and the "Wishlist" button above the skin list shows only your wishlisted skins. Only skins that can appear in the Daily Shop can be wishlisted (not ULTIMATE or moonlight skins), and a skin leaves your wishlist once you own it. Odds are unchanged.

## [0.208.0] — 2026-12-01

### Added

- Crosshair customization — Settings has a new "Crosshair" tab. Pick the shape (cross, T, dot, circle, chevron), color (six presets or any custom color), length, thickness, center gap, outline and opacity, plus a center dot and hide-while-aiming. The bright, dark and 4× previews and the crosshair in the middle of the screen update instantly. The default looks almost exactly like the old "+".
- Achievements and titles — 20 achievements (75 tiers) for eliminations, headshots, victories, win streaks, rank, level, collecting and more. Each tier you clear adds achievement points and pops a notification at the top of the screen (tiers cleared during a match show up after it ends). Some tiers unlock one of 32 titles; the title you pick shows next to your name on the start menu and profile, and on the match-found card and match details (V), so other players see it too. Open it from the new "Achievements" button on the start menu or the achievements section of your profile. Your existing eliminations, level, rank and collection count right away; new stats such as victories and headshots start counting now.

### Fixed

- The crosshair no longer sits on top of your gun's sight while aiming (X) — it now hides while you aim (you can turn this off in Settings → Crosshair).

## [0.207.0] — 2026-12-01

### Added

- Daily Shop — the new "Daily Shop" row at the top of the Store offers 4 fresh skins every day at midnight KST, bought with gems (RARE 50 · SUPER RARE 75 · HEROIC 100 · DIVINE 150 · LEGENDARY 200). Each slot rolls its rarity at RARE 50% · SUPER RARE 36% · HEROIC 10% · DIVINE 3% · LEGENDARY 1%, and skins you already own, ULTIMATE skins and moonlight skins never appear. You can reroll up to 3 times a day for 25 gems, and a skin you buy is equipped right away. The price button needs a second click so you never buy by accident.

## [0.206.0] — 2026-11-30

### Added

- Weapon inspect — press G (rebindable in Settings) to raise the weapon in your hand and turn it over. Guns show off both sides, the KNIFE and SCYTHE get tossed and spun before you catch them, and the FIST checks its knuckles. Ultimate skins have their own inspect that floats the weapon out in front for a slow full turn and replays the draw effect and sound. Works in the lobby, in matches and in the Shooting Range, and firing, aiming or reloading stops it instantly.

## [0.205.3] — 2026-11-30

### Fixed

- On the start menu (new layout), the PLAY panel no longer spills under the icon menu when it has extra rows (such as the admin map and bot difficulty rows) — the match cards shrink first (their art shrinks to fit), and the panel scrolls if it still runs out of room.

### Changed

- The Shooting Range has a much flashier new look — a starry night sky with a moon, seven glass-walled shooting booths behind the firing line (counters, lane monitors, booth lights, running LED strips and booth numbers), chevron lights flowing down every lane, LED billboards and light pillars along the walls, distance boards on the gantries, a giant LED screen on the backstop, spinning rings and light columns under the dummies, an armory behind the booths with eight weapons turning on lit pedestals, and drifting motes of light.

## [0.205.2] — 2026-11-30

### Changed

- The Shooting Range is much bigger — 128 m wide and 320 m long (about 290 m from the firing line to the far end), with 60 m walls and a 120 m ceiling so you can try SPRING and rocket jumps up high. Standing dummies now include 150 m and 200 m (seven in all, fanned out so you can see every one from the firing line), and a fast walker at 70 m joins the moving dummies (three in all).

## [0.205.1] — 2026-11-30

### Fixed

- In the Shooting Range, the FIST, KNIFE, SCYTHE, SPRING and WARHORN could be used over and over with no cooldown (the scythe dash too), and the STOPPER would not throw — the ammo refill was wiping these ammo-less weapons' cooldowns and the lasso wind-up every frame.
- In the Shooting Range, the MEDIKIT's careful heal no longer cancels the moment you start wrapping the bandage.

## [0.205.0] — 2026-11-29

### Added

- Shooting Range — open it from the new "Shooting Range" card in the PLAY panel and fire every released weapon (including ones you haven't bought) at practice dummies. Dummies stand at 10, 25, 50, 75 and 100 m and walk side to side at 18 m and 40 m, show their health overhead and get back up after going down. Press B to open the weapon picker or press 1, 2 or 3 again to cycle to the next weapon; your equipped skins show as usual, kill effects included. The stats panel in the top left shows accuracy, headshots, DPS and time to kill (with your best), and ammo refills as soon as you run out. Nothing you do in the range counts toward kills, quests, weapon progress or any other record.

## [0.204.1] — 2026-11-29

### Changed

- The home screen (new start menu layout) is more polished — the icon menu now sits in two even rows of seven with the bottom row (PATCH NOTE to TRUST) as slimmer buttons, your currencies line up at the right end of the level bar, and the panels share one glass style. The match cards have bigger titles with their art on a glowing disc, and the account buttons are grouped into a single pill. Panels rise in one after another when the menu opens, and on short laptop screens everything steps down a size so the icon menu no longer covers the match panel.

## [0.204.0] — 2026-11-29

### Added

- Weapon Progress — see each weapon's progress from the new "Weapon Progress" button on the start menu. Guns and melee weapons level up with kills; the GRENADE, STOPPER, LANDMINE, MEDIKIT, WARHORN and SPRING level up with uses. 5 · 20 · 50 · 100 · 250 give 0.1 · 0.5 · 1 · 2.5 · 5 shards, 500 gives a rare skin for that weapon, 1,000 · 2,500 · 5,000 give 10 · 25 · 50 shards, 10,000 gives a super rare skin plus 50 shards, and every 500 after that gives 5 shards (shards instead if you already own every skin). The button shows how many rewards are waiting.

### Changed

- Early Access now has 15 stages with much better odds and shards — the chance to reach each stage is 100 · 90 · 75 · 60 · 50 · 40 · 30 · 25 · 15 · 10 · 5 · 2.5 · 1 · 0.5 · 0.25%, and the daily shards are 1 · 2 · 5 · 7.5 · 10 · 15 · 25 · 40 · 60 · 85 · 120 · 150 · 175 · 200 · 250. From stage 10, each day's shards are paid out a little every 10 minutes. The new stage 14 (Abyssal Sapphire) and stage 15 (Celestial Diamond) have their own cards, effects and sounds.
- Exchanging shards for a draw now takes 50 shards instead of 20.

### Fixed

- The Wardrobe and Map Maker buttons on the start menu showed only their labels without the card background the other buttons have.

## [0.203.4] — 2026-11-28

### Changed

- The ULTIMATE SNIPER's reload is flashier still — a golden sigil rises behind the rifle and spins for the whole reload, flaring at every key moment (its seven colored segments light up as each orb lands), and the shards of the broken cell swirl back into your palm to become the new cell. While the orbs fill the barrel, the prism leaves its cradle and circles the barrel twice trailing light before it is clamped back, four-pointed star glints flash at each key moment, and the ready burst is bigger. The new effects have their own sounds.

## [0.203.3] — 2026-11-28

### Changed

- The ULTIMATE SNIPER's reload is far flashier — the cell shatters into crystal shards and rainbow dust in your hand and a new cell is spun out of swirling light above your palm. Once it is in, seven light orbs spiral around the barrel one by one to fill their sections (each bursts into a ring of its color), a white surge races down the barrel as the cradle clamps the prism, sparks fly from the bolt, the prism fires a seven-color fan and the rifle does a full barrel roll on its way back. Every step has new sounds.

## [0.203.2] — 2026-11-28

### Changed

- The ULTIMATE SNIPER can now also come from the Moonlight Draw — an ultimate hit (0.1%) gives either the MOONLIGHT KNIFE or the ULTIMATE SNIPER with equal odds.

## [0.203.1] — 2026-11-28

### Added

- A second ultimate skin, the **ULTIMATE SNIPER** — themed on a prism splitting light into a rainbow: a pearl body with champagne gold, a rainbow beam flowing inside a glass barrel, a large glass prism held in a gold cradle at the muzzle, and a stock with a floating crystal prism. It has its own firing sound, draw animation (the cradle unfolds and the prism forms) and reload (the cell crumbles into rainbow dust in your hand, and after a new cell goes in the seven colors fill the barrel one by one), and it fires a beam that is white at the core and rainbow at the edges. Taking someone down turns the **whole map** into a show: a reticle locks on in the sky, a pillar of light strikes down, seven colored beams sweep the map, seven light pillars, a huge rainbow and a rain of glass shards follow, and a giant prism shatters at the end. It comes from the roulette's ultimate roll (0.1%) — the Moonlight Draw's ultimate is still the MOONLIGHT KNIFE.

## [0.203.0] — 2026-11-28

### Added

- You can now see how many of each ultimate item (MOONLIGHT KNIFE, Moon Goddess) exist — "N in existence" appears on the skin shop card and preview, in the wardrobe and in the ultimate row of the skin draw odds. It is the number of accounts that own the item right now, and each account counts once (duplicates don't count).

## [0.202.1] — 2026-11-28

### Changed

- The MOONLIGHT KNIFE is now far more detailed (same colors and theme) — the blade has a real cross-section (rounded spine, grooved flat, ridge line and ground edge) so light breaks differently on each face, it is wider, and the clipped tip sweeps upward. Below a wavy temper line the bevel shimmers with a rainbow film and star dust, and a rainbow glow spills past the edge. The guard is a solid crescent, the orb is an opal showing the full moon's surface, the handle is a true over-under cord wrap with platinum diamonds between the cords, and the halo is now two rings spinning in opposite directions. The third-person model other players see was updated to match.

## [0.202.0] — 2026-11-28

### Added

- The match result screen is now much wider and flashier — below the big result word it splits into two columns (score and this match's stats on the left, rewards on the right), and a new **This match** panel counts up your kills, deaths, K/D, accuracy, headshot kills and damage dealt. Victory bursts with golden rays, rings and confetti, defeat cracks in red and shakes the panel, and a draw spreads silver rings. Light in the result color runs around the panel border, and leveling up sets off one more burst from the level badge.

## [0.201.1] — 2026-11-28

### Changed

- The leaderboard now loads much faster — the server builds the rankings once, shares them and only looks up your own rank (the more accounts, the bigger the difference). Opening the leaderboard no longer slows the server down for everyone else as the player count grows.

## [0.201.0] — 2026-11-28

### Added

- The developer cheats now include **speed** — set anywhere from 1x to 20x on the admin page.

### Changed

- The developer cheat noclip now passes through every wall — the map's outer walls, invisible walls and the invisible ceiling too, so you can leave the map.

## [0.200.2] — 2026-11-28

### Changed

- The developer cheat aim now hits the nearest enemy no matter where you shoot from or which way you face — through walls and beyond range, guns land headshots, and RPG and BOMB LAUNCHER shots home in on the enemy.

## [0.200.1] — 2026-11-28

### Changed

- The developer cheat fly mode now rises and descends with the ↑ and ↓ arrow keys — the jump and slide keys work as usual while flying.

## [0.200.0] — 2026-11-27

### Added

- **The admin page now has "Developer cheats"** — only the admin account can turn on fly (jump key to rise, slide key to descend), aim (auto-aims at the head of the enemy in front) and noclip (walk through walls), and the anticheat ignores the account while they are on.

## [0.199.3] — 2026-11-27

### Fixed

- Fixed the kill leaderboard filling only "All" while 24 hours, 3 days, 7 days, 1 month and 1 year stayed empty — the periods now count the same kills as "All" (practice and bot matches included). Kills from earlier match records were carried over too.

## [0.199.2] — 2026-11-27

### Fixed

- Fixed BOMB LAUNCHER shots going into or straight through walls — they now bounce off the moment they touch a wall and explode when they land on top of cover, and they no longer score direct hits on players behind a wall. Grenades use the same check.

## [0.199.1] — 2026-11-27

### Changed

- **First-person hands have been rebuilt as real human hands** — a single smooth skin with three-jointed fingers, fingernails, knuckles, back-of-hand tendons, the thumb muscle and the wrist bone.
  - Guns are gripped like a real hand wraps a grip (the trigger hand's index finger is less curled), fists are real fists, and grenades are held wrapped in the fingers.
  - Sleeves now have folds and a turned-back cuff.

## [0.199.0] — 2026-11-27

### Added

- **Usernames and club names can no longer contain profanity or slurs** — spacing letters out ("f u c k"), inserting or swapping in digits and symbols ("fu2ck", "bi9th", "sh1t") or stretching letters ("fuuuck") is caught too, as is Korean profanity. Existing accounts can still log in as before.

## [0.198.0] — 2026-11-27

### Added

- **The profile is now much bigger and flashier, with far more information.**
  - A large banner with turning light rays sits on top — a big avatar inside a spinning ring, a big name, title badges (Developer · pass · ranked this season · Veteran · Ace) and a large floating rank emblem.
  - Six big numbers (total kills, K/D, win rate, matches, best streak, most kills in a match) count up when you open it.
  - A match record section: a win-rate donut, wins/losses/draws, ranked record, last 10 matches and current streak.
  - Also added: K/D and average kills per match, a collection section (weapons, skins by rarity, cosmetics), leaderboard standings (level, rank, kills, best streak), trust, pass and wallet.

## [0.197.1] — 2026-11-27

### Changed

- **Early access upgrades now have a far more spectacular presentation at every stage** — the higher the stage you aim for, the longer the build-up, and the higher you climb, the bigger the burst.
  - When you upgrade, the crystal trembles and draws in light before the result appears. From stage 6 the surroundings darken, from stage 8 lightning strikes the crystal, and from stage 11 the edges of the screen boil with light.
  - On success, the crystal glows in the new stage's color in time with the success sound, then bursts. From stage 8 each stage has its own theme — rainbow prism, rose gold, pearl aurora, emerald and gold, amethyst galaxy and solar crown — followed by a showcase with a large crystal in the middle of the screen.
  - When a slot breaks, it cracks and crystal shards pour out, bigger the higher the stage. When a protection ticket saves it, a blue shield pops up.
  - Click again during the presentation to skip it.
- **The early access stage 9–13 success sounds have been rebuilt from completely different instruments** — stage 9 pipe organ, stage 10 music box and wind chimes, stage 11 trumpet fanfare and marching drums, stage 12 synthesizer, stage 13 gong, taiko drums and choir.

### Fixed

- Fixed the stage 13 sound always playing on top of the stage 9–12 success sounds in early access (the reason those five stages sounded alike).
- Fixed some sound effects (early access, roulette, rank and more) making a tiny click as they started.

## [0.197.0] — 2026-11-27

### Added

- **The admin page now has "Pick skin draw results"** — like the roulette, only the checked rarities (RARE to ULTIMATE) will come out. It applies only to the admin account's draws; everyone else's odds are unchanged.

## [0.196.2] — 2026-11-27

### Changed

- **The skin draw presentation is now far more spectacular** — the better the rarity, the longer the build-up and the bigger the burst.
  - When you draw, the stage darkens and light is pulled into a magic circle in the middle. If a Heroic or better is hiding inside, it shifts to that rarity's color partway through, and from Legendary up lightning strikes and the screen shakes.
  - Heroic-or-better cards pause before flipping, trembling as they gather light, then spin one and a half turns after a drumroll.
  - Each rarity bursts differently: Divine with golden light rays and confetti, Legendary with red light rays, embers and screen shake, Ultimate with a white flash, rainbow rays and prism shards. Big titles like "LEGENDARY!!" pop up too.
  - When a Divine or better appears, that card comes forward to the center of the stage at the end and lingers for a moment.
  - Click the stage during the presentation to skip it.

## [0.196.1] — 2026-11-27

### Changed

- **The "DUELS (ECLIPSE)" menu track has been reworked to be far less repetitive and much richer** — it now runs about 2 minutes 20 seconds.
  - After the last drop, a new climax lifts the key up a step and sings the theme even bigger.
  - The groove now has a bassline that walks down bar by bar, the later drop takes a darker chord turn, and a piano plays the theme from the very start.
  - The arpeggio switches between five patterns every 4 bars, with tom, hi-hat and snare fills every 8 bars. A plucked answer melody, rolling piano chords and a rising build melody were added too.

## [0.196.0] — 2026-11-27

### Added

- **Kills tab on the leaderboard** — See kill rankings for the last 24 hours, 3 days, 7 days, 1 month, 1 year, or all time. The period rankings only count kills in matches against people (Ranked and Normal matches), and All time uses each profile's total kills.

## [0.195.2] — 2026-11-26

### Added

- **Two STOPPER skins — VOID STOPPER (Heroic) and DRAGON STOPPER (Legendary)** — available from the skin draw (classic skins). The STOPPER isn't officially released yet, so a skin you draw shows up in your shop and is ready to use as soon as the STOPPER launches.
  - VOID STOPPER: instead of rope, a chain of interlocking obsidian links with violet void energy flowing through it. A void sigil spins inside the noose, and the knot is a black core held in obsidian claws. A caught enemy's legs are wrapped in chain with pulsing violet shackles.
  - DRAGON STOPPER: the rope is a dragon's body with scales, golden dorsal spikes and lava veins, and the noose is a loop of that body held in the dragon's own jaws. It flies trailing flames and embers, and a caught enemy is coiled in a burning dragon. When you draw it, the dragon raises its head and breathes fire.
  - Each skin has its own throw and catch sounds, and other players see the same look.

## [0.195.1] — 2026-11-25

### Changed

- **The SPRAY now fires its 4 shots one after another in a quick "rat-a-tat" burst instead of all at once** — 4 shots 0.065s apart. The time per burst (0.85s) and the total damage of the 4 shots are unchanged, and each shot hits wherever you are aiming at that moment.
  - Each shot now has its own short crack, so you hear all four.
  - The shop's damage stat now shows the per-shot damage (8), like the BURST RIFLE.

## [0.195.0] — 2026-11-25

### Added

- **New menu track "DUELS (ECLIPSE)"** — A dark, epic 124 BPM melodic techno track, like a solar eclipse.
  - A rumble under the kick, a bassline that rolls between the kicks, and a hypnotic arpeggio circling a single note drive the groove.
  - One main theme travels from a distant piano in the intro to a low lead, then to piano and choir in the breakdown, before bursting out high in the final drop.
  - In the build the snare speeds up, the music drops out for half a beat, and the drop hits; the ending flows straight into the start so it loops seamlessly.

## [0.194.0] — 2026-11-21

### Added

- **"Developer" club rank** — the admin account now holds the **Developer** club rank, one step above Leader. It can remove anyone,
  including the Leader; when the Leader is removed, the next Leader is chosen the same way as when a Leader leaves.

## [0.193.8] — 2026-11-21

### Fixed

- **Season rewards could vanish** — if you were online when a season ended, the gem and coin rewards were overwritten by your next
  save. They now arrive within a few seconds while online, or on your next login.
- **Admin gem/coin grants and rank point changes could vanish** — changes made to an online account were overwritten by the game's
  next save. They now stick.
- **The server dropped some malformed requests without replying** — request bodies that aren't JSON objects are now rejected with an
  error message.

## [0.193.7] — 2026-11-20

### Changed

- **Login screen design** — rebuilt as a two-column window (DUELS logo, crosshair emblem and mode chips on the left, the form on
  the right) over a drifting aurora and grid background. Inputs now have icons and a focus glow, there is a **Show password** button,
  and the fields are tuned so browser-saved passwords fill in more reliably.

## [0.193.6] — 2026-11-20

### Changed

- **Better-looking faces** — the default face has been reshaped: cheekbones are now the widest point with a slimmer jaw, a small
  rounded chin, a cleaner profile, slightly larger and clearer eyes and well-defined lips. Lips, eyebrows and lash lines are drawn
  crisply, and hair now has strand clumps and a soft shine. All nine cosmetic faces benefit too.
- **Clothes that look worn** — tops and pants (cosmetics included) now have seams, stitching and a cotton-like sheen, and tops are a
  little looser with natural folds at the waist and sleeves.

## [0.193.5] — 2026-11-20

### Fixed

- **Very large levels and win streaks getting cut off** — on the leaderboard's top-3 podium, very high levels overflowed the medal
  and broke the podium and the "My rank" card. Podium levels now use the level emblem (with the full number below past 10,000),
  and huge levels, EXP and win streaks are shortened like 12.3M or 1Q on the leaderboard, profile and results screen (hover for
  the full number).

## [0.193.4] — 2026-11-20

### Changed

- **Admin win streak grant limit** — a single grant can now give up to 10^15 wins in a row (was 10,000), and win streaks are saved
  up to 9 × 10^15 (they used to be cut at 1,000,000). A huge streak bonus that raises many levels at once is now calculated instantly.

## [0.193.3] — 2026-11-20

### Changed

- **Trust screen design** — rebuilt as a gauge on the left and a status board on the right. The gauge now has zone bands
  (0–50 red, 50–70 amber, 70–100 green), a tick every 5, a knob that rises to your current value and a shield behind the number;
  locked match types show a bar for how close they are to unlocking. The rules are laid out as a 2 × 2 grid.

## [0.193.2] — 2026-11-19

### Changed

- **Pass window design** — restyled with a season banner (this month's number shown large), reward cells tinted in their track
  color (sheen, shadow and a spotlight behind the reward; light rays on every 10th level, a double frame on level 100), gem-shaped
  level nodes, metal track labels, quests with grade-colored stripes, and pass boxes with crown medals. Claimable cells now stand
  out more clearly.

## [0.193.1] — 2026-11-19

### Changed

- **Level tier ranges** — Celestial is now Lv.10,000 – 39,999, Eternal 40,000 – 99,999, and Infinity starts at 100,000.

## [0.193.0] — 2026-11-19

### Added

- **Level details window** — click the level box in the start menu (Details) to see a big emblem, how far you are from the next
  level and the next tier, all sixteen level tiers, and how to earn EXP (EXP per match score, win streak bonus and more).
- **Take levels away on the admin page** — the level grant card now has a "Take" button (never below level 1). Both grants and
  deductions reach online accounts within a few seconds.

### Changed

- **New level design** — levels now show as a hexagonal emblem. Each of the sixteen tiers, from Stone, Copper, Silver and Gold up
  to Prism, Nebula, Celestial, Eternal and Infinity, has its own colors and ornaments (rivets, gem, ribbon, star, wings, horns, sun
  rays, ice shards, crown, orbit ring, halo, ∞). Level displays and EXP bars in the start menu, profile, results screen and
  leaderboard all use the tier color, and a new emblem pops in when you level up on the results screen.

## [0.192.2] — 2026-11-18

### Changed

- **Best win streak card on the profile** — your best-ever win streak is now always shown under the stat cards (your current
  streak stays in the chip under your name).

## [0.192.1] — 2026-11-18

### Changed

- **Bot matches count toward win streaks** — winning a bot practice match extends your streak and pays the streak bonus EXP. Bot
  ranked matches raise the streak count with no EXP, like ranked (bot matches are admin-only).

## [0.192.0] — 2026-11-18

### Changed

- **Scythe swing** — the scythe (skins included) now sweeps across the screen with every hit, alternating right-to-left and
  left-to-right.

### Added

- **New map "Windswept Plains"** — the biggest map yet (340 × 480, about twice the Harbor Yard). A highland meadow at sunset with
  a standing-stone circle, a ruined stone aqueduct (walk under its arches or stand on top), windmills, watchtowers, hay bales,
  carts, boulders and oaks, with hills and mountain ranges stretching out past the walls. The grass sways in the wind and the
  windmills turn. It appears in normal matches.

## [0.191.5] — 2026-11-18

### Fixed

- **RPG hits doing no damage** — with a small blast radius, hitting the ground at an opponent's feet did zero damage. The distance
  is now measured to the closest part of their body instead of its middle (the bomb launcher works the same way).
- **RPG second rocket jump not launching you** — how far a rocket jump reaches is now separate from the blast damage radius (11 by
  default), so shooting the ground below you in mid-air launches you again even with a smaller damage radius. The admin page can
  set the "Rocket jump radius" on its own.

## [0.191.4] — 2026-11-17

### Changed

- **Higher ceiling** — the invisible ceiling on every map went from 30 to 40, so rocket jumps hit it less. The walls stay the same
  height, and invisible walls above them still keep you inside the map.

## [0.191.3] — 2026-11-17

### Fixed

- **RPG rocket jumps not launching you** — after the blast radius was made smaller, shooting your own feet stopped launching you.
  The distance is now measured to the closest part of your body (feet to head) instead of its middle, so a blast at your feet
  launches you even with a small radius.

## [0.191.2] — 2026-11-17

### Changed

- **Balance order in the patch notes** — the Balance tab now lists weapons as buffs, then nerfs, then adjustments, and each
  weapon's stats in ▲ → ▼ → − order.

## [0.191.1] — 2026-11-17

### Balance

- **Pro minimum points per win** — 15 from Pro 1, 10 from Pro 25, 5 from Pro 50 and 3 from Pro 100 up (was 5 · 3 · 2 · 1).
- **Pro max loss** — when the cap is hit you now lose between 990 and 1000 points instead of exactly 1000.

## [0.191.0] — 2026-11-17

### Added

- **Elite promotion and demotion motions** — becoming Elite from Pro (or Duel) now plays the promotion motion, and dropping from
  Elite to Pro or Duel plays the demotion motion (Elite is decided by leaderboard position, so it had no motion before).

### Balance

- **Pro max loss per match 200 → 1000 RP** — the most you can lose at once under the Pro score regulation is now 1000 points.

### Changed

- **Promotion motion — transformation** — when you rank up, your old emblem spins faster and faster, then bursts and becomes the
  new emblem in the same spin before slowly settling.
- **Demotion motion — the fall** — on a demotion (tier drop, rank drop or season reset) your old emblem wobbles and falls off the
  bottom of the screen, then the new emblem drops in from above and lands with a thud (dust, screen shake and a falling sound).

## [0.190.2] — 2026-11-16

### Changed

- **Elite in the Ranked matching range** — when Pro is in your matching range, Elite is listed too (Elite counts as Pro in
  matchmaking).

## [0.190.1] — 2026-11-16

### Changed

- **Balance patches only under the Balance tab** — they no longer appear in the version list, and the Balance tab and its patch
  cards are now purple.

## [0.190.0] — 2026-11-16

### Added

- **Admin balance patches** — the admin page's **Balance** screen shows every weapon's stats (damage, delay per shot, reload,
  magazine, range and more), and the admin can change them and apply them to the game right away after confirming twice
  ("Are you sure you want to change this?" and "Are you certain?").
- **Balance entries in the patch notes** — balance patches now appear in the patch notes list by date (before → after for each
  weapon), plus a tab that shows only balance changes.
- **Buff / nerf marks in the shop** — weapons changed in the last 7 days show a green ▲ buff, red ▼ nerf or grey − adjusted mark
  on their shop card and preview.

## [0.189.3] — 2026-11-15

### Fixed

- **STOPPER rarely catching anyone** — whether it catches is now decided **the instant you throw, like a gunshot** (before,
  opponents could simply sidestep while it was in the air), and the catch area is much wider (the loop looks bigger to
  match). The rope flies straight to whoever it caught.

## [0.189.2] — 2026-11-15

### Changed

- **STOPPER range** — the lasso now reaches up to **30** (was 15), and anyone it catches within **20** is tied up on the
  spot (was 12). It also flies out faster to cover the longer reach.

## [0.189.1] — 2026-11-15

### Changed

- **STOPPER range** — the lasso now reaches up to **15** (was 8), and anyone it catches within **12** is tied up on the spot.

### Fixed

- In the shop preview, STOPPER was hidden behind a huge cylinder — the rope coil and loop now show properly.

## [0.189.0] — 2026-11-15

### Added

- **STOPPER (slot 3, 150 gems)** — a lasso. Hold to swing the loop over your head, release to throw it while you keep hold
  of the other end (the rope reaches 8). **An opponent it catches gets their legs tied up and can't move for 1.75 seconds**
  (they can still look around and shoot; no damage). On a miss you just pull the rope back in. 8 seconds before you can throw
  again. **It isn't officially released yet, so only the admin account can use it for now.**

### Changed

- **Two FISTs** — both your right and left fists are on screen now, and they take turns punching.

## [0.188.0] — 2026-11-15

### Added

- **Win streaks** — every Ranked or normal match win extends your streak; a loss, draw or leaving ends it. **From a 2-win
  streak you earn (streak − 1) × 5 bonus EXP per match** (2 wins +5, 3 wins +10 …; the bonus comes from normal matches only).
  Your profile shows 🔥 your current streak next to your level along with your best, and the results screen lists the streak
  bonus.
- **Streak ranking and Current / Best on the leaderboard** — a new **Streak** tab, plus a **Current / Best** switch on the
  Ranked and Streak tabs (Ranked best = highest points ever, Streak best = longest streak ever).
- **Win streak grants on the admin page** — the admin can add to an account's win streak (applies within seconds if online).

## [0.187.1] — 2026-11-15

### Changed

- **The "Zenith" rank is now called "Elite".** Its requirements (5000+ RP and the top 100), numbering and emblem are unchanged.
- **Elite now shows in clubs** — ranks in the club member list, join requests and match history screens use the same rules as
  the Rank window (leaderboard placement included), so Elite and placement-based Pro / Duel 5 appear correctly. Elite rank tags
  flow in aurora colors.

## [0.187.0] — 2026-11-15

### Added

- **Blue check for the official club** — the club the admin account belongs to shows a blue check next to its name (club list,
  your club, profile and match history).

## [0.186.0] — 2026-11-15

### Added

- **Four club ranks** — Leader, Vice Leader, Officer and Member. Vice Leaders can change the rank of and remove Officers and
  Members, and Officers can accept or decline join requests. The member list is sorted by rank with a rank tag next to each
  name, and the **Manage** button on members you outrank lets you change their rank, hand over leadership or remove them. A
  leader who hands over becomes Vice Leader, and if the leader leaves, the highest-ranked member takes over.
- **Your club on your profile** — the profile screen shows your club's name, emblem and your rank, and clicking it opens the
  club window. Other players' match history screens also show their club and rank.

## [0.185.0] — 2026-11-15

### Added

- **Clubs** — use the new **Club** button next to your nickname to create or join a club. **Creating one costs 50 gems**, a club
  holds **up to 50 members**, and you can only be in one club. When creating you pick a name (2–12 characters), a description,
  an emblem (8 icons × 8 colors) and how people join (open to all / by approval). Find clubs in the list or by name search to
  join or send a request; inside your club you can see who is online, each member's rank, and open their match history by
  clicking their name. The leader can accept or decline requests, remove members, hand over leadership and change the
  settings; if the leader leaves, the longest-standing member takes over (when the last member leaves, the club is gone).

## [0.184.1] — 2026-11-14

### Changed

- **Leaderboard redesigned as a "Hall of Fame"** — now a wide two-column window. On the left, the top 3 stand on podiums of
  different heights under spotlights (a laurel wreath, crown and spinning gold ring for 1st; large rank emblems on the Ranked
  tab, hexagonal level medals on the Level tab), with your own card below showing your position, top percent, the gap to the
  player ahead and a **Jump to me** button. On the right, each row of the standings has a tier-colored stripe and a bar toward
  the next tier, and the Ranked tab draws the Zenith line under 100th place. The header shows the player count and the time
  left in the season.
- **Early Access window redesigned** — each slot now has a 13-segment ring gauge with a **crystal that grows with every stage**
  (one → three → five → seven with sparkles). Cards show the shards the next stage gives and day cells (Day 1 · Day 2) for
  locked slots, and the stage table became a **stage roadmap** with all 13 stages in one line (chance to reach, shards per day,
  where your slots are); the detailed table is folded away. A bar next to your shards shows progress to the next draw, and the
  window glows in the color of your highest slot. Odds and shard amounts are unchanged.

## [0.184.0] — 2026-11-14

### Added

- **New top rank "Zenith"** — above Pro. Players with **5000 RP or more who are also in the leaderboard top 100** become Zenith,
  sharing Pro's number (5000 RP = Zenith 15). Its emblem has pearly aurora metal, a night-sky shield (nebulae and constellations),
  an eight-pointed compass-star gem, two pairs of wings and a softly pulsing star atop the crown. It appears in the Rank window,
  3D badge, rank ladder, main-menu card, results screen, leaderboard and profile, with the rank name and bar flowing in aurora
  colors. Pro's "Next goals" now show the Zenith requirement.

### Changed

- **Pro's placement requirement widened from the top 100 to the top 500.** With 5000+ RP but outside the top 500 you show as
  Duel 5; under 5000 RP you stay Pro even inside the top 100. The rank ladder now has 11 steps, with placement requirements
  (TOP 500 · TOP 100) under the Pro and Zenith chips.

## [0.183.2] — 2026-11-14

### Fixed

- **Early Access upgrade sounds were identical from stage 8 up** — Stages 9 to 13 now each have their own sound matching the card:
  9 cathedral bells · 10 aurora · 11 royal fanfare · 12 cosmos · 13 solar crown. Breaking above stage 8 also shatters harder.

## [0.183.1] — 2026-11-11

### Changed

- **Early Access upgrades always succeed on the admin account** — so the high stages can be tested right away.

## [0.183.0] — 2026-11-11

### Added

- **Early Access stages 11 · 12 · 13** — Upgrade odds 0.25% · 0.1% · 0.05%. They get new card finishes (11 emerald and gold,
  12 amethyst galaxy, 13 solar crown) and an extra celestial layer on top of the upgrade fanfare.

### Balance

- **Higher Early Access upgrade odds** — Stage 7 3% → 5%, stage 8 1% → 2.5%, stage 9 0.5% → 1%, stage 10 0.1% → 0.5%.
- **Early Access shards per day** — From stage 1: 0.1 · 0.2 · 0.5 · 1 · 2 · 5 · 7.5 · 10 · 20 · 30 · 50 · 75 · 100.

## [0.182.0] — 2026-11-11

### Added

- **Early Access is back in a new form** — Upgrading a slot (10 gems per try, same odds as before) now earns **skin draw shards**
  instead of tickets. Once you lock it in, you receive that stage's shards every 24 hours and the slot breaks after **2 days
  (2 payouts)**. Shards per day: stage 1 0.1 · 2 0.5 · 3 1 · 4 2 · 5 5 · 6 7.5 · 7 10 · 8 25 · 9 50 · 10 100. Protection,
  extra slots and discarding work as before.

### Balance

- **Shards needed to trade for one draw: 10 → 20.**

## [0.181.2] — 2026-11-11

### Changed

- **Face outfits are rounder** — The square jawline is now a round U shape, with fuller cheeks and a shorter lower face.
- **Women's faces are prettier and cuter** — Bob-Cut Woman · Ponytail Woman · Long-Haired Beauty · Idol Star · Moon Goddess: bigger,
  sparklier eyes, under-eye fullness, lower lashes, a smaller nose, glossy lips, rosier cheeks and smoother skin.

## [0.181.1] — 2026-11-10

### Changed

- **Rank point cap 9,007,199,254,740,991 → 100 digits (10^100 − 1)** — Like gems and coins, huge numbers are now counted exactly to
  the last digit and shown in full (never as e+). Losses and wins still apply exactly at very high scores, and the admin page accepts
  up to 100 digits.

## [0.181.0] — 2026-11-10

### Added

- **Outfits — 28 faces, tops and pants** — They come from the new **Outfit Draw** zone of the draw screen (Rare 45% · Super Rare 29% ·
  Heroic 16% · Divine 6.9% · Legendary 3% · Ultimate 0.1%; 10 · 7 · 5 · 3 · 2 · 1 items). They change how your body looks to opponents,
  teammates and spectators; hitboxes and stats stay the same.
  - **Faces turn you into a different person** — face shape, makeup, beard, hairstyle and eyes: Clean-Cut Man · Bob-Cut Woman ·
    Bearded Man · Ponytail Woman · Pretty Boy · Long-Haired Beauty · Silver Gentleman · Idol Star · Moon Goddess (Ultimate — glowing
    silver hair, a crescent halo and orbiting stars). Seven new hairstyles were sculpted (side part, slicked back, fringe, bob,
    ponytail, long straight, long wavy).
  - 11 tops (Breton Tee to Dragonscale Armor) and 8 pants (Jeans to Dragonscale Greaves) — some glow and move, like the neon circuits,
    the galaxy and the lava. Wearing a top removes the plate vest; wearing pants removes the knee pads.
- **Wardrobe** — Put outfits on and take them off from the start menu. Drag to rotate your character, and hover an item to try it on
  even if you don't own it yet.
- **Teammate marker** — In 2v2 and 3v3 a team-colored diamond floats above teammates (outfit tops hide the team-colored shirt).

### Fixed

- **Very large rank points showed as "Pro 3e+31" and losses didn't subtract** — Rank points now go up to the largest integer the
  browser can count exactly (9,007,199,254,740,991). Larger old values are clamped automatically, and the admin page rejects them.
- **Losing turned rank points into NaN and showed Bronze 1** — Rank points are now always computed as a proper integer even if a
  non-number slips in, and the server keeps your previous rank points instead of rejecting the whole save (which used to stop all
  later progress from being saved).

## [0.180.2] — 2026-11-10

### Balance

- **Pro point regulation adjusted** — the most you can lose in one game rose from 100 to 200 points. The minimum gain for a win
  now depends on your Pro step: 5 points at Pro 1–4, 3 at Pro 5–9, 2 at Pro 10–19 and 1 at Pro 20 and above (previously 2 for all).

## [0.180.1] — 2026-11-10

### Balance

- **Moonlight Draw odds adjusted** — Super Rare 29.5% → 29.7%, Ultimate (MOONLIGHT KNIFE) 0.3% → 0.1%. The Classic Skin Draw is unchanged.

## [0.180.0] — 2026-11-10

### Added

- **A map preview appears when a match is found** — a "MATCH FOUND" card slides in at the top with an aerial view of the map, its
  name, the mode and both teams (the match still starts right away). In Ranked, the same map view sits behind the ban screen's header.

## [0.179.3] — 2026-11-10

### Changed

- **Ranked now starts right after the bans, without an extra click** — before, you had to click the screen once more to take
  control when the game started. The next game in a best of 3 works the same way.

## [0.179.2] — 2026-11-10

### Balance

- **Sniper headshot 175 → 200** — a headshot now takes a player down in one hit.
- **Knife backstab 160 → 200** — a backstab now takes a player down in one hit.
- **Shard exchange 1 → 10** — you now need 10 shards to trade for 1 skin draw.

### Changed

- **Clicking Ranked without meeting the requirements now opens a requirements window** — it shows level, account age, weapons
  per slot and trust at once with ✓/✕, and keeps you out.

### Fixed

- **Fixed the MOON RABBIT GRENADE losing its skin when thrown** — it now flies as the eared full-moon orb (the MOONLIGHT GRENADE
  was fixed too).

## [0.179.1] — 2026-11-10

### Changed

- **The weapon ban screen has been redesigned to look far more polished** — weapons are laid out as picture cards, and the
  selected one spins in 3D on a display stand with its stats (damage · fire rate · magazine · reload). Bans land with a BAN
  stamp, enemy bans are revealed one by one, and both teams' bans are summarized side by side. The map, game number and a
  shrinking ring timer sit at the top.

## [0.179.0] — 2026-11-09

### Added

- **Ranked now has entry requirements** — you need level 20+, an account at least 3 days old, and 3+ weapons per slot
  (including this season's free Ranked weapons; Mythic and above still need 5 · 4 · 5). The Ranked panel shows where you
  stand and tells you what is missing.
- **Ranked against the AI now has weapon bans too** — same rules as against players (best of 3 from Diamond), and the AI bans
  one weapon per slot as well. The map is picked at random from the 5 ranked maps.
- **The ban screen shows this match's map** — the map is chosen at random from the 5 ranked maps the moment the match is found.

### Changed

- **Ranked rules have changed** — Bronze, Silver, Gold, Ruby and Emerald play with bans; Diamond, Mythic, Master, Duel and Pro
  play with bans plus best of 3. Matchmaking groups now follow the rules: Bronze–Emerald and Diamond and above (the ±2 rank
  range is unchanged).

## [0.178.1] — 2026-11-09

### Changed

- **The MOON PALACE BOW has been rebuilt to look far more luxurious** — the bow itself is now a single crescent moon.
  - A starry night sky is inlaid down its moonstone body with silver filigree, and ten moon-phase gems along the back slowly turn through their phases.
  - Added a full-moon medallion, golden osmanthus flowers, a swaying silk tassel under the grip, and pearl arrows with silver crescent heads.
  - Drawing it fills the crescent from the grip to both tips; pulling the string swirls petals into the arrowhead; releasing sends a crescent of light forward.
- **The ECLIPSE LAUNCHER now has its own reload, projectile, explosion, sounds and kill effect.**
  - A black moon shell sits in the muzzle instead of a rocket, so from behind it looks like an eclipse inside the corona.
  - Reload: the moon slides away to reveal the sun, light gathers in the palm into a new black moon, and a diamond ring flashes as it is loaded.
  - The shell flies wrapped in a corona trailing silver moon dust; on impact a total eclipse holds for a moment before bursting into silver light.
  - New fire, flight, explosion and reload sounds, and its own eclipse kill emblem instead of sharing the moon rabbit with the MOON PALACE BOW.

## [0.178.0] — 2026-11-09

### Added

- **New menu track "DUELS (MIRRORBALL)"** — A 118 BPM nu-disco track made for dancing under a mirrorball.
  - An octave-bouncing bassline, offbeat open hi-hats, scratchy 16th-note funk guitar and a Rhodes piano drive the groove.
  - A robotic talkbox sings the chorus, and sweeping disco strings run up the scale into it.
  - The intro opens up from a muffled filter, the break dips underwater before bursting back, and the ending flows straight into the start so it loops seamlessly.

## [0.177.4] — 2026-11-09

### Changed

- **Skin draw packs on the Charge screen now show bonus draws** — instead of "-20%" and a struck-through price, they read "4 Skin Draws +1", "8 +2" and "16 +4".
  Prices (20,000 / 40,000 / 80,000 KRW) and the number of draws you get (5 / 10 / 20) are unchanged.

## [0.177.3] — 2026-11-09

### Changed

- **Skin draws are cheaper in bulk** — 5 or more cost 4,000 KRW each (20% off): 5 for 20,000, 10 for 40,000, 20 for 80,000 KRW;
  a single draw stays 5,000 KRW. Charge screen cards show a "-20%" tag with the original price, and "10 draws" in the draw window is now 40,000 KRW.

## [0.177.2] — 2026-11-09

### Balance

- **The MOONLIGHT KNIFE no longer drops from the Classic Skin Draw** — its 0.3% moved to Divine, raising Divine from 7.2% to 7.5%.
  The Moonlight Draw odds (including the MOONLIGHT KNIFE at 0.3%) are unchanged.

## [0.177.1] — 2026-11-09

### Fixed

- **Skin draw result cards now show the skin's picture** — flipping a card reveals the weapon skin's image over a glow in its rarity color.
  Long names no longer spill out of the card.

## [0.177.0] — 2026-11-09

### Added

- **Skin draws can now be bought on the Charge screen** — pick 1, 5, 10 or 20 from the new "Skin Draws" section below gems and coins (5,000 KRW each).
  Hovering a card shows the moonlight draw card art on the right.

## [0.176.0] — 2026-11-09

### Added

- **27 Moonlight skins** — they only come from the Moonlight section of skin draws.
  - RARE: MOONLIGHT RIFLE · BURST RIFLE · HANDGUN · GRENADE · MEDIKIT · SPRAY · PAINTBALL GUN · SPRING · LANDMINE · FLAME THROWER
  - SUPER RARE: CRESCENT SHOTGUN · POWERGUN · DOUBLE HANDGUN · WARHORN · BOMB LAUNCHER · MINIGUN · RPG
  - HEROIC: MOONBEAM SNIPER · WANING MOON SCYTHE · MOON HALO HANDGUN · MILKY WAY SPRAY · MOON RABBIT GRENADE
  - DIVINE: MOONBEAM MEDIKIT · FULL MOON MINIGUN · MOONFIRE THROWER
  - LEGENDARY: MOON PALACE BOW · ECLIPSE LAUNCHER — the moon rises when you draw them, and they have their own sounds and a moon rabbit kill effect.
  - Higher rarities add more moonlight: a crescent charm → crescent fins → a starry night-sky body with a full-moon orb → a moon that waxes and wanes, plus blue moonlight muzzle flashes.
- **The draw window now has two sections** — use the tabs at the top to switch between **Moonlight** (Moonlight skins) and **Classic skins** (the original skins). Draws, odds and shards are shared.
- The odds table in the draw window now shows each skin as a **picture card**, not just its name (skins you own are checked).

## [0.175.2] — 2026-11-09

### Changed

- **Skins can no longer be bought with gems in the shop** — the shop is now where you view and equip or unequip the skins you own. Skins you don't own appear dimmed as "Not owned" and can only be previewed. Get skins from the roulette, pass level 50 and skin draws. Skins you already bought stay yours.

## [0.175.1] — 2026-11-09

### Fixed

- **Fixed the game not loading in v0.175.0** — removing early access also removed the round-win sound, which stopped the game from loading.

## [0.175.0] — 2026-11-09

### Added

- **Skin draws are here (this draw's theme: Moonlight)** — open them with the new **DRAW** button on the start menu.
  - Rarity odds: RARE 45% · SUPER RARE 29.5% · HEROIC 15% · DIVINE 7.2% · LEGENDARY 3% · ULTIMATE 0.3%.
  - If you draw a skin you already own, you get **shards** instead: RARE 0.1 · SUPER RARE 0.5 · HEROIC 1 · DIVINE 2 · LEGENDARY 3 · ULTIMATE 5. 1 shard can be exchanged for 1 draw.
  - Where to get draws: pass level 50 (5 on Ultimate, 3 on Royal, 1 on Free), or buy them for 5,000 KRW each.
  - A single draw flips one large card, and a 10x draw flips ten cards in a row. The odds and the skins in each rarity are listed at the bottom of the window.

### Removed

- **Early access has been removed** — early access tickets (slot upgrades and protection), buying unreleased weapons with tickets, and paying to get unreleased weapons early are all gone. Unreleased weapons now unlock when they're released. The ticket rewards every 25 pass levels are gone too (gem and coin rewards are unchanged). Buying the SHOTGUN with cash still works.

## [0.174.2] — 2026-11-09

### Changed

- **The MOONLIGHT KNIFE's colours are back to the original** — the shape (curved single edge, moon phases, crescent, halo ring) stays, and the colours return to the first ULTIMATE KNIFE's obsidian, nebula, stars, rainbow edge, platinum and opal. Swing trails are rainbow again.
- **The MOONLIGHT KNIFE's kill effect is now flashier** (about 5 seconds).
  - Rainbow sparks are pulled in before the blast, and three spirals of sparks wind up around a rainbow pillar of light.
  - A rainbow aurora drifts across the night sky, the full moon gets a rainbow halo, and shooting stars streak across the sky.
  - Fireworks burst in two waves of 22 shells in five kinds: peony, ring, crossette, golden willow and double peony.
  - In the finale, 8 shells burst at once above the kill spot, the sky flashes and another shockwave spreads. The sound follows the same sequence.

## [0.174.1] — 2026-11-09

### Changed

- **The ULTIMATE KNIFE is now the MOONLIGHT KNIFE** — renamed and rebuilt from scratch with a more refined look.
  - It's a silver single-edged dagger whose tip curves up slightly like a crescent moon. Moonlight ripples over a wavy frosted band along the edge, and five moon phases, from crescent to full moon, are engraved along the spine.
  - A silver crescent guard cradles a full-moon pearl, with a single halo ring spinning in front of it. The grip is night-blue cord wrapped in silver thread, with a small floating crescent at the end.
  - The rainbow edge and nebula are gone, and the colours are down to three: silver, moonlight and night sky. Swing trails now fade from white into moonlight.
  - Kill effect: the sky darkens to night and a large full moon rises in the direction of the kill, followed by a moonbeam, a silver shockwave and silver fireworks all over the map.
  - If you already own it, it simply becomes the MOONLIGHT KNIFE.

## [0.174.0] — 2026-11-09

### Added

- **New ULTIMATE rarity and the ULTIMATE KNIFE** — a new skin rarity above LEGENDARY. It isn't sold in the shop; it only drops from the rarity roulette at **0.1%** when the roulette lands on a skin (RARE 50% → 49.9%).
  - **ULTIMATE KNIFE**: a nebula drifts and stars twinkle inside an obsidian blade with a rainbow edge. It has a platinum crescent guard, two rings spinning at the base of the blade, and a floating star gem.
  - When you draw it, the rings unfold and the blade is drawn in light from the base, ending in a starburst at the tip. Swings leave a rainbow trail.
  - It has its own swing and draw sounds, and **front stabs and backstabs have different sounds and effects.**
  - Kills set off an **effect across the whole map** — a pillar of light up to the sky, a shockwave reaching the edge of the map, an aurora across the sky, and fireworks all over the map.
  - If you already own the ULTIMATE KNIFE and land on ULTIMATE again, you get 500 gems instead.
  - The admin page's roulette result picker can now choose ULTIMATE too.

## [0.173.2] — 2026-11-09

### Balance

- **RIFLE** — delay per shot 0.095s → 0.12s
- **SNIPER** — delay per shot 2.16s → 2s
- **BOW** — reload time 0.45s → 0.28s, stage 3 body damage 60 → 75, stage 3 head damage 90 → 100
- **RPG** — delay per shot 0.48s → 0.52s
- **BOMB LAUNCHER** — delay per shot 1s → 0.78s, head damage 75 → 70
- **FLAME THROWER** — delay per flame 0.15s → 0.09s, range 14 → 18
- **MINIGUN** — delay per shot 0.1s → 0.075s
- **HANDGUN** — delay per shot 0.3s → 0.5s, body damage 9 → 10
- **POWERGUN** — reload time 0.63s → 0.7s
- **WARHORN** — duration 12s → 15s, movement speed +65 → +55
- **LANDMINE** — price 45 → 55 gems

## [0.173.1] — 2026-11-09

### Changed

- **C4 is now the LANDMINE** — place it and it explodes the moment an enemy steps on it.
  - There is no time limit. If no one steps on it, it stays until the round ends.
  - You can place **3** per round. The old 20-second cooldown is gone, and the number left shows in the ammo slot.
  - Damage: 60 → **75**
  - It arms 0.8 seconds after you place it. The warning light blinks fast until it's armed, then slowly. You can see mines the enemy has placed.
  - It now looks like a round disc mine (yellow band, pressure plate, three sensor prongs). Skins keep their names and looks.

## [0.173.0] — 2026-11-09

### Added

- **Pro now has divisions** — one division every 100 points: 3600 is Pro 1, 3700 is Pro 2, 4000 is Pro 5, and 4100 is Pro 6.
  - "Pro N" appears everywhere ranks are shown: the menu, the Ranked window, the results screen, your profile, the leaderboard, and match history.
  - The points bar fills within your current Pro division, and the Ranked window's next goal is the next Pro division.
  - The Pro division number is also your Pro regulation step. Outside the top 100, you still appear as Duel 5.

## [0.172.1] — 2026-11-08

### Changed

- **The Pass window has been redesigned** — wider and calmer, so only what matters stands out. Rewards and rules are unchanged.
  - Only the cells you can claim light up; the rest step back, so you can see at a glance what to collect.
  - A ring around the level hexagon fills with your tokens toward the next level.
  - A new **Next reward** card on the right shows what each pass gives at the next level.
  - Today's quest progress and the tokens left to level 100 appear under the title.
  - It now fits on one screen without scrolling, even on shorter laptop displays.

## [0.172.0] — 2026-11-08

### Added

- **Pro regulation** — from Pro (3600 points), the higher your points, the harder it is to climb and the easier it is to drop.
  - Every 100 points is one step: a win gives that many fewer points, and a loss takes twice that many more. For example, at 3600–3699 a win gives 1 fewer and a loss takes 2 more; at 3700–3799 it's 2 fewer and 4 more.
  - A win always gives at least 2 points, and a loss takes at most 100.
  - It appears as its own "Pro regulation" line in the rank breakdown on the results screen, and the stakes in the Ranked window include it.

## [0.171.0] — 2026-11-07

### Added

- **Ranked now has rules by tier group** — there are three groups: Bronze–Gold, Ruby–Diamond, and Mythic and above.
  - **You only meet players from your own group.** The ±2 rank range is unchanged, but Silver and Gold no longer meet Ruby.
  - **Ruby and above use weapon bans.** Before every game, both teams ban at the same time for 30 seconds — 3 weapons per team, one per slot — and banned weapons can't be used by either team that game. In teams of 2, each player must ban 1 and either player bans the last one; in teams of 3, each player bans 1. Anything not chosen in time is banned at random.
  - **Mythic and above add a best of 3 on top of bans.** The map stays the same, bans are redone every game, and the first to win 2 games wins. Rank points are applied once when the series ends.
  - **Each season gives one free Ranked weapon per slot.** You can use them in Ranked even if you don't own them.
  - **From Ruby, you need weapons to play Ranked.** Counting the free weapons, you need 3 per slot, and from Mythic 5 (4 in slot 2).
  - The Ranked window has a new "Rules for this group" card showing the rules, how many weapons you have, and this season's free weapons.

### Fixed

- **Fixed your round timer staying frozen until you clicked after an opponent was found** — if you had pressed Esc while waiting, you no longer start later than your opponent.

## [0.170.4] — 2026-11-07

### Balance

- **SCYTHE** — the dash now goes higher and farther. Dash strength 110 → 135, dash duration 0.3s → 0.36s. An angled dash climbs about 1.5× higher, and a straight-ahead dash travels about 1.5× farther. The map ceiling height is unchanged.

## [0.170.3] — 2026-11-07

### Changed

- **Ranked matches now end automatically after 20 minutes** — Normal matches and Map Maker battles still end after 10 minutes. This limit keeps drawn rounds from going on forever, and matches with rank points at stake get more time to reach a result.

### Fixed

- **Fixed being stuck on an empty screen when the host closed a Map Maker battle room** — even if you had pressed Esc while waiting, you now return to the start menu.

## [0.170.2] — 2026-11-07

### Fixed

- **Fixed being unable to log in with the admin account** — you were logged out again right after logging in while the server was still on an older version. This also fixes other accounts being logged out on refresh.

## [0.170.1] — 2026-11-07

### Fixed

- **When an opponent is found, the match now starts right away with no "click to enter" screen** — fixed an issue where, if you had pressed Esc while waiting, only your opponent's round started until you clicked, putting the score and timer out of sync.
  - Both players' rounds now start at the same moment. Browsers require a click to capture the mouse, so click the screen once and you can play immediately.

## [0.170.0] — 2026-11-07

### Added

- **An account can now be played in only one place at a time** — if the account is already being played on another device or browser, you'll see "Someone is already playing" and can't get in.
  - As soon as the other side logs out or closes the window, you can get in. The waiting screen checks again every 5 seconds and lets you in automatically.
  - If the other side lost its connection or the browser crashed, the lock is released after 90 seconds.
  - Tabs in the same browser are not blocked from each other.
  - This also fixes an issue where searching for a match with the same account in two places left one of them waiting forever.

## [0.169.3] — 2026-11-07

### Fixed

- **If both players go down at the same time, the round is now a draw** — fixed an issue where trading kills counted the round as a loss for both players.
  - Going down within 0.001 seconds of each other is a draw; otherwise whoever went down first loses. Both screens now always show the same score.
  - In matches against people, the round result now appears 0.5 seconds later so this can be decided accurately.

## [0.169.2] — 2026-11-07

### Fixed

- **Pressing Enter on the results screen no longer does anything** — fixed an issue where pressing Enter twice or holding it down made your movement and shots stop reaching your opponent in the next match. To play again, click [Find Another] on the results screen ([Play Again] in bot matches).

## [0.169.1] — 2026-11-07

### Changed

- **The CRYSTAL SCYTHE has been redesigned to look far more luxurious** — hit detection and dash distance are unchanged.
  - Gold vines wind up the shaft, every band is set with gems, and the end of the shaft is now a crystal flower held in gold claws. A gold rim grips the back of the blade, and the crystal spikes sit on gold mounts.
  - Stars twinkle like a constellation inside the blade, and every so often a glint runs along the edge to the tip. A gold ring and a silver ring orbit the socket in opposite directions, and a tail crystal juts out opposite the blade.
  - Swinging now leaves a three-layered arc of light with twinkling stars.
  - **Its own dash effect and sound** — the scythe thrusts forward trailing violet afterimages, a crystal barrier shatters right in front of you with a ringing "ching" and sends shards flying, and streaks of crystal light rush past.

## [0.169.0] — 2026-11-07

### Added

- **Five new skins** — available in the skin shop.
  - **CRYSTAL SCYTHE (LEGENDARY, SCYTHE)** — a huge cracked crystal blade with crystal spikes along its back. Swinging leaves an icy arc and scatters shards, and drawing it grows the blade out of the socket. Kills show the crystal kill effect.
  - **CRYSTAL SPRING (DIVINE, SPRING)** — a coil of linked crystal shards with a crystal flower at the tip. Using it sends out a ring of light and scatters shards, and drawing it grows the crystals one by one.
  - **CYBER POWERGUN (HEROIC, POWERGUN)** — an angular revolver lined with neon. The energy cells in its drum turn one step per shot and fire a cyan beam.
  - **PIXEL DOUBLE HANDGUN (HEROIC, DOUBLE HANDGUN)** — a pair of pixel pistols in 1P red and 2P blue game-pad colours that fire with alternating "pew" sounds.
  - **RETRO MINIGUN (RARE, MINIGUN)** — an old Gatling gun of brass and wood. Firing spins the barrels and the crank together.

## [0.168.4] — 2026-11-07

### Changed

- **The Basic Map, Neon Map and Universe have been polished** — cover positions and map size are unchanged; only the look is new.
  - Basic Map: about 1,500 fans now fill the stands and do the wave. A centre-hung scoreboard, scrolling LED ribbon boards on the walls, a cable cam gliding over the arena and a blimp circling the sky have been added.
  - Neon Map: neon now reflects off the wet floor and puddles. String lights overhead, flying cars, searchlights, rising steam and holographic billboards have been added.
  - Universe: the deck plate seams glow, energy pulses run along the floor lines and a hexagon pattern ripples across the force field. A rotating space station, a cruiser, shuttles and shooting stars fill the sky.

## [0.168.3] — 2026-11-07

### Changed

- **The controls guide now lives in Settings** — the folding Controls section at the bottom of the start menu has moved to the top of **Settings → Controls**.
  - Change a key just below it and the guide updates on the spot.

## [0.168.2] — 2026-11-07

### Changed

- **The Sniper Map is now a desert fortress at sunset** — cover positions and map size are unchanged; only the look has been rebuilt.
  - The floor is sun-baked sandstone flagging, with wind-blown sand piled against the walls and behind cover.
  - The walls are mud-brick fortress walls with buttresses, battlements, wooden beams, team-coloured banners and iron lanterns.
  - Cover is now built from hundreds of stacked sandbags.
  - Outside the walls stand four watchtowers, striped mesas, dunes and a ruined arch, with eagles circling under the sunset clouds.

## [0.168.1] — 2026-11-07

### Changed

- **The roulette is now a real 3D wheel** — the odds and rewards are unchanged; only the look is completely new.
  - A wooden cabinet with gold trim, gold frets rising between the pockets, a gold turret with a spinning gem on top, and 28 bulbs around the rim.
  - The ball runs the opposite way to the wheel and drops into the pocket in front of the pointer. The winning slot always comes to the front.
  - The winning slot glows in its prize colour and the bulbs flash the same colour.
  - The roulette window has been tidied up too — Quick Spin is now a switch and the [Spin for 1 coin] button is bigger.

## [0.168.0] — 2026-11-07

### Added

- **The Rank window has been rebuilt** — the window that opens from [My Rank] on the home screen is now a wide two-column screen.
  - On the left, your emblem floats among light rays and sparks, with your rank name, tier and point bar below it.
  - On the right you see your ranked matches this season, your leaderboard position and your peak rank at a glance.
  - **Next goals** — how many points are left to your next tier and next rank, and about how many wins that takes.
  - **At stake per match** — how much you gain for a win and lose for a loss against the same tier.
  - **Matchmaking range** — which ranks you can be matched against.
  - Along the bottom, a road links all 10 ranks and fills with the colours of the ranks you have passed.
  - A **[Play Ranked]** button lets you search for a ranked match straight from this window.
  - Each time the window opens, the panels slide in one by one and the road and point bar fill up.

## [0.167.0] — 2026-11-02

### Added

- **New map "Harbor Yard"** — A large map set in a rainy container port. It appears in normal matches.
  - About twice the size of Aurora Field with over 90 obstacles: containers stacked one to three high form alleys, filled in with barriers, cargo, drums, forklifts and cable reels.
  - A gantry crane spanning the middle carries a hanging container out to a cargo ship at sea.
  - Rain falls and drops ripple across the puddles. There is no straight line of sight between the two spawns.

## [0.166.0] — 2026-11-02

### Added

- **New menu track "DUELS (PIXEL RUSH)"** — A 160 BPM chiptune built from retro console sounds.
  - Thin pulse-wave melodies, rapid arpeggios and a bouncing octave bass drive the track.
  - The second chorus lifts a whole step, then eases back to the start so it loops seamlessly.

## [0.165.2] — 2026-11-02

### Balance

- **WARHORN** — Duration: 7s → 12s

## [0.165.1] — 2026-11-02

### Changed

- **WARHORN is now a slot 2 weapon** — It equips in the secondary slot alongside the handguns, so slot 3 is free for another utility like the KNIFE or MEDIKIT. Its stats are unchanged.

## [0.165.0] — 2026-11-02

### Added

- **Legendary skin kill effects** — Finishing an enemy with a legendary-skinned weapon raises that skin's emblem where they fall.
  - Angel, demon, void, crystal, reaper, dragon and arcade themes each have their own emblem, light pillar, ground rings, sparks and sound.
  - All 12 legendary skins have one, and in matches every player present can see it.

## [0.164.19] — 2026-11-02

### Added

- **Four new skins**
  - **VOID HANDGUN (Heroic, HANDGUN)** — The void glows through a split obsidian slide, which cracks open and fires a purple beam.
  - **PIXEL GRENADE (Super Rare)** — A pineapple grenade built from pixels that bursts in a pixel explosion.
  - **RETRO RPG (Rare)** — A vintage bazooka that puffs white powder smoke when fired.
  - **PIXEL SPRAY (Heroic)** — A pixel-built scattergun that throws four square pellets with each shot.

## [0.164.18] — 2026-11-02

### Changed

- **ANGEL RPG reworked with far more detail** — It now carries much richer ornament.
  - Gold vines are carved into the ivory cover, and every gold band is lined with pearls.
  - New winged crests on the sides, a sunburst and gold rim inside the bell, and small wings behind the spearhead.
  - The halo gains rays and a counter-spinning pearl ring, with light twinkling around it.
  - A gold star hanging under the tube swings with each shot, and feathers drift down now and then while you hold it. The third-person model changes too.

## [0.164.17] — 2026-11-02

### Added

- **CRYSTAL POWERGUN (Divine)** — A revolver with a cylinder cut from a gem and a crystal-pillar barrel.
  - The crystal rounds in the cylinder and the gauge on top light up for the ammo you have left.
  - Each shot sends light racing down the barrel, flares the crystal crown at the muzzle and leaves a cold mist.
  - On draw the cylinder spins and lights its chambers one by one; on reload spent rounds shatter and new crystal rounds lock in.
  - It has its own firing and draw sounds. Performance matches the POWERGUN.

## [0.164.16] — 2026-11-02

### Balance

- **DOUBLE HANDGUN**
  - Price: 80 → 120 gems
  - Rounds per reload: 60 → 100
  - Total ammo: 180 → 200

## [0.164.15] — 2026-11-02

### Changed

- **CRYSTAL MINIGUN reworked with far more detail** — The whole gun has been rebuilt with much finer parts.
  - The body has an etched crystal lattice that heats up as you fire, plus turning gears and spinning armillary rings.
  - The back now shows an ammo gauge and glass tubes that fill with heat.
  - The barrels show their crystal facets, and a ring of light runs along them with every shot.
  - The handle, muzzle crystals, belt guide and bands around the ammo stone are all new. The third-person model changes too.

## [0.164.14] — 2026-11-02

### Balance

- **WARHORN** — Move speed: +50 → +65

## [0.164.13] — 2026-11-02

### Added

- **CRYSTAL KNIFE (Divine)** — A knife whose blade is five fractured crystal shards floating in the air.
  - Swings make the shards trail like a whip and spread apart, and thrusts shoot them forward. It cycles through a slash, a backhand and a thrust.
  - On draw, scattered shards fly in and lock together one by one. Hold it for a while and they bloom open, then close again.
  - It has its own swing and draw sounds. Performance matches the KNIFE.

## [0.164.12] — 2026-11-02

### Changed

- **Reload indicator back under the ammo count** — Moved from below the crosshair to its original spot, keeping the new design.

## [0.164.11] — 2026-11-02

### Changed

- **New reload indicator** — Text, seconds left and a progress bar now appear just below the crosshair, with a brief "Reloaded" when it's done.

## [0.164.10] — 2026-11-02

### Balance

- **RIFLE**
  - Reload: 2s → 2.1s
  - Delay per shot: 0.15s → 0.095s
- **BURST RIFLE** — Reload: 2.15s → 2s
- **SNIPER**
  - Reload: 3.1s → 4s
  - Delay per shot: 1.55s → 2.16s
- **RPG**
  - Body: 40 → 35, Head: 80 → 70
  - Reload: 1.55s → 1.3s
  - Total ammo: 12 → 14
- **BOMB LAUNCHER**
  - Reload: 2.5s → 2s
  - Delay per shot: 0.95s → 1s
- **FLAME THROWER**
  - Range: 12 → 14
  - Flame recovery delay: 3s → 2.5s
- **MINIGUN** — Head: 8 → 9
- **BOW**
  - Reload: 0.55s → 0.45s
  - Delay per shot: 0.34s → 0.35s
  - Stage 3 head: 80 → 90

### Fixed

- **SPRING's cooldown shows on screen again** — It had disappeared after the cooldown was shortened.

## [0.164.9] — 2026-11-02

### Balance

- **PAINTBALL GUN** — Fires far faster, but each shot is weaker.
  - Delay per shot: 0.75s → 0.26s
  - Body: 25 → 18, Head: 40 → 35
- **SHOTGUN**
  - Reload: 2.5s → 1.85s
  - Delay per shot: 0.78s → 0.9s
  - Total ammo: 18 → 21, Rounds per reload: 6 → 7
- **POWERGUN**
  - Total ammo: 4 → 6
  - Reload: 0.55s → 0.63s
  - Delay per shot: 0.6s → 0.655s
- **HANDGUN** — Delay per shot: 0.4s → 0.3s
- **FIST**
  - Attack delay: 0.6s → 0.5s
  - Range: 7 → 9
- **WARHORN**
  - Move speed: +35 → +50
  - Cooldown: 40s → 38s
  - Duration: 8s → 7s
- **KNIFE**
  - Move speed: +10 → +15
  - Front stab: 50 → 40, Backstab: 150 → 160
- **SPRING**
  - Cooldown: 2.4s → 1.7s
  - Graze damage: 20 → 25
  - It no longer launches you as high.

## [0.164.8] — 2026-11-02

### Balance

- **FLAME THROWER reworked** — Anything inside the flames is now hit, not just what's under the crosshair.
  - Delay per flame: 0.13s → 0.15s
  - Flame radius: 1.6 → 2, and touching the flames counts as a hit. Flames don't pass through walls, and each flame hits only the nearest enemy.

## [0.164.7] — 2026-11-02

### Changed

- **CRYSTAL BURST RIFLE has a unique reload** — The reload time is unchanged.
  - A flick of the wrist sends the empty magazine spinning away until it shatters in midair.
  - Light gathers in your palm and grows into a new magazine.
  - Seating it sends light up the body to wake the three crystals in turn, and the muzzle rings with light as the charging handle snaps forward.

## [0.164.6] — 2026-11-02

### Changed

- **CRYSTAL BOMB LAUNCHER gained far more detail** — Refined to live up to its Legendary rank.
  - A crystal rosette now fills the rear of the drum, and every round glows from within.
  - Light conduits and crystal spines run along the barrel, with large crystals set into both sides of the body.
  - A crystal pendant hangs from a silver chain and swings with every shot.

### Fixed

- **Heating up the CRYSTAL MINIGUN no longer tints the glow of other Crystal skins pink.**

## [0.164.5] — 2026-11-02

### Changed

- **DEMON SPRAY rebuilt from scratch** — The gun itself is now a living beast.
  - The barrel is a head with gaping jaws, and the lower jaw snaps open and shut with every shot.
  - Ribs wrap a horned, demon-faced body, and lava runs through the cracks in its iron.
  - The glow between the ribs shows your remaining ammo.
  - Lava drips from its mouth, and the skull and chain at its side swing as you fire.

## [0.164.4] — 2026-11-02

### Changed

- **CRYSTAL BOMB LAUNCHER is now Legendary** — Its price rises from 150 gems to 200.
  - When drawn, the barrel breaks open and the drum turns as the crystal crown grows out, then light bursts as it snaps shut.
  - Reloading shatters the empty cluster in your hand, and light gathers into a new one.
  - Three crystals orbit the muzzle.
- **VOID MEDKIT is now Divine** — Its price drops from 200 gems to 150. Its unique heal and draw animations stay.

## [0.164.3] — 2026-11-02

### Changed

- **CRYSTAL BOW redesigned** — It looked too much like AURORA BOW, so it has been rebuilt from scratch.
  - It's now a dark steel compound bow with cams at the tips, in deep amethyst.
  - Amethyst blades folded along the limbs spread like wings as you draw, then snap shut on release.

## [0.164.2] — 2026-11-01

### Added

- **Two more Crystal skins**
  - **CRYSTAL BOW (Divine)**: A bow of linked crystal segments. It heats up as you draw, a crystal ring grows around the arrowhead, and new arrows form from gathered light.
  - **CRYSTAL BOMB LAUNCHER (Divine)**: A crown of crystals rings the muzzle. Its crystal bombs burst with spikes that erupt from the ground and shatter.

## [0.164.1] — 2026-11-01

### Added

- **Two Crystal skins**
  - **CRYSTAL MINIGUN (Legendary)**: Crystals grow from a silver body. They heat up and tremble as you fire, sprout out when you draw it, and on reload the empty geode shatters before light gathers into a new one.
  - **CRYSTAL BURST RIFLE (Divine)**: A barrel cut from a hexagonal crystal, with three crystals on top that flash in turn with each burst.

## [0.164.0] — 2026-11-01

### Added

- **Map Maker** — Build your own maps from the new button on the start menu.
  - Place and stack walls, cover, crates, pillars, platforms, stairs and sandbags in 3D.
  - Choose from 6 themes and 3 sizes, and turn on Mirror to keep both teams equal automatically.
  - Place your own spawns, and use the Test button to walk your map right away.
  - Maps save to your account, and public maps can be browsed and liked by anyone.
  - Open a match room and fight friends 1v1, 2v2 or 3v3 with a room code. Custom map matches are practice and give no rewards.

## [0.163.1] — 2026-11-01

### Changed

- **DEMON PAINTBALL GUN rebuilt from scratch** — Every part was sculpted anew to live up to its Legendary rank.
  - A real skull hopper whose crown is the lid and whose jaw moves, a horned demon-faced body, a spine barrel and a beast's maw for a muzzle.
  - Lava runs through the cracks in its iron and bone, and flares with every shot.
  - A glass tube on its left side drains to show your remaining ammo.
  - Reloading pours a stream of lava from an iron crucible.
  - Lava rounds trail embers, and their splats glow red-hot before cooling into a crust.

## [0.163.0] — 2026-11-01

### Added

- **Nine new skins** — Each comes with its own sounds and effects.
  - **DEMON PAINTBALL GUN (Legendary)**: Fires boiling lava from a skull hopper, with its own draw and reload.
  - **VOID THROWER (Divine)**: Sprays purple void instead of fire.
  - **AURORA BOW (Divine)**: Aurora curtains fall as you draw, and new arrows are forged from light.
  - **ENERGY GRENADE (Heroic)**: Goes off in a blue flash and shockwave.
  - **VOID BURST RIFLE (Heroic)**: A void orb shrinks and a ring spreads with every shot.
  - **CYBER SHOTGUN (Heroic)**: The neon heats up, and your remaining ammo floats above it as a hologram.
  - **VOID SPRING (Heroic)**: A ring spreads and purple light bursts when it launches you.
  - **RETRO HANDGUN (Rare)**: An old pistol of walnut and brass.
  - **RETRO C4 (Rare)**: A time bomb of dynamite and an alarm clock that ticks as it counts down.

### Changed

- **RETRO POWERGUN is now Rare** — Its price drops from 150 gems to 40.

## [0.162.0] — 2026-11-01

### Added

- **3D coin previews for bundles and charging** — Gold coins with milled edges and an embossed star pile up to match the package size.
- **Weapon stats in the Weapon Shop** — Bars now show damage, fire rate, magazine and reload.
- **Drag to rotate previews** — Let go and it goes back to turning slowly.

### Changed

- **The Weapon Shop and Shop are redesigned like showrooms** — The list scrolls on its own on the left, while items turn in the light on a display stand on the right.
  - The stand's light follows the skin's rarity color.
  - Your gem balance sits at the top, you can buy right from the stand, and Esc closes the window.
  - The text now uses the game font.
- **Bundles are now display cards** — The weapons, gems and coins inside are shown as pictures.
  - Bundles have moved to the top of the Shop.
  - Hover a card to see each item in 3D, one at a time.
- **The charge screen matches** — Coin packages now use cards and a preview, just like gems.

## [0.161.1] — 2026-11-01

### Added

- **Two new skins** — The RPG and SPRAY each get a new skin.
  - **ANGEL RPG (Legendary)**: An ivory and gold launcher with wings and a halo. It fires a golden lance that ends in a pillar of light and a drift of feathers. Its draw, reload and sounds are all its own.
  - **CYBER SPRAY (Divine)**: Four beams fire from a square muzzle while the neon heats up and cools back down. Your remaining ammo floats above it as a hologram.

### Changed

- **The BALISONG is rebuilt from scratch** — Like a real butterfly knife, its two handles and blade now move separately.
  - It now has black-gold titanium handles, mother-of-pearl and sapphires, and a Damascus blade with a mirror edge. Light flows across the metal.
  - On draw, it flips open from closed, spins, tosses into the air, rolls across your fingers and locks. Attacking cancels it right away.
  - Attacks now rotate between four moves: slash, backhand, thrust and reverse-grip stab.
  - Left idle, it plays tricks such as handle flicks, tosses, rollovers and propeller spins.

## [0.161.0] — 2026-11-01

### Added

- **Mouse sensitivity and volume settings** — Your choices are saved in this browser.
  - Set mouse sensitivity from 0.20 to 3.00. The default of 1.00 matches the sensitivity so far.
  - Set music and sound effects separately. The default of 100% matches the volume so far.

### Changed

- **A new settings screen** — Tabs on the left split it into General, Audio and Controls, so everything is easier to find.
  - Choose your menu screen from a thumbnail of each design.
  - Key bindings sit in two columns, so more of them fit on screen.
  - Esc closes settings. While you are changing a key, it only cancels that input.

### Fixed

- **The key binding list stayed in the old language after a language change** — It now switches right away.

## [0.160.11] — 2026-11-01

### Added

- **Three new skins** — The BURST RIFLE, BOMB LAUNCHER and C4 each get a new skin.
  - **AURORA BURST RIFLE (Heroic)**: A white ceramic body with ribbons of aurora light. The color shifts with every shot, so a burst leaves in three colors, and ice chips spray from the muzzle.
  - **RETRO BOMB LAUNCHER (Rare)**: An old cannon made of walnut and brass. Each shot leaves a cloud of black powder smoke.
  - **CYBER C4 (Divine)**: The time left floats above it as a hologram, and the neon heats up to magenta as it nears detonation. It goes off in an electric blast of neon rings and data fragments.

## [0.160.10] — 2026-11-01

### Changed

- Regular accounts can now view weapon stats (max damage and times used) on the admin page.

## [0.160.9] — 2026-11-01

### Changed

- **The COMPUTER skin is bigger and now types.** Both hands rest on the keyboard, and healing means typing away before hitting Enter. No bandage appears.

## [0.160.8] — 2026-11-01

### Changed

- **The admin page is now a full console.** A side menu splits it into screens, server status and player counts stay visible everywhere, and Ctrl+K jumps straight to any feature.

## [0.160.7] — 2026-11-01

### Balance

- **WARHORN** — speed boost +25 → +35.
- **GRENADE** — damage 75 → 65.

## [0.160.6] — 2026-11-01

### Changed

- **The MEOW skin is now a real cat.** You heal by petting the ginger tabby in your arms.
  - It has visible fur, breathes, blinks, looks around, and swishes its tail.
  - Petting makes it nudge your hand, close its eyes, and float hearts.
  - Careful healing replaces the bandage with continuous petting while the cat purrs and kneads with its paws.
  - New meow and purr sounds.

## [0.160.5] — 2026-11-01

### Balance

- **SNIPER** — body damage 60 → 55.
- **WARHORN** — speed boost +15 → +25, duration 10s → 8s, price 45 → 50 gems.

### Fixed

- Fixed sliding raising your cheat suspicion score in online matches during normal play.

## [0.160.4] — 2026-11-01

### Added

- **New Divine skin: COMPUTER.** A MEDIKIT skin for 150 gems.
  - A retro laptop held in both hands. Careful healing installs a bandage on screen while the keys type by themselves.
  - It boots up when drawn and has its own sounds.
- **New Divine skin: MEOW.** A MEDIKIT skin for 150 gems.
  - A cat-head first aid bag that blinks and swishes its tail.
  - Using it opens the top of the head, floats hearts, and gives a meow. It purrs during careful healing.
- Healing amount and time for both skins match the MEDIKIT.

## [0.160.3] — 2026-11-01

### Added

- **New Heroic skin: ENERGY DRINK.** A WARHORN skin for 100 gems.
  - Crack open the can and take three gulps. The lightning on the can flashes until the boost ends.
  - The effect is the same as the WARHORN.
- **New Divine skin: PIXEL PAINTBALL GUN.** A PAINTBALL GUN skin for 150 gems.
  - Square paintballs fly out and leave pixel splats on walls.
  - A rainbow gauge on the body shows your remaining rounds, and it fills cell by cell as you reload.
  - Firing, impact, and draw sounds are unique. Damage and reload time match the PAINTBALL GUN.

## [0.160.2] — 2026-11-01

### Balance

- **SCYTHE** — the dash now goes higher and farther. Damage 30 → 34, dash cooldown 3s → 2.5s.

### Fixed

- Fixed the scythe dash raising your cheat suspicion score in online matches during normal play.

## [0.160.1] — 2026-11-01

### Added

- **New Legendary skin: COIN LAUNCHER.** A BOMB LAUNCHER skin for 200 gems. A coin-operated arcade machine turned into a cannon.
  - Rainbow LEDs chase along the barrel, and a small handheld screen on the left shows your remaining rounds.
  - Pixel bombs fly with a rainbow pixel trail and explode with rainbow rings and a BOOM! sign.
  - It has its own reload: insert a coin, the hatch opens, and only as many bombs as you are actually loading drop in, block by block.
  - Drawing, firing, explosion, and reload sounds are all unique. Damage and reload time match the BOMB LAUNCHER.

## [0.160.0] — 2026-11-01

### Added

- **New map: Aurora Field.** Fight at a research base on a snowfield in the polar night.
  - The aurora ripples overhead, snow falls, and the radar spins on the central comms tower.
  - Look out for the frozen lake, lit research modules, ice crystals and ice walls, pine trees, wind turbines, and layered mountains.
  - This map is for normal matches only and does not appear in ranked.
- **New menu track: DUELS (OVERDRIVE).** A drift phonk song led by an 808 cowbell riff and distorted bass.

### Changed

- **Every match now gets a random map.** Until now, matches against people always used the Basic Map.
  - Ranked picks from five maps: Basic Map, Sniper Map, Neon Map, Universe, and Sakura Shrine.
  - Normal matches pick from those five plus Aurora Field.
  - You stay on the Basic Map while searching, then move to the chosen map once a match is found. The map name appears in the start banner.

## [0.159.0] — 2026-10-31

### Added

- **Early access ticket upgrades now go up to stages 9 and 10.**
  - Stage 8 to 9 has a 0.5% chance, and stage 9 to 10 has a 0.1% chance.
  - When locked in, they pay out every hour for 4 days: 2 tickets at stage 9, 3 tickets at stage 10.

## [0.158.1] — 2026-10-31

### Changed

- **BOMB LAUNCHER bombs now explode as soon as they hit the ground.** They still bounce off walls, and explode after 1.4 seconds if they touch nothing.

## [0.158.0] — 2026-10-31

### Added

- **New weapon: BOMB LAUNCHER.** A slot 1 weapon releasing November 15, at 350 gems.
  - Before release you can buy it in the weapon shop for 70 early access tickets.
  - Round bombs fly in an arc and bounce off floors and walls, exploding on contact with an enemy or after 1.4 seconds.
  - Direct hits deal 40 to the body and 75 to the head, and blast damage falls off with distance. It holds 15 rounds and loads 5 at a time.
- **Two BOMB LAUNCHER skins.** VOID BOMB LAUNCHER (Heroic) and PIXEL LAUNCHER (Super Rare), each with its own bombs, blast and firing sound.

- **Your health now shows as a number too.** Current and max health appear above the bar. It turns yellow at 100 or below and red at 50 or below, and the bar changes color with it.

### Changed

- **New consolation prize on the skin rarity wheel.** If you own every skin of the rarity you land on, you get that rarity's skin price in gems.
- **Unreleased weapons are now bought with early access tickets right in the weapon shop.** The card shows how many you need and the time until release.
- **Redesigned the damage numbers you see when you hit someone.** They're larger and sharper, and headshots and backstabs glow from gold to red with a small tag.
- **The admin account now has unlimited early access protection.**
- **Give early access tickets from the admin page.** They arrive within seconds if the player is online, otherwise on their next login.

## [0.157.2] — 2026-10-31

### Added

- **New Legendary skin: DRAGON SNIPER.** A SNIPER skin for 200 gems.
  - It's a scale-covered dragon: the muzzle is a head that opens its jaws, with wings folded along the sides.
  - Firing breathes fire from its mouth, and the rings along its body go dark and refill before the next shot.
  - It spreads its wings and breathes fire when drawn, and inhales before roaring on reload. It has its own sounds too.

## [0.157.1] — 2026-10-31

### Fixed

- **Admin page changes reached the game late.** Pass tokens and roulette result settings now arrive as soon as you return to the game tab or open the roulette.

## [0.157.0] — 2026-10-31

### Added

- **Choose a skin at pass level 50.** Pick one of three skins you don't own yet.
  - The Free pass offers Rare skins, the Royal pass Super Rare, and the Ultimate pass Heroic.
  - If you own every skin of that rarity, you get gems worth one skin instead.
  - If the month ends before you choose, one of the options is added for you.
- **The Random Skin slot on the roulette now spins a second rarity wheel.** It decides the rarity of your skin.
  - Rare 50%, Super Rare 35%, Heroic 10%, Divine 4%, Legendary 1%.
  - Each rarity has its own win effect, and rarer ones hit harder.
  - If you own every skin of the rarity you land on, you get 100 gems instead.
- **Give pass tokens from the admin page.** They arrive within seconds if the player is online, otherwise on their next login.
- **Pick roulette results for the admin account from the admin page.** Only the checked slots and skin rarities come up, and other accounts' roulettes are not affected.

### Changed

- **The level 50 pass rewards were split between levels 25 and 75.** Level 50 now gives only the skin. Gem, coin and ticket totals for each pass stay the same.
- **The BALISONG was rebuilt and moved up to Divine.** It now costs 150 gems.
  - When you draw it, your hand comes to the middle of the screen, spins the blade twice, leaves a ring of light and clicks shut. Attacking cuts this short.
  - The blade now has a Damascus pattern and gold inlay, and the handles are titanium fading from blue to gold.

### Balance

- **RPG** — ammo 10 → 12, reload 1.7s → 1.55s, fire delay 0.43s → 0.48s.

### Fixed

- **RPG rocket jumps could carry you out of the map.** Chaining rocket jumps in the air can no longer take you over the walls or ceiling.
- **Menu music could overlap with another track.**
  - The default track no longer plays first when the page loads; only the selected track plays.
  - With the game open in several tabs, only the tab that started last makes sound.
  - Music stops while you're on another tab and comes back when you return.

## [0.156.0] — 2026-10-31

### Added

- **Ultimate Pass is here.** A new top track above Royal, for 40,000 KRW or 15 rubies. Buying it also opens the Royal track.
  - Every reward is double the Royal track's: 1,500 gems, 46 coins and 40 early access tickets up to level 100.
  - Like Royal it is bought each month, and rewards from levels you have already passed can be claimed right away.

### Changed

- **Pass gem rewards adjusted.** Up to level 100, the free track rises from 245 to 350 gems, and the Royal track falls from 975 to 750.
- **The pass screen has been redesigned.**
  - Its colors follow your tier: violet for free, gold for Royal, amethyst for Ultimate.
  - Each track has its own colored lane, big rewards stand out, and level 100 shines brightest.
  - A beam of light marks your level, and cells pop as you claim them.
  - Pass boxes now sit side by side with rewards shown as numbers, so everything fits without scrolling.

### Fixed

- Fixed the bowstring pulling away from the tips of the bow while drawing.

## [0.155.0] — 2026-10-31

### Added

- **New skin: PIXEL BOW** (BOW) — HEROIC, 100 gems. Bow and arrow are all pixels. The pitch climbs and blocks light up around the arrowhead as you draw, and square blocks burst forward with the arrow.
- **New skin: CYBER HANDGUN** (HANDGUN) — SUPER RARE, 60 gems. Neon runs along a carbon slide, flashing magenta on each shot as the gauge on the back refills.

Both perform exactly like their base weapons.

### Fixed

- Fixed the bowstring not lining up with the tips of the bow.

## [0.154.1] — 2026-10-31

### Changed

- **VOID SPRAY now has its own reload.** Breaking it open bursts out void energy, light rushes into the chamber to form a new shell, and closing it pops the orb back out. The reload time is unchanged.
- **CYBER MINIGUN has new sounds.** Shots now zap like lasers, and the spin-up is its own high-pitched electric turbine.

## [0.154.0] — 2026-10-31

### Added

- **New skin: ANGEL PISTOLS** (DOUBLE HANDGUN) — LEGENDARY, 200 gems. Ivory-and-gold pistols with trumpet muzzles and feathered wings.
  - On draw: the pistols descend from above with wings spread, then fold them with a single beat.
  - Reload: raise them skyward and a halo and pillar of light descend, new magazines form from light as the wings beat, and light bursts as the wings fold.
  - On fire: golden beams and clear chimes scatter with drifting feathers. The draw and reload sounds are all their own.
  - Hits and reload time match the DOUBLE HANDGUN.

## [0.153.1] — 2026-10-31

### Changed

- **ENERGY SNIPER now has its own reload.** The reload time is unchanged.
  - The rails split apart venting steam, and the spent cell pops out.
  - Seat a fresh cell and the coils wake one by one as lightning arcs between the rails.
  - Once full, the rails slam shut and a shockwave bursts from the muzzle.

## [0.153.0] — 2026-10-31

### Added

- **New skin: CYBER SCYTHE** (SCYTHE) — DIVINE, 150 gems. A blade of light extends from a metal frame, rippling with scanlines and glitches. Swings scatter a neon arc and shards of data.
- **New skin: VOID SPRAY** (SPRAY) — DIVINE, 150 gems. The void swirls inside a flared muzzle, and each shot unleashes beams and violet mist.
- **New skin: CYBER MINIGUN** (MINIGUN) — HEROIC, 100 gems. The barrels spin as you fire, the neon heats from cyan to magenta, and a hologram panel floats above the body.

All three perform exactly like their base weapons.

## [0.152.0] — 2026-10-31

### Added

- **New skin: ENERGY SNIPER** (SNIPER) — DIVINE, 150 gems. A white railgun matched to the ENERGY PISTOLS. Shots fire a long beam, and the coils go dark, then refill one by one before the next shot.
- **New skin: PIXEL SCYTHE** (SCYTHE) — SUPER RARE, 60 gems. Shaft and blade are all pixels, and square blocks light up along the arc of each swing.
- **New skin: RETRO SNIPER** (SNIPER) — RARE, 40 gems. A walnut-and-brass rifle of old. Shots puff powder smoke and boom into the distance.

All three perform exactly like their base weapons.

## [0.151.1] — 2026-10-31

### Changed

- **REAPER SCYTHE rebuilt from the ground up.** Its colors are now blood crimson and gold, and every part has been reworked.
  - The blade now bears forged patterns, runes, gold inlay and glowing cracks, with a sheen that runs along its edge.
  - A horned, crowned skull, spine thorns, a rear hook blade, a turning rune ring and fluttering torn cloth have been added.
  - Swings make the skull roar with a searing arc and a burst of embers, and the draw animation and sounds hit far harder.
- **VOID GRENADE rebuilt from the ground up.** It is now a black hole with a glowing rim, a photon ring and a double accretion disk.
  - Three gyroscope rings cage the core while crystal shards orbit and lightning arcs. A rune circle lies across your palm.
  - Drawing it back locks the rings into one plane, and throwing it unleashes a double shockwave and sparks. The rings keep spinning in flight.

## [0.151.0] — 2026-10-31

### Added

- **New skin: REAPER SCYTHE** (SCYTHE) — LEGENDARY, 200 gems. A skull sits atop a spine-bone shaft, and teal soul fire burns along the charred blade.
  - On draw: the skull's eyes ignite, the folded blade snaps open, and a bell tolls once.
  - On swing: afterimages of the blade trail the arc, and the soul lantern swings hard.
  - Swings and dashes carry a ghostly moan. Hits and the dash match the SCYTHE.
- **New skin: PIXEL SPRING** (SPRING) — SUPER RARE, 60 gems. A blocky coil tipped with a star that has eyes. Each bounce throws square embers with a retro jump sound. Jump power matches the SPRING.

## [0.150.0] — 2026-10-31

### Added

- **New skin: AKAT RIFLE** (RIFLE) — DIVINE, 150 gems. An AK in ginger-cat stripes. The cat on the receiver blinks at you, and you aim between its ears.
  - On each shot its ears flatten, its tail bristles, the collar bell swings, and a paw print stamps the air at the muzzle.
  - A little "mew" trails every shot, and the cat meows when you finish reloading.
- **New skin: VOID RIFLE** (RIFLE) — HEROIC, 100 gems. Light splits the obsidian body, a tiny void floats between the claws at the muzzle, and shots fire violet beams.
- **New skin: VOID SHOTGUN** (SHOTGUN) — HEROIC, 100 gems. Beams fan out from a clawed black muzzle, and the orb in the receiver shrinks with each shot, then fills back up.

All three perform exactly like their base weapons.

## [0.149.0] — 2026-10-31

### Added

- **New skin: VOID MEDIKIT** (MEDIKIT) — LEGENDARY, 200 gems. A black crystal case splits down the middle, and the tiny void inside mends your wounds.
  - On draw: the case grows out of a rift in the void, and the crosses light up as its doors slam shut.
  - Quick heal: the orb swells, pulls in the crystal shards, then bursts into violet light.
  - Careful heal: the orb circles your arm, winding threads of the void around it.
  - The draw and healing sounds are all its own. Healing amounts and times match the MEDIKIT.
- **New skin: PIXEL RPG** (RPG) — SUPER RARE, 60 gems. A blocky rocket trails embers that cool in steps and bursts in a pixel explosion, and you aim through a square frame. Radius and damage match the RPG.

### Fixed

- Fixed the bandaging animation resuming if you switched weapons mid-bandage and drew the MEDIKIT again.

## [0.148.0] — 2026-10-31

### Added

- **New skin: VOID GRENADE** (GRENADE) — DIVINE, 150 gems. Draw back the tiny black hole floating over your palm and thrust it forward with a dedicated throw. It leaves a violet trail, then drinks in the light and bursts.

### Fixed

- Fixed the throwing animation not playing when throwing a GRENADE or WATER BALLOON.

## [0.147.0] — 2026-10-31

### Added

- **2 new skins** — HEROIC, 100 gems each.
  - **PIXEL C4** (C4) — a pixel bundle of red explosives with a digital timer. It bursts into flying square pixels, with retro console beeps and blast.
  - **PIXEL HANDGUN** (HANDGUN) — a pixel-art pistol with a blocky compensator, a long pink magazine and a square-wave shot.

## [0.146.0] — 2026-10-31

### Added

- **Shop sorting** — view skins grouped by rarity or by weapon. Your choice is remembered.

## [0.145.0] — 2026-10-31

### Added

- **Skin rarity** — skins now have tiers, and each tier has its own price. Shop cards show the tier and its color.
  - **RARE** 40 gems · **SUPER RARE** 60 · **HEROIC** 100 · **DIVINE** 150 · **LEGENDARY** 200.
- **Legendary skin draw animations** — each one gets a short entrance with its own sound: wings unfold, hellfire flares, the void wakes, the maw snaps shut.
- **Legendary skin reloads** — new animations and sounds.
  - **ANGEL BOW** — a pillar of light forges the arrow as the wings beat, with a choir and bells.
  - **DEMON BOW** — hellfire surges around the bow as the arrow is forged, with a roar.
  - **VOID LAUNCHER** — the claws open to drink in the void, then snap shut around the new core with a burst.
  - **DEMON SPRAY** — the maw opens spewing hellfire, then bites down on a burning shell with a blast of flame.

### Fixed

- Fixed the skin preview disappearing when scrolling down the shop.

## [0.144.0] — 2026-10-31

### Added

- **ENERGY PISTOLS charging reload** — reloading is now a charge. The two muzzles turn to face each other, electricity arcs between them, a ball of light grows, and the rear gauge fills one bar at a time. When it's full, it flashes and the cells and slides snap shut.
- **VOID HANDGUNS rift reload** — the orbs die out and a black rift tears open in front of you. Your guns are dragged toward it as it refills the orbs, then it snaps shut with a burst.

### Balance

- **DOUBLE HANDGUN** — total ammo 120 → 180.

## [0.143.2] — 2026-10-31

### Balance

- **BOW** — price 10 gems → 15 gems.
- **WARHORN** — price 40 gems → 45 gems.

## [0.143.1] — 2026-10-31

### Balance

- **DOUBLE HANDGUN** — fires much faster, with weaker shots.
  - Fire delay 0.14s → 0.075s, reload 2s → 1.85s.
  - Total ammo 100 → 120, reload amount 50 → 60.
  - Body damage 6 → 3, head damage 10 → 5.
  - Price 40 gems → 80 gems.

## [0.143.0] — 2026-10-31

### Added

- **2 new skins** — 100 gems each.
  - **VOID BLAST** (C4) — a black orb caged between obsidian plates. The orb swells just before it detonates, drinks in the light, then bursts in violet.
  - **VOID HANDGUNS** (DOUBLE HANDGUN) — dual pistols with a black orb floating between two claws. They fire violet bolts.
- **You can see enemy C4** — C4 placed by opponents now appears on your screen, with its warning light and beeps.

## [0.142.1] — 2026-10-31

### Balance

- **RPG** — reload 1.9s → 1.7s, fire delay 0.45s → 0.43s.
- **RPG rocket jumps fly farther** — about 25% more distance, and blasts a little away from your body still throw you far.
- **FLAME THROWER** — damage 9 → 11.
- **PAINTBALL GUN** — body damage 20 → 25.
- **SNIPER** — reload 3.25s → 3.1s.
- **MINIGUN** — reload 3.98s → 4.15s.

## [0.142.0] — 2026-10-31

### Added

- **10 new skins** — 100 gems each. All of them are visible to opponents.
  - **VOID SCYTHE** (SCYTHE) — an obsidian shaft wrapped in glowing veins, with a blazing edge. Swings trace a violet arc.
  - **VOID KNIFE** (KNIFE) — a blackened blade cracked with violet light, leaking void.
  - **BALISONG** (KNIFE) — a butterfly knife with heat-tinted titanium handles. The blade flips at your wrist on draw and swing.
  - **RETRO BURST RIFLE** (BURST RIFLE) — a 1920s submachine gun with walnut furniture and a drum magazine. Aims with iron sights.
  - **VOID SNIPER** (SNIPER) — three claws hold a black orb at the muzzle, and a long violet beam fires from it.
  - **DEMON BOW** (BOW) — bat wings, horns and a skull. The arrowhead burns hotter as you draw.
  - **PIXEL FLAME THROWER** (FLAME THROWER) — a stack of pixels that fires square pixel flames.
  - **DEMON SPRAY** (SPRAY) — embers pour from a toothed maw.
  - **CANDY SPRING · JUMP BOOSTER** (SPRING) — burst candy dust or thruster sparks under your feet.

### Changed

- **KARAMBIT rebuilt** — a brushed gold blade with a mirror-ground edge and a black handle with gold liners. It spins around the finger ring when drawn.
- **New ANGEL BOW sounds** — a harp sweep while drawing, and a choir chord with rising bells on release.
- Knives are now held more naturally in third person, with the blade angled up and forward.

### Fixed

- Fixed the KARAMBIT blade appearing white in third person.

## [0.141.1] — 2026-10-31

### Changed

- **Patch notes polished** — the full history now reads cleanly for players.

## [0.141.0] — 2026-10-31

### Added

- **3 new skins** — 100 gems each.
  - **RETRO POWERGUN** (POWERGUN) — a frontier revolver with gold-inlaid nickel and ivory grips. The hammer falls and the cylinder turns on every shot, with a puff of white powder smoke at the muzzle.
  - **CANNON LAUNCHER** (POWERGUN) — a small naval cannon on a wooden carriage. Iron cannonballs fly out and burst where they land, and you reload by pushing a new one down the muzzle.
  - **VOID LAUNCHER** (RPG) — fires a tiny black hole instead of a rocket. It swells as it drinks in the light, then bursts in violet.
- **You can see enemy rockets** — RPG rockets and VOID LAUNCHER shots fired by opponents now fly across your screen, and you can hear them coming from their direction.

## [0.140.0] — 2026-10-31

### Added

- **7 new skins** — 100 gems each.
  - **SPEAKERPHONE · HORN** (WARHORN), **PIXEL SNIPER** (SNIPER), **CANDY LAUNCHER** (PAINTBALL GUN), **NEON KNIFE** (KNIFE), **SLIME MACHINE** (MINIGUN), **BUBBLE CANNON** (SHOTGUN)
- **Opponents see your skins** — all 15 skins now have third-person models, and effects like water jets, smoke and bubbles appear on opponents' screens with their sounds.
- **Enemy grenades and gunfire** — grenades and water balloons thrown by opponents fly across your screen, and you can hear their shots.
- **3D gems on the charge screen** — every package card shows a gem, and a large gem turns in iridescent color on the right. Bigger packages show bigger piles.

### Fixed

- Fixed opponents always appearing with a rifle, whatever they were holding.
- Fixed detailed stats not being delivered when a round ended in a match.
- Fixed the hand showing in the grenade shop preview, and resized the shop card pictures.

## [0.139.0] — 2026-10-31

### Added

- **6 new skins** — 100 gems each. Each one changes the effects and sounds along with the look.
  - **DUAL WATER GUNS · ENERGY PISTOLS** (DOUBLE HANDGUN), **SMOKE LAUNCHER** (FLAME THROWER), **WATER BALLOON** (GRENADE), **CALCULATOR** (MEDIKIT), **ANGEL BOW** (BOW)
- **Choosing a skin** — when a weapon has several skins, you can pick which one to equip.

### Fixed

- Fixed weapon pictures on shop cards sitting off-center or being cut off. The FLAME THROWER now shows just the gun, without the hose.

## [0.138.0] — 2026-10-31

### Added

- RPG rocket jumps now also carry you sideways — away from the blast, or toward the direction you hold (or face, if none) when it lands at your feet.

### Changed

- Rebuilt the RPG model with an RPG-7 silhouette — walnut heat shield, smooth blast cone, and a pointed olive warhead. First-person, third-person, and the flying rocket now match.
- Moved the RPG sight up and to the left and its mount forward for a clearer view when aiming.

### Balance

- RPG rocket jump height raised from about 11 to about 19. The launch applied to opponents is unchanged.

### Fixed

- The server briefly raises its speed limit after a blast so fast rocket jumps are not flagged as speeding.

## [0.137.0] — 2026-10-31

### Added

- **The top scoreboard is now split into Blue Team and Red Team**. Blue is on the left, the time remaining in the middle and Red on the right, with a "You" tag on your team.
- **Match details (V)**: press V during a match to see each player's kills, assists, deaths and total damage dealt for both teams. Hold to view while pressed, or tap to keep it open until you press again. The table updates at the end of every round, and the key can be changed in Settings.
- **Round win celebration**: winning a round now shows light rays, big gold lettering, sparks and a fanfare. It is skipped on the round that ends the match, since the results screen appears straight away.

### Changed

- Character outfits now follow the actual team colour. Enemies used to always be red and teammates always blue.
- To count assists, death reports now also include the players who hit you that round.

## [0.136.0] — 2026-10-26

### Added

- Early access now has **protections**. A failed upgrade won't break the slot; it keeps its stage.
  - You get 1 free every day and can buy more for 50 gems, up to 3 times a day. You can hold at most 3, and can't buy more while holding 3.
  - With the "Use on upgrades" switch in the early access window turned on (the default), one is used only when a failure would actually have broken the slot. Successes don't use one, and it isn't used at stage 0.
  - The upgrade button shows a shield while a protection is ready, and a save plays a blue shield flash with its own sound.

## [0.135.1] — 2026-10-26

### Changed

- Moved the menu background music on/off switch into the **Settings** screen. Your choice is saved in this browser and kept next time. The 🔊 button at the top of the menu is gone.

## [0.135.0] — 2026-10-26

### Balance

- Raised the early access upgrade odds: stage 0→1 75→90%, 1→2 50→75%, 2→3 25→50%, 3→4 10→25%, 4→5 5→15%, 5→6 1→7.5%, 6→7 0.1→3%.

### Added

- Early access now has a **stage 8**. Stage 7→8 has a 1% chance, and stage 8 pays 50 tickets a day (150 over 3 days). The slot glows in rainbow colours, and the stage-8 success sound takes the stage-7 fanfare and modulates up once more, making it the longest and loudest of all.

## [0.134.0] — 2026-10-26

### Added

- **A new map, "Sakura Shrine"**. It is a shrine courtyard at sunset with cherry blossoms drifting through the air. Pick it from the M-key map list (bot practice match).
  - A five-storey pagoda in the centre splits the sightlines between the two spawns. Around it, symmetric in all four directions, stand four main halls, red torii gates in front of the spawns, stone lanterns, bamboo fences, cherry trees, garden rocks, stone walls, bronze incense burners and offering boxes.
  - You can walk up onto the pagoda base and the hall verandas for some height, and wade into the shallow koi ponds.
  - Curved, upswept roofs, glowing shoji screens, sacred ropes and lanterns, ochre walls with five white lines, a cherry forest beyond the walls, snow-capped Mt. Fuji and sunset clouds.
  - Petals drift and pile up on the ground and the blossoms sway in the wind. The water ripples, koi swim, incense smoke rises and the lanterns flicker.

## [0.133.0] — 2026-10-26

### Added

- **Third-person characters were rebuilt to look realistic**. This covers opponents, teammates and bots.
  - Clothes (shirt and trousers) are worn over a body sculpted from smoothly blended muscle and bone shapes, and they bend at the joints without seams (16-bone skinning).
  - A face with lidded eyes (with irises), nose, lips, ears and eyebrows, plus short hair, gloves, boots, a plate carrier (magazine pouches, MOLLE webbing, radio), a belt and knee pads.
  - Shaders draw fabric weave, camo blotches, leather grain, skin and hair texture, and every person gets their own skin and hair colour.
  - Each weapon has a true-to-scale model and its own way of being held: rifles, sniper rifles and shotguns are shouldered, handguns are held with both arms extended, dual handguns one in each hand, the minigun and flamethrower at the hip, and the RPG on the shoulder. Both hands always stay on the grips and the arms follow.
  - Distant people are drawn with simpler shapes to keep performance up (three levels). Shapes are generated once on your first visit and saved in the browser, so only the first visit takes about 2–3 seconds.

### Changed

- People now have realistic proportions. The head is kept 1.26× life size so that even the hair stays inside the head hitbox, and hitting the visible head is always a headshot. Hitbox size and position are unchanged.
- When someone moves in a different direction from where they are looking, their feet step that way too: moving backwards is a backpedal, and moving sideways turns only the lower body while the gun keeps aiming forward. Knees tuck up in the air and the muzzle dips while sprinting.
- The face was made more handsome: a squarer jaw, defined cheekbones, a straight nose bridge, straight eyebrows and short hair with a raised fringe.
- Bots now show recoil, with the gun pushing back into the shoulder when they fire.

### Fixed

- Fixed bots always standing with their back turned instead of facing their opponent.

## [0.132.0] — 2026-10-26

### Added

- **A fourth menu track, "DUELS (HORIZON)"**. Future bass at 150 BPM (felt as a 75 BPM half-time), about two minutes long. Pick it under "Menu music" on the admin page.
  - A D-major "royal road" progression (IV → V → iii → vi) with 7th/9th/sus chords, voiced so the four voices move only by half or whole steps. The last chord turns back to the start instead of resolving, so the loop never feels like it ends.
  - Supersaw chord stabs (seven saws spread left, centre and right) hit syncopated rhythms and pump with every kick. Vocal chops built from vowel formants, a gliding singing lead, felt piano, and sub + growl bass.
  - Intro → a build of snare rolls and a riser that drops out for half a beat → drop → a breakdown where vocal chops sing the hook over solo piano → a shorter, harder build → a second drop with a sparkle arpeggio and an octave-doubled lead → outro, which flows straight back into the start.
  - Trap-style hi-hat rolls (16ths, 32nds, triplets) and a full mix with room reverb, stereo echoes and mastering. It is levelled to sound as loud as the other three.

## [0.131.0] — 2026-10-26

### Added

- The pass now gives early access tickets every 25 levels (25 · 50 · 75 · 100): 5 on the Royal track and 1 on the free track (20 Royal · 4 free up to level 100). Track cells show a ticket icon.

### Balance

- Increased pass rewards. Every free-track level now has a reward, and up to level 100 the free track gives 245 gems · 12 coins (was 80 · 10) and the Royal track 975 gems · 23 coins (was 400 · 12).

### Changed

- Ranked seasons now change every 2 months (after season 0 ends at noon 2026-11-05 KST, every 2 months on the 5th at noon). The ranked panel's countdown rolls over to the next season on its own.
- When a season changes, everyone now goes back to Bronze 1 (previously a 2-rank demotion). Season rewards by placement are paid first from the pre-reset points, and your all-time best rank is kept. A screen left open without knowing about the reset can no longer overwrite it with old points.

## [0.130.0] — 2026-10-26

### Added

- Rebuilt the promotion motion (tier up · rank up) in far more detail, in acts: charging (a filling charge ring, light particles pulled in, trembling) → cracks → the old emblem shattering into flying pieces (screen flash, shockwave, lens flare) → the new emblem rising inside a pillar of light (rays, embers) → the title and name arriving letter by letter → the "old rank → new rank" route, tier pips and a bar of points to the next tier. Tier up plays the same flow, shorter.
- The promotion motion now has sound: a rising drone and quickening heartbeat, glass cracking and bursting, a brass fanfare, and a chime that climbs as each tier pip lights. Closing it early fades the sound out too.

### Fixed

- Fixed the rank up · demotion flash bursting off-center toward the bottom right of the emblem.
- Replaced the motion's heavy effects (blur and masks on large layers) with light gradients so it doesn't stutter on weaker graphics.

## [0.129.0] — 2026-10-26

### Added

- Early access ticket upgrades now have sounds. Each of stages 1-7 has its own success sound (glass ping → arpeggio → chord → harp → anvil and brass → impact and coins → a stage 7 fanfare), rising in pitch and richness as you climb. A break plays a shattering-glass sound that gets bigger and longer the higher the stage you lose, and locking in plays a latching click.

### Changed

- Redrew the buttons to look far more polished: gradient borders, a raised bevel, a passing sheen, and lift/press motion. Each start menu icon button gets its own colored icon well. The weapon shop, charge and restart buttons are polished gold plates, close/cancel/account buttons are glass with glowing edges, and the pass and early access screens' buttons share the same feel.

## [0.128.0] — 2026-10-26

### Added

- Added **Early Access Tickets**. In the new [EARLY ACCESS] menu button you upgrade slots: each try costs 10 gems and climbs one stage with a 75 / 50 / 25 / 10 / 5 / 1 / 0.1% chance up to stage 7, while a failure breaks it back to stage 0. Lock in at any stage to receive that stage's tickets (1 / 2 / 3 / 5 / 8 / 15 / 30) every 24 hours, 3 times, after which the slot breaks.
- A locked slot can be discarded for 100 gems (press twice to confirm), and extra slots cost 500 gems each, up to 5. Payouts that came due while you were offline arrive on your next visit.
- Tickets buy early access (unreleased) weapons at the weapon's gem price ÷ 5, and those weapons stay yours after release. A ticket chip now shows in the currency bar.

### Fixed

- Fixed the "PASS" button in the classic menu layout being squashed so its label got cut off.

## [0.127.0] — 2026-10-26

### Added

- Added the **Pass**: a 100-level track that resets on the 1st of every month at 00:00 KST, with a free track below and a Royal track above. Rewards are gems and coins (up to level 100: free 80 gems · 10 coins, Royal 400 gems · 12 coins). Every 10 tokens raise the level by one; tokens come from matches (win 3 · loss 1, 0 for leaving mid-match) and daily pass quests.
- 25 daily pass quests (5 each for EASY · NORMAL · HARD · EXTREME · IMPOSSIBLE); every day one per grade is drawn, 5 in total. Completing one immediately grants 3 / 5 / 10 / 15 / 20 tokens, and quests that need a weapon you don't own are never drawn.
- The Royal track opens for the month for ₩20,000 or 5 rubies. Rubies are a new currency from the pass screen's ruby draw (10 gems · 1 ruby 25% / nothing 70% / 10 gems back 5%) and show in the currency bar.
- A pass card (level · token bar · claimable rewards) sits at the top of the start menu's quest column, and the result screen shows this match's pass tokens, the level bar and completed pass quests. Unclaimed rewards are granted automatically when the month changes.

## [0.126.2] — 2026-10-25

### Balance

- Lowered weapon quest rewards — 5 kills: 1 gem / 10 kills: 2 / 25 kills: 3 / 50 kills: 5 (previously 1 / 5 / 10 / 25). Completing one weapon now gives 11 gems, a full cycle (2 weapons) 22.

## [0.126.1] — 2026-10-25

### Balance

- Ranked matches no longer give EXP — win or lose, and also when they end on the time limit or because someone left, you get 0 and only rank points change. EXP (and level-up gems) now comes from normal matches. Daily quests and trust recovery still count in ranked. The result screen shows a "Ranked matches give no EXP" line, and the two match cards on the start menu now read "Rank points only · no EXP" / "Earn EXP · no rank points".

## [0.126.0] — 2026-10-25

### Added

- **New map "Universe"**. Fight on a space-station deck floating in deep space. There are no walls — only a low railing and a faint force field — so space is open in every direction (the boundary is still blocked by invisible walls in the same place as other maps).
  - A black hole with a spinning accretion disk above the center, a ringed gas giant filling one side of the sky, a moon, nebulae, a spiral galaxy and an asteroid belt tumbling around the deck.
  - Five kinds of cover (20 in total, mirrored), each with its own glowing edges. It joins the M-key map list.
- **Team size picker for Normal matches**. Pressing [Normal Match] opens three tall cards (1v1 · 2v2 · 3v3), each showing your team and the enemy team facing off across a VS, a big size number, a name and a short description. Press 1 · 2 · 3 to choose, Esc to close. With trust 50 or below, 2v2 and 3v3 are locked; in a party, sizes smaller than the party are locked.
- **Settings → Menu screen: New design / Classic**. Classic is exactly the previous start menu, and your choice is remembered in this browser.

### Changed

- **Redesigned the 3D lobby**. An esports waiting hall — a hologram on a round stage in the middle (crystal, wireframe shell, three rings spinning on different axes, a light column up to the ceiling and rising particles), **weapon showcases** in the four corners (the real SNIPER, MINIGUN, RPG and BOW models slowly turning in glass cases), DUELS · ENTER · NORMAL · RANKED signs on the walls, and a ring of light with spoke lights on the ceiling.
- **Redesigned the start menu** as a full-screen dashboard. The lobby behind it is no longer visible while you are in the menu.
  - Top: logo, version and players online, plus your account row with an initial avatar. Below it, level and currency.
  - Middle left, PLAY: big [Normal Match] and [Ranked Match] cards, ranked team size buttons (1v1/2v2/3v3) and a **My rank** card (emblem, tier and points bar). Middle right: quests.
  - Bottom: a nine-icon menu and collapsible controls.
  - Ranked team size can now be picked right from the menu (T still works).

## [0.125.0] — 2026-10-25

### Added

- **Adjust trust from the admin page**. The new "Trust" card looks up an account (trust, status, leave record, finish streak) and sets trust to any value from 0 to 100, or resets it to 100 (leave record and finish streak back to 0 as well). Quick buttons jump right above or below the thresholds (100 · 71 · 70 · 51 · 50 · 0).
  - Takes effect within 20 seconds even if that player is online ("An admin set your trust to N"), and their next save no longer overwrites the admin's change with the old value.

### Changed

- **The admin account no longer loses trust for leaving a match**. The results screen says "Admin account — leaving doesn't cost trust".

## [0.124.0] — 2026-10-25

### Added

- **Normal matches**. Player-vs-player matches where rank points don't change. Start one with the new **[Normal Match]** button next to Ranked Match on the start menu, with Enter in the lobby, or with "Find Another" on the results screen.
  - 1v1, 2v2 and 3v3 all work, and you can search together with friends in a party.
  - Rank range is ignored, so whoever is waiting gets matched right away — people are found faster. The queue is separate from ranked, so the two never mix.
  - EXP, quests and trust recovery work the same as ranked, and the results screen shows "Normal match · rank points unchanged".
  - 1v1 Normal matches are always open, whatever your trust or leave penalty.
  - Match history has a new "Normal" filter, and the waiting and spectate screens show what is being played ("Normal · 1v1").

### Changed

- **Matches against bots are now admin-only**. Every other account plays against people only.
  - The 30-second fallback to a casual match against the AI and the "Casual match vs AI" button are gone (old AI match records still show).
  - Enter in the lobby now finds a Normal match, and "Play Again" on the results screen becomes "Find Another" for the same kind of match.
  - The map and bot difficulty settings, used only for bot practice, are shown to admins only. "Ranked Team Size" is now "Team Size".
- **Leaving any match mid-game now costs trust**. Before, only leaving ranked did. The timed leave penalty still applies only to ranked leaves and only blocks ranked — you can keep restoring trust with Normal matches meanwhile.
- **Redesigned the TRUST screen**.
  - A ring with the 50 and 70 thresholds marked fills from 0 to your value each time it opens, with a big number and a status in the middle (PERFECT, GOOD, RANKED LOCKED, TEAM LOCKED). The whole screen takes on the status color.
  - **What you can play** — three tiles (Normal, Team, Ranked). Locked tiles say how far away they are, such as "+6 · 3 finishes".
  - The next leave's penalty and the next finish's recovery (with +1 → +2 → +3 steps), your leave record, and four short rules.
  - The TRUST button on the start menu now carries your current value as a small chip that changes color when something is locked.

### Fixed

- **Winning because the opponent left flipped the results screen to "Defeat · 0 EXP" a moment later.** The pointer unlock was being treated as the remaining player leaving mid-game (now that leaving costs trust, it would also have cost that player trust).
- **If the opponent left while "Opponent found — click to enter" was showing, the match you never entered was recorded as a loss.** It is now cancelled with no result.

## [0.123.1] — 2026-10-25

### Changed

- **Gems and coins can now go up to 30 digits each**. Before, anything past 16 digits (9,007,199,254,740,991) lost its last digits, and from 22 digits it showed as `1e+21`. Now up to 30 digits (thirty 9s) are calculated, saved and shown exactly, and anything beyond that stops at the cap.
  - On a normal PC window, both gems and coins at 30 digits still fit on one menu line. In narrower windows they move to a second line instead of spilling out.
  - The admin page's give/remove gems and coins fields also accept up to 30 digits.

## [0.123.0] — 2026-10-25

### Added

- **Match history**. Open it from the new [History] button on the start menu, the history icon in the Friends tab, or by clicking a name on the leaderboard.
  - The top shows a win-rate ring, W/L/D, current streak, form over the last 10 games and kills/deaths; below it, match cards (opponent and their rank, the score, rank-point change, your kills/deaths and how it ended — score, time-out, forfeit or left) stack up newest first.
  - All / Ranked / AI matches filters. Casual AI matches and AI ranked matches are recorded too (solo practice is not).
  - The server opens each PvP record itself when the room forms, so a match still shows up as "left" or "abandoned" if someone quits or the server goes down mid-game.
- **Spectating, 5 seconds behind**. Join from the [Spectate] button on a friend who is in a match, or the LIVE card on their history page.
  - The **server** enforces the delay: spectators only receive movement that is at least 5 seconds old, so real-time callouts are impossible. You start watching immediately from "5 seconds ago".
  - Three views (V to switch): third-person behind a player, first-person, and an orbiting overview of the arena (drag to rotate). ←/→ changes which player you follow. Nameplates with HP and weapon, the scoreboard, the kill feed and gunshot sounds are all shown. Esc to leave.
  - Up to 10 spectators per match, and players in that match cannot spectate it.

### Changed

- **Redesigned Friends tab**. Initial-letter avatars with a status dot (pulsing red while in a match), a mini rank emblem, a LIVE badge with the running score such as "In match · 3: 2", icon buttons (spectate, history, invite, remove) and an "Online n · In match n" summary at the top. Friends are sorted in match → in queue → online → offline, and the party invite button is hidden for friends who are in a match or queue. Party slots now show avatars, with a "+" for empty slots.
- **Rebuilt the three big roulette win sounds**.
  - 25 gems: an inhaled swell bursts into a glass-bell chord, then gem sparkles roll down from left to right.
  - Skin: a rising wind ends in a two-octave harp sweep with a wide, open chord and high chimes.
  - Random weapon: two "chk-chk" reloads → a floor-shaking impact → a brass fanfare climbing over timpani.
  - The three are now level-matched (the rarer the slot, the slightly louder).

### Fixed

- **Both players started from the same (red) spawn in 1v1 matches.** The server now assigns each player a side when the match forms.
- **Opponent positions were not relayed in PvP since 0.102.0.** The anti-cheat was reading the old position format and rejecting every movement. While fixing it, the teleport right after a respawn no longer counts as a speed violation.
- **The opponent's facing direction was skewed while they looked up or down.**

## [0.122.1] — 2026-10-25

### Balance

- **BOW**: charge time for stage 1 0.3s → 0.5s, stage 2 0.5s → 0.8s, stage 3 1s → 1.3s. Reload wait 0.7s → 0.55s. The stage marks on the charge gauge moved to match the new times.

## [0.122.0] — 2026-10-25

### Added

- **A third menu track, "DUELS (AFTERGLOW)"**. Liquid drum & bass at 174 BPM, about two minutes long. Pick it under "Menu music" on the admin page.
  - Jazzy F-minor harmony (9th/11th/13th chords) with an electric piano, wide pads, a vocal-like lead singing a syncopated hook, a rolling two-step breakbeat, and sub + reese bass.
  - Intro → drop → a breakdown where the piano sings the hook at half speed → a second drop with bells and shaker → outro, which flows straight back into the start.
  - Unlike the first two tracks it has a full mix: room reverb, ping-pong echoes, kick-driven pumping, stereo width and mastering. It is levelled to sound as loud as the other two.

## [0.121.3] — 2026-10-25

### Changed

- **Rank points now vary from match to match**. The base points set by the tier difference used to be the middle of each range (beating someone 2+ ranks above always gave 45); they are now **rolled at random within the range** (40–50 for that win, -5 to -10 for that loss). The performance points (rounds and kills/deaths) and the rank bonus are still added on top.

## [0.121.2] — 2026-10-24

### Changed

- **Far more polished rank emblems**. Rank colours and each rank's make-up (shield shape, gem cut, ornaments) are unchanged; the craftsmanship is new.
  - Polished metal frames with a light edge; inside the shield, dark enamel with the rank colour glowing behind the gem and a sunburst pattern.
  - Gems are painted facet by facet like real cuts, with a sparkle on top, held by a thin bezel that follows the gem's shape.
  - Two-layered wings, a laurel with a stem, a crown with a band and orbs, and swords with guards and grips.
  - The division ribbon now has one socket per division of that rank, with a gem in each one you have reached (Gold 2 = 2 of 3).
  - Emblems on the profile, leaderboard and match result screens now show their orbit rings and sparkles too.
  - The rank ladder and leaderboard chips now show each rank's small emblem.
  - The 3D emblem in the ranked panel appears a little larger.

### Fixed

- Some gems on the ranked panel's 3D emblem (Silver, Ruby, Diamond, Pro and the division ribbon) were inside out and looked like **black holes**.
- The inner face of the 3D emblem's shield was hidden behind its frame.

## [0.121.1] — 2026-10-24

### Changed

- **Far more polished victory and defeat screens**. The whole screen's mood now follows the result.
  - Victory: gold — a big **VICTORY** pops in letter by letter with a shine sweep, light rays pour down from above and confetti falls.
  - Defeat: red — a heavy **DEFEAT** drops in and shakes, the game behind fades to grey, and ash and embers drift up.
  - Draw: a silver **DRAW** with quietly floating dust.
  - "YOU / YOUR TEAM · ENEMY" above the score, first-to-3 round pips below it, and angular numerals. The EXP and rank breakdown slides in after the result and score have landed.

## [0.121.0] — 2026-10-24

### Balance

- **RPG blast radius 6 → 11**. Inside the old radius (6) it still deals 40; beyond that it falls off to 20 at the edge (knockback and launch scale the same way). Nothing got weaker — the blast just reaches further.
- **RPG rockets no longer pass through walls and cover** — they explode on the surface they hit, and walls shield you from the blast (both the rocket and the blast used to go straight through).

### Added

- **A more realistic RPG**.
  - Rockets leave the launcher on your shoulder toward the crosshair, start slow and speed up as the motor kicks in, spin in flight with an exhaust flame, a smoke trail and a glow, and their whoosh follows them.
  - Much bigger explosions — a flash that lights up the area, a billowing fireball, a shockwave ring, flying sparks, a dust ring, thick smoke that rises for 3–4 seconds, scorch marks on floors and walls, and camera shake that's stronger up close.
  - A new explosion sound — a sharp shockwave crack, the boom, two layers of sub-bass, a rumbling tail, falling debris and ear ringing up close. Distant blasts are heard a moment after the flash. The launch now has a backblast hiss.

### Changed

- GRENADE and C4 use the new explosion effect and sound too (just at different sizes).
- **A more refined countdown**. 10–4 s is a precise tick-tock, 3·2·1 are FM bells that ring like real bells with a low thump (with a swell pulling into 0 on the last one), the start is a deep hit, an opening brass-like chord and a bell, and a quiet riser builds underneath for the whole 10 seconds.

## [0.120.0] — 2026-10-24

### Added

- **Magazine-swap reload animations**. All 11 weapons that reload (including the AK47 skin) now show real hand motions step by step.
  - ASSAULT RIFLE · AK47 · BURST RIFLE: the left hand grabs the magazine, hits the release, pulls it out, rocks in a fresh one, then racks the charging handle.
  - SNIPER: after the magazine swap, the bolt goes up, back, forward and down.
  - HANDGUN: the gun turns sideways and the empty magazine drops free; the left hand slaps in a new one and racks the slide.
  - DOUBLE HANDGUN: both magazines drop, the guns dip to load fresh ones, and the slides snap shut.
  - POWERGUN: the cylinder swings out, the case is ejected, a fresh round goes in, and the cylinder closes and clicks round.
  - RPG: a new rocket is brought up and pushed into the front of the tube. MINIGUN: the ammo box is swapped and the belt fed in link by link.
  - SHOTGUN: shells are pushed into the loading port one by one, then it pumps. SPRAY: the barrel breaks open, a shell goes in, and it snaps shut.
  - PAINTBALL GUN: the hopper lid flips open and a paint pod is poured in.
  - Every step has its own **reload sound** (mag release click, mag clack, bolt snap, cylinder ratchet, pump chk-chk…), pitched to the weight of the gun.
  - The gun isn't lifted up — it just cants in place to show the magazine well. Aiming is released while reloading.

### Changed

- HANDGUN and DOUBLE HANDGUN magazines are now full-length magazines inside the grip (only the base plate shows) instead of a stub under the grip.

## [0.119.0] — 2026-10-24

### Changed

- **Every map is far more detailed and polished**. Walls, cover, platforms and spawns are **exactly where they were** — only the visuals changed.
  - **Basic map** — a white arena on a clear day: tiled floor, panel walls with LED pillars and team color bands (red on the red half, blue on the blue half), corner guards and team bands on cover, a "MID" gate and hazard stripes over the center passage, anti-slip strips on the stairs, and grandstands, a roof, big screens, floodlight towers and a blue sky outside the walls.
  - **Sniper map** — a desert range at sunset: concrete slab floor, blast walls with lamps on top, sandbag cover, yellow lanes and sector numbers (A1–A5 / B1–B5), red mesas, watchtowers and a blinking radio mast on the horizon, a sunset sky.
  - **Neon map** — a glowing grid floor, walls with glowing seams, neon-edged cover, arrows flowing along the center lane, holographic screens, a lit-up skyline with rooftop neon signs outside the walls, a starry night sky.
  - **Lobby** — dark tiled floor, panel walls and LED pillars.
  - All maps: **shadows** (walls, cover and characters), their own sky, fog and lighting, and spawn zones with borders, spawn pads, team names and a team banner on the back wall.

## [0.118.0] — 2026-10-24

### Added

- **Friend invites and parties**. Press **"Invite" next to an online friend** to create a party (up to 3 including you).
  - The invited player gets a prompt at the top of the screen and **must accept** to join (button or the Y key, within a minute).
  - When the leader presses **Ranked Match**, members get a "Join (Y)" prompt, and once everyone is in, the party searches **as one team** (2 players: 2v2 or 3v3, 3 players: 3v3).
  - **"My party"** at the top of the friends panel shows the leader, members and pending invites, with cancel invite, kick and leave. If the leader leaves, the next member becomes leader. The party stays together after a match.
  - If a member declines or anyone leaves mid-search, the search is cancelled for everyone. Party searches never fall back to a casual AI match.

### Fixed

- When ranked was locked, the server's message never appeared and the game just kept waiting.

## [0.117.1] — 2026-10-24

### Changed

- **A much more polished roulette interior**.
  - Cells are no longer flat: each sweeps from a light face to a dark one like a **cut gem**, and the 3-gem cell is silver sapphire instead of dull grey. The shading that muddied the colors is gone.
  - The ball track is now a glossy **navy ring with two gold lines** that frames the wheel. The heavy tick marks that looked like scratches are now fine **bezel ticks** at the edge.
  - The center cap is a gold ring with eight bolts and an **always-upright gem** (the old "★" spun with the wheel and stopped at random angles). It glows in the tier color on a win.
  - Sparkles are **four-point glints** that twinkle one at a time instead of white dots that looked like dust (still across the whole roulette).
  - Numbers use the same angular font as the logo; the skin and random weapon icons are larger.

### Fixed

- **The stopped ball covered the winning cell's number.** It now drops into the inner pocket ring.
- **The skin and random weapon cells were hidden under the pointer when the screen opened.** The wheel now starts at an angle where every cell is visible.
- Removed the gold studs on the pocket ring, which looked like scattered yellow crumbs.

## [0.117.0] — 2026-10-24

### Added

- **Time left on reusable weapons**. Weapons that need a wait after each use — WARHORN (40s), C4 (20s), SPRING (2.4s) and the SCYTHE dash (3s) — now show the **seconds left** in the ammo slot while held, and **"READY"** once charged (it used to always say "—"). Equipped weapons you're not holding show a small chip with **name · seconds left · a draining bar** while they recharge.
- **Bandage-wrapping animation for the MEDIKIT careful heal**. The lid opens, a bandage roll comes out, and it circles the arm that slides into view — layers build up one by one, and when it's done the arm pulls away with a green glow. Tearing and wrapping sounds included. **"Bandaging · n s" and a progress bar** appear under the crosshair.

### Balance

- **MEDIKIT careful heal now takes 5 seconds**. The 50 HP lands after the bandage is fully wrapped, not on the click. **Switching weapons, dying or the round ending cancels it**, and the one-time charge is kept. Quick heal (25 HP) is still instant.

### Changed

- **A realistic FLAME THROWER**. Olive drab body, a pressure gauge with a moving needle, a red valve wheel, a front grip and fuel lever, a perforated heat shield with hazard stripes, an open brass nozzle, a pilot tube with a flickering blue pilot flame, a red propane bottle, and a braided hose running to the backpack tank. Firing makes the nozzle glow and the pilot flame grow.

### Fixed

- **Cooldowns froze on weapons you weren't holding.** Blowing the WARHORN and switching to a gun froze its 40-second wait until you held it again. It now keeps counting down (reloading still pauses when you put the weapon away, as before).

## [0.116.0] — 2026-10-24

### Changed

- **Scores on the profile**. Max rank now shows the **best score** (e.g. 2,140 RP); current rank shows the **current score** plus a **progress bar and points left to the next tier** ("30 RP to next tier"). Pro shows "Top tier".
- **A more refined MEDIKIT**. The plain white box with a red cross became a proper first-aid kit — hinged lid, rubber corner bumpers, a round badge with the cross, chrome latches, a green status light, a rubber-grip handle, a clipped auto-injector, and a bandage roll and vial inside. **Using it now pops the lid open with a green glow and rising "+" marks** (the held model used to do nothing); the status light breathes while idle.

## [0.115.0] — 2026-10-24

### Added

- **Version list and search in the patch notes**. Pick a version on the left to jump to it, or search a word to keep only the versions that mention it. Versions are collapsible cards (the latest 3 open), with per-category counts like "Added 2 · Changed 3" in the header.
- **Leaderboard avatars, crown and podium steps** — an initial avatar per player (each with its own colour), a crown on #1, podium steps of different heights, and **rank emblems** on the rank tab's podium.
- **"My rank" card on the leaderboard** — rank, **top X%**, avatar and your value on one row.

### Changed

- Ranks 1–10 in the leaderboard list are shown in gold.
- The patch notes window is wider (720 → 1000px) with a fixed height.

### Fixed

- **Bold text that wrapped across lines showed its double asterisks in the patch notes**, because the renderer worked line by line — it now reads the structure first and then draws it.
- **Nested items in the patch notes were glued into the paragraph with a literal "- "** (425 places) — they're indented now. **Tables showed up as rows of "|" characters** (13 places) — they're real tables now.
- **The patch notes "Close" button was half cut off** at the bottom of the window.

## [0.114.0] — 2026-10-24

### Added

- **Roulette win sounds**. There used to be none. The commoner the slot, the quieter — 3 gems: two small bells, 5: three bells, 10: an arpeggio + sparkle, 25: a **brass fanfare**, skin/random weapon: a seven-note run + a big brass chord + a **shower of coins** (random weapon adds a low boom).
- **Shop card thumbnails** — every card in the weapon shop and the shop shows that item's side view, rendered once from the same models as the preview the first time the shop opens.

### Changed

- **More refined gem and coin icons**.
  - Gem: with only five faces it blurred into a "blue pentagon" at small sizes. Table, crown and pavilion facets are now shaded separately like a brilliant cut, with a sparkle.
  - Coin: from a flat disc to a gold coin with a **milled edge, bevelled rim, embossed star and gloss**.
  - Both glow softly; gems and coins in the menu now sit in **currency chips**.
- **More refined roulette**
  - The spiky light bars that stuck out of the rim like sun rays were replaced by **28 round bulbs set into the gold rim** — alternating twinkle when idle, a chase while spinning, a flash in the tier colour on a win.
  - Slot numbers now **always stand upright** (the "5" and "10" at the bottom used to be upside down) — they counter-rotate with the wheel, even mid-spin.
  - Narrow slots (skin, random weapon) show **just an icon** instead of overlapping text.
  - The **pointer flicks** each time the ball passes a fret (the same moment as the tick sound), and has a ruby set in it.
  - Spin sound: shared reverb path + a **rolling-ball rumble** that drops with the speed + ticks that **pan left/right** with the ball + a launch "whoosh".
- **More refined weapon shop and shop**: the wall of pill buttons became a **heading row + card grid** per slot. Each card has a thumbnail, name and price pill, with colours per state (gems sky blue, cash gold, coming soon purple, ✓ owned green, ✓ equipped gold), a lift and gold border on hover, and a marker on the card currently in the preview. The weapon shop is wider so 5–6 cards fit per row; the shop shows its two skins large, side by side.

### Fixed

- When the weapon shop list overflowed a row, the next row slid under the slot label column.
- In the roulette's narrow slots, the "SKIN" / "RANDOM WEAPON" text overlapped neighbouring slots.

## [0.113.0] — 2026-10-24

### Added

- **Friends screen** — a **Friends button** right next to your nickname and Profile button. The previous version shipped the server only and forgot the screen, so there was no way to add friends.
  - **Search** a nickname → **Add friend**. **Accept/Decline** incoming requests, **Cancel** sent ones.
  - **Suggested friends** — teammates from your last match, with the time left before they disappear.
  - The friend list shows **online status** and **rank**, online friends first.
  - A **number badge** on the Friends button when you have requests (right after login, then every 30 seconds while in the menu).
  - Removing a friend takes **two clicks**. A clicked button stays disabled until the reply arrives.
  - Teammates are suggested on every way a match ends (finished, left mid-match, opponent quit).
  - Translated into all 5 languages.
- **Sounds for every weapon** — all 21 weapons.
  - **FLAME THROWER** — a continuous fire sound: ignition "whoomp" → roaring flame + gas hiss + **crackle** (the roar wavers like a flame) → a "pssht" when you stop.
  - **MINIGUN** — short, tight individual shots plus a spinning **motor whine** (spin-up and spin-down).
  - **PAINTBALL GUN** — a compressed-air "thwup" + "pop" + balls rolling in the hopper; a **"splat"** on impact.
  - **SPRING** — a cartoony "boing" (a wobbling rising tone + metallic coil).
  - **SHOTGUN** pumps "chk-chk", **SNIPER** cycles its bolt after the shot, **POWERGUN** clicks its cylinder, **DOUBLE HANDGUN** alternates left/right, **BOW** twangs harder the further you drew it, creaks while drawing and clicks when nocking, **WARHORN** is a brass horn, plus **MEDIKIT**, **C4** (arming beeps + warning beeps that speed up), **GRENADE** (pin pull + "clink" when bouncing) and **KNIFE/SCYTHE/FIST** (swing + a separate impact sound only on a hit).
  - **Explosions** — RPG, GRENADE and C4. GRENADE and C4 used to explode **with nothing to see or hear** — explosion effects were added too.
  - Bots fire with **the sound of the weapon they hold**, heard **from their direction**.
- **The FLAME THROWER really breathes fire**. It used to be a single translucent cone that went through walls. Now fireballs grow and cool from white-yellow to orange to red, smoke rises, and flames **spread where they hit a wall**, with a flickering glow at the muzzle.
- **The PAINTBALL GUN fires paint**. A paint ball that changes colour every shot flies out, leaves a **splat** and spatters droplets (up to 90 splats, cleared each round).
- **Bot pathfinding (A\*)**. The map is split into a grid and the bot computes a route around walls. Failing to get out of an L-shaped cover corner and reach the opponent went from **15/40 to 0/40**.

### Changed

- **Much more refined weapon sounds**
  - Every sound goes through the shared path (reverb, stereo, compressor) — it used to go straight to the speakers.
  - **Saturation** (slight drive for punch), **stereo width** (long noises split left/right), **slapback** (three echoes returning 70–150 ms later) and **distance** (far shots lose highs first and get more ambience).
  - Each weapon picks from transient click, sub-bass thump and mechanical layers (bolt, pump, slide).
  - Noise buffers are created once and sliced at random offsets instead of per shot.
- **More refined slot-1 sights**: sniper scope (objective bell, three turrets, parallax dial, magnification ring, mil-dot reticle), red dot (sunshade, brightness dial, glow), holo (arched hood, buttons, battery cap), bow pin sight (pin guard, fiber-optic pins, bubble level), paintball brackets (neon glow), RPG ladder (rubber eyecup, chevron).

### Fixed

- **Bots didn't move**. The "is the way blocked" check ignored each box's height, so the **ceiling** box covering the whole map counted as a wall in every direction and the bot stood still (a v0.112.0 mistake). Only boxes overlapping the body's height count now, and the bot tests run on all three real maps.
- **Aiming blocked your view**. Ray-testing from the aiming pose showed five of seven guns had their centre blocked
  - **BURST RIFLE** — the **old scope's opaque lens and red dot** were still in front of the holo sight (two aiming dots). Removed.
  - **PAINTBALL GUN** — the yellow **hopper** sat right in the line of sight. Moved to the left side.
  - **RPG** — the sight was **buried inside the launch tube**. Moved to the left side like a real RPG-7.
  - **RIFLE** — the flip-up iron sight stood in the middle of the red dot. Folded down.
  - **AK47** skin — had no sight point at all, so aiming didn't raise the gun. Gave it iron sights.
  - The anti-reflective lens coating now shows only at the rim, so it doesn't tint your view.
  - All seven now have **0%** of the screen centre blocked by parts.
- **Bot accuracy bunched at ~80% regardless of difficulty** — aim error was computed from body width only, so shots that missed high or low still landed. Using the body's area, Easy/Normal/Hard now land roughly 25%/35%/40% (at 15 units).

## [0.112.0] — 2026-10-23

### Added

- **Friends**.
  - **Nickname search** — partial match (2+ characters, up to 20 results). Players you're already friends with, or have a pending request with, show that state inline. Bot accounts never appear.
  - **Bidirectional, requires acceptance** — request, then the other player accepts, and you appear in each other's lists. Strangers can't add themselves to your list one-sidedly. If you both request each other, you become friends immediately.
  - **Suggested friends** — teammates from your last match appear automatically and **disappear if you don't send a request within 24 hours**. Playing with them again restarts the 24 hours. Expiry is evaluated when the list is read (this server has no cron — the same lazy-evaluation pattern as dormancy and season transitions).
  - Declining, cancelling and removing all delete the relationship — no record of a decline is kept, so you can request again later. Removing a friend removes it **for both sides**.
  - The list shows **online status**, with online friends sorted first.
  - **Next up**: creating a room and inviting. This version covers the friendship relationship only.

- **Bots now visibly hold the weapon they use**. Previously the held model was always an assault rifle, so a bot dealing 175 sniper damage still appeared to carry a rifle. There are now six silhouettes: rifle, sniper (large scope), shotgun (short and stubby), minigun (barrel cluster), RPG (tube and warhead) and pistol (shortest). The practice bot picks a new weapon each match.

- **Sniper and RPG fire sounds**.
  - **Sniper**: a hard-resonated 1.5kHz "crack" + sawtooth low end + a **0.5s tail** — five times longer than the other guns (0.09s), for a mountain-echo feel. The weapon rests 1.55s between shots, so a long tail never overlaps the next one.
  - **RPG**: the sharp crack is deliberately removed (lowpass), leaving only low end so it reads as a rocket leaving a tube rather than a gunshot, with a **departing whoosh** (400→1800→320Hz) layered on — you need to hear it to dodge.
  - Bots also fire with **the sound of the weapon they hold**, so you can hear what's hitting you.

### Changed

- **Bots no longer get stuck on walls**. Previously they simply pushed toward their goal, so a goal behind a wall meant **pushing into that wall forever** (when the goal direction is perpendicular to the wall there is no component left to slide along). Fixed in three stages
  - **Look ahead and go around** — if a step ahead is blocked, try turning 35°–180° either way and take the first opening. Each bot has a fixed turn preference so two bots don't tangle.
  - **Know when it's stuck** — track "time spent not moving" and "time spent moving **without getting closer**" separately. The second matters: circling is normal in a firefight, so judging by movement alone lets a bot trapped inside a cover corner circle forever.
  - **Detour via a waypoint** — pick the opening that turns most toward the goal, and hold that detour **until the distance to the target actually shrinks**. Ending it on a timer alone sends the bot straight back into the same corner, oscillating indefinitely.

- **Bots now shoot the way the player does**.
  - A ray is cast **from the bot's eye**; a wall in the way means no hit. Hitboxes use the **same dimensions** as when the player shoots.
  - Damage is **that weapon's own numbers**, and shotgun falloff uses the player's formula.
  - **Burst and pellet fire are reproduced** — the burst rifle fires 3 shots, spray fires several.

### Fixed

- **The kill/death counters were reset in the wrong order at the end of a match**, which would have made the performance score's kills/deaths term always 0.
- **Raised the anti-cheat rank-point threshold from ±60 to ±80**. With the performance score the legitimate maximum became **+65**, so leaving it at 60 **accumulated suspicion points on legitimate wins.**
- A typo falls through to a default silently, giving the wrong model and sound with no error.

## [0.111.0] — 2026-10-23

### Added

- **Performance score — each match now pays out slightly differently**.
  - **Final score = range score (tier difference) + rank bonus (your rank) + performance score (that match's record).** The first two set the overall shape; the performance score nudges it match to match. All three are additions.
  - The range score and rank bonus are both **fixed tables**, so with only those two the result was always the same number whenever tier difference and your rank matched — a Bronze beating a Gold 3:0 twice gave exactly +55 both times.

    | Term | Formula | Range |
    |---|---|---|
    | Rounds | (my rounds − their rounds) × **2** | 3:0 = +6, 3:1 = +4, 3:2 = +2 |
    | Kills/deaths | (kills − deaths) × **1** | **±4 max** |

  - Together **±10**, deliberately narrow — swinging it wider would wash out the shape set by tier difference and the rank bonus.
  - **Rounds move coarsely, kills/deaths finely** (per kill), so even the same 3:0 win varies with how well you fought. For a Bronze beating a Gold

    | That match | Performance | Final |
    |---|---|---|
    | 3:0, 9 kills 2 deaths | +6 +4 | **+65** |
    | 3:0, 6 kills 4 deaths | +6 +2 | +63 |
    | 3:0, 3 kills 5 deaths | +6 −2 | +59 |
    | 3:1, 7 kills 4 deaths | +4 +3 | +62 |
    | 3:2, 5 kills 9 deaths | +2 −4 | **+53** |

  - The kills/deaths term always works **in your favour regardless of the result** — fight well and you gain more on a win and **lose less on a loss.** The rounds term makes a sweep loss cost more than a close one.
  - Matches ending in a **mid-match leave or an opponent quitting** get a performance score of 0 — they weren't played to the end.
  - The end-screen rank card shows it as **"Bronze +10 RP · Rounds +6 RP · K/D +4 RP"**. Terms worth 0 are omitted.

### Fixed

- **The kill/death counters were reset in the wrong order at the end of a match**, which would have made the performance score's kills/deaths term always 0.
- **Raised the anti-cheat rank-point threshold from ±60 to ±80**. With the performance score the legitimate maximum became **+65** (a Bronze sweeping an opponent 6 tiers up: range +45 + rank bonus +10 + performance +10), so leaving it at 60 **accumulated suspicion points on legitimate wins.** The signal only records and never blocks, but flagging honest players defeats the detector's purpose.

## [0.110.0] — 2026-10-23

### Added

- **Rank bonus — a flat gain/loss attached to each rank**.
  - **Final score = range score (tier difference) + rank bonus (your rank).** Both are additions, and these two are the only things that move the score.
  - The bonus is determined by **your** rank (not the opponent's) and judged on your **pre-match** rank — if your rank changes during that match, that match still uses the rank you entered with.

    | Rank | Win | Loss | Actual score vs. same tier |
    |---|---|---|---|
    | Bronze | +10 | +20 | Win **+32** / Loss **-1** |
    | Silver | +8 | +15 | Win +30 / Loss -4 |
    | Gold | +5 | +10 | Win +27 / Loss -9 |
    | Ruby | +3 | +5 | Win +25 / Loss -14 |
    | Emerald | 0 | +5 | Win +22 / Loss -14 |
    | Diamond | -3 | +3 | Win +19 / Loss -16 |
    | Mythic | -5 | 0 | Win +17 / Loss -19 |
    | Master | -8 | -5 | Win +14 / Loss -24 |
    | Duel | -10 | -10 | Win +12 / Loss -29 |
    | Pro | -15 | -20 | Win **+7** / Loss **-39** |

  - On the loss side a **positive value means "loses less"** — loss points are negative, so Bronze's +20 makes -19 + 20 = +1, which hits the -1 floor. Pro's -20 makes -19 - 20 = -39.
  - The intent is that **holding your rank gets harder as you climb.** Bronze gains +32 and loses only -1, so it almost only goes up; Pro gains +7 and loses -39, so **five wins don't cover a single loss.**
  - Tier difference still adds on top — beating an opponent 6 tiers above you gives a +45 range score, so even Pro gains +30.
  - The end-screen rank card shows it as **"Bronze +10 RP"**. When the bonus is 0 (Emerald win, Mythic loss) the line is hidden.

### Removed

- **Removed the RP multiplier for match performance (round score / kills / deaths)**. The `Sweep +25%` and `(kills - deaths) × 3%` multipliers added in the previous version (v0.109.0) are all gone — the same win could pay out unpredictably. Performance is now reflected **only in XP**. The end-screen "Sweep +25% · K/D +18%" line became a single rank-bonus line.

## [0.109.0] — 2026-10-23

### Changed

- **Rank points now depend on how you won or lost**.
  - Previously **only tier difference** mattered, so same-tier matches were always +22 / -19. The original design left "fixed value vs performance-based" open; it's now performance-based.
  - **Score margin**: a 3:0 sweep is ±25%, 3:1 is ±10%, a 3:2 nailbiter gets no adjustment. Sweeps gain more; getting swept loses more.
  - **K/D**: (kills − deaths) × 3%, capped at ±20%. It **always works in your favor** — win and you gain more; **lose and you lose less**.

    | Situation | Same-tier result |
    |---|---|
    | Sweep, fought well | **+28 to +32** |
    | Close win | +22 |
    | Won but played poorly | +18 |
    | Lost but fought well | **-16** |
    | Close loss | -19 |
    | Swept and played poorly | **-24 to -28** |

  - **The result still dominates** — no performance makes a loss gain points or a win lose them, and the K/D term is capped at ±20% so farming kills while losing rounds never pays.
  - **Tier difference still sets the base** — sweeping someone 6 tiers below gives +6; a close win against someone 6 tiers above gives +38.
  - The result screen's rank card now says **why** ("Sweep +25% · K/D +18%").
  - Flaw caught while building: at first the multiplier was applied to losses as-is, so **fighting well and losing cost you more** (-22 vs -15). RP is negative on a loss, so "bigger multiplier" flips meaning; K/D must always favor the player, so its sign is inverted on losses.

## [0.108.0] — 2026-10-23

### Changed

- **The grenade was rebuilt properly**.
  - **Throwing motion** — the hand now **holds a grenade** (it used to render the *fist* model), with a ribbed olive body, safety lever and pin.
  - **Hold to wind up, release to throw** — holding pulls the arm back behind the head; releasing swings it forward, the held grenade disappears and the real one flies. Same input path as the bow, but **holding longer does not make it stronger** — it's an aiming pose only.
  - **It hits now** — detection measured distance to the enemy's **feet**, so a grenade passing straight through the chest was 3.4 away against a radius of 3: it **almost never hit**. It now measures from the enemy's **body center** with a human-sized radius.
  - **It no longer vanishes on the floor** — it used to be deleted on contact. Now it **bounces and rolls to a stop**, then explodes in place when the 3-second fuse ends. Walls and cover bounce it too.
  - Blast radius set to 9 — narrower than C4's 13, since C4 is placed and a grenade is thrown.
  - Caught by a test: without a settle step it micro-bounced every frame forever (140 bounces). It now lies down once slow (3 bounces).

## [0.107.1] — 2026-10-23

### Fixed

- **The balance patch never reached the game**.
  - **The guard script now checks this**. Verified by reintroducing the problem.
- **You couldn't see through the sniper scope**. The tube was a capped cylinder with opaque lenses, so aiming showed the lens cap rather than the view. The tube is now open-ended and the lenses are near-transparent glass, so the enemy is visible through it with the reticle on top.

### Added

- **A "Back to Lobby" button on the result screen**. Previously the only way out was "Play Again", so visiting the shop meant starting a match and leaving with Esc — which counts as abandoning and a loss.
  - It tears down match state (socket, wait timer, round score), returns to the lobby map and opens the start menu, with freshly earned exp, gems, rank and trust already reflected.

## [0.107.0] — 2026-10-23

### Changed

- **Aiming now actually looks through the sight mounted on the gun** (user correction: "not this — look through the scope that's on the gun").
  - v0.106.0 drew a different reticle per weapon **as an SVG overlay on the screen**. That is a picture on the screen, not a sight on the gun.
  - Sights are now **real parts of the weapon model** — the red dot's tube, lens and glowing dot, the holographic window and chevron, the bow's three pins, the handgun's front post and rear notch, all in 3D.
  - **Aiming raises the weapon to the eye** so that sight's lens center aligns with the camera axis. The reticle therefore **moves with the gun** — it sways when the gun sways and kicks with recoil, which a screen-fixed image never does.
  - Weapon sway nearly stops while aiming (holding your breath).
  - All that remains on the screen is an **eyepiece vignette**, only for high-magnification optics (the sniper); red dots and iron sights don't obstruct the view.
  - The screen-space reticle module was deleted.

## [0.106.0] — 2026-10-23

### Changed

- **Each gun now aims through its own sight**. Previously all seven scopable weapons shared one screen — a black mask with a round hole, differing only in hole size.
  - **Sniper** telescopic scope (crosshair + 13 mil-dots + heavy outer posts, dark outside the tube) · **RPG** ranging ladder with distance numbers (lighter mask) · **Assault Rifle** red dot · **Burst Rifle** holographic (ring + chevron) · **Bow** pin sight (green/yellow/red pins) · **Paintball Gun** four brackets · **Handgun** iron sights (front post, rear notch).
  - **Masking is now per sight type** — only true optics (sniper, RPG) darken the screen around the tube; red dots and iron sights don't obstruct the view. Masking those would turn a gun sight into a telescope.
  - The default crosshair **hides while aiming**, since overlapping reticles are unreadable.
  - Reticles are SVG, so they stay crisp at any screen size.
  - Caught while building: a non-scopable weapon (fist) could switch the black mask on — a path the game never hits, but the function should be correct on its own. The test caught it.

## [0.105.0] — 2026-10-23

### Added

- **A rank card with a filling rank bar on the match result screen**.
  - Emblem + current rank name + delta (+22 RP), with the bar underneath, styled like the exp bar above it.
  - The bar **starts at the pre-match ratio** and fills by what you gained — a final number alone doesn't convey how much you moved.
  - **A tier change animates in two stages** (like an exp level-up): promotion fills to 100% then continues from 0% in the new tier; demotion runs the other way.
  - It uses that rank's signature color, matching the 3D badge and the ranked panel.
  - **It also appears on a loss** (the bar recedes) — showing it only on wins would read as a bug on losses.
  - The old single line ("+22 RP · Duels 5") is no longer shown, since the card says the same.

## [0.104.0] — 2026-10-23

### Added

- **Bow — the arrow actually flies, and a new one is nocked on reload**.
  - **On release**: the arrow **accelerates** forward and leaves the screen. At constant speed it looks like sliding, not like being shot.
  - **The string** snaps forward past its rest point and **oscillates back** (damped).
  - **On reload**: after a shot the **string is empty** (and cannot be drawn in that state); starting a reload slides a new arrow **in from behind** onto the string, becoming visible halfway so it reads as picking one up and nocking it.
  - A bug caught while building this: without the "empty string" state, the charge handler revived the arrow the instant the release animation ended, so **a new arrow appeared out of thin air the moment you fired**.
  - Switching weapons and coming back to the bow no longer starts mid-animation or empty.

## [0.103.1] — 2026-10-23

### Fixed

- **Weapon select jumped to the wrong entry**.
  - The bow is now in the loadout array and the two lists match again.
  - **Added a guard script**. Verified it actually catches this bug by reintroducing it.

## [0.103.0] — 2026-10-23

### Added

- **The Bow**.
  - **Releases 2026-10-25 21:00 KST**. Until then it is locked in the shop with a countdown (admin accounts can buy it early).
  - **The only slot-1 weapon with a different firing mode** — you **hold to draw and release to shoot**. Unlike every other gun, holding does not auto-fire; the shot happens on release.
  - **Draw time sets the damage**: stage 0 instant 10/20, stage 1 at 0.3s 25/40, stage 2 at 0.5s 50/75, stage 3 at 1s 60/80 (body/head).
  - A **charge gauge** sits at the bottom of the screen with stage ticks at 30% and 50%, and it changes color per stage (grey → cyan → gold → red). Without it you'd be guessing.
  - **First-person model**: a recurve limb that bends, with the **string, arrow and drawing hand actually pulling back** in proportion to the charge. No muzzle flash.
  - 20 arrows loaded **one at a time** (0.7s reload per shot), 0.34s between shots, 10 gems.
  - Starting a reload or losing window focus **cancels the draw** (no shot).
  - Registered in the weapon shop, the weapon-select panel and the server price table — C4 was once left out of the shop list and became unbuyable, so this time a cross-check that shop prices match config is part of the test suite.

## [0.102.1] — 2026-10-23

### Changed

- **Balance patch**.

| Weapon | Buff | Nerf |
|---|---|---|
| Assault Rifle | mag 20→**22**, reserve 60→**66** | delay 0.13→**0.15**s, body 13→**11**, head 26→**22** |
| Burst Rifle | reload 2.3→**2.15**s, burst gap 0.18→**0.17**s | — |
| Sniper | reload 3.8→**3.25**s, head 150→**175** | delay 1.5→**1.55**s |
| RPG | reload 2→**1.9**s | delay 0.42→**0.45**s |
| Bomb Launcher | reload 3→**2.5**s | delay 0.93→**0.95**s |
| Flamethrower | delay 0.15→**0.13**s | damage 10→**9** |
| Minigun | reload 5→**3.98**s | body 5→**4** |
| Paintball Gun | — | ammo 48→**36**, reload 1.3→**1.65**s, body 30→**20** |
| Shotgun | reload 2.6→**2.5**s, delay 0.85→**0.78**s | ammo 24→**18** |
| Spray | head 15→**16** | reload 0.6→**0.7**s, delay 0.78→**0.85**s |
| Warhorn | duration 8→**10**s | cooldown 30→**40**s |
| Medkit | quick heal 20→**25**HP | — |
| C4 | blast radius 10→**13** | damage 100→**60**, cooldown 15→**20**s |

  - **The Bomb Launcher is not implemented yet**.
  - Knock-on effects: assault rifle body DPS drops 100→**73** (-27%) while one magazine now lasts 2.6→**3.3s**. The sniper's 175 headshot is **still not a one-shot kill** (200 HP).
  - Doc cleanup: a **stale duplicate C4 stat block** at the end of the slot-3 document was removed. It had been left behind when C4 moved to slot 3, and patching the numbers exposed the two places disagreeing — there is one source now.

## [0.102.0] — 2026-10-23

### Added

- **Anti-cheat**.
  - **Up front**: this game has the client compute everything and the server only store and relay, so **fully blocking cheats is not possible** in this architecture. What landed is not blocking but **detection** — catch values no human can produce, reject them, record them, and tell the admin.
  - **Rejected** (in-match): speed above 1.6× the legitimate maximum, teleports over 40m per report, single hits over 400, over 600 damage/second, over 30 hits/second. Dropping one message costs only that frame, so rejecting is safe.
  - **Recorded only** (profile saves): currency jumping 2000+ or rank points moving ±60+ in one save. The save is **never refused** — losing a player's level, gems and weapons to a wrong call is far worse.
  - **Statistical signals**: 98%+ accuracy (20+ shots), 90%+ headshot ratio (10+ kills), 3+ hits within 80ms of an enemy becoming visible. **Small samples are never judged.**
  - At **120 suspicion points** ranked play is blocked automatically (practice and casual AI matches still work). **No automatic permanent ban** — a human decides, using the admin page.
  - Clean play **decays 10 points per day**, so one flag is not a life sentence.
  - The admin page gained an **anti-cheat card**: flagged accounts, score, **why** they were flagged (per-signal counts), and a **reset** button to undo false positives.
  - Design rule: **false positives are worse than false negatives.** Every threshold targets "impossible for a human", not "good player" — tests pin that an 8-pellet shotgun blast, movement at 1.5× top speed, and a 62%-accuracy/42%-headshot expert never trip it.

## [0.101.1] — 2026-10-22

### Reverted

- **The start menu is back to its pre-v0.101.0 single-column layout**.
- **The opening title rework (v0.100.0) stays** — only the menu was reverted.

## [0.101.0] — 2026-10-22

### Changed

- **The start menu was rebuilt as three columns**.
  - It used to be **22 blocks stacked in one scrolling column** — nowhere for the eye to rest and no sense of what mattered. Now it is a **top account bar** plus **quests on the left, logo and play in the center, controls and setup on the right**.
  - **The center is the hero** — widest, borderless, with a breathing glow and a divider behind the logo (matching the opening screen, so the two read as one brand). The ranked match button is larger.
  - **Each column scrolls on its own**; scrolling the whole panel used to push the logo and the play button off-screen.
  - The nine secondary buttons are now a **3-column grid** instead of a wrapped row where only the last line stretched.
  - The panel rises in slightly, and the three columns stagger in 0.07s apart.
  - **Below 1180px it folds into one column** with the center (logo and play) on top.
  - Nothing was removed — only rearranged (every id, button and translation key is intact).

## [0.100.0] — 2026-10-22

### Changed

- **The opening "DUELS" title was rebuilt**.
  - **Choreographed in beats** — letters start flying in at 0.2s, **impact at 0.95s**, flourish at 1.1s, exit at 3.2s. The difference between a title sequence and a fade-in is tension → impact → settle.
  - **Four things fire together on impact** — flash, two shockwave rings, 70 sparks, screen shake, plus a **hit sound** (sub-bass, air burst, metallic ring) at the same instant.
  - **A new canvas layer** — 190 dust motes and embers with depth-dependent speed (parallax), 9 slowly rotating light rays, expanding shockwaves, sparks, and **film grain**. None of this is possible with DOM elements.
  - **Letters arrive from depth** — real perspective, starting at z -520px out of focus, overshooting slightly before locking in, while **chromatic aberration** (red and cyan split apart) resolves as they focus.
  - **Cinema bars** close on entry and open on exit, and there's now a **tagline**.
  - If the canvas layer fails, **the opening and the game still start** — the CSS layers alone carry it.
  - Users who prefer reduced motion get no fly-in, shake or shockwave, and a single static canvas frame.

## [0.99.0] — 2026-10-22

### Changed

- **Sound effects got a quality pass**. What used to be a single oscillator with a volume envelope — a beep, not an instrument — now layers all of the following.
  - **Space (reverb)** — effects share an output path with a synthesized impulse response (1.1s, independently decaying noise per channel, 2ms pre-delay). Each sound sends a different amount, which creates a sense of distance.
  - **Stereo** — an enemy death is heard **from the direction it happened**. Farther deaths are quieter *and* more reverberant, the way distant sounds actually behave.
  - **Unison** — the same note stacked a few cents apart, so it beats and thickens.
  - **Filter movement** — a lowpass closes over the note so the timbre itself changes; fixed brightness sounds mechanical.
  - **Jitter** — small random pitch variation so repeats never sound identical.
  - **Compressor** — a ceiling so overlapping sounds don't clip (threshold -12dB, ratio 6).
  - The 3-2-1 beeps are now **bells** (unison fundamental + 4th harmonic + low body + transient), the start is a **sweep into a spread chord with bass and shimmer**, and the death sound has **four layers** — falling pitch, impact, gear rustle, metallic ring.
  - Still no external audio files whatsoever — even the reverb is synthesized.

## [0.98.0] — 2026-10-22

### Added

- **Sound for the 10-second round countdown**. Rather than the same beep ten times, it has three stages — a low quiet tick from 10 down to 4, **three rising beeps at 3-2-1** (A4 → C#5 → E5), and a **start chord** at zero that resolves them an octave higher. You can hear when the round starts without watching the number.
  - The sound fires **on the exact frame the displayed number changes**; timing it off elapsed time drifts frame by frame and desyncs sound from digits.
- **An enemy death sound**. Three layers — a pitch falling away (going down), a dull impact, and a short metallic ring — so it is never confused with a gunshot or a hit.
  - It plays **only when an enemy dies**; the same sound for a teammate would read as "I got one".
  - It attenuates with distance, and plays in both bot and human matches.
  - Both sounds are synthesized with the Web Audio API, no external audio files.

## [0.97.0] — 2026-10-18

### Changed

- **The bot is much smarter**. The old bot walked straight at you, **stopped, and rolled dice**.
  - **It no longer stands still in a fight** — it holds a preferred range (14–22m by difficulty) while strafing, and changes direction unpredictably. It also stops crowding you at 4m.
  - **Reaction time** (0.45/0.3/0.18s) and **aim settling** — it does not shoot perfectly the instant it sees you, so you don't die the moment you round a corner.
  - **Situational accuracy** — a fast-moving target is harder to hit (up to -35%), so is a distant one, and it shoots worse while moving itself. Standing still makes you easy.
  - **Magazine and reload** — when it empties a magazine it **retreats behind cover** to reload, giving you a window. It also takes brief cover at low health.
  - **Every shot is audible, hits and misses alike**, attenuated by distance. Previously the bot fired in complete silence — you only learned it was shooting by taking damage.
  - **It no longer chases through walls** — losing sight, it goes only to where it last saw you.
  - Fairness: it never shoots through walls, never knows where you are while unseen, and always makes noise when firing. Difficulty changes only reaction, accuracy and movement.

### Added

- **A casual match against the AI when no human is found**. Previously the only way to face the AI was an admin-only button, so a regular account waited forever in an empty queue.
  - The waiting screen gains a **"Casual match vs AI"** button, and after **30 seconds** of waiting it starts on its own.
  - **Rank points are not affected**, and it does not count toward anti-idle matches. Exp, quests and trust recovery work exactly as in practice. The end screen says "Casual match vs AI · rank points unchanged".
  - **Admins keep** the ranked-vs-bot button (points really move) and are excluded from the automatic switch, so nothing starts under them while they wait.

## [0.96.1] — 2026-10-17

### Changed

- **Server-side changes now show up without a refresh**. Previously an anti-idle deduction stayed invisible until the next login.
  - While in the lobby the client polls its profile every 5 seconds, and the server catches that account's anti-idle boundaries up when serving the poll — so the points and the anti-idle bar change the moment Monday 9 AM KST passes, even while just sitting in the menu. The season-reset marker arrives the same way.
  - **Only values the server alone owns are adopted** — gems, level and weapons (which the client computes) are never overwritten, and rank points are only followed downward. The poll is skipped during a match and whenever a save is still pending, since adopting server state then would roll back what just happened.

## [0.96.0] — 2026-10-14

### Added

- **Anti-idle ranked matches**.
  - **Diamond and above must play a minimum number of ranked matches per week** — Diamond 3, Mythical 5, Master 10, Duels 20, Pro 30. Emerald and below are exempt.
  - **Matches left mid-game do not count.** Only ranked matches played to the end do (a timed-out draw counts).
  - The deadline is **every Monday at 9 AM KST**. Meet it and nothing happens; miss it and **30 points are deducted every day** starting that day.
  - **The first deduction cannot be avoided.** From the second one on, finishing **3 ranked matches** stops it — and those 3 do not count toward the weekly bar.
  - **It applies even while offline** — dormant accounts are the whole point, so the server applies it. Two quiet weeks are caught up in one pass on the next request, and no day is ever deducted twice.
  - If the deductions drop the account **below Diamond the penalty stops** (no requirement in that bracket). Points never go below 0.
  - The ranked screen gains an **anti-idle bar** under the rank bar (Diamond and above only): matches played vs required, time left until Monday 9 AM, and — while being deducted — how much has been lost and the 3-match progress that stops it. Green when met, red while deducting.
  - The Pro bracket is taken as **3600+ points**; top-100 placement (the real Pro badge condition) is not consulted when picking the requirement, so a 3600-point account shown as Duels 5 still owes 30 matches.

## [0.95.0] — 2026-10-13

### Added

- **Trust**.
  - **Starts at 100** and never goes above it.
  - **Leaving a ranked match mid-game costs trust** — 5 more each repeat: -5 → -10 → -15 → … Leaving repeatedly from 100 gives 95 → 85 → **70 (ranked locked)** → **50 (team modes locked too)** → 25.
  - **Finishing a match restores it** — +1 → +2 → +3 in a row (3 at most). Leaving breaks that streak, so the next finish is back to +1.
  - **At 70 or below ranked is closed; at 50 or below team modes (2v2/3v3) too.** Crossing the threshold again reopens them immediately.
  - **Practice mode is always open regardless of trust, and finishing it restores trust** — it is the only way a locked account can dig itself out. Leaving practice costs nothing, same as with the existing queue penalty.
  - Once trust is **fully restored to 100 the leave count resets** — the next leave costs 5 again.
  - The start menu has a **TRUST button**: the current value, a bar with both thresholds (50 and 70) marked, what the next leave costs, what the next finish restores, and the finish/leave counts. Its color goes cyan → gold (ranked locked) → red (team locked).
  - When ranked is locked, **the reason appears under the Ranked Match button** (including how many points are still needed) and the button is disabled. Below 50, T cannot even select 2v2/3v3.
  - The end screen shows **one line for the trust change** ("Finished the match: trust +2", "Left mid-match: trust -10 (85)").
  - Accounts from before this feature start at 100 — past leaves are not applied retroactively.

## [0.94.1] — 2026-10-13

### Fixed

- **Menu music started late**. Playback waited for the whole track (120s for the second one) to be rendered first, leaving the menu silent for those seconds.
  - Now only a **bar-aligned head of the track is rendered first** (9 bars / 16.4s for track 1, 6 bars / 15s for track 2). Render cost scales with length, so that's an eighth of the work, and the music starts the moment it's done.
  - The head is also played on loop, so even on a slow machine where the full render outlasts it the music never goes silent; the splice then picks up wherever the looping head is.
  - The music button (🔊/🔇) now flips at the same moment the sound starts, instead of looking muted until the full render finished.

## [0.94.0] — 2026-10-13

### Changed

- **The "Find Match" button is now "Ranked Match"**.

### Added

- **While queuing for a ranked match, the time waited is shown at the top of the screen**.
  - It lives **at the top of the HUD** — while queuing you walk the map with the pointer locked, so anything on the Esc overlay would be invisible. The number is **46px**, with fixed-width digits so it doesn't shift as the seconds tick.
  - Four layers of decoration: a **breathing glow** behind it, a **corner-bracket** frame, a **sheen** sweeping across, and **three dots** lighting in sequence. Without the dots and sheen a lone number makes the screen look frozen.
  - **Past one minute it turns from cyan to gold**, the number pulses, and the label changes from "Searching" to "Still searching".
  - The Esc overlay carries the same time ("waited 0:42 · click to keep waiting"), since that overlay covers the HUD readout.
  - The readout is cleared when an opponent is found, when the queue is left, and when an admin starts a ranked match against a bot.
  - Users who prefer reduced motion get no pulse, sheen or dot animation (the number stays).

## [0.93.2] — 2026-10-13

### Fixed

- **Menu music was completely silent whenever the admin had selected anything but the first track**. A race introduced along with track selection in v0.93.0.

  1. Page load → the client starts on the default (track 1)
  2. Entering the menu → it starts rendering track 1 and waits
  3. The server-status poll reports "track 2" and changes the selection
     (nothing is playing yet, so it concludes there is nothing to do)
  4. Track 1 finishes rendering → "the track changed, discard this playback" → returns
  5. Nobody ever starts playback again → silence forever

  - The decision now hinges on **"should sound be playing because we're in the menu"** rather than **"is sound playing right now"**. Rendering takes time, and during that window sound *should* be playing while nothing is — treating that window as "nothing to do" was the bug.
  - If the track changes mid-render, the playback is **retried with the new track** instead of being discarded.
  - If the menu is left mid-render, playback is skipped (so music can't start up late after entering a match).

## [0.93.1] — 2026-10-13

### Changed

- **DUELS (LAST ONE STANDING) was rewritten — richer harmony, longer and a little faster**.
  - **From a four-chord loop to a 16-bar A/B form.** It used to cycle Am-F-Dm-E forever, staying inside A minor and sounding monotonous.

    | Bar | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
    |---|---|---|---|---|---|---|---|---|
    | **A section** | Am | Fmaj7 | Dm7 | **Bb** | Am | C | **Bb** | **E7** |
    | **B section** | C | G7 | Am7 | **D7** | G | **Fm** | Dm7 | **E7** |

  - **Three pitch classes from outside A minor are now in play** — Bb (the Neapolitan bII), the G# of E7 (harmonic-minor V), the F# of D7 (a secondary dominant) and the Ab of Fm (borrowed from the parallel minor). Ab and G# are the same pitch, so that's three distinct classes; measured, G# appears 146 times, A#/Bb 96 and F# 38.
  - **Seventh chords** (Dm7, Am7, E7, D7, G7, Fmaj7) are mixed in — triads alone keep the harmony plain. There are 35 points where four notes sound together.
  - The A section turns through the Neapolitan and closes on the harmonic-minor V; the B section lifts to C major, brightens for a moment on D7, then darkens again through Fm — so **a single 16-bar pass brightens and darkens** instead of staying one colour.
  - **Length 91 s → 120 s, tempo 84 → 96 BPM**, as 16 bars × 3 passes. To stop two minutes from only ever thickening, the arrangement builds, strips back hard at the ninth four-bar group, then builds again to the end.
  - Chords are now written as **note names** rather than raw frequencies — numbers can't be read as harmony and hide typos.

## [0.93.0] — 2026-10-13

### Added

- **Two menu themes, selectable from the admin page**.
  - The existing theme is now named **DUELS (THE POWER OF DOOM)**.
  - **DUELS (LAST ONE STANDING)** is a new composition, written **deliberately as the opposite** of the first — changing only the melody within the same genre would just sound like another take on the same song.

    |  | THE POWER OF DOOM | LAST ONE STANDING |
    |---|---|---|
    | Tempo | 132 BPM, four-on-the-floor | **84 BPM, half-time and epic** |
    | Key | E minor i-VI-III-VII | **A minor i-VI-iv-V** |
    | Harmony | natural minor only | **harmonic-minor V (E major, G#)** |
    | Rhythm | kick on every beat, offbeat hats | **big hits on 1 and 3, 16th-note arpeggio** |
    | Timbre | detuned saw lead, square bass | **choir pad, brass stabs, plucked arpeggio** |
    | Melody | eighth-note zigzag riff | **a hymn of long notes crossing the bar** |

    - Ending each cycle on the **harmonic-minor V (E major)** rather than the natural-minor v (Em) is the heart of this one — it pulls hard toward the tonic, so every four bars gets a sense of starting over with force.
    - At the slower tempo the space is filled by the **16th-note arpeggio** while the weight comes from **taiko hits on 1 and 3**. The brass uses a **filter envelope** on a sawtooth for a blown attack, and the choir pad stacks three sine voices per note (±8 cents) so they blend like a group of singers.
  - **A "menu music" card in the admin page** shows each track's tempo and length and which one is playing. Picking one switches **every player within 30 seconds** — even someone sitting in the menu hears it change on the spot.

## [0.92.1] — 2026-10-13

### Changed

- **The roulette spin and stop sounds were replaced**.
  - **Ticks went from a hiss to a clack.** They used to be a **single** layer of noise through a narrow bandpass (Q of 7) — noise filtered that tightly hisses without pitch and never reads as a hard strike. They are now two layers, like a real impact: a **4 ms high-passed noise transient** plus a **28 ms triangle-wave body**. The pitch falls from 1250 Hz to 620 Hz as the ball loses energy, varying ±7% per tick so it never repeats mechanically.
  - **The cartoon "boing" is gone from the stop.** The old ending swept **downward from 420 Hz to 150 Hz**, which sounded like something falling in a cartoon. The sweep is gone, replaced with what a real roulette does: the ball **bounces three times in the pocket** (at 0, 45 and 105 ms, with widening gaps) and then **settles low** (155 ms, 132 Hz), with the pitch falling 580 → 491 → 378 → 132 Hz.

## [0.92.0] — 2026-10-12

### Changed

- **From the moment you are matched and picking weapons, leaving is a loss**. The previous version only zeroed the experience for that window, which still left **a way out before the round started when things looked bad**.

  | When you leave | Result |
  |---|---|
  | Still matchmaking | Nothing (you stay queued) |
  | **Weapon select** | **Loss · 0 experience** |
  | Mid-combat | Loss · 0 experience |
  | Between rounds | Loss · 0 experience |
  | After the match ended | Nothing |

  - **Bot matches and player matches are treated the same.** In ranked, the rank points take the loss and the queue penalty applies as well; a bot practice match isn't ranked, so only the loss and the zero experience apply.
  - **Opening the shop with Esc between rounds is gone.** Choosing weapons itself uses the 1/2/3 keys and needs no Esc, so picking guns is unaffected.
  - The pointer unlock that happens when a match ends normally is not mistaken for leaving — the round manager switches the state to "ended" *before* announcing the end, on all three exit paths.
  - The previous "away means zero experience" tracking is now unreachable and was removed: leaving ends the match outright, so that state can no longer occur.

## [0.91.1] — 2026-10-12

### Fixed

- **The hands never moved**. The arms were joined up **once at build time**, so they rode along when the torso twisted but the hands themselves stayed put.
  - The **weapon now sways with the gait** — rising twice per stride, with the muzzle nodding and a slight roll. It also rises and falls with breathing while standing still.
  - The hands are children of the weapon so they move with it, and the **arms are re-joined to the hands every frame** — reusing the geometry and only updating position, direction and length. The gap between arm and hand measured **0.000** throughout a walk cycle.
- **The weapon was held inside the body**. Two things were wrong.
  - The **right hand's grip sat inside the torso**, which meant the weapon emerged from within the body — it could never read as being held.
  - The **left hand could not reach the handguard** (2.01 to the shoulder against a 2.10 arm). The rifle is 3.16 long against a 2.10 arm, so pushing it forward to clear the stock from the body only moved the left hand further away.
  - The left hand's grip point moved **from the handguard to just ahead of the magazine** (a real way to hold a rifle), and the pose was then found **geometrically** to satisfy all of: four key points outside the torso, both hands within 92% of arm reach, and the muzzle pointing straight ahead — the muzzle direction is exactly (0, 0, −1), with reaches of 0.94 and 1.72.
  - The elbows are also pushed out less: carrying the weapon on the right had spread the right elbow until overall width reached 41% of body height (torso and shoulders alone are 30%).

## [0.91.0] — 2026-10-12

### Fixed

- **The bot was invisible in ranked matches**. Starting the admin's "ranked match vs bot" **removed the practice bot from the scene**, leaving it invisible for the whole match.
  - The very next line restored the reference, which made the code look fine while the bot was gone from the screen.
  - The practice bot is no longer removed, and is restored if it had been. Clearing out opponents and teammates when a real ranked match ends is unchanged.
  - A server pause during matchmaking goes through the same path and is fixed along with it.

### Changed

- **The third-person human design was reworked again**, by measuring against human proportions and fixing what was off.

  | Part | Before | Human | After |
  |---|---|---|---|
  | Torso depth | 1.64 (100% of width) | 60% of width | **0.99 (62%)** |
  | Overall width | 2.40 (35% of height) | 25% of height | **2.01 (30%)** |

  - **The torso was a drum** — a circular cross-section made it as deep as it was wide. The width stays and **only the depth was flattened**, with the waist narrowed into a chest that widens upward. A flat plate was added across the chest, since cylinders alone stay round.
  - **Shoulders** changed from round ball pads to **angled wedges**, and narrowed.
  - The **head** went from a perfect sphere to an **ovoid** that is taller and tapers to a jaw, with **ears, jaw and eyebrows** added. Its size is unchanged — see below.
  - **Hands** went from a single ball to a palm plus thumb, and **boots** from one box to a cuff, instep, toe and sole. The belt got a buckle.
  - **The head could not be made smaller.** It is 2.12× human proportion, but the head *hitbox* is that size (33% of body height), so shrinking the visible head would mean having to shoot empty air above it to land a headshot. Hitboxes drive damage and are not to be changed casually, so the size stayed and the shape did the work.

## [0.90.2] — 2026-10-12

### Fixed

- **Leaving a match could still pay experience**. Pressing Esc mid-combat already gave zero, but Esc during the **pre-round weapon select** was deliberately not treated as leaving (it is how you check the shop) — and if you then stayed in the menu, **the match played itself out and paid full experience.** Experience for doing nothing.

  | When you left | The match | Experience |
  |---|---|---|
  | Mid-combat | Instant loss | 0 (unchanged) |
  | Weapon select etc., **never returned** | Plays out | **0** (the change) |
  | Weapon select etc., **came back** | Normal | Normal |

  - **Stepping out to the shop is still allowed** — come back and you get full experience, because you actually played.
  - If the **opponent quits while you are away**, that also pays zero — rewarding someone who had left for their opponent's departure contradicts the rule.
  - No matchmaking queue penalty is attached: that is a separate punishment for leaving mid-combat, and this request was about experience only.
  - The "play a match" daily quest still progresses, exactly as with a mid-combat forfeit.

## [0.90.1] — 2026-10-12

### Fixed

- **The roulette spin sound came out as noise**. Ticks were placed purely by angle, which dumped **185 of them per second** over the first 0.2 s of the spin. The ear cannot resolve clicks faster than about 20–30 per second, so that stretch read as **one harsh buzz** rather than a clatter.
  - Ticks are now capped at **18 per second** (a 55 ms minimum gap). A slow spin gets 36 ticks, with the gap widening from 55 ms to 490 ms.
  - How the cap is applied changed too. The first attempt generated every angle-based tick and dropped the ones falling too close, but where the candidate grid and the minimum gap interleave that made the gaps alternate between 55 ms and 110 ms — an audible **limp** (a 48 ms irregularity was measured). It now **walks forward through time**, taking the angular velocity at each point to set the next gap, so the fast stretch is evenly spaced at exactly 55 ms and everything after it follows the wheel, with gaps that only ever widen (zero places where a gap narrows).

## [0.90.0] — 2026-10-12

### Added

- **A dedicated roulette spin sound**. The ball clacking past the frets **slows down exactly as the wheel does**.
  - The deceleration you see and the one you hear therefore agree; on a slow spin the gap between ticks widens from **5 ms to 525 ms**.
  - Every tick is **scheduled in advance**. Emitting them frame by frame would make the sound stutter whenever a frame is late, whereas scheduled times are honoured precisely by the audio side.
  - Ticks get slightly louder and lower toward the end, and the moment the wheel stops there is a separate **ball-into-pocket** sound — a spin sound that simply cuts out doesn't read as having stopped.
  - The tick count is capped so a quick spin (0.3 s) doesn't turn to mush.
- **A button press sound**: a short high click with a small tone on top.
  - Only the left button triggers it, and disabled buttons stay silent.
  - Like the existing sounds it uses **no external audio files** and is synthesised on the spot.

## [0.89.0] — 2026-10-12

### Changed

- **"Pro is the top 100 only" now applies to your own screen too**. It used to apply only to the leaderboard list and the season result, while **your own rank always read "Pro"** regardless of position — so someone sitting at 101st appeared as Pro to themselves and Dual 5 on the leaderboard.
  - The **ranked panel and the match result screen** now follow the same rule. With 3600+ RP but outside the top 100, the rank reads **Dual 5**.
  - **Points are not reduced** — a player on 3601 is *shown* as Dual 5 but keeps the points (someone overtaking you must not cost you points). In that state the bar is filled and, instead of "points to the next tier", it says **"Pro is the top 100 only — you are 101st"**, naming what actually blocks promotion. More points won't promote you without a top-100 finish, so showing a points gap would be a lie.
  - The position comes from the server and is refreshed **at login, when the ranked panel opens, and after a ranked match** — opening the panel matters most, since someone may have overtaken you since. While the position is **unknown it is not applied**, and a failed refresh keeps the previous value — having Dual 5 flip back to Pro on a transient network error would be more confusing.
  - The 3D rank badge uses the same value as the panel, so one screen can't show Dual 5 on the panel and Pro on the badge.
  - The leaderboard renderer used to carry its own copy of the rule, which would have drifted once the same rule was needed elsewhere.
  - **No demotion motion when someone else overtakes you** — transition motions still fire only when your own points cross a boundary. A motion playing when you did nothing would be more confusing.

## [0.88.0] — 2026-10-12

### Added

- **A test-bot card in the admin page**. It is a tool for testing the things that only show up **once there are many players**, such as leaderboards and rank boundaries.
  - Choose a count and a rank-point value to create them in one go, and **"remove all bots"** deletes them in one go. Names are assigned by finding free numbers, so more can be added on top of existing ones.
  - Bots **cannot log in** — random bytes go in the password-hash slot and are never stored anywhere. They **do appear in the leaderboard**, since filling up the ranks is the point.
  - Removal deletes the account, profile, sessions, orders, votes, bundle purchases and bans in **one transaction** — a partial delete would leave ghosts that are gone as accounts but still listed on the leaderboard.

## [0.87.2] — 2026-10-12

### Fixed

- **C4 could not be bought in the weapon shop**. C4 now sits in the slot 3 group.

### Balance

- **C4 costs 45 gems instead of 50**.

## [0.87.1] — 2026-10-12

### Fixed

- **The walk didn't read as human**. The cause was **feet sliding along the ground** (skating): swinging the thigh and knee on a sine wave meant a planted foot simply travelled along with the body.
  - It is now solved the other way round — the **planted foot is pinned to a point on the ground** and the joint angles are derived **backwards, by inverse kinematics**, so the body passes over it. Foot travel during contact dropped from effectively 100% of the body's movement to **10–15%**.
  - A **flight phase** was added. This character covers four times its own height per second — a sprint in human terms — so keeping a foot planted the whole time exceeds what the leg can reach. Slow movement keeps both feet overlapping on the ground (contact 0.58); fast movement opens a gap where both feet are airborne (0.22).
  - Feet now **strike heel-first and push off toe-last**. The knee takes the negative of the two IK solutions, so it bends **backwards only**, like a person's.
  - The hips sit **lowest at mid-stance** and highest in flight, with vertical travel of **6.8%** of body height at normal speed — the first attempt at 10.6% looked bouncy, and the lower value also slid less.
- **The character looked like a ninja**. A dark helmet with a **visor band across the face**, plus a dark vest, gloves and boots, added up to a black silhouette with its face covered.

  |  | Before | Now |
  |---|---|---|
  | Face | Covered by a dark visor band | **Bare face** with two eyes and a nose |
  | Head | Dark helmet | Hair (brown) |
  | Vest | Team colour × 0.34 | Team colour × 0.58 |
  | Trousers | Team colour × 0.52 | Team colour × 0.74 |
  | Hands | Black gloves | Bare |
  | Boots | Black | Brown leather |

## [0.87.0] — 2026-10-12

### Added

- **Walk and run animation**. Limbs used to swing **at a fixed rate regardless of movement** — they swung while standing still, which read as a scarecrow.
  - The gait is now driven by **the distance actually travelled**. Stand still and the legs straighten and only breathe; the faster you move the longer **and** quicker the stride gets; past normal speed (sliding, dashing, warhorn) the torso leans forward.
  - Knees bend **backwards only**, like a person's, and only during the swing phase — a planted leg that bends looks like collapsing. The ankle cancels out the shin angle so the sole stays roughly parallel to the ground.
  - The body bounces twice per stride and leans toward the planted foot. That motion is applied **only to the visible body**, never the hitboxes — judgement that follows the visuals produces "I hit them and it didn't count".
  - **Opponents see it too.** Positions are already synced at 15 Hz, so the gait is derived from that movement and no animation state was added to the protocol — that would mean more to send and a new way for position and animation to disagree. Bots walk with the same code.

### Changed

- **The third-person character was rebuilt to look human**. The body capsule is a single pill running from the floor to just under the head, leaving no room to draw legs — the old legs stuck out below the floor.
  - The **hitboxes keep their exact size and position and are simply hidden**, with a body built to human proportions (legs ≈ 48% of height) drawn over them. **Damage detection did not change by a single line**.
  - Added hips, waist, plate carrier, shoulder pads, magazine pouches and belt; thighs, knees, shins and boots; neck, head, helmet and visor. The shirt carries the team colour while trousers and gear use darker derivatives, so at a distance it reads as a person rather than a blob of colour.
- **The gun is held properly**. It used to **float** at a fixed offset beside the body while the arms hung down and swung independently.
  - The gun is now attached to the torso in a carry pose, and the **hands are children of the gun**, so they sit exactly on the grip and handguard. The arms are built by joining shoulder → elbow → hand on the spot, so wherever the gun goes, the arms follow.
  - **Arms no longer swing while walking** — someone holding a rifle in both hands doesn't swing them. The human-looking counter-motion comes from the torso twisting slightly against the legs instead.

## [0.86.0] — 2026-10-12

### Changed

- **C4 is now a slot 3 weapon**. It used to sit outside the slots as a gadget every character carried at all times on the G key; now it is a weapon you **have to equip**, exactly like the other slot 3 options.

  |  | Before | Now |
  |---|---|---|
  | To use it | G key, holding any weapon | Pick C4 in slot 3 |
  | Placing | G key | Left click |
  | Price | Free (granted) | **50 gems** |

  - **The G key binding is gone** — it disappears from the settings key list and the control hints in all five languages. A stale binding left in saved settings is ignored silently.
  - The 15-second reuse delay is unchanged, but it is now counted by the weapon's own fire delay (the same mechanism the warhorn's 30-second wait uses) — the separate cooldown that ran no matter what you were holding is gone.
  - The price of 50 is a design decision, slotted between grenade 10 / knife 30 / scythe and warhorn 40 / spring 100 / medikit 200. At 100 damage over a radius of 10 it hits harder than the grenade (75), but the three-second fuse makes it a tool for closing off a route rather than hitting a moving target, so it isn't priced with the spring or medikit.
  - Bundle substitute rewards follow along — already own C4 and you get 50 gems instead.

### Added

- **C4 has a new design**. There used to be **no held model at all** (the G key only placed it) and the planted bomb was **a single red sphere**.
  - Two khaki clay blocks bound by two black straps and buckles, topped with a **detonator** (green display plus a four-key pad), a **red warning light**, an **antenna**, and two **insulated wires** in red and black. Its silhouette is now clearly distinct from the guns and blades sharing slot 3.
  - The held model and the planted model come from the **same builder** at different scales — if the same object looked different in your hands than on the ground, it wouldn't read as "the one I just put down".
  - A planted C4's **warning light blinks faster as detonation approaches**, so the three-second fuse is something you can read and step away from. It lies facing whichever way you were looking when you placed it.

## [0.85.0] — 2026-10-12

### Added

- **A bundle weapon you already own is paid out as gems instead**. The amount is **what that weapon costs in gems** — 70 for the sniper, 400 for the minigun.
  - A **cash-only weapon** (the shotgun) has no gem price at all, so its cash price is converted at the gem-to-cash rate (₩7,500 ÷ 50 = **150 gems**). It still isn't sold for gems; compensating value you already own is a separate matter from selling it.
  - **Starter weapons** (assault rifle, handgun, fists, C4) cost nothing to buy, so they pay out 0. Every account owns them from the start, which means bundling one hands out nothing — the admin weapon chips now label them **"기본"** (starter) so that's visible before picking.
  - **It is visible before buying** — weapons you already own are struck through in the bundle list, with a line reading "instead of the n you already own: 💎m". The confirmation after buying also says how many weapons became gems. A player who expected a weapon and got gems with no explanation would read it as a bug.
  - **Both** gem bundles and cash bundles follow the same rule.

## [0.84.1] — 2026-10-12

### Fixed

- **v0.84.0 froze on the start screen**. **Declaring a top-level function twice under the same name is a SyntaxError in an ES module**.

## [0.84.0] — 2026-10-12

### Added

- **Bundles — products the admin creates and sells**. Not a fixed catalogue baked into the code: the admin creates and retires these while the game is live.
  - **A "Bundles" card in the admin page.** Set the name, the weapons to include (any of them, up to 20 — picked as chips), the gem and coin amounts, whether it costs **cash (KRW) or gems** and how much, the **sale start and end times**, and the **per-account purchase limit** (once only / n times / 0 for unlimited). Registered bundles are listed below with their state (on sale / upcoming / ended / retired) and total units sold.
  - **In game they appear in the Shop, below the skins.** A gem bundle completes on the spot: **"Purchased"** appears and the weapons, gems and coins arrive immediately. A cash bundle goes through the same payment screen as weapon early access (TossPayments).
  - A bundle whose limit is used up is **not removed** from the list — it stays dimmed as "Purchased", because a bundle that vanishes leaves no way to tell what you bought.

### Changed

- **The "Skin Shop" is now just "Shop"** — bundles live below its skin list, so it no longer sells only skins. The start-menu button and the screen title change in all five languages. The separate "Weapon Shop" screen is unchanged.
- **Purchase counts and sale periods are decided by the server.** Levels, gems and weapon unlocks are computed by the client with the server only storing them, but bundle purchases are the exception: if the client counted purchases, a refresh or a login from another device would let you re-buy a limited bundle, and a sale window judged by device time could be revived by moving the clock. Deducting the gems and granting the bundle happen in one transaction, so an interruption can neither eat the gems nor hand out the bundle for free.

## [0.83.6] — 2026-10-12

### Fixed

- **Rank points earned at the end of a match no longer disappear**. At match end the experience, best-kill count and rank points each went out as a **separate** save request, and because the server handles concurrent requests in parallel, an **older request arriving later overwrote the rank points**. It reproduced as **17 losses out of 30 runs (57%)**; after the fix the same test loses **none**.
  - **Saves are coalesced** — however many values change at once, a single save request goes out, and that one request always carries the final state.
  - **Never two in flight** — a change made while a save is travelling is sent after it finishes, which removes any way for the order to flip.
  - **Failures are retried** — at 0.5, 1, 2, 4 and 8 second intervals.
  - **A refresh no longer cuts the save off**.

### Changed

- **The new score appears on screen the instant a match ends.** Previously the rank panel kept showing **last match's value** until you closed the result screen and pressed Esc back to the start menu. Saving also starts right away rather than waiting out the rank transition motion (up to a few seconds) — refreshing during that window used to lose the points.

### Added

- **The result screen now says so when a save ultimately fails.** Save failures used to be swallowed silently, leaving no way to tell why a score had vanished.

## [0.83.5] — 2026-10-11

### Changed

- **The rank transition motion is showier and now scales with the screen**.
  - **Sizes follow the viewport.**. On a 1080p fullscreen the emblem grows from 132 to **227px**, the rank name from 36 to **60px**, and the light rays from 620 to **950px**, while small windows keep the previous sizes as the floor.
  - **Three rings** now expand from the centre. Going down (demotion, season reset) they are red and **contract inward from outside** instead — the reversed direction is what reads as falling.
  - **Sparks** shoot out in all directions: 26 of them when the rank changes, 14 for a tier step. Each gets its own angle, reach, length and start time — give them all the same and it reads as one mass growing rather than a burst.

## [0.83.4] — 2026-10-11

### Changed

- **Only your own rank can be pinned on the ladder**. Another rank left pinned on screen reads as though it were yours. Other ranks can still be **previewed by hovering**, and chips that cannot be pinned no longer show a pointer cursor. The hint text was updated to match.
- **A rank promotion now transforms the emblem in place**.
  - A tier step (Emerald 3 → Emerald 4) changes the emblem by a single ribbon gem, so showing the two side by side still reads as "the number went up". A rank change replaces the shield outline and the gem cut outright.
  - So **only when the rank changes**, the two emblems are stacked in one place (the arrow is hidden): the old one brightens and bursts, a flash fires, and the new one arrives in the same spot. A demotion uses the same transition, settling down from above.
  - Tier changes and the season reset keep the original side-by-side before/after.

## [0.83.3] — 2026-10-11

### Changed

- **The admin page was refined throughout**. Thirteen cards sat in one undifferentiated grid, which read as a pile of controls rather than a page.
  - **Cards are now grouped into five sections** — Status, Operations, Accounts, Grants and Releases — each with a heading and a one-line description that spans the full grid row so the card flow is never broken. Non-admin viewers see only the Status group.
  - **Each card carries a tone.** All thirteen icons were the same amber, which flattened the page; the icon tile and a hairline along the card's top edge now follow a colour chosen by purpose: **red** for hard-to-undo actions (pause, kick, ban), **green** for grants, and **cyan** for status and releases.
  - **The Guns table gained comparison bars** behind the max-damage figures, scaled against the strongest weapon, so the ranking registers before you read a single number. Weapons with no recorded use are dimmed.
  - Also: cards no longer stretch to match the tallest card in their row, they lift slightly on hover, table headers are held back so values read first, and the stat tiles' numbers are larger and tighter.

## [0.83.2] — 2026-10-11

### Fixed

- **Maximum damage per second was wrong for two weapons in the admin "Guns" card** (user question — "is that really the damage that gun can deal in one second?"). The formula had been derived from the config values alone, without checking the actual firing code.
  - **Burst rifle 125 → 78.1**. One cycle is therefore `(3-1) × 0.18 + 0.6 = 0.96s`, not 0.6s. Treating the cycle as 0.6s overstated it by 60%.
  - **Spray 19.2 → 76.9**. The figure was a quarter of the real value.
  - Also confirmed that no weapon runs its magazine dry within one second (the only exception, the medkit, deals no damage and is excluded anyway), which is what makes "excluding reloads" a sound assumption.

## [0.83.1] — 2026-10-11

### Changed

- **The admin "Guns" card now shows maximum damage per second instead of measured DPS**. The previous version measured DPS from real play (damage ÷ time held); what was wanted is the **theoretical maximum from the weapon's own settings**.
  - **Max damage per second**. It never goes through the server, so editing a weapon's numbers updates it immediately, and it does not change with the selected window. Knife reads 250 (backstab), assault rifle 200, RPG 190.5.
  - **Times used** — the number of rounds the weapon was used in during the window — still comes from the server's records.
  - **Every weapon is listed**, including ones with no record yet: maximum damage exists for all of them and comparison needs the full set. Only the medkit and war horn, which deal no damage, are left out.
  - No "most used" badge is shown for a window in which nothing was used.

## [0.83.0] — 2026-10-11

### Added

- **A "Guns" card was added to the admin page**. It sits at the bottom of the page and lets you pick a **24-hour / 3-day / 7-day / 1-month** window.
  - Each weapon lists **DPS, rounds used and total damage**, ordered by usage, with a "최다" (most used) badge on the top row.
  - **DPS = damage dealt ÷ time spent holding that weapon in combat.** It is closer to real combat efficiency than a theoretical maximum. Hold time is counted only while a round is actually running, so countdowns and scoring pauses do not dilute it.
  - The numbers come from the game reporting each round's per-weapon damage and hold time when the round ends; the server accumulates them into hourly buckets. A failed report never affects play.
  - Weapon names are read from the game's own definitions rather than copied into the admin page, so new or renamed weapons cannot leave stale names behind.

## [0.82.7] — 2026-10-11

### Changed

- **The gold dotted ring inside the roulette wheel was removed**. It was the ring that sat between the pocket band and the wedge labels. Every other decoration — pockets, studs, hub collar, radial brushing, travelling sheen and the stroke on the labels — stays.
- **The sparkle effect now covers the whole roulette**. Where 22 sparkles sat on two rings inside the wheel, 30 are now spread across the entire thing, **out past the decorative light rings**. They live on the wrapper rather than the wheel, so they **do not turn with it** and simply twinkle in place — spinning sparkles read as streaming dots rather than sparkle.

## [0.82.6] — 2026-10-11

### Changed

- **The roulette pocket ring was repainted from light tints to dark recesses**. Tinting each pocket with a lightened version of its wedge colour did not read as rich; it read as **washed out**. The pockets now use a darkened version of the wedge colour, with a heavier shadow on the inner wall and a brighter lip on the outer edge, so the wedge colours stay vivid while the band reads as a genuinely **milled channel**. The gold filigree ring, studs, sparkles and travelling sheen are unchanged.

## [0.82.5] — 2026-10-11

### Changed

- **The inside of the roulette wheel is considerably more ornate**. The pocket ring added in the previous version used only white and black shading, which left the middle of the wheel looking grey
  - **Pockets are now tinted with each wedge's own colour**, giving the plate a second ring of colour. Alternating cells still differ in brightness so the milled look survives.
  - **A gold filigree ring** of close-set studs runs between the pockets and the labels.
  - **Twenty-two sparkles** scattered across the inner and outer bands, clear of the label ring, twinkling on two offset rhythms.
  - **A travelling sheen** sweeps slowly across the plate — and faster during a spin, since it compounds with the wheel's own rotation.
  - Wedge labels gained a dark stroke: brighter pockets can swallow white text, and the upright labels on the narrow wedges (Skin, Random weapon) cross that band radially.

## [0.82.4] — 2026-10-11

### Changed

- **The inside of the roulette wheel is more decorated**. Three layers now fill the empty band between the hub and the wedge labels
  - **A pocket ring** — the recessed cells a real roulette wheel drops its ball into, one per wedge. Alternating cells are shaded light and dark, with a dark line on the inner edge and a bright one on the outer so it reads as a milled channel rather than flat colour. **The cell boundaries come straight from the odds table, so changing the odds reshapes the pockets too.**
  - **Studs** — one gold stud at the centre of each pocket. They were first placed on the wedge boundaries, where the existing fret lines sit at exactly the same angles and swallowed them whole (found by actually rendering it), so they moved to the centres.
  - **A gold collar around the hub** and a **fine radial brushing** — the collar seats the axle into the plate, and the brushing gives the plate a machined grain that streams while the wheel spins.

## [0.82.3] — 2026-10-11

### Changed

- Making a single game change your tier, as the previous two versions (v0.82.1 and v0.82.2) did, was an over-reading. Reverted.
  - The rank gap you pick does exactly one thing: **it changes how many points the result is worth**. At Emerald 3, beating the `=` bot is +22, beating the `+2 rank` bot (Mythic 3) is +45, and losing to the `-2 rank` bot (Gold 3) is -29. A tier is 100 points, so climbing one takes several games.
  - The only thing an admin bot match does differently is **waive the rank-point floor** — with it applied, starting from any lower tier snapped straight back to Pro after one game, which made the mode untestable.

## [0.82.2] — 2026-10-11

### Changed

- **Winning an admin bot ranked match now carries you all the way to the bot's position** — by as much as the gap. The previous version counted whole ranks, which was the wrong unit; the terms are now pinned down.
  - A win moves you up **to the bot's tier** (one tier only, if the bot is at or below you). A loss drops you **to the bot's tier** (one tier only, if the bot is at or above you).
  - At Emerald 3: beating the `=` bot reaches **Emerald 4** (one tier up), beating the `+1 rank` bot (Diamond 3) reaches **Diamond 3** (one rank up), and beating the `+2 rank` bot (Mythic 3) reaches **Mythic 3** (two ranks up). Losing to the `-2 rank` bot (Gold 3) drops you all the way to Gold 3.

## [0.82.1] — 2026-10-11

### Changed

- **An admin bot ranked match now moves you a whole tier per game**. The previous version awarded the same points a real ranked match does (4–45), but a tier is 100 points, so **winning several games left the rank unchanged** — the mode exists to show the transition motions and the motions never fired. It now moves in tiers rather than points, and the size follows the rank gap you picked
  - A win moves you up `1 + (ranks the bot is above you)` tiers; a loss drops you `1 + (ranks the bot is below you)` tiers. Beating someone stronger gains more; losing to someone weaker costs more.
  - At Emerald 3: beating a same-rank bot reaches **Emerald 4**, beating a +2-rank bot reaches Diamond 2, and losing to a -2-rank bot drops to Ruby 4 (a demotion).
  - **Real ranked matches against people are unchanged**.
- **The bot rank picker now spans ±2 ranks rather than ±2 tiers**. The division number carries over where it can (Emerald 3 → Diamond 3) and clamps to the rank's last division where it cannot (Mythic 5 → Diamond 4).

## [0.82.0] — 2026-10-11

### Fixed

- **The admin account was being pulled back up to Pro after every match**. The admin account has a rank-point floor at Pro, but it applied **unconditionally**: drop yourself to Emerald 3 from the admin page, win one match, and you landed on Pro rather than Emerald 4. That broke the admin rank adjuster, the bot ranked match added just before, and the transition motions all at once. The floor only ever existed to stop an admin sitting at Pro from accidentally slipping below it in a real match, so it now applies **only in real ranked matches, and only when you were already above it before the match**.

### Added

- **The bot's rank can be chosen in a bot ranked match — admin only**. The unit is a whole **rank** (Bronze → Silver), not a division. **Points move by the size of that gap**, straight off the difference table (same rank: +22 win / -19 loss; two ranks above: +45 / -8). The division number carries over where it can (Emerald 3 → Diamond 3) and clamps to the rank's last division where it cannot (Mythic 5 → Diamond 4). Where the ends of the ladder squash several chips onto the same rank, only the one nearest to zero stays enabled.
- **Clicking a rank on the ladder now pins it**. Previously the badge snapped back to your own rank the instant the cursor left, so there was no way to study a rank. Now one click keeps it on screen (the chip brightens so you can see which one you picked), and clicking it again or closing the panel returns to your own rank. Hovering to skim still works.

## [0.81.0] — 2026-10-11

### Added

- **Rank changes now play a motion**. It only appears when your **tier actually changes** — an ordinary match that merely moves points shows nothing. The old rank's emblem, an arrow and the new rank's emblem stand side by side; going up the new emblem rises from below, going down it sinks from above.
  - **Tier up** (Bronze 1 → Bronze 2) rises; **rank up** (Bronze 3 → Silver 1) bursts in with light rays turning behind it; **tier down** sinks; **demotion** (Silver 1 → Bronze 3) adds a red cast and shakes the screen.
  - The motion plays **before** the end-of-match screen, which appears once it finishes — show the end screen first and cover it, and the EXP bar quietly finishes filling while hidden. Clicking anywhere dismisses it.
  - It reuses the same SVG emblem as the profile, so no second WebGL renderer is needed. Viewers who ask for reduced motion get the result without the animation.
- **The end of a season now announces the rank drop with a motion**. A season demotion comes from the server rather than from a match, so the server leaves a marker when it drops the points and the client plays the motion **once at the next login**, then clears it. It is the demotion motion, held longer and heavier. The admin page's "End season (test)" triggers it too.
- **Admin only — ranked matches against a bot**. Press Esc while waiting for an opponent and the admin sees a "Ranked vs bot" button; it drops out of the queue and starts a 1v1 ranked match against a bot. **Rank points really do change**, so every tier-up, rank-up and demotion motion can be produced single-handed. The bot is given your own rank points (+22 on a win, -19 on a loss) so the outcome is predictable.

## [0.80.0] — 2026-10-11

### Added

- **The roulette now has a "Random weapon" wedge**. Land it and one weapon you do not own yet is picked at random and unlocked on the spot, exactly as if you had bought it with gems. The 1% was **taken out of the 5-gem wedge**; every other wedge is unchanged.
  - The pool is the **15 weapons buyable with gems**. The starting weapons (assault rifle, handgun, fist, C4) are already owned by everyone, and **the shotgun is excluded because it is cash-only** — handing it out through a free roulette would contradict the decision that it cannot be bought with gems. Weapons whose release date has not arrived are excluded too.
  - So **"owning every weapon" means owning every gem-buyable weapon**, and landing the wedge in that state pays **50 gems** instead. Not having bought the cash-only weapon never locks you out of the fallback.
  - The wedge reads **"RANDOM WEAPON"**, with a new rifle icon to tell it apart from the gift box used for random skins. At 1% the wedge is only about 7px of arc, so its label is stood on end along the radius and shrunk a step further to clear both the hub and the rim.
  - Being the rarest wedge, it gets the **loudest celebration** — 56 pieces and 5 rings over 3.3 seconds, one step beyond the skin wedge's 44 pieces, 4 rings and 2.9 seconds.

## [0.79.0] — 2026-10-11

### Added

- **Your rank now appears as a picture on the profile**. The "Peak rank" and "Current rank" entries used to be text chips with a small diamond dot; now the **same emblem the ranked panel shows in 3D** stands at 64px on the left with the rank name beside it. Shield outline, gem cut, wings, crown, rays, laurels and the ribbon holding one gem per division all match the 3D badge.
  - It is drawn as SVG rather than reusing the 3D badge: 3D needs another dedicated WebGL renderer, and the profile shows two ranks, which would make three renderers. That is more than a panel of statistics warrants, and SVG costs no GPU while staying crisp at any size.
  - The **shape data lives in one place** that both the 3D and 2D renderers read. Keeping two copies of the coordinates would let one be updated and the two screens drift apart.
  - A few things differ in 2D so they survive being small: gems are drawn as a top-down outline with facet lines rather than a revolved profile; the wing spread scales with the feather count (a fixed spread left Silver's two feathers looking like a pair of crossed spears); and rays are thinner and fainter. The orbital rings and sparkles, which only mean anything in motion, are left out of the 2D version.

## [0.78.1] — 2026-10-11

### Changed

- **The end-of-match screen is larger and its type was reworked**. The panel went from 460px to 580px wide with matching interior spacing, and scrolls inside itself on short displays. The type was not merely enlarged — the hierarchy was rebuilt
  - **Title** (48px) — gradient lettering running from near-white into the outcome's colour (green for a win, red for a loss, grey for a draw), with the tracking pulled in, since large type set loosely reads as scattered.
  - **Score** (76px) — tighter tracking still, so the two numerals read as one unit; only the winning side is lit and the losing side is held back.
  - **EXP earned** (44px) — gold gradient lettering, set in tabular figures so the number does not jitter as it counts up.
  - **Breakdown lines** — values raised to 16px and right-aligned, so label and value joined by a dotted leader read like an itemised receipt.
  - **Outcome tag** — flanked by hairline rules, which lets the small tracked label read as a heading rather than stray text.
  - The EXP bar was widened to the card and thickened (the shared level bar keeps its 240px cap; only the end screen lifts it).

## [0.78.0] — 2026-10-11

### Added

- **Matches now have a 10-minute time limit** (confirmed by the user — "if no winner emerges within 10 minutes the game should end automatically"). A drawn round restarts without scoring, so two evenly matched sides could in principle never reach 3 points. When the ten minutes run out the match ends on the spot, even mid-round, and **whichever side leads on rounds counts as ahead** (level rounds means a draw). A match that ends on the clock did not settle a winner, so **rank points are left untouched**.

### Changed

- **EXP is now awarded on performance** (confirmed by the user — "from now on EXP is earned according to how the game went"). There used to be just two values, 50 for a win and 25 for a loss, which made getting swept 0-3 worth the same as fighting to 2-3. The round score now decides it

  | Score | EXP |  | Score | EXP |
  |---|---|---|---|---|
  | 3-0 perfect | 100 |  | 2-3 | 35 |
  | 3-1 | 75 |  | 1-3 | 20 |
  | 3-2 | 50 |  | 0-3 swept | 10 |

  A match that ended on the clock, or was cut short because someone left, never reached 3
  points and so cannot use this table — it pays **25 to the side ahead and 10 to the side
  behind**, and 25 to both if the rounds are level. Leaving mid-fight with Esc still awards
  no EXP at all.
- **2v2 and 3v3 add +5 per kill and -5 per death** (confirmed by the user). Your own kills and deaths adjust the base EXP above. However many times you die, the total **never falls below 10 EXP** — the death penalty eats the EXP your kills earned first, then eats into the base, and stops at 10. Neither 1v1 nor bot practice matches get this adjustment.
- **The end-of-match screen was rebuilt as a reward screen**. Where it used to read "+50 EXP" on one line, it now **itemises where the EXP came from**: a large number counts up from zero, then the breakdown arrives a line at a time (score basis, kills +N, deaths -N), then the EXP bar fills, and the rank-point change lands last. The score is set out as two large numerals with only the winning side lit, and a tag above the title reads "Perfect", "Close one" or "Time up". If the 10-EXP floor swallowed part of the penalty the screen says so — otherwise the itemised lines would not appear to add up to the total.

### Fixed

- **Kills your teammates made in 2v2/3v3 were being counted as yours.** Any enemy death used to credit you with a kill regardless of who landed it, which was harmless in 1v1 where nobody else could land one. With kills now feeding into EXP it mattered — the player who dies reports who last hit them, and only that player gets the kill. Total kills, the most-kills-in-one-match record and weapon-quest progress all get more accurate with it.

## [0.77.1] — 2026-10-10

### Changed

- **Rank badges were rebuilt as emblems**. **No tier color changed at all** — only the shapes did. Each rank used to be a single geometric solid (tetrahedron, octahedron, dodecahedron, icosahedron, torus knot…) floating and spinning. Now all ten ranks are one emblem family sharing the same skeleton: **a bevelled shield plate, a gemstone set at its centre, and flanking ornament**. The higher the rank, the sharper the shield outline and the more layers of ornament — Bronze is a blunt shield holding nothing but an uncut stone, while Pro carries a crown, wings, laurels, crossed swords and rays around a large stone ringed by ten small ones. Every gem is a **real jeweller's cut** matched to the rank's name (round brilliant, step cut, marquise, pear, trillion, cabochon…), held by a metal bezel and prongs. A small studio environment map is baked at startup so the metal edges actually reflect, and a highlight travels slowly across the bevelled rims. The plinth is gone: the emblem now **faces front** and sways side to side instead of making full turns, so its outline and division markers stay readable at all times.
- **Divisions now show as gems set into a ribbon** below the shield, instead of beads on a plinth. The count is unchanged — 3, 4 or 5 depending on the rank.
- **The rank ladder chips and division pips became shields too**, matching the 3D emblem's silhouette instead of being rotated squares, so the flat UI and the emblem read as one family. The current rank now glows in its own colour rather than wearing an outline.

## [0.77.0] — 2026-10-10

### Added

- **The skin shop got a 3D preview too**. Same two-column layout as the weapon shop — list on the left, preview on the right — and hovering a skin slowly spins that skin in view. The skin's name and its price (or "Equipped" / "Equip") appear underneath. Buying one with gems plays the same unlock motion weapons get; equipping and unequipping don't, since those are just state changes.

### Changed

- **Rebuilt the Karambit skin to match the real thing**. Earlier feedback that it was "too much like a hook" had led to filling in the whole concave inside, which made it read as a blob rather than a karambit. It's now shaped like an actual karambit: a **hollow tiger-claw (crescent) curved blade** with **the edge on the concave inside** (a hawkbill — it cuts on the pull) and a tip that curls back toward the user. The **finger ring** was reoriented to sit in the same plane as the blade; before, its hole faced front-to-back, so it looked like a ring slipped onto the handle. The blade is kept generously wide so it doesn't read as a thin wire hook.
- **Repainted both skins so they look like something you paid for**
  - **AK47** — the receiver went dark and **only the moving or hand-touched parts are gold plated** (dust cover, selector, charging handle, trigger, muzzle brake, band, rivets, sling loop). A gold engraved plate runs along each side, and the furniture changed from rough military timber to **polished walnut**. Gilding all of it looked like a toy, so the body was deliberately left dark.
  - **Karambit** — the silver steel blade was hard to tell apart from the base knife at a distance, so it's now a **gold-plated blade**, with the spine groove, bolster, wrap rings and finger ring all matched in gold. It shares the AK47 skin's gold family, so the two skins read as a set.
  - The gold tone matches the UI's gold (roulette rim, coin icon) so every "gold" in the game reads the same whether it's 2D or 3D. Skin-only materials keep other guns — the shotgun's wooden parts, for instance — untouched.
- **Redressed the roulette screen**
  - **Two columns now: the wheel on the left, odds and controls on the right** (panel 760px → 880px) — everything used to stack vertically, which left the bottom half straggling. On narrow screens it stacks again.
  - **The odds list became a real table**: each row carries a color strip matching its wheel wedge, **the same reward mark the wheel uses** (gem icon + number, or gift box + "Skin"), and **a bar that fills in proportion to the odds**, so the table alone shows how wide each wedge is. The 2% random-skin row is picked out in gold so it reads as the jackpot.
  - **Your coin balance** became its own titled card with a larger number.
  - The **🎰 emoji before the title is gone**, replaced by the **gold rule and diamond** from the opening screen.
  - The wheel's random-skin wedge **traded its 🎁 emoji for a hand-drawn gift-box SVG** — same reasoning as the gem and coin icons (no dependence on each device's emoji font, and the gold tone matches).

## [0.76.7] — 2026-10-10

### Changed

- **Redrew the gem and coin icons to look more polished**. Swapped the flat, single-color facets for gradients to add depth — the gem now has a real brilliant-cut structure (table, crown, pavilion) with a flat "table" facet on top plus a glint on the left crown facet, and the coin got a radial gradient that reads as a metal dome, with a star engraved on it matching the roulette wheel's center badge, plus a rim and sheen. The colors reuse the same palette as the roulette wheel's gold rim so every "gold" in the game reads as the same gold.
  - Fixed by switching to a hide-without-removing-from-the-render-tree technique.

## [0.76.6] — 2026-10-10

### Changed

- **The lobby and start menu were redressed**
  - **The lobby hint** ("Press Enter to start a match" in the walkable waiting area) went from a grey box to a **glass pill** that brightens faintly as it breathes — the lobby holds nothing but this hint and the crosshair, so it carries the whole screen.
  - **The seven control hints became a two-column card grid** (one column on narrow screens), cutting down the wall of stacked text.
  - **Map · bot difficulty · team size** went from three separate lines to **three chips in a row**.
  - **The online count** became a chip with a pulsing dot, and **the version** a small chip beside it.
  - **Quest groups** (daily/weapon) are now cards, with a rule fading out beside each heading.
  - **Key indicators in the hints** were matched to the keycaps on the settings screen.

## [0.76.5] — 2026-10-10

### Changed

- **The opening screen was refined**
  - **The letters now enter differently** — instead of tumbling in with a spin, they **pull into focus from a blur** and rise, the way a film title would. The old motion was lively but playful.
  - **A thin ring now expands with the flash** — the flash alone read as flat.
  - **A vignette was added**, darkening the corners to pull the eye inward; the same letters read much more sharply against it.
  - **A sheen sweeps across the logo once** (separate from the continuous shimmer), reading as "that's everything in place".
  - The accent line was thinned to 1px with a **diamond at its centre**, and a **version label** with wide letter-spacing sits below it.
  - **On exit** the content scales up slightly (1.05×) as it fades, so it feels like a camera pushing in rather than a plain fade.

## [0.76.4] — 2026-10-09

### Changed

- **The patch notes screen was redressed**
  - **Panel 640px → 720px**, with only the body scrolling inside (title and close stay put).
  - **Version headings stick to the top while scrolling**, so a long entry never leaves you wondering which version you are reading. `[0.76.3] — 2026-10-09` is split into a **version chip plus the date**, and only the newest version carries a "LATEST" badge.
  - **Categories became coloured chips** — Added=green, Changed=cyan, Balance=purple, Fixed=gold, Removed=red. Both the Korean and English words are mapped, and an unknown category falls back to a plain chip.
  - **Bullets became diamonds in the category colour**, and each version's content is indented behind a faint left rule so versions separate visually.

## [0.76.3] — 2026-10-09

### Changed

- **The settings screen was redressed**
  - **Panel 460px → 620px**, with only the keybind list scrolling inside (title, language section, hint and footer buttons stay put).
  - **Controls are grouped** into Movement (6) / Combat (3) / Other (2) — eleven flat rows were hard to scan.
  - **Key buttons look like real keycaps** (thick bottom edge, inner top highlight). Pressing one sinks it by that thickness, and while it waits for a new key it turns gold and pulses.
  - **Language buttons carry a language-code chip** (KO/EN/RU/JA/HI) above the native name, so an unfamiliar script is still identifiable. The selected one fills gold.
  - The hint became a card with a gold stripe down its left edge, and the keybind section got a heading of its own ("Controls").

## [0.76.2] — 2026-10-09

### Changed

- **Buttons were redesigned across the board**
  - **Primary (gold) buttons** went from a flat fill to a gradient with inner top and bottom lines, so they read as having thickness.
  - **On hover** they rise 2px and **a sheen sweeps across them once**.
  - **On press they sink 1px** and the shadow tightens — so you never wonder whether the click registered. The smaller buttons (charge packages, shop purchases, poll options, keybinds, music, profile) got the same press feel.
  - **Secondary buttons** (close/cancel) became glass (translucent plus a border) and inherit exactly the same feel as the primary ones.
  - **Disabled buttons no longer react to hover or press** — reacting makes people think they are clickable and keep pressing.
  - **A keyboard focus ring was added** — it does not appear for mouse clicks, only when navigating by keyboard. Gold buttons use a white ring, since a gold ring on gold is invisible.

## [0.76.1] — 2026-10-09

### Changed

- **The vote screen was redressed**
  - **Panel 520px → 600px**, and only the poll list scrolls inside it (title, create form and close button stay put) — the form and close button no longer get pushed away as polls pile up.
  - **Poll cards** gained a status stripe down the left (gold while open, grey once closed) and a **status badge** ("Open" is new), with **author · date · total votes** on one line below the question (the date follows the selected game language, not the browser locale).
  - **Each option has its own colour** — the clickable option and its result bar match, so it is obvious which bar belongs to which option.
  - **Results now show vote counts** alongside the percentage, bars fill up from zero, and chips mark "Your pick" and "Most" (several on a tie, none when there are no votes).
  - Options you can still vote on carry a **radio-button marker**.
  - The admin create form became a dashed card with **numbered option rows** and focus rings.

## [0.76.0] — 2026-10-09

### Added

- **Landing on a good roulette pocket now sets off an effect, different for each tier**. The most common pocket, **3 gems (48%), gets nothing** — it has to be quiet most of the time for a good result to feel like one.
  - **5 gems** (35%): 9 cyan shards and one ring (1.3s)
  - **10 gems** (10%): 18 shards, two rings, a screen flash and the result in text (1.7s)
  - **25 gems** (5%): 32 gold shards, three rings, a gold flash, rotating light rays, larger text and a panel shake (2.3s)
  - **Random skin** (2%): 44 rainbow shards, four rings, a white flash, rainbow rays, the largest text with colour flowing through it, and a panel shake (2.9s)
  - Every shard gets its own direction, distance, spin, size and start time, and is dragged downward at the end. The effect layer ignores clicks, so the buttons stay usable while it plays.
  - Which tier plays is chosen by comparing gem counts with "at least", so the effects follow along if the rewards are ever retuned.

## [0.75.5] — 2026-10-09

### Changed

- **The profile screen was redesigned**. **The values shown are unchanged** (peak/current rank, level, total kills, best kills in a match, deaths) — only the layout differs: six "label left, value right" rows became three blocks.
  - **An identity block** — the first letter of your name inside a ring in your current rank colour (the game has no account pictures, so this stands in for an avatar), your name, and a level chip.
  - **Level progress** — the experience bar to the next level, in the rank colour, right below the level chip.
  - **A stat card grid** — small label above, large value below. Two rank cards on the top row, three combat records on the bottom (collapsing to two columns on narrow screens).
  - **Rank values now use the same chip as the leaderboard**.
  - The panel border and background take a faint wash of the current rank colour, matching the Rank panel.

## [0.75.4] — 2026-10-09

### Changed

- **The leaderboard was made much larger and completely redressed**
  - **Panel 440px → 760px.** The heading, tabs, "my rank" line and close button now stay put while **only the list scrolls inside** — previously the whole panel scrolled, so on the ranked tab (500 entries) the tabs and your own rank were pushed off screen.
  - **The top three were split out onto a podium** — first place centred and largest, second to its left and third to its right, each with a gold/silver/bronze medal carrying its place number. Fourth place down forms the list below.
  - **The level tab gained an experience bar** — since the sort is by level then experience, you can now see who is ahead within the same level.
  - **Ranked tab entries carry a rank-coloured diamond** before the tier name, using the same colours as the 3D badge and the Rank panel. When a Pro outside the top 100 is displayed as "Duel 5", the colour follows the displayed tier rather than Pro's.
  - **Your own row is tagged with a "YOU" chip** alongside the gold band — colour alone is not always distinguishable.
  - The tabs became a segmented control, the list scrollbar was styled to match the panel, and rows now fade in from top to bottom.

## [0.75.3] — 2026-10-09

### Changed

- **The Rank screen and tier badge were fully redesigned**. **No rules changed** — points, divisions and matchmaking ranges are all exactly as before; only the presentation is different.
  - **The rank name is now the focus of the screen** — from a small label beside the points bar to large gradient type flowing from the rank colour into a lighter tint.
  - **Division pips were added** — one diamond per division of your current rank, filled up to the one you are in.
  - **The points bar** became a grooved track with a rank-coloured gradient fill and a shine sweeping across it, with "N RP to the next tier" above it (Pro reads "You have reached the highest rank").
  - **A rank ladder was added** — all ten ranks as small diamonds in a row: ranks you have passed in their own colour, ranks ahead dimmed, your current rank larger and ringed. **Hover a rank to preview its 3D badge** (leave the ladder and it returns to yours).
  - **Your peak rank** is shown below, and the rank colour now washes faintly down from the top of the panel.
  - **The badge**: the floating centrepiece now sits on a plinth (two metal discs plus a rank-coloured glowing edge), and the division pips became gems **moved onto the plinth, which does not rotate** — previously they spun with the badge and disappeared around the back. Gem ranks gained a faceted wire shell so their cut edges read, Mythic and above gained a tilted orbit ring, Master and above fourteen orbiting sparkles, and Pro six crown spikes with three gold rings. A rank-coloured point light and a fill light from below were added too.

## [0.75.2] — 2026-10-09

### Changed

- **The inside of the roulette wheel was rebuilt from scratch**: from a flat disc of five coloured wedges with bare numbers into something that follows how a real roulette wheel is put together.
  - **A metal rim** — the single flat gold border became a brushed gold ring whose light and dark facets alternate around it. Unlike the wheel it does not rotate, so the metallic highlights stay put.
  - **Fret lines** between pockets, an **inner tick band**, **dish shading** (bright in the middle, darkening toward the rim so it reads as a bowl) and a **hub cap** (metal disc, four bolts, star on top).
  - **A ball was added** — it spins the opposite way to the wheel, like a real roulette, stops under the pointer (the winning pocket) and drops from the outer track into the inner pocket as it settles. The track it rolls in is drawn too.
  - **Glass glare** — a fixed highlight that does not rotate, plus a shine that sweeps around once per revolution while spinning, and a very slight motion blur on the wheel (not on quick spins, which last only 0.3s).
  - **Win highlight** — the pocket it landed on pulses a few times and two gold rings expand from the hub out to the rim.
  - **Gem icons in the pocket labels** — the same gem shape used in the shop and HUD, stacked radially with the number. The skin pocket (2% = 7.2°) stands its text up radially so it no longer spills into its neighbours.
  - **The pointer** went from a bare CSS triangle to a metal-gradient arrow with a knob.

### Fixed

- **Roulette pocket angles were hardcoded in three places; now they come from one.**. The dots in the odds list take their colours from the same source.

## [0.75.1] — 2026-10-09

### Changed

- **All 20 weapon models were rebuilt at much higher quality**: every part used to be a sharp-edged box in one of only two materials, so up close the weapons read as grey LEGO bricks.
  - **Materials split into eight kinds** — gunmetal, polymer, bare steel, blued steel, rubber, brass, wood and lens glass. Parts now reflect differently, so their edges and boundaries read.
  - **Chunky parts got rounded profiles and beveled front/back faces**, and curved surfaces went from 6–14 segments to 10–22, so no facets show up close.
  - **Parts almost every gun was missing are now there** — trigger and trigger guard, picatinny rail, flip-up front and rear sights, muzzle device, charging handle, ejection port, safety selector and magazine release, sling loops, recoil pad. Magazines got ribs, a floorplate and a visible round.
  - **Per weapon**: the sniper gained a fluted heavy barrel, a sunshade on the scope, a folding bipod and a bolt handle; the burst rifle a dot sight with real glass and a red dot; the minigun a drive motor, cooling fins, a brass ammo belt and a power cable; the flamethrower two tanks, a pressure gauge, a curved hose, a nozzle cage and a shoulder strap; the magnum a fluted cylinder with six chambers and a vent rib; the shotgun a heat shield and spare shells; the RPG a finned rocket and an exhaust bell; the medkit latches, hinges and a folding handle; the warhorn brass trim, a mouthpiece and a leather strap; the knife and karambit a fuller and a wrapped handle — and more besides.
  - **The hands were rebuilt too** — from three boxes to a palm, four fingers of differing length, nails, a thumb, a wrist and a sleeve cuff.
  - **A soft fill light from below was added** — with parts this finely divided, the undersides of the guns were going solid black.
  - The parts the reload animation hooks into and the muzzle positions are unchanged, so nothing about how the weapons behave or feel has changed.
- **The gun held by third-person characters (practice bot, 1v1 opponent) was rebuilt too**: from a single box into a receiver, barrel, muzzle device, handguard, magazine, grip, stock and scope. Hitboxes are still just the body and head, so damage detection is unaffected.

## [0.75.0] — 2026-10-09

### Added

- **Added a zoom button to the preview**: the ⤢ button in the top-right corner of the preview blows the same preview up to fill the screen. Press it again, click the dimmed background, or press Esc to close it.

### Changed

- **The gem unlock motion is far more lavish**: a flash bursts at the center, three gold rings expand in turn at different angles, thirty gold sparks fly out and fall under gravity, and light rays rotate slowly behind it all. The weapon springs up larger (1.35×) while rising, and the lighting flares with it. The weapon's button in the list now pulses twice instead of once.

## [0.74.0] — 2026-10-09

### Added

- **Added a 3D preview to the weapon shop**: the shop screen is now two columns — the purchase list on the left, the preview on the right. Hover a weapon in the list (keyboard focus works too) and it rotates slowly in the preview, with its name and price / "Owned" / release countdown below it. The model shown is exactly the one you actually hold in first person in-game — only the hands and sleeves holding the gun are left out. Weapons you already own can be previewed too.
- **Unlocking a weapon with gems now plays a motion**: the unlocked weapon moves into the preview, shrinks and then springs up oversized while spinning fast, with a gold flash, expanding rings and an "UNLOCKED!" label over it, and its button in the list flashes along with it (about 1.2s).

### Changed

- The click is now ignored in code instead (it never reaches the purchase path) while hovering still works — the button looks exactly as before ("Owned", not clickable).

## [0.73.0] — 2026-10-08

### Added

- **Added "Time Lapse" to the admin page**. Picking the "current" entry reverts to normal. It has no effect whatsoever on any other account's screen, and nothing about the account itself changes either — gems, coins, unlocked weapons, rank, and so on all stay exactly as they were — no matter which version's code is being shown, it's still reading and writing the same account's same profile.

## [0.72.1] — 2026-10-08

### Changed

- **Moved the "Profile" button next to the nickname**: took it out of the row with the weapon shop/patch notes buttons and placed it right beside the nickname, next to the logout button up top.

## [0.72.0] — 2026-10-08

### Added

- **Added a "Profile" screen**: clicking the "Profile" button in the start menu shows your peak rank (a record that doesn't drop even through season-transition demotion), current rank, level, total kills, best kills in one match, and death count. Total kills/deaths accumulate across both practice mode and ranked play, and "best kills in one match" is tracked per match (best-of-N), not per round.

## [0.71.1] — 2026-10-08

### Balance

- **Ruby/Emerald/Diamond now have 4 divisions, and Mythic/Master/Duel have 5**: each division is still a uniform 100 points, so Pro's threshold climbed back up from 2700 to 3600 (Ruby/Emerald/Diamond each grew by 400 points, Mythic/Master/Duel by 500). The admin's Pro-protection floor moved with it. The season-transition demotion formula was rewritten to account for each rank having a different number of divisions — if the rank you drop into doesn't have that division (e.g. Ruby 4 drops into Silver, which only goes up to 3), it's capped at that rank's highest division instead.

## [0.71.0] — 2026-10-07

### Balance

- **Made every rank tier a uniform 100 points wide**: Ruby/Emerald used to be 200 points per tier, Diamond/Mythic/Master 300, and Duel 400 — now they're all 100, so Pro's threshold also dropped from 6000 to 2700. The server and client tables, and the admin Pro-protection floor, were all updated to match.

### Added

- **Everyone's rank points now get demoted when a season ends**: once season 0 ends (right after rank rewards are paid out), everyone drops 2 ranks while keeping the same division (Diamond 3 → Ruby 3), and Mythic 3 and everything above it (Master/Duel/Pro) all collapse to a single destination: Emerald 3. Points reset to that new rank/division's starting value. This runs as a one-time lazy check on login/leaderboard requests, the same pattern as reward payout.
- **Added an "End Season (Test)" button to the admin page**: clicking it doesn't touch the real season number or progress at all — it just applies the same demotion formula to the admin's own points right away, as a preview.

## [0.70.2] — 2026-10-07

### Balance

- **Adjusted the roulette's "10 gems" / "25 gems" odds**: 10 gems drops from 12% to 10% and 25 gems rises from 3% to 5%, swapping exactly 2% so the total stays at 100%. The wheel art's slot boundaries and label angles were recalculated to match.

### Changed

- **Made the roulette screen even flashier**: the panel is wider now (minimum width 620px → 760px) and its background got a scattering of subtle sparkle dots. Added a second light ring around the wheel — gold and cyan rings now spin in opposite directions, layered on top of each other.

## [0.70.1] — 2026-10-07

### Changed

- **Made the roulette screen bigger and flashier**: the wheel grew from 200px to 340px (pointer and labels scaled up to match), and the panel grew too — minimum width 380px → 620px, max size 90vw/85vh → 95vw/92vh. Added a gold rim around the wheel, a slowly spinning light ring around it, a star-shaped hub in the center, and a 🎰 next to the title. The odds list rows are now chips with a dot matching each slot's wheel color, so it's easy to see at a glance which slot is which percentage.

## [0.70.0] — 2026-10-07

### Added

- **Added a "Rules" screen to the game**: a "Rules" button now appears in the start menu, and the same screen is also linked from the login screen so it's visible before logging in — opening the game's conduct policy — (1) no hacking (aimbot/fly hack/wallhack/etc.) or item duplication (1st offense: 30-day suspension, 2nd: 3-month, 3rd: 1-year, 4th: permanent ban — a wrongful suspension is lifted the moment it's found and compensated with coins/gems), (2) no trading accounts for real money (3-month suspension on the first offense, permanent ban on a repeat), (3) no abusive language (5-minute suspension the 1st time, 30 minutes the 2nd, 1 hour from the 3rd on), (4) hacking the game itself gets an immediate permanent ban (losses from a permanent ban are the player's own responsibility), and (5) using the game's music in promotional videos/shorts is fine, but monetizing it requires the developer's approval (30% of that revenue then goes to the developer). Unlike patch notes, this doesn't fetch a file — it shows a fixed, already-translated string.

## [0.69.0] — 2026-10-04

### Added

- **The roulette now has a 2% chance to award a random skin**: it picks one of your unowned skins at random and immediately grants and equips it (same effect as buying it in the skin shop) — if you already own every skin, you get gems equal to the skin's price instead. The 2% was carved out of the "3 gems" slot, which used to be 50%. The wheel art was redrawn with the fifth slot.
- **The roulette screen now shows the odds for each slot**.

## [0.68.1] — 2026-10-04

### Balance

- **Doubled the coin purchase price**: 1 coin went from ₩500 to ₩1000. The package sizes (1/5/10/20) stay the same, and since the price has a single source of truth on the server, changing it there alone updates both the charge screen's displayed price and the actual amount charged. The gem price (1 gem = ₩200) is unchanged.

## [0.68.0] — 2026-10-04

### Added

- **The admin page can now remove gems too**: added a "Take" button to the "Grant Gems" card — it uses the same username/amount inputs and won't go below 0.

## [0.67.0] — 2026-10-04

### Added

- **Added a "quick spin" option to the roulette**: a checkbox on the roulette screen shortens the 3.2-second spin animation to 0.3 seconds, so the result shows up almost instantly. It's a browser-local setting (same pattern as the language/keybind settings), so it carries across accounts and survives a refresh.

## [0.66.0] — 2026-10-04

### Added

- **The admin page can now grant coins and levels too**: added "Grant Coins" and "Grant Levels" cards that look exactly like the existing "Grant Gems" card — enter a username and an amount, and it's added directly to that account's coins/level (granting a level doesn't touch exp, just the level number).

## [0.65.0] — 2026-10-04

### Added

- **Locked in Season 0's dates and auto-distribute rank-based rewards once it ends**: the rank panel now shows a "Season 0 starts in/ends in" countdown, and once the season ends, a lazy check hooked into login/leaderboard requests distributes rewards to everyone exactly once — 1st place gets 150 gems + 10 coins, 2nd 100 + 5, 3rd 75 + 3, 4th-10th 50 + 1, 11th-50th 25 gems, 51st-500th 10 gems, and anyone who played at least one ranked match but placed outside the top 500 still gets 5 gems (user-confirmed reward table). The rank leaderboard now shows the top 500, and of those, **only the top 100 are displayed as "Pro"** — your own badge (still based on the 6000 RP threshold) is unaffected; only leaderboard rows ranked 101+ get capped down to "Duel 3" for display.

## [0.64.0] — 2026-10-04

### Added

- **Added Hindi (India's standard language) as a language option**: a "हिन्दी" button now appears in the settings screen's language toggle, and — just like the other languages — the entire UI (including weapon/skin names) is translated into Hindi. For the same reason as Russian and Japanese, patch notes have no dedicated translation and fall back to the English changelog.

## [0.63.0] — 2026-10-04

### Added

- **Added Japanese as a language option**: a "日本語" button now appears in the settings screen's language toggle, and — just like the other languages — the entire UI (including weapon/skin names) is translated into Japanese. For the same reason as Russian, patch notes have no dedicated translation and fall back to the English changelog.

## [0.62.0] — 2026-10-04

### Added

- **Added Russian as a language option**: a "Русский" button now appears in the settings screen's language toggle, and — just like Korean/English — the entire UI (buttons, HUD, shops, rank panel, payments, polls, leaderboard, including weapon/skin names) is translated into Russian. Patch notes are the one exception: instead of translating the whole history, Russian shows the English changelog — only Korean uses the Korean original.

## [0.61.2] — 2026-10-04

### Fixed

- **Changed the rank panel's score display from a tier-relative value to absolute RP**: for example, in Gold 2 (700–799) it now shows "700 / 800 RP" instead of "0 / 100," using the current RP and the next tier's starting RP directly. The fill bar still animates based on relative progress within the current tier, so its behavior is unchanged.

## [0.61.1] — 2026-10-04

### Balance

- **Lowered the Shotgun's price from ₩200,000 to ₩7,500 and removed the gem-purchase option**: it now has no gem price at all and is bought only with ₩7,500 cash.

## [0.61.0] — 2026-10-04

### Added

- **Added "Shotgun," a cash-shop-only weapon in slot 1**: bought with either 1,500 gems or ₩200,000 cash, with a single shop button — opening a purchase screen lets you pick gems or cash there. Its signature feature is distance-based damage falloff: 70/140 (body/head) within 4m, 15/30 beyond 18m, linearly interpolated in between. Also added a dedicated pump-action first-person viewmodel.

## [0.60.0] — 2026-10-04

### Added

- **Leaving the reveal time blank now defaults to 10 minutes from now**: a quick default so an exact time doesn't have to be picked every time.

## [0.59.1] — 2026-10-04

### Changed

- Internal tooling updates.

## [0.59.0] — 2026-10-04

### Changed

- **Replaced the automatic release delay (15 min for a patch, 1 hour for a minor bump) with an admin-scheduled reveal time**.

## [0.58.0] — 2026-10-04

### Added

- **The admin page's rank-point adjuster can now target any account**: the rank adjuster card gained a username field, so the per-rank jump buttons and direct input act on whichever account is entered.
- **Added a "give gems" action to the admin page**: enter a username and an amount, and it's added to that account's gem balance.

## [0.57.0] — 2026-10-04

### Added

- **The admin account is now exempt from server pause**. An admin already queued or mid-match is also excluded from the pause broadcast.

## [0.56.0] — 2026-10-04

### Added

- **Added a time-bound "ban" action to the admin page**: unlike force-logout, this blocks an account's logins for a chosen duration (minutes/hours/days). The ban invalidates existing sessions immediately, lifts automatically once it expires, and can also be lifted manually. The admin account can't be targeted.
- **Banned accounts are excluded from the leaderboard**: hidden from both the level and ranked leaderboards for as long as the ban is active.
- **Regular accounts can now see the admin page's live player dashboard**. Non-admins never see the pause/announcement/ban/force-logout cards or the "admin" tag in the header — hidden client-side and blocked server-side alike.
- **Added an hourly average-concurrency line chart**: the server samples the current player count every minute and accumulates an hourly (KST) average. The admin page renders it as a hand-drawn SVG line chart with a hover crosshair and value tooltip.
- **Redesigned all 10 ranks with distinct 3D shapes**: every rank used to be the same octahedron in a different color; now each uses a shape that matches its name (Bronze = tetrahedron, Silver = octahedron, Gold = dodecahedron, Ruby = icosahedron, Emerald = hexagonal prism, Diamond = hexagonal bipyramid, Mythical = torus knot, Master = spiked icosahedron, Duels = two interpenetrating tetrahedra, Pro = octahedron with a double gold ring). Colors are now defined once per rank and shared by both the 3D badge and the rank screen's bar/label/border, and the badge now gently bobs and its rim light breathes.
- **Added a "my rank points" adjuster to the admin page**: per-rank jump buttons plus a direct input let the admin set their own rank points, so the new badge art can be previewed per tier without playing real matches. No other account can be targeted — the server always edits the caller's own profile. This required relaxing the old "admin is always pinned to Pro on login" rule — the floor no longer applies on login, only when an actual ranked match result would otherwise drop them below Pro.

### Fixed

- The admin page was calling the hourly-stats API twice per refresh cycle; reduced to once, and chart rendering errors are now isolated so a chart bug can no longer block the player-count/list refresh.
- Polished the admin page's visual design: the Pretendard/Rajdhani webfonts weren't actually loading and now do; added a wordmark, card icons/subtitles, a pulsing status badge, pill-style status tags, glowing input focus states, and a themed scrollbar. The dashboard refresh interval was also lowered from 5s to 3s.

## [0.55.0] — 2026-10-03

### Changed

- Internal tooling updates.

## [0.54.0] — 2026-10-03

### Added

- **Added ranked 2v2 and 3v3**: pick a team size (1v1/2v2/3v3) with the T key in the start menu, then press "Find Match" (renamed from the 1v1-specific label, since it's no longer 1v1-only). With no party/friend system, you still queue solo exactly like 1v1 — the server groups players who picked the same team size and are within the ranked match range (`my rank index ± 2`) once 2×team-size of them are available, sorts by rank, and deals them alternately onto two teams. Rank points are computed as "your own tier vs. the enemy team's average tier". A round now ends when an entire team is wiped, and a round timeout is decided by each team's total remaining HP. Every map now has 3 spawn points per side, and hitscan/melee/explosion (C4/grenade/RPG) damage checks every living enemy instead of a single opponent. The network protocol was reworked so state/death broadcast to the whole room while a hit is targeted at the specific enemy that was hit. See 0. 설계/2. 게임 시스템.md "팀전 매치메이킹" and 0. 설계/4. 랭크 시스템.md "2v2/3v3 랭크 포인트" for the design.

## [0.53.0] — 2026-10-03

### Added

- **Added an FPS/ping display to the top-right corner**: visible whenever the game view is up, lobby included. FPS shows the average over each 0.5s window, and ping only shows during a 1v1 match — every 2 seconds the client pings the server and uses the round-trip time to the returned pong. It shows "—" when there's no socket connection at all, like in practice mode.
## [0.52.6] — 2026-10-03

### Fixed

- **Made the opening screen's "DUELS" text bigger**.
## [0.52.5] — 2026-10-03

### Fixed

- **Made the "DUELS" logo text bigger**: bumped the start menu/login screen logo from 56px to 72px.
## [0.52.4] — 2026-10-03

### Changed

- **Made the "DUELS" logo more extravagant**: the start menu and login screen's logo moved from a flat two-color gradient to a continuously flowing multi-color shimmer — gold, white, cyan, and purple sweeping across the text — with a two-layer glow (gold + purple). The opening screen's letter-by-letter drop-in animation now settles into the same shimmer once each letter lands, so both screens' logos read as one consistent brand.
## [0.52.3] — 2026-10-03

### Balance

- **Adjusted weapon shop prices**: Burst Rifle 30→35 gems, Sniper 65→70 gems, RPG 25→45 gems (all up). Flamethrower 300→275 gems, Strong Gun 75→60 gems, Warhorn 50→40 gems (all down).
## [0.52.2] — 2026-10-03

### Fixed

- **Moved the Basic Map's ramp right next to the center passage**: it used to sit out by the side walls (the map's edges); now it's right beside the center passage (the gap in the dividing wall), where the wall begins. Climbing it gives you a high vantage point over the passage, and the landing stops short of the gap itself (x±12), so the passage stays unobstructed.
## [0.52.1] — 2026-10-03

### Fixed

- **Re-tuned the level bar's length**: raised its max width from 140px back up to 240px.
## [0.52.0] — 2026-10-03

### Added

- **Added a climbable ramp to the Basic Map**: one placed symmetrically on each side wall, for each team. Each step is only 1.4 units tall — below the 1.5-unit ledge height — so you just walk straight up it without getting stuck, unlike the existing "climbable box" cover (which needs a jump). The top leads onto a flat landing overlooking the center lane.

### Changed

- **Recolored the Basic Map to an overall white tone**: the ground, walls, and cover all moved from dark gray to bright white/light-gray. The red/blue spawn zones keep their original colors since they serve a real purpose (telling the teams apart).
## [0.51.3] — 2026-10-03

### Fixed

- **Shortened the level bar and made the gem/coin icons even bigger**: the level (exp) bar now caps at 140px wide — unlike the rank bar, which stays as-is — and the gem/coin icons grew again, from 20px to 26px.
## [0.51.2] — 2026-10-03

### Fixed

- **Made the level/rank bars thicker and the gem/coin icons bigger**: increased the exp bar and rank bar height from 9px to 15px (and their corner radius from 5px to 8px to match), and the gem/coin icons from 14px to 20px.
## [0.51.1] — 2026-10-03

### Fixed

- **Fixed picking a map with the M key skipping the lobby**: the M key didn't just update the label, it immediately built the picked combat map right there, so while browsing the menu the decorated "lobby" was replaced by an empty combat map, and clicking in dropped you straight onto that map with no lobby at all. Now M only updates the label — the picked map is only built once you actually start a match with Enter. Until then you're always walking around the decorated lobby.

## [0.51.0] — 2026-10-02

### Added

- **Added a third map, "Neon Map"**: same ruleset as the Sniper Map (wide open layout, no center wall), but completely redone visually — a neon pillar avenue running down both walls (cycling through the cyan/purple/ gold/green brand colors at each position), a glowing purple center line running from spawn to spawn, a glowing cyan trim along the top edge of both long walls, and a giant floating gold gem beacon visible from both spawns, slowly spinning (same technique as the lobby decoration) — all unified with the same brand-color identity as the lobby makeover (just below, in 0.50.1). Cycles with the Basic and Sniper maps via the M key.

### Fixed

- **Fixed practice matches ignoring the map picked with the M key** (found while building the Neon Map above): picking the Sniper or Neon map with M and walking around the lobby in it, then pressing Enter to start a practice match, always dropped you back onto the Basic Map. Practice matches now start on whichever map is selected in the lobby. 1v1 matches still always force the Basic Map.

## [0.50.1] — 2026-10-02

### Fixed

- **Decorated the lobby**: the waiting area used to be just a gray box with 4 gray pillars. Each pillar now carries its own neon accent light matching the UI's brand colors (cyan/purple/gold/green), and a glowing gold ring lights up the center of the floor. A giant sapphire-colored octahedron gem — matching the gem currency icon — now floats above the center, slowly spinning.

## [0.50.0] — 2026-10-01

### Added

- **Hand-drawn gem/coin icons, plus a new "Coin" currency and a "Roulette" screen**: replaced the 💎 emoji everywhere gems are shown (profile bar, weapon shop, skin shop, charge screen) with a self-made, royalty- free inline SVG icon. The new Coin currency is earned once you clear all 3 daily quests in a day (claim all of them, not just fill the progress bars), and can only be spent 1-at-a-time on the new Roulette screen to spin for a random amount of gems — skins are still bought with gems only. Coins can also be bought directly, as a second package group inside the existing gem charge screen. The server now stores a coin balance and coin orders (kind='coins').

## [0.49.2] — 2026-10-01

### Fixed

- **Made the assault rifle and burst rifle firing sounds more distinct**: both weapons previously built their crack+body+tail layers with the same filter types and oscillator waveforms, varying only numbers (frequency, duration). Now each layer uses a genuinely different filter type and waveform per weapon. The assault rifle keeps its bandpass crack + triangle-wave body + lowpass tail, staying a rounded, bass-heavy "boom". The burst rifle switches to a highpass crack (no low end) + square-wave body + a metallic sine "ping" layer + a highpass tail, giving a thin, bright "crack" with no bass at all — so the two no longer sound like the same gun at a different pitch, but like different kinds of weapons.

## [0.49.1] — 2026-10-01

### Added

- **Added a burst rifle firing sound**: built the same way as the assault rifle's (Web Audio API synthesis — a high-frequency crack, a low-frequency body, a short reverb-ish tail), but with a higher, tighter preset so it reads as a short, high-pitched "crack" distinct from the assault rifle's thicker "boom". Plays once for each round fired within a burst (burstCount 3, "rat-a-tat").

## [0.49.0] — 2026-09-30

### Added

- **Added an assault rifle firing sound**: synthesized directly with the Web Audio API instead of an external audio file, to avoid copyright issues — three layers stacked together: a high-frequency white-noise crack (the impact), a fast-falling low tone (the "body" of the gunshot), and a very short lowpass-filtered noise tail (a cheap reverb stand-in). Each shot's pitch is nudged slightly at random so rapid fire doesn't sound mechanically identical. Plays every time the assault rifle actually fires a round.

## [0.48.2] — 2026-09-30

### Changed

- **Fully recomposed the start-menu background music**: switched the key from G major's I-vi-IV-V (G-Em-C-D) progression to E minor's i-VI-III-VII (Em-C-G-D) progression, and the tempo from 140 to 132 BPM. The lead moved from a detuned-unison square wave to a detuned-unison sawtooth wave, and the pad from a sine wave to a sawtooth wave through a lowpass filter, for a thicker synthwave tone. The syncopated kick pattern was replaced with a four-on-the-floor groove (a kick on every beat), and the lead riffs were rewritten as new melodies.

## [0.48.1] — 2026-09-30

### Fixed

- **Added an invisible ceiling so Spring can't be used to clear the map's boundary wall**: every map now has an invisible ceiling collider at the same height as the boundary wall, so no matter how high Spring (hover included) launches you, you can't get above the wall — since the ceiling sits at the same height as the wall, there's no gap between them.

## [0.48.0] — 2026-09-30

### Added

- **New slot-3 weapon "SPRING"**: left-click always launches you upward regardless of whether you hit anyone ("further increases jump power"), and deals an extra 20 damage if an opponent is within melee range — a melee weapon that doubles as a movement tool. Instead of falling right after the peak, it **hovers in place for 0.6 seconds**. 2.4s cooldown, 100 gems, available in the shop starting October 1st, 10 PM KST.

## [0.47.0] — 2026-09-30

### Added

- **Level/ranked leaderboard**: a **Leaderboard** button was added to the start menu. It shows two tabs — **Level** and **Ranked** — ranking every account, up to the top 50 (the Level tab sorts by level then experience; the Ranked tab sorts by rank points). If you're not in the visible list, a separate "Your rank: N / total players" line shows below it. Level and rank points follow the same client-trust model as the project's other values — the server just sorts and returns whatever is stored in each profile, without separately validating it.

## [0.46.0] — 2026-09-30

### Added

- **Poll (voting) feature**: a **Vote** button now sits on the start menu. Only the admin account can create a new poll (a question plus 2-10 options), and only the admin can close one. Each account can vote once per poll; once you've voted or the poll is closed, buttons are replaced with a result bar showing each option's vote share. **Multi-account abuse prevention**: a device cookie that persists in this browser regardless of login blocks a second vote from the same device under a different account, and a loose per-IP vote cap also discourages endlessly creating new accounts to re-vote (neither is foolproof).

## [0.45.2] — 2026-09-29

### Added

- **Added a language toggle to the Settings screen — including weapon names, covering essentially all on-screen text**: a "한국어 / English" toggle sits at the top of the Settings screen. Choosing English translates nearly all on-screen text across the start menu, shop, settings, ranked, matchmaking, payment, and match result screens (weapon names included).
  - Weapon names: 돌격소총→RIFLE, 점사소총→BURST RIFLE, 스나이퍼→SNIPER, 페인트볼 건→PAINTBALL GUN, 화염방사기→FLAME THROWER, 미니건→MINIGUN, 스프레이→SPRAY, 강력 총→POWERGUN, 더블 핸드건→DOUBLE HANDGUN, 메디킷→MEDIKIT, 수류탄→GRENADE, 칼→KNIFE, 워혼→WARHORN, 낫→SCYTHE (all specified directly by the user) · 핸드건→HANDGUN, 주먹→FIST, 카람빗→KARAMBIT (not in the user's list — inferred the same way, needs confirmation). RPG, AK47, and C4 were already in English and stay as-is.
  - Error messages returned by the server (Python) — e.g. login failures — are out of scope, since the server doesn't know the client's language. Only client-side errors/messages are translated.
  - The chosen language is stored only in this browser, the same way key bindings are. The default is Korean.

## [0.45.1] — 2026-09-29

### Changed

- **Upgraded the "DUELS" logo typography**: all three screens — the opening screen, the login screen, and the start menu — now use the tactical-FPS-style display typeface "Rajdhani" (Google Fonts) for the logo instead of the body text's Pretendard. The login/menu logo size was increased from 38px to 46px, and the subtle gold backlight (drop-shadow) and ground shadow that used to appear only on the opening screen were added there too for more depth — the Korean body typeface is unchanged.

## [0.45.0] — 2026-09-29

### Added

- **Early access — pay to unlock a weapon before its release date**: clicking a weapon that still has a release countdown (e.g. POWERGUN, FLAME THROWER, SCYTHE) in the shop now goes straight to the payment screen (Toss Payments) instead of waiting out the remaining time. The price is that weapon's gem price × 50 KRW (e.g. a 300-gem weapon costs 15,000 KRW) — the server computes the amount itself, since letting the client report the price would allow cheating. **This feature is also subject to the delayed-rollout rule, so it only appears after the post-release wait time has passed.**

## [0.44.1] — 2026-09-29

### Fixed

- **Fixed a bug where switching accounts from an admin account without logging out would also hand the other account the new version early** (discovered by the user hitting it in practice): the login response only set a cookie when the account was the admin account and did nothing otherwise, so if an admin-login cookie was still around, it carried over and applied to the next account too. Now every login/signup explicitly clears the cookie when the account is not the admin.
- **Fixed a bug where the "delayed version rollout" would skip a stage if releases happened back to back** (per user feedback: "after waiting 1 hour, it should become 15 minutes" — v0.43.0 → v0.44.0 → v0.44.1 were supposed to appear in sequence, but v0.44.1's 15-minute timer got stacked on top before v0.44.0's 1-hour wait had even finished, so v0.44.0 was skipped and users jumped straight to v0.44.1.

## [0.44.0] — 2026-09-29

### Added

- **New slot-1 weapon "MINIGUN"**: 300-round magazine, 5 body / 8 head damage, 0.1s delay per round, 5s reload. Built a dedicated first-person model with a Gatling-style cylindrical bundle of barrels. Not a scope (aim-down-sights) weapon. Costs 400 gems, purchasable in the shop starting September 30 at 9 PM — **for regular users, this release itself is also subject to v0.43.0's "delayed version rollout" rule and only appears an hour after release.**

## [0.43.0] — 2026-09-28

### Added

- **Delayed version rollout + rollout countdown**. During that time, a "Next update in: h:mm:ss" countdown appears next to the version display in the start menu and HUD. **The admin account skips this wait via its login cookie and always gets the latest version.** See [2. 개발/2. 릴리스 절차.md](./2.%20개발/2.%20릴리스%20절차.md), "새 버전이 실제 플레이어에게 적용되는 시점" ("When a new version actually reaches real players") for details.

## [0.42.6] — 2026-09-28

### Removed

- **Removed the starting gem grant for new accounts**: creating an account used to grant 50 gems immediately; it now starts at 0. The first weapon has to be earned through daily quests or weapon quests.

## [0.42.5] — 2026-09-26

### Balance

- **RIFLE**: per-shot delay 0.3s → 0.13s (buff).

## [0.42.4] — 2026-09-26

### Changed

- **Changed the default secondary-action key from Q to F**: now that every weapon's offensive special attack has been removed, the only things left on this key are "non-attack" functions like SCYTHE's dash and MEDIKIT's precision heal, so the label was also renamed from "Special Attack" to "Secondary Action." Anyone who had already rebound this key in the Settings screen keeps their custom binding — only the default changes.

## [0.42.3] — 2026-09-25

### Removed

- **Also removed HANDGUN's special attack**: following the slot-1 weapons, HANDGUN's "fire 5 rounds at once" was removed too — pressing Q now does nothing on HANDGUN. SCYTHE's "movement ability" (dash) stays, since it's a mobility tool rather than a combat special attack.

## [0.42.2] — 2026-09-25

### Balance

- **RIFLE**: reload time 2.5s → 2s (buff), per-shot delay 0.25s → 0.3s (nerf).
- **BURST RIFLE**: reload time 2.8s → 2.3s (buff), gap between rounds "within" a burst 0.255s → 0.18s (buff).
- **SNIPER**: reload time 4.2s → 3.8s (buff).

## [0.42.1] — 2026-09-25

### Removed

- **Removed all special attacks from slot-1 (primary) guns**: removed them from RIFLE ("next 8 rounds deal double damage"), BURST RIFLE ("instantly fire 9 rounds"), SNIPER ("next round deals double damage"), RPG ("fire two rounds instead of one"), PAINTBALL GUN ("next round deals triple damage"), and FLAME THROWER ("3 seconds of invincibility"). Pressing Q on a slot-1 gun now does nothing. Always-on effects that aren't special attacks — SNIPER's scope kick, RPG's explosion knockback and launch (rocket jump) — are unaffected. Slot-2 HANDGUN and slot-3 SCYTHE special attacks are unaffected. Also cleaned up the now-unused related code (invincibility / damage multiplier / one-shot-vs-two-shot logic).

## [0.42.0] — 2026-09-25

### Added

- **Dedicated first-person model for SPRAY**: replaced the reused HANDGUN model. Since it's a "spray" weapon that fires 4 pellets per trigger pull, it was modeled after a sawed-off shotgun (short, stubby body + a single thick barrel).

## [0.41.0] — 2026-09-25

### Added

- **Added a new top rank, "Pro," to the rank system**. The former top rank, Duel, now has the same 3-tier structure as other ranks (4800–5999), with the tier-less Pro newly added above it. Reflected in the matchmaking range, the rank badge (a platinum-white octahedron, shown with a gold ring instead of tiers), and the opponent-range table.

### Changed

- The rank badge's "tier-less gold ring" indicator moved from Duel to Pro (since Duel now has tiers).
- **Raised the admin account's rank floor from Duel (4800) to Pro (6000)**: now that Duel has a 1/2/3 tier structure, the admin landed exactly at the "Duel 1" starting point, which made its progress display "0/400" — indistinguishable from a new account's "Bronze 1 (0/100)" (per the feedback "Duel 1 looks the same as Bronze 1") — raising it to the true tier-less top rank (Pro) fixed this.

## [0.40.1] — 2026-09-25

### Changed

- **Changed SCYTHE's special attack to dash toward the aim direction**: it used to always launch straight up; now it launches in the direction the camera is facing (including pitch) — look up and it launches up, look forward and it launches forward.
- **Replaced SCYTHE's first-person model with a "grim reaper's scythe" style**: switched to a long black shaft with a large, sharply curving blade. The original model reused a simple ring (TorusGeometry), which left the tip blunt — it was rebuilt the same way as KARAMBIT (a Shape + Extrude where the outer and inner curves meet at a point to form an angle), giving it a sharp point.

## [0.40.0] — 2026-09-25

### Added

- **New slot-3 weapon "SCYTHE"**: left-click is a normal melee attack (30 damage), and the special attack (Q) triggers a "movement ability" that launches the player straight up from where they stand (reuses the same physics as RPG's rocket jump, 3s cooldown). Built a dedicated first-person model with a curved blade at the end of a long shaft. Costs 40 gems, purchasable in the shop from 3:30 PM the day after implementation.

## [0.39.0] — 2026-09-25

### Added

- **New slot-3 weapon "WARHORN"**: pressing the fire key instantly raises the user's own move speed by +15 for 8 seconds, then it's unusable again for 30 seconds (no ammo concept). The buff persists even if you switch weapons. Built a dedicated first-person model shaped like a curved horn held to the mouth. Since it deals no damage, it's excluded from weapon quests. Costs 50 gems, purchasable in the shop from 10 PM three days after implementation.

## [0.38.0] — 2026-09-25

### Added

- **Settings screen (key rebinding)**: added a "Settings" button to the start menu. Each action — move, jump, slide, fire, aim (scope), reload, special attack, and place C4 — shows a description and its currently bound key, and clicking it lets you rebind it to any key (fire/aim also accept mouse buttons). A key already used by another action can't be reused, and there's a "Reset to Defaults" button. Rebindings are stored in this browser, not on the account. The controls reference at the bottom of the start menu also updates to match the actual bindings.

## [0.37.2] — 2026-09-24

### Changed

- **"Find 1v1 Match" now teleports to the match map immediately, regardless of whether a match has actually been found**: removed the previous two-step flow ("Searching… wait screen → match found → click to enter") — clicking "Find 1v1 Match" now teleports to the match map instantly (per the request "teleport immediately regardless"). While waiting for an opponent, the player can freely walk around the map (firing disabled, with a "Waiting for opponent…" notice), and the round starts immediately in place once a match is found. There is no way to leave the queue while waiting — pressing Esc does not cancel the wait, it only shows a "Click to keep waiting" notice (per the decision to prevent leaving).

## [0.37.1] — 2026-09-24

### Changed

- **Expanded the click area for entering a found 1v1 match to the whole screen**: previously only a small "Click to Enter" button was clickable; the entire match-found screen is now clickable so clicking anywhere enters immediately, reducing friction (per the request "enter immediately").

## [0.37.0] — 2026-09-24

### Added

- **Skin system + KNIFE's "KARAMBIT" skin and RIFLE's "AK47" skin**: built a brand-new cosmetic (skin) system that didn't exist before. Skins are entirely separate from weapons, so stats (damage, range, reload time, etc.) never change — only the first-person model's appearance changes. Skins are bought in a separate "Skin Shop" screen apart from the Weapon Shop; buying one equips it immediately, after which the same button toggles between equip/unequip. KARAMBIT (100 gems) gets its silhouette from an inward-curving hook blade plus a finger ring at the end of the handle instead of a straight blade — the blade shape went through several redesigns based on feedback: a uniform-thickness torus arc → a tapered cone chain going from a thick base to a sharp tip (with spheres filling the seams) → a thin crescent filled by drawing both the outer blade curve and the inner spine curve together (with base/thickness tweaks) — but it still read as "just a hook." The inner curve was removed entirely, letting the shape return straight from the sharp tip to the handle, finally settling on a thick wedge that fills in the entire concave space the hook wraps around. AK47 (100 gems) is distinguished from the stock RIFLE, which is all metal and plastic, by a wooden stock, handguard, and grip, plus a curved banana magazine that sweeps forward toward the bottom. A purchased skin is kept permanently (no need to buy it again), and unequipping was fixed to delete the key entirely instead of leaving it set to null — leaving it null tripped the server's "equippedSkins values must be strings" validation, silently failing the entire profile save every time a skin was unequipped (found via the feedback "buying it once shouldn't require buying it again")

## [0.36.4] — 2026-09-23

### Changed

- **Expanded the start-menu panel to fill the screen**: replaced the fixed pixel width (960px) with a viewport-relative 94vw × 92vh (capped at 1500px max on extra-large monitors). Content that overflows vertically now scrolls within the panel

## [0.36.3] — 2026-09-23

### Changed

- **Enlarged the start-menu panel**.

## [0.36.2] — 2026-09-23

### Changed

- **Recomposed the start-menu background music to feel more like an actual "game tune"**: based on feedback that the arpeggio simply moving up and down through chord tones over a plain kick-snare beat felt flat, raised the tempo from 120 to 140 BPM (re-tuning the total length to 9 loops to stay around 1 minute), and replaced the lead with a one-bar riff that has rests and varied note lengths (RIFF_SIMPLE/RIFF_FULL). Each lead note layers two slightly detuned square waves for the thick synth tone typical of 8-bit game music, and a short echo is applied only to the riff for a lingering tail. The bass now uses a syncopated pattern over an eighth-note grid, and the drums add an extra kick on the "and" of beat 3.5 for more drive

## [0.36.1] — 2026-09-23

### Balance

- **Lowered daily quest rewards to 1 gem each**: all three daily quests (play 3 matches, win 1 match, get 5 headshots) previously rewarded 20/30/20 gems; all three are now 1 gem each — the daily gem cap drops from 70 to 3. Weapon quests (every 2 days, 1/5/ 10/25 gems per kill milestone of 5/10/25/50) are unchanged

## [0.36.0] — 2026-09-23

### Added

- **Added KNIFE to slot 3 (release timer: 3 days later at 11 PM)**: 30 gems, +10 move speed while held, 50 damage on a frontal stab, **150 damage on a backstab**. Range, angle, and attack delay aren't specified in the doc, so they were matched to FIST. A backstab registers when the angle between the direction the opponent is facing and the "opponent → me" direction is 120° or more (i.e. the opponent's back is to me) — practice-mode bots are hardcoded to always face the player every frame, so this condition can structurally never be met against them, meaning backstabs only happen against 1v1 opponents (whose actual facing direction is synced) (a known limitation in scope). A landed backstab shows "BACKSTAB -150" on screen in the same emphasized style as a headshot. Also built a dedicated first-person model with a long, thin blade and gripped handle

## [0.35.0] — 2026-09-23

### Added

- **Dedicated first-person model for PAINTBALL GUN**: replaced the reused RIFLE model with a dedicated model that shows off its identity as "the gun that shoots paint" — a dark green boxy body distinct from the military rifles, a yellow hopper for holding paintballs, and a silver CO2 tank behind the grip. Since the hopper isn't a detachable magazine, the reload magazine animation doesn't apply to it (same reasoning as FLAME THROWER)

## [0.34.0] — 2026-09-23

### Added

- **Start-menu background music**: while the menu is open (off during matches), a roughly 64-second track loops seamlessly. For the same reason as the opening sound effect, no external audio is used — it's composed and synthesized directly with the Web Audio API (per the request "have music play on the menu screen too, something more elaborate and longer, about a minute, and looping"). A G-major I–vi–IV–V (G–Em–C–D) progression runs 4 bars at a time across 8 loops, and each loop varies its arrangement — from a pad-and-bass-only intro, to a climax where drums and a lead arpeggio join in, and back down before building again — so the 60 seconds never feel like the same pattern on repeat. To make the loop seams line up perfectly, the whole track is pre-rendered once into a buffer via OfflineAudioContext and then played back natively as a loop. It shares an AudioContext with the opening sound effect, so once audio is unlocked during the opening, the menu doesn't need to unlock it again — and if it's still blocked, a small 🔊/🔇 button in the menu turns it on manually

## [0.33.0] — 2026-09-23

### Added

- **Opening screen**: on first opening the game, a "DUELS" title covers the whole screen for 3 seconds before clearing to reveal the login screen (or, if already logged in, whatever comes next). It's a multi-stage sequence — a fast-settling white flash kicks things off, letters drop in one by one over a softly breathing backlight, rotating and bouncing into place, ending with a point of light that spreads out sideways from the center (refined via the request "make it flashier"). The title text also scales up to as large as 168px depending on screen width. A sound effect plays alongside it, synthesized on the spot with the Web Audio API rather than any external audio file — a deliberate choice to avoid copyright issues entirely. It started as a simple 4-note arpeggio, then was rewritten as a roughly 2.5-second piece after feedback asking for something "more musical" — now featuring a kick-plus-noise hit, a soft bass drone (pedal tone), a dynamic 6-note fanfare motif (each note paired with a harmony a third below), and an echo (delay) tail on the final chord. Playback is only ever attempted once, right as the opening appears — under the browser's autoplay policy, if there's been no interaction with the page yet (true for most first visits), it's silently blocked rather than retried later on a click — triggering music suddenly on, say, the login screen after the opening has already cleared would feel more jarring. Because autoplay at that point is blocked on most first visits, a small "🔊 Turn Sound On" button briefly appears on the opening screen in that case (or when the result can't be determined within 400ms). Clicking it counts as a genuine user action, so playback always succeeds from inside that handler

## [0.32.0] — 2026-09-23

### Added

- **SNIPER scope kick**: for SNIPER only, firing a round while aiming (X) kicks the scope off from the recoil. Holding X (even with browser key repeat) does not re-engage the scope — it has to be released and pressed again to scope back in. No other gun is affected

## [0.31.0] — 2026-09-23

### Added

- **Circular scope view**: aiming with X (for guns with a zoomFov) used to just narrow the field of view; now the whole screen is covered in black with a circular hole in the middle, like actually looking through a scope lens. The hole size is inversely proportional to zoomFov, so a high-magnification gun like SNIPER has a narrower hole

## [0.30.0] — 2026-09-23

### Added

- **Dedicated first-person model for SNIPER**: replaced the reused RIFLE model with a dedicated model distinguished by a longer, thinner barrel, a muzzle brake, and a large scope on top (including objective and ocular lenses)

## [0.29.0] — 2026-09-23

### Added

- **Weapon quests**: separate from daily quests, per-weapon kill quests that reset every 2 days. Each cycle randomly picks 2 weapons (determined by account + cycle start date, so it survives a refresh), and getting 5/10/25/50 kills with that weapon rewards 1/5/10/25 gems respectively — only one milestone is shown at a time, and claiming it advances to the next. MEDIKIT can't score kills so it's excluded; everything else, including FIST, GRENADE, and C4, is included. Since PvP kill notifications don't carry weapon info, the weapon is approximated as "whatever last landed a hit before the kill"

## [0.28.0] — 2026-09-23

### Added

- **Added an XP fill animation to the results screen**: the match results screen used to just show "+25 EXP" as text; now it includes an XP bar that actually fills from its pre-match position by the amount earned. If a level-up occurs, a two-stage animation plays — the bar fills to 100%, shows "LEVEL UP!" and resets to 0%, then fills again for the new level's share

## [0.27.0] — 2026-09-23

### Added

- **Admin account's rank is always at least Duel**. If it actually has more points than that, it keeps them (a floor, not a ceiling)

## [0.26.0] — 2026-09-23

### Added

- **Matchmaking penalty for leaving mid-ranked-match**: leaving a 1v1 ranked match mid-combat via Esc (on top of the existing 0-XP penalty) now blocks the next "Find 1v1 Match" queue entry for a time — 5 minutes on the 1st offense, 30 minutes on the 2nd, 1 hour on the 3rd, and 2 hours from the 4th onward. Leaving practice mode (bots) is unaffected by this penalty. While the button is locked, the remaining time counts down on screen, and the penalty persists across logout/login (stored server-side the same way as XP/rank points)

## [0.25.1] — 2026-09-22

### Changed

- **Repositioned the "Ranked" button**: it used to sit alongside Patch Notes; now Weapon Shop and Patch Notes sit side by side on top, with Ranked taking a full-width row underneath

## [0.25.0] — 2026-09-22

### Added

- **3D rank-tier models + a "Ranked" button**: added a differently-colored octahedron model for each of the 9 ranks (Bronze through Duel) — tiers 1–3 are distinguished by the number of orbs underneath, and tier-less Duel by a gold ring. The rank score bar, which used to always be visible on the menu, moved into a panel that only opens via a (slightly larger) "Ranked" button next to Patch Notes, and the tier model now appears above the score bar inside that panel

## [0.24.1] — 2026-09-22

### Changed

- **Removed the gun-lift motion during reload**: lifting the entire gun up to the center of the screen so the magazine was fully visible actually looked unnatural ("why is the gun lifting up?"). The gun now just dips slightly forward in its normal position, and the goal of keeping the magazine/rocket/cylinder fully visible throughout the reload was dropped — it may clip off the edge of the screen at times now, but it's closer to how an actual gun reloads

## [0.24.0] — 2026-09-22

### Added

- **Sliding**: pressing Shift while moving (grounded + WASD input) locks in the current direction and slides — starting at 1.8x normal speed and linearly decaying to normal speed over 0.55 seconds (roughly 5.9m of slide). Pressing Jump (Space) cancels it immediately and jumps as usual. It's ignored/auto-cancelled while standing still, airborne, or when the ground drops away mid-slide

## [0.23.2] — 2026-09-22

### Fixed

- **Fixed the reload magazine actually never being visible on screen**: the previous version (v0.23.1) added an animation of the magazine dropping out and being reinserted, but the gun's default on-screen position (bottom-right corner) overlapped with the magazine's own downward motion, so it was always off-screen in practice ("no, it's the same as before"). The gun-lift amount is now capped at the point where the body stays on screen, and for weapons where that's not enough, the magazine's mount position itself was raised so the magazine is actually visible during reload

## [0.23.1] — 2026-09-22

### Changed

- **Made the reload motion look like an actual magazine swap**: it used to be a single motion of the whole gun dipping down and coming back up; now each weapon has its actual magazine (or the equivalent part) drop out and get reinserted. RIFLE, BURST RIFLE, HANDGUN, and DOUBLE HANDGUN drop their magazine downward and out, then a new one slides up; RPG's rocket slides out of the tube and a new one slides in; POWERGUN (a revolver) swings its cylinder out to the side and back. Weapons without a magazine concept, like FLAME THROWER, keep their existing motion

## [0.23.0] — 2026-09-22

### Added

- **Dedicated first-person model for BURST RIFLE**: replaced the reused RIFLE model with a dedicated model distinguished by a shorter, carbine-length body, a 3-hole muzzle (for the 3-round-burst concept), a dot sight, and a vertical foregrip

## [0.22.3] — 2026-09-22

### Fixed

- **Fixed FLAME THROWER's effect covering the whole screen + re-tuned its range**: the cause wasn't the range but the flame-stream cylinder's orientation being reversed, so its wide end was right in front of the camera (distance 0) — flipped it so the narrow end sits at the muzzle (camera) and the wide end sits at the far edge of the range. While at it, also increased the range back to 12 after feedback that the 8 set in the previous version felt "too short"

## [0.22.2] — 2026-09-22

### Fixed

- **Fixed FLAME THROWER to actually be a close-range weapon that breathes fire**: it was an invisible unlimited-range hitscan; now it's limited to range 8 (similar to FIST's melee range of 7), and an actual flame-stream effect shoots out in front while firing. After the user actually tried it and found the effect excessive, its radius and opacity were lowered

## [0.22.1] — 2026-09-22

### Changed

- **DOUBLE HANDGUN now fires from its left and right barrels alternately**: with each shot, the muzzle flash effect now comes from whichever gun just fired (left → right → left…), and only that gun receives the slight backward recoil kick. The damage logic is unchanged — only how the first-person model represents it

## [0.22.0] — 2026-09-22

### Added

- **Added DOUBLE HANDGUN to slot 2 (release timer: tomorrow at 10 AM)**: 40 gems, 100-round magazine (50 loaded at a time), 6 body / 10 head damage, 0.14s per-shot delay — a rapid-fire dual-pistol setup. Following the same pattern as POWERGUN and FLAME THROWER, it becomes purchasable the day after the instruction time (2026-09-22 21:55 KST) at 10 AM the next day, 2026-09-23 10:00 KST, and the admin account can buy it early. Also built a dedicated first-person model holding two small handguns, one in each hand

## [0.21.0] — 2026-09-22

### Added

- **Patch Notes screen**.

## [0.20.1] — 2026-09-22

### Fixed

- **Built dedicated first-person models for POWERGUN and FLAME THROWER**: POWERGUN was missing a viewmodel mapping entirely and was actually showing the FIST model by mistake — fixed with a model that has a thicker, longer barrel than a regular handgun with a visible revolver cylinder, held in both hands. FLAME THROWER, which had been temporarily borrowing the RIFLE model, got a dedicated model with a fuel tank, hose, thick nozzle, and a glowing red ignition ring

## [0.20.0] — 2026-09-22

### Added

- **Admin account can pre-purchase upcoming weapons**.

## [0.19.0] — 2026-09-22

### Added

- **Added FLAME THROWER to slot 1 (release timer: 22 hours later)**: 300 gems, 100 flame units (fixed 10 damage regardless of hit location, 0.15s delay per flame unit). Instead of a clip/reserve setup, it's **a single resource that auto-regenerates by 10 every 3 seconds while not firing**, so there's no R-key reload. Its special attack grants 3 seconds of invincibility where HP can't drop below 1 (20s cooldown). Following the same pattern as POWERGUN, it becomes purchasable in the shop 22 hours after implementation (KST 2026-09-22 23:00), with a live countdown shown until then

## [0.18.0] — 2026-09-22

### Added

- **Added POWERGUN to slot 2 (release timer: 3 days later)**: 75 gems, 4-round magazine, a high-damage low-capacity sidearm with 50 body / 100 head damage. Purchasable in the shop starting 3 days after implementation (midnight KST 2026-09-25) — until then, the shop button shows a live "Nd HH:MM:SS" countdown instead of a price and purchase is blocked, then it automatically switches to purchasable the instant the time passes, with no refresh needed

## [0.17.4] — 2026-09-22

### Fixed

- **Fixed the game screen not filling the window after switching to fullscreen**.

## [0.17.3] — 2026-09-22

### Changed

- **Widened the menu/shop/matchmaking screen panels**: they used to be narrow, tall boxes floating small in the center of the screen (e.g. the start menu at 460px); widened them considerably (start menu 780px, shop 620px, with login, results, and matchmaking screens enlarged too) — wider screens also mean fewer line wraps in the guidance text

## [0.17.2] — 2026-09-22

### Changed

- **Clicking the start menu to begin a match now also switches to fullscreen**: the canvas itself already filled the browser window, but that didn't cover the whole computer screen including the browser tab/address bar. Now the same click that requests pointer lock (a user gesture) also requests fullscreen — if already fullscreen or the browser doesn't support it, it silently does nothing (not a required feature)

## [0.17.1] — 2026-09-22

### Changed

- **Polished the overall UI to feel more premium**: switched the font from the system default to Pretendard (a Korean UI standard typeface used by Toss, Naver, etc., via CDN). Increased text sizes broadly (e.g. the start-menu title from 32px to 38px, the round countdown from 96px to 116px), and added translucent blur (backdrop-filter), shadows, and rounded corners to panels like the menu, shop, matchmaking, and results screens for more depth. XP/rank/quest bars switched from a flat color to a gradient, and buttons got a slight lift effect on hover. The color palette (dark background + gold accents) stayed the same — repeated values were consolidated into CSS variables to make future tweaks easier

## [0.17.0] — 2026-09-22

### Added

- **RPG explosion effect + launch**: an explosion effect now briefly grows then fades wherever a rocket detonates (direct hit or ground impact). Anyone inside the blast radius — including **the shooter themself** — gets launched into the air and falls back down under gravity — shooting the ground right in front of yourself deals no damage (per the global no-friendly-fire rule) but still launches you, making a "free rocket jump." On the opponent's side, due to the hit authority model, only practice-mode bots actually get launched (1v1 opponents remain unaffected, same as before)

## [0.16.1] — 2026-09-22

### Changed

- **Changed RPG from a hitscan to an actual projectile**: it used to resolve instantly along the aim line; now a rocket actually flies out and detonates on the spot when it hits an opponent or the ground (reusing the same projectile-hit path as GRENADE, but unlike GRENADE, it still reloads normally). Even without a direct hit, anyone within the explosion radius takes splash damage. Also built a dedicated first-person model with a rocket loaded in the launch tube (replacing the borrowed RIFLE model)

## [0.16.0] — 2026-09-22

### Added

- **Added RPG and PAINTBALL GUN to slot 1**: actually implemented RPG (25 gems, 40 body / 80 head damage, special attack fires 2 rounds on the next trigger pull with each round's damage reduced by 20) and PAINTBALL GUN (350 gems, 30 body / 40 head damage, special attack triples the damage of the next round). RPG also has a knockback effect on hit, but since 1v1 opponents run on a self-authoritative position model, only practice-mode bots are actually knocked back.

## [0.15.1] — 2026-09-21

### Fixed

- **Fixed Esc-leave-during-combat defeat handling not actually triggering**.

## [0.15.0] — 2026-09-21

### Added

- **Defeat handling (0 XP) for leaving mid-combat via Esc**: leaving via Esc while a round is actually in progress (active) now immediately records that match as a loss with 0 XP — harsher than a normal loss from fighting to the end (25 XP), to discourage leaving. In 1v1, rank points are also deducted using the same criteria as a normal loss. This doesn't apply to pressing Esc to check the shop during the 10-second weapon-select window between rounds — it only applies while the round is active. Leaving in ways where code doesn't keep running afterward, like closing the tab, is out of scope for now

## [0.14.0] — 2026-09-21

### Added

- **10-second weapon selection before each round**: moved weapon loadout selection from the start menu into the countdown before each round starts (extended from 3 to 10 seconds). This window appears while pointer lock is still active, so pressing 1/2/3 picks a slot and pressing the same key again cycles through that slot's weapons (skipping locked ones) — the actual first-person gun model updates the moment you pick. A panel showing the current loadout is also shown on screen at the same time
- **Split the weapon shop into its own screen**: buying a locked weapon and equipping it used to be the same button; now they're separate. The "Weapon Shop" button in the start menu opens a screen for purchasing only (no equipping) — actually equipping happens in the weapon-select window above

## [0.13.1] — 2026-09-21

### Changed

- **Changed reloading to a magazine + reserve ammo model**. Once reserve ammo runs out, you can only fight until the rounds left in the magazine are used up, with no more reloads possible. The HUD ammo display also changed to "magazine / reserve" format (e.g. `20 / 40`)

## [0.13.0] — 2026-09-21

### Added

- **Reload motion**: while reloading, the first-person weapon now shows a motion that dips down (deepest at the midpoint) and comes back up, timed to the actual reload duration. This is separate from the existing subtle downward idle pose while waiting between rounds, so the two blend together naturally when they overlap

## [0.12.1] — 2026-09-21

### Changed

- **Rank progress bar**: replaced the small rank badge on the profile bar (which only showed text like `Bronze 1`) with a dedicated progress bar below the level/XP bar. It visualizes how far along the current rank tier you are toward promotion (e.g. `50 / 100`) the same way the XP bar does. Duel (the top tier) has no next tier, so it always displays as a full bar.

## [0.12.0] — 2026-09-20

### Added

- **Rank system**: "Find 1v1 Match" is now a ranked match. The 9 ranks from Bronze to Duel (25 tiers total) are shown on the profile bar, and matchmaking only looks for opponents within ±2 of the player's rank (the server queries the DB directly, so opponents can't fake their rank). The match results screen shows win/loss rank points (e.g. +22 RP, ranging from -29 to +45 depending on the tier gap with the opponent). Rank points never drop below 0. Practice matches against bots don't count toward rank. Seasons and a Duel leaderboard are out of scope for now

## [0.11.0] — 2026-09-20

### Added

- **Walkable 3D lobby**: logging in no longer drops you straight into a match — you now start in a walkable waiting area first. There's no combat or rounds there (firing is auto-disabled) and only movement is available; pressing **Enter** starts a practice match against bots right there. 1v1 matches still go through Esc → "Find 1v1 Match" as before. After a match ends, players don't return to the lobby — they go straight into the next round (the lobby only appears once per session)
- **Remodeled the third-person character into a human shape**: bots and 1v1 opponents used to be just a body capsule and a head sphere; arms and legs were added to make them look human. The hit-detection zones (body, head) are unchanged, so damage logic wasn't touched — the limbs are purely cosmetic and sway slowly to suggest walking.

## [0.10.1] — 2026-09-20

### Fixed

- **Fixed BURST RIFLE firing only one round and cutting off on a short click**: releasing the mouse partway through a 3-round burst left the remaining rounds unfired — because it was handled the same way as other "hold to fire" guns. Now, even a single short click fires the trigger once, and the rest of the burst automatically finishes firing ("tat-tat-tat") even after the mouse is released

## [0.10.0] — 2026-09-20

### Added

- **Gem purchases (Toss Payments widget integration)**: the "Charge" button on the profile bar lets players pick a package of 10/50/100/300 gems (1 gem = 200 KRW) and pay for it for real. The amount is always computed and stored server-side first, and gems are only granted if payment confirmation matches that stored value — the client can't tamper with the amount. Payment results are shown on a separate page.

## [0.9.0] — 2026-09-20

### Added

- **Show the current 1v1 queue/match player count in the start menu**: "Currently waiting/in a 1v1 match: N players" now appears below the version display, refreshing every 5 seconds. It's the sum of the matchmaking queue and active rooms tracked by the server — practice mode (bots) has no server connection so it isn't counted

## [0.8.0] — 2026-09-20

### Added

- **Show time remaining until daily quest reset**: above the daily quest list in the start menu, a countdown to the next reset (midnight KST) now updates every second as `HH:MM:SS`

## [0.7.1] — 2026-09-20

### Fixed

- **Fixed BURST RIFLE being plain full-auto instead of a real "burst"**. Added a new firing mode that fires 3 rounds "tat-tat-tat" (0.255s apart), then pauses 0.6s before the next burst — distinct from SPRAY's simultaneous-pellet mode.

## [0.7.0] — 2026-09-19

### Added

- **1v1 real-time match (PvP)**: "Find 1v1 Match" in the start menu now matches with another logged-in player for a real-time match. Matching uses a simple rank-less first-come queue, and the server just relays messages between the two clients — the hit authority model is "trust the client, and only you can reduce your own HP." Practice mode against bots is still available, and the menu lets you choose between the two
- **Connecting from another device**: the server was already open to connections on all network interfaces; now starting the server also prints the LAN address other devices on the same Wi-Fi can use to connect

### Fixed

- **Fixed the server crashing on WebSocket auth failure**. Switched to an ASCII message

## [0.6.1] — 2026-09-19

### Fixed

- **Fixed the dev server continuing to cache old files so code changes didn't show up in the browser**: if anything had previously been served from the same port (8080), leftover cache/ service workers hid the new code, which showed up as working in incognito but not in a regular window. Added a cache-prevention header to server responses, and added code that clears any leftover service worker/cache on page load

## [0.6.0] — 2026-09-19

### Added

- **Added SPRAY to slot 2 (secondary weapon)**: a second sidearm costing 5 gems. Introduced a new firing mode (pelletsPerShot) that fires 4 pellets simultaneously per trigger pull — 60-round total magazine, loaded 20 at a time, 0.6s reload, 8 body / 15 head damage. It doesn't have a dedicated 3D model yet, so it temporarily reuses the HANDGUN model

## [0.5.0] — 2026-09-19

### Added

- **Tune constants directly via a config file**. Only the keys that are set override the defaults, and it works safely even if the file is missing or only partially filled in

## [0.4.0] — 2026-09-19

### Added

- **Account/login (required)**: on first connecting, a login/create-account screen now appears first. Creating an account or logging in with a username/password takes you to the start menu.
- Claude Code now decides the next version itself every time it carries out a user instruction, and once the user says OK to that version, it proceeds straight to committing without asking again

### Changed

- Only a session token is kept in the browser
- **Changed the daily quest reset basis from the device's local time to midnight KST (Korea Standard Time)**: resets now always happen at the same time regardless of the device's timezone setting. The server makes the final call, and the client double-checks against the same basis

- **Grant 1 gem per level gained**: previously, the design decision was "leveling up does not grant gems" — this was reversed. If a match causes multiple level-ups at once, gems are granted for each level gained, and the match results screen shows "Level Up! Lv.N (+N💎)"

### Balance

- **Tuned slot-1 gun fire rates**: RIFLE and BURST RIFLE felt too slow, so they were buffed, and SNIPER was nerfed to compensate — per-shot delay: RIFLE 0.5s → 0.25s, BURST RIFLE 0.4s → 0.255s, SNIPER 0.9s → 1.5s

### Fixed

- **Fixed the magazine starting full at the beginning of a round**: RIFLE started with the full 60-round magazine, making the "rounds loaded per reload" rule (20 rounds) meaningless.

## [0.3.0] — 2026-09-19

### Added

- **Growth/economy system (M3)**: level/XP, gems, weapon purchases, and daily quests are now saved in the browser, so progress persists after a match ends
  - Matches now grant XP on completion (50 for a win / 25 for a loss) — a level-up is shown on the results screen
  - **The start-menu weapon buttons now double as a shop**. BURST RIFLE (💎30), SNIPER (💎65), MEDIKIT (💎200), and GRENADE (💎10) are locked and show a price; clicking checks if you have enough gems and buys + equips it on the spot. The default weapons (RIFLE, HANDGUN, FIST, C4) remain free as before
  - **3 daily quests**: play 3 matches (💎20), win 1 match (💎30), get 5 headshots (💎20), resetting at local midnight. The menu shows a progress bar and a "Claim" button
  - New users receive 50 starting gems
- **Added 2 new slot-1 weapons**: BURST RIFLE (15/25 damage per shot, special attack instantly fires 9 rounds), SNIPER (60/150 damage, special attack doubles body damage on the next shot — headshots excluded)
- **Added 2 new slot-3 utility items**: MEDIKIT (left-click for a quick 20 HP heal / Q for a careful 50 HP heal, shared charge once per round), GRENADE (75 damage on a direct hit, 3 per round, follows an arcing trajectory)
- **Weapon-select screen in the start menu**: slot 1 (RIFLE/BURST RIFLE/SNIPER) and slot 3 (FIST/MEDIKIT/GRENADE) are now chosen via buttons before a match starts. Once chosen, that weapon is locked in for the match, and pressing 1/2/3 during play only "switches" between slots — you can't pull out a weapon you didn't select
- **Added 1 new map — a sniper map**: no central dividing wall, and longer spawn-to-spawn distance, favoring long-range weapons. Switch to it from the base map with the M key in the menu
- **Adjustable bot difficulty**: 3 tiers (Easy/Normal/Hard), varying accuracy, headshot chance, move speed, and fire interval. Switch with the N key in the menu
- **Dedicated first-person model for MEDIKIT**: added a model of a white box with a red cross, held in both hands (it previously borrowed the HANDGUN model temporarily)
- **Added X (aim/scope) to all guns**: holding it narrows the field of view per weapon (RIFLE 55°/BURST RIFLE 50°/HANDGUN 60°/SNIPER 20°, default 75°), and mouse sensitivity lowers by the same ratio. Has no effect on FIST, MEDIKIT, or GRENADE
- **Damage numbers on hit**: hitting an opponent briefly shows a damage number over the crosshair — headshots are shown large in orange, body shots in white (health bars are still hidden)

### Balance / Changed

- **Hid the opponent's health bar**: the HUD only shows your own health. A deliberate design decision to make players fight by feel rather than calculating exactly how much health the opponent has left

### Fixed

- Fixed the screen appearing to freeze with no response in browsers/environments without WebGL support — WebGL support is now checked before starting, showing the reason and a fix if it's unavailable
- **Fixed the opponent bot's head being buried inside its body and invisible**: the body capsule and head sphere shared the same center axis, but the capsule's radius was wider, so its rounded top completely enveloped the head, hiding the headshot zone from view. Narrowed the body radius so the head clearly sticks out above the body

## [0.2.0] — 2026-09-05

### Added

- **First-person hand/weapon models (viewmodel)**: RIFLE, HANDGUN, and FIST are now shown on screen along with hands. Includes recoil, muzzle flash, walking sway, and lowering the gun on reload. Drawn in a dedicated scene overlay so it never clips through walls
- **Round-start countdown (3 seconds)**: added a delay after spawning so bullets don't start flying immediately, showing 3 → 2 → 1 → Start! in the center of the screen
- **Match results screen**: a screen with the final score and a "Play Again" button appears when a match ends
- **Map cover objects**: added crates, pillars, and cover walls. Low crates (height 6) can be jumped onto
- Opponent bots now hold a gun too, so it's possible to read which way they're facing

### Changed

- **Lowered move speed**.
- **Holding left-click now fires continuously**: it used to fire once per click.
- **Increased FIST's range from 3.5 to 7**, and relaxed the hit check to within a 45° cone — previously it was practically impossible to land a hit
- Replaced collision detection from an eye-height sphere to a full-body box. Fixed passing through objects lower than eye level with your body, and low ledges (1.5 or under) no longer snag movement
- Bots no longer pass through cover, and hold off firing and approach instead when their line of sight is blocked

### Fixed

- **Fixed the game not actually ending when a match finished**: the results banner disappeared after 4 seconds, leaving controls locked. In particular, once Esc released the mouse lock, even the restart shortcut (Enter) was blocked, leaving players completely stuck. The results screen now stays up, and Enter/the button restart the match regardless of mouse-lock state
- Fixed bullets passing through walls and cover — the firing raycast was ignoring map objects
- Fixed defeated opponents remaining standing (they now disappear on death)
- Fixed placed C4 surviving into the next round's wait period and detonating there

## [0.1.0] — 2026-08-30

The first playable prototype. Implemented a first-person shooter that runs directly in the

### Added

- First-person movement/look/jump/collision (WASD, Space, pointer lock)
- A basic map: red/blue spawn zones, a wall passable only through the center
- 3 weapon slots: RIFLE, HANDGUN, FIST, plus the always-available gadget C4 (G key)
- Implemented magazine/reload/per-shot delay/location-based damage/special attack (Q)
- Practice-mode opponent bot AI (1v1)
- Round/match rules: 1-minute limit, first to 3 points wins, higher HP wins on timeout
- HUD: health bar, timer, score, weapon/ammo display
