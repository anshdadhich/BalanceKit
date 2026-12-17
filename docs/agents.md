# Connect your agent

Use Node 20+. The [README](../README.md#connect-codex-claude-code-or-another-mcp-client) lists the Codex and Claude Code commands. The first start downloads the package from npm. After that, the server runs locally.

For another client with local standard I/O support, adapt its MCP settings to start this process.

```json
{
  "mcpServers": {
    "balancekit": {
      "command": "npx",
      "args": ["-y", "--package=balancekit", "balancekit-mcp"]
    }
  }
}
```

On Windows, if the client cannot start `npx`, use `cmd` as the command and put `"/c", "npx"` first in the arguments.

## Run from source

Extract a copy of the source release and register it with the settings below. The offline HTML file by itself does not contain the MCP server. Use an absolute path, and keep the source directory in place. On Windows, forward slashes in the path avoid JSON escaping.

```json
{
  "mcpServers": {
    "balancekit": {
      "command": "node",
      "args": ["/absolute/path/to/BalanceKit/mcp.js"]
    }
  }
}
```

Check `codex mcp list` or `claude mcp list` and refresh the client. If the server cannot start, check that Node is visible to the desktop app. When running from source, check that the path exists and you have not moved it. Avoid wrappers that print logs to standard output. The endpoint runs locally with no model account. Your external client may send the data you provide and tool results to its provider.

## A reproducible prompt

> Use get_example with name harbor. Keep that original project. Run run_scenario and explain which tests fail. Use tune_scenario on ferry cost, range 600–1150 inclusive, 12 steps. Use compare_scenarios with the original project and the returned config as candidate. Do not write files.

Expect two failures, then a proposed cost of 700, a passing candidate and zero regressions. Import the candidate via **Open → Import JSON** to inspect it. Review the proposal first.

## Scenario operations

| Tool | Required arguments | Notes |
| --- | --- | --- |
| get_example | name | foundry, gacha, harbor, mill, roguelite, summit or tutorial |
| run_scenario | project | Full scenario object, never a file path |
| find_players | project | Optional filter can include profile, node, outcome and limit |
| replay_scenario | project, id | One-based ID |
| analyze_loot | project, node | Loot table probabilities conditional on reaching the node |
| compare_builds | project, node | Optional builds array for a combat node |
| tune_scenario | project, node, field, min, max, steps | Inspect report.pass even when a candidate is returned |
| compare_scenarios | project, candidate | Same seed and player count, original checks applied to both |

## Quarry operations

The original run_simulation, run_balance_tests, inspect_player, optimize_parameters and compare_versions accept a partial Quarry config. inspect_player also takes id. compare_versions requires candidate. It resolves each side over the defaults separately.

## Integration checks

The repository's protocol tests start the server as a subprocess. The optional SDK check in [CONTRIBUTING](../CONTRIBUTING.md) makes all 13 calls. During 0.7 development, a local Codex app server also listed the tools and ran the Harbor scenario. Claude Code 2.1.348 reported the stdio server connected via its health check. These checks do not measure model answer quality.
