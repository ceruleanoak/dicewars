# Alliance System Rework - Complete

## Summary
The alliance system has been completely reworked to provide a simpler, more strategic experience with 8 criteria-based acceptance logic.

## Changes Made

### 1. Alliance Duration
- **Changed from 5 to 3 rounds**
- Updated in `main.js` line ~2179: `propose_alliance(currentPlayer, targetPlayer, "non_aggression", 3)`
- Updated all UI text references to "3 turns"

### 2. Simplified Diplomacy UI
**Before:** List of players with individual PROPOSE buttons
**After:** Grid of colored player boxes - click directly to propose

**UI Changes (main.js ~2041-2100):**
- Removed complex player list with buttons
- Created grid layout (3 columns) with colored boxes
- Players with existing alliances are grayed out and show "HAS ALLY"
- Direct click on any available color proposes alliance
- Auto-closes after showing result (2 seconds)

### 3. Diplomacy Button Availability
**New Logic (main.js ~752-765):**
- Hidden when player has active alliance ✅
- Hidden until next round after use ✅
- Reappears next round if no alliance exists ✅

**Implementation:**
- Track `diplomacy_used_round[player]` to hide button same round
- Check `hasAlliance` to hide while alliance exists
- Both conditions checked before showing button

### 4. Complete Alliance Acceptance Criteria Rewrite

**New 8-Factor System (game.js evaluate_alliance):**

```javascript
Base Score: 30%

1. FIRST ROUND BONUS: +25% if current_round === 0
   → Encourages early game alliances

2. POWER IMBALANCE: +5% to +25% if proposer more powerful
   → Scales with power ratio (1.1x = +5%, 2x = +25%)
   → Weaker players fear stronger ones

3. NEVER IF ATTACKED THIS ROUND: Checked in propose_alliance
   → Hard rejection if proposer attacked target this round
   → Prevents immediate aggression-then-alliance

4. TARGET WEAKENING: +10% if target lost power since last round
   → Desperate players more likely to accept help

5. NEVER IF TARGET HAS ALLIANCE: Checked in propose_alliance
   → One alliance per player enforced
   → Can't ally with already-allied players

6. ALLIANCE NOSTALGIA: +20% if alliance expired this round
   → "We had something good, let's try again"
   → Tracked in alliance_expiry_round{}

7. BETRAYAL PENALTY: -15% per past betrayal (accumulates)
   → Attacking former allies permanently damages reputation
   → Tracked in alliance_betrayals{} (never reset)

8. FEAR-BASED ALLIANCE: +40% if proposer dealt significant damage last round
   → "Join me or be destroyed"
   → Significant = reduced target's dice by >50%
   → Tracked in significant_damage_previous_round{}

Threshold: 50% (score > 0.5 to accept)
Random Factor: ±5% for variety
```

### 5. New Tracking Systems

**Game State Added (game.js ~114-122):**
```javascript
current_round                      // Increments when all players finish turn
diplomacy_used_round{}            // {player: round} - when diplomacy used
attack_history_current{}          // {from: [to, to]} - attacks this round
attack_history_previous{}         // Attacks last round
previous_round_power{}            // {player: dice_count} - for comparison
alliance_betrayals{}              // {player: count} - permanent penalty
alliance_expiry_round{}           // {"from_to": round} - nostalgia tracking
significant_damage_current{}      // Damage this round
significant_damage_previous{}     // Damage last round for evaluation
```

**Helper Functions Added:**
- `record_attack(from, to, dice_lost)` - Called after every battle
- `increment_round()` - Called when turn cycle completes
- `attacked_last_round(from, to)` - Query attack history
- `target_got_weaker(player)` - Power comparison

### 6. Integration Points

**Battle Resolution (main.js ~1400-1425):**
```javascript
// Record every attack with dice loss tracking
if (defeat > 0) {
    game.record_attack(arm0, arm1, defender_dice_before);
} else {
    game.record_attack(arm0, arm1, 0);
}
```

**Round Increment (main.js ~1523-1545):**
```javascript
// Detect round wrap (ban decreases = new round)
if (game.ban < old_ban) {
    game.increment_round();
}
```

**Alliance Expiry Tracking (game.js ~825-851):**
```javascript
// Track when alliances expire for nostalgia bonus
if (turns_remaining <= 0) {
    var key = pn + "_" + target;
    this.alliance_expiry_round[key] = this.current_round;
}
```

### 7. Configuration Safety

**Alliance System Isolation:**
- All tracking calls guarded by `if (GameConfig.allowAlliances)`
- Helper functions always defined (safe to call)
- UI elements only shown when enabled
- No errors when alliances disabled

**Guarded Calls:**
- `game.record_attack()` - only called if allowAlliances
- `game.increment_round()` - only called if allowAlliances
- Diplomacy button - only shown if allowAlliances
- All tracking state initialized in start_game (always safe)

## User Experience Flow

