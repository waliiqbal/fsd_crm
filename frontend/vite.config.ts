import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // The API is reached on the same address as the app, so the login cookie works everywhere.
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  build: { assetsInlineLimit: 0 },
});
