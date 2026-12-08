### Fixed

- **`wcat --version` prints one line.** It printed the version and then the whole list of tools, as bare `wcat`
  does. A version flag answers the version only; the tools and their versions stay in `wcat` and `wcat --json`. A
  tool picks this up when it bundles the `wcat` launcher with this cli-base.
