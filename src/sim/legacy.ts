/**
 * 旧存档（版本 1–4）换算：那时十个部位随便换，有词条、宝石、仙器、套装、渊印；如今六件穿定，只剩属性与特效。
 * 做法：照旧规则把那一身的伤害与坚韧重新算一遍，再把六件的属性与强化调到一样强；仙器、套装、渊印换成对得上的特效；零碎折成余烬。
 * 这里的表是旧规则的定格，不随别处改。
 */
import { ATTRS, type AttrId } from '../data/attrs';
import { CHARM, charmsOf } from '../data/charms';
import { weaponLevel } from '../data/curves';
import { capOf, CELLS } from '../data/gear';
import { CHARM_DROP } from '../data/loot_tables';
import { CLASS_IDS, SLOTS, type ClassId, type SkillCategory, type SlotId, type StatId, type StatMod } from '../data/types';
import { temperCap, temperEmber } from './crafting';
import { BODY, freshGear, rankOf } from './hero';
import { bare, evaluate, standIn, type Power } from './itemeval';
import { setPower } from './powers';
import type { Sim } from './sim';

interface OldAffix { id: string; value: number }
interface OldItem { base: string; quality: string; ilvl: number; damage?: [number, number]; main?: OldAffix; affixes?: OldAffix[]; legendary?: string; set?: string; lent?: number; armor?: number; implicits?: StatMod[]; sockets?: ({ gem: string; tier: number } | null)[]; reforges?: number }
type Worn = Record<string, OldItem>;

