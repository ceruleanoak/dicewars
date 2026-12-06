#!/usr/bin/env node
/**
 * Headless Dice Wars simulator: plays all-AI games with reloaded/game.js and reports
 * game length, stalls and their causes, and first-player advantage.
 *
 * The turn order mirrors reloaded/main.js (start_player / start_com / start_supply /
 * next_player, and the auto-battler start_pregame / start_ab_turn). Every rule lives in
 * game.js, so only the order of calls is repeated here. Check browser autoplay
 * (?autoplay=1) against this after changing turn flow in main.js.
 *
 * Usage:
 *   node scripts/sim.js [--games 300] [--mode classic|autobattler|both]
 *                       [--players 2-8 | --players 4] [--max-rounds 300] [--json]
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

function parseArgs(argv) {
	const o = { games: 300, mode: "both", players: "2-8", maxRounds: 300, json: false };
	for (let i = 2; i < argv.length; i++) {
		const a = argv[i];
		if (a === "--games") o.games = parseInt(argv[++i], 10);
		else if (a === "--mode") o.mode = argv[++i];
		else if (a === "--players") o.players = argv[++i];
		else if (a === "--max-rounds") o.maxRounds = parseInt(argv[++i], 10);
		else if (a === "--json") o.json = true;
		else { console.error("Unknown argument: " + a); process.exit(2); }
	}
	const m = /^(\d)(?:-(\d))?$/.exec(o.players);
	if (!m) { console.error("--players must look like 4 or 2-8"); process.exit(2); }
	const lo = parseInt(m[1], 10), hi = parseInt(m[2] || m[1], 10);
	o.playerCounts = [];
	for (let p = lo; p <= hi; p++) o.playerCounts.push(p);
	o.modes = o.mode === "both" ? ["classic", "autobattler"] : [o.mode];
	return o;
}

// Load the Game constructor from reloaded/game.js
const ctx = vm.createContext({ Math, console });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "reloaded", "game.js"), "utf8") + "\nthis.Game = Game;", ctx);
const Game = ctx.Game;

function placeAll(g, placeFn) {
	while (placeFn() >= 0) { /* one die per call */ }
}

function playGame(mode, pmax, maxRounds) {
	const g = new Game();
	g.pmax = pmax;
	g.mode = mode;
	g.alliances_enabled = mode !== "autobattler";	// as main.js: no diplomacy in auto-battler (AIs never propose to each other anyway)

	// make_map() / start_game()
	g.make_map();
	if (mode === "autobattler") g.setup_autobattler_board();
	g.start_game();

	// start_pregame(): every seat plans against the same board, then all plans apply
	if (mode === "autobattler") {
		g.pregame = true;
		const plans = [];
		for (let k = 0; k < pmax; k++) plans.push(g.plan_smart_placements(g.jun[k]));
		for (const plan of plans) for (const an of plan) g.place_die(an);
		g.pregame = false;
	}

	let battles = 0;
	while (true) {
		const pn = g.jun[g.ban];

		// start_ab_turn(): supply at the start of the turn (not in round 0), then place it
		if (mode === "autobattler") {
			g.red_generate(pn);
			if (g.current_round > 0) g.add_supply(pn);
			placeAll(g, () => g.place_one_smart(pn));
			g.turn_phase = "battle";
		}

		// start_com() loop
		while (g.com_thinking() !== 0) {
			const from = g.area_from, to = g.area_to;
			const won = g.attacker_wins(g.roll_sum(g.attack_dice(from)), g.roll_sum(g.adat[to].dice));
			g.apply_battle(from, to, won);
			battles++;
			if (g.alive_count() === 1) {
				return result(g, g.sole_survivor(), battles);
			}
		}

		// start_red_reward(): auto-battler red die at the end of the turn
		if (mode === "autobattler") {
			const offer = g.red_offer(pn);
			if (offer) g.place_red(g.choose_red_area(pn, offer));
		}

		// start_supply(): classic supply at the end of the turn
		if (mode === "classic") {
			g.add_supply(pn);
			placeAll(g, () => g.supply_one_random(pn));
		}

		// next_player()
		g.advance_turn();
		if (g.current_round >= maxRounds) return result(g, -1, battles);
	}
}

function result(g, winner, battles) {
	return {
		winner,
		firstPlayer: g.jun[0],
		rounds: g.current_round,
		battles,
		stallEpisodes: g.stall_episodes,
		stallLog: g.stall_log,
		suddenDeathRound: g.sudden_death_round,
		redPlaced: g.red_placed
	};
}

