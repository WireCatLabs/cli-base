# API reference

What each entry point holds and how to use it. The [README](../README.md) explains what the package is
and why it is built this way.

## Entry points

| | |
|---|---|
| `streams` | the stdout/stderr split, and the capture used to test it |
| `renderer` · `pretty` | `pretty` / `json` / `jsonl`; tables for lists, labelled lines for objects; `quiet` keeps only failures on stderr |
| `errors` · `exit-codes` | 15 closed error codes, one exit number each, so a script can branch on `$?` |
| `keyring` | `KeyringStore` with the system, memory and deliberately-broken implementations |
| `prepareBatch` · `readBatchInput` · `runBatch` · `projectBatchAnswers` | bounded registered-handler batches with independent correlated answers |
| `fieldsOf` · `projectFields` | validated field selection preserving list metadata and operation identifiers |
| `createOutputBuffer` | bounded UTF-8 output held until successful completion and resource cleanup |
| `createDeadline` | cooperative command cancellation with injected sleep and a parent abort signal |
| `time` | monotonic and wall clocks, and the one sleep that both timeouts and backoff use |
| `logger` | the four-method interface a host adapts Pino to — this package logs nothing itself |
| `paths` | config, state and cache in the XDG layout on Linux and macOS (`~/.config`, `~/.local/share`, `~/.cache`) and the `AppData` one on Windows, each overridable by environment variable |
| `config` | JSON config loading that names the bad field, and an atomic write that locks the directory down |
| `constants` | `loadConstants(layers, schema)`: the values that ship inside the packages, read once from each layer's `constants.json` (base, then cli-core, then the tool), merged, validated and frozen — see below |
| `credentials` | environment → keyring → file, warning once and falling through when the keyring refuses |
| `logging` | `createRecordLog`: one `LogRecord` per JSON line (OpenTelemetry field names, flat), secrets and content-naming keys redacted at any depth, top-level keys off the allow-list (`LOG_ATTRIBUTE_KEYS` + `allow`) written without their value; `logRecordOf` builds the same record for a writer of its own; a file that cannot be written is reported to `onError`, never thrown |
| `retry` | full-jitter backoff, and the distinction between "no answer came" and "safe to repeat" |
| `/testing` | `memoryKeyring`, `fakeClock`, `allowNetwork`, `expectRegisteredEvents`; `captureStreams` and `brokenKeyring` come from the root |
| `/commands` | the command registry: `describeProgram`, `annotate`, `annotateOption`, `flatten`, `refuseJoinedPath`, and `commandsDocument` — the one `commands --json` shape, with its schema — see below |
| `/completion` | shell completion over the registry: `suggest`, `formatSuggestions` — see below |
| `/update` | keeping an install current: `installerOf`, `updateCommand`, `latestVersion`, `mayNotify`, `updateNotice`, `runUpdate` — see below |
| `/codegen` | build time: an official API description → types, Valibot schemas, an operation manifest and a coverage page — see below |
| `/release` | release time: `releaseCheck` and the checks it runs — changelog shape, links, package contents, version in step — see below |
| `/skill` | the CLI's SKILL.md for coding agents: `skillCommand` (`show`, `install`), `skillHint`, `skillResource`, `skillResources` — see below |
| `/mcp` | local stdio MCP setup for Codex and Claude Code — `installStdioEntry`, `removeStdioEntry`, `stdioEntryStatus` — plus a read-only handshake and tool-list probe, `probeStdio` |
| `/query` | one query language for every list: the Lucene 9.12.3 parser port, fields from an entity schema, validation, the Fields help and `evaluate` as a test oracle — see below |
| `/standards` | the run-time contract: effects, output envelope, error object and reasons, next steps, log record — as Valibot schemas that also emit JSON Schema 2020-12 |
| `/standards/tables` | the tables lint, audit and docs read: vocabulary, lint and audit rules, parity groups, identifiers, output field rules |
| `/wcat` | the `wcat` umbrella command: `runWcat`, `listTools`, the shortcuts (`listShortcuts`, `addShortcuts`, `removeShortcuts`), the launcher (`binFolder`, `ensureLauncher`) and `RESERVED_NAMES` — see below |
| `/wcat/start` | `wcatStart`, the first call in a CLI's bin: `--wcat-describe`, dispatch mode and the launcher check, on Node built-ins only |

**Nothing in the root export is HTTP.** Status classification, `Retry-After` parsing and the fetch
seam live in `@wirecat/cli-base/http`, so a CLI that speaks a socket never depends on a stack it
does not call:

```ts
import { providerWaitMs, readJsonResponse, statusToCode } from "@wirecat/cli-base/http"
```

`readJsonResponse(response, { maxBytes, signal })` reads an existing response within an explicit
positive byte budget, then decodes strict UTF-8 JSON. It bounds declared length and actual body
bytes, cancels on rejection/interruption and releases its own reader. It never fetches or interprets
HTTP status, provider fields or credentials. A caller still owns those policies and its deadline.

