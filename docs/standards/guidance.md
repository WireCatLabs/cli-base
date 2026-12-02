# Guidance

## Scope

What an agent reads to learn a CLI, and how much of it: the skill, the first help screen, the command list, one
command's help and its contract. Each level is small, says what the next one is, and is read only when the task needs
it, so the context never fills with what the task does not use.

Rule ids on this page are `WC-GUIDE-<n>`. How to read a rule, how ids work and which rule wins are in the
[index](README.md).

Related pages: what each command, argument and option says in help, and its examples, are in [Commands](commands.md)
([WC-CMD-22](commands.md#wc-cmd-22--describe-every-command-argument-and-option-with-a-summary-of-at-most-80-characters),
[WC-CMD-23](commands.md#wc-cmd-23--write-help-as-the-user-sees-the-command-one-line-lower-case-no-full-stop-no-internal-term),
[WC-CMD-24](commands.md#wc-cmd-24--give-every-leaf-command-one-to-three-examples-that-run-as-written)); this page does
not repeat them. User pages and the README are in [Documents](docs.md).

### Words used here

- **Level:** one thing an agent reads, from L0 (the skill's description, always in its list of skills) to L5 (one
  command's JSON contract).
- **Skill:** `skills/<name>/SKILL.md` and the files under its `references/`, which `<cli> skill install` copies for an
  agent and `<cli> skill show` prints.
- **The wcat line:** the paragraph in a skill that sends a search to `wcat` first ([WC-GUIDE-4](#wc-guide-4--say-in-the-skill-that-wcat-searches-first-and-when-to-fall-back)).

### The warning phase

The seven checks on this page print a warning in `cli-dev lint` and never fail it, while the CLIs are brought under the
caps. A later cli-base release moves them out of the warning phase, and from then on they fail like any other rule;
that release's changelog names them. Sizes are counted in bytes, which needs no tokenizer: our skills run about 4.0
bytes per token, help screens 4.4 to 4.9 (o200k, measured 02.12.2026).

## Rules

### WC-GUIDE-1 · Give the agent the CLI in levels, each under its cap and pointing at the next

| Level | What the agent reads | Cap | About | Points at |
|---|---|---|---|---|
| L0 | the skill's `description`, always in the agent's list of skills | 400 characters | 100 tokens | the skill |
| L1 | `SKILL.md`, carried in every later turn once read | 6,144 bytes | 1,500 tokens | its references, `--help`, `commands` |
| L1b | one reference file, `references/<topic>.md` | 12,288 bytes | 3,000 tokens | — |
| L2 | `<cli> --help`, the first screen | 2,048 bytes and 30 lines | 450 tokens | `<cli> skill show`, `<cli> commands` |
| L3 | `<cli> commands`, `<cli> commands <group>` | 8,192 bytes, then a group index | 1,800 tokens | `<cli> <group> <command> --help` |
| L4 | `<cli> <command> --help`, a group or a leaf | 4,096 bytes and 80 lines | 900 tokens | its children, or Next usually and Example |
| L5 | `<cli> commands info <path>`, `<cli> commands <path> --json` | none: one path per call | — | — |

- **Why:** an agent pays for what it reads in every later turn. tg's 50 KB SKILL.md raised the median input of each
  turn from about 31,000 to 47,000 tokens, and half the sessions of a timed test ran out of time. `tg commands` is
  14,500 tokens and `linear commands` 15,400; `linear api --help` alone is 11,500. The best skill in our benchmark,
  wcat's, is 3.8 KB.
- **Enforced by:** `skill-description-size` · `skill-size` · `skill-reference-size` · `help-first-screen-size` ·
  `help-command-size`.
- **Example:** an agent asked to find a message reads the description (L0), opens the skill (L1), runs
  `tg messages --help` (L4) and `tg messages list --help` (L4), and never reads the 630-command list.
- **Exceptions:** none.
- **Applies to:** all CLIs and cli-core. **Since:** cli-base 3.1.10. **Rulings:** none.

### WC-GUIDE-2 · Keep a skill's description to 400 characters: what it does and when to use it

- **Why:** every description sits in the agent's context in every session, used or not. Codex gives all skill
  descriptions together about 8,000 characters, which is about 400 each for 20 WireCat skills; Claude Code gives the
  list 1% of the context. The Agent Skills specification allows 1,024 and counts characters, so a Russian description
  is not held to its bytes.
- **Enforced by:** `skill-description-size`.
- **Example:** `description: Read, search and send Telegram messages from the owner's accounts. Use when the owner asks
  about a chat, a message, a contact or a Telegram task.`
- **Exceptions:** none.
- **Applies to:** every CLI that ships a skill. **Since:** cli-base 3.1.10. **Rulings:** none.

### WC-GUIDE-3 · Keep SKILL.md to 6,144 bytes, in the order below, and put the rest in references it links

An agent that opens the skill carries it in every later turn. It says what the tool can do and the usual way through
it, and leaves every detail to the level that holds it. Its parts, in this order:

1. Frontmatter: `name`, `description` ([WC-GUIDE-2](#wc-guide-2--keep-a-skills-description-to-400-characters-what-it-does-and-when-to-use-it)),
   and `metadata` as cli-core writes it.
2. One line: what the tool is, and whose account it touches.
3. The wcat line, where the CLI joins wcat ([WC-GUIDE-4](#wc-guide-4--say-in-the-skill-that-wcat-searches-first-and-when-to-fall-back)).
4. The profile rule, in one or two lines, where the CLI takes a profile.
5. The typical flow: at most about six numbered steps for the main job.
6. Boundaries: what never happens without the owner.
7. "Common mistakes" ([WC-GUIDE-5](#wc-guide-5--list-at-most-eight-common-mistakes-one-line-each-each-one-seen)).
8. "More": one line per reference file, with its link, `<cli> skill show <topic>` and when to read it. Then "One
   command's options: `<cli> <command> --help`; the list: `<cli> commands <group>`."

A skill never lists options or flags that `--help` gives, never copies help text, never explains what an agent
already knows, and never names a command the CLI lacks (such as `guide` where `<cli> guide` is an error).

- **Why:** the Agent Skills specification and Anthropic's guidance put SKILL.md under 5,000 tokens and 500 lines,
  with detail in files it links. Ours are smaller because a CLI's help already carries the options.
- **Enforced by:** `skill-size`.
- **Example:** `skills/tg-cli/SKILL.md` keeps the flow "answer a question from the chats, then read and send" and an
  index; `references/tasks.md` holds the task rules, reached by a link or `tg skill show tasks`.
- **Exceptions:** none.
- **Applies to:** every CLI that ships a skill. **Since:** cli-base 3.1.10. **Rulings:** none.

### WC-GUIDE-4 · Say in the skill that wcat searches first, and when to fall back

A CLI whose repository ships `contracts/wirecat.json` brings its data into wcat. Its skill says so, right after the
first line:

> **Search with wcat first.** `wcat search all '<a few words>'` searches this tool's data together with mail, chats,
> notes and every other source; read a hit with what it prints. Use `<cli>` to bring data in (sync, import) and to
> act (send, change). `<cli>`'s own search is the fallback when `wcat` is not installed (`command -v wcat` prints
> nothing).

The middle sentence says what bringing in and acting mean for the tool. `wcat search all`, the fallback rule and the
`command -v wcat` test stay. Every `wcat` command the line names exists (`wcat commands`).

The skill's `description` says it too, in one sentence within the 400-character cap
([WC-GUIDE-2](#wc-guide-2--keep-a-skills-description-to-400-characters-what-it-does-and-when-to-use-it)):
"To find or read what was said or stored, start with `wcat search all`; `<cli>`'s own search is the fallback." The
description is what the agent picks a skill by, and it reads SKILL.md only after the pick.

- **Why:** one search over every source answers more than one tool's search, and an agent that knows only the
  per-service CLI searches only there. The description matters as much as the line: in a Claude Code test (cli-testing
  `performance/agents/tool-choice`, 02.12.2026), the first call of each session loaded one skill, chosen by its
  description; questions that named Telegram loaded tg's skill and used tg in 8 of 8 sessions, never wcat.
- **Enforced by:** `skill-wcat-line` (the line), `skill-description-wcat` (the description).
- **Example:** for a calendar, the middle sentence reads "Use `gcal` to sync calendars and to create, move or cancel
  events."
- **Exceptions:** wcat's own skill (`wcat`) and the skills for building a CLI (`clidev-app`, `new-cli`). A CLI without
  `contracts/wirecat.json` needs no wcat line.
- **Applies to:** every CLI that ships a skill. **Since:** cli-base 3.1.10. **Rulings:** none.

### WC-GUIDE-5 · List at most eight common mistakes, one line each, each one seen

The pull request that adds a line names where the mistake was seen: a transcript, a bug or an issue. The skill does
not.

- **Why:** a line that stops a real mistake saves a turn; a list of imagined ones is paid for in every turn and stops
  nothing.
- **Enforced by:** review only.
- **Example:** "- Search with a time filter (`date>=7d`) when the question names a time."
- **Exceptions:** none.
- **Applies to:** every CLI that ships a skill. **Since:** cli-base 3.1.10. **Rulings:** none.

### WC-GUIDE-6 · Keep each reference file to 12,288 bytes, one link from SKILL.md, with a contents list over 100 lines

- **Why:** an agent reads a whole reference when one fact in it is needed. Anthropic's guidance keeps references one
  level deep, since an agent may read a file that a reference links only in part, and asks for a contents list in a
  file over 100 lines so a partial read still shows what is there.
- **Enforced by:** `skill-reference-size`.
- **Example:** a 140-line `references/tasks.md` opens with `## Contents` and links no other reference file.
- **Exceptions:** none. The generated API references (`references/api*.md`) are never edited by hand: cli-base's
  `apiSkillFiles` cuts a large group into parts within the cap and adds the contents list.
- **Applies to:** every CLI that ships a skill. **Since:** cli-base 3.1.10. **Rulings:** none.

### WC-GUIDE-7 · Keep the first screen to 2,048 bytes and 30 lines, and send an agent to the skill from it

`cli-dev lint --cli` runs `<cli> --help` once, in an empty home. cli-core renders it: the pitch, usage, "For agents: `<cli> skill show`" near the top, "What you can do"
in six to eight lines, one wcat line in place of the list of sources wcat reads, then "Start here" and "Next".

- **Why:** an agent without the skill starts here. Measured 02.12.2026, root help ran 420 to 630 tokens, about 250
  of them a 17-line "Works with" list.
- **Enforced by:** `help-first-screen-size`.
- **Example:** the second line of `tg --help` is "For agents: `tg skill show`", and its last line names
  `tg skill show` and `tg commands`.
- **Exceptions:** none.
- **Applies to:** all CLIs and cli-core. **Since:** cli-base 3.1.10. **Rulings:** none.

### WC-GUIDE-8 · Keep each command's `--help` to 4,096 bytes and 80 lines; a group lists its children, never their options

A group lists each child with its one-line summary. A group with many children, such as a generated `api`, lists its
sub-groups. A leaf ends with Returns, Next usually and Example, which cli-core adds.

The check does not run the CLI once per command (tg has 630, at about 0.7 s each). cli-core measures each screen as
a piped `--help` prints it and puts the size in `commands --json` (`help_bytes`, `help_lines`); the check reads those.
A CLI on an older cli-core has no such fields, so the check lays each screen out from `commands --json` instead, with
a fixed allowance for the Returns and Next usually lines. On 2,109 rendered screens that estimate's median error was
under 2%, but it cannot see text a CLI adds by hand (`addHelpText`) and it counts too much for tg's `stats` reports.

- **Why:** `gh pr create --help` is 80 lines. Measured 02.12.2026, leaf help ran a median of 150 tokens and a p90 of
  400; the outliers were generated `api` groups (`linear api --help` 11,500 tokens, `tg bot api --help` 4,700).
- **Enforced by:** `help-command-size`.
- **Example:** `linear api --help` lists its sub-groups, one line each, not its 490 operations with their summaries.
- **Exceptions:** none.
- **Applies to:** all CLIs and cli-core. **Since:** cli-base 3.1.10. **Rulings:** none.

### WC-GUIDE-9 · Print a group index from `commands` when the full list would pass 8,192 bytes

- **Why:** an agent that reads the whole list of a large CLI reads 9,000 to 15,000 tokens to find one group.
cli-core's renderer of `<cli> commands` prints a group index, each group with its summary and count, when the full
list would pass the cap, and `<cli> commands <group>` prints that group. It enforces the cap once it is built.

- **Enforced by:** review only, check planned: the group index in cli-core's renderer of the command list.
- **Example:** `tg commands` lists each group once, with its summary and how many commands it holds;
  `tg commands messages` lists the commands of that group.
- **Exceptions:** `commands --json` is the full contract for programs and keeps every command.
- **Applies to:** cli-core. **Since:** cli-base 3.1.10. **Rulings:** none.

### WC-GUIDE-10 · End every screen with the next step

- **Why:** an agent that does not know what to run next reads the whole list, or invents a flag.
- **Enforced by:** review only.
- **Example:** the first screen points at `skill show` and `commands`; a group at `<cli> <group> <command> --help`;
  a leaf at Returns, Next usually and Example.
- **Exceptions:** none.
- **Applies to:** all CLIs and cli-core. **Since:** cli-base 3.1.10. **Rulings:** none.

### WC-GUIDE-11 · Make every hint the CLI prints agree with the skill

- **Why:** an agent trusts the line it read last. A hint that says "raise --limit" where the skill says "change the
  words, not the limit" sent agents the wrong way in our benchmark.
- **Enforced by:** review only.
- **Example:** a search that hits its limit prints "more: narrow the words or add a time filter", as the skill says.
- **Exceptions:** none.
- **Applies to:** all CLIs and cli-core. **Since:** cli-base 3.1.10. **Rulings:** none.

## Sources

These documents explain the rules on this page in more detail. Where one of them disagrees with this page, this page
holds.

- [Agent Skills specification](https://agentskills.io/specification): the description limit, references one level
  deep.
- Anthropic, [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices):
  metadata of about 100 tokens, SKILL.md under 5,000 tokens and 500 lines, a contents list over 100 lines.
- OpenAI Codex, [Build skills](https://learn.chatgpt.com/docs/build-skills): about 8,000 characters for all skill
  descriptions together.
- Claude Code, [Skills](https://code.claude.com/docs/en/skills): 1% of the context for the list of skills.
- GitHub CLI: `gh pr create --help`, 80 lines. [Command Line Interface Guidelines](https://clig.dev/#help): concise
  help by default, examples first, suggest the next command.
- Our measurements of 02.12.2026: o200k token counts of every WireCat skill and of 2,109 help screens of tg, wcat,
  linear, gcal, notion and mail; the benchmark transcripts of 186 wcat sessions on synthetic data.
