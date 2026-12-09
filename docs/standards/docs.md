# Documents

<!-- cspell:ignore whatsapp ydisk -->

## Scope

How documents are written: user pages and developer pages, generated pages, current facts only, languages, and the
changelog.

Rule ids on this page are `WC-DOC-<n>`. How to read a rule, how ids work and which rule wins are in the
[index](README.md).

## Rules

### WC-DOC-1 · Keep user pages and developer pages apart

- **Why:** a user page is read to do a task; a developer page is read to change the code. Mixed pages serve neither.
- **Enforced by:** review only.
- **Example:** `README.md` and `docs/*.md` are user pages. `SECURITY.md` is a user page too: GitHub shows it to
  whoever reports a vulnerability. `docs/dev/*.md`, `CLAUDE.md` and `AGENTS.md` are developer pages.
- **Exceptions:** `CHANGELOG.md` is read by users and has its own rules (WC-DOC-14 to WC-DOC-20).
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-2 · A user page has no correction marks, no struck-out text and no internal ids

- **Why:** the reader wants the current behaviour, not the history of a page or a journal number they cannot open.
- **Enforced by:** `tg-cli: pnpm docs:check` · `max-cli: pnpm docs:check` · `whatsapp-cli: pnpm docs:check` ·
  `zoom-cli: pnpm docs:check` · `gcal-cli: pnpm docs:check` · `bitrix24-cli: pnpm docs:check`.
- **Example:** write "`--limit` defaults to 50", not "~~20~~ 50 (correction 2026-10-01, NEED-12)".
- **Exceptions:** none. `cli-dev docs-check` checks this when the CLI's rules module sets `userPage`. tg, max, wa,
  zoom, gcal, b24 and cli-template set it; wcat, drive and cli-base's default check do not.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-3 · Every document states current facts; rewrite a wrong sentence in place

- **Why:** a confidently stale document causes a wrong decision; git already keeps the old text.
- **Enforced by:** review only.
- **Example:** a claim that turns out wrong is rewritten to the current fact, with no "correction" note and no dated
  "measured on" trail. A finished plan or handoff is deleted. A done backlog or cleanup line is deleted.
- **Exceptions:** `CHANGELOG.md` is the one place with version history. A template-owned file (`AGENTS.md`,
  `docs/dev/TESTING.md`, the skills under `docs/dev/skills/` and the others
  [New CLI](new-cli.md) lists) that has turned false is fixed in cli-template, never only in the CLI: `upgrade` brings
  the fix to every CLI, and a local edit would make `upgrade` ask about it each time.
- **Applies to:** all CLIs, user and developer pages. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-4 · A generated page is never edited by hand

- **Why:** the next generation overwrites a hand edit, and the page then disagrees with the program until it does.
- **Enforced by:** `node-ci.yml:check` · `<app>: pnpm generate:check` · `whatsapp-cli: ci.yml:ci`.
- **Example:** `docs/commands.md` comes from the program. Change the command's help text, then run `pnpm generate`.
- **Exceptions:** none. wa runs the generator and then `git diff --exit-code` in full validation.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-5 · Every relative link and anchor resolves

- **Why:** a broken link sends the reader nowhere at the moment they need the next step.
- **Enforced by:** `pnpm docs:check`.
- **Example:** `cli-dev docs-check` fails on `[setup](usage.md#setup)` when `usage.md` has no "Setup" heading.
- **Exceptions:** a link into a private checkout that CI does not have (for example `docs_ai/`) is skipped by the CLI's
  rules module.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-6 · The `docs/` folder matches `docs/meta.json` and has the shared page set

- **Why:** every tool has the same pages at the same addresses, so a reader who knows one tool knows them all.
- **Enforced by:** `node-ci.yml:check` · `<app>: pnpm docs:check` · `whatsapp-cli: pnpm docs:check`.
- **Example:** `docs/meta.json` lists every page once, in sidebar order. The folder has `index`, `installation`,
  `usage`, `commands`, `configuration`, `troubleshooting` and `security`. Each page has exactly one `#` heading.
- **Exceptions:** `changelog` in `meta.json` comes from the root `CHANGELOG.md`. `cli-dev docs-check --pages` checks
  this. tg and drive run the same check in their own `scripts/docs-check.ts`.
- **Applies to:** every CLI in the docs portal. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-7 · `README.md` is the full introduction to the tool

- **Why:** most readers open only the README, and it must take them from "what is this" to a first result. A reader
  decides whether to install from what the tool does for them, so the gains and the "why" come before the steps.
