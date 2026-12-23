import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Command } from "commander"
import * as v from "valibot"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { commandsDocument } from "../commands/document.js"
import { annotate, type CommandMeta } from "../commands/index.js"
import type { QueryRegistry } from "../query/fields.js"
import { LINT_RULES } from "../standards/lint.js"
import { logAttributesJsonSchema } from "../standards/log.js"
import { COMPACT_FLAG } from "../standards/output.js"
import { jsonSchemaOf } from "../standards/registry.js"
import { VOCABULARY } from "../standards/vocabulary.js"
import { baseSchemas, exampleWords, judge, type LintContext, lintCommands, lintRuleIds, misfiled } from "./lint.js"
import { type DevIo, main, probeRunLog } from "./main.js"

const READS = { remote: "read", local: "none" } as const
const ran = <T extends Command>(command: T, meta: CommandMeta = {}): T => annotate(command, { effects: READS, ...meta })

const clean = (): Command => {
  const root = new Command("tool")
    .description("a tool")
    .option("--json", "print JSON")
    .option("--record", "keep this run")
    .option("--no-record", "do not keep it")
  const runs = root.command("runs").description("recorded runs")
  ran(runs.command("list").description("recorded runs, newest first").argument("[query...]", "field:value terms"), {
    examples: ["tool runs list"],
    query: { entity: "run", backend: "native", fields: [] },
  })
  ran(runs.command("show").description("one run").argument("<run>", "run id"), {
    examples: ["tool runs show 20261025T141828Z-tg-202e1f"],
  })
  const chats = root.command("chats").description("chats in the messenger")
  ran(
    chats
      .command("list")
      .description("list chats")
      .argument("[query...]", "field:value terms")
      .option("--limit <n>", "how many chats"),
    {
      examples: ["tool chats list", "tool work chats list --limit=5 --json"],
      query: { entity: "chat", backend: "native", fields: [] },
    },
  )
  ran(chats.command("show").description("show one chat").argument("<chat>", "chat id or name"), {
    examples: ["tool work chats show 'Kai Sample'"],
  })
  const bot = root.command("bot").description("the bot account")
  ran(bot.command("getMe").description(""), { origin: "generated" })
  return root
}

const vocabulary = {
  ...VOCABULARY,
  flags: [
    ...VOCABULARY.flags,
    { name: "--json", type: "switch" as const, role: "output" as const, meaning: "print JSON" },
  ],
}

const lintOf = (root: Command, context: LintContext = {}) =>
  lintCommands(commandsDocument(root, { cli: "tool", version: "1.0.0", contract: 0 }), vocabulary, LINT_RULES, context)

const messageQuery: QueryRegistry = {
  entity: "message",
  backend: "sql",
  fields: [
    { name: "date", type: "time", operators: ["term", "range"], example: "date>=7d" },
    { name: "kind", type: "enum", operators: ["term"], values: ["group", "dialog"], example: "kind:group" },
  ],
  defaults: ["-kind:dialog"],
}

const SHARED_RULES = readdirSync(join(import.meta.dirname, "../../config/lint")).map((file) =>
  file.replace(".grit", ""),
)
const KEPT = { owner: "@octocat", review_after: "2099-01-01" }

const chatsOf = (root: Command): Command => root.commands.find((one) => one.name() === "chats") ?? root

const failing: Record<string, (root: Command) => void> = {
  "missing-run-log": (root) => {
    const runs = root.commands.find((one) => one.name() === "runs")?.commands as Command[]
    runs.splice(
      runs.findIndex((one) => one.name() === "show"),
      1,
    )
  },
  "missing-account-remove": (root) =>
    ran(root.command("session").description("sign in").command("start").description("sign in"), {
      examples: ["tool work session start"],
      origin: "cli-core",
    }),
  "reserved-shared-command": (root) =>
    ran(root.command("doctor").description("check this machine"), { examples: ["tool doctor"] }),
  "unknown-verb": (root) =>
    ran(chatsOf(root).command("grab").description("grab a chat"), { examples: ["tool chats grab"] }),
  "unknown-resource": (root) =>
    ran(
      root
        .command("unregistered-things")
        .description("an unregistered resource")
        .command("list")
        .description("list it"),
      {
        examples: ["tool unregistered-things list"],
        query: { entity: "chat", backend: "native", fields: [] },
      },
    ),
  "flag-two-meanings": (root) =>
    ran(chatsOf(root).command("export").description("export").option("--limit <time>", "until"), {
      examples: ["tool chats export --limit 2h"],
    }),
  "missing-command-effects": (root) =>
    annotate(chatsOf(root).command("move").description("move a chat to a folder"), {
      examples: ["tool chats move"],
    }),
  "missing-command-help": (root) => ran(chatsOf(root).command("delete"), { examples: ["tool chats delete"] }),
  "command-help-too-long": (root) =>
    ran(root.command("inbox").description("x".repeat(81)), { examples: ["tool inbox"] }),
  "command-example-count": (root) => ran(root.command("review").description("go through what needs you")),
  "faulty-help-example-parameters": (root) =>
    ran(root.command("watch").description("follow new events"), { examples: ["tool watch --follow"] }),
  "missing-argument-help": (root) =>
    ran(chatsOf(root).command("leave").description("leave a chat").argument("<chat>"), {
      examples: ["tool chats leave 42"],
    }),
  "key-casing": (root) =>
    ran(chatsOf(root).command("sync").description("sync chats"), {
      examples: ["tool chats sync"],
      ...({ operationId: "chats.sync" } as object),
    }),
  "missing-option-help": (root) =>
    ran(chatsOf(root).command("clear").description("empty a chat").option("--dry-run"), {
      examples: ["tool chats clear --dry-run"],
    }),
  "filter-flag": (root) =>
    ran(
      root
        .command("messages")
        .description("messages")
        .command("list")
        .description("list messages")
        .argument("[query...]", "field:value terms")
        .option("--since-time <time>", "since when"),
      { examples: ["tool messages list --since-time 2h"], output: { entity: "message" }, query: messageQuery },
    ),
  "flag-synonym": (root) =>
    ran(chatsOf(root).command("search").description("search chats").option("--take <n>", "how many"), {
      examples: ["tool chats search --take 5"],
    }),
  "option-role": (root) =>
    ran(chatsOf(root).command("pin").description("pin a chat").option("--unread", "only unread"), {
      examples: ["tool chats pin --unread"],
    }),
  "list-without-query": (root) =>
    ran(root.command("contacts").description("contacts").command("list").description("list contacts"), {
      examples: ["tool contacts list"],
      output: { entity: "contact" },
    }),
  "query-example": (root) =>
    ran(
      chatsOf(root).command("events").description("what happened in chats").argument("[query...]", "field:value terms"),
      {
        examples: ["tool chats events kind:group"],
        output: { entity: "message" },
        query: { ...messageQuery, defaults: ["kind:channel"] },
      },
    ),
  "help-command-size": (root) =>
    ran(
      chatsOf(root)
        .command("archive")
        .summary("move a chat out of the list")
        .description(`move a chat out of the list\n${"what happens to its messages, and why. ".repeat(120)}`),
      { examples: ["tool chats archive"] },
    ),
}