// ───── 旧规则定格 ─────
/** 旧兵刃每秒几下；没写的是 1.3 */
const APS: Record<string, number> = { sword_willow: 1.5, sword_wide: 1.1, sword_qing: 1.35, sword_han: 1.5, sword_mang: 1.1, sword_star: 1.35, sword_yu: 1.52, sword_jin: 1.08, sword_tian: 1.35, sword_wuyin: 1.55, brush_peach: 1.12, brush_zhu: 1.35, brush_thunder: 1.12, brush_bone: 1.45, brush_judge: 1.15, brush_star: 1.4, brush_heaven: 1.12, fist_wrap: 1.4, staff_wood: 1.08, fist_iron: 1.45, staff_ring: 1.08, fist_tiger: 1.48, staff_moon: 1.06, fist_vajra: 1.5, staff_sumeru: 1.06 };
/** 面板算不到的那份：每件仙器能力值多少伤害，实打量出来格外重的另列；套装二、四、六件各乘几成 */
const LEG = 0.045, HEAVY: Record<string, number> = { leg_lihuo: 2.7, leg_canying: 1.1, leg_jieyun: 1.28, leg_yuedong: 1.05, leg_dingfeng: 1.05 }, SUIT: readonly [number, number][] = [[6, 1.9], [4, 1.3], [2, 1.03]];
/** 旧仙器、套装、渊印 → 现在的特效；没列的当时改的是数值，已算进强弱里 */
const TO: Record<string, string[]> = {
  leg_guiyuan: ['guiyuan'], leg_tingyu: ['guiyuan'], leg_panlong: ['panlong'], leg_kunlong: ['kunlong'], leg_wangu: ['gufeng'], leg_yinghuo: ['pozhan'], leg_wushang: ['jianxin'], leg_zhuyou: ['jianxin'], leg_jifeng: ['buting'], set_lingxiao: ['lingxiao'], set_duanyue: ['gufeng'],
  leg_lihuo: ['lihuo'], leg_xuanbing: ['bingpo'], leg_yinlei: ['yinlei'], leg_leimu: ['wulei'], leg_dianjing: ['wulei'], leg_wuxing: ['wulei'], leg_lingquan: ['jinghu'], leg_zhenyue: ['zhenyue'], leg_leichi: ['jiuxiao'], leg_niepan: ['niepan'], leg_canying: ['huanying'], leg_zhiren: ['safu'], set_leibu: ['wulei'], set_zhiyi: ['safu'],
  leg_qinlong: ['qinlong'], leg_xuesha: ['xuesha'], leg_tiebu: ['baina'], leg_bumie: ['baina'], leg_shihou: ['shihou'], leg_fumo: ['fumo'], leg_qianjun: ['duzun'], leg_faxiang: ['duzun'], leg_sheli: ['xiangmo'], set_budong: ['baina'], set_xiangmo: ['xiangmo'],
  jumo: ['jinghu', 'qinlong'], pozhan: ['pozhan'], huixiang: ['jianxin', 'huanying'], huanbao: ['huanbao'], liuhen: ['panlong', 'safu'], cashen: ['buting'],
};
type Mod = [StatId | 'main' | 'vit' | 'lifeOnHit', 'inc'?];
/** 版本 1 的三十多种词条各自加在哪 */
const V1: Record<string, Mod> = {
  main: ['main'], damage: ['damage'], elite: ['dmgVsElite'], cc_dmg: ['dmgVsCC'], low_dmg: ['dmgVsLowLife'], area: ['areaSize'], d_phys: ['dmg:physical'], d_fire: ['dmg:fire'], d_lightning: ['dmg:lightning'], d_cold: ['dmg:cold'], d_holy: ['dmg:holy'],
  t_primary: ['tag:primary'], t_core: ['tag:core'], t_ult: ['tag:ultimate'], t_mob: ['tag:mobility'], t_sword: ['tag:core'], t_melee: ['tag:core'], t_zone: ['tag:core'], m_dmg: ['minionDamage'], m_speed: ['minionSpeed'],
  vit: ['vit'], life_pct: ['maxLife', 'inc'], life_kill: ['lifeOnKill'], armor: ['armor'], res_all: ['resAll'], block: ['blockChance'], dodge: ['dodgeChance'], red_elite: ['eliteReduction'], shield: ['shieldPower'],
  crit: ['critChance'], critdmg: ['critDamage'], aspd: ['attackSpeed', 'inc'], cdr: ['cooldown'], dodge_cd: ['cooldown'], surge: ['momentumGain'], cost: ['momentumGain'], gain: ['momentumGain'], life_hit: ['lifeOnHit'], dot: ['dotDamage'], thorns: ['thorns'], move: ['moveSpeed', 'inc'],
};
const v1Of = (id: string): Mod | undefined => (id.startsWith('s_') ? (/_(wheel|array|seal|iron|roar)$/.test(id) ? V1.cdr : V1.t_core) : V1[id]);
type G = [RegExp, string, number, number, 'inc'?];
const HAND = /^(weapon|offhand)/, HEAD = /^head/, CHEST = /^chest/, JEWEL = /^(amulet|ring)/;
const GEMS: Record<string, G[]> = {
  gem_fire: [[HAND, 'damage', 0.02, 0.14], [HEAD, 'dmg:fire', 0.03, 0.2], [CHEST, 'thorns', 10, 3000], [JEWEL, 'dmgVsElite', 0.02, 0.12]], gem_ice: [[HAND, 'critDamage', 0.06, 0.45], [HEAD, 'cooldown', 0.02, 0.1], [CHEST, 'maxLife', 0.03, 0.14, 'inc'], [JEWEL, 'resAll', 0.015, 0.07]],
  gem_thunder: [[HAND, 'attackSpeed', 0.02, 0.09, 'inc'], [HEAD, 'critChance', 0.01, 0.05], [CHEST, 'dodgeChance', 0.01, 0.06], [JEWEL, 'critDamage', 0.04, 0.25]], gem_jade: [[HAND, 'lifeOnHit', 1, 22], [HEAD, 'lifeOnKill', 3, 70], [CHEST, 'vit', 3, 50], [JEWEL, 'shieldPower', 0.05, 0.4]], gem_gold: [[HAND, 'main', 4, 95], [HEAD, 'areaSize', 0.02, 0.12], [CHEST, 'armor', 8, 280], [JEWEL, 'momentumGain', 0.02, 0.09]],
};
const lvK = (lv: number): number => 1 + lv / 12;

