### Added

- **A CLI's sign-in can say more of what Desktop needs.** `signIn` in the identity takes `guide` (an https page on
  making the token or app), `pick` (the methods are the person's first choice, such as the mail provider), `links`
  (domains the setup flow may link to), `appSetup` (the words that print what to enter when the person makes the
  service's app) and `checksAccount` (Desktop confirms each profile's account with `session status --check`, written
  as `identity` and `identityCheck`). Words that name no command, a `session status` without `--check` and a link
  that is not https are refused. Each is left out without its field, so other manifests stay the same, byte for byte.
- **A WireCat tool can declare its bot, its background server and its inbox for Desktop.** `bot` (the token kind, the
  page where the person makes the bot, the docs and the settings the bot needs) writes `desktop.bot` over `bot auth
  set`, `bot list --check` and `bot auth remove`. `background: true` writes `desktop.background` over `server status`,
  `install`, `start`, `stop` and `uninstall`. `mailInbox` (its timer) writes `desktop.mailInbox` over `inbox
  --offline` and `inbox --yes`. A CLI without these commands is refused. Watch for: WireCat Desktop 0.9.3 and older
  refuse a whole answer with any of these three keys and fall back to their own catalog, so declare them only for a
  Desktop that reads them.

### Fixed

- **The last sync of a CLI whose `syncCommand` takes every chat (`--all`) is looked up in the last 200 runs, not 50.**
  Desktop counts a run as the last sync only when it took every chat, and agents' one-chat runs come between the full
  ones, so 50 runs could miss the last full sync. Other CLIs keep 50.
