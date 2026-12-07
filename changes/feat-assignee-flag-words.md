### Added

- **`--add-assignee` and `--remove-assignee` in the work vocabulary.** cli-core's code writes (`pulls update` in
  gthb, [cli-core#3819](https://github.com/WireCatLabs/cli-core/pull/3819)) take them beside `--add-label` and
  `--remove-label`: a person to assign or unassign, keeping the others. `cli-dev lint` no longer reports them as
  options with no role.
