# Scenario format v1

Try [River Mill](../examples/mill.json) for a small passing project and [Tideglass Harbor](../examples/harbor.json) for a regression with a branching encounter. Use Node.js 20 or newer from the source root.

```sh
node cli.js check examples/mill.json
node cli.js inspect examples/mill.json 9
node cli.js run examples/harbor.json
node cli.js optimize examples/harbor.json ferry cost 600 1150 12
```

To start from a built-in scenario without cloning the files by hand, print one with the `example` command and redirect it to a file that `check` can read:

```sh
node cli.js example harbor > harbor.json
node cli.js check harbor.json
```

On Windows PowerShell, `>` can save UTF-16 text that `check` cannot read, so pipe through `Out-File` instead: `node cli.js example harbor | Out-File harbor.json -Encoding utf8`. Running `node cli.js example` with no name lists the available scenarios (only scenario projects; `examples/builds.json` and similar non-scenario files are left out). An unknown name prints the available names and exits 2.

Run prints the cohort report. Check prints a short summary. Use `check --json` for the original JSON report. Check exits 1 on missed bounds and optimize exits 1 when no sampled candidate passes, even though its JSON includes a best attempt. Invalid input returns 2. Inspect uses one-based IDs and includes state after every node. Optimize prints the proposed config, full verification report and sampled points. It never writes the source file. Save just the returned config object to rerun the candidate.

## Competing purchases

Open [Foundry](../examples/foundry.json) and select the yard. Node report counts units bought by visitors. In Players, expand yard details to see each purchase, time, cost and resulting production rate.

A market spends one currency during a fixed duration (1 to 31,536,000 seconds). Set limit to 1–100 purchases and provide 1–16 buildings with unique names. Each has a cost, income per second, growth factor (1–3) and cap (1–100 units). The next price is `ceil(cost × growth^owned)`. Ownership counts are local to the market. Production bonuses carry forward until prestige. Each unit adds its income multiplied by activity and the permanent prestige factor. Other currencies accrue as time passes.

After each purchase the player ranks all buildings below their cap that they can afford before the window closes, within their patience. Ties follow catalog order. If no purchase qualifies, the player earns for the rest of the window. Set the optional profile policy in Project data.

| Policy | Decision |
| --- | --- |
| cheapest | Buy the lowest next price. |
| payback (default) | Choose the highest additional income per coin spent. |
| save | Wait for the largest production increase. |
| greedy | Maximize projected earnings after the purchase minus price over the remaining window. Skip nonpositive returns. |

Optional profile variation from 0 to 0.9 scales each player's activity uniformly from 1 − variation to 1 + variation. Harbor uses 0.08. The same player keeps the same factor across nodes and prestige. Omitting it preserves fixed profile rates.

## Beginner tutorial: flat-price upgrades

[Lantern Workshop](../examples/tutorial.json) uses seed 42 and 100 identical beginner players. The three upgrades cost 120 coins each and double the earning rate. With zero starting coins and 2 coins per second, the opening bench takes 60 seconds, the tools take 30 and the lamp takes 15. The first upgrade is the slowest even though its price is identical to the others.

The checks require 100% completion, a bench P90 of at most 45 seconds and a total P90 of at most 90 seconds. The [corrected tutorial](../examples/tutorial-fixed.json) gives each player 40 starting coins without changing prices, rates, seed or checks. The bench now takes (120 − 40) / 2 = 40 seconds. Later waits do not change.

| P90 wait | Original | Corrected |
| --- | ---: | ---: |
| Bench | 60 s | 40 s |
| Tools | 30 s | 30 s |
| Lamp | 15 s | 15 s |
| Total | 105 s | 85 s |

```sh
node cli.js check examples/tutorial.json
node cli.js check examples/tutorial-fixed.json
```

The first command reports two failed time checks and exits 1; the second passes and exits 0. Both have 100% completion. This shows why a tutorial pacing rule should check the first purchase separately from the whole run.

## Overnight earnings: a short cap hides the return reward

[Night Shift Bakery](../examples/overnight.json) uses seed 42 and models 100 identical players who return after eight hours. They start with no coins, earn 1 per second, and need 14,400 for the oven. At 100% offline efficiency, earnings are `min(duration, cap) × 1 coin/s`.

- With a one-hour cap, eight hours away earn just 3,600 coins. The oven still needs 14,400 − 3,600 = 10,800 coins, or three hours of active waiting.
- The [corrected scenario](../examples/overnight-fixed.json) changes only the cap to eight hours. Players earn 28,800 coins while away and can buy the oven immediately.

