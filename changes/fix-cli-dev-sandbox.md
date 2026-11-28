### Security

- `cli-dev lint --cli`, `cli-dev audit --cli` and `audit --complete` now run the built CLI in a new empty home, as
  `audit --family` and the run-log probe already did. Before, they ran it with the developer's real HOME, XDG
  folders and D-Bus, so a lint run in CI scripts could open or move the owner's real data. Every run of a built CLI
  now gets its own HOME, XDG and Windows folders, `<PREFIX>_CONFIG_DIR`, `_STATE_DIR` and `_CACHE_DIR` for its own
  prefix and for WCAT, WIRECAT and MEMO, a temporary `MESSAGING_STORE`, no update check and
  `DBUS_SESSION_BUS_ADDRESS=disabled:`. Only PATH, the temporary folder and `NODE_*` variables come from the caller.
  The folder is removed after the run.
