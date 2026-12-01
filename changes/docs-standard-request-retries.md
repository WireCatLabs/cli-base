### Added

- **[WC-LIFE-18](../docs/standards/lifecycle.md): a request has its own timeout, and only a read that failed in transit
  is retried.** A 60 s default per request (a CLI may set a longer one with its measurement). Retries for a closed
  connection, a timeout and a provider's "unavailable for now", never for a write. Waits of 1 s, 3 s and 10 s with
  jitter, each retry a request of the budget and none past the deadline. An item of a batch that fails is asked for
  once more at the end and then left for the next run, and the transport's own code is kept as `cause_code`.
