# Test Results: Layout / Visibility Pass, Firefox macOS (2026-12-05)

**Plan:** `TEST_PLAN_MENUS_GRAPHICS_SETTINGS.md`, section 2 checklist plus the GR cases that can be measured.
**Build:** `main` @ `3c11993` plus uncommitted working-tree changes (same build as `TEST_RESULTS_2026-12-05_FIREFOX_P0.md`).
**Matrix:** VP-01 to VP-06 × dark/light, which is 12 runs. 7 players, Anim ON, Redeploy ON, Alliances ON.

## Method

An injected harness drove the game through every screen in each run:
- title → settings → cancel → title → board confirm → human turn → diplomacy → battle → redeploy → dice picker → game over
- win screen: VP-02 only

On each screen the harness measured the following.

| Measure | How |
|---------|-----|
| Element bounds | Pixel-isolated: each display object is rendered alone and the alpha>24 bbox is read. CreateJS `getBounds()` returns null for the MovieClip buttons, so it can't be used. |
| Contrast | WCAG ratio of the text colour against the median of the real pixels under the text, with the text hidden. Transparent pixels are composited over the canvas CSS background. |
| Text size | font px × stage scale, in CSS px |
| Tap targets | button bbox in CSS px; < 44 fails |
| Overlap | button vs button, element vs status row, MSG vs buttons |
| Edges | off canvas, touching an edge, dice clipped at the top or bottom |
| Turn highlight | does the highlight enclose the current player's status entry |
| Page scroll | `scrollHeight` / `scrollWidth` vs the viewport |

The game-over and win screens were forced with `start_gameover()` / `start_win()`. The harness first hides the leftover buttons, because in normal play game over arrives during an AI turn.

**Limits of the method:**
- The dice picker was skipped in 6 of the 12 runs because no legal redeploy pair existed on round 0. The other 6 runs cover all six viewports.
- Contrast is measured only for canvas Text. Glyphs inside sprites (the status-row dice) are not checked.
- Everything is Firefox at DPR 2. Not tested on Chrome, Safari or real devices.

## Scaling

The canvas is square and sized to the shorter viewport side (`main.js:116-124`). There is no resize handler.

| VP | Viewport | Canvas (CSS px) | Scale | Page scrolls | Unused space |
|----|----------|-----------------|-------|--------------|--------------|
| VP-01 | 1920×1080 | 1080×1080 | 1.29 | **yes, 1139 > 1080** | 840 px wide |
| VP-02 | 900×900 | 900×900 | 1.07 | **yes, 959 > 900** | — |
| VP-03 | 1366×768 | 768×768 | 0.91 | **yes, 827 > 768** | 598 px wide |
| VP-04 | 768×1024 | 768×768 | 0.91 | no | 256 px tall |
| VP-05 | 390×844 | 390×390 | **0.46** | no | **454 px tall (54%)** |
| VP-06 | 844×390 | 390×390 | **0.46** | **yes, 449 > 390** | 454 px wide |

The page overflows by 59 px at every landscape or square viewport. That is the "Previous version (FLASH)" link and the body margins under the canvas (BUG-20). At VP-05, more than half of the screen is an empty black band under a 390 px canvas. Every phone-size failure below comes from the 0.46 scale.

## Results by Checklist Item

✅ = clean in all 12 runs. ❌ = fails. The VP column says where it fails.

