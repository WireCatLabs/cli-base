/** A CLI's environment prefix, and the one it had before its `WC` prefix (WC-CMD-35). */
export interface EnvPrefixes {
  /** `WCTG` gives `WCTG_PROFILE`, `WCTG_CONFIG_DIR`… */
  envPrefix?: string
  /** The prefix before `envPrefix`: `TG`. Its variables are read under the new names until it is removed. */
  legacyEnvPrefix?: string
}

const SHOWN = 3

/**
 * Copies every `<legacy>_<NAME>` to `<prefix>_<NAME>` when the new name is unset, so the rest of the CLI reads only
 * the new names. Answers the one-line notice, or `undefined` when no old name was copied. All of them, not a list of
 * known names: each CLI reads names of its own (`TG_API_ID`, `MAIL_PASSWORD`), and a list would drop them silently.
 */
export const adoptLegacyEnv = (
  env: NodeJS.ProcessEnv,
  command: string,
  { envPrefix, legacyEnvPrefix }: EnvPrefixes,
): string | undefined => {
  if (!envPrefix || !legacyEnvPrefix || envPrefix === legacyEnvPrefix) return undefined
  const old = `${legacyEnvPrefix}_`
  const copied = Object.keys(env)
    .filter((name) => name.startsWith(old) && env[name] !== undefined)
    .filter((name) => env[`${envPrefix}_${name.slice(old.length)}`] === undefined)
    .sort()
  if (copied.length === 0) return undefined
  for (const name of copied) env[`${envPrefix}_${name.slice(old.length)}`] = env[name]
  const more = copied.length > SHOWN ? ` and ${copied.length - SHOWN} more` : ""
  // A vendor's variable with the old prefix is copied too, so the line asks to rename only the ones meant for this CLI.
  return (
    `${command} reads ${copied.slice(0, SHOWN).join(", ")}${more} as ${envPrefix}_…; the ${old} names stop working in ` +
    `a later release, so rename the ones meant for ${command} to ${envPrefix}_…`
  )
}
