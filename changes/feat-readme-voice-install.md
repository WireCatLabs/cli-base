### Added

- **The README checks are exported for a CLI's own docs script.** `readmeProblems(root)`, `voiceProblems` and
  `installBlockProblems` come from `@wirecat/cli-base/release`. tg-cli and drive-cli, which run their own docs check,
  call `readmeProblems(root)` to check what `cli-dev docs-check` checks.

### Changed — may break callers

- **`cli-dev docs-check` checks the README's voice and install line.** `README.md` may have no long dash, no
  semicolon and no hype word outside code ([WC-DOC-25](../docs/standards/docs.md)). In a CLI, the repository with a
  `contracts/wirecat.json` manifest, the first global install must be the standard line in a code block,
  `pnpm add -g @wirecat/<package>   # or: npm install -g @wirecat/<package>`
  ([WC-DOC-26](../docs/standards/docs.md)). A CLI whose README breaks either rule fails `pnpm docs:check` after it
  bumps cli-base. Fix the README first, and the failure lists each line to change.
