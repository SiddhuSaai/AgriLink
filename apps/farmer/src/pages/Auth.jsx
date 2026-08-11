import { PhoneAuth } from "@shared/pages/PhoneAuth.jsx"
import { useT } from "@shared/i18n/index.js"

// alt stays "AgriLink" — it's the brand name, the one string that reads the
// same in every language.
const LOGO = <img src="/logo/agri_logo.png" alt="AgriLink" className="h-9 w-auto rounded-md" />

export function Auth() {
  const { t } = useT()

  return (
    <PhoneAuth
      role="farmer"
      appLabel={t("farmer.badge")}
      tagline={t("farmer.auth.tagline")}
      logo={LOGO}
    />
  )
}
