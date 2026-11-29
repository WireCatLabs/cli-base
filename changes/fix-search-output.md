### Fixed

- **`wcat --help` and `wcat help <topic>` show wcat's own help** when `wcat-wirecat` is installed. They printed the
  tool list, so the documented entry and `wcat help options`, where `--compact` is described, never reached wcat's
  commands. Bare `wcat` and `wcat --help --json` still list the tools.
