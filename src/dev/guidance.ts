import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { parse } from "yaml"
import type { CommandsDocument } from "../commands/document.js"
import { type ArgumentInfo, type CommandInfo, flatten, type OptionInfo } from "../commands/registry.js"
import { fieldsHelp } from "../query/help.js"
import { GUIDANCE_CAPS, WCAT_LINE, WCAT_LINE_EXEMPT } from "../standards/guidance.js"

/** One file of a skill, read from the CLI's `skills/` folder; `path` is relative to the CLI's root. */
export interface SkillFile {
  /** `tg-cli`: the skill's folder name. */
  skill: string
  path: string
  text: string
}

export interface Skills {
  /** Each `skills/<name>/SKILL.md`. */
  main: SkillFile[]
  /** Each Markdown file under a skill's `references/`. */
  references: SkillFile[]
}

type Found = { target: string; message: string }

const isDir = (path: string) => existsSync(path) && statSync(path).isDirectory()

const markdownUnder = (root: string, at: string): string[] =>
  readdirSync(join(root, at), { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((entry) =>
      entry.isDirectory()
        ? markdownUnder(root, join(at, entry.name))
        : entry.name.endsWith(".md")
          ? [join(at, entry.name)]
          : [],
    )

/** Every skill under `<cwd>/skills`, or none when the CLI ships no skill. */
export const readSkills = (cwd: string): Skills => {
  const root = join(cwd, "skills")
  if (!isDir(root)) return { main: [], references: [] }
  const folders = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(root, entry.name, "SKILL.md")))
    .map((entry) => entry.name)
    .sort()
  const read = (skill: string, path: string): SkillFile => ({
    skill,
    path,
    text: readFileSync(join(cwd, path), "utf8"),
  })
  return {
    main: folders.map((skill) => read(skill, join("skills", skill, "SKILL.md"))),
    references: folders.flatMap((skill) =>
      isDir(join(root, skill, "references"))
        ? markdownUnder(cwd, join("skills", skill, "references")).map((path) => read(skill, path))
        : [],
    ),
  }
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/

const descriptionOf = (text: string): string | undefined => {
  const yaml = FRONTMATTER.exec(text)?.[1]
  if (yaml === undefined) return undefined
  try {
    const description = (parse(yaml) as { description?: unknown } | null)?.description
    return typeof description === "string" ? description.trim() : undefined
  } catch {
    return undefined
  }
}

const bytes = (text: string) => Buffer.byteLength(text, "utf8")
const linesOf = (text: string) => text.split("\n").length - (text.endsWith("\n") ? 1 : 0)
const number = (n: number) => n.toLocaleString("en-US")

export const skillDescriptionSize = (skills: Skills): Found[] =>
  skills.main.flatMap(({ path, text }) => {
    const description = descriptionOf(text)
    if (description === undefined) return [{ target: path, message: "no description in the frontmatter" }]
    // Characters, as the Agent Skills specification counts them: a Russian description is twice its length in bytes.
    const chars = [...description].length
    return chars > GUIDANCE_CAPS.skillDescriptionChars
      ? [
          {
            target: path,
            message: `description is ${number(chars)} characters; the cap is ${GUIDANCE_CAPS.skillDescriptionChars}: say what the skill does and when to use it`,
          },
        ]
      : []
  })

export const skillSize = (skills: Skills): Found[] =>
  skills.main.flatMap(({ path, text }) =>
    bytes(text) > GUIDANCE_CAPS.skillBytes
      ? [
          {
            target: path,
            message: `${number(bytes(text))} bytes; the cap is ${number(GUIDANCE_CAPS.skillBytes)}: move detail into references/ and link it`,
          },
        ]
      : [],
  )

const CONTENTS = /^#{1,3}\s+(contents|table of contents|содержание)\s*$/im

export const skillReferenceSize = (skills: Skills): Found[] =>
  skills.references.flatMap(({ path, text }) => {
    const problems = [
      ...(bytes(text) > GUIDANCE_CAPS.skillReferenceBytes
        ? [`${number(bytes(text))} bytes; the cap is ${number(GUIDANCE_CAPS.skillReferenceBytes)}: split it by topic`]
        : []),
      ...(linesOf(text) > GUIDANCE_CAPS.referenceContentsLines && !CONTENTS.test(text)
        ? [`${number(linesOf(text))} lines and no "Contents" heading: open it with a contents list`]
        : []),
    ]
    return problems.length > 0 ? [{ target: path, message: problems.join("; ") }] : []
  })

export const skillWcatLine = (skills: Skills, shipsManifest: boolean): Found[] =>
  shipsManifest
    ? skills.main
        .filter(({ skill, text }) => !WCAT_LINE_EXEMPT.includes(skill) && !text.includes(WCAT_LINE))
        .map(({ path }) => ({
          target: path,
          message: `no "${WCAT_LINE}": say that wcat searches this tool's data with every other source, and when to fall back`,
        }))
    : []

const NAMES_WCAT = /\bwcat\b/

/** The description, not SKILL.md, is what the agent picks a skill by: a skill that never names wcat wins the read. */
export const skillDescriptionWcat = (skills: Skills, shipsManifest: boolean): Found[] =>
  shipsManifest
    ? skills.main
        .filter(({ skill, text }) => {
          if (WCAT_LINE_EXEMPT.includes(skill)) return false
          const description = descriptionOf(text)
          return description !== undefined && !NAMES_WCAT.test(description)
        })
        .map(({ path }) => ({
          target: path,
          message:
            "the description never names wcat: say that reads and searches start with `wcat search all` and this tool's own search is the fallback",
        }))
    : []

export const firstScreenSize = (help: string | undefined): Found[] => {
  if (help === undefined) return []
  const size = bytes(help),
    lines = linesOf(help)
  return size > GUIDANCE_CAPS.firstScreenBytes || lines > GUIDANCE_CAPS.firstScreenLines
    ? [
        {
          target: "--help",
          message: `${number(size)} bytes and ${lines} lines; the cap is ${number(GUIDANCE_CAPS.firstScreenBytes)} bytes and ${GUIDANCE_CAPS.firstScreenLines} lines`,
        },
      ]
    : []
}

/** Commander's default help width when stdout is not a terminal, which is how an agent reads help. */
const WIDTH = 80
/** Commander leaves a description unwrapped when less than this is left beside the terms. */
const MIN_WRAP = 40
/** cli-core's query guide, the "Guide:" line under a list's fields. */
const QUERY_GUIDE = "https://github.com/WireCatLabs/cli-core/blob/main/docs/search/query-language.md"
/** cli-core's label column: `Returns:`, `Next usually:`, `Example:`. */
const LABEL = 15
/**
 * cli-core's "Returns" line: the entity, its first eight fields and where to read the rest. The fields are not in the
 * commands document; this is the width of eight of them, calibrated on 2,109 rendered screens of six CLIs.
 */
const RETURNS_FIELDS = 80
/** cli-core's "Next usually": three commands that take what this one returns, about 137 bytes as rendered. */
const NEXT_USUALLY = 140
/** The entities cli-core derives "Next usually" from (`ENTITY_KINDS` in its command help). */
const NEXT_KINDS = new Set([
  "message",
  "message_link",
  "chat",
  "contact",
  "member",
  "person",
  "task",
  "meeting",
  "meeting_details",
  "meeting_hit",
  "meeting_summary",
  "folder",
  "topic",
  "note",
  "document",
  "model",
])

const wrap = (text: string, width: number): string[] => {
  if (width < MIN_WRAP) return [text]
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = []
    let line = ""
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && line.length + 1 + word.length > width) {
        lines.push(line)
        line = word
      } else line = line ? `${line} ${word}` : word
    }
    return [...lines, line]
  })
}

