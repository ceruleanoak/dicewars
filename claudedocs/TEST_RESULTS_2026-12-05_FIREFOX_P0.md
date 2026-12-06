# Test Results: P0 Pass, Firefox macOS (2026-12-05)

**Plan:** `TEST_PLAN_MENUS_GRAPHICS_SETTINGS.md`
**Build:** `main` @ `3c11993` **plus uncommitted working-tree changes** in `reloaded/main.js` (the alliance duration is now `ceil(activePlayers/3)`).
**Harness:** firefox-devtools MCP. Synthetic canvas mouse events (`mousemove`, `mousedown`, `mouseup` at page coords). Served over `http://127.0.0.1`.
**Viewport:** VP-02, 900×900. `nume/deno` = 900/840. 7 players.
**Config:** No saved config (defaults: Dark ON, Anim ON, Sound OFF, Redeploy ON, Alliances ON).

## Summary

| Result | Count | Cases |
|--------|-------|-------|
| PASS | 5 | ST-01, ST-02, MN-05, MN-08, GR-24* |
| FAIL (expected, bug open) | 13 | ST-03, ST-04, ST-05, ST-06, ST-07, ST-10, ST-15, MN-03, MN-14, TM-20, TM-21, TM-22, GR-03, GR-10, VP-02 scroll |
| FAIL (**new**) | 1 | NEW-1: alliance duration 0 / stale player stats (from the uncommitted change) |
| Not run | — | Chrome, Safari, and all MB/device cases (no harness for them here) |

*GR-24 was observed only at DPR 2, and no seams were seen. It was not tested at fractional DPR.

**Exit criteria:** not met. Every P0 case except ST-01 and ST-02 fails on Firefox.

## P0 Cases

### Settings hit-testing (R-3, BUG-03)
I scanned rows by clicking the toggle column every 10 units in board space, from y=150 to y=620.

| Drawn row | Drawn y | Hit zone (y) | Clicking the drawn row does |
|-----------|---------|--------------|-----------------------------|
| Dark Mode | 200 | 180–220 | toggles Dark Mode ✅ |
| Animations | 260 | 240–280 | toggles Animations ✅ |
| Sound | 350 | **300–340** | nothing ❌ |
| Volume slider | 410 | **370 (365–395)** | nothing ❌ |
| Dice Redeployment | 500 | **420–460** | toggles **Alliances** ❌ |
| AI Alliances | 560 | **480–520** | nothing ❌ |

- **ST-01 PASS**, **ST-02 PASS**
- **ST-03 FAIL**: the drawn Sound control is dead. Clicking empty space above it toggles Sound.
- **ST-04 FAIL**: the drawn slider is dead. The hidden zone at y≈380 works: middle gives 0.50, right gives 0.99. The left edge is exclusive (`>`), so a click exactly at the left edge does nothing.
- **ST-05 FAIL**: clicking Redeployment toggles Alliances.
- **ST-06 FAIL**: the drawn Alliances row is dead.
- **ST-07 FAIL**: gaps at y 300–340 and 420–460 toggle Sound and Redeployment.
- **GR-14 FAIL** (seen on screen): the "Volume: N%" label sits below the slider bar. The label uses the default top baseline, while the slider is centred on y.

### ST-10: Cancel with no saved config (BUG-07) — FAIL
Toggle Dark → Cancel. Afterwards `GameConfig.darkMode=false`, the body is `#eeeeee`, the canvas is `#ffffff`, and nothing is stored. The light theme stays active after Cancel.

### ST-15 / MN-03: label and font leaks (BUG-05, BUG-06, BUG-17) — FAIL
- "SAVE & START" overflows its button. The button also returns to the title, not to the start of a game.
- After Settings → Cancel, the title's first button reads **"SAVE & START"** (it should read START).
- The copyright text is drawn in **51px Anton**, leaked from "GAME SETTINGS".
- Light theme: the player-count labels are `#cccccc` on white. This fails GR-01 contrast (not measured, obvious).

### MN-14: Click END TURN under the diplomacy overlay (BUG-04) — FAIL
With the overlay open, a click at END TURN's position called `btn_func[4]` (I instrumented it; it fired once). The buttons stay visible and hit-testable under the overlay. DIPLOMACY and END TURN are also drawn on top of the 85% black scrim.

### TM-20: Attack ally → attack enemy at 300 ms (BUG-01) — FAIL
The battle started (`battle_dice`). At 706 ms (= 1000 − 300), the stale `setTimeout(start_man)` reset the state to `first_click`. Results:
- The battle never resolved, and both areas were unchanged.
- The battle panel (both dice sets and the "19" sum) stays frozen over the status row until the next battle.

### TM-21: Propose → CLOSE → attack at 1.5 s (BUG-02) — FAIL
The battle started. At 392 ms (= 2000 − 1600), the 2 s auto-close `start_man` aborted it. The board was unchanged. This happens whether or not the AI accepts. In this run the AI rejected the proposal.

### TM-22: Attack ally → END TURN at 300 ms (BUG-01 variant) — FAIL
END TURN went into the redeploy phase. At 713 ms, `start_man` pulled the player **back to the attack phase**, with END TURN showing again and the redeploy phase lost. Counts: `start_redeploy` ×1, `start_man` ×1, `start_supply` ×0. Pressing END TURN again gives a second redeploy phase in the same turn.

## Other Observations

- **GR-03 FAIL (BUG-09)**: in dark mode, "1. Click your area…" is `#000` on `#202020`.
- **GR-10 FAIL (BUG-18)**: DIPLOMACY and END TURN overlap vertically (see screenshot).
- **BUG-20 confirmed at VP-02**: `scrollHeight` is 959 against a 900 viewport, so the page scrolls.
- **MN-05 PASS**: YES and NO are labelled correctly on a fresh load. **MN-08 PASS**: END TURN and DIPLOMACY appear.
- **TM-02 data point** (Anim ON, 7p, round 0→1): the 6 AI turns took 21.1 s in total. Per turn: 0.26 / 1.5 / 8.0 / 1.6 / 5.5 / 4.0 / 0.26 s.

## NEW-1: Alliance duration is 0 on round 0, and diplomacy stats are stale

**Severity:** high. It comes from the uncommitted `main.js` change.

`player.area_c` and `player.dice_c` are only recomputed inside `game.com_thinking()` (`game.js:476-489`), which runs during AI turns. When the human moves first in round 0, every player's `area_c` is 0. So:
- `activePlayers` = 0, `duration = ceil(0/3)` = **0**.
- The diplomacy subtitle reads "(0 turns)". An accepted alliance is stored as `turns_remaining: 0`, and the status shows "Allied with P5 (0 rounds)".
- The diplomacy boxes show "**0 dice**" for every player (this display is pre-existing). The "territories" figure is `area_tc`, the largest connected group, not the total number of areas.
- The `isDominant` check in `start_man` (`main.js:760-765`) uses the same stale `dice_c`, so DIPLOMACY is never greyed out on a human-first round 0.

In round 1, after the AI turns had run, the subtitle correctly read "(3 turns)".

**Suggested fix direction:** recompute the counts before using them. Either pull the counting loop out of `com_thinking` into its own `game.count_players()` and call it from `start_player`, or count from `game.adat` directly.
