import { defineConfig } from 'vite';

export default defineConfig({
  // Relative, so the built files work from any folder of any host, not only from its root.
  base: './',
  server: { port: 5192, strictPort: true, host: 'localhost' },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  worker: { format: 'es' },
});
