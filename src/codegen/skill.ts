/**
 * The API part of a CLI's agent skill: `references/api.md`, a short index, and `references/api/api-<group>.md`, one
 * file per group of the operations (their `group`, else their first tag), so an agent loads only the group it needs
 * (`<cli> skill show api-<group>`). A group over the reference cap (WC-GUIDE-6) is cut into `api-<group>-<n>.md`
 * parts, runs of its commands in name order, and the index gives each part's first and last command. Each command,
 * its usage, arguments and flags come from the built program's command tree, as `--help` prints them; the manifest
 * adds only what the API says: the HTTP call, the effect, sign-in scopes, permission keys and paging.
 */
import type { CommandInfo, OptionInfo } from "../commands/registry.js"
import { flatten } from "../commands/registry.js"
import { GUIDANCE_CAPS } from "../standards/guidance.js"
import type { ManifestOperation } from "./manifest.js"
import type { GeneratedArtifact, Pagination } from "./model.js"
import { bindingLabel, kebab } from "./names.js"
import { CodegenError } from "./pipeline.js"

export interface ApiSkillOptions {
  /** The command word `skill show` runs under: `notion`. */
  cli: string
  /** The skill's folder, beside its SKILL.md: `skills/notion-cli`. */
  folder: string
  /**
   * The files already in that folder, relative to it, as `skillFiles` lists them: `skill show` finds a part by its
   * base name, so a hand-written `api-pages.md` elsewhere would hide the generated one.
   */
  files: readonly string[]
  /** The service, for the headings: `Notion`. */
  service: string
  operations: readonly ManifestOperation[]
  /** The SKILL.md beside these files, as text: an agent reaches them only through its link to `references/api.md`. */
  skill: string
  /** `describeProgram(createProgram())`: the generated commands carry `api_operation`. */
  commands: readonly CommandInfo[]
  banner: string
  /**
   * Told of each file left over the reference cap: an operation too large for a part of its own, or an index with
   * too many groups. The file is still written; `cli-dev lint` flags it too.
   */
  warn?: (message: string) => void
}

export const API_SKILL_INDEX = "references/api.md"
export const API_SKILL_GROUPS = "references/api"

const firstLine = (value: string | undefined) => (value ?? "").split(/\r\n|[\r\n\u2028\u2029]/)[0]?.trim() ?? ""

/**
 * Vendor text becomes instructions an agent follows: its first line only, HTML and every Markdown mark escaped, and
 * always after a label, so no heading, list, fence or link can start it.
 */
