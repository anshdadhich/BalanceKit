# Working with scenarios

Open **Scenario editor** from the browser or the offline file. Both work without a server. Switching back to Quarry leaves your scenario intact. Browser changes live in memory until you close the page. Save JSON to keep an editable copy.

The editor opens with the ferry selected. The inspector plots visit counts against seconds at the selected node. A dashed rule marks the first upper P90 limit when it falls within the plot. The bars group nearby times. For exact decisions use the checks table, which compares unrounded values. Its small horizontal bars show the observed value relative to the target marker. Each timing row has its own scale. The highlighted row follows the node you select. Toggle light or dark mode in the header.

## Repair Tideglass Harbor

1. Start with the ferry selected. The two failed P90 checks identify a long delay at the ferry and across the whole project. Click any scope name to focus its node.
2. Open Players and enter 47. Look at how much that player earns before reaching the ferry. Check the reef node in Node report for the chance of taking each route. Solid lines show the normal path and dashed lines follow a loss.
3. Choose **Fix it** to open Optimize for the ferry. The default grid proposes 690. To reproduce the CLI example, change the grid. Pick cost, minimum 600, maximum 1150 and 12 steps. Choose Search. Review the proposal before applying it. The candidate of 700 passes both checks.
4. Use Undo then Run scenario to reproduce the failure. Redo and run again. Export report includes the input and cohort results. Use Save JSON for a project you can import or run from the CLI.

The banner and CLI use the same messages. Missing samples take priority, followed by the largest proportional miss against a bound. Ties follow check order. For project checks, Fix it suggests the slowest node by P90 or the first visited node with unsuccessful outcomes for completion. This is a starting point for investigation. A failed search may still show a partial improvement.

Focus or tap the underlined P90 for its definition. Escape dismisses the tooltip. Tab through the optimizer and press Enter on Search and Apply candidate. Focus returns to the banner with the change and its effect on the selected node’s P90. The histogram animates when visible unless your device requests reduced motion.

## Change the graph

Try **Open → Summit Trail → Players → Find player**. Filter by result, profile or visited node. Choose a matching ID to replay it. Expand training details for individual level costs and waits. The optional route at fork uses each profile’s preference. Edit the profile in Project data. A dashed path from a choice shows the skipped route.

Select a node and use Insert after, Insert on loss, or Insert at start. The inserted node reconnects to the existing path. Select a new destination from the route list to change the connection. Keep all nodes reachable and avoid cycles. For a larger rewire, edit Project data as one transaction. A failed validation leaves the prior version intact.

Drag a node to reposition it, or use these keyboard shortcuts:

- Ctrl+Z: undo
- Ctrl+Y or Ctrl+Shift+Z: redo
- Alt + arrow keys: move the focused node

For undo and redo, use Cmd instead of Ctrl on a Mac.

Fit zooms out. Auto layout clears manual positions. Undo stores the previous 80 revisions. Renaming a node rewrites references but changes that node's random stream. A node referenced by a test requires removing or redirecting the test before deletion.

The inspector edits numeric fields and routes. Upgrade nodes include Power bonus (0 if omitted); it increases later combat damage after purchase until prestige. Import Training Yard from examples/combat-upgrade.json to try both 0 and 1, then run the scenario to see the change in win rate. The combat Node report labels its standalone base-stat matchup separately from observed success. Project data exposes the full [scenario format](scenarios.md), including currencies and player profiles. Edit checks and Edit drops accept arrays of JSON objects. Apply changes validates the full project. Run scenario after changing inputs. An invalid project cannot replace a working one.

## Browser verification

With Node 20+ and Playwright installed in a development environment, run `node bundle.js` followed by `node scripts/browser.cjs index.html BalanceKit.html`. Install the Playwright Chromium build or set CHROME_BIN to a Chromium executable. This optional harness exercises both files and checks the narrow layout. The app itself has no dependency on Playwright.
