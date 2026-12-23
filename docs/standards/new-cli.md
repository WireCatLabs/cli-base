# New CLI

## Scope

How to start a new WireCat CLI: one command that copies the template, the four steps that need a person, and the
checks that prove the result. A new CLI is done when every check in "Done when" passes.

This page is a checklist, not a rule page: it assigns no rule ids. The rules are on the area pages it links. How to
read a rule and which rule wins are in the [index](README.md). The parts of cli-base and cli-core the template is
built on are on the [Kit surface](kit-surface.md) page.

## Start with the template

```sh
npx @wirecat/cli-template new gcal-cli --command gcal --package @wirecat/gcal-cli --owner WireCatLabs \
  --category calendar --content-lang en,ru --sign-in oauth --api official-client --filters time,person,text \
  --never-store tokens,secret-links --untrusted names,links
```

In a terminal, `new` asks for every answer you leave out. Without a terminal, a missing answer is an error that lists
the choices. Nothing is guessed.

| Flag | What it sets | Choices |
|---|---|---|
| `<name>-cli` | the repository folder | any name |
| `--command` | the command word people type | one word |
| `--package` | the npm package name | a scoped name, such as `@wirecat/gcal-cli` |
| `--owner` | the GitHub owner of the repository | an owner |
| `--category` | what the CLI reads | `messenger`, `mail`, `notes`, `files`, `calendar`, `meetings`, `crm`, `tracker` |
| `--content-lang` | the languages of the content | a list, such as `en,ru` |
| `--sign-in` | how the CLI signs in | `oauth`, `token`, `session`, `none` |
| `--api` | what the service offers | `official-client`, `official-docs`, `unofficial` |
| `--filters` | how people narrow a list | a list of `time`, `person`, `container`, `text`, `status` |
| `--never-store` | what the store must never keep | a list of `tokens`, `codes`, `secret-links`, `content` |
| `--untrusted` | what text comes from other people | a list of `messages`, `files`, `links`, `names`, or `none` |

Every choice question also takes `other:<your answer>`.

`new` copies the template of its own package version into `<name>-cli/`, renames the command word everywhere, runs
`git init`, records the template version in `template.json`, writes `docs/dev/DESIGN.md` from your answers and names
a reference CLI for your category in `AGENTS.md`: mail-cli for `mail`, bitrix24-cli for `crm`. `tracker` and `other:`
have none; `AGENTS.md` then says to pick the nearest one with the owner from the Reference CLIs page (for `tracker`,
linear-cli). It does not
install packages, push, create the repository or publish. Then:

```sh
cd gcal-cli && pnpm install && pnpm ci:quick
git add -A && git commit -m "chore: start from @wirecat/cli-template"
```

Give the agent `docs/dev/DESIGN.md` next. Every example passes a profile explicitly, such as `gcal personal doctor`.
The reference CLI is the one to compare with when a step is unclear.

