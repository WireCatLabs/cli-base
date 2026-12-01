### Fixed

- **`cli-dev next-version` takes the next free patch, whatever shape the taken version has.** Before, a taken `x.y.0`
  stepped to the next minor and a taken `x.0.0` to the next major, so after one minor every release was a minor
  (wcat 3.5.0 to 3.10.0 in two days, with "Added" and "Fixed" only). Now `3.6.0` taken gives `3.6.1`; the changelog
  still raises a break to the minor, and a major stays the owner's choice
  ([WC-REL-7](../docs/standards/releases.md)). `scripts/next-version.mjs` does the same for cli-base's own releases.

### Added

- **`cli-dev changelog level --next <x.y.z> --minor`** prints at least the next minor, and **`bin/release --minor`**
  uses it: a deliberate minor for a large addition, without editing `package.json` by hand.
