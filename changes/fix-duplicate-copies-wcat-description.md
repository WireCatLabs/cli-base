### Added

- **`cli-dev lint` warns when a skill's description never names wcat (`skill-description-wcat`).** A CLI that ships
  `contracts/wirecat.json` now says in the description, not only in SKILL.md, that reads and searches start with
  `wcat search all` and that its own search is the fallback. The agent picks a skill by its description: in a test,
  questions that named Telegram loaded tg's skill and never used wcat. The rule is in the warning phase, like the
  other guidance rules, and has the same exemptions as `skill-wcat-line` (WC-GUIDE-4).

### Fixed

- **Two copies of cli-base in one npm folder no longer break a CLI's shared commands.** When several WireCat tools
  are installed with `npm install` into one folder, npm can load the tool's own cli-base beside the one its cli-core
  uses. A provider shell then failed with "a provider shell needs a protected shared definition", and every wcat
  command answered `internal_error`. The registries of shared commands and of command labels are now shared by every
  copy from this version on. A copy older than this one still keeps them to itself; with it in the folder, the error
  is now a `configuration_error` that names each copy's version and folder and says how to install the tools so they
  share one copy.
