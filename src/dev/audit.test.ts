import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Command } from "commander"
import * as v from "valibot"
import { beforeEach, describe, expect, it } from "vitest"
import { commandsDocument } from "../commands/document.js"
import { annotate } from "../commands/index.js"
import { AUDIT_RULES, PARITY_GROUPS, type ParityGroup, REQUIRED_ROOTS, SHARED_DIFFERENCES } from "../standards/audit.js"
import { listEnvelopeSchema } from "../standards/output.js"
import { VOCABULARY } from "../standards/vocabulary.js"
import { type AuditInput, type AuditOptions, auditClis, scorecardTable, snakeKeys } from "./audit.js"
import { familyPackages, installFamily } from "./family.js"
import { type DevIo, main } from "./main.js"

const READS = { remote: "read", local: "none" } as const

const tool = (cli: string, build: (root: Command) => void = () => {}): Command => {
  const root = new Command(cli)
    .description("a tool")
    .option("--record", "keep this run")
    .option("--no-record", "do not keep it")
  const runs = root.command("runs").description("recorded runs")
  annotate(runs.command("list").description("recorded runs").argument("[query...]", "field:value terms"), {
    effects: READS,
    examples: [`${cli} runs list`],
    query: { entity: "run", backend: "native", fields: [] },
  })
  annotate(runs.command("show").description("one run").argument("<run>", "run id"), {
    effects: READS,
    examples: [`${cli} runs show 20261025T141828Z-a-202e1f`],
  })
  for (const name of ["commands", "doctor", "mcp", "upgrade"])
    annotate(root.command(name).description(`the ${name} command`), { effects: READS, examples: [`${cli} ${name}`] })
  const skill = root.command("skill").description("the agent skill")
  for (const name of ["show", "install"])
    annotate(skill.command(name).description(`${name} the skill`), {
      effects: READS,
      examples: [`${cli} skill ${name}`],
    })
  build(root)
  return root
}

const inputOf = (root: Command, extra: Partial<AuditInput> = {}): AuditInput => {
  const document = commandsDocument(root, { cli: root.name(), version: "1.0.0", contract: 0 })
  return { document, raw: document, ...extra }
}

const groups: ParityGroup[] = [
  { name: "pair", members: ["a", "b"], covers: "tree", differences: [] },
  { name: "every", members: ["a", "b", "c"], covers: ["search", "notes"], differences: [] },
]

const options = (more: Partial<AuditOptions> = {}): AuditOptions => ({
  groups,
  roots: REQUIRED_ROOTS,
  vocabulary: VOCABULARY,
  baseline: {},
  blocks: "new",
  ...more,
})

const notes =
  (summary: string, flags: [string, string][] = [], output?: string) =>
  (root: Command) => {
    const command = root
      .command("notes")
      .description("notes")
      .command("list")
      .description(summary)
      .argument("[query...]", "field:value terms")
    for (const [flag, about] of flags) command.option(flag, about)
    annotate(command, {
      effects: READS,
      examples: [`${root.name()} notes list`],
      query: { entity: "note", backend: "native", fields: [] },
      ...(output ? { output: { entity: output } } : {}),
    })
  }

const cross = (inputs: AuditInput[], rule: string, more: Partial<AuditOptions> = {}) =>
  auditClis(inputs, options(more))
    .findings.filter((finding) => finding.rule === rule)
    .map((finding) => `${finding.target}: ${finding.message}`)

const clean = () => [tool("a", notes("list notes")), tool("b", notes("list notes")), tool("c", notes("list notes"))]

const failing: Record<string, () => AuditInput[]> = {
  "shared-command-contract": () => [
    inputOf(tool("a"), { contracts: { doctor: { name: "doctor", description: "a different doctor" } } }),
  ],
  "required-root": () => [inputOf(tool("a")), inputOf(new Command("b").description("no roots"))],
  "same-path-contract": () => [
    inputOf(tool("a", notes("list notes", [["--limit <n>", "how many"]]))),
    inputOf(tool("b", notes("list notes", [["--limit <count>", "how many"]]))),
  ],
  "same-flag-meaning": () => [
    inputOf(tool("a", (root) => root.option("--limit <n>", "how many"))),
    inputOf(tool("c", (root) => root.option("--limit", "limit it"))),
  ],
  "same-entity-schema": () => [
    inputOf(tool("a", notes("list notes", [], "note")), { schemas: { note: { type: "object" } } }),
    inputOf(tool("c", notes("list notes", [], "note")), { schemas: { note: { type: "array" } } }),
  ],
  "same-error-reason": () => [
    inputOf(tool("a"), {
      reasons: [{ reason: "note.missing", code: "not_found", message: "nothing found by that name", details: [] }],
    }),
    inputOf(tool("c"), { reasons: [] }),
  ],
}

