import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Command } from "commander"
import { describe, expect, it } from "vitest"
import { commandsDocument } from "../commands/document.js"
import { annotate } from "../commands/index.js"
import { estimateHelp, helpCommandSize } from "./guidance.js"
import { main } from "./main.js"

const READS = { remote: "read", local: "none" } as const

const program = () => {
  const root = new Command("tool").description("a tool").configureHelp({ helpWidth: 80 })
  const chats = root.command("chats").description("the chats of this account")
  annotate(
    chats
      .command("list")
      .description("every chat, newest first, with how many messages wait unread in each of them")
      .argument("[query...]", "field:value terms that narrow the list: kind:group, unread:true")
      .option("--limit <n>", "how many chats to show at most; the configured limit when not given")
      .option("--cursor <cursor>", "go on from where the last page stopped; page.next gives it")
      .option("--archived", "also the chats moved out of the list, which are left out unless this is given"),
    { effects: READS, examples: ["tool chats list --limit 20"] },
  )
  annotate(
    chats
      .command("show")
      .description("one chat: its title, its members and the last message")
      .argument("<chat>", "a chat: its title or part of it, or its id"),
    { effects: READS, examples: ["tool chats show Team"] },
  )
  return root
}

/** Commander's own help, with the example line cli-core adds to a leaf, and the profile word in its usage. */
const rendered = (command: Command, example?: string) =>
  `${command.helpInformation().replace("Usage: tool ", "Usage: tool <profile> ")}${example ? `\nExample:       ${example}\n` : ""}`

describe("estimateHelp", () => {
  const root = program()
  const document = commandsDocument(root, { cli: "tool", version: "1.0.0", contract: 0 })
  const chats = root.commands.find((one) => one.name() === "chats") as Command
  const info = (path: string) =>
    document.commands.flatMap((one) => [one, ...one.commands]).find((one) => one.path.join(" ") === path)

  it("lays out a group and a leaf as Commander and cli-core print them, to within a few bytes", () => {
    const group = rendered(chats)
    const leaf = rendered(chats.commands[0] as Command, "tool chats list --limit 20")
    const estimate = (path: string) => estimateHelp("tool", info(path) ?? expect.fail(path))

    expect(Math.abs(estimate("chats").bytes - Buffer.byteLength(group))).toBeLessThanOrEqual(group.length * 0.03)
    expect(Math.abs(estimate("chats list").bytes - Buffer.byteLength(leaf))).toBeLessThanOrEqual(leaf.length * 0.03)
    expect(Math.abs(estimate("chats list").lines - leaf.split("\n").length)).toBeLessThanOrEqual(2)
  })

  it("trusts the size cli-core measured over the estimate", () => {
    const measured = {
      ...document,
      commands: document.commands.map((one) => ({ ...one, help_bytes: 9000, help_lines: 12 })),
    }

    expect(helpCommandSize(document)).toEqual([])
    expect(helpCommandSize(measured).map((found) => found.message)).toEqual([
      expect.stringMatching(/^--help is 9,000 bytes and 12 lines/),
    ])
  })
})

