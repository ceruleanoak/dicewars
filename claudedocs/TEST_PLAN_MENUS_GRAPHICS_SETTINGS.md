# Dice Wars Reloaded: Test Plan for Menus, Graphics (Visuals & Timing), and Settings

**Date:** 2026-12-05
**Scope:** (1) menus, (2) graphics, covering visuals and timing, (3) settings and options, and (4) mobile and fullscreen (section 3.5).
**Bug references:** `BUG_REPORT_AND_BACKLOG.md`. A case marked **[BUG-xx]** is expected to fail until that bug is fixed.
**Harness:** Run by hand, or through firefox-devtools / Playwright using real canvas mouse events. Stage coordinates are converted to page coordinates with `R(n) = n * nume / deno`. The original board space is 840×840.

---

## 0. Code-Derived Risk Areas (test these first)

| # | Risk | Where | Cases |
|---|------|-------|-------|
| R-1 | `setTimeout(start_man)` runs outside the state machine. Any state change inside the window gets overwritten. | `main.js:862, 2301` | TM-20, TM-21, TM-22 |
| R-2 | Nine states share eight buttons (`spr[sn_btn+i]`). Labels, alpha, and visibility are only set on entry to some states, never reset. | `start_title 461`, `make_map 532`, `start_man 727`, `start_settings 1837` | MN-03, MN-07, MN-12, MN-20 |
| R-3 | Settings drawing and hit-testing use separate hard-coded y tables. | `click_settings 1882` vs `draw_settings_ui 1931` | ST-01 to ST-08 |
| R-4 | Overlays (diplomacy, dice picker) are extra containers. The input functions underneath keep working. | `start_diplomacy 2090`, `show_dice_picker 1042` | MN-14, MN-17 |
| R-5 | The stage scale is fixed at `init`. There is no resize or orientation handler. | `main.js:114-131` | GR-20 to GR-24 |
| R-6 | Timing is counted in frames (`waitcount` at 60fps). | `onTick`, every `timer_func` | TM-01 to TM-12 |
| R-7 | Message and button colours are partly hard-coded, not taken from the theme. | `start_man`, `make_map`, the title texts | GR-01 to GR-08 |
| R-8 | `GameConfig.load()` doesn't reset to defaults when nothing is stored. | `config.js` | ST-10, ST-11 |
| R-9 | Sound loads only in `save_settings`, and touch devices force it off. | `main.js:2029-2075` | ST-20 to ST-25 |
| R-10 | `game.alliances` and other module state survive `start_game`. | `game.js:126` | MN-21, ST-31 |

---

## 1. Test Matrix

### 1.1 Viewports (CSS px, 100% zoom)

| ID | Size | Represents | Expected |
|----|------|------------|----------|
| VP-01 | 1920×1080 | Desktop | Height-bound scale. Board, status bar, and buttons all visible with no scroll **[BUG-20]** |
| VP-02 | 900×900 | Square baseline | Used for the baseline screenshots in the bug report |
| VP-03 | 1366×768 | Laptop | Status bar and END TURN fully visible |
| VP-04 | 768×1024 | Tablet portrait | Width-bound. Picker and diplomacy grid stay inside the canvas |
| VP-05 | 390×844 | Phone portrait | Text still legible (≥ 10 CSS px). Buttons still tappable |
| VP-06 | 844×390 | Phone landscape | Height-bound. Check that the status row isn't clipped |

### 1.2 Zoom
| ID | Zoom | Notes |
|----|------|-------|
| ZM-01 | 50% / 200% **after load** | No resize handler (R-5). Record what happens. Expected today: the canvas stays at its load size |
| ZM-02 | 125% / 150% **before load** | Check fractional DPR blur on dice sprites and text |

### 1.3 Browsers
| Priority | Browser |
|----------|---------|
| P0 | Chrome macOS, Firefox macOS, Safari macOS |
| P1 | Safari iOS, Chrome Android (touch, and the sound path in R-9) |

