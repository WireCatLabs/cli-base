### Added

- **`--full-check` is a vocabulary flag** (role `action`, a switch): also read the whole store and every search index.
  wcat's `doctor --full-check` uses it for the full store check that `--deep` used to name. `--deep <n>` keeps its
  meaning, a count. The family audit records `doctor --full-check` as a wcat-only difference, as it did for
  `doctor --deep`.
