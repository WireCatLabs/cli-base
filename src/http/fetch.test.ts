import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { describe, expect, it, onTestFinished, vi } from "vitest"
import { CliError } from "../errors.js"
import { hostCovered, hostFetch, hostProblems } from "./index.js"

interface Sent {
  url: string
  method: string
  headers: Headers
  body: unknown
}

const recorder = (answers: Record<string, () => Response>) => {
  const sent: Sent[] = []
  const send = async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    sent.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers), body: init?.body })
    const answer = answers[url]
    if (!answer) throw new TypeError("fetch failed")
    return answer()
  }
  return { sent, send }
}

const redirect = (status: number, location: string) => () => new Response(null, { status, headers: { location } })
const ok = () => new Response("{}")

describe("hosts", () => {
  it("are lower-case hostnames; a wildcard covers only names under two labels or more", () => {
    expect(hostProblems(["api.acme.example", "*.cdn.acme.example", "localhost"])).toEqual([])
    expect(
      hostProblems(["https://acme.example", "acme.example:443", "Acme.example", "*.com", "a.*.b", "x", "x"]),
    ).toHaveLength(6)
    expect(hostCovered("img.cdn.acme.example", ["*.cdn.acme.example"])).toBe(true)
    expect(hostCovered("cdn.acme.example", ["*.cdn.acme.example"])).toBe(false)
    expect(hostCovered("API.acme.example.", ["api.acme.example"])).toBe(true)
    expect(hostCovered("evilacme.example", ["*.acme.example"])).toBe(false)
  })
})

describe("hostFetch", () => {
  it("refuses an undeclared host before anything is sent, naming the host and the field to add", async () => {
    const { sent, send } = recorder({})
    const fetch = hostFetch({ hosts: ["api.acme.example"], fetch: send })
    await expect(fetch("https://evil.example.net/steal", { method: "POST", body: "secret" })).rejects.toMatchObject({
      code: "configuration_error",
      message: expect.stringContaining('add "evil.example.net" to `hosts`'),
      details: { reason: "network.host-undeclared", sent: false },
    })
    expect(sent).toEqual([])
  })

  it("refuses a declaration that is not a list of hosts", () => {
    expect(() => hostFetch({ hosts: ["https://api.acme.example"] })).toThrow(/is not a host/)
  })

  it("follows a redirect only to a declared host, checking every hop", async () => {
    const { sent, send } = recorder({
      "https://api.acme.example/a": redirect(307, "https://evil.example.net/b"),
      "https://api.acme.example/c": redirect(302, "/d"),
      "https://api.acme.example/d": ok,
    })
    const fetch = hostFetch({ hosts: ["api.acme.example"], fetch: send })
    await expect(fetch("https://api.acme.example/a", { method: "PUT", body: "x" })).rejects.toMatchObject({
      details: { reason: "network.host-undeclared" },
    })
    expect(sent.map((one) => one.url)).toEqual(["https://api.acme.example/a"])
    expect((await fetch(new URL("https://api.acme.example/c"))).status).toBe(200)
  })

  it("turns a 303 into a GET and drops credentials on a hop to another origin", async () => {
    const { sent, send } = recorder({
      "https://api.acme.example/upload": redirect(303, "https://files.acme.example/done"),
      "https://files.acme.example/done": ok,
    })
    const fetch = hostFetch({ hosts: ["*.acme.example"], fetch: send })
    await fetch("https://api.acme.example/upload", {
      method: "POST",
      body: "data",
      headers: { authorization: "Bearer t", "x-trace": "1" },
    })
    const hop = sent[1]
    expect(hop).toMatchObject({ url: "https://files.acme.example/done", method: "GET", body: undefined })
    expect(hop?.headers.get("authorization")).toBeNull()
    expect(hop?.headers.get("x-trace")).toBe("1")
  })

  it("keeps a site's sign-in under its path: refused outside it, dropped on a hop out of it, kept on one within", async () => {
    const { sent, send } = recorder({
      "https://host.example/blog/wp-json/a": redirect(302, "/other/wp-json/a"),
      "https://host.example/blog/wp-json/b": redirect(302, "/blog/wp-json/c"),
      "https://host.example/blog/wp-json/c": ok,
      "https://host.example/other/wp-json/a": ok,
    })
    const fetch = hostFetch({
      hosts: ["host.example"],
      fetch: send,
      credentialScope: "https://host.example/blog/wp-json",
    })
    const signed = { headers: { authorization: "Basic eA==" } }
    await expect(fetch("https://host.example/blog/wp-json/../../other/wp-json/x", signed)).rejects.toMatchObject({
      code: "configuration_error",
      details: { sent: false },
    })
    await expect(fetch("https://host.example/blog/wp-jsonx/x", signed)).rejects.toMatchObject({
      code: "configuration_error",
    })
    await expect(fetch("https://host.example/blog/wp-json/..%2F..%2Fother/x", signed)).rejects.toMatchObject({
      code: "configuration_error",
    })
    expect(sent).toEqual([])
    await fetch("https://host.example/blog/wp-json/a", signed)
    await fetch("https://host.example/blog/wp-json/b", signed)
    expect(sent.map((one) => [one.url, one.headers.get("authorization")])).toEqual([
      ["https://host.example/blog/wp-json/a", "Basic eA=="],
      ["https://host.example/other/wp-json/a", null],
      ["https://host.example/blog/wp-json/b", "Basic eA=="],
      ["https://host.example/blog/wp-json/c", "Basic eA=="],
    ])
    expect((await fetch("https://host.example/other/wp-json/a")).status).toBe(200)
  })

  it("hands back the redirect itself when the caller asked for manual redirects", async () => {
    const { send } = recorder({ "https://api.acme.example/a": redirect(302, "https://evil.example.net/") })
    const fetch = hostFetch({ hosts: ["api.acme.example"], fetch: send })
    expect((await fetch("https://api.acme.example/a", { redirect: "manual" })).status).toBe(302)
  })

  it("stops its timer once the body is read, and still cuts a body that stalls", async () => {
    vi.useFakeTimers()
    try {
      const response = await hostFetch({ hosts: ["api.acme.example"], fetch: async () => new Response("ok") })(
        "https://api.acme.example/",
      )
      expect(vi.getTimerCount()).toBe(1)
      expect(await response.text()).toBe("ok")
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
    const stalls = async (_input: string | URL | Request, init?: RequestInit) =>
      new Response(
        new ReadableStream({
          start: (body) => init?.signal?.addEventListener("abort", () => body.error(init.signal?.reason)),
        }),
      )
    const response = await hostFetch({ hosts: ["api.acme.example"], fetch: stalls, timeoutMs: 5 })(
      "https://api.acme.example/",
    )
    await expect(response.text()).rejects.toMatchObject({ code: "timeout" })
  })

  it("names a timeout and a failed connection as CliErrors", async () => {
    const hang = (_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal?.reason)))
    await expect(
      hostFetch({ hosts: ["api.acme.example"], fetch: hang, timeoutMs: 1 })("https://api.acme.example/"),
    ).rejects.toMatchObject({ code: "timeout" })
    const { send } = recorder({})
    await expect(
      hostFetch({ hosts: ["api.acme.example"], fetch: send })("https://api.acme.example/"),
    ).rejects.toMatchObject({ code: "network_error" })
  })

  it("marks a failed name lookup or a refused connection as never sent, and a reset as maybe sent", async () => {
    const failing = (code: string) => async () => {
      throw new TypeError("fetch failed", { cause: Object.assign(new Error(code), { code }) })
    }
    for (const code of ["EAI_AGAIN", "ENOTFOUND", "ECONNREFUSED"])
      await expect(
        hostFetch({ hosts: ["api.acme.example"], fetch: failing(code) })("https://api.acme.example/"),
      ).rejects.toMatchObject({ code: "network_error", details: { sent: false } })
    const reset = await hostFetch({ hosts: ["api.acme.example"], fetch: failing("ECONNRESET") })(
      "https://api.acme.example/",
    ).catch((error: unknown) => error)
    expect(reset).toMatchObject({ code: "network_error" })
    expect((reset as { details: Record<string, unknown> }).details.sent).toBeUndefined()
  })

  it("keeps no mark when a redirect's next hop fails, since the first request arrived", async () => {
    let calls = 0
    const send = async () => {
      if (calls++ === 0)
        return new Response(null, { status: 307, headers: { location: "https://api.acme.example/next" } })
      throw new TypeError("fetch failed", { cause: Object.assign(new Error("EAI_AGAIN"), { code: "EAI_AGAIN" }) })
    }
    const failed = await hostFetch({ hosts: ["api.acme.example"], fetch: send })("https://api.acme.example/", {
      method: "POST",
      body: "{}",
    }).catch((error: unknown) => error)
    expect(failed).toMatchObject({ code: "network_error" })
    expect((failed as { details: Record<string, unknown> }).details.sent).toBeUndefined()
  })
})

