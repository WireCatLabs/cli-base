### Added

- **`updateFile(path, change)` changes a file that several processes write.** It reads the file, replaces it with what
  `change` returns and lets no other `updateFile` in between, also after a process died holding its lock. A CLI that
  reads its config, changes one key and calls `saveConfigFile` can still lose a change made at the same moment; move
  such a place to `updateFile`.

### Fixed

- **Two processes that save sign-ins to `credentials.json` at the same moment keep both.** Each one read the whole file,
  changed its own account and replaced the file, so the later one put the other's old token back, or dropped a new
  account. It showed on a computer without a keyring, where timers of two profiles refresh together. Nothing to change
  in a CLI.
