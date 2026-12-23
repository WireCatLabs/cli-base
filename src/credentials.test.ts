import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { tmpdir, userInfo } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { Credentials, keyringService, movedRunService } from "./credentials.js"
import { CliError } from "./errors.js"
import { brokenKeyring, memoryKeyring, systemKeyring } from "./keyring.js"

const STALE_BUS = "Platform failure: DBus error: Did not receive a reply"
const UNREACHABLE = { reason: "credentials.unreachable" }

const caught = (run: () => unknown): Error => {
  try {
    run()
  } catch (error) {
    return error as Error
  }
  throw new Error("expected a throw")
}

const dir = () => mkdtempSync(join(tmpdir(), "cli-base-creds-"))
const make = (options: Partial<ConstructorParameters<typeof Credentials>[0]> = {}) =>
  new Credentials({
    configDir: dir(),
    service: "max-cli",
    keyring: memoryKeyring(),
    env: {},
    warn: () => {},
    ...options,
  })

describe("Credentials", () => {
  it("prefers the environment over everything else", () => {
    const keyring = memoryKeyring()
    const credentials = make({ keyring, envVar: "MAX_TOKEN", env: { MAX_TOKEN: "from-env" } })
    keyring.set("max-cli", "default", "from-keyring")

    expect(credentials.read("default")).toEqual({ secret: "from-env", source: "environment" })
  })

  it("writes to the keyring and reads it back", () => {
    const credentials = make()
    expect(credentials.write("default", "s3cret")).toBe("keyring")
    expect(credentials.read("default")).toEqual({ secret: "s3cret", source: "keyring" })
  })

  it("falls back to a file when the keyring refuses, and warns exactly once", () => {
    const warnings: string[] = []
    const configDir = dir()
    const credentials = new Credentials({
      configDir,
      service: "max-cli",
      keyring: brokenKeyring(),
      env: {},
      warn: (message) => warnings.push(message),
    })

    expect(credentials.write("default", "s3cret")).toBe("file")
    expect(credentials.read("default")).toEqual({ secret: "s3cret", source: "file" })
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toMatch(/could not reach the OS keyring — it may be locked/)
  })

  it("writes the fallback file with owner-only permissions", () => {
    const configDir = dir()
    new Credentials({ configDir, service: "max-cli", storage: "file", env: {}, warn: () => {} }).write("default", "s")
    expect(statSync(join(configDir, "credentials.json")).mode & 0o777).toBe(0o600)
  })

  it("lets a keyring failure through when the caller demanded the keyring", () => {
    const credentials = make({ keyring: brokenKeyring(), storage: "keyring" })
    expect(() => credentials.write("default", "s")).toThrow(/no secret service/)
  })

  it("removes from both places and says which ones held something", () => {
    const configDir = dir()
    const keyring = memoryKeyring()
    const credentials = new Credentials({ configDir, service: "max-cli", keyring, env: {}, warn: () => {} })
    credentials.write("default", "in-keyring")

    expect(credentials.remove("default")).toEqual(["keyring"])
    expect(credentials.read("default")).toBeUndefined()
  })

  it("keeps two accounts apart", () => {
    const credentials = make()
    credentials.write("default", "one")
    credentials.write("personal", "two")
    expect(credentials.read("personal")?.secret).toBe("two")
  })

  it("deletes the file with its last sign-in and keeps the others' file", () => {
    const configDir = dir()
    const credentials = make({ configDir, storage: "file" })
    credentials.write("default", "one")
    credentials.write("personal", "two")

    expect(credentials.remove("default")).toEqual(["file"])
    expect(credentials.read("personal")?.secret).toBe("two")
    expect(credentials.remove("personal")).toEqual(["file"])
    expect(existsSync(join(configDir, "credentials.json"))).toBe(false)
  })

  it("leaves the file alone when removing with the keyring only", () => {
    const configDir = dir()
    make({ configDir, storage: "file" }).write("default", "in-file")
    const credentials = make({ configDir, storage: "keyring" })
    credentials.write("default", "in-keyring")

    expect(credentials.remove("default")).toEqual(["keyring"])
    expect(make({ configDir, storage: "file" }).read("default")?.secret).toBe("in-file")
  })

  it("reads a secret the file holds without trying the keyring", () => {
    const configDir = dir()
    const warnings: string[] = []
    make({ configDir, storage: "file" }).write("default", "in-file")
    const credentials = make({ configDir, keyring: brokenKeyring(), warn: (m) => warnings.push(m) })

    expect(credentials.read("default")).toEqual({ secret: "in-file", source: "file" })
    expect(warnings).toEqual([])
  })

  it("keeps a refresh in the file that holds the secret", () => {
    const configDir = dir()
    const keyring = memoryKeyring()
    make({ configDir, storage: "file" }).write("default", "old")
    const credentials = make({ configDir, keyring })

    expect(credentials.write("default", "refreshed")).toBe("file")
    expect(keyring.get("max-cli", "default")).toBeNull()
    expect(credentials.read("default")).toEqual({ secret: "refreshed", source: "file" })
  })

  it("moves a sign-in back to the keyring and drops the file copy", () => {
    const configDir = dir()
    make({ configDir, storage: "file" }).write("default", "old")
    const credentials = make({ configDir })

    expect(credentials.write("default", "new", { signIn: true })).toBe("keyring")
    expect(credentials.read("default")).toEqual({ secret: "new", source: "keyring" })
    expect(existsSync(join(configDir, "credentials.json"))).toBe(false)
  })

  it("keeps a sign-in in the file when the keyring still fails", () => {
    const configDir = dir()
    make({ configDir, storage: "file" }).write("default", "old")
    const credentials = make({ configDir, keyring: brokenKeyring() })

    expect(credentials.write("default", "new", { signIn: true })).toBe("file")
    expect(credentials.read("default")).toEqual({ secret: "new", source: "file" })
  })

  it("says the keyring did not answer, not that nobody signed in, when the file has no entry", () => {
    const configDir = dir()
    const warnings: string[] = []
    const credentials = make({ configDir, keyring: brokenKeyring(STALE_BUS), warn: (m) => warnings.push(m) })

    const error = caught(() => credentials.read("default"))
    expect(error).toBeInstanceOf(CliError)
    expect(error).toMatchObject({ code: "provider_unavailable", details: UNREACHABLE })
    expect(error.message).toContain("unlock the keyring")
    expect(error.message).toContain(STALE_BUS)
    expect(error.message).toContain(join(configDir, "credentials.json"))
    expect(error.message).toContain("DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus")
    expect(warnings).toEqual([])
  })

  it("names the unreachable keyring when the caller demanded it", () => {
    const credentials = make({ keyring: brokenKeyring(STALE_BUS), storage: "keyring" })
    expect(caught(() => credentials.read("default"))).toMatchObject({ details: UNREACHABLE })
  })

  it("never reaches the keyring with file storage", () => {
    expect(make({ keyring: brokenKeyring(STALE_BUS), storage: "file" }).read("default")).toBeUndefined()
  })

  it("says the keyring did not answer in a moved run too", () => {
    const credentials = make({ keyring: brokenKeyring(STALE_BUS), isolated: true })
    expect(caught(() => credentials.read("default"))).toMatchObject({ details: UNREACHABLE })
  })

  it("lets a sign-in go on when the keyring does not answer, and lands it in the file with one warning", () => {
    const configDir = dir()
    const warnings: string[] = []
    const credentials = make({ configDir, keyring: brokenKeyring(STALE_BUS), warn: (m) => warnings.push(m) })

    expect(credentials.read("default", { signIn: true })).toBeUndefined()
    expect(credentials.write("default", "new", { signIn: true })).toBe("file")
    expect(credentials.read("default")).toEqual({ secret: "new", source: "file" })
    expect(statSync(join(configDir, "credentials.json")).mode & 0o777).toBe(0o600)
    expect(statSync(configDir).mode & 0o077).toBe(0)
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain(join(configDir, "credentials.json"))
    expect(warnings[0]).toContain("WIRECAT_CREDENTIAL_STORAGE=file")
  })

  it("still refuses a sign-in's read when the caller demanded the keyring", () => {
    const credentials = make({ keyring: brokenKeyring(STALE_BUS), storage: "keyring" })
    expect(caught(() => credentials.read("default", { signIn: true }))).toMatchObject({ details: UNREACHABLE })
  })

  it("reads another account as absent once the file holds sign-ins on a computer without a keyring", () => {
    const configDir = dir()
    const warnings: string[] = []
    make({ configDir, keyring: brokenKeyring() }).write("default", "kept")
    const credentials = make({ configDir, keyring: brokenKeyring(), warn: (m) => warnings.push(m) })

    expect(credentials.read("proxy")).toBeUndefined()
    expect(credentials.read("default")).toEqual({ secret: "kept", source: "file" })
    expect(warnings).toHaveLength(1)
  })

  it("names the flag and the variable in the unreachable error", () => {
    const error = caught(() => make({ keyring: brokenKeyring(STALE_BUS) }).read("default"))
    expect(error.message).toContain("--credential-storage file")
    expect(error.message).toContain("WIRECAT_CREDENTIAL_STORAGE=file")
  })

  it("uses only the file when WIRECAT_CREDENTIAL_STORAGE is file", () => {
    const configDir = dir()
    const keyring = memoryKeyring({ "max-cli:default": "in-keyring" })
    const warnings: string[] = []
    const credentials = make({
      configDir,
      keyring,
      env: { WIRECAT_CREDENTIAL_STORAGE: "file" },
      warn: (m) => warnings.push(m),
    })

    expect(credentials.read("default")).toBeUndefined()
    expect(credentials.write("work", "s3cret", { signIn: true })).toBe("file")
    expect(keyring.entries.has("max-cli:work")).toBe(false)
    expect(credentials.remove("work")).toEqual(["file"])
    expect(keyring.entries.get("max-cli:default")).toBe("in-keyring")
    expect(warnings).toEqual([])
  })

  it("never reaches a broken keyring when WIRECAT_CREDENTIAL_STORAGE is file", () => {
    const credentials = make({ keyring: brokenKeyring(STALE_BUS), env: { WIRECAT_CREDENTIAL_STORAGE: "file" } })
    expect(credentials.read("default")).toBeUndefined()
    expect(credentials.write("default", "s3cret")).toBe("file")
  })

  it("keeps the default when WIRECAT_CREDENTIAL_STORAGE is empty", () => {
    const keyring = memoryKeyring()
    make({ keyring, env: { WIRECAT_CREDENTIAL_STORAGE: "" } }).write("default", "s3cret")
    expect(keyring.entries.get("max-cli:default")).toBe("s3cret")
  })

  it("uses only the keyring when WIRECAT_CREDENTIAL_STORAGE is keyring, and asks to unlock a locked one", () => {
    const configDir = dir()
    make({ configDir, storage: "file" }).write("default", "in-file")
    const warnings: string[] = []
    const credentials = make({
      configDir,
      keyring: brokenKeyring(STALE_BUS),
      env: { WIRECAT_CREDENTIAL_STORAGE: "keyring" },
      warn: (m) => warnings.push(m),
    })

    const read = caught(() => credentials.read("default", { signIn: true }))
    expect(read).toMatchObject({ code: "provider_unavailable", details: UNREACHABLE })
    expect(read.message).toContain("unlock the keyring")
    expect(read.message).toContain("WIRECAT_CREDENTIAL_STORAGE=keyring")
    for (const failed of [
      caught(() => credentials.write("work", "s3cret", { signIn: true })),
      caught(() => credentials.remove("default")),
    ]) {
      expect(failed).toMatchObject({ code: "provider_unavailable", details: UNREACHABLE })
      expect(failed.message).toContain("unlock the keyring")
    }
    expect(JSON.parse(readFileSync(join(configDir, "credentials.json"), "utf8"))).toEqual({
      default: { secret: "in-file" },
    })
    expect(warnings).toEqual([])
  })

  it("lets a storage the code passes win over WIRECAT_CREDENTIAL_STORAGE", () => {
    const keyring = memoryKeyring()
    make({ keyring, storage: "keyring", env: { WIRECAT_CREDENTIAL_STORAGE: "file" } }).write("default", "s3cret")
    expect(keyring.entries.get("max-cli:default")).toBe("s3cret")
  })

  it("refuses a WIRECAT_CREDENTIAL_STORAGE it does not know, naming the variable", () => {
    const error = caught(() => make({ env: { WIRECAT_CREDENTIAL_STORAGE: "disk" } }))
    expect(error).toMatchObject({ code: "validation_error" })
    expect(error.message).toContain("WIRECAT_CREDENTIAL_STORAGE takes keyring or file")
  })

  it("warns once per run, however many profiles it opens", () => {
    const env = {}
    const warnings: string[] = []
    const warn = (message: string) => warnings.push(message)
    make({ env, keyring: brokenKeyring(), warn }).write("default", "one")
    make({ env, keyring: brokenKeyring(), warn }).write("work", "two")

    expect(warnings).toHaveLength(1)
  })

  it("never writes the secret anywhere the file store does not name", () => {
    const configDir = dir()
    new Credentials({ configDir, service: "max-cli", storage: "file", env: {}, warn: () => {} }).write(
      "default",
      "s3cret",
    )
    const written = readFileSync(join(configDir, "credentials.json"), "utf8")
    expect(JSON.parse(written)).toEqual({ default: { secret: "s3cret" } })
  })
})

