import { DB, need } from '../../src/data/registry';
import type { ClassId, SlotId } from '../../src/data/types';
import { makeCtx } from '../../src/sim/actions';
import { strike } from '../../src/sim/combat';
import { cdOf, costOf, refreshHero, setRune, setSlot } from '../../src/sim/hero';
import { compareEquip } from '../../src/sim/itemeval';
import { rollItem } from '../../src/sim/itemgen';
import { emptyIntent } from '../../src/sim/player';
import type { Sim } from '../../src/sim/sim';
import { lab } from './loot_report';

/** 流派木桩：60 级、无上古、4 阶宝石。6 个聚拢的不死靶子 + 1 单体两组，每组 40 秒，按「能放就放大→小，否则主攻」循环；每 0.5 秒吃一次小伤害以触发受击类。击杀类能力不体现。 */
export interface Build { name: string; cls: ClassId; range: number; skills: string[]; runes?: string[]; legs: string[]; set?: string; codex: [string | null, string | null, string | null] }
export const BUILDS: Build[] = [
  { name: '万剑凌霄', cls: 'sword', range: 5, skills: ['sw_flying', 'sw_rain', 'sw_wheel', 'sw_array', 'sw_dash', 'sw_heaven'], runes: ['sw_flying_a', 'sw_rain_a', 'sw_wheel_b', 'sw_array_a', 'sw_dash_b', 'sw_heaven_b'], set: 'set_lingxiao', legs: ['leg_kunlong', 'leg_qiankun', 'leg_dingfeng'], codex: ['leg_tingyu', 'leg_panlong', 'leg_tianshu'] },
  { name: '断岳一剑', cls: 'sword', range: 2, skills: ['sw_flow', 'sw_wave', 'sw_focus', 'sw_heaven', 'sw_dash', 'sw_array'], runes: ['sw_flow_b', 'sw_wave_b', 'sw_focus_b', 'sw_heaven_b', 'sw_dash_b', 'sw_array_b'], set: 'set_duanyue', legs: ['leg_wangu', 'leg_dingfeng', 'leg_shijin'], codex: ['leg_wuming', 'leg_luoxian', 'leg_zhenhun'] },
  { name: '剑气回响', cls: 'sword', range: 5, skills: ['sw_flying', 'sw_wave', 'sw_wheel', 'sw_array', 'sw_dash', 'sw_heaven'], runes: ['sw_flying_b', 'sw_wave_a', 'sw_wheel_b', 'sw_array_a', 'sw_dash_b', 'sw_heaven_b'], legs: ['leg_duanzhang', 'leg_wushang', 'leg_zhuyou', 'leg_tianshu', 'leg_qiankun', 'leg_yinguo', 'leg_panlong', 'leg_jieyun', 'leg_dingfeng'], codex: ['leg_tingyu', 'leg_duopo', 'leg_buwen'] },
  { name: '荧惑焚身', cls: 'sword', range: 2, skills: ['sw_flow', 'sw_rain', 'sw_wheel', 'sw_heaven', 'sw_dash', 'sw_array'], runes: ['sw_flow_b', 'sw_rain_a', 'sw_wheel_a', 'sw_heaven_a', 'sw_dash_a', 'sw_array_a'], legs: ['leg_yinghuo', 'leg_guiyuan', 'leg_luoxian', 'leg_niepan', 'leg_shijin', 'leg_buwen', 'leg_duopo', 'leg_jifeng', 'leg_dingfeng'], codex: [null, 'leg_yinguo', 'leg_huangquan'] },
  { name: '五雷天师', cls: 'talisman', range: 6, skills: ['ta_bolt', 'ta_chain', 'ta_storm', 'ta_seal', 'ta_blink', 'ta_doll'], runes: ['ta_bolt_d', 'ta_chain_a', 'ta_storm_a', 'ta_seal_c', 'ta_blink_b', 'ta_doll_a'], set: 'set_leibu', legs: ['leg_yinlei', 'leg_lingquan', 'leg_wuxing', 'leg_leichi'], codex: [null, 'leg_leimu', 'leg_tianshu'] },
  { name: '纸人成军', cls: 'talisman', range: 6, skills: ['ta_fire', 'ta_chain', 'ta_doll', 'ta_storm', 'ta_seal', 'ta_blink'], runes: ['ta_fire_a', 'ta_chain_c', 'ta_doll_a', 'ta_storm_a', 'ta_seal_d', 'ta_blink_b'], set: 'set_zhiyi', legs: ['leg_dianjing', 'leg_zhenyue', 'leg_wuxing', 'leg_dingfeng'], codex: ['leg_lihuo', 'leg_zhiren', 'leg_lingquan'] },
  { name: '玄冰碎玉', cls: 'talisman', range: 3, skills: ['ta_bolt', 'ta_frost', 'ta_seal', 'ta_storm', 'ta_blink', 'ta_doll'], runes: ['ta_bolt_d', 'ta_frost_b', 'ta_seal_c', 'ta_storm_c', 'ta_blink_c', 'ta_doll_b'], legs: ['leg_xuanbing', 'leg_zhenhun', 'leg_yuedong', 'leg_qiankun', 'leg_wuxing', 'leg_jieyun', 'leg_yinguo', 'leg_yinlei'], codex: ['leg_zhenyue', 'leg_canying', 'leg_lingquan'] },
  { name: '焚天野火', cls: 'talisman', range: 6, skills: ['ta_fire', 'ta_chain', 'ta_rain', 'ta_seal', 'ta_storm', 'ta_blink'], runes: ['ta_fire_c', 'ta_chain_a', 'ta_rain_a', 'ta_seal_c', 'ta_storm_a', 'ta_blink_c'], legs: ['leg_lihuo', 'leg_fentian', 'leg_niepan', 'leg_shijin', 'leg_huangquan', 'leg_qiankun', 'leg_canying', 'leg_leimu', 'leg_yinguo'], codex: ['leg_zhenyue', 'leg_duopo', 'leg_wuxing'] },
  { name: '不动明王', cls: 'monk', range: 2, skills: ['mo_fist', 'mo_sweep', 'mo_iron', 'mo_roar', 'mo_drag', 'mo_avatar'], runes: ['mo_fist_d', 'mo_sweep_b', 'mo_iron_b', 'mo_roar_a', 'mo_drag_b', 'mo_avatar_b'], set: 'set_budong', legs: ['leg_sheli', 'leg_bumie', 'leg_dingfeng', 'leg_faxiang'], codex: [null, 'leg_tiebu', 'leg_buwen'] },
  { name: '降魔冲阵', cls: 'monk', range: 2, skills: ['mo_fist', 'mo_quake', 'mo_charge', 'mo_drag', 'mo_roar', 'mo_avatar'], runes: ['mo_fist_b', 'mo_quake_a', 'mo_charge_b', 'mo_drag_c', 'mo_roar_b', 'mo_avatar_a'], set: 'set_xiangmo', legs: ['leg_beng', 'leg_fumo', 'leg_bumie', 'leg_dingfeng'], codex: [null, 'leg_jingang', 'leg_faxiang'] },
  { name: '血煞法相', cls: 'monk', range: 2, skills: ['mo_palm', 'mo_sweep', 'mo_avatar', 'mo_iron', 'mo_drag', 'mo_roar'], runes: ['mo_palm_a', 'mo_sweep_d', 'mo_avatar_a', 'mo_iron_c', 'mo_drag_b', 'mo_roar_d'], legs: ['leg_xuesha', 'leg_qianjun', 'leg_faxiang', 'leg_shihou', 'leg_qinlong', 'leg_tiebu', 'leg_liedi', 'leg_dingfeng', 'leg_beng'], codex: [null, 'leg_yinguo', 'leg_buwen'] },
];
const SLOTS: SlotId[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
const slotOf = (base: string): string => need(DB.itemBases, base).slot;
function dress(b: Build, seed: number): Sim {
  const s = lab(60, b.cls, seed), h = s.hero; h.level = 60; h.equip = { weapon: rollItem(s, 60, { quality: 'rare', slot: 'weapon' }) }; b.skills.forEach((k, i) => setSlot(s, i, k)); b.runes?.forEach((r, i) => setRune(s, b.skills[i]!, r)); refreshHero(s);
  const want: Partial<Record<SlotId, { legendary?: string; setPiece?: string }>> = {}; if (b.set) for (const p of DB.sets.get(b.set)!.pieces) want[slotOf(p.base) as SlotId] = { setPiece: p.id };
  for (const id of b.legs) { const t = slotOf(need(DB.legendaries, id).base); const sl = (t === 'ring' ? (want.ring1 ? 'ring2' : 'ring1') : t) as SlotId; if (want[sl]) throw new Error(`${b.name}: ${sl} 冲突 ${id}`); want[sl] = { legendary: id }; }
  for (const sl of SLOTS) { let best = null, bv = -9; for (let i = 0; i < 4; i++) { const w = want[sl]; const it = w ? rollItem(s, 60, { ...w, quality: w.legendary ? 'legendary' : 'set', ancientChance: 0 }) : rollItem(s, 60, { quality: 'rare', slot: sl.replace(/\d/, '') as 'ring' }); it.sockets = [{ gem: 'gem_ice', tier: 3 }]; const c = compareEquip(s, it, sl), v = c.damage + c.toughness * 0.3; if (v > bv) { bv = v; best = it; } } h.equip[sl] = best!; refreshHero(s); }
  b.codex.forEach((id, i) => { if (id) { h.codex[id] = need(DB.legendaries, id).roll?.max ?? 0; h.codexActive[i] = id; } }); refreshHero(s); return s;
}
function bench(b: Build, n: number, seed: number): { dps: number; top: [string, number][] } {
  const s = dress(b, seed), p = s.player; s.debug.freezeAI = true; s.debug.noSpawn = true; const g = s.map.grid; Object.assign(g, { dist: () => 50, clear: () => true, resolve: () => undefined }); const ms = Array.from({ length: n }, (_, i) => { const m = s.spawnMonster('walking_corpse', p.x + (n > 1 ? Math.cos(i * 1.05) * 1.3 : 0), p.z + b.range + (n > 1 ? Math.sin(i * 1.05) * 1.3 : 0), { level: 60 }); m.stats.setBase('maxLife', 1e13); m.life = m.maxLife; m.mass = 1e6; m.stats.setBase('moveSpeed', 0); return m; });
  const by = new Map<string, number>(); let sum = 0; s.bus.on('hit', (e) => { if (e.byPlayer) { sum += e.amount; by.set(e.skill, (by.get(e.skill) ?? 0) + e.amount); } }); const x0 = p.x, z0 = p.z, home = ms.map((m) => [m.x, m.z] as const); const T = 40 * 60;
  for (let i = 0; i < T; i++) { const it = emptyIntent(); it.aimX = ms[0]!.x; it.aimZ = ms[0]!.z; if (!p.action && !p.dash) { p.teleport(x0, z0); ms.forEach((m, j) => { m.x = home[j]![0]; m.z = home[j]![1]; }); let k = 0; for (let q = 2; q < 6 && !k; q++) { const l = s.hero.slots[q]; if (l && cdOf(s, l.skill).charges > 0 && p.resource >= costOf(s, l.skill)) k = q; } const c = s.hero.slots[1]; if (!k && c && p.resource >= costOf(s, c.skill)) k = 1; it.pressed[k] = it.held[k] = true; }
    if (i % 30 === 0) { p.life = p.maxLife; p.invuln = 0; const m = ms[i % n]!; m.stats.setBase('weaponDamage', 60); strike(s, makeCtx(m, 'mob', [], 0, p.x, p.z, p), p, { coef: 1, element: 'physical', stagger: 0 }, { melee: true }); } s.step(it); }
  return { dps: sum / 40, top: [...by].sort((a, c) => c[1] - a[1]).slice(0, 5).map(([k, v]) => [k, v / sum]) };
}
export default function main(args: string[]): void {
  const n = Number(args[0] ?? 3); const rows = BUILDS.map((b) => { const run = (k: number) => { const l = Array.from({ length: n }, (_, i) => bench(b, k, i * 11 + 3)); return { dps: l.reduce((x, y) => x + y.dps, 0) / n, top: l[0]!.top }; }; return { b, one: run(1), six: run(6) }; });
  const base = rows.reduce((x, r) => x + r.six.dps, 0) / rows.length; console.log('| 流派 | 群体(6靶) | 相对均值 | 单体 | 群体伤害构成 |\n|---|---|---|---|---|'); for (const { b, one, six } of rows) console.log(`| ${b.name} | ${(six.dps / 1e6).toFixed(2)}M/秒 | ${(six.dps / base).toFixed(2)} | ${(one.dps / 1e6).toFixed(2)}M/秒 | ${six.top.map(([k, v]) => `${k} ${(v * 100).toFixed(0)}%`).join('、')} |`);
}
