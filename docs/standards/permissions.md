# Permissions

## Scope

What a CLI may do without asking: permission levels and keys, their defaults, the limits no level lifts, the write
guard and its journal.

Two words used on this page:

- A **write** is anything that changes something outside the local store: a message, a reaction, a group change, an
  account change.
- The **write guard** is the one check every write passes before it leaves the computer. cli-core builds it
  (`sendGuard`), from the profile's settings.

Rule ids on this page are `WC-PERM-<n>`. How to read a rule, how ids work and which rule wins are in the
[index](README.md).

### Who follows these rules today

tg, max and wa use cli-core's permissions and write guard in full. wcat uses them for the shared commands only. drive
has its own policy and guard, with its own `--read-only` flag. zoom has per-profile `permissions` from zoom-cli 0.35.0,
read with cli-core's `levelFor`; its writes change Zoom meetings, its built-in default is `remote-meetings: ask`, and
it has no send journal or recipient list, since it sends no messages. gcal declares its own keys through cli-core's
`commandPermissions` and runs its event writes through cli-core's write guard (WC-PERM-22). Where this page says
"every CLI that writes", drive is a known gap.

WC-PERM-10 and WC-PERM-11 need cli-core 0.321.0, which tg, max and wa pin. WC-PERM-12 as written needs cli-core
0.337.0; before it, the lock let through some local writes that overwrite what the owner saved. A command other
than `serve` and `watch` saves incoming history only from cli-core 0.343.0, and only when the messenger's adapter has
`listen`. wa is the one messenger whose history lives in the store. Its main branch pins 0.343.0 and has `listen`
(whatsapp-cli#136), but no release carries it yet: the newest, wa 0.1.0, pins 0.326.0 and has no `listen`.

## Rules

### WC-PERM-1 · `permissions` is the only access setting

A profile's `permissions` is a JSON object. Each key is a command path, and each value is a level. It holds the same
way for a command the owner types and for an agent over MCP. A config file that still has the old `read_only` or
`allow` settings is refused as an unknown setting.

- **Why:** one setting means one place to look when the owner asks "what may this profile do".
- **Enforced by:** review only.
- **Example:** `{ "permissions": { "messages": "allow", "messages.delete": "ask", "contacts": "readonly" } }`.
- **Exceptions:** the recipient list (WC-PERM-14), the hourly limit (WC-PERM-15) and the file guard
  ([WC-SECR-9](security.md)) are separate settings with separate jobs.
- **Applies to:** every CLI that writes. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-PERM-2 · There are four levels: `deny`, `readonly`, `ask`, `allow`

- `deny` — nothing, not even a read. The command answers `permission_error` (exit 5) before it connects, and an agent
  still discovers the command, marked unavailable with its permission reason ([WC-MCP-6](mcp.md)).
- `readonly` — only a change of the source answers `permission_error`: a write on the service, an authority change,
  a command that destroys or replaces local data and a call to another service without the `processesElsewhere` mark.
  Everything that changes only this computer runs: reads, syncs, downloads, exports, transcription by a local or a
  cloud model, indexes and embeddings, and local metadata such as notes, tags, tasks, saved searches, the local CRM and
  `chats rules set|unset` ([WC-CMD-17](commands.md#wc-cmd-17--declare-effects-on-every-command) defines a read). On a
  key that only changes the source, such as `messages.delete`, it is the same as `deny`.
- `ask` — a write asks first. See WC-PERM-9 for a terminal and [WC-MCP-7](mcp.md) for an agent.
- `allow` — goes ahead and never asks.
- **Why:** four words cover every choice the owner makes, and each one reads the same for every command. The owner
  sets `readonly` to keep an agent from changing the service, not to keep it from working with what it read.
- **Enforced by:** `cli-core: src/cli/command-permissions.test.ts` · `cli-core: src/cli/effects.test.ts`.
- **Example:** `tg work config set permissions.messages readonly`. Then `messages download` and `tags add` run, in a
  terminal and over MCP, and `messages send` and `store reset` answer `permission_error`.
- **Exceptions:** the read-only lock (`<PREFIX>_READ_ONLY`, WC-PERM-12) is stricter and still refuses most local
  writes. As of 2026-12-08 cli-core still refuses `chats rules set|unset` under `readonly`; its follow-up lets them
  run.
- **Applies to:** every CLI that writes. **Since:** cli-base 0.41.0 (a change of the source only: cli-core
  [#3862](https://github.com/WireCatLabs/cli-core/pull/3862)). **Rulings:** the owner's ruling that `readonly` stops
  only a change of the source (2026-12-08), which replaces the rulings that every local write is a write (2026-10-27,
  2026-11-14).

### WC-PERM-3 · A key is a command path, and the most specific key wins

Keys are dotted command paths, such as `messages`, `messages.delete` or `chats.members.remove`. There is no wildcard.
A key starts with a resource, so a misspelled key is refused, not ignored. Every command maps to exactly one key.

- **Why:** the owner names exactly what they mean, and a typo cannot silently allow more.
- **Enforced by:** review only.
- **Example:** `messages: readonly` with `messages.send: allow` lets the profile send but not edit or delete.
- **Exceptions:** see WC-PERM-4 and WC-PERM-5 for commands that map to another key or to none.
- **Applies to:** every CLI that writes. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-PERM-4 · A command that shows messages is checked as `messages`

A command outside `messages` that prints what people wrote, or who sent what, is checked against `messages` too.

- **Why:** `deny messages` must stop every way of reading messages, not only the `messages` commands.
- **Enforced by:** review only.
- **Example:** `inbox`, `review`, `watch`, `serve`, `conversations`, `attachments list`, `chats documents`, `mentions`,
  `contacts context`, `contacts timeline` and the `search` commands that read messages.
- **Exceptions:** `search notes` reads only the owner's notes.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-PERM-5 · Housekeeping is never gated

Commands that look after the tool and its files, and never show a message, have no key. No level stops them.

- **Why:** a profile that denies everything must still be able to fix its own config and log in.
- **Enforced by:** review only.
- **Example:** `config`, `session`, `doctor`, `commands`, `complete`, `upgrade`, `skill`, `models`, `server`,
  `schedule`, `runs`, `sends`, `recipients`, `flood`, `mcp`, `replies` where the messenger has replies, and
  `store info|check|migrate|backup|restore|repair|copies`. Under `bot`: `auth`, `list`, `sends`, `recipients`, `mcp`.
  wa has no `replies` group: its owner rules out automatic replies.
- **Exceptions:** what a schedule does, or a reply rule where the messenger has replies, is checked by its own key
  when it runs (`replies.send`).
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-PERM-6 · The built-in defaults ask only before what reaches past the owner's own messages

With no `permissions` set, a profile may do almost everything. The built-in defaults, cli-core's
`DEFAULT_PERMISSIONS` (`src/sends/permissions.ts`), are:

```json
{
  "messages.delete": "allow", "bot.messages.delete": "allow", "account.devices.end": "ask",
  "topics.enable": "ask", "topics.delete": "ask", "chats.delete": "ask", "chats.clear": "ask",
  "replies.send": "allow",
  "mcp.authority": "deny",
  "store.backup": "ask", "store.restore": "ask", "store.migrate": "ask", "store.repair": "ask",
  "store.reset": "ask", "store.import": "ask", "store.clear": "ask", "store.decrypt": "ask",
  "store.copies.delete": "ask", "store.recover.run": "ask",
  "server.start": "ask", "server.stop": "ask", "server.restart": "ask",
  "models.download": "ask", "models.set": "allow", "models.add": "ask", "images.models.download": "ask",
  "schedule.run": "ask", "schedule.exec": "ask", "doctor.reports.create": "ask",
  "meetings.create": "ask", "meetings.update": "ask", "meetings.cancel": "ask"
}
```

`mcp.authority` keeps an agent from running the commands that change what a later run may do, such as settings,
schedules or recipient lists (NEED-1662, cli-core 0.400.0). The `store`, `server`, `models`, `schedule` and `doctor`
keys give a key to writes that had none, so an MCP server can offer them (NEED-1663, cli-core 0.401.0). A CLI that
declares `commandPermissions` (WC-PERM-22) gets these defaults beneath its own.

Deleting a message and an automatic reply the owner enabled do not ask (owner, 2026-11-14). A profile that wants the
question sets `messages.delete: ask`, and `replies.send: deny` stops every automatic reply.

A default is never made stricter without the owner's word.

- **Why:** the tool should work without questions; only a logout of another device, a chat or topic that goes away
  for good, a change to the store or this machine, a meeting that reaches its invitees, or a change to what an agent
  may do needs one.
- **Enforced by:** `cli-core: src/sends/permissions.test.ts`.
- **Example:** a new profile sends and deletes its own messages at once, and asks before `chats delete`.
- **Exceptions:** none.
- **Applies to:** messenger CLIs. A CLI that is not a messenger sets its own defaults (WC-PERM-22). **Since:** cli-base
  0.41.0. **Rulings:** NEED-568 (replaced 2026-11-14), NEED-1662, NEED-1663.

### WC-PERM-7 · A built-in default only ever tightens

Against a broader key the owner set, the stricter of the two holds. A key the owner set at the same depth or deeper
wins. In the config file, a key in a nearer section also hides that key and every key under it in farther sections.

- **Why:** `messages: allow` must not remove the question before a deletion by accident.
- **Enforced by:** `cli-core: src/sends/permissions.test.ts`.
- **Example:** `messages: allow` still asks before `messages delete`; `messages.delete: allow` does not. A profile's
  `messages: readonly` is not undone by `messages.delete: allow` in `defaults`.
- **Exceptions:** none.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-PERM-8 · A permission path that moved is refused, not ignored

When a command path moves, a config that still names the old path stops the command with `configuration_error` and
says what to rename.

- **Why:** a `deny` under an old path would stop working without anyone noticing.
- **Enforced by:** review only.
- **Example:** `messages.search` is refused with "rename … to search.messages"; `messages.stats` with
  "rename … to stats.messages.show".
- **Exceptions:** none.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-PERM-9 · `ask` at a terminal is a y/N question, default no

The question shows what will change. A flag answers it: `--allow-dangerous` for a deletion nobody gets back, `--yes`
for every other write. With no terminal and no flag, the command answers `confirmation_required` (exit 7).

- **Why:** a deletion needs a flag a person has to mean, not a habit.
- **Enforced by:** review only.
- **Example:** `tg work messages delete @me 42 --allow-dangerous`.
- **Exceptions:** `--allow-dangerous` is the flag for `messages.delete`, `bot.messages.delete`, `topics.delete`,
  `chats.delete` and `chats.clear`; every other key takes `--yes`.
- **Applies to:** every CLI that writes. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-PERM-10 · A flag confirms; it never grants

`--yes` and `--allow-dangerous` only answer `ask`. They never lift `deny` or `readonly`. An `mcp` flag never grants
either ([WC-MCP-8](mcp.md#wc-mcp-8--no-mcp-flag-grants-access)).

- **Why:** a flag an agent can add must not be a way around the owner's settings.
- **Enforced by:** `cli-core: src/cli/messenger/messenger.test.ts`.
- **Example:** with `messages: readonly`, `messages send … --yes` is still refused.
- **Exceptions:** none.
- **Applies to:** every CLI that writes. **Since:** cli-base 0.41.0. **Rulings:** NEED-1423.

### WC-PERM-11 · Some limits no level lifts

An agent never deletes a message for everyone, and never ends the owner's other sessions.

- **Why:** both hurt people other than the owner, or lock the owner out, and cannot be undone.
- **Enforced by:** `cli-core: src/mcp/mcp.test.ts`.
- **Example:** MCP `messages delete` has no `for_everyone` argument. A messenger whose every delete is for everyone
  sets `Messenger.deleteForMe: false`, and there the MCP delete refuses with `permission_error` without connecting.
  No MCP command logs out other devices; `account devices end` exists only on the command line.
- **Exceptions:** the owner still has `messages delete --for-everyone` and `account devices end` on the command line.
  The devices limit holds today only because no agent command was written for it.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-202, NEED-1423.

### WC-PERM-12 · `<PREFIX>_READ_ONLY` refuses every write

When this variable is set, every write answers `permission_error`, whatever `permissions` or a flag say. So does a
command that writes only on this machine, unless cli-core marks it `destroysNothing` or it is of the propose tier; a
new local write is refused until someone marks it. The propose tier is a closed list, cli-core's `PROPOSE_COMMANDS`:
`messages acknowledge` and `mail findings add`. A command passes as a proposal only when it is marked `proposesOnly`
and its path ends with a listed one; it stages something the owner decides, or moves its caller's own processing
mark, and nothing else. Adding a path widens what a read-only agent can write, so each addition is reviewed on its
own. Logging in or out and a change to what a later run may do (a schedule, a setting, the
recipient list) are refused too. A `--dry-run` preview still runs.

- **Why:** an unattended agent needs one switch that the config file and `--permission` cannot undo, and that also
  keeps it from deleting or overwriting what the owner saved here.
- **Enforced by:** `cli-core: src/cli/effects.test.ts` · `cli-core: src/mcp/vocabulary.test.ts` ·
  `cli-core: src/mcp/mcp.test.ts` · `cli-core: src/cli/messenger/connected.test.ts`.
- **Example:** `schedule` starts an agent with `MAX_READ_ONLY=1`. It reads, drafts and adds tasks; `tags add` and
  `messages send` answer `permission_error`.
- **Exceptions:** receiving goes on: syncs, fetches, and saving incoming history. `serve` and `watch` save what
  arrives; on a messenger whose history lives in the store and whose adapter has the optional `listen`, so does any
  other command, an MCP session included (cli-core 0.343.0). Local writes marked `destroysNothing` run: what the store
  rebuilds (`store reindex`, `mentions rebuild`), a new file (`store backup`, `store export`, `stats charts`), and the
  task writes the follow-ups skill makes on a timer, where `tasks close` only suggests the close to the owner.
  A read-only scheduled mail agent stages what it read with `mail findings add` and moves its mark with
  `messages acknowledge`; nothing it staged is recorded until the owner confirms. Embedding and analysis on this machine run; sending text to an outside service for them is refused.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-PERM-13 · Every write passes the write guard before it leaves

The guard checks, in order: the read-only lock, the permission level, the recipient list, a flood hold from the
messenger, and the hourly limit. Then it reserves a line in the send journal. A background server runs the same guard
before every write it forwards, and so does an MCP server.

- **Why:** a model that was talked into sending by a message it read must be stopped by code, not by its own judgement.
- **Enforced by:** `cli-core: src/sends/guard.test.ts`.
- **Example:** `messages send`, `reactions add`, `chats members add` and `polls vote` all call the guard.
- **Exceptions:** the guard does not stop an agent that can edit the config file itself. Run an unattended agent under
  `<PREFIX>_READ_ONLY` or `<PREFIX>_PROFILE_LOCK`, somewhere it cannot write the config.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-161, NEED-269, NEED-772.

### WC-PERM-14 · The recipient list limits which chats a profile writes to

Each profile may have a list of chats, kept in a state file and changed with `recipients add` and `recipients clear`.

- No file means the check is off.
- A file with no chats means nowhere.
- A file that cannot be read refuses every write with `configuration_error`; it never opens up.
- A person added to a group must have a one-to-one chat on the list.
- A write to a chat not on the list answers `confirmation_required`, with the command that adds it.
- **Why:** the owner can fence an agent into a few chats without changing any level.
- **Enforced by:** `cli-core: src/sends/guard.test.ts`.
- **Example:** `max work recipients add 123456`.
- **Exceptions:** a bot has its own list.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-159, NEED-305.

### WC-PERM-15 · The hourly limit counts what puts something in front of a person

`sends_per_hour` is 30 for a personal account by default. A bot has no limit unless its `bot` section sets one.

- Counted: a message, a forward, an edit, each deleted message, a pin that notifies, a new group, each person added or
  let in, a join, and each imported phone number.
- Not counted: a reaction, a quiet pin, a title change.
- A scheduled message counts in the hour it is sent. One batch larger than the limit is refused.
- Over the limit, the write answers `rate_limited` with the time the next one is possible.
- **Why:** many writes at once is what the messenger reads as automation, and what bans an account.
- **Enforced by:** `cli-core: src/sends/guard.test.ts`.
- **Example:** `{ "defaults": { "sends_per_hour": 10 } }`.
- **Exceptions:** none.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-168, NEED-282, NEED-305.

### WC-PERM-16 · A retry of an unknown outcome counts once

When a write's outcome was unknown, a retry with the same send id in the same chat is not counted again. A retry under
another `--send-as` identity is refused, because it may post twice.

- **Why:** the provider delivers one message for both tries, so the limit must count one.
- **Enforced by:** review only.
- **Example:** `messages send … --operation-id 7f3c…` after `outcome_unknown`.
- **Exceptions:** none.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-277.

### WC-PERM-17 · The send journal records every write attempt, and never its content

Each attempt gets a line: time, profile, chat id, kind, action, count and outcome (`reserved`, `sent`,
`outcome_unknown`, `refused`, `failed`). A line never holds the text, a title, a new value, or a person's id. A failure
to write the journal after a send only warns.

- **Why:** the journal is what the hourly limit counts and what the owner audits; content in it would be a second copy
  of private messages. After a send, an error would invite a second send.
- **Enforced by:** `cli-core: src/sends/guard.test.ts` · `cli-core: src/sends/journal.test.ts`.
- **Example:** `{ "at": "…", "profile": "work", "chatId": "…", "kind": "message", "outcome": "sent" }`.
- **Exceptions:** none.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-161.

### WC-PERM-18 · A flood hold stops writes until it ends

When the messenger says the account may not write for a while, the profile holds every counted write until that time.
A standing hold, when the messenger reports the account frozen, limited or banned, holds every remote write: sends
and edits, and also reactions and read receipts (cli-core 0.334.0). A ban with no end date holds until the owner lifts
it or `doctor --online` finds the account well again. A spam limit or a frozen account with no end date holds for an
hour or a day. Reads still work. The owner lifts the hold with `flood clear`.

- **Why:** writing through a hold makes the messenger's penalty longer, or permanent.
- **Enforced by:** review only.
- **Example:** `max work doctor --online` shows the hold; `max work flood clear` lifts it once it is over.
- **Exceptions:** none.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** none.

### WC-PERM-19 · Reading never marks anything read unless the command asks

- **Why:** the other side sees a chat marked read; that is a write the owner did not ask for.
- **Enforced by:** review only.
- **Example:** `inbox --mark-read`, or `catch_up_marks_read: true` in the config, both checked as `chats.mark-read`.
- **Exceptions:** none.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-566.

### WC-PERM-20 · A bot's keys are the personal keys under `bot`

`bot.messages.send` and `bot.chats.members.remove` are bot keys; `bot` alone covers every bot command. A profile can
allow its bot what it does not allow its personal account, and the other way round.

- **Why:** a bot and a personal account do different jobs and need different limits.
- **Enforced by:** review only.
- **Example:** `{ "messages": "readonly", "bot.messages.send": "allow" }`.
- **Exceptions:** bot housekeeping is never gated (WC-PERM-5).
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-294.

### WC-PERM-21 · Group actions happen only inside a command the owner typed

Moderation rules use the same four levels for each kind of action (delete, remove, accept, decline). `readonly` means
"report it, do nothing". A background `serve` never polls or moderates groups.

- **Why:** typing the command is the owner's consent for what the rules do.
- **Enforced by:** review only.
- **Example:** `tg work chats moderate @group` acts under `chats.moderate`; `tg work bot chats moderate` under
  `bot.chats.moderate`.
- **Exceptions:** an agent may run the same check over MCP, under the same levels. A rule's level is meant to be no
  looser than the profile's `chats.moderate`; the code does not check that yet.
- **Applies to:** messenger CLIs. **Since:** cli-base 0.41.0. **Rulings:** NEED-306, NEED-310.

### WC-PERM-22 · A CLI that is not a messenger declares its own keys and defaults with `commandPermissions`

A messenger's keys come from its resources (`messages`, `chats`). Any other CLI names its own with cli-core's
`commandPermissions({ keyOf, extra, defaults })`, passed as `settingsFor(app, { permissions })` (cli-core 0.450.0):

- **Keys.** Each command is checked against its own path (`events.create`), the default `keyOf`. Housekeeping has no
  key (WC-PERM-5). `extra` adds the keys a command checks inside itself, such as one per generated API method
  (`api.calendar.events.insert`). A key that names no command is refused when it is set or saved.
- **Defaults.** `defaults` holds the CLI's built-in levels, beside cli-core's. They only ever tighten (WC-PERM-7).
  Like WC-PERM-6 for the messengers, and as tg and drive do: an ordinary change is `allow`; a delete is `ask`; a
  write that mails or notifies people other than the owner, or deletes a whole series from their calendars, is a key
  of its own, `deny` until the owner allows it.
  Sending a message is not this kind of write; a messenger CLI keeps WC-PERM-6.
- **Shared keys on every path.** A key a shared command checks inside itself, such as `events.notify` or
  `events.delete.series`, is checked by every path that can do the same thing, the CLI's own generic API commands
  included. A gcal `api` call that deletes an event with `sendUpdates: "all"` checks `events.notify` as well as
  its own `api.calendar.events.delete`; otherwise the generic path is a way round the shared key.
- **Command keys on every path.** The same holds for a command's own key. Every path that reaches a provider method
  also checks the key of each command that does the same thing: the passthrough `api call <method>`, and a field
  that implies another action. A deal's stage in an `update` or `create` body is a move, so it checks `deals.move`
  as well as `deals.update`. The run checks each key through its keyed write guard; `commandPermissions({ alsoChecks })`
  declares the same keys, so `--dry-run` shows each one. gcal's `events update` declares the `api.calendar.events.*`
  keys its run checks.
- **Passthrough methods.** A passthrough command maps each provider method it knows to its keys. A method that is not
  in the map is `ask`. A method family that can message people or publish (send mail, post to a feed, notify, open a
  chat) is `deny` until the owner allows it.
- **Read-only lock and guard.** `<PREFIX>_READ_ONLY` refuses every write to the service, as in WC-PERM-12. Every
  write runs through cli-core's write guard with `permissionDefaults: configuration.permissions.defaults`
  (cli-core 0.455.0), so `ask` is a y/N question at a terminal (WC-PERM-9) and every attempt goes into the send journal
  (WC-PERM-17). A CLI that sends no messages has no recipient list or hourly limit to set.
- **When.** cli-template's skeleton has no command of its own that writes to a service, so it does not call
  `commandPermissions`; a CLI made from it adds the call with its first such command.

- **Why:** one permission model for every CLI; a CLI-own layer drifts from the shared one and is audited by nobody.
- **Enforced by:** `cli-core: src/cli/command-permissions.test.ts` · `cli-core: src/calendar/cli/writes.test.ts` ·
  a CLI's own passthrough and implied actions: review only, check planned: a table test that each write method the
  passthrough reaches, and each field that implies another action, checks the command key.
- **Example:** a calendar CLI takes cli-core's `CALENDAR_WRITE_DEFAULTS` and `CALENDAR_WRITE_KEYS`
  (`@wirecat/cli-core/calendar`, cli-core 0.458.0). By this rule `events create`, `update`, `respond` and `move` are
  `allow` and `events delete` is `ask`. `events.delete.series` (every occurrence of a repeating series, in every
  attendee's calendar) and `events.notify` (the provider mails the attendees) are `deny` until the owner allows them: over MCP
  `ask` runs without a question, and each reaches people other than the owner. gcal adds its own keys for its generated
  `api <method>` commands: sharing a calendar is `ask` (NEED-1857), and emptying the main calendar
  (`api.calendar.calendars.clear`) is `deny`.
- **Exceptions:** known gaps, as of 2026-11-03: drive keeps its own policy and `--read-only` flag, zoom reads its own
  `remote-meetings` key with `levelFor`, and wcat uses cli-core's permissions for the shared commands only. None of
  them declares `commandPermissions` yet.
- **Applies to:** every CLI that writes and is not a messenger. **Since:** cli-base 0.64.0 (the levels and the shared
  keys on every path: cli-base 0.65.0; command keys on every path and passthrough methods: cli-base 0.80.1).
  **Rulings:** NEED-1857, NEED-1883.

### WC-PERM-23 · Hand cli-core the whole configuration with its permission table, and the MCP server the same table

The program definition passes `configuration` as it is, not a struct of its parts. `{ resolveSettings }` alone drops
`permissions`: cli-core then skips the check of each command's key, so a `deny` on a read stops nothing, and
`--dry-run` shows no key. The MCP server gets the same table: `appMcpCommand(IDENTITY, configuration, …)`, or
`toolsFromCommands(commands, { permissions: configuration.permissions, … })` in a server of the CLI's own. Otherwise
each tool's `available` and `level` come from the messenger's keys, not the CLI's.

The contract plan's `deny` block (cli-testing 0.6.0) checks it. It runs the built CLI in an empty home with no
network. Each command that reaches the service and names a key in its `--dry-run` gets `deny` in the profile and must
exit 5 with `permission_error`, touching no network, keyring or child process. Then each is called over `mcp serve`
and must be refused with `permission_error`, not a `validation_error`. It fails when no read, or no write of a CLI
that has writes, names a key. The Biome plugin refuses a `resolveSettings` call outside `baseContext`, the way a CLI
builds a context of its own.

- **Why:** a `deny` that stops nothing is worse than no setting, since the owner believes it holds. bitrix24-cli
  ignored every read `deny`, on the command line and over MCP, for three releases. The type accepts the partial
  struct, so nothing warned.
- **Enforced by:** `cli-testing: cli-contract deny` · `<app>: pnpm contracts:check` ·
  `config/lint/no-own-settings.grit`.
- **Example:** gcal's `src/program.ts` passes `configuration` to the definition and to
  `appMcpCommand(IDENTITY, configuration, …)`. With `{ "deals": "deny" }` in the profile, `b24 work deals list`
  exits 5 (`permission_error`) and sends nothing. cli-template's `contracts/plan.json` has
  `"deny": { "profile": "personal" }`, so every CLI made from it runs the check on each pull request.
- **Exceptions:** none.
- **Applies to:** every CLI on cli-core's `run()`. **Since:** cli-base 0.80.1. **Rulings:** none.

### WC-PERM-24 · Two write switches cap every profile: one for every tool, one per tool

The owner has two switches above every profile's `permissions`. `<cli> config set writes.all off` stops the writes of
every WireCat tool: `writes.all` is the first-run answer "read only" (`setup.permissions` in the shared config file).
`<cli> config set writes off` stops this tool's writes alone (`setup.writes_off` in the same file). WireCat Desktop
shows both, in the general settings and in each tool's settings. While one is off, every write of
that tool is refused with `permission.ceiling`, for the owner, scripts and agents alike; reads, sign-in and
housekeeping (WC-PERM-5) still run, so the owner can sign in and turn writes back on. When both are on, each
profile's levels decide.

Off works from anywhere but a read-only process (WC-PERM-12) or one locked to a profile (`<PREFIX>_PROFILE_LOCK`):
the switches change every profile. On lifts a limit, so only the owner turns it on: at a terminal, or from Desktop
(`WIRECAT_CALLER=desktop`). A run an agent started (`agentOf`), a command an MCP server runs and a script without a
terminal are refused. This guards against a change by mistake and is not a boundary: a process that can edit the
shared config file can write the switch, and anyone can set `WIRECAT_CALLER`. A tool that keeps its own levels
passes its command to `setupPermissionCeiling(env, command)` so its own switch holds.

- **Why:** the owner asked for one control per tool and one for all of them, in Desktop and at a terminal alike,
  separate from what the provider's sign-in allows (NEED-3027, 2026-12-07).
- **Enforced by:** `cli-core: src/cli/config-command.test.ts` · `cli-core: src/cli/settings.test.ts` ·
  `cli-core: src/cli/command-permissions.test.ts`.
- **Example:** `drive config set writes off`; then `drive work files upload` exits 5 with
  `drive config set writes on` in its message, and `gcal` still writes.
- **Exceptions:** a tool with its own config command (wcat, zoom) has no `writes` setting yet; `writes.all` holds for
  it.
- **Applies to:** every CLI that writes, from cli-core 3.17.0. A tool pinned to an older cli-core honours `writes.all`
  and ignores its own switch. **Since:** cli-base 3.3.1. **Rulings:** NEED-3027.

### WC-PERM-25 · A sign-in asks for write where the API allows, and a refused write names its fix

A CLI whose provider grants scopes at sign-in asks for read and write by default; read-only is an option
(`session start --access read`), never the default. Before it opens the browser it says what it asks for. A sign-in
again keeps every grant the profile already holds.

A write refused for a missing permission is one `permission_error` (exit 5) with a reason: `permission.level`,
`permission.ceiling`, `permission.read-only-lock`, `oauth.scope-missing` or the provider's own. Its message holds the
whole line that fixes it, with the real profile, never a placeholder like `<profile>`, and says who runs it: the
owner, at a terminal or in Desktop. An agent shows that line to the owner word for word and does not run it or work
around it (the MCP instructions say so). A `next` step to such a line is never `safe_to_auto_execute`.
`session status` and `doctor` say whether the sign-in can write and whether WireCat writes are on (WC-PERM-24).

- **Why:** the owner signed in to Drive from Desktop and got read-only access with no way to add write; the agent's
  error had `<profile>` in it and no line to show (NEED-3027, NEED-3029, BUG-3029).
- **Enforced by:** `cli-core: src/cli/command-permissions.test.ts` · drive-cli and gcal-cli session tests.
- **Example:** `drive work session start` asks for `drive`; a profile signed in with `--access read` refuses
  `files upload` with `drive work session start` in the message.
- **Exceptions:** a provider whose API cannot write (LinkedIn's member data), and a CLI that only reads by design (pbx,
  beeline). A pasted token's scopes are set in the provider's own settings: the fix names where, not a command.
- **Applies to:** every CLI that signs in to a provider or refuses a write. **Since:** cli-base 3.3.1.
  **Rulings:** NEED-3027, NEED-3029.

## Sources

These documents explain the rules on this page in more detail. Where one of them disagrees with this page, this page
holds.

- [cli-core `STANDARD.md`, "Permissions"](https://github.com/WireCatLabs/cli-core/blob/main/docs/dev/STANDARD.md#permissions)