### 1.4 Settings toggles that change visuals or timing
| Toggle | Values | Affects |
|--------|--------|---------|
| Dark Mode | on / off | Every GR contrast case |
| Animations | on / off | Battle sums, supply pacing, sounds **[BUG-14]** |
| Sound | on / off, volume 0 / 0.5 / 1 | ST-2x |
| Redeployment | on / off | Whether the redeploy phase and DONE button appear |
| Alliances | on / off | Whether the DIPLOMACY button and overlay appear |

Run each MN and GR section at least once in **Dark+Anim ON** and once in **Light+Anim OFF**.

---

## 2. Visual Inspection Checklist (at every matrix point)

- [ ] No text is drawn outside its button or panel (for example "SAVE & START" **[BUG-06]**)
- [ ] No button touches or overlaps another button (DIPLOMACY/END TURN **[BUG-18]**)
- [ ] No button covers the player status row (DONE **[BUG-10]**, the battle panel **[BUG-16]**)
- [ ] All text has a contrast ratio of at least 4.5:1 against its background, in both themes **[BUG-09, BUG-19]**
- [ ] Fonts are correct: titles and buttons in Anton, body text in Roboto, and no leaked sizes **[BUG-17]**
- [ ] The page does not scroll **[BUG-20]**
- [ ] The current player's highlight box lines up with their entry in the status row
- [ ] Dice stacks don't clip into the hex above them at 8 dice

---

## 3. Test Cases

### 3.1 Menus (MN)

| ID | Screen / Action | Expected |
|----|-----------------|----------|
| MN-01 | Load the page | Fake loading runs, then the title shows START, SETTINGS, and TOP PAGE (or whichever subset is designed), in the correct fonts |
| MN-02 | Title → hover each button | Hover highlight appears on the button under the cursor only, and clears when the cursor leaves |
| MN-03 | Title → SETTINGS → Cancel → title | Buttons read START and TITLE again. Copyright is in its normal font **[BUG-05, BUG-17]** |
| MN-04 | Title → click a player count from 2 to 8 | The selected count is highlighted, and the next screen uses that count |
| MN-05 | START → "Play this board?" | Map draws with YES and NO buttons, labelled exactly "YES" and "NO" |
| MN-06 | Board confirm → NO, repeated 5 times | A new map is generated each time with no leftover sprites, and the labels stay the same |
| MN-07 | Finish one game with alliances ON → TITLE → START | The confirm screen's NO button reads "NO" **[BUG-05]** |
| MN-08 | Board confirm → YES | Game starts. Human sees END TURN, plus DIPLOMACY if alliances are on |
| MN-10 | Human turn → END TURN | Redeploy phase if enabled, otherwise supply. The button hides during the AI turns |
| MN-11 | Human turn → DIPLOMACY | Overlay opens with one box per living, unallied opponent, showing correct territory and dice counts |
| MN-12 | Diplomacy → CLOSE | Overlay is removed, the human turn resumes, and the button labels are unchanged |
| MN-13 | Diplomacy → choose an opponent | A result message appears, and the overlay is replaced or closed cleanly |
| MN-14 | Diplomacy open → click where END TURN is drawn | Nothing happens **[BUG-04]** |
| MN-15 | Already allied → DIPLOMACY | Button is disabled or hidden. Clicking it does nothing, and no console message is the only feedback |
| MN-16 | Redeploy: source → destination | The dice picker shows choices limited to the counts that are actually allowed **[BUG-12]** |
| MN-17 | Picker open → click the map or END TURN area | The picker is modal and the clicks underneath are ignored |
| MN-18 | Redeploy: pick a count → DONE | The move is applied, and a second move is possible before ending the phase **[BUG-11]** |
| MN-19 | Game over (human eliminated) | Fade, "GAME OVER", and TITLE and HISTORY buttons with correct labels |
| MN-20 | Win | Win blink, then TITLE and HISTORY. Labels are correct after a prior trip through Settings or Diplomacy |
| MN-21 | Win or lose → TITLE → new game | No alliances, history, or redeploy state carries over **[BUG-08]** |
| MN-22 | HISTORY | Replay plays from the start and ends on a final board identical to the real one, including redeploys **[BUG-13]** |
| MN-23 | TOP PAGE | Goes to the external site. Decide whether to confirm before leaving mid-game **[BUG-27]** |
| MN-24 | Keyboard: Tab, Enter, Esc on every screen | Record the current behavior (none). This is the input for a decision on keyboard support **[BUG-27]** |

