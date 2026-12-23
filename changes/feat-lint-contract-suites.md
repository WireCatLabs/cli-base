### Added

- **`cli-dev lint` fails when no test calls a cli-core contract of the CLI's category.** Only `cli-dev ready` asked, and
  no CI runs it, so a messenger could ship a `serve` that saved nothing. The category is the `- **Category:**` line of
  `docs/dev/DESIGN.md`. When you upgrade, add that line if it is missing, then run each contract the lint names or
  except it with a reason in `lint/contract-exceptions.json`. `--allow-stale` only warns. A CLI that still has
  cli-template's `src/sample`, or whose category is `other: …`, is asked for nothing.
- **A messenger and a tracker have contracts to run.** A messenger: `contractCases`, `syncAfterInstallCases` when it has a
  sync, and `serveEventCases` when it has a `serve` and its cli-core exports them. A tracker: `trackerWriteContract`
  too. `cli-dev ready` counts `contractCases` as run when it skips a case for a method the adapter lacks.
