import type { ChildProcessWithoutNullStreams } from "node:child_process"
import crossSpawn from "cross-spawn"
import { executableEnvironment, executableOnPath } from "../executable.js"

export type McpClient = "codex" | "claude-code" | "hermes"

export interface StdioEntry {
  type: "stdio"
  command: string
  args: string[]
  env?: Record<string, string>
}

export interface CommandResult {
  status: number | null
  error?: Error
  stdout: string
  stderr: string
}

export interface RunOptions {
  /** Typed into the program's questions. */
  input?: string
  timeoutMs?: number
}

export type RunCommand = (file: string, args: string[], options?: RunOptions) => CommandResult

const realRun: RunCommand = (file, args, { input, timeoutMs = 10_000 } = {}) => {
  const result = crossSpawn.sync(executableOnPath(file, process.env), args, {
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 256_000,
    env: executableEnvironment(process.env),
    windowsHide: true,
    ...(input === undefined ? {} : { input }),
  })
  return { status: result.status, error: result.error, stdout: result.stdout ?? "", stderr: result.stderr ?? "" }
}

const executable = (client: McpClient): string =>
  client === "codex" ? "codex" : client === "hermes" ? "hermes" : "claude"

// Hermes asks before it adds or removes and exits 0 whatever happens, so the answer is typed in and the result read
// back from its config. An empty line takes each question's default: enable every tool, but never save a server it
// could not start, overwrite one or keep one the owner asked to remove (hermes_cli/mcp_config.py, Hermes 0.19).
const HERMES_ANSWER = { input: "\n", timeoutMs: 120_000 }

const presentIn = (client: McpClient, name: string, run: RunCommand): boolean => {
  const state = lookUp(client, name, run)
  if (state === "unavailable") throw new Error(`${executable(client)} is not installed or could not be started`)
  return state === "registered"
}

/** @experimental */
export const setupArguments = (client: McpClient, name: string, entry: StdioEntry): string[] => {
  const pairs = Object.entries(entry.env ?? {}).map(([key, value]) => `${key}=${value}`)
  if (client === "hermes") {
    // Hermes's --env takes every pair after one flag, and --args takes the rest of the line, so it comes last.
    const env = pairs.length > 0 ? ["--env", ...pairs] : []
    return ["mcp", "add", name, "--command", entry.command, ...env, "--args", ...entry.args]
  }
  const variables = pairs.flatMap((pair) => ["--env", pair])
  if (client === "codex") return ["mcp", "add", name, ...variables, "--", entry.command, ...entry.args]
  return ["mcp", "add", "--scope", "user", name, ...variables, "--", entry.command, ...entry.args]
}

const checkName = (name: string) => {
  if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(name)) throw new Error("the MCP name must be letters, digits, _ or -")
}

/**
 * `unavailable`: the client is not installed here, or could not be started.
 *
 * @experimental
 */
export type StdioEntryState = "registered" | "missing" | "unavailable"

const lookUp = (client: McpClient, name: string, run: RunCommand): StdioEntryState => {
  const file = executable(client)
  const existing =
    client === "hermes"
      ? run(file, ["config", "get", `mcp_servers.${name}`, "--json"])
      : run(file, ["mcp", "get", name, ...(client === "codex" ? ["--json"] : [])])
  if (existing.error) return "unavailable"
  if (existing.status === 0) return "registered"
  if (!/No MCP server named|Config key not set/i.test(existing.stdout + existing.stderr)) {
    throw new Error(`${file} could not check its MCP configuration`)
  }
  return "missing"
}

/**
 * Whether the client has a server by this name; reads only, through the client's own `mcp get` (Hermes:
 * `config get mcp_servers.<name>`).
 *
 * @experimental
 */
export const stdioEntryStatus = (
  client: McpClient,
  name: string,
  { run = realRun }: { run?: RunCommand } = {},
): { client: McpClient; name: string; state: StdioEntryState } => {
  checkName(name)
  return { client, name, state: lookUp(client, name, run) }
}

/** @experimental */
export const removeArguments = (client: McpClient, name: string): string[] =>
  // Claude Code without a scope removes from whichever scope holds the name, which may be a project's own entry.
  client === "claude-code" ? ["mcp", "remove", "--scope", "user", name] : ["mcp", "remove", name]

/**
 * Takes out what `installStdioEntry` added; a name the client does not have is left alone and reported.
 *
 * @experimental
 */
