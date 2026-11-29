### Changed — may break callers

- **Releases raise the patch by default, a break raises the minor, and only the owner picks a major.** `cli-dev
  changelog level`, `bin/release` and `release-start.yml` now read "Added", "Deprecated" and "Changed — experimental"
  as a patch, and "Changed — may break callers" and "Removed" as a minor at any version; no heading needs a major. The
  changelog guard no longer asks a break for the `major` label. Every package pins cli-base and cli-core exactly, so a
  break reaches no caller through a version range, and a minor or a major on every release made the numbers
  meaningless (cli-core 1.0.0 to 3.2.0 in four days). A large addition can still raise the minor by hand in
  `package.json`; a major still needs `bin/release --major`, run by the owner
  ([WC-REL-7](../docs/standards/releases.md#wc-rel-7--versions-are-xyz-a-break-raises-the-minor-anything-else-the-patch-and-only-the-owner-picks-a-major)).
