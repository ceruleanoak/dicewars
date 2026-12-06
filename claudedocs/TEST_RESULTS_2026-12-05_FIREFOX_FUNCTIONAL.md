# Test Results: Functional Pass, Firefox macOS (2026-12-05)

**Plan:** `TEST_PLAN_MENUS_GRAPHICS_SETTINGS.md`
**Follows:** `TEST_RESULTS_2026-12-05_FIREFOX_P0.md` (P0 cases) and `TEST_RESULTS_2026-12-05_LAYOUT.md` (L-01..L-21).
**Build:** `main` @ `3c11993` **plus uncommitted working-tree changes** in `reloaded/main.js` (the alliance duration is now `ceil(activePlayers/3)`).
**Harness:** firefox-devtools MCP. Synthetic canvas mouse events. State functions are wrapped to log transition times, and `playSound` is wrapped to log every call along with `soundon`, whether the instance is loaded, and the volume. Area clicks use `spr[sn_area+n].localToGlobal(cell centre)`. Served over `http://127.0.0.1:8765` unless noted otherwise.
**Viewport:** VP-02, 900×900, DPR 2. `nume/deno` = 900/840.

## Summary

| Result | Cases |
|--------|-------|
| PASS | TM-01, TM-23, TM-24, MN-01, MN-02, MN-04, MN-05, MN-06, MN-08, MN-10, MN-12, MN-13, MN-15, MN-16, MN-17, MN-19, ST-11, ST-12, ST-16/ST-31, ST-32 |
| PASS with notes | MN-21 (BUG-08 not exercised live), MN-22/TM-07 (replay ran, but see BUG-13), ST-13 (malformed JSON OK, bad values not), GR-22 |
| FAIL (bug already open) | MN-07 (BUG-05), MN-18 (BUG-11), ST-15 (BUG-06), ST-20/ST-25/TM-04 under Anim OFF (BUG-14), ST-21 (BUG-15), GR-08 (BUG-17, BUG-19), GR-20 (BUG-22), TM-05 (BUG-23), MN-24 (BUG-27) |
| FAIL (**new**) | MN-11 stats (NEW-1 extended), NEW-2 config values not validated, NEW-3 font leak without Settings, NEW-4 "(1 rounds)" |
| Not run | ST-14 (localStorage was never blocked), ST-22 (volume 0), ST-23 failure path (sounds loaded under `file://`), a YES double-click, and all Chrome, Safari and device cases |

**Status changes, from code-only to confirmed in a live run:** BUG-11, BUG-12, BUG-13, BUG-14, BUG-15, BUG-23, BUG-27.

---

## Timing (TM)

- **TM-01 PASS:** the fake load took 1003, 1013 and 993 ms over 3 reloads. The Ticker ran at 59.3 fps.
- **TM-02 / TM-03 (data):**
  - Anim ON, 4 players: one round of 3 AI turns took about 30 s.
  - Anim OFF, 7 players: 3 rounds took 4.3, 4.0 and 3.8 s, for 9 to 11 AI battles each. Successive `start_player` calls were 210–390 ms apart.
- **TM-04 FAIL (BUG-14):** with Anim OFF a human battle resolves in 28–35 ms. No sums are shown and no dice/success/fail sound plays.
- **TM-05 FAIL (BUG-23):** the tab was hidden for 17.8 s. While hidden the Ticker dropped to about 1 Hz (tick gaps of 1001–1045 ms), and after it returned to the foreground the state was intact (`redeploy_first_click`). Because timing is counted in frames, any frame-counted wait runs about 60× slower in a background tab. That effect during AI turns was inferred from the tick rate, not timed directly.
- **TM-06:** after game over, the TITLE and HISTORY buttons appeared about 5.9 s after the end was detected, once the effect finished. The alpha of `mes` reaches 1.6, which is harmless.
- **TM-07:** a 564-step replay took 54.7 s.
- **TM-23 PASS:** double-clicking END TURN and double-clicking DONE each fired once (one `start_supply`).
- **TM-24 PASS:** none of 227 clicks during AI turns had any effect, including 139 during battle animations.

## Menus (MN)

