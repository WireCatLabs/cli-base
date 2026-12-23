import { spawnSync } from "node:child_process"
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { expect, it } from "vitest"

const root = join(import.meta.dirname, "..")

const flagged = (rule: string, source: string): number[] => {
  const probe = mkdtempSync(join(tmpdir(), "shared-rules-"))
  try {
    mkdirSync(join(probe, "src"))
    cpSync(join(root, `config/lint/${rule}.grit`), join(probe, `${rule}.grit`))
    writeFileSync(join(probe, "src/context.ts"), source)
    writeFileSync(
      join(probe, "biome.json"),
      JSON.stringify({ linter: { rules: { recommended: false } }, plugins: [`./${rule}.grit`] }),
    )
    const { stdout, stderr } = spawnSync(
      join(root, "node_modules/.bin/biome"),
      ["lint", "--max-diagnostics=none", "."],
      {
        cwd: probe,
        encoding: "utf8",
      },
    )
    return [...`${stdout}${stderr}`.matchAll(/^src\/context\.ts:(\d+):\d+ plugin/gm)].map(([, line]) => Number(line))
  } finally {
    rmSync(probe, { recursive: true, force: true })
  }
}

it("flags settings a CLI resolves itself, as beeline's commands did, and nothing handed to baseContext", () => {
  const source = [
    'import { baseContext } from "@wirecat/cli-core/cli"',
    'import { configuration } from "./config.js"',
    "const { resolveSettings } = configuration",
    "export const own = (flags: object, env: object) => configuration.resolveSettings(flags, { env }).profile",
    "export const bare = (env: object) => resolveSettings({}, { env })",
    "export const passed = (command: never) => baseContext(command, configuration.resolveSettings)",
    "export const wrapped = (command: never) =>",
    "  baseContext(command, (flags: object, options: object) => configuration.resolveSettings(flags, { ...options }))",
    "// biome-ignore lint/plugin/no-own-settings: read before any command exists",
    "export const ignored = (env: object) => configuration.resolveSettings({}, { env })",
  ].join("\n")
  expect(flagged("no-own-settings", source)).toEqual([4, 5])
})

it("flags a chunk decoded on its own, and no other conversion to a string", () => {
  const source = [
    'child.stdout.on("data", (part) => { text += String(part) })',
    'child.stdout.on("data", (part: Buffer) => { text += part.toString("utf8") })',
    "export const reader = (data: Buffer) => { buffered += String(data) }",
    "export const lines = (chunk: Buffer) => (rest + chunk.toString()).split(/x/)",
    'child.stdout.on("data", (part) => parts.push(part))',
    'child.stdout.on("data", (row) => { text += String(row.id) })',
    'child.on("close", (code) => { text += String(code) })',
    "export const parsed = (data: unknown) => JSON.parse(String(data))",
    "export const padded = (part: number) => String(part).padStart(2)",
    "// biome-ignore lint/plugin/no-chunk-to-string: the sender writes ASCII only",
    'child.stdout.on("data", (chunk) => { text += String(chunk) })',
  ].join("\n")
  expect(flagged("no-chunk-to-string", source)).toEqual([1, 2, 3, 4])
})

it("flags a failure dropped without a word, and neither a reason nor a cancelled body", () => {
  const source = [
    "try { a() } catch {}",
    "try { a() } catch (error) {}",
    "a().catch(() => {})",
    "a().catch(() => undefined)",
    "try { a() } catch { /* the file is gone already */ }",
    "a().catch(() => { /* the caller reports it */ })",
    "a().catch((error) => report(error))",
    "response.body?.cancel().catch(() => {})",
  ].join("\n")
  expect(flagged("no-silent-catch", source)).toEqual([1, 2, 3, 4])
})

it("flags a write that replaces a file, and not one that refuses to", () => {
  const source = [
    "writeFileSync(path, text)",
    "fs.writeFileSync(path, text, { mode: 0o600 })",
    "await writeFile(path, text)",
    'writeFileSync(path, text, { flag: "wx", mode: 0o600 })',
    "writeSecurely(path, text)",
  ].join("\n")
  expect(flagged("no-command-write-file", source)).toEqual([1, 2, 3])
})
