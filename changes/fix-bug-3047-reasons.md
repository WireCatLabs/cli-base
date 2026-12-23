### Added

- **`cli-dev lint --cli` warns about `unregistered-reason`: a `CliError` raised with a reason that the CLI's
  `commands info` does not list.** Such a reason never reaches the caller: the error prints its code's general reason
  instead. The rule reads reasons written as text inside `new CliError(...)`. Add each one it names to the CLI's
  `defineReasons` list.

### Fixed

- **A service outage is `provider.unavailable`, not `credentials.unreachable`.** Since 3.8.0 a `provider_unavailable`
  error without a reason of its own was printed with the reason of a locked keyring, and a schedule that met a 503 waited
  for the owner to unlock the keyring, for up to 12 hours. Each code now names its default reason in one table that the
  compiler checks for completeness.
