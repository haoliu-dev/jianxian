import { DB, need } from '../../src/data/registry';
import type { ClassId, SlotId } from '../../src/data/types';
import { makeCtx } from '../../src/sim/actions';
import { strike } from '../../src/sim/combat';
import { cdOf, refreshHero, SLOT } from '../../src/sim/hero';
import { compareItem } from '../../src/sim/itemeval';
import { rollItem } from '../../src/sim/itemgen';
import { emptyIntent } from '../../src/sim/player';
import type { Sim } from '../../src/sim/sim';
import { lab } from './loot_report';
import { kit } from './stage';

/** 满装木桩：60 级、一身同套加几件仙器、不强化。6 个聚拢的不死靶子 + 1 单体两组，每组 40 秒，能量满放绝技→战技→普攻，闪避两次都满时用一次；每 0.5 秒吃一次小伤害。气势照常涨。用法: builds [种子数=3] */
export interface Build { name: string; cls: ClassId; range: number; legs: string[]; set?: string }
export const BUILDS: Build[] = [
  { name: '剑修', cls: 'sword', range: 2, set: 'set_duanyue', legs: ['leg_dingfeng', 'leg_shijin'] },
  { name: '符修', cls: 'talisman', range: 4, set: 'set_leibu', legs: ['leg_shijin'] },
  { name: '体修', cls: 'monk', range: 2, set: 'set_xiangmo', legs: ['leg_dingfeng', 'leg_shijin'] },
];
const SLOTS: SlotId[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
const slotOf = (base: string): string => need(DB.itemBases, base).slot;
/** 只有装备：境界 0、没道行、没部位强化。拿它测秘境，缺成长，绝对层数偏低，只宜同组相比 */
export function dress(b: Build, seed: number): Sim {
  const s = lab(60, b.cls, seed), h = s.hero; h.level = 60; h.equip = { weapon: rollItem(s, 60, { quality: 'rare', slot: 'weapon' }) }; kit(s);
  const want: Partial<Record<SlotId, { legendary?: string; setPiece?: string }>> = {}; if (b.set) for (const p of DB.sets.get(b.set)!.pieces) want[slotOf(p.base) as SlotId] = { setPiece: p.id };
  for (const id of b.legs) { const t = slotOf(need(DB.legendaries, id).base); const sl = (t === 'ring' ? (want.ring1 ? 'ring2' : 'ring1') : t) as SlotId; if (!want[sl]) want[sl] = { legendary: id }; }
  for (const sl of SLOTS) { let best = null, bv = -9; for (let i = 0; i < 4; i++) { const w = want[sl]; const it = w ? rollItem(s, 60, { ...w, quality: w.legendary ? 'legendary' : 'set', ancientChance: 0 }) : rollItem(s, 60, { quality: 'rare', slot: sl.replace(/\d/, '') as 'ring' }); const c = compareItem(s, it, sl)!, v = c.damage + c.toughness * 0.3; if (v > bv) { bv = v; best = it; } } h.equip[sl] = best!; refreshHero(s); }
  return s;
  return s;
}
function bench(b: Build, n: number, seed: number): { dps: number; every: number; top: [string, number][] } {
  const s = dress(b, seed), p = s.player; s.debug.freezeAI = true; s.debug.noSpawn = true; const g = s.map.grid; Object.assign(g, { dist: () => 50, clear: () => true, resolve: () => undefined }); const ms = Array.from({ length: n }, (_, i) => { const m = s.spawnMonster('walking_corpse', p.x + (n > 1 ? Math.cos(i * 1.05) * 1.3 : 0), p.z + b.range + (n > 1 ? Math.sin(i * 1.05) * 1.3 : 0), { level: 60 }); m.stats.setBase('maxLife', 1e13); m.life = m.maxLife; m.mass = 1e6; m.stats.setBase('moveSpeed', 0); return m; });
  const by = new Map<string, number>(); let sum = 0; s.bus.on('hit', (e) => { if (e.byPlayer) { sum += e.amount; by.set(e.skill, (by.get(e.skill) ?? 0) + e.amount); } }); let ults = 0; s.bus.on('player:momentum', (e) => { if (e.delta < 0) ults++; }); const x0 = p.x, z0 = p.z, home = ms.map((m) => [m.x, m.z] as const); const T = 40 * 60;
  for (let i = 0; i < T; i++) { const it = emptyIntent(); it.aimX = ms[0]!.x; it.aimZ = ms[0]!.z; if (!p.action && !p.dash) { p.teleport(x0, z0); ms.forEach((m, j) => { m.x = home[j]![0]; m.z = home[j]![1]; }); const can = (q: number): boolean => { const l = s.hero.slots[q]; return !!l && cdOf(s, l.skill).charges > 0 && (q !== SLOT.ultimate || s.hero.momentum >= 100); }, mv = s.hero.slots[SLOT.mobility]; const k = [SLOT.ultimate, SLOT.core].find(can) ?? 0; if (!k && mv && cdOf(s, mv.skill).charges >= 2) it.dodge = true; it.pressed[k] = it.held[k] = true; }
    if (i % 30 === 0) { p.life = p.maxLife; p.invuln = 0; const m = ms[i % n]!; m.stats.setBase('weaponDamage', 60); strike(s, makeCtx(m, 'mob', [], 0, p.x, p.z, p), p, { coef: 1, element: 'physical', stagger: 0 }, { melee: true }); } s.step(it); }
  return { dps: sum / 40, every: 40 / Math.max(1, ults), top: [...by].sort((a, c) => c[1] - a[1]).slice(0, 5).map(([k, v]) => [k, v / sum]) };
}
export default function main(args: string[]): void {
  const n = Number(args[0] ?? 3), rows = BUILDS.map((b) => { const run = (k: number) => { const l = Array.from({ length: n }, (_, i) => bench(b, k, i * 11 + 3)); return { dps: l.reduce((x, y) => x + y.dps, 0) / n, every: l.reduce((x, y) => x + y.every, 0) / n, top: l[0]!.top }; }; return { b, one: run(1), six: run(6) }; });
  const base = rows.reduce((x, r) => x + r.six.dps, 0) / rows.length; console.log('| 门派 | 群体(6靶) | 相对均值 | 单体 | 绝技间隔 | 群体伤害构成 |\n|---|---|---|---|---|---|'); for (const { b, one, six } of rows) console.log(`| ${b.name} | ${(six.dps / 1e6).toFixed(2)}M/秒 | ${(six.dps / base).toFixed(2)} | ${(one.dps / 1e6).toFixed(2)}M/秒 | ${six.every.toFixed(1)} 秒 | ${six.top.map(([k, v]) => `${k} ${(v * 100).toFixed(0)}%`).join('、')} |`);
}
