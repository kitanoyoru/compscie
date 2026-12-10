/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `leetcode` builds the hosted site: problem solving only, with no notes, courses or tutor record. */
  readonly VITE_APP_SCOPE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
