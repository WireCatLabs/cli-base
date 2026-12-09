### Added

- **A WireCat tool's sign-in method may name its read-only words.** `signIn.methods[].readOnly` holds the words
  Desktop adds when the person turns changes off (`["--access", "read"]`), and `readOnlyMinVersion` the first version
  of the tool that takes them. Desktop's catalog already states both for drive and gcal, and a manifest without them
  shows up as drift. The build refuses `readOnly` whose flag the sign-in command does not take, a slot in it, or
  `readOnlyMinVersion` alone, and both keys come only from `@wirecat` packages. Desktop 0.12.15 and older refuse a
  tool for a method key they do not read, so declare them once Desktop 0.12.16 is what people run.
