import { defineConfig } from 'vitest/config';
import { gzipSync } from 'node:zlib';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error 纯 JS 工具
import { fontsPlugin } from './tools/fonts.mjs';

/** 打包后把模型就地 gzip：多数静态站不替 .glb 压缩，手机流量省三成。文件名不变，src/render/assets.ts 认得出来。 */
let out = '';
const gzipModels = { name: 'jxl-gzip-models', apply: 'build' as const, configResolved(c: { root: string; build: { outDir: string } }) { out = join(c.root, c.build.outDir, 'assets/models'); if (c.build.outDir.startsWith('/')) out = join(c.build.outDir, 'assets/models'); }, closeBundle() { if (!existsSync(out)) return; for (const f of readdirSync(out, { recursive: true }) as string[]) { if (!f.endsWith('.glb')) continue; const p = join(out, f), b = readFileSync(p); if (b[0] !== 0x1f) writeFileSync(p, gzipSync(b, { level: 9 })); } } };

export default defineConfig({
  base: './',
  plugins: [fontsPlugin(), gzipModels],
  server: { port: 5199, strictPort: false, watch: { ignored: ['**/.tmp/**', '**/tools/**', '**/docs/**'] } },
  build: { target: 'es2023', chunkSizeWarningLimit: 1800, sourcemap: false },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 600000 },
});
