import * as v from "valibot"
import { duplicates, parseRegistry, text, word } from "./registry.js"

/** @experimental */
export const LINT_SEVERITIES = ["high", "medium", "low"] as const

const lintRuleSchema = v.strictObject({
  id: word,
  severity: v.picklist(LINT_SEVERITIES),
  /** What the rule looks at; a violation's target names one of these. */
  scope: v.picklist(["command", "group", "argument", "option", "flag", "key", "source", "type", "skill"]),
  summary: text,
})

/** @experimental */
export type LintRule = v.InferOutput<typeof lintRuleSchema>
/** @experimental */
export type LintSeverity = (typeof LINT_SEVERITIES)[number]

/** @experimental */
export const defineLintRules = (input: unknown): LintRule[] =>
  parseRegistry("lint rules", v.array(lintRuleSchema), input, (rules) =>
    duplicates(rules.map((rule) => rule.id)).map((id) => `"${id}" is listed twice`),
  )

/**
 * Ids and severities follow the Azure CLI linter (`azdev linter`): a rule is named after what it finds.
 *
 * @experimental
 */
export const LINT_RULES: LintRule[] = defineLintRules([
  {
    id: "unknown-verb",
    severity: "high",
    scope: "command",
    summary:
      "a command's last word is a verb or view noun from the vocabulary; a top-level one may be a root word; under search, a resource or all",
  },
  {
    id: "unknown-resource",
    severity: "medium",
    scope: "group",
    summary: "a group is a resource from the vocabulary (plural, or a registered singular) or a root word",
  },
  {
    id: "flag-two-meanings",
    severity: "high",
    scope: "flag",
    summary: "a flag takes the same kind of value in every command, and the one the vocabulary gives it",
  },
  { id: "missing-command-help", severity: "high", scope: "command", summary: "every command has a summary" },
  {
    id: "missing-command-effects",
    severity: "high",
    scope: "command",
    summary: "every command that runs declares its effects: each leaf, and a group with an action of its own",
  },
  {
    id: "command-help-too-long",
    severity: "low",
    scope: "command",
    summary: "a summary is at most 80 characters",
  },
  {
    id: "command-example-count",
    severity: "low",
    scope: "command",
    summary: "a leaf command has one to three examples; generated commands are exempt",
  },
  {
    id: "faulty-help-example-parameters",
    severity: "high",
    scope: "command",
    summary: "an example starts with the tool, runs its own command, and gives only arguments and options it takes",
  },
  { id: "missing-argument-help", severity: "high", scope: "argument", summary: "every argument is described" },
  { id: "missing-option-help", severity: "high", scope: "option", summary: "every option is described" },
  {
    id: "key-casing",
    severity: "high",
    scope: "key",
    summary: "every key of a registered JSON Schema and of the commands document is snake_case",
  },
  {
    id: "filter-flag",
    severity: "high",
    scope: "option",
    summary: "a command that changes nothing filters with its query, not with a flag named after a field of its entity",
  },
  {
    id: "option-role",
    severity: "high",
    scope: "option",
    summary: "every option has a role in the vocabulary; a filter has none, it is a query field",
  },
  {
    id: "list-without-query",
    severity: "medium",
    scope: "command",
    summary: "a list that answers with an entity takes a query over that entity's fields",
  },
  {
    id: "query-example",
    severity: "high",
    scope: "command",
    summary: "every query field's example, and every default term, parses and validates",
  },
  {
    id: "nullable-list",
    severity: "medium",
    scope: "key",
    summary: "a list in a registered JSON Schema is never null: known empty is `[]`, not known is absent",
  },
  {
    id: "flag-synonym",
    severity: "medium",
    scope: "option",
    summary: "an option is not another name for a vocabulary flag: `--max` and `--take` are `--limit`",
  },
  {
    id: "identifier-name",
    severity: "high",
    scope: "key",
    summary: "an identifier key is one from the glossary: `run_id`, never `execution_id` or `log_id`",
  },
  {
    id: "log-attribute-key",
    severity: "high",
    scope: "key",
    summary: "no log attribute key on the allow-list names message text, a token or a phone number",
  },
  {
    id: "missing-run-log",
    severity: "high",
    scope: "group",
    summary:
      "the CLI keeps a failed run and reads it back: `runs list`, `runs show`, global `--record` and `--no-record`",
  },
  {
    id: "raw-network",
    severity: "high",
    scope: "source",
    summary:
      "the CLI's own source reaches the network only through `hostFetch`: no `node:http`, `https`, `net`, `tls`, `undici`, `axios`, `got`, `node-fetch` or `ws`, no global `fetch`",
  },
  {
    id: "undeclared-host",
    severity: "medium",
    scope: "source",
    summary: "every `http(s)://` host in the CLI's own source is in the manifest's `network.hosts`",
  },
  {
    id: "result-shape",
    severity: "medium",
    scope: "type",
    summary:
      "a list or search in the published TypeScript API returns `{ items, hasMore, nextOffset?, total? }`: no bare array, no `hits` or `has_more`",
  },
  {
    id: "reserved-shared-command",
    severity: "high",
    scope: "command",
    summary:
      "`session start|status|end|list`, `doctor`, `mcp`, `account remove`, `mirrors` and `complete` are cli-core's shared commands, never built by the CLI",
  },
  {
    id: "missing-account-remove",
    severity: "high",
    scope: "group",
    summary:
      "a CLI that signs in (`session start`) also has `account remove`, which WireCat Desktop removes an account with",
  },
  {
    id: "skill-description-size",
    severity: "medium",
    scope: "skill",
    summary: "a skill's description is at most 400 characters: what it does and when to use it (WC-GUIDE-2)",
  },
  {
    id: "skill-size",
    severity: "medium",
    scope: "skill",
    summary: "a SKILL.md is at most 6,144 bytes; detail goes into references it links (WC-GUIDE-3)",
  },
  {
    id: "skill-reference-size",
    severity: "medium",
    scope: "skill",
    summary: "a reference file is at most 12,288 bytes, and one over 100 lines opens with a contents list (WC-GUIDE-6)",
  },
  {
    id: "skill-wcat-line",
    severity: "medium",
    scope: "skill",
    summary: "a CLI that joins wcat says in its skill to search with `wcat search` first (WC-GUIDE-4)",
  },
  {
    id: "skill-description-wcat",
    severity: "medium",
    scope: "skill",
    summary:
      "a CLI that joins wcat names wcat in its skill's description, which the agent picks a skill by (WC-GUIDE-4)",
  },
  {
    id: "help-first-screen-size",
    severity: "medium",
    scope: "command",
    summary: "`<cli> --help` is at most 2,048 bytes and 30 lines (WC-GUIDE-7)",
  },
  {
    id: "help-command-size",
    severity: "medium",
    scope: "command",
    summary:
      "a command's `--help`, estimated from the commands document, is at most 4,096 bytes and 80 lines (WC-GUIDE-8)",
  },
  {
    id: "unregistered-reason",
    severity: "medium",
    scope: "command",
    summary: "every reason a CliError is raised with is registered, or it is replaced by its code's own (WC-OUT-15)",
  },
])

