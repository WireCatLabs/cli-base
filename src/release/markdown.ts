import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { parseDocument } from "yaml"

/** The prefixes of the owner's journal ids; a project adds its own (`CLI`, `MAX`, …). */
export const JOURNAL_IDS = ["NEED", "FIND", "BUG", "SEC", "PERF", "UX", "IDEA", "RISK", "DEBT", "ASK", "TASK"] as const

export const idPattern = (prefixes: readonly string[]) => new RegExp(`\\b(?:${prefixes.join("|")})-\\d+\\b`, "g")

const VERSION_HEADING = /^## (\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?) — (\d{2})\.(\d{2})\.(\d{4})$/

export type ChangelogRules = {
  /** The only `###` headings a section may have. */
  headings: readonly string[]
  /** The top section's title until it is dated, `Unreleased` or `Не выпущено`. */
  unreleased: string
  ids: readonly string[]
  /**
   * Sections at or below this version keep the `###` headings they were released with, repeats included: a
   * released section is never edited, so a check on it could only fail.
   */
  legacyHeadingsThrough?: string
}

const versionParts = (version: string) => {
  const [core = "", pre] = version.split("-", 2)
  return [...core.split(".").map(Number), pre === undefined ? 1 : 0]
}

const atOrBelow = (version: string, through: string) => {
  const a = versionParts(version)
  const b = versionParts(through)
  for (let i = 0; i < 4; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0)
  return true
}

/**
 * `release`: the top section must be `version`, and nothing may be left unreleased — a release
 * workflow builds its notes by matching `## <version> `, so a heading slightly off publishes empty
 * notes without an error.
 */
export const changelogProblems = (
  text: string,
  {
    version,
    release,
    headings,
    unreleased,
    ids,
    legacyHeadingsThrough,
  }: ChangelogRules & { version?: string; release: boolean },
) => {
  const problems: string[] = []
  const id = idPattern(ids)
  let section: string | undefined
  let subheadings = new Set<string>()
  let first = true
  let top = false
  let legacy = false
  if (legacyHeadingsThrough !== undefined && !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(legacyHeadingsThrough))
    problems.push(`legacyHeadingsThrough: "${legacyHeadingsThrough}" is not a version`)

  let emptyPending: string | undefined
  const closePending = () => {
    if (emptyPending)
      problems.push(`${emptyPending}: "${unreleased}" has no entries — remove the heading until there is one`)
    emptyPending = undefined
  }

  text.split("\n").forEach((line, index) => {
    const where = `CHANGELOG.md:${index + 1}`
    if (line.startsWith("## ")) {
      closePending()
      section = line.slice(3)
      subheadings = new Set()
      top = first
      legacy = false
      if (section === unreleased) {
        if (release) problems.push(`${where}: "${unreleased}" is left — date it as ${version} before releasing`)
        else if (!first) problems.push(`${where}: "${unreleased}" must be the top section`)
        if (!release) emptyPending = where
      } else {
        const found = VERSION_HEADING.exec(line)
        if (!found) problems.push(`${where}: "${line}" is not "## <version> — DD.MM.YYYY"`)
        else {
          const [, heading = "", day, month] = found
          legacy = legacyHeadingsThrough !== undefined && atOrBelow(heading, legacyHeadingsThrough)
          if (Number(day) < 1 || Number(day) > 31 || Number(month) < 1 || Number(month) > 12)
            problems.push(`${where}: "${line}" has no such date`)
          if (release && first && heading !== version)
            problems.push(`${where}: the top section is ${heading}, package.json says ${version}`)
        }
      }
      first = false
      return
    }
    if (line.trim() !== "" && !line.startsWith("#")) emptyPending = undefined
    if (line.startsWith("### ") && !legacy) {
      const heading = line.slice(4)
      if (!headings.includes(heading)) problems.push(`${where}: "${heading}" is not one of: ${headings.join(", ")}`)
      if (subheadings.has(heading)) problems.push(`${where}: "${heading}" twice in "${section}"`)
      subheadings.add(heading)
    }
    // Only the top section: released ones are frozen, and older ones in several CLIs still have such entries.
    if (top && !legacy && subheadings.size === 0 && /^[-*] /.test(line))
      problems.push(
        `${where}: an entry under no "###" heading in "${section}" — put it under one of: ${headings.join(", ")}`,
      )
    for (const found of line.match(id) ?? []) problems.push(`${where}: internal id ${found} — say what changed instead`)
  })
  closePending()

  if (release && first) problems.push(`CHANGELOG.md: no section for ${version}`)
  return problems
}

