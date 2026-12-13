### Fixed

- **`WIRECAT_CREDENTIAL_STORAGE=keyring` and `--credential-storage keyring` mean the keyring only.** In 3.7.0 the
  variable's `keyring` meant the default, so a locked keyring still sent secrets to the file. Now nothing is read
  from or written to the file in that mode, and a locked or unreachable keyring is a `keyring.unreachable` error that
  asks to unlock it, on a read before a sign-in, a write and a removal too. A computer that must never keep secrets in
  a file an agent can read sets `WIRECAT_CREDENTIAL_STORAGE=keyring`. `file` is the file only; unset keeps the
  keyring with the file behind it; any other value is a `validation_error` naming the variable and the value.
  Watch for: a script that set `WIRECAT_CREDENTIAL_STORAGE=keyring` on a computer with no working keyring now stops
  instead of falling back; unset the variable for the fallback.
