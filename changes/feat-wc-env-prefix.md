### Added

- **WC-CMD-35: a CLI's environment prefix starts with `WC`** (owner, 2026-12-08), so the official Notion, Slack or
  Telegram tools' variables (`NOTION_TOKEN`, `SLACK_TOKEN`, `TG_*`) never reach a WireCat CLI. `cli-dev lint` warns
  (`wcat-env-prefix`) about a manifest whose prefix has no `WC`, and passes.
- **`legacyEnvPrefix` keeps the old names working while a CLI moves.** Set it in `DESKTOP` beside the new
  `envPrefix` (`WCTG` and `TG`): `wcatStart` copies every `TG_<NAME>` to `WCTG_<NAME>` that is not set yet, before the
  program loads, and writes one line on stderr naming the old variables. A new name that is set wins. Without
  `legacyEnvPrefix` nothing changes.
