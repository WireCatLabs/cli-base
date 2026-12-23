# Output

## Scope

What a command prints and how it fails: data on stdout and nothing else in machine mode, the envelopes, errors and
exit codes, partial answers, field projection and retries.

Rule ids on this page are `WC-OUT-<n>`. How to read a rule, how ids work and which rule wins are in the
[index](README.md). What a command declares about itself is on the [commands](commands.md) page. How a process ends
on a signal is on the [lifecycle](lifecycle.md) page.

"Machine mode" means `--json` or `--jsonl`. The shapes below are Valibot schemas in cli-base
[`src/standards/output.ts`](https://github.com/WireCatLabs/cli-base/blob/main/src/standards/output.ts) and
[`src/standards/errors.ts`](https://github.com/WireCatLabs/cli-base/blob/main/src/standards/errors.ts). They also emit
JSON Schema 2020-12.

## Streams

### WC-OUT-1 · Put data on stdout and nothing else in machine mode

- **Why:** agents and scripts parse stdout, and one stray line breaks every caller.
- **Enforced by:** review only.
- **Example:** `tg chats list --json | jq .items` gets one JSON value. Notes, warnings, progress and next-step hints go
  to stderr. cli-base's renderer sends every diagnostic to stderr in every mode, and in machine mode it drops the
  `✓` and `·` marks.
- **Exceptions:** an explicit `--help` or `--version` prints text on stdout and exits 0.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-88.

### WC-OUT-2 · Build the human view from the same facts as the machine answer

- **Why:** machine output stays one stable value, and the human view can change freely.
- **Enforced by:** review only.
- **Example:** the command builds one answer object. `--json` prints it whole, and the pretty view draws its items.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-3 · Fail loudly for what the person asked for, and quietly, with a reason on stderr, for the rest

- **Why:** a side task that breaks must not hide the answer, and a main task that breaks must not look like success.
- **Enforced by:** review only.
- **Example:** a send that fails exits non-zero. A side check nobody asked for that fails writes one line to stderr,
  and the command keeps its own exit code. Once a write is under way, a run log that cannot be written is a warning
  and never changes the exit code.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-97, NEED-133.

## Envelopes

### WC-OUT-4 · Answer every JSON request with one envelope: a list or one thing

- **Why:** a caller reads `items` or `item`, `page` and `meta` in the same place in every command of every CLI.
- **Enforced by:** `cli-core: src/cli/envelope.test.ts` · `cli-core: src/mcp/output-schema.test.ts`.
- **Example:** a list is `{ items, page, next?, missing?, meta }`. One thing is `{ item, next?, missing?, meta }`.
  cli-core builds them with `listOf` and `itemOf`, and its `renderAnswer` refuses any other shape. A list never
  answers a bare array. A `--dry-run` preview is one thing: `{ item: <preview>, meta }`, with the
  preview's parsed arguments and declared effects inside `item`.
- **Exceptions:** command discovery (`commands --json`) is printed whole, with no envelope.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-358 (its older list shape is replaced by
  this one), NEED-431.

### WC-OUT-5 · Say in `page` how the source pages

- **Why:** a cursor source has no page numbers, and pretending it has them sends the caller to the wrong place.
- **Enforced by:** review only.
- **Example:** `{ mode: "page", limit, has_more, next_page? }`, or `{ mode: "cursor", limit, has_more,
  next_cursor? }` for a source with its own position, such as a message history. A search that can count its
  matches adds `total: { value, relation }`, shaped as Elasticsearch's `hits.total`: `relation` is `eq` for an exact
  count and `gte` for a lower bound, when counting stopped at a cap or could not be done cheaply.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-6 · End a `--jsonl` stream with one end record

- **Why:** a reader can tell a finished stream from a cut one.
- **Enforced by:** review only.
- **Example:** one `{"type":"item","data":…}` line per item, then `{"type":"end","complete":true,"page":{…}}`, with
  `issues` when a source failed. A one-thing answer is one item line and the end line.
- **Exceptions:** a report that is one object may refuse `--jsonl` with the reason `output.one-object`.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-7 · Put the facts about the run in `meta`

- **Why:** `run_id` finds the run later, and `complete` says whether the answer can be trusted as whole.
- **Enforced by:** review only.
- **Example:** `{ run_id, duration_ms, accounts?, complete, issues?, truncated?, timezone?, window?, as_of?, stale?, ranking?, model_run?, query? }`.
  `timezone`
  names the zone a time without one was read or shown in, and `window` the UTC bounds a date filter used
  ([Time](time.md)). `as_of` is when the local copy the answer was read from was last synced, and `stale: true` says
  that is older than the command's limit. `complete: false` with
  `issues: [{ code, reason?, source }]` says a source failed or was skipped. `truncated` says a size cap cut the
  answer. Neither one means another page exists: that is `page.has_more`. `ranking` says what a hosted model did to
  the order of a search's hits: `{ applied, reason_id?, provider, model, endpoint, sent, cost_usd, usage?, ms }`, with
  `reason_id` (such as `harder.timeout`) when its order was not used and `cost_usd: null` for a model with no known
  price. `model_run` says what a model a command calls on its own did in the run, such as mail's `inbox` sorting new
  threads: `{ provider, model, endpoint, sent, done, left, usage?, cost_usd, ms }`, with `sent` items sent, `done`
  handled, `left` waiting for the next run. `query` says what a search made of its query before it searched: `{ chat?, respelled? }`, with
  `chat: { word, chat_id, title }` when a word named one chat and the search ran there, and
  `respelled: [{ word, tried }]` for each unknown word and the known spellings tried in its place. A program reads
  these instead of parsing a sentence.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-8 · Exit 0 on a partial answer only when the command declares `partial`

- **Why:** a caller that checks only the exit code must not take half an answer for a whole one.
- **Enforced by:** review only.
- **Example:** a search across accounts declares `annotate(search, { partial: true })` and exits 0 with
  `meta.complete: false`. Any other command prints the whole envelope of what it read on stdout, with
  `meta.complete: false` and its `issues`, then exits with the code of its first issue. Such an answer is an answer,
  not a failure, so [WC-OUT-14](#wc-out-14--print-a-failure-in-machine-mode-as-one-json-object-on-stderr-with-stdout-empty)
  does not apply to it: a caller reads stdout whenever it is not empty, also after a non-zero exit. cli-core's
  `renderAnswer` does this.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-9 · Offer at most two next steps, and mark a step safe only when it changes nothing on the service

- **Why:** an agent may run a safe step unasked, so "safe" must be true.
- **Enforced by:** review only.
- **Example:** `next` holds the step to take, then one alternative. Each has `kind` (`command`, or `user_action` with
  no command) and `safe_to_auto_execute`. A step that reads the service and writes only the local store (a sync) is
  safe; it counts as a read, also over MCP
  ([WC-CMD-17](commands.md#wc-cmd-17--declare-effects-on-every-command)). A sync that fills a gap, bringing in what the
  owner never synced, is not: it waits to be asked. A step that reads nothing remotely and writes locally
  (`store reindex`) waits too. A step
  is built from ids, counts and cursors the CLI holds, never from text a message, mail or document carried. A CLI
  answer's command step also has `line`, the whole command with the profile (`tg personal mcp config`), because
  `command` is the bare path an MCP router takes and a copied path without the profile fails.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0 (`line`: cli-base 0.47.0). **Rulings:** none.

### WC-OUT-10 · Answer a write with what it did and its `operation_id`

- **Why:** the id ties the answer to the send journal, and it is how a caller repeats the write safely.
- **Enforced by:** review only.
- **Example:** `{ "item": { "operation_id": "…", … }, "meta": { … } }`, with the ids the write touched beside
  `operation_id`. The same id is in the send journal.
- **Exceptions:** a bot account's send has no `--operation-id`, because no Bot API makes a repeat safe. Logging in
  or linking a device, and logging out or unlinking it, answer without an `operation_id`: they are not in the send
  journal, and the account's state already makes a repeat safe: `wa personal session start` on a linked profile
  answers `already_linked: true`, and a second `session end` answers `ended: false`.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-431.

### WC-OUT-11 · Give a shared command the same answer shape in every CLI of its group

- **Why:** an agent that reads one CLI's answer can read the other's.
- **Enforced by:** `same-path-contract` · `same-entity-schema` (the family audit, which reads
  every CLI's schemas; a new difference fails the pull request unless the CLI's differences file names it).
- **Example:** what only one messenger knows goes under `provider_metadata`, never as a top-level field one CLI has and
  the other lacks.
- **Exceptions:** none.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

## Keys and values

### WC-OUT-12 · Use snake_case keys, one meaning per key, and the registered identifier names

- **Why:** a key that changes name or meaning between commands breaks every parser that relied on it.
- **Enforced by:** `key-casing` · `identifier-name`.
- **Example:** `run_id`, never `execution_id` or `log_id`. `operation_id`, never `send_id`. `request_id` and `trace_id`
  are the other registered ids.
- **Exceptions:** keys that are the owner's or a provider's own words stay as written, such as a note's front matter
  or an email's headers. `key-casing` checks the `commands --json` document today; it checks entity schemas only when
  a CLI passes `--schemas`.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-13 · Write times, durations, references and empty values one way

- **Why:** a caller must not guess whether `0` means "none" or "unknown".
- **Enforced by:** `nullable-list`.
- **Example:** a time is an ISO 8601 string in UTC, ending in `Z`, never epoch milliseconds ([Time](time.md)). A length of time is a number of
  milliseconds in a key ending in `_ms`. A stored thing is named by `ref`. A key that is absent was not asked for or
  is not known. `null` is known to have no value. `[]` is known to be empty, never `null`. `0` is measured, never a
  stand-in for unknown.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

## Errors and exit codes

### WC-OUT-14 · Print a failure in machine mode as one JSON object on stderr, with stdout empty

A failure is a run that has no answer: the command threw. A command that answers with what it could read and
`meta.complete: false` has not failed, even when it exits non-zero; that case is
[WC-OUT-8](#wc-out-8--exit-0-on-a-partial-answer-only-when-the-command-declares-partial). So a non-zero exit does not
mean stdout is empty: stdout empty and one JSON object on stderr is a failure; an envelope on stdout is an answer,
whole or partial.

- **Why:** a caller tells success from failure without parsing text, and stdout never holds half an answer and an
  error.
- **Enforced by:** `src/failure.test.ts` · `cli-core: src/cli/agent-contract.test.ts`.
- **Example:** `{"error":{"code":"not_found","reason":"item.not-found","message":"…","retry":{"safe":false}}}`. The
  keys are `code`, `reason`, `message`, `param?`, `details?`, `next?`, `retry` and `run_id?`. MCP answers the same
  object with `isError`. cli-base's `errorObjectOf` builds it.
- **Exceptions:** with `--debug`, a second JSON line follows it on stderr: the failure's whole record. Under
  `--jsonl`, lines already printed before a failure stay on stdout.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-15 · Branch on `code` and `reason`, never on `message`

- **Why:** the message is for a person and may change. The code and reason are the contract.
- **Enforced by:** `same-error-reason` (the family audit, which reads every CLI's reasons) · `unregistered-reason`
  (a warning).
- **Example:** `reason` is a registered dotted id, such as `query.too-large`, defined with `defineReasons` where it is
  raised. An unregistered one is replaced by its code's own reason. `details` keeps only registered keys, and never a `cause`.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-16 · Report a failure that is not a `CliError` as `internal_error`, exit 1, with a fixed message

- **Why:** a foreign error's own text can carry anything, including data that must not reach the screen.
- **Enforced by:** `src/failure.test.ts` · `cli-core: src/mcp/result-contract.test.ts`.
- **Example:** `{"error":{"code":"internal_error","reason":"command.crashed",…}}`. No command can raise this code
  itself.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-17 · Show a person one failure line and at most one next step

- **Why:** a person reads the first line, and a stack trace tells them nothing they can act on.
- **Enforced by:** review only.
- **Example:** `✗ nothing found by that name` and then `→ list the chats: tg work chats list`. `--debug` adds the
  whole record, cause and stack included.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-18 · Exit with cli-base's code for each kind of failure

- **Why:** a script branches on `$?` without parsing text, and the numbers are the same in every CLI.
- **Enforced by:** `src/exit-codes.test.ts`.
- **Example:** 0 ok · 1 internal error · 2 validation error · 3 configuration error · 4 authentication error ·
  5 permission error · 6 not found · 7 confirmation required · 8 rate limited · 9 timeout · 10 network error ·
  11 provider error · 12 provider unavailable · 13 invalid response · 14 outcome unknown · 15 conflict ·
  130 cancelled.
- **Exceptions:** on cli-core's `run()`, a one-shot command stopped by SIGTERM exits 143. A `persistent` command
  stopped by Ctrl-C or SIGTERM exits 0. A closed pipe exits 0. See the [lifecycle](lifecycle.md) page.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-19 · Report a wrong command line as `validation_error`, exit 2

- **Why:** an unknown option and a missing argument are failures like any other, in the same shape.
- **Enforced by:** review only.
- **Example:** an unknown command or option, a missing argument or a missing required option prints the error object
  and exits 2. So does a group named without a leaf.
- **Exceptions:** an explicit `--help` or `--version` exits 0.
- **Applies to:** CLIs that run on cli-core's `run()`. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-OUT-20 · Mark a failure safe to retry only when repeating it cannot do harm

- **Why:** an agent repeats a failure marked safe, so a write that may have landed must never be marked safe.
- **Enforced by:** `src/failure.test.ts`.
- **Example:** every error has `retry: { safe, after_ms? }`. A transient failure (`timeout`, `rate_limited`,
  `network_error`, `provider_unavailable`) is safe for a command that writes nothing on the service, or for a write
  that never left (`sent: false`). A sync that only writes the local store is safe to repeat. `outcome_unknown` is
  never safe: repeat that write only with its `--operation-id`. `conflict` (the record changed since the caller read
  it, as a `--revision` check finds) is never safe either: read the record again and decide on the new copy.
- **Exceptions:** cli-base's `retryOf`, used on its own, also counts a local write as a write, so it is stricter
  than cli-core's runner.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

## Size and projection

### WC-OUT-21 · Keep only the asked fields with `--json=a,b`, and keep the envelope

- **Why:** an agent pays for every byte it reads, but it still needs to know the answer's limits.
- **Enforced by:** review only.
- **Example:** `tg chats list --json=items.id,items.title`. An answer about one thing takes `item.` the same way:
  `--json=item.profile` keeps `profile` inside `item`. `source.title` picks a nested field. The keys `page`, `next`,
  `missing`, `meta`, `coverage` and `operation_id` stay. A field that does not exist is left out. A bare `--json` at
  a terminal lists the fields of a command that declares its answer, instead of printing them all.
- **Exceptions:** numeric indexes and wildcards are not supported.
- **Applies to:** CLIs that run on cli-core's `run()`; the projector itself (`projectFields`) is cli-base's.
  **Since:** cli-base 0.41.0. **Rulings:** NEED-761.

### WC-OUT-22 · Fail visibly when machine output passes its size cap

- **Why:** a silently cut JSON answer looks whole.
- **Enforced by:** `cli-core: src/cli/execution.test.ts` · `src/failure.test.ts`.
- **Example:** machine output stops at 4 MiB by default. `--max-output-bytes <bytes>` changes it, and 0 turns the cap
  off. Past the cap the command fails with `invalid_response`, reason `output.too-large`, `retry.safe: false`, and
  `partial_output` says whether some output was already printed.
- **Exceptions:** file exports keep their own streaming limits.
- **Applies to:** CLIs that run on cli-core's `run()`; zoom uses cli-base's `createOutputBuffer` for the same cap.
  **Since:** cli-base 0.41.0. **Rulings:** none.

## Agents first

### WC-OUT-23 · When a stable answer for an agent and a nicer view pull apart, the stable answer wins

Three things follow from it:

1. **The machine answer is stable data.** Its shape does not change to read better.
2. **Every action is explicit.** A command does only what its path and options name.
3. **An unknown outcome is not a reason to retry.** When a write may or may not have landed, the answer says so, and
   the caller checks before it repeats anything.

- **Why:** an agent acts on what it parses, so a shape that shifts, a hidden action or an invitation to retry can make
  it do the wrong thing.
- **Enforced by:** review only.
- **Example:** the human view may round, shorten or group what it prints
  ([WC-OUT-2](#wc-out-2--build-the-human-view-from-the-same-facts-as-the-machine-answer)), but `--json` keeps every
  key. A write whose outcome is unknown fails with `outcome_unknown` and `retry.safe: false`
  ([WC-OUT-20](#wc-out-20--mark-a-failure-safe-to-retry-only-when-repeating-it-cannot-do-harm)).
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.43.1. **Rulings:** none.

### WC-OUT-24 · Offer a compact text form built from the same answer

- **Why:** an agent pays for every key, quote and repeated chat reference it reads. One line per item says the same
  thing in about half the bytes, with no script to format it.
- **Enforced by:** `cli-core: src/cli/compact.test.ts`.
- **Example:** `tg personal messages list 111 --compact` prints one line per item, columns joined by ` · `, the
  reference first and the free text last. When every reference shares a prefix, a header line names it once and the
  rows print only the tail. Text is kept on one line, with control and direction characters made visible, and cut at
  400 characters with `…(+N)`; `--full` keeps it whole. What JSON says beside the items is kept as lines that start
  with `# `: `# more:` from `page`, `# missing:` per `missing` entry, `# next:` per next step and `# complete: false`.
  A row never starts with `# `, so no message text can pass for one of them. The footer goes to stdout with the
  rows. `--compact` is refused with `--json`, `--jsonl` and `--brief`, never prompts, and exits as JSON would.
- **Exceptions:** MCP tools answer JSON.
- **Applies to:** CLIs that run on cli-core's `run()`. **Since:** cli-base 0.74.0. **Rulings:** NEED-2131.

## TypeScript API

### WC-OUT-25 · Return a list or a search from a TypeScript API as a `ListResult`

- **Why:** a caller that pages one service pages all of them the same way, and a command prints any of them as the
  list envelope with no renaming of its own.
- **Enforced by:** `result-shape`.
- **Example:** `ListResult<T>` from `@wirecat/cli-base/standards` is `{ items, hasMore, nextOffset?, nextCursor?,
  total? }`. A search takes `offset` and `limit`:

  ```ts
  const page = await notes.search("invoice", { offset: 40, limit: 20 })
  // { items: [ … ], hasMore: true, nextOffset: 60, total: { value: 312, relation: "eq" } }
  ```

  `nextOffset` is absent on the last page. A source with its own position, such as a message history or a provider's
  page token, gives `nextCursor` instead. `total` is the `Total` of
  [WC-OUT-5](#wc-out-5--say-in-page-how-the-source-pages). Other facts about the run sit beside these keys, in
  camelCase: `meaningSkipped`, `accounts`. In `--json` the same result is the list envelope of
  [WC-OUT-4](#wc-out-4--answer-every-json-request-with-one-envelope-a-list-or-one-thing), in snake_case: `hasMore` is
  `page.has_more`, a command paged by `--page` reads `offset = (page - 1) × limit` and answers `next_page`, and
  `nextCursor` is `page.next_cursor`. A failure throws a `CliError`, which prints as the error object of
  [WC-OUT-14](#wc-out-14--print-a-failure-in-machine-mode-as-one-json-object-on-stderr-with-stdout-empty); a result
  never carries an `error` key. A paged list is never a bare array, never takes a page number, and its keys are never
  `hits`, `has_more`, `limit_reached` or `next_offset`.
- **Exceptions:** a list that takes no limit and returns everything it has, such as the folders of an account, may
  return an array. A type that describes the `--json` answer itself keeps the envelope's snake_case keys. A page as a
  provider hands it to a source adapter, such as a CRM's `nextPage` token, keeps the provider's paging: an entry in
  `lint/overrides.json` says so.
- **Applies to:** packages whose TypeScript API other packages import: cli-core today. **Since:** cli-base 0.97.0.
  **Rulings:** NEED-2561.

`result-shape` reads the `.d.ts` files a package publishes: every `types` entry in `package.json`, and what they
import. It checks a declaration or member named like a page (`list…`, `search…`, `history…`, or a name ending in
`Found`, `Page`, `Result`, `Results`, `List` or `Hits`) that holds an array and a paging key. It also checks a
function or method named like a list or a search (`list…`, `search…`, `find…`, `…List`, `…Search`) that takes a
`limit`, an `offset`, a page, or a type that declares a `limit` or an `offset`: it must not return an array or take a
page number. A list named otherwise, such as `memories()`, is not seen. A package that publishes no types, or has not
built them, is skipped, and the lint says so. A declared file that is missing while others are built is a violation.

## Sources

These documents explain the rules on this page in more detail. Where one of them disagrees with this page, this page
holds.

- [cli-core `STANDARD.md`](https://github.com/WireCatLabs/cli-core/blob/main/docs/dev/STANDARD.md): agent execution
  contract, output
- [cli-base API reference](https://github.com/WireCatLabs/cli-base/blob/main/docs/REFERENCE.md)
- [cli-core `STANDARD.md`, "External references and our adoption profile"](https://github.com/WireCatLabs/cli-core/blob/022f69fb0acc86f6df05e074ec4df1b911ec94c6/docs/dev/STANDARD.md#external-references-and-our-adoption-profile),
  as it stood before it moved to the handbook (WC-OUT-23)
