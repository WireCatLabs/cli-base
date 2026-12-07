### Changed

- **WC-PERM-6 matches cli-core's defaults.** Deleting a message and an automatic reply the owner enabled are `allow`
  (owner, 2026-11-14), and the list names the store, model and meeting keys added since.

### Added

- **WC-PERM-24: two write switches cap every profile**, `writes.all` for every WireCat tool and `writes` per tool,
  turned off from anywhere and on only by the owner at a terminal or in WireCat Desktop.
- **WC-PERM-25: a sign-in asks for write where the API allows, and a refused write names its fix**: one
  `permission_error` with a reason and the whole line with the real profile, which an agent shows the owner and does
  not run.
