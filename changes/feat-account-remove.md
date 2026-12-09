### Added

- **WC-ACCT-14: every CLI that signs in has `account remove`.** WireCat Desktop removes an account with it, so a CLI
  with `session start` also mounts cli-core's `accountRemoveCommand` under its own `account` group
  ([WC-ACCT-14](../docs/standards/accounts.md)).

### Changed — may break callers

- **`cli-dev lint` fails a CLI that signs in without `account remove`.** The new rule `missing-account-remove` reports
  a command tree with `session start` and no `account remove`. It fails the run, with no warning phase: every
  published CLI that signs in has the command once wordpress-cli, linear-cli and github-cli add it. Mount
  `accountRemoveCommand` before you bump cli-base, or `lint:commands` fails.
