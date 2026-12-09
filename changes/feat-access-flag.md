### Added

- **`--access <level>` is in the shared flag list.** drive and gcal take `session start --access read|write`: write,
  the default, asks the provider for read and write, and read asks for reading only
  ([WC-PERM-25](../docs/standards/permissions.md)). Audits and the generated docs now know the flag and its meaning.

### Changed — may break callers

- **WC-MCP-8: `mcp add` needs no `--allow-writes`.** WireCat tools read and write by default, with
  switches that turn writes off, so `mcp add <client>` installs the server and says how many of its tools may write
  and how to turn writes off. It still takes `--allow-writes` and ignores it. The flag list now describes
  `--allow-writes` by its remaining use, a generic call that changes the source. cli-core makes the change to the
  command.
