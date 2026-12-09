### Changed — may break callers

- **`missing-account-remove` fails `cli-dev lint` and the family audit.** A CLI with `session start` and no
  `account remove` now fails at its next bump. Mount cli-core's `accountRemoveCommand` under an `account` group, as
  cli-template does in `src/commands/account.ts` ([WC-ACCT-14](../docs/standards/accounts.md)).
