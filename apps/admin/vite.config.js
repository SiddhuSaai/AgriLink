import { fileURLToPath } from "url"
import { dirname, resolve } from "path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

const __dirname = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Points straight at shared *source* (not a built package) so Vite's
      // React plugin treats it like local code — full JSX transform and Fast
      // Refresh, no node_modules special-casing.
      "@shared": resolve(__dirname, "../../packages/shared/src"),
    },
  },
  server: {
    port: 5175,
    strictPort: true,
    // Bind all interfaces, not just localhost — lets another device on the
    // same LAN reach this via the host machine's network IP.
    host: true,
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
    },
  },
})
