/**
 * `contracts/wirecat.json`, format 2: what a CLI tells WireCat Desktop about itself, built from its command tree so
 * nothing in it is typed by hand except the tagline and the sign-in texts. Desktop reads it out of the npm tarball
 * without running the package, so every array holds plain words only, the same rule as Desktop's `community.rs`, but
 * the one query in `sync.last` (`SYNC_QUERY`).
 */
import * as v from "valibot"
import { type CommandInfo, flatten, type OptionInfo, summaryOf } from "../commands/registry.js"
import { HOST_PATTERN } from "../http/hosts.js"
import { effectsSchema } from "../standards/effects.js"
import { issuesOf, jsonSchemaOf, SNAKE_CASE } from "../standards/registry.js"
import type { WcatTool } from "./describe.js"
import { PROGRAM_PREFIX, TOOL_NAME } from "./names.js"

/** @experimental */
export const MANIFEST_FORMAT = 2
export const MANIFEST_FILE = "contracts/wirecat.json"

/**
 * Hosts every CLI may reach through the shared packages rather than its own code: npm for the update check, Hugging
 * Face for the models search, speech and pictures use, GitHub releases for the ONNX runtime and the speech detector,
 * and the hosts both redirect their files to. `cli-dev manifest` adds them to the hosts a CLI declares.
 */
export const SHARED_HOSTS: readonly string[] = [
  "registry.npmjs.org",
  "huggingface.co",
  "*.huggingface.co",
  "*.hf.co",
  "github.com",
  "*.githubusercontent.com",
]

/**
 * Desktop's `plain_word`: letters, digits and `._:=,/+@-`, at most two leading dashes, `--` alone, `{name}` slots.
 *
 * @experimental
 */
export const PLAIN_WORD = /^(?:--|-{0,2}(?:[A-Za-z0-9]|\{[A-Za-z]+\})(?:[A-Za-z0-9._:=,/+@-]|\{[A-Za-z]+\})*)$/

const plainWord = v.pipe(
  v.string(),
  v.maxLength(100, "a command word is at most 100 characters"),
  v.regex(
    PLAIN_WORD,
    (issue) =>
      `${JSON.stringify(issue.input)} is not a plain word: letters, digits and ._:=,/+@-, at most two leading dashes, -- alone and {name} slots; no spaces, quotes or shell syntax`,
  ),
)
const words = v.pipe(v.array(plainWord), v.minLength(1))

/**
 * The one word that is not plain: `runs list` matches `command:` exactly, so a `<noun> sync` is found only as the
 * quoted phrase, `command:"meetings sync" status:success`. Desktop runs it without a shell and accepts this form in
 * `sync.last` only.
 *
 * @experimental
 */
export const SYNC_QUERY = /^command:"[a-z0-9][a-z0-9-]*(?: [a-z0-9][a-z0-9-]*)+" status:success$/
const lastWords = v.pipe(v.array(v.union([plainWord, v.pipe(v.string(), v.regex(SYNC_QUERY))])), v.minLength(1))
const line = (max: number) => v.pipe(v.string(), v.regex(/^\S(?:[^\n\r]*\S)?$/, "one line of text"), v.maxLength(max))

/**
 * A sign-in Desktop runs in its own window: the words, whether the secret the person types is the command's whole
 * stdin, and for cli-core's application password sign-in the flags that take the site and the user name Desktop asks
 * for. The other flags and names say where Desktop passes what the person typed. Desktop takes them only from
 * WireCat's own tools, so a tool it did not build keeps to the words, `stdin`, `site`, `login`, `owner` and `kind`.
 * Desktop 0.12.13 and older refuse a tool whose method has `owner` or `kind`. Desktop reads `readOnly` and
 * `readOnlyMinVersion` from 0.12.16 on.
 */
const signInMethodSchema = v.strictObject({
  id: v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,31}$/, "a lower-case method id")),
  /** The button or tab: "API token". */
  label: line(40),
  /** `{profile}` first, then the command: `["{profile}", "session", "start", "--json"]`. */
  words,
  stdin: v.optional(v.boolean()),
  site: v.optional(v.literal("--site")),
  login: v.optional(v.literal("--login")),
  /**
   * The flag that takes the user or organization whose data the sign-in reads, as cli-core's `tokenSessionCommand`
   * `owner` (a GitHub owner). Desktop asks for it and passes it: required unless the method is `kind: "device"` (a token
   * method, with `stdin`, which cli-core refuses without one); optional on a device method, whose tool lists the owners
   * to choose from when it needs one.
   */
  owner: v.optional(v.literal("--owner")),
  /** `device`: the tool shows a one-time code and the page to enter it on (cli-core's device flow), so no stdin. */
  kind: v.optional(v.literal("device")),
  /** The flag that takes a new profile's mail address. */
  address: v.optional(v.literal("--address")),
  /** The variable the CLI reads an app password or token from: a flag would show it in the process list. */
  password: v.optional(v.pipe(v.string(), v.regex(/^[A-Z][A-Z0-9_]*$/, "an upper-case variable name"))),
  /** The flag that takes the person's own OAuth client file, which Desktop writes to a private file for the run. */
  clientFile: v.optional(v.literal("--client-file")),
  /** The setting that names the person's own OAuth app, saved before the run: `microsoft_client_id`. */
  clientId: v.optional(v.pipe(v.string(), v.regex(SNAKE_CASE, "a snake_case setting name"))),
  /** The words that make a new profile sign in in the browser with the CLI's own app: `["--method", "oauth"]`. */
  oauth: v.optional(words),
  /** The words Desktop adds when the person turns changes off, so the provider grants reading only. */
  readOnly: v.optional(words),
  /** The first version that takes `readOnly`: Desktop's catalog serves older installs too, and the two must agree. */
  readOnlyMinVersion: v.optional(v.pipe(v.string(), v.regex(/^\d+\.\d+\.\d+$/, "a version: 1.2.3"))),
  /** The flags for a local application: the portal it signs in to and its id. Its key goes on stdin. */
  portal: v.optional(v.literal("--portal")),
  appId: v.optional(v.literal("--client-id")),
})

