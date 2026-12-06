### Fixed

- **A CLI spends less time starting.** `defineQuery` reads every date in a list's query examples when a CLI starts,
  and each date built a new `Intl.DateTimeFormat`, about 0.4 ms apiece. The query dates now keep one formatter per
  time zone, so a date filter in a query is faster too. In gthb the examples took 26 ms of a 714 ms `--help`, 19 ms
  of it building formatters; reusing them saves most of that
  ([cli-core#3734](https://github.com/WireCatLabs/cli-core/issues/3734)).
