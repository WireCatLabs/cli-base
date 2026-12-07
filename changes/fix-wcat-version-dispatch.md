### Fixed

- **`wcat --version` prints the version of `wcat-wirecat` (@wirecat/wirecat), the program that answers wcat's own
  commands.** It printed the cli-base version of whichever tool the `wcat` launcher started, such as an older
  `wcat-gthb`, so `wcat 3.2.9` showed while @wirecat/wirecat 3.10.44 ran every command. cli-base's version and the
  tool that runs it follow in brackets. Without `wcat-wirecat` installed the line is unchanged.
