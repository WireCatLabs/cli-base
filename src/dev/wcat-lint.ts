/**
 * `cli-dev lint`'s checks for joining `wcat` (WC-CMD-29), for the hosts its manifest declares (WC-CMD-32) and for its
 * environment prefix (WC-CMD-35). The first three warn and never fail the run: every CLI still installs its short name
 * until it moves to `wcat-<name>` and many declare no hosts yet, and each warning becomes a failure once they do. A
 * prefix without `WC` fails: every WireCat CLI has moved.
 */
import { parseDescribe } from "../wcat/describe.js"
import { MANIFEST_FILE } from "../wcat/manifest.js"
import { DESCRIBE_FLAG, PROGRAM_PREFIX, RESERVED_NAMES, TOOL_NAME } from "../wcat/names.js"

/** Warnings, not lint rules: an entry in `lint/overrides.json` silences one, with its reason, like any override. */
export const WCAT_RULES = ["wcat-bin-name", "wcat-describe", "wcat-hosts", "wcat-env-prefix", "shared-rule"] as const

/** The ones that fail the run like a lint rule. */
export const WCAT_ERRORS: ReadonlySet<(typeof WCAT_RULES)[number]> = new Set(["wcat-env-prefix"])

export interface WcatWarning {
  rule: (typeof WCAT_RULES)[number]
  target: string
  message: string
}

const WIRECAT_SCOPE = "@wirecat/"

/** The commands a `package.json` installs: its `"bin"` keys, or the package's own name for a `"bin"` string. */
export const binNames = (pkg: { name?: unknown; bin?: unknown }): string[] => {
  if (typeof pkg.bin === "string") return typeof pkg.name === "string" ? [pkg.name.replace(/^@[^/]+\//, "")] : []
  return typeof pkg.bin === "object" && pkg.bin !== null ? Object.keys(pkg.bin) : []
}

/**
 * Each command is `wcat-<name>`, and a package outside `@wirecat/` takes no reserved name. A short name is fine beside
 * a `wcat-<name>` that runs the same file: the template installs both while users move to the long one.
 */
export const binNameWarnings = (pkg: { name?: unknown; bin?: unknown }): WcatWarning[] =>
  binNames(pkg).flatMap((command): WcatWarning[] => {
    const target = `package.json "bin" ${command}`
    if (!command.startsWith(PROGRAM_PREFIX)) {
      const bins = typeof pkg.bin === "object" && pkg.bin !== null ? (pkg.bin as Record<string, unknown>) : {}
      if (bins[command] !== undefined && bins[`${PROGRAM_PREFIX}${command}`] === bins[command]) return []
      return [
        {
          rule: "wcat-bin-name",
          target,
          message: `install the command as ${PROGRAM_PREFIX}${command}, so no other program on PATH has its name`,
        },
      ]
    }
    const name = command.slice(PROGRAM_PREFIX.length)
    if (!TOOL_NAME.test(name))
      return [{ rule: "wcat-bin-name", target, message: "the name after wcat- is lower-case letters, digits and -" }]
    const ours = typeof pkg.name === "string" && pkg.name.startsWith(WIRECAT_SCOPE)
    if (!ours && RESERVED_NAMES.includes(name))
      return [{ rule: "wcat-bin-name", target, message: `${name} is reserved for WireCat's own tools or wcat itself` }]
    return []
  })

/** The built CLI answers `--wcat-describe` with its JSON description. */
export const describeWarnings = (answer: { status: number | null; stdout: unknown }): WcatWarning[] =>
  answer.status === 0 && parseDescribe(String(answer.stdout))
    ? []
    : [
        {
          rule: "wcat-describe",
          target: DESCRIBE_FLAG,
          message: `the CLI does not answer ${DESCRIBE_FLAG}: call wcatStart from @wirecat/cli-base/wcat/start first in its bin`,
        },
      ]

/**
 * A shipped manifest lists `network.hosts`, `[]` for none; without it `undeclared-host` has nothing to compare. A CLI
 * with no manifest at all may still wait for one (WC-CMD-29), so only the run's note says the check is skipped.
 */
export const hostsWarnings = (manifest: { network?: { hosts?: unknown } } | undefined): WcatWarning[] =>
  manifest === undefined || Array.isArray(manifest.network?.hosts)
    ? []
    : [
        {
          rule: "wcat-hosts",
          target: MANIFEST_FILE,
          message:
            "declares no network.hosts, so undeclared-host is skipped: list every host the CLI contacts in `hosts` of the WCAT identity, [] for none, and run cli-dev manifest",
        },
      ]

/** The prefix starts with `WC`, so no other program's variables (`NOTION_TOKEN`, `TG_*`) reach the CLI. */
export const envPrefixWarnings = (
  manifest: { desktop?: { storage?: { env?: unknown } } } | undefined,
): WcatWarning[] => {
  const prefix = manifest?.desktop?.storage?.env
  return typeof prefix !== "string" || prefix.startsWith("WC")
    ? []
    : [
        {
          rule: "wcat-env-prefix",
          target: MANIFEST_FILE,
          message: `the environment prefix ${prefix} has no WC: make envPrefix WC${prefix} in src/identity.ts and run cli-dev manifest`,
        },
      ]
}
