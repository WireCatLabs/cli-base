### Added

- **`CommandInfo` carries `help_bytes` and `help_lines`.** Both are optional. cli-core (after #3599) fills them in
  `commands --json` with what a piped `--help` prints.

### Changed

- **`help-command-size` uses the help size cli-core measured.** When `commands --json` carries `help_bytes` and
  `help_lines` for a command, the check takes them as they are, so help text a CLI adds by hand counts and tg's
  `stats` reports are no longer flagged. Older CLIs still get the estimate.
