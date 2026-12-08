import { describe, expect, it } from "vitest"
import { adoptLegacyEnv } from "./legacy-env.js"
import { wcatStart } from "./start.js"

const prefixes = { envPrefix: "WCTG", legacyEnvPrefix: "TG" }

describe("adoptLegacyEnv", () => {
  it("**reads an old name under the new one** and says so in one line", () => {
    const env: NodeJS.ProcessEnv = { TG_PROFILE: "work", TG_API_ID: "1", PATH: "/bin" }
    expect(adoptLegacyEnv(env, "tg", prefixes)).toBe(
      "tg reads TG_API_ID, TG_PROFILE as WCTG_…; the TG_ names stop working in a later release, so rename the ones meant for tg to WCTG_…",
    )
    expect(env).toEqual({ TG_PROFILE: "work", TG_API_ID: "1", WCTG_PROFILE: "work", WCTG_API_ID: "1", PATH: "/bin" })
  })

  it("**lets the new name win** and stays quiet when nothing was copied", () => {
    const env: NodeJS.ProcessEnv = { TG_PROFILE: "old", WCTG_PROFILE: "new" }
    expect(adoptLegacyEnv(env, "tg", prefixes)).toBeUndefined()
    expect(env.WCTG_PROFILE).toBe("new")
  })

  it("**counts the rest** past three names", () => {
    const env: NodeJS.ProcessEnv = { TG_A: "1", TG_B: "1", TG_C: "1", TG_D: "1", TG_E: "1" }
    expect(adoptLegacyEnv(env, "tg", prefixes)).toMatch(/^tg reads TG_A, TG_B, TG_C and 2 more as WCTG_…/)
  })

  it("**does nothing** without an old prefix, and never reads a longer prefix as the old one", () => {
    const env: NodeJS.ProcessEnv = { TGX_PROFILE: "a", TG: "b" }
    expect(adoptLegacyEnv(env, "tg", { envPrefix: "WCTG" })).toBeUndefined()
    expect(adoptLegacyEnv(env, "tg", prefixes)).toBeUndefined()
    expect(env).toEqual({ TGX_PROFILE: "a", TG: "b" })
  })
})

describe.skipIf(process.platform === "win32")("wcatStart", () => {
  it("**copies the old names before the program loads**, and not when it only describes the tool", async () => {
    const tool = { command: "tg", version: "1.0.0", description: "tg", ...prefixes }
    const lines: string[] = []
    const stderr = { write: (text: string) => lines.push(text) }
    const env: NodeJS.ProcessEnv = { TG_PROFILE: "work" }
    const stdout = { write: () => true }

    await wcatStart(tool, { argv: ["node", "wcat-tg", "--wcat-describe"], env, stdout, stderr })
    expect(env.WCTG_PROFILE).toBeUndefined()

    await wcatStart(tool, { argv: ["node", "/nowhere/wcat-tg", "chats", "list"], env, stdout, stderr, script: "/x" })
    expect(env.WCTG_PROFILE).toBe("work")
    expect(lines).toEqual([expect.stringMatching(/^tg reads TG_PROFILE as WCTG_…; .*\n$/)])
  })
})