Both runs reach 100% completion. The oven's 90th-percentile wait is 10,800 seconds vs. 0, so only the corrected scenario meets the 60-second return target. The sleep node still takes 28,800 seconds in both cases; the cap affects earnings, not time away.

```sh
node cli.js check examples/overnight.json
node cli.js check examples/overnight-fixed.json
```

The first command exits 1 with a failed oven wait check. The second exits 0.

## Work an example by hand

An Evening player in River Mill starts earning 1.6 timber and 0.8 grain per second. The first wheel costs 120 timber, so it takes 75 seconds. At purchase the grain wallet holds 60 and the timber rate doubles. The ten-minute break earns only 60 seconds of production because its cap is 120 seconds at half efficiency. That adds 192 timber and 48 grain. The silo requires another 72 grain, which takes 90 seconds. Rebuilding then restores the starting wallets, clears temporary upgrades and doubles both base rates. The second wheel takes 37.5 seconds.

Every ledger column is a per-player mean, including players who stopped early. For each currency, initial + earned − spent − reset = end, subject to floating-point roundoff. Reset is a signed net removal. Restoring a starting wallet can make it negative.

## Catch a regression in CI

Run balance checks in GitHub Actions so a change that breaks pacing fails the build before merge.

### Run `check` on a scenario in another repository

Add a workflow file such as `.github/workflows/balance-check.yml` in your repository to run BalanceKit's `check` command against your scenario file on pushes and pull requests:

```yaml
name: Balance check

on:
  push:
    branches: [main]
  pull_request:

jobs:
  balance-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 24

      - name: Run scenario balance check
        run: npx --yes balancekit check path/to/scenario.json
```

Replace `path/to/scenario.json` with your scenario file path (and pin a specific `balancekit` version if you want locked CI runs).

### Compare against a baseline file

To catch regressions relative to a saved baseline scenario or baseline file, use `compare` in a second workflow or step:

```yaml
name: Balance regression check

on:
  pull_request:

jobs:
  balance-compare:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 24

      - name: Compare scenario against baseline
        run: npx --yes balancekit compare baseline/scenario.json path/to/scenario.json
```

Inside this repository, you can also run `node cli.js compare` and `node cli.js check` directly:

```sh
node cli.js compare examples/harbor.json examples/harbor-fixed.json
node cli.js check examples/harbor-fixed.json
```

`compare` uses the **baseline's checks** for both projects and exits `1` only if a previously passing check starts failing. Existing failures are reported but do not block an unrelated change. Reversing the arguments reproduces regressions, while `check` requires all candidate checks to pass, including new ones.

Use matching seeds and player counts. Keep node IDs stable to pair random streams. If a referenced node was removed, the comparison rejects the incompatible project. Plan a reviewed migration of the baseline rather than silently dropping tests.

In Node, call `sim.compare(baseline, candidate)`. The top-level `pass` flag means no newly failed checks. Inspect `candidate.pass` to see whether every original check passes. A positive `completionChange` means the completion fraction rose.

### Exit codes (`0`, `1`, and `2`)

- **Exit code `0`:** All required checks pass (for `check`), or no previously passing checks regressed (for `compare`).
- **Exit code `1`:** One or more checks failed or missed bounds (for `check`), a previously passing check regressed (for `compare`), or no sampled candidate passed (for `optimize`).
- **Exit code `2`:** Invalid input, bad arguments, missing/unreadable files, or incompatible scenarios during comparison.

## Check multiple seeds

A scenario that passes with its original random seed may still fail with other seeds. Use `--seeds` with `check` to check 2–200 consecutive seeds, starting with the file's seed (the default seed of 42 for a Quarry config without one). Seeds wrap to zero after the maximum unsigned 32-bit seed, 4294967295. The project and its checks are unchanged.

```sh
node cli.js check examples/harbor-fixed.json --seeds 20
node cli.js check examples/harbor-fixed.json --seeds 20 --json
node cli.js check examples/tuned.json --seeds 20
```

The text summary shows the number of passing seeds (for example, `20/20 seeds passed`) and lists any failed seeds. JSON mode returns `startSeed`, `total`, `passed`, `failedSeeds` and `pass`. Exit 0 means all seeds passed, exit 1 means at least one failed, and exit 2 signals an invalid count or input. Without `--seeds`, check retains its single-seed output and behavior.

