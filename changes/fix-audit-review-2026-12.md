### Fixed

- **The audit's last differences due in December are reviewed and gone.** Every CLI's `audit --family` warned about
  five of them, and would fail on them from 2026-12-16: `schedule: summary` (hubspot, in the `crm` group), the three
  `config.unreadable` renames and `reason account-remove.unknown-profile=account-rename.unknown-profile`. Measured on
  the 18 published CLIs on 2026-11-30, the audit finds none of them. Every CLI now names the failures
  `config.unreadable` and `account-remove.unknown-profile`. hubspot's `schedule` summaries still end a word earlier,
  but `schedule` is cli-core's command, and the family audit takes a difference on a cli-core path as inherited.
  `PARITY_GROUPS` now declares no reason difference. A CLI stops seeing the warnings once it moves to this release.
