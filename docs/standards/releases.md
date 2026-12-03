# Releases

<!-- cspell:ignore flock lslocks OIDC whatsapp zizmor -->

## Scope

How a CLI is released: `bin/release`, the release lock, version numbers, the owner's yes and trusted publishing.

Rule ids on this page are `WC-REL-<n>`. How to read a rule, how ids work and which rule wins are in the
[index](README.md). The changelog a release dates is on the [Documents](docs.md) page. The checks a release runs are
on the [CI](ci.md) page.

## Rules

### WC-REL-1 · Release only with `bin/release`, from a clean `main` that matches `origin/main`

- **Why:** the workflow publishes `origin/main`, so a local commit or a dirty tree would not ship what was checked.
- **Enforced by:** `<app>: bin/release`.
- **Example:** raise `version` in `package.json` and date the pending changelog section in a pull request. Merge it.
  Then run `bin/release` on `main`. It refuses another branch, uncommitted changes and a `main` ahead of
  `origin/main`.
- **Exceptions:** none.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-REL-2 · `main` changes only through a pull request, also during a release

- **Why:** the repository ruleset requires it, and every change to `main` then passes the pull request checks.
- **Enforced by:** review only.
- **Example:** when `bin/release` renumbers the version or folds the changelog, it opens a pull request, waits for its
  checks and merges it before it publishes. The merge rule itself is
  [WC-CI-12](ci.md#wc-ci-12--merge-to-main-only-through-a-pull-request-whose-checks-all-passed).
- **Exceptions:** none.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-REL-3 · `bin/release` takes its package's release lock before it builds or publishes

- **Why:** two sessions published the same package at the same time on one machine. Different packages do not
  conflict, so each package has its own lock and they release side by side.
- **Enforced by:** `<app>: bin/release`.
- **Example:**

  ```sh
  . ./config/wirecat/release-lock.sh
  wirecat_release_lock
  ```

  The helper comes from the community presets (`adopt-standards.py --only release-lock`). It holds
  `${XDG_RUNTIME_DIR:-/tmp}/wirecat-release-<key>.lock` with `flock` on file descriptor 9 until the release ends.
  `<key>` is the `name` in `package.json`, made safe for a file name: `@wirecat/cli-core` locks
  `wirecat-release-wirecat-cli-core.lock`. The key is the package, not the folder, so every checkout and worktree
  of one package shares the lock. A `package.json` without a name refuses the release.
- **Exceptions:** none.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** NEED-854, ASK-336.

### WC-REL-4 · Never break the release lock; wait for the holder and try again

- **Why:** a deleted lock file is a new file, so a second release can then run at the same time as the first.
- **Enforced by:** review only.
- **Example:** when the lock is held, the helper names the holder on stderr. Let that release finish, then run
  `bin/release` again. Do not delete the lock file and do not kill the holder.
- **Exceptions:** none. A missing `lslocks` or an old holder label does not allow a release; only `flock` decides.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-REL-5 · One releaser per version: npm decides which number is free

- **Why:** two sessions often prepare the same number; the second must not publish over the first or fail late.
- **Enforced by:** `tg-cli: bin/release` · `max-cli: bin/release` · `whatsapp-cli: bin/release` ·
  `wirecat: bin/release` · `gcal-cli: bin/release`.
- **Example:** before it publishes, `bin/release` asks npm. When npm already has the version, or a higher one, it
  takes the next free patch above npm's latest, whatever shape the taken version has (`3.6.0` taken gives `3.6.1`,
  not `3.7.0`); the changelog may then raise it (WC-REL-7). It lands that number through a pull request and
  publishes it.
- **Exceptions:** a pre-release version is chosen by hand. drive's and zoom's `bin/release` do not renumber yet: they
  refuse a version npm already has.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-REL-6 · `package.json` holds the version, and the program reads a synced copy

- **Why:** a bundled command has no `package.json` to read, so `--version` reads a source file that must not drift.
- **Enforced by:** `node-ci.yml:check` · `<app>: pnpm version:check` · `whatsapp-cli: pnpm version:check`.
- **Example:** edit only `package.json`, then run `pnpm version:sync` to update `src/version.ts`. `pnpm version:check`
  fails when the two disagree.
- **Exceptions:** a shared library that prints no version has no `src/version.ts`.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

<a id="wc-rel-7--versions-are-xyz-before-100-a-breaking-change-raises-the-minor"></a>

<a id="wc-rel-7--versions-are-xyz-a-break-of-the-stable-api-raises-the-major-from-100-on-and-the-minor-before-it"></a>
### WC-REL-7 · Versions are `x.y.z`; a break raises the minor, anything else the patch, and only the owner picks a major

