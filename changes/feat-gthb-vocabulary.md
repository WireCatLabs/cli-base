### Added

- **A code host's nouns are in the vocabulary:** `repos`, `pulls`, `commits`, `releases`, `milestones` and `paths`,
  for github-cli (`gthb`). With the existing `stats` root and the `top`, `responses` and `evidence` views they also
  give `stats pulls|commits|paths top|responses|evidence`, in tg-cli's shape. The noun `releases` (a repository's
  published versions) is apart from the verb `release` (give back what `claim` took), and `paths` (inside a
  repository) from the view `path` (a place on this machine). A command lint that refused these words as unknown
  resources now accepts them.
- **A `tracker` parity group:** `linear` and `gthb`, compared over `issues`, `sync`, `search` and `store`.
  `audit --family` skips `gthb` until it is on npm. A CLI that keeps its own `config/parity-groups.json`, as
  linear-cli does, compares in this group only once its file lists it.
