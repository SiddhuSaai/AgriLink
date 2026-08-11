import { Badge } from "../ui/Primitives.jsx"
import { useEnumLabel } from "@shared/i18n/index.js"

// Tone only. The visible label used to live here as an English string next to
// each tone, which made this file a second source of truth for a closed
// vocabulary the server already owns — and an untranslatable one. The label now
// comes from enumLabel("orderStatus", …), so every surface that shows an order
// status reads it in the user's language from one place (enum.orderStatus.* in
// the locale files). The keys stay the raw schema values because that's what
// `order.status` actually holds.
const STATUS_TONE = {
  pending: "warning",
  accepted: "neutral",
  packed: "neutral",
  out_for_delivery: "neutral",
  delivered: "success",
  rejected: "danger",
}

export function OrderStatusBadge({ status }) {
  const enumLabel = useEnumLabel()
  return <Badge tone={STATUS_TONE[status] || "neutral"}>{enumLabel("orderStatus", status)}</Badge>
}

export { STATUS_TONE as ORDER_STATUS_TONE }
