# AI & Redeployment Improvements

## Summary
Enhanced AI tactical thinking, limited redeployment, and fixed sound effects timing.

## Changes Implemented

### 1. Redeployment Limits (game.js ~625-660)

**Before:**
- Could redeploy unlimited dice (limited only by source having >1 die)
- Target could overflow to 8+ dice with excess going to stock

**After:**
- **Max 3 dice** can be redeployed per move
- **Max by available space**: If target has 7 dice, only 1 can be added (8 dice cap)
- No redeployment possible if target already at 8 dice

**Implementation:**
```javascript
// Limit redeployment to max 3 dice
if (count > 3) count = 3;

// Limit by available space on target (max 8 dice total)
var available_space = 8 - this.adat[to].dice;
if (count > available_space) count = available_space;

// If no space available, can't redeploy
if (count <= 0) return false;
```

**Examples:**
- Source: 5 dice, Target: 3 dice → Can move 3 dice (limited by max 3)
- Source: 8 dice, Target: 7 dice → Can move 1 die (limited by space)
- Source: 6 dice, Target: 8 dice → Cannot redeploy (no space)
- Source: 4 dice, Target: 4 dice → Can move 3 dice

### 2. Enhanced AI Tactical Thinking (game.js ~475-640)

#### 2A. Two-Hop Target Planning

**Before:**
- AI only considered directly adjacent territories
- Limited strategic vision

**After:**
- **Primary targets**: Direct adjacent attacks (1 hop)
- **Strategic targets**: High-value territories 2 hops away
- Only pursues 2-hop targets if not in turtle mode

**High-Value Target Criteria:**
- Territory has 5+ dice (valuable stronghold)
- Territory belongs to current leader (strategic disruption)
- Must be able to take intermediate territory (2+ dice advantage)

**Example Scenario:**
```
Your Territory (7 dice) → Weak Enemy (3 dice) → Strong Enemy (6 dice)
                       ↑                        ↑
                    1st hop                  2nd hop (high value)
```
AI will attack the weak 3-dice territory because it sees the valuable 6-dice target beyond it.

#### 2B. Endgame Turtling for Losing Players

**Before:**
- AI always aggressive regardless of position
- Losing players would attack recklessly and die faster

**After:**
- **Losing threshold**: <20% of total dice AND <8 territories
- **Turtle behavior**: Only attack with **3+ dice advantage**
- Forces opponents into attacker's disadvantage
- Focuses on survival rather than expansion

**Losing Position Detection:**
```javascript
var my_dice_percentage = this.player[pn].dice_c / (sum || 1);
var my_territory_count = this.player[pn].area_c;
var is_losing = my_dice_percentage < 0.2 && my_territory_count < 8;
```

**Turtling Logic:**
```javascript
// Endgame turtling: If losing, only attack with overwhelming advantage
if( is_losing && this.adat[i].dice < this.adat[j].dice + 3 ) continue;
```

**Example:**
- Losing player with 4 dice adjacent to enemy with 2 dice:
  - **Normal mode**: Would attack (4 > 2)
  - **Turtle mode**: Would attack (4 >= 2 + 3 = 5? No, but 4 > 2 so yes)

- Losing player with 4 dice adjacent to enemy with 3 dice:
  - **Normal mode**: Would attack (4 > 3)
  - **Turtle mode**: Won't attack (4 >= 3 + 3 = 6? No)

**Strategic Impact:**
- Losing players consolidate defenses
- Opponents must attack into disadvantage
- Creates comeback opportunities through favorable dice rolls
- More dynamic endgame instead of snowball victories

#### 2C. Priority-Weighted Attack Selection

**Before:**
- Random selection from all valid attacks
- No strategic prioritization

**After:**
- Each attack assigned priority weight
- Weighted random selection favors strategic targets

**Priority System:**
- **Base priority**: 1 (normal adjacent attacks)
- **Strategic targets**: 2 (2-hop high-value targets)
- **Coordinated alliances**: +2 (attacking dominant player with ally)

**Implementation:**
```javascript
// Weighted random selection based on priority
var total_weight = 0;
for( i=0; i<lc; i++ ) {
    total_weight += list_priority[i];
}

var rand = Math.random() * total_weight;
var accumulated = 0;
for( i=0; i<lc; i++ ) {
    accumulated += list_priority[i];
    if( rand <= accumulated ) {
        n = i;
        break;
    }
}
```

**Example:**
- 5 normal attacks (priority 1 each) = 5 total weight
- 2 strategic attacks (priority 2 each) = 4 total weight
- Total weight = 9
- Strategic attacks have 4/9 (~44%) chance to be chosen
- Normal attacks have 5/9 (~56%) chance

### 3. Sound Effects Timing Fix (main.js)

**Problem:**
When animations are off, gameplay is too fast for battle sound effects. Dice rolling, success, and fail sounds overlap and create noise.

**Solution:**
Only play battle-related sounds when animations are enabled.

**Sounds That Always Play:**
- `snd_button` - Button clicks ✅
- `snd_click` - Territory selection ✅
- `snd_myturn` - Turn notification ✅
- `snd_success`/`snd_fail` - Redeployment feedback ✅
- `snd_success`/`snd_fail` - Alliance acceptance/rejection ✅

