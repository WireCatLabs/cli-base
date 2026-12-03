### Added

- **`system-events` and `notifications` are resource words, and `types` is a view.** `system-events` are the typed
  records of what happened in the tools, such as a failed sync or an expired sign-in (`wcat system-events list`).
  The word is not `events`, which are calendar entries. `notifications` are what the tools tell the owner, on the
  channels the owner chose (`wcat notifications list`). `types` lists the types a thing comes in, with what each
  means (`wcat system-events types`), as `categories` does for categories.
- **`mark-read` also marks a notification read** (`wcat notifications mark-read 12`). Nobody else sees that; in a
  chat the other person still does.