- **Enforced by:** review only.
- **Example:** follow tg-cli's README order: the hero line with what the reader gets, the links row (WC-DOC-24), three
  bold gains, what you get (with an invented conversation), why this tool and a one-line link to the comparison, quick
  start, use it with your agent, what it can do, how it works, settings and permissions, security, when something goes
  wrong, documentation, development. The install command stays within the first two screens.
- **Exceptions:** a library or a kit follows WC-DOC-23 instead.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-500.

### WC-DOC-8 · A user guide follows the portal's authoring and terminology rules

- **Why:** one vocabulary and one page shape across tools; the portal copies these pages as they are.
- **Enforced by:** review only.
- **Example:** a guide opens with when to use it and what result the reader gets, then the steps. It says "agent",
  not "assistant" or "model". See cli-docs `AUTHORING.md` and `TERMINOLOGY.md`.
- **Exceptions:** reference pages, such as the generated `commands.md`, follow their generator.
- **Applies to:** every CLI in the docs portal. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-9 · A tool's security page links the shared page and keeps only what is its own

- **Why:** shared behaviour written in each tool drifts; the reader needs only what differs for this tool.
- **Enforced by:** review only.
- **Example:** `docs/security.md` links the portal's shared security page, then states what this messenger stores and
  sends.
- **Exceptions:** none.
- **Applies to:** every CLI in the docs portal. **Since:** cli-base 0.41.0. **Rulings:** NEED-556.

### WC-DOC-10 · One fact has one home; every other document links to it

- **Why:** two copies of a fact drift, and the reader cannot tell which one is current.
- **Enforced by:** review only.
- **Example:** a rule lives on its handbook page; a repository's `CLAUDE.md` links the page instead of restating the
  rule. A task lives in the backlog; a plan links it.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-11 · A developer page anchors each claim and says how it was verified

- **Why:** a claim with no source cannot be checked when the code or the service changes.
- **Enforced by:** review only.
- **Example:** cite `src/store/open.ts:42` for our code, a URL for anything outside, a commit for history. Write "ran
  X, saw Y" for what you ran, and "the docs describe X" for what you only read. Say at the top what is not verified.
- **Exceptions:** an instruction or a rule ("run `pnpm test`", "one store per profile") needs no anchor; a claim about
  how the code or a service behaves, a measurement and a finding do. A file path with no line number is enough when
  the claim is about the whole file. User pages state behaviour and do not carry code anchors.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-12 · A runnable command in a document has no placeholder in it

- **Why:** a placeholder such as `<your-chat-id>` gets pasted as it is and runs against the wrong thing.
- **Enforced by:** review only.
- **Example:** paste a real value from a real run, or an obviously synthetic one that is labelled as such. Ask for a
  value in a plain sentence before the command.
- **Exceptions:** syntax lines in a reference page, which are not meant to be run.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-13 · Each file is in one language, and each repository has a fixed document language

- **Why:** a reader and the spell checker both handle one language per file.
- **Enforced by:** review only.
- **Example:** English everywhere, except max-cli: its user pages, its changelog and its new documents are Russian.
  A section added to an existing file follows that file's language.
- **Exceptions:** command names, option names and quoted output stay as the program prints them.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-14 · `CHANGELOG.md` has one section per version, newest first, under a pending section

- **Why:** the GitHub release and the release scripts read the changelog by its headings.
- **Enforced by:** `pnpm docs:check` · `changelog-guard.yml`.
- **Example:** `## Unreleased` at the top while work is merged; a release dates it as `## 0.41.0 — 17.10.2026`. Each
  version heading and the pending heading appear once. The pending section exists only while it has entries: after a
  release the changelog opens on the dated section, and the next entry adds `## Unreleased` back. Never keep an empty
  one: `cli-dev docs-check` fails a pending heading with no entry before the next `## `, also one with only `###`
  headings under it.
- **Exceptions:** max-cli names the pending section `## Не выпущено`. A repository may keep its pending entries in
  changelog fragments instead, so open pull requests stop conflicting on the same lines: each pull request adds
  `changes/<branch>.md` (lower case, `/` as `-`) with one or more of the WC-DOC-15 headings as `###` and its entries
  under them. Its release collects them into the version's section and deletes them, so `CHANGELOG.md` then usually
  has no pending section at all. cli-core, wirecat and bitrix24-cli do this, each with its own
  `scripts/changelog-fragments.ts` in `pnpm docs:check` for the fragments' names and headings; `cli-dev docs-check`
  does not read them.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0; the empty-section check since the
  release after 0.93.0. **Rulings:** none.

<a id="wc-doc-15--changelog-entries-go-under-five-fixed-headings-each-at-most-once-per-section"></a>

