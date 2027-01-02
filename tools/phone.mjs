/** 手机模拟：无头 Chrome 套手机视口、触屏与粗指针，经 CDP 发真的多点触摸。touch.mjs 与截图脚本共用。 */
import { createServer, preview } from 'vite';
import { chromium } from 'playwright-core';
import { resolve, dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
export async function openPhone({ size = '844x390', seed = 7, query = '', dpr = 2, inset = 0 } = {}) {
  const [width, height] = size.split('x').map(Number), dist = process.env.DIST, port = 5300 + Math.floor(Math.random() * 400), host = '127.0.0.1';
  const server = dist ? await preview({ logLevel: 'error', build: { outDir: resolve(dist) }, preview: { port, host } }) : await createServer({ logLevel: 'error', server: { port, host, hmr: false } }); if (!dist) await server.listen();
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }); const close = async () => { await browser.close().catch(() => {}); await server.close().catch(() => {}); };
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }), page = await ctx.newPage(), errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|ReadPixels/.test(m.text()))) errors.push(`[${m.type()}] ${m.text().slice(0, 900)}`); }); page.on('pageerror', (e) => errors.push('[pageerror] ' + (e.stack ?? e.message)));
  const cdp = await ctx.newCDPSession(page), url = server.resolvedUrls.local[0]; await page.goto(`${url}?debug&seed=${seed}${query ? '&' + query : ''}`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  if (inset) await page.evaluate((n) => { const s = document.documentElement.style; s.setProperty('--sl', n + 'px'); s.setProperty('--sr', n + 'px'); s.setProperty('--sb', '21px'); }, inset);
  const sleep = (s) => page.waitForTimeout(s * 1000), ev = (js) => page.evaluate(`(async()=>{const G=window.__game;${js}})()`);
  /* 每根手指一个号：down/move/up 随时叠着来 */
  const F = new Map(), send = (type, id, [x, y]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ id, x, y }] }); /* 每次只报有动静的那一根 */
  const down = async (id, x, y) => { F.set(id, [x, y]); await send('touchStart', id, [x, y]); }, move = async (id, x, y) => { F.set(id, [x, y]); await send('touchMove', id, [x, y]); }, up = async (id) => { const p = F.get(id); if (!p) return; F.delete(id); await send('touchEnd', id, p); };
  const mid = (sel) => page.evaluate((s) => { const l = [...document.querySelectorAll(s)], e = l.find((n) => { const r = n.getBoundingClientRect(); return r.width && getComputedStyle(n).visibility !== 'hidden'; }); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }, sel);
  const tap = async (sel, hold = 0.05) => { const c = typeof sel === 'string' ? await mid(sel) : sel; if (!c) return false; await down(9, c[0], c[1]); await sleep(hold); await up(9); return true; };
  const shot = async (f) => { mkdirSync(dirname(resolve(f)), { recursive: true }); await page.screenshot({ path: f, type: 'jpeg', quality: 84 }); return f; };
  return { page, ctx, cdp, browser, errors, close, sleep, ev, down, move, up, tap, mid, shot, fingers: F, width, height };
}
