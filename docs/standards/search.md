# Search

## Scope

What an agent needs from a CLI's search to answer a question from the owner's data: every record findable, a first
page it can trust, a skill that keeps it searching until it finds the record or can say why not, imports that keep
every fact, a fast call, and a saved query set that catches a step back before a release.

Rule ids on this page are `WC-SRCH-<n>`. How to read a rule, how ids work and which rule wins are in the
[index](README.md).

Related pages, not repeated here: resumable syncs and their request budget are in [Lifecycle](lifecycle.md)
([WC-LIFE-12](lifecycle.md#wc-life-12--save-a-long-syncs-work-per-item-or-per-page-so-a-kill-loses-nothing-saved) to
[WC-LIFE-16](lifecycle.md#wc-life-16--a-sync-spends-a-request-budget-sized-to-its-deadline-and-its-answer-says-how-to-continue));
skill and help sizes and the wcat line are in [Guidance](guidance.md)
([WC-GUIDE-3](guidance.md#wc-guide-3--keep-skillmd-to-6144-bytes-in-the-order-below-and-put-the-rest-in-references-it-links),
[WC-GUIDE-4](guidance.md#wc-guide-4--say-in-the-skill-that-wcat-searches-first-and-when-to-fall-back),
[WC-GUIDE-11](guidance.md#wc-guide-11--make-every-hint-the-cli-prints-agree-with-the-skill)); how a time is stored and
shown is in [Time](time.md); when two identities become one person is in [Accounts](accounts.md)
([WC-ACCT-11](accounts.md#wc-acct-11--two-identities-become-one-person-only-when-someone-links-them)) and
[Data model](data-model.md) ([WC-DATA-6](data-model.md#wc-data-6--every-link-records-how-it-was-made-the-owners-link-wins-ambiguity-makes-no-link)).

### Words used here

- **Kind:** one sort of record in the store: mail, message, meeting transcript, call, calendar event, document, note,
  task, payment, person.
- **Word search** finds a record by the words in it; **meaning search** finds it by an embedding of its text, so a
  paraphrase finds it too.
- **Lane:** the part of `search all` that searches one kind; the lanes' hits are merged into one page.
- **Page:** the hit lines one search call prints, 10 by default.
- **Near record:** a record on the asked topic with another person, event or year. It looks like the answer and is not.
- **Angle:** a search that can match what the earlier ones could not: other words, the person, one kind, a time
  window or an account. The same words reordered, or a higher `--limit`, are not a new angle.
- **Replay:** running the search calls that agents made, saved with their arguments, against a fixed store, without a
  model, and counting what each page shows.

### Who follows these rules today

The first audit against this page lists each CLI's gaps; it is kept with the benchmark notes, not here. Until a rule's
planned check exists, a review answers it.

## Every record is findable

### WC-SRCH-1 · After a sync, every kind the store holds is found by words and by meaning

A kind with text gets its search words and its embedded passages by the CLI's own sync or import plus one
`wcat sync` (WC-SRCH-3). A kind with little text of its own (a call, a payment, a CRM deal) is embedded from a line
built from its fields: who, when, how much, what. Text
kept in metadata (a poll's question, a channel's topic) is searchable text too.

- **Why:** in a benchmark on a synthetic archive, whole kinds were found only by their exact words after a sync that
  said it was done: calendar events (wirecat#1053), imported messages and payments
  ([cli-core#3756](https://github.com/WireCatLabs/cli-core/pull/3756)), meeting transcripts, people and Slack direct
  messages ([cli-core#3758](https://github.com/WireCatLabs/cli-core/pull/3758)). Each gap was found only after a run,
  one kind at a time, over four releases.
- **Enforced by:** review only, check planned: a test that imports one record of each kind into a fixture store, runs
  one sync and expects a search word row and a vector for every kind.
- **Example:** after `wcat sync`, a cancelled event, a WhatsApp message and a bank payment each come back from
  `wcat search all '<a paraphrase of it>'`.
- **Exceptions:** a record with no text and no fields to describe it (a photo with no caption) is found by its chat,
  sender and date only.
  A kind the owner turned off (CRM activities before consent) or a type the CLI's design page leaves out of search
  (birthdays in a calendar) is outside the rule; the skill says so.
- **Applies to:** wcat, cli-core, and every CLI that writes records into the store. A shared command (cli-core's
  calendar, tracker, CRM or documents sync) is fixed in cli-core. **Since:** cli-base 3.2.10.
  **Rulings:** none.

### WC-SRCH-2 · `left: 0` means every record is findable, and a status counts work not yet split

A sync's progress
([WC-LIFE-14](lifecycle.md#wc-life-14--a-syncs-status-command-says-how-far-it-is-in-one-shape)) counts, in
`remaining` and per kind, every step a record still needs before search finds it: text not yet split into passages,
passages without a vector, conversations not yet built. A yes-or-no "more next run" is not a count. A preview counts the records it would split, not only the passages already split. When
nothing is left, search prints no hint to sync.

- **Why:** `wcat sync` reported `left: 0` while whole kinds had no vectors, because it counted only the passages its
  own steps made. A meeting-embedding preview showed 0 on a fresh store because transcripts are split only by the
  writing run. A fully synced store still printed a "missing coverage" hint, and agents learned to ignore it.
- **Enforced by:** review only, check planned: the fixture test of WC-SRCH-1 also expects a left count above 0 before
  the sync and 0 after it, and no coverage hint in the search output after it.
- **Example:** `wcat sync --json` on a store with 184 transcripts not yet split answers `left: 184`, not `left: 0`.
- **Exceptions:** none.
- **Applies to:** wcat, and every CLI with a sync or an embed step. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-3 · One sync finishes the backlog within its time budget, with no hidden step

`wcat sync` runs every step a kind needs (splitting, embedding, building conversations) for every CLI's data,
messenger accounts included: it embeds their messages itself or runs the CLI's step under its own deadline. Without
wcat, a CLI's own `sync` and `import` do the same by default, so its fallback search finds by meaning too. Each
step embeds until it is done or the sync's deadline is near, saves each batch, and goes on next run
([WC-LIFE-12](lifecycle.md#wc-life-12--save-a-long-syncs-work-per-item-or-per-page-so-a-kill-loses-nothing-saved),
[WC-LIFE-16](lifecycle.md#wc-life-16--a-sync-spends-a-request-budget-sized-to-its-deadline-and-its-answer-says-how-to-continue)).
A fixed number of passages per run is not a budget, and neither is a fixed number of records per import run. An
embed option that is off by default (`--embed`, `--catch-up`) is a hidden step.

- **Why:** the first full build of the synthetic archive needed 57 runs of `wcat sync`, plus per-CLI steps nobody is
  told about (`conversations rebuild`, a messenger's `conversations embed`, `zm meetings embeddings`). A meeting
  embedding run lost its whole batch of 1,574 passages on a 30 s timeout
  ([zoom-cli#445](https://github.com/WireCatLabs/zoom-cli/pull/445)); a fixed cap per run left a backlog for many
  syncs (wirecat#1066). Telegram, MAX and Slack messages get vectors only from their own CLI's `conversations rebuild`
  or a sync option that is off by default, with fixed caps per run; `wcat sync` runs neither. Calendar, tracker,
  CRM and document syncs embed only with `--embed`, 600 passages a run. One mailbox import stopped at 200 messages
  and had to be run four or five times.
- **Enforced by:** review only, check planned: the fixture test of WC-SRCH-1, with more passages than one batch,
  expects one sync with the default deadline to leave nothing, and a killed sync to keep its saved batches.
- **Example:** after importing a Zoom transcript folder, `wcat sync` alone makes the meetings findable by meaning.
- **Exceptions:** a backlog larger than one deadline allows ends `partial` with the command that continues it
  (WC-LIFE-16). A step that needs the owner's yes (transcribing audio with an engine that may send it out) is not run
  unasked; the sync answer names it.
- **Applies to:** wcat, and every CLI whose data wcat searches. **Since:** cli-base 3.2.10. **Rulings:** none.

## The result page

### WC-SRCH-4 · No kind crowds the others off the first page

While another kind has a hit within 0.10 cosine of the page's best, one kind takes at most 3 of each 10 lines.

- **Why:** documents score high on their best passage, so up to 6 of 10 lines were documents and the mail or message
  that answered fell to page 2. Agents rarely open page 2.
- **Enforced by:** review only, check planned: the replay of WC-SRCH-20 counts the most lines one kind takes on a
  first page.
- **Example:** a query about a booking shows the confirming mail on page 1 even when four long documents mention the
  booking too.
- **Exceptions:** a search limited to one kind (`--only mail`).
- **Applies to:** cli-core, wcat, and every CLI with its own `search all`. **Since:** cli-base 3.2.10. **Rulings:**
  none.

### WC-SRCH-5 · A lane's best hit heads the page only when it is near the page's best

A lane's best hit is raised to the head of the page only when its score is within 0.10 cosine of the best hit on the
page. A lane that always returns something (people by meaning) never heads the page on its own.

- **Why:** [cli-core#3758](https://github.com/WireCatLabs/cli-core/pull/3758) added people found by meaning to
  `search all`. That lane always found a person at a low score, and the merge put every lane's best at the head. A
  weak person card led 476 of 519 replayed pages and pushed the tenth record to page 2. Only a no-model replay of saved
  calls found it.
- **Enforced by:** review only, check planned: the replay of WC-SRCH-20 counts person lines on first pages.
- **Example:** `wcat search all 'deposit for the lunch room'` shows no person card unless a person matches as well as
  the best record.
- **Exceptions:** a query that names a person may put up to 3 of their records first.
- **Applies to:** cli-core, wcat, and every CLI with its own `search all`. **Since:** cli-base 3.2.10. **Rulings:**
  none.

### WC-SRCH-6 · A hit line shows the passage around the match, not the head of the record

A long record's line shows about 320 characters of the passage that matched, by words or by meaning. A short record
prints whole.

- **Why:** a document found by meaning printed its first 240 characters, so the value asked for was not on the page;
  agents had to open the record, and one stopped at its first page and missed the value.
- **Enforced by:** review only, check planned: a test with a long fixture document whose match is past its first
  passage expects the matched passage in the hit line.
- **Example:** a hit on page 3 of a tenancy letter shows the sentence with the new rent.
- **Exceptions:** none.
- **Applies to:** cli-core, wcat, and every CLI with its own search. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-7 · A hit line names its kind, its date, its person and its reference

The date follows [WC-TIME-4](time.md#wc-time-4--show-times-to-a-person-in-the-zone-in-use-and-say-which-zone) and
[WC-OUT-13](output.md#wc-out-13--write-times-durations-references-and-empty-values-one-way). A record that has only a
date shows only the date
([WC-TIME-5](time.md#wc-time-5--a-date-with-no-time-covers-the-whole-local-day-and-the-answer-gives-the-window-in-utc)),
never an invented time such as 12:00. The person is the sender, author or organizer, and the owner is named as the
owner.

- **Why:** an agent checks a hit against the person, event and date the question asks about. Without them on the
  line, it answers from a near record or spends a call to open each hit. Bank lines once carried their import time as
  their date, and payments still show a made-up noon.
- **Enforced by:** review only, check planned: the replay of WC-SRCH-20 counts lines without a date or a person.
- **Example:** `mail · 2025-07-12 · from the letting agent · msg:email/… · Your renewed rent from August is …`.
- **Exceptions:** a person card has no date.
- **Applies to:** cli-core, wcat, and every CLI with its own search. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-8 · A newer record about the same thing shows next to the older hit

Under each hit on the first page, a `later:` line names a newer record of the same thread, chat, mail thread, meeting
series, CRM deal or document title, for every kind, with no window cap. Versions of one document stand newest first.

- **Why:** of the agent answers that had the evidence in view and still went wrong, half picked an older value. The
  `later` index read messages and documents but not mail, and three copies of one document stood in the order
  oldest, newest, middle.
- **Enforced by:** review only, check planned: a test with a mail thread and a document in three versions expects a
  later line under the older mail and the versions newest first.
- **Example:** a hit on the first booking mail carries `later: 2025-08-02 · the corrected total …`.
- **Exceptions:** none.
- **Applies to:** cli-core, wcat. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-9 · The first page of a compact search fits 12,288 bytes

The cap holds for the default page, whatever its number of lines; a default page is 10 lines. A short record (up to
about 1,200 characters) still prints whole, so the agent need not open it. When the page would pass the cap, the
longest lines are cut first and the page says so.

- **Why:** an agent pays for every byte it reads in every later turn
  ([WC-GUIDE-1](guidance.md#wc-guide-1--give-the-agent-the-cli-in-levels-each-under-its-cap-and-pointing-at-the-next)).
  Compact pages measured 2,600 to 7,700 bytes, but ten whole records reach about 12,000, and nothing capped the page,
  so a longer passage (WC-SRCH-6) could grow it unseen. The cap is the size of one reference file (WC-GUIDE-6).
- **Enforced by:** review only, check planned: the replay of WC-SRCH-20 fails a page over the cap.
- **Example:** `wcat search all '<question>' --compact` prints 10 lines and a coverage line in under 12 KB.
- **Exceptions:** `--json` and a raised `--limit`, which the agent asked for.
- **Applies to:** cli-core, wcat, and every CLI with its own `search all`. **Since:** cli-base 3.2.10. **Rulings:**
  none.

## The agent skill

These rules apply to the part of a skill that teaches searching: wcat's skill, and a CLI's fallback search when wcat
is not installed. Size and order stay with
[WC-GUIDE-3](guidance.md#wc-guide-3--keep-skillmd-to-6144-bytes-in-the-order-below-and-put-the-rest-in-references-it-links);
the search rules below sit in SKILL.md itself, because it is the only file read on every task. A CLI skill whose
search goes to wcat first
([WC-GUIDE-4](guidance.md#wc-guide-4--say-in-the-skill-that-wcat-searches-first-and-when-to-fall-back)) may carry
them for its fallback as one short block of about three lines, since wcat's skill is not there when wcat is not
installed:

> Search again by angle (other words, the person, one kind, a time window, an account) until a record states the
> fact; stop after three angles, six searches at most. Then say not found, what you searched and the closest record.
> When records disagree the latest wins, unless the question asks about an earlier moment.

### WC-SRCH-10 · The skill never tells the agent to search once or to stop after a few tries

No line says to search once, that the answer is nearly always in the first few hits, or that one or two more
searches usually do, and no line tells the agent to answer from a hit line it has not checked.

- **Why:** wcat's skill once said, in effect, search once and answer from the first five. Its agents stopped at a
  median of 4 calls where other tools' agents made 11 to 17, and most wrong answers never reached the record that
  held the answer (wirecat#1058).
- **Enforced by:** `wirecat: src/skill.test.ts` (for wcat). Other skills: review only.
- **Example:** "Search again when no hit is about the question or the lines answer only part of it, or only nearly
  fit."
- **Exceptions:** none.
- **Applies to:** every skill that teaches a search. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-11 · The skill names the angles to search again and when to stop

The skill lists the angles: other words, the person, one kind, a time window, an account (in a CLI that takes a
profile, another profile only when the owner named it), and the service's own search where the CLI offers one. It
says when to stop: at
once when a record states the asked fact; otherwise after three different angles, more only while a hit gives a new
lead, with a ceiling of about six searches, and early when the angles keep returning the same near records. Reading
a record does not count as a search.

- **Why:** without a definition of "search again", agents reworded the same query or stopped; with no ceiling they
  can dig without end. The person and one-kind routes were used least, while the record sat under a competing one.
- **Enforced by:** review only, check planned: a skill test that pins the five angles and the ceiling.
- **Example:** "None after three angles (more only on a new lead; six searches at most): say not found."
- **Exceptions:** a skill whose CLI holds one kind leaves out the one-kind angle.
- **Applies to:** every skill that teaches a search. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-12 · The skill checks hits against the question and says "not found" with the closest record

Each hit is checked against the asked person, event, date and "now"; a near record is not the answer. When no
record states the fact, the agent says not found, what it searched and the closest record, with how it differs.

- **Why:** the most common wrong answer, 14 of 27 in one round, was a confident answer from a near record after the
  evidence never surfaced; on questions the archive could not answer, agents said "not found" only twice in six
  (wirecat#1067).
- **Enforced by:** `wirecat: src/skill.test.ts` (for wcat). Other skills: review only.
- **Example:** "Not found. I searched the rent by words, by the landlord and in mail for 2025; the closest is the
  2026 renewal letter, a year later."
- **Exceptions:** none.
- **Applies to:** every skill that teaches a search. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-13 · The latest record wins, except when the question asks about an earlier moment

When records disagree, the latest one stating the value wins and the answer names the older. A question about an
earlier moment ("then", "before", "at first", "originally") wants the value at that moment. Both sentences sit in
SKILL.md. A past tense alone or a past date is not such a cue.

- **Why:** SKILL.md said "latest wins" while a reference file kept the exception for the past, and SKILL.md is the
  only file read on every task, so a question about a past state got the current value.
- **Enforced by:** `wirecat: src/skill.test.ts` (latest wins, for wcat). The exception: review only, check planned: a
  skill test that pins it.
- **Example:** "What time was the race at first?" answers the first time, and names the moved one.
- **Exceptions:** none.
- **Applies to:** every skill that teaches a search. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-14 · Every command, option and query term the skill names exists in that command

This extends WC-GUIDE-3's ban on missing commands to options and query syntax: an option is named only on a command
that takes it, and a query term (`from:`, `date:[a TO b]`) only where the command's query reads it. What the skill
says a lane holds matches the code, and so does the frontmatter (the binary it names).

- **Why:** wcat's search topic taught `--before-time` on search, which no search command takes, and said bank payments
  were outside a lane that held them. An agent that follows such a line gets an error or skips the right search.
- **Enforced by:** review only, check planned: a skill test that parses every command and option in the skill and its
  references against the CLI's command list in JSON.
- **Example:** the skill names `--before-time` only with `context` and the other commands that take it.
- **Exceptions:** options of another CLI, named with that CLI's command.
- **Applies to:** every CLI that ships a skill. **Since:** cli-base 3.2.10. **Rulings:** none.

## Imports

### WC-SRCH-15 · Import the export the user really has

For each source a CLI brings in, it reads the file the service or the phone gives a user: a Slack export zip, a
WhatsApp chat export, a Telegram Desktop export, an mbox, an ICS file, a Zoom VTT folder, a call log, a bank
statement. A WireCat seed or template format is an addition, never the only way in.

- **Why:** of 12 sources in the synthetic archive, 3 (Slack, calls, payments) could be loaded only from formats the
  test harness wrote, and the Slack seed lost threads, files and reactions. Readers for call logs and bank statements
  came later ([cli-core#3769](https://github.com/WireCatLabs/cli-core/pull/3769)).
- **Enforced by:** review only, check planned: an import test per source over a synthetic file in the service's own
  format.
- **Example:** `slk personal import '<Slack export>.zip'`.
- **Exceptions:** a source synced through an API that reads every field its export holds needs no file import. When
  wcat reads a source's export (`wcat records import`), the source's CLI meets the rule if its skill names that route.
- **Applies to:** every CLI that imports files. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-16 · An import keeps every fact the export carries

Each field that a question can ask about lands in its column: amounts and currencies, participants and attendees
with their role, start and end or duration, thread and reply links, edits (as an edit time, not a marker in the
text), attachments (as attachment rows, not a placeholder line), reactions, a channel's topic and its changes, the
time zone. A title keeps its
characters.

- **Why:** the import audit of the synthetic archive found meetings without a duration although the transcript gives
  it, titles with hyphens turned into spaces, calendar attendees missing from the participants table, mail reply
  headers dropped, WhatsApp edit markers and attachment placeholders left in the text, and Slack replies without their
  thread link. Questions about how long, who attended, what changed and what the reply said cannot be answered.
- **Enforced by:** review only, check planned: an import test per source that compares every field of a synthetic
  export with the stored record.
- **Example:** a VTT whose last cue ends at 45:00 gives the meeting a 45-minute duration.
- **Exceptions:** a field the export format does not carry (a WhatsApp text export has no reply links); the CLI's docs
  name it.
- **Applies to:** every CLI that imports or syncs records. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-17 · A re-import of corrected data gives the store a fresh import would give

A second import of the same records with corrected names or senders updates the records, their identities and the
links those identities made by a rule. A link the owner made stays
([WC-DATA-6](data-model.md#wc-data-6--every-link-records-how-it-was-made-the-owners-link-wins-ambiguity-makes-no-link)).
When two persons merge, the records' involvements move to the person that stays.

Where the store holds a richer synced copy of a record, the two are joined field by field: the import wins for the
fields it carries and that differ (sender, text, edit time), and a field only the sync has (reactions, views) stays.
"The synced copy is newer, so skip the record" is not a rule.

- **Why:** a corrected Slack export, imported over the old one, renamed three identities but left the links their
  old, wrong names had made, so 145 colleague messages still showed as the owner's. Calendar attendees stayed on
  merged persons, so the survivor showed no events. The only fix was a new store. Messenger imports skip a message the
  store already holds, so a corrected export changes nothing.
- **Enforced by:** review only, check planned: a test that imports a fixture, imports a corrected copy and compares
  the store with a fresh import of the corrected copy.
- **Example:** after re-importing a fixed export, `wcat people show <colleague>` lists their messages again.
- **Exceptions:** none.
- **Applies to:** cli-core, and every CLI that imports. **Since:** cli-base 3.2.10. **Rulings:** none.

### WC-SRCH-18 · An import never invents a time

A record's time is the time the source states. A record with only a date keeps only the date
([WC-TIME-5](time.md#wc-time-5--a-date-with-no-time-covers-the-whole-local-day-and-the-answer-gives-the-window-in-utc)).
The import time is never a record's time. A time the source gives in another form (a transcript's last cue, a file
name) is read from it.

- **Why:** bank lines were once dated by the import, and payments still show noon, which an agent may read as a fact.
- **Enforced by:** review only, check planned: the import test of WC-SRCH-16 with a date-only record and a record
  imported a day after its date.
- **Example:** a statement line of 30 November is shown as `2026-11-30`, not `2026-11-30 12:00`.
- **Exceptions:** none.
- **Applies to:** every CLI that imports or syncs records. **Since:** cli-base 3.2.10. **Rulings:** none.

## Speed

### WC-SRCH-19 · A search call reuses a warm model, and reports its time

The model, its tokenizer and its runtime session load once and serve later calls: the tokenizer from its cache, the
session from a warm worker the CLI starts and reuses
([cli-core#3762](https://github.com/WireCatLabs/cli-core/pull/3762),
[cli-core#3770](https://github.com/WireCatLabs/cli-core/pull/3770)). A search answer carries `meta.duration_ms`. On
the replay store of WC-SRCH-20, a warm `search all` takes at most 2.5 s at the median, and a cold one at most 6 s.

- **Why:** each `wcat search all` started Node, parsed a 20 MB tokenizer file and opened a 197 MB model, 3.6 to 12 s
  a call on a loaded machine, while the query embedding itself took 20 to 50 ms. Agents that search more (WC-SRCH-11)
  pay this on every call.
- **Enforced by:** review only, check planned: the replay of WC-SRCH-20 records each call's time, cold and warm.
- **Example:** a second `wcat search all` within ten minutes uses the running worker and answers in under 2.5 s.
- **Exceptions:** a machine with no per-user runtime folder runs the model in the process, as before.
- **Applies to:** cli-core, wcat, and every CLI with meaning search. **Since:** cli-base 3.2.10. **Rulings:** none.

## Regressions

### WC-SRCH-20 · Each release of the search code replays a saved query set without a model, against written thresholds

The set is the search calls agents made, with their arguments, and for each the reference of the record that
answers it. It runs against a synthetic fixture store whose vectors are computed once and kept with it, so no model
or network is needed. For each first page it counts: the answer on page 1, person lines, the most lines one kind
takes, lines without a date or a person, bytes, and call time; for the store, kinds without a vector after one sync.
The thresholds are written in the set's README before a run; a change to one is its own pull request with the reason.

- **Why:** the weak person card of WC-SRCH-5 passed every unit test and was found only by replaying saved calls,
  after it had cost answers in a benchmark. A replay takes seconds and catches a step back before it ships.
- **Enforced by:** review only, check planned: a cli-testing job that cli-core and wcat run before each release.
- **Example:** cli-testing
  [`performance/search/ranking-faults`](https://github.com/WireCatLabs/cli-testing/tree/main/performance/search/ranking-faults)
  is the starting point: it replays every agent query of a benchmark round, but on a large benchmark store with the
  embedding model loaded. The release job keeps the queries and a small store with its vectors in the repository.
- **Exceptions:** none.
- **Applies to:** cli-core and wcat; a CLI with its own ranking, or one that merges a service's own search hits into
  `search all`, adds its own set. **Since:** cli-base 3.2.10.
  **Rulings:** none.

### WC-SRCH-21 · The query set is synthetic, public and grows with each miss

Every query in the set comes from synthetic data written from scratch. Questions kept sealed for a benchmark round
stay out of it until the round is published. When an analysis of agent misses finds a new kind of miss, its queries
join the set with the threshold that would have caught it.

- **Why:** a set that only grows with real misses tests what agents do, not what a developer expects; owner data or
  a sealed round in it would leak or spoil a test.
- **Enforced by:** review only.
- **Example:** after the crowding miss of WC-SRCH-4, its replayed queries join the set with "at most 3 lines of one
  kind".
- **Exceptions:** none.
- **Applies to:** cli-core, wcat, cli-testing. **Since:** cli-base 3.2.10. **Rulings:** none.

## Sources

- A benchmark of agents answering from a synthetic personal archive, December 2026: the failure analysis of wcat
  3.10.31, the import audit, the skill review, the speed study and the no-model replay of saved search calls.
- [cli-testing `performance/search`](https://github.com/WireCatLabs/cli-testing/tree/main/performance/search): earlier
  replays of agent queries.
- Pull requests: wirecat#1053, #1055, #1057, #1058, #1066, #1067; cli-core#3756, #3758, #3762, #3766, #3769, #3770;
  zoom-cli#445.
