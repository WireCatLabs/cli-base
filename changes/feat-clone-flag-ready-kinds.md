### Added

- **`--clone <dir>` in the flag vocabulary:** the folder of the user's own local clone of a code repository, read
  with git, never written or fetched. For github-cli (`gthb`): `gthb <profile> repos add owner/repo --clone
  ~/code/app`. No existing flag meant this: `--from-dir` and `--subfolder` pick files to match, not a repository's
  clone. The wording waits for the owner's approval (WC-CMD-2).
- **`cli-dev ready` asks for the contracts of every kind a CLI declares:** a `- **Kinds:** tracker, documents` line
  in `docs/dev/DESIGN.md`, beside the one `Category:` line, adds each kind's cli-core contracts to the category's.
  A tracker that also holds documents, as linear-cli does, then runs `trackerSourceContract`,
  `documentCommandsContract` and `documentSourceContract`. The kind words are cli-core's (`messages`, `documents`,
  `events` and the category names). A `code` kind needs `codeSourceContract` and `codeSyncContract` only once the CLI's
  installed cli-core exports them. A kind cli-core has not, or a kind word on the `Category:` line, is not
  verified. A CLI without a `Kinds:` line is checked as before.
