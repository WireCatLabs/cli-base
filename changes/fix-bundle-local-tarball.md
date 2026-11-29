### Fixed

- **`cli-dev bundle` accepts a local tarball (`file:….tgz`) for cli-base or cli-core.** The exact-pin check from
  2.0.0 refused it, so cli-base's Template job, which installs the cli-base under test as `file:../cli-base.tgz`, failed
  before it built or tested cli-template. A tarball is one fixed build, so the bundle still runs what it was built with.
