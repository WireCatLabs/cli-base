### Fixed

- **`cli-dev adopt` waits for the builds it installs.** npm shows cli-core's `-dev` build 2 to 15 minutes after the
  main one, and an adopt in between failed at `pnpm install`. adopt now asks npm for `x.y.z` and, for cli-core, for
  `x.y.z-dev` first, waits up to 15 minutes for a missing one, and then stops with the build's name, leaving
  `package.json` and `pnpm-workspace.yaml` as they were.
- **The Start release workflow refuses fragments left after its merge.** A pull request with a `changes/` fragment
  that merged just before the release pull request (in a merge queue, or in the seconds after the last check) left its
  fragment behind, so its entries went out under the next version. The workflow now stops before publishing when the
  merged commit still has a fragment; starting it again collects the fragment into the same version. A repository
  gets this when it moves its `release-start.yml` pin to this release.