describe("audit rules", () => {
  it("passes CLIs that agree, and fails a fixture for each cross-CLI rule", () => {
    expect(Object.keys(failing).sort()).toEqual(AUDIT_RULES.map((rule) => rule.id).sort())
    for (const rule of Object.keys(failing)) {
      expect(
        cross(
          clean().map((root) => inputOf(root)),
          rule,
        ),
        rule,
      ).toEqual([])
      expect(cross(failing[rule]?.() ?? [], rule).length, rule).toBeGreaterThan(0)
    }
  })

  it("accepts core-owned provider variants only while their exact inherited definitions remain intact", () => {
    const left = inputOf(tool("a", notes("list stored notes")))
    const right = inputOf(tool("b", notes("list imported notes")))
    const reference = (input: AuditInput) => {
      const command = input.document.commands.find((command) => command.name === "notes")?.commands[0]
      if (!command) throw new Error("missing fixture command")
      const { path: _, usage: __, commands: ___, ...fields } = command
      return { "notes list": fields }
    }
    left.contracts = reference(left)
    right.contracts = reference(right)
    expect(cross([left, right], "same-path-contract")).toHaveLength(1)
    expect(
      auditClis([left, right], options()).blocking.filter((finding) => finding.rule === "same-path-contract"),
    ).toEqual([])
    right.contracts = {
      ...right.contracts,
      "notes list": { ...right.contracts["notes list"], description: "the original imported notes" },
    }
    expect(
      auditClis([left, right], options()).blocking.some((finding) => finding.rule === "shared-command-contract"),
    ).toBe(true)
    expect(auditClis([left, right], options()).blocking.some((finding) => finding.rule === "same-path-contract")).toBe(
      true,
    )
  })

  it("names the missing root and the CLI that lacks it", () => {
    expect(cross([inputOf(tool("a")), inputOf(tool("b", () => {}).description("x"))], "required-root")).toEqual([])
    const bare = new Command("b").description("bare")
    expect(cross([inputOf(tool("a")), inputOf(bare)], "required-root")).toContain(
      'b skill install: no "skill install": installs the agent skill',
    )
  })

  it("compares options, output and summary of a shared path, ignoring the CLI's own name", () => {
    const found = cross(
      [
        inputOf(tool("a", notes("list notes in a", [["--limit <n>", "how many"]], "note"))),
        inputOf(tool("b", notes("list notes in b", [["--all", "every note"]], "memo"))),
      ],
      "same-path-contract",
    )
    expect(found).toEqual([
      "a+b notes list --all: a: absent, b: switch",
      "a+b notes list --limit: a: <n>, b: absent",
      "a+b notes list: output: a: note, b: memo",
    ])
  })

  it("holds wa to the shared roots of the other CLIs in the shipped groups", () => {
    const found = cross(
      [
        inputOf(tool("wcat", notes("list notes", [["--limit <n>", "how many"]]))),
        inputOf(tool("wa", notes("list notes"))),
      ],
      "same-path-contract",
      { groups: PARITY_GROUPS },
    )
    expect(found).toEqual(["wa+wcat notes list --limit: wa: absent, wcat: <n>"])
  })

  it("reports a path one member of a whole-tree group lacks, and not one outside a group's roots or members", () => {
    const chats = (root: Command) => {
      annotate(root.command("chats").description("chats").command("list").description("list chats"), {
        effects: READS,
        examples: [`${root.name()} chats list`],
      })
    }
    expect(cross([inputOf(tool("a", chats)), inputOf(tool("b"))], "same-path-contract")).toEqual([
      "a+b chats: presence: only in a",
      "a+b chats list: presence: only in a",
    ])
    const summaries = (summary: string) => (root: Command) => {
      annotate(
        root
          .command("chats")
          .description(summary)
          .command("list")
          .description(summary)
          .argument("[query...]", "field:value terms"),
        {
          effects: READS,
          examples: [`${root.name()} chats list`],
        },
      )
    }
    expect(
      cross([inputOf(tool("a", summaries("one"))), inputOf(tool("c", summaries("two")))], "same-path-contract"),
    ).toEqual([])
    expect(cross([inputOf(tool("a")), inputOf(tool("b")), inputOf(tool("c", chats))], "same-path-contract")).toEqual([])
  })

  it("compares a path within the groups that share a member, never across two groups with none in common", () => {
    const apart: ParityGroup[] = [...groups, { name: "other", members: ["x", "y"], covers: ["notes"], differences: [] }]
    const inputs = [
      inputOf(tool("a", notes("list notes", [["--limit <n>", "how many"]]))),
      inputOf(tool("b", notes("list notes", [["--limit <n>", "how many"]]))),
      inputOf(tool("x", notes("list notes", [["--all", "every note"]]))),
      inputOf(tool("y", notes("list notes", [["--all", "every note"]]))),
    ]
    expect(cross(inputs, "same-path-contract", { groups: apart })).toEqual([])
    const y = inputOf(tool("y", notes("list notes")))
    expect(cross([...inputs.slice(0, 3), y], "same-path-contract", { groups: apart })).toEqual([
      "x+y notes list --all: x: switch, y: absent",
    ])
  })

  it("compares a flag's kind of value across CLIs, globals included", () => {
    expect(cross(failing["same-flag-meaning"]?.() ?? [], "same-flag-meaning")).toEqual([
      "a+c --limit: a: <n>, c: switch",
    ])
  })

  it("takes every kind of value the vocabulary gives a flag as one meaning, and still reports another kind", () => {
    const to = (cli: string, ...values: string[]) =>
      inputOf(
        tool(cli, (root) => {
          values.forEach((value, at) => {
            root.command(`send${at}`).description("send a message").option(`--to ${value}`, "who it goes to")
          })
        }),
      )
    expect(cross([to("a", "<chat>"), to("c", "<address>", "<chat>")], "same-flag-meaning")).toEqual([])
    expect(cross([to("a", "<chat>"), to("c", "<n>")], "same-flag-meaning")).toEqual(["a+c --to: a: <chat>, c: <n>"])
  })

  it("reports --every when one CLI gives it a charge's <count-unit>, which is --period", () => {
    const every = (cli: string, value: string) =>
      inputOf(tool(cli, (root) => root.command("timer").description("a timer").option(`--every ${value}`, "repeat")))
    expect(cross([every("a", "<duration>"), every("c", "<count-unit>")], "same-flag-meaning")).toEqual([
      "a+c --every: a: <duration>, c: <count-unit>",
    ])
  })

  it("marks the schema and reason rules not measured for a CLI that gave no schemas or reasons", () => {
    const result = auditClis(failing["same-entity-schema"]?.() ?? [], options())
    const row = (cli: string, rule: string) => result.rows.find((one) => one.cli === cli && one.rule === rule)
    expect(row("a", "same-entity-schema")).toMatchObject({ measured: true, found: 1, new: 1 })
    expect(row("a", "same-error-reason")).toMatchObject({ measured: false })
  })

  it("accepts an entity difference named without its CLI list, and blocks every other one", () => {
    const declared = (target: string) =>
      options({
        groups: groups.map((group, index) =>
          index === 0
            ? {
                ...group,
                differences: [
                  { rule: "same-entity-schema", target, reason: "measured on the day the rule began to fail" },
                ],
              }
            : group,
        ),
      })
    const inputs = failing["same-entity-schema"]?.() ?? []
    expect(auditClis(inputs, declared("entity note")).blocking).toEqual([])
    expect(auditClis(inputs, declared("entity note")).problems).toEqual([])
    expect(auditClis(inputs, declared("entity person")).blocking.map((one) => one.target)).toEqual(["a+c entity note"])
  })

  it("in a family run, does not block the released CLI on an entity schema a published CLI shares, only on its own", () => {
    const withNote = (cli: string, type: string) =>
      inputOf(tool(cli, notes("list notes", [], "note")), { schemas: { note: { type } } })
    const blocks = (inputs: AuditInput[], more: Partial<AuditOptions>) =>
      auditClis(inputs, options(more)).blocking.map((one) => one.target)
    const lag = [withNote("a", "object"), withNote("b", "object"), withNote("c", "array")]
    expect(blocks(lag, { only: "a", family: true })).toEqual([])
    expect(blocks(lag, { only: "c", family: true })).toEqual(["a+b+c entity note"])
    // Two local builds would vouch for each other: only a family run, against published CLIs, lets it pass.
    expect(blocks(lag, { only: "a" })).toEqual(["a+b+c entity note"])
    const own = [withNote("a", "string"), withNote("b", "object"), withNote("c", "object")]
    expect(blocks(own, { only: "a", family: true })).toEqual(["a+b+c entity note"])
    const three = [withNote("a", "string"), withNote("b", "object"), withNote("c", "array")]
    expect(blocks(three, { only: "a", family: true })).toEqual(["a+b+c entity note"])
    expect(blocks([withNote("a", "string"), withNote("b", "object")], { only: "a", family: true })).toEqual([
      "a+b entity note",
    ])
  })

  it("finds a shared reason under another name, and one reason id with two codes", () => {
    const found = cross(
      [
        inputOf(tool("a"), {
          reasons: [
            { reason: "note.missing", code: "not_found", message: "Nothing found by that name", details: [] },
            { reason: "sync.failed", code: "provider_error", message: "the sync failed", details: [] },
          ],
        }),
        inputOf(tool("c"), {
          reasons: [{ reason: "sync.failed", code: "network_error", message: "the sync broke", details: [] }],
        }),
      ],
      "same-error-reason",
    )
    expect(found).toEqual([
      'a reason item.not-found=note.missing: one failure under 2 names: "nothing found by that name"',
      "a+c reason sync.failed: code: a: provider_error, c: network_error",
    ])
  })

  // A CLI on cli-core 0.717.0 or later gives account rename profile.unknown; the published CLIs on an older one still
  // name the failure twice, which is theirs to fix with their next bump, not the released CLI's.
  it("lets a CLI release while older CLIs still name an unknown profile twice", () => {
    const message = "no profile by this name on this computer"
    const remove = { reason: "account-remove.unknown-profile", code: "not_found" as const, message, details: [] }
    const rename = { reason: "account-rename.unknown-profile", code: "not_found" as const, message, details: [] }
    const inputs = [inputOf(tool("a"), { reasons: [remove] }), inputOf(tool("b"), { reasons: [remove, rename] })]
    const blocking = (shared: AuditOptions["shared"]) =>
      auditClis(inputs, options({ only: "a", family: true, shared })).blocking.map((one) => one.target)
    expect(blocking([])).toContain("a+b reason account-remove.unknown-profile=account-rename.unknown-profile")
    expect(blocking(SHARED_DIFFERENCES)).toEqual([])
  })

  it("lets the CLIs move to cli-core 1.0 one by one while the unreadable config has its older names", () => {
    const message = "the config file cannot be read"
    const reason = (id: string) => ({ reason: id, code: "configuration_error" as const, message, details: [] })
    const blocking = (others: string[]) => {
      const inputs = [
        inputOf(tool("a"), { reasons: [reason("config.unreadable")] }),
        ...others.map((id, at) => inputOf(tool(`b${at}`), { reasons: [reason(id)] })),
      ]
      return auditClis(inputs, options({ only: "a", family: true, shared: SHARED_DIFFERENCES })).blocking
    }
    expect(blocking(["account-rename.config", "mail.config-unreadable"])).toEqual([])
    expect(blocking(["account-rename.config"])).toEqual([])
    expect(blocking(["mail.config-unreadable"])).toEqual([])
  })
})