describe("a run with moved folders and the system keyring", () => {
  afterEach(() => vi.restoreAllMocks())

  const ownerHome = userInfo().homedir
  const stubSystemKeyring = (saved: Record<string, string> = {}) => ({
    get: vi
      .spyOn(systemKeyring, "get")
      .mockImplementation((service, account) => saved[`${service}/${account}`] ?? null),
    set: vi.spyOn(systemKeyring, "set").mockImplementation((service, account, secret) => {
      saved[`${service}/${account}`] = secret
    }),
    delete: vi.spyOn(systemKeyring, "delete").mockImplementation((service, account) => {
      const existed = `${service}/${account}` in saved
      delete saved[`${service}/${account}`]
      return existed
    }),
  })

  const moved = {
    "a <PREFIX>_CONFIG_DIR override": { isolated: true, env: { HOME: ownerHome } },
    "a throwaway HOME": { env: { HOME: "/tmp/x" } },
    "a moved XDG_CONFIG_HOME": { env: { HOME: ownerHome, XDG_CONFIG_HOME: "/tmp/x/config" } },
  }

  for (const [name, options] of Object.entries(moved)) {
    it(`writes a temporary entry and never replaces the owner's with ${name}`, () => {
      const configDir = dir()
      const keyring = stubSystemKeyring({ "max-cli/default": "owner's" })
      const credentials = make({ configDir, keyring: systemKeyring, ...options })

      expect(credentials.write("default", "throwaway")).toBe("keyring")
      expect(keyring.set).toHaveBeenCalledExactlyOnceWith(movedRunService("max-cli", configDir), "default", "throwaway")
      expect(keyring.set).not.toHaveBeenCalledWith("max-cli", expect.anything(), expect.anything())
    })

    it(`reads the temporary entry first, then the owner's, with ${name}`, () => {
      const configDir = dir()
      stubSystemKeyring({ "max-cli/default": "owner's", "max-cli/work": "owner's work" })
      const credentials = make({ configDir, keyring: systemKeyring, ...options })
      credentials.write("default", "throwaway")

      expect(credentials.read("default")).toEqual({ secret: "throwaway", source: "keyring" })
      expect(credentials.read("work")).toEqual({ secret: "owner's work", source: "keyring" })
    })

    it(`deletes only the temporary entry with ${name}`, () => {
      const configDir = dir()
      const keyring = stubSystemKeyring({ "max-cli/default": "owner's" })
      const warnings: string[] = []
      const credentials = make({
        configDir,
        keyring: systemKeyring,
        warn: (message) => warnings.push(message),
        ...options,
      })

      credentials.write("default", "throwaway")

      expect(credentials.remove("default")).toEqual(["keyring"])
      expect(keyring.delete).toHaveBeenCalledExactlyOnceWith(movedRunService("max-cli", configDir), "default")
      expect(warnings).toEqual([
        "removed this run's own sign-in of default from the OS keyring and kept the owner's: a run with moved " +
          "folders never removes it",
      ])
      expect(credentials.read("default")).toEqual({ secret: "owner's", source: "keyring" })
    })
  }

  it("moves a sign-in to the temporary entry and drops the run's file copy, never touching the owner's", () => {
    const configDir = dir()
    const keyring = stubSystemKeyring({ "max-cli/default": "owner's" })
    make({ configDir, storage: "file", isolated: true }).write("default", "old")
    const credentials = make({ configDir, keyring: systemKeyring, isolated: true })

    expect(credentials.write("default", "new", { signIn: true })).toBe("keyring")
    expect(keyring.set).toHaveBeenCalledExactlyOnceWith(movedRunService("max-cli", configDir), "default", "new")
    expect(keyring.delete).not.toHaveBeenCalled()
    expect(credentials.read("default")).toEqual({ secret: "new", source: "keyring" })
  })

  it("says nothing was removed, and that the owner's sign-in was kept, when the run had no temporary entry", () => {
    stubSystemKeyring({ "max-cli/default": "owner's" })
    const warnings: string[] = []
    const credentials = make({ keyring: systemKeyring, isolated: true, warn: (message) => warnings.push(message) })

    expect(credentials.remove("default")).toEqual([])
    expect(warnings).toEqual([
      "kept default in the OS keyring: it is the owner's sign-in, shared with every run, and a run with moved " +
        "folders never removes it",
    ])
  })

  it("claims no owner's sign-in was kept when there is none", () => {
    const configDir = dir()
    stubSystemKeyring()
    const warnings: string[] = []
    const credentials = make({ configDir, keyring: systemKeyring, isolated: true, warn: (m) => warnings.push(m) })
    credentials.write("default", "throwaway")

    expect(credentials.remove("default")).toEqual(["keyring"])
    expect(make({ keyring: systemKeyring, isolated: true, warn: (m) => warnings.push(m) }).remove("work")).toEqual([])
    expect(warnings).toEqual([])
  })

  it("still removes the temporary entry when the owner's cannot be looked up", () => {
    const configDir = dir()
    const keyring = stubSystemKeyring({ [`${movedRunService("max-cli", configDir)}/default`]: "throwaway" })
    keyring.get.mockImplementation(() => {
      throw new Error("locked")
    })
    const warnings: string[] = []
    const credentials = make({
      configDir,
      keyring: systemKeyring,
      isolated: true,
      storage: "keyring",
      warn: (m) => warnings.push(m),
    })

    expect(credentials.remove("default")).toEqual(["keyring"])
    expect(warnings).toEqual([])
  })

  it("still removes a file sign-in, so `session start --credential-storage file` then end works", () => {
    const keyring = stubSystemKeyring({ "max-cli/default": "owner's" })
    const configDir = dir()
    make({ configDir, storage: "file", isolated: true }).write("default", "throwaway")
    const credentials = make({ configDir, keyring: systemKeyring, isolated: true })

    expect(credentials.remove("default")).toEqual(["file"])
    expect(keyring.delete).not.toHaveBeenCalledWith("max-cli", expect.anything())
    expect(existsSync(join(configDir, "credentials.json"))).toBe(false)
  })

  it("leaves no credentials file after a file sign-in and its end under a throwaway HOME", () => {
    const home = dir()
    const configDir = join(home, ".config", "max-cli")
    const env = { HOME: home }
    const credentials = make({ configDir, keyring: memoryKeyring(), env, storage: "file" })
    credentials.write("default", "throwaway")
    expect(existsSync(join(configDir, "credentials.json"))).toBe(true)

    expect(credentials.remove("default")).toEqual(["file"])
    expect(existsSync(join(configDir, "credentials.json"))).toBe(false)
  })

  it("writes, reads and deletes the owner's entry when the folders are the owner's own", () => {
    const keyring = stubSystemKeyring({ "max-cli/default": "owner's" })
    const credentials = make({ keyring: systemKeyring, env: { HOME: ownerHome } })

    expect(credentials.read("default")).toEqual({ secret: "owner's", source: "keyring" })
    credentials.write("default", "renewed")
    expect(keyring.set).toHaveBeenCalledExactlyOnceWith("max-cli", "default", "renewed")
    expect(credentials.remove("default")).toEqual(["keyring"])
    expect(keyring.delete).toHaveBeenCalledExactlyOnceWith("max-cli", "default")
  })
})

