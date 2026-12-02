### Added

- **The handbook has a Guidance page (`WC-GUIDE`): how much an agent reads at each level, and the caps.** A skill's
  description is at most 400 characters, SKILL.md 6,144 bytes in a set order with the wcat line, a reference file
  12,288 bytes, the first help screen 2,048 bytes and 30 lines, and one command's help 4,096 bytes and 80 lines.
  The skill rule from the docs standard moved there. The caps are exported once, as `GUIDANCE_CAPS` from
  `@wirecat/cli-base/standards`, so cli-core's renderer can use the same numbers.
- **`cli-dev lint` checks the caps, as warnings for now.** Six new rules, `skill-description-size`, `skill-size`,
  `skill-reference-size`, `skill-wcat-line`, `help-first-screen-size` and `help-command-size`, print a warning and
  never fail the run. `--cli` now also runs `<cli> --help` once. `help-command-size` lays each command's help out from
  `commands --json` instead of running the CLI per command, so text a CLI adds to one command's help by hand is not
  counted. A later release turns the warnings into failures; bring your skill and help under the caps before then.
  `--write-baseline` writes no baseline for a rule in its warning phase.
