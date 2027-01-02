import { CHARM, charmsOf } from '../../src/data/charms';
import { SLOT_CATS, type ClassId } from '../../src/data/types';
import { makeCtx } from '../../src/sim/actions';
import { strike } from '../../src/sim/combat';
import { cdOf, refreshHero, SLOT } from '../../src/sim/hero';
import { emptyIntent } from '../../src/sim/player';
import type { Sim } from '../../src/sim/sim';
import { grown } from './stage';

/** 木桩：6 个聚拢的不死靶子与 1 个头目级单体两组，每组 sec 秒，绝技→战技→普攻，闪避两次都满时用一次；每 0.5 秒吃一次小伤害。气势照常涨。
 *  用法: builds [种子数=3] [秒=40]　　三派对比
 *        builds charms [种子数=2] [秒=40] [职业] [等级=60]　　每张特效单戴比不戴多打几成、多活几成；四键其余用基础款 */
export interface Build { name: string; cls: ClassId; range: number }
export const BUILDS: Build[] = [{ name: '剑修', cls: 'sword', range: 2 }, { name: '符修', cls: 'talisman', range: 4 }, { name: '体修', cls: 'monk', range: 2 }];
export const dress = (b: Build, seed: number, lv = 60): Sim => grown(b.cls, lv, seed);
interface Out { dps: number; every: number; top: [string, number][] }
function bench(b: Build, s: Sim, n: number, sec: number): Out {
  const p = s.player, lv = s.hero.level; s.debug.freezeAI = true; s.debug.noSpawn = true; const g = s.map.grid; Object.assign(g, { dist: () => 50, clear: () => true, resolve: () => undefined }); const ms = Array.from({ length: n }, (_, i) => { const m = s.spawnMonster('walking_corpse', p.x + (n > 1 ? Math.cos(i * 1.05) * 1.3 : 0), p.z + b.range + (n > 1 ? Math.sin(i * 1.05) * 1.3 : 0), { level: lv, ...(n > 1 ? {} : { tier: 'miniboss' as const }) }); m.stats.setBase('maxLife', 1e13); m.life = m.maxLife; m.mass = 1e6; m.stats.setBase('moveSpeed', 0); return m; });
  const by = new Map<string, number>(); let sum = 0, ults = 0; s.bus.on('hit', (e) => { if (e.byPlayer) { sum += e.amount; by.set(e.skill, (by.get(e.skill) ?? 0) + e.amount); } }); s.bus.on('player:momentum', (e) => { if (e.delta < 0) ults++; }); const x0 = p.x, z0 = p.z, home = ms.map((m) => [m.x, m.z] as const);
  for (let i = 0; i < sec * 60; i++) { const it = emptyIntent(); it.aimX = ms[0]!.x; it.aimZ = ms[0]!.z; if (!p.action && !p.dash) { p.teleport(x0, z0); ms.forEach((m, j) => { m.x = home[j]![0]; m.z = home[j]![1]; }); const can = (q: number): boolean => { const l = s.hero.slots[q]; return !!l && cdOf(s, l.skill).charges > 0 && (q !== SLOT.ultimate || s.hero.momentum >= 100); }, mv = s.hero.slots[SLOT.mobility], k = [SLOT.ultimate, SLOT.core].find(can) ?? 0; if (!k && mv && cdOf(s, mv.skill).charges >= cdOf(s, mv.skill).max) it.pressed[SLOT.mobility] = true; else it.pressed[k] = it.held[k] = true; }
    if (i % 30 === 0) { p.life = p.maxLife; p.invuln = 0; const m = ms[i % n]!; m.stats.setBase('weaponDamage', 1); strike(s, makeCtx(m, 'mob', [], 0, p.x, p.z, p), p, { coef: 1, element: 'physical', stagger: 0 }, { melee: true }); } s.step(it); }
  return { dps: sum / sec, every: sec / Math.max(1, ults), top: [...by].sort((a, c) => c[1] - a[1]).slice(0, 5).map(([k, v]) => [k, v / sum]) };
}
const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
/** 量特效时把气势按住：平时一律一倍、不变身；化境则一直不收。不然变身早几秒晚几秒就盖过了特效 */
const steady = (s: Sim, form: boolean): void => { if (form) { s.might.enter(); Object.defineProperty(s.might, 'formT', { get: () => 5, set: () => {} }); } else Object.assign(s.might, { of: () => 1, add: () => {}, feat: () => {}, turn: () => {}, enter: () => {} }); };
export default function main(args: string[]): void {
  if (args[0] === 'charms') { const n = Number(args[1] ?? 2), sec = Number(args[2] ?? 40), lv = Number(args[4] ?? 60);
    for (const b of BUILDS) { if (args[3] && args[3] !== b.cls) continue; const base = charmsOf(b.cls).filter((c) => c.base).map((c) => c.id), run = (ids: readonly string[], k: number, rank: number, form = false): number => mean(Array.from({ length: n }, (_, i) => { const s = grown(b.cls, lv, i * 11 + 3, { charms: base, rank }); for (const c of SLOT_CATS) { const id = ids.find((x) => CHARM.get(x)!.key === c); (s.hero.worn[b.cls] ??= {})[c] = id ?? 'none'; } refreshHero(s); steady(s, form); return bench(b, s, k, sec).dps; }));
      console.log(`\n## ${b.name} ${lv} 级，都是三品（倍数 = 戴它 ÷ 这一键不戴；其余三键戴基础款）\n| 键 | 特效 | 平时 6 靶 | 平时单体 | 化境 6 靶 |\n|---|---|---|---|---|`); const top: string[] = [];
      for (const key of SLOT_CATS) { const rest = base.filter((id) => CHARM.get(id)!.key !== key), a = run(rest, 6, 3), o = run(rest, 1, 3), f = run(rest, 6, 3, true); let hi = 0; for (const c of charmsOf(b.cls, key)) { const ids = [...rest, c.id], x = run(ids, 6, 3) / a; if (x > hi) { hi = x; top[SLOT_CATS.indexOf(key)] = c.id; } console.log(`| ${key} | ${c.name}${c.base ? '*' : ''} | ${x.toFixed(2)} | ${(run(ids, 1, 3) / o).toFixed(2)} | ${(run(ids, 6, 3, true) / f).toFixed(2)} |`); } }
      const none = run([], 6, 3), nf = run([], 6, 3, true), all = (ids: string[]): string => `平时 ${(run(ids, 6, 3) / none).toFixed(2)} 化境 ${(run(ids, 6, 3, true) / nf).toFixed(2)}`; console.log(`四张合计（6 靶）：全基础款 ${all(base)}；每键挑最强的 ${top.map((id) => CHARM.get(id)!.name).join('、')} ${all(top)}`); }
    return; }
  const n = Number(args[0] ?? 3), sec = Number(args[1] ?? 40), rows = BUILDS.map((b) => { const run = (k: number) => { const l = Array.from({ length: n }, (_, i) => bench(b, dress(b, i * 11 + 3), k, sec)); return { dps: mean(l.map((x) => x.dps)), every: mean(l.map((x) => x.every)), top: l[0]!.top }; }; return { b, one: run(1), six: run(6) }; }), base = mean(rows.map((r) => r.six.dps));
  console.log('| 门派 | 群体(6靶) | 相对均值 | 单体 | 绝技间隔 | 群体伤害构成 |\n|---|---|---|---|---|---|'); for (const { b, one, six } of rows) console.log(`| ${b.name} | ${(six.dps / 1e6).toFixed(2)}M/秒 | ${(six.dps / base).toFixed(2)} | ${(one.dps / 1e6).toFixed(2)}M/秒 | ${six.every.toFixed(1)} 秒 | ${six.top.map(([k, v]) => `${k} ${(v * 100).toFixed(0)}%`).join('、')} |`);
}
