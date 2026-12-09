### Added

- **WC-ACCT-14: every CLI that signs in has `account remove`.** WireCat Desktop removes an account with it, so a CLI
  with `session start` also mounts cli-core's `accountRemoveCommand` under its own `account` group
  ([WC-ACCT-14](../docs/standards/accounts.md)).
- **`cli-dev lint` checks it, as a warning for now.** The new rule `missing-account-remove` reports a command tree
  with `session start` and no `account remove`. It prints a warning and never fails the run. A later release turns it
  into a failure, once cli-template mounts the command. Mount `accountRemoveCommand` before then.