const items = (rows: readonly (readonly [string, string])[], termWidth: number): string[] =>
  rows.flatMap(([term, description]) => {
    if (!description) return [`  ${term}`]
    const [first = "", ...rest] = wrap(description, WIDTH - termWidth - 4)
    return [`  ${term.padEnd(termWidth)}  ${first}`, ...rest.map((line) => `${" ".repeat(termWidth + 4)}${line}`)]
  })

const argumentTerm = (argument: ArgumentInfo) => {
  const name = `${argument.name}${argument.variadic ? "..." : ""}`
  return argument.required ? `<${name}>` : `[${name}]`
}

const optionText = (option: OptionInfo) => {
  const extra = [
    ...(option.choices ? [`choices: ${option.choices.map((one) => JSON.stringify(one)).join(", ")}`] : []),
    ...(option.default !== undefined && option.default !== false ? [`default: ${JSON.stringify(option.default)}`] : []),
  ]
  return extra.length > 0 ? `${option.description} (${extra.join(") (")})` : option.description
}

const section = (title: string, rows: readonly (readonly [string, string])[], termWidth: number) =>
  rows.length > 0 ? ["", title, ...items(rows, termWidth)] : []

/**
 * A command's `--help` as Commander and cli-core lay it out, from the commands document alone, so a CLI with hundreds
 * of commands is checked without running it once per command. Text a CLI adds to one command's help is not in the
 * document, so such a screen is longer than this says.
 */