- **MN-01 PASS:** the title shows START, SETTINGS and TOP PAGE. On a fresh load the copyright is 32px Roboto.
- **MN-02 PASS:** only the button under the cursor switches to its "press" frame, and it resets when the cursor leaves.
- **MN-04 PASS:** all 7 player counts highlight when chosen and set `pmax`.
- **MN-05 PASS**, **MN-08 PASS** (rechecked).
- **MN-06 PASS:** NO rerolled the map 5 times, giving a new map each time. Stage children stayed at 91, so nothing leaked, and the labels stayed YES/NO on a first game.
- **MN-07 FAIL (BUG-05):** on the second game in a session, the board-confirm NO button reads **"DIPLOMACY"**.
- **MN-10 PASS:** END TURN → `start_redeploy`. DONE appears at (450, 804), and END TURN and DIPLOMACY are hidden.
- **MN-11 FAIL (NEW-1 extended, BUG-25):** the stats in the diplomacy overlay are stale even when the human doesn't move first.
  - **Dice:** P3's box showed 17 dice when the real count was 30.
  - **"Territories":** shows `area_tc`, the largest connected group, not the total number of areas. The human had 13 vs 14 real. Others showed 2 when they really had 5 or 6.
  - **Duration:** the subtitle read "(2 turns)" with 4 players.
- **MN-12 PASS:** CLOSE removes the overlay and returns to `first_click`.
- **MN-13 PASS:**
  - The overlay showed "Player 3 accepted your alliance!" and "(Non-aggression for 2 rounds)".
  - It closed itself after 2007 ms and called `start_man`.
  - The status line then read "Allied with P3 (2 rounds)".
- **MN-15 PASS:** DIPLOMACY is hidden while an alliance is active.
- **MN-16 PASS** (natural case): a source with 2 dice gives 1 picker button.
- **BUG-12 CONFIRMED live:** forced with source 8 and destination 6.
  - The picker offers 3. Picking 3 moves only 2 (8→6, 6→8), and no message says so.
  - With a full destination (8/8) the picker still shows 3 buttons, and `execute_redeploy` returns false.
- **MN-17 PASS:** the picker is modal. Clicks on the map, on an enemy area and on the END TURN position were all ignored.
- **MN-18 FAIL (BUG-11 CONFIRMED live):** DONE committed the one picked move (2→1, 4→5) and went straight to `start_supply`. There is no way to make a second move.
- **MN-19 PASS:** game over (the human was eliminated in round 13) shows TITLE and HISTORY with the correct labels. Settings had not been visited.
- **MN-21 PASS with notes:**
  - Starting a new game reset `current_round`, `diplomacy_used_round`, alliance expiry, betrayals and power.
  - BUG-08 wasn't exercised, because the alliance had already expired before the game ended.
  - The code still confirms it: `game.start_game` doesn't reset `this.alliances`.
- **MN-22 PASS with notes:**
  - TITLE and TOP PAGE stay visible during the replay. In game 1 the final replay board matched the real board exactly.
  - That match doesn't clear BUG-13: every area that had been redeployed was later attacked, which overwrote its dice.
- **BUG-13 CONFIRMED live** (game 2):
  - Snapshot at the `start_supply` after redeploying 1 die from area 23 to area 18 (`his_c` 43): real 23=3, 18=2; replay 23=4, 18=1.
  - At `his_c` 96, area 18 still differs (real 2, replay 1).
- **MN-24 FAIL (BUG-27):** none of Tab, Enter, Space, Esc, ArrowDown, "1" or "s" changed the state. The canvas has `tabIndex=-1`, so the only element Tab can reach is the footer link.

## Settings (ST)