describe("a credentials file that cannot be parsed", () => {
  const broken = '{"other":{"secret":"keep-me"'

  for (const content of [broken, "null", "[]"]) {
    it(`refuses to write over ${JSON.stringify(content)} and leaves it as it was`, () => {
      const configDir = dir()
      const path = join(configDir, "credentials.json")
      writeFileSync(path, content)
      const credentials = make({ configDir, keyring: brokenKeyring() })

      const error = (() => {
        try {
          credentials.write("default", "s3cret")
        } catch (caught) {
          return caught
        }
      })()
      expect(error).toBeInstanceOf(CliError)
      expect((error as CliError).code).toBe("configuration_error")
      expect((error as CliError).message).toContain(path)
      expect((error as CliError).message).not.toContain("keep-me")
      expect(readFileSync(path, "utf8")).toBe(content)
      expect(() => credentials.read("default")).toThrow(expect.objectContaining({ details: UNREACHABLE }))
    })
  }

  it("removes nothing from it, and says so", () => {
    const configDir = dir()
    writeFileSync(join(configDir, "credentials.json"), broken)
    expect(() => make({ configDir, storage: "file" }).remove("other")).toThrow("cannot be read as a credentials file")
    expect(readFileSync(join(configDir, "credentials.json"), "utf8")).toBe(broken)
  })
})