export const estimateHelp = (cli: string, command: CommandInfo): { bytes: number; lines: number } => {
  const group = command.commands.length > 0
  const args = command.arguments.map(argumentTerm).join(" ")
  const argumentRows = command.arguments.map((one) => [one.name, one.description] as const)
  const optionRows = [
    ...command.options.map((one) => [one.flags, optionText(one)] as const),
    ["-h, --help", "display help for command"] as const,
  ]
  const commandRows = group
    ? [
        ...command.commands.map((child) => {
          const childArgs = child.arguments.map(argumentTerm).join(" ")
          const term = [
            child.name,
            ...(child.options.length > 0 ? ["[options]"] : []),
            ...(childArgs ? [childArgs] : []),
          ]
          return [term.join(" "), child.summary ?? child.description] as const
        }),
        ["help [command]", "display help for command"] as const,
      ]
    : []
  const termWidth = [...argumentRows, ...optionRows, ...commandRows].reduce(
    (widest, [term]) => Math.max(widest, term.length),
    0,
  )
  const shownFields =
    command.query?.backend === "native" ? command.query.fields.filter((field) => field.native) : command.query?.fields
  const runs = !group || command.runnable === true
  const examples = command.examples?.length ? command.examples : [`${cli} ${command.path.join(" ")}`]
  // A CLI with profiles puts `<profile>` after its name; one without is 10 bytes shorter than this.
  const lines = [
    `Usage: ${cli} <profile> ${command.path.join(" ")} [options]${group ? " [command]" : ""}${args ? ` ${args}` : ""}`,
    "",
    ...wrap(command.description, WIDTH),
    ...section("Arguments:", argumentRows, termWidth),
    ...section("Options:", optionRows, termWidth),
    ...section("Commands:", commandRows, termWidth),
    ...(command.query && shownFields?.length ? ["", ...fieldsHelp(command.query, QUERY_GUIDE).split("\n")] : []),
    ...(runs
      ? [
          "",
          ...(command.output
            ? [
                `${"Returns:".padEnd(LABEL)}${command.output.entity} — ${"x".repeat(RETURNS_FIELDS)}; every field: ${cli} commands info ${command.path.join(" ")}`,
              ]
            : []),
          ...examples.map((example, at) => `${(at === 0 ? "Example:" : "").padEnd(LABEL)}${example}`),
        ]
      : []),
  ]
  const next = runs && command.output && NEXT_KINDS.has(command.output.entity) ? NEXT_USUALLY : 0
  return {
    bytes: bytes(`${lines.join("\n")}\n`) + next,
    lines: lines.length + (next > 0 ? 3 : 0),
  }
}

export const helpCommandSize = (document: CommandsDocument): Found[] =>
  flatten(document.commands).flatMap((command) => {
    const { help_bytes: bytes, help_lines: lines } = command
    const measured = bytes !== undefined && lines !== undefined
    const size = measured ? { bytes, lines } : estimateHelp(document.cli, command)
    return size.bytes > GUIDANCE_CAPS.commandHelpBytes || size.lines > GUIDANCE_CAPS.commandHelpLines
      ? [
          {
            target: command.path.join(" "),
            message: `--help is ${measured ? "" : "about "}${number(size.bytes)} bytes and ${size.lines} lines; the cap is ${number(GUIDANCE_CAPS.commandHelpBytes)} bytes and ${GUIDANCE_CAPS.commandHelpLines} lines${command.commands.length > 0 ? ": list the children's sub-groups, not every child" : ": shorten option text, or move detail to the skill"}`,
          },
        ]
      : []
  })
