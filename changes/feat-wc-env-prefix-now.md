### Changed — may break callers

- **`cli-dev lint` fails on an environment prefix without `WC` (WC-CMD-35, owner, 2026-12-08).** `wcat-env-prefix`
  is now an error, not a warning: make `envPrefix` `WC<OLD>` in `src/identity.ts` and run `cli-dev manifest`. Every
  WireCat CLI moves in the same batch (issue #853).

### Removed

- **`legacyEnvPrefix` and the copy of old variable names at start.** The owner ruled that the old names stop working
  now, with no period of reading both. `wcatStart` no longer copies `TG_<NAME>` to `WCTG_<NAME>` and prints no notice,
  and `WcatTool` has no `legacyEnvPrefix`. A CLI that set it drops it; its changelog tells users to rename `TG_*` to
  `WCTG_*`. cli-core's `WIRECAT_TOOLS` keeps its own `legacyEnvPrefix`, only to treat both prefixes as the tool's.
