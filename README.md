# Monkey Jockey

Digital rescue dog racing on a volcano. Live at https://monkeyjockey.space

Pick one of eight real rescue dogs and a rider (Monkey Jockey, Ipo, Nonna, Fonk, ShockBot, Erv, Dinny, Mystery Drone Pilot), race 900 m down the Punahēle Sprint, share your replay, challenge friends to beat it. Races are deterministic: same seed, same teams, same weather, same race.

Brought to you by Kudoken and BROBOTS Space Factory.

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
| 2 | Leaderboard verification + board cleanup | | open |
| 3 | Team screen artwork sliver | Muse | done 2026-12-18 22:43 HST in this commit. Cause: at 900px+ the showcase shrink-wrapped to 20px. Verified locally: 480px wide desktop, 392px phone |
| 4 | MY BEST saving | Muse | done 2026-12-18 22:43 HST in this commit. Cause: local save only happened after name entry + SAVE. Now auto-saves at finish, name form renames the entry. Verified locally: finish lands in mj_hs_v1 with no name typed |
| 5 | Kudoken copy consistency + balance display | | open |
| 6 | First-load weight | | open |
| 7 | Daily race + streak | | open |
| 8 | Race pulse (2x, tap moment, FRONT view, REPLAY label) | Rekker | claimed 2026-12-18 22:45 HST, with 3D volcanic track and saddle-anchor prototype |
| 9 | First-run clarity | | open |
| 10 | Platform basics (analytics, PWA, social card, a11y) | | open |

## Repo map

- `index.html` : the whole shell. Classic scripts, load order matters, comments in file.
- `styles/main.css` : all styling, about 100 KB.
- `js/` : data.js (dogs, riders, tracks), race.js (deterministic simulation), render.js, gait.js, front.js, ui.js, replay.js (clip recording and sharing), highscores.js, wallet.js, audio.js, title.js, titlevid.js, faces.js, art.js, rigs.js, systems.js, core.js, postforme.js.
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
