import { defineConfig } from 'vitest/config';
// @ts-expect-error 纯 JS 工具
import { fontsPlugin } from './tools/fonts.mjs';

export default defineConfig({
  base: './',
  plugins: [fontsPlugin()],
  server: { port: 5199, strictPort: false, watch: { ignored: ['**/.tmp/**', '**/tools/**', '**/docs/**'] } },
  build: { target: 'es2023', chunkSizeWarningLimit: 1800, sourcemap: false },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 600000 },
});