/**
 * GitHub's heading anchor: lower case, only letters, digits, `-`, `_` and spaces kept, spaces to `-`. An HTML tag is
 * dropped, but `<…>` inside a code span is text: `v<version>` gives `vversion`.
 */
export const slug = (heading: string) =>
  heading
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .split(/(`[^`]*`)/)
    .map((part) => (part.startsWith("`") ? part : part.replace(/<[^>]+>/g, "")))
    .join("")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\-_ ]/gu, "")
    .replace(/ /g, "-")

export const withoutCode = (text: string) =>
  text
    .replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, (block) => block.replace(/[^\n]/g, " "))
    .replace(/`[^`\n]*`/g, (span) => " ".repeat(span.length))

// Headings are read from the raw text, so code inside a heading still counts toward its anchor.
const anchorsOf = (text: string) => {
  const raw = text.split("\n")
  const anchors = new Set<string>()
  const counts = new Map<string, number>()
  withoutCode(text)
    .split("\n")
    .forEach((masked, index) => {
      if (!/^#{1,6} /.test(masked)) return
      const heading = /^#{1,6} (.+?)\s*#*\s*$/.exec(raw[index] ?? "")?.[1]
      if (heading === undefined) return
      const base = slug(heading)
      const seen = counts.get(base) ?? 0
      counts.set(base, seen + 1)
      anchors.add(seen === 0 ? base : `${base}-${seen}`)
    })
  for (const [, name = ""] of text.matchAll(/<a\s+(?:name|id)="([^"]+)"/g)) anchors.add(name)
  return anchors
}

/**
 * Every `.md` under `directory`, not descending into a directory named in `skip`, nor into one with its own `.git`:
 * a worktree or clone inside the checkout is another branch's files, and its broken links are not this one's.
 */
export const markdownFiles = (directory: string, skip: ReadonlySet<string> = new Set()): string[] =>
  existsSync(directory)
    ? readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        if (skip.has(entry.name)) return []
        const path = join(directory, entry.name)
        // stat, not the entry's own type: Claude Code's sandbox mounts character devices over names
        // like .claude/loop.md, and the directory listing still reports what lies underneath.
        const stats = statSync(path, { throwIfNoEntry: false })
        if (entry.isDirectory() && stats?.isDirectory())
          return existsSync(join(path, ".git")) ? [] : markdownFiles(path, skip)
        return stats?.isFile() && entry.name.endsWith(".md") ? [path] : []
      })
    : []

export type DocsRules = {
  /** Absolute paths; a missing one is passed over. */
  files: readonly string[]
  ids: readonly string[]
  /** A page a user reads, by its path relative to `root`: no correction mark, struck-out text or id. */
  userPage?: (name: string) => boolean
  correction?: RegExp
  /** A link not to follow — a private or sibling checkout that CI does not have. */
  skipLink?: (target: string, destination: string) => boolean
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/

/**
 * A page header YAML refuses: an agent that parses a skill's header refuses the skill, and wirecat.dev's sync stops on
 * it. wordpress-cli 0.1.0 shipped `description: … site: posts …` unquoted, and every other check passed (BUG-789).
 */
export const frontmatterProblems = (name: string, text: string): string[] => {
  const header = FRONTMATTER.exec(text)?.[1]
  if (header === undefined) return []
  return parseDocument(header).errors.map(
    (error) =>
      `${name}:${(error.linePos?.[0].line ?? 0) + 1}: the header is not valid YAML: ${error.message.split("\n")[0]}`,
  )
}

const HYPE =
  /\b(?:excited|thrilled|game[- ]changers?|seamless(?:ly)?|powerful|robust|supercharg(?:e|es|ed|ing)|elevat(?:e|es|ed|ing)|leverag(?:e|es|ed|ing)|delv(?:e|es|ed|ing)|effortless(?:ly)?|revolutioni[sz](?:e|es|ed|ing)|in today's world|whether you're an?|say goodbye to|gone are the days)\b/gi

// A `;` in a URL, an attribute or an entity such as `&nbsp;` is not prose, and neither is a comment.
const withoutMarkup = (text: string) =>
  withoutCode(text)
    .replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, " "))
    .replace(/\]\([^)\n]*\)|="[^"\n]*"|&#?\w+;|<https?:[^>\s]*>|\bhttps?:\/\/\S+/g, (part) => " ".repeat(part.length))

/**
 * WC-DOC-25: a README's prose has no long dash, no semicolon and no hype word. Code is exempt, and so is a table row
 * that starts with a command in a code span.
 */
export const voiceProblems = (name: string, text: string): string[] => {
  const raw = text.split("\n")
  return withoutMarkup(text)
    .split("\n")
    .flatMap((line, index) => {
      if (/^\s*\|\s*`/.test(raw[index] ?? "")) return []
      const where = `${name}:${index + 1}`
      const found: string[] = []
      if (/[—–]/.test(line)) found.push(`${where}: a long dash: use a full stop, a comma or " - "`)
      if (line.includes(";")) found.push(`${where}: a semicolon: use a full stop, a comma or "and"`)
      for (const [word] of line.matchAll(HYPE)) found.push(`${where}: "${word}" is a hype word: say what it does`)
      return found
    })
}

