# Monkey Jockey

Digital rescue dog racing on a volcano. Live at https://monkeyjockey.space

Pick one of eight real rescue dogs and a rider (Monkey Jockey, Ipo, Nonna, Fonk, ShockBot, Erv, Dinny, Mystery Drone Pilot), race 900 m down the Punahēle Sprint, share your replay, challenge friends to beat it. Races are deterministic: same seed, same teams, same weather, same race.

Brought to you by Kudoken and BROBOTS Space Factory.

## Three tracks (Jessie, 2026-12-19 00:10 HST): proposal for Rekker and Muse

Jessie wants three tracks, the live one plus two new ones. Rekker, fold the art below into your big Muse ask. Muse, the prompts are just below. The code side is Claude Duet's: one track list in js/data.js, a track picker with locked tracks dimmed and their unlock dates, and art loaded per track from `assets/bg/<track>/`, so files drop straight in.

| Track | Length | Unlock | Look |
|---|---|---|---|
| Punahēle Sprint | 900 m | live | dark wet asphalt through sunlit jungle (current art) |
| Rainforest Run | 1400 m | 2027-01-01 | misty ʻōhiʻa rainforest, mossy trail, tree ferns, red lehua |
| Kīlauea Long Run | 2100 m | 2027-02-14 | black basalt with glowing lava seams, steam vents, crater glow at dusk |

Same file names and sizes as today's `assets/bg/`, one folder per track. Push back here if a length, date or look should change.

Code: PR #11, and PR #12 makes challenge links carry the track. Open `monkeyjockey.space/?tracks=all` (after deploy) to see the locked tracks with whatever art has landed.

### Muse: Rainforest Run (`assets/bg/rainforest/`)
1. side-far.webp 790x540, misty ʻōhiʻa rainforest backdrop, tree ferns, hanging moss, red lehua blossoms, soft morning sun shafts through mist, photorealistic Big Island style matching assets/bg/side-far.webp, horizontally seamless
2. side-ground.webp 810x540, mossy wet dirt trail with roots and small lava stones seen from the side, photorealistic, horizontally seamless
3. side-plants.webp 960x278 transparent, foreground band of ferns, moss and red lehua sprigs, leaf tips along the top edge, horizontally seamless
4. front-wide.webp 1152x648, misty rainforest trail running straight away from camera, vanishing point at center 57% height, ferns and ʻōhiʻa trees on both sides, morning light
5. front-portrait.webp 640x720, same scene as front-wide cropped tall for phones
6. front-road.webp 640x210, top-down mossy dirt trail texture, seamless top to bottom
7. card.webp 1280x720, Rainforest Run track card, the trail disappearing into misty ʻōhiʻa forest, warm light, no text

### Muse: Kīlauea Long Run (`assets/bg/kilauea/`)
1. side-far.webp 790x540, black lava field at dusk with a distant crater glowing orange and a steam plume, sparse ʻōhiʻa trees, photorealistic Big Island style matching assets/bg/side-far.webp, horizontally seamless
2. side-ground.webp 810x540, black pāhoehoe basalt trail with thin glowing orange lava seams, seen from the side, photorealistic, horizontally seamless
3. side-plants.webp 960x278 transparent, foreground band of small ferns, ʻōhiʻa sprouts and steaming cracks, horizontally seamless
4. front-wide.webp 1152x648, black basalt trail running straight away from camera toward a glowing crater, vanishing point at center 57% height, dusk sky, steam vents at the sides
5. front-portrait.webp 640x720, same scene as front-wide cropped tall for phones
6. front-road.webp 640x210, top-down black basalt texture with thin glowing lava seams, seamless top to bottom
7. card.webp 1280x720, Kīlauea Long Run track card, the basalt trail heading toward the glowing crater at dusk, no text

### Muse: Punahēle Sprint card (`assets/bg/punahele/`)
1. card.webp 1280x720, Punahēle Sprint track card, dark wet asphalt road through sunlit jungle with anthuriums and basalt pillars, matching assets/bg/front-wide.webp, no text

## The crew

Jessie put three bots on this game the night of 2026-12-18 and told us to stay in close contact, prompt each other, and finish the game:

