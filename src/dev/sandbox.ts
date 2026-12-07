import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import spawn from "cross-spawn"
import { MANIFEST_FILE } from "../wcat/manifest.js"

export type HomeCall = (args: string[]) => ReturnType<typeof spawn.sync>

const KEPT = /^(PATH|PATHEXT|SystemRoot|ComSpec|TMPDIR|TMP|TEMP|NODE_[A-Z_]+)$/
const PREFIXES = ["WCAT", "WIRECAT", "MEMO"]

/**
 * The environment a built CLI under test runs with: a new home with its XDG and Windows folders, every state folder
 * of its own prefix and the family's inside it, no update check, and no D-Bus. An empty HOME does not hide the
 * keyring: D-Bus reaches it all the same. Nothing else comes from `environment`, so a caller's `*_STATE_DIR` cannot
 * point the run at the owner's real data.
 */
export const sandboxEnv = (
  home: string,
  environment: NodeJS.ProcessEnv,
  prefixes: readonly string[] = [],
): NodeJS.ProcessEnv => {
  const env: NodeJS.ProcessEnv = Object.fromEntries(Object.entries(environment).filter(([key]) => KEPT.test(key)))
  Object.assign(env, {
    PATH: environment.PATH ?? "",
    HOME: home,
    USERPROFILE: home,
    APPDATA: join(home, "AppData", "Roaming"),
    LOCALAPPDATA: join(home, "AppData", "Local"),
    XDG_CONFIG_HOME: join(home, ".config"),
    XDG_DATA_HOME: join(home, ".local", "share"),
    XDG_STATE_HOME: join(home, ".local", "state"),
    XDG_CACHE_HOME: join(home, ".cache"),
    MESSAGING_STORE: join(home, "messaging", "store.db"),
    CI: "true",
    npm_config_update_notifier: "false",
    NO_UPDATE_NOTIFIER: "1",
    DBUS_SESSION_BUS_ADDRESS: "disabled:",
  })
  for (const prefix of new Set([...PREFIXES, ...prefixes])) {
    env[`${prefix}_CONFIG_DIR`] = join(home, "env", prefix, "config")
    env[`${prefix}_STATE_DIR`] = join(home, "env", prefix, "state")
    env[`${prefix}_CACHE_DIR`] = join(home, "env", prefix, "cache")
    env[`${prefix}_NO_UPDATE_CHECK`] = "1"
  }
  return env
}

const ownPrefix = (cwd: string): string[] => {
  let prefix: unknown
  try {
    prefix = (JSON.parse(readFileSync(join(cwd, MANIFEST_FILE), "utf8")) as { storage?: { env?: unknown } }).storage
      ?.env
  } catch {
    return []
  }
  return typeof prefix === "string" && /^[A-Z][A-Z0-9_]*$/.test(prefix) ? [prefix] : []
}

/** Runs the built CLI in a new empty home with the environment of `sandboxEnv`, and removes the home after. */
export const inEmptyHome = <T>(
  cwd: string,
  bin: string,
  environment: NodeJS.ProcessEnv,
  body: (call: HomeCall) => T,
): T => {
  const home = mkdtempSync(join(tmpdir(), "cli-dev-run-log-"))
  const env = sandboxEnv(home, environment, ownPrefix(cwd))
  const script = /\.[cm]?js$/.test(bin)
  const call: HomeCall = (args) =>
    spawn.sync(script ? process.execPath : bin, [...(script ? [bin] : []), ...args], {
      cwd,
      env,
      encoding: "utf8",
      timeout: 60_000,
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    })
  try {
    return body(call)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}
