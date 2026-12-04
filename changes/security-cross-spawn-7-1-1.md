### Security

- **cross-spawn 7.1.1** (GHSA-w3gc-668g-rf8f, high: command injection on Windows when the command is not a plain
  program name or path). cli-base pinned 7.1.0, so every CLI's published package failed `npm audit`, and the
  cli-core release gate stopped on it.
