# Sound Support in Dice Wars

## Running the Game

**Sound files will NOT work when opening index.html directly in a browser (file:// protocol).**

This is a browser security limitation. To enable sound support, you must run the game from a web server.

### Option 1: Quick Python Server (Recommended)

```bash
cd /Users/thomaslarson/gamedev/dicewars/reloaded
python3 -m http.server 8000
```

Then open: `http://localhost:8000`

### Option 2: Node.js Server

```bash
cd /Users/thomaslarson/gamedev/dicewars/reloaded
npx http-server -p 8000
```

Then open: `http://localhost:8000`

### Option 3: PHP Server

```bash
cd /Users/thomaslarson/gamedev/dicewars/reloaded
php -S localhost:8000
```

Then open: `http://localhost:8000`

## Current Behavior

- **Without Web Server:** Game works perfectly, but sound is disabled
- **With Web Server:** Full sound support when enabled in settings

## Why This Happens

Browser security prevents loading local audio files via `file://` URLs. This is to prevent malicious websites from accessing your local files. Running from a web server (`http://localhost`) bypasses this restriction safely.

## Playing Without Sound

The game is fully functional without sound! All features work:
- Configuration system
- Dice redeployment
- AI alliances
- All gameplay mechanics

Sound is optional for the full Dice Wars experience.
