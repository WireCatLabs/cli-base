### Changed

- **WC-DATA-6 now lets a name plus an indirect signal merge organizations.** A name alone still never merges. Two
  organizations of the same name merge when they share a person or a phone, and each such merge is recorded with its
  reason and can be undone (owner's ruling NEED-2964, 2026-12-03; cli-core's `organization-matching.test.ts` enforces it).
  Nothing changes for callers of this package.
