### Changed — may break callers

- **WC-LIFE-5: an MCP run has no deadline unless its caller asks for one.** A tool call used to stop at 30 s, or 45 s
  when the command was cooperative, because a client was assumed to give up at about 60 s. That deadline answered a
  question the caller has already answered, and answered it wrongly, since a CLI does not know its client. A client
  that gives up now cancels the call, which the run follows, and `--timeout`/`<PREFIX>_TIMEOUT` remain the way to ask
  for a bound. At a terminal nothing changes: 30 s, 5 min and 15 min as before.
