import { useRef, useState } from "react"

export function SpotlightCard({ children, className = "" }) {
  const ref = useRef(null)
  const [coords, setCoords] = useState({ x: 0, y: 0 })
  const [hovered, setHovered] = useState(false)

  const handleMouseMove = (e) => {
    if (!ref.current) return
    const rect = ref.current.getBoundingClientRect()
    setCoords({ x: e.clientX - rect.left, y: e.clientY - rect.top })
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`card card-hover relative overflow-hidden ${className}`}
      style={{
        background: hovered
          ? `radial-gradient(500px circle at ${coords.x}px ${coords.y}px, var(--glow-brand), transparent 40%), var(--color-bg-card)`
          : undefined,
      }}
    >
      {children}
    </div>
  )
}