### WC-DOC-15 · Changelog entries go under seven fixed headings, each at most once per section

- **Why:** one heading set lets a reader, an agent and one guard read every repository the same way.
- **Enforced by:** `pnpm docs:check` · `changelog-guard.yml`.
- **Example:** `### Added`, `### Changed — may break callers`, `### Changed — experimental`, `### Deprecated`, `### Fixed`,
  `### Security`, `### Removed`. max-cli
  uses this fixed Russian rendering: `Что нового`, `Изменено — может сломать скрипты`, `Исправлено`, `Безопасность`,
  `Удалено`. Every entry sits under one of them: `docs:check` refuses an entry under no heading in the top
  section.
- **Exceptions:** a released section keeps the headings it was released with, because it is never edited
  ([WC-DOC-20](#wc-doc-20--a-released-section-is-frozen-and-a-new-entry-goes-under-an-existing-heading)). A CLI that
  moves to this set puts its last version with the old headings in its changelog rules as
  `legacyHeadingsThrough: "<version>"`, and the check skips heading names and repeats in every section at or below
  that version. tg-cli keeps the old headings up to 0.69.0, still with its own copy of that rename. wcat still
  writes `Changed — may break scripts`, `Documentation` and `Deprecated`, and drive writes `Changed`. Neither runs
  this check yet; they move to this set.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-16 · A change a caller may notice goes under "Changed — may break callers"

- **Why:** this heading is what a reader scans before an upgrade.
- **Enforced by:** review only.
- **Example:** a changed output field, exit code, option, permission or config key, or a changed exported signature
  in a shared library. The entry says what each caller has to do.
- **Exceptions:** none.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-17 · Each entry says what changed for the caller, why, and what to watch for

- **Why:** a line that only names the change leaves the reader unable to decide whether it touches them.
- **Enforced by:** review only.
- **Example:** "**`chats list` sorts by the last message.** It sorted by name before. A script that needs the old
  order passes `--sort name`." The bold lead is a whole sentence. No file paths or internal names a caller cannot
  see; link the page that describes it.
- **Exceptions:** "why" is left out when it is obvious, such as a new command.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-18 · The changelog has no internal ids

- **Why:** a journal, backlog or ruling id means nothing to a reader outside the project.
- **Enforced by:** `pnpm docs:check`.
- **Example:** `cli-dev docs-check` fails on `NEED-12` or `TASK-3` anywhere in `CHANGELOG.md`. A `WC-` rule id is
  not an internal id: this handbook is public and ships in `@wirecat/cli-base`, so an entry may cite a rule, such as
  `WC-OUT-3`, best with a link to it. Cite only a rule that is in the cli-base version the CLI installs. A repository
  that adds an area's prefix to its own ids, as cli-base adds `DOC`, names those rules by their page instead: the
  check reads `DOC-18` inside `WC-DOC-18`.
- **Exceptions:** none.
- **Applies to:** all CLIs and shared libraries. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-19 · A pull request with a breaking title adds an entry to the pending section

- **Why:** a breaking change with no changelog line reaches callers with no warning.
- **Enforced by:** `changelog-guard.yml`.
- **Example:** a title `feat(store)!: …` fails the guard unless the pull request adds a line under `## Unreleased`,
  or adds or edits a changelog fragment (WC-DOC-14): a file `changes/<name>.md`, other than `changes/README.md`, with
  at least one line that is not blank and not a heading. The guard checks neither the file's name nor its headings;
  the repository's own `docs:check` does.
- **Exceptions:** the guard accepts a fragment only when `changelog-guard.yml` is pinned at cli-base #555's commit or
  later, which every release after cli-base 0.93.0 includes.
- **Applies to:** every repository that calls the changelog guard. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-20 · A released section is frozen, and a new entry goes under an existing heading

- **Why:** a release's notes must match what shipped, and one section with two `### Fixed` headings reads as two
  lists.
- **Enforced by:** `changelog-guard.yml`.
- **Example:** the guard fails a change to a section whose `v<version>` tag exists, unless the change restores the
  exact text in that tag. It also fails a new repeated `###` heading in any section that has no tag yet.
  A pull request whose title has no `release` or `changelog` scope also fails when it adds a line to a dated section
  the base already had: a rebase onto a just-dated release moves its new entries there with no conflict.
- **Exceptions:** a dated section with no tag is still open to fixes from a title with the `release` or `changelog`
  scope (`chore(release): fold …`, `docs(changelog): …`); a release is tagged only after npm has it.
  Sections that already differed from their tag on 25.10.2026 stay as they are, and nothing reports them.
- **Applies to:** every repository that calls the changelog guard. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-DOC-21 · A public repository has a banner, a link preview, a homepage and topics

- **Why:** the GitHub page and a shared link are often the first thing a person sees. A tool without them looks
  unfinished next to the others, and one without topics is not found in GitHub search.
- **Enforced by:** review only.
- **Example:** `docs/images/social-preview.png` is 1280×640 in the shared style: the command name in the
  cyan-violet-magenta gradient, a one-line tagline and the "part of WireCat · wirecat.dev" footer. Copy cli-base's
  `docs/images/src/banner.html`, change its text, and render it with `pnpm docs:images`. `README.md` opens
  with it through an absolute `raw.githubusercontent.com` URL, so it also renders on npmjs.com, with the tagline as
  its alt text. The same file is the repository's social preview (Settings → Social preview; GitHub has no API for
  it). The homepage is the tool's wirecat.dev docs page, and the topics name the service, `cli`, `ai-agents`, `mcp`
  where it serves MCP, and `wirecat`.
- **Exceptions:** private repositories, and repositories that only support the tools (`.github`, `community`,
  `cli-docs`, `cli-testing`).
- **Applies to:** every public WireCat repository. **Since:** cli-base 0.75.3. **Rulings:** none.

### WC-DOC-22 · Moved to [WC-GUIDE-3](guidance.md#wc-guide-3--keep-skillmd-to-6144-bytes-in-the-order-below-and-put-the-rest-in-references-it-links)

### WC-DOC-23 · A library's or a kit's README opens with what you build, a proof and who builds on it

- **Why:** a developer decides in one screen whether a library fits their stack. A table of documents or a rename
  history in that screen tells them nothing about what they would build.
- **Enforced by:** review only.
- **Example:** cli-base's README, in this order: the banner, one sentence that names what you build with it and on
  which stack, one proof right below it (a short code sample with its real output in comments, or a GIF), "Built on
  it" with two or three linked consumers and a count, install, the links row and badges, then the features as gains
  with one checked number each. The "Key documents" table and the rename history go at the end.
- **Exceptions:** none.
- **Applies to:** cli-base, cli-core, cli-template and every other WireCat library or kit. **Since:** cli-base
  0.111.0. **Rulings:** none.

### WC-DOC-24 · A CLI's README links Docs, Install and Usage in its first row

The first row of links sits right under the hero line. It has three links, in this order, with labels in the README's
own language:

- **Docs:** the tool's page on wirecat.dev once it exists, until then `docs/index.md`.
- **Install:** the site's install page for the tool once it exists, until then `docs/installation.md`.
- **Usage:** `docs/usage.md`.

A community link (Discord, Telegram or another) may follow as a fourth link, only where the tool's audience uses that
community. A link to examples or a comparison goes in the body, for example in "Why this tool".

- **Why:** a reader who arrives from npm, GitHub or a search looks for the same three things in every tool: what it
  is, how to install it and how to use it. One row in one place lets them find each with one click. A community the
  audience does not use is a dead end, so a tool for a mainly Russian-speaking audience has no Discord link.
- **Enforced by:** review only, check planned: a docs check that reads the first links row of the README.
- **Example:** ydisk-cli's README, below. The links are full GitHub addresses, since the npm package ships
  `README.md` without `docs/` and a relative link breaks on npmjs.com. A README in Russian reads
  "Документация · Установка · Использование".

  ```html
  <p align="center">
    <a href="https://github.com/WireCatLabs/ydisk-cli/blob/main/docs/index.md">Docs</a> ·
    <a href="https://github.com/WireCatLabs/ydisk-cli/blob/main/docs/installation.md">Install</a> ·
    <a href="https://github.com/WireCatLabs/ydisk-cli/blob/main/docs/usage.md">Usage</a>
  </p>
  ```
- **Exceptions:** a library or a kit keeps its own links row under WC-DOC-23.
- **Applies to:** all CLIs. **Since:** cli-base 0.113.0. **Rulings:** none.

### WC-DOC-25 · A README's prose has no long dash, no semicolon and no hype word

A README is public text, so it follows the voice of everything WireCat publishes (`community/VOICE.md` in
cli-private). Three of its rules a program can check, and `cli-dev docs-check` checks them in `README.md`:

- no long dash (`—` or `–`). Use a full stop, a comma, or a spaced short hyphen (` - `) for an aside.
- no semicolon (`;`). Use a full stop, a comma or "and".
- no hype word: excited, thrilled, game changer, seamless, powerful, robust, supercharge, elevate, leverage, delve,
  effortless, revolutionize, "in today's world", "whether you're a", "say goodbye to", "gone are the days".

- **Why:** a README is often the first text of ours a person reads. These marks and words are what make a text read
  as written by a machine, and a person who notices it trusts the rest of the page less.
- **Enforced by:** `pnpm docs:check`.
- **Example:** "Search runs over it; nothing leaves your computer" becomes "Search runs over it, and nothing leaves
  your computer". "WhatsApp — from your terminal" becomes "WhatsApp from your terminal".
- **Exceptions:** code is not prose. A fenced code block, an inline code span and a table row that starts with a
  command in a code span are skipped, so `a; b` in a shell line is fine. So are link targets, HTML attributes and
  entities such as `&nbsp;`, and HTML comments. "Unlock" is not on the list: a keyring is locked and unlocked. A
  changelog heading quoted in a README goes in a code span, as in `Changed — may break callers`. The rest of VOICE
  (no staged reveals, no groups of three) stays with review.
- **Applies to:** every WireCat README, CLIs, libraries and kits alike. **Since:** the release after cli-base 3.5.0.
  **Rulings:** NEED-3036.

### WC-DOC-26 · A CLI's README installs with one standard block, pnpm first

Every CLI's quick start has the same shape. amo-cli's README is the reference.

````md
In [WireCat Desktop](https://wirecat.dev/en/download), add amoCRM from the tool list and give it the account's
address and a long-lived token when it asks. Or in a terminal:

```sh
pnpm add -g @wirecat/amo-cli   # or: npm install -g @wirecat/amo-cli
amo skill install            # the agent skill, for Claude Code, Codex, Gemini CLI and OpenClaw
amo work setup               # sign in with amoCRM in the browser, or paste a token
amo work deals list status:open
```

You need Node.js 22.16 or a later 22.x, or Node.js 24 or later.

More: [install and connect](https://wirecat.dev/en/docs/amo/installation), with every way to sign in.
````

In order:

1. **The Desktop line**, when the tool is in WireCat Desktop's built-in tool list: where to add it and what it asks
   for, then "Or in a terminal:".
2. **The install line**, the first line of the code block: `pnpm add -g @wirecat/<package>`, then
   `# or: npm install -g @wirecat/<package>` as its comment. A Russian README writes `# или:`. A tool that needs a
   second package names both, in the same order, on both sides.
3. **`<cmd> skill install`**, unless the sign-in command installs the skill itself and its comment says so.
4. **The sign-in or setup** with a named profile, then **one first useful command**.
5. **The Node line**, with the minimum from the tool's `engines`: "You need Node.js 22.16 or a later 22.x, or Node.js
   24 or later." "Try it without installing: `npx @wirecat/<package> --help`." may follow it.
6. **The "More:" link** to the install page (WC-DOC-24).

- **Why:** a reader who installed one WireCat tool should find the next one installed the same way. pnpm keeps one
  copy of the shared packages for all WireCat tools, and npm stays one comment away for whoever has only Node.
- **Enforced by:** `pnpm docs:check`.
- **Example:** the block above. "pnpm keeps one copy of each package for all WireCat tools" may follow the Node line
  where the reader installs several.
- **Exceptions:** the check reads only the install line (point 2), the rest is for review. It reads it only in a CLI,
  a repository with a `contracts/wirecat.json` manifest. A library or a kit has none and follows WC-DOC-23 instead.
- **Applies to:** all CLIs. **Since:** the release after cli-base 3.5.0. **Rulings:** NEED-3037.

## Sources

These documents explain the rules on this page in more detail. Where one of them disagrees with this page, this page
holds.

- [cli-base `CONVENTIONS.md`](https://github.com/WireCatLabs/cli-base/blob/main/docs/dev/CONVENTIONS.md)
- [max-cli `CONVENTIONS.md`](https://github.com/WireCatLabs/max-cli/blob/main/docs/dev/CONVENTIONS.md), sections
  "Documents" and "The changelog"
- [cli-docs `STRUCTURE.md`](https://github.com/WireCatLabs/cli-docs/blob/main/docs/STRUCTURE.md),
  [`AUTHORING.md`](https://github.com/WireCatLabs/cli-docs/blob/main/docs/AUTHORING.md),
  [`TERMINOLOGY.md`](https://github.com/WireCatLabs/cli-docs/blob/main/docs/TERMINOLOGY.md) and
  [`REVIEWING.md`](https://github.com/WireCatLabs/cli-docs/blob/main/docs/REVIEWING.md). These stay the contract
  of the docs portal. This page links them and does not repeat them.
