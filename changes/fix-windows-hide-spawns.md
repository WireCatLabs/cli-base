### Fixed

- **No black console window flashes on Windows when a CLI starts a program.** `wcat <tool>` dispatch, the MCP client
  checks, the skill installers and `upgrade` now start their programs with `windowsHide`. Started from a process
  without a console, as WireCat Desktop starts every tool, each of them opened a console window for a moment. A test
  fails when a new start leaves `windowsHide` out.
