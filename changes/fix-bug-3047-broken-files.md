### Changed — may break callers

- **`loadConfigFile` throws a `CliError` (`configuration_error`, reason `config.invalid`) for a file it cannot use.** It
  threw a plain `Error`, which a command printed as "this is a bug" without the file's name. The message is the same. A
  caller that catches it and tests for a `CliError` first now takes that branch.
- **`Credentials.read` and `remove` throw `configuration_error` when `credentials.json` is there but cannot be read.**
  They answered "nothing saved", so the owner was told to sign in, and only the sign-in's own write named the damaged
  file. A sign-in in the keyring is still read, and a sign-in still goes to a keyring that works. A caller that reads an
  optional secret and must go on without it has to catch the error, and one that reads the old entry before a sign-in
  passes `{ signIn: true }`.
