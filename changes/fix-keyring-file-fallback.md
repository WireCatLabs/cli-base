### Added

- **`WIRECAT_CREDENTIAL_STORAGE=file` keeps every WireCat CLI's sign-ins in the file on this computer**, without
  trying the keyring; `keyring` or unset keeps the default. One name for the whole family, because a computer without
  a keyring (a headless Linux box over SSH, a container) lacks it for every tool. A `storage` the code passes still
  wins over it. `CREDENTIAL_STORAGE_ENV` names the variable, and `credentialStorageOf(raw, given)` parses
  `--credential-storage` and the variable the same way. An unknown value is a `validation_error` naming it.
- **`Credentials#read(account, { signIn: true })`** is the read before a sign-in: a keyring that does not answer
  counts as no previous entry, so the sign-in goes on, its write lands in the 0600 file, and one warning on stderr
  names the file. `storage: "keyring"` still throws.

### Changed — may break callers

- **`Credentials#read` takes an optional second argument, `{ signIn }`.** Existing calls are unaffected. Code that
  replaces or wraps `read` (a test double, a subclass) should accept the options and pass them on, or a sign-in
  through it still throws `keyring.unreachable` on a computer with no keyring.

### Fixed

- **A CLI works on a computer with no keyring after its first sign-in.** Once the credentials file holds a sign-in,
  a read of another account (an optional proxy password, a second profile) that the keyring cannot answer returns
  "absent" with the one warning, instead of `keyring.unreachable`. With no file, the throw stays, so a stale session
  bus on a desktop still says the keyring did not answer rather than "not signed in". Watch for: a computer that keeps
  some sign-ins in the file and some in the keyring, hit by a stale bus, reads the keyring ones as absent; the
  warning names the cause.
- **`keyring.unreachable` and the fallback warning name the fix**: sign in again, or choose the file with
  `--credential-storage file` or `WIRECAT_CREDENTIAL_STORAGE=file`.
