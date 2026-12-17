# Changes

## Unreleased

- `optimize` now prints a short summary: the node, the field, the value it picked and whether all checks pass. When no value passes, it names the closest value and the checks that still fail. Crystal Quarry configs show the surcharge before and after.
- **CLI migration:** scripts that parsed the plain `optimize` output should add `--json`. It prints exactly the JSON that plain `optimize` printed before. Exit codes are unchanged.

## 1.0.3 · Tutorial, replay CSV and editor shortcuts

- Save a player's replay as a CSV file from the Crystal Quarry demo. Thanks to @mckaistudio.
- Start with a short tutorial that finds and fixes a slow first upgrade. See [docs/scenarios.md](docs/scenarios.md). Thanks to @piyushh62.
- Explore gems, banner pulls and a pity guarantee in `examples/gacha.json`. Thanks to @jay23606.
- Open the gacha and roguelite examples from the editor's **Open** menu, thanks to @akshaytheflash. Each scenario in the menu now has a short description, thanks to @ved079.
- Undo and redo in the editor with keyboard shortcuts. Thanks to @kanalia7355. The shortcuts are listed in the [editor guide](docs/editor.md), thanks to @piyushh62.
- Get downloads named after your scenario, thanks to @Rahul22b. Accented letters are kept, thanks to @piyushh62.
- Print a built-in example with `npx balancekit example mill`. Thanks to @akshaytheflash.
- Read what each command does, and what the exit codes mean, in `--help`. Thanks to @jay23606.
- See which file the CLI couldn't read when its JSON is broken. Thanks to @atom2558.

## 1.0.2 · MCP Registry and Connect agent

- Start the MCP server with `npx balancekit mcp`. MCP Registry clients use this command. `balancekit-mcp` still works.
- Copy a one-line `npx` setup command or an example prompt from **Connect agent**. Copy buttons thanks to @jay23606.
- See the valid node IDs when a loot or combat command gets the wrong one. Thanks to @jay23606.
- Hear which Crystal Quarry tab is selected in a screen reader. Thanks to @Divyanshgupta2580.
- Explore a roguelite run in `examples/roguelite.json`. Thanks to @Moaz-Khur.

## 1.0.1 · Install from npm

- Run `npx balancekit check scenario.json` without downloading the source.
- Connect an MCP client with one command. See the [agent guide](docs/agents.md).
- Read every wait percentile for Crystal Quarry as a table. Thanks to @anushkasingh-commits.

## 1.0.0 · From failing check to verified fix

- Follow the worst failure into Optimize with **Fix it**. Review the before and after values and the updated wait histogram.
- Fit the graph on desktop and phones. Use keyboard controls, P90 help and reduced motion in the existing light and dark themes.
- Try Foundry to compare repeat purchases and saving strategies. Add seeded variation to profiles or omit it for fixed rates.
- Validate the Quarry spike across 32 seeds with 5% headroom. Both fixed examples passed seeds 0–199 in the release audit.
- **CLI migration** — use `check --json` for the previous report format. Plain `check` prints short messages. Infeasible optimization now exits 1. Existing scenario files and the 13 MCP tool names remain supported.

## 0.9.0 · Scenario workspace

- Inspect a selected node's wait distribution beside its inputs, routes and test results.
- Switch between light and dark mode. Open the full scenario graph by default and use the Crystal Quarry tab for the original demo.
- Updated the graph layout, keyboard focus, phone layouts and example screenshots.

## 0.8.0 · Engine adapters

- Export validated runtime data with precomputed level costs and cumulative drop thresholds from the editor or CLI.
- Use the Godot 4 loader, Unity asset importer, or Roblox Studio plugin and Luau reader in the source release.
- The integration guide includes portable fixtures, expected results and the limits of each adapter test.

## 0.7.0 · Scenario tools for MCP

- Eight new read-only tools join the original five. Load examples, filter and replay players, analyze combat and loot, tune a parameter and compare candidates against the original tests.
- Connect agent generates a prompt for the currently open workspace.
- The CLI, browser and local MCP server share one deterministic engine. No model or key required to simulate.

## 0.6.0 · Player behavior and progression

- Explore Summit Trail. Branch on player preferences and available funds. Set level cost curves and progression multipliers.
- Find players by outcome, route and profile. Inspect level purchases, encounter turns and drop counts in replay.
- Use the find CLI command or findPlayers library function to reproduce the filtered results.

## 0.5.0 · Visual scenario editor

- Open Scenario editor in the web demo or offline download. Insert and move nodes, wire alternate routes and undo changes.
- Check economy and player traces, see drop probabilities and combat outcomes, and preview a parameter search.
- Import and export scenario JSON. Crystal Quarry and its original controls are still available.

## 0.4.0 · Character matchups

- Compare up to 16 builds per encounter. Inspect cumulative win probability, mean duration and win-only timing percentiles by profile.
- Run `node cli.js combat examples/harbor.json reef examples/builds.json` from the extracted source. Use player replay for individual turns.
- The offline HTML app still contains the Quarry demo. The matchup tools ship in the Node library and CLI.

## 0.3.0 · Loot probability analysis

- Run `node cli.js loot examples/harbor.json cache` for expected rewards, the first-drop curve and the effect of guarantees.
- Check the fraction of visitors finding an item. Compare actual drops and unique recipients to the analytical result.
- The HTML download continues to run the original Quarry demo. Use the source archive for the CLI and library.

## 0.2.0 · Multi-currency economies

- Run versioned scenarios through the CLI or scenario.js. Follow balances through purchases, offline time and prestige resets.
- Inspect individual player decisions, trace interrupted purchases, and check both cohort completion and pacing.
- Compare candidate parameters with a bounded grid search. Try the River Mill and Tideglass Harbor fixtures.
- The standalone app remains the original Crystal Quarry preview. Existing configs and MCP calls remain compatible.

## 0.1.0 · Local preview

- Added the deterministic Crystal Quarry example, percentile chart, replay and pacing checks.
- Added spike multiplier optimization, JSON import, config and report export, Luau data export and PNG comparison cards.
- Added the Node library, CLI, read-only stdio MCP tools and test workflow.

This preview models one incremental purchase path. The next design question is how to handle multiple price spikes without losing the ability to explain each change.
