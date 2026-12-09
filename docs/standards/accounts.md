# Accounts

## Scope

How a CLI chooses an account: the profile is always explicit, a read across accounts covers all of them and says so,
scope flags work the same everywhere, sign-in has the same four commands in every CLI, and every CLI that signs in
can remove an account.

A **profile** is the name of one login of a CLI on one computer, for example `personal` or `work`. One profile can
hold a personal session, a bot token, or both.

Rule ids on this page are `WC-ACCT-<n>`. How to read a rule, how ids work and which rule wins are in the
[index](README.md).

### Who follows these rules today

cli-core resolves the profile for tg, max and wa. WC-ACCT-1 needs cli-core 0.319.0 or newer. wcat has no messenger profile: its shared commands run without one, and they pick accounts with `--provider`
and `--account` (WC-ACCT-7). wcat never creates profiles of its own: it reads the stores of other CLIs and selects
their accounts with `--source email:<name>` or `--account telegram:1`, so it has no `--profiles` either
([cli-base#390](https://github.com/WireCatLabs/cli-base/issues/390), owner decision 2026-10-31). wcat's first
word is an account group instead (WC-ACCT-13), read with cli-core's groups
([cli-core#2632](https://github.com/WireCatLabs/cli-core/pull/2632)) and wcat's group word
([cli-memo#698](https://github.com/WireCatLabs/cli-memo/pull/698)). zoom resolves its own profile word by the same
rules (`zm <profile> …`, `ZM_PROFILE`, `ZM_PROFILE_LOCK`) from zoom-cli 0.35.0, with cli-core's `liftProfile` and
`usableProfileName`. drive still has its own profile code: it registers its own profiles. That is a known gap, not
an exception. gcal resolves the profile through cli-core's `run()`, like tg, max and wa. Which CLIs lack a sign-in
command of WC-ACCT-12 is listed in that rule.

## Rules

### WC-ACCT-1 · Name the profile on every command that acts for an account

The profile is the first word on the command line, or the `<PREFIX>_PROFILE` variable. Nothing picks one for the
owner: not a config file, not the first profile in a list, not a profile called `default`, and not the only profile
on the computer.

- **Why:** which account a command speaks for is the owner's choice; a guess sends from the wrong account.
- **Enforced by:** `cli-core: src/cli/settings.test.ts`.
- **Example:** `tg personal chats list`, or `TG_PROFILE=personal tg chats list`. When no profile is named and the
  config file still has `default_profile`, cli-core stops and says which profile to type. `config set default_profile`
  is refused.
- **Exceptions:** a command that touches no account runs without a profile, for example `session list`
  ([WC-ACCT-12](#wc-acct-12--sign-in-is-session-start-status-and-end-and-session-list-names-the-profiles)),
  `config show` and `commands`. `mcp serve` may name its profiles with `--profiles <names|all>` instead
  ([WC-MCP-9](mcp.md#wc-mcp-9--a-server-serves-the-profiles-it-is-told-with-one-connection-for-each)); `all` is the owner's explicit choice, never a fallback.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-84, NEED-1881.

### WC-ACCT-2 · The profile is a word, never a flag

There is no `--profile` option. The first word is the profile unless it names a command, and an option is never a
profile.

- **Why:** one place for the profile keeps every command line readable the same way, in every CLI.
- **Enforced by:** `cli-core: src/cli/profile.test.ts`.
- **Example:** `max work bot messages send …` uses the same first word as `max work chats list`. `tg --json chats list`
  still works, because `--json` is an option.
- **Exceptions:** `mcp serve --profiles <names|all>` names the profiles one server serves ([WC-MCP-9](mcp.md#wc-mcp-9--a-server-serves-the-profiles-it-is-told-with-one-connection-for-each)). It is used in
  place of the first word, never with it. wcat has no profiles of its own, so it has no `--profiles`, and its first
  word is an account group, not a profile: `wcat work search all invoice`
  ([WC-ACCT-13](#wc-acct-13--wcats-first-word-is-an-account-group-and-the-default-group-all-holds-every-account)).
  It selects the accounts of other CLIs with `--source` and `--account`.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-84, NEED-294, NEED-1881, NEED-2378.

### WC-ACCT-3 · A missing profile is an error that lists the choices

When a command needs a profile and none is named, it fails with `validation_error`. The message and
`details.profiles` list the profiles on this computer. With no profile at all, the message says how to name one: a
CLI with a `setup` command suggests it, and any other CLI suggests the command that was typed, with a profile added.

- **Why:** the owner, or an agent, can fix the command from the error alone.
- **Enforced by:** `cli-core: src/cli/settings.test.ts` · `cli-core: src/cli/program.test.ts`.
- **Example:** ``name a profile: `tg <profile> …` — profiles here: personal, work (or set TG_PROFILE)``. With none,
  tg, which has `setup`, says to ``create one with `tg personal setup` (any name in place of personal)``. A CLI
  without `setup`, such as one made from cli-template, answers `gcal events list` with ``name a profile: there is none
  on this computer yet — any name works, such as `gcal personal events list` (or set GCAL_PROFILE)`` (cli-core 0.424.0
  and later).
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-ACCT-4 · A profile name is a plain word and never a command word

A name has letters, digits, dot, dash and underscore only, and starts with a letter or a digit. A name that is also a
top-level command, such as `chats` or `bot`, is refused when the profile is created. `default` is an ordinary name.

- **Why:** the name becomes a file name and a keyring account, and a profile named after a command could never be
  selected.
- **Enforced by:** `cli-core: src/cli/profile.test.ts` · `cli-core: src/cli/settings.test.ts`.
- **Example:** `tg work setup` works. `tg chats setup` is refused with the list of command words to avoid.
  `tg a/../b setup` is refused as a name.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-294.

### WC-ACCT-5 · A profile lock pins a process to one profile

When `<PREFIX>_PROFILE_LOCK` is set, a first word, `<PREFIX>_PROFILE` or `mcp serve --profiles` that names any other
profile is refused with `permission_error`. `--profiles all` names every profile, so it is refused too.

- **Why:** an agent must not escape its guards by naming a profile with fewer of them.
- **Enforced by:** `cli-core: src/cli/settings.test.ts`.
- **Example:** with `MAX_PROFILE_LOCK=agent`, `max personal messages send …` is refused, and `max messages list` runs
  as `agent`.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-ACCT-6 · The most specific setting wins

A setting is read from the nearest of these sections: this profile's `personal` or `bot` entry, then the profile,
then every personal account or every bot (`personal.defaults`, `bot.defaults`), then `defaults`.

- **Why:** naming one account says more than naming all of them, so it must not be undone by a broader section.
- **Enforced by:** review only.
- **Example:** `defaults.sends_per_hour: 30` and `profiles.work.sends_per_hour: 10` give `work` a limit of 10.
- **Exceptions:** permissions layer the same way, with one more rule: see [WC-PERM-7](permissions.md).
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-355.

### WC-ACCT-7 · Never pick an account inside a provider for the owner

When a provider has several accounts, the command takes `--account <account>` or reads all of them. It never takes the
first account in a list.

- **Why:** the same reason as WC-ACCT-1, one level down.
- **Enforced by:** review only.
- **Example:** `wcat search mail "invoice"` reads every mailbox; `--source email:work` reads one.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-ACCT-8 · Scope flags have one meaning in every CLI

`--account` names one account. `--provider` reads every account of one provider. `--source` takes a comma-separated
list of `provider:account`, a provider, a kind, or `group:<name>`. `--all-bots` also reads the other bots' copies that
the config allows.

- **Why:** an agent that learned a flag in one CLI must not be surprised by it in another.
- **Enforced by:** `flag-two-meanings` · `flag-synonym` · `option-role` · `same-flag-meaning`.
- **Example:** `wcat search messages "invoice" --source telegram,max`.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-ACCT-9 · A read across accounts covers all of them and says which it read

A read that is not limited to one account reads every account in its scope, and its answer names them, for example in
`coverage.accounts`.

- **Why:** an answer from part of the data must not look like an answer from all of it.
- **Enforced by:** review only.
- **Example:** `search messages` answers `coverage.accounts`; `search mail` names the mailboxes it read.
- **Exceptions:** a meaning search never reads wider than the running account unless `--source` says so. `search all`
  reads meetings only when they are named. Not every cross-account read reports its accounts yet.
- **Applies to:** all CLIs. **Since:** cli-base 0.41.0. **Rulings:** ss:8.

### WC-ACCT-10 · A bot reads another bot's copy only when the config and the command both say so

- **Why:** each bot's local copy belongs to that bot; reading it is a choice, not a default.
- **Enforced by:** review only.
- **Example:** `read_other_bots: ["support"]` in the bot's section, and `--all-bots` or `--bots support` on the command.
- **Exceptions:** none.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** bots:12.

### WC-ACCT-11 · Two identities become one person only when someone links them

A link between two identities, such as a Telegram contact and a MAX contact, is recorded only when someone asks for it
with the `link` verb
([cli-base's vocabulary](https://github.com/WireCatLabs/cli-base/blob/main/src/standards/vocabulary.ts)). It is never
inferred from a matching name, and `unlink` undoes it.

- **Why:** two people can share a name, and joining them would show one person's messages as another's.
- **Enforced by:** `cli-core: src/services/person-context.test.ts`.
- **Example:** `tg personal contacts link Ana max:Ana`. Until then, a Telegram Ana and a MAX Ana stay two people.
- **Exceptions:** none.
- **Applies to:** all CLIs. **Since:** cli-base 0.43.1. **Rulings:** none.

### WC-ACCT-12 · Sign-in is `session start`, `status` and `end`, and `session list` names the profiles

Every CLI that signs in has four commands under `session`:

- `<cli> <profile> session start` signs the profile in.
- `<cli> <profile> session status` says whether this profile is signed in, and as whom.
- `<cli> <profile> session end` signs the profile out and forgets its login.
- `<cli> session list` takes no profile and lists the profiles on this computer.

`status` answers about one profile; `list` answers which profiles exist. Neither one connects to more than it must:
`list` reads only what the computer holds.

- **Why:** the owner and an agent look for sign-in in the same place in every CLI. Today each CLI has a different
  part of the set, so an agent that learned one CLI guesses wrong in the next.
- **Enforced by:** review only.
- **Example:** `gcal personal session status` answers whether the `personal` profile holds a Google login;
  `gcal session list` lists `personal` and `work` with no profile named.
- **Exceptions:** none. wcat signs in to no account, so the rule does not apply to it: it reads the stores of the
  other CLIs, and `wcat models keys` keeps a model provider's key, not a sign-in. Every CLI that signs in has all
  four, tg, max and wa included: cli-core's shared `session`
  contract requires `status` and `list` (`messengerSessionCommands`), and its messenger `account` group has no `list`.
  `account list` is removed from tg, max and wa with no alias.

  A CLI that adds a missing command adds it under `session`. A renamed path keeps no alias
  ([WC-CMD-8](commands.md#wc-cmd-8--keep-no-aliases-a-renamed-path-stops-working-in-the-release-that-renames-it)).
- **Applies to:** every CLI that signs in. **Since:** cli-base 0.65.0. **Rulings:** NEED-1884, NEED-2915, NEED-2936.

### WC-ACCT-13 · wcat's first word is an account group, and the default group `all` holds every account

A group is a list of accounts that the owner saves, store-wide, as `account_groups.<name>`; every reader takes it as
`--source group:<name>`. The default reads everything; groups and the lock are opt-in narrowing for agents.

- `all` is the default group. It always holds every account and is never saved or edited. No group word means `all`,
  as before, and `wcat all …`, `WCAT_GROUP=all` and `WCAT_GROUP_LOCK=all` restrict nothing.
- Any other group holds exactly the accounts it lists, `personal` like any other, and a group never saved does not
  exist. A member is saved as `provider:account`, so renaming a profile changes nothing.
- One account may be in several groups. This is allowed and shown, not refused: a groups list gives each member its
  profile names in every CLI and `also_in` (its other groups), and the answer has a `duplicates` summary.
- A profile named like a group never puts its account in the group. A groups list only suggests it
  (`suggested`, "profile named work"), and only when another CLI's profile or a saved group uses the same name.
- A group name is letters, digits, `-` and `_`, and starts with a letter or a digit. It is not `all`, not `bots` and
  not a wcat command word.

`wcat <group> …` reads only that group: a read without `--source` reads `group:<group>`, an explicit `--source`
narrows inside it, and an account outside it is `validation_error`, as is a write's `--account` outside it.
`WCAT_GROUP=<group>` does the same as the first word. `WCAT_GROUP_LOCK=<group>` pins the process as WC-ACCT-5 pins a
profile: another group, `all`, or an account outside the group is `permission_error`. Under the lock every source
list holds only the group's accounts, so a read that names no group stays inside it. The lock fails closed: a command
runs only when it is marked as keeping to a group (`groupAware`), and a reference in its arguments or options to
account data outside the group is refused: a message, a chat, mail, a calendar event, a CRM row, or a person seen only
by outside accounts. What the owner made, with no account (notes, wcat's projects, tasks, invoices, memories,
facts), is visible in every group. Without the lock, a group is a convenience and not a boundary.

- **Why:** an agent can be held to the owner's work accounts across every CLI, without naming each account, while the
  owner's own default still reads everything.
- **Enforced by:** `cli-core: src/search/groups.test.ts` · `cli-core: src/cli/group-lock.test.ts` ·
  `cli-core: src/crm/sync.test.ts`.
- **Example:** with `account_groups.work` set to `telegram:102,bitrix24:acme.bitrix24.ru`, `wcat work search all
  invoice` reads those two accounts, and `wcat search all invoice` reads every account. `wcat work search all x
  --source telegram:101` is refused because `telegram:101` is not in `work`. With nothing saved, `wcat work …` is
  refused with the groups listed (`all`), and the profiles named `work` are suggested. The first CRM sync of an
  account no saved group lists answers `group_hint`, ``add it to a work group: `wcat groups add work
  <provider>:<account>` ``. Only the CRM sync answer carries it.
- **Exceptions:** the bare word `personal` in a `--source` list still means the messenger accounts that are not bots;
  only `group:personal` is a saved group of that name. Besides wcat's `groups` commands, tg and max save a group
  (`config set account_groups.<name>`); they refuse `all` and `bots` but not a wcat command word.
- **Applies to:** wcat, and cli-core's source lists in every CLI. **Since:** cli-base 0.86.0. **Rulings:** NEED-2378,
  NEED-2389.

### WC-ACCT-14 · Every CLI that signs in has `account remove`

A CLI with `session start` also has `<cli> <profile> account remove --keep-data|--delete-data`, with `--dry-run` and
`--yes`. It is cli-core's `accountRemoveCommand`, mounted under the CLI's own `account` group
([WC-CMD-34](commands.md#wc-cmd-34--mount-cli-cores-shared-command-at-a-reserved-path-never-one-of-your-own)). The
CLI hands it a `signOut` hook that removes the profile's sign-in from the keyring the way the CLI keeps it, through
cli-core's token store or its OAuth keeper, and names its per-profile files in the other hooks. cli-core then removes
the profile's config section and its own files, and with `--delete-data` the account's data in the store.

`session end` only signs out. `account remove` forgets the profile on this computer.

- **Why:** WireCat Desktop removes an account with `account remove`, read from the manifest's `accountRemove.remove`.
  A CLI without it leaves the owner a profile that Desktop can sign out but never remove. The audit of 07.12.2026 found
  three CLIs that sign in without it: wordpress, linear and github.
- **Enforced by:** `missing-account-remove`.
- **How it is checked:** the lint and the family audit read the CLI's command tree and report a tree that has
  `session start` and no `account remove`. For now it is a warning: the lint and the audit print it and pass. It
  becomes an error in the cli-base release after cli-template mounts `accountRemoveCommand`, since every CLI made
  from the template starts from its tree.
- **Example:** `lnr personal account remove --keep-data --yes` forgets the Linear API key and the profile, and the
  copied issues stay searchable. `--delete-data` deletes them too. The answer names what went under `removed`.
- **Exceptions:** none. wcat signs in to no account (WC-ACCT-12), so it is not checked.
- **Applies to:** every CLI that signs in. **Since:** the release after cli-base 3.5.0. **Rulings:** NEED-3034.

## Sources

These documents explain the rules on this page in more detail. Where one of them disagrees with this page, this page
holds.

- [cli-core `STANDARD.md`, "Command names"](https://github.com/WireCatLabs/cli-core/blob/022f69fb0acc86f6df05e074ec4df1b911ec94c6/docs/dev/STANDARD.md#command-names),
  rule 1 and the `link` verb in rule 3, as they stood before these rules moved to this page
- [cli-core `ARCHITECTURE.md`](https://github.com/WireCatLabs/cli-core/blob/main/docs/dev/ARCHITECTURE.md), on the account-bound store