/** 版本 1 的一件给的全部属性；道基、体魄单列。 */
function given(it: OldItem, slot: string, n: number): { mods: StatMod[]; main: number; vit: number } {
  const mods: StatMod[] = []; let main = 0, vit = 0; const put = (stat: string, value: number, kind?: StatMod['kind']): void => { if (stat === 'main') main += value; else if (stat === 'vit') vit += value; else if (stat === 'lifeOnHit') mods.push({ stat: 'lifeRegen', value: value * 2 }); /* 旧的击中回复按每秒两下折 */ else mods.push({ stat: stat as StatId, value, ...(kind ? { kind } : {}) }); };
  if (n && slot !== 'weapon') { if (/offhand|amulet|ring/.test(slot)) put('damage', n * 0.01); else { put('maxLife', n * 0.006, 'inc'); put('armor', n * 0.006, 'inc'); } } if (it.armor) put('armor', it.armor); for (const i of it.implicits ?? []) put(i.stat, i.value, i.kind);
  for (const a of it.affixes ?? []) { const o = v1Of(a.id); if (o) put(o[0], a.value, o[1]); } for (const g of it.sockets ?? []) { const e = g && GEMS[g.gem]?.find((x) => x[0].test(slot)); if (e) put(e[1], e[2] + (e[3] - e[2]) * Math.pow(g!.tier / 7, 1.45), e[4]); } return { mods, main, vit };
}
/** 版本 2–4 的一件：主属性每强化一级 +3%，副属性每五级 +5% */
const plain = (it: OldItem, n: number, cls: ClassId): StatMod[] => [...(it.main ? [[it.main, 1 + n * 0.03] as const] : []), ...(it.affixes ?? []).map((a) => [a, 1 + Math.floor(n / 5) * 0.05] as const)].flatMap(([a, k]) => ATTRS[a.id as AttrId]?.mods(a.value * k, cls) ?? []);
/** 照旧规则算那一身的伤害与坚韧：在替身上换掉六件给的属性，再补上仙器与套装那份。 */
function before(sim: Sim, version: number, worn: Worn, temper: Record<string, number>, codex: (string | null)[]): Power {
  const gear = freshGear(); for (const s of SLOTS) gear[s].attrs = gear[s].attrs.map(() => 0); const h = sim.hero, v = standIn(sim, { gear }), a = v.player, s = a.stats; let main = 10 + h.level * 3, vit = 0;
  for (const [slot, it] of Object.entries(worn)) { const n = temper[slot] ?? 0; if (version > 1) { setPower(a, 'gear:old:' + slot, { mods: plain(it, n, h.cls) }); continue; } const g = given(it, slot, n); main += g.main; vit += g.vit; setPower(a, 'gear:old:' + slot, { mods: g.mods }); }
  const w = worn.weapon, avg = w?.damage ? ((w.damage[0] + w.damage[1]) / 2) * (1 + 0.03 * (temper.weapon ?? 0)) : 8; s.setBase('attackSpeed', (APS[w?.base ?? ''] ?? 1.3) / 1.3);
  if (version > 1) s.setBase('weaponDamage', avg * BODY[h.cls].damage); else { s.setBase('weaponDamage', avg * (1 + main * 0.002)); s.setBase('maxLife', 110 + (h.level - 1) * 26 + vit * 10); s.setBase('armor', 10 + h.level * 5); }
  const legs = new Set([...Object.values(worn).map((i) => i.legendary), ...codex].filter(Boolean)), suits = new Map<string, number>(); for (const i of Object.values(worn)) if (i.set) suits.set(i.set, (suits.get(i.set) ?? 0) + 1); const p = bare(v);
  return { ...p, damage: p.damage * (1 + LEG) ** legs.size * [...legs].reduce((k, id) => k * (HEAVY[id!] ?? 1), 1) * [...suits.values()].reduce((k, n) => k * (SUIT.find(([c]) => n >= c)?.[1] ?? 1), 1) };
}

