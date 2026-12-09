import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { type DevIo, main } from "./main.js"

let root: string
let out: string[]
let err: string[]
let io: DevIo

const write = (path: string, text: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "cli-dev-"))
  out = []
  err = []
  io = { cwd: root, out: (text) => out.push(text), err: (text) => err.push(text) }
})

describe("next-version", () => {
  const next = async (...args: string[]) => ({ code: await main(["next-version", ...args], io), out, err })

  it("keeps the wanted version when npm has not taken it and it is above npm's latest", async () => {
    expect(await next("1.3.0", "1.2.4", '["1.2.4"]')).toMatchObject({ code: 0, out: ["1.3.0"] })
  })

  it("takes the next free patch above npm's latest, whatever shape the taken version has", async () => {
    expect((await next("3.6.0", "3.6.0", '["3.6.0"]')).out).toEqual(["3.6.1"])
    out.length = 0
    expect((await next("1.2.0", "1.3.0", '["1.2.0","1.3.0","1.3.1"]')).out).toEqual(["1.3.2"])
    out.length = 0
    expect((await next("1.2.1", "1.2.3", '["1.2.3","1.2.4"]')).out).toEqual(["1.2.5"])
  })

  it("follows a taken major with a patch, and keeps a first 1.0.0 over 0.x as it is", async () => {
    expect((await next("3.0.0", "3.0.0", '["3.0.0"]')).out).toEqual(["3.0.1"])
    out.length = 0
    expect((await next("1.0.0", "0.130.0", '["0.130.0"]')).out).toEqual(["1.0.0"])
  })

  it("passes a pre-release through, and a first publish when npm knows nothing", async () => {
    expect((await next("2.0.0-rc.1", "1.0.0", "")).out).toEqual(["2.0.0-rc.1"])
    out.length = 0
    expect((await next("0.1.0", "", "not json")).out).toEqual(["0.1.0"])
  })

  it("refuses a taken version when npm's latest is not plain x.y.z", async () => {
    const result = await next("1.0.0", "1.1.0-beta", '"1.0.0"')
    expect(result.code).toBe(1)
    expect(result.err[0]).toContain("1.0.0 is on npm")
  })
})

describe("slow-tests", () => {
  it("lists the slowest tests and files from vitest's JSON report, paths relative to the repository", async () => {
    write(
      "coverage/tests.json",
      JSON.stringify({
        testResults: [
          {
            name: join(root, "src/a.test.ts"),
            startTime: 0,
            endTime: 300,
            assertionResults: [{ title: "fast", duration: 5 }, { title: "slow", duration: 250 }, { title: "none" }],
          },
          { name: join(root, "src/b.test.ts"), startTime: 0, endTime: 900, assertionResults: [] },
        ],
      }),
    )
    expect(await main(["slow-tests", "coverage/tests.json", "2"], io)).toBe(0)
    expect(out[0]).toBe(
      [
        "3 tests, 0.3 s of test time",
        "",
        "slowest tests:",
        "   250 ms  src/a.test.ts  slow",
        "     5 ms  src/a.test.ts  fast",
        "",
        "slowest files:",
        "   900 ms  src/b.test.ts",
        "   300 ms  src/a.test.ts",
      ].join("\n"),
    )
    expect(err).toEqual([])
  })

  it("warns on stderr about each test over 3 s and still exits 0, so CI shows it without failing", async () => {
    const result = (title: string, duration: number) => ({
      name: join(root, "src/big.test.ts"),
      startTime: 0,
      endTime: duration,
      assertionResults: [{ title, duration }],
    })
    write(
      "coverage/tests.json",
      JSON.stringify({ testResults: [result("at the line", 3000), result("1200 meetings", 6900)] }),
    )
    expect(await main(["slow-tests"], io)).toBe(0)
    expect(err).toEqual([
      [
        "warning: 1 test takes over 3 s, a fifth of the 15 s test limit; a slow CI runner fails them. Shrink their " +
          "data (WC-TEST-20):",
        "  6900 ms  src/big.test.ts  1200 meetings",
      ].join("\n"),
    ])
  })

  it("names the missing report and how to write it, instead of a stack trace", async () => {
    expect(await main(["slow-tests"], io)).toBe(1)
    expect(out).toEqual([])
    expect(err).toEqual([
      "no test report at coverage/tests.json: run vitest with --reporter=json --outputFile.json=coverage/tests.json first",
    ])
  })
})

