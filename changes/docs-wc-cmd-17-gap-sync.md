### Changed

- **WC-CMD-17 and WC-OUT-9: a next step whose sync fills a gap waits for the owner.** A sync that brings in history,
  chats or a query the owner never synced, such as the `sync --query` a search names, is marked
  `safe_to_auto_execute: false`, so an agent asks before it pulls months of mail or messages into the store. A step
  that goes on with a sync the owner already runs stays safe (owner's ruling, 2026-12-07;
  [cli-core#3777](https://github.com/WireCatLabs/cli-core/issues/3777)). Nothing changes for callers of this package.
