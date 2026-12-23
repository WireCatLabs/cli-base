/**
 * `cli-dev ready`: is this CLI ready to release? It runs the CLI's own scripts for each check in a fixed order and
 * reports what each one proves. A row is verified only by a script that passed, or by a live-check record of exactly
 * this code; nothing is inferred, and a script that is missing proves nothing.
 */
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs"
import { createRequire } from "node:module"
import { join, relative } from "node:path"
import { parseArgs } from "node:util"
import { packageVersion } from "../release/index.js"
import { MANIFEST_FILE } from "../wcat/manifest.js"
import { LIVE_FILE, liveCheckProblems, parseLiveRecords, renumberedRecord } from "./conformance.js"
import type { Shell } from "./land.js"
import type { VitestReport } from "./slow-tests.js"

interface DevIo {
  cwd: string
  out: (text: string) => void
  err: (text: string) => void
}

export type ReadyStatus = "verified" | "partially" | "not verified" | "unsupported"

export interface ReadyRow {
  id: string
  title: string
  status: ReadyStatus
  /** A passing script, a test file that runs a contract, a live-check record's line; why a row is not verified. */
  evidence: string[]
  /** The one thing to do for this row, when it is not verified. */
  fix?: string
}

export interface ReadyReport {
  category?: string
  kinds?: string[]
  rows: ReadyRow[]
  /** The fix of the first row that has one; a row partially verified only by excepted contracts has none. */
  next?: string
}

/**
 * cli-core's contracts for each category `new` writes into `docs/dev/DESIGN.md`, by its value or its label. A
 * category without contracts has none to run; one not listed here is unknown, never "none".
 */
const CATEGORY_CONTRACTS: { names: string[]; contracts: string[] }[] = [
  {
    names: ["crm", "crm (sales: deals, contacts, companies)"],
    contracts: ["crmSourceContract", "crmSyncContract", "crmWriteContract"],
  },
  {
    names: ["files", "files and documents"],
    contracts: ["documentCommandsContract", "documentSourceContract"],
  },
  {
    names: ["calendar"],
    contracts: ["calendarSourceContract", "calendarSyncContract", "calendarWriterContract"],
  },
  { names: ["mail"], contracts: ["mailSourceContract", "mailSyncContract"] },
  {
    names: ["meetings"],
    contracts: [
      "recordingTransferStorageContract",
      "recordingSyncCheckpointStoreContract",
      "eventStoreContract",
      "meetingManagementContract",
      "meetingTranscriptStoreContract",
    ],
  },
  {
    names: ["tracker", "issue tracker (issues, projects, teams)"],
    contracts: ["trackerSourceContract", "trackerWriteContract"],
  },
  {
    names: ["content", "blog or site content (posts, pages, tags)"],
    contracts: ["contentSourceContract", "contentSyncContract", "contentWriteContract"],
  },
  { names: ["messenger"], contracts: ["contractCases", "syncAfterInstallCases", "serveEventCases"] },
  { names: ["notes"], contracts: [] },
  // Its contracts are those of the `code` kind.
  { names: ["code", "code host (pull requests, reviews, releases)"], contracts: [] },
]

/** Contracts only a CLI with one of these commands runs: slack-cli has no `serve`. */
const COMMAND_CONTRACTS: Record<string, string[]> = {
  syncAfterInstallCases: ["messages sync", "sync"],
  serveEventCases: ["serve"],
}

/** The form for an adapter described by a manifest runs the same cases. */
const MANIFEST_FORMS: Record<string, string> = { trackerWriteContract: "trackerManifestWriteContract" }

/** cli-core's kinds, by the category cli-template's `new` gives each; `code` has its own contracts below. */
const KIND_CATEGORIES: Record<string, string> = {
  messages: "messenger",
  mail: "mail",
  notes: "notes",
  documents: "files",
  meetings: "meetings",
  events: "calendar",
  crm: "crm",
  tracker: "tracker",
}

/**
 * Required of a `code` CLI only once its installed cli-core exports them, so a CLI built before the code domain is not
 * held back. The code-domain design puts them in their own `/code/testing` entry; the shared `/testing` is read too.
 */