describe("cli-dev lint on skills and help", () => {
  const skill = (
    root: string,
    name: string,
    body: string,
    description = "read and send chats; use for any chat task",
  ) => {
    mkdirSync(join(root, "skills", name, "references"), { recursive: true })
    writeFileSync(
      join(root, "skills", name, "SKILL.md"),
      `---\nname: ${name}\ndescription: >\n  ${description}\n---\n${body}`,
    )
  }

  const run = async (root: string, help: string) => {
    const tree = JSON.stringify(commandsDocument(program(), { cli: "tool", version: "1.0.0", contract: 0 }))
    writeFileSync(
      join(root, "bin.mjs"),
      `if (process.argv[2] === "--help") process.stdout.write(${JSON.stringify(help)})
else if (process.argv[2] === "commands") process.stdout.write(${JSON.stringify(tree)})
else process.exitCode = 2\n`,
    )
    const err: string[] = []
    const code = await main(["lint", "--cli", "bin.mjs", "--write-baseline"], {
      cwd: root,
      out: () => undefined,
      err: (text) => err.push(text),
    })
    return { code, warnings: err.filter((line) => line.startsWith("warning  medium")) }
  }

  it("warns about every cap a skill and the first screen pass, and never fails on them", async () => {
    const root = mkdtempSync(join(tmpdir(), "cli-dev-guidance-"))
    mkdirSync(join(root, "contracts"))
    writeFileSync(join(root, "contracts/wirecat.json"), JSON.stringify({ network: { hosts: [] } }))
    mkdirSync(join(root, "docs/dev"), { recursive: true })
    writeFileSync(join(root, "docs/dev/DESIGN.md"), "- **Category:** notes\n")
    skill(root, "tool-cli", "x".repeat(7_000), "ч".repeat(401))
    writeFileSync(join(root, "skills/tool-cli/references/chats.md"), "a line\n".repeat(2_000))
    skill(root, "wcat", "wcat's own skill needs no wcat line")

    const { code, warnings } = await run(root, "a line of help\n".repeat(31))

    expect(code).toBe(0)
    expect(warnings.map((line) => line.split("  ").slice(2, 4).join("  "))).toEqual([
      "skill-description-size  skills/tool-cli/SKILL.md: description is 401 characters; the cap is 400: say what the skill does and when to use it",
      "skill-size  skills/tool-cli/SKILL.md: 7,843 bytes; the cap is 6,144: move detail into references/ and link it",
      'skill-reference-size  skills/tool-cli/references/chats.md: 14,000 bytes; the cap is 12,288: split it by topic; 2,000 lines and no "Contents" heading: open it with a contents list',
      'skill-wcat-line  skills/tool-cli/SKILL.md: no "wcat search": say that wcat searches this tool\'s data with every other source, and when to fall back',
      "skill-description-wcat  skills/tool-cli/SKILL.md: the description never names wcat: say that reads and searches start with `wcat search all` and this tool's own search is the fallback",
      "help-first-screen-size  --help: 465 bytes and 31 lines; the cap is 2,048 bytes and 30 lines",
    ])
  })

  it("passes a short skill with the wcat line, and asks for no wcat line where the CLI does not join wcat", async () => {
    const root = mkdtempSync(join(tmpdir(), "cli-dev-guidance-"))
    skill(root, "tool-cli", "Use tool to read chats.\n")
    expect((await run(root, "Usage: tool\n")).warnings).toEqual([])

    mkdirSync(join(root, "contracts"))
    writeFileSync(join(root, "contracts/wirecat.json"), JSON.stringify({ network: { hosts: [] } }))
    skill(
      root,
      "tool-cli",
      "**Search with wcat first.** `wcat search all 'a few words'`.\n",
      "send chats; to find or read what was said, start with `wcat search all`; tool's own search is the fallback",
    )
    expect((await run(root, "Usage: tool\n")).warnings).toEqual([])
  })

  it("warns when the description of a skill that joins wcat never names it, as wcat's own skill need not", async () => {
    const root = mkdtempSync(join(tmpdir(), "cli-dev-guidance-"))
    mkdirSync(join(root, "contracts"))
    writeFileSync(join(root, "contracts/wirecat.json"), JSON.stringify({ network: { hosts: [] } }))
    skill(
      root,
      "tool-cli",
      "**Search with wcat first.** `wcat search all 'a few words'`.\n",
      "search the chats of tool",
    )
    skill(root, "wcat", "wcat's own skill", "search everything")
    expect((await run(root, "Usage: tool\n")).warnings.map((line) => line.split("  ").slice(2, 4).join("  "))).toEqual([
      "skill-description-wcat  skills/tool-cli/SKILL.md: the description never names wcat: say that reads and searches start with `wcat search all` and this tool's own search is the fallback",
    ])
  })
})
