### Added

- **A Desktop sign-in method may ask for the resource owner and say it is a device-code sign-in.** `owner: "--owner"`
  names the flag that takes the user or organization a sign-in reads, as cli-core's token `owner`: Desktop asks for it
  and passes it, required on a token method and optional on a device one. `kind: "device"` says the tool shows a
  one-time code and the page to enter it on (cli-core's device flow), so Desktop can say so before the run; such a
  method reads no stdin. `cli-dev manifest` refuses either when the command does not take the flag. Desktop 0.12.13
  and older refuse a tool whose method has `owner` or `kind`: declare them only once a Desktop that reads them is out.
  WC-SECR-22 now names the device-code sign-in.
