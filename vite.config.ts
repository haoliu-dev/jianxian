import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  server: { port: 5199, strictPort: false, watch: { ignored: ['**/.tmp/**', '**/tools/**', '**/docs/**'] } },
  build: { target: 'es2023', chunkSizeWarningLimit: 1800, sourcemap: false },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 120000 },
});
