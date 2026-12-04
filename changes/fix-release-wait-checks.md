### Fixed

- **`cli-dev changelog fold --land` and `restore --land` wait for checks once a minute.** They waited with
  `gh pr checks --watch`, which asks GitHub every 10 s, and asked whether checks had registered every 2 s, spending
  the one API limit every WireCat session shares. They now wait with `~/.claude/bin/wait-checks`, which polls once a
  minute and keeps waiting while no check has registered yet, and ask whether the pull request merges at most every
  30 s. Without that tool on the machine the wait fails and nothing is merged.