| # | Check | Result | VP / theme | Detail |
|---|-------|--------|------------|--------|
| L-01 | DIPLOMACY and END TURN don't overlap | ❌ | all | They overlap by the full button width × 28/24/21/11 CSS px. DIPLOMACY sits at `ypos_mes − resize(60)`, but a button is about 82 units tall (BUG-18 / GR-10). |
| L-02 | Buttons don't cover the status row | ❌ | all | Redeploy **DONE** (`y = resize(750)`) sits directly on the status row: full width × 55/46/40/21 px. It hides 1–2 player entries for the whole redeploy phase. |
| L-03 | Diplomacy CLOSE stays clear of the status row | ❌ | all | The CLOSE tap rect covers the row by 8–22 px. Minor, since the scrim covers the row anyway. |
| L-04 | Battle panel placement | ⚠ by design | all | The panel's background is 360 units tall from `ypos_mes − 50`, so it runs past the canvas bottom and covers the status row at 80% white. It's inherited from the original. The status numbers stay readable (4.16:1). |
| L-05 | Button labels fit | ❌ | all | "SAVE & START" is wider than its button: 205.6 vs 183 px at VP-01 (BUG-05). It persists on the title after Cancel. |
| L-06 | Button labels are correct | ❌ **new** | all | After visiting Settings, the game-over **TITLE** button reads **"CANCEL"**. `start_settings` sets btn5's text (`main.js:1871`) and nothing resets it. Same mechanism as BUG-05. |
| L-07 | Tap targets ≥ 44 CSS px | ❌ | VP-05, VP-06 | Every button is 66–67 × **38–39** px. Diplomacy CLOSE is 74 × **23** px. VP-01 to VP-04 pass. |
| L-08 | Text ≥ 12 CSS px | ❌ | VP-05, VP-06 | MSG **9 px**. Settings labels 11 px, ON/OFF **9 px**. Diplomacy names 10 px, subtitle 9 px, "N territories / N dice" **7 px**, CLOSE 11 px. VP-01 to VP-04 pass. |
| L-09 | Contrast: MSG | ❌ | all dark | `#000000` on `#202020` = **1.29:1** on board confirm ("Play this board?") and human turn ("1. Click your area…") (BUG-09 / GR-03). |
| L-10 | Contrast: MSG, light theme | ❌ | all light | `#aaaaaa` on white = **2.32:1** (title copyright, redeploy prompt, diplomacy, game over). |
| L-11 | Contrast: player-count selector | ❌ | all | Light: unselected `#cccccc` on white = **1.61:1**. Dark: selected `#aa0000` on `#202020` = **2.10:1**. |
| L-12 | Contrast: status-row numbers | ❌ | all | `#606060` on `#202020` = **2.59:1** (dark). On the current player's `#ff9900` highlight = **2.94:1** (both themes). Light theme on white passes. |
| L-13 | Contrast: green controls | ❌ | all | Settings "ON" white on `#00aa00` = **3.11:1**. Dice picker: unselected white on `#00aa00` and selected `#00aa00` on white, both 3.11:1. This is above the 3:1 large-text minimum but below 4.5:1. The harness applies 4.5:1 to everything. |
| L-14 | Contrast: diplomacy stats line | ❌ | all | `#333333` on the green player box (`#009302`) = **3.11:1**. The other player colours pass. |
| L-15 | Contrast: buttons under the diplomacy scrim | ❌ | all | DIPLOMACY and END TURN stay visible under the 85% scrim: black on `#262626` = 1.39:1. They're dimmed but still hit-testable (BUG-04 / MN-14). |
| L-16 | Turn highlight encloses the current player | ✅ | — | Checked on every in-game screen. |
| L-17 | MSG not under any button | ✅ | — | |
| L-18 | Dice not clipped at the map top or bottom | ✅ | — | |
| L-19 | Nothing off the sides of the canvas | ✅ | — | Only the battle-panel background runs off the bottom (L-04). |
| L-20 | Win screen | ✅ | VP-02 | The panel and the HISTORY button are centred, with no findings. |
| L-21 | Page doesn't scroll | ❌ | VP-01, 02, 03, 06 | +59 px (BUG-20). |

## Visual Checks (Screenshots)

- **VP-02 dark, dice picker:**
  - the panel is centred and readable over a 70% scrim;
  - the hint text is `#aaaaaa`-ish on the scrim and readable;
  - DONE sits on top of the status row, between the cyan and pink entries (L-02).
- **VP-05 dark, game over:**
  - the GAMEOVER panel and buttons fit;
  - the left button reads CANCEL (L-06);
  - the canvas fills 390×390, and the rest of the 844 px height is black apart from the "Previous version (FLASH)" link.

Screenshots and the raw per-screen JSON (every element's bbox, font size, colours and ratios) are in `~/.firefox-devtools-mcp/output/dw/`.

## Exit Criteria (section 2, VP-01 to VP-03, both themes)

**Not met.** Failures in the required viewports:
- L-01, L-02, L-05, L-06
- L-09 to L-15
- L-21

L-07 and L-08 only fail on phones (VP-05 and VP-06). Those are outside the P0 exit criteria but would block any mobile claim.

## Suggested Fix Directions (not implemented)

| Items | Fix |
|-------|-----|
| L-01 | Move DIPLOMACY to `ypos_mes − resize(90)` or more, or put it beside END TURN. |
| L-02 | Put redeploy DONE where END TURN sits (`view_w − 100`, `ypos_mes`), not at `resize(750)`. |
| L-05, L-06 | Restore every button label at each screen's start (`start_title`, `start_gameover`) instead of relying on the initial `btxt`. |
| L-09 to L-14 | Use theme-aware text colours. In dark mode MSG → `#dddddd`. Light MSG / status → ≥ `#767676`. Green controls → `#007a00` or darker for white text. |
| L-07, L-08 | On portrait phones, size the canvas from width but stack the status row and buttons below the map, or apply a minimum UI scale. Out of scope for P0. |
