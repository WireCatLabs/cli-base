import { chmodSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import * as v from "valibot"
import { beforeEach, describe, expect, it } from "vitest"
import { listEnvelopeSchema } from "../standards/output.js"
import { runWcat, type WcatContext } from "./dispatch.js"
import { parseShim } from "./shim.js"
import { wcatStart } from "./start.js"

let bin: string
let other: string
let out: string
let err: string

const tool = (dir: string, name: string, body: string) =>
  writeFileSync(join(dir, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 })

const describing = (name: string, extra = "") =>
  `if [ "$1" = "--wcat-describe" ]; then echo '{"wcat_describe":1,"name":"${name}","version":"2.1.0","description":"the ${name} tool"}'; exit 0; fi\n${extra}`

const context = (dirs = [bin, other]): WcatContext => ({
  // Only the test's own folders: the scripts need nothing from PATH, and a real wcat-* must never be listed or changed.
  env: { PATH: dirs.join(":") },
  platform: "linux",
  stdout: { write: (text: string) => (out += text) },
  stderr: { write: (text: string) => (err += text), isTTY: true },
  self: { command: "alpha", version: "1.0.0", description: "the alpha tool" },
  describeTimeoutMs: 2000,
})

const wcat = (args: string[], dirs?: string[]) => runWcat(args, context(dirs))

describe.skipIf(process.platform === "win32")("wcat's own commands", () => {
  beforeEach(() => {
    const root = mkdtempSync(join(tmpdir(), "wcat-dispatch-"))
    bin = join(root, "bin")
    other = join(root, "other")
    mkdirSync(bin)
    mkdirSync(other)
    tool(bin, "wcat-alpha", 'echo "alpha must not be started to describe itself"; exit 1')
    tool(bin, "wcat-beta", describing("beta", "exit 3"))
    tool(other, "wcat-gamma", "echo not json")
    out = ""
    err = ""
  })

  it("lists installed tools, the running one from its own metadata, and the missing WireCat ones", async () => {
    expect(await wcat([])).toBe(0)
    expect(out).toMatch(/^ {2}alpha +1\.0\.0 +the alpha tool$/m)
    expect(out).toMatch(/^ {2}beta +2\.1\.0 +the beta tool$/m)
    expect(out).toMatch(/^ {2}gamma +\(no description\)$/m)
    expect(out).toMatch(/^Not installed:\n {2}tg +pnpm add -g @wirecat\/tg-cli$/m)
    expect(out).not.toMatch(/^ {2}email/m)

    out = ""
    expect(await wcat(["--help", "--json"])).toBe(0)
    const answer = v.parse(listEnvelopeSchema(v.unknown()), JSON.parse(out))
    expect(answer.page).toEqual({ mode: "page", limit: answer.items.length, has_more: false })
    expect(answer.meta).toMatchObject({ complete: true })
    expect(answer.items[1]).toEqual({
      name: "beta",
      installed: true,
      path: join(bin, "wcat-beta"),
      version: "2.1.0",
      description: "the beta tool",
    })
  })

  it("prints one line: its version and who runs it", async () => {
    for (const flag of ["--version", "-V", "version"]) {
      out = ""
      expect(await wcat([flag])).toBe(0)
      expect(out).toMatch(/^wcat \d+\.\d+\.\d+(-[\w.]+)? \(@wirecat\/cli-base, run by wcat-alpha 1\.0\.0\)\n$/)
    }
  })

  it("prints the version of the wcat-wirecat it hands wcat's commands to, not its own cli-base's", async () => {
    tool(other, "wcat-wirecat", describing("wirecat", "exit 9"))
    expect(await wcat(["--version"])).toBe(0)
    expect(out).toMatch(
      /^wcat 2\.1\.0 \(@wirecat\/wirecat, cli-base \d+\.\d+\.\d+(-[\w.]+)?, run by wcat-alpha 1\.0\.0\)\n/,
    )
  })

  it("runs a tool with the rest of the words and answers its exit code", async () => {
    expect(await wcat(["beta", "one", "--json"])).toBe(3)
    expect(err).toBe("")
  })

  it("warns at a terminal when a later program has the same name, and runs the first", async () => {
    tool(other, "wcat-beta", "exit 9")
    expect(await wcat(["beta"])).toBe(3)
    expect(err).toContain("2 programs are named wcat-beta; wcat runs the first:")
  })

  it("refuses an unknown tool, a reserved name and an option before the tool", async () => {
    expect(await wcat(["Nope!"])).toBe(6)
    expect(err).toContain("✗ no wcat-Nope! on PATH; installed: alpha, beta, gamma")
    err = ""
    tool(other, "wcat-update", "echo third-party")
    expect(await wcat(["update", "--json"])).toBe(2)
    expect(JSON.parse(err)).toMatchObject({ error: { code: "validation_error", reason: "input.invalid" } })
    expect(out).toBe("")
    expect(await wcat(["--verbose", "beta"])).toBe(2)
    tool(other, "wcat-app", "exit 0")
    expect(await wcat(["app"])).toBe(2)
  })

  it("hands wcat's own commands, with every word, to wcat-wirecat, before any wcat-<word>", async () => {
    tool(other, "wcat-people", "exit 9")
    expect(await wcat(["people", "list"])).toBe(6)
    expect(err).toContain(
      "✗ wcat people is a command of wcat-wirecat, which is not on PATH; install it: pnpm add -g @wirecat/wirecat",
    )
    err = ""
    expect(await wcat(["doctor"])).toBe(2)
    expect(err).toContain("wcat doctor is reserved for a later version of wcat")
    err = ""
    expect(await wcat(["work", "search", "all", "invoice"])).toBe(6)
    expect(err).toContain("wcat search is a command of wcat-wirecat")

    tool(other, "wcat-wirecat", `printf "%s|" "$@" > ${join(other, "args")}; exit 4`)
    expect(await wcat(["work", "search", "all", "invoice"])).toBe(4)
    expect(readFileSync(join(other, "args"), "utf8")).toBe("work|search|all|invoice|")
    expect(await wcat(["beta", "search"])).toBe(3)
    expect(await wcat(["people", "list", "--json"])).toBe(4)
    expect(readFileSync(join(other, "args"), "utf8")).toBe("people|list|--json|")
    expect(await wcat(["doctor", "--json"])).toBe(4)
    expect(readFileSync(join(other, "args"), "utf8")).toBe("doctor|--json|")
    expect(await wcat(["update"])).toBe(2)
    expect(await wcat(["beta"])).toBe(3)
    expect(await wcat(["mail"])).toBe(6)
    expect(err).toContain("no wcat-mail on PATH")

    expect(await wcat(["--help"])).toBe(4)
    expect(readFileSync(join(other, "args"), "utf8")).toBe("--help|")
    expect(await wcat(["help", "options"])).toBe(4)
    expect(readFileSync(join(other, "args"), "utf8")).toBe("help|options|")

    tool(other, "wcat-wirecat", describing("wirecat"))
    out = ""
    expect(await wcat([])).toBe(0)
    expect(out).not.toMatch(/^ {2}wirecat/m)
    expect(out).toMatch(/^ {2}files +pnpm add -g @wirecat\/files-cli$/m)
    expect(out).not.toMatch(/memo/)
  })

  it("hands a word wcat gained after this list to wcat-wirecat, but never a WireCat tool's name", async () => {
    tool(other, "wcat-wirecat", `printf "%s|" "$@" > ${join(other, "args")}; exit 4`)
    for (const word of ["recordings", "notifications", "system-events", "owner", "added-later"]) {
      expect(await wcat([word, "list", "--json"])).toBe(4)
      expect(readFileSync(join(other, "args"), "utf8")).toBe(`${word}|list|--json|`)
    }
    tool(other, "wcat-added-later", "exit 9")
    expect(await wcat(["added-later"])).toBe(9)
    expect(await wcat(["tg", "chats"])).toBe(6)
    expect(err).toContain("no wcat-tg on PATH")
  })

  it("runs wcat's commands with the running wcat-wirecat, not an older one earlier on PATH", async () => {
    tool(bin, "wcat-wirecat", "exit 9")
    tool(other, "wcat-new", `printf "%s|" "$@" > ${join(other, "args")}; exit 4`)
    const self = { command: "wirecat", version: "3.0.0", description: "wcat" }
    const running = { ...context(), self, selfProgram: [join(other, "wcat-new"), "--from-self"] }
    expect(await runWcat(["models", "speech", "show"], running)).toBe(4)
    expect(readFileSync(join(other, "args"), "utf8")).toBe("--from-self|models|speech|show|")
    expect(await runWcat(["models", "speech", "show"], { ...running, self: context().self })).toBe(9)
  })

  it("lists, adds and removes shortcuts, and refuses another action", async () => {
    tool(other, "gamma", "echo someone else's gamma")
    expect(await wcat(["shortcuts"])).toBe(0)
    expect(out).toMatch(/^ {2}alpha +free: wcat shortcuts add makes it$/m)
    expect(out).toMatch(new RegExp(`^ {2}gamma +taken by ${join(other, "gamma")}$`, "m"))

    out = ""
    expect(await wcat(["shortcuts", "add", "alpha"])).toBe(0)
    expect(out).toBe(`  alpha  made: ${join(bin, "alpha")}\n`)
    expect(parseShim(readFileSync(join(bin, "alpha"), "utf8"))).toEqual({
      format: 3,
      kind: "shortcut",
      target: "wcat-alpha",
    })

    out = ""
    expect(await wcat(["shortcuts", "remove", "alpha", "gamma"])).toBe(0)
    expect(out).toMatch(/^ {2}alpha +removed$/m)
    expect(readFileSync(join(other, "gamma"), "utf8")).toContain("someone else's gamma")

    out = ""
    expect(await wcat(["shortcuts", "list", "alpha", "--json"])).toBe(0)
    expect(v.parse(listEnvelopeSchema(v.unknown()), JSON.parse(out)).items).toEqual([
      { name: "alpha", status: "free", program: join(bin, "wcat-alpha") },
    ])

    // root writes to a read-only folder anyway
    if (process.getuid?.() !== 0) {
      chmodSync(bin, 0o555)
      err = ""
      expect(await wcat(["shortcuts", "add", "alpha"])).toBe(5)
      expect(err).toContain(`could not change ${join(bin, "alpha")}`)
      chmodSync(bin, 0o755)
    }

    expect(await wcat(["shortcuts", "rename"])).toBe(2)
    expect(await wcat(["shortcuts", "add", "nope"])).toBe(6)
  })
})

describe.skipIf(process.platform === "win32")("wcatStart", () => {
  const meta = { command: "alpha", version: "1.0.0", description: "the alpha tool", docs: "https://wirecat.dev/a" }

  it("answers --wcat-describe and hands dispatch mode to wcat", async () => {
    let printed = ""
    const stdout = { write: (text: string) => (printed += text) }
    expect(await wcatStart(meta, { argv: ["node", "wcat-alpha", "--wcat-describe"], stdout })).toEqual({ code: 0 })
    expect(JSON.parse(printed)).toEqual({
      wcat_describe: 1,
      name: "alpha",
      version: "1.0.0",
      description: "the alpha tool",
      docs_url: "https://wirecat.dev/a",
    })

    printed = ""
    const dispatched = await wcatStart(meta, {
      argv: ["node", "wcat-alpha", "--wcat-dispatch", "--json"],
      env: { PATH: "/nonexistent" },
      platform: "linux",
      stdout,
    })
    expect(dispatched).toEqual({ code: 0 })
    expect(JSON.parse(printed).items.map((item: { name: string }) => item.name)).toContain("tg")
  })

  it("in dispatch mode, wcat-wirecat hands wcat's commands to itself, started from its own argv", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wcat-self-"))
    tool(dir, "runtime", `printf "%s|" "$@" > ${join(dir, "args")}; exit 4`)
    tool(dir, "wcat-wirecat", "exit 9")
    const self = { command: "wirecat", version: "3.0.0", description: "wcat" }
    const io = {
      argv: [join(dir, "runtime"), "/pkg/wcat-wirecat.js", "--wcat-dispatch", "recordings", "rules", "list"],
      env: { PATH: dir },
      platform: "linux" as const,
      stderr: { write: () => true },
    }
    expect(await wcatStart(self, io)).toEqual({ code: 4 })
    expect(readFileSync(join(dir, "args"), "utf8")).toBe("/pkg/wcat-wirecat.js|recordings|rules|list|")
  })

  it("writes the launcher into the bin folder of an npm install, and only there", async () => {
    const prefix = mkdtempSync(join(tmpdir(), "wcat-start-"))
    const pkg = join(prefix, "lib/node_modules/@wirecat/alpha-cli")
    mkdirSync(join(prefix, "bin"))
    mkdirSync(join(pkg, "dist"), { recursive: true })
    writeFileSync(join(pkg, "dist/bin.js"), "", { mode: 0o755 })
    symlinkSync(join(pkg, "dist/bin.js"), join(prefix, "bin/wcat-alpha"))
    const io = {
      argv: ["node", join(prefix, "bin/wcat-alpha"), "chats", "list"],
      env: {},
      platform: "linux" as const,
      script: join(pkg, "node_modules/@wirecat/cli-base/dist/wcat/start.js"),
    }
    expect(await wcatStart(meta, io)).toEqual({ launcher: "written" })
    expect(await wcatStart(meta, io)).toEqual({ launcher: "kept" })
    expect(await wcatStart(meta, { ...io, script: join(prefix, "checkout/dist/wcat/start.js") })).toEqual({})
  })
})
