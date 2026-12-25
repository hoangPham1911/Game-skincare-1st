import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1' },
  build: { target: 'chrome130', chunkSizeWarningLimit: 2000 },
});