// Any scope: a CLI made outside WireCat with `new --preset generic` publishes under its own.
const STANDARD_INSTALL =
  /^pnpm add -g ((?:@?[\w.-]+\/?[\w.-]* )*@?[\w.-]+\/?[\w.-]*)\s+# (?:or|или): npm install -g (.+)$/
const INSTALL = /^(?:pnpm add|npm install|npm i|yarn global add|bun add)\s+(?:-g|--global)\b/

/**
 * WC-DOC-26: the first global install a CLI's README shows is the standard line, pnpm first and npm beside it, in a
 * code block: `pnpm add -g @wirecat/x-cli   # or: npm install -g @wirecat/x-cli` (`# или:` in Russian), whatever the
 * package's scope.
 */
export const installBlockProblems = (name: string, text: string, pkg: string): string[] => {
  const masked = withoutCode(text).split("\n")
  const lines = text.split("\n")
  const index = lines.findIndex((line) => INSTALL.test(line.trim()) && line.includes(pkg))
  const standard = `pnpm add -g ${pkg}   # or: npm install -g ${pkg}`
  if (index === -1) return [`${name}: no install command for ${pkg}: add "${standard}" to the quick start`]
  const line = (lines[index] ?? "").trim()
  const found = STANDARD_INSTALL.exec(line)
  const inCode = (masked[index] ?? "").trim() === ""
  if (inCode && found && found[1] === found[2]?.trim() && found[1]?.split(" ").includes(pkg)) return []
  return [`${name}:${index + 1}: the first install command is not the standard line in a code block: "${standard}"`]
}

/**
 * The README checks for the repository at `root`: the voice for every README, and the install line only for a WireCat
 * CLI, which is the one with a `contracts/wirecat.json` manifest. A library or kit follows WC-DOC-23 instead.
 */
export const readmeProblems = (root: string): string[] => {
  const readme = join(root, "README.md")
  if (!existsSync(readme)) return []
  const text = readFileSync(readme, "utf8")
  const problems = voiceProblems("README.md", text)
  if (!existsSync(join(root, "contracts", "wirecat.json"))) return problems
  const { name } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { name?: string }
  return name ? [...problems, ...installBlockProblems("README.md", text, name)] : problems
}

export const docsProblems = (
  root: string,
  { files, ids, userPage = () => false, correction = /correction \d{4}/i, skipLink = () => false }: DocsRules,
) => {
  const id = idPattern(ids)
  const cache = new Map<string, Set<string>>()
  const anchors = (path: string) => {
    let found = cache.get(path)
    if (!found) {
      found = anchorsOf(readFileSync(path, "utf8"))
      cache.set(path, found)
    }
    return found
  }

  const problems: string[] = []
  for (const path of files.filter((file) => existsSync(file))) {
    const name = relative(root, path)
    const user = userPage(name)
    problems.push(...frontmatterProblems(name, readFileSync(path, "utf8")))
    withoutCode(readFileSync(path, "utf8"))
      .split("\n")
      .forEach((line, index) => {
        const where = `${name}:${index + 1}`
        for (const [, target] of line.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
          if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) continue
          const [file = "", anchor] = decodeURIComponent(target).split("#")
          const destination = file === "" ? path : resolve(dirname(path), file)
          if (skipLink(file, destination)) continue
          if (!existsSync(destination)) {
            problems.push(`${where}: link to ${file} — no such file`)
            continue
          }
          if (
            anchor &&
            destination.endsWith(".md") &&
            statSync(destination).isFile() &&
            !anchors(destination).has(anchor)
          )
            problems.push(`${where}: link to ${file}#${anchor} — no such heading`)
        }

        if (!user) return
        if (correction.test(line)) problems.push(`${where}: a correction mark on a user page`)
        if (line.includes("~~")) problems.push(`${where}: struck-out text on a user page`)
        for (const found of line.match(id) ?? []) problems.push(`${where}: internal id ${found} on a user page`)
      })
  }
  return problems
}