### 3.2 Graphics: Visuals (GR)

| ID | Check | Theme | Expected |
|----|-------|-------|----------|
| GR-01 | Title text, player-count numbers, copyright | Dark and light | Contrast ≥ 4.5:1 **[BUG-19]** |
| GR-02 | "Play this board?" message | Dark | Readable, not `#000` **[BUG-09]** |
| GR-03 | Human-turn instruction "1. Click your area…" | Dark | Readable **[BUG-09]** |
| GR-04 | REDEPLOYMENT PHASE message (green) | Both | Readable on both backgrounds |
| GR-05 | Diplomacy box text on each of the 8 player colours | Both | Stats are readable. Dark-green P3 box is borderline (see screenshot) |
| GR-06 | Alliance indicator in status message and status row | Both | Clear which player is the ally |
| GR-07 | Selected area highlight and attack target | Both | Visible against every player colour |
| GR-08 | Theme switch while on the title | — | Every element repaints. No element is left in the old theme |
| GR-10 | Human turn with alliances on | — | DIPLOMACY and END TURN have a visible gap **[BUG-18]** |
| GR-11 | Redeploy phase | — | DONE doesn't overlap the status row **[BUG-10]** |
| GR-12 | Battle in progress | — | Battle panel doesn't cover the status row **[BUG-16]** |
| GR-13 | Dice picker | — | Picker is inside the canvas on VP-04 to VP-06. Its buttons don't overlap the map selection |
| GR-14 | Settings screen | — | Labels and controls on the same row line up horizontally (volume label vs slider) |
| GR-15 | 8-dice stacks on top-row hexes | — | Not clipped by the canvas top edge |
| GR-20 | Load at VP-02, then resize the window to VP-04 | — | Record the behavior: today the canvas keeps its load size **[BUG-22]** |
| GR-21 | Rotate a phone (VP-05 ↔ VP-06) | — | Same as GR-20 |
| GR-22 | Click accuracy after a zoom change (ZM-01) | — | Clicks still hit the intended hex. If not, record the offset |
| GR-23 | Load with a throttled network (Slow 3G) | — | Text that loads before the web fonts re-renders in Anton/Roboto **[BUG-24]** |
| GR-24 | Fractional DPR (ZM-02) | — | Dice and hex edges have no seams. Text isn't blurry |

### 3.3 Graphics: Timing (TM)

Measure with `performance.now()` around state transitions, using the `timer_func.name` changes. Record the median of 3 runs.

| ID | Sequence | Expected / Record |
|----|----------|-------------------|
| TM-01 | Fake loading → title | About 1s (60 frames). Record the actual time |
| TM-02 | AI turn length, 7 players, Animations ON | Record the time per AI turn. Baseline: about 7.3s for all AIs before the first human turn |
| TM-03 | Same as TM-02, Animations OFF | Clearly faster. Every step is still visible |
| TM-04 | Battle: dice roll → sums → result | Sums visible long enough to read (≥ 0.5s) **[BUG-14 when OFF]** |
| TM-05 | Supply phase dice drop | Each drop is visible, and the speed doesn't change with the number of dice |
| TM-06 | Game-over fade, win blink | Smooth, and the TITLE and HISTORY buttons appear after the effect |
| TM-07 | History replay | Constant pace. Can be left at the end and then go back to the title |
| TM-10 | Background the tab during an AI turn for 30s, then return | Game resumes from the same state without skipping or soft-locking. Record any stall |
| TM-11 | 120Hz / 144Hz display | Record whether pacing changes. CreateJS Ticker is 60fps, so the effect should be minor |
| TM-12 | CPU throttled ×4 (devtools) | Frame-counted waits stretch. Clicks are not lost |
| TM-20 | Ally → attack ally (message) → attack enemy within 1s | Battle completes normally **[BUG-01]** |
| TM-21 | Propose alliance → CLOSE → attack within 2s | Battle completes normally **[BUG-02]** |
| TM-22 | Attack ally (message) → END TURN within 1s | Redeploy or supply runs exactly once, with no double supply **[BUG-01 variant]** |
| TM-23 | Double-click END TURN, YES, and DONE | The action fires once |
| TM-24 | Click during the AI turn and during the battle animation | Ignored. No queued action fires later |

