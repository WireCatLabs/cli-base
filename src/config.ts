import { randomBytes } from "node:crypto"
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import * as v from "valibot"
import { CliError } from "./errors.js"

/**
 * Atomic, and a directory it creates is `0o700`; a directory that already exists keeps its mode.
 *
 * Atomic because a partial credential file loses **every** profile's secret, not just the one
 * being written, and the window for that is exactly a Ctrl+C mid-write.
 * ⚠ Both modes are ignored on Windows.
 */
export const writeSecurely = (path: string, contents: string | Uint8Array, mode: number): void => {
  const dir = dirname(path)
  mkdirSync(dir, { recursive: true, mode: 0o700 })

  // An unguessable name opened with `wx` fails on anything already there, a planted symlink
  // included, instead of writing through it.
  const temp = join(dir, `.${randomBytes(8).toString("hex")}.tmp`)
  try {
    writeFileSync(temp, contents, { mode, flag: "wx" })
    // A rename within one directory is atomic on every platform we target.
    renameSync(temp, path)
  } catch (error) {
    rmSync(temp, { force: true })
    throw error
  }
}

const invalid = (message: string) => new CliError("configuration_error", message, { reason: "config.invalid" })

/**
 * Reads and validates a JSON config. A missing file is not an error — it is a program that has not
 * been configured yet — but a malformed one is, and it says which field and why.
 *
 * The schema belongs to the host: what a profile holds is the one thing no shared package can know.
 */
export const loadConfigFile = <TSchema extends v.GenericSchema>(
  path: string,
  schema: TSchema,
  fallback: () => v.InferOutput<TSchema>,
): v.InferOutput<TSchema> => {
  let text: string
  try {
    text = readFileSync(path, "utf8")
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException
    if (code === "ENOENT") return fallback()
    throw invalid(`${path} cannot be read (${code})`)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw invalid(`${path} is not valid JSON`)
  }

  const result = v.safeParse(schema, parsed)
  if (!result.success) {
    const problems = result.issues.map((issue) => `${v.getDotPath(issue) ?? "(root)"}: ${issue.message}`)
    throw invalid(`${path} is not a valid config:\n  ${problems.join("\n  ")}`)
  }
  return result.output
}

/**
 * Owner-only, `0600`: a config names the owner's accounts and paths, and a save replaces a file any
 * other user could read. A folder that already exists keeps its mode; `doctor` reports an open one.
 */
export const saveConfigFile = (path: string, config: unknown): void => {
  writeSecurely(path, `${JSON.stringify(config, null, 2)}\n`, 0o600)
}
