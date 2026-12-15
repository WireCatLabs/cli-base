### Fixed

- **A CLI without accounts states no `desktop.setup` in its manifest.** Desktop reads `setup` as an account's setup: it
  lists the tool in its Sign in step, offers a new profile and shows the terminal sign-in status. wcat 3.15.5's own
  `setup` (it downloads the search models) made Desktop show wcat as a tool to sign in. The manifest now takes `setup`
  or `session start` only when the CLI lists accounts (`account list` or `session list`); every CLI that has them
  states the same command as before.