For example, change the ferry cost in a copy of Harbor to 720. Seed 42 passes, but 14 of seeds 42–61 pass. A multi-seed check helps detect a fragile tune; it does not guarantee real-world player outcomes.

## Construct a project

Use an object with version 1, a title (1–80 characters), a 32-bit unsigned seed, players (1–10,000), start (first node ID), currencies, profiles, nodes and checks. No implicit defaults. Names and IDs must be unique within their respective lists, start with an ASCII letter and contain up to 32 letters, digits, spaces, underscores or hyphens. Display titles can use Unicode. Unsupported keys are rejected.

- **Currencies** define name, initial wallet balance and passive rate in units per second. Up to eight currencies accrue simultaneously while saving or resting. The wallet uses floating-point units. Keep balances well below the safe-integer limit.
- **Profiles** define name, weight for random assignment, activity multiplier for rates, skill multiplier for combat power, and patience in seconds for each purchase. A player remains in one profile. Include up to 12 profiles.
- **Nodes** contain id, type, optional next, and optional x and y coordinates. Omit next to finish. All nodes must be reachable from start. A combat node can route failure to a different node using fail. No cycles. Model repeated prestige with separate nodes. Up to 64 nodes. See [scenario.js](../scenario.js) for field limits and the per-run operation budget.
- **Checks** contain metric, min and/or max inclusive bounds, and optionally node. Use 1–64 checks. An unsampled time or success rate fails a check. An unvisited node has zero reach.

| Type | Fields | Behavior |
| --- | --- | --- |
| upgrade | currency, cost, multiplier, optional powerBonus | Save until affordable, deduct cost, multiply that currency’s rate and add the power bonus once. An unreachable purchase blocks. Waiting beyond patience ends the run after the patience interval. |
| progression | currency, levels, base, growth, multiplier | Each level starting at one costs ceil(base × growth^(level−1)). Each completed purchase multiplies the earning rate. Patience applies separately per level. A failure stops progression. |
| market | currency, duration, limit, buildings | Buy repeatable producers according to the profile policy. |
| choice | currency, cost, appeal | If affordable, take the optional route with probability min(1, appeal × profile preference). Accepting spends cost and follows next. Otherwise follow fail immediately without spending. Omitted routes end successfully. |
| prestige | currency, cost, multiplier | Pay as above. Multiply the permanent rate factor, restore initial wallets, clear all accumulated power bonuses, and reapply the permanent factor to all original profile rates. |
| offline | duration, cap, efficiency | Elapse duration seconds. Earn for min(duration, cap) × efficiency seconds. |
| combat | health, power, enemyHealth, enemyPower, critical, interval, currency, reward, optional fail | Each interval, the player acts first. A critical hit doubles damage. A surviving opponent responds. Win awards currency, loss takes fail or ends in defeat. No income during rounds. Health resets per encounter. |
| loot | pulls, pity, items | Instant weighted draws with replacement. Each item has name, weight, currency and value. A positive pity guarantees the final row by that many pulls since its last hit. Zero disables it. Counters are local to a node. |

### Combat power upgrades

An upgrade can include an optional nonnegative numeric `powerBonus` (default 0). Each successful purchase adds it once to that player's accumulated bonus, shared across currencies. Later encounters deal `(power + accumulated bonus) × profile skill` damage per normal hit, doubled on critical hits. Successful prestige clears the bonus; other nodes leave it unchanged. An omitted bonus preserves the original behavior. Validation rejects the project if any combat node's base power plus the sum of **all** upgrade bonuses exceeds 1,000,000, even across alternate paths or prestige resets. It does not cap power.

Try [Training Yard](../examples/combat-upgrade.json) with `node cli.js check examples/combat-upgrade.json`. All 100 recruits buy a +1 power upgrade. They have 10 health, base power 4, skill 1 and no critical hits; the opponent has 9 health and deals 6 damage. With no bonus, two hits deal only 8 damage and all recruits lose. With +1 power, the second hit defeats the opponent before it can retaliate: all recruits win. Change the forge's bonus to 0 to reproduce the failing check, or import the example into the editor.

The engine-neutral `balancekit/v1` export preserves `powerBonus` on upgrade nodes. The supplied Unity, Godot and Roblox integrations do not apply these bonuses to combat yet; use the simulator for route-aware combat results.

## Interpret a run