const httpsUrl = v.pipe(v.string(), v.url(), v.startsWith("https://", "an https link"))
const domain = v.pipe(v.string(), v.regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/, "a lower-case domain name"))

/** What Desktop reads besides the methods. Each is left out when the identity does not set it. */
const signInExtras = {
  /** The page Desktop links from the sign-in: how to make the token or the app. */
  guide: v.optional(httpsUrl),
  /** The methods are the person's first choice, such as the mail provider, rather than other ways in. */
  pick: v.optional(v.literal(true)),
  /** Domains the CLI's setup flow may link to, besides WireCat's. Desktop shows any other link as text. */
  links: v.optional(v.pipe(v.array(domain), v.minLength(1))),
  /** The words that print what to enter when the person makes the service's app: `["app", "--json"]`. */
  appSetup: v.optional(words),
}

const signInSchema = v.strictObject({
  /** What signing in lets the agent do, in a sentence: "Lets your agent read your Acme contacts." */
  gives: line(300),
  /** What the person is asked for: "An Acme API token, from Settings → API." */
  asks: line(300),
  /** Left out when the CLI signs in only at a terminal, so the manifest of every other CLI stays as it was. */
  methods: v.optional(v.pipe(v.array(signInMethodSchema), v.minLength(1))),
  ...signInExtras,
  /**
   * Desktop confirms which account each profile is on with `session status --check`. Needs `session status` to take
   * `--check`. Written to the manifest as `identity` and `identityCheck`.
   */
  checksAccount: v.optional(v.literal(true)),
})

export type SignIn = v.InferOutput<typeof signInSchema>

/** The method keys Desktop refuses from a tool it did not build (wirecat-desktop docs/dev/cli-registry.md, rule 4). */
const OURS_ONLY = [
  "address",
  "password",
  "clientFile",
  "clientId",
  "oauth",
  "readOnly",
  "readOnlyMinVersion",
  "portal",
  "appId",
] as const

const duration = v.pipe(v.string(), v.regex(/^[1-9][0-9]*[mh]$/, "minutes or hours: 15m, 1h"))

const scheduleSchema = v.strictObject({
  /** The interval a new timer starts with; one of `choices`. */
  every: duration,
  /** The intervals Desktop offers. */
  choices: v.pipe(v.array(duration), v.minLength(1)),
  /** The command the timer runs, without the profile: the schedule's environment names it. */
  args: words,
})

export type SyncSchedule = v.InferOutput<typeof scheduleSchema>

const desktopSignInSchema = v.strictObject({
  gives: signInSchema.entries.gives,
  asks: signInSchema.entries.asks,
  methods: signInSchema.entries.methods,
  ...signInExtras,
  identity: v.optional(words),
  identityCheck: v.optional(v.literal("--check")),
  /**
   * Desktop asks `setup show` only from this version on. The manifest ships inside the version it describes, so that
   * version always has the flow.
   */
  setupFrom: v.optional(v.literal("0.0.0")),
})

/** The account lists Desktop has words for (wirecat-desktop `ACCOUNT_REMOVES`, `ACCOUNT_KEEPS`). */
export const ACCOUNT_REMOVES = ["signIn", "serverSession", "deviceKeys", "linkedDevice"] as const
export const ACCOUNT_KEEPS = [
  "appKeys",
  "settings",
  "folders",
  "data",
  "mail",
  "listed",
  "googleAccess",
  "providerAccess",
] as const

const searchFieldSchema = v.strictObject({
  name: v.pipe(v.string(), v.regex(/^[a-z][a-z_]*$/, "a lower-case field name")),
  group: v.picklist(["who", "where", "when", "what", "files"]),
  /** A query the person may pick, shown as typed: `from:"Ana Ruiz"`. */
  example: line(80),
  top: v.boolean(),
  /** The `values` entry that lists this field's values, or a fixed list. */
  values: v.nullable(v.union([v.string(), v.array(line(40))])),
})

const searchSchema = v.strictObject({
  args: words,
  shape: v.picklist(["items", "item.hits"]),
  what: v.picklist(["messages", "meetings", "documents", "notes", "mail"]),
  fields: v.array(searchFieldSchema),
  values: v.record(v.string(), v.strictObject({ args: words, key: v.string() })),
  context: v.optional(v.strictObject({ args: words })),
})

