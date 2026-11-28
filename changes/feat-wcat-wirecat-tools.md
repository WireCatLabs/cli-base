### Added

- **`FIRST_PARTY_TOOLS` lists `wirecat` (`@wirecat/wirecat`) and `files` (`@wirecat/files-cli`) and no longer lists
  `memo`.** memo became `wcat`, and its local files commands moved to the files CLI. `wcat --help` names their install
  commands when they are missing, and no longer offers `@wirecat/cli-memo`. `wcat-wirecat` is not shown among the
  installed tools: its commands are `wcat`'s top level, which a new usage line names. A word of `WIRECAT_COMMANDS`
  without `wcat-wirecat` now says `npm install -g @wirecat/wirecat`.
- **The parity groups and the audit baselines name `wcat` in place of `memo`**, and `audit --family` installs
  `@wirecat/wirecat` and audits its `wcat-wirecat` program. A CLI's own `config/parity-groups.json` that names `memo`
  renames it to `wcat`.
