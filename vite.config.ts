import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      ignored: [
        '**/backend/bin/**',
        '**/backend/obj/**',
        '**/backend.tests/bin/**',
        '**/backend.tests/obj/**',
        '**/*.integration/**',
        '**/test-results/**',
      ],
    },
    // Ephemeral Cloudflare quick tunnels use *.trycloudflare.com hostnames.
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': 'http://localhost:5042',
    },
  },
  preview: {
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': 'http://localhost:5042',
    },
  },
});
