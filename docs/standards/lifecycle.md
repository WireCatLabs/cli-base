# Lifecycle

## Scope

How a process starts and ends: nothing opens before it is needed, the code that opens a resource closes it, a
one-shot command exits, everything that was opened is closed before the answer is printed, an exclusive
connection is held by one process only, and a long sync carries on after a kill.

Rule ids on this page are `WC-LIFE-<n>`. How to read a rule, how ids work and which rule wins are in the
[index](README.md). How a command declares `lifetime` and `cooperative` is on the [commands](commands.md) page. The
exit codes are on the [output](output.md) page.

A "one-shot" command does one job and ends: most commands. A "long-running" command declares
`lifetime: "persistent"` (it runs until it is stopped, such as `serve` or `watch`) or `lifetime: "interactive"` (it
waits for a person, such as a login).

A "run" is one command's record: what it was, as typed, how it ended, and its events, which never hold content. The
rules on what a run may hold are [WC-SECR-1](security.md#wc-secr-1--private-data-and-secrets-never-reach-a-log-a-fixture-or-a-committed-document)
and [WC-SECR-2](security.md#wc-secr-2--a-log-keeps-only-known-attribute-keys-and-hides-content-keys).

### Who follows these rules today

- **WC-LIFE-15:** tg, max, wa, gcal, mail, drive, wcat, zm and the template.
- **WC-LIFE-16:** cli-core's shared calendar `sync`, from cli-core 0.464.0 (cli-core #2118); gcal has it. The
  deadlines of WC-LIFE-5 come with the same release. cli-core's shared CRM `sync`, from cli-core 0.591.0 (cli-core
  #2553), declares `cooperative` and `partial` and takes `--max-pages`; b24 has it. The other syncs (`messages sync`
  in tg, max and wa, drive's `sync`, mail's `sync`, zm's `recordings sync`) are cooperative but spend no request
  budget yet. gcal sets `requestMs` to 1.5 s, b24 to 1 s: a Bitrix24 portal allows 2 requests a second, shared by
  every app and webhook.
- **WC-LIFE-18:** cli-core's mail `syncMail`, from cli-core 0.473.0 (cli-core #2144), and mail-cli's IMAP source.
  No other CLI times out or retries a request by this rule yet; each has its own handling (tg, max and wa through
  their messenger libraries).

## One-shot commands

### WC-LIFE-1 · The code that opens a resource closes it, so a one-shot command exits when it has answered

- **Why:** a resource with no clear owner is closed twice or never, and a command that prints its answer and then
  hangs blocks every pipe and every agent that waits for it.
- **Enforced by:** review only.
- **Example:** whatever opens a socket, a timer, a listener, a store or a child process closes it in a `finally`, or
  in an equivalent wrapper, on every exit path: success, failure, timeout and cancel. The command context opens the
  services with `withServices` and closes what it opened. A service never closes a connection it was handed, and a
  borrowed connection has a `close` that does nothing. A CLI's bin sets `process.exitCode` and does not call
  `process.exit`, so one handle left open keeps the process alive.
- **Exceptions:** a `persistent` or `interactive` command does not exit after one answer
  ([WC-CMD-18](commands.md#wc-cmd-18--declare-lifetime-and-cooperative-instead-of-matching-command-names)), but it
  still closes what it opened when it stops.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-LIFE-2 · Open a one-shot connection with updates off

- **Why:** a connection that listens for updates keeps the process busy after the answer.
- **Enforced by:** review only.
- **Example:** `chats list` connects, reads and closes. Only `watch` and `serve` open with updates on.
- **Exceptions:** a protocol with no connection that has updates off, such as WhatsApp, where the server delivers
  queued messages on every connect. Then the one-shot command does not wait for updates, and whatever arrives is
  either saved to the store or left unacknowledged, so the server delivers it again. It is never acknowledged and
  dropped.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-LIFE-3 · Hand what you open to the runner, so a timeout or a signal closes it too

- **Why:** a command cut short never reaches its own `finally` in time.
- **Enforced by:** review only.
- **Example:** register a connection or a store with `trackCloseable` from the command environment. On abort, the
  runner closes every tracked resource. When the command ends, it closes them again and waits at most one second.
- **Exceptions:** none.
- **Applies to:** CLIs that run on cli-core's `run()`. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-LIFE-4 · Close what a command opened before its answer counts as final

- **Why:** a close that fails can change the answer, for example a store write that was not committed.
- **Enforced by:** review only.
- **Example:** close the store, then print. Where output is made before the close, hold it in cli-base's
  `createOutputBuffer`, `flush` it only after the close succeeded, and `discard` it on failure. zoom does this for
  every command.
- **Exceptions:** cli-core's runner prints as the command writes and closes tracked resources after. A command on it
  closes its own resources before it returns its answer, and uses the runner's close only as a safety net.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-LIFE-5 · Bound every one-shot command by a deadline

| Command | At a terminal or in a script | Over MCP, the client waits on the answer | Over MCP, the client polls a task |
|---|---|---|---|
| one-shot | 30 s | 30 s | (no task: 30 s) |
| `cooperative` ([WC-LIFE-10](#wc-life-10--mark-a-long-command-cooperative-when-it-should-stop-at-its-own-pace-and-keep-its-work)) | 5 min | 45 s | 5 min |
| `cooperative` that also declares `partial` (a resumable sync) | 15 min | 45 s | 15 min |
| marked long and cannot be split (`runsLong`, such as hearing voice messages) | 5 min | 5 min; after 20 s it answers that it started, and the run goes on | 5 min |

`--timeout 2m` or the `<PREFIX>_TIMEOUT` variable sets the deadline, higher or lower. The owner sets the default of
the three long kinds once for every CLI on the computer with `long_command_timeout` in the shared config, beside the
AI model setting (`config set long_command_timeout 20m`, the owner's only); it holds wherever no client waits on the
answer. Past the deadline a one-shot command fails with `timeout` (exit 9).

Over MCP the server chooses by what the client can do:

- A client that declares the tasks extension (`io.modelcontextprotocol/tasks`, MCP 2026-07-28) on its request gets a
  task back at once for a long command. The command keeps running, and the client polls `tasks/get` and stops it with
  `tasks/cancel`; the agent spends no tokens while it waits.
- Any other client keeps the answer it waits for: 45 s for a cooperative command, `partial` with `next` for a resumable
  one ([WC-LIFE-16](#wc-life-16--a-sync-spends-a-request-budget-sized-to-its-deadline-and-its-answer-says-how-to-continue)).
- A long command that cannot be split and is still running after 20 s answers a client without tasks that it
  started, with the id of the run doing the work and `runs show <id>`, which reads the run's record while it goes on.
  It keeps running. When the owner turned recording off, the answer says it started and names no run: no record is
  written for it. The client's cancel stops the command until that answer goes out; after it, the server's close
  does.

Only the long kinds take a `timeout` input in their MCP schema; no other tool has one. Their help says how long they
usually take, what happens at the limit, and how to go on.

A call answered early still holds the server's one-at-a-time queue, so two commands never share the journal, the
registry and the connection at once. A task or a run that started holds it until it ends, within its own deadline.
Meanwhile every other call, and any already waiting, is refused at once with `rate_limited` (reason `mcp.busy`, safe
to retry), naming the task or the run to follow: a client would cut a call that waits that long, so waiting would fail
it anyway. A command its deadline or a cancel cut off holds the queue until it and the provider calls it left have
stopped, up to 60 s, and the next call waits for it as usual. `tasks/get`, `tasks/cancel` and the run log's readers
(`runs list`, `runs show`, `runs path`) never wait in the queue, so a client can follow a run.

- **Why:** a CLI does not know its client's patience, and clients differ a lot. claude.ai and Claude Desktop cut a tool
  call at 240 s ([Claude connector docs](https://claude.com/docs/connectors/building)); Claude Code waits far longer
  and moves a call to the background ([its MCP page](https://code.claude.com/docs/en/mcp)); a client on the MCP
  TypeScript SDK's default cuts at about 60 s (`DEFAULT_REQUEST_TIMEOUT_MSEC`). A bound guessed for every client either
  cuts a command that cannot be split, so it never finishes for an agent, or drops the `partial` + `next` answer a
  short-waiting client needs. Choosing by what the client declared keeps both. A command that does not watch the
  signal keeps going after its answer; letting the next call start beside it would run two commands on one connection.
- **Enforced by:** `cli-core: src/cli/deadline.test.ts` · `cli-core: src/cli/program.test.ts` ·
  `cli-core: src/mcp/long-calls.test.ts` · `cli-core: src/mcp/queue.test.ts`.
- **Example:** a calendar `sync` in a terminal may run 15 minutes. Called over MCP by a client that waits, it stops at
  45 seconds with what it saved; called by a client that polls tasks, it answers with a task at once and runs up to 15
  minutes. `tg personal messages list "Book club" --transcribe` from a client without tasks answers
  `state: "started"` with `run_id` and a `runs show` step. cli-core's `DEFAULT_COMMAND_MS`,
  `DEFAULT_COOPERATIVE_MS`, `DEFAULT_SYNC_MS` and `DEFAULT_AGENT_COOPERATIVE_MS` (`src/cli/execution.ts`) hold the
  values, and `run()` picks one when it starts the command.
- **Exceptions:** a `persistent` command has no deadline and ignores `--timeout`. An `interactive` command has none
  while a person is at the terminal; run headless, it keeps the deadline. `--help` and `--version` need none. A
  background fetch started with `<PREFIX>_BACKFILL_JOB` is bounded only by an explicit `--timeout`. A 2025-era MCP
  client and the every-profile proxy get no tasks: the extension is read from the 2026-07-28 request envelope only.
- **Applies to:** CLIs that run on cli-core's `run()`; other CLIs use cli-base's `createDeadline`. **Since:** cli-base
  0.41.0 (the cooperative deadlines: cli-base 0.65.0, cli-core 0.464.0; tasks, the started answer and the shared
  bound: the cli-core release after 3.15.1). **Rulings:** the owner's deadlines and request budgets (2026-10-27); the
  owner's ruling of 2026-12-06 to answer by what the client can do (implementing cli-core#3773, after cli-core#3664 and
  cli-base#816 by Lyapsus).

### WC-LIFE-6 · Open nothing until an action needs it

- **Why:** `commands --json`, help and completion must work with no account, database, keyring or network, on a
  machine with a broken config; completion runs on every Tab.
- **Enforced by:** review only.
- **Example:** importing a module opens nothing. A service is a factory over its dependencies, and the connection,
  the store and the account open on first use. A read from the store never connects. Heavy engines (speech, charts,
  PDF) load on first use. The config and the source load only when an action needs them, so `zm --help` works with a
  corrupt config.
- **Exceptions:** none.
- **Applies to:** all CLIs and the shared packages. **Since:** cli-base 0.41.0. **Rulings:** none.

## Long-running commands

### WC-LIFE-7 · Merged into [WC-CMD-18](commands.md#wc-cmd-18--declare-lifetime-and-cooperative-instead-of-matching-command-names)

### WC-LIFE-8 · End a command on Ctrl-C or SIGTERM by aborting the run, and exit with the shell's code

- **Why:** a signal is how a person or a service manager stops a command, and the exit code tells them how it ended.
- **Enforced by:** `cli-core: src/cli/agent-contract.test.ts` · `src/exit-codes.test.ts`.
- **Example:** the signal aborts the run's signal and closes tracked resources. A one-shot command exits 130 on
  Ctrl-C (SIGINT) and 143 on SIGTERM, with a `cancelled` error. A `persistent` command exits 0 on either: being
  stopped is how it ends. A closed pipe (`tg chats list --json | head`) ends quietly with exit 0 and no stack trace.
- **Exceptions:** a run relayed through `serve` adds no signal handlers of its own (WC-LIFE-11). A one-shot command
  may enter a wait the person ends on purpose with cli-core's `untilStopped()` (cli-core 0.328.0), such as wa's
  `setup` waiting for the history the phone sends after linking. Ctrl-C, SIGTERM, a cancel or an explicit `--timeout`
  then ends only that wait: the command answers with what it got and exits 0, because stopping is the expected end.
  The wait has no default deadline. A second signal ends the command with 130 or 143 as above. However the wait
  ends, the steps after it are one-shot again (cli-core 0.334.0): bounded by the deadline, and ended by a signal with
  130 or 143. A write that the stop cuts still follows WC-LIFE-9.
- **Applies to:** CLIs that run on cli-core's `run()`. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-LIFE-9 · Never let an abort hide a write that was in flight

The same holds when a write's answer is lost: a timeout, a reset connection or a server error after the request
left. The transport sends a write once and never resends it on its own, with or without an idempotency key. The one
exception is a provider that a live check
([WC-TEST-18](testing.md#wc-test-18--check-the-real-service-by-hand-never-in-the-test-suite)) showed keeps one copy
for a repeated key; the transport names that check where it resends. Otherwise the command fails with
`outcome_unknown` and names the write's `operation_id`, and the caller repeats it only with `--operation-id`
([WC-OUT-20](output.md#wc-out-20--mark-a-failure-safe-to-retry-only-when-repeating-it-cannot-do-harm)).

- **Why:** a caller that sees "cancelled" might repeat a send that already went out. A transport that resends on its
  own makes the same second write with nobody asking: bitrix24-cli resent writes up to three times with an
  idempotency key that nobody had checked the portal honours.
- **Enforced by:** `cli-core: src/cli/deadline.test.ts` · `cli-core: src/cli/execution.test.ts` · a CLI's own
  transport: review only, check planned: a transport test that a write whose answer is lost is sent once and ends in
  outcome_unknown.
- **Example:** when a timeout or a signal cuts a write that already left, the run fails with `outcome_unknown` and
  names the write's `operation_id`. It is never retried automatically. A read may still be retried by the transport.
- **Exceptions:** none.
- **Applies to:** CLIs that run on cli-core's `run()`; the transport's single send, every CLI that writes to a
  provider. **Since:** cli-base 0.41.0 (a lost answer and the single send: cli-base 0.80.1). **Rulings:** none.

### WC-LIFE-10 · Mark a long command `cooperative` when it should stop at its own pace and keep its work

- **Why:** cutting a long fetch mid-page loses what it already read.
- **Enforced by:** review only.
- **Example:** `annotate(fetch, { cooperative: true })`. The runner then does not cut the command when the run is
  aborted from outside. The command passes the signal to every operation that can be cancelled, checks it before
  each write, and stops after the current step. `persistent` commands count as cooperative. A cooperative command
  gets the longer deadline of WC-LIFE-5 and, over MCP, a task for a client that polls one; a sync among them spends a
  request budget (WC-LIFE-16), so it stops before the deadline instead of at it. A task's `tasks/cancel` is such an
  abort: the command stops after its current step and the task ends `cancelled` or with what it kept.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

## Exclusive connections

### WC-LIFE-11 · Run commands through `serve` when the messenger allows one connection per account

- **Why:** a second connection pushes the first off, so a one-shot command would cut `serve`.
- **Enforced by:** review only.
- **Example:** the messenger sets `Messenger.connection: "exclusive"`. While `serve` holds the connection, a command
  that reaches the messenger is sent to `serve` over a private Unix socket and runs there on the held connection,
  with the client's environment, so the permissions and the read-only lock still hold. Every command that connects,
  a CLI's own commands included, connects through `connectFor`: a relayed run gets serve's own adapter, and a run for
  another profile is refused. With no live `serve`, the command connects on its own. A `serve` that offers the socket
  but does not answer gives `provider_unavailable`, never a second connection.
- **Exceptions:** `serve`, `server`, `bot`, logins, `--offline`, `--dry-run` and `mcp serve --http` are not relayed.
- **Applies to:** messenger CLIs with an exclusive connection (wa today). **Since:** cli-base 0.41.0.
  **Rulings:** NEED-1389.

## Resumable syncs

A long sync — a mailbox, a chat history, a Drive folder, a recording archive — is stopped by a kill, a reboot or a
provider's limit as often as it ends. These three rules make the next run carry on, and WC-LIFE-16 stops a run
before its deadline.

### WC-LIFE-12 · Save a long sync's work per item or per page, so a kill loses nothing saved

- **Why:** a sync that saves only at the end loses hours of work to one kill.
- **Enforced by:** review only.
- **Example:** each page of a chat's history goes into the store in its own transaction as it arrives, and the
  position moves with it. drive saves its first folder walk in its state file as it goes.
- **Exceptions:** none.
- **Applies to:** every CLI with a sync. **Since:** cli-base 0.43.0. **Rulings:** none.

### WC-LIFE-13 · A rerun goes on from where the last run stopped, and starting over is an option

- **Why:** a rerun that lists or pages everything again repeats the work the kill cut short.
- **Enforced by:** `drive-cli: src/sync.test.ts`.
- **Example:** a rerun skips what is stored and does not redo the listing or paging that got there. The position
  lives in the store when the store already holds it: tg and max keep the held stretch of each chat, so
  `messages sync --all` skips a chat held to its newest message; zm keeps
  the checkpoint of `recordings sync`. Otherwise it lives in a checkpoint file,
  `<state>/checkpoints/<profile>/<job>.json`, written with `saveCheckpoint` and read with `readCheckpoint` from
  `@wirecat/cli-core/background`. The write is atomic, and a torn file reads as no checkpoint: one run from the start,
  never a failed run. Starting over is `--rescan`, as in `drive personal sync --rescan`; it is in the cli-base flag
  registry.
- **Exceptions:** none. No CLI uses the checkpoint file yet; drive keeps its position in its own state file.
- **Applies to:** every CLI with a sync. **Since:** cli-base 0.43.0. **Rulings:** none.

### WC-LIFE-14 · A sync's status command says how far it is, in one shape

- **Why:** a person or an agent deciding whether to wait or rerun needs the same answer from every CLI.
- **Enforced by:** `cli-core: src/background/checkpoints.test.ts`.
- **Example:** `progressOf` from `@wirecat/cli-core/background` builds
  `{ job, profile, done, total, remaining, state, updated_at, cursor_age_ms }`, and `progressLine` prints it on one
  line in text. `state` is `partial` or `complete`; `total` and `remaining` are `null` when the source does not say how
  much there is. The mail CLI's `mail <profile> status` answers with it, and the messenger CLIs' `store jobs show`
  answers with it as `progress`.
- **Exceptions:** none. drive and zm print no progress shape yet; that is a known gap. Whether the last scheduled run
  failed is a different question, answered by `recordRun` and `failingNotice` in cli-core's schedules.
- **Applies to:** every CLI with a sync. **Since:** cli-base 0.43.0. **Rulings:** none.

## Runs

### WC-LIFE-15 · Keep a run log through cli-core, and read it back with `runs`

Every failed command is kept as a run, and so is every command that does its work inside cli-core's run
(`context.run`, or `startRecording` in a program of its own). `record: false` in the config keeps failures only;
`--no-record` keeps nothing; `--record` keeps a success the config, WireCat Desktop or a command that runs until
stopped would not. A run keeps the command line as typed, secrets hidden; `record_input: false` masks every value
that may be content
([WC-SECR-1](security.md#wc-secr-1--private-data-and-secrets-never-reach-a-log-a-fixture-or-a-committed-document)).
A run is a folder `<state>/runs/<day>/<run_id>/` with
`run.json` and `events.jsonl`, one log record per line. `runs list` and `runs show` read it.

- A CLI that runs its program through cli-core's `run` gets the failure log and `--record`/`--no-record` from it,
  and adds `runsCommand(app)` to its commands. Its configuration is `settingsFor(app)`, or a `resolveSettings` that
  returns the owner's `record` and `keep_runs_for_days` as `keepFailedRuns` and `keepRunsForDays`, never fixed values.
- A CLI with a program of its own opens each command's run with `startRecording` from `@wirecat/cli-core/cli`,
  ends it with `succeed` or `fail`, adds `--record` and `--no-record` at the root and registers `runsCommand(app)`.
  Its run keeps the command line only when cli-core is given the words it parsed: `context: runContextOf({ program,
  argv, … })` to `startRecording`, or `argv` in the program's environment (`provide`) under `recordRuns`.

- **Why:** when a command fails, a person or an agent needs to see what it did, in the same place and shape in every
  CLI. Without the rule, three CLIs shipped with no run log, and one switched cli-core's off.
- **Enforced by:** `missing-run-log`.
- **Example:** `tg --bogus` fails, `tg runs list` shows that run as `failed`, and `tg runs show <run_id>` shows its
  events.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.56.0. **Rulings:** none.

## Request budgets

A sync that resumes (WC-LIFE-12 to WC-LIFE-14) also stops on its own before its deadline.

### WC-LIFE-16 · A sync spends a request budget sized to its deadline, and its answer says how to continue

Before each request to the provider, a sync asks its budget whether one more may go. The budget is

`requests = floor((deadline − margin) / requestMs)`, at least one,

where `margin` is the larger of 5 s and 15 % of the deadline, and `requestMs` is how long one request of this CLI is
expected to take: one constant per CLI, `AppIdentity.requestMs` (2 s when it is not set). `--timeout` changes the
deadline, and the budget is computed again from it; `--max-pages <pages>` can only lower it. The budget also stops
when the deadline is closer than the margin plus the slowest request so far, and when the run is cancelled.

When the budget stops the sync before its end, the sync saves where it is (WC-LIFE-12), exits 0 as a declared
`partial` answer ([WC-OUT-8](output.md#wc-out-8--exit-0-on-a-partial-answer-only-when-the-command-declares-partial))
and says in the answer why it stopped and how far it got. Its `next` holds the exact command that continues it, the
same `sync` with the same budget and timeout, marked safe to run unasked; over MCP the step carries that command and
its arguments for the `read` tool. A run that moved nothing on offers no step, so an agent cannot loop. The sync's
status command answers how far it is
([WC-LIFE-14](#wc-life-14--a-syncs-status-command-says-how-far-it-is-in-one-shape)).

- **Why:** a first sync of a large account does not fit one deadline. Without a budget the deadline cuts it mid-page
  and the run loses its round; with one, every run ends with an answer, saves its work and says how to go on. One
  `requestMs` per CLI, in one place, keeps the arithmetic the same in every sync of that CLI.
- **Enforced by:** `cli-core: src/background/budget.test.ts` · `cli-core: src/calendar/testing/sync-contract.ts`.
- **Example:** `gcal personal sync` over MCP, for a client that waits on the answer, has 45 s: margin 6.75 s, so with
  gcal's 1.5 s about 25 requests. For a client that polls a task it has the terminal's 15 minutes (WC-LIFE-5). It
  answers `state: "partial"`, `stopped: "requests"`, `progress: { calendars, calendarsDone, requests, saved }`, and
  `next` with `gcal personal sync`; `gcal personal store status` shows each calendar's progress. `b24 work sync`, with
  b24's 1 s, gets 38 requests in the same 45 s. cli-core builds the budget
  with `runBudgetOf(command, maxPages)` from `@wirecat/cli-core/cli` over `runBudget` in
  `@wirecat/cli-core/background`.
- **Exceptions:** known gaps, as of 2026-11-09: only cli-core's calendar and CRM syncs spend a budget, so gcal and
  b24 (see "Who follows"). The
  continuing step names the command, not the MCP tool, and until the WC-CMD-17 follow-up the router sends that
  command to `write`, not `read`.
- **Applies to:** every CLI with a sync. **Since:** cli-base 0.65.0. **Rulings:** the owner's deadlines and request
  budgets (2026-10-27).

## Requests to the provider

### WC-LIFE-17 · Send every request to the provider inside cli-core's command run, with the run's events

A command reaches the provider only inside its run: `baseContext(command, …).run((events) => …)`, a cli-core command
factory, or `startRecording` in a program of its own. It hands that run's `events` to the transport. A helper that
builds settings with `resolveSettings` and calls the provider outside the run loses everything the run gives.

- **Why:** outside the run there is no `--timeout` deadline
  ([WC-LIFE-5](#wc-life-5--bound-every-one-shot-command-by-a-deadline)), no record of a success, no request in the
  run's events, no `run_id` or `duration_ms` in `meta`, and none of an MCP server's stricter levels. bitrix24-cli's
  own `contextOf` shipped that way, and `missing-run-log` passed, since cli-core keeps every failed command as a run
  anyway.
- **Enforced by:** `config/lint/no-own-settings.grit`, for settings resolved on their own. That the request
  happens inside the run: review only, check planned: a cli-core test kit contract that runs each remote command
  against the CLI's fake with --record and expects a run named after the command, the request in its events, and a
  timeout (exit 9) from a fake that never answers.
- **Example:** gcal's `api` command calls
  `baseContext(command, configuration.resolveSettings).run((events) => use(googleApi({ ...options, events })))`.
  `b24 work deals list --json` answers a `run_id` that names `deals-list`.
- **Exceptions:** known gap, as of 2026-11-06: beeline's `session` commands build their own context and enter no run.
- **Applies to:** every CLI that reaches a provider. **Since:** cli-base 0.80.1. **Rulings:** none.

### WC-LIFE-18 · Give every request to a provider its own timeout, and retry only a read that failed in transit

A request has its own limit, apart from the command's deadline ([WC-LIFE-5](#wc-life-5--bound-every-one-shot-command-by-a-deadline))
and from the socket's idle limit, which only catches a dead line. The limit is the smaller of a per-request default
and the time left to the deadline. Past it the request is closed and fails as `timeout`. The default is 60 s. A CLI
may set a longer one in one place, next to its `requestMs`, with the measurement that justifies it.

A failed request is sent again only when all of these hold:

1. **It reads and changes nothing on the service.** A write is never retried here: it ends as `outcome_unknown`
   ([WC-OUT-20](output.md#wc-out-20--mark-a-failure-safe-to-retry-only-when-repeating-it-cannot-do-harm)).
2. **It failed in transit or for a moment**: the connection was closed or reset, the request timed out, DNS failed for
   a moment, or the service said it is unavailable for now (HTTP 502, 503, 504, IMAP `NO [UNAVAILABLE]`, or HTTP 429
   and `THROTTLED` with a wait it names). A login that was refused, a bad request and every other 4xx are not
   retried.
3. **The budget and the deadline allow it.** Each retry takes one request from the run's budget
   ([WC-LIFE-16](#wc-life-16--a-sync-spends-a-request-budget-sized-to-its-deadline-and-its-answer-says-how-to-continue)),
   and it is not made when its wait and the deadline's margin would end after the deadline, or when the run is
   cancelled. A command with no budget stops at 8 attempts for one request.
4. **A reconnect proves it is still the same place.** A connection opened again checks the position identity it
   depends on (an IMAP UIDVALIDITY, a cursor's epoch) before going on. A changed one stops the run with
   `invalid_response` and is not retried.

The wait before attempt *n* + 1 is 1 s, 3 s, then 10 s for every later one, each multiplied by a random 0.5 to 1.5 so
parallel runs do not retry in step. A wait the service names (`Retry-After`, `retry_after_ms`) wins when it is longer.

One item of a batch failing while the rest succeed does not fail the batch. The item is marked not read, asked for once
more at the end of the run, and if it still fails it is left for the next run, never stored as done in the resume
point ([WC-LIFE-12](#wc-life-12--save-a-long-syncs-work-per-item-or-per-page-so-a-kill-loses-nothing-saved)). The answer
counts such items.

When the retries run out, the error is the one the failure would have been, marked `retryable`, with the transport's
own code as `details.cause_code` (`NoConnection`, `ETIMEDOUT`, `RequestTimeout`, a server response code such as
`UNAVAILABLE`): letters, digits, `.`, `_` and `-`, at most 40, never the server's text, which can quote mail or names.
A run keeps it, so `runs show` says why a run failed.

- **Why:** a provider that is slow or drops a connection now and then is the normal case, not an error. Yandex 360
  answers `NO [UNAVAILABLE]` for single messages and then closes the connection, and a sync that treats the first one
  as the end of the run never finishes. Retries that did not count against the budget or the deadline would make a run
  outlive the limit the owner set, and a retry of a write could send twice.
- **Enforced by:** `cli-core: src/mail/sync.test.ts` · `cli-core: src/runs/error-detail.test.ts`.
- **Example:** mail-cli's IMAP source (`src/mail/imap/connection.ts`): a command that times out after 90 s, or a
  connection the server closes, is retried on a new connection after about 1, 3 and 10 s while the run's budget and
  deadline allow, and the run stops if UIDVALIDITY changed. A message Yandex refuses is asked for again at the end of
  the sync.
- **Exceptions:** a connection held by `serve` ([WC-LIFE-11](#wc-life-11--run-commands-through-serve-when-the-messenger-allows-one-connection-per-account))
  reconnects by its messenger library's own rules. A request that needs a person (a login) is not retried.
- **Applies to:** every CLI that sends requests to a provider. **Since:** cli-base 3.1.8. **Rulings:** the owner's
  timeouts and retries (2026-12-01: 60 s per request, retries after 1, 3 and 10 s).

## Sources

These documents explain the rules on this page in more detail. Where one of them disagrees with this page, this page
holds.

- [cli-core `ARCHITECTURE.md`](https://github.com/WireCatLabs/cli-core/blob/main/docs/dev/ARCHITECTURE.md)
- [cli-core `STANDARD.md`](https://github.com/WireCatLabs/cli-core/blob/main/docs/dev/STANDARD.md), "Agent execution
  contract"
- [cli-base API reference](https://github.com/WireCatLabs/cli-base/blob/main/docs/REFERENCE.md)
- [cli-core `STANDARD.md`, "Resumable syncs"](https://github.com/WireCatLabs/cli-core/blob/9be227198793fabf506ee946b10aaad94d84d519/docs/dev/STANDARD.md#resumable-syncs)