export const removeStdioEntry = (
  client: McpClient,
  name: string,
  { run = realRun }: { run?: RunCommand } = {},
): { client: McpClient; name: string; removed: boolean } => {
  checkName(name)
  if (!presentIn(client, name, run)) return { client, name, removed: false }
  const file = executable(client)
  const removed = run(file, removeArguments(client, name), client === "hermes" ? HERMES_ANSWER : {})
  if (removed.status !== 0 || removed.error) throw new Error(`${file} could not remove ${name}`)
  if (client === "hermes" && lookUp(client, name, run) !== "missing") throw new Error(`${file} kept ${name}`)
  return { client, name, removed: true }
}

export const installStdioEntry = (
  client: McpClient,
  name: string,
  entry: StdioEntry,
  { run = realRun }: { run?: RunCommand } = {},
): { client: McpClient; name: string; command: string[] } => {
  checkName(name)
  if (!entry.command || entry.args.some((arg) => arg.includes("\0"))) throw new Error("invalid MCP command")
  const file = executable(client)
  if (presentIn(client, name, run)) throw new Error(`${name} is already configured in ${file}; remove it there first`)
  const args = setupArguments(client, name, entry)
  const added = run(file, args, client === "hermes" ? HERMES_ANSWER : {})
  if (added.status !== 0 || added.error) throw new Error(`${file} could not add ${name}`)
  if (client === "hermes" && lookUp(client, name, run) !== "registered")
    throw new Error(`${file} did not add ${name}: it could not start the server or list its tools`)
  return { client, name, command: [entry.command, ...entry.args] }
}

export interface ProbeResult {
  tools: string[]
  potentialWrites: string[]
}

export const probeStdio = async (
  entry: StdioEntry,
  {
    timeoutMs = 10_000,
    start = (file: string, args: string[], env: NodeJS.ProcessEnv) =>
      crossSpawn(executableOnPath(file, env), args, {
        env: executableEnvironment(env),
        stdio: "pipe",
        windowsHide: true,
      }) as ChildProcessWithoutNullStreams,
  }: {
    timeoutMs?: number
    start?: (file: string, args: string[], env: NodeJS.ProcessEnv) => ChildProcessWithoutNullStreams
  } = {},
): Promise<ProbeResult> => {
  const child = start(entry.command, entry.args, { ...process.env, ...entry.env })
  let buffer = ""
  let timer: NodeJS.Timeout | undefined
  const pending = new Map<
    number,
    { resolve: (value: Record<string, unknown>) => void; reject: (reason: Error) => void }
  >()
  const request = (id: number, method: string, params: object) =>
    new Promise<Record<string, unknown>>((resolve, reject) => {
      pending.set(id, { resolve, reject })
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`)
    })
  const fail = (error: Error) => {
    for (const waiter of pending.values()) waiter.reject(error)
    pending.clear()
  }
  child.on("error", () => fail(new Error("the MCP server could not be started")))
  child.on("exit", () => fail(new Error("the MCP server exited before answering")))
  child.stdin.on("error", () => fail(new Error("the MCP server closed its input")))
  child.stdout.setEncoding("utf8")
  child.stdout.on("data", (chunk: string) => {
    buffer += chunk
    if (buffer.length > 1_000_000) return fail(new Error("the MCP server sent too much output"))
    for (let newline = buffer.indexOf("\n"); newline !== -1; newline = buffer.indexOf("\n")) {
      const line = buffer.slice(0, newline)
      buffer = buffer.slice(newline + 1)
      try {
        const value = JSON.parse(line) as { id?: unknown; result?: Record<string, unknown>; error?: unknown }
        if (typeof value.id !== "number") continue
        const waiter = pending.get(value.id)
        if (!waiter) continue
        pending.delete(value.id)
        if (value.error) waiter.reject(new Error("the MCP server rejected the handshake"))
        else waiter.resolve(value.result ?? {})
      } catch {
        fail(new Error("the MCP server sent invalid JSON"))
      }
    }
  })
  try {
    timer = setTimeout(() => fail(new Error("the MCP server did not answer in time")), timeoutMs)
    await request(1, "initialize", {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "cli-base-mcp-doctor", version: "1" },
    })
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`)
    const result = await request(2, "tools/list", {})
    const tools = result.tools
    if (!Array.isArray(tools)) throw new Error("the MCP server returned no tool list")
    const named = tools.filter(
      (item): item is { name: string; annotations?: { readOnlyHint?: boolean } } =>
        item !== null && typeof item === "object" && "name" in item && typeof item.name === "string",
    )
    if (named.length !== tools.length) throw new Error("the MCP server returned an invalid tool list")
    return {
      tools: named.map((item) => item.name),
      potentialWrites: named.filter((item) => item.annotations?.readOnlyHint !== true).map((item) => item.name),
    }
  } finally {
    if (timer) clearTimeout(timer)
    pending.clear()
    child.stdin.end()
    child.kill()
  }
}
