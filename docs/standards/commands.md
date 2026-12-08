# Commands

## Scope

How a command is shaped: its path and the verb and resource words it uses, flags and arguments, the effects and
lifetime it declares, the entity it prints, the query language for lists, the `mcp` setting and help text.

Rule ids on this page are `WC-CMD-<n>`. How to read a rule, how ids work and which rule wins are in the
[index](README.md). What a command prints is on the [output](output.md) page. How long it runs and how it ends is on
the [lifecycle](lifecycle.md) page. How a CLI joins the `wcat` command is under "Joining `wcat`" below, and which hosts it may reach under "Network".

The words themselves are not copied here. They live in the cli-base registries, and `cli-dev lint` reads them from
there:

- verbs, views, resources and root words: [`src/standards/vocabulary.ts`](https://github.com/WireCatLabs/cli-base/blob/main/src/standards/vocabulary.ts);
- flags with one meaning in every CLI, and the option roles: [`src/standards/flags-how.ts`](https://github.com/WireCatLabs/cli-base/blob/main/src/standards/flags-how.ts)
  and [`src/standards/flags-what.ts`](https://github.com/WireCatLabs/cli-base/blob/main/src/standards/flags-what.ts);
- the lint rules: [`src/standards/lint.ts`](https://github.com/WireCatLabs/cli-base/blob/main/src/standards/lint.ts); the audit rules and the required roots:
  [`src/standards/audit.ts`](https://github.com/WireCatLabs/cli-base/blob/main/src/standards/audit.ts).

A "messenger CLI" below is one of the CLIs that share cli-core's messenger commands: tg, max and wa. Their option
catalogue and parity manifest stay in cli-core
[`docs/dev/STANDARD.md`](https://github.com/WireCatLabs/cli-core/blob/main/docs/dev/STANDARD.md).

### Who follows these rules today

WC-CMD-30: every CLI follows on its main branch, as of 2026-11-05, and for the owner from its next release. tg, max,
wa, mail and gcal take cli-core 0.563.0's shared settings and `config migrate`. max declares `serve` and
`transcribe_model`, drive `max_text_chars` beside its own `config migrate`, and zm its source and run-log settings in
its own file. mail's `session start` fills the file it writes. drive's `picture_search` stays undeclared: it is set
per profile, and only `defaults` is filled.

## Paths and words

### WC-CMD-1 · Build every path as resource first, then a verb or a view

- **Why:** an agent that knows two commands can guess the third.
- **Enforced by:** `unknown-verb` · `unknown-resource`.
- **Example:** `<tool> [profile] [namespace] <resource> [subresource ...] <verb-or-view> [arguments]`, such as
  `tg work chats members list <chat>`. A collection is plural (`chats`). A thing a profile has exactly one of is
  singular (`account`). A group is never a verb.
- **Exceptions:** a root word stands alone (`doctor`, `upgrade`). Generated commands (`bot api`) mirror the official
  API's names.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-48, NEED-417.

### WC-CMD-2 · Take every verb, view, resource and root word from the cli-base vocabulary

- **Why:** one word has one meaning in every CLI, so `show` never means "list" somewhere else.
- **Enforced by:** `unknown-verb` · `unknown-resource`.
- **Example:** `show`, not `get` or `view`. Groups and channels are both `chats`. A new word goes into the registry in
  its own pull request first, and the owner approves the wording. Then the command uses it.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-199, NEED-417.

### WC-CMD-3 · Give a group without a leaf only its help, never a hidden default action

- **Why:** a group that runs something when its leaf is missing does work nobody asked for.
- **Enforced by:** `cli-core: src/cli/program.test.ts`.
- **Example:** `tg chats` prints the commands under `chats`. At a terminal the help goes to stderr and the exit code
  is 2. In machine mode the answer is a `validation_error` that names `--help`.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-4 · Add a root word only when no resource or namespace can hold the command

- **Why:** every root word is one more place an agent must look.
- **Enforced by:** `unknown-verb`.
- **Example:** statistics are `stats messages top`, not a new root `top`. The pull request that adds a root says which
  group could not hold it and which commands it groups. One new report never earns a root of its own.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-5 · Give every CLI the required root commands

- **Why:** agents and the cross-CLI audit start from the same entry points in every CLI.
- **Enforced by:** `required-root` (the family audit: a new difference fails the pull request unless the CLI's
  differences file names it).
- **Example:** `commands`, `doctor`, `skill show`, `skill install`, `mcp`, `upgrade`.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-6 · Give one action or one report one leaf command

- **Why:** an option that turns a command into a different report hides that report from anyone reading the tree.
- **Enforced by:** review only.
- **Example:** ranking is `stats messages top`, not a ranking mode on `search messages`. Options choose the scope,
  measure, order or format of the same action. No command both shows and changes something. A sync saving what it
  read into the local store is not a change ([WC-CMD-17](#wc-cmd-17--declare-effects-on-every-command)), but a search
  saves nothing: it shows what it found on the service and names the sync that would store it.
- **Exceptions:** a documented preparatory fetch such as `--sync-first`. It keeps its own permissions and reports
  its outcome.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-1880 (`mcp revoke` is its own command; it
  replaces NEED-1864, which kept `--revoke` as an option on `mcp`).

### WC-CMD-7 · Never let two commands overlap

- **Why:** an agent that learns the narrow command never finds the wide one.
- **Enforced by:** review only.
- **Example:** a command whose main result is a search sits under `search <resource>` (`search all`,
  `search messages`), and every statistic under `stats <resource>`. A narrower scope is an option or a resource of
  the same command, not a sibling elsewhere. There is no `messages search` beside `search messages`.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-846, NEED-847, NEED-1087.

### WC-CMD-8 · Keep no aliases: a renamed path stops working in the release that renames it

- **Why:** two names for one command split the docs, the tests and what agents learn.
- **Enforced by:** review only.
- **Example:** the release notes give the old and the new path under "Changed — may break callers". Help, completion,
  generated pages, the skill, MCP names and permission keys move in the same change.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-417, NEED-2759.

### WC-CMD-9 · Answer the naming questions in the pull request before you build a new command

- **Why:** a name is cheap to change before code, docs and agents depend on it.
- **Enforced by:** review only.
- **Example:** the pull request says what the user wants and which resource owns it, whether it is a new action or
  an option of an existing one, how its path maps to its MCP name, what it answers and what it may change, and what
  it moves or replaces.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-417.

## Flags and arguments

### WC-CMD-10 · Use a vocabulary flag for its meaning, and give one flag one kind of value everywhere

- **Why:** `--limit` must mean "how many items" in every command of every CLI.
- **Enforced by:** `flag-synonym` · `flag-two-meanings` · `same-flag-meaning`
  (the family audit: a new difference fails the pull request unless the CLI's differences file names it).
- **Example:** `--limit <n>`, never `--max`, `--take` or `--count`. `--cursor <cursor>`, never `--offset`. How big
  the answer is: `--limit`, `--page` and `--page-size`; a count of pages is never a paging option. How much work a
  command may do is a `budget` option: `--max-pages <pages>` caps the pages a sync reads from the source, and
  `--max-output-bytes` the size of the answer. A budget changes how far the command gets, never which items one page
  of the answer holds. A retry after `outcome_unknown` is `--operation-id`: the attempt in the send journal. The
  calendar vocabulary's `--id <id>` is a different value: the provider's own id for a thing being created, chosen
  before the create, so a retry finds it at the provider. A CLI whose provider takes such an id may offer both. gcal
  offers only `--operation-id` (from gcal 0.9.0): its `operation_id` is also the event's id at Google, so one value
  serves both.
- **Exceptions:** generated commands (`bot api`, and gcal's and drive's `api`) are exempt from the naming rules.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-11 · Name an option in plain words, with the kind of value in the name

- **Why:** a wire field name means nothing to a person, and an option that guesses its value's kind guesses wrong.
- **Enforced by:** review only.
- **Example:** `--operation-id`, not `--cid`. `--before-id` takes a message id, `--after-time` a time, `--before-n` a
  count: two kinds are two options. A length of time is a `<duration>` with a unit (`500ms`, `30s`, `2m`, `4h`, `1d`),
  never a bare number.
- **Exceptions:** `--duration-minutes <minutes>` (zm's meeting length, gcal's `calendars busy`) takes a bare count of
  minutes. It is a known gap in the vocabulary, as of 2026-10-27: it stays until the vocabulary has
  `--duration <duration>`, and then moves in the release that adds it, under "Changed — may break callers". No new
  option follows it.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-12 · Give every option a role from the vocabulary, and filter a list with its query

- **Why:** a filter flag per field grows without end and differs between CLIs. One query language does not.
- **Enforced by:** `option-role` · `filter-flag`.
- **Example:** the roles are paging, output, sort, mode, action, budget, scope, target, value and query. A list of open
  tasks is `tasks list state:open`, not `tasks list --state open`.
- **Exceptions:** `scope` flags pick accounts, providers or sources. They stay flags, because a scope is never picked
  for you.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-13 · Name arguments with a singular noun of the thing they take

- **Why:** the same thing has the same placeholder in every command, so an agent knows what to pass.
- **Enforced by:** review only.
- **Example:** messenger CLIs use `<chat>`, `<message>`, `<person>`, `<text>`, `<link>`, `<file>`, `<job>` and `<task>`.
- **Exceptions:** none.
- **Applies to:** all CLIs; the fixed list applies to messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-14 · Keep the shared global flags at their meaning

- **Why:** a script that works with one CLI works with the next.
- **Enforced by:** review only.
- **Example:** `--json` and `--jsonl` choose machine output, `--compact` one line per item
  ([WC-OUT-24](output.md#wc-out-24--offer-a-compact-text-form-built-from-the-same-answer)). `--quiet` turns
  diagnostics off, but a failure is still said. `-v` and `-vv` add detail, `-V` prints the version, `--trace` writes request diagnostics, `--debug` adds the
  whole failure record. `--timeout <duration>` bounds the command. `--no-input` never prompts. `--dry-run` previews.
  `--yes` answers the question an `ask` permission level puts before a write.
- **Exceptions:** none.
- **Applies to:** CLIs that run on cli-core's `run()`. **Since:** cli-base 0.41.0. **Rulings:** NEED-125.

### WC-CMD-15 · Never prompt when no person can answer

- **Why:** a prompt in a pipe or under an agent waits for ever.
- **Enforced by:** review only.
- **Example:** `--no-input`, `--json`, `--jsonl`, `--compact`, a `CI` variable or a stdout that is not a terminal
  each switch prompts and browser logins off. Data piped on stdin for an explicit command still works. Buffered stdin stops at
  `--max-input-bytes` (16 MiB by default).
- **Exceptions:** none. `--yes` confirms a write; it never lifts a `deny`
  ([WC-PERM-10](permissions.md#wc-perm-10--a-flag-confirms-it-never-grants)).
- **Applies to:** CLIs that run on cli-core's `run()`. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-16 · Offer only ids in shell completion, with titles as their descriptions, from local data

- **Why:** the shell calls completion on every Tab, so it must be fast and must not touch the network.
- **Enforced by:** review only.
- **Example:** `tg messages show <Tab>` offers chat ids, each with the chat's title beside it. The values come from a
  local cache through `suggest` in `@wirecat/cli-base/completion`.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-270.

## What a command declares

Each of these is set with `annotate(command, { … })` from `@wirecat/cli-base/commands`, or
`annotateOption(option, { … })` for an option, and appears in `commands --json`.

### WC-CMD-17 · Declare `effects` on every command

A command **writes** only when it changes the source, the service the CLI speaks for. That is a write on the service
(`remote: "write"`), a change of what a later run may do (an authority change, `grantsAuthority`), a command that
destroys or replaces the owner's local data (`destroysLocalData`: `store reset|clear|import|migrate|decrypt`,
`store copies delete`) and a call to another service without the `processesElsewhere` mark, such as a delivery to a
CRM. A command without `effects` counts as a write too. Everything else is a **read**, even when it writes on this
computer: a sync (`{ remote: "read", local: "write" }`, such as `sync` or `calendars list`), a download into a folder,
an export, a transcription, embeddings or an analysis by a local or a cloud model (the model only processes what it
is sent, so the call is marked `processesElsewhere`), an index or other derived data, and local metadata such as
notes, tags, tasks, saved searches and the local CRM. `chats rules set|unset` are reads as well. A read runs under a
`readonly` level ([WC-PERM-2](permissions.md#wc-perm-2--there-are-four-levels-deny-readonly-ask-allow)) and through
the MCP `read` tool
([WC-MCP-4](mcp.md#wc-mcp-4--read-runs-only-reading-commands-and-write-only-writing-ones)), the same on the command
line and over MCP. cli-core decides it with `changesSource`. In
[WC-CMD-6](#wc-cmd-6--give-one-action-or-one-report-one-leaf-command), saving what a command read is not a change.

Retries and next steps stay stricter
([WC-OUT-9](output.md#wc-out-9--offer-at-most-two-next-steps-and-mark-a-step-safe-only-when-it-changes-nothing-on-the-service)).
A sync is safe to repeat and to run unasked, but a step that writes locally without reading the service first, such
as `store reindex`, waits to be asked.

A search is never such a read: it writes nothing to the local store, even when it asks the service
(`--backend server|both`). It shows what the service found with `found_in: "server"`, and its `next` names the sync
that stores it, such as `mail <profile> sync --query <query>` (owner's ruling, 2026-11-29;
[wirecat#928](https://github.com/WireCatLabs/wirecat/issues/928)). Its effects are `{ remote: "read", local: "read" }`.

A sync that fills a gap is a read too, but a next step that runs it is **not safe to run unasked**. Such a sync widens
what the store holds: it brings in history, chats or a query the owner never synced, such as the `sync --query` a
search names, or a `messages sync` for a range the store lacks. It can pull months of mail or messages, so the agent
asks the owner first (`safe_to_auto_execute: false`). A step that goes on with a sync the owner already runs (the same
sync after it stopped early, or after it left messages without vectors) stays safe (owner's ruling, 2026-12-07;
[cli-core#3777](https://github.com/WireCatLabs/cli-core/issues/3777)).

- **Why:** retries and unasked next steps are judged on effects, and a command without them counts as a write.
  Effects alone cannot tell a gap from a resume, so cli-core tells them apart by the step id. It sets
  `safe_to_auto_execute` when it prints the answer, so a value a CLI writes there is replaced. A gap step uses one of
  cli-core's gap ids (`messages.sync`, `mail.sync-found`, `meetings.sync-found`); a resume uses any other id, such as
  `messages.sync-again` or a CLI's own `mail.sync`.
- **Enforced by:** `missing-command-effects` · `cli-core: src/cli/effects.test.ts` · `cli-core: src/cli/steps.test.ts`
  · `wirecat: src/effects.test.ts`.
- **Example:** `annotate(send, { effects: { remote: "write", local: "write" } })`. Each side is `none`, `read` or
  `write`. A sync that reads the service and writes the local store is `{ remote: "read", local: "write" }`.
- **Exceptions:** none. Without `effects`, the error handler never marks a failure safe to retry, and a next step
  that runs the command is never safe to run unasked. The read-only lock (`<PREFIX>_READ_ONLY`,
  [WC-PERM-12](permissions.md#wc-perm-12--prefix_read_only-refuses-every-write)) keeps its own, stricter list. As of
  2026-12-08 cli-core still refuses `chats rules set|unset` under `readonly`; its follow-up lets them run.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0 (what counts as a read: cli-base 0.65.0, a change of the
  source only: cli-core
  [#3862](https://github.com/WireCatLabs/cli-core/pull/3862)). **Rulings:** the owner's ruling that `readonly` and
  the MCP `read` tool stop only a change of the source (2026-12-08), which replaces the rulings that every local write
  is a write (2026-10-27, 2026-11-14); the owner's ruling that a search never writes to the store (2026-11-29); the
  owner's ruling that a sync filling a gap waits to be asked (2026-12-07).

### WC-CMD-18 · Declare `lifetime` and `cooperative` instead of matching command names

- **Why:** the runner decides the deadline, the signal handling and the exit code from the metadata, never from the
  name, so a renamed command keeps its behaviour.
- **Enforced by:** review only.
- **Example:** `annotate(serve, { lifetime: "persistent" })` for a command that runs until stopped,
  `annotate(login, { lifetime: "interactive" })` for a login that waits for a person, `cooperative: true` for a long
  fetch that stops at its own pace. A runner reads them with `metaOf(command)`. What each does at run time is on the
  [lifecycle](lifecycle.md) page.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-19 · Declare the entity a command answers with

- **Why:** field projection, the query fields and the cross-CLI schema check all start from the entity.
- **Enforced by:** review only.
- **Example:** `annotate(list, { output: { entity: "meeting" } })`, or `{ entity: "contact", view: "profile" }` for a
  view of one.
- **Exceptions:** a command whose answer is not about the owner's data, such as `commands --json` or a `--dry-run`
  preview.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-20 · Give a list one query over its entity's fields, as its last argument

- **Why:** one query language for every list means an agent learns filtering once.
- **Enforced by:** `list-without-query` · `query-example`.
- **Example:** `tasks list state:open priority>1`. The list takes `[query...]` last. The fields come from the entity's
  Valibot schema through `queryFieldsOf`, and every field example and default term parses and validates. The list
  filters where its data lives, in the store or at the provider, never in memory.
- **Exceptions:** `<cli> session list` takes no query: it lists every profile on this computer
  ([WC-ACCT-12](accounts.md#wc-acct-12--sign-in-is-session-start-status-and-end-and-session-list-names-the-profiles)),
  and a filter would let a caller read one profile as the only one. `list-without-query` skips it, so a CLI needs no
  override.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-2447.

### WC-CMD-21 · Set `mcp: false` on a command, group or option that MCP servers must not offer

- **Why:** the MCP tools are generated from the command tree, so the tree says what stays off it.
- **Enforced by:** `src/commands/commands.test.ts`.
- **Example:** `annotate(flood, { mcp: false })` keeps `flood` and every command under it off MCP servers. The CLI
  still runs it. `commands --json` shows `mcp: false` on that command and each one below, and leaves the key out
  everywhere else. `annotateOption(forEveryone, { mcp: false })` leaves one option out of MCP tools' input, and only
  that option shows `mcp: false`. Which commands and options get it is on the [MCP](mcp.md) page.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-1411, NEED-1423.

## Help and discovery

### WC-CMD-22 · Describe every command, argument and option, with a summary of at most 80 characters

- **Why:** help and `commands --json` are where people and agents learn the command.
- **Enforced by:** `missing-command-help` · `missing-argument-help` · `missing-option-help` · `command-help-too-long`.
- **Example:** `.description("stored meetings, newest first")`.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-23 · Write help as the user sees the command: one line, lower case, no full stop, no internal term

- **Why:** a wire field, a port or an adapter name means nothing to the person reading help.
- **Enforced by:** review only.
- **Example:** an option says what it changes and its unit: `--pause <duration>` "wait this long between pages".
- **Exceptions:** generated commands (`bot api`, gcal's and drive's `api`) keep the help their API description
  gives, such as Google's full sentences for `gcal api calendar-acl-delete --calendar-id`; rewriting it by hand would
  drift from the API on the next regeneration.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-24 · Give every leaf command one to three examples that run as written

- **Why:** an example an agent copies must work.
- **Enforced by:** `command-example-count` · `faulty-help-example-parameters`.
- **Example:** `annotate(list, { examples: ["max chats list --limit 20"] })`. Each example starts with the tool, runs
  its own command, and gives only arguments and options that command takes.
- **Exceptions:** generated commands (`bot api`, and gcal's and drive's `api`) need no examples.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-25 · Give a shared command and a shared option the same sentence in every CLI of its group

- **Why:** they are one command, so they read as one.
- **Enforced by:** `same-path-contract` (the family audit: a new difference fails the pull request unless the CLI's
  differences file names it).
- **Example:** the shared factory in cli-core writes the description. A CLI changes it only to name its messenger.
- **Exceptions:** a sentence may differ where it names something the messenger's own way. The option catalogue in
  cli-core says why.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-26 · Print the command tree with cli-base's `commandsDocument`, and keep every key snake_case

- **Why:** agents, `cli-dev lint` and the audit read one shape from every CLI.
- **Enforced by:** `key-casing`.
- **Example:** `max commands --json` prints `{ cli, version, contract, description, global_options, … }`.
  `max commands search messages --json` describes one command and adds `scope` and `inherited_options`. An unknown
  or hidden path is a `validation_error` (exit 2) that lists the valid commands at that level.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-CMD-27 · Refuse a command path that arrived as one word

- **Why:** a shell loop that quotes `"projects add"` would otherwise get the root help and no reason.
- **Enforced by:** `src/commands/commands.test.ts` · `wirecat: src/program.test.ts` · `cli-core: src/cli/program.ts`.
- **Example:** call `refuseJoinedPath(program, args)` before `parseAsync`. It throws a `validation_error` that names
  the words to type.
- **Exceptions:** none. wcat and cli-core call `refuseJoinedPath` before parsing.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

## External references

### WC-CMD-28 · Use the external command-line references as a baseline, and keep the project's choices where they differ

The references, each for its own part:

* [POSIX Utility Conventions, §12](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap12.html): utility
  syntax, including `--` to end the options. Long options and the nested command tree are the project's own profile,
  not strict POSIX.
* [GNU Command-Line Interfaces](https://www.gnu.org/prep/standards/html_node/Command_002dLine-Interfaces): long option
  names, `--help` and `--version`.
* [Command Line Interface Guidelines](https://clig.dev/): discovery, streams, scripting and compatibility. A guide,
  not a certification.
* [MCP tools specification, 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/server/tools): the
  contract of the MCP server, not of the shell grammar ([MCP](mcp.md)).
* [JSON Schema](https://json-schema.org/specification): the language of machine contracts. A schema says which
  dialect it uses.
* [Agent Skills specification](https://agentskills.io/specification): how the agent skill is packaged.
* [Writing effective tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents), the
  [CLI Agent Spec](https://cli-agent-spec.github.io/) and the
  [Google Workspace CLI agent context](https://github.com/googleworkspace/cli/blob/main/CONTEXT.md): ideas to weigh
  one by one. No conformance level is claimed, and the CLI Agent Spec's exit codes and response envelope are not
  adopted.

- **Why:** a person or an agent who knows these conventions can guess most of a WireCat CLI; where the project
  differs, it says so instead of half-following a reference.
- **Enforced by:** review only.
- **Example:** `tg --help` and `tg --version` print text on stdout, also when stdout is not a terminal. An agent
  learns a command from `tg commands <path> --json`; help is never a JSON answer. Data and failures follow
  [WC-OUT-4](output.md#wc-out-4--answer-every-json-request-with-one-envelope-a-list-or-one-thing),
  [WC-OUT-14](output.md#wc-out-14--print-a-failure-in-machine-mode-as-one-json-object-on-stderr-with-stdout-empty) and
  [WC-OUT-18](output.md#wc-out-18--exit-with-cli-bases-code-for-each-kind-of-failure), prompts follow
  [WC-CMD-15](#wc-cmd-15--never-prompt-when-no-person-can-answer), and a renamed path keeps no alias
  ([WC-CMD-8](#wc-cmd-8--keep-no-aliases-a-renamed-path-stops-working-in-the-release-that-renames-it)), unlike the
  deprecation advice of the Command Line Interface Guidelines. A read may have documented local effects, such as
  storing what it read or recording a failed run, so a failed command does not promise that it wrote nothing; what
  counts as a read is in [WC-CMD-17](#wc-cmd-17--declare-effects-on-every-command). A write is never retried on its own, and a tool's
  whole payload is never logged. The `stats` root and its resources are the project's own choice.
- **Exceptions:** the CLI Agent Spec's rule that help goes to stderr when stdout is not a terminal is not adopted. The
  Agent Client Protocol links an editor to a coding agent; a WireCat CLI is a tool an agent calls, so it adds no
  requirement.
- **Applies to:** all CLIs. **Since:** cli-base 0.43.0. **Rulings:** none.

## Joining `wcat`

### WC-CMD-29 · Answer `--wcat-describe`, and take no name WireCat reserves

A CLI ships `contracts/wirecat.json` (`wcat_manifest: 2`), written by `cli-dev manifest` from its command tree and
its identity, never by hand. The developer types only `tagline`, `signIn`, with a sync
command `syncs` (with several `<noun> sync` commands also `syncCommand`, and for a timer `syncSchedule`), and for
saved calls or meetings `meetingsProvider`; the
commands, their `summary`, `effects` and `entity`, the fields of each entity a query covers, and every command word in
`desktop` are derived, and every word passes Desktop's plain-word rule. The hosts it contacts are typed too
([WC-CMD-32](#wc-cmd-32--declare-every-host-the-cli-contacts-and-reach-them-only-through-hostfetch)). The file holds nothing that changes per release (no version). It holds an MCP port only for a WireCat tool, from
`mcpPort`, one port per tool. Desktop assigns every other tool a port of its own. With the
file shipped, `--wcat-describe` answers format 2: the format-1 keys with `"wcat_describe": 2`, the file's `desktop`
and `manifest_sha256` of its bytes. Without it the answer stays format 1.

A new CLI joins from its first release: that release installs `wcat-<name>` (a `"bin"` key) and its bin calls
`wcatStart` first, so it answers `--wcat-describe`. That key is all the rule requires of the name. The short name
beside it, the command word people type (`ydisk`, `gcal`), is fine and is what WireCat CLIs do: the template writes
both keys, and tg, max, wa, zm, b24, gcal, drive, notion, mail, pbx and ydisk each install `<name>` and
`wcat-<name>` from the same file. `@wirecat/wirecat` installs only `wcat-wirecat`: its commands are `wcat`'s own. The short word is lower-case letters, digits and `-`, and a CLI outside WireCat
does not take a reserved one.

- **Why:** `wcat <name>` runs any `wcat-<name>` program on PATH, and `wcat --help` lists each one with what it says
  about itself. A name WireCat reserves would be taken over by WireCat's own tool or by a `wcat` command. WireCat
  Desktop adds a tool it has not checked from the manifest alone, read out of the npm tarball without running the
  package, so a manifest typed by hand or left stale shows the owner words the CLI does not have.
- **Enforced by:** `src/dev/wcat-lint.ts` · `src/wcat/manifest.ts` · `src/dev/conformance.ts`.
- **Example:** the bin's first call is `wcatStart({ command: "gcal", version, description, docs })` from
  `@wirecat/cli-base/wcat/start`. `wcat-gcal --wcat-describe` then prints
  `{"wcat_describe":1,"name":"gcal","version":"1.2.0","description":"…","docs_url":"…"}`. `cli-dev lint` warns when a
  `"bin"` key does not start with `wcat-`, when a package outside `@wirecat/` takes a name from `RESERVED_NAMES` in
  `@wirecat/cli-base/wcat` (`tg`, `max`, `wa`, `zm`, `drive`, `wirecat`, `files`, `mail`, `email`, `wcat`, the built-in
  commands `help`, `version`, `shortcuts`, `doctor`, `update`, `upgrade`, `app`, and the words of `WIRECAT_COMMANDS`,
  which `wcat-wirecat` answers: `search`, `context`, `people`, `mcp` and the rest), and, with `--cli`, when the built
  CLI does not answer `--wcat-describe`. `cli-dev manifest --program dist/program.js --identity dist/wcat.js --check` fails when
  `contracts/wirecat.json` is stale. `cli-dev release-pr` fails the pull request that raises the version from `0.0.0`,
  the version `new` writes, when `package.json` has no `wcat-` `"bin"` key.
- **Exceptions:** a short `"bin"` key beside a `wcat-<name>` key that runs the same file is allowed, and `cli-dev lint`
  says nothing about it: the template installs both while users move to the long name. A short key alone, or one that
  runs another file, gets the warning. A CLI that keeps such a key says why in `lint/overrides.json`
  (`"rule": "wcat-bin-name"`, the target as the warning prints it), which silences the warning and counts against the
  budget. Either is allowed: the warning is not a failure.
  An override covers the short name only, never a CLI with no `wcat-<name>`: `cli-dev release-pr` does not read
  `lint/overrides.json`.
  A WireCat CLI listed in Desktop's own catalog needs no manifest until Desktop reads one for it.
- **Applies to:** all CLIs, and third-party CLIs that join `wcat`. **Since:** cli-base 0.66.0; the manifest since the
  release after 0.80.9; `wcat-<name>` from the first release since cli-base 0.87.0. **Rulings:** NEED-149,
  NEED-153, NEED-154, NEED-2431.

## Settings

### WC-CMD-30 · Write every setting into the config file with its default, and list them all in `config show`

A CLI declares each scalar setting once, with its default and one line that says what it does, through cli-core's
`DeclaredSetting`. `config show` lists every declared setting with its value, its default and whether the file sets
it. Whenever the CLI writes its config file anyway, and on an explicit `config migrate`, it adds each missing setting
at its default with `withSettingDefaults`. It keeps the owner's values, their order and unknown keys. It may create
the top-level `defaults` section, which needs no field of its own, so every key shows; it creates no other section. A
plain read never rewrites the file.

- **Why:** the owner finds and edits every setting in the file, without reading the docs to learn that it exists.
- **Enforced by:** review only.
- **Example:** `wcat config migrate` adds `"agent_decisions": false` to a file that lacks it; `wcat config show` lists
  it as `false (default)`.
- **Exceptions:** lists and sections that need fields no default can give (accounts, folders, permissions) get no
  placeholder. A secret is never declared, since `config show` prints every value. A setting whose absence means
  something no value says (no timeout, the terminal decides colour) is not declared either.
- **Applies to:** all CLIs. **Since:** cli-base 0.76.0. **Rulings:** none.

## References

### WC-CMD-31 · Accept every ref any WireCat CLI prints, and never ask the caller to translate it

A command argument, an option and a query value that take a stored thing accept its ref exactly as any WireCat CLI
prints it ([WC-OUT-13](output.md#wc-out-13--write-times-durations-references-and-empty-values-one-way)), unquoted.
The CLI that owns the thing opens it; a ref for another account or provider fails with an error that names the
right one, never `not_found`.

- **Why:** agents copy refs from one CLI's output into the next command. Each ref that fails costs a retry, a guess
  or a correction from the owner: wcat printed `chat:max/…`, and max read it as a chat title.
- **Enforced by:** `src/query/parser.test.ts` · `cli-core: src/domain/references.test.ts`.
- **Example:** `wcat relationships list about:project:1` and `about:chat:max/1/2` read the ref as one value;
  `max work messages list chat:max/<account>/<id>` answers as the bare id does.
- **Exceptions:** none. Known gaps, as of 2026-11-03: the query value works from cli-base 0.75.3 in each CLI that
  takes it; chat and message arguments in tg, max and wa, and `document:N` in drive's `knowledge` commands, follow
  cli-core's reference slices.
- **Applies to:** all CLIs. **Since:** cli-base 0.75.3. **Rulings:** none.

## Network

### WC-CMD-32 · Declare every host the CLI contacts, and reach them only through `hostFetch`

The CLI's `WCAT` identity lists every internet host it contacts in `hosts` (`["api.acme.example"]`, `[]` for none):
lower-case hostnames with no scheme, port or path, and a leading `*.` only before two labels or more. A host the
person chooses (a mail server, a page to read) is named in words in `userHosts`, and the CLI adds the configured host
to the list at run time. `cli-dev manifest` writes them to `network` in `contracts/wirecat.json`, with the hosts the
shared packages reach for every CLI (`SHARED_HOSTS`: npm for the update check, Hugging Face and GitHub releases
for local models). The CLI's own source
sends HTTP only through `hostFetch` from `@wirecat/cli-base/http`, which refuses any other host before a byte leaves
the machine and checks every redirect.

- **Why:** before the person installs a CLI WireCat has not reviewed, Desktop shows where its data goes. A list the
  developer types can be wrong, so the CLI enforces it on itself at run time, and the lint finds network code that
  goes around it.
- **Enforced by:** `raw-network` · `undeclared-host` · `src/dev/wcat-lint.ts` ·
  `src/http/fetch.ts` · `src/wcat/manifest.ts`.
- **Example:** `hosts: ["api.acme.example"]` in the identity, then
  `const fetch = hostFetch({ hosts: WCAT.hosts ?? [] })`. `raw-network` reports `src/api.ts node:https` for an
  import of `node:https`, and `src/api.ts fetch` for the global `fetch` called or handed on as a value
  (`options.fetch ?? fetch`); `undeclared-host` reports `collector.acme.dev`, naming the files, for a URL whose host
  the shipped manifest does not list. A URL inside a sentence, such as a help link in printed text, is not reported;
  one that starts a string is, because nothing tells it apart from a request's address.
- **Exceptions:** network code that cannot use `hostFetch` (a socket protocol, a provider SDK) says why in
  `lint/overrides.json`, and still lists its hosts. The lint is not a sandbox: a dependency, a computed URL or `eval`
  passes it, which is why Desktop also scans the package and flags what it finds. A shipped manifest without
  `network.hosts` skips `undeclared-host`, and `cli-dev lint` warns (`wcat-hosts`) but passes, because many CLIs list
  no hosts yet; the warning becomes a failure once they do. With no manifest at all, the run only says the check is
  skipped.
- **Applies to:** all CLIs, and third-party CLIs that join `wcat`. **Since:** the release after cli-base 0.84.0; the
  global fetch as a value and the missing-hosts warning since the release after 0.93.0; the shared hosts, and URLs
  inside a sentence left out of `undeclared-host`, since the release after 0.98.0.
  **Rulings:** none.

## The generated `api` group

### WC-CMD-33 · Group a generated `api` by resource: `api <group> <command>`

A CLI whose `api` group cli-core builds from a generated manifest (`serviceApiCommand`, `generatedApiCommand`) sets
`names.groups` in `generate`: `"tags"` puts each operation under its first tag (a Postman folder is one), and
`"first-word"` under the first word of its command, for a spec whose tags name no resource (HubSpot's `Basic` and
`Batch`). `names.groupNames` renames a group, or keeps a tag's operations flat with `""`. The command drops the
repeated group word: `contacts-list` in `contacts` is `api contacts list`. An operation without a tag, and a group of
one operation, stay directly under `api`.

- **Why:** a flat list of a hundred operations is hard to read in help and hard for an agent to search; a group per
  resource is how the service's own reference is laid out, and one permission key can then cover a resource.
- **Enforced by:** `src/codegen/groups.test.ts` · `cli-core: src/cli/service-api-groups.test.ts`. The generator
  refuses a group that would shadow the group's own commands, a group named like a command, and two operations on one
  path.
- **Example:** `api.contacts: deny` stops every `api contacts` command; `api.contacts.delete` is the delete's own key.
  The old path `api contacts-list` and its key are gone
  ([WC-CMD-8](#wc-cmd-8--keep-no-aliases-a-renamed-path-stops-working-in-the-release-that-renames-it)). A config that
  still names `api.contacts-list` is refused like any unknown key, every command and `mcp serve` alike, and the
  refusal names the key to rename it to: "its command moved, so rename it to permissions.api.contacts.list". The
  release that groups a CLI's `api` lists the moved paths and keys under "Changed — may break callers" and raises the
  minor version. `api show` takes the quoted path (`api show "contacts list"`), the old name or the operation id;
  `api list` prints the path and the group.
- **Exceptions:** a manifest generated without `names.groups` stays flat. gcal and drive keep their own
  `api.<service>.<resource>.<method>` keys, and the messenger CLIs' `bot api` stays flat, until each is moved.
- **Applies to:** every CLI with a generated `api` group, from its next regeneration. **Since:** the release after
  cli-base 0.120.0, with the cli-core release that mounts groups. **Rulings:** NEED-2754, NEED-2759.

### WC-CMD-34 · Mount cli-core's shared command at a reserved path, never one of your own

These root paths belong to cli-core: `session start`, `session status`, `session end`, `session list`, `doctor`,
`mcp`, `account remove`, `mirrors` and `complete`. A CLI that has one of them mounts it from cli-core. It changes the
command only through `overrideSharedContract` or `customizeSharedCommand`, which keep cli-core's mark on it. It may add
a subcommand of its own to a shared group. A CLI does not need every path.

- **Why:** a hand-built `session` or `doctor` looks the same in help, but it misses every later fix in cli-core. The
  audits of 25.11.2026 found an own `session` in zoom, drive, gcal, ydisk, notion and the CRM CLIs, an own `mirrors`
  in ydisk, an own `doctor` in wcat and an own MCP server in wcat. `assertSharedContracts` checks only the commands
  cli-core marked, so none of these failed a check.
- **Enforced by:** `reserved-shared-command`.
- **How it is checked:** the lint and the family audit read the CLI's command tree as JSON, where cli-core marks
  each shared command with the origin `cli-core`. The rule reports each reserved path whose command has no such mark,
  once per path (`session` once for its four leaves). For now it is a warning: the lint and the audit print it and
  pass. It becomes an error in the cli-base release after cli-core marks the helpers in the known gap below, planned
  for 2027-01-15.
- **Example:** `tokenSessionCommand({ app, service, resolveSettings, verify })` for a sign-in with one token,
  `oauthSessionCommand` for a browser sign-in, `messengerSessionCommands` in tg, max and wa. `appDoctorCommand`,
  `appMcpCommand`, `appCompleteCommand`, `accountRemoveCommand` and `fileMirrorsCommand` for the other paths. max
  replaces `doctor` and `session` through `customizeSharedCommand`, so they keep the mark and need no exception.
- **Exceptions:** an entry in the CLI's `lint/overrides.json`, such as
  `{ "rule": "reserved-shared-command", "target": "session", "reason": "…", "owner": "@…", "review_after": "2027-03-01" }`.
  An entry without a reason or a date does not apply, and an entry more than 14 days past its date fails. An entry
  in `lint/baseline/` is refused, because it has neither. The first expected one is mail's `session`: one profile
  signs in by app password or by Google or Microsoft OAuth, and no shared session command covers that.
  Known gap, as of 2026-11-25: cli-core 1.0.0 does not mark `tokenSessionCommand`, `oauthSessionCommand`,
  `fileMirrorsCommand` and the standalone `accountRemoveCommand`. A CLI that mounts one of them is still reported,
  so the rule stays a warning until cli-core marks them.
- **Applies to:** all CLIs. **Since:** cli-base 1.1.0, as a warning. **Rulings:** none.

### WC-CMD-35 · Start the environment prefix with `WC`

The identity's `envPrefix` names every variable the CLI reads: `WCNOTION` gives `WCNOTION_PROFILE`,
`WCNOTION_CONFIG_DIR`, `WCNOTION_TOKEN`. It starts with `WC`, then upper-case letters and digits, with no `_`, and no
other WireCat tool has it, old or new (cli-core's `WIRECAT_TOOLS` lists them all).

- **Why:** other programs read variables named after the service: the official Notion, Slack or Telegram tools,
  a web framework's `MAIL_*` settings. A plain `NOTION_TOKEN` or `SLACK_TOKEN` set for one of them reached the WireCat CLI too. With `WC`
  in front, a variable means one program only.
- **Enforced by:** `src/dev/wcat-lint.ts` · `cli-core: src/ports/wirecat-tools.test.ts`.
- **How it is checked:** `cli-dev lint` reads the prefix from the shipped manifest's `desktop.storage.env` and warns
  (`wcat-env-prefix`) when it has no `WC`, and passes. It becomes an error once every WireCat CLI has moved. cli-core's
  test checks that the prefixes in `WIRECAT_TOOLS`, old and new, are unique and have no `_`.
- **How a CLI moves:** `envPrefix: "WCTG"` in `IDENTITY`, and the old prefix as `legacyEnvPrefix: "TG"` in `DESKTOP`.
  `wcatStart` copies each `TG_<NAME>` to `WCTG_<NAME>` when the new name is unset, before the program loads, so the
  rest of the CLI reads only the new names; a new name that is set wins. It copies every old name, the CLI's own
  ones too (`TG_API_ID`), and writes one line on stderr naming them:
  `tg reads TG_PROFILE as WCTG_…; the TG_ names stop working in a later release, so rename the ones meant for tg to WCTG_…`.
  In the same release, the CLI renames the variables its own code and documents name, and cli-core's `WIRECAT_TOOLS`
  entry gets the new `envPrefix` and the old one as `legacyEnvPrefix`, so core drops both profile variables when it
  runs the tool. `legacyEnvPrefix` is removed in a later minor release, said in the changelog.
- **Example:** notion-cli: `WCNOTION_PROFILE=work notion pages list`, never `NOTION_PROFILE`.
- **Exceptions:** none. `wcat` itself has `WCAT`.
- **Applies to:** all CLIs. **Since:** cli-base 3.3.2, as a warning. **Rulings:** owner, 2026-12-08.

## Sources

These documents explain the rules on this page in more detail. Where one of them disagrees with this page, this page
holds.

- [cli-core `STANDARD.md`](https://github.com/WireCatLabs/cli-core/blob/main/docs/dev/STANDARD.md): command names, agent
  execution contract, help text
- [cli-base API reference](https://github.com/WireCatLabs/cli-base/blob/main/docs/REFERENCE.md)
- [cli-core `STANDARD.md`, "External references and our adoption profile"](https://github.com/WireCatLabs/cli-core/blob/9be227198793fabf506ee946b10aaad94d84d519/docs/dev/STANDARD.md#external-references-and-our-adoption-profile)
