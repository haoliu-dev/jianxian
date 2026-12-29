/**
 * 截图/取样工具。用法（自动排队互斥）：
 *   npm run shot -- --name corpse --eval "G.along(.2);G.spawn('walking_corpse',8)" --wait 1.5
 * 参数: --name 文件名  --out 目录(默认 .tmp/shots)  --eval 进游戏后执行的 JS(G=window.__game，可 await)  --wait 截图前等待秒
 *       --size 1600x900  --quality high|medium|low  --seed 7  --frames n --every 秒 (连拍)  --clip x,y,w,h  --perf 秒(输出帧率/drawcall)  --bot 秒(先自动打怪)  --script 脚本.mjs(export default async(g)=>{}，g 见 tools/browser.mjs)
 */
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { openGame } from './browser.mjs';
const a = {}; const v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : '1';
const out = a.out ?? '.tmp/shots', name = a.name ?? 'shot'; let g, code = 0;
try {
  g = await openGame({ size: a.size, quality: a.quality, seed: a.seed ? Number(a.seed) : 7, query: a.query });
  if (a.script) await (await import(pathToFileURL(resolve(a.script)).href)).default(g, a); else {
    if (a.bot) { await g.ev('G.bot(true)'); await g.sleep(Number(a.bot)); } if (a.eval) { const r = await g.ev(a.eval); if (r !== undefined) console.log(JSON.stringify(r)); } await g.sleep(Number(a.wait ?? 1)); const n = Number(a.frames ?? 1), clip = a.clip?.split(',').map(Number); const o = clip ? { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } } : {};
    for (let i = 0; i < n; i++) { console.log(await g.shot(`${out}/${name}${n > 1 ? '_' + i : ''}.jpg`, o)); if (i < n - 1) await g.sleep(Number(a.every ?? 0.1)); } console.log(JSON.stringify(a.perf ? await g.perf(Number(a.perf)) : await g.ev('return G.stats()')));
  }
} catch (e) { console.error(e.message ?? e); code = 1; } finally { if (g?.errors.length) { console.error([...new Set(g.errors)].slice(0, 12).join('\n')); code = 1; } await g?.close(); process.exit(code); }
