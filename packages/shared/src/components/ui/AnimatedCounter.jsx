import { useEffect, useRef, useState } from "react"
import { useInView, animate } from "framer-motion"
import { useT } from "@shared/i18n/index.js"
import { formatNumber } from "@shared/lib/format.js"

export function AnimatedCounter({ value, duration = 1, suffix = "", prefix = "" }) {
  const { lang } = useT()
  const ref = useRef(null)
  const [display, setDisplay] = useState(0)
  const inView = useInView(ref, { once: true, margin: "-10% 0px" })

  useEffect(() => {
    if (!inView) return
    const controls = animate(0, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    })
    return () => controls.stop()
  }, [inView, value, duration])

  return (
    <span ref={ref}>
      {prefix}
      {/* The app's active locale, not the browser's — toLocaleString() with no
          argument grouped a dashboard figure as 1,234,567 on an en-US browser
          even while the rest of the page was in Tamil, where it reads as
          12,34,567. */}
      {formatNumber(display, lang)}
      {suffix}
    </span>
  )
}
