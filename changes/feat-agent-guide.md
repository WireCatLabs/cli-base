### Added

- **`skill show <name>` finds a part by a near name.** `api-teams` prints `api-team`, `api-milestones` prints
  `api-project-milestone`, and `api-issues` prints `api-issue-1` and names the group's other parts on stderr. A name
  that fits nothing answers the three closest names, not the whole list.
- **`skillProblem(app, env)` in `/skill`** says what is wrong with the installed copies of a skill and the command that
  fixes it, or `undefined`, for a CLI's `doctor` and sign-in.
- **`meta.as_of` and `meta.stale` say how old the answer's data is.** `as_of` is when the local copy the answer was read
  from was last synced, in UTC; `stale: true` says that is older than the command's limit. Both are optional (WC-OUT-7).
- **`--milestone`, `--add-label` and `--remove-label` are vocabulary flags.** `--milestone` names the project milestone
  something belongs to; the other two change one label and keep the rest, where `--label` replaces the list.

### Fixed

- **The daily line for agents says what is wrong.** It reads `agents: the linear-cli skill is not installed; run:
  linear skill install`, or that the copy is older than this version; before, it said only that a guide could be
  installed, and agents went past it.
