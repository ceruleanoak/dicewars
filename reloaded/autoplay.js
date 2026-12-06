/**
 * Auto-player debug tool.
 *
 * Off unless the page URL has ?autoplay=1. When on, the human seat is played by the AI
 * (attacks via game.com_thinking, auto-battler placement via game.place_one_smart),
 * boards are auto-confirmed, and finished games are logged and restarted.
 *
 * URL parameters:
 *   autoplay=1                  turn the tool on
 *   mode=classic|autobattler    game mode (default classic)
 *   games=N                     games to play (default 1)
 *   players=2..8                player count (default: the title-screen setting;
 *                               auto-battler raises it to game.AUTOBATTLER_MIN_PLAYERS)
 *   speed=N                     game ticks per frame (default 1). Battle animations are
 *                               skipped when speed > 1 (not saved to settings).
 *   maxrounds=N                 give up on a game after N rounds (default 300)
 *
 * Results: window.__autoplayLog (one entry per game) and window.__autoplayDone.
 */
var AutoPlay = (function(){
	var params = new URLSearchParams(window.location.search);
	var ap = {
		enabled: params.get("autoplay") === "1",
		mode: params.get("mode") === "autobattler" ? "autobattler" : "classic",
		games: Math.max(1, parseInt(params.get("games"), 10) || 1),
		players: parseInt(params.get("players"), 10) || 0,
		speed: Math.max(1, parseInt(params.get("speed"), 10) || 1),
		max_rounds: Math.max(1, parseInt(params.get("maxrounds"), 10) || 300),
		played: 0
	};

	window.__autoplayLog = [];
	window.__autoplayDone = false;

	// Called at the end of start_title(): start the next game if any are left
	ap.on_title = function(){
		if( ap.played >= ap.games ){
			window.__autoplayDone = true;
			return;
		}
		if( ap.speed > 1 ) GameConfig.animations = false;
		if( ap.players >= 2 && ap.players <= 8 ) game.pmax = ap.players;
		game.mode = ap.mode;
		if( game.mode === "autobattler" && game.pmax < game.AUTOBATTLER_MIN_PLAYERS ) game.pmax = game.AUTOBATTLER_MIN_PLAYERS;
		make_map();	// make_map auto-confirms the board while autoplay is on
	};

	// winner: player id, or -1 when the game was abandoned at the round cap
	ap.finish_game = function( winner ){
		ap.played++;
		var entry = {
			game: ap.played,
			mode: game.mode,
			players: game.pmax,
			winner: winner,
			first_player: game.jun[0],
			rounds: game.current_round,
			stall_episodes: game.stall_episodes,
			sudden_death_round: game.sudden_death_round,
			stall_log: game.stall_log.slice(),
			unresolved: winner < 0
		};
		window.__autoplayLog.push(entry);
		console.log("[autoplay] game " + ap.played + "/" + ap.games, entry);
		timer_func = null;
		start_title();	// on_title() starts the next game or marks the run done
	};

	// Called by next_player(). Returns true if the game was ended.
	ap.check_round_cap = function(){
		if( game.current_round < ap.max_rounds ) return false;
		ap.finish_game(-1);
		return true;
	};

	return ap;
})();
