### Added

- **`owner` and `companies` are resource words, `--own` and `--not-own` are flags.** `owner` is the person the store
  belongs to, apart from the view `me` (the account a profile's token belongs to). `companies` are his own companies
  under it, as in `wcat owner companies list`. `--own` and `--not-own` let the owner say whether an organization is
  one of his own, as in `wcat organizations update organization:12 --own`; a CRM's word never undoes it.