const CODE_CONTRACTS = ["codeSourceContract", "codeSyncContract"]
const TESTING_ENTRY = "@wirecat/cli-core/testing"
const CODE_ENTRIES = ["@wirecat/cli-core/code/testing", TESTING_ENTRY]

const DESIGN = "docs/dev/DESIGN.md"

export const designCategory = (design: string): string | undefined =>
  design.match(/^\s*[-*]\s*\*\*Category:\*\*\s*(.+?)\s*$/im)?.[1]

/**
 * Every kind of record the CLI's source gives, from DESIGN.md's `- **Kinds:** tracker, documents` line, beside its one
 * category: linear-cli's sign-in holds a tracker's issues and documents.
 */
export const designKinds = (design: string): string[] =>
  (design.match(/^\s*[-*]\s*\*\*Kinds:\*\*\s*(.+?)\s*$/im)?.[1] ?? "")
    .split(",")
    .map((kind) => kind.trim().toLowerCase())
    .filter(Boolean)

/** The names the CLI's installed cli-core exports from these entries; `undefined` when none of them resolves. */
const coreExports = (cwd: string, entries: readonly string[]): Set<string> | undefined => {
  const require = createRequire(join(cwd, "package.json"))
  const bundles = entries.flatMap((entry) => {
    try {
      return [readFileSync(require.resolve(entry), "utf8")]
    } catch {
      return []
    }
  })
  if (bundles.length === 0) return undefined
  const names = bundles.flatMap((bundle) =>
    [...bundle.matchAll(/export\s*\{([^}]*)\}/g)].flatMap(([, list]) =>
      (list ?? "").split(",").map(
        (one) =>
          one
            .trim()
            .split(/\s+as\s+/)
            .at(-1) ?? "",
      ),
    ),
  )
  return new Set(names)
}

const testFiles = (cwd: string, folder: string): string[] => {
  const root = join(cwd, folder)
  if (!existsSync(root)) return []
  const found: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === "node_modules" || name.startsWith(".")) continue
      const path = join(dir, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (/\.test\.[cm]?[jt]sx?$/.test(name)) found.push(path)
    }
  }
  walk(root)
  return found.sort()
}

interface ContractCall {
  file: string
  line: number
  contract: string
}

const contractCalls = (cwd: string, contracts: readonly string[]): ContractCall[] =>
  ["src", "test"].flatMap((folder) =>
    testFiles(cwd, folder).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((text, index) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(text)) return []
          const contract = contracts.find((name) =>
            new RegExp(`\\b(${[name, MANIFEST_FORMS[name]].filter(Boolean).join("|")})\\s*[(<]`).test(text),
          )
          return contract ? [{ file, line: index + 1, contract }] : []
        }),
    ),
  )

/**
 * A call in the source proves nothing until the test run shows it ran: the file's tests in vitest's report, at least
 * one passed and none skipped, so a call under `describe.skip` or outside the vitest config does not count. Only
 * `contractCases` may skip, for an optional method the adapter lacks, and from inside the test: vitest gives such a
 * test a duration, and `it.skip` none.
 */
const ranInReport = (report: VitestReport | undefined, { file, contract }: ContractCall): string | undefined => {
  const result = report?.testResults.find((entry) => entry.name === file)
  if (!result) return "not in the test run's report"
  const tests = result.assertionResults
  const skipped = tests.filter(
    ({ status, duration }) =>
      (status === "skipped" && !(contract === "contractCases" && duration !== undefined)) ||
      status === "pending" ||
      status === "todo",
  )
  if (skipped.length > 0) return `${skipped.length} of its tests skipped`
  return tests.some(({ status }) => status === "passed") ? undefined : "no test of it passed"
}

const lastLines = (out: string, count = 3) =>
  out
    .split("\n")
    .map((line) => line.trimEnd())
    .filter(Boolean)
    .slice(-count)
    .join(" | ")

interface ScriptRun {
  script: string
  passed: boolean
  missing?: boolean
  evidence: string
}

const runScript = (
  io: DevIo,
  shell: Shell,
  scripts: Record<string, string>,
  script: string,
  extra: readonly string[] = [],
): ScriptRun => {
  if (scripts[script] === undefined)
    return { script, passed: false, missing: true, evidence: `no "${script}" script in package.json` }
  io.err(`ready: pnpm ${script}`)
  {
    const result = shell.run("pnpm", ["run", "--silent", script, ...extra])
    return result.ok
      ? { script, passed: true, evidence: `pnpm ${script}: passed` }
      : { script, passed: false, evidence: `pnpm ${script}: failed — ${lastLines(result.out) || "no output"}` }
  }
}

