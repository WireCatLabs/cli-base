### Fixed

- **Removing the last sign-in from a credentials file deletes the file.** `Credentials.remove` and a sign-in that
  moves back to the keyring left `credentials.json` behind as `{}`. So `session start --credential-storage file`, then
  `session end`, in a moved run left a file in the run's config folder (hubspot-cli BUG-15). That broke the rule that a
  test session leaves nothing behind. A file that still holds another account's sign-in is kept. Every CLI that keeps
  secrets through `Credentials` (cli-core's token, OAuth, bot and AI key stores) gets this when it moves to this
  release.
