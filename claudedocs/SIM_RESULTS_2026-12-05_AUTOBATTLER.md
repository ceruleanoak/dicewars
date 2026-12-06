# Simulation Results — Auto-Battler Stalemate Measurement (2026-12-05)

Branch `feature/autobattler`. Produced by `node scripts/sim.js --games 300` (all-AI, headless, `reloaded/game.js` loaded via `vm`).
300 games per mode × player count (4,200 games total). Round cap 300. Stall = `STALL_N` = 10 rounds without a capture.

## Purpose

The plan was to measure stalemates before choosing a resolution rule. Until a rule is chosen, auto-battler switches to **sudden death** (ties go to the attacker, the AI treats ties as favourable and stops turtling) the first time a stall is detected. Classic mode only logs stalls; its rules are unchanged.

## Results

| mode | P | games | finished | no stall | unresolved | games w/ stall | rounds p50/p90 | 1st-player wins (fair) | sudden death → resolved ≤20 rds |
|---|---|---|---|---|---|---|---|---|---|
| classic | 2 | 300 | 99.7% | 99.3% | 1 | 0.3% | 8/20 | 80.6% (50.0%) | 0 → 0 |
| classic | 3 | 300 | 100.0% | 99.7% | 0 | 0.3% | 16/33 | 40.3% (33.3%) | 0 → 0 |
| classic | 4 | 300 | 99.7% | 99.0% | 1 | 0.7% | 21/41 | 21.4% (25.0%) | 0 → 0 |
| classic | 5 | 300 | 100.0% | 99.3% | 0 | 0.7% | 24/44 | 18.3% (20.0%) | 0 → 0 |
| classic | 6 | 300 | 100.0% | 100.0% | 0 | 0.0% | 28/54 | 17.0% (16.7%) | 0 → 0 |
| classic | 7 | 300 | 99.7% | 99.7% | 1 | 0.0% | 35/55 | 14.0% (14.3%) | 0 → 0 |
| classic | 8 | 300 | 100.0% | 100.0% | 0 | 0.0% | 40/66 | 12.3% (12.5%) | 0 → 0 |
| autobattler | 2 | 300 | 100.0% | 100.0% | 0 | 0.0% | 4/8 | 62.7% (50.0%) | 0 → 0 |
| autobattler | 3 | 300 | 100.0% | 100.0% | 0 | 0.0% | 6/11 | 32.3% (33.3%) | 0 → 0 |
| autobattler | 4 | 300 | 100.0% | 100.0% | 0 | 0.0% | 7/11 | 20.0% (25.0%) | 0 → 0 |
| autobattler | 5 | 300 | 100.0% | 100.0% | 0 | 0.0% | 7/11 | 15.7% (20.0%) | 0 → 0 |
| autobattler | 6 | 300 | 100.0% | 100.0% | 0 | 0.0% | 8/13 | 6.0% (16.7%) | 0 → 0 |
| autobattler | 7 | 300 | 100.0% | 100.0% | 0 | 0.0% | 9/13 | 16.7% (14.3%) | 0 → 0 |
| autobattler | 8 | 300 | 100.0% | 100.0% | 0 | 0.0% | 10/16 | 9.0% (12.5%) | 0 → 0 |

Stall causes (stall episodes in which the condition held; one episode can have several):

| mode | P | episodes | all borders 8 | top rule | turtle | alliance | outgunned | stock capped | no attackable pairs |
|---|---|---|---|---|---|---|---|---|---|
| classic | 2 | 1 | 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| classic | 3 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 |
| classic | 4 | 2 | 2 | 0 | 2 | 0 | 0 | 0 | 0 |
| classic | 5 | 2 | 2 | 0 | 2 | 0 | 0 | 0 | 0 |
| classic | 6–8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| autobattler | 2–8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## Findings

1. **Auto-battler did not stall once in 2,100 AI games** (no-capture stalls; see the seesaw addendum for games that never end without stalling). Sudden death never triggered, so its effect on resolution could not be measured in normal play (it was exercised by forcing a stall; see Verification).
2. **Auto-battler games are 3–4× shorter** than classic (p50 4–10 rounds vs 8–40). Supply arrives before the attacks and goes onto the borders (smart placement), so each turn's attack is stronger than in classic, where supply lands randomly after the attacks.
3. **Classic stalls are rare (6 episodes / 2,100 games) and are all "every border at 8v8 + turtle blocked".** 3 classic games hit the 300-round cap. This is existing behaviour; classic rules were not changed.
4. **First-player advantage.**
   - Classic 2P: the first player wins about 80% of games. This is the same on `main` (80.3% in the baseline below), so it is not a regression.
   - Auto-battler 2P: the first player wins 62.7%, still above a fair 50%.
   - For P ≥ 4 the first player in auto-battler wins at or below the fair rate. 6P is an outlier at 6.0% vs 16.7%, which is 18 vs about 50 expected wins out of 300. The pre-game remainder dice go to the later seats, which may be over-correcting at 6P. Worth a look as a balance item, separate from the stalemate rule.

