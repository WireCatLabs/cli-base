### Fixed

- **A CLI starts about 15 ms sooner.** `defineQuery` reads every date in a list's query examples when a CLI starts,
  and each date built a new `Intl.DateTimeFormat`, about 0.4 ms apiece. The query dates now keep one formatter per
  time zone, so a date filter in a query is faster too. Measured in gthb, where the examples took 26 ms of a 714 ms
  `--help` ([cli-core#3734](https://github.com/WireCatLabs/cli-core/issues/3734)).
