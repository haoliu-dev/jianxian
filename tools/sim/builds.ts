import { ATTRS, type AttrId } from '../../src/data/attrs';
import { DB, need } from '../../src/data/registry';
import { Rng } from '../../src/core/rng';
import { SLOT_CATS, type ClassId, type ItemInstance, type SlotId } from '../../src/data/types';
import { makeCtx } from '../../src/sim/actions';
import { strike } from '../../src/sim/combat';
import { cdOf, costOf, refreshHero, setRune, setVariant, SLOT } from '../../src/sim/hero';
import { compareItem, dormantId, evaluate, wearSuit, withEquip } from '../../src/sim/itemeval';
import { attrAt, rollItem } from '../../src/sim/itemgen';
import { emptyIntent } from '../../src/sim/player';
import type { Sim } from '../../src/sim/sim';
import { lab } from './loot_report';

/** 流派木桩：60 级、无上古、不强化。6 个聚拢的不死靶子 + 1 单体两组，每组 40 秒，五键循环：势满放绝技→护身→范围→普攻，身法充能满时斩一次；每 0.5 秒吃一次小伤害以触发受击类。击杀类能力不体现。用法: builds [种子数=3] [routes=比较词缀路线 | tiers <职业>=套装每档值多少 | motley=整套对十件杂牌仙器 | card <职业>=集齐卡写的数对不对] */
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
const geo = (one: number, six: number): number => Math.sqrt(one * six);
/** 套装每档在十六种配招下实打值多少，对照面板给的；符纹按种子随机。sets.ts 的 worth 与 fit 据此定 */
function tiers(n: number, cls: ClassId): void {
  const by = SLOT_CATS.slice(0, 4).map((c) => [...DB.skills.values()].filter((d) => d.cls === cls && d.category === c).map((d) => d.id)), mob = BUILDS.find((b) => b.cls === cls)!.skills[4]!;
  for (const S of [...DB.sets.values()].filter((x) => x.cls === cls)) { const all = S.bonuses; console.log(`\n## ${S.name}\n| 招式 | 2件 实打 / 面板 | 4件 | 6件 | 齐套：单体 | 六靶 |\n|---|---|---|---|---|---|`);
    for (let k = 0; k < 16; k++) { const L = by.map((x, i) => x[(k >> i) & 1]!), b: Build = { name: '', cls, range: cls === 'talisman' || L[0] === 'sw_flying' ? 5 : 2, skills: [...L, mob], legs: [], codex: [null, null, null] };
      const wear = (i: number) => (s: Sim): void => { const R = new Rng(L.join() + i); for (const k of b.skills) setRune(s, k, R.pick(DB.skills.get(k)!.runes).id); for (const p of S.pieces) s.hero.equip[slotOf(p.base) as SlotId] = rollItem(s, 60, { setPiece: p.id, ancientChance: 0 }); refreshHero(s); };
      const v = [0, 2, 4, 6].map((c) => { S.bonuses = all.filter((x) => x.count <= c); const r = { one: 0, six: 0, pan: 0 }; for (let i = 0; i < n; i++) { r.one += bench(b, 1, i * 11 + 3, wear(i)).dps; r.six += bench(b, 6, i * 11 + 3, wear(i)).dps; const s = dress(b, i * 11 + 3); wear(i)(s); r.pan += evaluate(withEquip(s, {})).damage; } return r; }); S.bonuses = all;
      console.log(`| ${L.map((x) => DB.skills.get(x)!.name).join(' ')} | ${[1, 2, 3].map((i) => `${(geo(v[i]!.one / v[i - 1]!.one, v[i]!.six / v[i - 1]!.six) - 1).toFixed(2)} / ${(v[i]!.pan / v[i - 1]!.pan - 1).toFixed(2)}`).join(' | ')} | ${(v[3]!.one / v[0]!.one).toFixed(2)} | ${(v[3]!.six / v[0]!.six).toFixed(2)} |`); } }
}
/** 十个部位都是用得上的随机仙器；不给天衣无缝，它让五件当六件用 */
const mixed = (s: Sim): void => { const h = s.hero, used = new Set(['leg_tianyi']); h.codexActive = [null, null, null]; for (const k of SLOTS) { const slot = k.replace(/\d$/, '') as 'ring', l = s.rng.shuffle([...DB.legendaries.values()].filter((x) => (!x.cls || x.cls === h.cls) && !x.notFor?.includes(h.cls) && !used.has(x.id) && !dormantId(s, x.id) && slotOf(x.base) === slot))[0]; if (l) used.add(l.id); h.equip[k] = rollItem(s, 60, l ? { legendary: l.id, ancientChance: 0 } : { quality: 'rare', slot }); } refreshHero(s); };
/** 集齐卡写的数对不对：十件随机仙器换上一套的四件、六件（六件走卡上那个键），实打涨多少、面板写多少。符纹分流派推荐、随机两种 */
function card(n: number, cls: ClassId): void {
  console.log('| 配招 | 符纹 | 套装 | 4 件 实打 / 面板 / 比值 | 6 件 实打 / 面板 / 比值 | 6 件单体 | 六靶 |\n|---|---|---|---|---|---|---|'); for (const b of BUILDS.filter((x) => x.set && x.cls === cls)) for (const own of [true, false]) {
    const base = (i: number) => (s: Sim): void => { if (!own) { const R = new Rng(b.name + i); for (const k of b.skills) setRune(s, k, R.pick(DB.skills.get(k)!.runes).id); } mixed(s); }, bag = (s: Sim, id: string): ItemInstance[] => need(DB.sets, id).pieces.map((p) => rollItem(s, 60, { setPiece: p.id, ancientChance: 0 }));
    const real = (f: (i: number) => (s: Sim) => void): [number, number] => { let one = 0, six = 0; for (let i = 0; i < n; i++) { one += Math.log(bench(b, 1, i * 11 + 3, f(i)).dps); six += Math.log(bench(b, 6, i * 11 + 3, f(i)).dps); } return [Math.exp(one / n), Math.exp(six / n)]; }, B = real(base);
    for (const S of [...DB.sets.values()].filter((x) => x.cls === cls)) {
      const four = (i: number) => (s: Sim): void => { base(i)(s); for (const it of bag(s, S.id).slice(0, 4)) s.hero.equip[slotOf(it.base) as SlotId] = it; refreshHero(s); }, full = (i: number) => (s: Sim): void => { base(i)(s); s.hero.bag.splice(0, 6, ...bag(s, S.id)); wearSuit(s, S.id); refreshHero(s); };
      let p4 = 0, p6 = 0; for (let i = 0; i < n; i++) { const ev = (f: (s: Sim) => void): number => { const s = dress(b, i * 11 + 3); f(s); return Math.log(evaluate(withEquip(s, {})).damage); }, e = ev(base(i)); p4 += ev(four(i)) - e; p6 += ev(full(i)) - e; }
      const F = real(four), A = real(full), cell = (r: [number, number], p: number): string => { const x = geo(r[0] / B[0], r[1] / B[1]), y = Math.exp(p / n); return `${x.toFixed(2)} / ${y.toFixed(2)} / ${(y / x).toFixed(2)}`; }; console.log(`| ${b.name} | ${own ? '推荐' : '随机'} | ${S.name} | ${cell(F, p4)} | ${cell(A, p6)} | ${(A[0] / B[0]).toFixed(2)} | ${(A[1] / B[1]).toFixed(2)} |`); }
  }
}
/** 一整套对十件随机仙器：实打各强多少，仙器能力（itemeval 的 LEG）平均值多少 */
function motley(n: number): void {
  const mute = (s: Sim): void => { mixed(s); for (const it of Object.values(s.hero.equip)) delete it.legendary; refreshHero(s); }, suit = (id: string) => (s: Sim): void => { mixed(s); for (const p of need(DB.sets, id).pieces) s.hero.equip[slotOf(p.base) as SlotId] = rollItem(s, 60, { setPiece: p.id, ancientChance: 0 }); refreshHero(s); };
  console.log('| 招式 | 穿着 | 单体 | 六靶 | 面板伤害 |\n|---|---|---|---|---|'); for (const b of BUILDS.filter((x) => x.set)) { const run = (f: (s: Sim) => void): number[] => { const r = [0, 0, 0]; for (let i = 0; i < n; i++) { const t = i * 11 + 3, s = dress(b, t); f(s); r[0]! += bench(b, 1, t, f).dps; r[1]! += bench(b, 6, t, f).dps; r[2]! += evaluate(withEquip(s, {})).damage; } return r; }, base = run(mute); for (const [name, f] of [['十件仙器', mixed], ...[...DB.sets.values()].filter((S) => S.cls === b.cls).map((S) => [S.name + ' 6 件加四件仙器', suit(S.id)] as const)] as const) console.log(`| ${b.name} | ${name} | ${run(f).map((x, i) => (x / base[i]!).toFixed(2)).join(' | ')} |`); }
}
export default function main(args: string[]): void {
  const n = Number(args[0] ?? 3); if (args[1] === 'routes') return routes(n); if (args[1] === 'tiers') return tiers(n, (args[2] ?? 'sword') as ClassId); if (args[1] === 'motley') return motley(n); if (args[1] === 'card') return card(n, (args[2] ?? 'sword') as ClassId); const rows = BUILDS.map((b) => { const run = (k: number) => { const l = Array.from({ length: n }, (_, i) => bench(b, k, i * 11 + 3)); return { dps: l.reduce((x, y) => x + y.dps, 0) / n, every: l.reduce((x, y) => x + y.every, 0) / n, top: l[0]!.top }; }; return { b, one: run(1), six: run(6) }; });
  const base = rows.reduce((x, r) => x + r.six.dps, 0) / rows.length; console.log('| 流派 | 群体(6靶) | 相对均值 | 单体 | 绝技间隔 | 群体伤害构成 |\n|---|---|---|---|---|---|'); for (const { b, one, six } of rows) console.log(`| ${b.name} | ${(six.dps / 1e6).toFixed(2)}M/秒 | ${(six.dps / base).toFixed(2)} | ${(one.dps / 1e6).toFixed(2)}M/秒 | ${six.every.toFixed(1)} 秒 | ${six.top.map(([k, v]) => `${k} ${(v * 100).toFixed(0)}%`).join('、')} |`);
}
