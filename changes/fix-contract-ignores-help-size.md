### Fixed

- **`cli-dev audit --family` no longer flags every shared command for `help_bytes` and `help_lines`.** cli-core 3.9.0
  measures each command's help in `commands --json`, and the shared-command check compared those numbers with the
  core contract, which has no such fields, so every CLI on cli-core 3.9.0 failed with "core contract differs without
  an exact override". The check now leaves the help size out, as it does availability.
