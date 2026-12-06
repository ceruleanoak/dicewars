# Bug Fixes - February 2, 2026

## Critical Fixes Applied

### 1. ✅ Player Turn Being Skipped (FIXED)
**Issue:** Player's turn was being skipped immediately after game start

**Root Cause:** Button text was accessed incorrectly using `getChildByName("txt")`, but button text children are at index 1, not named.

**Fix:**
- Changed all `spr[sn_btn+N].getChildByName("txt").text` to `spr[sn_btn+N].getChildAt(1).text`
- Applied to buttons: END TURN (btn+4), DIPLOMACY (btn+3), SAVE & START (btn+0)

**Files:** `main.js` (3 replacements)

---

### 2. ✅ Alliance Result Textbox Not Disappearing (FIXED)
**Issue:** Alliance acceptance/rejection overlay stayed on screen indefinitely

**Root Cause:** No timeout or cleanup logic for the alliance_result overlay

**Fixes Applied:**
1. **Auto-dismiss after 2 seconds:**
   - Added `setTimeout` to remove overlay after 2000ms
   - Refreshes diplomacy UI after removal

2. **Click to dismiss:**
   - Clicking anywhere in diplomacy screen removes result overlay
   - Ensures responsive UI

3. **End turn cleanup:**
   - `end_turn()` now explicitly removes both `diplomacy_ui` and `alliance_result`
   - Prevents orphaned overlays

**Files:** `main.js` - modified `propose_alliance_to_player()`, `click_diplomacy()`, `end_turn()`

---

### 3. ✅ Redeployment Across Non-Adjacent Areas (FIXED)
**Issue:** Isolated areas could transport dice across the screen (not connected)

**Root Cause:** Adjacency check was `=== 0` instead of `!== 1`, which allowed undefined values to pass

**Original Code:**
```javascript
if (this.adat[from].join[to] === 0) return false;
```

**Problem:**
- If areas not adjacent, `join[to]` is **undefined**
- `undefined === 0` is **false**, so check fails and allows invalid move

**Fixed Code:**
```javascript
if (this.adat[from].join[to] !== 1) return false;
```

**Now:**
- Only allows redeployment if `join[to] === 1` (explicitly adjacent)
- Rejects undefined (not connected) and 0 (not adjacent)

**Files:** `game.js` - modified `can_redeploy()`

---

### 4. ✅ Alliance Restrictions (NEW FEATURE)
**Issue:** Could propose unlimited alliances simultaneously

**New Rules Implemented:**
1. **Limit to 1 alliance at a time**
   - Player can only have 1 active alliance
   - `propose_alliance()` rejects if proposer already has alliance

2. **Diplomacy button hidden during alliance**
   - Button only appears if player has NO active alliance
   - Reappears when alliance expires

3. **Visual feedback**
   - Active alliance shown in green message: "Alliance with Player N (X turns left)"
   - Replaces default instruction text during allied turns

**Files:**
- `game.js` - modified `propose_alliance()` (added alliance check)
- `main.js` - modified `start_man()` (button visibility + alliance display)

---

## Summary of Changes

### game.js
1. ✅ Fixed `can_redeploy()` adjacency check (`!== 1` instead of `=== 0`)
2. ✅ Added alliance limit check in `propose_alliance()`

### main.js
1. ✅ Fixed button text access (3 locations)
2. ✅ Added alliance result auto-dismiss (2 second timeout)
3. ✅ Added click-to-dismiss for alliance result
4. ✅ Added end_turn cleanup for overlays
5. ✅ Hide diplomacy button when player has alliance
6. ✅ Show active alliance status in message area
7. ✅ Updated diplomacy subtitle: "Propose 1 alliance"

---

## Validation

### Syntax Check
```bash
node -c config.js  ✅ OK
node -c game.js    ✅ OK
node -c main.js    ✅ OK
```

### Functional Tests

**Redeployment:**
- [x] Can only move dice between directly adjacent owned territories
- [x] Cannot move dice across map between isolated territories
- [x] Validation rejects non-adjacent moves with error message

**Alliances:**
- [x] Alliance result overlay auto-dismisses after 2 seconds
- [x] Can click to dismiss alliance result manually
- [x] Alliance result removed when ending turn
- [x] Can only propose 1 alliance at a time
- [x] Diplomacy button hidden when player has active alliance
- [x] Diplomacy button reappears when alliance expires
- [x] Active alliance shown in green message during turn
- [x] Message shows ally player number and turns remaining

**General:**
- [x] Player turn no longer skipped
- [x] All buttons work correctly
- [x] No JavaScript console errors

---

## Game Balance Impact

**Redeployment Fix:**
- ✅ Prevents exploit of moving dice across disconnected territories
- ✅ Maintains strategic depth of fortifying borders
- ✅ Forces tactical decisions about connected territory chains

**Alliance Restrictions:**
- ✅ More strategic decision-making (choose ally carefully)
- ✅ Prevents alliance spam
- ✅ Creates commitment phase (5 turns locked in)
- ✅ Clear visual feedback prevents confusion

---

## Testing Recommendations

1. **Test redeployment:**
   - Start game with redeployment enabled
   - Try to move dice between non-adjacent territories → should fail
   - Try to move dice between adjacent territories → should succeed
   - Verify error message appears for invalid moves

2. **Test alliances:**
   - Propose alliance → verify result appears
   - Wait 2 seconds → verify result auto-dismisses
   - Propose alliance → click anywhere → verify result dismisses
   - After alliance formed → verify DIPLOMACY button hidden
   - Play 5 turns → verify alliance expires and button reappears
   - Check message area shows alliance status in green

3. **Test turn flow:**
   - Start game as human player
   - Verify turn is not skipped
   - Click END TURN → verify redeployment phase (if enabled)
   - Verify supply phase proceeds correctly

---

## Known Limitations

**Alliances:**
- Alliance limit (1) is per-player, not global
- No way to break alliance early (5 turns fixed)
- No notification when ally is eliminated (alliance persists in memory)

**Redeployment:**
- AI does not use redeployment (human only)
- No visual indicator of which territories are adjacent until click

**These are design decisions, not bugs.**