### 3.4 Settings / Options (ST)

| ID | Action | Expected |
|----|--------|----------|
| ST-01 | Click each row label and each control: Dark Mode | Only Dark Mode toggles |
| ST-02 | Animations | Only Animations toggles |
| ST-03 | Sound checkbox | Sound toggles **[BUG-03]** |
| ST-04 | Volume slider: click left end, middle, right end, and drag | Volume becomes about 0, 0.5, and 1, and the knob follows **[BUG-03]** |
| ST-05 | Dice Redeployment | Only Redeployment toggles **[BUG-03]** |
| ST-06 | Allow Alliances | Only Alliances toggles **[BUG-03]** |
| ST-07 | Click the empty space between rows | Nothing toggles **[BUG-03]** |
| ST-08 | Hover each control | The hover cursor or highlight matches the drawn control |
| ST-10 | No saved config → toggle Dark Mode → Cancel | Theme and config return to the defaults **[BUG-07]** |
| ST-11 | Saved config → change every option → Cancel | Every option returns to its saved value |
| ST-12 | Change options → Save → reload page | Values persist from the `dicewars_config` localStorage key, and the theme is applied before first paint |
| ST-13 | Corrupt `dicewars_config` (invalid JSON or missing keys) → reload | Falls back to defaults without errors |
| ST-14 | localStorage blocked (private mode or `file://`) | Game still runs. Settings apply for the session only |
| ST-15 | Save button label and action | Label fits the button. The action matches the label **[BUG-06]** |
| ST-16 | Settings → Save → START → game | All toggles affect the game (redeploy phase and diplomacy button appear or disappear) |
| ST-20 | Sound ON → Save → battle | Dice, success, and fail sounds play at the chosen volume |
| ST-21 | Sound already saved ON → reload → battle (without opening Settings) | Sounds play **[BUG-15]** |
| ST-22 | Volume 0 | Silent, and no errors |
| ST-23 | Served from `file://` | Sound loading fails cleanly: a message, or the toggle is disabled |
| ST-24 | Touch device | The toggle shows its real state. If sound isn't supported, it says so **[BUG-15]** |
| ST-25 | Animations OFF, Sound ON | Battle sounds still play **[BUG-14]** |
| ST-30 | Settings can be reached mid-game? | Record the current behavior (title only). If it ever becomes reachable mid-game, retest ST-16 |
| ST-31 | Alliances OFF in Settings, then a game that previously had alliances | No DIPLOMACY button and no leftover alliances **[BUG-08]** |
| ST-32 | Redeployment OFF | END TURN goes straight to supply. DONE never appears |

### 3.5 Mobile & Fullscreen (MB)

**Devices:** Run on real devices. Desktop emulation can't show the browser UI or real touch.

| ID | Device | Browser |
|----|--------|---------|
| DV-01 | iPhone (notched, current iOS) | Safari |
| DV-02 | iPhone | Home-screen web app (after the manifest fix) |
| DV-03 | Android phone | Chrome |
| DV-04 | Android phone | Firefox |
| DV-05 | iPad | Safari |

