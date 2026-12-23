import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { CliError } from "./errors.js"
import { type KeyringStore, systemKeyring } from "./keyring.js"
import { homeIsMoved } from "./paths.js"
import { updateFile } from "./update-file.js"

export const CREDENTIAL_STORAGE = ["auto", "keyring", "file"] as const
export type CredentialStorage = (typeof CREDENTIAL_STORAGE)[number]

/**
 * Chooses the store for every WireCat CLI on the computer: `file` only, or `keyring` only, where a locked keyring is an
 * error and no secret ever touches the file. Unset, the keyring falls back to the file by itself. One name for the
 * whole family, since a computer without a keyring lacks it for every tool. It replaces only the default: a `storage`
 * the code passes wins.
 */
export const CREDENTIAL_STORAGE_ENV = "WIRECAT_CREDENTIAL_STORAGE"

/**
 * The reason of every failure to reach a locked or unreachable keyring, on a read, a write or a removal. Its code is
 * `provider_unavailable`, never an authentication error: the sign-in may sit in the keyring, and a later try, once the
 * keyring is unlocked, reaches it. Schedules retry on it, and WireCat Desktop shows "unlock the keyring" for it.
 */
export const CREDENTIALS_UNREACHABLE = "credentials.unreachable"

/** `--credential-storage` and `WIRECAT_CREDENTIAL_STORAGE` take the same two words. */
export const credentialStorageOf = (raw: string, given = "--credential-storage"): "keyring" | "file" => {
  const value = raw.trim()
  if (value === "keyring" || value === "file") return value
  throw new CliError("validation_error", `${given} takes keyring or file; got ${JSON.stringify(raw)}`, {
    reason: "input.invalid",
  })
}

const storageFrom = (given: CredentialStorage | undefined, env: NodeJS.ProcessEnv): CredentialStorage => {
  if (given !== undefined && given !== "auto") return given
  const chosen = env[CREDENTIAL_STORAGE_ENV]
  if (chosen === undefined || chosen.trim() === "") return "auto"
  return credentialStorageOf(chosen, CREDENTIAL_STORAGE_ENV)
}

export type CredentialSource = "environment" | "keyring" | "file"

export interface StoredCredential {
  secret: string
  source: CredentialSource
}

export interface CredentialsOptions {
  /** Where the fallback file lives when the keyring cannot be used. */
  configDir: string
  /** The keyring service name — the CLI's app name, e.g. `max-cli`, not its command word. */
  service: string
  /**
   * **True when the run's folders are not the owner's own** — pass `isMovedRun(…)`.
   *
   * With the system keyring the run reads the owner's entry (`service`) but never replaces or deletes it: `write`
   * goes to a temporary entry, `movedRunService(service, configDir)`, which `read` prefers and `remove` deletes
   * (WC-SECR-24). A moved `HOME` or XDG folder in `env` counts as moved even when this is false.
   */
  isolated?: boolean
  /** Read before the keyring, for CI. */
  envVar?: string
  /** `auto` or left out: `WIRECAT_CREDENTIAL_STORAGE` in `env` decides, else the keyring with the file behind it. */
  storage?: CredentialStorage
  keyring?: KeyringStore
  env?: NodeJS.ProcessEnv
  fileName?: string
  /** Where the one-line warning goes when the keyring is unavailable. Never stdout. */
  warn?: (message: string) => void
}

/**
 * The app's shared keyring service, which a moved run reads too. The other two arguments are ignored and stay only so
 * that callers written against 0.65.0 still compile.
 */
export const keyringService = (service: string, _configDir?: string, _isolated?: boolean): string => service

/**
 * The temporary keyring service a moved run writes instead of the owner's entry: `<app>:<absolute config folder>`, the
 * shape `bin/keyring-dedupe` already finds and removes.
 *
 * @experimental
 */
export const movedRunService = (service: string, configDir: string): string => `${service}:${resolve(configDir)}`

type FileStore = Record<string, { secret?: string }>

export interface ReadOptions {
  /**
   * The read before a sign-in: a keyring that does not answer counts as no previous entry, so the sign-in goes on and
   * its write lands in the file. Any other read throws `credentials.unreachable` instead.
   */
  signIn?: boolean
}

export interface WriteOptions {
  /**
   * A new sign-in rather than a refresh: it tries the keyring even when the file holds the account, and once the
   * keyring takes it, removes the file copy (WC-SECR-4).
   */
  signIn?: boolean
}

