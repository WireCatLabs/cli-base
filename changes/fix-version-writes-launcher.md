### Fixed

- **A bundled CLI's `--version` writes the `wcat` launcher.** The loader `cli-dev bundle` writes answered a bare
  `--version` before the tool started, so `wcat-wirecat --version`, the first start that `memo upgrade` and Desktop
  run after an install, left no `wcat` command. When the package declares a `wcat-<name>` program, the loader now
  runs `wcatStart` after printing the version: a few `stat` calls when the launcher is in place, no network and no
  store. About 45 ms more per `--version`. A CLI picks it up when it bundles again with this cli-base.