**Emulated baselines (BUG-22, BUG-29, BUG-30), visible viewport after browser UI:**
- Landscape 844×234 → canvas 234×234, scale 0.279
- Portrait 390×664 → canvas 390×390, scale 0.464

| ID | Action | Expected |
|----|--------|----------|
| MB-01 | Load in landscape with browser UI showing | Board, status, and buttons all readable. Text ≥ 12 px. Tap targets ≥ 44 px **[BUG-29, BUG-31]** |
| MB-02 | Load in portrait | Layout uses the full height, with no dead band and no footer link in the play area **[BUG-30]** |
| MB-03 | Rotate portrait → landscape on the title screen | Re-layout within 300 ms. Nothing off-screen **[BUG-22]** |
| MB-04 | Rotate mid-game, during the human turn | Re-layout. The selected area and turn state are kept |
| MB-05 | Rotate mid-battle, mid-AI-turn, and with the dice picker or diplomacy overlay open | Animation continues and the overlay is re-positioned. No soft-lock |
| MB-06 | Scroll or tap to collapse and expand the browser bar | Board resizes to the new visible height (`visualViewport`) **[BUG-22]** |
| MB-07 | Tap the Fullscreen button (Android, iPad) | Browser UI hides. Board re-layouts to the full screen. Landscape is locked where supported **[BUG-28]** |
| MB-08 | Exit fullscreen with back, swipe, or Esc | Re-layout to the windowed size. The button shows "Fullscreen" again |
| MB-09 | iPhone Safari | The Fullscreen button is hidden, or replaced with an "Add to Home Screen" hint. No broken button |
| MB-10 | Launch from the home screen (DV-02) | No browser UI. Content respects the notch and home-indicator safe areas (`env(safe-area-inset-*)`) |
| MB-11 | Tap each title button and each player count | Exactly one action per tap. No double-fire from emulated mouse events |
| MB-12 | Tap own area → enemy area | Attack starts. The hit test matches the visible hex at both scales |
| MB-13 | Tap a button, then tap empty space | The hover highlight doesn't stay on the button **[BUG-32]** |
| MB-14 | Board partly off-screen (before the BUG-22 fix): drag on the canvas | Record: today the page can't be scrolled by dragging on the canvas **[BUG-32]** |
| MB-15 | Pinch-zoom | Either the layout makes zoom unnecessary (MB-01), or zoom is allowed **[BUG-31]** |
| MB-16 | Settings rows on a phone | Each toggle is tappable and has a ≥ 44 px target (also see ST-01 to ST-07) |
| MB-17 | Sound toggle on a phone | Reflects the real state **[BUG-15]** |
| MB-18 | Lock the screen or switch apps mid-AI-turn for 30s, then return | Resumes without a soft-lock (see TM-10) |
| MB-19 | BUG-01 race done with taps (ally tap → enemy tap < 1s) | Battle completes |
| MB-21 | iPhone Safari, both orientations, iOS 26 compact and bottom/top tab layouts: on the launcher, swipe up | Toolbar collapses. Game re-layouts to the larger height. Record per orientation and layout whether the top bar fully hides |
| MB-22 | After MB-21, play 2 turns: tap near the top and bottom edges, and scroll back | Record whether the bar comes back. If it does, the game re-layouts without a soft-lock or misaligned hits |
| MB-23 | iPhone: tap a button that calls `requestFullscreen` and `scrollTo(0,1)` | Expected: no effect. Make sure no broken or error state shows |
| MB-20 | Low-end Android (CPU ×4) | Frame pacing is acceptable, and taps aren't dropped during battle animations |

---

## 4. Exit Criteria
- Every P0 case (TM-20 to TM-22, ST-01 to ST-07, MN-14) passes on Chrome, Firefox, and Safari for macOS.
- The checklist in section 2 is clean at VP-01 to VP-03 in both themes.
- MB-01, MB-03, MB-06, and MB-07 pass on DV-01 (or DV-02) and on DV-03.
- Every case still tagged with an open BUG is recorded as an expected failure, with a link to the bug.