describe("version", () => {
  beforeEach(() => {
    write("package.json", JSON.stringify({ version: "1.2.0" }))
    write("src/version.ts", 'export const VERSION = "1.1.0"\n')
  })

  it("fails on drift and writes package.json's version with --sync", async () => {
    expect(await main(["version"], io)).toBe(1)
    expect(err[0]).toContain("version drift")
    expect(await main(["version", "--sync"], io)).toBe(0)
    expect(readFileSync(join(root, "src/version.ts"), "utf8")).toBe('export const VERSION = "1.2.0"\n')
    expect(await main(["version"], io)).toBe(0)
  })

  it("reads another file with --file", async () => {
    write("lib/v.ts", 'export const VERSION = "1.2.0"\n')
    expect(await main(["version", "--file", "lib/v.ts"], io)).toBe(0)
    expect(out[0]).toContain("lib/v.ts agree")
  })
})

describe("changelog fold", () => {
  const dated = "# Changelog\n\n## 0.9.0 — 14.10.2026\n\n### Fixed\n\n- Older fix.\n"
  const stacked = dated.replace("## 0.9.0", "## Unreleased\n\n### Fixed\n\n- Newer fix.\n\n## 0.9.0")
  const fold = (...args: string[]) => main(["changelog", "fold", ...args], io)

  it("rewrites CHANGELOG.md for package.json's version and says so", async () => {
    write("package.json", JSON.stringify({ version: "0.9.0" }))
    write("CHANGELOG.md", stacked)
    expect(await fold()).toBe(0)
    expect(readFileSync(join(root, "CHANGELOG.md"), "utf8")).toBe(dated.replace("- Older", "- Newer fix.\n- Older"))
    expect(out).toEqual(["folded Unreleased into 0.9.0"])
  })

  it("leaves the file and prints nothing when the section below is another version", async () => {
    write("CHANGELOG.md", stacked)
    expect(await fold("--version", "0.10.0")).toBe(0)
    expect(readFileSync(join(root, "CHANGELOG.md"), "utf8")).toBe(stacked)
    expect(out).toEqual([])
  })

  it("fails on text under the unreleased section that has no heading", async () => {
    write("CHANGELOG.md", stacked.replace("## Unreleased\n", "## Unreleased\n\nStray.\n"))
    expect(await fold("--version", "0.9.0")).toBe(1)
    expect(err[0]).toContain("before its first ### heading")
  })
})

describe("changelog fragments and level", () => {
  const changelog = "# Changelog\n\n## 1.4.0 — 12.11.2026\n\n### Fixed\n\n- old\n\n## 1.3.0 — 01.11.2026\n"

  it("collects the fragments into the version's section and deletes them", async () => {
    write("CHANGELOG.md", changelog)
    write("changes/feat-x.md", "### Added\n\n- **X.** New.\n")
    expect(await main(["changelog", "fragments", "--collect", "1.4.0"], io)).toBe(0)
    expect(readFileSync(join(root, "CHANGELOG.md"), "utf8")).toContain("### Added\n\n- **X.** New.\n\n### Fixed")
    expect(out).toEqual(["collected 1 changelog fragments into 1.4.0"])
    expect(await main(["changelog", "level"], io)).toBe(0)
  })

  it("refuses a fragment with a journal id, and a release a level too low", async () => {
    write("CHANGELOG.md", changelog.replace("1.4.0", "1.3.1").replace("### Fixed", "### Removed"))
    write("changes/fix-y.md", "### Fixed\n\n- BUG-7 is gone\n")
    expect(await main(["changelog", "fragments"], io)).toBe(1)
    expect(err).toEqual(["changes/fix-y.md:3: internal id BUG-7 — say what changed instead"])
    expect(await main(["changelog", "level"], io)).toBe(1)
    expect(err.at(-1)).toBe("1.3.1 raises the patch version over 1.3.0, but its changelog needs a minor release")
    expect(await main(["changelog", "level", "--next", "1.3.1"], io)).toBe(0)
    expect(out.at(-1)).toBe("1.4.0")
  })

  it("gives an addition a patch, and a minor with --minor", async () => {
    write("CHANGELOG.md", "# Changelog\n\n## Unreleased\n\n### Added\n\n- new\n\n## 1.3.0 — 01.11.2026\n")
    expect(await main(["changelog", "level", "--next", "1.3.1"], io)).toBe(0)
    expect(out.at(-1)).toBe("1.3.1")
    expect(await main(["changelog", "level", "--next", "1.3.1", "--minor"], io)).toBe(0)
    expect(out.at(-1)).toBe("1.4.0")
  })
})

