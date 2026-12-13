### Fixed

- **`docs-check` takes the standard install line under any package scope.** WC-DOC-26 accepted only `@wirecat/`
  packages, so a CLI made outside WireCat (cli-template's own end-to-end check builds `@example/demo-cli`) failed on a
  correct `pnpm add -g <package>   # or: npm install -g <package>` line.
