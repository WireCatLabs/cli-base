### Added

- **`--query` is a vocabulary flag** (role `query`): the search whose finds a sync stores, as in
  `mail <profile> sync --query <query>`, `messages sync --query` and `meetings sync --query`. The command lint no
  longer flags it, so a CLI drops its override or baseline entry for it once it moves to this cli-base.

### Changed — experimental

- **`--meeting` means a meeting by its store id or the service's id.** cli-core 3.4.1 lists meetings the service
  found but the store lacks with no store id, and `meetings sync --meeting <id>` keeps one by the service's id.

### Fixed

- **WC-CMD-6 no longer asks a search for `ingested: false`.** A search shows what the service found with
  `found_in: "server"` only, as cli-core does.
