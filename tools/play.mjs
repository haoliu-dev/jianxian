// 一键开玩：构建最新版，在固定端口起本地服务并打开浏览器。端口固定，存档才一直在。
import { build, preview } from 'vite';
const PORT = 5188, URL = `http://localhost:${PORT}/`, open = !process.argv.includes('--no-open');
const busy = await fetch(URL, { signal: AbortSignal.timeout(1500) }).then((r) => r.text()).catch(() => '');
if (busy) { console.log(busy.includes('烬霄录') ? `游戏已经在运行，直接打开 ${URL}` : `端口 ${PORT} 被别的程序占用，关掉它再试。`); process.exit(busy.includes('烬霄录') ? 0 : 1); }
await build({ logLevel: 'warn' });
const s = await preview({ logLevel: 'warn', preview: { port: PORT, strictPort: true, open } });
console.log(`\n  烬霄录已启动：${URL}\n  关掉这个窗口或按 Ctrl+C 结束。\n`); void s;