describe("docs-check", () => {
  const changelog = "# Changelog\n\n## Unreleased\n\n### Fixed\n\n- **A fix.** Text.\n"

  it("passes a repository whose links resolve, with the default English rules", async () => {
    write("CHANGELOG.md", changelog)
    write("README.md", "See [the changelog](CHANGELOG.md#unreleased).\n")
    write("docs_ai/notes.md", "[broken](nowhere.md)\n")
    expect(await main(["docs-check"], io)).toBe(0)
    expect(out).toEqual(["docs: ok"])
  })

  it("reports a broken anchor and an id in the changelog that --ids adds", async () => {
    write("CHANGELOG.md", `${changelog}- CLI-4 again\n`)
    write("README.md", "[gone](CHANGELOG.md#nothing)\n")
    expect(await main(["docs-check", "--ids", "CLI"], io)).toBe(1)
    expect(err).toEqual([
      "CHANGELOG.md:8: internal id CLI-4 — say what changed instead",
      "README.md:1: link to CHANGELOG.md#nothing — no such heading",
    ])
  })

  it("checks docs/ against docs/meta.json only with --pages", async () => {
    write("CHANGELOG.md", changelog)
    write("docs/index.md", "# Tool\n")
    expect(await main(["docs-check"], io)).toBe(0)
    expect(await main(["docs-check", "--pages"], io)).toBe(1)
    expect(err).toEqual(["docs/meta.json: missing — it lists the pages in sidebar order"])
  })

  it("takes a repository's own rules from a TypeScript module", async () => {
    write("CHANGELOG.md", "# Изменения\n\n## Не выпущено\n\n### Исправлено\n\n- Ошибка.\n")
    write("README.md", "Поправка 2026\n")
    write(
      "scripts/rules.ts",
      `export const CHANGELOG: { headings: string[]; unreleased: string; ids: string[] } = {
  headings: ["Исправлено"], unreleased: "Не выпущено", ids: ["NEED"] }
export const docsRules = (root: string) => ({
  files: [root + "/README.md"], ids: ["NEED"], userPage: () => true, correction: /поправка/i })
`,
    )
    expect(await main(["docs-check", "--rules", "scripts/rules.ts"], io)).toBe(1)
    expect(err).toEqual(["README.md:1: a correction mark on a user page"])
  })

  it("checks a CLI's README for the voice and the install line, also with a rules module", async () => {
    write("CHANGELOG.md", changelog)
    write("package.json", JSON.stringify({ name: "@wirecat/x-cli" }))
    write("contracts/wirecat.json", "{}")
    write("README.md", "# x: a tool — for agents\n\n```sh\nnpm install -g @wirecat/x-cli\n```\n")
    write(
      "scripts/rules.ts",
      `export const CHANGELOG = { headings: ["Fixed"], unreleased: "Unreleased", ids: [] }
export const docsRules = (root: string) => ({ files: [root + "/README.md"], ids: [] })
`,
    )
    expect(await main(["docs-check", "--rules", "scripts/rules.ts"], io)).toBe(1)
    expect(err).toEqual([
      `README.md:1: a long dash: use a full stop, a comma or " - "`,
      `README.md:4: the first install command is not the standard line in a code block: "pnpm add -g @wirecat/x-cli   # or: npm install -g @wirecat/x-cli"`,
    ])
  })

  it("checks only the voice of a library's README, which has no WireCat manifest", async () => {
    write("CHANGELOG.md", changelog)
    write("package.json", JSON.stringify({ name: "@wirecat/x-kit" }))
    write("README.md", "# x-kit\n\nBuild a CLI; ship it.\n")
    expect(await main(["docs-check"], io)).toBe(1)
    expect(err).toEqual([`README.md:3: a semicolon: use a full stop, a comma or "and"`])
  })
})