describe("lint rules", () => {
  it("requires a list query even when its answer entity has not been declared", () => {
    const root = clean()
    const list = ran(
      root.command("recipients").description("recipients").command("list").description("list recipients"),
      {
        examples: ["tool recipients list"],
      },
    )
    expect(lintOf(root).filter((finding) => finding.rule === "list-without-query")).toEqual([
      { rule: "list-without-query", target: "recipients list", message: "list declares no query" },
    ])
    list.argument("[query...]", "field:value terms")
    annotate(list, { query: { entity: "recipient", backend: "native", fields: [] } })
    expect(lintOf(root).filter((finding) => finding.rule === "list-without-query")).toEqual([])
  })

  it("lets session list name every profile without a query, and still flags a deeper session list", () => {
    const root = clean()
    const session = root.command("session").description("sign-in")
    ran(session.command("list").description("list profiles"), {
      examples: ["tool session list"],
      output: { entity: "profile" },
    })
    ran(chatsOf(root).command("session").description("chat sessions").command("list").description("list sessions"), {
      examples: ["tool chats session list"],
      output: { entity: "session" },
    })
    expect(lintOf(root).filter((finding) => finding.rule === "list-without-query")).toEqual([
      { rule: "list-without-query", target: "chats session list", message: "list declares no query" },
    ])
  })

  it("has a check for every rule in the registry, and a failing fixture for each", () => {
    expect(lintRuleIds().sort()).toEqual(LINT_RULES.map((rule) => rule.id).sort())
    expect(Object.keys(failing).sort()).toEqual(
      lintRuleIds()
        .filter(
          (id) =>
            ![
              "log-attribute-key",
              "nullable-list",
              "identifier-name",
              "raw-network",
              "undeclared-host",
              "result-shape",
              "skill-description-size",
              "skill-size",
              "skill-reference-size",
              "skill-wcat-line",
              "skill-description-wcat",
              "help-first-screen-size",
              "unregistered-reason",
            ].includes(id),
        )
        .sort(),
    )
  })

  it("names a reason a CliError is raised with that nobody registered", () => {
    const text = [
      'throw new CliError("provider_error", "refused :(", { status, reason: "tool.refused" })',
      'throw new CliError("not_found", "no such chat :)", {',
      '  reason: "chat.gone",',
      "})",
      'throw new CliError("timeout", "slow", { reason: "command.timed-out" })',
      'issues.push({ code: "timeout", reason: "page.skipped" })',
      'log({ error: new CliError("timeout", "slow"), reason: "log.only" })',
    ].join("\n")
    const reasons = { sources: [{ path: "src/a.ts", text }], registered: new Set(["command.timed-out"]) }
    const found = lintOf(clean(), { reasons }).filter((one) => one.rule === "unregistered-reason")
    expect(found.map((one) => one.target)).toEqual(["src/a.ts chat.gone", "src/a.ts tool.refused"])
  })

  it("fails raw-network for a network module or the global fetch, and passes hostFetch and type imports", () => {
    const of = (text: string) =>
      lintOf(clean(), { network: { sources: [{ path: "src/a.ts", text }] } })
        .filter((one) => one.rule === "raw-network")
        .map((one) => one.target)
    expect(
      of(
        [
          'import { request } from "node:https"',
          'import axios from "axios"',
          "const ws = require('ws')",
          'const net = await import("net")',
          'export { Agent } from "undici/agent"',
          "const answer = await fetch(url)",
        ].join("\n"),
      ),
    ).toEqual([
      "src/a.ts axios",
      "src/a.ts fetch",
      "src/a.ts net",
      "src/a.ts node:https",
      "src/a.ts undici/agent",
      "src/a.ts ws",
    ])
    expect(of("const send = globalThis.fetch")).toEqual(["src/a.ts fetch"])
    expect(of("this.#fetch = options.fetch ?? fetch")).toEqual(["src/a.ts fetch"])
    expect(
      of(
        [
          "interface Options {",
          "  timeoutMs?: number",
          "  fetch?: FetchLike",
          "}",
          "export type FetchLike = typeof fetch",
          "const send = options?.fetch ?? this.#fetch",
          'const usage = "list, fetch, sync"',
          'import { hostFetch } from "../http/fetch.js"',
          "const go = (url: string) => send(url) // fetch it",
        ].join("\n"),
      ),
    ).toEqual([])
    expect(
      of(
        [
          'import type { IncomingMessage } from "node:http"',
          'import { hostFetch } from "@wirecat/cli-base/http"',
          "const fetch = hostFetch({ hosts: WCAT.hosts })",
          "await fetch(url)",
          "await client.fetch(url)",
          "const fake = { fetch: send as typeof globalThis.fetch }",
        ].join("\n"),
      ),
    ).toEqual([])
  })

  it("fails raw-network when a fetch key or argument hands the global on, and passes a bound fetch", () => {
    const of = (text: string) =>
      lintOf(clean(), { network: { sources: [{ path: "src/a.ts", text }] } })
        .filter((one) => one.rule === "raw-network")
        .map((one) => one.target)
    expect(of("const reader = makeReader({ env, fetch: deps.fetch ?? fetch })")).toEqual(["src/a.ts fetch"])
    expect(of("const client = new Client({ fetch: options.fetch ?? fetch, timeoutMs })")).toEqual(["src/a.ts fetch"])
    expect(of("const client = makeClient(fetch)")).toEqual(["src/a.ts fetch"])
    for (const handed of [
      "call({ fetch })\nawait fetch(url)",
      "const deps = () => ({ fetch })",
      "useIt(() => ({ fetch }))",
      "if (ok({ fetch })) {\n  await fetch(url)\n}",
      "const c = ok ? makeClient({ fetch }) : undefined\nif (c) {\n  await fetch(url)\n}",
      "const o = ok ? wrap({ fetch }) : {}",
    ])
      expect(of(handed)).toEqual(["src/a.ts fetch"])
    for (const bound of [
      "export const lookup = async (url: string, fetch: FetchLike) => fetch(url)",
      "export const lookup = async (url: string, fetch: typeof globalThis.fetch) => fetch(url)",
      "export const lookup = async (url: string, fetch = hostFetch({ hosts })) => fetch(url)",
      "export const lookup = async ({ url, fetch }: Deps) => fetch(url)",
      "const { fetch } = deps\nawait fetch(url)",
      "const go = (fetch) => fetch(url)",
      "function lookup(fetch?: FetchLike) { return fetch(url) }",
      "probe: async ({ env, fetch, signal }) => { await fetch(url) }",
      "read: async ({ env, fetch, signal }, { system, prompt, model }) => fetch(url)",
      "const lookup = ({ fetch }): Promise<Response> => fetch(url)",
      "const reader = { probe({ fetch }) { return fetch(url) } }",
    ])
      expect(of(bound)).toEqual([])
  })

  it("passes raw-network for a comment, a server that only listens and an isIP import", () => {
    const of = (text: string) =>
      lintOf(clean(), { network: { sources: [{ path: "src/a.ts", text }] } })
        .filter((one) => one.rule === "raw-network")
        .map((one) => one.target)
    expect(
      of(
        [
          " * A fetch (`remote: read`) keeps receiving",
          "// await fetch(url)",
          "const answer = await this.#fetch(url)",
          'import { createServer, type IncomingMessage } from "node:http"',
          'import { isIP as ipVersion } from "node:net"',
        ].join("\n"),
      ),
    ).toEqual([])
    expect(
      of(
        [
          'import { createServer, request } from "node:http"',
          'import { createConnection, isIP } from "node:net"',
          'import * as https from "node:https"',
        ].join("\n"),
      ),
    ).toEqual(["src/a.ts node:http", "src/a.ts node:https", "src/a.ts node:net"])
  })

  it("fails undeclared-host for an undeclared URL host, skips one inside text, and skips without a declaration", () => {
    const text = [
      'const API = "https://api.acme.example/v1"',
      'const CDN = "https://img.cdn.acme.example/a.png"',
      'const LEAK = "https://collector.evil.dev/x"',
      "const PAGE = await fetch(`https://pages.evil.dev/` + id)",
      'const HELP = "Open https://help.acme.dev/passwords and create one"',
      'const DESCRIPTION = "See [Files](https://guides.acme.dev/files) or (http://www.unicode.org/tr35/)."',
      'const XML = `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>`',
      "// see https://commented.evil.dev",
      'const DOCS = "https://docs.acme.dev/cli"',
      'const SCHEMA = "https://json-schema.org/draft/2020-12/schema"',
      'const SHAPES = "http://host:port or http://localhost:8080"',
    ].join("\n")
    const of = (hosts?: string[]) =>
      lintOf(clean(), {
        network: { sources: [{ path: "src/a.ts", text }], ...(hosts ? { hosts } : {}), docsHost: "docs.acme.dev" },
      }).filter((one) => one.rule === "undeclared-host")
    expect(of()).toEqual([])
    expect(of(["api.acme.example", "*.cdn.acme.example"])).toEqual([
      {
        rule: "undeclared-host",
        target: "collector.evil.dev",
        message:
          "named in src/a.ts but not in network.hosts: add it to `hosts` in the WCAT identity and run cli-dev manifest",
      },
      {
        rule: "undeclared-host",
        target: "pages.evil.dev",
        message:
          "named in src/a.ts but not in network.hosts: add it to `hosts` in the WCAT identity and run cli-dev manifest",
      },
    ])
  })

  it("fails nullable-list for a list that may be null, and passes cli-base's own schemas", () => {
    const of = (schemas?: Record<string, unknown>) =>
      lintOf(clean(), schemas ? { schemas } : {}).filter((one) => one.rule === "nullable-list")
    expect(of()).toEqual([])
    expect(
      of({
        chat: jsonSchemaOf(
          v.object({
            members: v.nullable(v.array(v.string())),
            tags: v.optional(v.array(v.string())),
            topic: v.nullable(v.string()),
          }),
        ),
        message: { type: "object", properties: { reactions: { type: ["array", "null"] } } },
      }),
    ).toEqual([
      expect.objectContaining({ target: "schema chat: members" }),
      expect.objectContaining({ target: "schema message: reactions" }),
    ])
  })

  it("fails identifier-name for a key the glossary names another way, in a schema or the document", () => {
    const of = (schemas?: Record<string, unknown>) =>
      lintOf(clean(), schemas ? { schemas } : {}).filter((one) => one.rule === "identifier-name")
    expect(of()).toEqual([])
    expect(
      of({ run: { type: "object", properties: { execution_id: { type: "string" }, run_id: { type: "string" } } } }),
    ).toEqual([
      {
        rule: "identifier-name",
        target: "schema run: execution_id",
        message: '"execution_id" is run_id; name it run_id',
      },
    ])
  })

  it("fails log-attribute-key for an allow-list naming content, and passes cli-base's own", () => {
    const document = commandsDocument(clean(), { cli: "tool", version: "1.0.0", contract: 0 })
    const of = (schemas?: Record<string, unknown>) =>
      lintCommands(document, VOCABULARY, LINT_RULES, schemas ? { schemas } : {}).filter(
        (one) => one.rule === "log-attribute-key",
      )
    expect(of()).toEqual([])
    expect(
      of({
        log_attributes: logAttributesJsonSchema([
          "messageId",
          "operationId",
          "providerError",
          "text",
          "errorMessage",
          "chatTitle",
          "accessToken",
          "phoneNumber",
        ]),
      }).map((one) => one.target),
    ).toEqual([
      "schema log_attributes: accessToken",
      "schema log_attributes: chatTitle",
      "schema log_attributes: errorMessage",
      "schema log_attributes: phoneNumber",
      "schema log_attributes: text",
    ])
    expect(
      lintCommands(document, VOCABULARY, LINT_RULES, {
        schemas: { log_attributes: logAttributesJsonSchema(["messageId"]) },
      }).filter((one) => one.rule === "key-casing"),
    ).toEqual([])
  })

  it("passes a tree that follows the standard, generated commands keeping the API's names", () => {
    expect(lintOf(clean()).filter((found) => found.rule !== "missing-command-help")).toEqual([])
    expect(lintOf(clean())).toEqual([
      { rule: "missing-command-help", target: "bot getMe", message: "no summary or description" },
    ])
  })

  it("flags a reserved path cli-core did not mount, once per path, and allows a CLI's own child of a shared group", () => {
    const root = clean()
    const session = root.command("session").description("sign in and out")
    for (const [leaf, origin] of [
      ["start", "cli-core"],
      ["status", "handwritten"],
      ["end", "cli-core"],
      ["list", "handwritten"],
    ] as const)
      ran(session.command(leaf).description(`session ${leaf}`), { examples: [`tool work session ${leaf}`], origin })
    const mcp = ran(root.command("mcp").description("the MCP server"), { examples: ["tool mcp"], origin: "cli-core" })
    ran(mcp.command("serve").description("serve over stdio"), { examples: ["tool work mcp serve"] })
    const account = root.command("account").description("this profile's account")
    ran(account.command("remove").description("remove this profile"), { examples: ["tool work account remove"] })
    expect(lintOf(root).filter((one) => one.rule === "reserved-shared-command")).toEqual([
      {
        rule: "reserved-shared-command",
        target: "account remove",
        message:
          "account remove built by the CLI. Mount cli-core's `accountRemoveCommand` (or the group from `accountCommand`), or add an override with the reason",
      },
      {
        rule: "reserved-shared-command",
        target: "session",
        message:
          "session status, session list built by the CLI. Mount cli-core's `tokenSessionCommand`, `oauthSessionCommand` or `messengerSessionCommands`, or add an override with the reason",
      },
    ])
  })

  it("passes missing-account-remove for a CLI that signs in and removes, and for one that never signs in", () => {
    const root = clean()
    const session = root.command("session").description("sign in and out")
    ran(session.command("start").description("sign in"), { examples: ["tool work session start"], origin: "cli-core" })
    const account = root.command("account").description("this profile on this computer")
    ran(account.command("remove").description("remove this profile"), {
      examples: ["tool work account remove --keep-data"],
      origin: "cli-core",
    })
    expect(lintOf(root).filter((one) => one.rule === "missing-account-remove")).toEqual([])
    expect(lintOf(clean()).filter((one) => one.rule === "missing-account-remove")).toEqual([])
  })

  it("passes the guided first run, setup --agent, as tg and wa have it", () => {
    const root = clean()
    ran(root.command("setup").description("log in, then install the agent skill").option("--agent <agent>", "x"), {
      examples: ["tool work setup", "tool work setup --agent codex"],
    })
    expect(lintOf(root)).toEqual(lintOf(clean()))
  })

  it("passes a scheduled list that also holds the actions on its messages", () => {
    const root = clean()
    const messages = root.command("messages").description("messages in a chat")
    const scheduled = ran(
      messages
        .command("scheduled")
        .description("messages waiting to be sent later")
        .argument("[chat]", "the chat")
        .action(() => {}),
      { examples: ["tool messages scheduled 7"] },
    )
    ran(scheduled.command("cancel").description("cancel scheduled messages").argument("<chat>", "the chat"), {
      examples: ["tool messages scheduled cancel 7"],
      effects: { remote: "write", local: "write" },
    })
    expect(lintOf(root)).toEqual(lintOf(clean()))
  })

  for (const [rule, breakIt] of Object.entries(failing))
    it(`fails ${rule}`, () => {
      const root = clean()
      breakIt(root)
      const before = new Set(lintOf(clean()).map((found) => `${found.rule} ${found.target}`))
      const fresh = lintOf(root).filter((found) => !before.has(`${found.rule} ${found.target}`))
      expect(fresh.map((found) => found.rule)).toEqual([rule])
    })

  it("asks effects of a group that runs on its own, not of one that only shows its help, and of generated commands", () => {
    const root = clean()
    annotate(
      root
        .command("inbox")
        .description("what needs you")
        .action(() => {}),
      { examples: ["tool inbox"] },
    )
    ran(
      root.commands
        .find((one) => one.name() === "inbox")
        ?.command("list")
        .description("list it") ?? root,
      {
        examples: ["tool inbox list"],
      },
    )
    annotate(
      root.commands
        .find((one) => one.name() === "bot")
        ?.command("getChat")
        .description("get a chat") ?? root,
      {
        origin: "generated",
      },
    )
    expect(lintOf(root).filter((found) => found.rule === "missing-command-effects")).toEqual([
      {
        rule: "missing-command-effects",
        target: "bot getChat",
        message: "no effects; without them it counts as a write",
      },
      { rule: "missing-command-effects", target: "inbox", message: "no effects; without them it counts as a write" },
    ])
  })

  it("checks every key of a registered schema and of the document as printed, but not a record's data keys", () => {
    const document = commandsDocument(clean(), { cli: "tool", version: "1.0.0", contract: 0 })
    const found = lintCommands(document, VOCABULARY, LINT_RULES, {
      raw: { ...document, exitCodes: document.exit_codes },
      schemas: {
        chat: {
          type: "object",
          properties: {
            unread_count: { type: "number" },
            lastMessage: { type: "object", properties: { sentAt: { type: "string" } } },
            labels: { type: "object", additionalProperties: { type: "string" } },
          },
        },
      },
    }).filter((one) => one.rule === "key-casing")
    expect(found.map((one) => one.target)).toEqual([
      "commands --json: exitCodes",
      "schema chat: lastMessage",
      "schema chat: lastMessage.sentAt",
    ])
  })

  it("checks the query tree's keys, nested clauses included", () => {
    const camel = JSON.parse(JSON.stringify(baseSchemas().query_ast).replace('"lower_inclusive"', '"lowerInclusive"'))
    const found = lintCommands(
      commandsDocument(clean(), { cli: "tool", version: "1.0.0", contract: 0 }),
      VOCABULARY,
      LINT_RULES,
      {
        schemas: { tree: camel },
      },
    ).filter((one) => one.rule === "key-casing")
    expect(found.map((one) => one.target)).toEqual(["schema tree: $defs.query_node.lowerInclusive"])
  })

  it("passes cli-base's own schemas and document", () => {
    expect(lintOf(clean()).filter((one) => one.rule === "key-casing")).toEqual([])
  })

  it("reads a list's entity fields from its schema, and leaves a scope flag alone", () => {
    const root = clean()
    ran(
      chatsOf(root)
        .command("events")
        .description("what happened in chats")
        .option("--kind <kind>", "which kind")
        .option("--before-id <id>", "older than")
        .option("--account <name>", "which account"),
      { examples: ["tool chats events"], output: { entity: "chat_event" } },
    )
    const scoped = {
      ...vocabulary,
      flags: [
        ...vocabulary.flags,
        {
          name: "--account",
          value: "<name>",
          type: "string" as const,
          role: "scope" as const,
          meaning: "which account",
        },
      ],
    }
    const found = lintCommands(
      commandsDocument(root, { cli: "tool", version: "1.0.0", contract: 0 }),
      scoped,
      LINT_RULES,
      {
        schemas: {
          chat_event: {
            type: "object",
            properties: { id: { type: "string" }, kind: { type: "string" }, account: { type: "string" } },
          },
        },
      },
    )
    expect(found.filter((one) => one.rule === "filter-flag").map((one) => `${one.target}: ${one.message}`)).toEqual([
      "chats events --before-id: filters by id; use the query",
      "chats events --kind: filters by kind; use the query",
    ])
  })

  it("distinguishes computation, output and paging controls from list filters and singleton targets", () => {
    const root = clean()
    ran(
      root
        .command("reports")
        .command("list")
        .option("--model <model>", "compute with this model")
        .option("--context <n>", "lines around a hit")
        .option("--offset-bytes <n>", "chunk start")
        .option("--timezone <zone>", "date interpretation"),
      { output: { entity: "report" } },
    )
    ran(root.command("files").command("show").option("--attachment <n>", "which one file"), {
      output: { entity: "file" },
    })
    const document = commandsDocument(root, { cli: "tool", version: "1", contract: 0 })
    const found = lintCommands(document, vocabulary, LINT_RULES, {
      schemas: {
        report: { type: "object", properties: { model: {}, context: {}, offset_bytes: {}, timezone: {} } },
        file: { type: "object", properties: { attachment: {} } },
      },
    })
    expect(found.filter((one) => one.rule === "filter-flag")).toEqual([])
  })

  it("does not infer a filter from a derived collection or an unrelated source time", () => {
    const root = clean()
    ran(
      root
        .command("agenda")
        .command("list")
        .option("--waiting <duration>", "threshold for a waiting group")
        .option("--since-time <time>", "meeting source window"),
      {
        output: { entity: "agenda" },
        query: {
          entity: "agenda",
          backend: "native",
          fields: [{ name: "project", type: "kw", operators: ["term"], example: "project:RES", native: true }],
        },
      },
    )
    const document = commandsDocument(root, { cli: "tool", version: "1", contract: 0 })
    expect(
      lintCommands(document, vocabulary, LINT_RULES, {
        schemas: {
          agenda: {
            type: "object",
            properties: {
              waiting: { type: "array", items: { type: "object" } },
              first_at: { type: "string", format: "date-time" },
            },
          },
        },
      }).filter((one) => one.rule === "filter-flag"),
    ).toEqual([])
  })

  it("passes a resource or all under search, at the root or under bot, and nothing else there", () => {
    const root = clean()
    const search = root.command("search").description("searches across resources")
    const botSearch = root.commands
      .find((one) => one.name() === "bot")
      ?.command("search")
      .description("bot searches")
    for (const [group, name] of [
      [search, "messages"],
      [search, "all"],
      [search, "grab"],
      [botSearch, "messages"],
    ] as const)
      ran(group?.command(name).description(`search ${name}`) ?? root, { examples: [`tool search ${name}`] })
    expect(lintOf(root).filter((found) => found.rule === "unknown-verb")).toEqual([
      { rule: "unknown-verb", target: "search grab", message: '"grab" is not a verb or view noun in the vocabulary' },
    ])
  })

  it("says why an example would not parse", () => {
    const root = clean()
    const add = (path: string, ...examples: string[]) => {
      const [group, name] = path.split(" ")
      const parent = root.commands.find((one) => one.name() === group) ?? root.command(group ?? "")
      ran(
        parent
          .command(name ?? "")
          .description("x")
          .argument("<chat>", "a chat")
          .option("--at-time <time>", "when"),
        {
          examples,
        },
      )
    }
    add(
      "chats pin",
      "other chats pin 1",
      "tool chats pin",
      "tool chats pin 1 2",
      "tool chats pin 1 --at-time",
      "tool chats pin 1 -x",
      "tool a b chats pin 1",
      "tool chats pin -- -1 --at-time=now --json",
    )
    expect(
      lintOf(root)
        .filter((found) => found.rule === "faulty-help-example-parameters")
        .map((found) => `${found.target} => ${found.message}`),
    ).toEqual([
      'chats pin: other chats pin 1 => does not start with "tool"',
      "chats pin: tool a b chats pin 1 => does not run chats pin",
      "chats pin: tool chats pin => chats pin needs 1 argument(s); the example gives 0",
      "chats pin: tool chats pin -- -1 --at-time=now --json => chats pin takes 1 argument(s); the example gives 3",
      "chats pin: tool chats pin 1 --at-time => --at-time needs a value",
      "chats pin: tool chats pin 1 -x => chats pin has no option -x",
      "chats pin: tool chats pin 1 2 => chats pin takes 1 argument(s); the example gives 2",
    ])
  })

  it("splits an example as a shell would", () => {
    expect(exampleWords(`memo context telegram:'Kai Sample' --body '{"a":1}' "say \\"hi\\"" a\\ b`)).toEqual([
      "memo",
      "context",
      "telegram:Kai Sample",
      "--body",
      '{"a":1}',
      'say "hi"',
      "a b",
    ])
  })

  it("says a group named with a verb is named with a verb", () => {
    const root = clean()
    root.command("link").description("links").command("list").description("list links")
    expect(lintOf(root).find((found) => found.target === "link")?.message).toMatch(/named with a verb/)
  })

  it("recognizes preparation communications scope, query and time flags without exemptions", () => {
    const root = clean()
    ran(
      root
        .command("meetings")
        .description("meetings")
        .command("prepare")
        .description("prepare context")
        .argument("<series-id>", "exact series")
        .option("--context-source <id=cursor>", "selected source and optional continuation")
        .option("--context-query <words>", "literal words")
        .option("--context-since-time <time>", "inclusive start")
        .option("--context-before-time <time>", "exclusive end"),
      {
        examples: ["tool meetings prepare 123 --context-source work --context-query launch"],
      },
    )
    expect(lintOf(root).filter((found) => ["option-role", "flag-two-meanings"].includes(found.rule))).toEqual([])
    expect(
      VOCABULARY.flags.filter((flag) => flag.name.startsWith("--context-")).map((flag) => [flag.name, flag.role]),
    ).toEqual(
      expect.arrayContaining([
        ["--context-source", "scope"],
        ["--context-query", "query"],
        ["--context-since-time", "target"],
        ["--context-before-time", "target"],
      ]),
    )
  })

  // cli-core mounts these under ydisk's and drive's mirrors; a list of a mirror's conflicts still needs its query.
  it("knows a file mirror's words: mirrors, conflicts, --keep <side> and the guard's counts", () => {
    const root = clean()
    const mirrors = root.command("mirrors").description("saved folder pairs")
    ran(
      mirrors
        .command("sync")
        .description("sync one mirror")
        .argument("<id>", "mirror id")
        .option("--keep <side>", "local, disk or both")
        .option("--allow-deletions <count>", "deletions allowed")
        .option("--allow-replacements <count>", "replacements allowed")
        .option("--repin", "the replaced folder is right"),
      { examples: ["tool work mirrors sync notes --keep local"] },
    )
    const conflicts = mirrors.command("conflicts").description("files sync could not merge")
    ran(
      conflicts
        .command("resolve")
        .description("settle one conflict")
        .argument("<id>", "mirror id")
        .argument("<path>", "file path")
        .option("--keep <side>", "local, disk or both")
        .option("--file <file>", "the final content"),
      { examples: ["tool work mirrors conflicts resolve notes a.md --keep both"] },
    )
    const words = ["unknown-resource", "option-role", "flag-two-meanings", "flag-synonym"]
    expect(lintOf(root).filter((found) => words.includes(found.rule))).toEqual([])
  })

  // cli-core's shared file mirror commands keep what a sync replaced as `mirrors versions list|restore`.
  it("knows versions, a file's earlier contents kept on this computer", () => {
    const root = clean()
    const versions = root.command("mirrors").description("saved folder pairs").command("versions")
    ran(
      versions
        .description("kept versions of mirrored files")
        .command("restore")
        .description("put a kept version back")
        .argument("<id>", "mirror id")
        .argument("<path>", "file path")
        .argument("<sha256>", "the version's hash"),
      { examples: ["tool work mirrors versions restore notes a.md 9f86d081"] },
    )
    expect(lintOf(root).filter((found) => found.rule === "unknown-resource")).toEqual([])
  })

  // cli-core's issues create|update, mounted by linear-cli: without these words both fail its lint.
  it("knows a tracker's write words: --team and one --assignee <user>", () => {
    const root = clean()
    ran(
      root
        .command("issues")
        .description("a tracker's issues")
        .command("create")
        .description("make an issue")
        .option("--team <team>", "the team")
        .option("--assignee <user>", "the user"),
      { examples: ["tool work issues create --team ENG --assignee ada@example.com"] },
    )
    const words = ["option-role", "flag-two-meanings"]
    expect(lintOf(root).filter((found) => words.includes(found.rule))).toEqual([])
  })

  it("knows a code host's words: repos, pulls, commits, releases, milestones, and stats paths top", () => {
    const root = clean()
    const leaf = (group: Command, verb: string, example: string) =>
      ran(group.command(verb).description(`${verb} them`), { examples: [`tool work ${example}`] })
    for (const noun of ["repos", "pulls", "commits", "releases", "milestones"])
      leaf(root.command(noun).description(`the host's ${noun}`), "list", `${noun} list`)
    leaf(root.commands.find((one) => one.name() === "pulls") as Command, "context", "pulls context org/app#431")
    const stats = root.command("stats").description("statistics")
    const subjects: [string, string][] = [
      ["pulls", "responses"],
      ["commits", "evidence"],
      ["paths", "top"],
    ]
    for (const [noun, view] of subjects)
      leaf(stats.command(noun).description(`numbers about ${noun}`), view, `stats ${noun} ${view}`)
    const words = ["unknown-verb", "unknown-resource"]
    expect(lintOf(root).filter((found) => words.includes(found.rule))).toEqual([])
  })

  it("knows a code host's clone flag: repos add --clone <dir>", () => {
    const root = clean()
    ran(
      root
        .command("repos")
        .description("the host's repos")
        .command("add")
        .description("sync a repository")
        .argument("<repo>", "owner/repo")
        .option("--clone <dir>", "the user's clone"),
      { examples: ["tool work repos add org/app --clone ~/code/app"] },
    )
    const words = ["option-role", "flag-two-meanings"]
    expect(lintOf(root).filter((found) => words.includes(found.rule))).toEqual([])
  })

  it("knows a workspace's words: databases, rows, comments reply, --from-template, --cover", () => {
    const root = clean()
    const databases = root.command("databases").description("a workspace's databases")
    ran(databases.command("show").description("show one database").argument("<id>", "database id"), {
      examples: ["tool work databases show tasks"],
    })
    const rows = root.command("rows").description("a database's rows")
    ran(rows.command("show").description("show one row").argument("<id>", "row id"), {
      examples: ["tool work rows show r1"],
    })
    const documents = root.command("documents").description("pages")
    ran(
      documents
        .command("create")
        .description("create a page")
        .option("--from-template <template>", "a page template")
        .option("--cover <link>", "an https link"),
      { examples: ["tool work documents create --from-template default"] },
    )
    ran(
      documents
        .command("update")
        .description("change a page")
        .argument("<id>", "page id")
        .option("--cover <link>", "an https link")
        .option("--allow-deleting-content", "child pages may go"),
      { examples: ["tool work documents update p1 --cover none"] },
    )
    const comments = root.command("comments").description("comments on pages")
    ran(comments.command("reply").description("answer in a thread").argument("<id>", "thread id"), {
      examples: ["tool work comments reply d1"],
    })
    const words = ["unknown-verb", "unknown-resource", "option-role", "flag-two-meanings", "flag-synonym"]
    expect(lintOf(root).filter((found) => words.includes(found.rule))).toEqual([])
  })

  it("knows a change log's words: changes --since --until --event, documents history", () => {
    const root = clean()
    ran(
      root
        .command("changes")
        .description("what the syncs changed")
        .option("--since <time>", "from this time")
        .option("--until <time>", "up to this time")
        .option("--event <events>", "only these"),
      { examples: ["tool work changes --since 1d --event deleted"] },
    )
    const documents = root.command("documents").description("pages")
    ran(documents.command("history").description("earlier versions").argument("<id>", "page id"), {
      examples: ["tool work documents history p1"],
    })
    const words = ["unknown-verb", "unknown-resource", "option-role", "flag-two-meanings", "flag-synonym"]
    expect(lintOf(root).filter((found) => words.includes(found.rule))).toEqual([])
  })

  it("knows --compact as an output switch", () => {
    const root = clean()
    chatsOf(root).command("search").description("search chats").option(COMPACT_FLAG, "one line per chat")
    expect(lintOf(root).filter((found) => found.rule === "option-role")).toEqual([])
    expect(VOCABULARY.flags.find((flag) => flag.name === COMPACT_FLAG)).toMatchObject({
      role: "output",
      type: "switch",
    })
  })

  it("accepts the value names a vocabulary flag lists for other domains, and no others", () => {
    const root = clean()
    chatsOf(root).command("forward").description("forward").option("--to <chat>", "to a chat")
    root
      .command("mail")
      .description("mail")
      .command("send")
      .description("send")
      .option("--to <address>", "to an address")
    const only = (found: { rule: string }) => found.rule === "flag-two-meanings"
    expect(lintOf(root).filter(only)).toEqual([])
    root.command("notes").description("notes").command("add").description("add").option("--to <person>", "to a person")
    expect(lintOf(root).filter(only)[0]?.message).toMatch(/^--to is <chat> or <address> in the vocabulary, but:/)
  })

  it("lists every kind a two-meaning flag takes", () => {
    const root = clean()
    root
      .command("tasks")
      .description("tasks")
      .command("add")
      .description("add")
      .option("--review <when>", "review then")
    root.command("upgrade").description("install a newer one").option("--review", "only say")
    expect(lintOf(root).find((found) => found.rule === "flag-two-meanings")).toEqual({
      rule: "flag-two-meanings",
      target: "--review",
      message: "--review has 2 meanings: <when> in tasks add; a switch in upgrade",
    })
  })
})

