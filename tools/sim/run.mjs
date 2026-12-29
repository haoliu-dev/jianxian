/** 用 vite 的 SSR 加载 TS 脚本（内容表靠 import.meta.glob 收集，node 直跑不了）。用法: node tools/sim/run.mjs loot_report [参数...] */
import { createServer } from 'vite';
const [name, ...args] = process.argv.slice(2); const s = await createServer({ configFile: false, root: process.cwd(), appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null, ws: false } });
try { await (await s.ssrLoadModule(`/tools/sim/${name}.ts`)).default(args); } finally { await s.close(); }