/**
 * `lint/baseline/<rule-id>.json`: today's violations of one rule, by target. It may only shrink.
 *
 * @experimental
 */
export const baselineSchema = v.array(text)

/** One `lint/overrides.json` entry: the exception, its reason, who keeps it and when to look again. */
export const overrideSchema = v.strictObject({
  rule: word,
  target: text,
  reason: v.pipe(text, v.minLength(10, "say why, in a sentence")),
  /** A GitHub handle or a team, `@octocat`. */
  owner: v.pipe(v.string(), v.regex(/^@[\w.-]+(\/[\w.-]+)?$/, "a GitHub handle or team, such as @octocat")),
  review_after: v.pipe(v.string(), v.isoDate("a date, YYYY-MM-DD")),
})

/**
 * `lint/overrides.json`: exceptions, each with its reason, who keeps it and when to look again; counted against a budget.
 *
 * @experimental
 */
export const overridesSchema = v.array(overrideSchema)

/** @experimental */
export type Override = v.InferOutput<typeof overridesSchema>[number]

/**
 * What the schemas cannot say, so they stay convertible to JSON Schema: no entry twice.
 *
 * @experimental
 */
export const baselineProblems = (targets: readonly string[]): string[] =>
  duplicates(targets).map((target) => `"${target}" is listed twice`)

/**
 * Days around an override's `review_after` that only warn: a review comes due without turning every CI run of the CLI
 * red on one morning, and a shared word due in several CLIs at once gets two weeks to land its fix.
 *
 * @experimental
 */
export const REVIEW_GRACE_DAYS = 14

const shiftDays = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

/** An exception that expires: a lint override, or a parity group's difference, which may leave the date out. */
export interface Dated {
  rule: string
  target: string
  review_after?: string
  owner?: string
}

const ask = (entry: Dated) => (entry.owner ? `; ask ${entry.owner}` : "")

/** Entries more than `REVIEW_GRACE_DAYS` past their `review_after` on `today` (YYYY-MM-DD). */
export const overdue = (entries: readonly Dated[], today: string): string[] =>
  entries
    .filter((entry) => entry.review_after !== undefined && shiftDays(entry.review_after, REVIEW_GRACE_DAYS) < today)
    .map((entry) => `"${entry.rule} ${entry.target}" was due for review on ${entry.review_after}${ask(entry)}`)

/**
 * No entry twice, and none overdue.
 *
 * @experimental
 */
export const overridesProblems = (entries: readonly Override[], today: string): string[] => [
  ...duplicates(entries.map((entry) => `${entry.rule} ${entry.target}`)).map((both) => `"${both}" is listed twice`),
  ...overdue(entries, today),
]

/**
 * Entries whose `review_after` is at most `REVIEW_GRACE_DAYS` away on either side: due soon, or due and not failing yet.
 *
 * @experimental
 */
export const overridesDueSoon = (entries: readonly Dated[], today: string, check = "lint"): string[] =>
  entries.flatMap((entry) =>
    entry.review_after !== undefined &&
    entry.review_after <= shiftDays(today, REVIEW_GRACE_DAYS) &&
    shiftDays(entry.review_after, REVIEW_GRACE_DAYS) >= today
      ? [
          `"${entry.rule} ${entry.target}" is due for review on ${entry.review_after} and fails ${check} after ${shiftDays(entry.review_after, REVIEW_GRACE_DAYS)}${ask(entry)}`,
        ]
      : [],
  )

/** @experimental */
export const OVERRIDE_BUDGET = 10

/**
 * More overrides of one rule than this, across every CLI, and the rule itself is due for review.
 *
 * @experimental
 */
export const OVERRIDE_RULE_REVIEW = 3

/**
 * Rules overridden more than `OVERRIDE_RULE_REVIEW` times across the CLIs given, most first.
 *
 * @experimental
 */
export const rulesForReview = (lists: readonly (readonly Override[])[]): { rule: string; overrides: number }[] => {
  const counts = new Map<string, number>()
  for (const entry of lists.flat()) counts.set(entry.rule, (counts.get(entry.rule) ?? 0) + 1)
  return [...counts]
    .filter(([, count]) => count > OVERRIDE_RULE_REVIEW)
    .map(([rule, overrides]) => ({ rule, overrides }))
    .sort((a, b) => b.overrides - a.overrides || (a.rule < b.rule ? -1 : 1))
}