The copy already holds every file this handbook asks for: the required root commands (`commands`, `doctor`,
`skill show`, `skill install`, `mcp`, `upgrade`) and `config` from cli-core, the run log and its `runs` commands
([WC-LIFE-15](lifecycle.md#wc-life-15--keep-a-run-log-through-cli-core-and-read-it-back-with-runs)), the MCP server with its three tools
([WC-MCP-1](mcp.md#wc-mcp-1--a-server-offers-three-tools-not-one-per-command)) that reach every command, writes included, the community presets in `config/wirecat/`, the TypeScript, Biome and vitest setup,
`contracts/`, `lint/`, the test matrix, the user pages, `CHANGELOG.md`, `SECURITY.md`, `bin/release`, and the
`pr.yml`, `ci.yml`, `main.yml`, `standards.yml`, `changelog-guard.yml`, `monthly.yml` and `release.yml` workflows.
The rules they keep are on the area pages: [Commands](commands.md), [MCP](mcp.md), [Accounts](accounts.md),
[Permissions](permissions.md), [Testing](testing.md), [Documents](docs.md), [Releases](releases.md) and [CI](ci.md).

Later template changes come in with `npx @wirecat/cli-template upgrade`, file by file: apply, replace, skip or diff.
See [Kit surface](kit-surface.md#how-your-cli-stays-current).

The template's `template.json` splits the copy in two. A **seed** (`DESIGN.md`, `CLAUDE.md`, `README.md`, the user
pages, `src/`) is the CLI's own from the first commit: rewrite it freely. A **template-owned** file (`AGENTS.md`,
`docs/dev/TESTING.md`, `docs/dev/reference-clis.md`, the skills under `docs/dev/skills/`, `.github/`) holds only what
is true for every CLI made from the template. Do not rewrite one to fit this CLI: put the CLI's own facts in a seed.
A template-owned page that is wrong for this CLI is a gap in cli-template, under
[WC-DOC-3](docs.md#wc-doc-3--every-document-states-current-facts-rewrite-a-wrong-sentence-in-place) like any other
wrong sentence: fix it there, and `upgrade` brings the fix. Change it in the CLI only where the CLI must differ for
good; `upgrade` then asks before it touches the change.

## Naming the CLI and joining `wcat`

`wcat <name> …` runs a command named `wcat-<name>` from PATH, the way `git foo` runs `git-foo`. Any CLI joins by
installing that command; nothing else is registered anywhere.

- **The name.** Lower-case letters, digits and `-`, starting with a letter. WireCat reserves its own tools' names and
  `wcat`'s built-in commands: `RESERVED_NAMES` in `@wirecat/cli-base/wcat` holds the list, and
  [WC-CMD-29](commands.md#wc-cmd-29--answer---wcat-describe-and-take-no-name-wirecat-reserves) asks a CLI outside
  WireCat not to take one.
- **The command, from the first release.** `"bin": { "wcat-<name>": "dist/bin/<name>.js" }`, in the first version
  published, not added later. The short name may stay beside it. The template writes both `<name>` and
  `wcat-<name>`. `cli-dev lint` warns about a `"bin"` key without the `wcat-` prefix, and `cli-dev release-pr` fails
  the pull request that raises the version from `0.0.0` when no key has it.
- **The description `wcat --help` shows.** The bin calls `wcatStart` first, before the program loads, with the
  `DESKTOP` identity from `src/identity.ts`; the template's bin does:

  ```ts
  import { wcatStart } from "@wirecat/cli-base/wcat/start"
  import { DESKTOP } from "../identity.js"

  const wcat = await wcatStart(DESKTOP)
  if (wcat.code !== undefined) process.exitCode = wcat.code
  else await import("../program.js") // and runs it
  ```

  It answers `--wcat-describe`, runs `wcat` when the `wcat` launcher starts the tool, and on any other start makes sure
  the `wcat` launcher in the tool's bin folder works. `cli-dev lint --cli` warns when the built CLI does not answer.
- **The manifest WireCat Desktop reads.** `src/identity.ts` exports `DESKTOP`, the texts Desktop shows, and
  `src/wcat.ts` adds the permission keys for the manifest. Commit `contracts/wirecat.json`:

  ```ts
  // src/identity.ts
  export const DESKTOP: ManifestIdentity = {
    ...IDENTITY,
    docs: "https://example.com/gcal",
    tagline: "Google Calendar events, searchable on your computer",
    signIn: { gives: "Lets your agent read your calendar.", asks: "Google asks to allow read-only access." },
    hosts: ["www.googleapis.com", "oauth2.googleapis.com"],
  }

  // src/wcat.ts
  export const WCAT: ManifestIdentity = { ...DESKTOP, permissionOf: permissions.keyOf }
  ```

  The bin takes `DESKTOP`, not `WCAT`: `WCAT` imports the permission table, and the start file stays thin
  ([WC-LAY-2](layout.md#wc-lay-2--start-the-command-from-srcbincommandts-and-keep-that-file-thin)).

  `cli-dev manifest --program dist/program.js --identity dist/wcat.js` writes the file; `--check` in CI fails when it
  is stale. `wcatStart` reads the shipped file for `--wcat-describe`, so the bin needs only the format-1 fields and
  keeps the program out of its first import. List `contracts/wirecat.json`, not all of `contracts`, in `files`
  ([WC-REL-16](releases.md#wc-rel-16--the-package-ships-only-the-files-it-names)). A CLI with a
  `sync` command also sets `syncs`, what it copies in at most 40 characters. The file holds no version: Desktop reads it from npm.
  `mcpServer` has a port only when the identity sets `mcpPort`, for a WireCat tool with a fixed port. Desktop gives
  any other tool a free port. A command the manifest lists
  without `effects` counts as a write; `permissionOf` adds each command's permission key. See
  [WC-CMD-29](commands.md#wc-cmd-29--answer---wcat-describe-and-take-no-name-wirecat-reserves).
- **The hosts it talks to.** `hosts` lists every host the CLI contacts (`[]` for none), and `userHosts` says in words
  which hosts the person chooses: "the mail server you sign in to". Send HTTP through
  `hostFetch({ hosts: WCAT.hosts ?? [] })` from `@wirecat/cli-base/http`, never `node:https`, `axios` or the global
  `fetch`: it refuses any host not listed. `cli-dev lint` reports raw network code (`raw-network`) and URLs whose host
  the manifest does not list (`undeclared-host`). See
  [WC-CMD-32](commands.md#wc-cmd-32--declare-every-host-the-cli-contacts-and-reach-them-only-through-hostfetch).
- **A CLI published outside `@wirecat`.** WireCat Desktop adds it only when its data folder, the identity's `appName`,
  is `<scope>-<name>` of the package or starts with `<scope>-<name>-`, with `.` and `_` read as `-`: `@acme/crm-cli`
  keeps its data in `acme-crm-cli`. Only the scope's owner publishes under it, so the folder Desktop may delete is
  theirs. `new` names it so for a package outside `@wirecat`.
- **The environment prefix.** `envPrefix` in `src/identity.ts` starts with `WC`: `new` writes `WC<COMMAND>` for a
  WireCat CLI. See [WC-CMD-35](commands.md#wc-cmd-35--start-the-environment-prefix-with-wc).
- **The short name.** A CLI may install it beside `wcat-<name>`, as the template does. Without it,
  `wcat shortcuts add <name>` makes `<name>` a shortcut to `wcat-<name>`, only when no program on PATH has that name.

## Four steps that need a person

`new` prints these at the end.

1. **Create the repository** under the owner, with a ruleset on the default branch: no deletion, no force push,
   changes only through a pull request, required status checks, and no bypass. Add the ruleset after the first
   commit is on `main`, since a pull request rule leaves an empty repository no way to get one, and the required
   check names exist only once CI has run. The required checks are `standards`, `changelog / guard`,
   `validation / ci / check`, `validation / ci / bun`, `validation / ci / secrets`, `validation / prose`,
   `validation / version`, `validation / node-22`, `validation / repo-setup` and `conformance`. See
   [Releases](releases.md).
2. **Set npm trusted publishing** for the new package, naming `release.yml`, and add any secrets the CI needs. npm
   offers this only once the package exists, so the owner publishes the first version with `bin/release --local`
   and sets it right after. Limit the GitHub `npm` environment's deployment branches to `main` (Settings →
   Environments → npm → Deployment branches → Selected branches): npm trusts `release.yml` by its name, and a
   dispatch runs that file from the branch it was started on. See
   [WC-REL-11](releases.md#wc-rel-11--publish-from-github-actions-with-npm-trusted-publishing).
3. **Check the monthly cron minute.** `new` sets it in `.github/workflows/monthly.yml`. A WireCat CLI gets a free
   minute between 02:17 and 03:20 UTC, picked by its name, at least two minutes from the taken minutes under
   [WC-CI-9](ci.md#wc-ci-9--run-full-validation-and-release-security-on-the-first-day-of-each-month-without-publishing)
   and off the hour; a CLI outside WireCatLabs gets one between 04:01 and 05:59 UTC, after that window. Nothing to
   change by hand.
4. **WireCat CLIs only: join the shared lists.** Each list below names every WireCat CLI by hand, and nothing adds a
   new one by itself. `new` prints the entries for the first three, ready to paste; add the others the same way.

   | Where | The entry | When |
   |---|---|---|
   | cli-base `docs/standards/ci.md`, the table under [WC-CI-9](ci.md#wc-ci-9--run-full-validation-and-release-security-on-the-first-day-of-each-month-without-publishing) | the monthly cron minute `new` picked, and the repository | before the first release |
   | cli-core `src/ports/wirecat-tools.ts`, `WIRECAT_TOOLS` | the command, `appName`, `envPrefix`, package and what it does | before the first release |
   | cli-docs `tools.json` | the command, repository, package, language, summaries and `docsRef` | after the first release, since `docsRef` is its tag |
   | cli-base `src/standards/audit.ts`, `PARITY_GROUPS` | the command in `all` when its tree matches the messengers' and wcat's, else in `shared-roots`, which compares only the root commands every CLI shares (ydisk, notion, the CRM CLIs); and in its category's group where one exists (`crm`, `tracker`) | before the first release |
   | cli-base `src/dev/family.ts`, `PACKAGES` | the command and its npm package, so `cli-dev audit --family` installs it for its neighbours | after the first release, since the audit installs it from npm |

   The cli-base entries due before the first release go in one pull request. A command in `FIRST_PARTY_TOOLS`
   (`src/wcat/names.ts`) reaches `PACKAGES` from there, and that list also reserves the name (`RESERVED_NAMES`) and
   makes `wcat --help` offer to install it; add a CLI there only when `wcat` should offer it. A messenger also joins
   cli-core's `parity.json`. A CLI outside WireCatLabs joins none of these: it keeps its parity groups in its own
   repository and runs `cli-dev audit --groups <file>`. See [Testing](testing.md).

`cli-dev repo-check --cli <name>` checks steps 1, 3 and 4 on every pull request of a CLI made from cli-template
(`ci.yml:repo-setup`): the ruleset's four rules on `main` and the required checks of step 1 (`conformance` only where
`release-pr.yml` exists), step 2's `npm` environment limited to `main`, a monthly minute no other repository holds,
and the CLI in a parity group. It reads GitHub with `gh` and the job's `GITHUB_TOKEN`; without a login or a network,
for a repository with no `npm` environment yet, or for a private repository on GitHub's free plan, which has no
rulesets or environments, it says so and skips that part, and fails on the rest.

The listings beyond npm (ClawHub, the MCP Registry, the Claude plugin, the docs site, Glama) are a checklist in
[Publishing](../PUBLISHING.md#a-new-cli).

## Done when

All of these pass on `main`, before the first release. `cli-dev ready` runs the CLI's own scripts for most of them in
order and prints what each one proves: verified (a script passed, a test runs the category's cli-core contract, the
live-check record is of this code), partially, not verified, or unsupported (a check that cannot apply: the live
check in cli-template itself). A contract call counts only when vitest's report shows its test file ran with no test
skipped, and every contract of the category must run. `contractCases` may skip a case for an optional method the
adapter lacks. A CLI whose records are of more than one kind names them
all on a `- **Kinds:** tracker, documents` line in `docs/dev/DESIGN.md` (cli-core's kind words, or `code`); every
contract of each kind must run too, and `code`'s only once the installed cli-core exports it. A CLI that cannot
run a contract lists it in `lint/contract-exceptions.json` as `[{ "contract": "crmSyncContract", "reason": "…" }]`;
the row then shows partially with the reason, and the exception does not hold back the exit code. An exception without a reason, for
another category's contract, for a contract that runs, or for every contract is not verified. A missing script is
not verified. `--json` gives the same rows and the one next
step to an agent. It never runs the live check: that is the owner's run against their account.

- `pnpm standards:check`
- `pnpm typecheck`, `pnpm lint` and `pnpm test` with coverage
- `cli-dev lint` against the built CLI. It also makes the CLI fail once in an empty home and checks that
  `runs list` shows the failed run
- `cli-dev audit --for <cli> --lint <cli>=lint` with no new finding, run with the command trees of the CLIs in
  the same parity groups (`pnpm audit:commands`). `--lint` judges the CLI's lint rules by its own `lint/` folder.
  What it shares with the other CLIs has no baseline: `audit/baseline` does not accept a shared-contract finding
  (cli-base 0.51.0). Fix each one, or, where the CLI must differ for good, the pull request that adds it to a parity
  group declares the exact difference with its reason in that group's `differences`
- `pnpm contracts:check`
- `cli-dev test-matrix --check`
- `pnpm docs:check`, with `--pages`, and the CLI's `generate:check`
- the changelog guard on a pull request
- `pnpm release:check`
- `wcat-<name> --wcat-describe` answers, from the built bin
- a live check of the real service before each release
  ([WC-TEST-18](testing.md#wc-test-18--check-the-real-service-by-hand-never-in-the-test-suite)), recorded in the
  repository: the version, the date, the script and pass or fail. The owner runs it, or says yes to an agent's run.

Two more tests are a fresh agent's, since no machine check reads how a command runs.

**After every slice** (one planned piece of work, merged), an implementation review. Give the agent this handbook,
the repository, the plan, the public exports of cli-core and cli-base (their `package.json` exports and type
declarations in `node_modules`) and the source of the reference CLIs that `AGENTS.md` names. It answers each item
below with a `file:line`:

1. Each command that reaches the provider does so inside cli-core's run
   ([WC-LIFE-17](lifecycle.md#wc-life-17--send-every-request-to-the-provider-inside-cli-cores-command-run-with-the-runs-events)).
2. Each helper the CLI wrote (a context, a transport, a retry, a pacer, paging, an error mapper) names the cli-core
   or cli-base export that already does it, or says "none found" with the search it ran.
3. Each provider field name, method name and error code has a source: a documentation link or a captured answer
   ([WC-TEST-19](testing.md#wc-test-19--a-fake-refuses-what-the-real-service-refuses-and-every-provider-name-has-a-source)).
4. No hand-written command sits in a group that cli-core owns or will own
   ([WC-ARCH-5](architecture.md#wc-arch-5--build-a-feature-that-another-provider-could-have-as-a-shared-command-behind-a-capability)).
5. Each pattern taken from a reference CLI keeps this handbook; a reference can be wrong.
6. Scripts in `bin/` and examples in the docs use flags and `--json` fields that exist.
7. One pass or fail line for each "review only" rule on the [Permissions](permissions.md),
   [Lifecycle](lifecycle.md) and [Security](security.md) pages.

Its report goes in the slice's pull request, and each finding is fixed there or listed as a follow-up.

**Before the first release**, an audit. Give a fresh agent only this handbook's [index](README.md), the new repository
and the cli-base workflow files its own workflows pin
([WC-CI-8](ci.md#wc-ci-8--call-cli-base-node-ciyml-from-ciyml-pinned-to-a-tag-or-commit)), and ask it to audit the
CLI. Every gap it lists is either a gap in the CLI, to fix before the first release, or a hole in the
handbook, to fix here.

## The template repository itself

cli-template is a WireCat repository, and the rules for CLIs apply to it, with the few exemptions below. It holds two
programs. The skeleton CLI (`clidev`, under `src/`) is the code `new` copies, and it follows every rule for a CLI. The
copy tool (`new` and `upgrade`, under `kit/`) is the package's own `bin`; people run it by hand, once per CLI or per
upgrade, and no script or agent reads its answers.

| Rule | In cli-template | Why |
|---|---|---|
| [WC-LAY-2](layout.md) | The skeleton keeps it in `src/bin/clidev.ts`. The package's `"bin"` names the copy tool, `kit/dist/main.js`. | `new` writes the CLI's own `"bin"` entry into the copy. |
| [WC-OUT-18](output.md#wc-out-18--exit-with-cli-bases-code-for-each-kind-of-failure), [WC-OUT-19](output.md#wc-out-19--report-a-wrong-command-line-as-validation_error-exit-2) | The copy tool is exempt: it exits 1 with a plain sentence. The skeleton follows them. | People run the copy tool by hand; nothing branches on its exit code or parses its errors (owner, ASK-349). |
| [WC-TOOL-4](toolchain.md#wc-tool-4--extend-the-shared-typescript-config-and-do-not-loosen-it), [WC-TEST-11](testing.md#wc-test-11--keep-a-coverage-floor-and-raise-it-never-lower-it) | Both programs follow them: `kit/tsconfig.json` extends the shared base, and `kit/src` has its own coverage floor. | The copy tool writes into a person's new repository, so it gets the same build-time and test checks (owner, ASK-349). |
| [WC-TEST-14](testing.md#wc-test-14--check-the-upgrade-from-the-previous-published-version) | Exempt: `ci.yml` skips `contracts:upgrade`. | The skeleton has no local state of its own: its config file and run records are written by cli-core. A CLI made from the template turns the step on once it has local state and a published version to upgrade from. |
| [WC-DOC-12](docs.md#wc-doc-12--a-runnable-command-in-a-document-has-no-placeholder-in-it) | Exempt only for the placeholder names `clidev`, `clidev-cli`, `@wirecat/clidev-cli` and `WireCatLabs/clidev-cli`, and the upper-case prefix `CLIDEV_` (as in `CLIDEV_PROFILE`). | `new` replaces each of them with the CLI's own name. Any other placeholder is still a gap. |
| [WC-DOC-17](docs.md#wc-doc-17--each-entry-says-what-changed-for-the-caller-why-and-what-to-watch-for) | A changelog entry may name a file path. | The template's readers are CLI authors, who edit those files or take them with `upgrade`; for them a path is what they see. |

Every other rule that applies to all CLIs, or to the WireCat repositories, applies to cli-template as it is written,
with one limit for the copy tool. It follows the rules for code and the repository: Toolchain, Layout, Style,
Testing, Security and Documents. It has no profile, no machine mode, no MCP server, no store and no agent reading its
answers, so the rules for a CLI's commands and runtime do not reach it: Commands, Output, MCP, Accounts, Permissions,
Architecture, Lifecycle, Store, Data model and Time. Those apply to the skeleton.