## Addendum: the "seesaw" endgame (found in review)

Running 3,000 games per player count shows a failure the 300-game run missed. A few auto-battler games **never end and are never flagged as a stall**:

| P | games | unresolved (hit 300-round cap) |
|---|---|---|
| 2 | 3000 | 2 |
| 3 | 3000 | 6 |
| 4 | 3000 | 3 |

What happens: two players are left, each holding 12–18 areas, with nearly every area at 8 dice and stock at or near 64. They trade captures every round. Each capture resets `last_capture_round`, so the no-capture stall detector never fires and sudden death never turns on. In a real game (AutoPlay off) there is no round cap, so the player watches an auto-battle that never ends. Classic shows the same kind of game at a similar rate (3 / 2,100), but there the player can still steer the attacks.

The stalemate rule therefore has to cover **no progress**, not only **no captures**. Options:
- detect rounds with no elimination and little change in area counts;
- a round limit with a tiebreak (most areas or most dice wins);
- a sudden-death trigger at a fixed round.

## Classic regression baseline

`main`'s `game.js` plus `main`'s inline battle and supply code (copied from `main.js`), run with the same loop:

| P | rounds p50/p90 (main) | rounds p50/p90 (branch) | 1st-player wins (main) | 1st-player wins (branch) |
|---|---|---|---|---|
| 2 | 8/17 | 8/20 | 80.3% | 80.6% |
| 3 | 17/36 | 16/33 | 39.0% | 40.3% |
| 4 | 21/46 | 21/41 | 25.3% | 21.4% |
| 5 | 24/49 | 24/44 | 15.7% | 18.3% |
| 6 | 30/51 | 28/54 | 18.7% | 17.0% |
| 7 | 36/60 | 35/55 | 12.0% | 14.0% |
| 8 | 40/62 | 40/66 | 15.0% | 12.3% |

These are within sampling noise. Moving the rules into `game.js` did not change classic play.

## Limits of this data

- **AI vs AI only.** AIs never propose alliances to each other, so the `alliance` cause is never exercised. A human can also place dice in ways the heuristic never does (for example, stacking interior areas).
- The human seat in the browser plays through the same AI functions when `?autoplay=1` is on. 20 browser auto-battler games matched the sim: all finished, 5–14 rounds, no stalls, no errors.

## Verification (browser, Firefox, 2026-12-05)

| Check | Result |
|---|---|
| `?autoplay=1&mode=autobattler&games=20&speed=8` | 20/20 finished, 0 unresolved, 0 JS errors |
| Every area starts at 2 dice | pass (31 areas) |
| Pre-game: 1 click = 1 die, one history entry per click | pass |
| Clicks on enemy areas, areas at 8 dice, or with 0 stock are ignored | pass |
| FIGHT disabled (alpha 0.4) until stock is 0, then enabled | pass |
| After FIGHT, all AI plans are applied: board total = areas × 3 | pass (93 = 31 × 3) |
| Start-of-turn supply = largest connected group after the enemy turns | pass (stock 1 = area_tc 1) |
| Diplomacy available during placement, hidden in pre-game | pass |
| Diplomacy CLOSE returns to placement; 2s result timer cleared | pass |
| Propose → CLOSE → FIGHT within 2s: no jump back to placement (BUG-02) | pass |
| History replay from the 2-dice snapshot matches the live board | pass (95 entries, 0 mismatches) |
| Forced stall: banner shown, `attacker_wins(10,10)` true, causes logged | pass |
| Title layout with AUTO-BATTLE button | pass (label font reduced to 26px to fit) |

## Decision needed

Choose the final stalemate rule for auto-battler:

- **A. Keep sudden death as a safety net (recommended).** It has never triggered in AI play and costs nothing when it doesn't. It still protects against what the sim can't produce: alliances and human turtling.
- **B. Remove stall handling from auto-battler.** Simpler, but it leaves no answer if a human-driven game deadlocks.
- **C. A different trigger or effect.** For example a lower `STALL_N`, or rising supply. There is no data pointing to a need for this.

Separately: should the 6P first-player result (6.0% vs 16.7%) be investigated?