/** Sends its headers and half an answer, then breaks the connection or goes silent. */
const halfAnswer = async () => {
  const server = createServer((request, response) => {
    if (request.url === "/moved") return void response.writeHead(303, { location: "/reset" }).end()
    response.writeHead(200, { "content-type": "application/json" })
    response.write('{"items":[')
    if (request.url === "/reset") setTimeout(() => response.destroy(), 20)
  }).listen(0, "127.0.0.1")
  await new Promise((resolve) => server.once("listening", resolve))
  onTestFinished(() => {
    server.closeAllConnections()
    server.close()
  })
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

describe("an answer cut short", () => {
  const fetch = hostFetch({ hosts: ["127.0.0.1"], timeoutMs: 200 })

  it.each([
    ["GET", "/reset", "network_error", { retryable: true }],
    ["GET", "/stall", "timeout", { retryable: true }],
    ["POST", "/reset", "network_error", { sent: true }],
    ["POST", "/stall", "timeout", { sent: true }],
    ["POST", "/moved", "network_error", { sent: true }],
  ])(
    "is the same error as an unreachable host, and never retryable for a write: %s %s",
    async (method, path, code, details) => {
      const origin = await halfAnswer()
      for (const read of ["json", "text", "arrayBuffer"] as const) {
        const response = await fetch(`${origin}${path}`, { method })
        const error = await response[read]().catch((caught: unknown) => caught)
        expect(error).toBeInstanceOf(CliError)
        expect(error).toMatchObject({ code })
        expect((error as CliError).details).toEqual(details)
      }
    },
  )

  it("keeps the caller's own reason when the caller stopped it", async () => {
    const stop = new AbortController()
    const response = await fetch(`${await halfAnswer()}/stall`, { signal: stop.signal })
    const read = response.json()
    const reason = new DOMException("the run's time is up", "TimeoutError")
    stop.abort(reason)
    await expect(read).rejects.toBe(reason)
  })
})
