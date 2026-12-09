/**
 * What this build shows. The local platform (`make platform`) is `full`: notes, courses and the
 * tutor's record, served from the repository on disk. The hosted site is built with
 * `VITE_APP_SCOPE=leetcode` and shows problem solving only.
 */
export const APP_SCOPE: 'full' | 'leetcode' = import.meta.env.VITE_APP_SCOPE === 'leetcode' ? 'leetcode' : 'full'

/** Where the dev server mounts the tutor API. A built site has none. */
export const TUTOR_API = `${import.meta.env.BASE_URL}api/tutor`
