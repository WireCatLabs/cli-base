### Added

- **`owner` is a resource word and `--own <on|off>` a flag.** `owner` is the person the store belongs to, with the
  owner's own companies, apart from the view `me` (the account a profile's token belongs to). `--own` is the owner's
  word that an organization is one of the owner's own companies, or not, as in
  `wcat organizations update organization:12 --own on`; a CRM's word never undoes it.