const text = (value: string | undefined): string =>
  firstLine(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/[\\`*_[\]~|]/g, "\\$&")

/** A code span; in a table cell `|` still ends the cell, so it is escaped there. */
const code = (value: string, cell = false) => {
  const plain = value.replace(/[\r\n\u2028\u2029]+/g, " ").replaceAll("`", "'")
  return `\`${cell ? plain.replaceAll("|", "\\|") : plain}\``
}

const pages = (pagination: Pagination): string => {
  const sent = (parameter: { in: string; name: string }) => `${code(parameter.name)} (${parameter.in})`
  const limit = "limit" in pagination && pagination.limit ? `; page size in ${sent(pagination.limit)}` : ""
  const items = pagination.items ? `; items in ${code(pagination.items)}` : ""
  const total = "total" in pagination && pagination.total ? `; the count of all in ${code(pagination.total)}` : ""
  switch (pagination.style) {
    case "cursor": {
      const more = pagination.hasMore ? `; ${code(pagination.hasMore)} is false on the last page` : ""
      return `cursor: send ${sent(pagination.cursor)}, read the next one from ${code(pagination.next)}${items}${more}${limit}`
    }
    case "offset":
      return `offset: send ${sent(pagination.offset)}, raised by the items read so far${items}${total}${limit}`
    case "page":
      return `page number: send ${sent(pagination.page)}, one more for each page${items}${total}${limit}`
    case "link":
      return `the answer's ${code(pagination.next)} is the next page's address${items}`
  }
}

const flagRow = (option: OptionInfo) =>
  `| ${code(option.flags, true)} | ${option.mandatory ? "yes" : "no"} | ${text(option.description)} |`

const section = (operation: ManifestOperation, command: CommandInfo): string[] => {
  const call = bindingLabel(operation.binding)
  const scopes = (operation.security ?? []).map((requirement) =>
    Object.entries(requirement)
      .map(([scheme, list]) => (list.length > 0 ? `${scheme} (${list.join(", ")})` : scheme))
      .join(" and "),
  )
  const lines = [
    `## ${code(command.usage)}`,
    "",
    `- What: ${text(operation.summary ?? command.summary ?? command.description) || operation.id}`,
    `- Call: ${code(call)}, effect: ${operation.effect}${operation.deprecated ? ", deprecated" : ""}`,
  ]
  if (scopes.length > 0) lines.push(`- Sign-in: ${scopes.map(text).join("; or ")}`)
  if (operation.permissions && operation.permissions.length > 0)
    lines.push(`- Permission keys: ${operation.permissions.map((permission) => code(permission.key)).join(", ")}`)
  if (operation.pagination) lines.push(`- Pages: ${pages(operation.pagination)}`)
  if (operation.request?.schema)
    lines.push(`- Body: ${code(operation.request.schema)}${operation.request.required ? ", required" : ""}`)
  if (command.arguments.length > 0) {
    lines.push("", "| Argument | Required | What |", "|---|---|---|")
    for (const argument of command.arguments)
      lines.push(
        `| ${code(argument.name, true)} | ${argument.required ? "yes" : "no"} | ${text(argument.description)} |`,
      )
  }
  if (command.options.length > 0) {
    lines.push("", "| Flag | Required | What |", "|---|---|---|")
    for (const option of command.options) lines.push(flagRow(option))
  }
  return [...lines, ""]
}

interface Section {
  operation: ManifestOperation
  lines: string[]
  /** Its line in the file's contents list. */
  entry: string
}

interface Part {
  name: string
  tag: string
  part?: { number: number; of: number }
  operations: ManifestOperation[]
  content: string
}

// Counted as `cli-dev lint` counts them, so a file the generator passes the lint passes too.
const bytes = (content: string) => Buffer.byteLength(content, "utf8")
const lineCount = (content: string) => content.split("\n").length - (content.endsWith("\n") ? 1 : 0)
const fits = (content: string) => bytes(content) <= GUIDANCE_CAPS.skillReferenceBytes

/** A file over the contents threshold opens with a contents list, so a partial read still shows what it holds. */
const file = (head: readonly string[], entries: readonly string[], body: readonly string[]) => {
  const join = (lines: readonly string[]) => lines.join("\n").replace(/\n+$/, "\n")
  const plain = join([...head, ...body])
  return lineCount(plain) > GUIDANCE_CAPS.referenceContentsLines
    ? join([...head, "## Contents", "", ...entries, "", ...body])
    : plain
}

/**
 * Throws `CodegenError` when an operation has no command or a generated command names no operation: a flag is
 * never taken from anywhere but the command tree. Sorted, and with no version or date, so `generate:check` holds.
 */
export const apiSkillFiles = (options: ApiSkillOptions): GeneratedArtifact[] => {
  const generated = flatten(options.commands).filter(
    (command) => command.origin === "generated" && command.api_operation,
  )
  const byOperation = new Map<string, CommandInfo>()
  const problems: string[] = []
  for (const command of generated) {
    const id = command.api_operation ?? ""
    const earlier = byOperation.get(id)
    if (earlier) problems.push(`${earlier.path.join(" ")} and ${command.path.join(" ")} both name operation ${id}`)
    byOperation.set(id, command)
  }
  const ids = new Set(options.operations.map((operation) => operation.id))
  const linked = /\]\(\s*(\.\/)?references\/api\.md(#[^)]*)?\s*\)/.test(options.skill.replace(/<!--[\s\S]*?-->/g, ""))
  const hidden = options.files.filter((file) => {
    const base = file.split("/").at(-1)?.replace(/\.md$/, "") ?? ""
    const ours = file === API_SKILL_INDEX || file.startsWith(`${API_SKILL_GROUPS}/`)
    return !ours && file.endsWith(".md") && (base === "api" || base.startsWith("api-"))
  })
  if (!linked) problems.push(`SKILL.md does not link ${API_SKILL_INDEX}`)
  for (const file of hidden) problems.push(`${file} would hide a generated part of the same name in skill show`)
  for (const operation of options.operations)
    if (!byOperation.has(operation.id)) problems.push(`operation ${operation.id} has no command in the program`)
  for (const command of generated)
    if (!ids.has(command.api_operation ?? ""))
      problems.push(`${command.path.join(" ")} names operation ${command.api_operation}, not in the manifest`)

  const groups = new Map<string, { tag: string; operations: ManifestOperation[] }>()
  for (const operation of options.operations) {
    // The skill's files follow the command groups where the manifest has them, so `api-contacts.md` holds `api contacts`.
    const tag = operation.group ?? operation.tags[0] ?? "untagged"
    const name = kebab(tag)
    const group = groups.get(name)
    if (!name) problems.push(`tag "${tag}" of ${operation.id} has no Latin letter or digit for a file name`)
    else if (group && group.tag !== tag)
      problems.push(`tags "${group.tag}" and "${tag}" both make the file api-${name}.md`)
    else if (group) group.operations.push(operation)
    else groups.set(name, { tag, operations: [operation] })
  }
  if (problems.length > 0) throw new CodegenError(problems)

  const parentPaths = new Set(generated.map((command) => command.path.slice(0, -1).join(" ")))
  const parents = flatten(options.commands).filter((command) => parentPaths.has(command.path.join(" ")))
  const commandOf = (operation: ManifestOperation) => byOperation.get(operation.id) as CommandInfo
  const program = options.cli
  const usage = (operation: ManifestOperation) => commandOf(operation).usage
  const leaf = (operation: ManifestOperation) => commandOf(operation).path.at(-1) ?? ""

  const parts: Part[] = []
  for (const name of [...groups.keys()].sort()) {
    const { tag, operations } = groups.get(name) as { tag: string; operations: ManifestOperation[] }
    // Code-unit order: a locale's collation would differ between machines and fail generate:check.
    const sorted = [...operations].sort((one, other) =>
      usage(one) < usage(other) ? -1 : usage(one) > usage(other) ? 1 : 0,
    )
    const sections = sorted.map((operation) => ({
      operation,
      lines: section(operation, commandOf(operation)),
      entry: `- ${code(leaf(operation))}`,
    }))
    const render = (run: readonly Section[], part?: number) =>
      file(
        [
          `<!-- ${options.banner} -->`,
          "",
          `# ${text(options.service)} API: ${text(tag)}${part ? `, part ${part}` : ""}`,
          "",
        ],
        run.map((one) => one.entry),
        run.flatMap((one) => one.lines),
      )
    const whole = render(sections)
    if (fits(whole)) {
      parts.push({ name, tag, operations: sorted, content: whole })
      continue
    }
    const runs: Section[][] = []
    let current: Section[] = []
    for (const one of sections) {
      if (current.length > 0 && !fits(render([...current, one], runs.length + 1))) {
        runs.push(current)
        current = []
      }
      current.push(one)
    }
    runs.push(current)
    for (const [at, run] of runs.entries())
      parts.push({
        name: `${name}-${at + 1}`,
        tag,
        part: { number: at + 1, of: runs.length },
        operations: run.map((one) => one.operation),
        content: render(run, at + 1),
      })
  }
  const seen = new Set<string>()
  const clashes: string[] = []
  for (const part of parts) {
    if (seen.has(part.name)) clashes.push(`a part of a large group and another group both make api-${part.name}.md`)
    seen.add(part.name)
  }
  if (clashes.length > 0) throw new CodegenError(clashes)
  const pathOf = (name: string) => `${options.folder}/${API_SKILL_GROUPS}/api-${name}.md`
  for (const part of parts)
    if (!fits(part.content))
      options.warn?.(
        `${pathOf(part.name)} is ${bytes(part.content)} bytes, over the cap of ${GUIDANCE_CAPS.skillReferenceBytes}: ` +
          `operation ${part.operations[0]?.id} alone is too large to split`,
      )

  const intro = [
    `<!-- ${options.banner} -->`,
    "",
    `# ${text(options.service)} API`,
    "",
    `Every operation of the ${text(options.service)} API this CLI offers is a command of its own. Read only the group`,
    `you need: ${code(`${program} skill show api-<group>`)} prints it, as does the file \`api/api-<group>.md\` beside`,
    "this one. Each command lists its usage and flags as `--help` prints them. A large group is cut into parts,",
    "runs of its commands in name order: read the part whose range holds the command.",
    "",
    "Effects: `read` changes nothing; `write` changes the service; `destructive` deletes or overwrites there.",
    "",
  ]
  const body: string[] = []
  const entries: string[] = []
  for (const parent of parents) {
    if (parent.options.length === 0) continue
    entries.push(`- Options of ${code(parent.usage)}`)
    body.push(`Options of ${code(parent.usage)} for every command under it:`, "", "| Flag | Required | What |")
    body.push("|---|---|---|")
    for (const option of parent.options) body.push(flagRow(option))
    body.push("")
  }
  entries.push("- [Groups](#groups)")
  body.push(
    "## Groups",
    "",
    "| Group | Read with | Commands | read | write | destructive |",
    "|---|---|---|---|---|---|",
  )
  for (const { name, tag, part, operations } of parts) {
    const count = (effect: string) => operations.filter((operation) => operation.effect === effect).length
    const first = operations[0] as ManifestOperation
    const last = operations.at(-1) as ManifestOperation
    const label = part
      ? `${text(tag)}, part ${part.number} of ${part.of}: ${code(leaf(first), true)} to ${code(leaf(last), true)}`
      : text(tag)
    body.push(
      `| ${label} | ${code(`${program} skill show api-${name}`, true)} | ${operations.length} | ${count("read")} | ` +
        `${count("write")} | ${count("destructive")} |`,
    )
  }
  const index = file(intro, entries, body)
  if (!fits(index))
    options.warn?.(
      `${options.folder}/${API_SKILL_INDEX} is ${bytes(index)} bytes, over the cap of ` +
        `${GUIDANCE_CAPS.skillReferenceBytes}: it lists ${parts.length} groups and parts`,
    )
  return [
    { path: `${options.folder}/${API_SKILL_INDEX}`, content: index },
    ...parts.map((part) => ({ path: pathOf(part.name), content: part.content })),
  ]
}
