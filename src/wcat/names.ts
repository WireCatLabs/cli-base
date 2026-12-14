/** WireCat's own tools: `wcat --help` names each one that is missing with the command that installs it. */
export const FIRST_PARTY_TOOLS: readonly { name: string; package?: string }[] = [
  { name: "tg", package: "@wirecat/tg-cli" },
  { name: "max", package: "@wirecat/max-cli" },
  { name: "wa", package: "@wirecat/whatsapp-cli" },
  { name: "zm", package: "@wirecat/zoom-cli" },
  { name: "drive", package: "@wirecat/drive-cli" },
  { name: "wirecat", package: "@wirecat/wirecat" },
  { name: "files", package: "@wirecat/files-cli" },
  { name: "mail", package: "@wirecat/mail-cli" },
  // The name is held for a tool of its own.
  { name: "email" },
]

/** `wcat` answers these itself, so a `wcat-<name>` program can never take one over. */
export const BUILT_IN_COMMANDS = ["help", "version", "shortcuts", "doctor", "update", "upgrade", "app"] as const

/** The tool whose commands are `wcat`'s own: `wcat search …` runs `wcat-wirecat search …`. */
export const WIRECAT_TOOL = "wirecat"

/**
 * The first words `wcat-wirecat` answers. They come before any `wcat-<word>` program, so a tool on PATH can never
 * take one over. `mail` is not one: it is mail-cli's. A word wcat adds before this list knows it still reaches
 * `wcat-wirecat` while no `wcat-<word>` is installed; wcat's own tests fail until the word is here.
 */
export const WIRECAT_COMMANDS = [
  "actions",
  "agents",
  "answers",
  "bots",
  "commands",
  "config",
  "context",
  "contracts",
  "deals",
  "digest",
  "doctor",
  "documents",
  "domain-lists",
  "events",
  "facts",
  "groups",
  "guide",
  "invoices",
  "jobs",
  "leads",
  "mcp",
  "meetings",
  "memories",
  "mentions",
  "messages",
  "models",
  "notifications",
  "orders",
  "organizations",
  "owner",
  "payments",
  "people",
  "pipelines",
  "products",
  "projects",
  "recordings",
  "records",
  "relationships",
  "reminders",
  "review",
  "runs",
  "schedule",
  "search",
  "setup",
  "show",
  "skill",
  "stages",
  "stats",
  "store",
  "subscriptions",
  "sync",
  "system-events",
  "tags",
  "tasks",
  "templates",
  "transactions",
  "upgrade",
  "vocabulary",
  "wallets",
] as const

/** Names a third-party CLI must not take: WireCat's tools, the built-in commands, wcat's own words and `wcat`. */
export const RESERVED_NAMES: readonly string[] = [
  ...new Set([
    ...FIRST_PARTY_TOOLS.map((tool) => tool.name),
    ...BUILT_IN_COMMANDS,
    WIRECAT_TOOL,
    ...WIRECAT_COMMANDS,
    "wcat",
  ]),
]

/** A tool name `wcat` runs: lower case, as a command word and a file name on every system. */
export const TOOL_NAME = /^[a-z][a-z0-9-]{0,39}$/

export const PROGRAM_PREFIX = "wcat-"

/** The first argument `wcat-<name> --wcat-describe` answers with its JSON description. */
export const DESCRIBE_FLAG = "--wcat-describe"

/** The most a `--wcat-describe` answer may print before `wcat` stops reading it. */
export const DESCRIBE_MAX_BYTES = 64 * 1024

/** The first argument the `wcat` launcher passes, so the tool runs `wcat` instead of its own program. */
export const DISPATCH_FLAG = "--wcat-dispatch"
