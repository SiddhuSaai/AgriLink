import { Badge } from "../ui/Primitives.jsx"

const STATUS_META = {
  pending: { label: "Pending", tone: "warning" },
  accepted: { label: "Accepted", tone: "neutral" },
  packed: { label: "Packed", tone: "neutral" },
  out_for_delivery: { label: "Out for delivery", tone: "neutral" },
  delivered: { label: "Delivered", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
}

export function OrderStatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: status, tone: "neutral" }
  return <Badge tone={meta.tone}>{meta.label}</Badge>
}

export { STATUS_META as ORDER_STATUS_META }