describe("judging an audit", () => {
  const diverging = () => failing["same-path-contract"]?.() ?? []
  const target = "a+b notes list --limit"

  it("blocks contract drift even in a historical baseline, and counts resolved entries as fixed", () => {
    expect(auditClis(diverging(), options()).blocking.map((one) => one.target)).toContain(target)
    const baselined = auditClis(diverging(), options({ baseline: { "same-path-contract": [target] } }))
    expect(baselined.blocking.map((one) => one.target)).toContain(target)
    const fixed = auditClis(
      clean().map((root) => inputOf(root)),
      options({ baseline: { "same-path-contract": [target] } }),
    )
    expect(fixed.rows.find((one) => one.cli === "a" && one.rule === "same-path-contract")).toMatchObject({
      found: 0,
      fixed: 1,
    })
    expect(fixed.blocking).toEqual([])
  })

  it("leaves a baseline entry naming a CLI not in this run unjudged: not fixed, and kept on rewrite", () => {
    const wider = "a+b+c notes list --limit"
    const result = auditClis(diverging().slice(0, 2), options({ baseline: { "same-path-contract": [wider, target] } }))
    expect(result.rows.find((one) => one.cli === "a" && one.rule === "same-path-contract")).toMatchObject({
      baseline: 0,
      fixed: 0,
    })
    expect(result.nextBaseline["same-path-contract"]).toEqual([wider])
  })

  it("does not block on a cross-CLI divergence when blocking is off, but still on a lint violation", () => {
    const inputs = [
      ...diverging(),
      inputOf(
        tool("c", (root) =>
          annotate(root.command("grab").description("grab it"), { effects: READS, examples: ["c grab"] }),
        ),
      ),
    ]
    const rules = auditClis(inputs, options({ blocks: "never" })).blocking.map((one) => one.rule)
    expect(rules).toContain("unknown-verb")
    expect(rules).not.toContain("same-path-contract")
  })

  it("blocks only what names the CLI given with --for", () => {
    const inputs = [...diverging(), inputOf(tool("c"))]
    expect(
      auditClis(inputs, options({ only: "c" })).blocking.filter((one) => one.rule === "same-path-contract"),
    ).toEqual([])
  })

  it("leaves a declared difference out of the count, and fails a stale one", () => {
    const declared = groups.map((group) =>
      group.name === "pair"
        ? {
            ...group,
            differences: [
              {
                rule: "same-path-contract",
                target,
                expected: "a: <n>, b: <count>",
                reason: "the value names a count in b's provider",
              },
              { rule: "same-path-contract", target: "a+b gone", reason: "a divergence fixed long ago" },
            ],
          }
        : group,
    )
    const result = auditClis(diverging(), options({ groups: declared }))
    expect(result.blocking.map((one) => one.target)).not.toContain(target)
    expect(result.rows.find((one) => one.cli === "a" && one.rule === "same-path-contract")).toMatchObject({
      overridden: 1,
    })
    expect(result.problems).toContain(
      "stale difference in pair, no such divergence — remove it: same-path-contract a+b gone",
    )
  })

  it("accepts a CLI's absent flag by name, however many other CLIs share it, and fails a stale one", () => {
    const withLimit = (cli: string) => inputOf(tool(cli, notes("list notes", [["--limit <n>", "how many"]])))
    const declare = (absent: string): ParityGroup[] => [
      {
        name: "pair",
        members: ["a", "b", "c"],
        covers: "tree",
        differences: [
          { rule: "same-path-contract", target: "notes list --limit", absent, reason: "a has no limit by design" },
        ],
      },
    ]
    const judge = (inputs: AuditInput[], absent = "a") => auditClis(inputs, options({ groups: declare(absent) }))

    for (const others of [["b"], ["b", "c"]]) {
      const result = judge([inputOf(tool("a", notes("list notes"))), ...others.map(withLimit)])
      expect(result.problems).toEqual([])
      expect(result.blocking.map((one) => one.target)).toEqual([])
    }

    const disagreeing = judge([
      inputOf(tool("a", notes("list notes"))),
      withLimit("b"),
      inputOf(tool("c", notes("list notes", [["--limit <count>", "how many"]]))),
    ])
    expect(disagreeing.blocking.map((one) => one.target)).toContain("a+b+c notes list --limit")

    const stale = judge([withLimit("a"), withLimit("b")])
    expect(stale.problems).toEqual([
      "stale difference in pair, no such divergence — remove it: same-path-contract notes list --limit (absent in a)",
    ])
  })

  it("accepts the one CLI whose summary differs by name, while the others agree, and fails a stale one", () => {
    const said = (cli: string, summary: string) =>
      inputOf(tool(cli, (root) => void root.command("notes").description("notes").command("list").summary(summary)))
    const judge = (inputs: AuditInput[]) =>
      auditClis(
        inputs,
        options({
          groups: [
            {
              name: "pair",
              members: ["a", "b", "c"],
              covers: "tree",
              differences: [
                {
                  rule: "same-path-contract",
                  target: "notes list: summary",
                  differs: "a",
                  reason: "a names itself where the others name the profile",
                },
              ],
            },
          ],
        }),
      )
    const summaries = (inputs: AuditInput[]) =>
      judge(inputs).blocking.filter((one) => one.target.endsWith("notes list: summary"))

    for (const others of [["b"], ["b", "c"]]) {
      const result = judge([said("a", "a's notes"), ...others.map((cli) => said(cli, "this profile's notes"))])
      expect(result.problems).toEqual([])
      expect(summaries([said("a", "a's notes"), ...others.map((cli) => said(cli, "this profile's notes"))])).toEqual([])
    }
    expect(summaries([said("a", "a's notes"), said("b", "this profile's notes"), said("c", "c's own")])).toHaveLength(1)
    expect(judge([said("a", "same"), said("b", "same")]).problems).toEqual([
      "stale difference in pair, no such divergence — remove it: same-path-contract notes list: summary (differs in a)",
    ])
  })

  it("accepts a flag only one CLI has by name, however many other CLIs lack it, and fails a stale one", () => {
    const withAll = (cli: string) => inputOf(tool(cli, notes("list notes", [["--all", "every note"]])))
    const without = (cli: string) => inputOf(tool(cli, notes("list notes")))
    const judge = (inputs: AuditInput[]) =>
      auditClis(
        inputs,
        options({
          groups: [
            {
              name: "pair",
              members: ["a", "b", "c"],
              covers: "tree",
              differences: [
                {
                  rule: "same-path-contract",
                  target: "notes list --all",
                  only: "a",
                  reason: "only a lists every note",
                },
              ],
            },
          ],
        }),
      )

    for (const others of [["b"], ["b", "c"]]) {
      const result = judge([withAll("a"), ...others.map(without)])
      expect(result.problems).toEqual([])
      expect(result.blocking.map((one) => one.target)).toEqual([])
    }

    expect(judge([withAll("a"), withAll("b"), without("c")]).blocking.map((one) => one.target)).toContain(
      "a+b+c notes list --all",
    )
    expect(judge([without("a"), without("b")]).problems).toEqual([
      "stale difference in pair, no such divergence — remove it: same-path-contract notes list --all (only in a)",
    ])
  })

  it("judges a CLI's lint rules by its own lint folder when given", () => {
    const grab = tool("a", (root) =>
      annotate(root.command("grab").description("grab it"), { effects: READS, examples: ["a grab"] }),
    )
    const own = { baseline: { "unknown-verb": ["grab"] }, overrides: [], budget: 10 }
    const result = auditClis([inputOf(grab, { lint: own }), inputOf(tool("b"))], options())
    expect(result.rows.find((one) => one.cli === "a" && one.rule === "unknown-verb")).toMatchObject({
      baseline: 1,
      new: 0,
    })
    expect(result.nextBaseline["unknown-verb"]).toEqual([])
  })

  it("reads a camelCase document from a CLI on an older cli-base, and key-casing reports it", () => {
    const document = commandsDocument(tool("a"), { cli: "a", version: "1.0.0", contract: 0 })
    const camel = JSON.parse(
      JSON.stringify(document)
        .replaceAll('"global_options"', '"globalOptions"')
        .replaceAll('"takes_value"', '"takesValue"')
        .replaceAll('"exit_codes"', '"exitCodes"'),
    )
    expect(snakeKeys(camel)).toEqual(snakeKeys(document))
    const result = auditClis([{ document, raw: camel }, inputOf(tool("b"))], options())
    expect(result.findings.filter((one) => one.rule === "key-casing").map((one) => one.target)).toContain(
      "a: commands --json: globalOptions",
    )
  })

  it("counts a reserved path built by hand, blocks nothing on it, and baselines none of it", () => {
    const result = auditClis([inputOf(tool("a")), inputOf(tool("b"))], options())
    expect(result.findings.filter((one) => one.rule === "reserved-shared-command").map((one) => one.target)).toEqual([
      "a: doctor",
      "a: mcp",
      "b: doctor",
      "b: mcp",
    ])
    expect(result.blocking.filter((one) => one.rule === "reserved-shared-command")).toEqual([])
    expect(result.nextBaseline["reserved-shared-command"]).toEqual([])
  })

  it("prints the scorecard as a table: lines with findings or not measured, and a total per CLI", () => {
    const result = auditClis(failing["same-path-contract"]?.() ?? [], options())
    expect(
      scorecardTable(result.rows.filter((row) => !row.rule.startsWith("option") && row.rule !== "key-casing")),
    ).toMatchInlineSnapshot(`
      "cli  rule                     found  baseline  overridden  new  fixed
      a    reserved-shared-command      2         0           0    2      0
      a    shared-command-contract    n/a       n/a         n/a  n/a    n/a
      a    same-path-contract           1         0           0    1      0
      a    same-flag-meaning            1         0           0    1      0
      a    same-entity-schema         n/a       n/a         n/a  n/a    n/a
      a    same-error-reason          n/a       n/a         n/a  n/a    n/a
      b    flag-two-meanings            1         0           0    1      0
      b    reserved-shared-command      2         0           0    2      0
      b    shared-command-contract    n/a       n/a         n/a  n/a    n/a
      b    same-path-contract           1         0           0    1      0
      b    same-flag-meaning            1         0           0    1      0
      b    same-entity-schema         n/a       n/a         n/a  n/a    n/a
      b    same-error-reason          n/a       n/a         n/a  n/a    n/a
      a    total                        4         0           0    4      0
      b    total                        5         0           0    5      0"
    `)
  })
})