const scriptRow = (id: string, title: string, runs: readonly ScriptRun[], extra: string[] = []): ReadyRow => {
  const passed = runs.filter((run) => run.passed).length
  const failed = runs.find((run) => !run.passed)
  const status: ReadyStatus = passed === runs.length ? "verified" : passed > 0 ? "partially" : "not verified"
  return {
    id,
    title,
    status,
    evidence: [...runs.map((run) => run.evidence), ...extra],
    ...(failed
      ? {
          fix: failed.missing
            ? `add the "${failed.script}" script from @wirecat/cli-template, then run cli-dev ready again`
            : `pnpm ${failed.script}, and fix what it reports`,
        }
      : {}),
  }
}

/** `[{ "contract": "crmSyncContract", "reason": "…" }]`: a category contract this CLI does not run, and why. */
const EXCEPTIONS = "lint/contract-exceptions.json"

const contractExceptions = (cwd: string): { entries: { contract: string; reason: string }[]; problems: string[] } => {
  const path = join(cwd, EXCEPTIONS)
  if (!existsSync(path)) return { entries: [], problems: [] }
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"))
  } catch (error) {
    return { entries: [], problems: [`is not valid JSON: ${error instanceof Error ? error.message : error}`] }
  }
  if (!Array.isArray(parsed)) return { entries: [], problems: ['is not a list of { "contract", "reason" }'] }
  const entries: { contract: string; reason: string }[] = []
  const problems: string[] = []
  parsed.forEach((entry: unknown, index) => {
    if (!isRecord(entry) || typeof entry.contract !== "string" || !entry.contract) {
      problems.push(`entry ${index + 1} is not { "contract", "reason" }`)
      return
    }
    if (entries.some((seen) => seen.contract === entry.contract)) problems.push(`${entry.contract} is listed twice`)
    entries.push({ contract: entry.contract, reason: typeof entry.reason === "string" ? entry.reason.trim() : "" })
  })
  return { entries, problems }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const CATEGORY_NAMES = CATEGORY_CONTRACTS.flatMap((entry) => entry.names)

const contractsOf = (name: string): readonly string[] | undefined =>
  CATEGORY_CONTRACTS.find((entry) => entry.names.includes(name.toLowerCase()))?.contracts

/** The kinds' contracts, `code`'s as far as the installed cli-core exports them, and a note on what is not required. */
const kindContracts = (cwd: string, kinds: readonly string[]): { contracts: string[]; notes: string[] } => {
  const contracts = kinds.flatMap((kind) => contractsOf(KIND_CATEGORIES[kind] ?? "") ?? [])
  if (!kinds.includes("code")) return { contracts, notes: [] }
  const exported = coreExports(cwd, CODE_ENTRIES)
  if (!exported) return { contracts, notes: [`code: could not resolve ${CODE_ENTRIES.join(" or ")} from ${cwd}`] }
  const missing = CODE_CONTRACTS.filter((contract) => !exported.has(contract))
  return {
    contracts: [...contracts, ...CODE_CONTRACTS.filter((contract) => exported.has(contract))],
    notes: missing.length > 0 ? [`code: the installed cli-core exports no ${missing.join(", ")} yet`] : [],
  }
}

/** The first words of each command in the committed manifest, which `contracts:check` or `generate:check` keeps current. */
const manifestCommands = (cwd: string): string[] => {
  const path = join(cwd, MANIFEST_FILE)
  if (!existsSync(path)) return []
  const { commands } = JSON.parse(readFileSync(path, "utf8")) as { commands?: { path: string[] }[] }
  return (commands ?? []).map((command) => command.path.join(" "))
}

