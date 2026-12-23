import type { SourceFile } from "./network.js"

export interface RaisedReasons {
  sources: readonly SourceFile[]
  /** Every reason the built CLI knows: its own, cli-core's and cli-base's. */
  registered: ReadonlySet<string>
}

const RAISED = /\bnew\s+CliError\s*\(/g
const REASON = /\breason:\s*"([a-z][\w-]*(?:\.[\w-]+)+)"/g
const STRINGS = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g

/** The end of the call whose arguments start at `open`; a parenthesis inside a string does not count. */
const endOfCall = (code: string, open: number): number => {
  let depth = 1
  for (let at = open; at < code.length; at += 1) {
    if (code[at] === "(") depth += 1
    else if (code[at] === ")" && --depth === 0) return at
  }
  return code.length
}

/** Reasons given to a `CliError` as text; one built from a variable or passed by a helper is not seen. */
export const unregisteredReasons = ({ sources, registered }: RaisedReasons): { target: string; message: string }[] => {
  const found = new Map<string, string>()
  for (const { path, text } of sources) {
    const code = text.replace(STRINGS, (string) => " ".repeat(string.length))
    for (const call of code.matchAll(RAISED)) {
      const open = call.index + call[0].length
      for (const [, reason = ""] of text.slice(open, endOfCall(code, open)).matchAll(REASON))
        if (!registered.has(reason))
          found.set(
            `${path} ${reason}`,
            `nobody registered "${reason}", so the error prints its code's general reason instead; add it to the CLI's defineReasons list`,
          )
    }
  }
  return [...found].map(([target, message]) => ({ target, message }))
}