describe("cli-dev audit", () => {
  let root: string
  let out: string[]
  let err: string[]
  let io: DevIo

  const write = (name: string, tree: Command) =>
    writeFileSync(
      join(root, name),
      JSON.stringify(commandsDocument(tree, { cli: tree.name(), version: "1.0.0", contract: 0 })),
    )
  const audit = (...args: string[]) => main(["audit", "--commands", "tg.json", "--commands", "max.json", ...args], io)

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "cli-dev-audit-"))
    out = []
    err = []
    io = { cwd: root, out: (text) => out.push(text), err: (text) => err.push(text) }
    write("tg.json", tool("tg", notes("list notes", [["--limit <n>", "how many"]])))
    write("max.json", tool("max", notes("list notes", [["--limit <count>", "how many"]])))
  })

  it("cannot bless contract drift by writing a baseline", async () => {
    expect(await audit()).toBe(1)
    expect(err.join("\n")).toContain("new  same-path-contract  max+tg notes list --limit: max: <count>, tg: <n>")
    expect(await audit("--write-baseline")).toBe(0)
    expect(await audit()).toBe(1)
  })

  it("compares the CLIs by the parity groups of a --groups file, and --differences adds to them", async () => {
    write("max.json", tool("max", notes("list the notes", [["--limit <n>", "how many"]])))
    writeFileSync(
      join(root, "groups.json"),
      JSON.stringify([{ name: "outside", members: ["tg", "max"], covers: ["notes"], differences: [] }]),
    )
    writeFileSync(
      join(root, "differences.json"),
      JSON.stringify([
        {
          group: "outside",
          rule: "same-path-contract",
          target: "max+tg notes list: summary",
          expected: 'max: "list the notes", tg: "list notes"',
          reason: "the two tools word the summary differently on purpose",
        },
      ]),
    )
    expect(await audit("--groups", "groups.json")).toBe(1)
    expect(err.join("\n")).toContain("new  same-path-contract  max+tg notes list: summary")
    expect(await audit("--groups", "groups.json", "--differences", "differences.json")).toBe(0)
    expect(await audit("--differences", "differences.json")).toBe(2)
    expect(err.at(-1)).toBe("differences.json: unknown group outside")
  })

  it("keeps cli-base's entity and reason differences, warning past their review, when --groups replaces its groups", async () => {
    write("tg.json", tool("tg", notes("list notes", [["--limit <n>", "how many"]], "hit")))
    write("max.json", tool("max", notes("list notes", [["--limit <n>", "how many"]], "hit")))
    writeFileSync(join(root, "tg-schemas.json"), JSON.stringify({ hit: { type: "object" } }))
    writeFileSync(join(root, "max-schemas.json"), JSON.stringify({ hit: { type: "array" } }))
    writeFileSync(
      join(root, "groups.json"),
      JSON.stringify([{ name: "outside", members: ["tg", "max"], covers: ["notes"], differences: [] }]),
    )
    const schemas = ["--schemas", "tg=tg-schemas.json", "--schemas", "max=max-schemas.json"]
    io.now = () => new Date("2026-11-12T12:00:00Z")
    expect(await audit("--groups", "groups.json", ...schemas)).toBe(0)
    expect(err.join("\n")).not.toContain("new  same-entity-schema")
    const due = (lines: string[]) => lines.filter((line) => line.includes('"same-entity-schema entity hit" was due'))
    err.length = 0
    io.now = () => new Date("2027-01-01T12:00:00Z")
    expect(await audit("--groups", "groups.json", ...schemas)).toBe(0)
    expect(due(err)).toHaveLength(1)
    writeFileSync(
      join(root, "differences.json"),
      JSON.stringify([
        { group: "outside", rule: "same-entity-schema", target: "entity hit", reason: "this CLI keeps its own date" },
      ]),
    )
    expect(await audit("--groups", "groups.json", "--differences", "differences.json", ...schemas)).toBe(0)
  })

  it("warns of a difference near its review_after and fails one long past it", async () => {
    write("max.json", tool("max", notes("list the notes", [["--limit <n>", "how many"]])))
    writeFileSync(
      join(root, "groups.json"),
      JSON.stringify([{ name: "outside", members: ["tg", "max"], covers: ["notes"], differences: [] }]),
    )
    const differences = (review_after: string) =>
      writeFileSync(
        join(root, "differences.json"),
        JSON.stringify([
          {
            group: "outside",
            rule: "same-path-contract",
            target: "max+tg notes list: summary",
            expected: 'max: "list the notes", tg: "list notes"',
            reason: "the two tools word the summary differently on purpose",
            review_after,
          },
        ]),
      )
    io.now = () => new Date("2026-11-12T12:00:00Z")
    differences("2026-11-01")
    expect(await audit("--groups", "groups.json", "--differences", "differences.json")).toBe(0)
    expect(err.join("\n")).toContain('warning  parity difference: "same-path-contract max+tg notes list: summary"')
    differences("2026-10-01")
    expect(await audit("--groups", "groups.json", "--differences", "differences.json")).toBe(1)
    expect(err.join("\n")).toContain("was due for review on 2026-10-01")
  })

  it("lists --groups in its help", async () => {
    expect(await main(["audit", "--help"], io)).toBe(0)
    expect(out.join("\n")).toContain("--groups <file>")
  })

  it("refuses a --groups file that is not a list of parity groups", async () => {
    writeFileSync(join(root, "groups.json"), JSON.stringify([{ name: "alone", members: ["tg"], covers: "tree" }]))
    expect(await audit("--groups", "groups.json")).toBe(2)
    expect(err.at(-1)).toMatch(/^groups\.json: .*members/)
  })

  it("requires both schemas and reasons for a complete file-based audit", async () => {
    expect(await audit("--complete")).toBe(1)
    expect(err.join("\n")).toContain("complete audit needs nonempty entity schemas")
    expect(err.join("\n")).toContain("complete audit needs declared error reasons")
  })

  it("measures complete runtime evidence and refuses an unowned required root", async () => {
    const binary = (cli: string, omitDoctor = false) => {
      const document = inputOf(tool(cli)).document
      const contracts: Record<string, unknown> = {}
      const capture = (commands: Readonly<typeof document.commands>) => {
        for (const command of commands) {
          const { path, usage: _, commands: children, ...contract } = command
          if (!omitDoctor || path.join(" ") !== "doctor") contracts[path.join(" ")] = contract
          capture(children)
        }
      }
      capture(document.commands)
      const evidence = {
        contracts,
        schemas: { fixture: { type: "object" } },
        reasons: [
          { reason: "fixture.invalid", code: "validation_error", message: "invalid fixture request", details: [] },
        ],
      }
      const file = join(root, `${cli}.mjs`)
      writeFileSync(
        file,
        `process.stdout.write(JSON.stringify(process.argv.includes("info") ? ${JSON.stringify(evidence)} : ${JSON.stringify(document)}))`,
      )
      return file
    }
    const left = binary("tg"),
      right = binary("max")
    await main(["audit", "--cli", left, "--cli", right, "--complete", "--json"], io)
    expect(err.join("\n")).not.toContain("complete audit needs")
    const rows = JSON.parse(out.join("")).items as { rule: string; measured: boolean; new: number }[]
    expect(
      rows
        .filter((row) => ["shared-command-contract", "same-entity-schema", "same-error-reason"].includes(row.rule))
        .every((row) => row.measured && row.new === 0),
    ).toBe(true)
    out.length = 0
    err.length = 0
    binary("max", true)
    expect(await main(["audit", "--cli", left, "--cli", right, "--complete"], io)).toBe(1)
    expect(err.join("\n")).toContain("complete audit needs an inherited contract reference for doctor")
  })

  it("prints the scorecard as the list envelope with --json", async () => {
    await audit("--json")
    const row = v.strictObject({
      cli: v.string(),
      rule: v.string(),
      measured: v.boolean(),
      found: v.number(),
      baseline: v.number(),
      overridden: v.number(),
      new: v.number(),
      fixed: v.number(),
      new_targets: v.array(v.string()),
    })
    const envelope = v.parse(listEnvelopeSchema(row), JSON.parse(out.join("")))
    expect(envelope.items.find((one) => one.cli === "tg" && one.rule === "same-path-contract")).toMatchObject({
      found: 1,
      new: 1,
    })
  })

  it("needs two CLIs, and refuses an input for a CLI it does not audit", async () => {
    expect(await main(["audit", "--commands", "tg.json"], io)).toBe(2)
    expect(err).toContain("audit needs two or more CLIs: --cli <bin> or --commands <file>, repeated")
    mkdirSync(join(root, "lint"))
    expect(await audit("--lint", "zm=lint", "--write-baseline")).toBe(1)
    expect(err).toContain("--lint names zm, which is not audited")
    expect(await audit("--schemas", "tg")).toBe(2)
    expect(err.at(-1)).toBe('--schemas takes <cli>=<path>, not "tg"')
  })
})

