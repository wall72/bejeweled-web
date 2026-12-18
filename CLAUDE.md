# Bejeweled — project notes

Series game (Summing / FruitsNINE / SameGame / Lights Out / Rush Hour /
Sokoban): keep the bright series look, `logic.js` + tests, vanilla JS UI,
localStorage keys prefixed `bejeweled.`, Apps Script leaderboard, PWA,
GitHub Pages via Actions.

Rules that must not drift:

- 8x8 board, 60 seconds. Normal = 7 gem types, Hard = 8. Records rank by
  score descending, per mode. Scoring: (10 per cleared gem + match bonus)
  x cascade level; match-4 bonus 40, match-5 bonus 100 (+50 per extra gem).
  The formula is stated in README and How to Play; keep all three in sync.
- Dealt boards have no initial matches and at least one possible move
  (`generateBoard`); a dead board auto-shuffles with a notice. Hint is
  3 per game and highlights a real possible swap.
- Apply state immediately; CSS animation only decorates each cascade step
  and must never block mode switches (generation counter guards async steps).
- Ship a real PNG `apple-touch-icon.png` (180x180) in the repo root, linked
  with the per-game query `?v=bejeweled2` for both apple-touch-icon and
  rel=icon (Safari favorites cache icons per domain; SVG/data-URI ignored).
  Include the PNG in the workflow cp list and the service worker shell.
- Bump `CACHE` in `sw.js` in the same commit whenever a shell file
  (index.html, styles.css, config.js, logic.js, game.js, manifest, icon)
  changes, and update the e2e cache-version expectation with it. This
  includes deployment-config-only changes such as leaderboard URL injection.
- `config.js` ships with an empty `leaderboardApiUrl`; the real Apps Script
  URL goes in the `LEADERBOARD_API_URL` repository variable, never in git.
