# Dice Wars - Quick Start Guide

## Running the Game

### Without Sound (Easiest)
```bash
open /Users/thomaslarson/gamedev/dicewars/reloaded/index.html
```

### With Sound (Requires Web Server)
```bash
cd /Users/thomaslarson/gamedev/dicewars/reloaded
python3 -m http.server 8000
# Open: http://localhost:8000
```

## New Features

### ⚙️ Settings Menu
- Click **SETTINGS** from title screen
- Toggle dark mode, animations, sound, features
- Click **SAVE & START** to apply

### 🎲 Dice Redeployment
- After "End Turn", redeployment phase starts
- Click source territory (green), then destination (blue)
- Select how many dice to move
- Click **DONE** when finished

### 🤝 AI Alliances
- Click **DIPLOMACY** during your turn
- Propose alliance to any AI player
- Allied AI won't attack you for 5 turns
- Only 1 alliance at a time

## Known Issues (3)

1. **Settings UI doesn't clear** - Refresh page as workaround
2. **Dice picker buttons don't work** - Disable redeployment or skip
3. **Sounds don't work** - Play without sound

See KNOWN_ISSUES.md for fixes.

## Files & Documentation

- `FINAL_SUMMARY.md` - Complete session summary
- `KNOWN_ISSUES.md` - Issues and fixes
- `IMPLEMENTATION_COMPLETE.md` - Feature specs
- `BUG_FIXES.md` - Bug history
- `README_SOUND.md` - Sound setup

## Quick Fixes for Next Session

```javascript
// Fix #1: Settings UI cleanup (main.js:461)
stage.removeChild(stage.getChildByName("settings_ui"));

// Fix #2: Dice picker hit area (main.js:1027)
if( Math.abs(pt.x) < resize(50) && Math.abs(pt.y) < resize(35) ) {

// Fix #3: Sound loading (main.js:1855) - see KNOWN_ISSUES.md
```

## Current Server Status

Running: http://localhost:8000 (PID: 63689)
Stop: `pkill -f "python3 -m http.server 8000"`
