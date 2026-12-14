### Added

- **`--no-rerank` is in the flag vocabulary** (role `mode`, switch): keep the order words and meaning found, with no
  reranker model reading the first hits. cli-core's and wcat's `search all` rerank their first messages by default
  and take it to turn that off for one search.