describe("test-matrix", () => {
  const node = (name: string, parent: object | null, extra: object = {}) => ({
    name: () => name,
    parent,
    commands: [] as object[],
    options: [] as object[],
    ...extra,
  })

  beforeEach(() => {
    write(
      "dist/program.mjs",
      `const node = ${node.toString()}
export const createProgram = () => {
  const program = node("demo", null, { options: [{ long: "--json" }, { long: "--help" }, { long: "--quiet" }] })
  const send = node("send", program, { _actionHandler: () => {}, options: [{ long: "--to" }, { long: "--help" }, { short: "-n" }] })
  const group = node("chat", program)
  const list = node("list", group, { _actionHandler: () => {}, options: [{ long: "--limit" }] })
  const serve = node("serve", program, { _actionHandler: () => {}, options: [{ long: "--idle" }] })
  group.commands.push(list)
  program.commands.push(send, group, serve)
  return program
}
`,
    )
    write(
      "scripts/untested.ts",
      `export const UNTESTED: { command: string; option?: string; reason: string }[] = [
  { command: "serve", reason: "runs until stopped | live" },
  { command: "chat *", option: "--limit", reason: "live only" },
  { command: "", option: "--quiet", reason: "global, checked live" },
]
`,
    )
    write("coverage/argv.jsonl", `${JSON.stringify({ command: "send", options: ["--to", "--json"] })}\n\n`)
    mkdirSync(join(root, "docs/dev"), { recursive: true })
  })

  const args = ["test-matrix", "--program", "dist/program.mjs", "--untested", "scripts/untested.ts", "--name", "demo"]

  it("writes the page from the program and the argv log, and fails --check on what has neither", async () => {
    expect(await main([...args, "--check"], io)).toBe(1)
    const page = readFileSync(join(root, "docs/dev/test-matrix.md"), "utf8")
    expect(page).toContain("Every command and option of `demo`")
    expect(page).toContain("**3 ✅ · 4 ⛔ · 2 ❌** — 3 commands, 6 options.")
    expect(page).toContain("| `send` | `--to` | ✅ |  |")
    expect(page).toContain("| `serve` | `--idle` | ⛔ | runs until stopped \\| live |")
    expect(page).toContain("| *global* | `--json` | ✅ |  |")
    expect(err).toEqual([
      "2 commands or options with no test and no reason — see docs/dev/test-matrix.md:",
      "  send -n",
      "  chat list",
      "test matrix: 3 tested, 4 untested with a reason, 2 missing",
    ])
  })

  it("passes without --check, and fails on an untested entry that names nothing", async () => {
    expect(await main(args, io)).toBe(0)
    // Another path: import() caches a module by its URL.
    write(
      "scripts/untested2.ts",
      `export const UNTESTED = [{ command: "gone", reason: "removed" }, { command: "serve", reason: "live" }]\n`,
    )
    err.length = 0
    expect(await main([...args.slice(0, 4), "scripts/untested2.ts", "--name", "demo"], io)).toBe(1)
    expect(err.slice(0, 2)).toEqual(["untested entries that name nothing in the program any more:", "  gone"])
  })

  it("refuses to run without the argv log or without its flags", async () => {
    expect(await main(["test-matrix"], io)).toBe(2)
    rmSync(join(root, "coverage/argv.jsonl"))
    expect(await main(args, io)).toBe(1)
    expect(err.at(-1)).toContain("no coverage/argv.jsonl")
  })
})

