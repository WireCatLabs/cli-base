### Added

- **`cli-dev lint` warns about a shared Biome rule your CLI does not switch on.** Biome runs only the plugins a CLI's own
  `biome.json` names, and seven CLIs never added `no-own-settings`. When you upgrade, add each rule the lint names to
  `plugins`, or leave it off with a reason in `lint/overrides.json` (`shared-rule`). It never fails the run.
- **Three more shared Biome rules in `config/lint/`.** `no-chunk-to-string`: a piece of a stream decoded on its own.
  `no-silent-catch`: a failure dropped with no reason written down. `no-command-write-file`, for `src/commands`: a write
  that replaces a file without asking. None is on until a CLI adds it.