function pct(n, d) { return d ? (100 * n / d).toFixed(1) + "%" : "-"; }
function quantile(sorted, q) {
	if (!sorted.length) return "-";
	return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}

function summarise(mode, pmax, games) {
	const finished = games.filter(r => r.winner >= 0);
	const rounds = finished.map(r => r.rounds).sort((a, b) => a - b);
	const stalled = games.filter(r => r.stallEpisodes > 0);
	const sd = games.filter(r => r.suddenDeathRound >= 0);
	const sdResolved20 = sd.filter(r => r.winner >= 0 && r.rounds - r.suddenDeathRound <= 20);
	const kinds = { no_capture: 0, no_progress: 0 };
	const causes = { all_borders_8: 0, top_rule_blocked: 0, turtle_blocked: 0, alliance_blocked: 0, outgunned: 0, stock_capped: 0, no_pairs: 0 };
	let episodes = 0;
	for (const r of games) {
		for (const e of r.stallLog) {
			episodes++;
			kinds[e.kind]++;
			const c = e.causes;
			if (c.all_borders_8) causes.all_borders_8++;
			if (c.top_rule_blocked > 0) causes.top_rule_blocked++;
			if (c.turtle_blocked > 0) causes.turtle_blocked++;
			if (c.alliance_blocked > 0) causes.alliance_blocked++;
			if (c.outgunned > 0) causes.outgunned++;
			if (c.stock_capped > 0) causes.stock_capped++;
			if (c.pairs === 0) causes.no_pairs++;
		}
	}
	return {
		mode, players: pmax, games: games.length,
		finished: finished.length,
		finishedNoStall: games.filter(r => r.winner >= 0 && r.stallEpisodes === 0).length,
		unresolved: games.length - finished.length,
		gamesWithStall: stalled.length,
		stallEpisodes: episodes,
		kinds,
		causes,
		roundsP50: quantile(rounds, 0.5),
		roundsP90: quantile(rounds, 0.9),
		firstPlayerWins: finished.filter(r => r.winner === r.firstPlayer).length,
		suddenDeathGames: sd.length,
		suddenDeathResolvedIn20: sdResolved20.length,
		redPerGame: (games.reduce((s, r) => s + r.redPlaced, 0) / games.length).toFixed(1)
	};
}

function main() {
	const opt = parseArgs(process.argv);
	const rows = [];
	for (const mode of opt.modes) {
		for (const pmax of opt.playerCounts) {
			if (mode === "autobattler" && pmax < new Game().AUTOBATTLER_MIN_PLAYERS) continue;
			const games = [];
			for (let i = 0; i < opt.games; i++) games.push(playGame(mode, pmax, opt.maxRounds));
			rows.push(summarise(mode, pmax, games));
			if (!opt.json) process.stderr.write(".");
		}
	}
	if (opt.json) { console.log(JSON.stringify(rows, null, 2)); return; }
	process.stderr.write("\n");

	console.log("| mode | P | games | finished | no stall | unresolved | games w/ stall | rounds p50/p90 | 1st-player wins (fair) | sudden death → resolved ≤20 rds | red dice / game |");
	console.log("|---|---|---|---|---|---|---|---|---|---|---|");
	for (const r of rows) {
		console.log(`| ${r.mode} | ${r.players} | ${r.games} | ${pct(r.finished, r.games)} | ${pct(r.finishedNoStall, r.games)} | ${r.unresolved} | ${pct(r.gamesWithStall, r.games)} | ${r.roundsP50}/${r.roundsP90} | ${pct(r.firstPlayerWins, r.finished)} (${(100 / r.players).toFixed(1)}%) | ${r.suddenDeathGames} → ${r.suddenDeathResolvedIn20} | ${r.redPerGame} |`);
	}
	console.log("\nStall causes (stall episodes in which the condition held; one episode can have several):\n");
	console.log("| mode | P | episodes | no capture | no progress | all borders 8 | top rule | turtle | alliance | outgunned | stock capped | no attackable pairs |");
	console.log("|---|---|---|---|---|---|---|---|---|---|---|---|");
	for (const r of rows) {
		const c = r.causes;
		console.log(`| ${r.mode} | ${r.players} | ${r.stallEpisodes} | ${r.kinds.no_capture} | ${r.kinds.no_progress} | ${c.all_borders_8} | ${c.top_rule_blocked} | ${c.turtle_blocked} | ${c.alliance_blocked} | ${c.outgunned} | ${c.stock_capped} | ${c.no_pairs} |`);
	}
}

main();
