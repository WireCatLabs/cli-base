import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "esbuild"
import { beforeAll, describe, expect, it } from "vitest"
import { updateFile } from "./update-file.js"

const dir = () => mkdtempSync(join(tmpdir(), "cli-base-update-"))
const PROCESSES = 8

/** A lock as a process that died holding it leaves it. */
const abandoned = (lock: string, owner: string) => {
  writeFileSync(lock, owner)
  const longAgo = new Date(Date.now() - 60_000)
  utimesSync(lock, longAgo, longAgo)
}

let bundle: string
beforeAll(async () => {
  bundle = dir()
  await build({
    entryPoints: [join(import.meta.dirname, "credentials.ts"), join(import.meta.dirname, "update-file.ts")],
    outdir: bundle,
    outExtension: { ".js": ".mjs" },
    bundle: true,
    platform: "node",
    format: "esm",
  })
})

/** Runs `body(i)` in real processes that all start it at the same moment. */
const together = async (count: number, prelude: string, body: string) => {
  const at = Date.now() + 700
  const script = `${prelude}
const i = process.argv[1]
while (Date.now() < ${at}) {}
${body}`
  const codes = await Promise.all(
    Array.from(
      { length: count },
      (_, i) =>
        new Promise<number | null>((resolve) => {
          spawn(process.execPath, ["--input-type=module", "-e", script, "--", String(i)], {
            stdio: "inherit",
            windowsHide: true,
          }).on("exit", resolve)
        }),
    ),
  )
  expect(codes).toEqual(Array.from({ length: count }, () => 0))
}

const from = (file: string) => JSON.stringify(new URL(`file://${join(bundle, file)}`).href)

describe("updateFile", () => {
  it("keeps every sign-in that processes save at the same moment", async () => {
    for (let trial = 0; trial < 3; trial++) {
      const configDir = dir()
      await together(
        PROCESSES,
        `import { Credentials } from ${from("credentials.mjs")}
const credentials = new Credentials({ configDir: ${JSON.stringify(configDir)}, service: "t", storage: "file", env: {} })`,
        'credentials.write("p" + i, "token-" + i)',
      )
      expect(JSON.parse(readFileSync(join(configDir, "credentials.json"), "utf8"))).toEqual(
        Object.fromEntries(Array.from({ length: PROCESSES }, (_, i) => [`p${i}`, { secret: `token-${i}` }])),
      )
      expect(readdirSync(configDir)).toEqual(["credentials.json"])
    }
  })

  it("lets one process at a time past a lock that a dead one left", async () => {
    for (let trial = 0; trial < 3; trial++) {
      const folder = dir()
      const path = join(folder, "count")
      abandoned(`${path}.lock`, "dead")
      await together(
        PROCESSES,
        `import { updateFile } from ${from("update-file.mjs")}`,
        `for (let n = 0; n < 20; n++) updateFile(${JSON.stringify(path)}, (text) => String(Number(text ?? 0) + 1))`,
      )
      expect(readFileSync(path, "utf8")).toBe(String(PROCESSES * 20))
      expect(readdirSync(folder)).toEqual(["count"])
    }
  })

  it("takes over a lock left empty, and one whose removal also died", () => {
    for (const owner of ["", "dead"]) {
      const path = join(dir(), "a.json")
      abandoned(`${path}.lock`, owner)
      if (owner) abandoned(`${path}.lock.${owner}`, "")
      updateFile(path, () => "new")
      expect(readFileSync(path, "utf8")).toBe("new")
    }
  })

  it("reads again when its lock was taken over meanwhile", () => {
    const path = join(dir(), "a.json")
    const seen: (string | undefined)[] = []
    updateFile(path, (text) => {
      seen.push(text)
      if (seen.length === 1) {
        writeFileSync(path, "theirs")
        abandoned(`${path}.lock`, "another")
      }
      return `${text}+ours`
    })
    expect(seen).toEqual([undefined, "theirs"])
    expect(readFileSync(path, "utf8")).toBe("theirs+ours")
  })

  it("removes the file for null, leaves it for undefined, and gives the lock back after a throw", () => {
    const folder = dir()
    const path = join(folder, "a.json")
    updateFile(path, () => "one")
    updateFile(path, () => undefined)
    expect(readFileSync(path, "utf8")).toBe("one")
    expect(() =>
      updateFile(path, () => {
        throw new Error("no")
      }),
    ).toThrow("no")
    updateFile(path, () => null)
    expect(existsSync(path)).toBe(false)
    expect(readdirSync(folder)).toEqual([])
  })
})
