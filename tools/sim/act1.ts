import fs from 'node:fs';
import { EventBus } from '../../src/core/events';
import type { ClassId } from '../../src/data/types';
import type { SaveData } from '../../src/sim/save';
import { deserialize, serialize } from '../../src/sim/save';
import { StoryBot } from '../../src/sim/bot';
import { refreshHero } from '../../src/sim/hero';
import { Sim } from '../../src/sim/sim';
import { fight, type Mode } from './duelist';

/**
 * 第一幕体检：从新档照主线走到葛玄同，存下裘三、葛玄同门口的主角（真实等级与装备），再让同一个主角用不同打法各打一遍。
 * 用法：node tools/sim/run.mjs act1 walk <场数> <文件> [职业|all] [走到谁门口]    走主线，沿途每个头目门口都存下主角（不给就打完葛玄同为止）
 *       node tools/sim/run.mjs act1 open <场数> [职业]           只看开局 10 分钟，三种打法
 *       node tools/sim/run.mjs act1 boss <文件> [场数] [只打谁]    同一批主角 × 三种打法
 */
const CLS: ClassId[] = ['sword', 'talisman', 'monk'], CN = { five: '五键', walk: '只普攻·走位', stand: '只普攻·站桩' } as const, MODES: Mode[] = ['five', 'walk', 'stand'];
/** 头目门口：任务走到这一步就存下主角 */
const DOORS: [string, string, number][] = [['mb_papermaker', 'm1_2', 2], ['boss_corpse_immortal', 'm1_3', 5], ['mb_bamboo', 'm2_1', 4], ['mb_liu', 'm2_2', 3], ['boss_nine_infant', 'm2_3', 3], ['boss_wuxiang', 'm3_3', 4]];
export interface Row { cls: ClassId; seed: number; lv: Record<string, number>; hero: Record<string, SaveData>; min: Record<string, number>; k2: number; k10: number; d10: number; d: number; ttk: Record<string, number>; end: number }
function story(cls: ClassId, seed: number, mode: Mode, max: number, till = 'boss_corpse_immortal'): Row {
  const s = new Sim(new EventBus(), `a1-${seed}`), bot = new StoryBot(), r: Row = { cls, seed, lv: {}, hero: {}, min: {}, k2: 0, k10: 0, d10: 0, d: 0, ttk: {}, end: 0 }; bot.useSkills = bot.dodge = mode === 'five'; bot.walk = mode === 'walk'; s.newHero(cls); let exit: [string, string | undefined] | null = null, done = false; const hit = new Map<number, number>();
  const snap = (k: string): void => { if (r.hero[k]) return; r.hero[k] = serialize(s); r.lv[k] = s.hero.level; r.min[k] = s.time / 60; };
  s.bus.on('actor:death', (e) => { if (e.kind !== 'monster') return; if (s.time < 120) r.k2++; if (s.time < 600) r.k10++; const h = hit.get(e.actor); if (h !== undefined) r.ttk[({ bandit_blade: 'mb_bandit', paper_doll: 'mb_papermaker', terracotta_guard: 'mb_terracotta' } as Record<string, string>)[e.def] ?? e.def] = s.time - h; if (e.def === till) done = true; });
  s.bus.on('player:death', () => { r.d++; if (s.time < 600) r.d10++; }); s.bus.on('hit', (e) => { if (e.byPlayer && !hit.has(e.target)) { const t = s.byId.get(e.target); if (t && (t.tier === 'miniboss' || t.boss)) hit.set(e.target, s.time); } });
  s.bus.on('area:enter', (e) => { r.lv['进' + e.area] ??= s.hero.level; });
  s.onExit = (a, p) => { exit = [a, p]; }; s.enterArea('qingming_road');
  for (let i = 0; i < max * 60 && !done; i++) { s.step(bot.next(s)); if (exit) { const [a, p] = exit as [string, string | undefined]; exit = null; s.enterArea(a, undefined, p); } if (i % 30 === 0) { const q = s.hero.quests; for (const [id, k, st] of DOORS) if (q[k] && !q[k]!.done && q[k]!.step === st) { snap(id); if (id === till && till !== 'boss_corpse_immortal') done = true; } } } r.end = s.time / 60; r.lv.end = s.hero.level; return r;
}
const med = (l: number[]): number => { const a = [...l].sort((x, y) => x - y); return a.length ? a[a.length >> 1]! : NaN; }, span = (l: number[], d = 0): string => (l.length ? `${med(l).toFixed(d)}（${Math.min(...l).toFixed(d)}–${Math.max(...l).toFixed(d)}）` : '无');
export const load = (r: Row, id: string, k: number): Sim => { const s = new Sim(new EventBus(), `f-${r.seed}-${k}`); s.debug.noSpawn = true; s.newHero(r.cls); deserialize(s, JSON.parse(JSON.stringify(r.hero[id])) as SaveData); s.enterArea('zhenhun_tomb', 3); refreshHero(s); return s; };
export default function main(a: string[]): void {
  if (a[0] === 'walk') { const n = Number(a[1] ?? 10), out = a[2]!, l: Row[] = [];
    for (const cls of CLS) { if (a[3] && a[3] !== 'all' && a[3] !== cls) continue; const g: Row[] = []; for (let k = 1; k <= n; k++) { g.push(story(cls, k, 'five', 9000, a[4])); fs.writeFileSync(out, JSON.stringify([...l, ...g])); } l.push(...g); const lv = (k: string): string => span(g.map((r) => r.lv[k]!).filter(Boolean));
      console.log(`${cls} 走完 ${g.filter((r) => r.hero.boss_corpse_immortal).length}/${n} 用时 ${span(g.map((r) => r.end))} 分 死 ${g.map((r) => r.d).join('/')} | 等级 进村 ${lv('进huangci_village')} 裘三 ${lv('mb_papermaker')} 进墓 ${lv('进zhenhun_tomb')} 葛 ${lv('boss_corpse_immortal')} | 实地用时 过山响 ${span(g.map((r) => r.ttk.mb_bandit!).filter(Boolean))} 裘三 ${span(g.map((r) => r.ttk.mb_papermaker!).filter(Boolean))} 将军 ${span(g.map((r) => r.ttk.mb_terracotta!).filter(Boolean))} 葛 ${span(g.map((r) => r.ttk.boss_corpse_immortal!).filter(Boolean))}`);
      console.log(`   开局 前2分 ${span(g.map((r) => r.k2 / 2))} 杀/分，前10分 ${span(g.map((r) => r.k10 / 10))} 杀/分，死亡 ${g.map((r) => r.d10).join('/')}`); } return; }
  if (a[0] === 'open') { const n = Number(a[1] ?? 5); for (const cls of CLS) for (const m of MODES) { if (a[2] && a[2] !== cls) continue; const g = Array.from({ length: n }, (_, k) => story(cls, k + 1, m, 600)); console.log(`开局 ${cls} ${CN[m]}: 前2分 ${span(g.map((r) => r.k2 / 2))} 杀/分，前10分 ${span(g.map((r) => r.k10 / 10))} 杀/分，死亡 ${g.map((r) => r.d10).join('/')}，10 分钟时 ${span(g.map((r) => r.lv.end!))} 级`); } return; }
  const rows = (JSON.parse(fs.readFileSync(a[1]!, 'utf8')) as Row[]).filter((r) => r.hero.mb_papermaker), n = Number(a[2] ?? 10);
  for (const id of DOORS.map((d) => d[0])) { if (a[3] ? a[3] !== id : !/papermaker|corpse/.test(id)) continue; for (const cls of CLS) { const g = rows.filter((r) => r.cls === cls && r.hero[id]); if (!g.length) continue; for (const m of MODES) {
    const l = Array.from({ length: n }, (_, k) => fight(load(g[k % g.length]!, id, k), id, id.startsWith('mb') ? 'miniboss' : 'boss', { mode: m, quiet: k > 0 || m !== 'five' })), w = l.filter((f) => f.won), src = new Map<string, number>(); for (const f of l) for (const [k, v] of f.src) src.set(k, (src.get(k) ?? 0) + v[0]);
    console.log(`${id} ${cls} ${CN[m]}: 胜 ${w.length}/${n} 胜局用时 ${span(w.map((f) => f.t))}s 败局撑到 ${span(l.filter((f) => !f.won).map((f) => f.t))}s 药 ${(l.reduce((x, f) => x + f.potions, 0) / n).toFixed(1)} 承伤 ${span(l.map((f) => f.taken * 100))}% 最重一击 ${span(l.map((f) => f.big * 100))}% ｜ ${[...src].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => `${k} ${((v / n) * 100).toFixed(0)}%`).join(' ')}`);
  } } }
}