const settingsSchema = v.strictObject({
  show: words,
  set: words,
  unset: v.nullable(words),
  shape: v.picklist(["rows", "flat", "profiles"]),
  perProfile: v.boolean(),
  defaults: v.boolean(),
  jsonValues: v.boolean(),
  keys: v.nullable(v.record(v.string(), line(80))),
  readOnly: v.array(v.string()),
  choices: v.optional(v.record(v.string(), v.array(plainWord))),
})

/** Exactly the keys of a Desktop catalog entry that the tool itself knows; `null` when unused. */
const desktopSchema = v.strictObject({
  tagline: line(55),
  profiles: v.nullable(v.strictObject({ args: words, shape: v.literal("items") })),
  doctor: words,
  runs: v.nullable(v.strictObject({ list: words, show: words })),
  search: v.nullable(searchSchema),
  setup: v.nullable(words),
  signIn: v.nullable(desktopSignInSchema),
  skill: v.nullable(v.strictObject({ status: words, install: words, show: words })),
  /**
   * `port` is a WireCat tool's fixed port, from the identity's `mcpPort`. Desktop gives any other tool a free port of
   * its own and fills `{port}`. Left out, not `null`, without `mcpPort`, so the manifest of every other CLI stays as it
   * was.
   */
  mcpServer: v.nullable(
    v.strictObject({
      port: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1024), v.maxValue(65535))),
      start: words,
      stop: words,
      status: words,
      revoke: words,
      config: v.nullable(words),
    }),
  ),
  tasks: v.null(),
  sync: v.nullable(
    v.strictObject({
      run: words,
      last: v.nullable(lastWords),
      lastShape: v.literal("runs"),
      what: line(40),
      note: v.null(),
      /** Left out, not `null`, without the identity's `syncSchedule`, so the manifest of every other CLI stays as it was. */
      schedule: v.optional(scheduleSchema),
    }),
  ),
  storeInfo: v.nullable(words),
  storeTables: v.null(),
  storeTableSizes: v.null(),
  storeCheck: v.null(),
  storeBackup: v.null(),
  storeBackupEncrypted: v.null(),
  storeResetPreview: v.null(),
  storeReset: v.null(),
  storage: v.strictObject({
    app: v.pipe(v.string(), v.regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "a folder name")),
    env: v.pipe(v.string(), v.regex(/^[A-Z][A-Z0-9_]*$/, "an upper-case environment prefix")),
  }),
  settings: v.nullable(settingsSchema),
  /**
   * Removing one account: `session end` signs it out, cli-core's `account remove` forgets it. `removes` and `keeps`
   * say what the sign-out alone takes and leaves. Left out when the CLI has neither, like `meetings`.
   */
  accountRemove: v.optional(
    v.strictObject({
      signOut: v.nullable(words),
      remove: v.nullable(
        v.strictObject({
          minVersion: v.literal("0.0.0"),
          keepData: words,
          deleteData: words,
          dryRun: plainWord,
          confirm: plainWord,
        }),
      ),
      removes: v.array(v.picklist(ACCOUNT_REMOVES)),
      keeps: v.array(v.picklist(ACCOUNT_KEEPS)),
    }),
  ),
  /**
   * How a client's call or a meeting this tool saved opens: Desktop finds the tool by `provider`. Left out, not `null`,
   * when the tool records none, because Desktop 0.6.8 and older refuse a manifest with a key they do not read.
   */
  meetings: v.optional(
    v.strictObject({
      provider: v.pipe(v.string(), v.regex(TOOL_NAME, "a provider name")),
      show: words,
      transcript: words,
    }),
  ),
  /**
   * The keys below need Desktop's own screens, so Desktop reads them only for a WireCat tool it has built in. Desktop
   * 0.9.3 and older refuse a whole answer with any of them, so a CLI declares them only for a Desktop that reads them.
   * Left out without their identity field.
   */
  bot: v.optional(
    v.strictObject({
      set: words,
      list: words,
      check: words,
      remove: words,
      token: v.picklist(["telegram", "opaque"]),
      create: httpsUrl,
      docs: httpsUrl,
      fields: v.array(v.strictObject({ key: v.pipe(v.string(), v.regex(/^[a-z_]+$/)), words })),
    }),
  ),
  background: v.optional(
    v.strictObject({ status: words, install: words, start: words, stop: words, uninstall: words }),
  ),
  mailInbox: v.optional(
    v.strictObject({
      minVersion: v.literal("0.0.0"),
      list: words,
      run: words,
      yes: v.literal("--yes"),
      schedule: scheduleSchema,
    }),
  ),
})

/** @experimental */
export type ManifestDesktop = v.InferOutput<typeof desktopSchema>

const hostSchema = v.pipe(
  v.string(),
  v.maxLength(253),
  v.regex(
    HOST_PATTERN,
    (issue) =>
      `${JSON.stringify(issue.input)} is not a host: a lower-case hostname with no scheme, port or path, or one leading *. before two labels or more`,
  ),
)

const networkSchema = v.strictObject({
  /** Every host the CLI contacts; `[]` says it contacts none. */
  hosts: v.array(hostSchema),
  /** Hosts the person chooses, in words: "the mail server you sign in to". */
  user_hosts: v.optional(line(120)),
})

const entityName = v.pipe(v.string(), v.regex(SNAKE_CASE, "a snake_case entity name"))

