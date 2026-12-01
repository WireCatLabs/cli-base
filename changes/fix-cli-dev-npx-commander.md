### Fixed

- **`npx -p @wirecat/cli-base cli-dev …` runs again.** It stopped at start with "Cannot find package 'commander'":
  cli-dev loads commander when it starts, but the package declared commander an optional peer, and npx installs no
  optional peer. commander is now a required peer, so npm (7 or later) installs it beside cli-base. A repository
  that runs cli-dev through npx, as `release-start.yml` allows, needs no change. Every CLI already depends on
  commander and sees no difference. A project that uses only cli-base's library parts and has no commander now gets
  it installed by npm, or a missing-peer warning where peers are not installed automatically.
- **The bundle build refuses a bin that loads an optional peer at start.** `bundlePackage` now follows each bin's
  static imports, through merged chunks too, and fails when one reaches a package that `peerDependenciesMeta` marks
  optional, since `npx -p` would crash the same way. A CLI whose build hits it imports that package late
  (`await import("…")`) or makes it a required peer.