describe("movedRunService", () => {
  it("names the temporary entry by the absolute config folder", () => {
    expect(movedRunService("max-cli", "/tmp/x/../y")).toBe("max-cli:/tmp/y")
  })
})

describe("keyringService", () => {
  it("names the app's own entry for a moved run too", () => {
    expect(keyringService("max-cli", "/tmp/x", true)).toBe("max-cli")
    expect(keyringService("max-cli", "/home/me/.config/max-cli", false)).toBe("max-cli")
  })
})

describe("a credentials file that cannot be read", () => {
  const states = {
    missing: () => dir(),
    broken: () => {
      const configDir = dir()
      writeFileSync(join(configDir, "credentials.json"), '{"default":')
      return configDir
    },
    unreadable: () => {
      const configDir = dir()
      mkdirSync(join(configDir, "credentials.json"))
      return configDir
    },
  }
  const outcome = (run: () => unknown) => {
    try {
      return run()
    } catch (error) {
      return (error as CliError).code
    }
  }
  const FAILS = "configuration_error"

  it.each([
    ["missing", "file", undefined, undefined, "file", []],
    ["broken", "file", FAILS, undefined, FAILS, FAILS],
    ["unreadable", "file", FAILS, undefined, FAILS, FAILS],
    ["missing", "auto", undefined, undefined, "keyring", []],
    ["broken", "auto", FAILS, undefined, "keyring", FAILS],
    ["unreadable", "auto", FAILS, undefined, "keyring", FAILS],
    ["broken", "keyring", undefined, undefined, "keyring", []],
  ] as const)("%s, storage %s", (state, storage, read, beforeSignIn, write, remove) => {
    const on = () => make({ configDir: states[state](), storage })
    expect(outcome(() => on().read("default"))).toEqual(read)
    expect(outcome(() => on().read("default", { signIn: true }))).toEqual(beforeSignIn)
    expect(outcome(() => on().write("default", "token"))).toEqual(write)
    expect(outcome(() => on().remove("default"))).toEqual(remove)
  })

  it("does not keep a sign-in in the keyring from being read", () => {
    const keyring = memoryKeyring()
    keyring.set("max-cli", "default", "kept")
    expect(make({ configDir: states.broken(), keyring }).read("default")).toEqual({ secret: "kept", source: "keyring" })
  })
})
