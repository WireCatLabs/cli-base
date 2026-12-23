import { existsSync, readFileSync, realpathSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

/**
 * One map for every copy of cli-base in the process. npm installs a second copy when two tools in one tree pin
 * different versions (cli-core takes cli-base as a peer), and a command one copy registered must be found by the
 * other. Bump the `/vN` suffix when the stored value changes shape, so an older copy never reads a newer record.
 */
export const sharedWeakMap = <K extends WeakKey, V>(name: string): WeakMap<K, V> => {
  const holder = globalThis as { [key: symbol]: unknown }
  const key = Symbol.for(`@wirecat/cli-base/${name}`)
  if (!(holder[key] instanceof WeakMap)) holder[key] = new WeakMap<K, V>()
  return holder[key] as WeakMap<K, V>
}

export interface Copy {
  version: string
  path: string
}

const versionAt = (folder: string): string => {
  try {
    const { version } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as { version?: unknown }
    return typeof version === "string" ? version : "unknown"
  } catch {
    return "unknown"
  }
}

const packageFrom = (start: string, name: string): string | undefined => {
  for (let dir = start; ; dir = dirname(dir)) {
    const folder = join(dir, "node_modules", name)
    if (existsSync(join(folder, "package.json"))) return realpathSync(folder)
    if (dirname(dir) === dir) return undefined
  }
}

const ownFolder = (): string | undefined => {
  try {
    // Two levels up from src/commands/ in development and from dist/bundle/ when published.
    return realpathSync(fileURLToPath(new URL("../..", import.meta.url)))
  } catch {
    return undefined
  }
}

/**
 * This copy of cli-base, then the ones the running program and its cli-core resolve, as Node would. An older copy
 * keeps its registry to itself, so the folders are the only way to name it.
 */
export const cliBaseCopies = (main = process.argv[1]): Copy[] => {
  const folders = new Set<string>()
  const own = ownFolder()
  if (own) folders.add(own)
  try {
    const start = dirname(realpathSync(main ?? ""))
    const direct = packageFrom(start, "@wirecat/cli-base")
    if (direct) folders.add(direct)
    const core = packageFrom(start, "@wirecat/cli-core")
    const viaCore = core && packageFrom(core, "@wirecat/cli-base")
    if (viaCore) folders.add(viaCore)
  } catch {
    // No copy to compare: the caller lists what was found.
  }
  return [...folders].map((path) => ({ version: versionAt(path), path }))
}
