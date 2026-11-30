### Fixed

- **The audit's shared entity and reason differences due on 2026-11-27 are reviewed.** Every CLI's `audit --family`
  warned about eleven of them and would fail on them after 2026-12-11. Measured on the 18 published CLIs on
  2026-11-30, eight show no such difference any more and are gone: `entity contact_context`, `contact_preparation`,
  `linked_person`, `scheduled_job`, `deal`, `lead`, `reason ai.address-refused=model.address-refused` and
  `profile.unknown: code`. Three still hold and now say who differs and whose release closes them, with a review on
  2027-01-29: `entity api_method` (b24), `entity hit` (wcat, amo) and `entity product` (b24, wcat). A CLI sees this
  once it moves to this release.
