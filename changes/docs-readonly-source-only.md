### Fixed

- **WC-CMD-17, WC-MCP-4 and WC-PERM-2: `readonly` and the MCP `read` tool stop only a change of the source** (owner,
  2026-12-08, replacing the rulings of 2026-10-27 and 2026-11-14 that every local write is a write). A write is a
  write on the service, an authority change, a command that destroys or replaces local data (`destroysLocalData`) or
  a call to another service without the `processesElsewhere` mark. Downloads, exports, transcription, indexes,
  embeddings and local metadata are reads: they run under `readonly` and through `<cli>_read`, as cli-core #3862 does.
  `chats rules set|unset` join them. The read-only lock (`<PREFIX>_READ_ONLY`) is unchanged. The outdated known gap
  in WC-CMD-17 and WC-MCP-4 is gone.
