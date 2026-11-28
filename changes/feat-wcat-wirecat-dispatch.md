### Added

- **`wcat` hands its own commands to `wcat-wirecat`.** `wcat search …`, `wcat people …`, `wcat mcp …` and the other
  words in `WIRECAT_COMMANDS` run `wcat-wirecat` with every word, before any `wcat-<word>` program is looked up, so a
  program on PATH can never take one over. An account group before such a word (`wcat work search all invoice`)
  goes to `wcat-wirecat` too, when no `wcat-work` is installed. `wcat doctor` and `wcat upgrade` go to `wcat-wirecat` too. Until
  `wcat-wirecat` is installed nothing runs differently: such a word is `not_found` (reason `tool.not-installed`,
  `details.tool: "wirecat"`), and `doctor` and `upgrade` stay reserved. `RESERVED_NAMES` now holds `wirecat` and
  these words, so `cli-dev` warns a third-party CLI that takes one
  ([reference](../docs/REFERENCE.md)).
- **The `wcat` launcher starts `wcat-wirecat` when it is in the same bin folder**, and falls back to it first when
  its target is gone. The launcher and shortcut files are now format 3, so a tool on an older cli-base leaves a
  launcher this version wrote alone instead of rewriting it back. `parseShim` reads `format: 3`.
