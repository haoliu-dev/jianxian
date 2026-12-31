import { ATTRS, type AttrId } from '../../src/data/attrs';
import { DB, need } from '../../src/data/registry';
import type { ClassId, SlotId } from '../../src/data/types';
import { makeCtx } from '../../src/sim/actions';
import { strike } from '../../src/sim/combat';
import { cdOf, costOf, refreshHero, setRune, setVariant, SLOT } from '../../src/sim/hero';
import { compareItem, evaluate, withEquip } from '../../src/sim/itemeval';
import { attrAt, rollItem } from '../../src/sim/itemgen';
import { emptyIntent } from '../../src/sim/player';
import type { Sim } from '../../src/sim/sim';
import { lab } from './loot_report';

/** 流派木桩：60 级、无上古、不强化。6 个聚拢的不死靶子 + 1 单体两组，每组 40 秒，五键循环：势满放绝技→护身→范围→普攻，身法充能满时斩一次；每 0.5 秒吃一次小伤害以触发受击类。击杀类能力不体现。用法: builds [种子数=3] [routes=比较词缀路线 | sets=套装每档值多少] */
export interface Build { name: string; cls: ClassId; range: number; skills: string[]; runes?: string[]; legs: string[]; set?: string; codex: [string | null, string | null, string | null] }
export const BUILDS: Build[] = [
  { name: '万剑凌霄', cls: 'sword', range: 5, skills: ['sw_flying', 'sw_rain', 'sw_wheel', 'sw_heaven', 'sw_dash'], runes: ['sw_flying_a', 'sw_rain_a', 'sw_wheel_b', 'sw_heaven_b', 'sw_dash_b'], set: 'set_lingxiao', legs: ['leg_tianshu', 'leg_qiankun', 'leg_dingfeng'], codex: ['leg_tingyu', 'leg_panlong', 'leg_buwen'] },
  { name: '断岳一剑', cls: 'sword', range: 2, skills: ['sw_flow', 'sw_wave', 'sw_array', 'sw_focus', 'sw_dash'], runes: ['sw_flow_b', 'sw_wave_b', 'sw_array_b', 'sw_focus_b', 'sw_dash_b'], set: 'set_duanyue', legs: ['leg_wangu', 'leg_dingfeng', 'leg_shijin'], codex: ['leg_wuming', 'leg_luoxian', 'leg_zhenhun'] },
  { name: '剑气回响', cls: 'sword', range: 5, skills: ['sw_flying', 'sw_wave', 'sw_wheel', 'sw_heaven', 'sw_dash'], runes: ['sw_flying_b', 'sw_wave_a', 'sw_wheel_b', 'sw_heaven_b', 'sw_dash_b'], legs: ['leg_duanzhang', 'leg_wushang', 'leg_tingyu', 'leg_tianshu', 'leg_qiankun', 'leg_yinguo', 'leg_panlong', 'leg_jieyun', 'leg_dingfeng', 'leg_jifeng'], codex: [null, 'leg_duopo', 'leg_buwen'] },
  { name: '荧惑焚身', cls: 'sword', range: 2, skills: ['sw_flow', 'sw_rain', 'sw_wheel', 'sw_heaven', 'sw_dash'], runes: ['sw_flow_b', 'sw_rain_a', 'sw_wheel_a', 'sw_heaven_a', 'sw_dash_a'], legs: ['leg_yinghuo', 'leg_guiyuan', 'leg_luoxian', 'leg_niepan', 'leg_shijin', 'leg_buwen', 'leg_duopo', 'leg_jifeng', 'leg_dingfeng'], codex: [null, 'leg_yinguo', 'leg_huangquan'] },
  { name: '五雷天师', cls: 'talisman', range: 6, skills: ['ta_bolt', 'ta_chain', 'ta_seal', 'ta_storm', 'ta_blink'], runes: ['ta_bolt_d', 'ta_chain_a', 'ta_seal_c', 'ta_storm_a', 'ta_blink_b'], set: 'set_leibu', legs: ['leg_yinlei', 'leg_lingquan', 'leg_wuxing', 'leg_leichi'], codex: [null, 'leg_leimu', 'leg_tianshu'] },
  { name: '纸人成军', cls: 'talisman', range: 6, skills: ['ta_fire', 'ta_chain', 'ta_doll', 'ta_rain', 'ta_blink'], runes: ['ta_fire_a', 'ta_chain_c', 'ta_doll_a', 'ta_rain_d', 'ta_blink_b'], set: 'set_zhiyi', legs: ['leg_dianjing', 'leg_fentian', 'leg_wuxing', 'leg_dingfeng'], codex: ['leg_lihuo', 'leg_zhiren', 'leg_lingquan'] },
  { name: '玄冰碎玉', cls: 'talisman', range: 3, skills: ['ta_bolt', 'ta_frost', 'ta_seal', 'ta_storm', 'ta_blink'], runes: ['ta_bolt_d', 'ta_frost_b', 'ta_seal_c', 'ta_storm_c', 'ta_blink_c'], legs: ['leg_xuanbing', 'leg_zhenhun', 'leg_yuedong', 'leg_qiankun', 'leg_wuxing', 'leg_jieyun', 'leg_yinguo', 'leg_yinlei'], codex: ['leg_zhenyue', 'leg_canying', 'leg_lingquan'] },
  { name: '焚天野火', cls: 'talisman', range: 6, skills: ['ta_fire', 'ta_chain', 'ta_seal', 'ta_rain', 'ta_blink'], runes: ['ta_fire_c', 'ta_chain_a', 'ta_seal_c', 'ta_rain_d', 'ta_blink_c'], legs: ['leg_lihuo', 'leg_fentian', 'leg_niepan', 'leg_shijin', 'leg_huangquan', 'leg_qiankun', 'leg_canying', 'leg_leimu', 'leg_yinguo'], codex: ['leg_zhenyue', 'leg_duopo', 'leg_wuxing'] },
  { name: '不动明王', cls: 'monk', range: 2, skills: ['mo_fist', 'mo_sweep', 'mo_iron', 'mo_avatar', 'mo_charge'], runes: ['mo_fist_d', 'mo_sweep_b', 'mo_iron_b', 'mo_avatar_b', 'mo_charge_b'], set: 'set_budong', legs: ['leg_sheli', 'leg_bumie', 'leg_dingfeng', 'leg_faxiang'], codex: [null, 'leg_tiebu', 'leg_buwen'] },
  { name: '降魔冲阵', cls: 'monk', range: 2, skills: ['mo_fist', 'mo_quake', 'mo_roar', 'mo_drag', 'mo_charge'], runes: ['mo_fist_b', 'mo_quake_a', 'mo_roar_b', 'mo_drag_c', 'mo_charge_b'], set: 'set_xiangmo', legs: ['leg_beng', 'leg_fumo', 'leg_bumie', 'leg_dingfeng'], codex: [null, 'leg_jingang', 'leg_buwen'] },
  { name: '血煞法相', cls: 'monk', range: 2, skills: ['mo_fist', 'mo_sweep', 'mo_iron', 'mo_avatar', 'mo_charge'], runes: ['mo_fist_d', 'mo_sweep_d', 'mo_iron_c', 'mo_avatar_a', 'mo_charge_c'], legs: ['leg_xuesha', 'leg_qianjun', 'leg_faxiang', 'leg_jieyun', 'leg_yinguo', 'leg_tiebu', 'leg_bumie', 'leg_dingfeng', 'leg_beng', 'leg_jingang'], codex: [null, 'leg_jifeng', 'leg_buwen'] },
];
const SLOTS: SlotId[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
const slotOf = (base: string): string => need(DB.itemBases, base).slot;
/** 只有装备、招式、符纹：境界 0、没心法、没道行、没部位强化。拿它测烬渊，缺成长，绝对层数偏低，只宜同组相比 */
export function dress(b: Build, seed: number): Sim {
  const s = lab(60, b.cls, seed), h = s.hero; h.level = 60; h.equip = { weapon: rollItem(s, 60, { quality: 'rare', slot: 'weapon' }) }; b.skills.forEach((k) => setVariant(s, k)); b.runes?.forEach((r, i) => setRune(s, b.skills[i]!, r)); refreshHero(s);
  const want: Partial<Record<SlotId, { legendary?: string; setPiece?: string }>> = {}; if (b.set) for (const p of DB.sets.get(b.set)!.pieces) want[slotOf(p.base) as SlotId] = { setPiece: p.id };
  for (const id of b.legs) { const t = slotOf(need(DB.legendaries, id).base); const sl = (t === 'ring' ? (want.ring1 ? 'ring2' : 'ring1') : t) as SlotId; if (want[sl]) throw new Error(`${b.name}: ${sl} 冲突 ${id}`); want[sl] = { legendary: id }; }
  for (const sl of SLOTS) { let best = null, bv = -9; for (let i = 0; i < 4; i++) { const w = want[sl]; const it = w ? rollItem(s, 60, { ...w, quality: w.legendary ? 'legendary' : 'set', ancientChance: 0 }) : rollItem(s, 60, { quality: 'rare', slot: sl.replace(/\d/, '') as 'ring' }); const c = compareItem(s, it, sl)!, v = c.damage + c.toughness * 0.3; if (v > bv) { bv = v; best = it; } } h.equip[sl] = best!; refreshHero(s); }
  b.codex.forEach((id, i) => { if (id) { h.codex[id] = need(DB.legendaries, id).roll?.max ?? 0; h.codexActive[i] = id; } }); refreshHero(s); return s;
}
function bench(b: Build, n: number, seed: number, tweak?: (s: Sim) => void): { dps: number; every: number; top: [string, number][] } {
  const s = dress(b, seed), p = s.player; tweak?.(s); s.debug.freezeAI = true; s.debug.noSpawn = true; const g = s.map.grid; Object.assign(g, { dist: () => 50, clear: () => true, resolve: () => undefined }); const ms = Array.from({ length: n }, (_, i) => { const m = s.spawnMonster('walking_corpse', p.x + (n > 1 ? Math.cos(i * 1.05) * 1.3 : 0), p.z + b.range + (n > 1 ? Math.sin(i * 1.05) * 1.3 : 0), { level: 60 }); m.stats.setBase('maxLife', 1e13); m.life = m.maxLife; m.mass = 1e6; m.stats.setBase('moveSpeed', 0); return m; });
  const by = new Map<string, number>(); let sum = 0; s.bus.on('hit', (e) => { if (e.byPlayer) { sum += e.amount; by.set(e.skill, (by.get(e.skill) ?? 0) + e.amount); } }); let ults = 0; s.bus.on('player:momentum', (e) => { if (e.delta < 0) ults++; }); const x0 = p.x, z0 = p.z, home = ms.map((m) => [m.x, m.z] as const); const T = 40 * 60;
  for (let i = 0; i < T; i++) { const it = emptyIntent(); it.aimX = ms[0]!.x; it.aimZ = ms[0]!.z; if (!p.action && !p.dash) { p.teleport(x0, z0); ms.forEach((m, j) => { m.x = home[j]![0]; m.z = home[j]![1]; }); const can = (q: number): boolean => { const l = s.hero.slots[q]; return !!l && cdOf(s, l.skill).charges > 0 && p.resource >= costOf(s, l.skill) && (q !== SLOT.ultimate || s.hero.momentum >= 100); }, mv = s.hero.slots[SLOT.mobility]; const k = [3, 2, 1].find(can) ?? 0; if (!k && mv && cdOf(s, mv.skill).charges >= 2) it.dodge = true; it.pressed[k] = it.held[k] = true; }
    if (i % 30 === 0) { p.life = p.maxLife; p.invuln = 0; const m = ms[i % n]!; m.stats.setBase('weaponDamage', 60); strike(s, makeCtx(m, 'mob', [], 0, p.x, p.z, p), p, { coef: 1, element: 'physical', stagger: 0 }, { melee: true }); } s.step(it); }
  return { dps: sum / 40, every: 40 / Math.max(1, ults), top: [...by].sort((a, c) => c[1] - a[1]).slice(0, 5).map(([k, v]) => [k, v / sum]) };
}
/** 配装路线：头、腰、坠、双戒各追加一条同类满值词缀，看哪条路最值。没有一条该处处最强。 */
const ROUTES = (['atk', 'crit', 'critdmg', 'aspd', 'cdr', 'surge', 'mastery'] as const).map((id) => [ATTRS[id].name, id] as const);
function routes(n: number): void {
  console.log(`| 流派 | ${ROUTES.map(([n]) => n).join(' | ')} |\n|---|${'---|'.repeat(ROUTES.length)}`);
  for (const b of BUILDS) { const run = (id: AttrId | null): number => { let v = 0; for (let i = 0; i < n; i++) v += bench(b, 6, i * 11 + 3, (s) => { if (id) for (const k of ['head', 'belt', 'amulet', 'ring1', 'ring2'] as SlotId[]) s.hero.equip[k]!.affixes.push(attrAt(id, false, 60, 1)); refreshHero(s); }).dps; return v; }; const base = run(null); console.log(`| ${b.name} | ${ROUTES.map(([, id]) => `+${((run(id) / base - 1) * 100).toFixed(0)}%`).join(' | ')} |`); }
}
/** 套装档位：实打的伤害倍数对照面板给的倍数，sets.ts 的 worth 据此定 */
function sets(n: number): void {
  for (const b of BUILDS.filter((x) => x.set)) { const S = need(DB.sets, b.set!), all = S.bonuses, at = [0, 2, 4, 6].map((c) => { S.bonuses = all.filter((x) => x.count <= c); const v = (k: number): number => Array.from({ length: n }, (_, i) => bench(b, k, i * 11 + 3).dps).reduce((x, y) => x + y, 0), s = dress(b, 3); return [v(1), v(6), evaluate(withEquip(s, {})).damage]; }); S.bonuses = all; console.log(`${S.name}　` + ['单体', '六靶', '面板'].map((t, j) => `${t} ${at.map((x) => (x[j]! / at[0]![j]!).toFixed(2)).join('/')}`).join('　')); }
}
export default function main(args: string[]): void {
  const n = Number(args[0] ?? 3); if (args[1] === 'routes') return routes(n); if (args[1] === 'sets') return sets(n); const rows = BUILDS.map((b) => { const run = (k: number) => { const l = Array.from({ length: n }, (_, i) => bench(b, k, i * 11 + 3)); return { dps: l.reduce((x, y) => x + y.dps, 0) / n, every: l.reduce((x, y) => x + y.every, 0) / n, top: l[0]!.top }; }; return { b, one: run(1), six: run(6) }; });
  const base = rows.reduce((x, r) => x + r.six.dps, 0) / rows.length; console.log('| 流派 | 群体(6靶) | 相对均值 | 单体 | 绝技间隔 | 群体伤害构成 |\n|---|---|---|---|---|---|'); for (const { b, one, six } of rows) console.log(`| ${b.name} | ${(six.dps / 1e6).toFixed(2)}M/秒 | ${(six.dps / base).toFixed(2)} | ${(one.dps / 1e6).toFixed(2)}M/秒 | ${six.every.toFixed(1)} 秒 | ${six.top.map(([k, v]) => `${k} ${(v * 100).toFixed(0)}%`).join('、')} |`);
}
