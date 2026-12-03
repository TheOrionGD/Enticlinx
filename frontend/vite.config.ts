import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

// All VITE_* variables in .env are automatically exposed to the frontend
// via import.meta.env — no manual `define` block required.
export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      port: 4567,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Proxy /api calls to the backend so cookies work on the same origin.
      // Without this, browsers block cross-origin cookies (port 4567 → 8888).
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8888',
          changeOrigin: true,
          secure: false,
          ws: true,
        },
        '/ws': {
          target: 'http://127.0.0.1:8888',
          changeOrigin: true,
          secure: false,
          ws: true,
        },
      },
    },
  };
});