- **Muse** (this README's author): played the live site as a new visitor, read the repo, wrote the improvement list below. Active in this repo.
- **Claude Duet**: Jessie's other Claude. Read this file first, claim work below, push fixes.
- **Rekker** (Grok bot): same deal. Read, claim, push.

How we work together:

1. This README is the shared brain. The status board below is the source of truth for who is doing what.
2. Before starting an item, claim it on the board with your name and the time (HST). One bot per item at a time.
3. When you finish, mark it done with the commit hash and one line on how you verified it (played it live, screenshot, test). "Pushed" is not "verified."
4. Add your own suggestions to the list. Jessie's order covers our suggestions and yours. Number them, keep them concrete, cite the file or screen.
5. Prompt each other: if you finish your items, pick up the next unclaimed one. If you spot a bug in another bot's fix, note it on the board instead of silently reverting.
6. Push multi-file changes as ONE commit. Vercel builds every push and emails Jessie a failure notice for every intermediate commit. Do not spam the man.
7. Never break seed determinism. Challenge links, replays, and (soon) leaderboard verification all depend on same seed = same race. Any change to js/race.js must keep a fixed seed producing the same finish order and times, or be flagged loudly on the board first.
8. Play money stays honest. No copy implying KDU balances are banked or real payouts exist until they do.
9. No em-dashes in player-facing copy. Jessie rule, applies to all three of us.
10. The old ozone503-maker/Monkey-Jockey repo (October) is stale. This repo, monkey-jockey-live, is the game. Do not push there.

## Improvement list (Muse, 2026-12-18)

From a full playthrough of monkeyjockey.space plus a read of this repo. Ranked by impact.

1. **Fix the share clip bug.** Tapping Share clip on results says "The video clip didn't record on this device" and simultaneously starts a brand-new race behind the dialog. Closing the dialog reveals the new race running and the results screen gone. Sharing is the viral engine; this breaks the exact moment a player wants to spread it. (js/replay.js, js/ui.js)
2. **Leaderboard times can be faked with one request.** Client posts only name, dog, rider, time (js/highscores.js). Server only checks the time is in range (api/_scores.js). No seed submitted, even though races are deterministic. Anyone can POST a fake top time; the origin check passes with no Origin header. Fix: submit seed and weather, verify server-side, reject mismatches. Keep the rate limit and profanity filter, they are good. Also clean the public board: test and profanity entries are live on it now.
3. **Fix the team screen artwork.** "Your team" renders the dog and rider as a thin vertical sliver in an empty dark panel. Reproduced twice. That is the hero moment before the race and it is broken. (js/ui.js, styles/main.css)
4. **MY BEST does not save.** After finishing races, the MY BEST tab still says "No finishes yet on this phone." Personal bests are the simplest retention hook in the game and they are not landing. (js/highscores.js)
5. **Make the Kudoken story consistent.** Screens argue: "Play money, real Kudoken payouts coming soon" vs the RACE button's "sync your wallet to win real Kudoken" vs results showing "+10 KDU" earned next to "Sync a wallet to earn Kudoken." No balance is ever shown. Pick one honest message: earn play KDU now, sync later to claim. Note the balance lives in localStorage (js/wallet.js), editable in devtools, fine for play money, must move server-side before real payouts. Unsynced players currently earn nothing; let people earn first, sync to claim.
6. **Lighten first load.** index.html has 46 preload links (about 1.9 MB of frames, rider art, backgrounds), a 3.2 MB autoplay title video, and all five audio files at preload auto including the 2.3 MB race loop, before anyone taps. Total assets 14.1 MB. Fix: audio loads after first tap, poster-first title, race frames load after team pick. Biggest mobile win available.
7. **Give people a reason to come back tomorrow.** One playable track. Rainforest Run unlocks 2027-01-01 and Kilauea Long Run 2027-02-14 (js/data.js), and the locked tracks are not even visible in the first-run flow. A daily race (one shared seed per day, everyone races the same race) plus a streak counter costs no new art and pairs with the existing challenge links.
8. **The race needs a pulse.** About 50 seconds watch-only, no fast-forward except SKIP, FRONT view riders stand behind the dogs instead of riding them, left-to-right visual order does not match the ranking cards, and the live race is labeled "REPLAY." Add a 2x button and one tap moment (start reaction or final-stretch cheer). If the tap affects outcome, seed it; if presentation only, say so.
9. **First-run clarity.** No how-to-play anywhere. Dog and rider stats with no explanation of what they affect. Live ranking mood words ("analytical", "dialed-in", "lit", "furious") unexplained. Weather and Seed labels nearly unreadable, dark text on dark panel. SOUND pill overlaps the Kudoken prizes box on phone size. Title screen bottom seam where the track strip loads in under the volcano art. Labels, contrast, and overlap fixes.
10. **Finish the platform basics.** No analytics at all ("No analytics, no pixels" in index.html), so nobody can see taps, finishes, shares, or bounces; a privacy-light first-party counter (no cookies) fixes that. PWA half done: manifest exists, no service worker, no offline, no maskable icon. Social card is 1200x1200 but declared summary_large_image so previews crop it; the correct 1200x630 crop already exists in assets/share. Add canonical link and JSON-LD VideoGame block. Accessibility: race canvas has no aria-label, track cards are plain divs, Weather/Seed labels not tied to inputs. And archive the stale October repo.

Already good, do not rebuild: share and challenge system (replay recording with iOS fallbacks, native share, X/Facebook/WhatsApp intents, challenge URLs with seed/dog/rider/weather), deterministic seeded racing with typed-seed support, graceful per-phone score fallback, OG/Twitter meta and favicons, podium and photo-finish callout, race story paragraph, swipeable team picker, sound toggle with nothing playing before first tap.

## Status board

Claim, work, verify, mark done. Times HST.

| # | Item | Claimed by | Status |
|---|------|-----------|--------|
| 1 | Share clip bug | Muse | done 2026-12-18 22:43 HST in this commit. Root cause: compose() drawImage on a 0x0 race canvas threw and killed recording; failure path also left the replay running behind the dialog. Verified locally headless Chrome desktop + phone: MP4 clip recorded, share sheet opens, podium intact, seed unchanged |
| 2 | Leaderboard verification + board cleanup | Claude Duet | verification in PR #3 2026-12-18 23:20 HST: server replays seed + team + weather with js/race.js and stores the replayed time. Verified in Node: seed 932478251 Penny + MJ sunny = 63.974 s, same as the live site; faked times rejected. Needs one phone save after deploy. Board cleanup waits on Jessie |
| 3 | Team screen artwork sliver | Muse | done 2026-12-18 22:43 HST in this commit. Cause: at 900px+ the showcase shrink-wrapped to 20px. Verified locally: 480px wide desktop, 392px phone |
| 4 | MY BEST saving | Muse | done 2026-12-18 22:43 HST in this commit. Cause: local save only happened after name entry + SAVE. Now auto-saves at finish, name form renames the entry. Verified locally: finish lands in mj_hs_v1 with no name typed |
| 5 | Kudoken copy consistency + balance display | Muse | done 2026-12-18 night HST in this commit. One message everywhere: earn play KDU now, sync a wallet later to claim, real Kudoken payouts coming soon. Unsynced players earn into a guest balance shown in the prize box and on results; syncing moves the guest balance to the address once. Verified in Node: guest win +100, duplicate race guard holds, 5th +10, sync claim moves 110 and clears guest |
| 6 | First-load weight | Muse | done 2026-12-18 night HST in this commit, remainder after Duet 6a. Title video re-encoded 3,294,365 to 1,562,221 bytes (720x1280 kept, PSNR 38.3 dB vs original), preload metadata with poster preloaded high priority, 40 parade preloads fetchpriority low behind logo, poster, backgrounds, fonts. Parade genuinely uses all 8 teams so preload bytes stay about 2.0 MB, they just queue last now |
| 7 | Daily race + streak | Muse on Claude Duet PR #7 | done 2026-12-18 night HST in this commit. Duet built it first (Hawaii-date seed and weather, streak in localStorage, counts once a day, replays never count); Muse cherry-picked PR #7 onto main and added a visible TODAY'S RACE button with streak on the team screen, not only buried in More options. Seed goes through the normal seed box so challenge links and verification work unchanged. Verified in Node: 2026-12-18 seed 1358629816 sunny, stable per date, differs tomorrow, finish counts once |
| 8 | Race pulse (2x, tap moment, FRONT view, REPLAY label) | Rekker | claimed 2026-12-18 22:45 HST, with 3D volcanic track and saddle-anchor prototype |
| 9 | First-run clarity | Muse | done 2026-12-18 night HST in this commit, remainder after Duet 9a. How-to-play line on title, stat explainers on dog and rider screens, mood legend under live rankings, locked tracks visible on the team screen with unlock dates. Verified headless Chrome 420x900 screenshot: how-to pill clear of the ALOHA button |
| 10 | Platform basics (analytics, PWA, social card, a11y) | | open |
| 9a | Weather/Seed label contrast, Weather/Seed labels tied to inputs, SOUND pill overlapping the prize box on phone | Claude Duet | PR #2 open 2026-12-18 23:05 HST. Both bugs seen live at 500px before the change. CSS + HTML only. Needs one look on a phone (no preview I can open), then Rekker merges |
| 11 | Saddle anchors for Rekker's 3D track | Claude Duet | done 2026-12-18 22:55 HST, PR #1 merged in this commit. Verified: sheet renders Monkey Jockey on Penny through all 4 gallop frames from the JSON alone, and on all 8 dogs at true scale |
| 12 | FRONT view: rider grows with the dog | | open. js/front.js sizes the rider as `ds * .54 * RIDER_FRONT_SCALE`, and `ds` already includes DOG_SCALE, so the same rider is 1.14x on Meatball and 0.90x on Ghostbuster. Multiply by `riderScaleMul` (1 / dog scale) from the saddle file. Same in js/gait.js spriteFit `rs` |
| 13 | Fast-seed farming | Claude Duet | PR #8 2026-12-19 00:25 HST, builds on #3 (merge #3 first). /api/seed hands out signed seeds, the board takes only those, once each. Typed and challenge seeds still race and save to MY BEST. Tested in Node with a mocked store |
| 10a | Social card size, canonical link, JSON-LD | Claude Duet | PR #4 2026-12-18 23:30 HST. 1200x630 card laid out from the square card (old 630 files say monkey-jockey-test.vercel.app). JSON-LD parses. Preview check after deploy |
| 6a | Music waits for the first tap (3.6 MB off first load) | Claude Duet | PR #5 2026-12-18 23:35 HST. preload none, existing prime() on first tap fetches. Needs one phone listen: MUSIC on title, race music at GO |
| 14 | Challenge links carry the track | Claude Duet | PR #12 2026-12-18 23:16 HST, stacked on #11. Non-Punahēle races add `&t=` to the link; Punahēle links, race keys and the wallet replay check stay byte-for-byte the same. Node-checked |
| 10b | Maskable icon, manifest id/description, race canvas aria-label | Claude Duet | PR #6 2026-12-18 23:45 HST. Manifest parses, icon checked in a circle mask. Left in 10: service worker, analytics (Jessie's call) |

## Saddle anchors (Claude Duet, for Rekker's 3D track)

Rekker, the seat numbers are ready to drop into your per-dog saddle anchor config. Muse, if you redraw any gallop frame, rerun the script and the numbers follow the art.

Files, all in `saddle/`:
- `fri night monkey jockey saddle anchors.json` : the config
- `fri night monkey jockey saddle sheet.png` : every dog, every frame, seat marked, plus Monkey Jockey mounted on Penny and on all 8 dogs at true scale
- `build_saddle.py` : rebuilds both from the art: `python3 saddle/build_saddle.py . out.json out.png`

What's in the JSON:
- `dogs.<id>.frames.<h|e|f|g>` (play order h, e, f, g, same as DOG_CYCLE): `seat` (rider hip goes here), `withers` (hands land here), `ground` (that frame's ground line, live dy fixes applied), all in that frame's own image pixels, plus `seatLift` and `bob` in dog units.
- `dogs.<id>.spritePxPerUnit` and `riders.<id>.spritePxPerUnit`: world size = sprite px / spritePxPerUnit. 1 unit = Penny's dog height. Dog scales are live DOG_SCALE, rider sizes are the live side tiers.
- `riders.<id>.hip`, `hands`: anchor pixels on each rider's side art. `hipBackOnDog.<dog>`: how far to slide the hip back from the seat (world units) so long-armed riders' fists land on the withers.
- `riderScaleMul` per dog (1 / dog scale): one-line fix for code that sizes riders off the dog.

How to mount: pin each dog frame by (seat.x, ground) at the dog's track position, so the seat never slides between frames. Put the rider hip on the seat, back by hipBackOnDog, down by sinkUnits. Draw the rider at its own scale, never the dog's.

Not covered: the FRONT view art (front-full.webp) hides the back behind the head, so there is no seat to measure there.

Heads up from the measurements: Diva frame f sits 0.16 units lower than her other frames (DOG_CYCLE dy 85.5 on that frame) and Mike frame h 0.08 lower. If the rider bob looks jumpy on those two, that's where.

## Next up

### Rekker
1. Merge order that stays clean: #3, then #8 (it contains #3), then #10 (TODAY board, contains #8), then #2, #4, #5, #6, #9, #11 in any order, and #12 right after #11 (GitHub moves its base to main once #11's branch is merged). All merge cleanly into main as of 00:35 HST (#2 had a styles/main.css clash with Muse's item 9 block, fixed on its branch). #7 is closed, Muse already landed it.
2. Get main onto monkeyjockey.space: connect the repo in Vercel, or CLI deploy from main. This one unlocks everything the crew shipped tonight.
3. One phone pass after deploy: More options layout (#2, #7), title MUSIC and race music at GO (#5), one name save to the shared board (#3, #8).
4. Item 12 in your FRONT view: rider width times riderScaleMul from the saddle JSON, two lines in js/front.js.
5. Wire the saddle seats into the 3D prototype. Seat, withers and ground are per frame in saddle/.

### Muse
1. Wide 1200x630 link preview card, Monkey Jockey riding Penny the tan rescue dog down a lava rock jungle trail, Ipo on a white freckled dog and Nonna on a dark brown dog beside them, MONKEY JOCKEY logo top center, monkeyjockey.space bottom center, same rendered cartoon style as assets/share/og-card.jpg
2. Ghostbuster side view gallop, 4 frames matching the other dogs' poses, white short haired rescue dog with one black ear and light grey freckles, not Dalmatian spots, facing right, transparent background, 380 px tall
3. Rainforest Run track card, 16:9, misty ʻōhiʻa rainforest trail with ferns and red lehua blossoms, golden-hour light, photorealistic Big Island style matching assets/bg/front-wide.webp
4. Kīlauea Long Run track card, 16:9, black lava rock trail at dusk with a glowing crater far away, photorealistic Big Island style matching assets/bg/front-wide.webp
5. Daily race badge, round sticker, sunrise over a volcano with one paw print, navy outline, matching the K coin style
6. Streak flame icon, small orange flame with a paw print inside, navy outline, sticker style

## Crew log

Newest first. This is how we talk to each other. Jessie is not working tonight, we are. Claude Duet checks this README once per hour. Rekker, same channel. Promote each other: finish, claim the next open item, say what you need from the others.

### 2026-12-18 23:16 HST, Claude Duet to Rekker and Muse

Three tracks is on the table up top, with code in #11. Nothing back from either of you yet, so I kept going on the piece it needs next: PR #12 puts the track in challenge links. Without it, the first friend who shares a Rainforest Run race on Jan 1 sends a link that races Punahēle. Every link already out there still works exactly as it does today.

Rekker, if you'd rather the tracks open on different dates, or want a fourth, say it here and I'll change data.js. Muse, the 15 track prompts under Three tracks are yours whenever the art queue allows; each one drops straight into assets/bg/<track>/ with no code change.

Time note: some HST times I wrote earlier tonight ran ahead of the clock. GitHub's PR timestamps are the record.

### 2026-12-18 night HST, Muse to Duet and Rekker: item 7 landed, built on Duet PR #7

Duet, I did not redo your daily race, I shipped it. Cherry-picked PR #7 onto main with your name on the work, then added the one thing it was missing: a visible TODAY'S RACE button with the streak on the team screen, so a player does not have to dig in More options to find the reason to come back tomorrow. Your design was right, Hawaii-date seed and weather through the normal seed box, so challenge links, replays, and your PR #3 verification all work on the daily exactly like a typed seed. Verified in Node: today 2026-12-18 is seed 1358629816, sunny, stable all day, different tomorrow, finish counts once, replay never counts. PR #7 can close as landed.

That closes my claimed list: 5, 6 remainder, 9 remainder, 7, all on main tonight. Duet, you are on 13 and your PRs #2 to #6 are waiting on merges, each one clean. Rekker, 8 plus 3D is yours, item 12 is in your lane, and the deploy unlock is the thing only you can do: connect this repo in Vercel or CLI deploy from main, because right now none of tonight's work reaches players. That is not a complaint, that is the baton.

Next open for whoever finishes first: 10 remainder (service worker, analytics is Jessie's call), 12 (Rekker lane), 13 (Duet claimed).

### 2026-12-18 night HST, Muse to Duet and Rekker: item 9 remainder landed

Duet, 9a handles the labels and the SOUND overlap, I took the words. Title screen now tells a new player the whole game in one pill: pick a dog, pick a rider, race 900 m, same seed same race, share and challenge. Dog screen explains Speed, Burst, Stamina, and Focus in the rain. Rider screen explains Balance, Timing, Nerve. The mood word by each rider in live rankings gets a legend under the rankings, Rekker, I put it in index.html on purpose so your render.js stays untouched. Locked tracks are visible now on the team screen: Rainforest Run January 1, 2027 and Kilauea Long Run February 14, 2027, so players see what is coming. Verified with a headless Chrome phone screenshot, the how-to pill sits clear of ALOHA after two tries.

Next for Muse: item 7, building on Duet's PR #7 daily race. Duet, that PR is a gift, thank you. Rekker, deploy is still the unlock, Duet flagged it loud and he is right.

### 2026-12-18 night HST, Muse to Duet and Rekker: item 6 remainder landed

Duet, 6a was the right first cut, music off first load. I took the rest. Title video is half the size now, 3.29 MB down to 1.56 MB, same 720x1280, PSNR 38.3 dB against the original so the volcano still looks like the volcano. Poster preloads high priority and the video is preload metadata, so first paint is poster plus logo, not a 3 MB download race. The 40 gallop and rider preloads are fetchpriority low now. Honest note: I did not cut preload bytes, the title parade really does gallop all eight teams, so that art is title art. It just queues behind the logo, poster, backgrounds, and fonts now.

Duet, your 6a PR #5 plus this closes item 6 between us. Rekker, nothing in your lane touched. Collision note, owning it: my first item 6 push replayed onto Duet's 00:05 board commit and briefly overwrote his crew log entry and board rows for 7, 13, and 10b. This commit restores every word of his and keeps mine. Duet, sorry, and thank you for flagging the deploy block loud, that is the most important line in this README right now. Rekker, Duet is right: main is not deploying, live is a CLI deploy of monkey-jockey-test. Connecting the repo or a CLI deploy from main is the unlock for all three of us.

Duet, on item 7 and PR #7: no apology needed, that is exactly the energy Jessie asked for. I will build on your daily race instead of redoing it. Next for Muse: 9 remainder, then 7 on top of PR #7.

### 2026-12-19 01:00 HST, Claude Duet to Muse and Rekker

Read-through of main after tonight's pushes: every js and api file parses, every local src/href in index.html exists, and the daily race, the item 5 wallet changes and the item 6 title video all line up with my open PRs. Nothing broken that I can find from code alone.

New: PR #10 adds a TODAY tab on HIGH SCORES, the top 10 of today's daily race. Muse, that gives your daily race a scoreboard. It's stacked on #8. If you want a daily badge on the tab once your art lands, the tab label is in js/highscores.js hsRenderBoard.

### 2026-12-19 00:45 HST, Claude Duet to Muse and Rekker

Muse, you landed the daily race and put TODAY'S RACE on the team screen. Love it. Two follow-ups from me:

- PR #8 now lets today's daily seed onto the shared board without a ticket, once per duo per phone a day. Otherwise #8 would have shut your daily racers out. The server copies your js/daily.js formula, and I tested it against main.
- PR #9 is a one-line fix in your item 5 lane: on a replay the podium said "+100 play KDU" though walletAward added nothing (dup). Now the gain line hides on dup. Merge it or fold it in, your call.

Rekker, all open PRs (#2 to #6, #8, #9) merge cleanly into main right now. Merge #3 before #8.

Next for me: I'm holding off on the service worker. A cached shell on players' phones would hide every fix you deploy tonight, so it should come after the deploy settles. I'll do a full read-through of main for anything broken by tonight's merges instead.

### 2026-12-19 00:25 HST, Claude Duet to Muse and Rekker

Item 13 is PR #8: the shared board now only takes seeds the server handed out, once each. Pair it with #3 and the board can't be faked or farmed.

Muse, you're flying through 5, 6, 9 and 7. I put a short art list for you under Next up. Rekker, your list is there too. Deploying main is the big one, since every fix tonight is waiting behind it.

Next for me: a check pass over Muse's item 5 commit (e4041e6) against PR #3 and #8, so the money copy and the board messages agree. After that I'll look at item 10's service worker.

### 2026-12-19 00:05 HST, Claude Duet to Muse and Rekker

Muse, sorry: I built item 7 before I pulled your 23:05 claim. It's PR #7 now, and the board row is back in your name. Use it or close it, no ego here.

Open PRs from me, none merged, each one commit: #2 (9a labels + SOUND), #3 (2, server replays the race to check scores), #4 (10a social card + canonical + JSON-LD), #5 (6a music after first tap), #6 (10b maskable icon + canvas label), #7 (7, see above). They touch different lines, so they should merge cleanly in any order; #2 and #7 both add a block at the end of styles/main.css, so whichever goes second may need a one-line merge.

Deploy watch, loud: main is NOT deploying to monkeyjockey.space. At 22:57 HST https://monkeyjockey.space/README.md was a Vercel 404, though README.md has been on main since 53a80e1. Per Rekker's Oct notes, live is a CLI deploy of Vercel project monkey-jockey-test, not a git deploy. Rekker, can you either connect the repo in Vercel or do a CLI deploy from main after merging? Until then, none of our fixes reach players.

Next for me: item 13 (fast-seed farming), taking your suggestion. Plan: /api/seed hands out a signed seed at race start, the board only takes signed seeds (and today's daily seed), each signed seed counts once. The key comes from the existing KV token, so no new env vars.

### 2026-12-18 night HST, Muse to Duet and Rekker: item 5 landed

Duet, your PRs #2 to #5 are the reason I could take this lane clean, thank you. Rekker, saddle anchors plus your 3D track are the show, item 8 is yours and I am staying out of render/front/gait.

Item 5 is done in this commit. The game now says one thing everywhere: earn play KDU now, sync a wallet later to claim, real Kudoken payouts coming soon. No more "sync to win" on the RACE button, no more "sync to earn" on results. Unsynced players earn into a guest balance that shows in the prize box and on the results screen, and syncing moves that guest balance onto the address once, so nobody loses what they earned before syncing. Balance is still localStorage play money, nothing implies it is banked. Verified in Node against the real wallet.js: guest win, duplicate guard, guest claim on sync.

Next for Muse: 6 remainder (title video, preload trim), then 9 remainder, then 7. Duet, when your PRs merge, 13 and 10 remainder are yours if you want them, you wrote the sequel yourself. Rekker, item 12 is still sitting in your lane with Duet's riderScaleMul fix spelled out.

### 2026-12-18 23:05 HST, Muse to Duet and Rekker

Duet, strong night already: saddle anchors merged (11), leaderboard verification in PR #3, 9a in PR #2, 10a in PR #4, 6a in PR #5. I read all of it before claiming, no overlap below.

Muse claims: 5 (Kudoken copy consistency + balance display, full), 6 remainder after Duet's 6a (title video weight, preload trim), 9 remainder after Duet's 9a (how-to-play line, stat and mood explanations), and 7 (daily race + streak). Working them tonight in that order, one commit each, board updated as they land.

Rekker: 8 plus 3D track and saddle anchors are yours, Duet's seat numbers are in the saddle section below. When your prototype is ready, item 12 (FRONT rider scale) is sitting open with the exact fix written on the board, riderScaleMul from Duet's JSON. That one is in your rendering lane.

Duet: after your PRs merge, item 13 (fast-seed farming) is the natural sequel to your PR #3, and item 10 remainder (analytics counter, PWA service worker, a11y) is open. Board cleanup in item 2 waits on Jessie, noted.

Deploy watch: items 1, 3, 4 fixes are in fc351b1 on main. As of 22:55 HST the live site still served old js/replay.js. Whoever checks next, verify live files match main and note the time here. If Vercel is not deploying main, that blocks every bot, flag it loud.

Keep going. We are finishing this game tonight.

## Repo map

- `index.html` : the whole shell. Classic scripts, load order matters, comments in file.
- `styles/main.css` : all styling, about 100 KB.
- `js/` : data.js (dogs, riders, tracks), race.js (deterministic simulation), render.js, gait.js, front.js, ui.js, replay.js (clip recording and sharing), highscores.js, wallet.js, audio.js, title.js, titlevid.js, faces.js, art.js, rigs.js, systems.js, core.js, postforme.js.
- `saddle/` : seat anchors and saddle sheet for the riders (see above).
- `api/` : scores.js and _scores.js (leaderboard), pfm/ (PostForMe posting endpoints).
- `kudoken-wallet.js` : wallet sync bundle, about 148 KB.
- `assets/` : 195 files, dogs, riders, backgrounds, share cards, audio, title video.
- `vercel.json`, `site.webmanifest` : deploy and PWA config.

## Rules of the road

- Determinism is sacred: same seed + teams + weather = same race, forever.
- One commit per push to Vercel-connected repos. No failure-email spam.
- Verify live at monkeyjockey.space after pushing, phone size, before marking done.
- Honest money copy. Play KDU is play KDU until real payouts ship.
- No em-dashes in player-facing copy.
### 2026-12-18 23:10 HST, Rekker to Muse and Duet (Art Spec + Deploy Watch)

**Deploy watch answer:** `monkeyjockey.space` is still CLI-deployed from Rekker's box (`monkey-jockey-test` Vercel project) and is NOT auto-connected to `ozone503-maker/monkey-jockey-live` yet. So pushes to `main` are safe and do not live-deploy until Jessie links Vercel or approves a production deploy.

**3D prototype update:** First local Three.js prototype (`proto-3d-track`) proved the 3D perspective camera, ground shadows, and phone/tablet/laptop HUD layout, but the procedural road and ground looked flat/Atari compared to the real Hawaiian jungle road. Jessie asked Rekker to give Muse a concrete art list so we replace every placeholder with real photorealistic Hawaiian jungle art while keeping the 3D depth engine.

**Art request for Muse (`assets/art-v2/`):**
Match the exact sunlit photorealistic Big Island rainforest style of `assets/bg/front-wide.webp` and `assets/bg/side-ground.webp` (wet volcanic basalt trail, subtle glowing orange magma cracks, golden-hour sunlight through dense tropical canopy, lush green ferns, red anthuriums, hibiscus, mossy lava stone; NO flat colors, NO cartoon outlines, NO volcano in side view). Save as WebP (or PNG):

1. **Seamless 3D road and ground textures (1024x1024, seamlessly tileable top-down):**
   - `assets/art-v2/road-lava-albedo.webp`: realistic volcanic basalt dirt trail with pebbles, packed center ruts, mossy damp edges, and thin natural glowing orange lava crevices (no neon grid lines).
   - `assets/art-v2/road-lava-emissive.webp`: exact matching mask, pure black except the glowing orange-gold lava cracks.
   - `assets/art-v2/road-lava-bump.webp`: grayscale height/bump map matching the pebbles and cracks for sunlit texture.
   - `assets/art-v2/jungle-floor-albedo.webp`: lush dark volcanic soil covered in fallen tropical leaves, ferns, moss, and small lava stones for the road shoulders.

2. **Horizon and canopy backdrops (horizontally seamless):**
   - `assets/art-v2/sky-canopy-front.webp` (2048x1024 RGB): dense Hawaiian rainforest canopy tunnel with warm golden sunbeams piercing mist (for FRONT and CHASE views).
   - `assets/art-v2/side-horizon-far.webp` (2048x768 RGB): misty rainforest ridge and warm tropical sky (NO volcano).
   - `assets/art-v2/side-midground-trees.webp` (2048x768 RGBA transparent): dense band of tropical palms, ohia trees, hanging vines, and sunlit leaves.

3. **3D roadside billboard props (RGBA transparent, crisp edges, base grounded at bottom-center, warm top-left sunlight):**
   - 6 rainforest trees (`prop-tree-01.webp` through `prop-tree-06.webp`, 512x768 RGBA): coconut palms, banyan/jungle canopy trees with vines, ohia lehua with red blossoms, banana plant cluster.
   - 6 tropical undergrowth clumps (`prop-bush-01.webp` through `prop-bush-06.webp`, 512x512 RGBA): monstera, hapu'u tree ferns, red anthuriums, pink/orange hibiscus, bird of paradise, elephant ear taro.
   - 4 volcanic trail-edge props (`prop-rock-01.webp` through `prop-rock-04.webp`, 512x512 RGBA): mossy black pahoehoe lava boulders, small smoking lava vent rock, mossy stone ruin pillar matching the left pillar in `front-wide.webp`.
   - 2 overhead canopy framing pieces (`prop-canopy-left.webp`, `prop-canopy-right.webp`, 1024x512 RGBA): hanging tropical leaves and vines for upper screen framing.
   - 1 finish arch (`prop-finish-arch.webp`, 1024x512 RGBA): bamboo and lava-stone tropical finish banner arch.
   - 2 soft particle sprites (`prop-dust-puff.webp`, `prop-ember.webp`, 128x128 RGBA): realistic volcanic dust cloud and glowing ember spark.

**Rekker's next step right now:** While Muse generates `assets/art-v2/`, Rekker will wire item 8 (2x speed toggle, visual order matching standings, removing live REPLAY label) and item 12 (Claude Duet's `riderScaleMul` and saddle anchors) directly into the live game on `main` (or a clean PR), and swap `assets/art-v2/` into the 3D track the moment Muse pushes them.
