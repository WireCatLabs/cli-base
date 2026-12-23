/**
 * `cli-dev lint`'s check that a CLI switches on the Biome rules of `config/lint`. Biome runs only the plugins a CLI's
 * own `biome.json` names, so a rule nobody adds there checks nothing and says nothing.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { WcatWarning } from "./wcat-lint.js"

const RULES = new URL("../../config/lint/", import.meta.url)

export const sharedRuleWarnings = (cwd: string): WcatWarning[] => {
  const path = join(cwd, "biome.json")
  const { plugins } = (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {}) as { plugins?: unknown[] }
  const on = JSON.stringify(plugins ?? [])
  return readdirSync(RULES)
    .filter((file) => file.endsWith(".grit") && !on.includes(`config/lint/${file}"`))
    .map((file) => ({
      rule: "shared-rule",
      target: file.slice(0, -".grit".length),
      message: `biome.json does not switch it on: add ./node_modules/@wirecat/cli-base/config/lint/${file} to its "plugins"`,
    }))
}
