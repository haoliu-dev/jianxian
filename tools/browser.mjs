/** 脚本公用：起 vite（随机空闲端口）+ 本机 Chrome，返回已进入游戏的 page。务必经 tools/lock.sh 运行。 */
import { createServer, preview } from 'vite';
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export async function openGame({ size = '1600x900', quality = 'high', seed = 7, query = '', fresh = true, dpr = 1 } = {}) {
  const [width, height] = size.split('x').map(Number), port = 5300 + Math.floor(Math.random() * 400), dist = process.env.DIST; /* DIST=目录: 跑打好的正式构建，否则起开发服务 */ const server = dist ? await preview({ logLevel: 'error', build: { outDir: resolve(dist) }, preview: { port } }) : await createServer({ logLevel: 'error', server: { port, hmr: false } }); if (!dist) await server.listen(); else query = 'debug' + (query ? '&' + query : ''); const url = server.resolvedUrls.local[0];
  let browser; const close = async () => { await browser?.close().catch(() => {}); await server.close().catch(() => {}); };
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr }); const errors = []; page.on('console', (m) => { const t = m.type(), s = m.text(); if (t === 'error' || (t === 'warning' && !/GPU stall|ReadPixels/.test(s))) errors.push(`[${t}] ${s.slice(0, 1800)}`); }); page.on('pageerror', (e) => errors.push('[pageerror] ' + (e.stack ?? e.message)));
    await page.goto(`${url}?seed=${seed}&quality=${quality}${fresh ? '&fresh' : ''}${query ? '&' + query : ''}`);
    const t0 = Date.now(); while (!(await page.evaluate(() => window.__ready === true))) { if (Date.now() - t0 > 90000 || errors.some((e) => e.startsWith('[pageerror]'))) throw new Error('游戏未能启动:\n' + errors.join('\n')); await page.waitForTimeout(200); }
    const loadMs = Date.now() - t0; const sleep = (s) => page.waitForTimeout(s * 1000); const ev = (js, arg) => (typeof js === 'string' ? page.evaluate(`(async()=>{const G=window.__game;${js}})()`) : page.evaluate(js, arg));
    const shot = async (file, opt = {}) => { const p = resolve(file); mkdirSync(dirname(p), { recursive: true }); await page.screenshot({ path: p, type: 'jpeg', quality: 86, ...opt }); return p; };
    const perf = async (sec) => { await ev('G.resetPerf()'); await sleep(sec); return ev('return G.stats()'); };
    return { page, server, errors, loadMs, close, sleep, ev, shot, perf, url };
  } catch (e) { await close(); throw e; }
}
