### Fixed

- **`cli-dev audit` no longer accepts `doctor --deep` as a wcat-only option.** wcat hid `doctor --deep` from help and
  from `commands --json`, and `wcat store recover` is now its deep check of the store. The audit of wcat's build
  reported the old difference as stale in the `all`, `mail-shared` and `shared-roots` groups. Until a wcat release
  carries the change, an audit over the published wcat shows `doctor --deep` as a new finding.
