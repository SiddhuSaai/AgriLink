import { en } from "./en.js"

// Placeholder — falls through to English content until real Tamil strings
// land here. Same shape as en.js by construction (re-exports it directly),
// so t()'s own English-fallback ladder never has to engage for this
// language: every key already resolves, just not yet in Tamil.
export const ta = en
