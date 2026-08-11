import { PhoneAuth } from "@shared/pages/PhoneAuth.jsx"
import { useT } from "@shared/i18n/index.js"

// "AgriLink" is the brand mark, not copy — it stays English in every language.
const LOGO = <img src="/logo/agri_logo.png" alt="AgriLink" className="h-9 w-auto rounded-md" />

export function Auth() {
  const { t } = useT()
  return <PhoneAuth role="buyer" tagline={t("auth.buyer.tagline")} homePath="/" logo={LOGO} />
}
