import type { VocabularyFlag } from "./vocabulary.js"

/** A code host's repositories, such as gthb's. */
export const CODE_FLAGS: VocabularyFlag[] = [
  {
    name: "--clone",
    value: "<dir>",
    role: "value",
    type: "path",
    meaning: "the folder of the user's own local clone of a code repository, read with git, never written or fetched",
  },
]
