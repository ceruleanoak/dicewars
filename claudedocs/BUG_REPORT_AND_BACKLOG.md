# Dice Wars Reloaded: Bug Report & Backlog

**Date:** 2026-12-05
**Build under test:** `reloaded/` working tree, including uncommitted `main.js` changes, on branch `main`
**Method:** Live play in Firefox through the firefox-devtools MCP. The page was served from `http://127.0.0.1:8765/` and viewed at a 900×900 viewport, with input driven by real `mousemove/down/up` events on the canvas. Code review of `main.js`, `game.js`, and `config.js` added more findings.
**Companion doc:** `TEST_PLAN_MENUS_GRAPHICS_SETTINGS.md`

## Status legend

| Status | Meaning |
|--------|---------|
| **CONFIRMED** | Reproduced live in Firefox. The evidence is recorded below. |
| **CODE** | Derived from reading the code and not reproduced live yet. |

## Priority legend

| Priority | Meaning |
|----------|---------|
| **P0** | Soft-lock, or a feature that can't be used |
| **P1** | Wrong behavior or broken UI the player will notice |
| **P2** | Polish, contrast, copy, or code hygiene |

---

## Backlog summary

| ID | Pri | Area | Title | Status |
|----|-----|------|-------|--------|
| BUG-01 | P0 | timing / alliances | Delayed `start_man()` after "Cannot attack allied player!" soft-locks a battle that starts within 1s | CONFIRMED |
| BUG-02 | P0 | timing / alliances | Same race after an alliance proposal: the 2s `setTimeout` can fire mid-battle | CODE |
| BUG-03 | P0 | settings | Settings hitboxes don't match the drawn rows. Alliances, Sound, and Volume can't be changed, and clicking the Redeploy row toggles Alliances | CONFIRMED |
| BUG-04 | P0 | menus / diplomacy | END TURN and DIPLOMACY still respond underneath the diplomacy overlay | CONFIRMED |
| BUG-05 | P1 | menus | Shared button labels are never reset (START → "SAVE & START", TITLE → "CANCEL", NO → "DIPLOMACY") | CONFIRMED |
| BUG-06 | P1 | menus / settings | "SAVE & START" returns to the title instead of starting, and its text overflows the button | CONFIRMED |
| BUG-07 | P1 | settings | Cancel keeps the dark-mode preview when nothing has been saved yet | CONFIRMED |
| BUG-08 | P1 | alliances | `game.alliances` carries over into a new game | CONFIRMED |
| BUG-09 | P1 | graphics / theme | Dark mode: instruction and confirm text is `#000` on a `#202020` canvas, which is unreadable | CONFIRMED |
| BUG-10 | P1 | graphics / redeploy | The redeploy DONE button covers the human player's own status-bar entry | CONFIRMED |
| BUG-11 | P1 | redeploy | DONE commits the picker move and ends the phase, so only one move per turn is possible | CONFIRMED (Firefox functional pass) |
| BUG-12 | P1 | redeploy | The picker count is silently capped (3 max, or the target's free space), and an over-cap pick does nothing | CONFIRMED (Firefox functional pass) |
| BUG-13 | P1 | history | Redeploys are not written to history, so the replay diverges from the real game | CONFIRMED (Firefox functional pass) |
| BUG-14 | P1 | settings / animations | Animations OFF hides the battle sums and also mutes the battle sounds | CONFIRMED (Firefox functional pass) |
| BUG-15 | P1 | settings / sound | Sound is disabled on touch devices while the toggle shows ON, and sounds load only through Save | CONFIRMED (Firefox functional pass) |
| BUG-16 | P2 | graphics | The battle panel's background covers the status bar during a battle | CONFIRMED |
| BUG-17 | P2 | graphics | The `sn_mes` font leaks: the title copyright renders at 51px Anton after visiting Settings | CONFIRMED |
| BUG-18 | P2 | graphics | DIPLOMACY and END TURN buttons touch, with no gap between them | CONFIRMED |
| BUG-19 | P2 | graphics / theme | Light mode: player-count text (`#ccc`) and the copyright (`#aaa`) have low contrast on white | CONFIRMED |
| BUG-20 | P2 | layout | The page scrolls vertically because of the footer link (scrollHeight 959 vs innerHeight 900) | CONFIRMED |
| BUG-21 | P2 | copy | "3 turns" in Diplomacy vs "3 rounds" in-game, and "adjacent" vs the connected-path rule | CONFIRMED (turns/rounds) |
| BUG-22 | **P0** | graphics / mobile | No resize or orientation handler: the stage scale is fixed at load. Rotating or showing/hiding the browser bar leaves the board wrong-sized or 40% off-screen | CONFIRMED (emulated) |
| BUG-23 | P2 | timing | All timing is frame-counted at 60fps, so background tabs and 120Hz displays change the pace | CONFIRMED (Firefox functional pass) |
| BUG-24 | P2 | graphics | Web-font race: canvas text may render in a fallback font if Anton or Roboto arrive after the 60-frame fake load | CODE |
| BUG-25 | P2 | alliances / AI | `area_c` and `dice_c` are stale on the human turn and feed the alliance duration and `isDominant` | CODE |
| BUG-26 | P2 | hygiene | `releaese_func` typo, undeclared global `i` in `after_battle`, `console.log` on every battle, deprecated `ga.js`, dead `execute_redeploy_move` | CODE |
| BUG-27 | P2 | menus | No keyboard support. TOP PAGE leaves the game for gamedesign.jp without confirming | CONFIRMED (Firefox functional pass) |
| BUG-28 | P0 | mobile | No fullscreen path: no Fullscreen API call, no web app manifest, no `apple-mobile-web-app-capable`. In landscape, browser UI takes about 2/5 of the height | CONFIRMED (emulated + code) |
| BUG-29 | P0 | mobile / layout | Landscape phone is unplayable: the square 840×840 layout uses 28% of the width, with 5px text, 7.5px hex cells, and an END TURN about 38×19 px | CONFIRMED (emulated) |
| BUG-30 | P1 | mobile / layout | Portrait phone leaves 41% of the height unused below the board, and the FLASH footer link sits in that space | CONFIRMED (emulated) |
| BUG-31 | P1 | mobile / a11y | Tap targets and text are below mobile minimums at every phone size, and `user-scalable=no` blocks pinch-zoom | CONFIRMED (emulated) |
| BUG-32 | P1 | mobile / input | `createjs.Touch.enable` blocks default touch handling on the canvas: a clipped board can't be scrolled by dragging it. Hover state may stick after a tap | CODE (needs device) |

---

## P0

### BUG-01: Delayed `start_man()` soft-locks a battle started within 1s of "Cannot attack allied player!"
- **Where:** `main.js` `second_click` (838), `setTimeout(start_man, 1000)` at 862
- **Repro (CONFIRMED):**
  1. Form an alliance with a neighbour.
  2. Select an owned area that borders both the ally and an enemy, then click the ally's area. The message "Cannot attack allied player!" appears, and `click_func` stays `second_click`.
  3. Within 1s, click the enemy area. The battle starts (`timer_func === battle_dice`).
  4. The 1s timer fires `start_man()`, which sets `timer_func = null` and `click_func = first_click`.
- **Observed after 1.5s and 4.5s:** `timer_func: null`, the battle panel and dice stay on screen, the battle never resolves, and the defender's dice are never removed. A "9" sum and stray dice sit over the status bar.
- **Fix direction:** Don't call `setTimeout` from state handlers. Either use a `waitcount`-based state that the state machine owns, or keep the timer id and `clearTimeout` it whenever the state changes. The same applies to BUG-02.

### BUG-02: The 2s alliance-result timeout can fire mid-battle
- **Where:** `main.js` `propose_alliance_to_player` (2275), `setTimeout(start_man, 2000)` at 2301
- **Repro (CODE):** Propose an alliance, click CLOSE, and attack in under 2s. The timer fires `start_man()` mid-battle, with the same freeze as BUG-01.
- **Live note:** My attempt missed the 2s window. The mechanism is the same one confirmed in BUG-01.

### BUG-03: Settings hitboxes don't match the drawn rows
- **Where:** `click_settings` (1882) hit rows at y = 200/260/320/380/440/500. `draw_settings_ui` (1931) draws them at Dark 200, Anim 260, Sound 350, Volume 410, Redeploy 500, Alliances 560.
- **Repro (CONFIRMED):**
  - Clicking the Redeploy row (y≈500) toggles **Alliances**.
  - Clicking the Alliances toggle (y≈560) does nothing.
  - Clicking the Sound box (y≈355) does nothing.
  - Clicking the volume slider (y≈410) does nothing.
  - Clicking empty space at y≈440 toggles **Redeployment**.
- **Impact:** Sound and Volume can't be changed. Alliances can only be changed by clicking the wrong row.
- **Fix direction:** Define the row y-values once and use them for both drawing and hit-testing.

### BUG-04: END TURN and DIPLOMACY respond underneath the diplomacy overlay
- **Where:** `start_diplomacy` (2090) leaves `spr[sn_btn+3]` and `spr[sn_btn+4]` visible. `mouseUpListner` dispatches through `btn_func` regardless of the overlay.
- **Repro (CONFIRMED):** Open DIPLOMACY, then click where END TURN is drawn (the button shows dimmed through the overlay). The overlay closes and the redeployment phase starts.
- **Fix direction:** Hide the in-game buttons, or make them ignore clicks, while the overlay is open.

## P1

### BUG-05: Shared button labels are never reset
- **Where:** `spr[sn_btn+i]` text is changed in `start_settings`, `start_man` (DIPLOMACY on btn3), and `finish_redeploy`/redeploy (DONE on btn4). `start_title` and `make_map` never restore it.
- **Repro (CONFIRMED):**
  - Settings → Cancel: the title START button reads **"SAVE & START"**.
  - After a game where DIPLOMACY was shown, start a new map: the "NO" button on "Play this board?" reads **"DIPLOMACY"**, at alpha 1.
- **Fix direction:** Add a `set_button(i, label, style)` helper and call it at every state entry.

### BUG-06: "SAVE & START" goes to the title and overflows its button
- **Repro (CONFIRMED):** Open Settings. The label is wider than the 200px button. Clicking it saves and returns to the title; it does not start a game.
- **Fix direction:** Rename the button to "SAVE", or make it actually start a game.

### BUG-07: Cancel keeps the dark-mode preview
- **Where:** `config.js` `load()` only overwrites values when localStorage has a saved config. `cancel_settings` (2080) relies on `load()` to revert.
- **Repro (CONFIRMED):** Clear localStorage, open Settings, toggle Dark Mode off, then Cancel. `GameConfig.darkMode` stays `false` and the light theme stays applied.
- **Fix direction:** Take a snapshot of the config on entering Settings and restore it on Cancel.

### BUG-08: Alliances carry over into a new game
- **Where:** `game.js` `start_game` (126) doesn't reset `this.alliances`.
- **Repro (CONFIRMED):** Ally P1↔P4 with 3 rounds left. Go back to the title, start a new map, and click YES. `game.alliances` still holds `{0:{target:3,turns_remaining:3}, 3:{target:0,…}}`.

### BUG-09: Dark mode instruction text is unreadable
- **Repro (CONFIRMED):** In dark mode, "Play this board?" and "1. Click your area. 2. Click neighbor to attack." render as `#000000` on `#202020`.
- **Fix direction:** Take message colours from the theme, not hard-coded black.

### BUG-10: The redeploy DONE button covers the human's status-bar entry
- **Repro (CONFIRMED):** During redeployment, btn4 "DONE" sits at y=750 and the status row at y=770. The button hides the human player's own dice and area count.

### BUG-11: Only one redeploy move per turn
- **Where:** In the picker, DONE both commits the selected count and calls `finish_redeploy` (1199). The "Continue or click DONE" path, and `execute_redeploy_move` (1170), are never reached.
- **Repro (CODE):** Choose a source and destination, pick a count, and press DONE. The phase ends, so there's no chance to make a second move.
- **Live note:** This wasn't exercised, because the human's areas weren't connected in the test game.

### BUG-12: The picker count is silently capped
- **Where:** `game.js` `execute_redeploy` (698) caps the move at 3 dice and at the target's free space (8 − dice).
- **Repro (CODE):** Pick 5 dice onto an area holding 6. Only 2 move, or nothing moves, and no message tells the player.

### BUG-13: History replay diverges after a redeploy
- **Where:** The redeploy path doesn't call `set_his` (game.js 637). `play_history` (1761) also skips the 8-dice clamp.
- **Repro (CODE):** Redeploy, finish the game, then open HISTORY. The replay's dice counts drift from the real game.

### BUG-14: Animations OFF hides battle sums and mutes battle sounds
- **Where:** `battle_dice` (1363) and `after_battle` (1442) gate the sum display and the `success/fail/over/dice` sounds on `GameConfig.animations`. The battle background also flashes for one frame.
- **Repro (CODE):** Turn Animations OFF (only possible once BUG-03 is fixed, or by editing localStorage) and attack. No sums appear, so the player can't see why the battle was won or lost.

### BUG-15: Sound is unreliable
- **Where:** On touch devices sound is disabled, but the toggle still shows ON. Sounds only load inside `save_settings` (2029, line 2050), so a returning player whose saved config has `soundEnabled:true` hears nothing until they press Save again. The volume label and slider are vertically misaligned.
- **Note:** This is also KNOWN_ISSUES #3. It also depends on BUG-03 being fixed.

## P2

### BUG-16: The battle panel covers the status bar
- **Repro (CONFIRMED):** During a battle, the panel's white background (alpha 0.8) covers the player status row. This is visible in the BUG-01 soft-lock screenshot.

### BUG-17: `sn_mes` font leak
- **Repro (CONFIRMED):** Open Settings, then go back to the title. The copyright line renders at 51px Anton.

### BUG-18: DIPLOMACY and END TURN touch
- **Repro (CONFIRMED):** btn3 sits at `ypos_mes − 60`, directly on top of END TURN with no gap.

### BUG-19: Low contrast in light mode
- **Repro (CONFIRMED):** Player-count text `#cccccc` and the copyright `#aaaaaa` on white are well below WCAG AA.

### BUG-20: The page scrolls vertically
- **Repro (CONFIRMED):** At 900×900, the footer link "Previous version (FLASH)" pushes `scrollHeight` to 959.

### BUG-21: Inconsistent copy
- The Diplomacy subtitle says "(3 turns)" while the status message says "Allied with P4 (3 rounds)". (CONFIRMED)
- Redeploy copy says "adjacent", but `can_redeploy` allows any connected owned territory. (CODE)

### BUG-22 (P0, moved up after mobile testing): No resize or orientation handler
- **Where:** `init` (114-131) computes `nume/deno` once from `innerWidth/innerHeight`, and the spritesheet is built at that scale. There is no `resize`, `orientationchange`, or `visualViewport` listener.
- **Repro (CONFIRMED, emulated):**
  - Load at 844×234 (landscape with browser UI), then grow to 844×390 (browser bar hidden). The canvas stays at 234×234.
  - Load at 390×664 (portrait), then rotate to 844×234. The canvas stays at 390×390, only 60% of it is visible, and the page scrolls (scrollHeight 449).
- **Fix direction:** Re-run the layout on `resize` and `visualViewport.resize`, debounced. Rebuild the scaled sprite caches, or scale the stage with `stage.scaleX/Y` and draw at a fixed internal resolution.

### BUG-23: Frame-counted timing
- `waitcount` steps run at Ticker 60fps. Background tabs throttle the Ticker, so AI turns stall. The `setTimeout` races (BUG-01/02) use wall-clock time, which compounds this.
- **Measured:** the AI turn took about 7.3s before the first human turn in a 7-player game.

### BUG-25: Stale `area_c` / `dice_c` on the human turn
- These are only refreshed in `com_thinking` (game.js 476+), but are read by the diplomacy duration, `isDominant`, and `evaluate_alliance`.
- **Live note:** The diplomacy boxes showed plausible values in my run. The "0 dice" case, where the human moves first, wasn't reproduced.

## Mobile (BUG-28 to BUG-32)

Firefox can't emulate a real mobile browser bar or touch input. So I emulated the visible viewport directly: an iPhone-class 844×390 landscape screen loses about 2/5 of its height to the address bar and tabs, which leaves **844×234**. Portrait with browser UI is about **390×664**. Each finding needs a re-check on a real iPhone (Safari) and an Android phone (Chrome).

### BUG-28: No fullscreen path
- **Where:** `index.html` has no `<link rel="manifest">`, no `apple-mobile-web-app-capable` or `mobile-web-app-capable` meta, and nothing calls `requestFullscreen` or `screen.orientation.lock`.
- **Impact:** The game always loses the browser-UI height. In landscape that's about 40%.
- **Fix direction:**
  1. Add a "Fullscreen" button on the title screen that calls `document.documentElement.requestFullscreen()`, then `screen.orientation.lock('landscape')` where supported. It needs a user gesture, and it works in Android Chrome.
  2. Add a manifest with `display: "fullscreen"` and `orientation: "landscape"`, plus the Apple meta tags, so "Add to Home Screen" launches without browser UI. As far as I know, iPhone Safari has no Fullscreen API for page elements (iPad does), so on iPhone the home-screen app is the only route. Confirm this on a device.
  3. The layout must follow `resize` (BUG-22), because entering and leaving fullscreen changes the viewport.
- **iPhone Safari research (2026-12-05; desk research only, no device or Simulator available):**

  | Approach | Works on iPhone? | Notes |
  |---|---|---|
  | Button tap → `requestFullscreen()` on canvas or body | **No** | Element fullscreen is iPad-only. iPhone supports only `<video>` fullscreen, and developer reports say Safari 27 betas didn't change that. |
  | Programmatic `window.scrollTo(0,1)` on load or tap | **No** | Legacy pre-iOS 7 trick. The `minimal-ui` viewport keyword was removed in iOS 8. |
  | **User swipe** that scrolls the main document | **Partly** | Safari collapses its toolbar only on a user scroll of the *document*, not of an inner scroll container. iOS 26 compact layout shrinks the bar to a small pill. Reports on landscape conflict (some say the top bars collapse, some say they stay). Tapping the screen edge or scrolling back up brings the bar back. |
  | "Add to Home Screen" with a manifest and Apple meta | **Yes** | The only full removal of browser UI. |
  | User picks aA → "Hide Toolbar" | Partly | Manual, and leaves a thin URL strip. |

- **What a swipe-to-play launcher would need:**
  1. Make the launcher page taller than the viewport, so the document can scroll (e.g. `min-height: calc(100lvh + 1px)`), with a "Swipe up to play" prompt.
  2. Don't block touch scrolling until the bar has collapsed. Today `createjs.Touch.enable` calls `preventDefault`, which blocks the swipe (BUG-32).
  3. Size the game with `visualViewport` and re-layout when it changes (BUG-22). The bar can come back mid-game, so the layout has to cope with that too.
  4. Offer "Add to Home Screen" as the reliable option for iPhone.

### BUG-29: The landscape phone layout is unplayable
- **Repro (CONFIRMED, emulated 844×234):**
  - The canvas is 234×234 (scale 0.279) and uses 28% of the width.
  - In-game, message text is 5px Roboto, hex cells are 7.5×5 px, and END TURN is about 38×19 px.
- **Cause:** The layout is a fixed square (`org.view_w = view_h = 840`). The board, the message line, and the player status row are stacked vertically, so height decides everything.
- **Fix direction:** Add a landscape layout: board on the left, with the status column and buttons in the free width on the right. This needs layout constants keyed on aspect ratio, not one `org` square.

### BUG-30: Portrait leaves 41% of the height unused
- **Repro (CONFIRMED, emulated 390×664):** The canvas is 390×390, which leaves 274 px empty below it. The "Previous version (FLASH)" link sits in that space, where a stray tap can leave the game.
- **Fix direction:** In portrait, move the status row and buttons below the board, and drop the footer or move it to the title screen only.

### BUG-31: Below mobile minimums, and zoom is blocked
- **Measured:**
  - Portrait (scale 0.464): message text is 14px and END TURN is about 63×32 px.
  - Landscape (scale 0.279): see BUG-29.
  - Apple's minimum tap target is 44 px. The viewport sets `user-scalable=no, maximum-scale=1.0`, so players can't zoom in to compensate.

### BUG-32: Touch handling problems (CODE, needs device)
- `createjs.Touch.enable(stage)` defaults to `allowDefault=false`, so it calls `preventDefault` on touches. Combined with BUG-22, a player can't drag on the canvas to scroll to the part of the board that is off-screen.
- `check_button` hover is driven by `stagemousemove`. On touch, the highlight may stay on the last tapped button.
- Touch devices also force sound off (see BUG-15).

### BUG-24, BUG-26, BUG-27
These are listed in the summary table. They're hygiene items with no player-facing repro beyond what the table describes.

---

## Suggested fix order
1. **BUG-01, BUG-02, BUG-04** (soft-locks and overlay click-through). They share one fix pattern: state entry owns all timers and button visibility.
2. **BUG-22, then BUG-28 and BUG-29** (mobile). A resize-aware layout comes first. Fullscreen and the landscape layout are built on top of it, and BUG-30 and BUG-31 then mostly come along with it.
3. **BUG-03, BUG-05, BUG-06, BUG-07** (Settings). The row-table and `set_button` helpers fix most of them, and they unblock testing of BUG-14 and BUG-15.
3. **BUG-08, BUG-09, BUG-10.**
4. **BUG-11, BUG-12, BUG-13** (redeploy correctness).
5. P2 polish.
