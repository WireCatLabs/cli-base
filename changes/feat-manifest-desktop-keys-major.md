### Added

- **A CLI's identity can declare its search, its settings page and its store info for Desktop.** `search` names the
  search command, what it finds, the shape of its answer and the fields the person can filter by. Desktop adds the
  paging and the query. `settings` says how `config show` answers and which keys are read-only or have choices, and
  needs `config show` and `config set`. `storeInfo: true` needs `store info`. Each key is written only when the
  identity sets it, so other manifests stay the same.
- **A CLI can say what a sign-out alone removes and keeps.** `accountRemoves` and `accountKeeps` in the identity take
  the words Desktop knows, exported as `ACCOUNT_REMOVES` and `ACCOUNT_KEEPS`. tg, for example, also ends the server
  session and keeps the app keys. Without them the lists stay `signIn` and `settings`, `data`, `listed`.

### Changed — may break callers

- **`desktop.search`, `desktop.settings` and `desktop.storeInfo` in `manifestSchema` and `Manifest` may now hold a
  value instead of always `null`, and `accountRemove.removes` and `keeps` take the wider word lists.** Code typed on
  `Manifest` that expects `null` there no longer typechecks, and a validator on an older cli-base refuses a manifest
  that sets these keys. A CLI that sets none of them writes the same manifest as before.
