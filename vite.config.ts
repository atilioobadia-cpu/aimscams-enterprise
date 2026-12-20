import path from "node:path"
import { fileURLToPath } from "node:url"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import tailwindcss from "tailwindcss"
import autoprefixer from "autoprefixer"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  css: {
    postcss: {
      plugins: [tailwindcss(), autoprefixer()],
    },
  },
  server: {
    watch: {
      ignored: [
        "**/backend/bin/**",
        "**/backend/obj/**",
        "**/backend.tests/bin/**",
        "**/backend.tests/obj/**",
        "**/*.integration/**",
        "**/test-results/**",
      ],
    },
    // Ephemeral Cloudflare quick tunnels use *.trycloudflare.com hostnames.
    allowedHosts: [".trycloudflare.com"],
    proxy: {
      "/api": "http://127.0.0.1:5042",
    },
  },
  preview: {
    allowedHosts: [".trycloudflare.com"],
    proxy: {
      "/api": "http://127.0.0.1:5042",
    },
  },
})