describe("audit --family", () => {
  it("installs every other published CLI of the parity groups", () => {
    expect([...familyPackages(PARITY_GROUPS, "b24")]).toEqual([
      ["amo", "@wirecat/amo-cli"],
      ["attio", "@wirecat/attio-cli"],
      ["drive", "@wirecat/drive-cli"],
      ["gcal", "@wirecat/gcal-cli"],
      ["hubspot", "@wirecat/hubspot-cli"],
      ["linear", "@wirecat/linear-cli"],
      ["mail", "@wirecat/mail-cli"],
      ["max", "@wirecat/max-cli"],
      ["tg", "@wirecat/tg-cli"],
      ["wa", "@wirecat/whatsapp-cli"],
      ["wcat", "@wirecat/wirecat"],
      ["wordpress", "@wirecat/wordpress-cli"],
      ["ydisk", "@wirecat/yandex-disk-cli"],
      ["zm", "@wirecat/zoom-cli"],
    ])
  })

  it("installs again when the registry drops the connection, and not when a package is missing", () => {
    const answer = (status: number, stderr: string) => ({
      pid: 1,
      output: [],
      stdout: "",
      stderr,
      status,
      signal: null,
    })
    const packages = new Map([
      ["tg", "@wirecat/tg-cli"],
      ["wcat", "@wirecat/wirecat"],
    ])
    const dropped = [answer(1, "npm error code ECONNRESET\nnpm error network read ECONNRESET"), answer(0, "")]
    const tries: string[][] = []
    const family = installFamily(
      packages,
      (args) => {
        tries.push(args)
        return dropped.shift() ?? answer(0, "")
      },
      0,
    )
    family.close()
    expect(tries).toHaveLength(2)
    expect([...family.bins.values()].map((bin) => bin.split(/[\\/]/).pop())).toEqual(["tg", "wcat-wirecat"])

    let missing = 0
    expect(() =>
      installFamily(
        packages,
        () => {
          missing++
          return answer(1, "npm error code E404")
        },
        0,
      ),
    ).toThrow(/E404/)
    expect(missing).toBe(1)

    let down = 0
    expect(() =>
      installFamily(
        packages,
        () => {
          down++
          return answer(1, "npm error network read ECONNRESET")
        },
        0,
      ),
    ).toThrow(/ECONNRESET/)
    expect(down).toBe(3)
  })

  it("takes exactly one --cli, this CLI's own", async () => {
    const err: string[] = []
    const io: DevIo = { cwd: tmpdir(), out: () => {}, err: (text) => err.push(text) }
    expect(await main(["audit", "--family", "--commands", "tg.json"], io)).toBe(2)
    expect(err).toEqual(["audit --family takes one --cli: this CLI's built bin"])
  })
})