export const manifestSchema = v.strictObject({
  wcat_manifest: v.literal(MANIFEST_FORMAT),
  name: v.pipe(v.string(), v.regex(TOOL_NAME, "lower-case letters, digits and -")),
  description: line(200),
  docs_url: v.optional(v.pipe(v.string(), v.url(), v.startsWith("https://", "an https link"))),
  package: v.pipe(v.string(), v.regex(/^@[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/, "a scoped npm package name")),
  bin: v.pipe(v.string(), v.regex(TOOL_NAME, "lower-case letters, digits and -")),
  commands: v.array(
    v.strictObject({
      path: words,
      /** The command's one-line help; left out when it has none. */
      summary: v.optional(line(300)),
      effects: effectsSchema,
      /** The permission key cli-core checks this command against; left out for housekeeping or when not given. */
      permission: v.optional(v.pipe(v.string(), v.nonEmpty())),
      /** What it answers with: its output entity, else its query's. */
      entity: v.optional(entityName),
    }),
  ),
  /** The keys cli-base knows of each entity, from the queries over it; an entity with no query is not listed. */
  entities: v.optional(v.record(entityName, v.strictObject({ fields: v.pipe(v.array(entityName), v.minLength(1)) }))),
  /** Left out when the identity declares no `hosts`: the CLI did not say, which Desktop flags. */
  network: v.optional(networkSchema),
  desktop: desktopSchema,
})

export type Manifest = v.InferOutput<typeof manifestSchema>

/** @experimental */
export const manifestJsonSchema = () => jsonSchemaOf(manifestSchema)

/**
 * What a CLI declares for its manifest: its `wcatStart` argument plus cli-core's `AppIdentity` folders, the tagline
 * and the sign-in texts. `{ ...IDENTITY, docs, tagline, signIn }` builds it from cli-core's identity.
 */
export interface ManifestIdentity extends WcatTool {
  /** The data folder name: cli-core's `AppIdentity.appName`. */
  appName: string
  /** The environment prefix: cli-core's `AppIdentity.envPrefix`. */
  envPrefix: string
  /** At most 55 characters: Desktop's Tools page line. */
  tagline?: string
  signIn?: SignIn
  /** What `sync` copies, at most 40 characters: "contacts and deals". Required when the CLI has a sync command. */
  syncs?: string
  /**
   * cli-core's provider name on the meetings or calls this CLI saves (`MeetingSource.provider`): "beeline". Needs
   * `meetings show` and `meetings transcript`; Desktop opens a client's call with them.
   */
  meetingsProvider?: string
  /**
   * The sync Desktop runs, when the CLI has no root `sync` and several `<noun> sync` commands: the command and its
   * flags, without the profile: `["messages", "sync", "--all", "--timeout", "120m"]`. Without it such a CLI states no
   * sync. Needs `syncs`.
   */
  syncCommand?: readonly string[]
  /**
   * Desktop's timer for the sync, run through cli-core's `schedule command`: the interval a new timer starts with, the
   * intervals it offers, and the command when it differs from the sync's own (`args`, without the profile).
   */
  syncSchedule?: { every: string; choices: readonly string[]; args?: readonly string[] }
  /** What a sign-out alone removes and keeps, when it is more than the sign-in: tg's `serverSession`, `appKeys`. */
  accountRemoves?: readonly (typeof ACCOUNT_REMOVES)[number][]
  accountKeeps?: readonly (typeof ACCOUNT_KEEPS)[number][]
  /**
   * The search Desktop runs: the command and its flags without the profile (`["search", "messages", "--offline"]`),
   * what it finds, the answer's shape and the fields the person can filter by. Desktop adds the paging and the query.
   */
  search?: {
    command: readonly string[]
    shape: "items" | "item.hits"
    what: "messages" | "meetings" | "documents" | "notes" | "mail"
    fields: readonly v.InferOutput<typeof searchFieldSchema>[]
    values?: Record<string, { args: readonly string[]; key: string }>
    context?: { args: readonly string[] }
  }
  /**
   * Desktop's settings page over `config show`, `set` and `unset`: how `config show` answers, and which keys it
   * shows read-only or with choices.
   */
  settings?: {
    shape: "rows" | "flat" | "profiles"
    defaults: boolean
    jsonValues: boolean
    keys?: Record<string, string>
    readOnly?: readonly string[]
    choices?: Record<string, readonly string[]>
  }
  /** Desktop shows the store's size and state with `store info`. */
  storeInfo?: true
  /** A bot of the service's own Bot API beside the account, over `bot auth set`, `bot list` and `bot auth remove`. */
  bot?: {
    token: "telegram" | "opaque"
    /** Where the person makes the bot. */
    create: string
    docs: string
    /** Settings the bot needs first, each set with `config set --bot <key>`. */
    fields?: readonly string[]
  }
  /** A background server Desktop installs and runs, over `server status`, `install`, `start`, `stop`, `uninstall`. */
  background?: true
  /** Desktop's inbox page over `inbox`, which takes `--offline` and `--yes`, with its timer. */
  mailInbox?: { every: string; choices: readonly string[] }
  /**
   * The fixed port of the CLI's MCP server in WireCat Desktop: 8765. Only WireCat's own tools set it, each a port no
   * other tool has; Desktop gives every other tool one of its own. Needs `mcp server start`, `stop`, `status` and
   * `mcp revoke`.
   */
  mcpPort?: number
  /**
   * Every host the CLI contacts, as `hostFetch` checks them: `["api.acme.example", "*.cdn.acme.example"]`; `[]` for
   * none. Written to the manifest as `network.hosts`.
   */
  hosts?: readonly string[]
  /** Hosts the person chooses, at most 120 characters: "the mail server you sign in to". Needs `hosts`. */
  userHosts?: string
  /** The permission key of a command path, such as cli-core's `CommandPermissions.keyOf`; `null` for none. */
  permissionOf?: (path: readonly string[]) => string | null
}

export interface ManifestPackage {
  name?: unknown
  bin?: unknown
}

export interface ManifestInput {
  identity: ManifestIdentity
  /** `describeProgram(createProgram())`. */
  commands: readonly CommandInfo[]
  /** The CLI's `package.json`. */
  pkg: ManifestPackage
  /** Whether the package ships a `skills/` folder. */
  skills: boolean
}

/** @experimental */
export class ManifestError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`${MANIFEST_FILE} cannot be built: ${problems.join("; ")}`)
    this.name = "ManifestError"
  }
}

