### Changed — may break callers

- **`McpClient` (`@wirecat/cli-base/mcp`) has a third member, `hermes`.** A caller that switches over every
  `McpClient` value needs a `hermes` branch. `RunCommand` takes an optional third argument, `{ input, timeoutMs }`;
  a `run` written for the two-argument form still fits.

### Added

- **`installStdioEntry`, `removeStdioEntry` and `stdioEntryStatus` take `hermes`, for Hermes Agent.** They run
  `hermes mcp add <name> --command … --env … --args …`, `hermes mcp remove` and
  `hermes config get mcp_servers.<name>`. Hermes asks before it adds or removes and exits 0 either way, so the empty
  answer takes its defaults (every tool on, a server it could not start not saved) and the result is read back from
  its config. Tried with Hermes 0.19.0 in a throwaway `HERMES_HOME`.