describe("cli-dev", () => {
  it("prints its usage for help and refuses an unknown command", async () => {
    expect(await main(["help"], io)).toBe(0)
    expect(out[0]).toContain("usage: cli-dev")
    expect(await main(["nope"], io)).toBe(2)
    expect(await main([], io)).toBe(2)
    expect(err[0]).toContain('no command "nope"')
  })

  it("runs from the bin with the process's arguments, streams and exit code", async () => {
    const write = vi.spyOn(process.stdout, "write").mockImplementation(() => true)
    const argv = process.argv
    process.argv = ["node", "cli-dev", "next-version", "1.0.0", "", ""]
    try {
      await import("./bin.js")
      expect(write).toHaveBeenCalledWith("1.0.0\n")
      expect(process.exitCode).toBe(0)
    } finally {
      process.argv = argv
      process.exitCode = undefined
      write.mockRestore()
    }
  })
})

describe("adopt", () => {
  const onNpm = () => true
  const noWait = async () => {}
  it("pins the version, keeping the range sign, then installs, generates and runs the quick checks", async () => {
    const { adopt } = await import("./adopt.js")
    write(
      "package.json",
      JSON.stringify({
        scripts: { generate: "x", "ci:quick": "y" },
        dependencies: { "@wirecat/cli-core": "0.644.0" },
        devDependencies: { "@wirecat/cli-base": "^0.97.0" },
      }),
    )
    const ran: string[] = []
    const code = await adopt(
      root,
      "@wirecat/cli-base",
      "0.98.0",
      (command, args) => ran.push(`${command} ${args.join(" ")}`) && 0,
      (line) => err.push(line),
      onNpm,
      noWait,
    )
    expect(code).toBe(0)
    expect(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).devDependencies).toEqual({
      "@wirecat/cli-base": "^0.98.0",
    })
    expect(ran).toEqual(["pnpm install", "pnpm run generate", "pnpm run ci:quick"])
  })

  it("stops at the first failing step, and refuses a package the CLI does not use", async () => {
    const { adopt } = await import("./adopt.js")
    write("package.json", JSON.stringify({ dependencies: { "@wirecat/cli-core": "0.644.0" } }))
    expect(
      await adopt(
        root,
        "@wirecat/cli-core",
        "0.650.0",
        () => 1,
        (line) => err.push(line),
        onNpm,
        noWait,
      ),
    ).toBe(1)
    expect(
      await adopt(
        root,
        "@wirecat/cli-base",
        "0.98.0",
        () => 0,
        (line) => err.push(line),
        onNpm,
        noWait,
      ),
    ).toBe(2)
    expect(err.at(-1)).toBe("package.json does not depend on @wirecat/cli-base")
  })

  const cliOnCore = () =>
    write("package.json", JSON.stringify({ bin: { x: "x.js" }, dependencies: { "@wirecat/cli-core": "3.8.9" } }))

  it("waits for cli-core's -dev build that npm does not have yet, then adopts", async () => {
    const { adopt } = await import("./adopt.js")
    cliOnCore()
    let polls = 0
    const published = (spec: string) => !spec.endsWith("-dev") || polls >= 2
    const sleep = async () => {
      polls += 1
    }

    expect(
      await adopt(
        root,
        "@wirecat/cli-core",
        "3.8.10",
        () => 0,
        (line) => err.push(line),
        published,
        sleep,
      ),
    ).toBe(0)
    expect(polls).toBe(2)
    expect(err[0]).toBe("waiting up to 15 minutes for @wirecat/cli-core@3.8.10-dev on npm")
  })

  it("names the build npm still lacks after 15 minutes, and changes nothing", async () => {
    const { adopt } = await import("./adopt.js")
    cliOnCore()
    const before = readFileSync(join(root, "package.json"), "utf8")
    const ran: string[] = []
    let waited = 0
    const sleep = async (ms: number) => {
      waited += ms
    }

    const code = await adopt(
      root,
      "@wirecat/cli-core",
      "3.8.10",
      (command) => ran.push(command) && 0,
      (line) => err.push(line),
      (spec) => !spec.endsWith("-dev"),
      sleep,
    )
    expect(code).toBe(1)
    expect(waited).toBe(15 * 60_000)
    expect(err.at(-1)).toBe(
      "@wirecat/cli-core@3.8.10-dev not on npm after 15 minutes: check its release, then run again",
    )
    expect(readFileSync(join(root, "package.json"), "utf8")).toBe(before)
    expect(ran).toEqual([])
  })
})