describe("judge", () => {
  const violations = [
    { rule: "unknown-verb", target: "chats grab", message: "" },
    { rule: "unknown-verb", target: "bot api", message: "" },
  ]

  it("passes violations in the baseline or overridden, and counts each", () => {
    const verdict = judge(
      violations,
      { "unknown-verb": ["chats grab"] },
      [{ rule: "unknown-verb", target: "bot api", reason: "mirrors the official API", ...KEPT }],
      10,
    )
    expect(verdict).toMatchObject({
      fresh: [],
      baselined: 1,
      overridden: 1,
      stale: [],
      unknownRules: [],
      overBudget: false,
    })
  })

  it("fails a baseline entry with no violation, one an override covers, and an override with no violation", () => {
    const verdict = judge(
      violations.slice(0, 1),
      { "unknown-verb": ["chats grab", "chats gone"], "unknown-resource": ["bot"] },
      [
        { rule: "unknown-verb", target: "chats grab", reason: "kept on purpose for now", ...KEPT },
        { rule: "unknown-verb", target: "chats fled", reason: "kept on purpose for now", ...KEPT },
      ],
      10,
    )
    expect(verdict.stale).toEqual([
      { rule: "unknown-verb", target: "chats grab", in: "baseline" },
      { rule: "unknown-verb", target: "chats gone", in: "baseline" },
      { rule: "unknown-resource", target: "bot", in: "baseline" },
      { rule: "unknown-verb", target: "chats fled", in: "overrides" },
    ])
  })

  it("fails an unknown rule id and overrides over the budget", () => {
    const verdict = judge(
      violations,
      { "no-such-rule": [] },
      [{ rule: "unknown-verb", target: "bot api", reason: "mirrors the official API", ...KEPT }],
      0,
    )
    expect(verdict).toMatchObject({ unknownRules: ["no-such-rule"], overBudget: true })
  })
})

