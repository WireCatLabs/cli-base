import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { CORE, DEV_SUFFIX, needsCoreOverride, writeCoreOverride } from "./core-override.js"

export type Run = (command: string, args: readonly string[]) => number
/** Whether npm has `name@version`. */
export type Published = (spec: string) => boolean
export type Sleep = (ms: number) => Promise<void>

const SECTIONS = ["dependencies", "devDependencies", "optionalDependencies"] as const
// cli-core's -dev build reaches npm 2 to 15 minutes after the main one (2026-12-01 releases); the install needs both.
const WAIT_MS = 15 * 60_000
const POLL_MS = 30_000

const awaitBuilds = async (
  specs: readonly string[],
  published: Published,
  sleep: Sleep,
  log: (line: string) => void,
): Promise<boolean> => {
  for (let waited = 0; ; waited += POLL_MS) {
    const missing = specs.filter((spec) => !published(spec))
    if (missing.length === 0) return true
    if (waited >= WAIT_MS) {
      log(`${missing.join(" and ")} not on npm after ${WAIT_MS / 60_000} minutes: check its release, then run again`)
      return false
    }
    if (waited === 0) log(`waiting up to ${WAIT_MS / 60_000} minutes for ${missing.join(" and ")} on npm`)
    await sleep(POLL_MS)
  }
}

/**
 * Moves the CLI onto `version` of a shared package the same way every time: the pin in package.json (and for cli-core
 * the -dev override beside it, WC-TOOL-21), the lockfile,
 * the generated files and the quick checks. What the checks then report (pins, baselines) is the adoption's work.
 * It first waits for every build it installs to be on npm, and changes nothing if one does not come.
 */
export const adopt = async (
  cwd: string,
  name: string,
  version: string,
  run: Run,
  log: (line: string) => void,
  published: Published,
  sleep: Sleep,
): Promise<number> => {
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
    log(`adopt takes a version such as 0.98.0, not "${version}"`)
    return 2
  }
  const path = join(cwd, "package.json")
  const pkg = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown> & { scripts?: Record<string, string> }
  const found = SECTIONS.filter((section) => (pkg[section] as Record<string, string> | undefined)?.[name] !== undefined)
  if (found.length === 0) {
    log(`package.json does not depend on ${name}`)
    return 2
  }
  const override = name === CORE && needsCoreOverride(cwd)
  const builds = [`${name}@${version}`, ...(override ? [`${name}@${version}${DEV_SUFFIX}`] : [])]
  if (!(await awaitBuilds(builds, published, sleep, log))) return 1
  for (const section of found) {
    const deps = pkg[section] as Record<string, string>
    const range = (deps[name] as string).match(/^[\^~]/)?.[0] ?? ""
    deps[name] = `${range}${version}`
  }
  writeFileSync(path, `${JSON.stringify(pkg, null, 2)}\n`)
  log(`${name} ${version} in package.json`)
  if (override) {
    writeCoreOverride(cwd, version)
    log(`${name} ${version}${DEV_SUFFIX} in pnpm-workspace.yaml`)
  }
  const steps: [string, string[]][] = [
    ["pnpm", ["install"]],
    ...(["generate", "ci:quick"] as const)
      .filter((script) => pkg.scripts?.[script] !== undefined)
      .map((script): [string, string[]] => ["pnpm", ["run", script]]),
  ]
  for (const [command, args] of steps) {
    log(`== ${command} ${args.join(" ")}`)
    const code = run(command, args)
    if (code !== 0) {
      log(`${command} ${args.join(" ")} failed (${code}): fix it on this branch, then commit`)
      return 1
    }
  }
  log(`adopted ${name} ${version}: review the diff, commit and open one pull request`)
  return 0
}
