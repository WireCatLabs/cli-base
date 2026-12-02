/**
 * The caps of the disclosure levels an agent reads, in bytes, since CI counts bytes and needs no tokenizer
 * (WC-GUIDE-1). One place, so cli-core's renderer and `cli-dev lint` agree.
 *
 * @experimental
 */
export const GUIDANCE_CAPS = {
  /** L0: a skill's `description`, in characters. */
  skillDescriptionChars: 400,
  /** L1: `SKILL.md`. */
  skillBytes: 6_144,
  /** L1b: one file under `references/`. */
  skillReferenceBytes: 12_288,
  /** A reference longer than this many lines opens with a contents list. */
  referenceContentsLines: 100,
  /** L2: `<cli> --help`. */
  firstScreenBytes: 2_048,
  firstScreenLines: 30,
  /** L3: `<cli> commands`; over this it prints a group index. */
  commandsBytes: 8_192,
  /** L4: `<cli> <command> --help`. */
  commandHelpBytes: 4_096,
  commandHelpLines: 80,
  /** "Common mistakes" in a SKILL.md, one line each. */
  commonMistakes: 8,
} as const

/**
 * What a CLI skill's body says when the repository ships `contracts/wirecat.json`.
 *
 * @experimental
 */
export const WCAT_LINE = "wcat search"

/**
 * Skill folders exempt from the wcat line: wcat's own skill, and the skills for building a CLI.
 *
 * @experimental
 */
export const WCAT_LINE_EXEMPT: readonly string[] = ["wcat", "clidev-app", "new-cli"]
