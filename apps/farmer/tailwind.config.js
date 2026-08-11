/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  // Must reach into packages/shared/src too — shared components' Tailwind
  // classes would otherwise get purged from the production build (dev mode's
  // on-demand JIT scan hides this; `vite build`'s full content scan won't).
  content: ["./index.html", "./src/**/*.{js,jsx}", "../../packages/shared/src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Geist Sans", "system-ui", "sans-serif"],
        mono: ["Geist Mono", "ui-monospace", "monospace"],
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
      },
      keyframes: {
        "pulse-dot": {
          "0%, 100%": { opacity: 1 },
          "50%": { opacity: 0.3 },
        },
      },
      animation: {
        "pulse-dot": "pulse-dot 1.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
}