/** Whether this CLI has the command a contract is about, and its installed cli-core has the contract. */
const fitting = (cwd: string, contracts: readonly string[]): { contracts: string[]; notes: string[] } => {
  if (!contracts.some((contract) => COMMAND_CONTRACTS[contract])) return { contracts: [...contracts], notes: [] }
  const commands = manifestCommands(cwd)
  const exported = coreExports(cwd, [TESTING_ENTRY])
  const wanted = contracts.filter(
    (contract) => COMMAND_CONTRACTS[contract]?.some((path) => commands.includes(path)) ?? true,
  )
  const missing = wanted.filter((contract) => COMMAND_CONTRACTS[contract] && exported?.has(contract) === false)
  return {
    contracts: wanted.filter((contract) => !missing.includes(contract)),
    notes: missing.length > 0 ? [`the installed cli-core exports no ${missing.join(", ")} yet`] : [],
  }
}

interface ContractPlan {
  /** The category and kinds, quoted, for a message. */
  named: string
  contracts: string[]
  notes: string[]
  calls: ContractCall[]
}

/** The contracts this CLI must run and where its tests call them, or why its DESIGN.md does not say. */
const contractPlan = (cwd: string, design: string): ContractPlan | { problem: string; fix: string } => {
  const category = designCategory(design)
  const kinds = [...new Set(designKinds(design))]
  const ofCategory = category ? contractsOf(category) : undefined
  if (!category || !ofCategory)
    return {
      problem: category
        ? `"${category}" in ${DESIGN} is no category new writes`
        : `no "- **Category:**" line in ${DESIGN}`,
      fix: `name the category in ${DESIGN} as one of ${CATEGORY_NAMES.join(", ")}`,
    }
  const unknown = kinds.filter((kind) => kind !== "code" && KIND_CATEGORIES[kind] === undefined)
  if (unknown.length > 0)
    return {
      problem: `kinds in ${DESIGN} that cli-core has not: ${unknown.join(", ")}`,
      fix: `name the kinds in ${DESIGN} as ones of ${[...Object.keys(KIND_CATEGORIES), "code"].join(", ")}`,
    }
  const ofKinds = kindContracts(cwd, /^code\b/i.test(category) ? [...kinds, "code"] : kinds)
  const { contracts, notes } = fitting(cwd, [...new Set([...ofCategory, ...ofKinds.contracts])])
  return {
    named: [category, ...kinds].map((name) => `"${name}"`).join(", "),
    contracts,
    notes: [...ofKinds.notes, ...notes],
    calls: contractCalls(cwd, contracts),
  }
}

/** The plan's contracts that are not in `done`, by whether an exception with a reason covers each, and bad exceptions. */
const contractGaps = (cwd: string, { named, contracts }: ContractPlan, done: ReadonlySet<string>) => {
  const { entries, problems } = contractExceptions(cwd)
  const reasonOf = (contract: string) => entries.find((entry) => entry.contract === contract)?.reason
  const notDone = contracts.filter((contract) => !done.has(contract))
  return {
    excepted: notDone.flatMap((contract) => {
      const reason = reasonOf(contract)
      return reason ? [{ contract, reason }] : []
    }),
    missing: notDone.filter((contract) => !reasonOf(contract)),
    wrong: [
      ...problems,
      ...entries.filter((entry) => !entry.reason).map((entry) => `${entry.contract} has no reason`),
      ...entries
        .filter((entry) => !contracts.includes(entry.contract))
        .map((entry) => `${entry.contract} is no contract of ${named}`),
      ...entries.filter((entry) => done.has(entry.contract)).map((entry) => `${entry.contract} runs now`),
    ],
  }
}

/**
 * What `cli-dev lint` fails on in every pull request: a contract of the CLI's category that no test file calls and no
 * exception covers. It reads files only; that the called cases ran is `ready`'s to prove.
 */
export const contractProblems = (cwd: string): string[] => {
  const design = readDesign(cwd)
  // `new` writes `other: …` for a service of no shared category, so there is no contract to ask for.
  if (/^other:/i.test(designCategory(design) ?? "")) return []
  const plan = contractPlan(cwd, design)
  if ("problem" in plan) return [`contracts: ${plan.problem}; ${plan.fix}`]
  const { missing, wrong } = contractGaps(cwd, plan, new Set(plan.calls.map((call) => call.contract)))
  return [
    ...missing.map(
      (contract) =>
        `contracts: no test calls cli-core's ${contract}, a contract of ${plan.named} (WC-TEST-21): ` +
        `run it in a test, or except it in ${EXCEPTIONS} with its reason`,
    ),
    ...wrong.map((problem) => `contracts: ${EXCEPTIONS}: ${problem}`),
  ]
}

