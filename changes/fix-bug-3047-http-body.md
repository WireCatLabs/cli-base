### Fixed

- **A connection that breaks or stalls in the middle of an answer is `network_error` or `timeout`, not "the command
  failed; this is a bug".** `hostFetch` named only the failures before the headers, and `response.json()`, `text()` and
  `arrayBuffer()` threw Node's raw error after them. For a GET, HEAD or OPTIONS the error is `retryable`; for any other
  request it says `sent: true`, since the service took it, and a caller that writes reports `outcome_unknown`. A caller
  that aborts its own signal still gets its own reason.
- **`retrying` tries a read again after a 5xx that carries `x-ratelimit-reset`.** The header says when the allowance
  renews, so a 502 with most of the allowance left was given up after one attempt. It now counts only on a 429 or with
  `x-ratelimit-remaining: 0`. `Retry-After: 0` waits the usual backoff instead of nothing.
- **`realSleep` takes its listener off the signal when the time is up.** A long process that waits many times on one
  signal kept one listener for each wait.
