# Known Issues - Quick Reference

**Last Updated:** February 3, 2026

## 🔴 Issue #1: Settings UI Not Clearing
**Priority:** HIGH (visual bug)
**Impact:** Settings menu overlay remains visible on title screen

### Fix
Add one line to `main.js:461` (start_title function):

```javascript
function start_title(){
    var i;

    stage.removeChild(stage.getChildByName("settings_ui")); // ADD THIS LINE

    for( i=0; i<sn_max; i++ ) spr[i].visible = false;
    // ... rest of function
}
```

**Estimated Time:** 5 minutes

---

## 🔴 Issue #2: Dice Picker Buttons Don't Respond
**Priority:** HIGH (breaks redeployment feature)
**Impact:** Cannot complete dice redeployment (stuck on picker screen)

### Quick Fix
Expand hit detection area in `main.js:1018` (click_dice_picker):

```javascript
function click_dice_picker(){
    var maxDice = game.adat[redeploy_source].dice - 1;
    var picker = stage.getChildByName("dice_picker");
    if( !picker ) return;

    for( var i = 1; i <= maxDice; i++ ) {
        var btn = picker.getChildByName("dice_btn_" + i);
        if( btn ) {
            var pt = btn.globalToLocal(stage.mouseX, stage.mouseY);

            // CHANGE THIS LINE (expand from 35/25 to 50/35):
            if( Math.abs(pt.x) < resize(50) && Math.abs(pt.y) < resize(35) ) {
                execute_redeploy_move(i);
                return;
            }
        }
    }
}
```

### Better Fix (Recommended)
Use standard button system instead of custom click detection. Replace dice picker with buttons from btn_func array.

**Estimated Time:** 15 minutes (quick) or 30 minutes (better)

---

## 🟡 Issue #3: Sound System Non-Functional
**Priority:** MEDIUM (optional feature)
**Impact:** No audio feedback even when running from web server

### Root Causes
1. Sound loading disabled at startup (line 359)
2. Sound instances not created when enabling in settings
3. Possible missing sound files

### Fix Steps

**Step 1:** Verify sound files exist
```bash
ls -la /Users/thomaslarson/gamedev/dicewars/reloaded/sound/
# Should show: button.wav, clear.wav, click.wav, dice.wav,
#              fail.wav, myturn.wav, over.wav, success.wav
```

**Step 2:** Modify save_settings() at `main.js:1847`:

```javascript
function save_settings(){
    // ... existing code ...

    soundon = settings_toggles.soundEnabled && !touchdev;

    // REPLACE THIS SECTION:
    if( soundon && !instance["snd_button"] ){
        console.log("Loading sounds...");
        var queue = new createjs.LoadQueue(false);
        queue.installPlugin(createjs.Sound);
        queue.loadManifest(manifest, true);
        queue.addEventListener("fileload", handleFileLoad);
        queue.addEventListener("complete", function(){
            console.log("Sounds loaded successfully");
            playSound("snd_button");
            start_title(); // MOVE start_title() HERE
        });
        queue.addEventListener("error", function(evt){
            console.error("Sound load failed:", evt);
            soundon = false;
            start_title(); // ALSO HERE
        });
        // DON'T call start_title() here - let callbacks handle it
    } else {
        playSound("snd_button");
        start_title(); // ONLY HERE for already-loaded sounds
    }
}
```

**Step 3:** Test from web server
```bash
cd /Users/thomaslarson/gamedev/dicewars/reloaded
python3 -m http.server 8000
# Open: http://localhost:8000
# Enable sound in settings
# Check browser console for "Sounds loaded successfully"
```

**Estimated Time:** 30 minutes

---

## Testing After Fixes

### Minimal Test (5 min)
1. Open game → Settings → Toggle dark mode → SAVE & START
2. Check: Settings UI cleared from title screen ✓
3. Start game → End Turn → Click redeployment dice number
4. Check: Dice moved successfully ✓

### Full Test (15 min)
1. Run from web server: http://localhost:8000
2. Settings → Enable sound → SAVE & START
3. Check: Hear button click sound ✓
4. Test all game features (attack, redeployment, alliances)
5. Check: All sounds play correctly ✓

---

## Workarounds (If Not Fixing Immediately)

### Issue #1 Workaround
Refresh page instead of using CANCEL button

### Issue #2 Workaround
Skip redeployment - disable in settings or just click DONE immediately

### Issue #3 Workaround
Play without sound (all gameplay features work perfectly)

---

## Priority Order for Next Session

1. **Fix dice picker** (15 min) - Breaks core feature
2. **Fix settings UI** (5 min) - Visual bug, easy fix
3. **Fix sound system** (30 min) - Optional feature, most complex

**Total Time:** ~1 hour for all three fixes
