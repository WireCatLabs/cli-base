### Added

- **`--quick` is a vocabulary flag** (role `mode`): a search for typing as you go, as `search all --quick` in cli-core
  runs it for WireCat Desktop's quick search. It finds words and word starts only: no meaning, no reranker, no typo
  lookups, a 1–2 letter query reads the newest items only, and it writes nothing. `--exact` keeps its meaning, exact
  word forms. The command lint no longer flags `--quick`.