const UNDECLARED = { remote: "write", local: "write" } as const

const binOf = (pkg: ManifestPackage, command: string): string => {
  if (typeof pkg.bin === "string" && typeof pkg.name === "string") return pkg.name.replace(/^@[^/]+\//, "")
  const names = typeof pkg.bin === "object" && pkg.bin !== null ? Object.keys(pkg.bin) : []
  const found = [`${PROGRAM_PREFIX}${command}`, command].find((name) => names.includes(name))
  if (!found)
    throw new ManifestError([`package.json "bin" installs neither ${PROGRAM_PREFIX}${command} nor ${command}`])
  return found
}

export const buildManifest = ({ identity, commands, pkg, skills }: ManifestInput): Manifest => {
  const all = flatten(commands)
  const at = new Map(all.map((command) => [command.path.join(" "), command]))
  const has = (...paths: string[]) => paths.every((path) => at.has(path))
  const optionOf = (path: string, flag: string): OptionInfo | undefined =>
    at.get(path)?.options.find((option) => option.flags.split(/[ ,|]+/).includes(flag))
  const takes = (path: string, flag: string) => optionOf(path, flag) !== undefined
  const allProfiles = (path: string) => (takes(path, "--profiles") ? ["--profiles", "all"] : [])

  const profileList = ["account list", "session list"].find((path) => at.has(path))
  const profiles = profileList ? { args: [...profileList.split(" "), "--no-record", "--json"], shape: "items" } : null
  const profile = profiles ? ["{profile}"] : []

  if (!has("doctor")) throw new ManifestError(["no doctor command: Desktop checks every tool with it"])
  if (!identity.tagline)
    throw new ManifestError(["no tagline: add `tagline`, at most 55 characters, to the identity the manifest reads"])

  // Arguments may follow a command (`session start qr`), so the longest leading run of words that is one names it.
  const commandAt = (words: readonly string[]) => {
    for (let end = words.length; end > 0; end -= 1) {
      const command = at.get(words.slice(0, end).join(" "))
      if (command !== undefined && (command.commands.length === 0 || command.runnable === true)) return command
    }
    return undefined
  }
  const scheduleOf = (schedule: NonNullable<ManifestIdentity["syncSchedule"]>, run: readonly string[]) => {
    const lacks = ["schedule command", "schedule list", "schedule remove", "schedule run"].filter(
      (path) => !at.has(path),
    )
    if (lacks.length > 0)
      throw new ManifestError([
        `syncSchedule needs ${lacks.map((path) => `\`${path}\``).join(", ")}: Desktop runs them`,
      ])
    if (!schedule.choices.includes(schedule.every))
      throw new ManifestError([`syncSchedule: every ${schedule.every} is not one of its choices`])
    const args = [...(schedule.args ?? run)]
    if (commandAt(args) === undefined)
      throw new ManifestError([`syncSchedule: \`${args.join(" ")}\` names no command of this CLI`])
    return { every: schedule.every, choices: [...schedule.choices], args }
  }

  // Desktop's `setup` sets up an account (its Sign in step, a new profile), so a CLI with no accounts states none: wcat's
  // `setup` downloads models and must not show as a sign-in.
  const setupPath = profiles ? ["setup", "session start"].find((path) => at.has(path)) : undefined
  const serves = has("mcp server start", "mcp server stop", "mcp server status", "mcp revoke")
  if (identity.mcpPort !== undefined && !serves)
    throw new ManifestError([
      "mcpPort needs `mcp server start`, `stop`, `status` and `mcp revoke`: Desktop runs the server with them",
    ])
  const mcpServer = serves
    ? {
        ...(identity.mcpPort !== undefined ? { port: identity.mcpPort } : {}),
        start: [
          "mcp",
          "server",
          "start",
          "--port",
          "{port}",
          ...(takes("mcp server start", "--public-url") ? ["--public-url", "{url}"] : []),
          ...allProfiles("mcp server start"),
          "--json",
        ],
        stop: ["mcp", "server", "stop", ...allProfiles("mcp server stop"), "--json"],
        status: ["mcp", "server", "status", ...allProfiles("mcp server status"), "--no-record", "--json"],
        revoke: ["mcp", "revoke", ...allProfiles("mcp revoke"), "--json"],
        config: has("mcp config") ? ["mcp", "config", ...allProfiles("mcp config"), "--no-record", "--json"] : null,
      }
    : null

  const nounSyncs = all.filter((command) => command.path.length === 2 && command.path[1] === "sync")
  const named = identity.syncCommand ? commandAt(identity.syncCommand) : undefined
  if (identity.syncCommand && named === undefined)
    throw new ManifestError([`syncCommand: \`${identity.syncCommand.join(" ")}\` names no command of this CLI`])
  const syncPath = named?.path ?? at.get("sync")?.path ?? (nounSyncs.length === 1 ? nounSyncs[0]?.path : undefined)
  const syncWords = identity.syncCommand ?? syncPath ?? []
  // Desktop counts a run as the last sync only when it took every chat (`--all`); agents' one-chat runs come between.
  const wholeOnly = syncWords.includes("--all")
  if (syncPath && !identity.syncs)
    throw new ManifestError([
      `no syncs: \`${syncPath.join(" ")}\` exists, so add \`syncs\`, what it copies in at most 40 characters`,
    ])
  const query =
    syncPath?.length === 1 ? ["command:sync", "status:success"] : [`command:"${syncPath?.join(" ")}" status:success`]
  const last =
    syncPath && has("runs list")
      ? ["runs", "list", ...query, "--limit", wholeOnly ? "200" : "50", "--no-record", "--json"]
      : null
  const sync = syncPath
    ? {
        run: [...profile, ...syncWords, "--record", "--json"],
        last,
        lastShape: "runs",
        what: identity.syncs,
        note: null,
        ...(identity.syncSchedule ? { schedule: scheduleOf(identity.syncSchedule, syncWords) } : {}),
      }
    : null
  if (identity.syncSchedule && !sync) throw new ManifestError(["syncSchedule needs a sync command"])

  if (identity.meetingsProvider && !has("meetings show", "meetings transcript"))
    throw new ManifestError([
      "meetingsProvider needs `meetings show` and `meetings transcript`: Desktop opens a call with them",
    ])
  const meetings = identity.meetingsProvider
    ? {
        meetings: {
          provider: identity.meetingsProvider,
          show: [...profile, "meetings", "show", "{id}", "--no-record", "--json"],
          transcript: [...profile, "meetings", "transcript", "{id}", "--no-record", "--json"],
        },
      }
    : {}

  const signOut = profiles && has("session end") ? [...profile, "session", "end", "--record", "--json"] : null
  // `--yes` is a global flag of cli-core's programs, read with optsWithGlobals, so `account remove` does not list it.
  const remove =
    profiles && ["--keep-data", "--delete-data", "--dry-run"].every((flag) => takes("account remove", flag))
      ? {
          // The manifest ships inside the version it describes, so that version always has the command.
          minVersion: "0.0.0",
          keepData: [...profile, "account", "remove", "--keep-data", "--record", "--json"],
          deleteData: [...profile, "account", "remove", "--delete-data", "--record", "--json"],
          dryRun: "--dry-run",
          confirm: "--yes",
        }
      : null
  const accountRemove =
    signOut || remove
      ? {
          accountRemove: {
            signOut,
            remove,
            removes: signOut ? [...(identity.accountRemoves ?? ["signIn"])] : [],
            keeps: signOut ? [...(identity.accountKeeps ?? ["settings", "data", "listed"])] : [],
          },
        }
      : {}

  const methods = identity.signIn?.methods
  for (const method of methods ?? []) {
    const [first, ...rest] = method.words
    if (first !== "{profile}" || !profiles)
      throw new ManifestError([
        `signIn method ${method.id}: Desktop signs in a profile, so its words start with {profile}`,
      ])
    // Arguments may follow the command (`session start qr`), so any leading run of words that is a command will do.
    const runsAt = (end: number) => {
      const command = at.get(rest.slice(0, end + 1).join(" "))
      return command !== undefined && (command.commands.length === 0 || command.runnable === true)
    }
    const end = rest.findLastIndex((_, index) => runsAt(index))
    if (end < 0)
      throw new ManifestError([`signIn method ${method.id}: \`${rest.join(" ")}\` names no command of this CLI`])
    if (method.site || method.login) {
      if (!method.site || !method.login || method.stdin !== true)
        throw new ManifestError([`signIn method ${method.id}: site and login go together, with the password on stdin`])
      const path = rest.slice(0, end + 1).join(" ")
      const lacks = [method.site, method.login].filter((flag) => !takes(path, flag))
      if (lacks.length > 0)
        throw new ManifestError([`signIn method ${method.id}: \`${path}\` takes no ${lacks.join(" or ")}`])
    }
    if (method.kind === "device" && (method.stdin || method.site || method.login))
      throw new ManifestError([
        `signIn method ${method.id}: a device sign-in shows a code to enter on the provider's page; it reads no stdin`,
      ])
    if (method.owner && method.kind !== "device" && method.stdin !== true)
      throw new ManifestError([
        `signIn method ${method.id}: Desktop asks the owner with a token on stdin or for a device sign-in, not otherwise`,
      ])
    const passed = OURS_ONLY.filter((key) => method[key] !== undefined)
    if (passed.length > 0 && !(typeof pkg.name === "string" && pkg.name.startsWith("@wirecat/")))
      throw new ManifestError([
        `signIn method ${method.id}: Desktop takes ${passed.join(", ")} only from WireCat's own @wirecat packages`,
      ])
    const path = rest.slice(0, end + 1).join(" ")
    if (method.readOnlyMinVersion && !method.readOnly)
      throw new ManifestError([`signIn method ${method.id}: readOnlyMinVersion goes with readOnly`])
    const readOnlyFlag = method.readOnly?.[0]
    if (readOnlyFlag !== undefined && !readOnlyFlag.startsWith("--"))
      throw new ManifestError([`signIn method ${method.id}: readOnly starts with the flag the command takes`])
    const flags = [method.address, method.clientFile, method.portal, method.appId, method.owner, readOnlyFlag].filter(
      (flag) => flag !== undefined,
    )
    const missing = flags.filter((flag) => !takes(path, flag))
    if (missing.length > 0)
      throw new ManifestError([`signIn method ${method.id}: \`${path}\` takes no ${missing.join(" or ")}`])
    if ([...rest, ...(method.readOnly ?? [])].some((word) => word.includes("{")))
      throw new ManifestError([`signIn method ${method.id}: {profile} is the only slot Desktop fills in a sign-in`])
  }

  const needs = (field: string, paths: string[], why: string) => {
    const lacks = paths.filter((path) => !at.has(path))
    if (lacks.length > 0)
      throw new ManifestError([`${field} needs ${lacks.map((path) => `\`${path}\``).join(", ")}: ${why}`])
  }
  const signInExtrasOf = (signIn: SignIn) => {
    const { guide, pick, links, appSetup, checksAccount } = signIn
    if (appSetup && commandAt(appSetup) === undefined)
      throw new ManifestError([`signIn.appSetup: \`${appSetup.join(" ")}\` names no command of this CLI`])
    if (checksAccount && !takes("session status", "--check"))
      throw new ManifestError(["signIn.checksAccount needs `session status` to take --check: Desktop runs it"])
    return {
      ...(guide ? { guide } : {}),
      ...(pick ? { pick } : {}),
      ...(links ? { links: [...links] } : {}),
      ...(appSetup ? { appSetup: [...appSetup] } : {}),
      ...(checksAccount
        ? { identity: [...profile, "session", "status", "--no-record", "--json"], identityCheck: "--check" }
        : {}),
    }
  }

  const declared = identity.search
  if (declared && commandAt(declared.command) === undefined)
    throw new ManifestError([`search: \`${declared.command.join(" ")}\` names no command of this CLI`])
  const search = declared
    ? {
        args: [
          ...profile,
          ...declared.command,
          "--limit",
          "{limit}",
          "--page",
          "{page}",
          "--no-record",
          "--json",
        ].concat(["--", "{query}"]),
        shape: declared.shape,
        what: declared.what,
        fields: declared.fields.map((field) => ({ ...field })),
        values: Object.fromEntries(
          Object.entries(declared.values ?? {}).map(([key, value]) => [key, { args: [...value.args], key: value.key }]),
        ),
        ...(declared.context ? { context: { args: [...declared.context.args] } } : {}),
      }
    : null

  if (identity.settings) needs("settings", ["config show", "config set"], "Desktop's settings page runs them")
  const settings = identity.settings
    ? {
        // `profiles` is one answer for every profile, so it is asked without one.
        show: [...(identity.settings.shape === "profiles" ? [] : profile), "config", "show", "--no-record", "--json"],
        set: [...profile, "config", "set", "--json"],
        unset: has("config unset") ? [...profile, "config", "unset", "--json"] : null,
        shape: identity.settings.shape,
        perProfile: profiles !== null,
        defaults: identity.settings.defaults,
        jsonValues: identity.settings.jsonValues,
        keys: identity.settings.keys ? { ...identity.settings.keys } : null,
        readOnly: [...(identity.settings.readOnly ?? [])],
        ...(identity.settings.choices
          ? {
              choices: Object.fromEntries(
                Object.entries(identity.settings.choices).map(([key, list]) => [key, [...list]]),
              ),
            }
          : {}),
      }
    : null

  if (identity.storeInfo) needs("storeInfo", ["store info"], "Desktop runs it")
  const storeInfo = identity.storeInfo ? ["store", "info", "--no-record", "--json"] : null

  if (identity.bot) {
    needs("bot", ["bot auth set", "bot auth remove", "bot list"], "Desktop runs them")
    if (!takes("bot list", "--check")) throw new ManifestError(["bot needs `bot list` to take --check"])
    if ((identity.bot.fields ?? []).length > 0 && !takes("config set", "--bot"))
      throw new ManifestError(["bot.fields needs `config set` to take --bot"])
  }
  if (identity.background)
    needs(
      "background",
      ["server status", "server install", "server start", "server stop", "server uninstall"],
      "Desktop runs them",
    )
  if (identity.mailInbox) {
    needs("mailInbox", ["inbox"], "Desktop's inbox page runs it")
    const lacks = ["--offline", "--yes"].filter((flag) => !takes("inbox", flag))
    if (lacks.length > 0) throw new ManifestError([`mailInbox needs \`inbox\` to take ${lacks.join(" and ")}`])
  }
  const desktopOnly = {
    ...(identity.bot
      ? {
          bot: {
            set: [...profile, "bot", "auth", "set", "--record", "--json"],
            list: ["bot", "list", "--no-record", "--json"],
            check: ["bot", "list", "--check", "--no-record", "--json"],
            remove: [...profile, "bot", "auth", "remove", "--record", "--json"],
            token: identity.bot.token,
            create: identity.bot.create,
            docs: identity.bot.docs,
            fields: (identity.bot.fields ?? []).map((key) => ({
              key,
              words: [...profile, "config", "set", "--bot", key, "{value}", "--json"],
            })),
          },
        }
      : {}),
    ...(identity.background
      ? {
          background: Object.fromEntries(
            ["status", "install", "start", "stop", "uninstall"].map((verb) => [
              verb,
              [...profile, "server", verb, ...(verb === "status" ? ["--no-record"] : []), "--json"],
            ]),
          ),
        }
      : {}),
    ...(identity.mailInbox
      ? {
          mailInbox: {
            minVersion: "0.0.0",
            list: [...profile, "inbox", "--offline", "--no-record", "--json"],
            run: [...profile, "inbox", "--json"],
            yes: "--yes",
            schedule: scheduleOf({ ...identity.mailInbox, args: ["inbox", "--yes"] }, ["inbox"]),
          },
        }
      : {}),
  }

  const twice = identity.hosts?.filter((host, index) => identity.hosts?.indexOf(host) !== index) ?? []
  if (twice.length > 0) throw new ManifestError(twice.map((host) => `hosts: ${host} is listed twice`))
  if (identity.userHosts && !identity.hosts)
    throw new ManifestError(["userHosts needs hosts: list the fixed hosts the CLI contacts, [] when there are none"])
  const runs = all.filter((command) => command.commands.length === 0 || command.runnable)
  const fields = new Map<string, Set<string>>()
  for (const { query } of all)
    if (query) {
      const known = fields.get(query.entity) ?? new Set<string>()
      for (const field of query.fields) if (field.relation === undefined) known.add(field.name)
      if (known.size > 0) fields.set(query.entity, known)
    }

  const manifest = {
    wcat_manifest: MANIFEST_FORMAT,
    name: identity.command,
    description: identity.description,
    ...(identity.docs ? { docs_url: identity.docs } : {}),
    package: pkg.name,
    bin: binOf(pkg, identity.command),
    commands: runs.map((command) => {
      const permission = identity.permissionOf?.(command.path)
      const summary = summaryOf(command)
      const entity = command.output?.entity ?? command.query?.entity
      return {
        path: [...command.path],
        ...(summary ? { summary } : {}),
        effects: command.effects ?? UNDECLARED,
        ...(permission ? { permission } : {}),
        ...(entity ? { entity } : {}),
      }
    }),
    ...(fields.size > 0
      ? { entities: Object.fromEntries([...fields].map(([name, known]) => [name, { fields: [...known] }])) }
      : {}),
    ...(identity.hosts
      ? {
          network: {
            hosts: [...new Set([...identity.hosts, ...SHARED_HOSTS])],
            ...(identity.userHosts ? { user_hosts: identity.userHosts } : {}),
          },
        }
      : {}),
    desktop: {
      tagline: identity.tagline,
      profiles,
      doctor: [...profile, "doctor", "--record", "--json"],
      runs: has("runs list", "runs show")
        ? {
            list: ["runs", "list", "{query}", "--limit", "{limit}", "--page", "{page}", "--no-record", "--json"],
            show: ["runs", "show", "{run}", "--no-record", "--json"],
          }
        : null,
      search,
      setup: setupPath ? [...profile, ...setupPath.split(" ")] : null,
      signIn: identity.signIn
        ? {
            gives: identity.signIn.gives,
            asks: identity.signIn.asks,
            ...(methods ? { methods } : {}),
            ...signInExtrasOf(identity.signIn),
            ...(has("setup show", "setup apply", "setup run") ? { setupFrom: "0.0.0" } : {}),
          }
        : null,
      skill:
        skills && has("skill status", "skill install", "skill show")
          ? {
              status: ["skill", "status", "--no-record", "--json"],
              install: ["skill", "install", "--for", "{target}", "--json"],
              show: ["skill", "show", "--no-record", "--json"],
            }
          : null,
      mcpServer,
      tasks: null,
      sync,
      storeInfo,
      storeTables: null,
      storeTableSizes: null,
      storeCheck: null,
      storeBackup: null,
      storeBackupEncrypted: null,
      storeResetPreview: null,
      storeReset: null,
      storage: { app: identity.appName, env: identity.envPrefix },
      settings,
      ...accountRemove,
      ...meetings,
      ...desktopOnly,
    },
  }
  const parsed = v.safeParse(manifestSchema, manifest)
  if (!parsed.success) throw new ManifestError(issuesOf(parsed.issues))
  return parsed.output
}

/** The bytes `cli-dev manifest` writes, so `--check` is a byte compare and the shipped hash is stable. */
export const manifestText = (manifest: Manifest): string => `${JSON.stringify(manifest, null, 2)}\n`
