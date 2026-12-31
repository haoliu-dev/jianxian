/** 打包前把关: 正式构建里有没有漏登记的行为/怪物大脑/地图/特效，再让三派各打一阵，有报错就失败退出。
 *  开发模式与单元测试查不出这类错(打包会改模块先后)，所以要对构建产物跑:
 *    npx vite build && DIST=dist tools/lock.sh node tools/registry.mjs     环境变量 SEC=20 每派打几秒，0 只核对登记 */
import { readdirSync } from 'node:fs';
import { createServer } from 'vite';
import { openGame } from './browser.mjs';
if (!process.env.DIST) { console.error('要先 vite build，再带 DIST=目录 跑'); process.exit(64); }
const sec = Number(process.env.SEC ?? 20), fails = []; let g, s;
try {
  // 应有的: 逐个源文件读它的导出
  s = await createServer({ logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } }); const want = {}, put = (k, o) => (want[k] ??= []).push(...Object.keys(o ?? {}));
  const all = async (dir, skip) => Promise.all(readdirSync('src/' + dir).filter((f) => f.endsWith('.ts') && f !== skip).map(async (f) => [f, await s.ssrLoadModule(`/src/${dir}/${f}`)]));
  await s.ssrLoadModule('/src/sim/sim.ts'); // 先按游戏的次序载一遍，解开循环引用
  for (const [, m] of await all('sim/behaviors', 'index.ts')) put('行为', m.behaviors); for (const [, m] of await all('sim/ai/brains')) put('大脑', m.brains);
  for (const [f] of await all('world/generators')) put('地图', { [f.replace(/\.ts$/, '')]: 1 }); for (const [, m] of await all('render/fx/recipes')) { put('特效', m.fx?.recipes); put('弹道', m.fx?.projectiles); put('地面', m.fx?.zones); put('附着', m.fx?.attach); }
  g = await openGame({ query: 'debug' }); const errs = () => g.errors.length;
  // 实有的: 问构建产物自己
  const got = await g.ev('return G.registry()');
  for (const [k, ids] of Object.entries(want)) { const miss = ids.filter((i) => !(got[k] ?? []).includes(i)); console.log(`${miss.length || !ids.length ? 'FAIL' : 'PASS'} ${k} 应有 ${ids.length} 实有 ${(got[k] ?? []).length}${miss.length ? ' 漏: ' + miss.join(' ') : ''}`); if (miss.length || !ids.length) fails.push(`${k}漏 ${miss.length}`); }
  if (sec) for (const [c, n] of [['sword', '剑修'], ['talisman', '符修'], ['monk', '体修']]) {
    const e0 = errs(); await g.ev(`await G.cls('${c}',45,'qingming_road',11); G.god(); window.__n={}; window.__off?.(); window.__off=G.game.bus.on('skill:cast',e=>{if(e.kind==='player')__n[e.skill]=1}); G.bot(true)`); const k0 = await g.ev('return G.stats().kills'); await g.sleep(sec);
    const r = await g.ev('return [G.stats().kills, Object.keys(__n).length]'), bad = errs() - e0; const ok = !bad && r[0] > k0; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}打 ${sec} 秒: 击杀 ${r[0] - k0}，用过 ${r[1]} 招，报错 ${bad}`); if (!ok) fails.push(n);
  }
  if (errs()) fails.push('控制台报错');
} catch (e) { fails.push('中断'); console.error(String(e.message ?? e).slice(0, 1500)); }
finally { if (g?.errors.length) console.error([...new Set(g.errors)].slice(0, 8).join('\n')); await g?.close(); await s?.close(); console.log(fails.length ? '不能打包: ' + fails.join('、') : '登记齐全，可以打包'); process.exit(fails.length ? 1 : 0); }