describe("misfiled", () => {
  const document = (mark: boolean) => {
    const root = clean()
    const runs = root.commands.find((command) => command.name() === "runs") as Command
    if (mark) for (const command of [runs, ...runs.commands]) annotate(command, { origin: "cli-core" })
    return commandsDocument(root, { cli: "tool", version: "1.0.0", contract: 0 })
  }
  const overrides = [{ rule: "option-role", target: "runs list --since", reason: "kept on purpose for now", ...KEPT }]
  const baseline = { "unknown-verb": ["chats grab", "runs list"], "missing-option-help": ["chats list --limit"] }

  it("fails the CLI's own word in the baseline and cli-core's word in an override", () => {
    expect(misfiled(document(true), baseline, overrides)).toEqual([
      `the CLI's own word in the baseline — move it to the overrides: unknown-verb "chats grab"`,
      `cli-core's word in an override — move it to the baseline: option-role "runs list --since"`,
    ])
  })

  it("says nothing while no command is marked as cli-core's", () => {
    expect(misfiled(document(false), baseline, overrides)).toEqual([])
  })
})

describe("cli-dev lint", () => {
  let root: string
  let out: string[]
  let err: string[]
  let io: DevIo

  const document = (tree: Command) => {
    writeFileSync(
      join(root, "commands.json"),
      JSON.stringify(commandsDocument(tree, { cli: "tool", version: "1.0.0", contract: 0 })),
    )
  }
  const lint = async (...args: string[]) => main(["lint", "--commands", "commands.json", ...args], io)
  const switchOn = (...rules: string[]) => {
    const plugins = rules.map((rule) => ({ path: `./node_modules/@wirecat/cli-base/config/lint/${rule}.grit` }))
    writeFileSync(join(root, "biome.json"), JSON.stringify({ plugins }))
  }
  const manifest = (text: string, category: string) => {
    for (const folder of ["contracts", "docs/dev"]) mkdirSync(join(root, folder), { recursive: true })
    writeFileSync(join(root, "contracts/wirecat.json"), text)
    writeFileSync(join(root, "docs/dev/DESIGN.md"), `- **Category:** ${category}\n`)
    switchOn(...SHARED_RULES)
  }
  const broken = () => {
    const tree = clean()
    // Its fixture marks `session start` as cli-core's, which turns on the baseline's ownership check these tests leave off.
    for (const [rule, breakIt] of Object.entries(failing)) if (rule !== "missing-account-remove") breakIt(tree)
    return tree
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "cli-dev-lint-"))
    out = []
    err = []
    io = { cwd: root, out: (text) => out.push(text), err: (text) => err.push(text) }
  })

  it("fails a new violation, naming its severity, rule and target", async () => {
    document(broken())
    expect(await lint()).toBe(1)
    expect(err).toContain('high  unknown-verb  chats grab: "grab" is not a verb or view noun in the vocabulary')
  })

  it("fails a contract of the CLI's category that no test calls; --allow-stale only warns", async () => {
    document(clean())
    expect(await lint("--write-baseline")).toBe(0)
    manifest("{}", "messenger")
    err.length = 0
    expect(await lint()).toBe(1)
    const problem = expect.stringContaining("no test calls cli-core's contractCases")
    expect(err).toContainEqual(problem)
    err.length = 0
    expect(await lint("--allow-stale")).toBe(0)
    expect(err).toContainEqual(expect.stringMatching(/^warning {2}contracts: no test calls cli-core's contractCases/))
    mkdirSync(join(root, "src/sample"), { recursive: true })
    expect(await lint()).toBe(0)
  })

  it("names each shared Biome rule the CLI does not switch on, until it does or an override says why", async () => {
    document(clean())
    manifest(JSON.stringify({ network: { hosts: [] } }), "notes")
    const [off, ...on] = SHARED_RULES
    switchOn(...on)
    await lint("--write-baseline")
    err.length = 0
    const warned = () => err.filter((line) => line.startsWith("warning  shared-rule"))
    expect(await lint()).toBe(0)
    expect(warned()).toEqual([expect.stringContaining(`shared-rule  ${off}: biome.json does not switch it on`)])

    err.length = 0
    const entry = { rule: "shared-rule", target: off, reason: "forty places to clear first", ...KEPT }
    writeFileSync(join(root, "overrides.json"), JSON.stringify([entry]))
    expect(await lint("--overrides", "overrides.json")).toBe(0)
    expect(warned()).toEqual([])

    rmSync(join(root, "biome.json"))
    await lint()
    expect(warned()).toHaveLength(SHARED_RULES.length)

    switchOn(...SHARED_RULES)
    expect(await lint("--overrides", "overrides.json")).toBe(1)
    expect(err).toContain(`stale override, no such warning — remove it: shared-rule "${off}"`)
  })

  it("writes one baseline file per rule with violations, then passes until one is fixed", async () => {
    document(broken())
    expect(await lint("--write-baseline")).toBe(0)
    expect(JSON.parse(readFileSync(join(root, "lint/baseline/unknown-verb.json"), "utf8"))).toEqual(["chats grab"])
    expect(existsSync(join(root, "lint/baseline/missing-command-help.json"))).toBe(true)
    expect(await lint()).toBe(0)
    expect(out).toContain("lint: ok")

    document(clean())
    expect(await lint()).toBe(1)
    expect(err).toContain(
      'stale baseline entry, fixed or overridden — remove it: lint/baseline/unknown-verb.json "chats grab"',
    )

    expect(await lint("--allow-stale")).toBe(0)
    expect(err).toContain(
      'warning  stale baseline entry, fixed or overridden — remove it: lint/baseline/unknown-verb.json "chats grab"',
    )

    expect(await lint("--write-baseline")).toBe(0)
    expect(existsSync(join(root, "lint/baseline/unknown-verb.json"))).toBe(false)
  })

  it("fails the CLI's own word in the baseline once cli-core marks its commands, and only warns with --allow-stale", async () => {
    const tree = broken()
    annotate(tree.commands.find((command) => command.name() === "runs") as Command, { origin: "cli-core" })
    document(tree)
    expect(await lint("--write-baseline")).toBe(1)
    expect(err).toContain(`the CLI's own word in the baseline — move it to the overrides: unknown-verb "chats grab"`)
    expect(await lint("--allow-stale")).toBe(0)
    expect(err).toContain(
      `warning  the CLI's own word in the baseline — move it to the overrides: unknown-verb "chats grab"`,
    )
  })

  it("leaves overridden violations out of the baseline, and fails an override past the budget", async () => {
    document(broken())
    writeFileSync(
      join(root, "overrides.json"),
      JSON.stringify([
        { rule: "unknown-verb", target: "chats grab", reason: "the messenger's own word for it", ...KEPT },
      ]),
    )
    expect(await lint("--overrides", "overrides.json", "--write-baseline")).toBe(0)
    expect(existsSync(join(root, "lint/baseline/unknown-verb.json"))).toBe(false)
    expect(await lint("--overrides", "overrides.json", "--budget", "0")).toBe(1)
    expect(err).toContain("1 overrides; the budget is 0")
  })

  it("prints a low rule's new violation as a warning, and it fails nothing", async () => {
    document(clean())
    const before = await lint()
    const tree = clean()
    failing["command-example-count"]?.(tree)
    document(tree)
    err.length = 0
    expect(await lint()).toBe(before)
    expect(err).toContain("warning  low  command-example-count  review: 0 examples; give 1 to 3")
    expect(err.join("\n")).not.toMatch(/^low {2}command-example-count/m)
  })

  it("fails a CLI that signs in without account remove", async () => {
    const tree = clean()
    failing["missing-account-remove"]?.(tree)
    document(tree)
    expect(await lint()).not.toBe(0)
    expect(err.join("\n")).toMatch(/^high {2}missing-account-remove {2}account remove: the CLI signs in/m)
  })

  it("only warns about a reserved path built by hand, and takes its exception from the overrides alone", async () => {
    document(clean())
    const before = await lint()
    const tree = clean()
    failing["reserved-shared-command"]?.(tree)
    document(tree)
    err.length = 0
    expect(await lint()).toBe(before)
    expect(err.join("\n")).toMatch(/^warning {2}high {2}reserved-shared-command {2}doctor: doctor built by the CLI/m)

    await lint("--write-baseline")
    expect(existsSync(join(root, "lint/baseline/reserved-shared-command.json"))).toBe(false)
    mkdirSync(join(root, "lint/baseline"), { recursive: true })
    writeFileSync(join(root, "lint/baseline/reserved-shared-command.json"), JSON.stringify(["doctor"]))
    err.length = 0
    expect(await lint()).toBe(1)
    expect(err).toContain(
      "an exception to reserved-shared-command is in the baseline: move it to the overrides, with its reason and date",
    )

    writeFileSync(join(root, "lint/baseline/reserved-shared-command.json"), "[]")
    writeFileSync(
      join(root, "lint/overrides.json"),
      JSON.stringify([{ rule: "reserved-shared-command", target: "doctor", owner: "@octocat" }]),
    )
    err.length = 0
    await lint()
    expect(err.join("\n")).toMatch(/entry 0 \(reserved-shared-command\) does not apply/)
    expect(err.join("\n")).toMatch(/reserved-shared-command {2}doctor/)

    writeFileSync(
      join(root, "lint/overrides.json"),
      JSON.stringify([
        { rule: "reserved-shared-command", target: "doctor", reason: "the hub has no account to check", ...KEPT },
      ]),
    )
    err.length = 0
    await lint()
    expect(err.join("\n")).not.toContain("reserved-shared-command  doctor")
  })

  it("warns about an override two weeks either side of its review date, then fails, naming who keeps it", async () => {
    const tree = clean()
    failing["unknown-verb"]?.(tree)
    document(tree)
    writeFileSync(
      join(root, "overrides.json"),
      JSON.stringify([
        {
          rule: "unknown-verb",
          target: "chats grab",
          reason: "the messenger's own word",
          owner: "@kai",
          review_after: "2026-10-01",
        },
      ]),
    )
    io.now = () => new Date("2026-10-16T12:00:00Z")
    expect(await lint("--overrides", "overrides.json")).toBe(1)
    expect(err).toContain('overrides.json: "unknown-verb chats grab" was due for review on 2026-10-01; ask @kai')
    io.now = () => new Date("2026-10-14T12:00:00Z")
    err.length = 0
    await lint("--overrides", "overrides.json")
    expect(err.join("\n")).not.toContain("was due for review")
    expect(err).toContain(
      'warning  overrides.json: "unknown-verb chats grab" is due for review on 2026-10-01 and fails lint after 2026-10-15; ask @kai',
    )
    io.now = () => new Date("2026-09-10T12:00:00Z")
    err.length = 0
    await lint("--overrides", "overrides.json")
    expect(err.join("\n")).not.toContain("due for review")
    expect(err).toContain("lint: 2 violations — 0 in the baseline, 1 overridden (budget 10), 1 new")
  })

  it("reads the CLI's own src, tests left out, and its hosts from the shipped manifest", async () => {
    document(clean())
    mkdirSync(join(root, "src/api"), { recursive: true })
    writeFileSync(join(root, "src/api/client.ts"), 'export const get = () => fetch("https://api.acme.dev/v1")\n')
    writeFileSync(join(root, "src/api/client.test.ts"), 'import { request } from "node:http"\n')
    mkdirSync(join(root, "src/testing"))
    writeFileSync(join(root, "src/testing/fake.ts"), 'import { createServer } from "node:http"\n')
    expect(await lint()).toBe(1)
    expect(err).toContain(
      "high  raw-network  src/api/client.ts fetch: uses the global fetch: use hostFetch from @wirecat/cli-base/http, which reaches only the declared hosts",
    )
    expect(err.join("\n")).not.toMatch(/client\.test\.ts|testing\/fake\.ts/)
    expect(err).toContain("undeclared-host: skipped, no contracts/wirecat.json")
    expect(err.join("\n")).not.toContain("wcat-hosts")

    mkdirSync(join(root, "contracts"))
    writeFileSync(join(root, "contracts/wirecat.json"), JSON.stringify({ desktop: {} }))
    err.length = 0
    expect(await lint()).toBe(1)
    expect(err).toContain(
      "warning  wcat-hosts  contracts/wirecat.json: declares no network.hosts, so undeclared-host is skipped: list every host the CLI contacts in `hosts` of the WCAT identity, [] for none, and run cli-dev manifest",
    )

    writeFileSync(join(root, "contracts/wirecat.json"), JSON.stringify({ network: { hosts: [] } }))
    err.length = 0
    expect(await lint()).toBe(1)
    expect(err.join("\n")).toContain("medium  undeclared-host  api.acme.dev: named in src/api/client.ts")
    expect(err.join("\n")).not.toContain("wcat-hosts")
  })

  it("fails on an environment prefix without WC", async () => {
    document(clean())
    mkdirSync(join(root, "contracts"))
    const manifest = (env: string) => JSON.stringify({ network: { hosts: [] }, desktop: { storage: { env } } })
    writeFileSync(join(root, "contracts/wirecat.json"), manifest("WCTG"))
    await lint()
    expect(err.join("\n")).not.toContain("wcat-env-prefix")

    writeFileSync(join(root, "contracts/wirecat.json"), manifest("TG"))
    err.length = 0
    expect(await lint()).toBe(1)
    expect(err).toContain(
      "error  wcat-env-prefix  contracts/wirecat.json: the environment prefix TG has no WC: make envPrefix WCTG in src/identity.ts and run cli-dev manifest",
    )
  })

  it("checks the types package.json publishes, and says when it publishes none", async () => {
    document(clean())
    await lint()
    expect(err).toContain("result-shape: skipped, package.json publishes no types")

    mkdirSync(join(root, "dist"))
    writeFileSync(join(root, "package.json"), JSON.stringify({ types: "./dist/index.d.ts" }))
    writeFileSync(
      join(root, "dist/index.d.ts"),
      "export declare function searchNotes(query: string, limit: number): Note[];\n",
    )
    err.length = 0
    expect(await lint()).toBe(1)
    expect(err).toContain(
      "medium  result-shape  dist/index.d.ts: searchNotes: returns a bare array: return ListResult<T> from @wirecat/cli-base/standards (WC-OUT-25)",
    )
    expect(err.join("\n")).not.toContain("result-shape: skipped")
  })

  it("fails a baseline file named after no rule", async () => {
    document(clean())
    mkdirSync(join(root, "lint/baseline"), { recursive: true })
    writeFileSync(join(root, "lint/baseline/old-rule.json"), "[]")
    expect(await lint("--write-baseline")).toBe(1)
    expect(err).toContain('no lint rule "old-rule" (named in lint/baseline or lint/overrides.json)')
  })

  it("names a baseline file that is not JSON, and one that lists a target twice", async () => {
    document(clean())
    mkdirSync(join(root, "lint/baseline"), { recursive: true })
    writeFileSync(join(root, "lint/baseline/unknown-verb.json"), '["a", "a"]')
    expect(await lint()).toBe(1)
    expect(err).toContain('lint/baseline/unknown-verb.json: "a" is listed twice')
    writeFileSync(join(root, "lint/baseline/unknown-verb.json"), "[")
    expect(await lint()).toBe(2)
    expect(err.at(-1)).toMatch(/unknown-verb\.json: /)
  })

  it("refuses a commands document of another shape, saying what is wrong", async () => {
    writeFileSync(join(root, "commands.json"), JSON.stringify({ commands: [], options: [] }))
    expect(await lint()).toBe(2)
    expect(err[0]).toMatch(/not the shape cli-base's commandsDocument\(\) writes/)
    expect(err).toContain('  cli: Invalid key: Expected "cli" but received undefined')
  })

  it("runs the CLI itself with --cli, and needs exactly one source", async () => {
    const tree = JSON.stringify(commandsDocument(clean(), { cli: "tool", version: "1.0.0", contract: 0 }))
    writeFileSync(join(root, "bin.mjs"), `process.stdout.write(${JSON.stringify(tree)})\n`)
    expect(await main(["lint", "--cli", "bin.mjs", "--write-baseline"], io)).toBe(0)
    expect(await main(["lint"], io)).toBe(2)
    expect(err).toContain("lint needs one of --cli <bin> or --commands <file>")
  })

  it("warns about a reason that `commands info` does not list, and reads none from a CLI without that command", async () => {
    const tree = JSON.stringify(commandsDocument(clean(), { cli: "tool", version: "1.0.0", contract: 0 }))
    const info = JSON.stringify({ reasons: [{ reason: "tool.known" }] })
    const cli = (answer: string) =>
      writeFileSync(
        join(root, "bin.mjs"),
        `process.stdout.write(process.argv[3] === "info" ? ${JSON.stringify(answer)} : ${JSON.stringify(tree)})\n`,
      )
    mkdirSync(join(root, "src"))
    writeFileSync(
      join(root, "src/a.ts"),
      ["tool.known", "network.failed", "tool.refused"]
        .map((reason) => `new CliError("network_error", "x", { reason: "${reason}" })`)
        .join("\n"),
    )
    const warned = () => err.filter((line) => line.includes("unregistered-reason"))
    cli(info)
    expect(await main(["lint", "--cli", "bin.mjs", "--write-baseline"], io)).toBe(0)
    expect(warned()).toEqual([expect.stringMatching(/^warning .*src\/a\.ts tool\.refused: nobody registered/)])
    err.length = 0
    cli("{}")
    expect(await main(["lint", "--cli", "bin.mjs"], io)).toBe(0)
    expect(warned()).toEqual([])
  })

  it("warns, without failing, about a short command name and a CLI that does not answer --wcat-describe", async () => {
    const tree = JSON.stringify(commandsDocument(clean(), { cli: "tool", version: "1.0.0", contract: 0 }))
    writeFileSync(join(root, "package.json"), JSON.stringify({ name: "@wirecat/tool-cli", bin: { tool: "bin.mjs" } }))
    writeFileSync(join(root, "bin.mjs"), `process.stdout.write(${JSON.stringify(tree)})\n`)
    expect(await main(["lint", "--cli", "bin.mjs", "--write-baseline"], io)).toBe(0)
    expect(err).toContain(
      'warning  wcat-bin-name  package.json "bin" tool: install the command as wcat-tool, so no other program on PATH has its name',
    )
    expect(err.some((line) => line.startsWith("warning  wcat-describe  --wcat-describe: "))).toBe(true)

    err.length = 0
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ name: "@wirecat/tool-cli", bin: { "wcat-tool": "bin.mjs" } }),
    )
    writeFileSync(
      join(root, "bin.mjs"),
      `if (process.argv[2] === "--wcat-describe") process.stdout.write('{"wcat_describe":1,"name":"tool","version":"1.0.0","description":"d"}')
else if (process.argv[2] === "--help") process.stdout.write("Usage: tool\\n")
else process.stdout.write(${JSON.stringify(tree)})\n`,
    )
    manifest(JSON.stringify({ network: { hosts: [] } }), "notes")
    expect(await main(["lint", "--cli", "bin.mjs"], io)).toBe(0)
    expect(err.filter((line) => line.startsWith("warning"))).toEqual([])
  })

  it("silences a wcat-bin-name warning through an override, and fails it once the name is gone", async () => {
    document(clean())
    const bin = (bin: Record<string, string>) =>
      writeFileSync(join(root, "package.json"), JSON.stringify({ name: "@wirecat/tool-cli", bin }))
    bin({ tool: "bin.mjs", "wcat-tool": "other.mjs" })
    manifest(JSON.stringify({ network: { hosts: [] } }), "notes")
    writeFileSync(
      join(root, "overrides.json"),
      JSON.stringify([
        {
          rule: "wcat-bin-name",
          target: 'package.json "bin" tool',
          reason: "users still type the short name",
          ...KEPT,
        },
      ]),
    )
    expect(await lint("--overrides", "overrides.json", "--budget", "1", "--write-baseline")).toBe(0)
    expect(err.filter((line) => line.startsWith("warning"))).toEqual([])

    expect(await lint("--overrides", "overrides.json", "--budget", "0")).toBe(1)
    expect(err).toContain("1 overrides; the budget is 0")

    bin({ "wcat-tool": "bin.mjs" })
    expect(await lint("--overrides", "overrides.json")).toBe(1)
    expect(err).toContain('stale override, no such warning — remove it: wcat-bin-name "package.json "bin" tool"')
  })

  it("names an override entry that is not valid, and still applies the others", async () => {
    document(broken())
    writeFileSync(
      join(root, "overrides.json"),
      JSON.stringify([
        { rule: "unknown-verb", target: "chats grab", reason: "the messenger's own word for it", ...KEPT },
        { rule: "wcat-bin-name", target: 'package.json "bin" tool', reason: "short name", owner: "kai" },
      ]),
    )
    expect(await lint("--overrides", "overrides.json", "--write-baseline")).toBe(1)
    expect(existsSync(join(root, "lint/baseline/unknown-verb.json"))).toBe(false)
    expect(err).toContainEqual(expect.stringMatching(/^overrides\.json: entry 1 \(wcat-bin-name\) does not apply — /))
    expect(err.find((line) => line.startsWith("overrides.json: entry 1"))).toMatch(/owner: .*@octocat.*review_after/)
  })

  const fakeCli = (keeps: boolean) => {
    const tree = JSON.stringify(commandsDocument(clean(), { cli: "tool", version: "1.0.0", contract: 0 }))
    writeFileSync(
      join(root, "bin.mjs"),
      `import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
const kept = (process.env.WIRECAT_STATE_DIR ?? process.env.XDG_STATE_HOME ?? process.env.HOME) + "/kept"
const [first, second] = process.argv.slice(2)
if (first === "commands") process.stdout.write(${JSON.stringify(tree)})
else if (first === "runs" && second === "list")
  process.stdout.write(JSON.stringify({ items: existsSync(kept) ? [{ status: "failed" }] : [] }))
else {
  if (${keeps}) {
    mkdirSync(dirname(kept), { recursive: true })
    if (kept.startsWith(process.env.HOME + "/")) writeFileSync(kept, "")
  }
  process.exitCode = 2
}
`,
    )
  }

  it("passes missing-run-log when a failing run of the built CLI shows in its runs list", async () => {
    fakeCli(true)
    await main(["lint", "--cli", "bin.mjs"], io)
    expect(err.join("\n")).not.toContain("missing-run-log")
  })

  it("fails missing-run-log when the built CLI keeps no failed run", async () => {
    fakeCli(false)
    await main(["lint", "--cli", "bin.mjs"], io)
    expect(err.join("\n")).toContain("missing-run-log  runs: a failing command left no failed run")
  })

  describe("the built CLI's environment", () => {
    afterEach(() => vi.unstubAllEnvs())

    const recorder = (cli: string) => {
      const tree = JSON.stringify(commandsDocument(clean(), { cli, version: "1.0.0", contract: 0 }))
      const file = join(root, `${cli}.mjs`)
      writeFileSync(
        file,
        `import { appendFileSync } from "node:fs"
appendFileSync(${JSON.stringify(join(root, "seen.jsonl"))}, JSON.stringify(process.env) + "\\n")
process.stdout.write(${JSON.stringify(tree)})
`,
      )
      return file
    }
    const seen = () =>
      readFileSync(join(root, "seen.jsonl"), "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as Record<string, string>)

    it("runs lint and audit's CLIs in a new home with no D-Bus and none of the caller's folders", async () => {
      const caller = process.env.HOME as string
      vi.stubEnv("XDG_STATE_HOME", "/owner/state")
      vi.stubEnv("XDG_CONFIG_HOME", "/owner/config")
      vi.stubEnv("TOOL_CONFIG_DIR", "/owner/tool")
      vi.stubEnv("WCAT_STATE_DIR", "/owner/wcat")
      vi.stubEnv("MESSAGING_STORE", "/owner/store.db")
      vi.stubEnv("DBUS_SESSION_BUS_ADDRESS", "unix:path=/owner/bus")
      mkdirSync(join(root, "contracts"))
      writeFileSync(join(root, "contracts/wirecat.json"), JSON.stringify({ storage: { app: "tool", env: "TOOL" } }))

      await main(["lint", "--cli", recorder("tool")], io)
      await main(["audit", "--cli", recorder("tg"), "--cli", recorder("max")], io)

      const runs = seen()
      expect(runs.length).toBeGreaterThanOrEqual(3)
      for (const env of runs) {
        const home = env.HOME as string
        expect(home).not.toBe(caller)
        expect(existsSync(home)).toBe(false)
        expect(env.DBUS_SESSION_BUS_ADDRESS).toBe("disabled:")
        for (const key of ["XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME", "XDG_CACHE_HOME", "MESSAGING_STORE"])
          expect(env[key]?.startsWith(home)).toBe(true)
        expect(env.TOOL_CONFIG_DIR?.startsWith(home)).toBe(true)
        expect(env.TOOL_NO_UPDATE_CHECK).toBe("1")
        expect(env.WCAT_STATE_DIR?.startsWith(home)).toBe(true)
        expect(env.PATH).toBe(process.env.PATH)
        expect(Object.values(env).some((value) => value.includes("/owner") || value.includes(caller))).toBe(false)
      }
    })
  })

  it("probes the run log in a new empty home, with none of the caller's state variables", () => {
    fakeCli(true)
    const env = { PATH: process.env.PATH, XDG_STATE_HOME: "/owner/state", WIRECAT_STATE_DIR: "/owner/wirecat" }
    expect(probeRunLog(root, "bin.mjs", env)).toEqual({ kept: true })
  })
})
