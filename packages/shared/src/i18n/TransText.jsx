import { Fragment } from "react"
import { useI18n } from "./I18nContext.jsx"

// Interpolates React NODES into a translated string, not just text.
//
// The problem it solves: a sentence like "Enter the code sent to +91 98765
// 43210" needs the phone number in its own styled <span>. The obvious
// workarounds are both wrong:
//
//   - Splitting it into a prefix key and a suffix key and gluing them around
//     the node. English happens to put the number last; Hindi and Tamil put it
//     first ("+91 … पर भेजा गया कोड दर्ज करें"), so the translator is forced to
//     leave one key empty and cram the whole sentence into the other, and any
//     third element makes it unsolvable.
//   - Passing the formatted string straight through t() as a plain variable,
//     which works but loses the styling entirely.
//
// With this, there is ONE key holding ONE whole sentence and the translator
// puts {phone} wherever their language needs it:
//
//   "auth.otp.sentTo": "Enter the verification code sent to {phone}."
//
//   <TransText
//     k="auth.otp.sentTo"
//     values={{ phone: <span className="font-medium">{formatPhone(digits)}</span> }}
//   />
//
// String and number values are handed to t() and interpolated normally (so
// `count` still drives plural selection); only the React-node values are
// spliced in here.
export function TransText({ k, values = {} }) {
  const { t } = useI18n()

  const scalars = {}
  for (const [name, value] of Object.entries(values)) {
    if (typeof value === "string" || typeof value === "number") scalars[name] = value
  }

  // t() replaces the scalar placeholders and — by design in engine.js — leaves
  // any it doesn't recognise verbatim, which is exactly the set still needing
  // a node.
  const template = t(k, scalars)

  // Capturing split, so the delimiters survive in the output array.
  const parts = template.split(/(\{\w+\})/g)

  return (
    <>
      {parts.map((part, index) => {
        const match = /^\{(\w+)\}$/.exec(part)
        if (!match) return part
        const node = values[match[1]]
        // An unmatched placeholder renders as-is rather than vanishing — a
        // visible "{phone}" is a findable bug, a silent gap is not.
        if (node === undefined || node === null) return part
        return <Fragment key={index}>{node}</Fragment>
      })}
    </>
  )
}
