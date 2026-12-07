import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      ignored: ['**/backend/bin/**', '**/backend/obj/**'],
    },
    // Ephemeral Cloudflare quick tunnels use *.trycloudflare.com hostnames.
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': 'http://127.0.0.1:5042',
    },
  },
  preview: {
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': 'http://127.0.0.1:5042',
    },
  },
});