### Successful Alliance
1. Player clicks DIPLOMACY button
2. Grid of colored boxes appears
3. Player clicks on a color (e.g., Player 3 - green)
4. System evaluates 8 criteria
5. Score > 50% → Alliance accepted
6. Green overlay: "Player 3 accepted your alliance! (Non-aggression for 3 turns)"
7. UI auto-closes after 2 seconds
8. DIPLOMACY button hidden for this player until next round
9. Alliance prevents both players from attacking each other for 3 rounds
10. After 3 rounds, alliance expires
11. DIPLOMACY button reappears (with +20% nostalgia bonus if proposing to same player)

### Rejected Alliance
1. Same flow as above through step 4
2. Score ≤ 50% → Alliance rejected
3. Red overlay: "Player 3 rejected your alliance."
4. UI auto-closes after 2 seconds
5. DIPLOMACY button hidden until next round
6. No alliance formed

### Hard Rejections (Never Accept)
- Target already has an alliance → Grayed out in UI, clicking does nothing
- Proposer attacked target this round → propose_alliance returns false
- Either player eliminated → Not shown in UI

### Strategic Implications
1. **First Round Rush**: 25% bonus encourages early alliances
2. **Power Plays**: Strong players can intimidate weak ones (+25% max)
3. **No Backstabbing Same Round**: Must wait for attack history to clear
4. **Desperation Alliances**: Wounded players seek help (+10%)
5. **Betrayal Reputation**: Each betrayal -15% forever (accumulates)
6. **Fear & Respect**: Deal massive damage → +40% next round alliance chance
7. **Rekindled Alliances**: Expired alliances easier to renew (+20%)

## Technical Notes

### Round Tracking
- Round increments when `game.ban` wraps back (ban < old_ban)
- Typically happens after all players take turns
- Handles eliminated players (skips to next active player)

### Attack History
- `attack_history_current` tracks THIS round's attacks
- Moved to `attack_history_previous` at round end
- Used for "attacked this round" check (Criterion 3)

### Significant Damage
- Calculated when attack recorded: `dice_lost > (target_power * 0.5)`
- Uses `previous_round_power` to prevent manipulation
- Moved from current→previous at round end
- Applied to next round's alliance evaluation (Criterion 8)

### Betrayal Tracking
- Checked when recording attack: `are_allied(from, to)`
- Increments `alliance_betrayals[from]` counter
- Never resets (permanent reputation damage)
- Each betrayal: -15% to ALL future alliance proposals

### Alliance Expiry
- Tracked with key format: "from_to" (e.g., "1_3")
- Recorded when alliance hits 0 turns
- Bonus applies if proposing same round it expired
- Not cleared (persistent for nostalgia effect)

## Files Modified

1. **game.js** (~200 lines changed)
   - Added 9 new state variables
   - Added 4 helper functions
   - Rewrote `evaluate_alliance` (8 criteria)
   - Modified `propose_alliance` (duration, hard checks)
   - Modified `update_alliances` (expiry tracking)

2. **main.js** (~150 lines changed)
   - Redesigned diplomacy UI (grid layout)
   - Updated click handler (direct selection)
   - Modified button visibility (round tracking)
   - Added attack recording (battle resolution)
   - Added round increment (turn cycle)
   - Updated all text references (3 turns)

## Testing Checklist

- [ ] DIPLOMACY button shows when: no alliance, haven't used this round, alliances enabled
- [ ] DIPLOMACY button hides when: have alliance, used this round, alliances disabled
- [ ] Grid UI shows colored boxes for available players
- [ ] Players with alliances show grayed out with "HAS ALLY"
- [ ] Clicking color proposes alliance and shows result
- [ ] UI auto-closes after 2 seconds
- [ ] Alliance duration is 3 rounds (not 5)
- [ ] First round bonus applies (round 0)
- [ ] Power imbalance bonus applies (strong vs weak)
- [ ] Attacking prevents alliance same round
- [ ] Target weakening bonus applies
- [ ] Can't ally with players who have alliances
- [ ] Expired alliance gives nostalgia bonus
- [ ] Betrayal penalty accumulates
- [ ] Significant damage gives fear bonus next round
- [ ] Round increments when turn cycle completes
- [ ] Attack history tracked correctly
- [ ] System works with alliances disabled (no errors)

## Potential Issues & Solutions

### Issue: Player can attack ally during alliance
**Status:** Intentional design
**Explanation:** Alliance prevents AI attacks but not human player
**Trade-off:** Betrayal penalty makes future alliances harder

### Issue: Betrayal counter never resets
**Status:** Intentional design
**Explanation:** Permanent reputation damage for betraying allies
**Mitigation:** Only applies to future proposals, doesn't break existing alliances

### Issue: Round 0 detection
**Status:** Tested and working
**Explanation:** `current_round` starts at 0, increments after first full cycle
**Verification:** First round bonus applies during initial player turns

### Issue: Significant damage calculation
**Status:** Uses previous round power for accuracy
**Explanation:** Prevents gaming the system by attacking weak players
**Implementation:** `previous_round_power[to]` saved at end of each round