// One warning per run, not per instance: a run over several profiles builds one Credentials for each.
const warnedRuns = new WeakSet<NodeJS.ProcessEnv>()

/**
 * Environment first, then the OS keyring, then a file. In `auto`, a file that holds the account is read before the
 * keyring and keeps its refreshes, so a locked keyring is not tried again for it; a sign-in moves it back.
 *
 * `auto` does not probe whether a keyring exists: it attempts the operation, and on a failure warns once per run and
 * falls through to the file. A failed read with no file entry throws `credentials.unreachable`, unless it comes before a
 * sign-in or the file already holds other sign-ins: then the file is in use on this computer and the account is
 * simply absent. A probe would touch the user's keychain for nothing and could still succeed where the real
 * operation fails.
 */
export class Credentials {
  readonly #configDir: string
  readonly #storage: CredentialStorage
  readonly #keyring: KeyringStore
  readonly #env: NodeJS.ProcessEnv
  readonly #service: string
  readonly #envVar: string | undefined
  readonly #fileName: string
  readonly #warn: (message: string) => void
  /** Set only for a moved run with the system keyring. */
  readonly #temporaryService: string | undefined

  constructor(options: CredentialsOptions) {
    this.#configDir = options.configDir
    this.#keyring = options.keyring ?? systemKeyring
    this.#env = options.env ?? process.env
    this.#storage = storageFrom(options.storage, this.#env)
    this.#envVar = options.envVar
    this.#fileName = options.fileName ?? "credentials.json"
    this.#warn = options.warn ?? ((message) => process.stderr.write(`${message}\n`))
    this.#service = options.service
    const moved = this.#keyring === systemKeyring && (options.isolated === true || homeIsMoved({ env: this.#env }))
    this.#temporaryService = moved ? movedRunService(options.service, options.configDir) : undefined
  }