Global completion is the fraction of all players reaching a successful end. Global p50 and p90 use finishers only. Combine a time check with a completion floor to detect abandonment. Node reach uses all players. Node success uses visitors. Node p50 and p90 include all visitors, even losses and interrupted purchases. All percentiles use nearest rank. All durations are seconds. Ratios are 0–1. Drops are totals in item order.

Player ID, seed and node ID select independent deterministic streams. Keep IDs stable when comparing scenarios. This toy population tests design assumptions. It cannot estimate real retention without validation against data.

## Programmatic use

Run `npm install balancekit` in your project.

```js
const sim = require('balancekit/scenario')
const project = require('balancekit/examples/harbor.json')
const player = sim.inspect(project, 47)
const baseline = sim.run(project)
const proposal = sim.optimize(project, {
  node: 'ferry', field: 'cost', min: 600, max: 1150, steps: 12
})
console.log(player.profile, baseline.pass, proposal.value, proposal.report.pass)
```

The grid includes both endpoints and rounds discrete fields to integers, skipping duplicates. It minimizes the number of failed tests, then the sum of each miss divided by the larger of one or its bound (missing observations incur a large penalty), then distance from the starting value. Ties retain the lower value. If no candidate passes, the result still contains failures. The best sampled point is only optimal on this grid. No player data leaves the process.

## Loot probabilities

Run `node cli.js loot examples/harbor.json cache` or call `sim.loot(project, 'cache')`. The calculation follows the probability of every possible streak of misses before each pull. On the guarantee pull, the last item always drops. Any natural or guaranteed drop of that item resets the streak. This calculation assumes entry into the node.

The default cache offers a 3% base chance of Opal. With five pulls and a five-pull guarantee, every visitor receives at least one Opal. The guarantee triggers for about 88.53% of visitors, those missing all four initial chances. Setting pity to 0 gives only about 14.13% of visitors an Opal in five pulls.

- Base is the ordinary probability. Expected is the mean count per visit. AtLeastOne is the probability of any hit. ExpectedCurrency aggregates item values across a visit.
- First.curve gives the cumulative probability of the first target hit through each pull. Its p50 and p90 are pull counts, or null if the probability is never reached. Forced is the mean number of guarantee triggers per visit.
- In cohort reports, hits counts visitors with at least one drop in each item slot. Drops counts all awards including duplicates. A check such as `{"metric":"hit","node":"cache","item":"Opal","min":0.95}` tests the sampled fraction of visitors. Pair it with a reach check if the reward should be accessible to most players.

## Character matchups

Run `node cli.js combat examples/harbor.json reef examples/builds.json` or use `sim.combat(project, 'reef', builds)`. The optional [build list](../examples/builds.json) overrides health, power, critical probability and/or seconds per turn. Unspecified stats use the encounter defaults. This standalone calculation always uses base stats or explicit build overrides; it does not infer or apply power bonuses from prior purchases. Each build needs a unique name. Compare up to 16.

The model tracks the probability of still fighting after each turn by critical-hit count. Each turn costs one interval, including the opening and final turns. The player deals power × profile skill, doubled on a critical hit. If the opponent survives, the player loses enemyPower health. A win on the final possible turn counts. Health and critical events are independent across encounters.

Each profile reports cumulative win probability by turn (curve), total win probability (win), mean duration of all outcomes (meanSeconds) and median and P90 durations among wins (p50WinSeconds and p90WinSeconds). When victory is impossible, win durations are null. The overall win fraction and mean duration use the project's initial profile weights. If earlier nodes filter visitors or grant power bonuses, the observed success fraction in run may differ. Use inspect to examine the actual route and individual critical hits.

## Trace a behavior

Try `node cli.js find examples/summit.json defeated Climber ridge` or use `sim.findPlayers(project, {outcome:'defeated', profile:'Climber', node:'ridge'})`. All options are optional in the library. The result includes a total and the first 25 matches by player ID. Set limit between 1 and 200. Inspect a returned ID with `node cli.js inspect examples/summit.json 47`, substituting that ID for 47.

The optional profile preference (0–1, default 0.5) models interest in taking a choice. The event reason distinguishes declined, unaffordable and accepted. Choice success measures acceptance. Progression events include a breakdown of completed levels and the last attempted level. A blocked player cannot earn a required resource, an abandoned player hit their patience limit and a defeated player lost without a fallback. These behaviors are model inputs and outcomes, not measurements of actual player retention.
