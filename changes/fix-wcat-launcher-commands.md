### Fixed

- **`wcat recordings`, `wcat notifications`, `wcat system-events` and `wcat owner` reach wcat again.** The launcher
  knew wcat's commands from a list that lacked these four, so it looked for a `wcat-recordings` program and failed
  with "no wcat-recordings on PATH". They are on the list now, and a word the list does not know yet goes to
  `wcat-wirecat` whenever no `wcat-<word>` program is installed, so a command wcat adds later is reached before
  cli-base learns its name. With `wcat-wirecat` installed, a mistyped or missing tool name (`wcat tgg`) is now wcat's
  `validation_error` (exit 2) instead of `not_found` with reason `tool.not-installed` (exit 6); WireCat's own tool
  names, such as `tg`, still get `tool.not-installed`.
- **The `wcat` launcher runs wcat's commands with the wcat it started.** It looked `wcat-wirecat` up on PATH again,
  so an older wcat earlier on PATH, such as an npm install beside a pnpm one, answered instead, and
  `wcat models speech show` failed with "unknown command 'speech'". Anyone with two wcat installs is affected; the
  fix arrives with the next wcat release.