  read(account: string, options: ReadOptions = {}): StoredCredential | undefined {
    const fromEnv = this.#envVar ? this.#env[this.#envVar]?.trim() : undefined
    if (fromEnv) return { secret: fromEnv, source: "environment" }

    const store = this.#storage === "keyring" ? undefined : this.#readFile()
    const fromFile = store?.[account]?.secret
    if (fromFile) return { secret: fromFile, source: "file" }

    if (this.#storage !== "file") {
      const temporary = this.#temporaryService
      let fromKeyring: string | null
      try {
        fromKeyring = (temporary && this.#keyring.get(temporary, account)) || this.#keyring.get(this.#service, account)
      } catch (error) {
        // Answering "not signed in" here sends the owner to sign in again while the entry sits in the keyring (a stale
        // session bus). A file that already holds sign-ins says this computer keeps them there.
        const fileInUse = store !== undefined && Object.keys(store).length > 0
        if (this.#storage === "keyring" || !(options.signIn || fileInUse)) throw this.#unreachable(account, error)
        this.#warnUnreachable(error)
        return undefined
      }
      if (fromKeyring) return { secret: fromKeyring, source: "keyring" }
    }

    // After the keyring, which may still answer. Before a sign-in the account may be absent: the write tells.
    if (this.#storage !== "keyring" && !store && !options.signIn) throw this.#unreadable()
    return undefined
  }

  write(account: string, secret: string, options: WriteOptions = {}): CredentialSource {
    const inFile = this.#storage === "auto" && this.#readFile()?.[account] !== undefined
    if (this.#storage === "keyring" || (this.#storage === "auto" && (options.signIn || !inFile))) {
      const stored = this.#tryKeyring(account, () => {
        this.#keyring.set(this.#temporaryService ?? this.#service, account, secret)
        return true
      })
      if (stored) {
        if (inFile) this.#removeFromFile(account)
        return "keyring"
      }
    }

    this.#updateFile((store) => {
      store[account] = { secret }
    })
    return "file"
  }

  remove(account: string): CredentialSource[] {
    const removed: CredentialSource[] = []

    if (this.#storage !== "file") {
      if (this.#tryKeyring(account, () => this.#keyring.delete(this.#temporaryService ?? this.#service, account))) {
        removed.push("keyring")
      }
      if (this.#temporaryService && this.#ownersEntryExists(account)) {
        this.#warn(
          removed.includes("keyring")
            ? `removed this run's own sign-in of ${account} from the OS keyring and kept the owner's: a run with ` +
                "moved folders never removes it"
            : `kept ${account} in the OS keyring: it is the owner's sign-in, shared with every run, and a run with ` +
                "moved folders never removes it",
        )
      }
    }

    if (this.#storage !== "keyring") {
      if (this.#readFile() === undefined) throw this.#unreadable()
      if (this.#removeFromFile(account)) removed.push("file")
    }

    return removed
  }

  #removeFromFile(account: string): boolean {
    // Looked at first: a removal with nothing to remove must not create the folder.
    if (this.#readFile()?.[account] === undefined) return false
    this.#updateFile((store) => {
      delete store[account]
    })
    return true
  }

  /** Only for the warning: a keyring that fails here must not fail a removal that already happened. */
  #ownersEntryExists(account: string): boolean {
    try {
      return this.#keyring.get(this.#service, account) !== null
    } catch {
      return false
    }
  }

  #path(): string {
    return join(this.#configDir, this.#fileName)
  }

  /** `undefined` when the file exists but is not a store: writing would replace what it holds. */
  #readFile(): FileStore | undefined {
    let text: string
    try {
      text = readFileSync(this.#path(), "utf8")
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return {}
      return undefined
    }
    return this.#parse(text)
  }

  #parse(text: string): FileStore | undefined {
    try {
      const parsed: unknown = JSON.parse(text)
      return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as FileStore) : undefined
    } catch {
      // The parser's message quotes the file, and the file holds secrets.
      return undefined
    }
  }

  #updateFile(change: (store: FileStore) => void): void {
    if (this.#readFile() === undefined) throw this.#unreadable()
    updateFile(this.#path(), (text) => {
      const store = text === undefined ? {} : this.#parse(text)
      if (!store) throw this.#unreadable()
      change(store)
      // A file left as `{}` is still a credentials file: a test session in a moved run must leave nothing behind.
      return Object.keys(store).length === 0 ? null : `${JSON.stringify(store, null, 2)}\n`
    })
  }

  #unreadable(): CliError {
    return new CliError(
      "configuration_error",
      `${this.#path()} cannot be read as a credentials file, so no sign-in in it can be used, replaced or removed. ` +
        "Fix the file or move it aside, then try again.",
      { reason: "config.invalid" },
    )
  }

  #unreachable(account: string, error: unknown): CliError {
    const cause = `(${error instanceof Error ? error.message : String(error)})`
    const staleBus =
      "On Linux a restarted session bus is a known cause: log out and back in, or set " +
      "DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus."
    if (this.#storage === "keyring") {
      return new CliError(
        "provider_unavailable",
        `the OS keyring is locked or did not answer, so ${account} could not be reached: unlock the keyring, or start ` +
          `its service, and try again ${cause}. Only the keyring is used here (${CREDENTIAL_STORAGE_ENV}=keyring or ` +
          `--credential-storage keyring), so nothing is read from or written to a file. ${staleBus}`,
        { reason: CREDENTIALS_UNREACHABLE },
      )
    }
    return new CliError(
      "provider_unavailable",
      `the OS keyring is locked or did not answer ${cause}, and ${this.#path()} holds no sign-in for ${account}: ` +
        `unlock the keyring and try again. ${staleBus} On a computer with no keyring, sign in again: the sign-in goes ` +
        `to the file by itself, or choose it with --credential-storage file or ${CREDENTIAL_STORAGE_ENV}=file.`,
      { reason: CREDENTIALS_UNREACHABLE },
    )
  }

  #tryKeyring<T>(account: string, operation: () => T): T | undefined {
    try {
      return operation()
    } catch (error) {
      if (this.#storage === "keyring") throw this.#unreachable(account, error)
      this.#warnUnreachable(error)
      return undefined
    }
  }

  #warnUnreachable(error: unknown): void {
    if (warnedRuns.has(this.#env)) return
    warnedRuns.add(this.#env)
    this.#warn(
      `could not reach the OS keyring — it may be locked, or no keyring service is running ` +
        `(${error instanceof Error ? error.message : String(error)}); ` +
        `using ${this.#path()} instead, readable only by you. ` +
        `On a computer without a keyring, set ${CREDENTIAL_STORAGE_ENV}=file to use the file without this warning`,
    )
  }
}