const readDesign = (cwd: string) => (existsSync(join(cwd, DESIGN)) ? readFileSync(join(cwd, DESIGN), "utf8") : "")

const contractsRow = (
  cwd: string,
  design: string,
  runs: readonly ScriptRun[],
  report: VitestReport | undefined,
): ReadyRow => {
  const id = "contracts"
  const title = "Tests and category contracts"
  const again = ", then run cli-dev ready again"
  const plan = contractPlan(cwd, design)
  if ("problem" in plan)
    return {
      id,
      title,
      status: "not verified",
      evidence: [plan.problem, ...runs.map((run) => run.evidence)],
      fix: `${plan.fix}${again}`,
    }
  const { named, contracts, notes, calls } = plan
  if (contracts.length === 0)
    return scriptRow(id, title, runs, [`cli-core has no category contract for ${named}`, ...notes])
  const evidence = calls.map((call) => {
    const notRun = ranInReport(report, call)
    return `${relative(cwd, call.file)}:${call.line} calls ${call.contract}${notRun ? ` — not counted: ${notRun}` : ""}`
  })
  const ran = new Set(calls.filter((call) => ranInReport(report, call) === undefined).map((call) => call.contract))
  const { excepted, missing, wrong } = contractGaps(cwd, plan, ran)
  const row = scriptRow(id, title, runs, [
    ...evidence,
    ...notes,
    ...excepted.map(({ contract, reason }) => `not run, excepted in ${EXCEPTIONS}: ${contract} — ${reason}`),
    ...(missing.length > 0 ? [`not run: ${missing.join(", ")}`] : []),
    ...wrong.map((problem) => `${EXCEPTIONS}: ${problem}`),
  ])
  if (row.fix) return row
  if (wrong.length > 0) return { ...row, status: "not verified", fix: `correct ${EXCEPTIONS}: ${wrong[0]}${again}` }
  if (missing.length > 0)
    return {
      ...row,
      status: ran.size > 0 ? "partially" : "not verified",
      fix: `run cli-core's ${missing[0]} in a test (testing.md), or except it in ${EXCEPTIONS} with its reason${again}`,
    }
  // Every contract excepted leaves the row checking nothing.
  if (ran.size === 0)
    return {
      ...row,
      status: "not verified",
      fix: `run at least one of ${contracts.join(", ")} in a test (testing.md)${again}`,
    }
  // An exception is a known gap, not a check that passed; it needs no fix, so it does not hold back `next`.
  return excepted.length > 0 ? { ...row, status: "partially" } : row
}

const liveRow = (cwd: string, shell: Shell, version: string): ReadyRow => {
  const title = "Live check against the service"
  const record = `cli-dev live record --script <its script>`
  // cli-template's own repository has no service to check (WC-REL-17's exception); `new` never copies kit/.
  if (existsSync(join(cwd, "kit")))
    return { id: "live", title, status: "unsupported", evidence: ["kit/ exists: cli-template has no service to check"] }
  const text = existsSync(join(cwd, LIVE_FILE)) ? readFileSync(join(cwd, LIVE_FILE), "utf8") : ""
  const lines = text.split("\n")
  const lineOf = (wanted: string) => {
    const index = lines.findLastIndex((line) => line.trim().split(/\s+/)[0] === wanted)
    return index < 0 ? undefined : `${LIVE_FILE}:${index + 1}`
  }
  const records = parseLiveRecords(text)
  const problems = liveCheckProblems(shell, records, version, cwd)
  const own = lineOf(version)
  if (problems.length === 0 && own) return { id: "live", title, status: "verified", evidence: [own] }
  const renumbered = own ? undefined : renumberedRecord(shell, records, version, cwd)
  if (renumbered)
    return {
      id: "live",
      title,
      status: "verified",
      evidence: [`${lineOf(renumbered.version)} is ${renumbered.version}'s; only the version number changed since`],
    }
  if (own)
    return {
      id: "live",
      title,
      status: "partially",
      evidence: [own, ...problems],
      fix: `run the live check on this code, then ${record}`,
    }
  const earlier = records.at(-1)
  return {
    id: "live",
    title,
    status: "not verified",
    evidence: [
      `no record for ${version} in ${LIVE_FILE}`,
      ...(earlier ? [`${lineOf(earlier.version)} is ${earlier.version}'s`] : []),
    ],
    fix: `run the live check (the owner runs it against their account), then ${record}`,
  }
}

