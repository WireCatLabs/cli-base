import { expect, it } from "vitest"
import { levelledVersion, versionLevelProblem } from "./level.js"

const changelog = (version: string, headings: string[], previous = "0.1.8") =>
  [`## ${version} — 26.10.2026`, ...headings.flatMap((h) => [`### ${h}`, "- x"]), `## ${previous} — 25.10.2026`].join(
    "\n",
  )

it("refuses 0.1.8 as it shipped: a patch release with changes that may break callers", () => {
  expect(versionLevelProblem(changelog("0.1.8", ["Changed — may break callers", "Fixed"], "0.1.7"))).toBe(
    "0.1.8 raises the patch version over 0.1.7, but its changelog needs a minor release",
  )
})

it.each([
  ["0.1.9", ["Fixed", "Security"]],
  ["0.1.9", ["Added", "Deprecated", "Changed — experimental"]],
  ["0.2.0", ["Added", "Changed — may break callers"]],
  ["0.2.0", ["Removed"]],
  ["1.5.0", ["Changed — may break callers"], "1.4.0"],
  ["2.0.0", ["Fixed"], "1.4.0"],
  ["1.0.0", ["Removed"], "1.0.0-rc.2\n## 1.0.0-rc.1 — 20.10.2026\n## 0.9.0"],
])("accepts %s with %j", (version, headings, previous = "0.1.8") => {
  expect(versionLevelProblem(changelog(version, headings, previous))).toBeUndefined()
})

it("checks nothing while the top section is Unreleased", () => {
  expect(versionLevelProblem("## Unreleased\n\n### Removed\n\n- x\n\n## 0.1.8 — 25.10.2026\n")).toBeUndefined()
})

const unreleased = (headings: string[], previous = "0.1.1") =>
  ["## Unreleased", ...headings.flatMap((h) => [`### ${h}`, "- x"]), `## ${previous} — 29.10.2026`].join("\n")

it.each([
  [["Fixed"], "0.1.1", "0.1.2", "0.1.2"],
  [["Added"], "0.1.1", "0.1.2", "0.1.2"],
  [["Removed"], "0.1.1", "0.1.2", "0.2.0"],
  [["Added"], "0.1.1", "0.3.1", "0.3.1"],
  [["Changed — may break callers"], "1.4.2", "1.4.3", "1.5.0"],
  [["Changed — experimental"], "1.4.0", "1.4.1", "1.4.1"],
])("raises the next free number for %j over %s from %s to %s", (headings, previous, next, expected) => {
  expect(levelledVersion(unreleased(headings, previous), next)).toBe(expected)
})

it("raises at least the minor when asked (bin/release --minor), and a break still only the minor", () => {
  expect(levelledVersion(unreleased(["Added"], "3.6.0"), "3.6.1", "minor")).toBe("3.7.0")
  expect(levelledVersion(unreleased(["Removed"], "3.6.0"), "3.6.1", "minor")).toBe("3.7.0")
  expect(levelledVersion(unreleased(["Added", "Fixed"], "3.6.0"), "3.6.1")).toBe("3.6.1")
})

it("never raises a major: the owner picks one by hand", () => {
  expect(levelledVersion(unreleased(["Removed"], "1.4.0"), "1.4.1")).toBe("1.5.0")
  expect(levelledVersion(unreleased(["Fixed"], "1.4.0"), "2.0.0")).toBe("2.0.0")
})

it("leaves a release candidate as chosen and never reads one as the release below", () => {
  expect(levelledVersion(unreleased(["Removed"], "0.9.0"), "1.0.0-rc.1")).toBe("1.0.0-rc.1")
  expect(versionLevelProblem(changelog("1.0.0-rc.2", ["Removed"], "1.0.0-rc.1"))).toBeUndefined()
})
