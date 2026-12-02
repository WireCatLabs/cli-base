### Changed — may break callers

- **`apiSkillFiles` keeps every API reference file within the 12,288-byte cap.** A group over the cap is cut into
  parts, `api-<group>-1.md`, `api-<group>-2.md` and on, each a run of its commands in name order, and
  `references/api.md` lists each part with its first and last command. A file over 100 lines opens with a
  `## Contents` list. A new optional `warn` is told of an operation too large for a part of its own, which is written
  alone. Every CLI that runs `apiSkillFiles` must run `pnpm generate` after the bump, or `generate:check` fails; a
  hand-written mention of a split group's old name (`skill show api-basic`) must name the part instead.