- **ST-08 (note):** controls give no hover feedback. Settings has no `move_func`, and the cursor stays `default`.
- **ST-11 PASS:** with a saved config in place, changing all six options (with the dark preview on) and then pressing Cancel restored the saved values and the light theme.
- **ST-12 PASS:** reloaded with `{dark:false, sound:true, vol:0.2, ...}` stored. The body (#eee) and the canvas (#fff) were light by the time the title appeared, and `soundon` was true. A flash before first paint couldn't be observed, because the harness can't see paints before `DOMContentLoaded`. The theme is applied at `DOMContentLoaded`, and the default dark CSS is in the page.
- **ST-13 PASS with notes:**
  - **Malformed JSON** (`{"darkMode":fal`): the game falls back to defaults with no error and the title works.
  - **Well-formed JSON with wrong types** (`soundVolume:"loud"`, `darkMode:"no"`, `allowAlliances:null`): see **NEW-2** below.
- **ST-15 FAIL (BUG-06):**
  - Changing all six options through the working hit zones and pressing Save returned to the title, not to a new game.
  - START then read "SAVE & START".
  - localStorage held the saved values. The sounds (8 instances) loaded over http in about 390 ms, and the click sound played at volume 0.198.
- **ST-16 / ST-31 PASS:** with Redeploy OFF and Alliances OFF, only END TURN is shown and DIPLOMACY is gone.
- **ST-32 PASS:** with Redeploy OFF, END TURN goes straight to `start_supply`.
- **ST-20 / ST-25 FAIL with Anim OFF (BUG-14 CONFIRMED live):**
  - With Sound ON, the only sound during AI turns was `snd_myturn`.
  - A human battle played `snd_click` twice and nothing else, and its sums were never shown.
  - ST-20 with Anim ON was not run separately (see ST-21).
- **ST-21 FAIL (BUG-15 CONFIRMED live):**
  - Reloaded with sound saved ON and started a game without opening Settings.
  - `soundon=true`, but `instance` is empty, so all `snd_dice` calls were made with no loaded instance and nothing could be heard.
  - Sounds load only through Save in Settings.
- **ST-23 (not reproduced):** under `file://` in Firefox, Save loaded all 8 sounds with no errors or warnings, so the load-failure path wasn't triggered. localStorage also worked under `file://`.

## Graphics (GR)

- **GR-08 PARTIAL:**
  - After saving the light theme, the body (#eee) and the canvas (#fff) repaint.
  - The copyright is then **51px Anton** in `#aaa` (BUG-17), and unselected player counts are `#ccc` (BUG-19).
- **GR-20 FAIL (BUG-22):**
  - The viewport was resized from 900×900 to 768×1024 mid-game. The canvas stayed 900×900 at (0,0), the page scrolls horizontally (scrollWidth 900), and END TURN (x=450 plus its width) is partly outside the viewport.
  - `nume/deno` didn't change.
- **GR-22 PASS:** after that resize, area clicks still hit the right area (`area_from` = the clicked area), because the canvas didn't move.

---

## New findings

### NEW-1 (extended): diplomacy stats are wrong in two ways
This builds on NEW-1 in the P0 results.
- `dice_c` and `area_c` are stale on the human's turn (BUG-25).
- The overlay's "territories" number is `area_tc` (the largest connected group), not the total number of areas the player owns.
- **Fix direction:** recompute with `set_area_tc` for each player before drawing the overlay, and label or show the total area count.

### NEW-2: config values are not validated (P2)
- **Where:** `config.js` `GameConfig.load`. It copies stored fields without checking their types.
- **Repro:** store `{"soundVolume":"loud","darkMode":"no","allowAlliances":null}` and reload.
- **Observed:**
  - `darkMode="no"`, which is truthy, so the dark theme applies.
  - `soundVolume="loud"`, so Settings shows **"Volume: NaN%"**.
  - `allowAlliances=null`, so DIPLOMACY disappears and Settings shows Alliances as OFF.
- **Fix direction:** when loading, coerce each field with `typeof x === 'boolean'` or `Number.isFinite`, clamp it, and fall back to the default per field.

### NEW-3: the title font leaks without visiting Settings (BUG-17 variant)
After one full game, with Settings never opened, the title copyright renders in **25px Roboto**. The `sn_mes` font from `start_man` / `start_redeploy` carries over. Fix as for BUG-17: `start_title` should set the `sn_mes` font explicitly.

### NEW-4: "(1 rounds)" (copy, P3)
When the alliance duration is 1, the status and overlay text say "1 rounds". This is related to BUG-21.

### Note: the win screen has only HISTORY
`start_win` shows a HISTORY button but no TITLE button. To get back to the title, the player has to go through the replay. This was found by reading the code. No game was won live.

---

## Not run / follow-ups
- **BUG-08 forced repro:** form an alliance, go to TITLE straight away, start a new game, and check `game.alliances`.
- **ST-14:** localStorage blocked (needs a privacy-mode profile or stubbing `Storage.prototype`).
- **ST-22:** volume 0.
- A YES double-click on the board confirm.
- Chrome, Safari and real devices (the MB-* cases).