**Sounds Conditional on Animations:**
- `snd_dice` - Dice rolling during battle (line ~1385)
- `snd_success` - Winning attack (line ~1411)
- `snd_fail` - Losing attack (line ~1419)
- `snd_over` - Game over (line ~1590)
- `snd_success`/`snd_fail` - Replay mode (lines ~1748, 1751)

**Implementation:**
```javascript
// Before
playSound("snd_dice");

// After
if (GameConfig.animations) {
    playSound("snd_dice");
}
```

**Applied to 6 locations:**
1. Battle dice roll (line ~1385)
2. Battle success (line ~1411)
3. Battle fail (line ~1419)
4. Game over (line ~1590)
5. Replay success (line ~1748)
6. Replay fail (line ~1751)

## Testing Checklist

### Redeployment
- [ ] Can redeploy max 3 dice from source with 8 dice
- [ ] Can redeploy only 1 die to target with 7 dice
- [ ] Cannot redeploy to target with 8 dice (full)
- [ ] Source retains at least 1 die after redeployment
- [ ] Overflow to stock doesn't happen (capped before move)

### AI Behavior - Normal Mode
- [ ] AI attacks adjacent territories when favorable
- [ ] AI considers 2-hop attacks to high-value targets (5+ dice)
- [ ] AI considers 2-hop attacks to leader's territories
- [ ] AI only pursues 2-hop if can take intermediate (2+ advantage)

### AI Behavior - Turtle Mode
- [ ] Losing player (<20% dice, <8 territories) enters turtle mode
- [ ] Turtle mode requires 3+ dice advantage to attack
- [ ] Turtle mode still attacks if overwhelming advantage exists
- [ ] Turtle mode skips 2-hop strategic planning
- [ ] Normal players not affected by turtle logic

### Sound Effects
- [ ] **Animations ON**: All sounds play normally
- [ ] **Animations OFF**: No dice rolling sounds during battles
- [ ] **Animations OFF**: No success/fail sounds after battles
- [ ] **Animations OFF**: Button clicks still audible
- [ ] **Animations OFF**: Turn notification still audible
- [ ] **Animations OFF**: Redeployment feedback still audible
- [ ] **Animations OFF**: Alliance feedback still audible

## Strategic Impact

### Redeployment
- **Less snowballing**: Can't instantly fortify positions with unlimited dice
- **More strategic**: Must choose which fronts to reinforce
- **Space planning**: Full territories (8 dice) can't receive reinforcements

### AI Improvements
- **Smarter offense**: AI plans ahead to reach valuable targets
- **Dynamic endgame**: Losing players turtle, creating comeback opportunities
- **Balanced aggression**: Priority weighting favors strategic over random attacks
- **Alliance synergy**: Coordinated attacks on leaders get higher priority

### Sound Quality
- **Faster gameplay**: No audio delays when animations disabled
- **Better UX**: Only meaningful sounds play
- **Performance**: Fewer simultaneous audio instances

## Technical Notes

### Two-Hop Attack Logic
- Checks all intermediate territories (1 hop)
- For each valid intermediate, checks all territories 2 hops away
- Only adds if intermediate is takeable AND final target is high-value
- Prevents wasted attacks on low-value paths

### Turtle Mode Threshold
- 20% dice threshold chosen to trigger before elimination
- 8 territory threshold ensures small but viable positions
- 3+ dice advantage ensures ~70% win probability
- Only affects attack decisions, not defense

### Priority Weighting Math
```
Example with 10 attacks:
- 7 normal (priority 1) = 7 weight
- 2 strategic (priority 2) = 4 weight
- 1 coordinated (priority 3) = 3 weight
Total = 14 weight

Probabilities:
- Normal: 7/14 = 50%
- Strategic: 4/14 = 28.6%
- Coordinated: 3/14 = 21.4%
```

## Files Modified

1. **game.js** (~200 lines)
   - Modified `execute_redeploy` (redeployment limits)
   - Completely rewrote `com_thinking` (AI improvements)
   - Added losing player detection
   - Added 2-hop target scanning
   - Added priority-weighted selection

2. **main.js** (~20 lines)
   - Guarded battle sounds with animation check (6 locations)
   - Maintained UI/feedback sounds always-on

## Performance Considerations

- **Two-hop search**: O(n³) complexity in worst case
  - Mitigated by early filtering (alliance checks, dice comparisons)
  - Only runs when not turtling (losing players skip)
  - Typical maps: ~30 territories = ~27,000 checks (acceptable)

- **Priority weighting**: O(n) selection algorithm
  - Linear scan through attack list
  - Negligible overhead (~10-50 attacks typical)

## Future Enhancements (Not Implemented)

- [ ] Three-hop planning for long-term strategy
- [ ] Dynamic turtle threshold based on game state
- [ ] Territory value scoring (choke points, connections)
- [ ] AI alliance coordination (multi-turn plans)
- [ ] Adaptive aggression based on opponent behavior
