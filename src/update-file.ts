import { randomUUID } from "node:crypto"
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { writeSecurely } from "./config.js"
import { CliError } from "./errors.js"

/** Far longer than a read and a replace take: a lock this old was left by a process that died holding it. */
const STALE_MS = 10_000
/** Longer than `STALE_MS`, so a crash delays the next change and never refuses it. */
const WAIT_MS = 15_000
const RETRY_MS = 10
const sleeper = new Int32Array(new SharedArrayBuffer(4))

const codeOf = (error: unknown) => (error as NodeJS.ErrnoException).code

/** Windows answers EPERM, EACCES or EBUSY, not EEXIST, for a file another process is just reading or removing. */
const inUse = (error: unknown): boolean =>
  codeOf(error) === "EEXIST" ||
  (process.platform === "win32" && ["EPERM", "EACCES", "EBUSY"].includes(codeOf(error) ?? ""))

const create = (path: string, contents: string): boolean => {
  try {
    writeFileSync(path, contents, { flag: "wx", mode: 0o600 })
    return true
  } catch (error) {
    if (inUse(error)) return false
    throw error
  }
}

const drop = (path: string) => rmSync(path, { force: true, maxRetries: 5, retryDelay: RETRY_MS })

const ownerOf = (lock: string): { id: string; ageMs: number } | undefined => {
  try {
    const { mtimeMs } = statSync(lock)
    const id = readFileSync(lock, "utf8")
    // Empty between its creation and its write, and for good after a crash there.
    return { id: /^[\w-]+$/.test(id) ? id : `unnamed-${Math.trunc(mtimeMs)}`, ageMs: Math.abs(Date.now() - mtimeMs) }
  } catch (error) {
    if (codeOf(error) === "ENOENT" || inUse(error)) return undefined
    throw error
  }
}

/**
 * Removes the lock only while `id` holds it. Two processes that both found one stale lock must not both remove a file
 * by that name: the second would remove the lock the first has just taken. The marker lets one at a time look and
 * remove, and by then the id tells the old lock from a new one.
 */
const release = (lock: string, id: string): void => {
  const marker = `${lock}.${id}`
  if (!create(marker, "")) {
    if ((ownerOf(marker)?.ageMs ?? 0) > STALE_MS) drop(marker)
    return
  }
  try {
    if (ownerOf(lock)?.id === id) drop(lock)
  } finally {
    drop(marker)
  }
}

const take = (lock: string): string => {
  const id = randomUUID()
  const deadline = performance.now() + WAIT_MS
  while (!create(lock, id)) {
    const owner = ownerOf(lock)
    if (owner && owner.ageMs > STALE_MS) release(lock, owner.id)
    else if (performance.now() >= deadline)
      throw new CliError("timeout", `another process kept ${lock} for ${WAIT_MS / 1000} s; try again`, { sent: false })
    else Atomics.wait(sleeper, 0, 0, RETRY_MS)
  }
  return id
}

const read = (path: string): string | undefined => {
  try {
    return readFileSync(path, "utf8")
  } catch (error) {
    if (codeOf(error) === "ENOENT") return undefined
    throw error
  }
}

/**
 * Changes a file that several processes write: reads it, replaces it with what `change` returns, and lets no other
 * `updateFile` in between, so two changes at once both stay. `change` gets `undefined` for a missing file and returns
 * the new text, `null` to remove the file, or `undefined` to leave it. Keep it short and local, since the wait for
 * another process blocks the thread, and free of side effects, since it may run again.
 *
 * Readers need no lock: the file is replaced in one step.
 *
 * @experimental
 */
export const updateFile = (
  path: string,
  change: (text: string | undefined) => string | null | undefined,
  mode = 0o600,
): void => {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const lock = `${path}.lock`
  for (;;) {
    const id = take(lock)
    try {
      const next = change(read(path))
      if (next === undefined) return
      // A process stopped for long enough loses its lock, and what it read is old by then.
      if (ownerOf(lock)?.id !== id) continue
      if (next === null) rmSync(path, { force: true })
      else writeSecurely(path, next, mode)
      return
    } finally {
      release(lock, id)
    }
  }
}
