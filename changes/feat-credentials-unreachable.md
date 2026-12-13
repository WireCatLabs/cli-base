### Added

- **`CREDENTIALS_UNREACHABLE` names the reason of a locked or unreachable keyring, `credentials.unreachable`.** Match
  it instead of the string, so a caller follows the reason if it ever moves again.

### Changed — may break callers

- **A locked or unreachable keyring is now `provider_unavailable` with reason `credentials.unreachable`, on a read,
  a write and a removal.** It was `configuration_error` (exit 3) with reason `keyring.unreachable`; now it exits 12
  and its message asks to unlock the keyring. A timed run that met a locked keyring, such as a headless server's
  after a reboot, could read as "not signed in"; the new reason is the one that schedules retry on and that WireCat
  Desktop shows as "unlock the keyring". The error is never an authentication error. Watch for: code that matches
  `keyring.unreachable` must match `CREDENTIALS_UNREACHABLE` instead, and a script that branched on exit 3 for it
  gets exit 12.
