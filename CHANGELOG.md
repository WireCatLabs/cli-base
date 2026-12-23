# Changelog

Notable changes to `@wirecat/cli-base` (published as `@wirecat/cli-core` up to 0.20.0), one section per version, newest
first. Versions follow [semantic versioning](https://semver.org/); before `1.0.0` a minor release may change
the API.
Versions before 0.8.0 are in the [git tags](https://github.com/WireCatLabs/cli-base/tags).

Every entry says what changed as a caller sees it, why, and what to watch for — the rules are
[`docs/dev/CONVENTIONS.md`](docs/dev/CONVENTIONS.md#the-changelog).

## 3.9.0 — 23.12.2026

### Added

- **`node-ci.yml` with `platforms: true` also runs the unit suite and the built binary on Linux with the newest Node
  LTS.** `engines` allows every Node from 24 on, and CI tested 24 only. A repository gets it when its pin moves.
- **`cli-dev lint` warns about a shared Biome rule your CLI does not switch on.** Biome runs only the plugins a CLI's own
  `biome.json` names, and seven CLIs never added `no-own-settings`. When you upgrade, add each rule the lint names to
  `plugins`, or leave it off with a reason in `lint/overrides.json` (`shared-rule`). It never fails the run.
- **Three more shared Biome rules in `config/lint/`.** `no-chunk-to-string`: a piece of a stream decoded on its own.
  `no-silent-catch`: a failure dropped with no reason written down. `no-command-write-file`, for `src/commands`: a write
  that replaces a file without asking. None is on until a CLI adds it.
- **`cli-dev lint` fails when no test calls a cli-core contract of the CLI's category.** Only `cli-dev ready` asked, and
  no CI runs it, so a messenger could ship a `serve` that saved nothing. The category is the `- **Category:**` line of
  `docs/dev/DESIGN.md`. When you upgrade, add that line if it is missing, then run each contract the lint names or
  except it with a reason in `lint/contract-exceptions.json`. `--allow-stale` only warns. A CLI that still has
  cli-template's `src/sample`, or whose category is `other: …`, is asked for nothing.
- **A messenger and a tracker have contracts to run.** A messenger: `contractCases`, `syncAfterInstallCases` when it has a
  sync, and `serveEventCases` when it has a `serve` and its cli-core exports them. A tracker: `trackerWriteContract`
  too. `cli-dev ready` counts `contractCases` as run when it skips a case for a method the adapter lacks.
- **`updateFile(path, change)` changes a file that several processes write.** It reads the file, replaces it with what
  `change` returns and lets no other `updateFile` in between, also after a process died holding its lock. A CLI that
  reads its config, changes one key and calls `saveConfigFile` can still lose a change made at the same moment; move
  such a place to `updateFile`.
- **`cli-dev lint --cli` warns about `unregistered-reason`: a `CliError` raised with a reason that the CLI's
  `commands info` does not list.** Such a reason never reaches the caller: the error prints its code's general reason
  instead. The rule reads reasons written as text inside `new CliError(...)`. Add each one it names to the CLI's
  `defineReasons` list.

### Fixed

- **Two processes that save sign-ins to `credentials.json` at the same moment keep both.** Each one read the whole file,
  changed its own account and replaced the file, so the later one put the other's old token back, or dropped a new
  account. It showed on a computer without a keyring, where timers of two profiles refresh together. Nothing to change
  in a CLI.
- **A connection that breaks or stalls in the middle of an answer is `network_error` or `timeout`, not "the command
  failed; this is a bug".** `hostFetch` named only the failures before the headers, and `response.json()`, `text()` and
  `arrayBuffer()` threw Node's raw error after them. For a GET, HEAD or OPTIONS the error is `retryable`; for any other
  request it says `sent: true`, since the service took it, and a caller that writes reports `outcome_unknown`. A caller
  that aborts its own signal still gets its own reason.
- **`retrying` tries a read again after a 5xx that carries `x-ratelimit-reset`.** The header says when the allowance
  renews, so a 502 with most of the allowance left was given up after one attempt. It now counts only on a 429 or with
  `x-ratelimit-remaining: 0`. `Retry-After: 0` waits the usual backoff instead of nothing.
- **`realSleep` takes its listener off the signal when the time is up.** A long process that waits many times on one
  signal kept one listener for each wait.
- **A service outage is `provider.unavailable`, not `credentials.unreachable`.** Since 3.8.0 a `provider_unavailable`
  error without a reason of its own was printed with the reason of a locked keyring, and a schedule that met a 503 waited
  for the owner to unlock the keyring, for up to 12 hours. Each code now names its default reason in one table that the
  compiler checks for completeness.

## 3.8.4 — 15.12.2026

### Fixed

- **A CLI without accounts states no `desktop.setup` in its manifest.** Desktop reads `setup` as an account's setup: it
  lists the tool in its Sign in step, offers a new profile and shows the terminal sign-in status. wcat 3.15.5's own
  `setup` (it downloads the search models) made Desktop show wcat as a tool to sign in. The manifest now takes `setup`
  or `session start` only when the CLI lists accounts (`account list` or `session list`); every CLI that has them
  states the same command as before.

## 3.8.3 — 15.12.2026

### Added

- **`wcat setup` reaches `wcat-wirecat` ahead of any `wcat-setup` program.** `setup` joins the words wcat's launcher
  hands to wcat itself: wcat gains a `setup` command that downloads the search models and installs the agent skill.

## 3.8.2 — 14.12.2026

### Added

- **`compact` is a verb.** It rewrites a file without its free space and with its parts in order, keeping everything
  it holds: cli-core's `store compact`, which gives a store's free pages back and makes cold searches faster.
- **`--no-rerank` is in the flag vocabulary** (role `mode`, switch): keep the order words and meaning found, with no
  reranker model reading the first hits. cli-core's and wcat's `search all` rerank their first messages by default
  and take it to turn that off for one search.

## 3.8.1 — 13.12.2026

### Fixed

- **`docs-check` takes the standard install line under any package scope.** The README install-line check accepted
  only `@wirecat/` packages, so a CLI made outside WireCat (cli-template's own end-to-end check builds
  `@example/demo-cli`) failed on a correct `pnpm add -g <package>   # or: npm install -g <package>` line.

## 3.8.0 — 13.12.2026

### Added

- **`CREDENTIALS_UNREACHABLE` names the reason of a locked or unreachable keyring, `credentials.unreachable`.** Match
  it instead of the string, so a caller follows the reason if it ever moves again.

### Changed — may break callers

- **A locked or unreachable keyring is now `provider_unavailable` with reason `credentials.unreachable`, on a read,
  a write and a removal.** It was `configuration_error` (exit 3) with reason `keyring.unreachable`; now it exits 12
  and its message asks to unlock the keyring. A timed run that met a locked keyring, such as a headless server's
  after a reboot, could read as "not signed in"; the new reason is the one that schedules retry on and that WireCat
  Desktop shows as "unlock the keyring". The error is never an authentication error. Watch for: code that matches
  `keyring.unreachable` must match `CREDENTIALS_UNREACHABLE` instead, and a script that branched on exit 3 for it
  gets exit 12.

## 3.7.1 — 13.12.2026

### Fixed

- **`WIRECAT_CREDENTIAL_STORAGE=keyring` and `--credential-storage keyring` mean the keyring only.** In 3.7.0 the
  variable's `keyring` meant the default, so a locked keyring still sent secrets to the file. Now nothing is read
  from or written to the file in that mode, and a locked or unreachable keyring is a `keyring.unreachable` error that
  asks to unlock it, on a read before a sign-in, a write and a removal too. A computer that must never keep secrets in
  a file an agent can read sets `WIRECAT_CREDENTIAL_STORAGE=keyring`. `file` is the file only; unset keeps the
  keyring with the file behind it; any other value is a `validation_error` naming the variable and the value.
  Watch for: a script that set `WIRECAT_CREDENTIAL_STORAGE=keyring` on a computer with no working keyring now stops
  instead of falling back; unset the variable for the fallback.

## 3.7.0 — 13.12.2026

### Added

- **`WIRECAT_CREDENTIAL_STORAGE=file` keeps every WireCat CLI's sign-ins in the file on this computer**, without
  trying the keyring; `keyring` or unset keeps the default. One name for the whole family, because a computer without
  a keyring (a headless Linux box over SSH, a container) lacks it for every tool. A `storage` the code passes still
  wins over it. `CREDENTIAL_STORAGE_ENV` names the variable, and `credentialStorageOf(raw, given)` parses
  `--credential-storage` and the variable the same way. An unknown value is a `validation_error` naming it.
- **`Credentials#read(account, { signIn: true })`** is the read before a sign-in: a keyring that does not answer
  counts as no previous entry, so the sign-in goes on, its write lands in the 0600 file, and one warning on stderr
  names the file. `storage: "keyring"` still throws.

### Changed — may break callers

- **`Credentials#read` takes an optional second argument, `{ signIn }`.** Existing calls are unaffected. Code that
  replaces or wraps `read` (a test double, a subclass) should accept the options and pass them on, or a sign-in
  through it still throws `keyring.unreachable` on a computer with no keyring.

### Fixed

- **A CLI works on a computer with no keyring after its first sign-in.** Once the credentials file holds a sign-in,
  a read of another account (an optional proxy password, a second profile) that the keyring cannot answer returns
  "absent" with the one warning, instead of `keyring.unreachable`. With no file, the throw stays, so a stale session
  bus on a desktop still says the keyring did not answer rather than "not signed in". Watch for: a computer that keeps
  some sign-ins in the file and some in the keyring, hit by a stale bus, reads the keyring ones as absent; the
  warning names the cause.
- **`keyring.unreachable` and the fallback warning name the fix**: sign in again, or choose the file with
  `--credential-storage file` or `WIRECAT_CREDENTIAL_STORAGE=file`.

## 3.6.1 — 10.12.2026

### Added

- **`--full-check` is a vocabulary flag** (role `action`, a switch): also read the whole store and every search index.
  wcat's `doctor --full-check` uses it for the full store check that `--deep` used to name. `--deep <n>` keeps its
  meaning, a count. The family audit records `doctor --full-check` as a wcat-only difference, as it did for
  `doctor --deep`.

### Fixed

- **`cli-dev audit` no longer accepts `doctor --deep` as a wcat-only option.** wcat hid `doctor --deep` from help and
  from `commands --json`, and `wcat store recover` is now its deep check of the store. The audit of wcat's build
  reported the old difference as stale in the `all`, `mail-shared` and `shared-roots` groups. Until a wcat release
  carries the change, an audit over the published wcat shows `doctor --deep` as a new finding.

## 3.6.0 — 09.12.2026

### Added

- **WC-ACCT-14: every CLI that signs in has `account remove`.** WireCat Desktop removes an account with it, so a CLI
  with `session start` also mounts cli-core's `accountRemoveCommand` under its own `account` group
  ([WC-ACCT-14](docs/standards/accounts.md)).
- **`cli-dev lint` checks it.** The new rule `missing-account-remove` reports a command tree with `session start` and
  no `account remove`.
- **The README checks are exported for a CLI's own docs script.** `readmeProblems(root)`, `voiceProblems` and
  `installBlockProblems` come from `@wirecat/cli-base/release`. tg-cli and drive-cli, which run their own docs check,
  call `readmeProblems(root)` to check what `cli-dev docs-check` checks.

### Changed — may break callers

- **`missing-account-remove` fails `cli-dev lint` and the family audit.** A CLI with `session start` and no
  `account remove` now fails at its next bump. Mount cli-core's `accountRemoveCommand` under an `account` group, as
  cli-template does in `src/commands/account.ts` ([WC-ACCT-14](docs/standards/accounts.md)).
- **`cli-dev docs-check` checks the README's voice and install line.** `README.md` may have no long dash, no
  semicolon and no hype word outside code. In a CLI, the repository with a
  `contracts/wirecat.json` manifest, the first global install must be the standard line in a code block,
  `pnpm add -g @wirecat/<package>   # or: npm install -g @wirecat/<package>`
  ([the docs standard](docs/standards/docs.md)). A CLI whose README breaks either rule fails `pnpm docs:check` after it
  bumps cli-base. Fix the README first, and the failure lists each line to change.

## 3.5.0 — 09.12.2026

### Added

- **`--access <level>` is in the shared flag list.** drive and gcal take `session start --access read|write`: write,
  the default, asks the provider for read and write, and read asks for reading only
  ([WC-PERM-25](docs/standards/permissions.md)). Audits and the generated docs now know the flag and its meaning.
- **A WireCat tool's sign-in method may name its read-only words.** `signIn.methods[].readOnly` holds the words
  Desktop adds when the person turns changes off (`["--access", "read"]`), and `readOnlyMinVersion` the first version
  of the tool that takes them. Desktop's catalog already states both for drive and gcal, and a manifest without them
  shows up as drift. The build refuses `readOnly` whose flag the sign-in command does not take, a slot in it, or
  `readOnlyMinVersion` alone, and both keys come only from `@wirecat` packages. Desktop 0.12.15 and older refuse a
  tool for a method key they do not read, so declare them once Desktop 0.12.16 is what people run.

### Changed — may break callers

- **WC-MCP-8: `mcp add` needs no `--allow-writes`.** WireCat tools read and write by default, with
  switches that turn writes off, so `mcp add <client>` installs the server and says how many of its tools may write
  and how to turn writes off. It still takes `--allow-writes` and ignores it. The flag list now describes
  `--allow-writes` by its remaining use, a generic call that changes the source. cli-core makes the change to the
  command.

## 3.4.1 — 09.12.2026

### Fixed

- **`wcat --version` prints one line.** It printed the version and then the whole list of tools, as bare `wcat`
  does. A version flag answers the version only; the tools and their versions stay in `wcat` and `wcat --json`. A
  tool picks this up when it bundles the `wcat` launcher with this cli-base.

## 3.4.0 — 08.12.2026

### Changed — may break callers

- **`cli-dev lint` fails on an environment prefix without `WC` (WC-CMD-35, owner, 2026-12-08).** `wcat-env-prefix`
  is now an error, not a warning: make `envPrefix` `WC<OLD>` in `src/identity.ts` and run `cli-dev manifest`. Every
  WireCat CLI moves in the same batch (issue #853).

### Fixed

- **WC-CMD-17 and WC-PERM-2 no longer say cli-core refuses `chats rules set|unset` under `readonly`.** cli-core
  [#3863](https://github.com/WireCatLabs/cli-core/pull/3863) lets them run, still behind `mcp.authority`.

### Removed

- **`legacyEnvPrefix` and the copy of old variable names at start.** The owner ruled that the old names stop working
  now, with no period of reading both. `wcatStart` no longer copies `TG_<NAME>` to `WCTG_<NAME>` and prints no notice,
  and `WcatTool` has no `legacyEnvPrefix`. A CLI that set it drops it; its changelog tells users to rename `TG_*` to
  `WCTG_*`. cli-core's `WIRECAT_TOOLS` keeps its own `legacyEnvPrefix`, only to treat both prefixes as the tool's.

## 3.3.3 — 08.12.2026

### Fixed

- **WC-CMD-17, WC-MCP-4 and WC-PERM-2: `readonly` and the MCP `read` tool stop only a change of the source** (owner,
  2026-12-08, replacing the rulings of 2026-10-27 and 2026-11-14 that every local write is a write). A write is a
  write on the service, an authority change, a command that destroys or replaces local data (`destroysLocalData`) or
  a call to another service without the `processesElsewhere` mark. Downloads, exports, transcription, indexes,
  embeddings and local metadata are reads: they run under `readonly` and through `<cli>_read`, as cli-core #3862 does.
  `chats rules set|unset` join them. The read-only lock (`<PREFIX>_READ_ONLY`) is unchanged. The outdated known gap
  in WC-CMD-17 and WC-MCP-4 is gone.

## 3.3.2 — 08.12.2026

### Added

- **WC-PERM-24: two write switches cap every profile**, `writes.all` for every WireCat tool and `writes` per tool,
  turned off from anywhere and on only by the owner at a terminal or in WireCat Desktop.
- **WC-PERM-25: a sign-in asks for write where the API allows, and a refused write names its fix**: one
  `permission_error` with a reason and the whole line with the real profile, which an agent shows the owner and does
  not run.
- **WC-CMD-35: a CLI's environment prefix starts with `WC`** (owner, 2026-12-08), so the official Notion, Slack or
  Telegram tools' variables (`NOTION_TOKEN`, `SLACK_TOKEN`, `TG_*`) never reach a WireCat CLI. `cli-dev lint` warns
  (`wcat-env-prefix`) about a manifest whose prefix has no `WC`, and passes.
- **`legacyEnvPrefix` keeps the old names working while a CLI moves.** Set it in `DESKTOP` beside the new
  `envPrefix` (`WCTG` and `TG`): `wcatStart` copies every `TG_<NAME>` to `WCTG_<NAME>` that is not set yet, before the
  program loads, and writes one line on stderr naming the old variables. A new name that is set wins. Without
  `legacyEnvPrefix` nothing changes.

### Fixed

- **WC-PERM-6 matches cli-core's defaults.** Deleting a message and an automatic reply the owner enabled are `allow`
  (owner, 2026-11-14), and the list names the store, model and meeting keys added since.

## 3.3.1 — 08.12.2026

### Fixed

- **`wcat --version` prints the version of `wcat-wirecat` (@wirecat/wirecat), the program that answers wcat's own
  commands.** It printed the cli-base version of whichever tool the `wcat` launcher started, such as an older
  `wcat-gthb`, so `wcat 3.2.9` showed while @wirecat/wirecat 3.10.44 ran every command. cli-base's version and the
  tool that runs it follow in brackets. Without `wcat-wirecat` installed the line is unchanged.

## 3.3.0 — 07.12.2026

### Added

- **`installStdioEntry`, `removeStdioEntry` and `stdioEntryStatus` take `hermes`, for Hermes Agent.** They run
  `hermes mcp add <name> --command … --env … --args …`, `hermes mcp remove` and
  `hermes config get mcp_servers.<name>`. Hermes asks before it adds or removes and exits 0 either way, so the empty
  answer takes its defaults (every tool on, a server it could not start not saved) and the result is read back from
  its config. Tried with Hermes 0.19.0 in a throwaway `HERMES_HOME`.

### Changed — may break callers

- **`McpClient` (`@wirecat/cli-base/mcp`) has a third member, `hermes`.** A caller that switches over every
  `McpClient` value needs a `hermes` branch. `RunCommand` takes an optional third argument, `{ input, timeoutMs }`;
  a `run` written for the two-argument form still fits.

### Fixed

- **No black console window flashes on Windows when a CLI starts a program.** `wcat <tool>` dispatch, the MCP client
  checks, the skill installers and `upgrade` now start their programs with `windowsHide`. Started from a process
  without a console, as WireCat Desktop starts every tool, each of them opened a console window for a moment. A test
  fails when a new start leaves `windowsHide` out.

## 3.2.12 — 07.12.2026

### Added

- **`--add-assignee` and `--remove-assignee` in the work vocabulary.** cli-core's code writes (`pulls update` in
  gthb, [cli-core#3819](https://github.com/WireCatLabs/cli-core/pull/3819)) take them beside `--add-label` and
  `--remove-label`: a person to assign or unassign, keeping the others. `cli-dev lint` no longer reports them as
  options with no role.

### Fixed

- **WC-CMD-17 and WC-OUT-9: a next step whose sync fills a gap waits for the owner.** A sync that brings in history,
  chats or a query the owner never synced, such as the `sync --query` a search names, is marked
  `safe_to_auto_execute: false`, so an agent asks before it pulls months of mail or messages into the store. A step
  that goes on with a sync the owner already runs stays safe (owner's ruling, 2026-12-07;
  [cli-core#3777](https://github.com/WireCatLabs/cli-core/issues/3777)). Nothing changes for callers of this package.

## 3.2.11 — 06.12.2026

### Fixed

- **A CLI spends less time starting.** `defineQuery` reads every date in a list's query examples when a CLI starts,
  and each date built a new `Intl.DateTimeFormat`, about 0.4 ms apiece. The query dates now keep one formatter per
  time zone, so a date filter in a query is faster too. In gthb the examples took 26 ms of a 714 ms `--help`, 19 ms
  of it building formatters; reusing them saves most of that
  ([cli-core#3734](https://github.com/WireCatLabs/cli-core/issues/3734)).

## 3.2.10 — 06.12.2026

### Added

- **A Desktop sign-in method may ask for the resource owner and say it is a device-code sign-in.** `owner: "--owner"`
  names the flag that takes the user or organization a sign-in reads, as cli-core's token `owner`: Desktop asks for it
  and passes it, required unless the method is a device one, where it is optional. `kind: "device"` says the tool
  shows a one-time code and the page to enter it on (cli-core's device flow), so Desktop can say so before the run;
  such a method reads no stdin. `cli-dev manifest` refuses `owner` when the command does not take `--owner`, or on a
  method with neither `stdin` nor `kind: "device"`. Desktop 0.12.13 and older refuse a tool whose method has `owner`
  or `kind`: declare them only once a Desktop that reads them is out.
  WC-SECR-22 now names the device-code sign-in.

## 3.2.9 — 05.12.2026

### Fixed

- **`audit --family` and the parity groups name linear-cli `lnr`**, its command since 0.10.0. Under the old name the
  family audit installed the released linear-cli next to the one being checked and stopped with "lnr is given twice".

## 3.2.8 — 04.12.2026

### Fixed

- **`cli-dev changelog fold --land` and `restore --land` wait for checks once a minute.** They waited with
  `gh pr checks --watch`, which asks GitHub every 10 s, and asked whether checks had registered every 2 s, spending
  the one API limit every WireCat session shares. They now wait with `~/.claude/bin/wait-checks`, which polls once a
  minute and keeps waiting while no check has registered yet, and ask whether the pull request merges at most every
  30 s. Without that tool on the machine the wait fails and nothing is merged.

### Security

- **cross-spawn 7.1.1** (GHSA-w3gc-668g-rf8f, high: command injection on Windows when the command is not a plain
  program name or path). cli-base pinned 7.1.0, so every CLI's published package failed `npm audit`, and the
  cli-core release gate stopped on it.

## 3.2.7 — 04.12.2026

### Fixed

- **`wcat recordings`, `wcat notifications`, `wcat system-events` and `wcat owner` reach wcat again.** The launcher
  knew wcat's commands from a list that lacked these four, so it looked for a `wcat-recordings` program and failed
  with "no wcat-recordings on PATH". They are on the list now, and a word the list does not know yet goes to
  `wcat-wirecat` whenever no `wcat-<word>` program is installed, so a command wcat adds later is reached before
  cli-base learns its name. With `wcat-wirecat` installed, a mistyped or missing tool name (`wcat tgg`) is now wcat's
  `validation_error` (exit 2) instead of `not_found` with reason `tool.not-installed` (exit 6); WireCat's own tool
  names, such as `tg`, still get `tool.not-installed`.
- **The `wcat` launcher runs wcat's commands with the wcat it started.** It looked `wcat-wirecat` up on PATH again,
  so an older wcat earlier on PATH, such as an npm install beside a pnpm one, answered instead, and
  `wcat models speech show` failed with "unknown command 'speech'". Anyone with two wcat installs is affected; the
  fix arrives with the next wcat release.

## 3.2.6 — 04.12.2026

### Added

- **linkedin-cli (`lnkd`) is in the `shared-roots` parity group**, compared with its neighbours over `commands`,
  `doctor`, `skill`, `mcp` and `upgrade`. It has no message commands yet, so it is in neither `messengers` nor `all`.
  `audit --family` skips it until it is on npm. Its monthly run takes the minute 02:57 UTC in the WC-CI-9 table.

### Fixed

- **The `notifications` meaning no longer says "channels".** That word already means the sites and social accounts
  the owner publishes on. It now says the notices go where the owner's rules send them: this computer, WireCat
  Desktop, e-mail or a bot.
- **The `system-events` meaning says what "few, no content" meant.** A tool records only what someone would act on
  or what explains a later problem, with the tool, profile, codes and counts, never the text of a message or document.
- **The `watch` verb no longer says it keeps events.** It follows new events as they come. Only a messenger's watch
  also stores the new messages, and `system-events watch` stores nothing.
- **wcat did not have the `notifications` and `system-events` commands when 3.2.5 came out.** 3.2.5's examples
  (`wcat notifications list`, `mark-read`, `wcat system-events types`) show the words, which came first. The commands
  arrive with the wcat release that mounts them.

## 3.2.5 — 03.12.2026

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
- **`system-events` and `notifications` are resource words, and `types` is a view.** `system-events` are the typed
  records of what happened in the tools, such as a failed sync or an expired sign-in (`wcat system-events list`).
  The word is not `events`, which are calendar entries. `notifications` are what the tools tell the owner, on the
  channels the owner chose (`wcat notifications list`). `types` lists the types a thing comes in, with what each
  means (`wcat system-events types`), as `categories` does for categories.
- **`mark-read` also marks a notification read** (`wcat notifications mark-read 12`). Nobody else sees that; in a
  chat the other person still does.

### Fixed

- **The daily line for agents says what is wrong.** It reads `agents: the linear-cli skill is not installed; run:
  linear skill install`, or that the copy is older than this version; before, it said only that a guide could be
  installed, and agents went past it.

## 3.2.4 — 03.12.2026

### Added

- **`recordings` and `templates` cover what WireCat makes of calls and its AI prompts.** `recordings` now also means
  what WireCat makes of recorded calls and meetings (`wcat recordings rules`), and `templates` the owner's message
  templates and AI prompts as well as a business's pre-approved messages. No word or flag changed.
- **WC-DATA-6 now lets a name plus an indirect signal merge organizations.** A name alone still never merges. Two
  organizations of the same name merge when they share a person or a phone, and each such merge is recorded with its
  reason and can be undone (the owner's ruling of 2026-12-03; cli-core's `organization-matching.test.ts` enforces
  it). Nothing changes for callers of this package.

### Fixed

- **`cli-dev live check` accepts an earlier version's record when only the version number changed since.** When npm
  already had the version, `bin/release` raised it through a pull request, and a release workflow that then failed
  left a re-run refused with "no live check recorded for 0.33.1", although the code was the code checked for 0.33.0
  (bitrix24-cli, 03.12.2026). Now a version with no line of its own passes on the newest line of a lower version
  whose `v2:` tree equals the shipped files with `"version"` in `package.json` and `VERSION` in `src/version.ts` set
  back to that version. Any other change to `src/`, `package.json` or `pnpm-lock.yaml` (tests left out, as before)
  still needs a new live check. `cli-dev ready` shows that record as the evidence (WC-REL-17).

## 3.2.3 — 02.12.2026

### Added

- **`cli-dev lint` warns when a skill's description never names wcat (`skill-description-wcat`).** A CLI that ships
  `contracts/wirecat.json` now says in the description, not only in SKILL.md, that reads and searches start with
  `wcat search all` and that its own search is the fallback. The agent picks a skill by its description: in a test,
  questions that named Telegram loaded tg's skill and never used wcat. The rule is in the warning phase, like the
  other guidance rules, and has the same exemptions as `skill-wcat-line` (WC-GUIDE-4).

### Fixed

- **Two copies of cli-base in one npm folder no longer break a CLI's shared commands.** When several WireCat tools
  are installed with `npm install` into one folder, npm can load the tool's own cli-base beside the one its cli-core
  uses. A provider shell then failed with "a provider shell needs a protected shared definition", and every wcat
  command answered `internal_error`. The registries of shared commands and of command labels are now shared by every
  copy from this version on. A copy older than this one still keeps them to itself; with it in the folder, the error
  is now a `configuration_error` that names each copy's version and folder and says how to install the tools so they
  share one copy.

## 3.2.2 — 02.12.2026

### Added

- **`--remove-domain <domain>` is a vocabulary flag**, the way to take a domain away beside `--domain`, as
  `wcat owner organizations update --remove-domain` does. The resource word `companies` now says it is the old name
  of `owner organizations`, kept only as a hidden alias.

## 3.2.1 — 02.12.2026

### Fixed

- **`cli-dev audit --family` no longer flags every shared command for `help_bytes` and `help_lines`.** cli-core 3.9.0
  measures each command's help in `commands --json`, and the shared-command check compared those numbers with the
  core contract, which has no such fields, so every CLI on cli-core 3.9.0 failed with "core contract differs without
  an exact override". The check now leaves the help size out, as it does availability.

## 3.2.0 — 02.12.2026

### Added

- **The handbook has a Guidance page (`WC-GUIDE`): how much an agent reads at each level, and the caps.** A skill's
  description is at most 400 characters, SKILL.md 6,144 bytes in a set order with the wcat line, a reference file
  12,288 bytes, the first help screen 2,048 bytes and 30 lines, and one command's help 4,096 bytes and 80 lines.
  The skill rule from the docs standard moved there. The caps are exported once, as `GUIDANCE_CAPS` from
  `@wirecat/cli-base/standards`, so cli-core's renderer can use the same numbers.
- **`cli-dev lint` checks the caps, as warnings for now.** Six new rules, `skill-description-size`, `skill-size`,
  `skill-reference-size`, `skill-wcat-line`, `help-first-screen-size` and `help-command-size`, print a warning and
  never fail the run. `--cli` now also runs `<cli> --help` once. `help-command-size` lays each command's help out from
  `commands --json` instead of running the CLI per command, so text a CLI adds to one command's help by hand is not
  counted. A later release turns the warnings into failures; bring your skill and help under the caps before then.
  `--write-baseline` writes no baseline for a rule in its warning phase.
- **`CommandInfo` carries `help_bytes` and `help_lines`.** Both are optional. cli-core (after #3599) fills them in
  `commands --json` with what a piped `--help` prints.

### Changed — may break callers

- **`apiSkillFiles` keeps every API reference file within the 12,288-byte cap.** A group over the cap is cut into
  parts, `api-<group>-1.md`, `api-<group>-2.md` and on, each a run of its commands in name order, and
  `references/api.md` lists each part with its first and last command. A file over 100 lines opens with a
  `## Contents` list. A new optional `warn` is told of an operation too large for a part of its own, which is written
  alone. Every CLI that runs `apiSkillFiles` must run `pnpm generate` after the bump, or `generate:check` fails; a
  hand-written mention of a split group's old name (`skill show api-basic`) must name the part instead.

### Fixed

- **`help-command-size` uses the help size cli-core measured.** When `commands --json` carries `help_bytes` and
  `help_lines` for a command, the check takes them as they are, so help text a CLI adds by hand counts and tg's
  `stats` reports are no longer flagged. Older CLIs still get the estimate.

## 3.1.9 — 02.12.2026

### Added

- **`companies` is a resource word.** The businesses the owner runs or works for, under `owner`, as in
  `wcat owner companies list|add|update|remove`. A CRM's company records stay `organizations`, the word for every
  kind: companies, teams, families and communities.

## 3.1.8 — 01.12.2026

### Added

- **[WC-LIFE-18](docs/standards/lifecycle.md): a request has its own timeout, and only a read that failed in transit
  is retried.** A 60 s default per request (a CLI may set a longer one with its measurement). Retries for a closed
  connection, a timeout and a provider's "unavailable for now", never for a write. Waits of 1 s, 3 s and 10 s with
  jitter, each retry a request of the budget and none past the deadline. An item of a batch that fails is asked for
  once more at the end and then left for the next run, and the transport's own code is kept as `cause_code`.
- **`owner` is a resource word and `--own <on|off>` a flag.** `owner` is the person the store belongs to, with the
  owner's own companies, apart from the view `me` (the account a profile's token belongs to). `--own` is the owner's
  word that an organization is one of the owner's own companies, or not, as in
  `wcat organizations update organization:12 --own on`; a CRM's word never undoes it.

### Fixed

- **`npx -p @wirecat/cli-base cli-dev …` runs again.** It stopped at start with "Cannot find package 'commander'":
  cli-dev loads commander when it starts, but the package declared commander an optional peer, and npx installs no
  optional peer. commander is now a required peer, so npm (7 or later) installs it beside cli-base. A repository
  that runs cli-dev through npx, as `release-start.yml` allows, needs no change. Every CLI already depends on
  commander and sees no difference. A project that uses only cli-base's library parts and has no commander now gets
  it installed by npm, or a missing-peer warning where peers are not installed automatically.
- **The bundle build refuses a bin that loads an optional peer at start.** `bundlePackage` now follows each bin's
  static imports, through merged chunks too, and fails when one reaches a package that `peerDependenciesMeta` marks
  optional, since `npx -p` would crash the same way. A CLI whose build hits it imports that package late
  (`await import("…")`) or makes it a required peer.
- **`cli-dev adopt` waits for the builds it installs.** npm shows cli-core's `-dev` build 2 to 15 minutes after the
  main one, and an adopt in between failed at `pnpm install`. adopt now asks npm for `x.y.z` and, for cli-core, for
  `x.y.z-dev` first, waits up to 15 minutes for a missing one, and then stops with the build's name, leaving
  `package.json` and `pnpm-workspace.yaml` as they were.
- **The Start release workflow refuses fragments left after its merge.** A pull request with a `changes/` fragment
  that merged just before the release pull request (in a merge queue, or in the seconds after the last check) left its
  fragment behind, so its entries went out under the next version. The workflow now stops before publishing when the
  merged commit still has a fragment; starting it again collects the fragment into the same version. A repository
  gets this when it moves its `release-start.yml` pin to this release.

## 3.1.7 — 01.12.2026

### Security

- **cross-spawn 7.1.0** (GHSA-ghv9-86vm-4v8m, critical: command injection on Windows when spawning batch files).
  cli-base pinned 7.0.6, so every CLI's published package failed `npm audit`.

## 3.1.6 — 01.12.2026

### Added

- **`--clone <dir>` in the flag vocabulary:** the folder of the user's own local clone of a code repository, read
  with git, never written or fetched. For github-cli (`gthb`): `gthb <profile> repos add owner/repo --clone
  ~/code/app`. No existing flag meant this: `--from-dir` and `--subfolder` pick files to match, not a repository's
  clone. The wording waits for the owner's approval (WC-CMD-2).
- **`cli-dev ready` asks for the contracts of every kind a CLI declares:** a `- **Kinds:** tracker, documents` line
  in `docs/dev/DESIGN.md`, beside the one `Category:` line, adds each kind's cli-core contracts to the category's.
  A tracker that also holds documents, as linear-cli does, then runs `trackerSourceContract`,
  `documentCommandsContract` and `documentSourceContract`. The kind words are cli-core's (`messages`, `documents`,
  `events` and the category names). A `code` kind needs `codeSourceContract` and `codeSyncContract` only once the CLI's
  installed cli-core exports them. A kind cli-core has not, or a kind word on the `Category:` line, is not
  verified. A CLI without a `Kinds:` line is checked as before.
- **A code host's nouns are in the vocabulary:** `repos`, `pulls`, `commits`, `releases`, `milestones` and `paths`,
  for github-cli (`gthb`). With the existing `stats` root and the `top`, `responses` and `evidence` views they also
  give `stats pulls|commits|paths top|responses|evidence`, in tg-cli's shape. The noun `releases` (a repository's
  published versions) is apart from the verb `release` (give back what `claim` took), and `paths` (inside a
  repository) from the view `path` (a place on this machine). A command lint that refused these words as unknown
  resources now accepts them.
- **A `tracker` parity group:** `linear` and `gthb`, compared over `issues`, `sync`, `search` and `store`.
  `audit --family` skips `gthb` until it is on npm. A CLI that keeps its own `config/parity-groups.json`, as
  linear-cli does, compares in this group only once its file lists it.
- **`cli-dev changelog level --next <x.y.z> --minor`** prints at least the next minor, and **`bin/release --minor`**
  uses it: a deliberate minor for a large addition, without editing `package.json` by hand.

### Fixed

- **`cli-dev next-version` takes the next free patch, whatever shape the taken version has.** Before, a taken `x.y.0`
  stepped to the next minor and a taken `x.0.0` to the next major, so after one minor every release was a minor
  (wcat 3.5.0 to 3.10.0 in two days, with "Added" and "Fixed" only). Now `3.6.0` taken gives `3.6.1`; the changelog
  still raises a break to the minor, and a major stays the owner's choice
  ([WC-REL-7](docs/standards/releases.md)). `scripts/next-version.mjs` does the same for cli-base's own releases.

## 3.1.5 — 30.11.2026

### Fixed

- **The audit's last differences due in December are reviewed and gone.** Every CLI's `audit --family` warned about
  five of them, and would fail on them from 2026-12-16: `schedule: summary` (hubspot, in the `crm` group), the three
  `config.unreadable` renames and `reason account-remove.unknown-profile=account-rename.unknown-profile`. Measured on
  the 18 published CLIs on 2026-11-30, the audit finds none of them. Every CLI now names the failures
  `config.unreadable` and `account-remove.unknown-profile`. hubspot's `schedule` summaries still end a word earlier,
  but `schedule` is cli-core's command, and the family audit takes a difference on a cli-core path as inherited.
  `PARITY_GROUPS` now declares no reason difference. A CLI stops seeing the warnings once it moves to this release.

## 3.1.4 — 30.11.2026

### Fixed

- **The audit's shared entity and reason differences due on 2026-11-27 are reviewed.** Every CLI's `audit --family`
  warned about eleven of them and would fail on them after 2026-12-11. Measured on the 18 published CLIs on
  2026-11-30, eight show no such difference any more and are gone: `entity contact_context`, `contact_preparation`,
  `linked_person`, `scheduled_job`, `deal`, `lead`, `reason ai.address-refused=model.address-refused` and
  `profile.unknown: code`. Three still hold and now say who differs and whose release closes them, with a review on
  2027-01-29: `entity api_method` (b24), `entity hit` (wcat, amo) and `entity product` (b24, wcat). A CLI sees this
  once it moves to this release.
- **Removing the last sign-in from a credentials file deletes the file.** `Credentials.remove` and a sign-in that
  moves back to the keyring left `credentials.json` behind as `{}`. So `session start --credential-storage file`, then
  `session end`, in a moved run left a file in the run's config folder. That broke the rule that a
  test session leaves nothing behind. A file that still holds another account's sign-in is kept. Every CLI that keeps
  secrets through `Credentials` (cli-core's token, OAuth, bot and AI key stores) gets this when it moves to this
  release.

## 3.1.3 — 30.11.2026

### Fixed

- **`wcat --help` and `wcat help <topic>` show wcat's own help** when `wcat-wirecat` is installed. They printed the
  tool list, so the documented entry and `wcat help options`, where `--compact` is described, never reached wcat's
  commands. Bare `wcat` and `wcat --help --json` still list the tools.

## 3.1.2 — 29.11.2026

### Added

- **`--quick` is a vocabulary flag** (role `mode`): a search for typing as you go, as `search all --quick` in cli-core
  runs it for WireCat Desktop's quick search. It finds words and word starts only: no meaning, no reranker, no typo
  lookups, a 1–2 letter query reads the newest items only, and it writes nothing. `--exact` keeps its meaning, exact
  word forms. The command lint no longer flags `--quick`.

## 3.1.1 — 29.11.2026

### Added

- **`--query` is a vocabulary flag** (role `query`): the search whose finds a sync stores, as in
  `mail <profile> sync --query <query>`, `messages sync --query` and `meetings sync --query`. The command lint no
  longer flags it, so a CLI drops its override or baseline entry for it once it moves to this cli-base.

### Changed — experimental

- **`--meeting` means a meeting by its store id or the service's id.** cli-core 3.4.1 lists meetings the service
  found but the store lacks with no store id, and `meetings sync --meeting <id>` keeps one by the service's id.

### Fixed

- **WC-CMD-6 no longer asks a search for `ingested: false`.** A search shows what the service found with
  `found_in: "server"` only, as cli-core does.

## 3.1.0 — 29.11.2026

### Changed — may break callers

- **Releases raise the patch by default, a break raises the minor, and only the owner picks a major.** `cli-dev
  changelog level`, `bin/release` and `release-start.yml` now read "Added", "Deprecated" and "Changed — experimental"
  as a patch, and "Changed — may break callers" and "Removed" as a minor at any version; no heading needs a major. The
  changelog guard no longer asks a break for the `major` label. Every package pins cli-base and cli-core exactly, so a
  break reaches no caller through a version range, and a minor or a major on every release made the numbers
  meaningless (cli-core 1.0.0 to 3.2.0 in four days). A large addition can still raise the minor by hand in
  `package.json`; a major still needs `bin/release --major`, run by the owner
  ([WC-REL-7](docs/standards/releases.md#wc-rel-7--versions-are-xyz-a-break-raises-the-minor-anything-else-the-patch-and-only-the-owner-picks-a-major)).

## 3.0.0 — 29.11.2026

### Added

- **`devices` is a resource word**: the devices and applications signed in to an account. cli-core renames the
  messengers' `account sessions` to `account devices`, so the lint knows the new group. `sessions` stays known until
  every messenger CLI has moved. The `--others` flag now means "every device but this one", and the permissions
  standard names `account devices end` and the key `account.devices.end`.
- **A CLI's identity can declare its search, its settings page and its store info for Desktop.** `search` names the
  search command, what it finds, the shape of its answer and the fields the person can filter by. Desktop adds the
  paging and the query. `settings` says how `config show` answers and which keys are read-only or have choices, and
  needs `config show` and `config set`. `storeInfo: true` needs `store info`. Each key is written only when the
  identity sets it, so other manifests stay the same.
- **A CLI can say what a sign-out alone removes and keeps.** `accountRemoves` and `accountKeeps` in the identity take
  the words Desktop knows, exported as `ACCOUNT_REMOVES` and `ACCOUNT_KEEPS`. tg, for example, also ends the server
  session and keeps the app keys. Without them the lists stay `signIn` and `settings`, `data`, `listed`.

### Changed — may break callers

- **`desktop.search`, `desktop.settings` and `desktop.storeInfo` in `manifestSchema` and `Manifest` may now hold a
  value instead of always `null`, and `accountRemove.removes` and `keeps` take the wider word lists.** Code typed on
  `Manifest` that expects `null` there no longer typechecks, and a validator on an older cli-base refuses a manifest
  that sets these keys. A CLI that sets none of them writes the same manifest as before.

### Fixed

- **`cli-dev bundle` accepts a local tarball (`file:….tgz`) for cli-base or cli-core.** The exact-pin check from
  2.0.0 refused it, so cli-base's Template job, which installs the cli-base under test as `file:../cli-base.tgz`, failed
  before it built or tested cli-template. A tarball is one fixed build, so the bundle still runs what it was built with.
- **`wcat` names pnpm in its install hints.** The list of tools that are not installed, and the error for a wcat
  command whose program is missing, now say `pnpm add -g @wirecat/…`, WireCat's default package manager.
- **A bundled CLI's `--version` writes the `wcat` launcher.** The loader `cli-dev bundle` writes answered a bare
  `--version` before the tool started, so `wcat-wirecat --version`, the first start that `memo upgrade` and Desktop
  run after an install, left no `wcat` command. When the package declares a `wcat-<name>` program, the loader now
  runs `wcatStart` after printing the version: a few `stat` calls when the launcher is in place, no network and no
  store. About 45 ms more per `--version`. A CLI picks it up when it bundles again with this cli-base.

## 2.1.1 — 28.11.2026

### Security

- `cli-dev lint --cli`, `cli-dev audit --cli` and `audit --complete` now run the built CLI in a new empty home, as
  `audit --family` and the run-log probe already did. Before, they ran it with the developer's real HOME, XDG
  folders and D-Bus, so a lint run in CI scripts could open or move the owner's real data. Every run of a built CLI
  now gets its own HOME, XDG and Windows folders, `<PREFIX>_CONFIG_DIR`, `_STATE_DIR` and `_CACHE_DIR` for its own
  prefix and for WCAT, WIRECAT and MEMO, a temporary `MESSAGING_STORE`, no update check and
  `DBUS_SESSION_BUS_ADDRESS=disabled:`. Only PATH, the temporary folder and `NODE_*` variables come from the caller.
  The folder is removed after the run.

## 2.1.0 — 28.11.2026

### Added

- **A CLI's sign-in can say more of what Desktop needs.** `signIn` in the identity takes `guide` (an https page on
  making the token or app), `pick` (the methods are the person's first choice, such as the mail provider), `links`
  (domains the setup flow may link to), `appSetup` (the words that print what to enter when the person makes the
  service's app) and `checksAccount` (Desktop confirms each profile's account with `session status --check`, written
  as `identity` and `identityCheck`). Words that name no command, a `session status` without `--check` and a link
  that is not https are refused. Each is left out without its field, so other manifests stay the same, byte for byte.
- **A WireCat tool can declare its bot, its background server and its inbox for Desktop.** `bot` (the token kind, the
  page where the person makes the bot, the docs and the settings the bot needs) writes `desktop.bot` over `bot auth
  set`, `bot list --check` and `bot auth remove`. `background: true` writes `desktop.background` over `server status`,
  `install`, `start`, `stop` and `uninstall`. `mailInbox` (its timer) writes `desktop.mailInbox` over `inbox
  --offline` and `inbox --yes`. A CLI without these commands is refused. Watch for: WireCat Desktop 0.9.3 and older
  refuse a whole answer with any of these three keys and fall back to their own catalog, so declare them only for a
  Desktop that reads them.
- **`wcat` hands its own commands to `wcat-wirecat`.** `wcat search …`, `wcat people …`, `wcat mcp …` and the other
  words in `WIRECAT_COMMANDS` run `wcat-wirecat` with every word, before any `wcat-<word>` program is looked up, so a
  program on PATH can never take one over. An account group before such a word (`wcat work search all invoice`)
  goes to `wcat-wirecat` too, when no `wcat-work` is installed. `wcat doctor` and `wcat upgrade` go to `wcat-wirecat` too. Until
  `wcat-wirecat` is installed nothing runs differently: such a word is `not_found` (reason `tool.not-installed`,
  `details.tool: "wirecat"`), and `doctor` and `upgrade` stay reserved. `RESERVED_NAMES` now holds `wirecat` and
  these words, so `cli-dev` warns a third-party CLI that takes one
  ([reference](docs/REFERENCE.md)).
- **The `wcat` launcher starts `wcat-wirecat` when it is in the same bin folder**, and falls back to it first when
  its target is gone. The launcher and shortcut files are now format 3, so a tool on an older cli-base leaves a
  launcher this version wrote alone instead of rewriting it back. `parseShim` reads `format: 3`.
- **`FIRST_PARTY_TOOLS` lists `wirecat` (`@wirecat/wirecat`) and `files` (`@wirecat/files-cli`) and no longer lists
  `memo`.** memo became `wcat`, and its local files commands moved to the files CLI. `wcat --help` names their install
  commands when they are missing, and no longer offers `@wirecat/cli-memo`. `wcat-wirecat` is not shown among the
  installed tools: its commands are `wcat`'s top level, which a new usage line names. A word of `WIRECAT_COMMANDS`
  without `wcat-wirecat` now says `npm install -g @wirecat/wirecat`.
- **The parity groups and the audit baselines name `wcat` in place of `memo`**, and `audit --family` installs
  `@wirecat/wirecat` and audits its `wcat-wirecat` program. A CLI's own `config/parity-groups.json` that names `memo`
  renames it to `wcat`.

### Fixed

- **The last sync of a CLI whose `syncCommand` takes every chat (`--all`) is looked up in the last 200 runs, not 50.**
  Desktop counts a run as the last sync only when it took every chat, and agents' one-chat runs come between the full
  ones, so 50 runs could miss the last full sync. Other CLIs keep 50.

## 2.0.0 — 28.11.2026

### Added

- **`bundlePackage` in `@wirecat/cli-base/dev`** pre-bundles a library's `exports` in one esbuild build, keeps each
  module's `import.meta.url`, merges ordered groups of start entries with rolldown, and writes `./preload`, which loads
  every chunk and entry for a server that outlives an upgrade. cli-core 3.0 builds with it.
- **`@wirecat/cli-base/preload`**, the same for cli-base itself.

### Changed — may break callers

- **`cli-dev bundle` leaves a pre-bundled cli-core outside the CLI's bundle.** When the installed `@wirecat/cli-core`
  ships pre-bundled (cli-core 3.0), cli-core, cli-base and cli-core's peers (commander among them) load from their
  packages, so `dist/bundle` holds only the CLI's code: tg's drops from 16.5 MB to 1.7 MB, and every CLI on one
  cli-core version shares its files. The build now fails when the bundle would hold a copy of one of them, when the CLI
  imports one it does not list in `dependencies`, or when `@wirecat/cli-core` or `@wirecat/cli-base` is a range. With
  today's unbundled cli-core 2.x the bundle is built inside as before: tg's `--help` and `commands --json` stay
  byte-identical. `--private-core` keeps that mode with any cli-core, a pre-bundled one included, and cli-core's
  optional peers (pg, mysql2, ssh2) stay outside in both modes. For a server, and before `upgrade`, the loader also calls a shared package's
  `./preload`. A bin's leading `#!` stays first when the bin is rewritten, and a static import of a native module in a
  bundled package now loads from that package's place instead of failing the build
  ([WC-LAY-10](docs/standards/layout.md#wc-lay-10--ship-the-bin-as-a-bundle-that-cli-dev-bundle-builds)).
- **cli-base ships pre-bundled.** Every `exports` entry and the `cli-dev` bin are one build in `dist/bundle/`, with the
  modules a start loads merged into one chunk, so a CLI's start reads about a dozen cli-base files instead of a few
  hundred. One build means one copy of each module's state: `cli-dev` running from the unbundled files did not see
  the command labels of a CLI it loaded. The unbundled `dist/**/*.js` files stay. rolldown is a new optional peer.

## 1.2.0 — 28.11.2026

### Added

- **`@wirecat/cli-base/dev` exports the parts of `cli-dev bundle` that another package's own build reuses.**
  `commonJsNames`, `ownPlaces` (now taking one options object, which works with no anchored packages),
  `DEFAULT_EXTERNAL`, `DEFAULT_HARMLESS` and `bundle`. cli-core's pre-bundle script imports them instead of
  copying them. The entry is not in `wirecat.stable`: it may change in a minor release.
- **`cli-dev version` checks a CLI's override of `@wirecat/cli-core` (WC-TOOL-21).** cli-core's `X.Y.Z` now ships no
  type files, and its `X.Y.Z-dev` is the same code with them. A CLI pins `X.Y.Z` in `package.json` and overrides it to
  `X.Y.Z-dev` under `overrides:` in `pnpm-workspace.yaml`, which its users never read. `cli-dev version` fails when the
  override names another version, or is missing while the installed cli-core has no types, and prints the line to
  write. It only notes a missing override while the CLI pins a cli-core released before the `-dev` releases.
  `node-ci.yml` runs the same check (`cli-dev version --cli-core-only`) right after install, so the message comes before
  typecheck's TS7016. `cli-dev adopt` now moves the override with the pin
  ([Toolchain](docs/standards/toolchain.md#wc-tool-21--pin-cli-core-xyz-and-override-it-to-xyz-dev-at-the-root)).
- **A CLI can name its fixed MCP port in its manifest.** `ManifestIdentity.mcpPort` writes `desktop.mcpServer.port` in
  `contracts/wirecat.json`, so WireCat Desktop reads the port of a WireCat tool's MCP server from the tool itself
  instead of its own catalog. Without `mcpPort` the key is absent and the manifest of every other CLI stays the same,
  byte for byte. A CLI that sets `mcpPort` without `mcp server start`, `stop`, `status` and `mcp revoke` is refused.
  Only WireCat's own tools set it, each with a port no other tool has
  ([reference](docs/REFERENCE.md)).
- **A CLI can name the sync Desktop runs when it has several `<noun> sync` commands.** `ManifestIdentity.syncCommand`
  takes the command and its flags, `["messages", "sync", "--all"]`, and the manifest's `desktop.sync` then runs it and
  finds its last run. Before, such a CLI stated no sync, so Desktop kept its own words for the messengers. Words that
  name no command are refused ([reference](docs/REFERENCE.md)).
- **A CLI can name Desktop's timer for its sync.** `ManifestIdentity.syncSchedule` writes `desktop.sync.schedule`
  with the interval a new timer starts with, the intervals Desktop offers and the command it runs. It needs cli-core's
  `schedule command`, `list`, `remove` and `run`. Without it the key is absent and the manifest stays the same, byte
  for byte.
- **A WireCat tool's sign-in methods can say where Desktop passes what the person typed.** `signIn.methods` takes
  `address`, `clientFile`, `portal` and `appId` (flags the command must take), `password` (the variable the CLI reads),
  `clientId` (the setting that names the person's own OAuth app) and `oauth` (the words for a browser sign-in), as
  Desktop's own catalog has them. Only `@wirecat` packages may set them, since Desktop refuses them from any other
  tool.

### Fixed

- **`cli-dev bundle` drops the `.d.ts` and `.map` files tsc wrote to `dist/`, in a CLI with no `exports`.** Nothing
  imports such a CLI, and no map is read for the bundle a user runs: esbuild writes no maps, and the tsc maps point at
  `src/`, which a CLI does not publish. tg-cli's package loses 204 files and 2.0 MB unpacked, an estimated 20 MB
  across the CLIs. A package with `exports`, such as drive-cli and zoom-cli, keeps them for whoever imports it. Run
  `pnpm typecheck` before `pnpm build`, as CI does: its `--emitDeclarationOnly` writes the `.d.ts` files again.

## 1.1.0 — 27.11.2026

### Added

- **`node-ci.yml` has a `secrets` input**: false skips its gitleaks scan of the whole history, for a repository whose
  pull request security checks already scan it. It is on by default. Drop `validation / ci / secrets` from the
  ruleset before turning it off, or the required check never reports. WC-CI-3 now lets such a repository keep lint,
  types and secrets in one place ([CI standards](docs/standards/ci.md#wc-ci-3--run-the-fast-standards-job-on-every-pull-request-and-every-push-to-main)).
- **`cli-dev lint` reports a command at a path cli-core reserves when the CLI built it itself.** The paths are
  `session start`, `session status`, `session end`, `session list`, `doctor`, `mcp`, `account remove`, `mirrors` and
  `complete`. The new rule `reserved-shared-command` reads `commands --json` and names each such path that has no
  `origin: "cli-core"`, with the cli-core helper to mount instead. Audits found own sessions, an own `mirrors`, an own
  `doctor` and an own MCP server in several CLIs, and no check saw them, because `assertSharedContracts` looks only at
  commands cli-core marked. For now it is a warning in `cli-dev lint` and in the family audit, so no CI run fails on
  it. It becomes an error in a later release, planned for 2027-01-15, once cli-core marks `tokenSessionCommand`,
  `oauthSessionCommand`, `fileMirrorsCommand` and `accountRemoveCommand`. Until then a CLI that mounts one of those is
  reported too. A deliberate difference goes in `lint/overrides.json` with its reason, owner and `review_after`. An
  entry for this rule in `lint/baseline/` fails the lint, because it has no reason or date. The rule is
  [WC-CMD-34](docs/standards/commands.md#wc-cmd-34--mount-cli-cores-shared-command-at-a-reserved-path-never-one-of-your-own).

### Changed — experimental

- **A GraphQL CLI's agent skill has one API page per entity, not one for queries and one for mutations.**
  `adaptGraphql` now gives each operation two tags. The first is the entity its field name acts on
  (`issueLabelCreate` → `issue-label`, `searchIssues` → `issue`), or `query` / `mutation` for a name with no entity in
  it. The second is `query` or `mutation`, as before. `apiSkillFiles` files a page per first tag, so an agent that
  wants to archive an issue reads `<cli> skill show api-issue` instead of Linear's 4,335-line `api-mutation` page.
  Regenerating rewrites `references/api/`, and `api show` prints both tags. Commands, their names and permission keys
  stay the same. `api list tag:mutation` still works, and `tag:issue` now works too. A CLI that groups its `api`
  commands by tag (`names.groups: "tags"`) would mount them by entity; no GraphQL CLI does today.
- **drive is compared with the other CLIs on the shared roots only, as ydisk is.** It left the `all`, `mail-shared`
  and `gcal-shared` parity groups. Its `notes` and `search` are cli-core's documents commands: a note about one
  imported document is not memo's note of your own, and a search over imported documents is not the messengers'
  archive search. In `all` they differed from memo's and the messengers' in 21 paths, more than the group's budget
  of 10 differences. `commands`, `doctor`, `skill`, `mcp` and `upgrade` are still compared in `shared-roots`.

### Fixed

- **A release makes its GitHub release again.** The release workflow pushed only the tag, so GitHub's releases page
  stopped at the last release made by hand. The `tag` job now creates the release from the version's changelog
  section, as the CLIs' release workflows do. 1.x was backfilled by hand.
- **WC-ACCT-12 has no exceptions.** memo was listed as one, but it signs in to no account: it reads the stores of the
  other CLIs, and `memo models keys` keeps a model provider's key. The rule covers only CLIs that sign in, so memo was
  never under it.
- **WC-ACCT-12 has no known gaps left but memo.** drive has `session status` since 0.76.0. tg, max and wa have
  `session status` and `session list`, and `account list` is removed from them with no alias.
  WC-ACCT-1 no longer says that tg, max and wa name their profile list `account list`.

## 1.0.0 — 25.11.2026

### Fixed

- **The family audit lets the CLIs move to cli-core 1.0 one at a time.** cli-core 1.0.0 names an unreadable config
  file `config.unreadable`; a CLI still on 0.x names it `account-rename.config`, and mail-cli before 1.0
  `mail.config-unreadable`. Until every CLI has published on 1.0, the audit saw one failure under two or three names
  and stopped each release. The three combinations are declared differences until 2026-12-09.

## 1.0.0-rc.1 — 25.11.2026

### Added

- **`sprints` is a noun of the vocabulary:** a tracker team's time-boxed runs of work, such as Linear's cycles and
  Jira's sprints. cli-core's tracker copies them and mounts `sprints list`, which the command lint refused as an
  unknown resource.
- **`/codegen/runtime` exports `Binding`, `HttpBinding`, `RpcBinding` and `Confidence`.** A CLI that reads an
  operation's binding or how far it is trusted no longer imports the experimental `/codegen` for the type.

### Changed — experimental

- **The generated manifest and definitions import their types from `@wirecat/cli-base/codegen/runtime`** when
  `coreImport` is not given, not from `/codegen`. Every type they name is there, and `/codegen/runtime` is part of
  the stable API, so a CLI no longer passes `coreImport` by hand. Regenerating changes that one import line.

### Fixed

- **WC-ACCT-12 no longer lists zm as a known gap:** zm 0.81.0 has `session list`, so it has all four session
  commands, as most CLIs that sign in now do. The tg, max and wa gap now names cli-core's `messengerSessionCommands`,
  which gives them the two commands they lack, and the drive gap says that its next release adds `session status`.
- **`bin/release` collects the `changes/` fragments and never renames a published section.** When npm already had
  the version in `package.json` and only fragments had merged, it renamed that version's heading (`## 0.131.0` to
  `## 0.132.0`), moved the published entries under the new number and left the fragments out (#706). Now a published
  section keeps its heading: the new version takes the Unreleased section, or a new section the fragments fill, and
  the release stops when there is neither. The fragments are collected into the version's section, which may raise
  it to the level they need (an Added is a minor), as the CLIs' `bin/release` does. See
  [RELEASING.md](docs/dev/RELEASING.md).
- **The shared Start release workflow agrees with `bin/release` on the `changes/` fragments.** When npm already had
  the version in `package.json` and every entry was in `changes/` fragments, `release-start.yml` failed with
  `CHANGELOG.md has no "## Unreleased" to raise …`. Now the new version gets a new section the fragments fill, and
  the run stops only when there are no fragments and the Unreleased section is missing or empty. A
  published `x.0.0` is followed by its next patch, raised only when the entries need more, so `1.0.0` with a fix
  gives `1.0.1` instead of stopping at a major. Every file is checked before any is written, and `after-raise` runs
  once, with the version that ships. The workflow needs cli-dev from cli-base 0.98.0 or later (#714).
- **On Linux the test sandbox starts in the runtime folder (`$XDG_RUNTIME_DIR`), which is in memory.** Every commit of
  a store waits for `fsync`, and on a disk other jobs keep busy a CRM sync in a test took 14 s instead of 1.5 s, past
  the 15 s test timeout, so a CLI's local release check failed three times in a row. With no runtime folder to write
  to, the sandbox starts in the temporary folder as before.

## 1.0.0-rc.0 — 23.11.2026

### Added

- **Two changelog headings for libraries on their way to 1.0: "Changed — experimental" and "Deprecated".** Both need
  a minor release. "Changed — may break callers" and "Removed" stay for the stable API and, from 1.0.0 on, need a
  major. See [WC-REL-7](docs/standards/releases.md).
- **`bin/release --major`.** A version that raises the major over npm's latest now stops unless this flag is given.
- **`wirecat.stable` in `package.json` lists the stable entry points.** Semver covers them from 1.0.0 on. An entry
  point not in the list is experimental as a whole, and so is a name tagged `@experimental` inside a stable one. The
  list: `.`, `/http`, `/commands`, `/completion`, `/update`, `/codegen/runtime`, `/skill`, `/mcp`, `/query`,
  `/standards`, `/standards/tables` (only the vocabulary), `/wcat/start` and `/wcat/manifest`. The
  [README](README.md#install) says what that means for a caller. Inside them, 105 names are tagged `@experimental`:
  names cli-core does not use and at most one other package imports, and the generated docs text (`commandsPage`,
  `withVersion`, `skillFiles`). Among them: the lint and audit tables, the update check's internals (`mayNotify`,
  `readUpdateState`), the Hermes skill helpers, `parseRetryAfter` and `createOutputBuffer`. An editor shows the tag on
  hover.
- **`/codegen/runtime` also exports what a CLI reads the generated manifest with**: the types `ManifestOperation`,
  `SchemaNode`, `ApiServer`, `SecurityScheme`, `SecurityRequirement`, `OAuthFlow`, `Pagination`, `PageParameter`,
  `GraphqlBinding`, `OperationPermission`, `Effect`, `Selection` and `SignInPlace`, and `identifier`,
  `graphqlDocument`, `parseSelection`, `signInPlace` and `signInRequirements`. They are stable there;
  `/codegen`, which still exports them too, is experimental. Watch for: import them from `/codegen/runtime` in code
  that runs, so a change to the generator cannot reach it.
- **`@wirecat/cli-base/package.json` can be imported or resolved.** `exports` blocked it, and some tools read it.
- **`cli-dev api-report`: the stable API as a committed text file.** A package lists its stable entry points in
  `package.json` (`"wirecat": { "stable": [".", "./http"] }`), and the command writes `api/<entry>.api.txt` from the
  built `.d.ts`, one line per declaration line, without the names whose TSDoc says `@experimental`. `--check` fails
  when the committed report differs from the build. The shared `node-ci.yml` runs the check for every package that
  lists `wirecat.stable` and skips the others. See [WC-REL-7](docs/standards/releases.md).
- **The changelog guard reads the API report.** A pull request that removes or changes a stable line needs an entry
  under "Changed — may break callers" or "Removed", and one that only adds lines needs "Added". From 1.0.0 on, an
  entry under either break heading also needs the `major` label. Watch for: a caller's own `changelog-guard.yml`
  needs `labeled` and `unlabeled` in its `pull_request` types for a new label to re-run the guard.
- **`release-start.yml` collects the `changes/` fragments and takes the level they need**, as `bin/release` does, and
  stops a version that raises the major unless the release starts with the new `major: true` input.

### Changed — may break callers

- **`cli-dev lint` no longer warns about a short `"bin"` name beside a `wcat-<name>` that runs the same file**, the
  pair the template writes (`ydisk` and `wcat-ydisk`). A short name alone, or one that runs another file, still warns.
  Watch for: an override in `lint/overrides.json` for such a pair is now stale, and `cli-dev lint` fails until it is
  removed. asterisk-cli (`pbx`), beeline-cli and gcal-cli carry one; delete that entry when bumping cli-base. See
  [WC-CMD-29](docs/standards/commands.md).
- **The version-level check reads 1.0.0 rules.** From 1.0.0 on, a stable break needs a major, an experimental change
  a minor. A release candidate (`1.0.0-rc.1`) counts as its plain version and is never read as the release below.
- **The optional peers `commander` and `vitest` are now `^15.0.0` and `^5.0.0`** instead of open ranges: `./commands`
  and `./skill` use commander internals that a new major may change.
- **`engines.node` is `^22.16.0 || >=24`**, as in cli-core and every CLI, instead of `>=22`. Node 22.0 to 22.15 and
  Node 23 were never tested. See [WC-TOOL-6](docs/standards/toolchain.md).

### Changed — experimental

- **`/testing` no longer exports `brokenKeyring` and `captureStreams`.** Nothing imported them from there; import
  them from the root, which keeps them stable. `memoryKeyring` stays in both.
- **Two `/codegen` names that clashed with names elsewhere are renamed.** `WriteOptions` (the options of
  `writeArtifacts`) is `CodegenWriteOptions`, since the root's `WriteOptions` is the credential write. `Override`
  is `ModelOverride`, since `/standards/tables` has a lint `Override`. An editor's auto-import picked the wrong one.

### Deprecated

- **`Override` from `/codegen`**, now an alias of `ModelOverride`. cli-template's kit and the scripts of max-cli,
  tg-cli and wordpress-cli use it. It goes in the next major.

### Fixed

- **WC-SECR-26 no longer lists ydisk's docs as a known gap:** they say where the owner revokes the Yandex token
  (Yandex ID's Data access), and the rule's example now shows `session end`'s help saying it.
- **`next-version` keeps a taken major a major**: with 2.0.0 on npm, `2.0.0` gives `3.0.0`, not `2.1.0`.
- **A pre-release is published under npm's `next` tag**, from `bin/release` and from the release workflow. npm refuses
  a pre-release without a tag, and `latest` must stay a release.
- **A release that collects `changes/` fragments or folds Unreleased no longer leaves a blank line between entries.**
  A blank line inside a fragment, or a `###` heading that appears twice in the dated section, used to split the list
  in two (ydisk 0.3.0's Fixed) or leave two blank lines in a row. Each heading now gets one list, with one blank line
  around the heading. A blank line inside an entry, before its indented second paragraph, stays.

### Removed

- **`abortError` and `retryOf` from the root export.** No package imports them; `realSleep` and the error record
  still use them inside.

## 0.132.0 — 23.11.2026

### Added

- **A tracker's write words in the vocabulary.** `--team <team>` sets the tracker team that owns an issue, and
  `--assignee` also takes `<user>`, one tracker user by id, name or e-mail, beside `<person...>`, people by UID.
  `comments` now include an issue's, and `--parent` an issue it sits under. cli-core's `issues create|update` and
  `issues comments create` then pass `cli-dev lint` and the family audit with no baseline in linear-cli
  (cli-core #3237).

### Fixed

- **`--priority <n>` says what it takes.** Its meaning named only the old 0 urgent … 4 low; it is the family's
  priority: low, medium, high, critical or none, a score from 0.0 to 1.0, or those old numbers.

## 0.131.0 — 23.11.2026

### Added

- **`versions` in the vocabulary.** The earlier contents of a file that a write replaced or deleted, kept on this
  computer to be put back. cli-core's shared file mirror commands name them `mirrors versions list|restore`, and the
  command lint no longer needs an override for the word in ydisk, notion-cli or cli-core.

## 0.130.0 — 23.11.2026

### Added

- **`summary` and `people` as views.** cli-core's shared `meetings summary <meeting>` and `meetings people <query>`
  then pass `cli-dev lint` with no override in every CLI that mounts the meetings commands. notion-cli, which adds
  Notion AI meeting notes, was the first to hit the finding with cli-base 0.129.0.

## 0.129.0 — 23.11.2026

### Added

- **A change log's words in the vocabulary.** The view `changes` (what a sync changed in the local copy since a time),
  and the flags `--since <time>` (from this time on, a time or a duration ago) and `--event <events>` (only these kinds
  of event). cli-core's shared `changes` command, which every documents CLI mounts with `documents history`, then
  passes `cli-dev lint` with no override.

### Fixed

- **The standards say what the family audit does: a new cross-CLI difference fails the pull request.** commands.md,
  output.md and accounts.md said `same-flag-meaning`, `required-root` and `same-path-contract` run weekly and do not
  block. `cli-dev audit` has failed a pull request on a new one since it was added (#112, `AUDIT_BLOCKS`), unless the
  CLI's `--differences` file names it with a reason.

## 0.128.0 — 23.11.2026

### Added

- **The manifest names `signIn.setupFrom` when the CLI has cli-core's setup flow.** WireCat Desktop draws a tool's own
  guided sign-in (`setup show`) only when the tool's catalog entry names `signIn.setupFrom`. A tool added from its
  manifest could not name it, so Desktop showed its plain form instead of the flow. `cli-dev manifest` now writes
  `setupFrom: "0.0.0"` when the CLI has `setup show`, `setup apply` and `setup run` and declares `signIn`. Run
  `pnpm generate` after the bump; nothing else changes. See [the reference](docs/REFERENCE.md).
- **A workspace's words in the vocabulary** ([#693](https://github.com/WireCatLabs/cli-base/issues/693)). The nouns
  `databases` (a source's databases, each a set of rows with typed properties) and `rows` (the records of such a
  database). The verb `reply` (answer in a comment thread at the source). The flags `--from-template <template>` (start
  a new page from one of the source's page templates), `--cover <link>` (a page's cover image, by an https link) and
  `--allow-deleting-content` (let an update delete the child pages its new text leaves out). notion-cli no longer needs
  an override for these words. drive-cli's `comments reply` override goes stale at its next bump and comes out then.
  `get` stays an old name for `show`, and a list without a query is still `list-without-query`.

## 0.127.0 — 23.11.2026

### Added

- **A file mirror's words in the vocabulary.** The nouns `mirrors` (saved pairs of a local folder and a folder in the
  source) and `conflicts` (files a mirror's sync could not merge). The flags `--keep <side>` (settle a conflict with
  local, the remote by its own name, or both), `--allow-deletions <count>` and `--allow-replacements <count>` (how far
  this run may go when the mirror's guard stops it) and `--repin` (a replaced folder is the mirror's folder now). cli-core
  mounts `mirrors conflicts list|show|resolve` under ydisk and drive, and the command lint no longer needs an override
  for these words. A replacement count is `--allow-replacements <count>`, not `--replace <n>`: `--replace` stays a
  switch, so a CLI that still names the count `--replace` gets `flag-two-meanings`. A `mirrors conflicts list` without
  a query is still `list-without-query`: WC-CMD-20 has one exception, `session list`.

### Changed — may break callers

- **WC-CMD-33 keeps no alias for an old flat `api` key.** A config that still names `api.contacts-list` after the
  command moved to `api contacts list` is refused, with a message that names the new key, instead of being checked
  beside it. WC-CMD-8 has no exception again. cli-core makes the refusal; a CLI that grouped its `api` lists the moved
  keys in its release notes.

### Fixed

- **`cli-dev audit --family` compares a CLI with hubspot-cli and attio-cli too.** Both are on npm, but the family's
  package list did not name them, so a CRM CLI's audit skipped them. The monthly table in
  [CI](docs/standards/ci.md#wc-ci-9--run-full-validation-and-release-security-on-the-first-day-of-each-month-without-publishing)
  also lists attio-cli's minute, 02:36 UTC, so `new` no longer offers it to another CLI.
- **The monthly table lists slack-cli's minute, 03:19 UTC.** `new` gave slack-cli linear-cli's 03:16, which
  `cli-dev repo-check` refused.

## 0.126.1 — 21.11.2026

### Fixed

- **A CLI on cli-core 0.717.0 or later passes `cli-dev audit --family` again.** cli-core 0.715 and 0.716 named an
  unknown profile twice, `account-remove.unknown-profile` and `account-rename.unknown-profile`, and the CLIs published
  on them still do. The audit blamed every CLI that has the first name, including the one being released, so each
  release needed its own exception. It is now a shared difference, reviewed after 2026-12-10, when the family has
  moved to `profile.unknown`.

## 0.126.0 — 21.11.2026

### Added

- **The shared test setup waits for a machine-wide test slot.** Several agents ran suites on one machine at once, each
  with its own workers, and together they took every core and all the memory until the computer froze. Now a test
  file from `@wirecat/cli-base/testing/setup` starts only when it holds one of 8 slots for the whole machine
  (files in `~/.cache/wirecat-test-slots`) and at least 4 GB of memory is available. It gives the slot back when it
  ends; a run killed before that loses its slot to the next one that looks. After 10 minutes of waiting a file runs
  without a slot, and a wait over 30 seconds prints who holds the slots. CI skips this. Settings:
  `WIRECAT_TEST_SLOTS` (`0` turns it off), `WIRECAT_TEST_MIN_FREE_GB`, `WIRECAT_TEST_MAX_WAIT_S`,
  `WIRECAT_TEST_SLOT_DIR`. A CLI gets it with its next cli-base bump; `maxWorkers` still caps each run.
- **A sign-in method in `--wcat-describe` can name `site: "--site"` and `login: "--login"`.** WireCat Desktop
  (wirecat-desktop #459) signs in a CLI that uses cli-core's application password sign-in in its own window: it asks
  for the site, the user name and the password, passes the first two as those flags and the password on stdin. Until
  now `buildManifest` refused both keys, so a tool added from its describe signed in at a terminal only. Both go
  together, only with `stdin: true`, and only when the method's command takes both flags; any other flag is refused,
  as Desktop refuses it. See [the reference](docs/REFERENCE.md).

## 0.125.3 — 21.11.2026

### Fixed

- **`cli-dev audit --family` installs again when the registry drops the connection.** npm's `--fetch-retries` does
  not cover a download cut off midway (`read ECONNRESET`), and about half the family installs failed that way. A
  network error now tries the install up to three times; any other error, such as a package npm does not have,
  fails at once as before.

## 0.125.2 — 21.11.2026

### Security

- **A generated `api` group never offers a call whose answer may hold a credential deep inside.** The manifest's
  `response.sensitive` was set only when the answer itself was marked, so a credential one field deep (an object's
  `password`) was printed. It now holds when any field of the answer, behind references too, is marked, and cli-core
  leaves those calls out of `api` with "it returns a credential". `adaptOpenApi` marks a string with
  `format: password`, OpenAPI's word for a value to hide, unless it is `writeOnly` and so never in an answer. Regenerate and review the coverage diff: a call whose answer
  holds such a field leaves the `api` group.
- **The WordPress converter marks an application password secret.** WordPress answers a new application password in
  clear and its index marks no field secret, so the `api` group of a WordPress CLI offered
  `users-application-passwords-create`. `wpJsonToOpenApi` now gives every read-only `password`, `secret` or `token`
  field `format: password`. The application password routes' create, list, get, update and introspect leave `api`,
  as their answers share the schema; both deletes stay. A post's or a user's `password`, which the caller sets, is not
  marked. A CLI that left the route out with `exclude` may drop that exclusion.

### Fixed

- **Command names from paths no longer clash on WordPress's whole index.** A GET on a path that ends in a parameter,
  with a GET one parameter deeper, is a list by that parameter: `block-types-list-namespace` beside
  `block-types-get`. A DELETE on a collection beside a DELETE on its item is `…-delete-all`. Both pairs took one name
  and stopped generation, so a CLI mapped one of them in `names.commands`. Mapped the list or the delete-all: nothing
  changes. Mapped the item instead: the other one of the pair takes the new name, and its `api` key with it.

## 0.125.1 — 21.11.2026

### Fixed

- **`packContents` reads npm's JSON from stdout only.** It parsed stdout and stderr together, so a warning npm prints
  after the JSON broke the check with `Unexpected non-whitespace character after JSON`. pnpm 11 passes `npm_config_*`
  variables to scripts, npm warns `Unknown env config "manage-package-manager-versions"`, and notion-cli's
  `pnpm smoke` failed in `bin/release`. A failing `npm pack` still shows both streams. `run` now also returns
  `stdout`.

## 0.125.0 — 19.11.2026

### Added

- **`audit --family` installs wordpress.** `@wirecat/wordpress-cli` is on npm since 0.1.0, so the family audit now
  compares it with the other CLIs of its parity group, `shared-roots`.
- **linear-cli joins `shared-roots`, the family packages and WC-CI-9.** `@wirecat/linear-cli` is on npm since 0.1.0,
  so the family audit compares its root commands with the other CLIs', and its monthly run holds 03:16 UTC. It is the
  first tracker CLI, so its issues commands have no group yet.
- **`meta.model_run`: what a model a command calls on its own did in the run.** `{ provider, model, endpoint, sent,
  done, left, usage?, cost_usd, ms }`: the items sent, those handled, those left for the next run, the tokens the
  provider counted and the cost when a price is known. cli-core's mail `inbox` reports its sorting run in it
  ([WC-OUT-7](docs/standards/output.md#wc-out-7--put-the-facts-about-the-run-in-meta)).
- **`--like <text>` in the vocabulary.** A query flag: a made-up example of the text sought, such as a reply that would
  answer the question, searched by meaning beside the query. cli-core's `search conversations` takes it, so an agent
  searches with the question and a guessed answer in one call.
- **`cli-dev docs-check` refuses a page header YAML cannot read.** It parses each page's `---` header with `yaml`,
  which moves from the development dependencies to the dependencies. An agent that parses a skill's header refuses a
  bad one: wordpress-cli 0.1.0 shipped `description: … site: posts …` unquoted, and cli-docs' sync stopped on it.

### Fixed

- `audit --family` installs amo-cli too, so a CRM CLI is measured against amoCRM's beside Bitrix24's: `@wirecat/amo-cli`
  is on npm since 0.1.0.

## 0.124.0 — 19.11.2026

### Added

- **`cli-dev ready` knows the content category.** A CLI whose `docs/dev/DESIGN.md` names `content` (or `new`'s label,
  "blog or site content (posts, pages, tags)") is asked for cli-core's `contentSourceContract`, `contentSyncContract`
  and `contentWriteContract`. Before, its contracts row said the category was unknown.
- **wordpress-cli joins the `shared-roots` parity group**, and its monthly run holds 03:17 UTC in WC-CI-9's table.

## 0.123.0 — 19.11.2026

### Added

- **The generator puts operations in subgroups of `api`: `names.groups`.** With `"tags"` each operation gets its first
  tag as its `group` in the manifest (a Postman folder is one), with `"first-word"` the first word of its command, for
  a spec whose tags name no resource. `names.groupNames` renames a group or keeps it flat. cli-core then mounts
  `contacts-list` in the group `contacts` as `api contacts list`, with the key `api.contacts.list`. Generation stops
  on a group named `list`, `show` or `help`, a group named like a command, or two operations on one path. Without
  `names.groups` the manifest is as before. `apiCommandPath` gives an operation's words after `api`. WordPress
  routes get their resource as a tag (`posts`), so a wp-json CLI can group too. The rule is
  [WC-CMD-33](docs/standards/commands.md#wc-cmd-33--group-a-generated-api-by-resource-api-group-command).

- **The words of a content CLI (posts on a site or blog).** `posts` and `channels` are resources, `stats` is a view
  as well as the root command (`posts stats <post>`), and `--slug <slug>`, `--tags <ids>` and `--replace-body` have
  their roles. cli-core's content commands use them, and reuse the words the vocabulary had: `--text-file`,
  `--description`, `--at-time`, `--allow-delete`, `tags` and `users`. Before this, `cli-dev lint` refused a CLI made
  from cli-core's content commands.

## 0.122.0 — 19.11.2026

### Added

- **`scheduled` is a resource too, not only a view.** cli-core adds `messages scheduled cancel`, `edit` and `send`
  under the scheduled list, and `cli-dev lint` refused a group named with a view (`unknown-resource`). A CLI that
  names its own `scheduled` group now passes.

## 0.121.0 — 19.11.2026

### Fixed

- **`--site` and `--login` have their role in the option vocabulary.** cli-core's `tokenSessionCommand` adds them to
  `session start` for a service on the owner's own site (WordPress), and `cli-dev lint` refused both as options
  without a role (`option-role`), so a WordPress CLI made from cli-template failed its lint.

## 0.120.0 — 19.11.2026

### Added

- **A Postman collection becomes OpenAPI: `postmanToOpenApi`.** A service that publishes only a Postman collection
  (Braze) is now generated like any other: the converter turns a parsed collection, v2.0 or v2.1, into OpenAPI 3.1 for
  `adaptOpenApi`. Requests become operations named by method and path, folders their tag, `{{x}}`, `:x` and `{x}` path
  parameters, and the collection's auth or the `Authorization` header an existing sign-in kind. A body is an example,
  never a contract. Braze's collection gives 95 operations from 99 requests (four documented twice). See
  [the reference](docs/REFERENCE.md). Watch for: a POST that only reads keeps the write effect its method gives, so
  the CLI corrects it with an override.
- **A WordPress list pages by its header.** The page style takes `start` (the first page's number) and `pagesHeader`
  (a response header with the number of pages), and `items: ""` when the answer itself is the list.
  `wpJsonToOpenApi` returns `overrides` that give every collection read this style, from 1, by `X-WP-TotalPages`;
  pass them to `generate`. Before, a WordPress read had no paging, so `api … --all` refused it. Watch for: an executor
  that reads `pagination` must handle the two new fields; cli-core does from its next release.
- **A permanent delete gets its own key: `permissions.forceFlags`.** WordPress's `force=true` deletes for good, while a
  delete without it moves the item to the trash. `forceFlags: ["force"]` gives such a delete `<group>.delete.force`
  besides `<group>.delete`, applying when the flag is `true`, so a CLI can ask before a permanent delete and still
  allow the trash. See [the generator's options](docs/standards/kit-surface.md).
- **A publish key covers a date change: `valueKeys[].also`.** WordPress publishes a scheduled post whose `date` moves
  into the past, with no `status` in the call. `also: ["date", "date_gmt"]` makes setting either need the key, unless
  the call itself sets `status` to a value outside `values` (`draft`, `pending` or `private`). The manifest carries it
  as the key's `body` fields with `unless`. Watch for: an executor that does not read `unless` asks for the key on a
  draft's date change too, which is safe.
- **A sign-in stays under its site's path: `hostFetch`'s `credentialScope`.** Sites under a path share a host
  (`host/blog`, a WordPress multisite in subfolders), and the origin check let a redirect carry the sign-in to
  `host/other`. With `credentialScope: "https://host/blog/wp-json"`, a signed request outside it is refused before it
  is sent, and a redirect out of it drops `authorization`, `cookie` and `proxy-authorization`. A path with an encoded
  slash (`%2F`, `%5C`) counts as outside, as a server that decodes it before routing could leave the scope.
- **attio-cli joins the `shared-roots` and `crm` parity groups**, beside amo-cli and hubspot-cli: its root commands are
  compared with every CLI's, and its CRM commands with bitrix24-cli's.

### Changed — may break callers

- **`wpJsonToOpenApi` refuses the `batch/v1` namespace.** A batch call carries requests to other routes in its body,
  past the keys those routes need, so a CLI never offers it. A CLI that listed it stops generating.

## 0.119.0 — 18.11.2026

### Added

- **The manifest tells WireCat Desktop how to remove an account.** `desktop.accountRemove` is written from the
  command tree: `signOut` when the CLI has `session end`, `remove` when its `account remove` takes `--keep-data`,
  `--delete-data` and `--dry-run`. The key is left out for a CLI with neither, because a Desktop that does
  not read it refuses the whole manifest. See [the reference](docs/REFERENCE.md). Watch for: WireCat Desktop
  0.7.2 and older refuse a manifest with the key; 0.7.3 reads it.

### Fixed

- **WireCat Desktop shows when a `<noun> sync` last ran.** For `meetings sync`, `desktop.sync.last` was `null`; it is
  now `runs list 'command:"meetings sync" status:success'`, one word as in Desktop's catalog. It is the one word the
  manifest takes that is not plain, and only in `sync.last`. See [the reference](docs/REFERENCE.md). Desktop 0.7.3
  accepts it.
- **A schema's `additionalProperties: true` (or `{}`) stays open.** `adaptOpenApi` dropped it, so `fakeApi` refused
  every field of an object the spec leaves open, such as Attio's records filter and its `$or`, as "no such field".
- **`cli-dev ready` knows the tracker category** that `new` writes (`tracker`, or its label "issue tracker (issues,
  projects, teams)") and asks for cli-core's `trackerSourceContract`. A tracker CLI got "is no category new writes".

## 0.118.0 — 18.11.2026

### Added

- **A WordPress API from the site's own index: `syncWpJson`, `readWpJson` and `wpJsonToOpenApi`.** WordPress has no
  OpenAPI, but `/wp-json/?context=help` lists every route with its arguments and the schema of its answer.
  `syncWpJson` keeps that one answer, without the site's name, address and links, with its provenance;
  `wpJsonToOpenApi` turns the routes of the namespaces a CLI offers into OpenAPI 3.1 for `adaptOpenApi`. WordPress
  6.9.4's `wp/v2` gives 152 operations (`getWpV2Posts`, `postWpV2PostsById`…). A route whose value may hold a slash
  (templates, plugins, fonts) is left out and listed in `omissions`. Watch for: an array argument in the query is
  one comma-separated string, as WordPress splits it and PHP keeps only the last of a repeated name, so it loses
  its `enum`; WordPress's lists
  page by headers, so `pagination: true` finds no paging for them yet.
- **A permission key from a field's value: `permissions.valueKeys`.** `{ key: "publish", field: "status", values:
  ["publish", "future"] }` gives `posts.publish` to a write that sends `status: "publish"`, in the body or the query,
  so a profile that denies publishing also stops the raw `api` group. Where the field defaults to such a value
  (WordPress's templates, template parts and menu items), the key applies on every call, as leaving the field out
  publishes. `OperationPermission.values` carries it in the manifest, and the coverage page's "When" says `` `status` is publish or future ``. Watch for: cli-core checks
  `values` only from the release that reads them; an older cli-core asks for the key on every call of that operation,
  as it does for a key with no flags.

## 0.117.0 — 18.11.2026

### Added

- **The command vocabulary has a tracker's nouns: `issues`, `teams`, `states` and `labels`.** cli-core's tracker
  commands (`issues list`, `teams list`…) name them, so `cli-dev lint` passes a tracker CLI's command tree. `labels`
  are a tracker's own, shared by its users; `tags` stay the labels the owner puts on things.
- **A CLI can say how Desktop signs it in, in Desktop's own window.** `ManifestIdentity.signIn` takes an optional
  `methods` list, each `{ id, label, words, stdin? }`, and `cli-dev manifest` writes it to `desktop.signIn.methods`.
  Until now an own tool could only be signed in at a terminal. `words` start with `{profile}` and name a command the
  CLI has; `stdin: true` says the secret the person types is the command's whole stdin. Nothing else (a password
  variable, a client file, OAuth words) is accepted, because Desktop does not take those from a tool it did not build.
  Watch for: a manifest without `methods` is byte-for-byte as before; one with it needs a Desktop that shows a token
  field for a `stdin` method.
- **ydisk (`@wirecat/yandex-disk-cli`) joins the shared lists.** It is in `PARITY_GROUPS`' `shared-roots` group, beside
  notion, so `cli-dev audit --family` installs its latest release and compares the root commands every CLI shares. Its
  monthly run holds 03:04 UTC in WC-CI-9's table. Watch for: a CLI's `--family` audit now installs one more package.
- **The handbook has a rule for a provider token the owner pastes, WC-SECR-26.** Yandex Disk, for one, gives the
  owner a token to copy instead of a sign-in a CLI can run. The rule says how `session start` reads it (hidden at a
  terminal or from stdin, never an argument), checks it with the service before keeping it, keeps it in the keyring
  through cli-core's `ProfileTokenStore`, and what `session status --check`, `doctor --online` and `session end` do.
  Watch for: a CLI with such a sign-in checks its `session end` and docs against the "Revoked" line.
- **WC-MCP-9 covers the MCP Registry entry.** A `server.json` passes `--profiles` as a required argument with a
  placeholder such as `personal`, never a fixed `all`, and leaves its versions to `release.yml`. Watch for: tg, max,
  wa, zm, gcal, drive, notion, mail, pbx, b24, amo, hubspot and cli-template shipped `--profiles all`; each now passes the
  required argument.

### Changed — may break callers

- **`signInPlace` signs an HTTP `basic` scheme**, as `Authorization: Basic <base64>` of a `<user>:<password>` token,
  and marks the place `basic: true`; it returned `undefined` before. WordPress application passwords are Basic, and a
  CLI's tests need `fakeApi` to take them. Watch for: a caller that told Basic apart by `undefined`, as cli-core's `api`
  group up to 0.695.0 does, must read `place.basic` instead. Until it does, a call that offers Basic and a token may
  be signed with Basic, and a token with no `:` is no longer refused. The caller keeps that check: `value` never throws.
  Digest is still `undefined`.
- **A sample of a union takes the branch with the most required fields, not the first.** Attio's `GET /v2/self`
  answers `{ active: false }` first, so `fakeApi` answered a sign-in check without the workspace's id. Watch for: a
  test that reads a sampled union, in `fakeApi` or the GraphQL fake, now sees the larger branch. A field typed
  `string | { id }` samples as the object; Notion's description samples 92 of its 609 definitions differently, while
  HubSpot's, ydisk's, Drive's and Calendar's sample as before.

### Fixed

- **`fakeApi` refuses a token sent to another host in base64 too**, in a header or a query string, as Basic sends it,
  not only as the raw token.
- **The New CLI page lists every shared list a new WireCat CLI joins, with the file and when.** It left out the family
  audit's package map, `PACKAGES` in `src/dev/family.ts`, so a new CLI's neighbours never installed it for
  `cli-dev audit --family`.
- **The Kit surface page no longer says that nothing checks the permission keys.** cli-core's `serviceApiCommand`
  checks each operation's keys from 0.684.0; the page now says so, and that `--dry-run` shows them once the CLI merges
  `serviceApiPermissions` into its `commandPermissions`. It also no longer says that cli-core cannot read every page:
  `--all` does.
- **WC-CMD-29 says what it requires of a CLI's name: the `wcat-<name>` key.** A short name beside it, as every WireCat
  CLI installs, is fine; the lint's warning about it is not a failure, and an override only silences it.
- **WC-ARCH-5 names a known gap:** drive's and ydisk's live `files` groups are hand-written in each CLI until cli-core
  has a shared files domain.
- **Publishing no longer tells a CLI to pass `--profiles all` in `server.json`.**
- **`names: { fromPath: true }` names a PUT on a collection `-upsert` when a PUT on its item exists too.** Attio's
  `PUT /v2/objects/{object}/records` (create or update by a unique value) and `PUT …/records/{record_id}` both became
  `objects-records-replace`, and generation stopped. Watch for: a CLI that named one of such a pair in
  `names.commands` to avoid the clash now gets `-upsert` for the other.
- **A string with a `pattern` gets a sample the pattern and its length bounds take.** A pattern of groups,
  alternatives or a `.` (Attio's `^https:\/\/.*` and ISO 8601 durations) fell back to `xxxxxx`, which the strict fake
  then refused.
- **The OpenAPI adapter reads `prefixItems`, an `allOf` of unions of plain values, and skips `minProperties` and
  `maxProperties`.** Each stopped generation for Attio's description. A tuple is read as a list of its places, an
  `allOf` of unions with no object in any branch as its first member; one with an object is still refused. A closed
  tuple (`items: false`) is still refused.

## 0.116.0 — 17.11.2026

### Changed — may break callers

- **`names: { fromPath: true }` names a GET of a path ending in `/me` as one item, `-get`, not `-list`.** Notion's
  `GET /v1/users/me` was `users-me-list` and is now `users-me-get`; a CLI that regenerates on this version renames that
  command. Watch for: a path whose last fixed word follows a parameter (`/pages/{id}/markdown`) is still named
  `-list`, since the path alone cannot tell it from a real list (`/blocks/{id}/children`); name it in `commands`.

## 0.115.0 — 17.11.2026

### Added

- **A GraphQL API generates its `api` group too.** `adaptGraphql` reads an introspection result into the model: one
  operation per `Query` and `Mutation` field, with a new `graphql` binding (the field, its variables' GraphQL types and
  a default selection), its arguments as body flags, a Relay connection paged as `cursor`, and `*Delete`/`*Archive`
  mutations as deletes. `syncGraphql` and `readGraphql` keep the snapshot with its hash, `graphqlDocument` builds the
  request, and `graphqlFake` is a strict fake for tests. Watch for: `Binding` has a third member, so code that reads
  `binding.name` once a binding is not `http` must narrow to `rpc`; `bindingLabel` names any binding. See the
  [reference](docs/REFERENCE.md). For the Linear pilot.

### Fixed

- **`generate` with `auth` signs in an operation whose spec says `security: []`**, the same as one with no
  `security`. Before, the empty list stayed, cli-core read it as "no sign-in", and the call went out without the key:
  HubSpot's object specs mark 115 calls so, and each answered 401. An operation keeps its own `security` only when
  it signs in by `auth`'s schemes. A CLI that drops an empty `security` from the generated manifest at runtime can
  stop once it regenerates on this version.

## 0.114.0 — 17.11.2026

### Added

- **hubspot-cli takes the monthly minute 03:11 UTC** in the [CI](docs/standards/ci.md) list, and joins the
  `shared-roots` and `crm` parity groups next to b24 and amo. Like notion and pbx, it is not one of the CLIs
  `audit --family` installs. Its `schedule` summary is a declared difference until cli-core stops cutting summaries
  after the CLI's name, which ends hubspot's a word earlier than b24's.

### Fixed

- **An audit by a CLI's own parity groups keeps cli-base's declared entity schema and error reason differences.**
  `cli-dev audit --groups`, and `--family` reading `config/parity-groups.json`, replaced cli-base's groups along with
  differences such as `entity hit`, so every CLI made from cli-template blocked on a divergence cli-base had already
  accepted. These differences name no CLI list, so they now hold in any audit, outside every group's budget. Past
  their `review_after` they only warn there: only cli-base can renew them, and its own weekly audit fails on them. A
  group that declares the same rule and target keeps its own entry.
- **`cli-dev audit --family` no longer blocks a CLI on an entity schema a published CLI shares with it.** The published
  CLIs then already disagree among themselves, as when some are on an older cli-core, and the release cannot fix it.
  A schema no other CLI prints still blocks, and so does any shared one outside `--family`, where two local builds
  could vouch for each other. The rule cannot tell ahead from behind, and the first CLI to take a new schema still
  needs a declared difference. A CRM CLI made from cli-template on cli-core 0.695.0 was blocked on `entity hit`:
  cli-core 0.688.0 added the `crm_file` kind, and zm 0.80.0 prints it while tg 0.133.0, max 0.118.0, wa 0.45.0,
  cli-memo 0.143.0 and drive 0.71.0 do not yet. cli-base already declared that difference, and the entry above now
  keeps it in a CLI's own audit.

## 0.113.0 — 17.11.2026

### Added

- **A CLI's README has one first row of links: Docs, Install and Usage.**
  [A new rule](docs/standards/docs.md#wc-doc-24--a-clis-readme-links-docs-install-and-usage-in-its-first-row) sets
  the row under the hero line, with labels in the README's language and a community link only where the tool's
  audience uses it. Today each CLI has its own row (Examples, Comparison, Discord or none), so a reader has to look
  for the install page in a different place each time. It is checked in review, so no CLI fails a check. Each CLI
  moves to the row at its next README change.
- **A parity difference can name the one CLI whose value differs.** Beside `absent` and `only`, an entry in a parity
  group may say `differs: "<cli>"`: that CLI's summary or value name is its own by design, and every other CLI
  compared must still agree. memo uses it for its `mcp` and `mcp serve` summaries, which name memo instead of a
  profile (cli-memo 0.143.0). Before this, every CLI's `cli-dev audit` failed on those two summaries.

## 0.112.0 — 17.11.2026

### Added

- **`adaptOpenApi` reads an OpenAPI 3.1 field of several types.** `type: [string, number, "null"]`, as Resend's file
  types its contact properties, becomes a union of one schema per type, nullable when the list holds `null`; each
  member keeps the `enum` values and constraints that fit its type. Such a field stopped generation before. The types,
  the Valibot schemas and `fakeApi` check it as any other union.
- **`adaptOpenApi` reads an upload sent as bytes.** A body with no JSON, multipart or form type whose schema is a binary
  string (or none), as Petstore 3's `application/octet-stream` image upload, keeps its content type and no schema;
  the manifest's `request.contentType` says how it travels. It stopped generation before. cli-core sends it from
  `--body-file`.
- **`signInRequirements` and `signInPlace` say which sign-in a call needs and where the token goes.** The
  requirements are the operation's own `security`, else the document's; a call whose requirements are absent or only
  `{}` needs none. cli-core's `api` group signs by them and `fakeApi` checks by them, so a CLI's test and its real
  calls follow one rule.
- **`fakeApi` checks the document's sign-in and each operation's own scheme.** `security` gives it the manifest's
  default requirements, which an operation's own `security` (`[]` included) replaces; with `auth`, a call the
  document leaves open no longer needs the header. `token` with `securitySchemes` checks each call by its own
  schemes: `Bearer <token>`, an `api_key` header, or a key in the query, and none for an open call. A CLI's test
  then drops the copy of the document's `security` onto each operation. An upload's bytes are taken as sent, under
  the operation's content type.
- **`adaptOpenApi` reads three more shapes found in public specs.** An `allOf` member that holds only a description,
  as Resend writes one beside a reference, now describes the field instead of stopping generation. A schema with only
  `nullable: true`, as GitHub's file has, is a nullable "anything". An integer marked `unix-time` (Stripe) or
  `unixtime` (OpenAI) is a plain integer; any other unknown integer format still stops generation. An `anyOf` or
  `oneOf` whose members only add `required` fields to the object they sit on, as Resend's "give at least one of",
  becomes a union of that whole object, once with each; before, each member was an empty object no body matched.
- **`adaptDiscovery` carries a Discovery document's OAuth.** A document with `auth.oauth2` gives the model an `oauth2`
  scheme with its scopes, and each of its methods `security: [{ oauth2: <its scopes> }]`. Before, the manifest named
  no sign-in, and cli-core sent the token only because a manifest without schemes got a bearer header.

### Fixed

- **`fakeApi` answers a string schema with JSON text.** A sample answer of type string, as Petstore's `loginUser`, was
  sent unquoted, as a file is, so the CLI could not read it. A string an answer in `answers` gives is still sent as it
  is.
- **`sampleOf` gives a value the generated schemas accept for a simple `pattern` and a binary string.** A pattern of
  literals, classes and counts, as Resend's `^#[0-9A-Fa-f]{6}$`, gets a matching string (`#000000`); a binary
  string gets `attach://xxxxxx`, which the Valibot schema asks for. Before, a CLI's generated test sent a sample its
  own check refused.

## 0.111.0 — 17.11.2026

### Added

- **Codegen writes what each operation answers.** `typesGenerator` adds `Responses`, a map from operation id to its
  answer type, so a config-built CLI's paths into an answer are checked in the editor. A new `examplesGenerator` writes
  the spec's own sample answers (each under 8 KB, none from an answer that holds a credential) to their own file, for a
  fake to answer with. A schema named `Responses` now stops generation, since it would collide. After the bump, run
  `pnpm generate`: each generated `types.ts` gains `Responses`, so `--check` calls it stale until then.
- **A spec that names no operation still generates.** Attio's OpenAPI file has no `operationId` at all, so it gave an
  empty catalog. Now each call gets an id from its method and path (`GET /v2/objects/{object}` →
  `getV2ObjectsByObject`). A spec that names some operations still skips the paths without one, as before.
- **README rules that put the reader's gain first.** [The README rule](docs/standards/docs.md#wc-doc-7--readmemd-is-the-full-introduction-to-the-tool)
  now asks for tg-cli's order: what you get and why this tool before the quick start. A
  [new rule](docs/standards/docs.md#wc-doc-23--a-librarys-or-a-kits-readme-opens-with-what-you-build-a-proof-and-who-builds-on-it)
  gives libraries and kits their own order: a hero line, a proof, "Built on it", install, the links, and the
  documents table at the end. Both are checked in review, so no CLI fails a check. A README in max-cli's order
  (quick start first) is now out of step and moves at its next rewrite.
- **The live check before a release is WireCat's own.** [WC-REL-17](docs/standards/releases.md#wc-rel-17--a-release-pull-request-says-what-was-checked-and-the-release-needs-a-recorded-live-check)
  now names its exception for a CLI made outside WireCat with cli-template's `new --preset generic`: its
  `bin/release` needs no recorded live check. WireCat's own CLIs keep the gate.

## 0.110.0 — 17.11.2026

### Added

- **`node-ci.yml` warns about each test over 3 s** ([WC-TEST-20](docs/standards/testing.md#wc-test-20--one-test-time-limit-of-15-s-and-each-test-runs-within-3-s)).
  The test run also writes Vitest's JSON report to `coverage/tests.json`, and a `slow tests` step runs
  `cli-dev slow-tests` on it: the slowest tests and files in the log, and a warning annotation for each test over 3 s.
  It never fails the job. With `test-shards` it runs in the `coverage` job on the merged report, so every shard's
  tests count. A run with no report or no `cli-dev` gets a notice instead. A caller gets it by moving its
  `uses: …/node-ci.yml@<sha>` pin; the 3 s warning needs `@wirecat/cli-base` 0.107.0 or later in its lockfile, and an
  older one prints only the slowest tests. No `vitest.config.ts` changes.
- **The vocabulary has `upload`, `publish`, `unpublish` and `stale`, and the flag `--tab <id>`.** drive-cli and
  notion-cli kept `files upload` as an override and cli-core's shared `memories stale` and `memories extract --tab` in
  a baseline; yandex-disk-cli needs the same words and `files publish` / `files unpublish` for a public link. A new
  documents CLI now passes `cli-dev lint` without either.
  `cli-dev lint` fails on a baseline or override entry the vocabulary now covers: at their next bump, drive-cli drops
  `files upload`, `memories stale` and `memories extract --tab` from `lint/baseline/`, and notion-cli drops
  `memories stale`, `memories extract --tab` and its `files upload` override.
- **`meta.query`: what a search made of its query before it searched.** An optional, typed block of the answer
  envelope's `meta`: `{ chat?: { word, chat_id, title }, respelled?: [{ word, tried }] }`. `chat` says a word of the
  query named one chat and the search ran in it; `respelled` lists each unknown word and the known spellings tried in
  its place. A program or an MCP client reads the decision instead of parsing the note. `meta` stays strict: any other
  key is still refused. See
  [WC-OUT-7](docs/standards/output.md#wc-out-7--put-the-facts-about-the-run-in-meta).

### Changed — may break callers

- **`node-ci.yml` names the test reporters on the command line**: `default`, `github-actions` and `json`, in the
  unsharded test run and in the shard merge. That is Vitest's own default in CI plus the JSON report, but it replaces
  any `reporters` a caller sets in `vitest.config.ts`; none sets one today.

### Fixed

- **`cli-dev slow-tests` with no report names the file and how to write it**, and exits 1, instead of a stack trace.

## 0.109.0 — 16.11.2026

### Added

- **`apiSkillFiles` writes the API part of a CLI's agent skill from the manifest and the command tree**: an index,
  `references/api.md`, and one file per tag, `references/api/api-<group>.md`, which an agent reads with
  `<cli> skill show api-<group>`. Usage, arguments and flags come only from `describeProgram`, matched to each
  operation by `api_operation`; a mismatch either way, two commands for one operation, two tags with one file name, a
  hand-written part that would hide a generated one, or a `SKILL.md` that does not link the index stops the
  generation. Vendor text is cut to one line and escaped. The manifest adds the call, effect, sign-in scopes, permission keys, paging
  and body schema. No examples are made up. `writeArtifacts` takes `owns`, folders that hold only generated files, so a
  file no longer generated is stale under `--check` and removed when writing.
  [Kit surface](docs/standards/kit-surface.md#the-api-part-of-the-agent-skill)

### Changed — may break callers

- **`cli-dev ready` needs every contract of the CLI's category, not one.** A contract the CLI does not run goes in
  `lint/contract-exceptions.json` with its reason (`[{ "contract": "crmSyncContract", "reason": "…" }]`); the row
  then shows partially with the reason, and the exit code does not wait for it. An exception without a reason, for
  another category's contract, for one that runs, listed twice, or for every contract is not verified, as is a file
  that is not a JSON list. A CLI that ran one contract of several and was verified under 0.108.0 now exits 1 until it
  runs or excepts the rest. [New CLI](docs/standards/new-cli.md#done-when)

## 0.108.0 — 16.11.2026

### Added

- **amo-cli takes the monthly minute 02:55 UTC** in the [CI](docs/standards/ci.md) list, and joins the
  `shared-roots` parity group next to b24 (it is skipped by `audit --family` until it is on npm).
- **`mergeOpenApi(sources, { title, version })` joins a service's OpenAPI specs into one** before `adaptOpenApi`, for a
  service that publishes one spec per object (HubSpot: 127). Components that differ only in their text are kept once;
  a real difference keeps both, the later one and what refers to it under the source's prefix, with that source's
  references rewritten. A path several sources share is taken once when it is the same; a difference there, a repeated operation id
  or mixed OpenAPI versions stop the merge. OAuth scopes and servers are joined. The report lists each source with its
  URL and the SHA-256 of its downloaded text, and what was merged or renamed, for the CLI's provenance. On HubSpot's 15 CRM specs it gives 156
  operations (version 3) or 203 (2026-09), with one schema renamed.
- **`generate`'s `pagination: true` writes how each read pages into the manifest**, for an executor that reads every
  page (`--all`): a cursor (HubSpot's `after` → `paging.next.after`, Notion's `start_cursor` → `next_cursor`), an
  offset (Yandex Disk's `offset`, `limit` and `_embedded.items`), a page number, or a link to the next page. An
  override's `pagination` sets it where detection misses, `null` turns it off for one read, and the coverage page lists
  each read that pages. Off by default, so a CLI's generated files do not change until it asks.
- **`fakeApi({ operations, definitions, baseUrl, auth, answers, hosts })` is a strict fake built from the generated
  files**: a `fetch` that refuses an unknown path, method, query parameter or body field, a mistyped value and a
  missing sign-in, answers by the response schema, and throws on a scenario answer that breaks it. `hosts` serves
  the hosts an answer links to and refuses the sign-in header sent there. A CLI writes only its scenarios, not a fake
  of its service (notion-cli's is about 970 lines). `schemaProblems` and `sampleOf` are exported for a CLI's own
  checks.
- **`upgradeToOpenApi3(document, declarations?)` converts Swagger 1.2 and 2.0 to OpenAPI 3** before `adaptOpenApi`,
  so a CLI for Yandex Disk (Swagger 1.2, 25 operations in six files) needs no converter of its own. It uses
  `swagger-converter` and `@scalar/openapi-upgrader`, new optional peer dependencies: a CLI that converts adds them to
  its `devDependencies`. An OpenAPI 3 document comes back as it is.
- **`patchSpec(document, { patches, stubMissingSchemas })` corrects a source before generation**, each change with its
  reason, in place of a CLI's own `scripts/<service>-spec.ts`: a value set at a JSON pointer, or a stub for every
  schema the document references but lacks (HubSpot's `Void`).
- **`adaptOpenApi` keeps the first 2xx answer with JSON**, not only `200`: HubSpot creates with 201 and answers a batch
  with 207, Yandex Disk answers 201 or 202. `application/hal+json` and `application/json; charset=utf-8` count as
  JSON, in answers and in request bodies.
- **`servers`, `securitySchemes` and `security` reach the manifest**, and an operation's own `security` (`[]` for no
  sign-in) the operation, so a CLI stops copying its base URL and OAuth endpoints by hand. `generate`'s new `auth`
  option replaces them where the source has none or a wrong one (Yandex Disk's `Authorization: OAuth <token>`).
- **`generate`'s `readingPosts: true` makes a POST to a `…/search` or `…/query` path a read**, as HubSpot's and
  Notion's are. It is off by default: a wrong guess would turn a write into a read.
- **`generate`'s `names` option names commands** where the operation ids make poor ones (HubSpot's
  `get-/crm/v3/objects/contacts_getPage`): an id → command map, and with `fromPath` names from the path and the method
  (`deals-list`, `deals-create`), with path segments renamed or left out (`{ "0-3": "deals", crm: "" }`).
- **`generate`'s `permissions` option gives the CLI's own keys to raw API calls**: `<group>.delete` for every
  destructive operation and every one that takes a deleting flag (body `in_trash`, query `permanently`, `overwrite`),
  `<group>.share` for the operations that make a public link. Each lands in the manifest as the operation's
  `permissions` and on the coverage page. cli-core does not check them yet; until it does, a CLI adds them to its
  `commandPermissions`, as notion-cli does.
- **`takenMinutes(ciPage?)` from `@wirecat/cli-base/standards` reads WC-CI-9's table of monthly minutes**, from the
  copy of `docs/standards/ci.md` this package ships when given no text, so cli-template's `new` stops keeping its own
  parser. [New CLI](docs/standards/new-cli.md) steps 3 and 4 now say that `new` sets the minute itself.
- **The [kit surface](docs/standards/kit-surface.md#the-api-generator) page describes the generator**: its inputs,
  the corrections a CLI passes, what the coverage page records, and its limits.
- **`cli-dev ready [--json]` says whether a CLI is ready to release, row by row, with evidence.** It runs the CLI's
  own scripts in order: typecheck and lint, tests with `contracts:check`, the family audit, `docs:check`,
  `generate:check`, `smoke`, `security:no-leak` and `deps:check`. It reads the live-check record
  for the version. Each row is verified, partially, not verified or unsupported, and names its evidence: the script
  that passed or the last lines of its failure, the test files that call the category's cli-core contracts and ran
  with no test skipped in vitest's report (the category comes from `docs/dev/DESIGN.md`), the record's line in `docs/dev/live-checks.txt`. A missing script is not
  verified; nothing is verified on inference. It prints the one next step and exits 1 until every row is verified or
  unsupported. [New CLI](docs/standards/new-cli.md#done-when)

### Changed — may break callers

- **A CLI's generated files change at its next `pnpm generate`**, so `generate:check` fails until it is run. A source
  with `servers` or `securitySchemes` adds those exports to the manifest, and an operation with its own `security`
  gains that field. Overrides that change an effect add an "Effects not taken from the HTTP method" section to the
  coverage page. Operations whose only success answer is a 201, 202 or 207 now have a response schema.
- **A `security` requirement naming a scheme the document does not define stops generation**, as a dangling schema
  reference already does. So does a `$ref` security scheme: write the scheme in place, or replace the sign-in with
  `auth`.
- **`Credentials#read` throws `keyring.unreachable` when the keyring fails and the file has no entry**, instead of
  answering "not signed in". A stale session bus (D-Bus restarted, the shell still holding the old `guid=`) made
  `@napi-rs/keyring` throw while the sign-in sat in the keyring, and every command said `session.missing`. The
  `configuration_error` names the keyring error and the file, and the fix on Linux: log out and back in, or set
  `DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus`. A file entry is still read first, `storage: "file"`
  never reaches the keyring, and `write` and `remove` still fall back to the file. With `storage: "keyring"` a failed
  read is the same `CliError`, not the raw native error. Watch for: a caller that reads before it writes now sees
  the throw on a machine with no keyring at all; cli-core's `credentialStorage` reads `previous` before a sign-in
  and wraps every read failure as `oauth.not-saved`, and its bot token `read` has no catch — let
  `keyring.unreachable` through there, and treat it as "no previous entry" on a sign-in.

### Fixed

- **`hostFetch` marks a failed name lookup or a refused connection `sent: false`** (`EAI_AGAIN`, `ENOTFOUND`,
  `ECONNREFUSED` on the cause), so a caller may send a write again that never left. A reset or a timeout keeps no
  mark: the request may have arrived.

## 0.107.0 — 16.11.2026

### Added

- **`adaptOpenApi` reads the OpenAPI 3.1 unions Notion's API file uses**, which it refused before, so a CLI no longer
  rewrites its spec around them. OpenAPI 3.1 takes these keywords from JSON Schema 2020-12
  ([Schema Object](https://spec.openapis.org/oas/v3.1.0.html#schema-object)):
  - a `{"type": "null"}` member of `oneOf` or `anyOf` makes the union `nullable`; with one member left, the result is
    that member, nullable, under the outer description. `type: [..., "null"]` beside `oneOf` or `anyOf` makes the
    union nullable too, which it silently did not before;
  - `anyOf` is a union, as `oneOf` is: a generated union passes when any member matches, and `oneOf`'s "exactly one" was
    never checked. A schema with both stops generation;
  - an `allOf` with one union member, inline or behind a `$ref`, becomes a union of `allOf`s: A and (B or C) is
    (A and B) or (A and C). A null member of that union is left out, not made nullable: null would also have to pass
    A, which is an object. A reference to a base with a `discriminator` keeps its meaning and is not looked through;
    two union members, or a union that reaches itself this way, stop generation;
  - a field that is only ever `null` (`{"type": "null"}`, `type: ["null"]`) is `unknown`: the model has no null type,
    and accepting more is the same trade as ignoring `not`.

  `exclusiveMinimum`, `exclusiveMaximum` and `maxProperties` are still refused.
- **`cli-dev slow-tests` (`pnpm test:slow`) warns on stderr about each test over 3 s**, and still exits 0. A slow CI
  runner takes up to five times as long, so such a test fails the 15 s limit there while it passes on your machine;
  twice it failed a release. Shrink the test's data; a longer timeout on that one test is not the fix.
- **A new rule in the handbook's [Testing](docs/standards/testing.md) page**: every repository sets
  `testTimeout: 15_000` in `vitest.config.ts`, and a test that builds big data runs within 3 s on a developer
  machine. A CLI on vitest's default 5 s adds the line to its `vitest.config.ts`; the template seeds it only into new
  CLIs.
- **`invitation` is a shared view word**: the text that invites people to a meeting. cli-core's shared
  `meetings invitation` passed the command lint only through a CLI's own baseline (zoom-cli's
  `lint/baseline/unknown-verb.json`); that baseline line can go once a CLI builds on this version.

### Changed — may break callers

- **Generated types write a map as `{ [key: string]: T }`, not `Record<string, T>`.** A type alias may name itself
  inside an index signature, not inside `Record`, so a JSON value type (string, number, boolean, null, arrays and maps
  of itself) compiles. Every `types.ts` with a map changes, so `generate --check` reports it stale until the CLI
  regenerates once after this bump. The types mean the same.

## 0.106.0 — 16.11.2026

### Added

- **`skill install` copies the whole skill folder, not only SKILL.md.** A long skill can keep a short core in SKILL.md
  and the rest in files beside it (`references/tasks.md`), so an agent that opens it carries about 2,000 tokens into
  every turn instead of 12,000. `installSkill`, the Hermes copy and the new `writeSkillFolder(app, skillUrl, folder)`
  write every file of the folder except dotfiles and symbolic links; only SKILL.md is stamped with the version. A file
  an older version shipped and this one does not stays in the installed folder. Hermes's own copy is still taken out
  once Hermes reads `~/.agents/skills`, now with its other files, and still only when the folder holds nothing else.
  memo's `topics/` are installed too from its next bump.
- **`skill show <name>` prints a part of the skill by its file name** (`tg skill show tasks` prints
  `references/tasks.md`), for an agent that read SKILL.md from `skill show` or over MCP and has no folder to follow a
  link into. A skill a library ships under the same name still wins. `skillFiles(skillUrl)` lists the parts.
- **`skillResources(app, skillUrl)` serves each part over MCP** at the address its relative link resolves to from
  `<command>://skill` (`tg://skill/references/tasks.md`), after the `skillResource` it starts with. A server that
  registers them all lets an MCP-only client follow the guide's links; the first one's `instruction` says so.
- **A new rule in the handbook's [Documents](docs/standards/docs.md) page**: a skill's SKILL.md stays at about 8 KB or less, with the
  main user job first and one index line per linked file saying when to read it.

## 0.105.0 — 16.11.2026

### Fixed

- **`same-path-contract` compares a path only among CLIs whose groups share a member.** It joined the members of every
  group that covers the root, so the `crm` group (b24 and amo, covering `search`, `store` and `account`) compared amo
  with tg, max and the "all" members, which share no group with it: amo's `audit:commands` failed on 20 new findings.
  Groups that share a CLI (messengers, all, mail-shared and gcal-shared share tg and max) are still compared together,
  so their findings do not change.

## 0.104.0 — 16.11.2026

### Added

- **A manifest can say how Desktop opens a call or meeting the CLI saved.** `ManifestIdentity.meetingsProvider`,
  cli-core's provider name on what the CLI saves (`"beeline"`), makes `cli-dev manifest` write `desktop.meetings`:
  the provider and `[{profile}] meetings show {id}` and `meetings transcript {id}`, the same shape as Desktop's
  catalog entries for Zoom and Asterisk. Without it a client's call from a tool added as an own tool cannot open. The
  key is left out, not `null`, when the identity names no provider, so every other manifest stays as it is. WireCat
  Desktop 0.6.8 and older refuse a manifest that has it, so release such a CLI after the Desktop that reads it. A
  provider without both commands is refused.

- `PARITY_GROUPS` has a `crm` group: b24 and amo (amo-cli, for amoCRM and Kommo), compared on `deals`, `sync`,
  `search`, `store`, `schedule` and `account`. amo is not on npm yet, so `cli-dev audit --family` skips it until it
  is. `people`, `organizations`, `users`, `api` and `session` join once b24's release is on cli-core's shared people
  and organizations commands.

## 0.103.0 — 15.11.2026

### Added

- **The command vocabulary has the nouns `activities` and `changes`** (collections): a CRM's calls, e-mails,
  meetings, to-dos and comments on its records, and what changed in a copied source over a time: records added, moved,
  closed or reassigned. cli-core's shared CRM commands `activities list` and `changes list` use them; without the
  words, every CLI that mounts them (bitrix24-cli `b24`, amoCRM `amo`, memo) fails `cli-dev lint`.
- **The flag vocabulary has `--email <address>` and `--phone <phone>`** (role `value`, string, each repeated for
  more): an e-mail address and a phone number, in international form starting with `+`, to give a person or an
  organization. CRM CLIs offer them on `people create|update` and `organizations create|update`; without the words,
  such a command fails its `option-role` lint. To watch for: a command that declares either with another placeholder,
  such as `--phone <number>`, fails `flag-two-meanings`; rename it to the vocabulary's.

## 0.102.1 — 15.11.2026

### Fixed

- **`projectFields` keeps each object's `untrusted` list.** `--json id,title` dropped it, so a CLI that projects an
  answer before cli-core's `renderAnswer` (zoom-cli does) printed other people's text unmarked in a scheduled agent's
  run, and a JSON caller lost the list of fields that came from outside. The list is kept whole, also when some of
  the fields it names were not selected.

## 0.102.0 — 14.11.2026

### Added

- **The flag vocabulary has `--conference <service>`** (role `value`, string): the video meeting service that gives a
  calendar event a new meeting link, such as `google-meet`. cli-core's shared `events create|update` take it where the
  calendar writer can make links; without the word, a CLI that mounts them fails its `option-role` lint.

## 0.101.0 — 14.11.2026

### Added

- **`calls` is a collection noun**: phone calls a phone system recorded, stored as meetings with their transcripts,
  as in cli-core's `stats calls show` that pbx and beeline mount. The `unknown-resource` lint no longer refuses
  `stats calls`.
- **The flag vocabulary has `--matching <query>`** (role `target`, string): every stored thing a search with this
  query finds, and the command acts on each. cli-core's meeting `tags add` and `tags remove` take it, so
  `pbx office tags add complaint --matching "refund OR complaint"` marks every call where those words are said.
- **The flag vocabulary has `--tag <name>`** (role `target`, string): a tag by its name or an alias, so only what
  carries it is read. cli-core's shared `search meetings` has taken it for a while, and `option-role` reported it.
  Watch for: zoom-cli's `lint/baseline/option-role.json` line `search meetings --tag` turns stale after adopting this
  version; remove it then.

## 0.100.0 — 14.11.2026

### Added

- `PARITY_GROUPS`' `shared-roots` group takes asterisk-cli (its command is `pbx`), compared like beeline on
  `commands`, `doctor`, `skill`, `mcp` and `upgrade`, and WC-CI-9 reserves 02:48 UTC for its monthly run.
  `cli-dev repo-check` then passes for asterisk-cli without its own `config/parity-groups.json`.
- `PARITY_GROUPS`' `shared-roots` group takes notion-cli (its command is `notion`), compared on `commands`, `doctor`,
  `skill`, `mcp` and `upgrade` until its documents commands ship, and WC-CI-9 reserves 02:20 UTC for its monthly run.
  `cli-dev repo-check` then passes for notion-cli without its own `config/parity-groups.json`.

- **The flag vocabulary has `--setting <name=value>`** (role `value`, string): one of the service's own settings,
  repeated for more. cli-core's shared `meetings create` and `meetings update` take it, so a CLI that mounts them
  passes `option-role` without a baseline line.

### Fixed

- **A query's `time` field takes a time without seconds or without an offset**, as cli-core's `--since-time` does:
  `created_at>"2026-10-01T09:00"` and `created_at>"2026-10-01 09:00"` worked as flags but failed as
  `query.invalid-date`. A time with no offset is read in the zone the query is evaluated in (`dateRange`'s `zone`);
  one that daylight saving skips or repeats there is refused and asks for an offset. Watch for: `validateQuery`
  checks a time without an offset in its `zone` option, UTC when none is given.

## 0.99.0 — 13.11.2026

### Changed — may break callers

- **`same-entity-schema` and `same-error-reason` fail `cli-dev audit --family`.** 0.98.0 printed them as
  warnings. A parity-group difference of these two rules names no CLI list (`entity hit`,
  `reason ai.address-refused=model.address-refused`), because which CLIs share an entity or a reason changes with
  each release; its `review_after`, not a stale check, retires it. The 11 differences measured on 13.11.2026 are
  declared until 27.11.2026 (in `messengers` and `gcal-shared`), so no published CLI fails today; a new one does.
  Watch for: from 27.11.2026 the audit warns about them, and from 11.12.2026 it fails until each is aligned
  (cli-core 0.650.0 aligns the address reason) or its date is moved with a reason.

### Added

- **`cli-dev manifest` adds the hosts the shared packages reach for every CLI.** `network.hosts` now also lists
  `registry.npmjs.org` (the update check, `doctor` online, cli-core's runtime download), `huggingface.co`,
  `*.huggingface.co` and `*.hf.co` (the local models for search, speech and pictures, and the hosts Hugging Face
  redirects its files to), `github.com` and `*.githubusercontent.com` (the ONNX runtime and the speech detector from
  GitHub releases), so Desktop shows them. Exported as `SHARED_HOSTS` from `@wirecat/cli-base/wcat/manifest`. Watch for: every CLI's
  `generate:check` fails after the bump until `pnpm generate` rewrites `contracts/wirecat.json`; a CLI that listed
  one of these hosts itself may drop it.

### Fixed

- **`cli-dev audit --family` passes a CLI on cli-core 0.648.0.** cli-core 0.648.0 marks the commands it mounts
  `origin: "cli-core"` in `commands --json`, while the contract it compares them with keeps the origin they were
  written with, so `shared-command-contract` failed on all of them (88 in b24). The `cli-core` mark now counts as the
  contract's own origin; any other change of origin still fails. With its contracts clean again, a CLI's shared
  commands that the published max, tg and wa still word as an older cli-core did (`doctor reports`) are accepted as
  inherited, as before.
- **`undeclared-host` skips a URL inside a sentence.** Help links in printed text, API descriptions and markdown
  links are never fetched; only a URL that starts a string counts now, and `schemas.openxmlformats.org` joins the
  XML namespace names that are skipped by name. drive's baseline drops 9 of its 11 hosts
  and mail's overrides 6 of 17. Help links and OAuth scopes kept alone in a string still need an override: nothing
  tells them apart from a request's address.
- **`raw-network` accepts `fetch` destructured in an arrow's or a method's parameter** (`({ env, fetch }) =>`,
  `probe({ fetch }) {`), which binds the injected one; `call({ fetch })` is still reported.

## 0.98.0 — 12.11.2026

### Added

- **`cli-dev audit --family`: one command instead of each CLI's `scripts/audit.sh`.** Given the CLI's own built bin
  (`--cli dist/bin/b24.js`), it installs the latest published CLIs of every parity group (mail and gcal included,
  which the six copies left out), runs each in an empty home with the keyring out of reach, and reads every CLI's
  `commands info --json`, so `same-error-reason` and `same-entity-schema` are measured at last. It defaults `--for`,
  `--lint` and `--groups` as the script did. The two newly measured rules print their findings as warnings for now:
  they are strict, so no baseline can hold them, and the script never measured them. See
  [TOOLING.md](docs/TOOLING.md).
- **`cli-dev changelog fragments` and `cli-dev changelog level`.** The `changes/<branch>.md` fragment check and
  collection, and the version-level check (`Added` needs a minor, a break a major), which b24 and cli-core each kept
  as a script of their own, are now shared; `--next <x.y.z>` prints the version a release needs. Also exported from
  `@wirecat/cli-base/release` (`readFragments`, `fragmentProblems`, `collectFragments`, `levelledVersion`,
  `versionLevelProblem`, `CHANGELOG_HEADINGS`).
- **`cli-dev adopt <x.y.z>`: a shared-package bump done the same way in every CLI.** It pins the version
  (`--package`, cli-core by default), runs `pnpm install`, then `generate` and `ci:quick` when the CLI has them, and
  stops at the first failure. It opens no pull request yet.
- **Commands cli-core mounts can say so: `origin: "cli-core"`.** The commands document accepts the new value, and lint
  treats such a command like a handwritten one. Once cli-core marks its commands, `cli-dev lint` fails a word rule's
  baseline entry on the CLI's own command (it belongs in the overrides) and an override on cli-core's (it belongs in
  the baseline), as [WC-TOOL-16](docs/standards/toolchain.md#wc-tool-16--run-the-command-lint-on-the-built-cli-and-let-its-baseline-only-shrink)
  says; `--allow-stale` only warns, as for a stale entry. Nothing changes until then. To watch for: a reader of
  `commands --json` on an older cli-base refuses a document with the new value, so cli-core marks its commands only
  once the CLIs and tools that parse it are on this release.
- **A parity group's difference can expire.** A `differences` entry takes `review_after`, with the lint overrides'
  rule: a warning from 14 days before, a failure 14 days after. An audit without `--for` also warns when the
  baseline holds rows no CLI has any more.
- **`retrying()` in `@wirecat/cli-base/http`: one retry loop for provider CLIs.** It wraps a `FetchLike` (usually
  `hostFetch`'s) and sends a read again after 408, 429, 5xx or a retryable error, a write only after a 429, waiting
  the provider's `Retry-After` or a jittered backoff, within `budget`, and through a shared `pacer` when given.
  b24, zoom, max, mail and beeline each wrote their own loop with different limits; see
  [REFERENCE.md](docs/REFERENCE.md).
- **Vocabulary roles for the words cli-core's shared commands use.** `account remove --keep-data` and `--delete-data`,
  `session start --answer-stdin`, `--client-id` and `--client-file`, `--hide-phone`, and the verb `call` (`api call`)
  now have a meaning in the vocabulary. Eight CLIs carried about 35 baseline and override lines for them. To watch for:
  `cli-dev lint` reports each of those lines as stale; remove them in the change that takes this release.
- **Lint gives an override's `review_after` two weeks either side.** An override warns from 14 days before its date
  and fails only once it is more than 14 days past it. Until now every CI run of a CLI went red on the morning after
  the date, and a date shared by several CLIs (`stats tasks show --chat`, 2026-12-01 in tg, max and wa) broke all of
  them at once.
- **A `low` lint rule is advice and fails nothing.** `command-help-too-long` and `command-example-count` (now `low`)
  print their new violations and stale baseline entries as warnings. Help-text polish no longer holds a merge.
- **A live check records only the files that ship.** `cli-dev live record` writes `v2:` and a hash that leaves out
  `*.test.*`, `src/testing/`, `__snapshots__/` and `__fixtures__/`, so a merge that changes only tests needs no new
  live check against the owner's account. b24's 0.15.0 took five pull requests, three of them new live records after
  test-only merges. A record without `v2:` is still compared with every file, so existing lines keep passing.

### Fixed

- **The command lint's empty home keeps the keyring out of reach.** The run-log probe and the WCAT describe check
  ran the built CLI with an empty `HOME`, which does not hide the keyring: it is reached over D-Bus. They now set
  `DBUS_SESSION_BUS_ADDRESS=disabled:` as well.
- **The audit baseline no longer lists `mcp --allow-send` and `--allow-dangerous`.** No published CLI has them on its
  `mcp` commands any more (checked against tg 0.123.0, max 0.111.0, memo 0.131.87 and drive 0.65.0).
- **Stale standards text.** WC-ACCT-12's known gaps (zm has `session end`; gcal and mail have all four; memo has no
  sign-in of its own), WC-LIFE-15's list (drive, memo, zm and mail keep runs), WC-LIFE-13 and WC-LIFE-16 (memo no
  longer imports mail), WC-LAY-1 (memo has `contracts/`) and WC-TEST-14 (wa has an upgrade contract) now say what the CLIs
  do. WC-OUT-11 and WC-OUT-15 name the audit that measures them.
- **`raw-network` no longer skips a file that hands the global `fetch` on through an object key or an argument.** A
  file with `{ fetch: deps.fetch ?? fetch }` or `makeClient(fetch)` counted as one that binds its own `fetch`, so its
  global `fetch` went unreported (mail-cli and cli-memo had such files). Only a declaration binds it now: a typed or
  defaulted parameter, a destructuring pattern, an arrow's own parameter. To watch for: such files are now reported;
  route them through `hostFetch`, or say why in `lint/overrides.json`.

## 0.97.0 — 11.11.2026

### Added

- **One shape for a list or a search in a TypeScript API, and a lint rule for it.** The handbook's new
  [WC-OUT-25](docs/standards/output.md#wc-out-25--return-a-list-or-a-search-from-a-typescript-api-as-a-listresult)
  says a list or search returns `{ items, hasMore, nextOffset?, nextCursor?, total? }`, the new `ListResult<T>` type
  in `@wirecat/cli-base/standards`; `--json` keeps the envelope of WC-OUT-4. Until now cli-core's services answered
  `{items, hasMore}`, `{items, has_more}`, `{hits, has_more}` or a bare array. `cli-dev lint` gets the rule
  `result-shape`: it reads the `.d.ts` files that `package.json` publishes and names each page that keeps `hits`,
  `has_more`, `limit_reached`, `next_offset` or `nextPage`, and each paged list or search that returns an array or
  takes a page number. To watch for: the rule checks only built types, so run it after `tsc`; with none built, or
  none published, it is skipped with a note. Today's violations go in `lint/baseline/result-shape.json` with
  `--write-baseline`.

## 0.96.0 — 11.11.2026

### Changed — may break callers

- **`--from` takes a person, `--from <person>`, and is in the flag vocabulary as a target**: the one identities leave
  (`people unlink --from`, `contacts unlink --from`) or the one who sent it (`bot search messages --from`). The unlink
  commands now require it, and without an entry they failed `option-role`. To watch for: a command that declares
  `--from` with another placeholder, such as `--from <who>`, now fails `flag-two-meanings`; rename it to `<person>`.
  A baseline entry for `--from` under `option-role` turns stale and fails the lint until it is removed.

- **A test that still has the owner's real home, or reaches the real keyring, now fails even when the shared test
  setup did not load.** Under vitest (`VITEST` in the `env` passed, or in the process when that `env` names no home),
  `resolvePaths` and the skill commands (`~/.claude/skills`, `~/.agents/skills`, Hermes, `HERMES_HOME` included) throw
  while `HOME` or `USERPROFILE` is the account's own, read from the user database and compared through symlinks; and
  `systemKeyring` throws under vitest whenever the shared setup's throwing stand-in is not loaded, whatever `HOME`
  says. A probe run as `vitest run --root <folder outside the repository>` reads no `vitest.config.ts`, so the sandbox
  never loaded, and it wrote test accounts and runs into the owner's real data. Inside the sandbox nothing changes.
  To watch for: a test that builds an `env` with `VITEST` and the owner's real `HOME` now throws, whatever its XDG
  folders or `<PREFIX>_*_DIR` overrides say; an `env` without `VITEST`, such as `{ HOME: userInfo().homedir }` built to
  find the owner's folders on purpose, is left alone.

## 0.95.0 — 09.11.2026

### Fixed

- **`node-ci.yml`: re-running a failed test shard can turn `coverage` green.** `gh run rerun --failed` kept the failed
  attempt's shard report under the same artifact name, and `coverage` merged whichever copy it downloaded last, so a
  flaky test that passed on the re-run still failed coverage on every re-run (cli-core release #2799). The shard and
  argv artifacts now carry the run attempt, and `coverage` takes each shard's latest attempt. A caller picks it up
  by moving its `node-ci.yml` pin.

## 0.94.0 — 09.11.2026

### Added

- **`meta.ranking`: what a hosted model did to the order of a search's hits.** An optional, typed block of the answer
  envelope's `meta`: `{ applied, reason_id?, provider, model, endpoint, sent, cost_usd, usage?, ms }`, so a program
  reads whether memo's `search all --harder` reordered, why not (`harder.timeout`…), with which model and at what cost,
  instead of an English sentence under `missing`. `meta` stays strict: any other key is still refused. See
  [WC-OUT-7](docs/standards/output.md#wc-out-7--put-the-facts-about-the-run-in-meta).
- **The changelog guard accepts a changelog fragment for a breaking title.** A pull request titled `feat!:` or
  `fix(x)!:` passes with a new line under the unreleased heading, as before, or with an added or edited
  `changes/<name>.md` (not `changes/README.md`). cli-core collects such fragments into the version's section at
  release, so open pull requests stop conflicting in `CHANGELOG.md`. A repository gets this when its
  `changelog-guard.yml` pin moves; one without a `changes/` folder sees no difference.
- **`mentions` is also a view noun**: the people and organizations named in one selected thing's text, as in
  `memo sources mentions document:42`. It stays a collection too, as in `tg <profile> mentions list`. The
  `unknown-verb` lint no longer reports `sources mentions`: memo can drop that override and take its override budget
  back from 14 to 13 after adopting this version.
- **`cli-dev lint` warns when the shipped manifest lists no hosts.** A `contracts/wirecat.json` without
  `network.hosts` skips `undeclared-host`, and the lint used to pass with only a note. It now prints the `wcat-hosts`
  warning, which does not fail the run: list the hosts in `hosts` of the WCAT identity, `[]` for none, and run
  `cli-dev manifest`. bitrix24-cli is one such CLI. A CLI with no manifest at all still gets only the note. See
  [WC-CMD-32](docs/standards/commands.md#wc-cmd-32--declare-every-host-the-cli-contacts-and-reach-them-only-through-hostfetch).

### Changed — may break callers

- **`raw-network` also reports the global `fetch` handed on as a value.** `this.#fetch = options.fetch ?? fetch`
  passed, because only a call was matched, so a transport could fall back to the global `fetch` and reach any host. A
  key (`fetch:`), `options.fetch`, `typeof fetch` and the word in a string or comment still pass. Watch for: a CLI
  with that fallback now fails `cli-dev lint` with `<file> fetch`. Those seen are bitrix24-cli,
  whatsapp-cli, mail-cli and cli-template: default to `hostFetch({ hosts: WCAT.hosts ?? [] })` instead, or baseline
  the target.
- **`cli-dev docs-check` fails an empty pending section.** The [changelog rules](docs/standards/docs.md) already said never to keep one, yet a
  `## Unreleased` with no entry before the next `## ` passed; one with only `###` headings counts as empty too. Watch
  for: cli-memo's changelog has one now, and its `bin/release` writes one back when npm already has the version;
  bitrix24-cli's `bin/release` needs the heading in that case. Remove the heading, and date the version without it,
  as cli-core's `bin/release` does. The changelog rules now also describe the
  `changes/<branch>.md` fragments that the changelog guard accepts.

### Fixed

- **`--accept-terms` now reads "no longer needed; kept so older scripts still run".** Since cli-core 0.619.0 the
  default embedding model is EmbeddingGemma, which has no licence terms to accept, so the flag does nothing. The
  text matches cli-core's help and its `STANDARD.md` table, which is checked against it. The flag stays in the
  vocabulary so older scripts that pass it still lint.

## 0.93.0 — 09.11.2026

### Added

- **`--with-muted`**, a mode switch: also read the chats the owner muted. cli-core's `messages sync --all` leaves
  muted chats out by default; this switch reads them for one run.

## 0.92.0 — 08.11.2026

### Added

- **`node-ci.yml` fails a pull request that commits a merge conflict marker, and names the file and line.** A marker
  line left by a stopped merge or rebase still parses in Markdown, so one in a changelog passed CI. A repository gets
  the check when its `node-ci.yml` pin moves; a fixture that keeps markers on purpose goes in the new
  `conflict-marker-ignore` input. A Markdown heading underlined with exactly seven `=` now fails: use more, or `#`.

## 0.91.0 — 08.11.2026

### Changed — may break callers

- **A charge's repeat is `--period <count-unit>`, and `--every` takes only `<duration>` again.** Flag
  `--period` (`value`, a count and a calendar unit such as `1-month`) is how often a charge repeats. `--every` lost
  its second value kind `<count-unit>`: one flag with two kinds of value is what `cli-dev audit`'s `same-flag-meaning`
  exists to catch, and memo's `subscriptions --every` failed it beside drive, gcal, mail, max and tg. A CLI that gives
  `--every` a `<count-unit>` now fails `flag-two-meanings` in `cli-dev lint`: rename it to `--period`. memo is the only
  one.

## 0.90.1 — 08.11.2026

### Fixed

- **`cli-dev audit` takes every kind of value the vocabulary gives a flag as the same meaning.** `same-flag-meaning`
  reported `--every` once memo took both `<count-unit>` and `<duration>` while the other CLIs took `<duration>`, though
  the vocabulary allows both; every CLI in memo's parity group then failed its audit. A kind the vocabulary does not
  list for that flag is still reported.

## 0.90.0 — 08.11.2026

### Changed — may break callers

- **`list-without-query` no longer reports `session list`.** That command lists every profile on the computer, so it
  takes no query by design. A CLI that carries a lint override for `session list` now fails with "stale override":
  delete that override when it moves to this version.

### Fixed

- **The handbook lets the identity in `src/identity.ts` keep its URLs inline.** The rule that a fixed value lives in
  `constants.json` now says the CLI's own docs or homepage URL in its identity is not such a value.

## 0.89.0 — 08.11.2026

### Added

- **The vocabulary has the verb `preview` and the options `--locale <code>` and `--undo`.** They name cli-core's
  `templates` commands: `templates preview` renders what a message would say without sending or saving it,
  `--locale <code>` picks a template's language by its ISO 639-1 code, and `templates edit --undo` puts back the body
  the last change replaced. `--locale` is a human language; `--language <lucene|legacy>` stays the query language.
- **`--channel` may also take a value, `--channel <channel>`: what a message is written for, such as email or
  telegram.** As a switch it is still a channel instead of a group. The meaning of `--file <file>` now covers a file
  read as the new text of a write, such as a template, beside an attachment to send.

### Fixed

- **The handbook lists bitrix24-cli where it already follows a rule.** b24 joins the enforced-by lines of WC-CI-12
  (its main ruleset requires the pull request checks), WC-TOOL-19 and the user-page rule on correction marks, the
  CLIs that set `userPage`, the `ci:quick` list of WC-CI-4, the MCP page (cli-core's shared server, both snapshots)
  and the repository names an "Enforced by" line may use. WC-SECR-17 names b24's phone and e-mail rules.
- **The New CLI page shows the template's own start file.** The bin passes `DESKTOP` from `src/identity.ts` to
  `wcatStart`, and `src/wcat.ts` adds the permission keys as `WCAT`; the page showed an inline object and one `WCAT`.

## 0.88.0 — 08.11.2026

### Added

- **Flag `--region <country>` in the vocabulary** (role `mode`, string): the two-letter country code that phone
  numbers written without `+` are read in, so `8 900 000-00-02` with `--region ru` is `+79000000002`. It is the flag
  for the records envelope's `options.phone_region`, for input that has no envelope, such as a vCard file. memo's
  `records import` and `records check` take it; until this release a CLI using it needs a `lint/overrides.json` entry.

## 0.87.0 — 08.11.2026

### Added

- **`cli-dev release-pr` fails a CLI's first release when it installs no `wcat-<name>` command.** A pull request that
  raises `package.json`'s version from `0.0.0`, the version `cli-template new` writes, needs a `"bin"` key starting
  with `wcat-`; the short name may stay beside it. A CLI that added `wcat-<name>` only in a later release left
  `wcat <name>` unable to find it until then. An override in `lint/overrides.json` does not excuse it: it still covers
  only the `wcat-bin-name` warning about a short name. A CLI already published is not affected.

## 0.86.0 — 08.11.2026

### Added

- **The vocabulary has the noun `groups` and the option `--position`.** `groups` is memo's account groups
  (`memo groups list|add|remove|move`, WC-ACCT-13); `--position <title>` is a person's job title on a relationship,
  stored as `position` and never the role. memo can drop the lint baseline entries it kept for them.
- **The vocabulary has the resource `roles` and the option `--label`.** `roles` is the parts a person plays in a
  relationship (`memo relationships roles list|add|remove`); `--label <label>` is a human-readable label for an id,
  such as a custom relationship role's name. memo can drop its `unknown-resource` and `option-role` baseline entries
  for them.

### Fixed

- **`hostFetch` lets go of a finished request's memory at once.** Its timeout used `AbortSignal.timeout`, whose timer,
  and everything the request's async context held, stayed alive until the deadline (30 s by default) after the answer
  was read. tg-cli's Bot API tests, routed through it, peaked at 3.0 to 3.4 GB instead of 0.8 to 1.1 GB, which is
  how they once ran out of heap on macOS. The timer is now cleared when the request fails or its body has been read
  to the end. The timeout still bounds the whole exchange, body included. The response it hands back is a copy with
  the same status, headers, `url` and `redirected`.
- **`raw-network` no longer reports code that reaches no host.** It reported the word "fetch (" in a doc comment, a
  `node:net` import of `isIP` alone and a `node:http` import of `createServer` alone (a loopback sign-in server).
  cli-core had all three. Comment lines are skipped now, as `undeclared-host` already skipped them, and a named import
  of only `createServer`, `STATUS_CODES` or `METHODS` (`http`, `https`) or `isIP`, `isIPv4` or `isIPv6` (`net`)
  passes. An import that also names `request` or `createConnection` is still reported. It also read `this.#fetch(`, a
  call of a class's own fetch, as the global one (tg-cli's Bot API transport). A CLI that baselined such a finding
  removes the entry, which `cli-dev lint` now reports as stale.
- **`undeclared-host` no longer reports a name with no dot**, such as `host` in `http://host:port`, a placeholder in
  tg-cli's proxy help, or `localhost`. Neither is an internet host a manifest could list.

## 0.85.1 — 08.11.2026

### Fixed

- **The shared workflows retry their tool downloads.** `node-ci.yml`, `release-checks.yml` and `security-pr.yml`
  fetched gitleaks and zizmor from GitHub releases once, with no time limit: a 504 from GitHub failed the check, and a
  stalled download held the job until its timeout. Each download now retries up to five times, gives one attempt 60
  seconds and stops retrying after two minutes. The sha256 checks are unchanged. A caller gets this once its pin moves
  to the release that has it.
- **Pressing Start release again closes the release pull request the last run left open.** A run that stops at a
  failed check or a timeout leaves its `release/<version>-<run>` pull request open, and the next press opened a second
  one for the same version (cli-template #134 and #135). The new run now closes those first, with a comment naming
  itself, and deletes their branches.

## 0.85.0 — 08.11.2026

### Added

- **The manifest says what each command touches and which hosts the CLI talks to.** `contracts/wirecat.json` gives
  each command its one-line `summary` and its `entity`, lists under `entities` the fields each query covers, and
  writes `network: { hosts, user_hosts? }` from the identity's new `hosts` and `userHosts`. WireCat Desktop can then
  tell a person, before they install a CLI it has not reviewed, "reads contacts: name, email, phone" and which hosts
  it reaches. Every key is optional inside `wcat_manifest: 2`; a reader that does not know them ignores them.
- **`hostFetch` in `@wirecat/cli-base/http` reaches only the hosts a CLI declares.** It refuses any other host before
  a byte is sent, checks every redirect hop, drops credentials on a hop to another origin and bounds the exchange
  with a timeout (30 s by default). Pass it the identity's `hosts`.

### Changed — may break callers

- **`cli-dev lint` reads the CLI's own `src` with two new rules, `raw-network` and `undeclared-host`.** The first
  fails network code that goes around `hostFetch` (`node:https`, `axios`, `undici`, `ws`, the global `fetch` and the
  like), the second a URL host the shipped manifest's `network.hosts` does not list (skipped while it lists none).
  A CLI that upgrades fixes them, runs `--write-baseline`, or says why in `lint/overrides.json`. Its
  `contracts/wirecat.json` also goes stale once (the new `summary` and `entity` keys): run `cli-dev manifest`.

### Fixed

- **The handbook says where bitrix24-cli stands today.** WC-PERM-23 lists no exceptions: b24 and beeline both hand
  `configuration` to the program and to `appMcpCommand`. WC-ARCH-5's known gap names only what is still b24's own
  (people, organizations, products, users). b24 joins "the WireCat repositories" in the CI and toolchain pages, the
  `pr.yml` list of WC-CI-5 and the CLIs WC-STORE-1 applies to.

## 0.84.0 — 08.11.2026

### Added

- **A reusable `release-start.yml` workflow starts a release from GitHub, replacing `bin/release` on a laptop.** A CLI
  adds a small `workflow_dispatch` caller; one run restores and folds the changelog, raises a version npm already has
  through one pull request, merges it once GitHub reports it mergeable (required checks only), and starts the
  repository's own `release.yml` with the merged commit. It needs a GitHub App token, because a pull request opened
  with `GITHUB_TOKEN` does not run its checks on its own. Nothing calls it yet; setup and the open points are in
  [`docs/dev/release-workflow.md`](docs/dev/release-workflow.md).
- **Vocabulary for memories that follow their sources, and for sources added by hand** (cli-memo). The verb
  `challenge`: say a record no longer holds, citing what contradicts it; it only proposes. The noun `sources`: what
  the owner adds by hand to read from. Flags `--quote <ref=words...>` (the words of an `--evidence` reference a
  record rests on), `--suggest <text>` (wording offered to the owner, deciding nothing), `--keep-copy` (keep the
  original file as well as its text) and `--max-chars <n>` (a cap in characters; the `--max-*-bytes` budgets count
  bytes, and text read for a person is cut by characters).

## 0.83.1 — 08.11.2026

### Fixed

- **`cli-dev changelog restore` and the other `--land` steps read an output past 1 MiB.** Their git and gh calls had
  Node's default 1 MiB output limit, so `restore` failed once a released `CHANGELOG.md` passed that size, as
  cli-core's did at 0.607.0, and its error printed the changelog instead of the cause. The limit is now 64 MiB, the
  same as `@wirecat/cli-base/release`, and a call that cannot run says why (`ENOBUFS`, `ENOENT`). A release script
  that pins an older cli-base for `changelog restore` should take this version.

## 0.83.0 — 08.11.2026

### Added

- **The flag vocabulary has `--button <text=data>` and `--no-buttons`.** `--button` (value, string, repeatable) is one
  inline button under a bot's message, as its text and the data a press sends back; `--no-buttons` takes the buttons
  off a message being edited. Negations here are `--no-<thing>` (`--no-preview`, `--no-approval`), so this one is not
  `--clear-buttons`; `--clear` stays the generic unset. cli-core's `bot messages send` and `edit` use them.
- **The new-CLI handbook names the data-folder rule for a CLI published outside `@wirecat`:** WireCat Desktop adds
  such a tool only when its `appName` is `<scope>-<name>` of the package or starts with it. It also says that the
  template now calls `wcatStart`, writes the `wcat-` command and names a reference CLI for mail and crm.

## 0.82.0 — 07.11.2026

### Added

- **`--from-app`**, a mode switch: the owner did this in the app that runs the tool (WireCat Desktop), so the tool
  records it as the owner's with no terminal question. It is the app's word, not a security check (memo's decisions).
- **Vocabulary words for business records.** cli-memo adds products, contracts, subscriptions, wallets and bank
  transactions (cli-core's business entities plan), and `cli-dev lint` would report each new command word as unknown.
  New resources: `contracts`, `subscriptions`, `prices`, `wallets`, `transactions`, `splits` and `lines` (the rows of
  an order or an invoice). New verb: `match`, which links waiting records to what their identifiers name; a name alone
  never matches, so it is not `link`. New value flags: `--status`, `--product`, `--contract`, `--payment`,
  `--refund-of`, `--wallet`, `--supplier`, `--customer`, `--trial-end-date`, `--notice-days`, `--auto-renew`,
  `--opening-balance`, `--opening-date`, `--institution`, `--unit`, `--sku` and `--archived`. `--status` takes
  `<state>`, as memo's task board already does, so a CLI that kept a lint override for `--status`, such as memo's
  `tasks add`, `tasks update` and `tasks move`, can drop it.
- **`--every` also takes a count and a calendar unit, such as `1-month`,** for how often a charge repeats. A timer
  still takes a `<duration>`. `--interval` stays another name for `--pause`, which `flag-synonym` refuses.
- **Wider meanings, nothing renamed:** `products` covers what the owner buys as well as sells, `cancel` covers a
  subscription, and `--start-date` and `--end-date` cover a contract as well as an all-day event.

## 0.81.0 — 07.11.2026

### Added

- **`cli-dev manifest` writes `contracts/wirecat.json`, the file WireCat Desktop reads to add a tool it has not
  checked.** Desktop's catalog entry for a tool outside WireCat was written by hand, and every command word in it was
  copied from the CLI. `cli-dev manifest --program dist/program.js --identity dist/wcat.js` now builds it from the
  command tree (`createProgram`) and the identity (`WCAT`, a `ManifestIdentity` from
  `@wirecat/cli-base/wcat/manifest`): each runnable command with its `effects` (left out, a write) and, with
  `permissionOf`, its permission key, then a `desktop` object holding Desktop's catalog keys. `doctor`, `profiles`,
  `setup`, `runs`, `skill`, `mcpServer`, `sync` and `storage` come from the standard commands, the `skills/` folder
  and the identity's `appName` and `envPrefix`; only `tagline`, `signIn` and, for a CLI with a sync command, `syncs`
  are typed by the developer. The file holds no version, so a release does not make it stale: Desktop reads the
  version from npm. `mcpServer` names no port: Desktop gives the tool a free one and fills `{port}`. It refuses,
  naming the key, any word Desktop's rule would refuse. `--check` fails when the file is stale and prints the command
  that rewrites it. List `contracts/wirecat.json` in the package's `files`;
  it is the one file of `contracts/` a package ships (WC-REL-16). `manifestSchema` and `manifestJsonSchema()` check a
  manifest anywhere.
- **`--wcat-describe` answers format 2 when the package ships `contracts/wirecat.json`.** The format-1 keys stay, with
  `"wcat_describe": 2`, the file's `desktop` object and `manifest_sha256`, the SHA-256 of the file's bytes as shipped,
  so Desktop can tell the installed tool is the one it showed. `wcatStart` reads the file next to the `package.json`
  nearest the bin and never rebuilds it. Without the file, or past `wcat`'s 64 KiB cap, the answer is format 1 as
  before. `parseDescribe` returns `manifestSha256` for a format-2 answer; `listTools` is unchanged.

## 0.80.9 — 07.11.2026

### Added

- **`browse` is a vocabulary verb.** It names a read-only listing of one level of a remote hierarchy, such as a
  provider's folders, for a picker to step through: drive-cli's `folders browse` lists Google Drive folders so WireCat
  Desktop can offer them before `folders add`. `list` there already names the local selection, and the `tree` view
  names stored sources, so neither fits. `cli-dev lint` no longer reports `browse` as `unknown-verb`.

### Fixed

- **The `wcat` launcher no longer fails with `exec: …/wcat-max: not found` when its tool is gone.** A tool
  repaired the launcher only when it ran, never when `wcat` itself was the entry point, so a launcher left pointing at
  an uninstalled tool stayed broken, and a pnpm bin folder earlier on PATH hid a working `wcat` further down. The
  launcher script now checks its target. If it is missing it starts another `wcat-*` program of its own folder, then the
  next `wcat` on PATH, and only then prints which file is missing and that the launcher is safe to delete. `SHIM_FORMAT`
  is 2, so every tool rewrites an older launcher on its next start. `ensureLauncher` returns `failed` and writes nothing
  when the folder holds no `wcat-<tool>` program. Shortcuts are unchanged except for the format number in their mark.
- **`cli-dev audit` accepts memo's `doctor --deep` in every parity group that covers `doctor`.** cli-memo 0.131.47
  gave its own doctor a `--deep` switch that no other CLI has, so every other CLI's audit failed on
  `same-path-contract … doctor --deep` and bitrix24-cli and beeline-cli kept a local `--differences` file that pinned
  the CLI list of that day. A parity difference may now carry `only: "<cli>"`: the one CLI that has the path or flag
  by design, every other CLI compared must lack it, and the CLI list is whoever was compared, so a CLI joining or
  leaving does not stale it. It is stale when that CLI is compared and no longer differs. `only` takes no `expected`
  and cannot be combined with `absent`. A CLI that kept a local difference for `doctor --deep` can delete it.

## 0.80.8 — 07.11.2026

### Changed — may break callers

- **`cli-dev repo-check` reads which checks main's ruleset requires.** It fails unless they include cli-template's
  set: `standards`, `changelog / guard`, `validation / ci / check`, `validation / ci / bun`,
  `validation / ci / secrets`, `validation / prose`, `validation / version`, `validation / node-22`,
  `validation / repo-setup`, and `conformance` where `.github/workflows/release-pr.yml` exists. Before, a ruleset
  that left out `conformance` passed, so a release pull request without its `## Conformance` section could be merged.
- **`cli-dev repo-check` checks the GitHub `npm` environment.** It fails unless only the `main` branch can deploy to
  it: npm trusts `release.yml` by its name, and a dispatch runs that file from the branch it was started on. A
  repository with no `npm` environment, or a private one on GitHub's free plan, is skipped with a warning.

### Fixed

- **`cli-dev live record` hashes the checked files, and `live check` compares that hash.** A record line is now
  `<version> <commit> <date> <script> <tree>`, where `<tree>` is a SHA-256 of `git ls-tree HEAD -- src package.json
  pnpm-lock.yaml`. A squash merge drops the release branch's commit from `main`, so a fresh clone could not release:
  `live check` asked for a commit it did not have. It now needs no commit object; the commit stays as information.
  A line recorded before this version has no `<tree>` and is still compared with its commit, so record the live check
  again before the next release to drop the need for the branch commit.

## 0.80.7 — 07.11.2026

### Added

- **`recover` in the root words**, as `review` and `watch` are: a group that repairs a damaged store, whose help says
  what it would do and whose `run` does it. cli-core's shared `store recover` and `store recover run` need no lint
  override, so a CLI that mounts them passes `cli-dev lint`.

## 0.80.6 — 07.11.2026

### Added

- **`cli-dev audit` and `repo-check` know bitrix24-cli (`b24`) and beeline-cli (`beeline`).** Both join a new parity
  group, `shared-roots`, compared with the other CLIs on `commands`, `doctor`, `skill`, `mcp` and `upgrade` only:
  b24's `search all` is cli-core's CRM search and beeline's `meetings` take call recordings, so each differs from the
  others there by design. WC-CI-9's list holds their monthly minutes, 02:34 for bitrix24-cli and 03:09 for
  beeline-cli.

## 0.80.5 — 07.11.2026

### Added

- **cli-core's schedule and stats words in the vocabulary**, so a CLI that mounts those shared commands needs no lint
  override: `--notify-on <when>` (role `value`: when a scheduled run tells the owner) and `--deliver-to <route>` (role
  `value`: where its result also goes, `telegram-bot:<profile>/<chat>` or `email:<profile>/<address>`, repeated for
  more), `--max-cost-per-day <usd>` (role `budget`), `--who <side>` (role `target`: whose replies are measured),
  `--open-new` (role `mode`: a read again for tasks also opens new ones) and the view noun `waiting` (chats whose
  newest message waits on the owner). A route is `--deliver-to`, not `--to`: `--to` keeps one meaning, who a message
  is for. A CLI that overrode these in `lint/overrides.json` removes the entries when it bumps; `cli-dev lint` reports
  them as stale.
- **`cli-dev lint --allow-stale`** prints a stale baseline entry or override as a warning instead of failing. For
  cli-core's CI, which lints each CLI built against its branch: a word cli-core's branch adds to the vocabulary makes
  that CLI's entry stale, and removing it is the CLI's cleanup on its next bump, not a break.
## 0.80.4 — 07.11.2026

### Fixed

- **`cli-dev repo-check` skips the ruleset of a private repository on GitHub's free plan** with a line on stderr:
  GitHub answers 403 "Upgrade to GitHub Pro or make this repository public", and such a repository cannot have one.
  Any other 403 still fails, and the cron and parity checks still run.
- **`cli-dev release-pr --body` and `cli-dev live --file` take an absolute path**, such as a CI runner's temporary
  folder; 0.80.3 joined it onto the working folder.

## 0.80.3 — 07.11.2026

### Added

- **Checks a CLI made from cli-template runs so it cannot ship the mistakes bitrix24-cli shipped.**
  `cli-dev release-pr --base <commit> --body <file>` fails a pull request that changes the version without a
  `## Conformance` section. `cli-dev live record --script <path>` writes a passed live check to
  `docs/dev/live-checks.txt` as `<version> <commit> <date> <script>`, and `cli-dev live check` fails a version with no
  line, or whose `src/`, `package.json` or lockfile changed since that commit; `bin/release` runs it first
  (WC-REL-17). `cli-dev repo-check --cli <name>` checks main's ruleset through `gh`, skipping that part with a line on
  stderr when there is no login or network, the monthly cron minute against WC-CI-9's list, and that the CLI is in a
  parity group.
- **`config/lint/no-own-settings.grit`**, a Biome plugin for a CLI on cli-core: a `resolveSettings` call outside
  `baseContext(…)` is an error, since a context built that way skips the run, `--timeout` and the profile's
  permissions (WC-LIFE-17, WC-PERM-23). Add it to the CLI's own `plugins` for `src/`; see
  [Shared tooling](docs/TOOLING.md).

## 0.80.2 — 06.11.2026

### Added

- **CRM flags in the vocabulary** (role `value`): `--pipeline <pipeline>`, `--stage <stage>`, `--amount <decimal>`,
  `--currency <code>`, `--close-date <date>` and `--owner <user>`. cli-core's shared `deals` and `leads` write commands
  (`create`, `update`) take them, so a CRM CLI that mounts them needs no lint override. `--owner` is the CRM user a
  record is assigned to, not `--assignee`, which names people by their stored UID.

## 0.80.1 — 06.11.2026

### Added

- **`--field <key=value>` is a vocabulary flag** (role `value`): sets one named field on a write, and is repeated for
  more, as `gh api --field key=value` does. b24 sets a CRM's custom fields with it on `create` and `update`. The issue
  first asked for `--set`, but max-cli's `--set <id>` already names a sticker set, and one flag must keep one meaning.
- **`fields` in the resource vocabulary:** a record type's field definitions, with code, label, type and options, such
  as a CRM's custom fields (`b24 <profile> fields list deals`).

## 0.80.0 — 06.11.2026

### Added

- **`--write <id>` is a vocabulary flag** (role `target`): one write of a run, by the `operation_id` the run's answer
  listed under `writes`, to undo or act on that write alone. mail's `messages restore --run <id> --write <id>` undoes
  one write of a change run and leaves its others. It is not `--operation-id`, which repeats a write whose outcome was
  unknown (WC-CMD-10).

## 0.79.0 — 06.11.2026

### Added

- **`deals`, `leads`, `pipelines`, `stages`, `products` and `users` in the resource vocabulary:** the words a CRM
  tool needs, first for the Bitrix24 CLI (`b24`) and then Pipedrive, HubSpot and amoCRM. A CRM's contacts are
  `people` and its companies are `organizations`: `contacts` already means a messenger's contact list.

## 0.78.0 — 05.11.2026

### Added

- **`records`, `invoices`, `orders` and `payments` in the resource vocabulary, and `allocate` in the verbs:** memo's
  finance commands (`invoices`, `orders`, `payments`, `records`, `payments allocate`) were listed in its lint baseline
  because the word list lacked them. `unallocate` is not added: taking an allocation back is `payments unlink`.

### Fixed

- **`re2js` is pinned to 2.8.7 (Dependabot alert 14, high):** versions 2.2.0 to 2.8.6 match lookbehind in quadratic time,
  a denial of service. Only the dev tool `markdownlint` pulls it in, so no published package changes.
- **WC-SECR-25's known gaps no longer list drive and gcal:** both take `session start --client-id` and read the
  per-account `google_client_id` key. The key name, shared with mail, is listed as a gap instead: cli-core's
  settings take no dotted key, so it is not `google.client_id`. mail's missing `--client-id` is listed too.
- **WC-SECR-25 says how WireCat's shipped Google secret is kept: obscured in cli-core's `constants.json`**, revealed by
  the schema, so the plain value is in no source file, commit or gitleaks allowlist. It said the allowlist named it by
  value. Its known gaps now match cli-core 0.566.0 and the CLIs on it: gcal and mail sign in with WireCat's Google
  app, `doctor` reports `source`, and the app is saved with the sign-in.

## 0.77.1 — 05.11.2026

### Added

- **`--trimmed` in the flag vocabulary (role `output`): each e-mail's own text, without the quoted earlier mail and
  the signature.** memo's `messages show --trimmed` and `context --trimmed` give the mail-triage agent the thread and
  the sender's earlier mail without what each reply quotes; it is the opposite of `--full`, and a command refuses
  both together. memo can drop its two `option-role` overrides for it.

## 0.77.0 — 05.11.2026

### Added

- **The vocabulary has cli-core's schedule words and memo's `findings`, as the commands name them.** The resource
  `schedule` (a profile's saved timers; the tool's own background work stays `jobs`), the verbs `agent` and `command`
  (save a timer that starts an agent, or runs one of the tool's commands) and `exec` (what the timer itself starts;
  a person uses `run`), and the collection `findings` (what an agent read in mail, staged for the owner; what it
  proposes to do stays `actions`). The owner ruled to add the words as they are rather than rename the commands,
  so the command lint checks them instead of skipping them. What to watch for: every CLI that mounts
  `schedule` (tg, max, gcal, mail, memo, cli-core itself) and memo's `mail findings` has these in
  `lint/baseline/unknown-verb.json` and `unknown-resource.json`; they are stale after the bump and fail the lint
  until removed (WC-TOOL-16).

## 0.76.0 — 04.11.2026

### Changed — may break callers

- **A new error code, `conflict`, exit 15: a write refused because what it would change moved on since the caller
  read it** (a stale `--revision`). Until now such a refusal had to borrow `configuration_error` (exit 3), which says
  the setup is wrong and leaves an agent to read `details.reason` to tell them apart. `errorCodes` now has 15 codes,
  `EXIT_CODES.conflict` is 15, the fallback reason is `write.conflict`, and `retry.safe` is always false: read the
  record again and decide on the new copy. A CLI keeps its own reason (`task.stale`) and details. What to watch for:
  anything that lists the codes itself, or maps every code or exit number, must add this one. Every CLI's
  `contracts/mcp-tools.json` names the codes and is regenerated at its bump; braze-cli keeps its own copy of the list;
  the desktop app branches on codes for sync failures. cli-core moves `task.stale` (and later the other `*.stale`
  reasons) to this code after a release.

### Added

- **`loadConstants(layers, schema)`: one way to ship values inside the packages.** Each layer (cli-base, cli-core,
  the tool) keeps a `constants.json` at its package root; `loadConstants([BASE_CONSTANTS, core, tool], schema)` merges
  them in that order (objects key by key, a later layer winning; arrays and scalars replaced), treats a missing file as
  empty, validates against the caller's schema built on `baseConstantsSchema`, names the dotted path and file of a bad
  value, and freezes the result. cli-base's own layer is `{}`. Rule
  [WC-ARCH-23](docs/standards/architecture.md#wc-arch-23--a-value-that-ships-with-the-package-lives-in-the-layers-constantsjson):
  such a value is never a scattered constant or a file CI writes from a secret. cli-core builds the OAuth apps on it.
- **A query value takes a ref unquoted: `about:project:1` and `about:chat:max/1/2` are one value.** Every WireCat
  CLI prints refs this way, and a list refused them unless the caller quoted them. A field value made of a lower-case
  word, a colon and more text with no space now reads as one term, so `url:https://example.com` works unquoted too.
  `about:project` alone and `project:1` as a field and value read as before. A CLI gets it by updating cli-base.
- **Rule WC-CMD-31: accept every ref any WireCat CLI prints, and never ask the caller to translate it**
  ([WC-CMD-31](docs/standards/commands.md#wc-cmd-31--accept-every-ref-any-wirecat-cli-prints-and-never-ask-the-caller-to-translate-it)).
  Arguments, options and query values take a stored thing's ref as printed; a ref for another account or provider
  fails with an error that names the right one.
- **Rule WC-CMD-30: every setting is in the config file with its default, and `config show` lists them all**
  ([WC-CMD-30](docs/standards/commands.md#wc-cmd-30--write-every-setting-into-the-config-file-with-its-default-and-list-them-all-in-config-show)).
  A CLI declares each scalar setting with its default and a description through cli-core's `DeclaredSetting`. It
  fills the missing ones whenever it writes the file anyway, and on `config migrate`. A plain read never rewrites the
  file. The owner then finds and edits every setting in the file without the docs. memo follows it first. The known
  gaps now name what cli-core's shared settings cover (tg, max, wa, mail, gcal after their cli-core bump) and what is
  left: those CLIs' own settings, drive's own `config` (no `migrate`, writes do not fill) and zm.

## 0.75.2 — 03.11.2026

### Added

- **Rule WC-CMD-30: every setting is in the config file with its default, and `config show` lists them all**
  ([WC-CMD-30](docs/standards/commands.md#wc-cmd-30--write-every-setting-into-the-config-file-with-its-default-and-list-them-all-in-config-show)).
  A CLI declares each scalar setting with its default and a description through cli-core's `DeclaredSetting`. It
  fills the missing ones whenever it writes the file anyway, and on `config migrate`. A plain read never rewrites the
  file. The owner then finds and edits every setting in the file without the docs. memo follows it first; the
  messenger CLIs and zm are listed as known gaps.

### Fixed

- **A test that reaches the real keyring now fails, even when it falls back to a file.** The shared test setup's
  keyring stand-in threw, but `Credentials` in `auto` mode catches that, warns and saves to a file, so the test
  passed with only a warning on the console. The stand-in now records the reach, and the setup fails the test after it
  with the stack of the call. Pass `memoryKeyring()` to fix such a test. mail-cli's and drive-cli's suites pass
  under it.
- **One bad entry in `lint/overrides.json` no longer turns off all the others.** `cli-dev lint` and `cli-dev audit`
  dropped the whole file when one entry did not fit its shape, so every violation the good entries covered came back
  as new, and the cause was one line among them. Now the bad entry fails the run as `entry <n> (<rule>) does not apply
  — <why>`, and the other entries still apply.
- **The `wcat-bin-name` and `wcat-describe` warnings can be overridden.** An entry for them was refused as "no lint
  rule" and the warning stayed. Now an override with its reason silences the warning, counts against the budget, and
  fails as stale once the warning is gone. A CLI that keeps its short command name says why this way.
- **`docs:check` refuses an entry under no `###` heading in the top changelog section.** It passed one, so a release
  could ship notes with an entry outside the five headings
  ([the changelog rule](docs/standards/docs.md#wc-doc-15--changelog-entries-go-under-five-fixed-headings-each-at-most-once-per-section)).
  Older sections are not checked: they are frozen, and several CLIs have such entries in them.
- **The handbook's lines about gcal match gcal again:** `store status` (not `status`), a calendar sync's 15-minute
  terminal deadline, all-day events matched by local date, `mcp serve --profiles` built, gcal's own Node 22 job and
  Windows/macOS runs, its fixed package list, its generated `api` among the generated-command exceptions, and its
  `api` writes no longer listed as all `ask`.

## 0.75.1 — 02.11.2026

### Fixed

- **A list's help and MCP `query` description no longer offer `word*` or ranges that none of its fields takes.**
  `fieldsHelp`'s `Syntax:` line on a `backend: "sql"` list now lists the phrase, `word*` and `[a TO b] · > >= < <=`
  forms only when one of its shown fields takes them, as a native list's line already did; `AND OR NOT` and `( )`
  stay. A list of whole values only (enum, bool) said it took both, and refused them. `queryDescription` drops
  `[a TO b], > <` the same way. A list whose fields take every form prints the same line as before.

## 0.75.0 — 02.11.2026

### Fixed

- **A list whose provider filters it no longer advertises `OR` in its help.** `fieldsHelp`'s `Syntax:` line on a
  `backend: "native"` list now says only what such a list takes: `field:value` terms joined by AND, and the phrase,
  `word*` and range forms only when one of its fields takes them. `OR`, `NOT` and `( )` were listed before, and the
  list refused them. A negatable field keeps its `Leave out:` line. The MCP `query` description already said this
  (0.73.0). A `sql` list's line is unchanged.

- **`<cli> upgrade` no longer fails with `MODULE_NOT_FOUND` after the install.** pnpm deletes the folder the old
  version runs from, and a chunk the command imported after the install was gone. The bundle's loader now loads every
  chunk before an upgrade starts, as it does for a server.

### Added

- **`--full-history`**, a mode switch: keep a chat's whole history from now on, past a messenger's history limits
  (cli-core's `messages sync`).

## 0.74.0 — 02.11.2026

### Added

- **`--compact`, a shared output switch for one line per item (WC-OUT-24).** The vocabulary lists it with role
  `output`, and `COMPACT_FLAG` from `@wirecat/cli-base/standards` holds its name, so a CLI builds its option from
  that one place. The rule says what the text keeps from the JSON answer: the reference first, the text last and cut
  with `…(+N)`, and `page`, `missing`, `next` and `meta.complete` as lines that start with `# `. cli-core's runner
  draws it; a CLI on its own `run()` has nothing to change until it offers the switch.

## 0.73.0 — 02.11.2026

### Added

- **The verb `remind`.** It tells the owner once about what starts soon: it prints it, or runs the owner's own
  program for it. gcal's `events remind` uses it, for a scheduler (cron, a systemd timer) to run every few minutes, as
  gcalcli's `remind` is run. Before, no verb said "tell me once": `watch` keeps a process running, and `send` writes
  to a chat.

## 0.72.0 — 02.11.2026

### Added

- **A native list can say which fields it can leave out (`negatable`).** `queryFieldsOf(schema, { negatable: [...] })`
  marks a field the source can also exclude with `-field:value` or `NOT field:value`; `commands --json` carries
  `negatable: true` on it, and `fieldsHelp` adds a `Leave out:` line. Before, only the list's own code knew, so an
  agent learned about `-event_type:birthday` from prose alone.
- **`queryDescription(registry)`: a list's query in one sentence.** The terms it takes, which fields `-` can leave
  out, and every field with its values: for an input that has no Fields section beside it, such as an MCP tool's
  `query`.
- **`meta.now`, `meta.now_local` and `clockMeta(now, zone)` (WC-TIME-7).** An answer an agent plans by can carry the
  time it was made, in UTC and on the wall clock of the zone in use, beside `meta.timezone`. `metaSchema` accepts
  both keys; `localTime` is the schema of the second.
- **WC-CMD-17 and WC-MCP-4: a write that only an owner-only option asks for is a read over MCP.** `events export`
  prints the `.ics` text, and writes a file only with `--output`, which MCP tools never offer; cli-core's
  `writesFileOnlyWith` runs it through `read`, and the read-only lock refuses only a run that names a file.

## 0.71.0 — 01.11.2026

### Added

- **A vocabulary flag can list the value names other domains give it (`otherValues`).** `--to` stays `<chat>` and also
  takes `<address>` (mail); `--subject` stays `<ref>` and also takes `<text>`. `flag-two-meanings` accepts those and
  reports any other value name. A CLI that declares `--to <address>` or `--subject <text>` needs no override.

### Fixed

- **0.70.0 made every messenger CLI fail `flag-two-meanings`.** It wrote `--to` as `<chat|address>` and `--subject`
  as `<ref|text>`, and the lint compares the value name as written, so `--to <chat>` was reported. Both go back to
  the original value name, and mail's names are listed beside them. Do not use 0.70.0.

## 0.70.0 — 01.11.2026

### Added

- **Mail words in the vocabulary: the `drafts` resource and `--cc`, `--bcc`, `--reply-all`.** mail-cli saves drafts
  in a mailbox's Drafts folder (`mail <profile> drafts list|create|update|delete`) and addresses e-mail with copies;
  the command lint reported each as a word it did not know.
- **`--to` takes a chat or an e-mail address, `--subject` takes a reference or a subject line.** The owner ruled
  that mail shares these two words with the messengers and notes instead of renaming them. `--to` is now
  `<chat|address>`, a `string` (was an `id`); `--subject` is `<ref|text>`. The meaning per domain is in each flag's
  text, so `flag-two-meanings` stops reporting mail's use. Mail-cli can drop its overrides for both.

### Fixed

- **mail is compared in its own parity group, `mail-shared`, which leaves out `search`.** mail's `search messages` is
  cli-core's mail search, a different command from the messengers' under the same path, and `audit --complete` took
  its twenty-odd differences as inherited. mail is compared on every other shared root, and moves back into `all`
  once its search is aligned with the messengers' or renamed.

## 0.69.0 — 01.11.2026

### Added

- **[Publishing](docs/PUBLISHING.md): where a CLI is published beyond npm, and how.** npm, ClawHub, the MCP Registry,
  the Claude plugin marketplace, Hermes, Glama, GitHub and wirecat.dev: each one's setup, what a release does, how to
  prove a publish happened (three jobs go green without publishing), the problems met with their fixes, a checklist
  for a new CLI, and each CLI's status. `new-cli.md` points to the checklist.

### Fixed

- **`markdownFiles` passes over a worktree or clone inside the checkout** (a folder with its own `.git`, such as
  `.worktrees/<topic>`). Its pages are another branch's, and their broken links failed cli-template's release check.
  Every CLI's `docs:check` gets this through its own `docs-rules.ts`, with no change there.

- **`cli-dev docs-check` reads a heading's anchor as GitHub does when it has `<…>` in code.** It dropped
  `` `v<version>` `` as an HTML tag and wanted `tag-v-only`, where GitHub makes `tag-vversion-only`. So a working link
  failed and a broken one passed. Two links in `architecture.md` were broken that way and are fixed. After this
  release a CLI's `docs:check` may find links of its own that never worked on GitHub.

## 0.68.1 — 31.10.2026

### Added

- **The audit accepts a flag that one CLI lacks by design, by name.** A parity difference may carry `absent: "<cli>"`
  with a target of `<path> <flag>` and no CLI list; it covers every finding where only that CLI lacks the flag and the
  others agree, so another CLI joining the group does not make it stale. `PARITY_GROUPS` uses it to declare that memo
  has no profiles of its own (no `--profiles` on `mcp serve`, `mcp revoke`, `mcp server start|status|stop`); memo
  selects other CLIs' accounts with `--source` and `--account`. A run without the absent CLI does not call it stale.
  WC-MCP-9 and WC-ACCT-1 say so. See [#390](https://github.com/WireCatLabs/cli-base/issues/390).

## 0.68.0 — 31.10.2026

### Removed

- **WC-REL-10: a messenger CLI is released after the owner's yes in the conversation, with no signed report.**
  `bin/release` in max-cli and whatsapp-cli no longer reads a release report or a `Signed off:` line. The agent asks
  the owner before it runs `bin/release`; one yes covers one version.

### Changed — may break callers

- **`Credentials` in `auto` does the whole file fallback itself (WC-SECR-4).** A secret the file holds is read from the
  file before the keyring, so a locked keyring is not tried for it, and a refresh `write` keeps it there. A sign-in
  passes `write(account, secret, { signIn: true })`: it tries the keyring and, once the keyring takes it, removes the
  file copy. The "could not reach the OS keyring" warning comes once per run (per `env` object), not once per
  `Credentials`. Watch for: a file copy left next to a newer keyring entry by an older CLI now wins the read; sign in
  again to move it back. CLIs can drop their own file-first read, "remove the file copy" step and `warnOnce`.
- **WC-SECR-4 is the one credential-storage standard.** The keyring by default; when it fails, the file without
  asking, one warning on stderr, and the answer that saved the secret says where it went;
  `--credential-storage file` on the sign-in command chooses the file and is discouraged; a secret in the file is
  read from there until a sign-in reaches the keyring again. No CLI asks, none is keyring-only. `Credentials` already
  falls back this way in `auto`; the rule now says every CLI must use it.

### Fixed

- **`Credentials.remove` with `storage: "keyring"` leaves the file alone.** It also deleted the account from the
  credentials file, so a CLI that cleared the keyring copy after a file sign-in lost the sign-in it had just saved.

### Added

- **`--credential-storage <storage>` in the flag vocabulary** (role `mode`), so `cli-dev lint` accepts it on a sign-in
  command without a per-CLI override.

## 0.67.0 — 31.10.2026

### Added

- **`page.total`: how many match, every page together** (WC-OUT-5). An optional `{ value, relation }`, shaped as
  Elasticsearch's `hits.total`: `eq` is the exact count, `gte` a lower bound. A search answer can now say "20 of 144"
  without the caller paging to the end. `totalSchema` and the `Total` type are exported from
  `@wirecat/cli-base/standards`. Optional, so every existing answer stays valid.

### Fixed

- **WC-LIFE-15 says a success is kept by default.** It described `--record` as the way to keep a success and said
  `record: false` also drops failures. cli-core keeps every run of a command that works through it; `record: false`
  keeps failures only, and `--no-record` keeps nothing.

- **`Credentials.remove` in a moved run says "kept" only when the owner's entry is there and was kept.** It printed
  "kept X in the OS keyring: it is the owner's sign-in" on every removal in a moved run, also when it had just removed
  the run's own temporary entry and when the owner had no entry at all. Now it looks the owner's entry up after the
  removal: with the temporary entry removed it says so and that the owner's was kept; with nothing removed it says the
  owner's was kept; with no owner's entry it prints nothing. A keyring that fails on that look-up does not fail the
  removal. The return value is unchanged (WC-SECR-24).
- **WC-SECR-24 says how to hide the keyring from a run.** Set `DBUS_SESSION_BUS_ADDRESS=disabled:`. Removing the
  variable, as the rule said before, still reaches the keyring through the default session bus.
- **WC-TOOL-6 counts cli-template's Node 22 job.** cli-template 0.11.0 runs its tests on Node 22.16.0, and a CLI made
  from it gets the job with `upgrade`; only CLIs made from an older template still lack it.
- **Five rules answer what cli-template's 0.10.0 audit found unclear.** WC-SECR-20 names the release `tag` job,
  which keeps its credentials to push the tag. WC-TOOL-6 lists cli-template and its CLIs among those that do not run
  Node 22 yet. WC-PERM-22 says a template-made CLI calls `commandPermissions` with its first command that writes to a
  service. WC-REL-11 covers ClawHub's stored `CLAWHUB_TOKEN` and a ClawHub failure after the tag. WC-REL-16 says
  where the forbidden-path check lives now, and that `upgrade` does not deliver it.
- **The handbook catches up with cli-core 0.491.0 and gcal-cli 0.4.0.** WC-CMD-17 and WC-MCP-4 no longer list
  `sync` and `calendars list` as running through `write`: cli-core's `fetchesOnly` sends them through `read`.
  WC-PERM-22 no longer says `CALENDAR_WRITE_DEFAULTS` asks before `events create`, `update` and `respond`; those and
  `move` are `allow`. "Tools generated from commands" (mcp.md) counts gcal among the CLIs that pin
  `contracts/mcp-catalogue.json`.
- **WC-PERM-6 lists all of cli-core's built-in defaults.** It showed the 8 messenger keys; `DEFAULT_PERMISSIONS` has
  25, including `mcp.authority: deny` and `ask` for `store.*`, `server.*`, `models.download` and `schedule.*`.
- **WC-CMD-23 exempts generated commands,** as the naming and example rules do: their help is the API description's
  own text.
- **gcal-cli is named where it meets a rule:** no correction marks on user pages, `rumdl` on user pages, pull
  request validation, required checks on `main`, the free version number and `bin/release --local`.

## 0.66.1 — 31.10.2026

### Fixed

- **`implicitTextTerms` counts a bare number as a word.** It left out every number token, so a question with a
  number ("do logs expire after 21 days") looked like query syntax: cli-core's `--discover` then ran strict search
  and usually found nothing. A number that is a field's value (`size:>2`) is still not a bare word.

## 0.66.0 — 31.10.2026

### Added

- **`wcat`, one command that runs every tool: `wcat tg …` runs `wcat-tg …`** (`@wirecat/cli-base/wcat`). Another
  program named `tg` or `drive` can sit earlier on PATH, and an agent or a script then runs it without any sign; a
  `wcat-<name>` name is the tool's alone. Any `wcat-<name>` program on PATH joins, ours or not. `wcat --help` lists
  what is installed with each tool's description, the WireCat tools that are not, with their install commands, and
  warns when two programs share a name; `--json` prints the list. Built-in names (`help`, `version`, `shortcuts`,
  `doctor`, `update`, `upgrade`, `app`) always belong to `wcat`. An unknown tool is `not_found` with the new reason
  `tool.not-installed`. Nothing changes for a CLI until it calls `wcatStart`.
- **`wcatStart(tool)` from `@wirecat/cli-base/wcat/start`, the first call in a CLI's bin.** It answers
  `--wcat-describe` with the tool's name, version, description and docs page, runs `wcat` when the `wcat` launcher
  starts the tool, and on any other start makes sure the `wcat` launcher in the tool's global bin folder works. The
  launcher is a small marked script that starts an installed `wcat-<tool>` by name (a `.cmd` and `.ps1` pair on
  Windows), never a link into a package folder, which pnpm renames on every upgrade. A file named `wcat` that
  cli-base did not write is never touched. When the launcher works, the check costs a few `stat` calls; it loads
  only Node built-ins. Call it before `startCli`, and set `process.exitCode` to the `code` it returns.
- **`wcat shortcuts`, and `listShortcuts`, `addShortcuts` and `removeShortcuts` for a program.** A tool's short name,
  such as `tg`, is made only when no program on PATH has it, and only shortcuts cli-base made are removed. A short
  name the tool's package installs itself shows as `package` and is left to the package manager.
- **`RESERVED_NAMES` and a `cli-dev lint` warning for joining `wcat`** ([WC-CMD-29](docs/standards/commands.md#wc-cmd-29--answer---wcat-describe-and-take-no-name-wirecat-reserves)).
  The lint warns when a `"bin"` key does not start with `wcat-`, when a package outside `@wirecat/` takes a reserved
  name, and, with `--cli`, when the built CLI does not answer `--wcat-describe`. The warnings do not fail the run:
  every CLI still installs its short name today.

## 0.65.5 — 31.10.2026

### Added

- **`movedRunService(app, configDir)` names a moved run's temporary keyring entry**, so a test or an agent can delete
  it by name.

### Security

- **A moved run no longer replaces the owner's keyring entry.** `session start` in a worktree or with
  `HOME=/tmp/x` overwrote the owner's real sign-in. With the system keyring, `Credentials` in a moved run (`isolated`,
  or a moved `HOME` or XDG folder) now writes a temporary entry, `<app>:<absolute config folder>`; reads it first and
  the owner's `<app>` entry when it has none; and `remove` deletes only the temporary entry, so `session end` cleans up.
  A token refreshed in a moved run is saved in the temporary entry too, so a run that never ends its session leaves
  one behind ([WC-SECR-24](docs/standards/security.md#wc-secr-24--a-run-with-moved-folders-shares-the-owners-keyring-entry-and-never-deletes-it)).
  A run with the default folders, and a test with `memoryKeyring()`, are unchanged.

## 0.65.4 — 31.10.2026

### Fixed

- **A run with moved folders uses the app's own keyring entry again** ([WC-SECR-24](docs/standards/security.md#wc-secr-24--a-run-with-moved-folders-shares-the-owners-keyring-entry-and-never-deletes-it),
  rewritten). `Credentials` with `isolated` reads and writes service `<app>`, not `<app>:<config folder>`, and no
  longer saves to the moved folder's file first (the 0.65.1 redirect is gone). `keyringService` returns the app's
  service whatever its other arguments say, so cli-core's sign-in key names the shared entry. Per-folder entries made
  before are no longer read; they were copies made by throwaway runs. A secret 0.65.1 saved in a moved folder's file
  is still read when the keyring has none.
- **The handbook's statements about gcal match gcal-cli 0.2.0:** it has `session list`, its `api` checks
  `events.notify` and `events.delete.series`, its `api` answers drop the passcode lines of a description and a
  location, it serves MCP as `mcp serve`, it sets `requestMs` to 1.5 s, and it packs 144 files.

### Security

- **A moved run never deletes the owner's keyring entry.** A security review found that
  `HOME=/tmp/x gcal personal session end` deleted the owner's real Google sign-in. With the system keyring,
  `Credentials.remove` from a moved run keeps the entry, warns on stderr and leaves `"keyring"` out of what it
  returns. A run counts as moved with `isolated`, or when the `env` it is given moves `HOME` or an XDG folder away from
  the account's own home. The new `isMovedRun({ appName, prefix, env })` says the same for a CLI: pass it as
  `isolated`, and check it before revoking a sign-in at the provider. A test with `memoryKeyring()` is unchanged.

## 0.65.3 — 30.10.2026

### Added

- **A rule against per-call state in the command tree** (`WC-ARCH-22`, [Architecture](docs/standards/architecture.md)):
  the tree is built once per process and a call's state lives in a per-call context. cli-core's `run()` still
  rebuilds the tree per call and is the named exception until that is reworked.

## 0.65.2 — 29.10.2026

### Fixed

- **`defineQuery` checks a registry object once per process.** A later call with the same object returns it at once.
  An MCP server rebuilds its commands on every tool call, and each build re-ran every field's example through the
  query parser. A registry changed after its first check is not checked again: build a new object instead.

## 0.65.1 — 29.10.2026

### Fixed

- **`Credentials` with `isolated` no longer writes the system keyring** ([WC-SECR-24](docs/standards/security.md), new:
  a run with moved folders never writes the owner's keyring). A per-folder keyring service (`<app>:<folder>`) was
  leaving one copy of a sign-in per temp folder. A secret goes to the private file in the moved config folder
  instead; one saved in the keyring before is still read, so an existing per-folder sign-in keeps working until its
  next save moves it to the file. A test passing its own keyring (`memoryKeyring()`) is unchanged.
- **`cli-dev changelog restore` no longer fails a package's first release.** With no `v<x.y.z>` tag yet it says there
  is nothing to restore and exits 0; `bin/release` stopped at "no v<x.y.z> tag to compare the changelog with".

## 0.65.0 — 27.10.2026

### Added

- **Calendar words for moving an event and for "this and all following".** Flag `--following` (`target`, switch):
  this occurrence and every later one of a repeating event (`events update|delete --following`), beside `--series`.
  `--scope` already means personal or work, so it is not reused. Flag `--to-calendar <id>` (`target`, id): the
  calendar an event moves to (`events move --to-calendar`); `--calendar` keeps its meaning, the calendar the event is
  on. The verb `move` now says what moves in general: a file to a folder, an event to a calendar. cli-core's shared
  calendar commands use all three; gcal-cli carries `lint/overrides.json` entries for them until this release.
- **Every CLI that signs in has `session start`, `session status`, `session end` and a profile-free `session list`.**
  [WC-ACCT-12](docs/standards/accounts.md#wc-acct-12--sign-in-is-session-start-status-and-end-and-session-list-names-the-profiles)
  is the owner's ruling: `status` says whether one profile is signed in, `list` which profiles exist. Each
  CLI's missing commands are listed as known gaps: tg, max and wa lack `session status` and list profiles with
  `account list`; drive lacks `session status`; gcal lacks `session list`; zm lacks `session end` and `session list`;
  memo has no `session` group.
- **A sync spends a request budget sized to its deadline and says how to continue.**
  [WC-LIFE-16](docs/standards/lifecycle.md#wc-life-16--a-sync-spends-a-request-budget-sized-to-its-deadline-and-its-answer-says-how-to-continue)
  describes what cli-core 0.464.0 (cli-core #2118) builds for the calendar sync: `floor((deadline − margin) /
  requestMs)` requests, one `requestMs` per CLI, `--max-pages` only lowering it, a partial stop that exits 0 with the
  exact command to continue, and progress in the sync's status command. The other syncs and gcal's own `requestMs`
  are listed as gaps.

- **The command vocabulary has the verbs `serve` (run a server in this process and answer its clients until stopped)
  and `revoke` (take back what was granted, so it stops working).** cli-core 0.463.0 names the MCP server
  `mcp serve` and gives forgetting browser logins its own command, `mcp revoke`; `revoke` also covers
  `chats link revoke` and the `consents revoke` commands that were baselined as unknown verbs.

### Changed — may break callers

- **A command that reads the service and only saves what it read is a read, also over MCP.**
  [WC-CMD-17](docs/standards/commands.md#wc-cmd-17--declare-effects-on-every-command) defines a write, and WC-CMD-6,
  WC-CMD-28, [WC-MCP-4](docs/standards/mcp.md#wc-mcp-4--read-runs-only-reading-commands-and-write-only-writing-ones)
  and WC-OUT-9 point at it: `{ remote: "read", local: "write" }` (`sync`, `calendars list`) runs through the `read`
  tool; `{ remote: "none", local: "write" }` (`store reindex`) stays a write. cli-base's `writes()` still counts every
  local write, so cli-core serves `sync` through `write` until a follow-up changes it; watch for that release, which
  moves those commands between tools.
- **Deadlines: 30 s for a one-shot command, 5 min for a cooperative one at a terminal and 45 s over MCP.**
  [WC-LIFE-5](docs/standards/lifecycle.md#wc-life-5--bound-every-one-shot-command-by-a-deadline) and WC-LIFE-10 say
  so, as cli-core 0.464.0 builds it, because MCP clients cut a tool call at about 60 s.
- **A non-messenger CLI allows ordinary writes, asks before deletes, and denies mail to other people and deleting
  a whole series.**
  [WC-PERM-22](docs/standards/permissions.md#wc-perm-22--a-cli-that-is-not-a-messenger-declares-its-own-keys-and-defaults-with-commandpermissions)
  follows the owner's ruling, and a CLI's generic API path must check the shared keys (`events.notify`,
  `events.delete.series`) too. Its example said sharing a calendar is `deny`; the owner made it `ask`. cli-core's
  `CALENDAR_WRITE_DEFAULTS` and gcal's `api` defaults do not follow it yet; both are listed as gaps.
- **Meeting passcodes stay out of command output and agent answers, not only out of the store.**
  [WC-SECR-23](docs/standards/security.md) covers answers that come straight from the provider: gcal's `api` answers
  still keep a description's passcode lines, a listed gap.
- **Each CLI pins the command catalogue behind its MCP tools.** The [MCP](docs/standards/mcp.md) page no longer
  claims `mcp-tools.json` pins the catalogue: with three tools it does not. `contracts/mcp-catalogue.json` does; tg and
  max have it, and wa, zm, gcal and drive do not yet.

- **An MCP server serves the profiles it is told, and refuses without them.**
  [WC-MCP-9](docs/standards/mcp.md#wc-mcp-9--a-server-serves-the-profiles-it-is-told-with-one-connection-for-each)
  now allows one named profile (`<cli> <profile> mcp serve`), a list (`<cli> mcp serve --profiles work,personal`) or
  every profile (`<cli> mcp serve --profiles all`), with one messenger connection per served profile. With no profile
  and no `--profiles`, `mcp serve` fails with `validation_error` and lists the profiles; it never serves every profile
  by default. With several profiles, each call names its profile. WC-ACCT-1, WC-ACCT-2 and WC-ACCT-5 say how
  `--profiles` fits the profile rules, and a profile lock refuses `--profiles all`. The flag registry has `--profiles`.
  The owner ruled it; cli-core does not build `--profiles` yet.
- **The handbook names the MCP server `mcp serve` and has no `mcp --revoke` exception.** The
  [MCP](docs/standards/mcp.md) and [Lifecycle](docs/standards/lifecycle.md) pages say `mcp serve`, `mcp serve --http`,
  `mcp serve --permission`, `bot mcp serve` and `mcp revoke`, as cli-core 0.463.0 builds them.
  [WC-CMD-6](docs/standards/commands.md#wc-cmd-6--give-one-action-or-one-report-one-leaf-command) no longer lets
  `--revoke` stay an option: forgetting every browser login is the `mcp revoke` command. A CLI with its own server
  (drive, memo, zoom) moves to the same shape.
- **A lint baseline entry for `serve` or `revoke` goes stale, and `cli-dev lint` fails on it.** cli-core lists
  `bot mcp serve`, `mcp serve`, `mcp revoke` and `replies consents revoke` in `lint/baseline/unknown-verb.json`;
  tg-cli and max-cli list `replies consents revoke`. Remove those entries in the same change that takes this version.
- **The HTTP MCP server rule covers every CLI that offers `mcp serve --http`, not only the messenger CLIs.**
  [WC-MCP-12](docs/standards/mcp.md#wc-mcp-12--an-mcp-server-over-http-follows-the-same-permissions-and-short-lived-logins)
  now applies to cli-template and every CLI made from it, which have offered `mcp serve --http` with no rule over it.
  The template already follows it; a CLI that changed its copy of the HTTP server checks it against the rule.

### Fixed

- **`cli-dev audit` compares gcal only on the commands it already shares with every CLI, for now.** cli-base 0.64.0
  put gcal into the `all` parity group, and gcal's release audit then blocked on 20 `same-path-contract` differences
  in `doctor`, `mcp`, `search` and `skill` that already exist among the other six published CLIs and that gcal
  cannot remove alone (gcal-cli#13). gcal leaves `all` and has its own group, `gcal-shared`, with every CLI over
  `commands`, `upgrade`, `notes` and `meetings`. It rejoins `all` once tg, max, wa, drive, zoom and memo release on
  cli-core's shared `mcp serve`, `doctor` and `skill` ([#390](https://github.com/WireCatLabs/cli-base/issues/390)).
  The other CLIs' audits are unchanged: a path is compared across every member of every group that covers it.

- **`cli-dev bundle`'s loader finds a server after a flag: `<cli> personal --read-only mcp serve`.** It looked for
  `serve`, `watch` or `mcp` in the first three words of the command, and since cli-core 0.463 named the server
  `mcp serve`, a flag before it pushed `serve` to the fourth word. Such a server loaded no chunks ahead and could fail
  after an in-place upgrade (measured on drive: 91 of 138 chunks loaded, instead of 138). The loader now skips flags
  and looks at four words. Rebuild a CLI with this release to take it.
- **The handbook no longer contradicts itself on gcal's audit findings.**
  - WC-OUT-8 and WC-OUT-14: an answer with `meta.complete: false` is an answer on stdout, also after a non-zero
    exit; only a run with no answer prints one JSON error with stdout empty.
  - WC-CMD-10 names `--max-pages` a `budget` option, not a paging one, and says why the calendar `--id` exists beside
    `--operation-id`; gcal's `events create`, with `--id` and no `--operation-id`, is a listed gap. WC-CMD-11 lists `--duration-minutes` as a known gap until the vocabulary has
    `--duration <duration>`.
  - WC-REL-16 says `packContents` checks the pack against the list it is given, so a check that passes the `files`
    list itself cannot fail on a wrong list; the fix belongs in cli-template.
  - WC-TIME-5 matches an all-day event by local dates, not UTC moments; cli-core's event filter is a listed gap.
  - WC-ARCH-3 counts generated API types as vendor types, WC-ARCH-5 and WC-ARCH-6 cover calendar CLIs, and
    WC-ARCH-21's example is gcal's real provider entry.
  - WC-TOOL-16 puts a word waiting for the vocabulary in `lint/overrides.json` with a link and a date, never in the
    baseline. The [Documents](docs/standards/docs.md#wc-doc-3--every-document-states-current-facts-rewrite-a-wrong-sentence-in-place)
    rule on current facts sends a false template-owned file to cli-template.
  - WC-DATA-3 makes a calendar entry's `external_id` unique per calendar, WC-STORE-3 lists the calendar areas as not
    bound, WC-TEST-12 says what a reason names, and WC-TEST-14 counts the shared store as local state.
  - The "who follows" lists name gcal.

- **The handbook's pages on the template match cli-template 0.9.0.** The [Kit surface](docs/standards/kit-surface.md)
  table lists `LOCAL_WRITE` and `revokeAll`, which the template now imports, and counts imports loaded on demand.
  [New CLI](docs/standards/new-cli.md) says the MCP server has three tools that reach every command, not a tool for
  every command.
- **The handbook says where a lint violation that a shared package forces goes, and which cli-core files are not a
  CLI's local state.** [WC-TOOL-16](docs/standards/toolchain.md) puts such a violation in the CLI's lint baseline
  until the shared package catches up.
  [WC-TEST-14](docs/standards/testing.md#wc-test-14--check-the-upgrade-from-the-previous-published-version) names
  the update check, MCP logins and lock files that only cli-core writes as outside the upgrade contract; tests still
  keep them in the sandboxed home.

## 0.64.0 — 27.10.2026

### Added

- **`cli-dev bundle --bin dist/bin/<cli>.js` builds the published bin as an esbuild bundle, the way tg-cli 0.100.0
  ships.** It moves tg's `scripts/bundle.ts` into cli-base so every CLI builds the same way: code splitting that keeps
  each lazy `import()` lazy; `import.meta.url` and run-time package lookups that stay at the original module's place
  in the CLI, cli-core and cli-base; CommonJS named exports for a dynamic `import("yaml")`; kept names; native and
  by-name packages left outside. The bin becomes a loader that answers `--version`, turns the compile cache on and,
  under `serve`, `watch` and `mcp`, preloads every chunk so a running server survives an in-place upgrade. The build
  fails when a bundled module would look in the wrong place. Add `esbuild` (an optional peer, `^0.28.0`) as a
  devDependency and name the CLI's own outside packages with `--external`. The rule is
  [WC-LAY-10](docs/standards/layout.md#wc-lay-10--ship-the-bin-as-a-bundle-that-cli-dev-bundle-builds).
- **WC-PERM-22 on the [Permissions](docs/standards/permissions.md) page: a CLI that is not a messenger declares its
  own permission keys and defaults with cli-core's `commandPermissions`** (cli-core 0.450.0). It says how such a CLI
  keys its commands, picks built-in defaults for what its writes do, and runs writes through the read-only lock and the
  write guard. The example is a calendar: event writes ask, deleting a whole series and mailing attendees are denied
  until the owner allows them. The page covered messenger CLIs only, and WC-PERM-6's "ask only before what cannot be
  undone" read as if it applied to a calendar too; it now says it is the messengers' list. drive, zoom and memo do
  not declare `commandPermissions` yet; the rule names them as known gaps.
- **`cli-dev audit` compares gcal (`@wirecat/gcal-cli`, the Google Calendar CLI) in the `all` parity group**, next to
  tg, max, memo, drive, zm and wa, so its shared root commands are held to the same options and summaries. A run
  without gcal's command tree skips it, as before; the weekly audit adds it once gcal is published on npm.
- **The command vocabulary has the words a calendar CLI needs.** Verbs `unsync` (stop syncing a thing; what is
  stored stays), `review` (list what waits for the owner's decision) and `resolve` (settle one such thing with the
  owner's choice); collections `calendars`, `events` and `people`. `events` was only a view word, so a command group
  named `events` was reported by `unknown-resource`.
- **The vocabulary has the flags and the verb of calendar writes** (cli-core's `events create | update | delete |
  respond`). Flags `--end-time`, `--start-date`, `--end-date`, `--location`, `--attendee` (repeat it for more),
  `--id` (the id a create is made with) as `value`; `--calendar` and `--series` as `target`; `--no-notify` as `mode`.
  `--notify` now means telling the people a change concerns — a chat's members or an event's attendees. Verb
  `respond` (answer an invitation). Without them `option-role` and `unknown-verb` reported every calendar CLI's
  write commands.
- **The vocabulary has the words of free/busy and repeating events** (cli-core's `calendars busy` and
  `events create | update --repeat`). View `busy` (when calendars or people are taken, without what takes them);
  flags `--repeat <rule>` (an RFC 5545 rule) as `value` and `--hours <from-to>` (the working hours to look in) as
  `target`. gcal-cli overrides the four lint reports they cause until it takes this release.

- **`requestSchema(operation, definitions)` in `@wirecat/cli-base/codegen` builds the JSON Schema of a generated
  operation's request body**, every referenced definition under `$defs`, or returns `null` when the operation takes
  no body. drive-cli and gcal-cli each kept an identical copy for `api show`. Pass a manifest operation and the
  `definitions` that `definitionsGenerator` wrote.

### Changed — may break callers

- **A lint baseline entry or override for a word that is now in the vocabulary goes stale, and `cli-dev lint` fails
  on it.** This release adds `unsync`, `review`, `resolve`, `calendars`, `events` and `people`. zoom-cli lists
  `events` in `lint/baseline/unknown-resource.json`; gcal-cli lists `calendars`, `events`, `people`,
  `calendars unsync`, `links review` and `links resolve` in its baseline; drive-cli overrides `unknown-verb` for
  `comments resolve`, and cli-memo for `search people`, in `lint/overrides.json`. Remove those entries in the same
  change that takes this version.
- **The calendar write words make gcal-cli's write baseline stale too.** Its `lint/baseline/option-role.json` (20
  entries under `events create | update | delete | respond`) and `events respond` in `unknown-verb.json` go stale
  with this release; remove them when gcal takes it. No other CLI's baseline or overrides on `main` name these words.
- **The free/busy and repeat words make four of gcal-cli's overrides stale.** `lint/overrides.json` names
  `calendars busy` (`unknown-verb`), `calendars busy --hours` and `events create | update --repeat` (`option-role`);
  remove them when gcal takes this release.

- **`describeAlone` is no longer exported from `@wirecat/cli-base/commands`.** It was made public by accident in
  0.62.0; it is a helper of the shared-command check and only works with a map kept for one check. No known caller
  imports it. Describe a whole tree with `describeProgram` instead.

### Fixed

- **Handbook corrections from gcal-cli's first-release audit.**
  - The Toolchain, CI, Security, Testing and Store pages listed "the ten repositories" and "the six CLIs" without
    gcal. They now say "the WireCat repositories": every WireCat CLI, a new one from its first commit, and the shared
    repositories. `gcal-cli` is a known repository name for "Enforced by".
  - WC-SECR-4 said the keyring service is the command's name. It is the CLI's app name (`max-cli`, `gcal-cli`,
    `cli-memo`), as cli-core passes it.
  - WC-REL-16 says what a CLI's package `files` holds: `dist`, `skills`, `README.md`, `LICENSE` and what the CLI
    reads or runs after install (`scenarios`, `install`, notices); `CHANGELOG.md` may ship. Never `src/`, tests,
    scripts, workflows, `bin/release`, `config/`, `lint/`, `contracts/` or `template.json`.
  - WC-REL-11 names its one exception: a package's first version, published by the owner with `bin/release --local`,
    since npm sets a trusted publisher only for a package that exists. Step 2 of
    [New CLI](docs/standards/new-cli.md) says the same.
  - [New CLI](docs/standards/new-cli.md) says which copied files a CLI rewrites (seeds) and which it leaves to
    cli-template (template-owned), and that a template-owned page wrong for the CLI is fixed in cli-template.
  - "Done when" told authors to add a new CLI's shared audit findings to `audit/baseline`, which has not accepted
    them since cli-base 0.51.0. It now says to fix each one, or declare an exact difference in the parity group.
  - WC-CI-8 says the fresh-agent audit is given the pinned cli-base workflows.
  - WC-TEST-12 has one exception: commands generated from an API description share one reason that names an
    options-against-the-snapshot test and a test that drives a generated command through `run()`.

- **`syncDiscovery` writes the same snapshot for the same revision of a Google API.** Google serves one revision with
  its object keys in a different order on each download, so two syncs gave different files, hashes and generated
  code. The snapshot is now the parsed document with its keys sorted and 2-space indentation; values and array order
  are unchanged. `sha256` is stable; `sourceSha256` is still the hash of the bytes Google served, so it can change
  between syncs. The first sync after upgrading rewrites each snapshot once, and `pnpm generate` then reorders the
  generated types, schemas and manifest once.
- **`skill show` now names every agent `skill install` serves: Claude Code, Codex, Gemini CLI, OpenClaw, and Hermes
  on request.** Its help named only the first three, so OpenClaw and Hermes users could not tell the skill was meant
  for them.
- **The [CI](docs/standards/ci.md) page lists the monthly cron minutes WireCat repositories already use**, under
  WC-CI-9, and [New CLI](docs/standards/new-cli.md) step 3 points to it. Finding a free minute meant reading
  `monthly.yml` in every repository. A new CLI adds its minute to the list in the same pull request that joins the
  parity groups.
- **The [Kit surface](docs/standards/kit-surface.md) page lists every cli-core and cli-base export cli-template
  0.7.0 imports**, among them the ones for MCP over HTTP: `mcpServerCommand`, `serveOverHttp`, `httpLockFile` and
  the rest. The page left them out, so a change to them would not have been seen as one that reaches every new CLI.
- **[New CLI](docs/standards/new-cli.md) lets the fresh audit agent read the cli-base workflow files a CLI's
  workflows pin.** WC-CI-8 tells an audit to read them, but the audit was limited to the handbook and the
  repository. A release audit prompt kept in a CLI repository needs the same change.
- **WC-TEST-5 on the [Testing](docs/standards/testing.md) page says that a test may wait for a local process or
  server it started**, polling with a timeout shorter than the test's own; a fixed sleep is still not allowed. It
  was unclear whether such a wait counts as waiting for real time.
- **WC-CMD-6 on the [Commands](docs/standards/commands.md) page names `mcp --revoke` as an exception.** The rule says
  an option never turns a command into a different action, and `--revoke` does: it forgets every browser login
  instead of starting a server. The owner kept it an option on `mcp` because it belongs with the HTTP server's login
  state. No other option gets this exception.
- **The handbook's examples start `gcal-cli` with the command `gcal`, not `cal`**, the system calendar program on macOS
  and many Linux systems. A CLI named after it would shadow it.

## 0.63.0 — 27.10.2026

### Added

- **`@wirecat/cli-base/codegen` reads Google Discovery documents: `adaptDiscovery`, `syncDiscovery` and
  `readDiscovery`.** A Google CLI no longer keeps its own copy of the Discovery adapter and the `spec:sync` script.
  `adaptDiscovery` takes `exclude` (method id → reason) for methods a CLI cannot serve, such as a `watch` that needs a
  public webhook, and returns each service's `rootUrl` and `servicePath` for a CLI that calls Google with `fetch`.
  Effects come from the HTTP verb only: correct a POST that reads, or a method that deletes, with `generate`'s
  `overrides`. `syncDiscovery` writes the downloaded bytes unchanged and every provenance field, including
  `sourceSha256` and `normalization`.

## 0.62.0 — 26.10.2026

### Added

- **`describeAlone(command, known)` describes a command as if it had no parent, reusing what `known` already holds.**
  The shared-command check uses it to describe each command once per pass. Keep `known` for one pass only: a map kept
  longer returns descriptions of commands that have since changed.

### Fixed

- **The shared-command check describes each command once per pass, not once for itself and again for every group
  above it.** It runs when a shared command is built and before each command runs, so every command of every CLI paid
  for it: about 60% of tg's setup, even for `tg --version`. On tg's real program one check now takes about 5 ms
  instead of 11, building the program about 35 ms instead of 46, and a warm `run(["--version"])` about 30 ms instead
  of 47 ([measurement](https://github.com/WireCatLabs/cli-testing/blob/main/performance/cli/shared-contract-check/README.md)).
  The check still covers every protected subcommand, with the same errors and overrides, and `sharedContracts` returns
  the same contracts as before.

## 0.61.3 — 26.10.2026

### Fixed

- **Handbook corrections from the cli-template 0.6.0 audit.** [CI](docs/standards/ci.md): the shared `node-ci.yml`
  runs a CLI's contract, leak, version, generate, test matrix, docs, package and command lint steps itself with
  `cli: true`; the repository's `ci.yml` names a step it cannot run yet in `skip` and puts only extra checks in
  `checks`. The page used to say the repository listed those steps in `checks`.
  [Architecture](docs/standards/architecture.md): a command may fall back to `process.env` when the environment leaves
  `env` unset, as in `environmentOf(this).env ?? process.env`; the two rules on the command environment no longer
  disagree. [Testing](docs/standards/testing.md): tests that only read may share a profile; a test that writes config
  or the store uses its own profile or undoes the write in a `finally` block. The upgrade check defines local state:
  data the CLI's own code writes and reads back, not cli-core's config file and run records.
  [Documents](docs/standards/docs.md): an empty `## Unreleased` is not kept, and a developer page anchors claims about
  behaviour, measurements and findings, not instructions. [New CLI](docs/standards/new-cli.md): the copy tool under
  `kit/` follows the rules for code and the repository but not those for a CLI's commands and runtime, and the
  `CLIDEV_` prefix is a placeholder like `clidev`. The repository lists on the CI, Toolchain, Security and Documents
  pages now include cli-template.

## 0.61.2 — 26.10.2026

### Fixed

- **A failing test shard in `node-ci.yml` names the failed test.** With `test-shards` above 1, each shard wrote only a
  blob report, so its log said a shard failed but not which test; the shard now also prints Vitest's default report
  and a GitHub annotation with the test's file and line. Its blob report is uploaded even when its tests fail, so it
  can be downloaded from the run. The `coverage` job still fails when any shard fails. A caller gets this when it moves
  its `node-ci.yml` pin to the release that carries it; a caller without shards already had both from Vitest's
  defaults.

## 0.61.1 — 26.10.2026

### Fixed

- **The `--record` flag's meaning says what a run keeps now.** It read "keep this run under runs: ids and timings,
  never content", which stopped being true when a run started keeping the command line as typed. It now reads cli-core
  0.440.0's help line: "keep this run, with the command as typed and secrets hidden; record_input false leaves the
  typed words out". cli-core's option catalogue picks it up at its next cli-base bump.
  [Lifecycle](docs/standards/lifecycle.md#runs) also says how a CLI with a program of its own hands cli-core the
  words it parsed, without which its runs keep no command line.

### Security

- **The secret-handling rule lists what a run record hides by content.** Besides secret-named flags, a URL password
  and a long opaque string, cli-core finds a token of a known format, a `Bearer` or `Basic` credential, the value of a
  secret-named `name=value` pair and a random-looking string of 20 or more characters inside any typed word, and the
  same in a kept error message (`WC-SECR-1`).
- **`release-checks.yml` runs CodeQL action v4.39.1, pinned by its commit.** It was pinned to the `v4` tag object,
  which still pointed at v4.38.3. A caller gets the newer analysis when it moves its `release-checks.yml` pin to the
  release that carries this.

## 0.61.0 — 26.10.2026

### Changed — may break callers

- **A run record keeps the command line as typed**
  ([Security](docs/standards/security.md#wc-secr-1--private-data-and-secrets-never-reach-a-log-a-fixture-or-a-committed-document)).
  The handbook said a run record never holds message text; a run's `argv` now keeps the words typed, so the owner can
  read back what was run. A secret stays hidden: an option or argument marked with cli-core's `secretInput(...)`, one
  named for a token, password, secret, credential, cookie, authorization or API key, a password in a URL, a long
  opaque string. `record_input: false` in a CLI's config masks as before. A CLI's tests that assert a typed marker is
  absent from its run folder now look outside `argv` ([Testing](docs/standards/testing.md)), and a CLI's own document
  that says its run log hides what was typed needs the same change.

## 0.60.0 — 26.10.2026

### Added

- **`node-ci.yml` takes `test-shards` (2 to 8) to run `test:coverage` on that many runners.** The `check` job then
  skips the tests; `test (i/n)` jobs each run one Vitest shard with the blob reporter, and a `coverage` job merges
  them and enforces the coverage floor of the repository's Vitest config. Each shard runs with the floor at zero,
  because one shard alone covers a fraction of the code. `coverage` fails, rather than being skipped, when a shard
  fails, and when fewer reports than shards arrive. A repository that requires its tests to pass adds
  `<job> / ci / coverage` to its required checks. With `cli: true`, `test:matrix:check` moves from `check` to
  `coverage` and reads the shards' argv logs joined. Default 1: the tests stay in `check`, as before.
- **Before 1.0.0, a release with a breaking change raises the minor version**
  ([Releases](docs/standards/releases.md#wc-rel-7--versions-are-xyz-before-100-a-breaking-change-raises-the-minor)).
  A section with an entry under "Changed — may break callers" or "Removed", or a new feature, raises the minor; only
  fixes and document changes raise the patch. npm's `^0.x.y` takes every patch of that minor, so a patch must not
  break anyone. The rule used to allow a breaking change in a patch release.

### Fixed

- **Handbook corrections from the cli-template 0.1.8 audit.**
  [Kit surface](docs/standards/kit-surface.md) lists every cli-base and cli-core export the template uses, in `src/`
  and `scripts/`, including `privateFiles` and `profileFree`, and the config files it extends.
  [Toolchain](docs/standards/toolchain.md): the `engines` example is `^22.16.0 || >=24`, as cli-core and cli-template
  pin it; `tsconfig.test.json` extends the shared test config last and sets no `exclude` of its own, since the shared
  file already sets `"exclude": []`; the spell check covers `README.md` and every user page in `docs/`.
  [Style](docs/standards/style.md): a cast may stay only if it was on `main` on 17.10.2026, when the rule against
  casts came in. [CI](docs/standards/ci.md) says where an audit finds the shared workflows CI runs: at the commit
  pinned in the repository's workflow files, not in the npm package.

## 0.59.0 — 26.10.2026

### Added

- **`skill install --for hermes` gives Hermes Agent the skill, and `skill status` reports what Hermes reads.** It writes
  the `~/.agents/skills` copy, then adds that folder to Hermes's `skills.external_dirs` through Hermes's own
  `hermes config set`, keeping every folder already listed. When Hermes is not on PATH or refuses, it copies the file
  into `$HERMES_HOME/skills/<app>/` and says why; with neither `hermes` on PATH nor a Hermes home folder it fails
  with `not_found` and writes nothing. `--for all` stays Claude Code and `~/.agents/skills`: it is the
  default, and a bare `skill install` must not change another program's settings. `skill status --json` gains
  `hermes: { path, installed, state, via }` beside `targets`, which keeps its two entries. It runs
  `hermes config get` only when `HERMES_HOME` (else `~/.hermes`) exists, so a test with a temporary `HOME` starts no
  Hermes unless its environment sets `HERMES_HOME`.

## 0.58.0 — 25.10.2026

### Changed — may break callers

- **The release lock file is now `wirecat-release-<package>.lock`, not `leemour-release-<package>.lock`**
  (`WC-REL-3`, [Releases](docs/standards/releases.md)). The shared standards no longer carry one person's account
  name. It is still one lock per npm package. A repository picks the new name up at its next standards sync from
  community. During the rollout two names never guard the same package: each package is released from one repository,
  and every `bin/release` checks out a fresh `origin/main` before it takes the lock, so all checkouts of a repository
  use one name. The one exception: a release that already holds the old lock when that repository's sync merges, and
  a second one started after it. Do not merge the sync while that repository is releasing. An old
  `leemour-release-*.lock` file left in `$XDG_RUNTIME_DIR` is harmless.
- **The shared spelling list no longer allows `leemour`**, in `config/wirecat/cspell.json` and in the
  `@wirecat/cli-base/cspell` preset. No repository spells the name in a checked page outside code or a link target.
  A page that does now fails `docs:spell`; put the name in backticks or in the repository's own `words`.

### Fixed

- **A `cli-dev lint` override's `owner` error names a neutral example, `@octocat`**, not the maintainer's handle.
- **The handbook no longer exempts cli-template from the README rule and the private vulnerability report rule**
  ([New CLI](docs/standards/new-cli.md#the-template-repository-itself)). Since cli-template 0.1.7 its README has
  "Why this template" and "Main features", and `new` writes the CLI its own README. Its `SECURITY.md` and
  `docs/security.md` link cli-template, where a report about the template belongs, and `new` rewrites both links to
  the CLI's repository. Both rules now apply to the template as written.

## 0.57.1 — 25.10.2026

### Added

- **Four handbook rules for what cli-core has built since the Wave 3 design.** `WC-SECR-22`: a CLI that signs in
  with OAuth uses `@wirecat/cli-core/oauth`. `WC-SECR-23`: meeting passcodes and the query of a join link never reach
  the store. `WC-DATA-8`: a file joins a document by its place, then by the content of exactly one document.
  `WC-DATA-9`: a calendar entry joins an event by fixed rules, and a deleted one keeps its past. `WC-DATA-6` names
  the link log, the review list and the join by address. They were listed as "not built yet"; cli-core releases
  them, so the pages now state them as rules. What is still planned: a CLI's own SQLite file, and two persons with one
  address going to the review list.

### Changed — may break callers

- **Pretty output colours with `node:util` `styleText`, and `picocolors` is no longer a dependency.** One less package
  in every CLI's install; the escape codes for dim, bold and cyan are the same. Colour still follows the `color`
  option alone, never the state of `process.stdout`. A CLI that imported `picocolors` through cli-base's install
  must now depend on it itself.
- **The shared standards are re-adopted from community: Biome 2.6, markdownlint-cli2 0.24.0, cspell 10.4.0,
  lefthook 2.2.2 and pnpm 11.28.8** (`config/wirecat/`). Biome 2.6 formats and lints Markdown by default, without
  GitHub tables, so the shared `biome.base.json` now turns Markdown off and leaves it to markdownlint. This
  repository pins Biome 2.6.3, as cli-core does. A CLI that adopts the new standards needs the same pins.

### Fixed

- **The handbook says which rules cli-template keeps and which it is exempt from by design**
  ([New CLI](docs/standards/new-cli.md#the-template-repository-itself)). Two audits of the template read the CLI
  rules as gaps where the template differs on purpose: its README and `SECURITY.md` are seeds that `new` fills in, and
  its copy tool is run by hand. Each exemption names its rule and reason; every other CLI rule applies to the template.
- **The monthly run takes a minute, not a day, and nothing checks it.** New CLI's third step said to pick a cron day
  and that CI rejects a placeholder; no check exists, and the template ships its own minute, 03:02 UTC. A CLI made
  from the template changes that minute by hand (`WC-CI-9`).
- **`WC-CI-8` says how the shared workflows' pin relates to the installed cli-base:** it does not have to match. The
  workflows run the repository's own scripts with its installed packages, and the rules that apply are those of the
  installed handbook.
- **`WC-ACCT-3` no longer assumes every CLI has `setup`.** With no profile on the computer, cli-core suggests `setup`
  only to a CLI that has it, and otherwise the typed command with a profile added.
- **Smaller corrections.** `WC-MCP-11` covers every kind of text from other people, not only messages. The
  changelog rule says a `WC-` rule id is not an internal id. `WC-TEST-1`, `WC-TEST-3` and `WC-STORE-14` say every CLI loads the
  shared test setup. `WC-TOOL-11` names all six grit plugins. A comparison page's `docs/compare.md` waits for its site
  page. A bare path under "Enforced by" is a cli-base file. Thirteen "Since" lines now name the release that first
  carried the rule, which is a published version in every case.

## 0.57.0 — 25.10.2026

### Changed — may break callers

- **`saveConfigFile` writes `config.json` as `0600`, owner-only, instead of `0644`.** A config names the owner's
  accounts, profiles and paths, and cli-core already created the first one as `0600` — so the first `config set`
  turned a private file into one every user on the computer could read. A save now replaces the file with an
  owner-only one, whatever mode it had. A folder that already exists keeps its mode; a CLI's `doctor` reports one
  others can enter. Watch for: anything that reads the config as a different user — a system-wide service, a
  container running under another uid, a second account sharing the file — can no longer read it after the next
  save. Run it as the owner, or give it its own config. Windows is unchanged: Node sets only the read-only bit there.

## 0.56.0 — 25.10.2026

### Added

- **`<cli> skill show --for claude|agents` prints the copy installed for that agent** instead of this version's
  SKILL.md, as text or `{ name, target, path, installed, content }` with `--json`. A host could show only the bundled
  copy and `skill status`'s version numbers, so it could not show what `skill install` would change; now it reads
  both and compares them. It reads only, fails with `not_found` and the install command when the agent has no copy,
  and refuses a shipped skill by name, which is never installed.

- **`removeStdioEntry` and `stdioEntryStatus` in `@wirecat/cli-base/mcp`** undo and read what `installStdioEntry`
  writes. A CLI could add itself to Codex or Claude Code, but not take itself out or say whether it is there, so a
  host such as WireCat Desktop had to read each client's configuration on its own. `removeStdioEntry(client, name)`
  runs the client's own `mcp remove`, for Claude Code with `--scope user` (the scope `add` uses), so a project's entry
  with the same name stays; a name the client does not have returns `removed: false`. `stdioEntryStatus(client,
  name)` returns `registered`, `missing`, or `unavailable` when the client is not installed. Both go through the
  client's `mcp get` first and refuse a name that is not letters, digits, `_` or `-`.

- **Every CLI keeps a run log: `WC-LIFE-15` and the `missing-run-log` lint rule**
  ([Lifecycle](docs/standards/lifecycle.md#wc-life-15--keep-a-run-log-through-cli-core-and-read-it-back-with-runs)).
  The handbook described what a log may hold but never required one, and drive, memo and zm shipped without a run
  log. `cli-dev lint` now fails a CLI whose command tree has no `runs list` or `runs show`, or no global `--record` or
  `--no-record`. With `--cli`, it also runs the built CLI once with an unknown flag, in a new empty home with none of
  the caller's environment but `PATH`, and fails when `runs list --json` then shows no failed run. A CLI without
  `runs` gets the finding on its next cli-base bump: register cli-core's `runsCommand(app)`, or baseline the
  finding with `cli-dev lint --write-baseline` until it does. The weekly cross-CLI audit lists it too.

- **`<cli> skill status` says whether the installed SKILL.md is current, for each agent.** It reads
  `~/.claude/skills/<appName>/SKILL.md` and `~/.agents/skills/<appName>/SKILL.md` and prints, per place, the absolute
  path, the version installed there (`null` when there is none) and a `state`: `current`, `stale` (older than the
  CLI), `missing` or `unversioned`. It writes nothing. A desktop app or a setup script could tell this only by reading
  the files itself. `skillStatus(app, env)` returns the same list, and the daily skill hint now decides from it, with
  the same outcome as before. A CLI on cli-core gets the command when cli-core picks up this release.

- **The collection noun `tables`: "the tables of the local store, with their kind, row count and size".** cli-core's
  `store tables list` uses it to answer which tables the shared archive holds, so a desktop app or an agent can see
  them without opening the file. `copies` keeps its narrower meaning, the tables a repair kept aside.

## 0.55.1 — 25.10.2026

### Fixed

- **`WC-ARCH-21` names the call that exists** ([Architecture](docs/standards/architecture.md)): a CLI registers its provider with `store.accounts.registerProvider(entry)`. The rule named a `registerProvider` import from `@wirecat/cli-core/store`, which cli-core 0.421.0 does not export.

- **`cli-dev changelog restore` no longer stops a release when the newest tag has no section of its own**
  ([releases standard](docs/standards/releases.md#wc-rel-15--fold-a-late-pending-section-into-the-unpublished-version-before-publishing)).
  A raise that renamed the previous section instead of dating `## Unreleased` leaves a tag whose changelog has no
  `## <version> — ` heading, and the command threw on every later `bin/release`. Nothing was released under that
  heading, so there is nothing to restore: the command now prints why on stderr and changes nothing.
  `restoreReleased` from `@wirecat/cli-base/release` returns `undefined` in that case instead of throwing; a
  changelog with no section for the tagged version still throws. A CLI that skipped the restore for this case can
  drop the skip and pin this version.

## 0.55.0 — 25.10.2026

### Added

- **`WC-STORE-5` is checked** ([Store](docs/standards/store.md)): the shared `no-sqlite-driver` lint plugin, now in every repository's `config/wirecat/`, refuses a CLI's import of a SQLite driver or `drizzle-orm` outside tests and tooling scripts. cli-core turns it off. `WC-ARCH-21` now says it is in the handbook since 0.53.0, the first release that carried it.

- **`cli-dev changelog restore --land` puts the newest release's notes back to what shipped**
  ([releases standard](docs/standards/releases.md#wc-rel-15--fold-a-late-pending-section-into-the-unpublished-version-before-publishing)).
  A pull request checked before a release and merged after it adds its entry to that release's section, though its
  code ships only in the next one, and no pull request check can see it. The command compares the newest tagged
  version's section with its text in the tag; when they differ, it restores the tag's text and moves each entry the
  tag lacks to the unreleased section, through a `chore(release): restore …` pull request. A CLI runs it at the start
  of `bin/release`, before the fold, so the entry lands in the version that ships it. Older sections are not
  compared.

### Changed — may break callers

- **The changelog guard fails a pull request that adds a line to a dated section with no tag yet**
  ([a released section is frozen](docs/standards/docs.md#wc-doc-20--a-released-section-is-frozen-and-a-new-entry-goes-under-an-existing-heading)),
  unless its title has the `release` or `changelog` scope. Between the release pull request and the tag, a rebase onto
  main puts a branch's new entries under the dated heading with no conflict, and when the release already runs
  without that branch the note ships under the wrong version. Put the entry under the unreleased heading:
  `bin/release` folds it into the dated version if it still publishes that commit (`chore(release): fold …`). A
  repository picks this up when it moves its `changelog-guard.yml` pin to this version.

### Fixed

- **The kit surface page links the two cli-template jobs** (cli-base's `template.yml`, cli-core's `parity.yml`), and
  the roadmap no longer lists "a new CLI from a template" as next: it is `npx @wirecat/cli-template new`.

## 0.54.0 — 25.10.2026

### Added

- **A Kit surface page in the standards** ([Kit surface](docs/standards/kit-surface.md)) lists the cli-base and cli-core exports that `@wirecat/cli-template` is built on. A change that makes a CLI change its code for one of them ships with a migration note here and with the template already updated, so `npx @wirecat/cli-template upgrade` brings it. Nothing changes in code.
- **The New CLI page starts with `npx @wirecat/cli-template new`** ([New CLI](docs/standards/new-cli.md)). It gives the command with every flag, the four steps that still need a person, and the same "Done when" checks. A CLI started by hand still passes the same checks.

### Changed — may break callers

- **The release lock is one per package, not one per machine** (`WC-REL-3`, [Releases](docs/standards/releases.md)). Two releases of the same package still never run at once on one machine, from any checkout or worktree; releases of different packages now run side by side. The lock is `leemour-release-<package>.lock`, named from `package.json`, so a `package.json` without a name refuses the release. A CLI picks this up by re-running community's `adopt-standards.py --only release-lock`; until then it keeps the old shared lock.

## 0.53.0 — 25.10.2026

### Added

- **A rule for the provider registry** (`WC-ARCH-21`, [Architecture](docs/standards/architecture.md)): a CLI registers its provider in the store on every run, and a row whose provider no one registered is skipped, never searched as messages. It matches cli-core's stored registry. The Data model, Store and Security pages also list what the approved Wave 3 design adds and is not built yet: files, calendars, contacts by address, one link log and review list, a CLI's own SQLite file, and the sign-in module. The Data model page now names the attendee table `calendar_entry_participants`, lists `meeting_participants` among the known gaps, and names cli-core's schema test as the check of `WC-DATA-2` to `WC-DATA-4`.

### Changed — may break callers

- **Every handwritten list needs a query declaration.** The command lint checks lists that lack answer metadata too. Release this with the matching cli-core list-query changes and consumer updates.

## 0.52.0 — 25.10.2026

### Added

- **`cli-dev audit --groups <file>`** compares the CLIs by the parity groups in that file instead of `PARITY_GROUPS`. The file is a JSON list in the shape `defineParityGroups` takes (`name`, `members`, `covers`, `differences`) and is checked the same way; a bad file stops the run with exit 2 and names the file. A CLI outside WireCatLabs keeps this file in its own repository and lists itself next to our CLIs, with no pull request here. `--differences` still adds to the groups in use, so with both flags it adds to the file's groups. Without the flag nothing changes.
- **`cli-dev <command> --help`** prints the usage, as `cli-dev --help` does, instead of failing on an unknown option.

- **A data-model page in the standards** (`WC-DATA-1` to `WC-DATA-7`, [Data model](docs/standards/data-model.md)). It says which records cli-core owns and which stay private to a CLI, keeps a source's records (a calendar entry, a Drive file, a mail contact) apart from the owner's entities (an event, a document, a person), puts every provider id in `external_id`, lists the standard field names, and makes every link record how it was made, with no link when two candidates tie. Nothing changes in code; older tables follow the rules when they next change.

## 0.51.1 — 24.10.2026

### Fixed

- The shared vocabulary recognizes `--draft` as a switch that saves text for review without sending. Enabling an adapter’s draft capability no longer creates an unknown-option-role lint failure.

### Removed

- **No wait between releases and no weekly limit on breaking changes** (`WC-REL-8`, [Releases](docs/standards/releases.md)). A messenger CLI no longer waits two hours after its last version, and a shared library may ship a change that makes the CLIs change their code at any time. `WC-REL-9` is merged into `WC-REL-8`. The release lock stays. Nothing changes in code.

## 0.51.0 — 24.10.2026

### Added

- **Comparison pages live in the site repository, and our marks are re-checked at each release** (`WC-CMP-11`, [Comparisons](docs/standards/comparisons.md)). The page is written in `cli-docs` (wirecat.dev) because a comparison changes when other tools change, not when we release; the CLI repository keeps a short `docs/compare.md` that links to it. The release report lists the compare page as checked. Nothing changes in code.

### Changed — may break callers

- **Shared command contracts require explicit overrides before host edits.** `sharedCommand`, `assertSharedContracts`, `overrideSharedContract` and `customizeSharedCommand` live in `/commands`; original definitions and exact accepted edits remain available for audits. Independent shell replacements must supply static, exact before/after declarations; a new Core default or a changed provider builder fails until those declarations are reviewed. Provider additions are allowed; inherited subcommands cannot disappear silently. `/commands` now loads Commander at runtime.

- **Cross-CLI contract drift cannot be accepted through a lint baseline.** Declare intentional differences with
  their exact expected values and a specific reason; a changed or stale exemption fails. `audit --complete`
  collects actual schemas and error reasons from `commands info --json` and refuses missing coverage. Canonical capability manifests and validated inherited definitions distinguish explicit provider variants from drift. Global
  options satisfy matching command-local controls, so their placement alone is no longer a divergence.

### Fixed

- **Complete audits keep runtime availability separate from static contracts.** A currently denied or available command retains the same protected grammar and output definition.

- **Command lint distinguishes list filters from computation and output controls.** Ranking weights, timezone, output context and byte pagination remain controls even when an answer exposes similarly named fields; singleton targets are not list filters. Native query fields and id/time filtering remain checked.

## 0.50.4 — 24.10.2026

### Added

- **The shared vocabulary covers knowledge-work resources and receipt delivery.** Registers agents,
  reminders, key documents, evidence answers and the mail archive, with distinct assignment, decision reversal,
  evidence invalidation and receipt acknowledgement actions. Registers the four missing stored meeting
  selector ID flags with target roles. Existing canonical verbs still replace overlapping Memo spellings;
  forum `--topic <id>` keeps its existing meaning, while meeting tags/topics use native query terms.

- **A standard for comparison pages** ([Comparisons](docs/standards/comparisons.md), `WC-CMP-1` to `WC-CMP-10`). A CLI's `docs/compare.md` compares it with the tools a reader would pick for the same job, lists user tasks rather than implementation details, always has an "Agents and safety" group and says where another tool is better (owner, 2026-10-24). Nothing changes in code.

### Fixed

- **Denied commands remain discoverable.** The MCP and permission standards require current availability metadata instead of hiding denied commands. CLI help retains the same capabilities; execution still enforces the permission. This records the owner's discovery rule for every CLI.


- **`sync` covers a two-way mirror.** The vocabulary's meaning of `sync` now says a mirror syncs both ways, so drive's `mirrors sync`, which also writes changes back to Google, uses the verb as defined (owner, 2026-10-24). Nothing changes for one-way syncs.

- **Release checks reject high production dependency findings and audit a fresh npm resolution.** The lockfile-only
  critical gate missed high findings and newer transitive resolutions. Update the reusable workflow pin to adopt
  the checks; fix high findings before releasing. Package packing and resolution disable lifecycle scripts.

## 0.50.3 — 23.10.2026

### Added

- **The vocabulary has `press` and `app` for a messenger's bot buttons.** Verb `press` (press a button under a bot's
  message; the bot sees who pressed it), the owner's word for it (2026-10-23), and view `app` (a bot's mini app: the
  address that opens it). tg and max mount `messages press` and `chats app`, so `unknown-verb` stops reporting them;
  a CLI whose baseline lists them sees "stale baseline entry" and removes the lines.

## 0.50.2 — 23.10.2026

### Added

- **The vocabulary has the words a messenger's bot commands use.** Verbs `answer`, `action` and `watch`; views `me`
  and `between`; resources `callbacks`, `webhooks`, `templates`, `media` and the singular `auth`; flags `--secret`
  (which secret beside a bot token to keep) and `--store-token`. The owner approved them for the shared bot commands
  tg, max and wa mount, so `unknown-verb`, `unknown-resource` and `option-role` stop reporting those commands. A CLI
  whose baseline lists them sees "stale baseline entry" and removes the lines.

- The messenger vocabulary names sign-in sessions, cached metadata, conversations, analysis work and statistics views precisely. Decryption and retry keep distinct meanings; model categories and alternate spellings still use existing words in command migrations.

- The flag vocabulary distinguishes analysis and embedding providers, recorded-consent identities, tag ownership claims, stored-answer models and saved reply-template policies. It also declares the disappearing-message duration, admin-only chat settings, photo removal and sticker-file input with explicit roles.

## 0.50.1 — 23.10.2026

### Fixed

- **Joined-path hints can retain a profile.** `refuseJoinedPath` accepts an optional display prefix so hosts can preserve the caller's profile in the corrected invocation. Existing two-argument calls stay valid.
- **Skill commands have concise summaries.** Detailed installation paths remain in their descriptions, while help and discovery show short task names.

- **Secret checks follow the checked revision.** Shared CI, security and release checks scan its complete reachable history. An unrelated fetched branch can no longer fail a clean pull request.

## 0.50.0 — 22.10.2026

### Changed — may break callers

- **The shared scripts TypeScript configuration checks `vitest.config.ts`.** Consumers extending it now
  catch type errors in their test-runner configuration alongside scripts; fix newly reported errors before upgrading.

- **The handbook clarifies JSON previews and local release validation.** A dry-run preview uses the item
  envelope; local releases must run coverage, engine, contract and security checks, with the npm token
  available only to publishing. Command discovery remains a bare document.

### Added

- **`adaptOpenApi` reads an OpenAPI 3.0 or 3.1 document into the codegen model.** It moved here from max-cli because
  whatsapp-cli needs it too for Meta's Cloud API file. Beyond what max-cli's copy did, it resolves `$ref` parameters,
  drops the `Authorization`, `User-Agent`, `Content-Type` and `Accept` header parameters (the
  HTTP client sets them), reads `oneOf` as a union, `const` and a typeless `enum` as their type, `type: [T, "null"]`
  as nullable, and an array with no `items` as any item. A body that is multipart or a form keeps that in the new
  `ApiBody.contentType` and manifest `request.contentType`; a multipart body with a file wins over a JSON one. A body
  typed only from sample values gets `confidence: "example"`. A path with no `operationId` is skipped instead of
  refused, since Meta uses one to describe its webhook payload. It still stops on anything else it does not
  understand, now under the name `OpenApiError`. Parse YAML yourself and hand it the plain object.
- **One subtype may belong to two discriminated schemas, or to one schema under two values.** The generated type and
  schema accept each value that selects it (`"unsupported" | "unknown"`); before, generation stopped. Meta's sent and
  received message unions share `TextMessage` this way.

- **Release checks can audit Go dependencies for reachable vulnerabilities.** Set `govulncheck: true` and
  `go-version-file` to the module's `go.mod` path. The audit uses that module's Go version and runs in its
  directory; it stays off for existing callers.
- **The weekly cross-CLI audit includes WhatsApp.** Its latest published command tree joins the checks for
  required commands, shared option meanings, answer shapes and error reasons.

## 0.49.0 — 21.10.2026

### Added

- **`parseLucene` can read a phrase's distance.** With `{ proximity: true }`, `"a b"~3` parses as a phrase predicate
  with `slop: 3`, and `queryNodeSchema` accepts `slop`. Meeting search needs it for words spread over neighbouring
  transcript lines, and a caller that turns it on says what the number counts. Without the option `~` is still
  `query.unsupported-operator`, so messages and lists see no change. A distance that is not a whole number is
  `query.invalid-syntax`; `word~2` (fuzzy) stays unsupported either way.

## 0.48.0 — 21.10.2026

### Changed — may break callers

- **The handbook has a Time page, and the shared CI runs tests in `Asia/Vladivostok`.** Every time is stored and
  exchanged in UTC; a zone is applied only where a time with no zone comes in and where a person reads one
  ([`docs/standards/time.md`](docs/standards/time.md), `WC-TIME-1`…`6`). `WC-OUT-13` now asks for ISO 8601 ending
  in `Z`, not any zone. `node-ci.yml` sets `TZ=Asia/Vladivostok` for `test:coverage`, so a test that passed only
  because CI ran in UTC fails. What to watch for: a repository that moves its `node-ci.yml` pin to this release may
  see tests fail that read or print local dates; those are the bugs the Time page names.

### Added

- **`wallTime(value, zone, span)` in `@wirecat/cli-base/query`** reads a time with no zone (`2026-10-21T16:03`,
  optional seconds) as the moment it names in an IANA zone, whatever the process zone. A local time that daylight
  saving skips or repeats is refused with `validation_error`, never guessed. It is the input edge `WC-TIME-3` asks
  for; cli-core's `--since-time` and `--at-time` parsers are to move onto it.
- **`zonedMoment(value, zone, span, { end? })` in `@wirecat/cli-base/query`** reads a typed date or time the way
  `WC-TIME-3` and `WC-TIME-5` ask: a zone the value names wins, a time without one is read in `zone`, a date alone is
  local midnight, or with `end` the last millisecond of that local day.
- **`meta.timezone` and `meta.window`** are allowed in every envelope: the zone a time without one was read or shown
  in, and the UTC `{ since?, until? }` a date filter used.

### Fixed

- **`fakeClock(startMs).now()` starts at `startMs`.** It reported `2 × startMs` plus the time slept, so a test that
  gave a start time saw a different wall time than it set. What to watch for: a test that worked around the doubled
  value now sees the value it passed.

## 0.47.5 — 21.10.2026

### Fixed

- **On Linux the OS keyring now means the Secret Service, never the kernel keyring.** `@napi-rs/keyring` silently
  fell back to the in-memory kernel keyring when the Secret Service did not answer (gnome-keyring locked, D-Bus
  timeout): reads of stored secrets came back empty with no hint why, and writes went to memory that a reboot
  clears. `systemKeyring` now pins every entry to the Secret Service, so such a failure throws and `Credentials`
  in `auto` mode warns once and uses its file. What to watch for: a machine with no Secret Service but a working
  kernel keyring now gets the credentials file instead; a secret written to the kernel keyring by an earlier
  version is no longer read and has to be stored again. The warning now reads "could not reach the OS keyring — it
  may be locked, or no keyring service is running (…); using <file> instead, readable only by you".

## 0.47.4 — 20.10.2026

### Added

- **Selected annotation workflows share the `annotations` resource and explicit `--target-store` and
  `--bindings` flags.** A CLI can export, check and restore derived records without implying a full
  archive backup or choosing destination identities by name. Each command states its included and
  omitted facets; `check` keeps its existing read-only meaning.

## 0.47.3 — 20.10.2026

### Fixed

- **A messenger chat id parses unquoted in a query.** `chat:133…@lid`, `chat:120…@g.us` and `…@s.whatsapp.net` are
  one term now; before, `@lid` was read as minimum-should-match and the query failed with
  `query.unsupported-operator`. An `@` inside a word is part of the value when a letter follows it; `alpha@2` and
  `(a b)@2` are still refused.

## 0.47.2 — 19.10.2026

### Added

- **WC-REL-9 counts a shared-library change toward its once-a-week limit only when a CLI must change its code to take
  it.** cli-core's parity jobs build tg-cli, max-cli and whatsapp-cli from their `main` against every pull request.
  A change all three pass with, unchanged, may ship in any release. A change that fails a job, passes only against a
  CLI branch made for it, or changes behaviour a CLI must adapt to still counts; when in doubt, it counts. The limit
  exists so the CLIs do not chase versions, and a change they need not follow gives them nothing to chase. Its
  changelog still marks it "may break callers" for outside users.

### Removed

- **`--qr-file` is no longer a vocabulary flag.** tg, max and cli-core dropped the option that wrote the login QR
  code to a PNG; a CLI now prints the QR code as text for the user or agent to paste. A CLI that still declares
  `--qr-file` fails `option-role` in `cli-dev lint`; none does today.

## 0.47.1 — 19.10.2026

### Added

- **`--alias <name>` is a vocabulary flag** (role `query`): another name of the thing, searched as its own
  alternative beside its name, repeatable. memo's `projects evidence` takes extra project names with it; before,
  a CLI that wanted the option failed `option-role`.

## 0.47.0 — 18.10.2026

### Added

- **A command step may carry `line`, the whole command to type** (`nextStepSchema`): `tg personal mcp config`, with
  the profile, where `command` stays the bare path the MCP router takes. A CLI fills it, since only it knows the
  profile; `renderError` prints `line` when it is there.

### Fixed

- **The permissions page says wa's `listen` is on main, not released**: WC-PERM-12's "Who follows these rules
  today" said wa pins cli-core 0.341.0 with no `listen`. whatsapp-cli#136 moved wa's main branch to 0.343.0 with
  `listen`, so its one-shot commands save incoming history there; wa 0.1.0, the newest release, still does not.

## 0.46.0 — 18.10.2026

### Added

- **`commandsPage({ …, details })`** closes each command's section with the Markdown paragraphs `details(command)`
  returns. cli-core's `commandHelpMarkdown` gives the Returns, Next usually and Example lines that `--help` shows,
  so `docs/commands.md` says the same as the terminal. Without `details` the page is unchanged.
- **`guide` is a root word in the vocabulary**: a top-level `<tool> guide [name]` (cli-core's scenarios command)
  passes `cli-dev lint` without a baseline entry.

### Fixed

- **The README says which platforms CI covers here:** Linux, plus a non-blocking macOS run of the path tests; no
  Windows job. It read as if the keyring were tested on every platform it lists. `CLEANUP.md` is no longer tracked.
- **Commander is needed at run time by `/skill`,** not only as a type, and the README says so. Full validation
  takes a `platforms` input to run the suite on Windows and macOS by hand; Windows fails 14 tests today.
- **The package no longer ships source maps.** They pointed at `src/`, which is not published, so vitest in every
  consumer printed "Sourcemap … points to missing source files" for each file it loaded from here. Stack traces now
  show the `dist/` JavaScript, which is close to the source.
- **The package now holds `CHANGELOG.md`,** and its npm page links the repository's issues and README.
- **The README gives the install command** and says the package is ESM only (`require()` works from Node 22.12).
- **WC-PERM-12 says that any command saves incoming history under the read-only lock**, not only `serve` and
  `watch`: on a messenger whose history lives in the store and whose adapter has the optional `listen`, cli-core
  0.343.0 saves what arrives during a one-shot command or an MCP session. The lock does not stop it. No messenger
  has `listen` yet.
- **WC-CI-12 now names the required checks in every repository.** The `main` rulesets of whatsapp-cli, cli-core,
  tg-cli, max-cli, cli-base and cli-memo require the pull request validation jobs besides `standards`, so a red pull
  request cannot merge there. drive-cli, zoom-cli, cli-testing and cli-docs have no `pr.yml` and require only
  `standards`. WC-CI-5 lists cli-memo among the repositories with `pr.yml`.

## 0.45.1 — 18.10.2026

### Fixed

- **WC-CI-5 now lists who runs pull request validation and what it costs, as measured.** whatsapp-cli, tg-cli,
  max-cli and cli-core have `pr.yml` beside cli-base; cli-memo, drive-cli, zoom-cli and cli-testing still lack it. A
  run takes 2–3 minutes in the CLIs and about 8 in cli-core, not the two and a half minutes the rule guessed.
- **WC-CI-12 now names what enforces it.** The `main` rulesets of whatsapp-cli and cli-core require the pull request
  validation jobs besides `standards`, so a red pull request cannot merge there; tg-cli, max-cli and cli-base require
  only `standards` and still rely on review.

## 0.45.0 — 18.10.2026

### Changed — may break callers

- **The lint, audit and vocabulary tables moved to `@wirecat/cli-base/standards/tables`.** `VOCABULARY`, `LINT_RULES`,
  `AUDIT_RULES`, `PARITY_GROUPS`, `REQUIRED_ROOTS`, `IDENTIFIERS`, `FIELD_RULES` and their `define…` helpers and types
  are no longer exported from `/standards`, which keeps the run-time contract only: effects, errors, output envelopes,
  the log record and next steps. Every CLI loads `/standards` on start and parsed six dev-only tables it never read
  (82 KB, about 7–12 ms; [measurement](https://github.com/WireCatLabs/cli-testing/tree/main/performance/startup/standards-split-before/README.md)).
  Import the tables from `/standards/tables`; run-time names need no change.
- **Every pull request now runs the full Linux validation, coverage floor included (WC-CI-5).** A `pr.yml` calls the
  repository's own `ci.yml` on `pull_request`, with platform suites skipped and superseded runs cancelled; before,
  tests, coverage, contracts and parity ran only after the merge, so a pull request that lowered coverage passed and
  then broke `main`. WC-CI-4, WC-CI-7, WC-CI-10, WC-TEST-11 and WC-TEST-13 say the same, and cli-base has its own
  `pr.yml`. A CLI adds the workflow shown in WC-CI-5; it costs about two and a half minutes per pull request. Windows,
  macOS and install checks still run only at release, monthly or on request.

## 0.44.5 — 18.10.2026

### Added

- **`node-ci.yml` runs a CLI's whole contract by name**: `cli: true` runs `contracts:check`, `contracts:upgrade`,
  `security:no-leak`, `version:check`, `generate:check`, `test:matrix:check`, `docs:check`, `package:check` and
  `lint:commands` as separate steps after the build (`parity: true` adds `parity:check`); a missing script fails its
  step, and `skip` lists the ones a CLI cannot have yet. `platforms: true` runs the unit suite and the built `bin`
  on Windows and macOS, with `platform-run` for extra commands. All are off by default, so today's callers see no
  change.

## 0.44.4 — 18.10.2026

### Added

- **The handbook catches up with wa**: WC-LIFE-8 lets a one-shot command end a wait it entered with cli-core's
  `untilStopped()` with exit 0, not 130, since stopping is how that wait ends. WC-REL-10 counts whatsapp-cli's
  `bin/release` among the ones that check a signed release report. WC-PERM-18 is stricter: a standing hold (frozen,
  limited, banned) holds every remote write, reactions and read receipts too, and a ban with no end date holds until
  it is lifted.
- **`archive`, `unarchive` and `mark-unread` are vocabulary verbs.** They name the messenger CLIs' commands that
  move a chat into the messenger's own archive and back, and mark a chat unread for the owner alone
  (`chats archive`, `chats unarchive`, `chats mark-unread`). `cli-dev lint` no longer reports them as
  `unknown-verb`. `--backend archive`, the local archive of messages, keeps its meaning. Watch for: once a CLI takes
  this release, `cli-dev lint` fails on its `unknown-verb` baseline entries for these commands as stale until they
  are deleted.
- **`star` and `unstar` are vocabulary verbs.** They name the messenger CLIs' `messages star` and `messages unstar`:
  WhatsApp's starred messages, a mark only the owner sees. Watch for: once a CLI takes this release, `cli-dev lint`
  fails on its `unknown-verb` baseline entries for them as stale until they are deleted.
- **The vocabulary has the words for privacy settings and muted chats.** `privacy` is a resource (an account has one),
  `mute` and `unmute` are verbs, and `account privacy set`'s options (`--find-by-phone`, `--phone-number`, `--calls`,
  `--chat-invites`, `--hide-online`, `--read-receipts`, `--profile-photo`, `--about-text`, `--last-seen`) and
  `chats mute --until` have the role `value`. Why: every messenger CLI that turned these commands on carried up to 13
  command-lint findings in its baseline (`unknown-resource`, `unknown-verb`, `option-role`). Watch for: once a CLI
  takes this release, `cli-dev lint` fails on those baseline entries as stale until they are deleted.

### Changed — may break callers

- **WC-PERM-12 now says what the read-only lock refuses in cli-core 0.337.0**: every write, and every local change
  not marked `destroysNothing`, so a new local write fails closed. Syncs, `serve` and `watch` keep receiving; rebuilt
  indexes, backups, exports, charts and the timed task writes still run; local embedding still runs while text for an
  outside service is refused. A CLI's own local write must be marked, or the lock refuses it.

## 0.44.3 — 18.10.2026

### Added

- **The commands page says when a command reaches another service, not the CLI's own.**
  `annotate(command, { reaches: "other_service" })` marks a command whose remote side is a service other than the
  CLI's own, such as an embedding provider or a model host. The command description and `commands --json` carry
  `reaches: "other_service"`, and `commandsPage` labels it "Sends text to an outside service" (remote write) or "Reads
  from an outside service" (remote read) instead of the CLI's `mutates` line, which said such a command changed
  something in the messenger. The labels come with `COMMANDS_PAGE_LABELS.en` and `.ru`; a CLI's own labels object
  may leave them out, and then the command gets no line. Commands without the field are described as before;
  regenerate `docs/commands.md` once a command sets it.
- **WC-STORE-13 says why keys stay out of the shared store, and allows a per-file media key or reference**: the
  store is what gets backed up, exported, copied and read by agents, so a key there would open an account or a device
  from any copy. A per-file media key (WhatsApp's `mediaKey`) or a per-file reference (a MAX bot's attachment
  `token`) may now be kept in the attachment's `providerRef`: each opens only that one file. Device, session and
  identity keys, account tokens and passwords still stay out.

## 0.44.2 — 18.10.2026

### Added

- `--meeting-inventory` is a registered MCP mode switch for hosts that explicitly bind the shared read-only series inventory tool. Candidate dates stay unverified; the flag does not add a provider connection or widen a default server on its own.

## 0.44.1 — 18.10.2026

### Added

- **Meeting project suggestions have a distinct MCP opt-in.** `--meeting-project-candidates` is registered as a mode switch for hosts that bind the shared read-only candidate SDK. It selects that capability explicitly rather than widening an existing MCP server; consumer hosts still supply the implementation.

## 0.44.0 — 18.10.2026

### Added

- **`cli-dev lint` fails a command with no `effects`** (`missing-command-effects`, WC-CMD-17): every leaf, generated
  ones included, and every group that runs on its own must declare them; a command without them counts as a write,
  so its failures are never retried and no next step runs it unasked. The commands document now says
  `runnable: true` on a group with an action of its own, so the rule can tell it from a group that only prints its
  help — a CLI's groups are checked from the release that picks up this version. tg, max, wa, memo, drive and zoom
  pass it at their current `main`. A reader of `commands --json` that rejects unknown keys must accept `runnable`,
  and an exact comparison of `describeProgram` output gains it on groups such as `doctor`, `mcp` and `commands`.
- **`offline: false` marks a command that cannot answer offline**: `annotate(command, { offline: false })` on a
  command or a group, and `describeProgram` and `commands --json` say `offline: false` on it and on every command
  below it, like `mcp: false`. cli-core's agent catalogue offers an `offline` input on every command that reads the
  service, and a sync or an `inbox` that refuses `--offline` had no way to say so. Nothing changes until a command
  sets it; a reader of `commands --json` that rejects unknown keys must accept the new one.
- **`writeSecurely` writes bytes as well as text**: `contents` takes a `string` or a `Uint8Array` (a `Buffer` is one).
  A login QR image can now be written atomically with mode `0600`, like the credentials file, instead of with
  `writeFileSync` and a `chmod` after it. Callers that pass a string see no change.
- **The vocabulary knows `setup` and `--agent`**: `setup`, the guided first run that logs in and then installs the
  agent skill, is a registered root word, and `setup --agent <agent>` has the `action` role. `cli-dev lint` no
  longer reports them in tg and wa; their `lint/baseline` entries for them turn stale and can be removed.
- **The audit baseline holds wa's shared findings**: `cli-dev audit --for wa --lint wa=lint`, run with the other
  CLIs' command trees, starts with no new finding. What wa shares with the other CLIs was already in the baseline
  under the other CLIs' names.
- **The handbook covers a CLI with a Go part and a messenger with no test accounts**: a new toolchain rule pins Go
  from `go.mod` and runs gofmt, vet and the Go tests; Go keeps its own file names, and the 1,000-line cap is
  TypeScript only. Live checks may use the owner's own chat where no test account exists, no test may open a real
  credential store of any kind, and a release checks every package it publishes. Logging in and out answer without
  an operation id, a flag counts as naming a command in a lower layer, `SECURITY.md` is a user page, and the
  `replies` rules apply only where the messenger has replies. Read the toolchain, layout, style, testing, releases,
  output, architecture, lifecycle, security, permissions and documents pages before the next audit.

### Fixed

- **A query whose `/` opens a regular expression that never closes now says to quote the value.** `/` starts a
  regular expression in the query language, so `text/plain` or `mime:(text/plain)` failed with
  `query.unclosed-literal` and no hint; the message and `details.alternative` now read
  `/ starts a regular expression; put the value in quotes: "text/plain"`. `mime:text/plain` keeps its existing hint,
  `mime:"text/plain"`. The error code and reason are unchanged.
- **`--json=item.<field>` keeps that field**: `projectFields` read `items.` as each listed thing but not `item.` as
  the one answered thing, so `--json=item.profile` printed `item: {}`. It now prints `item: { profile: … }`, as
  `--json=profile` already did.
- **`cli-dev audit` leaves a baseline entry alone when the run lacks one of the CLIs it names**: such an entry was
  counted as fixed, and `--write-baseline` dropped it, so a run over fewer CLIs wiped what a wider run had recorded.
  It now stays in the baseline and is not counted.

## 0.43.5 — 18.10.2026

### Fixed

- **The shared test sandbox no longer fails a test file on Windows when a test left a file open**: the folder is
  retried at exit and otherwise left for the system's temporary-file cleanup, with one line on stderr.

## 0.43.4 — 18.10.2026

### Fixed

- **A test that imitates SIGTERM keeps its sandbox and its worker.** Since 0.43.2 the shared test setup removed every
  sandbox folder and ended the worker on any `SIGTERM` event, so a test calling `process.emit("SIGTERM")` lost its
  files and killed its vitest worker. The setup now acts only on a signal from the operating system, which is still
  how vitest ends a worker after a file fails; a CLI that set other `SIGTERM` listeners aside around such a test can
  drop that.

## 0.43.3 — 17.10.2026

### Added

- **`--plain-order` in the vocabulary**, a sort switch: search results best first by the words alone, without
  moving mail from senders with signs of fraud down. memo ranks such mail lower by default; this finds it.

## 0.43.2 — 17.10.2026

### Fixed

- **The shared test setup is quieter and leaves nothing behind.** `@wirecat/cli-base/testing/setup` now turns off
  npm's and pnpm's update check in the sandbox, so a test that runs `npm pack --json` as a child process no longer
  gets the "new version available" notice in its output or reaches the registry. The network guard treats every
  `127.x.x.x` address as this machine, not only `127.0.0.1`. The sandbox folder is removed even when a test file fails
  while loading or its own `afterAll` throws; before, one `wirecat-test-*` folder was left per such file. On macOS the
  folder is made under `/tmp`, so Unix socket paths in tests stay under the 104-byte limit; a CLI that moved its
  sandbox to `/tmp` for this can drop that.

## 0.43.1 — 17.10.2026

### Fixed

- **Meeting preparation's communications flags have shared vocabulary roles.** `--context-source` selects an
  explicit source and optional continuation, `--context-query` supplies literal words, and
  `--context-since-time` / `--context-before-time` bound its time window. Consumers adopting the shared
  preparation command can lint these options without adding baseline exceptions.

### Added

- **Four rules are back in the standards handbook** after they dropped out when cli-core's standard became pointers
  to it: an MCP tool's hints and descriptions never replace the permission check (WC-MCP-13); names, message text and
  fetched documents are data, never instructions (WC-SECR-21); a stable answer for an agent wins over a nicer view
  (WC-OUT-23); and two identities become one person only through `link`, never from a matching name (WC-ACCT-11).
  Nothing changes in the code; a CLI that breaks one of them now breaks a written rule.

## 0.43.0 — 17.10.2026

### Added

- **Released changelog sections may keep their old headings**: `legacyHeadingsThrough: "<version>"` in
  `ChangelogRules` (`@wirecat/cli-base/release`) skips the heading-name and repeat checks for every section at or
  below that version, a pre-release of it included. A CLI that moved to the shared heading set sets it to its last
  version released with the old names, instead of renaming lines before the check. A value that is not a version
  is reported as a problem.
- **One test setup file for every CLI**: `setupFiles: ["@wirecat/cli-base/testing/setup"]` in `vitest.config.ts`
  gives each test file a fresh folder for `TMPDIR`, `HOME`, the XDG folders and every `<APP>_CONFIG_DIR`,
  `_STATE_DIR` and `_CACHE_DIR` already set, removed when the file is done; replaces `@napi-rs/keyring` with one that
  throws; and refuses every connection to anything but this machine, naming the host, from `net`, `tls`, `http(s)`,
  `fetch` and `WebSocket`. A test about the network itself calls `onTestFinished(allowNetwork())`. It needs `vitest`,
  now an optional peer dependency. A CLI's own setup file, listed after it, keeps only what is the CLI's own.

### Changed — may break callers

- **`cli-dev audit` compares wa with the other CLIs** on the shared roots of the `all` parity group (`commands`,
  `doctor`, `skill`, `mcp`, `upgrade`, `search`, `notes`, `meetings`). An audit run that passes `--cli` for wa may
  find differences it did not report before; the weekly scorecard adds wa once wa is published.

## 0.42.0 — 17.10.2026

### Added

- **`mcp: false` works on a single option**: `annotateOption(option, { mcp: false })` from
  `@wirecat/cli-base/commands` marks it, and `commands --json` carries `mcp: false` on that option and nothing on the
  rest, so an MCP tool can leave it out of its input while the command stays offered. The first use is
  `messages delete --for-everyone`: agents never delete for everyone. No MCP server reads it yet.

## 0.41.0 — 17.10.2026

### Added

- **The WireCat CLI standards handbook ships in the package**, at `docs/standards/README.md`: an index, 16 area
  pages with 254 rules, from the toolchain to releases, and a checklist for a new CLI. Each rule has an id, a reason,
  the check that enforces it or "review only", an example, its exceptions and the CLIs it applies to. A rule lives
  on one page; a rule that moved or merged keeps its old id as a pointer, so a citation still resolves.
  `pnpm docs:check` checks the ids, the rule counts in the index, and that every "Enforced by" entry names a real
  check: one in this repository, or one in another WireCat repository written as `<repo>: <check>`.

## 0.40.4 — 17.10.2026

### Added

- **`scan` is a known verb**: read stored messages for what a rule finds, such as tasks, and list it; record
  it only with `--yes`. For `tasks scan <chat>` in cli-core, the name the owner chose over `tasks apply`.
- **`mcp: false` keeps a command off MCP servers**: set on a command or a whole group with `annotate`, it covers every
  command below it. `commands --json` carries `mcp: false` on each command it reaches and nothing on the rest, so MCP
  tool lists can be built from the command tree. Agents running the CLI itself are not affected.

## 0.40.3 — 17.10.2026

### Added

- Release source checks support Go through its pinned toolchain and CodeQL autobuild. Callers
  opt in with `go` in `languages` and set `go-version-file` for a nested module; interpreted
  language checks retain their existing build mode and critical severity policy.

- **Spreadsheet structure uses shared `insert` and `format` verbs.** `insert` adds bounded rows,
  columns or cells before an explicit position; `format` changes selected cell presentation
  without replacing values. Consumers can remove these dated vocabulary exceptions after adoption.

## 0.40.2 — 17.10.2026

### Fixed

- **An upgrade through pnpm installs the newest version.** pnpm 11 installs only versions at least a day old
  (`minimumReleaseAge` 1440), so `pnpm add -g <package>@latest` could install a day-old release — on 2026-10-17 an
  older `tg` than the one installed — while the update notice named the newest. `updateCommand("pnpm", …)` now adds
  `--config.minimumReleaseAgeExclude=<scope>/*` for the package's own scope; every other dependency keeps pnpm's wait.


## 0.40.1 — 17.10.2026

### Added

- **Spreadsheet commands have shared vocabulary.** `sheets` names remote spreadsheets;
  `--values <json>` supplies cell rows, `--input <mode>` selects input parsing and
  `--render <mode>` selects returned value representation. Drive uses the existing `info`,
  `show`, `update`, `add` and `clear` verbs. Consumers can remove corresponding dated lint
  exceptions after adopting this version; existing baselines need no additions.
- **`places` is a view noun**: the street addresses confirmed as places, most mentioned first, as in
  `tg <profile> mentions places` (cli-core 0.308.0). The `unknown-verb` lint no longer reports it; tg and max can
  drop that baseline line after adopting this version.

- **`--certainty <n>` is a known flag** (role `value`): how sure an agent is, 0 to 1, kept with what it wrote, as
  `tasks close --certainty` in cli-core takes it. tg and max listed it in their `option-role` lint baselines; after
  they update cli-base those lines are stale and go.

### Fixed

- **The shared changelog guard can restore a historical section to its exact immutable tag.** This repairs notes that raced publication without permitting arbitrary historical edits; missing tag content still fails closed.

- **The changelog guard refuses a pull request that repeats a `###` heading in a section not yet released**
  (`### Fixed` twice under `## Unreleased`). Each app's shape check refuses it too, but only in full validation,
  so it reached main and stopped cli-core's 0.307.0 release. A repeat already on the base does not fail the guard.
  Each app moves its guard pin to take it.

- **`bin/release` restarts itself once when the release brings a newer `bin/release`**: folding the changelog and
  raising the version both fast-forward `main`, and the shell went on reading the old script from the byte it had
  reached, so the rest of the run was a mix of old and new text. It now starts the new script over with the same
  arguments; a second change during that run stops it with `run it again`. Only the repository's own release is
  affected; the published package does not change.
- **`bin/release` restarts by its path in the repository after updating `main`**: it restarted as `$0` after
  changing to the repository root, which pointed nowhere when the script was started from another folder by a relative
  path. Only the repository's own release is affected.

## 0.40.0 — 16.10.2026

### Fixed

- **An email address reads as one term, unquoted**: `from:alice@example.com` used to fail with
  `query.unsupported-operator — boost and minimum-should-match are not supported`, because `@` is Lucene's
  minimum-should-match operator. Inside a word, `@` followed by a name with a dot (`user@host.tld`) now stays part of
  the word. `(a OR b)@2` and `word@2` still fail as before.

## 0.39.0 — 16.10.2026

### Added

- **A query that fails on an unquoted value with an operator in it says to quote it.** `url:a.com/x?y=1` used to
  fail with only `query.invalid-syntax at position 14`: `/`, `?`, `=` and `:` are query syntax. The error now ends
  with `put the value in quotes: url:"a.com/x?y=1"`, also in `details.alternative`. A failure that already carries
  an alternative keeps its own.

## 0.38.0 — 16.10.2026

### Added

- **A command says how long it runs**: `CommandMeta.lifetime` (`persistent` until stopped, `interactive` until a person
  answers; unset is bounded by the default timeout) and `cooperative` (stops at its own pace when aborted from outside),
  set with `annotate` and printed in `commands --json`. A runner reads them with `metaOf` instead of matching command
  names.

### Fixed

- **Release scripts report observed lock holders separately from stale release labels.** Shared
  diagnostics no longer attribute a live lock to a previous run; wait for the holders to finish, then
  retry.

## 0.37.0 — 16.10.2026

### Added

- **The vocabulary registers `apply`, and `inspect` covers a mailbox.** `apply` runs the owner's saved rules over
  what is already stored and changes what they match, saying only what would change unless `--yes` (memo's
  `mail rules apply`); `test` stays the read-only twin that never changes anything. `inspect` now means looking at
  a source before taking anything from it — a chat link without joining, a mailbox without importing (memo's
  `mail probe` becomes `mail inspect`). Both were `unknown-verb` findings in memo's command lint baseline.

## 0.36.0 — 16.10.2026

### Added

- **`cli-dev changelog fold --land` lands the fold through a pull request and redoes it once when main moves.**
  bin/release used to fold, open the pull request and wait on its checks; a session that merged a change to
  CHANGELOG.md meanwhile left the pull request unmergeable and the release stopped (cli-core#1335). With
  `--land` the fold is made on a fresh `origin/main`; a pull request that conflicts — found before waiting on checks,
  since a conflicting one gets none, or when the merge is refused — is closed and the fold made again on the new
  main, once. It prints the line and the pull request when it landed, nothing when there was nothing to fold (another
  session already did), and fails after a second conflict or on failed checks. It needs `gh` and a clean `main`.
- **`mergeRepeatedHeadings` (`@wirecat/cli-base/release`) and `cli-dev changelog fold` merge a `###` heading the
  dated section repeats.** A pull request branched before a fold adds under the unreleased heading; git applies the
  hunk under the dated heading beside the section's own copy, and docs:check refuses "Added twice" (cli-core 0.294.0
  after #1327). With no unreleased section on top, the fold now merges the dated section's repeats and prints
  `merged repeated headings in <version>`.

### Fixed

- **The fold no longer leaves a blank line inside a merged list.** When a section already repeated a heading, the
  blank line before its second copy ended up between the merged entries. Headings that differ only by trailing
  spaces now merge too.

## 0.35.0 — 15.10.2026

### Added

- **Bounded batches share parsing, correlation and sequential execution.** `prepareBatch`, `readBatchInput` and
  `runBatch` accept explicit registered handlers, cap input/count/read reservations and retained output, and keep
  a result for every input on budget refusal. Failed reads never refund their reserved ceiling; it is not a byte
  consumption measurement. Hosts retain account authorization, cancellation, final rendering and resource cleanup.
  `projectBatchAnswers` selects nested answer fields while retaining ids, errors and completeness.

## 0.34.0 — 15.10.2026

### Added

- **`cli-dev changelog fold` folds `## Unreleased` into the dated section below it.** One session dates the version
  and sets package.json; before anyone publishes, another merges a new `## Unreleased` above it, and the release
  refuses until someone folds by hand (cli-core#1300 fixed it for cli-core alone). The command rewrites CHANGELOG.md
  when the section below the unreleased one is `## <version> — ` (`--version`, package.json's by default): same-named
  `###` headings merge, the unreleased entries first, the date stays. It prints `folded Unreleased into <version>`
  when it folded and nothing otherwise, and fails on text under the unreleased section before its first `###`
  rather than lose it. `--unreleased «Не выпущено»` names another title. It does not ask npm: run it in
  bin/release only while the version is not published, or it adds entries to released notes. `foldUnreleased` is
  exported from `@wirecat/cli-base/release` for the same job in code.

## 0.33.0 — 15.10.2026

### Changed — may break callers

- **The shared vocabulary registers the words of cli-core's task, mention and picture commands.** Verbs `claim`,
  `release`, `merge`, `unmerge`, `defer` and `embed`; views `agenda`, `categories` and `domains`; resources `images`
  and `duplicates`; flags `--into <id>`, `--all-in-chat`, `--due-within <duration>`, `--unanswered <duration>`,
  `--waiting <duration>`, `--category <name>`, `--holder <name>` and `--lease <duration>`. `tasks plan` stays
  unregistered: `plan` is a synonym of `update`. A filter is still not registered, so `tasks agenda --tag`,
  `--claimed` and `tasks duplicates --unsure` keep their `option-role` finding. A CLI that moves to this version
  must remove the baseline entries these clear, because a stale entry fails: on tg, for example, `unknown-verb`
  `tasks claim`, `option-role` `tasks agenda --holder` and `unknown-resource` `images`.

## 0.32.0 — 15.10.2026

### Added

- **The shared vocabulary registers 13 more flags that apps carried without a role.** Rule fields `--sender`,
  `--domain`, `--list-id` and `--do <actions>` (what a rule does, the same list tg and max's reply rules take);
  `--clear`, `--ignore`, `--subfolder`, `--occurred-time`, `--grant <scopes>`, `--min-similarity`, `--domain-age`,
  `--retry-attachments` and `--all-versions`. `--occurred` is now a synonym of `--occurred-time`, and
  `--target-accounts` of `--source`. A CLI that moves to this version must drop the `option-role` baseline entries
  these clear, because a stale entry fails, and rename the flags `flag-synonym` now names.

### Fixed

- **Changelog checks reject duplicate release and pending headings.** Repeated versions could hide
  changed notes behind an unchanged copy. Keep one section per version and one pending section.

## 0.31.1 — 15.10.2026

### Fixed

- **Nested field selection traverses arrays and retains report coverage.** Item/list envelopes, continuation, missing data and operation identifiers are handled by one shared projector; consumers no longer need to unwrap item answers.

## 0.31.0 — 15.10.2026

### Changed — may break callers

- **The shared vocabulary registers 158 more flags with a role, and names 20 more flags as synonyms.** These are the
  options tg, max, memo, drive and zm already use, such as `--chat`, `--model`, `--title`, `--sync-time` and
  `--max-bytes`. A filter is still not registered: it belongs in the list's query. On 2026-10-14 this clears 226 of
  tg's 287 `option-role` baseline entries, 216 of max's 281, 114 of memo's 146, 39 of drive's 53 and 74 of zm's 88.
  A CLI that moves to this version must remove those entries from its baseline, because a stale entry fails. It
  also gets new findings to fix:
  - `flag-synonym`: for example `--refresh` is `--sync-first`, `--budget` is `--max-pages`, `--estimate` is
    `--dry-run`, `--offset` is `--cursor` and `--destination` is `--output-dir`.
  - `flag-two-meanings`: a use whose value name differs from the registered one, such as zm's
    `--title <text>`, which is `--title <title>` in the vocabulary.
- **A flag's value name may contain `=` or `:`, and may end in `...`.** So `<key=level>`, `<hh:mm>` and `<ref...>`,
  which commands already show, can be registered.

- **`node-ci.yml` no longer leaves the job token in the checkout.** Its `check`, `bun` and `secrets` jobs check out
  with `persist-credentials: false`, so nothing a dependency runs in those jobs can read the token from `.git/config`.
  A caller whose `checks` lines push or call `git` against the remote with that token needs its own job for it.
- **`release-checks.yml` asks for less.** Only the `source` job requests `actions: read` and
  `security-events: write`; the dependency audit reads the lockfile without `pnpm install`, so no
  lifecycle script runs; the secret scan no longer keeps the checkout token. Callers granting
  `contents: read`, `actions: read` and `security-events: write` need no change.

### Fixed

- **The shared `release-checks.yml` gate now blocks critical CodeQL findings.** CodeQL 2.27 lists its
  rules under `tool.extensions`, not `tool.driver`, so every finding scored 0 and the gate always
  passed. Rules are now resolved through each result's `rule.toolComponent`, and a finding whose rule
  is not in the report fails the gate instead of passing it. Callers get this when they bump their pin.

## 0.30.0 — 14.10.2026

### Fixed

- **`cli-dev audit` no longer reports a command as missing from a whole-tree pair when neither member has it.** A
  path only another CLI has (memo's `catalog`, `mail`, `meetings projects`) came out as `max+tg catalog: presence:
  only in ` with nobody named, 21 false findings on 2026-10-14. A path counts as missing only when at least one
  member of the group has it.

### Added

- The shared command vocabulary defines `prepare` as bounded cited context assembly and classifies
  `--meetings`, `--cues` and `--context-limit` as work budgets, `--history-since-time` as a target
  history window and `--meeting-preparation` as opt-in tool exposure. Preparation commands reuse
  `--since-time` and `--before-time` for an inclusive start and exclusive end. Command lint can
  check these workflows without new baseline entries or per-tool overrides.

## 0.29.0 — 14.10.2026

### Changed — may break callers

- **`updateNotice` names `upgrade`, and stays silent only when the upgrade is the command being run.** The line said
  `` `<cli> update` installs it `` while every CLI's command is `upgrade`, the standard's required root, and it went
  silent whenever the word `update` appeared anywhere, so `tasks update` never saw a notice. The word is now
  `upgradeCommand`, default `"upgrade"`, and the notice skips only when it or `complete` is one of the first two words
  that are not options (a profile may come first). A CLI that patched the line with `.replace(...)` or skipped on
  `argv.includes("upgrade")` itself can drop both.
- **`skill show` and `skill install` carry their effects.** `show` reads this machine, `install` writes to it, and
  neither touches the service; before, they had none and counted as writes. A host that annotated them itself can stop.

### Removed

- **`legacyMacPaths` and `migrateLegacyMacPaths` are gone, with the `LegacyMove` and `MigrateLegacyPathsOptions`
  types.** Every machine that ran a release with `~/Library` folders has moved them. A CLI that calls the migration at
  start drops the call.
- **`noopLogger` and `isTransportFailure` are gone.** Nothing used them.

## 0.28.2 — 14.10.2026

### Added

- **`readJsonResponse` reads UTF-8 JSON within an explicit byte budget.** HTTP adapters can reject
  oversized or malformed bodies before parsing, even without a trustworthy Content-Length. The
  `/http` helper supports cancellation and releases its reader; callers still own status handling
  and provider validation. It adds no HTTP dependency to the root export.

## 0.28.1 — 14.10.2026

### Changed — may break callers

- **`--operation-id` replaces `--send-id`, and `operation_id` replaces `send_id`.** One id per meaning: the flag
  that repeats a write after an unknown outcome names the same attempt as the answer's `operation_id`. The flag row
  lists `--send-id` in `replaces`, so `flag-synonym` reports a CLI that still takes it, and `identifier-name` reports
  a `send_id` key. `projectFields` keeps only `operation_id` beside the projected fields.

### Added

- **Vocabulary rows for `--all`, `--as-owner` and `--problems`.** `--all` (paging): every item at once, instead of one
  page or one target. `--as-owner` (mode): record an action as the owner's when an agent's terminal runs the tool.
  `--problems` (output): only failures, warnings and crashes (`runs show`). cli-core already ships all three, so apps'
  `cli-dev lint` stopped reporting them as unknown flags.

## 0.28.0 — 14.10.2026

### Changed — may break callers

- **`effects` replaces `mutates` and `local` on commands.** `annotate(command, { effects: { remote, local } })`, each
  `none | read | write`; `commands --json` prints `effects`. `mutates: true` is `remote: "write"`, `mutates + local` is
  `local: "write"`. A command without `effects` counts as a write, so annotate every read command, or its failures are
  never safe to retry and steps to it are never safe to run unasked. MCP's `readOnlyHint` is `!writes(effects)`.
- **The error object carries `retry: { safe, after_ms? }`, always.** `errorObjectOf` derives it from the code, the
  failed command's `effects` (new `FailureContext.effects`) and the new `sent` detail: a transient failure (`timeout`,
  `rate_limited`, `network_error`, `provider_unavailable`, `provider_error` with `retryable: true`) of a command that
  writes nothing, or of a write with `sent: false`, is safe; `outcome_unknown` never is. `retryable` and
  `retry_after_ms` are read into `retry` and no longer copied into `details`. `operation_id`, one write attempt, is a
  common detail now, so an unknown outcome names the attempt to look up before trying again.
- **A next step has `kind` and `safe_to_auto_execute`.** `kind: "command"` keeps `command` and `args`;
  `kind: "user_action"` (defined with `{ id, kind: "user_action", why }`) has neither and is never safe. A command
  step is safe only when its target is known to write nothing. At most two steps per answer (`MAX_NEXT_STEPS`, was
  three): the one to take, then one alternative.
- **`stepOf` checks that a step binds.** Argument values must be scalars, or lists of them, on one line — a paragraph
  read out of a message never becomes a step. With `targets` (`stepTargets(program)` from `/commands`, or
  `FailureContext.targets`), the command must exist and take every argument named, the `*` step included; a
  command takes its own options, its groups' and the root's, each named by its long flag (`--no-input` is
  `no_input`).
- **`meta.complete` and `meta.issues` replace `meta.skipped`.** `complete` is required on every envelope: `false` when
  a source failed or was skipped, with `issues: [{ code, reason?, source }]` (`code` is an error code, so a skipped
  account is `authentication_error`, not free text). `truncated` (a size cap cut the answer) and `page.has_more`
  (another page exists) keep their own meanings. A command that may answer partially declares
  `annotate(command, { partial: true })`, shown in `commands --json`; `exitCodeOfAnswer(meta, partial)` exits 0
  only then, else with the first issue's code.
- **`page` says how the source pages.** `{ mode: "page", limit, has_more, next_page? }` or
  `{ mode: "cursor", limit, has_more, next_cursor? }`; `cursor` is gone. A cursor source never shows page numbers.
- **An override names its owner and a review date.** Each `lint/overrides.json` entry needs `owner` (a GitHub handle
  or team, `@leemour`) and `review_after` (`YYYY-MM-DD`); `cli-dev lint` and `cli-dev audit` fail one past its date.
  `overridesProblems(entries, today)` takes the date. `cli-dev audit` names a rule overridden more than three times
  across the CLIs it reads (`rulesForReview`, `OVERRIDE_RULE_REVIEW`), without failing; the per-repo budget of 10
  stays.
- **`api_operation` replaces `operation_id` on commands.** `annotate(generated, { api_operation })` and the commands
  document key: the catalog operation a generated command was made from. `operation_id` now means one write attempt
  only, as `IDENTIFIERS` says.
- **A log record's `body` is its event id, never a sentence.** `createRecordLog` and `logRecordOf` write the
  `event` attribute as `body` and drop the message passed beside it (`log.error({ event }, "text")`), which could
  quote content. `errorRecordOf` names its record `command.failed` and moves the message into `attributes.message`.
  Give every record a registered dotted `event`, or its `body` is empty.

### Added

- **`Streams.drain(signal?)`.** A caller that wrote a lot of output can wait until stdout and stderr have flushed, or
  give up when the signal aborts. Optional on `Streams`; `processStreams` implements it.


- **JSON lines with an end line:** `jsonlOf(envelope)` prints `{"type":"item","data":…}` per item, then
  `{"type":"end","complete":…,"issues"?:…,"page":…}`, so a reader tells a finished stream from a cut one;
  `jsonlItemSchema` and `jsonlEndSchema` describe them, and `key-casing` checks both.
- **`missing` entries may have no `step`**, for a field nothing can fill.
- **The `absent-null` field rule and the `nullable-list` lint rule** (medium): absent is not asked or not known,
  `null` is known to have no value, `[]` is known empty, `0` is measured. The lint fails a list in a registered
  JSON Schema that may be `null`. Run `cli-dev lint --write-baseline` once to record today's.
- **Flag synonyms.** A vocabulary flag lists its other names in `replaces` (`--limit`: `--max`, `--count`, `--take`,
  `--max-results`); the `flag-synonym` lint rule (medium) reports them, and `option-role` leaves them to it.
- **The identifiers glossary**, `IDENTIFIERS` and `defineIdentifiers`: `run_id` (one invocation), `operation_id` (one
  write attempt), `request_id` (the provider's reference), `trace_id` (tracing). The `identifier-name` lint rule
  (high) reports `execution_id`, `invocation_id`, `log_id` and `diagnostic_id` in a registered schema or the commands
  document.
- **Registered log events.** `defineLogEvents([{ id, meaning, keys }])` — a dotted id such as
  `provider.request.failed` and the attribute keys each record carries; `LOG_EVENTS` holds cli-base's own
  (`command.failed`). `logEventProblems(record, events)` names an unknown event or a missing key, and
  `expectRegisteredEvents(lines, events)` from `/testing` throws on either, so a test fails on an event nobody
  registered.

### Fixed

- **A config file that exists but cannot be read is an error, not an empty config.** Only a missing file falls back
  to defaults; a directory, a file used as a parent folder, or an I/O failure reports the filesystem error, so a bad
  path no longer silently resets every setting.

## 0.27.2 — 14.10.2026

### Added

- **`--scan-limit <n>` is a shared read-budget option.** Commands can bound candidate inspection separately from returned matches and byte reads. Adopting consumers remove any now-stale lint baseline entries for this option.

## 0.27.1 — 14.10.2026

### Added

- **`cli-dev audit`**: two or more CLIs, from their `commands --json`, against every lint rule and against each other
  — required roots, the same contract on a shared path, the same meaning for a flag, one schema per output entity, one
  name per failure. It prints a scorecard (a table, or the list envelope with `--json`) and fails on a finding the
  baseline in `audit/baseline/` does not hold. `/standards` adds `AUDIT_RULES`, `PARITY_GROUPS`, `REQUIRED_ROOTS` and
  `AUDIT_BLOCKS`, the switch that makes a new cross-CLI divergence fail a release (`"new"`, today) or only show
  (`"never"`). A weekly workflow audits the five latest published CLIs and rewrites one pinned issue.

### Fixed

- The shared `--bytes` budget uses `<bytes>`, matching existing evidence commands and preventing a false two-meanings lint failure.

## 0.27.0 — 14.10.2026

### Changed — may break callers

- **A log record carries only allow-listed attribute keys.** `createRecordLog` writes a top-level attribute key that is
  not in `LOG_ATTRIBUTE_KEYS` or the new `allow` option as `"[not allowed]"`, and redacts any key that names content
  (`isContentKey`: `text`, `chatTitle`, `errorMessage`, `accessToken`, `phoneNumber`, …) at any depth. Pass every key
  your writers log in `allow`, or `runs show` loses those fields. A writer that builds its own lines calls
  `logRecordOf`, the same builder.

### Added

- **`log-attribute-key` lint rule** (high): no key of the CLI's log allow-list names message text, a token or a phone
  number. Pass `logAttributesJsonSchema(allow)` as `log_attributes` in `cli-dev lint --schemas`; without it the rule
  checks cli-base's own list. `key-casing` skips that entry, as log attribute keys are camelCase for now.
- **`traceIdOf(traceparent)`** in `/standards`: the trace id of a W3C `traceparent`, or undefined for one the spec
  says to ignore — for an MCP caller's `_meta.traceparent` or a `TRACEPARENT` variable.

## 0.26.1 — 14.10.2026

### Added

- **The shared vocabulary names an offline source catalog.** `catalog` is a stored file/folder metadata resource, `tree` its hierarchy view, and `--depth <n>` a traversal budget. Consumers can expose offline browsing without provider-specific naming exceptions; list filters still use the shared query language.

- The `passage` view names a cited transcript anchor with bounded surrounding lines. Evidence budgets `--bytes` / `--max-read-bytes` and `--expected-fingerprint` are registered; the existing `--before-n` / `--after-n` counts also describe transcript lines.

- **The verb `rebuild`**: compute again, from what the store already holds, what the tool derives from it, keeping
  the owner's decisions. cli-messaging's `mentions rebuild` (phones, e-mail and links found in stored text) is
  the first command to use it.
- **The resource `mentions`**: phones, e-mail addresses, links and documents found in stored text, each where it was
  written.

### Changed — may break callers

- **`identities` now means every way to reach a person or an organization** — an account in a messenger or mailbox,
  an e-mail address, a phone — not only messenger and mailbox accounts. Only the description changes; no rule does.

## 0.26.0 — 13.10.2026

### Changed — may break callers

- **116 more vocabulary flags with a role**, from the flags tg, max, memo, drive, zoom and cli-messaging share:
  output (`--json`, `--jsonl`, `--fields`, `--brief`, `--full`, `--quiet`, …), sort (`--measure`, `--score`,
  `--newest`, `--order`, `--weights`), mode, action, budget (`--max-*` with their units), target and value rows.
  `option-role` drops in every app: memo 244 → 141, drive 66 → 56, max 562 → 317, tg 576 → 329, zoom 157 → 106,
  cli-messaging's chat app 366 → 151; no other rule rises. Filter flags get no row: they become query fields.
  `cli-dev lint` fails on the now-stale `option-role` baseline entries until the app runs `--write-baseline` at its
  bump; regenerate cli-messaging's STANDARD flag table too.
- **The parsed query tree is snake_case.** A range predicate carries `lower_inclusive` and `upper_inclusive`, and a
  negated clause has `occur: "must_not"`; `DateRange` from `dateRange` has `lower_inclusive` and `upper_inclusive`.
  The tree is JSON an agent sends back (an MCP `ast`, a saved search), so it follows the one casing for every key.
  A tree stored in the old form fails the new `queryAstSchema`: rewrite stored trees before reading them.

### Added

- **`queryAstSchema` and `queryNodeSchema`** in `/query`: the tree's valibot schema, so a caller validates an `ast`
  it receives instead of keeping its own. `key-casing` checks it as the base schema `query_ast`.

## 0.25.0 — 13.10.2026

### Changed — may break callers

- **Every JSON key the standard defines is snake_case.** The envelope: `page.has_more`, `meta.run_id`,
  `meta.duration_ms`. The error object: `error.run_id`; error details `retry_after_ms`, `request_id`,
  `timeout_ms`, `max_bytes`, `buffered_bytes`, `partial_output`. The log record: `run_id`, and `trace_id` as
  OpenTelemetry spells it for JSON log lines; `thrown_message` in an error record's attributes.
  `commands --json`: `global_options`, `inherited_options`, `exit_codes`, `takes_value`, `operation_id`, and
  `implies` keyed by long flag (`--refresh`) instead of Commander's attribute name. One casing for every key, so
  an agent never guesses. Reasons' `details`, step argument names and `{placeholders}` must now be snake_case,
  or `defineReasons` and `defineSteps` throw at start-up; `annotate` takes `operation_id`; `projectFields` keeps
  `operation_id` and `send_id`. Bump your `contract`.
- **The field rule `camel-case` is now `snake-case`**, and a duration key ends in `_ms`.
- **Every vocabulary flag has a `role`**, one of `FLAG_ROLES`, and `defineVocabulary` refuses a flag without one.
  There is no filter role: a filter is a query field.
- **Query error messages start with the command that ran**, `chats list: query.unknown-field at position 8`, in
  place of `search:`; the guide link is in `details.guide` only when the caller passes one. The `~` hints no
  longer name `--language legacy`, a messages-search option.

### Added

- **`--account`, `--provider` and `--source` in the vocabulary** with role `scope`: they choose the accounts a
  command reads, so `filter-flag` and `option-role` no longer report them.
- **One query language for every list: `@wirecat/cli-base/query`.** The Lucene 9.12.3 parser port moves here
  from cli-messaging with its date handling. `queryFieldsOf` derives a list's fields from its entity schema,
  `validateQuery` checks a query against them, `fieldsHelp` prints the Fields section, `defineQuery` refuses a
  field whose example does not run, and `QUERY_REASONS` registers the shared `query.*` errors, with
  `query.bare-word`, `query.invalid-number` and `query.unsupported-placement` new. `evaluate` judges one item
  against a query, for tests: a list filters in its store or at the provider, never in memory.
- **`annotate` takes `output: { entity, view? }` and `query`, and `commands --json` carries both**, so an agent
  sees what a list answers with and which fields it filters by.
- **`reference` joins `isoTime` in `/standards`**: the schema of a typed name such as `note:42`.
- **Four lint rules for lists.** `filter-flag` (an option of a read-only command named after a field of its
  entity, scope flags exempt), `option-role` (an option with no role in the vocabulary), `list-without-query` and
  `query-example`. Today's violations go to your baseline with `--write-baseline`.
- **`cli-dev lint` checks key casing.** The new rule `key-casing` fails on a key that is not snake_case in
  cli-base's schemas, the commands document as the CLI printed it, and the schemas given with
  `--schemas <file>`. A CLI with camelCase keys left baselines them with `--write-baseline`.

### Security

- **Log redaction also hides `refresh_token` and `verify_code`**, so snake_case events are covered.

## 0.24.0 — 13.10.2026

### Changed — may break callers

- **`commands --json` names exit code 1 `internal_error`**, the code a crash reports, in place of
  `generic_failure`. A reader that looked the key up by its old name reads `internal_error`.

### Added

- **`--debug` in the vocabulary:** on failure, show the full error record, cause and stack.

## 0.23.0 — 13.10.2026

### Added

- **`createRecordLog` writes the standard log record.** Each call appends one `LogRecord` as a flat JSON line —
  `time`, `severity`, `body`, `runId`, `traceId`, `command`, `attributes`, `resource` — to a file (mode 0600) or
  hands it to a function, so a log written to stderr gets the same record. The event becomes `attributes`;
  `body` is the message when given, else the event's `event` name. Lines are appended synchronously, so an exit
  never drops the tail.
- **One failure handler: `errorObjectOf`, `renderError`, `errorRecordOf`, `mcpErrorResult`, `catchCrashes`.**
  Any thrown value becomes the one error object `{ error: { code, reason, message, param?, details?, next?,
  runId? } }`. The reason comes from `details.reason` when the package registered it, else from the code's
  base reason (`BASE_REASONS`, one per code). Only the reason's detail keys and `COMMON_DETAILS` survive;
  `cause` never does. The next step is chosen by the reason's `step`, never by the message text. A person sees
  `✗ message`, one `→ next step` line and `details: <cli> runs show <runId>`; `--debug` callers pass the
  record from `errorRecordOf` instead, the only place a cause or stack is shown. The CLI's machine output and
  MCP's `structuredContent` are the same value. `catchCrashes` reports a throw before a CLI's own handler.
- **`CRASH_CODE` (`internal_error`) and `CRASH_REASON` (`command.crashed`)** for a failure that is not a
  `CliError`: exit 1, a fixed message — the thrown text never reaches the user. It stays outside `errorCodes`,
  so no command can raise it.
- `CliErrorDetails` names `reason` and `param`.
- `FailureContext.details`: detail keys a package allows on every reason until each is registered on its own.
- **Two `cli-dev lint` rules for help examples**, ported from the Azure CLI linter. `command-example-count`: every
  handwritten leaf has one to three `examples`. `faulty-help-example-parameters`: each example starts with the
  tool, may name a profile, runs the exact command path, gives the arguments that command takes and only its own,
  its parents' and the global options. The check reads `commands --json`, so it needs no live Commander tree.
  Generated commands are exempt: their examples would restate the API they mirror.
- **Vocabulary for drive, memo and zm.** Verb `run`; resources `files`, `comments`, `meetings`, `recordings`,
  `jobs`, `actions`, `aliases` and the singulars `vocabulary` and `api`; views `transcript` and `evidence`; flag
  `--until-time <time>`.

### Changed — may break callers

- **`errorObjectSchema.runId` is optional** until every CLI keeps a run for each failure.
- **Reasons cli-base raises are dotted and registered:** `command_timeout` → `command.timed-out`,
  `output_limit` → `output.too-large`, `projection_unavailable` → `output.fields-unavailable`. A script that
  matched the old strings has to switch.
- The handler also recognises a `CliError` from a cli-base copy older than 0.22.0 by name and code, since
  those carry no brand.
- **`unknown-verb` accepts `search <resource>`.** A leaf under `search` (`search messages`, `bot search messages`)
  passes when its name is a resource noun or `all`, as STANDARD's search hierarchy places it. A CLI that adopts
  this must delete the now-stale baseline entries and overrides, and runs the two example rules for the first
  time: `--write-baseline` records the examples it still lacks.
- **Redaction applies at every depth, arrays included.** It used to stop two levels down.

### Removed

- **`createFileLogger`, `FileLogger` and `FileLoggerOptions`, and the `pino` dependency.** Use `createRecordLog`
  with a `runId`, `command` and `resource`; there is no `close()` to await any more.

## 0.22.0 — 13.10.2026

### Added

- **`/standards`: the registries one standard for every CLI is built from.** `VOCABULARY` (verbs, resource nouns,
  view nouns, root words, flags with one meaning each), the answer envelope (`listEnvelopeSchema`,
  `itemEnvelopeSchema`, `pageSchema`, `metaSchema`, `nextStepSchema`, `missingSchema`, `FIELD_RULES`), the error
  object and reasons (`errorObjectSchema`, `defineReasons`), next steps (`STEPS`, `defineSteps`, `stepOf`), the
  log record (`logRecordSchema`) and the lint rules (`LINT_RULES`). Each is a Valibot schema; `jsonSchemaOf`
  emits JSON Schema 2020-12. A malformed entry throws a `RegistryError` naming every problem. Nothing uses them
  yet: the output, error and log streams adopt them in later releases.
- **`commandsDocument` in `/commands`: one `commands --json` shape for every CLI**, with
  `commandsDocumentSchema`, `commandsDocumentJsonSchema()` and `parseCommandsDocument`. memo, drive and zoom
  print their own shapes today; `cli-dev lint` refuses them until they switch.
- **`cli-dev lint`** judges a CLI's command tree by the lint rules — verbs from the vocabulary, resources,
  one meaning per flag, summaries present and at most 80 characters, every argument and option described —
  against a shrink-only baseline in `lint/baseline/<rule-id>.json` and counted overrides in
  `lint/overrides.json`.

- **`refuseJoinedPath` in `/commands` refuses a command path given as one argument.** `tool "projects add" --help` —
  what a zsh loop over `$c` passes — made Commander print the root help, and an agent read it as a missing
  command. Called on the words before `parseAsync`, it throws a `validation_error` naming the words to type. A
  CLI adopts it at its next bump; memo has the same check of its own until then.

### Fixed

- **`isCliError` recognises an error made by another copy of the package.** It checked `instanceof`, which is
  false when a CLI and one of its dependencies each load their own cli-base during a pin bump. It
  now checks a brand set by the constructor; `deadline` and `createOutputBuffer` use it too. Both copies must be
  this release or later: an error made by 0.21.0 carries no brand. Use `isCliError(error)` instead of
  `error instanceof CliError`.

## 0.21.0 — 11.10.2026

### Changed — may break callers

- **The package is now `@wirecat/cli-base`, and the repository `WireCatLabs/cli-base`.** The code is the same as
  0.20.0. Change every `@wirecat/cli-core` import, `extends` (`biome.json`, `tsconfig*.json`), lefthook,
  cspell, rumdl and vale path, and every `uses: WireCatLabs/cli-core/.github/workflows/…` to `cli-base`. The
  name `@wirecat/cli-core` is not deprecated: the messenger layer, now `@wirecat/cli-messaging`, takes it over
  in a later release, with versions above 0.24x, so a pin such as `>=0.20.0 <0.21.0` never crosses over. The
  code generator's default imports are now `@wirecat/cli-base/codegen` and `/codegen/runtime`; pass
  `coreImport` and `runtimeImport` to keep the old ones.

## 0.20.0 — 11.10.2026

### Changed — may break callers

- **`resolvePaths` gives the XDG layout on macOS too** — `~/.config/<app>`, `~/.local/share/<app>` and
  `~/.cache/<app>`, or the `XDG_*` variables when set — instead of `~/Library/Preferences`,
  `~/Library/Application Support` and `~/Library/Caches`. One layout on every Unix is one set of
  documentation and one place to look. Linux and Windows paths do not change, and the `*_DIR` overrides
  still win. It now reads `HOME`, the `XDG_*` variables, `USERPROFILE`, `APPDATA` and `LOCALAPPDATA`
  from the `env` it is given, not from the global `process.env`, and takes an optional `platform`.
  **On macOS, a CLI that adopts this release finds none of its existing files** until it calls
  `migrateLegacyMacPaths` at start. A keyring service name built from the config path changes with it.

### Added

- **`migrateLegacyMacPaths` moves an older release's `~/Library` folders to the new ones**, once.
  On macOS, with no `*_DIR` override set, it moves each old folder whose new one is missing or empty,
  all of them or none, and returns what moved. It never merges into a folder that has files, and
  across file systems it copies, checks the copy and keeps the old folder. It throws a
  `configuration_error` naming the processes when lsof shows a file open in a pending folder — stop a
  running `serve` or MCP server and run again. lsof sees only files open at that moment, so a caller
  that knows its own lock files should report their holders through `holders`. Call it at program start, before anything resolves a
  path; with nothing to move it costs one `lstat` per folder. `legacyMacPaths` gives the old folders.

### Removed

- **The `env-paths` dependency.** The paths it gave on Windows are kept as they were.

## 0.19.4 — 11.10.2026

### Fixed

- Package references, documentation and fixtures use the WireCat namespace throughout.


- The owner-migration helper covers meetings, testing, Zoom and the shared organization repositories, so their links and package names migrate with the original CLIs.

## 0.19.3 — 10.10.2026

### Fixed

- **Zero command deadlines abort synchronously** before a body can execute, matching the documented
  immediate deadline instead of scheduling a timer that could lose to a fast command. They create
  no sleep or timer; an already aborted parent retains its cancellation reason.

## 0.19.2 — 10.10.2026

### Added

- **Portable command control helpers** expose `fieldsOf`, `projectFields`, `createOutputBuffer`
  and `createDeadline` from the root export. Field projection retains list and operation metadata;
  a bounded UTF-8 buffer delays data until hosts finish cleanup. Deadlines use injected sleep and
  cancellation, waiting for the body to settle before callers close resources. Callers must propagate
  the signal, dispose the deadline and discard buffered output on failure; no provider/store lifecycle
  or automatic retries are imported.

### Fixed

- Windows maintenance commands support portable relative PATH entries and custom or sanitized command-processor environments while preserving separate arguments.

### Security

- Release checks include source and secret analysis; critical production advisories and critical source findings block publication. Workflow findings are reported for review. PR security remains the fast secret scan.

## 0.19.0 — 10.10.2026

### Fixed

- Windows updater and MCP setup commands resolve through absolute PATH entries and use an explicit command processor, avoiding accidental execution from the current folder. POSIX resolution is unchanged.

### Added

- `/update` exports `executableOnPath` and `executableEnvironment` for consumers using the same Windows command resolution.

## 0.18.2 — 10.10.2026

### Changed — may break callers

- **The project is now licensed under Apache License 2.0.** See `LICENSE` for the terms.

## 0.18.1 — 10.10.2026

### Fixed

- **The shared spelling list knows `wirecat`.** `cspell` no longer flags the new package scope in READMEs.

## 0.18.0 — 10.10.2026

### Changed — may break callers

- **The package is now `@wirecat/cli-core`, and the repository is `WireCatLabs/cli-core`.** Install
  `@wirecat/cli-core` and change imports from `@wirecat/cli-core` (and its subpaths) to `@wirecat/cli-core`;
  the code is the same as 0.17.3. `@wirecat/cli-core` gets no new versions. Call the reusable workflows
  as `WireCatLabs/cli-core/.github/workflows/...`.

## 0.17.3 — 09.10.2026

### Changed — may break callers

- **Production dependency and workflow security checks run before releases.** Call the reusable
  `release-checks.yml` workflow from each release workflow and require it before building. `node-ci.yml`
  keeps lint, typecheck, coverage, build, Bun and secret scanning on changes.

### Fixed

- **Display sanitization makes Unicode tags and byte-order marks visible.** Subdivision flag emoji
  stay intact. CLI machine output continues to preserve original strings.

## 0.17.2 — 07.10.2026

### Added

- **`indent(text, spaces)` shifts every line of a block right.** A step's body under its heading, or a
  QR code, can sit indented in a setup screen. Empty lines stay empty, so no trailing spaces are printed.

## 0.17.1 — 04.10.2026

### Fixed

- **`cli-dev docs-check` and `markdownFiles` skip what is not a file or a folder.** A device or a
  pipe named `*.md` used to be read, and the check crashed. Claude Code's Bash sandbox lays devices
  over names in the working folder (`.claude/loop.md`, `.claude/skills`), so the check failed in
  every agent session with the sandbox on. A symbolic link to a file is still listed; a link to a
  folder is still not followed.

## 0.17.0 — 03.10.2026

### Changed — may break callers

- Consumers switching exhaustively over `SchemaNode` or API parameter locations must handle explicit unions and RPC body parameters. Existing HTTP models generate the same artifacts.

### Added

- API generators preserve explicit unions and Boolean literals, validate nested references, and emit schema definitions for shared command input traversal. RPC parameters can belong to the JSON body; multipart references retain their format. Source adapters can mark secret fields so consumers keep them out of generated CLI arguments.

## 0.16.0 — 02.10.2026

### Added

- **`@wirecat/cli-core/mcp` installs and checks local stdio MCP entries.** A CLI can add its existing
  MCP server to Codex or Claude Code through those clients' own commands and probe the handshake and
  tool list without calling a tool. Existing entries are refused, so callers must remove one in the
  client before changing it.
  Client commands use `cross-spawn` so npm's Windows `.cmd` shims can be started.

## 0.15.0 — 01.10.2026

### Added

- **`annotate(command, { mutates: true, local: true })`** marks a write that changes only this
  machine — a file, the keyring — and never the service. `CommandInfo.local` carries it, and
  `mutates` stays true, so a caller that tells reads from writes still sees a write.
- **`commandsPage` text takes `mutatesLocal`**, the line shown under such a command instead of
  `mutates`. Without it a local write gets no line. Before this, tg-cli labelled `config set` as
  changing Telegram.

## 0.14.0 — 01.10.2026

### Added

- **Shared settings for checking docs**: `@wirecat/cli-core/cspell` (spelling in English, British
  English and Russian, with the shared word list; code and links are not checked),
  `config/rumdl.toml` (Markdown form) and `config/vale/` (prose: filler words and long sentences in
  both languages, and tg's tone). A repository installs the tools itself — [README](docs/TOOLING.md).
- **`cli-dev docs-check --pages`** also checks `docs/` against `docs/meta.json`, the docs portal's
  page structure.

## 0.13.0 — 01.10.2026

### Added

- **`skillCommand(app, skill, environment, more)`**: `more` names skills a library ships for every CLI
  built on it, and `skill show <name>` prints one, with `{{command}}` turned into the CLI's command.
  cli-messaging ships one for linking conversations. They are printed, never installed — two CLIs
  would install the same name. Without `more`, `skill show` takes no argument, as before.
- **The shared pre-push hook runs `parity:check` after `typecheck`**, when the project has that
  script. tg-cli and max-cli check their commands and pages against cli-messaging's parity manifest
  before a push instead of a minute later in CI. A project without the script sees no change. Why in
  one command: the check builds into the same `dist/` that typecheck writes, and two `tsc` runs side
  by side race on its state file.

## 0.12.0 — 01.10.2026

### Changed — may break callers

- **`commandsPage` writes what tg-cli's own copy of it already did**: each description ends as a
  sentence, the allowed values follow it ("One of: `new`, `old`."), an argument shows its default
  as an option does, and a `~` is escaped — `~~struck~~` in a description struck out the rest of
  the row. `CommandsPageLabels` gains `oneOf` (`COMMANDS_PAGE_LABELS` has it in both languages).
  What to watch for: a regenerated `commands.md` changes on almost every row; a caller with its
  own labels adds `oneOf`.

## 0.11.0 — 01.10.2026

### Added

- **Shared configuration a CLI extends instead of copying.** `@wirecat/cli-core/tsconfig.base.json`
  (compiler options), `/tsconfig.test.json` and `/tsconfig.scripts.json` (the no-emit overlays for
  tests and `scripts/`), `/biome` (formatter, linter, the `scripts/` console rule) and
  `config/lefthook.yml` (the git hooks). Paths, file lists and import rules stay in each repository.
  What to watch for: in lefthook, the extended file overrides your own `lefthook.yml`, not the other
  way round. How to adopt each: [README](docs/TOOLING.md).
- **`cli-dev`, a command for the development scripts every CLI carried a copy of:** `slow-tests`,
  `next-version`, `version`, `docs-check` and `test-matrix`. Each prints what the script it replaces
  printed; the test matrix page names `cli-dev` in its first line, so a repository regenerates and
  commits that page once when it switches.
- **`.github/workflows/node-ci.yml`, a reusable workflow:** install, lint, typecheck, test with
  coverage, build, the extra checks a repository passes in, the Bun run and a gitleaks scan of the
  whole history.

## 0.10.0 — 01.10.2026

### Added

- **`@wirecat/cli-core/skill` installs a CLI's SKILL.md and tells agents when to.** `skillCommand`
  is the `skill` command, moved down from cli-messaging, with a new `install [--for claude|agents|all]`
  that writes the file to `~/.claude/skills/<appName>/` and `~/.agents/skills/<appName>/` and records
  the CLI's version as `metadata.version` in its frontmatter — the Agent Skills specification has no
  top-level `version`. It refuses a SKILL.md whose `name` differs from `<appName>`, the directory it
  writes to, which the specification requires to match. `skillHint` is a once-a-day line for an agent whose copy is
  missing or older than the CLI; `skillResource` serves the file to an MCP client as `<command>://skill`.
  An agent used to learn of the skill only by reading `--help`.
  What to watch for: `skillCommand` takes a third argument, the host's renderer, streams and `env`;
  it imports Commander at run time, so a CLI using `/skill` needs Commander installed, as all four do.
- **The update state file keeps a second field, `skillHintAt`,** and `writeUpdateState` now merges
  into the file as it is when written, instead of replacing it, so the two daily notices do not erase
  each other. It accepts a partial state; `readNoticeState` reads the file whether or not npm was asked.
- **`commandsPage` in `@wirecat/cli-core/commands` writes a CLI's whole `docs/commands.md`** from
  the command tree: every command at any depth, its usage, arguments and options with defaults, and
  the exit codes. The table labels come in English and Russian (`COMMANDS_PAGE_LABELS`); the CLI
  passes its own title, introduction and closing words. It is max-cli's generator, moved here so
  tg-cli gets the same page from the same code; max-cli's page comes out byte for byte the same.
- **`structureProblems` in `@wirecat/cli-core/release` checks a docs folder against its
  `meta.json`**, the sidebar the docs portal reads: every listed page exists, every page is listed
  once, the required pages are there (`REQUIRED_PAGES`), `meta.json` holds only Fumadocs' keys,
  and each page has exactly one `# ` heading, first. `README.md` in the folder is left out — it is
  the contributors' index.

### Fixed

- **`Credentials.write` refuses to replace a credentials file it cannot parse.** It used to read a
  broken file as empty, and the next write replaced it, losing every other secret stored in it. Now
  it throws a `CliError` with code `configuration_error` that names the file and never quotes it.
  `read` still treats such a file as holding nothing, and `remove` leaves it alone.
  What to watch for: `write` can now throw when the keyring is unavailable and the file is broken —
  the user fixes the file or moves it aside. An empty file counts as broken.
- **A generated Valibot schema accepts a 64-bit integer enum.** The values are matched as the
  decimal strings a 64-bit integer becomes, as the generated type already said; before, no input
  passed.
- **Generation stops, naming the schema, when an `allOf` reaches its own schema**, directly or
  through others. It used to overflow the stack.

## 0.9.0 — 30.09.2026

### Added

- **`@wirecat/cli-core/release` holds the release checks that max-cli and tg-cli share.** A runner,
  `releaseCheck`, that runs every check and prints one `ok` or `FAIL` line each, and the checks a
  program can decide: a command that must exit 0, the version not yet on npm, the package contents,
  the changelog's shape, links and anchors in the documents, and the version in `package.json` and
  `src/version.ts` in step. Until now each CLI kept its own copy, and the copies had drifted apart.
  Each caller passes its own changelog headings, id prefixes and user pages.

## 0.8.0 — 27.09.2026

### Added

- **`@wirecat/cli-core/codegen` generates an API catalog from an official description, at build
  time.** It reads a format-neutral `ApiModel` — each operation with an `http` or `rpc` binding, an
  effect (`read`, `write`, `destructive`) and how far its source can be trusted — and writes
  TypeScript types, Valibot schemas, an operation manifest and a coverage page. `writeArtifacts`
  writes them, or with `check` only reports which are stale.
  Why: max-cli's bot commands are generated from the MAX Bot API description, and the same machinery
  serves any CLI that has such a description.
  What to watch for: generation stops, naming the problem, on colliding names, an operation not
  classified as a read or a write, an override that matches nothing, an unknown reference or a
  construct it cannot express — it never drops an operation or falls back to `any`. No parser ships:
  the OpenAPI or Postman adapter lives in the CLI that owns the source.
- **`@wirecat/cli-core/codegen/runtime`**, the few number helpers the generated schemas import at run
  time. A 64-bit integer comes out as its exact decimal string from a `lossless-json` number; any
  other integer that does not fit a JS number fails instead of rounding.
  What to watch for: the schemas decode, they do not encode — validate a request with the schema,
  then send the original lossless value.