`hostFetch({ hosts, fetch?, timeoutMs?, redirects?, credentialScope? })` is the `fetch` a CLI sends HTTP through
([WC-CMD-32](standards/commands.md#wc-cmd-32--declare-every-host-the-cli-contacts-and-reach-them-only-through-hostfetch)).
It returns a `FetchLike` that refuses, before anything is sent, a URL whose host is not in `hosts`
(`configuration_error`, reason `network.host-undeclared`, the message naming the host and `hosts`), and any scheme
but http and https. It follows redirects itself, at most `redirects` (5), so every hop is checked; a 303, or a 301
or 302 after a POST, goes on as a GET without the body; a hop to another origin drops `authorization`, `cookie` and
`proxy-authorization`. A site under a path shares its host with others (`host/blog`, a WordPress multisite in
subfolders): `credentialScope` (`https://host/blog/wp-json`) then limits the sign-in to that origin and path. A request
outside it that carries one of those headers is refused before it is sent (`configuration_error`), and a hop out of it
drops them. A caller's `redirect: "manual"` or `"error"` is passed on. `timeoutMs` (30 s,
`HOST_FETCH_TIMEOUT_MS`) bounds the whole exchange, body included, beside the caller's own `signal`; a timeout is
`timeout` and a failed connection `network_error`. `hostCovered(hostname, hosts)` and `hostProblems(hosts)` are the
matching and the check it uses: `*.acme.example` covers `api.acme.example`, never `acme.example`.

`retrying(fetch, { retry?, reads?, pacer?, budget? })` wraps a `FetchLike`, such as `hostFetch`'s, with the one retry
loop every provider CLI wrote for itself. A read (GET, HEAD, OPTIONS, or what `reads(method, url)` says) is sent again
after a retryable status (408, 429, 5xx) or a `CliError` with `retryable: true`; a write only after a 429, since a
refused request did nothing. It waits what the provider asked (`Retry-After`, `X-RateLimit-Reset`) or the jittered
backoff of `retry` (`DEFAULT_RETRY`: one retry), and hands back the last answer when the wait is over
`maxRetryAfterMs` or the total over `budget`. A `pacer` (cli-core's `Pacer` fits) is waited on before each attempt and
held for every process on a 429. A streamed body and a cancelled request are never sent again.

**Portable command control stays independent of provider and store lifetimes.**
`fieldsOf("id,speaker.id")` parses up to 128 field paths; `projectFields(value, paths)` selects data
from objects or list items while preserving the list envelope and `operation_id`.
`items.id` also works for bare objects and JSONL items, and `item.id` for the one thing in an `item`
envelope. Unknown fields are omitted; parent selections win over their children. Unsafe prototype paths are refused, including when paths are passed directly.

`prepareBatch(json, handlers)` validates 1–32 uniquely named requests before work begins. Each request
names a registered command path and string argument array; handler preparation must be pure. `readBatchInput`
reads at most 256 KiB of strict UTF-8 from an injected async source; the host owns cancelling a blocked source.
`runBatch` runs the prepared operations sequentially. Operations reserve stored-read ceilings before reads,
with a 64 MiB aggregate cap; reservations are never refunded or reported as measured consumption. A 4 MiB
retained-result cap leaves room for correlated refusals. Errors stay with their input, while an aborted signal
rejects the invocation. Hosts still enforce final rendered bytes, emit standard JSONL framing and close resources.
`projectBatchAnswers` applies ordinary payload selectors to each answer while keeping result correlation/errors.

**Constants are what ships with the package; settings are what the owner chooses.** Each layer keeps the values it
ships — an OAuth app's client id, a fixed URL — in a `constants.json` at its package root, listed in `files`.
`loadConstants([BASE_CONSTANTS, coreLayer, toolLayer], schema)` reads them in that order: plain objects merge key by
key and a later layer wins, an array or a scalar replaces what was below it, and a layer whose file does not exist is
empty. The merged value is checked against the caller's Valibot schema, which extends `baseConstantsSchema`; an error
names the dotted path and the file that set it, or every file when none did. The result is frozen all the way down.
A layer finds its file with `new URL("../constants.json", import.meta.url)` from its compiled module; `cli-dev
bundle` keeps `import.meta.url` pointing at the installed package, so the file is found in a bundle too. cli-base's
own layer is `{}` today. The owner's `config.json` is never read here.

`createOutputBuffer({ maxOutputBytes })` retains raw output chunks until `flush(write)` or `discard()`.
Its default limit is 4 MiB; zero disables the limit. It counts actual UTF-8 bytes, including delimiters
the caller passes, and adds no newlines. Use a new buffer for each command and flush only after resource
cleanup succeeds; discard on failure. A flush consumes the buffer even when its writer throws.
The `bytes` property reports the cumulative accepted byte count. A writer failure can leave partial
output; buffering only guarantees no output before flushing.

Optional `{ fields, format: "json" | "jsonl" }` projects before counting bytes. With projection,
each `data(text)` must contain a complete JSON value or complete JSONL lines; fragments fail before
buffering. Without projection, arbitrary text chunks work. Hosts can instead project values before
rendering and buffer the renderer's raw text. For core renderers, pass the line delimiter explicitly
when adapting `Streams.data`: `data: (text) => buffer.data(text + "\n")`.

`createDeadline({ timeoutMs, signal, sleep })` supplies a command signal and `race(body)`. An omitted
timeout creates no timer; zero aborts synchronously without calling sleep, and the maximum is 2147483647 milliseconds.
Pass its signal to every cancellable operation and check it before writes. On timeout or parent
cancellation, `race` waits for the body to settle before rejecting, so a caller can safely close
resources afterwards. An operation ignoring its signal can delay completion; this helper never
abandons it in the background. A body's more precise `outcome_unknown` error survives interruption.
Call `dispose()` in `finally` to remove the timer and parent listener. There are no process signal
handlers, retries, automatic resource cleanup or HTTP behavior in these helpers.

**The command registry is `@wirecat/cli-base/commands`** — the whole command tree as data, like
`rails routes`, for an agent to read instead of `--help` and for generated documentation. It walks
the live [Commander](https://github.com/tj/commander.js) tree, so a command built in a loop from a
catalog appears exactly like a handwritten one; `annotate` adds what the tree cannot say. Commander
is a type here, not a runtime dependency — an optional peer, 15 or newer.

```ts
import { annotate, describeProgram } from "@wirecat/cli-base/commands"

annotate(program.command("send"), { effects: { remote: "write", local: "none" }, examples: ["max messages send 42 hi"] })
annotate(generated, { origin: "generated", api_operation: "campaigns.list" })

describeProgram(program) // [{ path: ["send"], usage, origin, effects, options: [...], commands: [...] }]
```

`effects` says what a command touches, `remote` (the service) and `local` (this machine), each `none`, `read` or
`write`. A command without it counts as a write: the error handler never marks its failure safe to retry
(`error.retry.safe`), and a next step that runs it is never `safe_to_auto_execute`. `stepTargets(program)` gives
`stepOf` and `errorObjectOf` each command's effects and the names it takes, so a step that would not bind is dropped.
A group with an action of its own says `runnable: true`; a group without it only prints its help. `cli-dev lint`
(`missing-command-effects`) asks effects of every leaf and every runnable group.

`lifetime` says how long a command runs: `persistent` until it is stopped (a server, a watch), `interactive` until a
person answers (a login); unset, the runner bounds it with its default timeout. `cooperative` marks a long command that
stops at its own pace when the run is aborted from outside, keeping what it already did. A runner reads both with
`metaOf(command)` rather than matching command names.

`reaches: "other_service"` says the remote side of a command's `effects` is not the CLI's own service but another
one: an embedding or analysis provider, a model host. It belongs to that command alone. `commandsPage` then labels a
remote write "Sends text to an outside service" and a remote read "Reads from an outside service" (`labels.sendsOutside`,
`labels.readsOutside`), instead of the CLI's `mutates` or `mutatesLocal` line.

`mcp: false` keeps a command, and every command under it, off MCP servers; the CLI itself still runs it. The command
description says `mcp: false` on that command and each one below it, and leaves the key out everywhere else, so an
MCP server builds its tool list from `describeProgram` without walking the parents itself. On one option,
`annotateOption(new Option("--for-everyone", "…"), { mcp: false })` leaves it out of MCP tools' input, and that
option alone says `mcp: false`; `optionMetaOf(option)` reads it back.

`offline: false` marks a command, and every command under it, that cannot answer from the local copy — a sync, or a
read only the service can answer. The description carries it the same way as `mcp: false`, so an MCP server offers
no `offline` input on that tool. The CLI's global `--offline` still reaches the command, which refuses it itself.

Each option says whether it `takes_value` and, separately, whether it is `mandatory` — not
Commander's `required`, which means "takes a value when given" — plus its choices, default,
environment variable, the options it `conflicts` with, the values it `implies`, keyed by long flag, and `mcp: false`
when it is kept off MCP tools.
Every key of the document is snake_case.

**A list filters with one query, `@wirecat/cli-base/query`** — `tasks list state:open priority>1`, the
query positional and last, `[query...]`, over the entity's own snake_case keys. `queryFieldsOf(schema, annotations)`
reads the fields from the entity's Valibot schema (string → `kw`, a list of choices → `enum`, number → `num`, `isoTime` →
`time`, boolean → `bool`, `reference` → `ref`); annotations add the exceptions: words (`text`), relations,
`is:` states, examples, the fields a provider filters natively, and those it can also leave out (`negatable`:
`-event_type:birthday`). `parseLucene(text, { defaultField: "none",
command })` refuses a bare word (`query.bare-word`); `validateQuery` checks names, operators, values and
placement and names every field when one is unknown; `fieldsHelp` prints the help's Fields section, and `queryDescription` the same in one sentence for an input that
has no help beside it, such as an MCP tool's `query`;
`QUERY_REASONS` registers the errors. A `time` field takes the same values as cli-core's `--since-time`: an ISO date
(that whole day in the query's zone), a date and time with or without seconds and offset, `T` or a space between them
(`created_at>"2026-10-01 09:00"`; no offset is read in the query's zone), `today`, `yesterday`, or `30m`/`2h`/`7d`
ago. A list filters where its data lives — its store or the provider — and
never in memory: `evaluate` exists to test those compilers against. `annotate(list, { output: { entity },
query })` puts both in `commands --json`, where `cli-dev lint` reads them.

`refuseJoinedPath(program, args)` throws a `validation_error` when a command path arrived as one
argument (`"projects add" --help`, what a zsh loop over `$c` passes), naming the words to type.
Commander would print the root help instead; call it on the words before `parseAsync`, after a
leading profile word if the CLI takes one.

**Shell completion is `@wirecat/cli-base/completion`**, built on the registry. `suggest` takes the
words typed so far and answers what may come next: a command, an action, an option, one of its
values, or an argument's values from a source the CLI hands in — a local cache, never the network,
because a shell calls it on every Tab. `formatSuggestions` writes the answer in the protocol of the
shell scripts [`@bomb.sh/tab`](https://github.com/bombshell-dev/tab) generates, so the CLI prints
those scripts with tab and answers `<cli> complete -- <words>` with this; cli-base itself does not
depend on tab.

```ts
import { formatSuggestions, suggest } from "@wirecat/cli-base/completion"

const words = argv.slice(argv.indexOf("--") + 1)
streams.data(formatSuggestions(suggest({ commands, globalOptions, words, sources: { arguments: { chat: chatNames } } })))
```

**Two traps worth knowing before you use the credential store.** The OS keyring is global: an entry
is addressed by service and account and knows nothing about which config directory asked for it, so
a throwaway config directory reads and overwrites the owner's real entry. Pass `isolated: isMovedRun(…)`
so that such a run never deletes it, and check `isMovedRun` before revoking a sign-in.
And a secret should never be handed to a logger in the first place — redaction by field name is the
second line of defence, not the first.

**Everything the environment knows can be passed in**: the clock, the sleep, the keyring, `env`,
`fetch` and the streams. The real ones are only defaults — `Credentials` without a `keyring` uses the
system keychain, `resolvePaths` without `env` reads `process.env`. Passing them is what makes a
timeout test finish instantly and a keyring test incapable of reaching a real keychain.

**Generating an API catalog is `@wirecat/cli-base/codegen`**, a build-time tool. It reads a
format-neutral `ApiModel` — operations with a transport binding (`http` method and path, `rpc`
name, or a `graphql` field), an `effect` (`read`, `write`, `destructive`) and how far the source can be trusted
(`contract`, `example`, `inferred`, `override`) — and writes committed files. It parses no file
format and adds no runtime dependency: `adaptOpenApi` reads a parsed OpenAPI document, `adaptDiscovery` parsed
Google Discovery documents, and an adapter from Postman or anything else lives in the CLI that has that
source. `upgradeToOpenApi3` converts Swagger 1.2 and 2.0 first, through two optional peer dependencies. What the
generator reads, the corrections it takes (`overrides`, the search rule, `deletes`) and its limits are on the
[kit surface](standards/kit-surface.md#the-api-generator) page. Generation stops, naming the problem, when two operations collide, an
operation is not classified as a read or a write, an override matches nothing, a reference points
nowhere or a construct cannot be expressed; it never drops an operation unasked or falls back to `any`.

```ts
import { generate, manifestGenerator, typesGenerator, valibotGenerator, writeArtifacts } from "@wirecat/cli-base/codegen"

const artifacts = generate(model, [typesGenerator({ path }), valibotGenerator({ path, typesImport }), manifestGenerator({ path })], {
  overrides: { answerOnCallback: { effect: "write", reason: "a POST that edits a message" } },
  banner: ["Source: spec/bot/schema.yaml", "Run: pnpm bot:generate"],
})
const stale = writeArtifacts(artifacts, { root, check: process.argv.includes("--check") })
```

**Google APIs come from Discovery snapshots.** `syncDiscovery(sources, { dir })` downloads each document
into `dir`, its object keys sorted so the same revision always gives the same file, with a `provenance.json`
(source, revision, version, `sha256`); it is the CLI's
`spec:sync` script, run by hand. `readDiscovery(dir)` loads them back for generation and stops if a file no
longer matches its hash. `adaptDiscovery(documents, { exclude, sourceRevision })` classifies each method by its
HTTP verb, leaves out the methods in `exclude` (id → reason; a stale id stops generation), and returns the
OAuth scopes per method, the omissions, and each service's `rootUrl` and `servicePath`. A POST that only reads,
or one that deletes, is corrected with `overrides`:

```ts
const { model, metadata, services } = adaptDiscovery(readDiscovery("spec/google"), {
  exclude: { "calendar.events.watch": "needs a public HTTPS endpoint" },
})
generate(model, generators, {
  overrides: { "calendar.freebusy.query": { effect: "read", reason: "a POST that only reads busy times" } },
  banner: ["Source: spec/google/*.json, verified by provenance.json", "Run: pnpm generate"],
})
```

**A GraphQL API comes from its introspection result.** `syncGraphql({ url, dir })` sends the standard introspection
query (`INTROSPECTION_QUERY`) and writes `schema.json`, its types sorted by name, with a `provenance.json`;
`readGraphql(dir)` loads it back and stops on a changed hash. `adaptGraphql(schema, { url, scalars, exclude })` makes one
operation of each `Query` and `Mutation` field, with a `graphql` binding: the field, each argument's GraphQL type
(`variables`) and a default selection — scalars and `{ id }` of each object, one level deep; a Relay connection's `nodes`
and `pageInfo`. `graphqlDocument(binding, selection?)` builds the one document a call sends, with every variable
declared and passed; a caller that needs more (`state { type }`) passes its own selection. Each argument is a body flag,
the variables are the request body, and the answer is `data.<field>`, typed by the field's type; the fields of an
answer type are all optional, since a selection asks for some. A query reads; a mutation writes; one whose name ends in
`Delete` or `Archive` (not `Unarchive`) deletes, so `permissions` gives it `<group>.delete`. Its first tag is the entity
its name acts on: the earliest, then longest, run of the field name's words that names an object with an `id`, its last
word read singular (`issueLabels` → `issue-label`, `searchIssues` → `issue`), never a mutation's whole name
(`projectUpdate` changes a `Project`); with none, `query` or `mutation`. Its second tag is always `query` or `mutation`.
The agent skill files one page per first tag. A connection with an `after` argument pages as `cursor`: `after` and
`first` in the variables, `pageInfo.endCursor` and `pageInfo.hasNextPage` in the answer, rows under `nodes`. Each scalar the schema defines beyond GraphQL's five is mapped in `scalars`
(`{ DateTime: { type: "string" } }`), else generation stops; SDL is not read, since that needs graphql-js. `exclude` names a field, or
`query.<name>` / `mutation.<name>` when both roots have it. Sign-in is
not in a GraphQL schema: `generate`'s `auth` gives it. `graphqlFake({ operations, definitions, url, auth, answers })`
is the GraphQL counterpart of `fakeApi`: it takes only a document `graphqlDocument` built, refuses a selected field the
type lacks, an object selected without fields and variables that break their schema, and answers `{ data: { <field> } }`
within the selection, or a scenario's `errors` with HTTP 200.

**A WordPress site describes its own API.** WordPress publishes no OpenAPI, but one call to
`/wp-json/?context=help` lists every route with its arguments and the schema of its answer, the same schema an
`OPTIONS` call returns. `syncWpJson({ root, dir, version })` asks for it and writes `wp-json.json`, without the site's
name, address and links, with a `provenance.json` that keeps the URL it asked, without a user or password; take it from a plain WordPress in Docker, as the CLI serves every
site, and give the WordPress `version`, which the index does not say. `readWpJson(dir)` loads it back and stops on a
changed hash. `wpJsonToOpenApi(index, { namespaces, exclude, site, version })` turns the routes of `namespaces`
(`["wp/v2"]`) into an OpenAPI 3.1 document for `adaptOpenApi`, with its `omissions`. GET reads, DELETE deletes with
its arguments in the query (`force`), and a route that takes POST, PUT and PATCH gets one write, POST, whose
arguments are its JSON body. Ids come from the method and path: `getWpV2Posts`, `postWpV2PostsById`. A collection read
(it takes `page` and `per_page`) answers a list of the route's schema. An array argument in the query becomes one
comma-separated string, which WordPress splits; PHP would keep only the last of a repeated name. The string loses the
array's `enum`, so WordPress, not the CLI, refuses a wrong value in it. The server is
`https://{site}/wp-json` and the sign-in an application password by Basic. A route whose value may hold a slash (a
template's `theme//slug`, a plugin's `dir/file`) fits no path segment and is left out, listed in `omissions` with the
namespaces not offered; a route
that is still a pattern, a second route on one path or an argument with no type stops generation, unless `exclude`
names the route with a reason. WordPress answers a list without its page count in the body, so `pagination: true`
finds no paging for it; the result's `overrides`, passed to `generate`, give each collection read the page style from 1
with the count in `X-WP-TotalPages`. The `batch/v1` namespace is refused: one batch call runs other routes' writes
past the keys they need.

**A Postman collection becomes OpenAPI.** `postmanToOpenApi(collection, { variables, exclude, version })` takes a
parsed collection, v2.0 or v2.1, and returns an OpenAPI 3.1 document for `adaptOpenApi` with its `omissions`. Commit
the collection in the CLI's `spec/` with its provenance; nothing fetches it at build or run time. Each request becomes
an operation named by its method and path (`getEmailHardBounces`), its folders its tag (`Catalogs / Catalog Items`),
and its name its summary. The path and query are read from the URL string, as Braze leaves `url.query` empty;
`{{x}}`, `:x` and `{x}` in the path become path parameters, and the URL's host the server, its `{{variables}}` taken
from the collection or from `variables` (Braze's `instance_url` has no value in the collection). A header other than
`Authorization`, `Content-Type` and `Accept` becomes a header parameter. The sign-in is the request's `auth`, its
folders' or the collection's: bearer and basic become HTTP schemes, apikey an API key, oauth2 its flow; with none, an
`Authorization: Bearer` or `Basic` header gives it, and `noauth` none at all. A raw JSON body becomes an open schema of
the example's kind, which `adaptOpenApi` marks `confidence: "example"`, never a contract; a form or multipart body
lists its fields. Two requests on one method and path become one operation, and `omissions` lists the second with a
body that is not JSON and a GraphQL body. Requests on two hosts, a host variable without a value or a sign-in with no
OpenAPI equivalent (digest, AWS) stop generation, unless `exclude` names the request as `METHOD /path` with a reason.
The effect follows the method, so a POST that only reads, as Braze's exports, needs an `effect` override.

The generated schemas import `@wirecat/cli-base/codegen/runtime` at run time — a few number
helpers, not the generator. Code that reads the manifest at run time takes its types (`ManifestOperation`,
`SchemaNode`, …), `identifier`, `graphqlDocument`, `parseSelection`, `signInPlace` and `signInRequirements` from there
too: they are stable there, while `/codegen` is experimental.

Numbers are expected from a lossless JSON parser (`lossless-json`): a
64-bit integer comes out as its exact decimal string, and any other integer that does not fit a JS
number fails instead of rounding. Objects are loose, so a field the API added later passes through.
Unions retain every alternative, including recursive references and Boolean literals.

`typesGenerator` also writes `Responses`: what each operation answers, by its id, so a config's paths into an answer
are checked in the editor. `examplesGenerator({ path })` writes the spec's own sample answers, each under 8 KB, to a
file of their own for a fake to answer with; an answer that holds a credential anywhere keeps its sample in the spec.
A spec that names no operation at all (Attio's) gets ids from the method and path: `GET /v2/objects/{object}` is
`getV2ObjectsByObject`. Two paths that give one id (`/a/{b}` and `/a/by-b`) stop generation. In a spec that names
some, a path without an id is still skipped, as Meta's webhook description is: so if such a spec gains one id, the rest
disappear, and the coverage page shows it.
`definitionsGenerator` emits the same schema nodes for runtime input traversal; RPC parameters can be in the JSON body.
`requestSchema(operation, definitions)` turns a manifest operation's request body into a JSON Schema with its
`$defs`, or `null` when it takes none — what an `api show` command prints.
Enums and discriminated unions are **strict**: a value or subtype the snapshot does not know fails,
so decode a live stream (updates, webhooks) only where that is what you want.

**The schemas decode; they do not encode.** Their output carries an `int64` as a string, so sending
it back would put a string where the API expects a number. Validate a request with the schema, then
send the original lossless value.

**Keeping an install current is `@wirecat/cli-base/update`.** `installerOf(realpath(script))` says
which package manager put the CLI there — pnpm, npm or bun, measured on real installs — and
`updateCommand` gives the argv that updates it; a checkout or `npx` gets none. `latestVersion` asks
npm with a timeout and answers `undefined` on any failure. `mayNotify` says whether a person is at a
terminal to be told: never in JSON, a pipe, `--quiet`, `CI` or with `NO_UPDATE_NOTIFIER`.
`updateNotice` is the whole daily line: it stays silent while the upgrade (`upgradeCommand`, default
`upgrade`) or `complete` runs — one of the first two words that are not options — and names that
command in the line; it asks npm at most once a day through a state file the CLI names, and returns the
sentence or `undefined` — it never throws. `runUpdate` starts the package manager with its output on
stderr (`spawnPlan` is the Windows `.cmd` rule). Nothing here updates or prints by itself — a CLI
holding somebody's credentials must not change itself unasked.

**A CLI's guide for coding agents is `@wirecat/cli-base/skill`.** `skillCommand(app, skillUrl,
environment)` is `<cli> skill show` — SKILL.md on stdout, even into a pipe, or `{ name, content }`
with `--json`; `--for claude|agents` prints the copy installed there instead, `{ name, target, path, installed, content }` with `--json`, so a host can show what an update would change — and `<cli> skill install [--for claude|agents|hermes|all]`, which writes it to
`~/.claude/skills/<appName>/` and `~/.agents/skills/<appName>/` with the CLI's version as
`metadata.version` in the frontmatter, refusing a file whose `name` is not `<appName>`, and copies every other file of
the skill's folder beside it (`skillFiles(skillUrl)`, leaving out dotfiles and symbolic links; `writeSkillFolder(app,
skillUrl, folder)` does it for one folder). `skill show <name>` also prints a part of the skill by its file name
(`references/tasks.md` is `tasks`), after the library's own skills of that name. A name in singular or plural, the start of only one name, or a numbered group (`api-issues` for `api-issue-1`) finds its part too; any other answers the closest three. `--for hermes` writes the `~/.agents/skills` copy, then adds that folder to Hermes's `skills.external_dirs` with `hermes config get` and `hermes config set`, keeping the folders already listed; when Hermes is not on PATH, fails, or the setting is neither a list nor one folder, it copies the file into `$HERMES_HOME/skills/<appName>/` instead. With neither `hermes` on PATH nor an existing `$HERMES_HOME` (else `~/.hermes`), Hermes is not installed: it fails with `not_found` and writes nothing. The result adds `hermes: { via, path, reason?, removed? }`, `via` being `external_dirs` or `copy`; `removed` is an earlier copy of ours taken out once Hermes reads the folder, as Hermes refuses a skill name it finds twice. `all` is `claude` and `agents` only: it is the default, and changing another program's settings is asked for by name. `installHermesSkill(app, skillUrl, { env })` is the same for a host. `<cli> skill status` reads every place and changes nothing: `{ name, version, targets }`, each target `{ target, path, installed, state }` with `state` one of `current`, `stale`, `missing` or `unversioned`, and `hermes: { path, installed, state, via }` beside them — the copy Hermes reads, `via` being `external_dirs`, `copy` or `null` — which asks `hermes config get` when Hermes's home folder exists; `skillStatus(app, env)` is the two folders for a host that shows them itself, and `hermesSkillStatus(app, { env })` the Hermes one. `environment` is the host's own renderer, streams and `env` for that invocation.
`skillProblem(app, env)` says what is wrong with the installed copies and the command that fixes it, or `undefined`.
`skillHint` is that line for an agent (`AI_AGENT` or `CLAUDECODE` set), at most once a day, through the same state file as `updateNotice`; the
host prints it on stderr. `skillResource` is what an MCP server registers to serve the file as
`<command>://skill`, plus a line for its `instructions` — the SDK stays the host's. `skillResources` is that one
followed by each Markdown part at `<command>://skill/<path>`, where a relative link in SKILL.md resolves.

**The release checks are `@wirecat/cli-base/release`** — everything about a release that a program
can decide. A check is `{ name, run }`, and `run` returns the problems it found, one line each; an
empty list is a pass. `releaseCheck(checks, { version, log })` runs them all, even after a failure,
prints `ok` or `FAIL` per check and returns how many failed — the caller exits. The checks every CLI
shares: `command(root, "pnpm", "lint")` for anything that passes by exiting 0, `notOnNpm`,
`packContents` against a list of what may ship, `changelogProblems` for the fixed headings and the
dated top section, `docsProblems` for dead links and anchors and the rules of the pages a user reads,
and `versionScript` — the whole of a `version:check` / `version:sync` script. Each CLI passes its
own headings, id prefixes and pages; the checks that belong to one messenger stay in that CLI.
A CLI whose released sections used other headings sets `legacyHeadingsThrough: "<version>"` in its
`ChangelogRules`: sections at or below that version are not checked for heading names or repeats.

```ts
import { command, notOnNpm, packageVersion, releaseCheck } from "@wirecat/cli-base/release"

const version = packageVersion(root)
const failed = releaseCheck(
  [
    { name: "version not on npm", run: notOnNpm(root, "@wirecat/tg-cli", version) },
    { name: "lint", run: command(root, "pnpm", "lint") },
  ],
  { version, log: console.log },
)
process.exit(failed === 0 ? 0 : 1)
```

**`wcat <tool> …` runs `wcat-<tool> …`, from `@wirecat/cli-base/wcat`**, the way `git foo` runs `git-foo`. Its code
is here, so every CLI carries a copy. The `wcat` file on PATH is a small launcher in a tool's global bin folder that
starts that tool as `wcat-<tool> --wcat-dispatch …`; the tool's copy of cli-base then does the dispatching. A CLI
installs `wcat-<name>` from its first release (`cli-dev release-pr` refuses a release from `0.0.0` without it), and
its bin calls `wcatStart` first:

```ts
import { wcatStart } from "@wirecat/cli-base/wcat/start"

const { code } = await wcatStart({ command: "tg", version, description, docs: "https://wirecat.dev/en/docs/tg" })
if (code !== undefined) process.exitCode = code
else await startCli(…)
```

- **`--wcat-describe`** prints `{"wcat_describe":1,"name","version","description","docs_url"}` and returns `{ code: 0 }`.
  When the package ships `contracts/wirecat.json` (found next to the `package.json` nearest the bin), it prints format
  2: the same keys with `"wcat_describe": 2`, plus the file's `desktop` object and `manifest_sha256`, the SHA-256 of
  the file's bytes. It reads the file and never rebuilds it. An unreadable file, or an answer past the 64 KiB cap
  (`DESCRIBE_MAX_BYTES`), answers format 1. `parseDescribe` reads either format.
- **`--wcat-dispatch …`**, which only the launcher passes, runs `runWcat` with the rest of the words.
- **Any other start** checks the launcher and returns `{ launcher }`: `kept`, `written`, `foreign`, `newer` or
  `failed`, or nothing when the tool is not a global npm, pnpm or bun install (npx, a checkout, a project's
  `node_modules/.bin`). It never prints and never throws. When the launcher works, the check is a few `stat` calls.
  It writes the launcher only when it is missing, starts a tool that is gone, or is in an older format; it never
  replaces a `wcat` it did not write, and keeps the tool the launcher starts while that tool is installed. The one
  exception is `wcat-wirecat`: when it is in the same folder, the launcher starts it, since it answers wcat's own
  commands.

The launcher, like a shortcut, is a marked file that starts a program in the same folder by its stable name, never a
link into a package: pnpm keeps packages in folders named after their version. On Linux and macOS it is a `sh`
script; on Windows a `.cmd` and a `.ps1`, the pair npm writes for its own commands. `parseShim` reads the mark.

**`contracts/wirecat.json`, from `@wirecat/cli-base/wcat/manifest`**, is what WireCat Desktop reads, out of the npm
tarball and without running the package, to add a tool it has not checked
([WC-CMD-29](standards/commands.md#wc-cmd-29--answer---wcat-describe-and-take-no-name-wirecat-reserves)).
`buildManifest({ identity, commands, pkg, skills })` builds it and `cli-dev manifest` writes it:

```sh
cli-dev manifest --program dist/program.js --identity dist/wcat.js          # writes the file
cli-dev manifest --program dist/program.js --identity dist/wcat.js --check  # fails when it is stale
```

`--program` exports `createProgram`; `--identity` exports `WCAT`, a `ManifestIdentity`: the `wcatStart` argument
(`command`, `version`, `description`, `docs`) plus cli-core's `appName` and `envPrefix`, and the only texts the
developer types: `tagline` (at most 55 characters), `signIn: { gives, asks, methods? }` and, when the CLI has a sync command,
`syncs` (what it copies, at most 40 characters), and `hosts` (every host it contacts, `[]` for none) with
`userHosts` (hosts the person chooses, in words, at most 120 characters), and `meetingsProvider` (cli-core's
provider name on the calls or meetings it saves) for a CLI whose calls Desktop opens, `mcpPort` (the fixed port
of a WireCat tool's MCP server in Desktop), `syncCommand` (the sync Desktop runs when the CLI has several
`<noun> sync` commands) and `syncSchedule` (Desktop's timer for the sync). An optional
`permissionOf(path)` names each command's permission key. `package` and `bin` (`wcat-<command>`, else `<command>`)
come from `package.json`.

| Key | Contents |
|---|---|
| `wcat_manifest`, `name`, `description`, `docs_url`, `package`, `bin` | `2`, then the identity and `package.json`; no `version`, so a release leaves the file as it is (Desktop reads the version from npm) |
| `commands` | `{ path, summary?, effects, permission?, entity? }` for each command that runs; `summary` is its one-line help, `entity` its `output` entity, else its query's; undeclared `effects` are written as a write |
| `entities` | `{ <entity>: { fields } }`: the keys each query over the entity names, relations left out; an entity no query covers is not listed, and the key is absent when none is |
| `network` | `{ hosts, user_hosts? }` from the identity's `hosts` and `userHosts`; absent when the identity has no `hosts`, which Desktop reads as "did not say". A host is a lower-case hostname, or `*.` and two labels or more |
| `desktop.doctor` | `[{profile}] doctor --record --json`; a CLI without `doctor` is refused |
| `desktop.profiles` | `account list` or `session list`, `--no-record --json`, shape `items`; `{profile}` leads `doctor` and `setup` only then |
| `desktop.setup` | `[{profile}] setup`, else `[{profile}] session start` |
| `desktop.runs` | `runs list {query} --limit {limit} --page {page}` and `runs show {run}`, `--no-record --json` |
| `desktop.skill` | `skill status`, `skill install --for {target}`, `skill show`, when `skills/` ships too |
| `desktop.mcpServer` | `mcp server start --port {port}`, `stop`, `status`, `mcp revoke`, `mcp config`; `--public-url` and `--profiles all` where the command takes them. `port` only with `mcpPort`: a WireCat tool's fixed port, which Desktop reads from the manifest. Without it the key is absent, not `null`, and Desktop gives the tool a free port no other tool uses and fills `{port}`. `mcpPort` without the four commands is refused |
| `desktop.sync` | for a root `sync`, or the only `<noun> sync`: `run` is `[{profile}] <path> --record --json`; with `runs list`, `last` is `runs list command:sync status:success --limit 50 --no-record --json` for a root `sync`, and `runs list 'command:"contacts sync" status:success' --limit 50 --no-record --json` for a `<noun> sync`: one word, the quoted phrase `runs list` matches exactly. It is the only word that is not plain (`SYNC_QUERY`), and only `sync.last` takes it; without `runs list`, `null`; `lastShape: "runs"`, `what` from `syncs`, `note: null`. A sync without `syncs` is refused. With `syncCommand` (its words, without the profile), `run` is `[{profile}] <syncCommand> --record --json` and `last` matches the command it names, even when the CLI has several `<noun> sync` commands; words that name no command are refused. `schedule` only with `syncSchedule`: `{ every, choices, args }`, intervals as `15m` or `1h`, `every` one of `choices`, `args` the sync's own words unless given. It needs cli-core's `schedule command`, `list`, `remove` and `run`. Absent, not `null`, without it |
| `desktop.storage` | `{ app: appName, env: envPrefix }` |
| `desktop.meetings` | with `meetingsProvider`: `{ provider, show, transcript }`, `[{profile}] meetings show {id}` and `meetings transcript {id}`, `--no-record --json`; how Desktop opens a client's call. Absent, not `null`, without it: Desktop 0.6.8 and older refuse a key they do not read. A provider without both commands is refused |
| `desktop.accountRemove` | with `profiles` and `session end` or `account remove`: `signOut` is `{profile} session end --record --json`, else `null`; `remove` is `{profile} account remove --keep-data` and `--delete-data`, `--record --json`, `dryRun: "--dry-run"`, `confirm: "--yes"`, `minVersion: "0.0.0"`, when `account remove` takes `--keep-data`, `--delete-data` and `--dry-run` (`--yes` is cli-core's global flag), else `null`; `removes: ["signIn"]` and `keeps: ["settings", "data", "listed"]` say what the sign-out alone does, `[]` without one. Absent, not `null`, without both commands, as `meetings` is |
| `desktop.tagline`, `desktop.signIn` | as declared; `signIn` is `null` when not. `signIn.methods`, only when declared: `{ id, label, words, stdin?, site?, login?, owner?, kind? }` for each sign-in Desktop runs in its window; `words` start with `{profile}` and name a command of the CLI, and `stdin: true` sends what the person types as the whole stdin. A WireCat tool (an `@wirecat` package) may also say where Desktop passes what the person typed: `address: "--address"`, `clientFile: "--client-file"`, `portal: "--portal"` and `appId: "--client-id"`, each a flag the command must take, `password` (the variable the CLI reads it from), `clientId` (the setting that names the person's own OAuth app) and `oauth` (the words for a browser sign-in with the CLI's own app). It may also give `readOnly`, the words Desktop adds when the person turns changes off (`["--access", "read"]`, whose flag the command must take, with no slot), and `readOnlyMinVersion`, the first version that takes them, only with `readOnly`. Desktop reads both from 0.12.16 on and 0.12.15 and older refuse the tool for them, so a tool declares them once 0.12.16 is the Desktop people run. Any other package with one of them is refused, since Desktop refuses them from a tool it did not build. `site: "--site"` and `login: "--login"`, both or neither and only with `stdin: true`, are cli-core's application password sign-in: Desktop asks for the site and the user name and passes them as those flags, which the command must take, and sends the password on stdin. Desktop 0.7.4 and older, before wirecat-desktop #459, refuse a tool whose method has either. `owner: "--owner"` is cli-core's resource owner (a token's `owner`, a GitHub user or organization): Desktop asks for it and passes it, required unless the method has `kind: "device"`, and only on a method with `stdin: true` or `kind: "device"`; the command must take the flag. `kind: "device"` is cli-core's device-code sign-in: the tool shows a one-time code and the page to enter it on, and reads no stdin. Desktop 0.12.13 and older refuse a tool whose method has either, so a CLI declares them only once a Desktop that reads them is out. A new method key or `kind` still needs that wait: Desktop 0.12.15 and older refuse the whole tool for one they do not read, and only later releases (wirecat-desktop #546) leave that method out and keep the tool. `signIn.setupFrom: "0.0.0"` when the CLI has `setup show`, `setup apply` and `setup run` (cli-core's setup flow): Desktop then draws the flow `setup show` describes instead of its own form. `0.0.0` because the manifest ships inside the version it describes |
| every other catalog key | `null`: `search`, `tasks`, `settings` and the `store*` keys |

Every string in every array but that query is a plain word, Desktop's own rule (`PLAIN_WORD`): letters, digits and `._:=,/+@-`, at
most two leading dashes, `--` alone and `{name}` slots. `buildManifest` throws a `ManifestError` naming the key and
the word instead of writing anything else. `manifestSchema` (valibot) and `manifestJsonSchema()` check a manifest;
`manifestText` gives the exact bytes the command writes.

`runWcat(args, context)` is the command itself:

- `wcat`, `wcat --help` list every `wcat-<name>` on PATH with its version and description, read by running
  `wcat-<name> --wcat-describe` with no input, a 2 s limit and a 64 KiB cap; a program that does not answer is listed
  without one. WireCat's own tools that are missing follow, each with its install command. `--json` prints the list
  as a list envelope, and two programs with one name are a warning that names both.
- `wcat --version` prints one line: the version of `wcat-wirecat` (@wirecat/wirecat), which answers wcat's own
  commands, then cli-base's version and the tool that runs it. Without `wcat-wirecat` the version is cli-base's. The
  tools and their versions are in `wcat` and `wcat --json`.
- `wcat <tool> [args]` starts the first `wcat-<tool>` on PATH with the same streams and environment, passes SIGTERM
  and SIGHUP on, and answers the tool's exit code (128 + the signal number when a signal ended it). Ctrl-C reaches the
  tool from the terminal; `wcat` only waits for it.
- A tool that is not installed is `not_found` with reason `tool.not-installed`, `details.tool` and
  `details.installed`, when `wcat-wirecat` is not on PATH or the word is one of WireCat's own tools (`tg`). Otherwise
  the word goes to `wcat-wirecat` with the whole line, so a command wcat added after this cli-base still runs; a word
  wcat does not know either is its `validation_error`.
- `BUILT_IN_COMMANDS` (`help`, `version`, `shortcuts`, `doctor`, `update`, `upgrade`, `app`) are answered by `wcat` before
  any program is looked up; those not built yet are a `validation_error`.
- `WIRECAT_COMMANDS` (`search`, `context`, `people`, `mcp`, `doctor`, `upgrade` and the rest) come next: when
  `wcat-wirecat` is on PATH, `wcat` starts it with every word, the first one included; run inside `wcat-wirecat`, it
  starts the running program, never an older copy earlier on PATH. Without it such a word is
  `not_found` with reason `tool.not-installed` and `details.tool: "wirecat"`, and `doctor` and `upgrade` stay
  reserved. A `wcat-<word>` program never runs for one of these words. `mail` is not one: it is mail-cli's. A first
  word that names no program, followed by one of these words, is an account group (`wcat work search all invoice`)
  and goes to `wcat-wirecat` with the whole line.

`wcat shortcuts [list|add|remove] [tool…]` gives installed tools their short names. `listShortcuts(search, names?)`
says for each one `made`, `free`, `package` (the tool's package installs the name itself) or `taken` (with its path).
`addShortcuts` makes only a `free` one, in the folder of the program it starts; `removeShortcuts` removes only
a `made` one. A name that is not installed is refused before anything changes. Each takes `{ env, platform }`, so a
caller such as WireCat Desktop can use them, or run `wcat shortcuts --json`.


## Where secrets actually go, per platform

The keyring is real on every desktop and absent on most servers, so the fallback is not an edge
case — it is the normal path in CI and containers. Checked against `@napi-rs/keyring` 2.1.0 on
2026-09-19.

| Platform | Backing store | Needs installing |
|---|---|---|
| macOS | Keychain, via the Security framework | nothing — part of the OS |
| Windows | Credential Manager | nothing — part of the OS |
| Linux desktop (GNOME, KDE) | Secret Service over D-Bus — `gnome-keyring`, `kwallet` | nothing on a normal desktop; the keyring must be **unlocked** |
| Linux headless, container, WSL, CI | usually **nothing** — no session bus, no secrets daemon | falls back to a `0600` file, with one warning on stderr |
| FreeBSD | Secret Service, same as Linux | same |

**No compiler is involved.** The package ships prebuilt binaries for twelve platform triples —
macOS arm64/x64, Windows x64/ia32/arm64, Linux x64 and arm64 in both glibc and musl, armv7,
riscv64, FreeBSD x64 — so there is no Rust toolchain and no node-gyp on any mainstream target.
The Linux binary links only against libc: it speaks D-Bus itself rather than through libsecret,
so *libsecret is not a requirement* — a running Secret Service provider is.

Two consequences worth designing for rather than discovering:

- **`auto` is the right default and `file` must stay available.** `credentialStorage: "file"` skips
  the keyring entirely, which is what a container wants and what a locked keyring makes necessary.
- **A locked Linux keyring can block on a prompt** rather than failing. That is the one case the
  fallback does not rescue, and a CLI that hangs looks broken rather than locked.