// ───── 新样式 ─────
/** 气血那格管坚韧，余下十七格管伤害；先把格子调到对得上，顶了格再补强化。各格按同一成数走，数值不越上限。 */
function fit(sim: Sim, goal: Power): void {
  const h = sim.hero, best = h.stats.rift_best ?? 0, live = (c: (typeof CELLS)[number]): boolean => c.attr === 'life', set = (life: boolean, q: number): void => { for (const c of CELLS) if (live(c) === life) h.gear[c.slot].attrs[c.i] = Math.floor(capOf(c.slot, c.attr, h.level, best) * q * 1000) / 1000; }, now = (): Power => evaluate(standIn(sim));
  const solve = (k: keyof Power, lo: number, hi: number, f: (q: number) => void): void => { f(hi); if (now()[k] <= goal[k]) return; for (let i = 0; i < 11; i++) { const q = (lo + hi) / 2; f(q); if (now()[k] < goal[k]) lo = q; else hi = q; } };
  for (let i = 0; i < 4; i++) { solve('damage', 0, 1, (q) => set(false, q)); solve('toughness', 0.35, 1, (q) => set(true, q)); }
  const cap = Math.min(temperCap(sim), 60), more = (l: SlotId[], k: keyof Power): void => { const was = l.map((s) => h.gear[s].temper); if (now()[k] < goal[k] * 0.98) solve(k, 0, 40, (q) => l.forEach((s, i) => { h.gear[s].temper = Math.max(was[i]!, Math.min(cap, Math.round(was[i]! + q))); })); }; more(['weapon', 'offhand', 'head', 'amulet'], 'damage'); more(['chest', 'boots'], 'toughness');
}
/** 把旧档的主角换算成现在的样子。raw 为存档里的原始数据。 */
export function migrate(sim: Sim, version: number, raw: Record<string, unknown>): void {
  const h = sim.hero, kits = Object.entries((raw.kits ?? {}) as Record<string, { equip?: Worn; codexActive?: (string | null)[] }>), ok = (i: unknown): i is OldItem => !!i && typeof (i as OldItem).base === 'string', clean = (e: unknown): Worn => Object.fromEntries(Object.entries((e ?? {}) as Worn).filter(([, i]) => ok(i)));
  const worn = clean(raw.equip), temper = (raw.temper ?? {}) as Record<string, number>, codex = (raw.codexActive ?? []) as (string | null)[], loose = [...((raw.bag ?? []) as unknown[]), ...Object.values(clean(raw.shelf)), ...((raw.mail ?? []) as { it: unknown }[]).map((m) => m?.it), ...kits.flatMap(([, k]) => Object.values(clean(k.equip)))].filter(ok);
  if (version < 2) for (const i of [...Object.values(worn), ...loose]) if (i.damage) i.damage = i.damage.map((d) => d * weaponLevel(i.ilvl)) as [number, number];
  // 特效：身上的、行囊里的、万宝录里的、渊印，都换成对得上的那张；走过的关口与等级该有的补齐
  const S = raw.seals as { own?: string[] } | undefined, got = (l: (string | null | undefined)[]): string[] => l.flatMap((id) => TO[id ?? ''] ?? []), on = Object.values(worn).flatMap((i) => [i.legendary, i.set]);
  for (const id of got([...on, ...loose.flatMap((i) => [i.legendary, i.set]), ...Object.keys((raw.codex ?? {}) as object), ...(S?.own ?? [])])) h.charms[id] ??= CHARM.get(id)!.base ? 3 : 1; // 基础款本就人人有，旧仙器换成它的给到三品
  const due = CHARM_DROP.fresh.filter((lv, i) => (lv < 60 ? h.level >= lv : (h.stats.rift_best ?? 0) >= (i + 1) * 5)).length, mine = charmsOf(h.cls).filter((c) => !c.base); for (const c of mine) { if (mine.filter((x) => rankOf(h, x.id)).length >= due) break; h.charms[c.id] ??= 1; }
  const dress = (cls: ClassId, l: string[]): void => { for (const id of l) { const c = CHARM.get(id)!; if (c.cls === cls) (h.worn[cls] ??= {})[c.key as SkillCategory] ??= id; } }; dress(h.cls, got([...on, ...codex])); for (const [cls, k] of kits) if (CLASS_IDS.includes(cls as ClassId)) dress(cls as ClassId, got([...Object.values(clean(k.equip)).flatMap((i) => [i.legendary, i.set]), ...(k.codexActive ?? [])]));
  // 六件：部位强化原样带过来，没了的四处退一半余烬
  h.gear = freshGear(h.level); const cap = temperCap(sim); for (const s of SLOTS) h.gear[s].temper = Math.min(cap, temper[s] ?? 0); let ember = Number.isFinite(h.ember) ? h.ember : 0; for (const [k, n] of Object.entries(temper)) if (!SLOTS.includes(k as SlotId)) for (let i = 0; i < n; i++) ember += temperEmber(i) / 2;
  const PRICE: Record<string, number> = { magic: 1, rare: 3, legendary: 25, set: 25 }; for (const i of loose) ember += (PRICE[i.quality] ?? 1) * lvK(i.ilvl);
  if (version < 2) { const gem = (t: number): number => 4 * 2 ** t; for (const i of [...Object.values(worn), ...loose]) ember += 8 * lvK(i.ilvl) * (i.reforges ?? 0); for (const i of loose) for (const g of i.sockets ?? []) if (g) ember += gem(g.tier); for (const [k, n] of Object.entries((raw.gems ?? {}) as Record<string, number>)) ember += gem(Number(k.split(':')[1]) || 0) * n; ember += Math.min(Number(raw.gold ?? 0) / 40, 100 * lvK(h.level)); }
  h.ember = Math.round(ember); if (Object.keys(worn).length) fit(sim, before(sim, version, worn, temper, codex)); for (const k of Object.keys(h.seen)) if (/^(leg|suit):/.test(k)) delete h.seen[k]; h.seen[NOTE] = true; h.gearVer++;
}
/** 立着：还没给他看过那张一次性的说明 */
export const NOTE = 'note:gear';