- **Why:** a minor or a major on every release made the numbers meaningless and confusing to readers: cli-core went
  from 1.0.0 to 3.2.0 in four days with no patch, tg-cli reached 0.142.0. Every WireCat package that uses cli-base or
  cli-core pins it to an exact version, and a cli-core release builds and tests every CLI against itself first, so a
  break never reaches a caller through a version range. A major is kept for a change the owner names as a new epoch
  (owner's decision 29.11.2026, which replaces NEED-2893). On 01.12.2026 the owner confirmed it: most releases are
  patches. The minors still came: the next free number kept the level of the taken one, so after an `x.y.0` every
  release was a minor (wcat 3.5.0 to 3.10.0 in two days), and a release run with stale `node_modules` used an older
  cli-base that read "Added" as a minor (cli-core 3.6.3 to 3.8.0).
- **Enforced by:** `<app>: bin/release`, which also stops a version that raises the major unless it runs with
  --major; `release-start.yml:prepare`, which collects the changes/ fragments, takes the level they need and stops a
  major unless the release starts with major allowed; `node-ci.yml:check`, which runs cli-dev api-report --check;
  `changelog-guard.yml:guard`, which asks for the heading a change to the API report needs.
- **Example:**
  - A fix, an addition ("Added"), a deprecation ("Deprecated") and a change to what the library marks experimental
    ("Changed — experimental") raise the patch: `3.2.0` to `3.2.1`.
  - A break goes under "Changed — may break callers" or "Removed" and raises the minor: `3.2.4` to `3.3.0`, and
    `0.40.4` to `0.41.0`.
  - The next free number on npm is always a patch, whatever shape the taken version has: `3.6.0` taken gives `3.6.1`.
  - A deliberate minor for a large addition: `bin/release --minor`, or set the version in `package.json` in a pull
    request.
  - A major only when the owner says so: the owner sets `x.0.0` and runs `bin/release --major`. An agent never passes
    `--major` on its own.
  - **How a library marks its stable API.** `package.json` lists the stable entry points, the `exports` keys:
    `"wirecat": { "stable": [".", "./paths"] }`. An entry point not listed is experimental as a whole. Inside a stable
    entry point, a declaration whose TSDoc says `@experimental` is experimental; `@deprecated` keeps its usual meaning.
    A package with no `wirecat.stable` list has no API check.
  - **The API report.** `cli-dev api-report` builds the package and writes `api/<entry>.api.txt` for each stable entry
    point: one line per line of each stable declaration, as `<name> · <kind> · <declaration text>`, sorted by name and
    without comments. Commit it with the change. In CI, `cli-dev api-report --check` fails when it differs from the
    build.
  - **The changelog guard reads the report's diff.** A pull request that removes or changes a line needs an entry under
    "Changed — may break callers" or "Removed"; one that only adds lines needs one under "Added". A report the base did
    not have is a first one and needs nothing.
  - **What the report does not see:** a change in behaviour, in JSON output or in a type the stable declarations import
    from a file the entry point does not export; adding a required field to an options type shows as an addition. Pick
    the heading for those by hand.
- **Exceptions:** a pre-release version (`1.0.0-rc.1`) is chosen by hand and published under npm's `next` tag; the
  version check reads the last plain release as the one below it.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0; patch first since cli-base 3.1.0; the
  next free number a patch and `--minor` since the next release. **Rulings:** NEED-2893, replaced by the owner's
  decisions of 29.11.2026 and 01.12.2026.

### WC-REL-8 · Any package may release at any time

- **Why:** a wait between releases or a weekly limit on breaking changes only delays a fix; the owner removed both
  limits on 2026-10-24.
- **Enforced by:** review only.
- **Example:** tg-cli can release an hour after its last version, and cli-core can ship a breaking change on the same
  day as the previous one. Bump the library in every CLI that uses it on the day it ships.
- **Exceptions:** none. The release lock (WC-REL-3) still keeps two releases of one package on one machine from
  running at once.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.51.1. **Rulings:** NEED-1741.

### WC-REL-9 · Merged into [WC-REL-8](#wc-rel-8--any-package-may-release-at-any-time)

### WC-REL-10 · A messenger CLI is released only after the owner says yes in the conversation

- **Why:** a messenger CLI acts on the owner's own accounts, so the owner decides when a new version ships. A signed
  release report added a step without adding a check: the owner removed it on 2026-10-31 ("remove the signing
  requirements instead just ask").
- **Enforced by:** review only.
- **Example:** the agent finishes the release skill, then asks "release max 0.91.0?". It runs `bin/release` only after
  the owner says yes for that version. One yes covers one version.
- **Exceptions:** none.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** owner, 2026-10-31.

### WC-REL-11 · Publish from GitHub Actions with npm trusted publishing

- **Why:** no npm token is stored in GitHub, and npm attaches provenance to the package.
- **Enforced by:** `release.yml:publish`.
- **Example:** `bin/release` starts `release.yml` and follows it. Only the `publish` job has the OIDC permission (the
  short-lived identity npm trusts), and it runs no project code: it only runs `npm publish` on the validated file.
- **Exceptions:** npm trusts the workflow by file name: renaming `release.yml` stops publishing until npm's trusted
  publisher settings are updated. npm sets a trusted publisher on the package's settings page
  ([npm docs](https://docs.npmjs.com/trusted-publishers)), which a package has only once it is published, so its
  first version is published with `bin/release --local` by the owner, from a clean `main`. Right after it, the owner
  adds the trusted publisher on npmjs.com (step 2 of [New CLI](new-cli.md#four-steps-that-need-a-person)), and every
  later version goes through `release.yml`. ClawHub has no trusted publishing: the `clawhub` job publishes the agent
  skill with the organization secret `CLAWHUB_TOKEN`. It runs after the tag, so a ClawHub failure never holds back
  npm; the run then fails although npm and the tag are done, and only that job is run again.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-REL-12 · Publish only after full validation and the release security checks pass

- **Why:** pull request checks are bounded; the full suite and the heavy scanners run before anything reaches npm.
- **Enforced by:** `release.yml` · `release-checks.yml`.
- **Example:** `release.yml` runs full validation and `release-checks.yml` (dependency audit, workflow analysis with
  zizmor, CodeQL). Validation packs the package once, and the `build` job checks that file's SHA-256 before it is
  handed to `publish`. A CLI that publishes several packages packs every one of them once, records each file's
  SHA-256, and checks each before it is published: wa publishes its main package and six platform packages of its
  Go engine.
- **Exceptions:** none.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-REL-13 · Tag `v<version>` only after npm shows that version

- **Why:** a tag for a version npm does not have yet marks a release that may still fail.
- **Enforced by:** `release.yml:tag`.
- **Example:** the `publish` job waits until npm serves the new version; only then does the `tag` job push
  `v<version>`. In the CLIs, the workflow also creates the GitHub release from that version's changelog section.
- **Exceptions:** none.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-REL-14 · `bin/release --local` is the fallback, and it never prints the npm token

- **Why:** a release must still be possible when GitHub Actions is down, without leaking the token.
- **Enforced by:** `tg-cli: bin/release` · `max-cli: bin/release` · `whatsapp-cli: bin/release` ·
  `wirecat: bin/release` · `gcal-cli: bin/release`.
- **Example:** `bin/release --local` runs the same checks on this machine and reads the npm token from the keyring
  into the publish command's environment. The checks include the test suite with its coverage floor,
  any shipped non-JavaScript engine's tests, offline contracts, leak and secret scans, and dependency
  vulnerability audits for each shipped language. Build and validate before supplying the token to the
  publish process; publishing must not run unchecked lifecycle scripts with it. Neither success nor an
  error prints the token.
- **Exceptions:** none. drive's and zoom's `bin/release` have no `--local` yet.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-REL-15 · Fold a late pending section into the unpublished version before publishing

- **Why:** a pull request merged after the version was dated adds a pending section above it, and that change must
  ship in the version it lands in.
- **Enforced by:** review only.
- **Example:** `bin/release` first runs `cli-dev changelog restore --land`. It compares the newest tagged version's
  section with its text in the tag: a pull request checked before that release and merged after it put its entry
  there, though its code ships only now. The section goes back to the tag's text and the entry moves to the pending
  section, through a pull request. Then, while npm does not have the version, `bin/release` runs
  `cli-dev changelog fold --land --version <x.y.z>`. It folds the pending section into the dated one, and merges any
  repeated `###` heading, through a pull request.
- **Exceptions:** only the newest tag is compared; an older section that differs from its tag stays as it is. A
  newest tag whose changelog has no section of its own has nothing to restore: the command says so and changes
  nothing.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-REL-16 · The package ships only the files it names

A CLI's `files` holds only what the installed CLI runs from or shows its user: `dist`, the agent skill (`skills`),
`README.md`, `LICENSE`, and files its code reads or runs after install, such as `scenarios` for `guide`, an `install`
script, third-party notices and licenses. `CHANGELOG.md` may ship too. It never holds `src/`, tests, fakes or
fixtures, `scripts/`, `.github/`, `bin/release`, `config/`, `lint/`, `contracts/`, `docs/dev/` or `template.json`. The one
exception is `contracts/wirecat.json`, the manifest WireCat Desktop reads before it installs the tool
([WC-CMD-29](commands.md#wc-cmd-29--answer---wcat-describe-and-take-no-name-wirecat-reserves)).

- **Why:** a stray file in the package can leak local data and grows every install.
- **Enforced by:** `node-ci.yml:check` · `<app>: pnpm package:check` · `whatsapp-cli: pnpm release:check`.
- **Example:** `package.json` `files` lists what ships. `packContents(root, allowed, said)` from
  `@wirecat/cli-base/release` fails on any path in `npm pack --dry-run` outside `allowed`. It checks the pack against
  the list it is given, not against this rule: a CLI that passes its own `files` list as `allowed`, as the template's
  `scripts/smoke.ts` does, checks only that npm packs what `files` says, and cannot fail on a wrong `files` list.
  `npm pack --dry-run` in gcal-cli packed 256 files on 2026-10-27, `src/`, `scripts/`, `.github/`, `config/`,
  `contracts/`, `lint/` and `template.json` among them, because its `files` list named them; its check could not see
  it. gcal's check now uses a fixed list of its own (`scripts/smoke.ts`). The check this rule needs
  refuses the forbidden paths above whatever `files` says: cli-template's `scripts/smoke.ts` does since
  [cli-template#85](https://github.com/WireCatLabs/cli-template/pull/85). `scripts/` is a seed that `upgrade` never
  changes, so a CLI made before it copies the check by hand.
- **Exceptions:** cli-template's own package ships the skeleton's sources and configs, since `new` copies them; the
  `files` list `new` writes into a CLI follows this rule. Each CLI's `package:check` runs `packContents`; tg and max
  as `release-check.ts --package-only`.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-REL-17 · A release pull request says what was checked, and the release needs a recorded live check

A pull request that changes `package.json`'s version has a `## Conformance` section that is not empty: the
`release:check` result, the live check's record line, the fresh audit's report or a link to it, and the slice
reviews ([New CLI](new-cli.md#done-when)). `cli-dev release-pr --base <commit> --body <file>` fails without one,
and fails a first release (the base version is `0.0.0`) whose `package.json` installs no `wcat-<name>` command
([WC-CMD-29](commands.md#wc-cmd-29--answer---wcat-describe-and-take-no-name-wirecat-reserves)).
After the live check of the real service passes
([WC-TEST-18](testing.md#wc-test-18--check-the-real-service-by-hand-never-in-the-test-suite)),
`cli-dev live record --script <its script>` appends `<version> <commit> <date> <script> <tree>` to
`docs/dev/live-checks.txt`, committed in the release pull request; `<tree>` is `v2:` and a SHA-256 of
`git ls-tree -r HEAD -- src package.json pnpm-lock.yaml` without the files that never ship: `*.test.*`, `src/testing/`,
`__snapshots__/` and `__fixtures__/`. A merge that changes only those needs no new live check. `bin/release` runs
`cli-dev live check` first: it refuses a version with no line, and one whose shipped files differ from the files the
record hashed. A version with no line of its own passes on the newest line of a lower version when the shipped files
differ from that record only by the number: `"version"` in `package.json` and `VERSION` in `src/version.ts`, the raise
`bin/release` makes when npm already has the number. A re-run after a failed release workflow then needs no second
live check of the same code. The commit is information only. A `<tree>` without `v2:` was written before cli-base
0.98.0 and is still compared with every file; a line from before cli-base 0.80.8 has no `<tree>` and is compared
with its commit.

- **Why:** every automated check passed on bitrix24-cli while it ignored `deny` on reads; a release that says what
  was checked, and a live check bound to the code released, are what a reviewer reads instead of the whole diff.
  The record is keyed by version, and compares files rather than commits, because a squash merge gives `main` a
  commit the live check never saw, and a fresh clone of `main` does not have the branch commit at all.
- **Enforced by:** `<app>: bin/release` · `<app>: release-pr.yml` · `src/dev/conformance.ts`.
- **Example:** `0.4.0 3f2a2e3… 2026-11-07 bin/b24-live 9c41d0…` in `docs/dev/live-checks.txt`. A pull request
  `chore(release): 0.4.0` without `## Conformance` fails `release-pr.yml`. `bin/release` writes the section into
  the pull request it opens to raise a taken number, since only the number changes.
- **Exceptions:** cli-template's own release has no service to check; its `bin/release` skips the live check where
  `kit/` exists, a folder `new` never copies. A CLI made outside WireCat with `new --preset generic` has
  `"preset": "generic"` in its `template.json`, and its `bin/release` and `release-start.yml` skip the live check: its
  owner decides how to check the real service. A CLI under `@wirecat` cannot be made with that preset.
- **Applies to:** every CLI made from cli-template 0.17.0 or later. **Since:** cli-base 0.80.3. **Rulings:** none.

## Sources

These documents explain the rules on this page in more detail. Where one of them disagrees with this page, this page
holds.

- [cli-base `RELEASING.md`](https://github.com/WireCatLabs/cli-base/blob/main/docs/dev/RELEASING.md), the step by step
  for cli-base itself
- [community standards, "Release locking"](https://github.com/WireCatLabs/community/blob/main/standards/README.md),
  the how-to for installing the lock helper
- each CLI's `bin/release` and its release skill, which carry out these rules