/** Where `ready` asks vitest for its JSON report; `coverage/` is git-ignored in every CLI. */
export const READY_TESTS = "coverage/ready-tests.json"

export const readyReport = (io: DevIo, shell: Shell): ReadyReport => {
  const { cwd } = io
  const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")) as { scripts?: Record<string, string> }
  const scripts = pkg.scripts ?? {}
  const design = readDesign(cwd)
  const category = designCategory(design)
  const kinds = designKinds(design)
  const run = (...names: string[]) => names.map((name) => runScript(io, shell, scripts, name))
  const reportFile = join(cwd, READY_TESTS)
  rmSync(reportFile, { force: true })
  const tests = runScript(io, shell, scripts, "test", [
    "--reporter=default",
    "--reporter=json",
    `--outputFile.json=${reportFile}`,
  ])
  const report = existsSync(reportFile) ? (JSON.parse(readFileSync(reportFile, "utf8")) as VitestReport) : undefined

  const rows: ReadyRow[] = [
    scriptRow("types", "Typecheck and lint", run("typecheck", "lint")),
    contractsRow(cwd, design, [tests, ...run("contracts:check")], report),
    scriptRow("audit", "Family audit of the commands", run("audit:commands")),
    scriptRow("docs", "Documents", run("docs:check")),
    scriptRow("generated", "Generated files: commands page, manifest, API spec", run("generate:check")),
    scriptRow("smoke", "Smoke run of the built CLI", run("smoke")),
    scriptRow("no-leak", "No secret in output", run("security:no-leak")),
    scriptRow("deps", "Dependencies", run("deps:check")),
    liveRow(cwd, shell, packageVersion(cwd)),
  ]
  const next = rows.find((row) => row.fix)?.fix
  return { ...(category ? { category } : {}), ...(kinds.length > 0 ? { kinds } : {}), rows, ...(next ? { next } : {}) }
}

const MARK: Record<ReadyStatus, string> = {
  verified: "verified",
  partially: "partially",
  "not verified": "NOT VERIFIED",
  unsupported: "unsupported",
}

export const readyText = (report: ReadyReport): string => {
  const width = report.rows.reduce((widest, row) => Math.max(widest, row.title.length), 0)
  const lines = [
    `category: ${report.category ?? "not named"}`,
    ...(report.kinds ? [`kinds: ${report.kinds.join(", ")}`] : []),
    "",
  ]
  for (const row of report.rows) {
    lines.push(`${row.title.padEnd(width)}  ${MARK[row.status]}`)
    for (const evidence of row.evidence) lines.push(`${" ".repeat(width + 2)}${evidence}`)
  }
  const excepted = report.rows.filter((row) => row.status === "partially").map((row) => row.title)
  lines.push(
    "",
    report.next
      ? `next: ${report.next}`
      : excepted.length > 0
        ? `next: nothing to do; partially, by declared exceptions: ${excepted.join(", ")}`
        : "next: nothing; every check is verified or does not apply",
  )
  return lines.join("\n")
}

export const ready = (args: string[], io: DevIo, shell: Shell): number => {
  const { values } = parseArgs({ args, options: { json: { type: "boolean", default: false } } })
  const report = readyReport(io, shell)
  io.out(values.json ? JSON.stringify(report, null, 2) : readyText(report))
  return report.next ? 1 : 0
}

export const READY_USAGE = `  ready [--json]                       runs the CLI's checks in order (typecheck and lint, tests and the
                                       cli-core contracts of its category and of each
                                       kind on DESIGN.md's Kinds: line, the family
                                       audit, docs:check, generate:check, smoke,
                                       security:no-leak, deps:check) and reads the
                                       live-check record; prints each row as verified,
                                       partially, not verified or unsupported with its evidence,
                                       and the one next step; exits 1 while a row has a fix (a category
                                       contract excepted with its reason in lint/contract-exceptions.json
                                       shows partially and needs none)`
