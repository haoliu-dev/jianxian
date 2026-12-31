/**
 * 旧存档（版本 1）换算：三十多种词条、固有属性、护甲值、宝石、洗炼、灵石并成九种属性与一种余烬。
 * 做法：先按旧规则算出这身装备原来的伤害与坚韧，再把每件折成新样式，最后微调身上几件的数值，使角色强弱不变。
 */
import { MAINS, SUBS, type AttrId } from '../data/attrs';
import type { ItemInstance, ItemSlot, RolledAffix, SlotId, StatId, StatMod } from '../data/types';
import { QUALITY_NAME } from '../data/types';
import { weaponLevel } from '../data/curves';
import { DB } from '../data/registry';
import { evaluate, withEquip, type Power } from './itemeval';
import { ANCIENT, SUB_COUNT, attrAt, mainK, subPool } from './itemgen';
import { setPower } from './powers';
import type { Sim } from './sim';

interface OldAffix { id: string; value: number; min: number; max: number }
interface OldItem extends Omit<ItemInstance, 'affixes' | 'main'> { affixes: OldAffix[]; armor?: number; implicits?: StatMod[]; sockets?: ({ gem: string; tier: number } | null)[]; reforge?: unknown; reforges?: number }
type Mod = [AttrId, StatId | 'main' | 'vit' | 'lifeOnHit', ('inc' | 'flat')?];
const OLD: Record<string, Mod> = {
  main: ['atk', 'damage'], damage: ['atk', 'damage'], elite: ['atk', 'dmgVsElite'], cc_dmg: ['atk', 'dmgVsCC'], low_dmg: ['atk', 'dmgVsLowLife'], area: ['atk', 'areaSize'], d_phys: ['atk', 'dmg:physical'], d_fire: ['atk', 'dmg:fire'], d_lightning: ['atk', 'dmg:lightning'], d_cold: ['atk', 'dmg:cold'], d_holy: ['atk', 'dmg:holy'],
  t_primary: ['atk', 'tag:primary'], t_core: ['atk', 'tag:core'], t_ult: ['atk', 'tag:ultimate'], t_mob: ['atk', 'tag:mobility'], t_sword: ['atk', 'tag:core'], t_melee: ['atk', 'tag:core'], t_zone: ['atk', 'tag:core'], m_dmg: ['atk', 'minionDamage'], m_speed: ['atk', 'minionSpeed'],
  vit: ['life', 'maxLife'], life_pct: ['life', 'maxLife', 'inc'], life_kill: ['life', 'lifeOnKill'], armor: ['life', 'armor'], res_all: ['life', 'resAll'], block: ['life', 'blockChance'], dodge: ['life', 'dodgeChance'], red_elite: ['life', 'eliteReduction'], shield: ['life', 'shieldPower'],
  crit: ['crit', 'critChance'], critdmg: ['critdmg', 'critDamage'], aspd: ['aspd', 'attackSpeed', 'inc'], cdr: ['cdr', 'cooldown'], dodge_cd: ['cdr', 'cooldown'], surge: ['surge', 'momentumGain'], cost: ['surge', 'resourceCost'], gain: ['surge', 'resourceGain'], res_regen: ['surge', 'resourceRegen'], res_crit: ['surge', 'resourceOnCrit'],
  life_hit: ['mastery', 'lifeOnHit'], dot: ['mastery', 'dotDamage'], thorns: ['mastery', 'thorns'], move: ['move', 'moveSpeed', 'inc'],
};
/** 更早删掉的单招词条 s_<招式>：护身招归冷却，其余归攻击。 */
const oldOf = (id: string): Mod | undefined => (id.startsWith('s_') ? (DB.skills.get(id.slice(2))?.category === 'guard' ? OLD.cdr : OLD.t_core) : OLD[id]);
type G = [ItemSlot[], string, number, number, ('inc' | 'flat')?];
const HAND: ItemSlot[] = ['weapon', 'offhand'], HEAD: ItemSlot[] = ['head'], CHEST: ItemSlot[] = ['chest'], JEWEL: ItemSlot[] = ['amulet', 'ring'];
const GEMS: Record<string, G[]> = {
  gem_fire: [[HAND, 'damage', 0.02, 0.14], [HEAD, 'dmg:fire', 0.03, 0.2], [CHEST, 'thorns', 10, 3000], [JEWEL, 'dmgVsElite', 0.02, 0.12]], gem_ice: [[HAND, 'critDamage', 0.06, 0.45], [HEAD, 'cooldown', 0.02, 0.1], [CHEST, 'maxLife', 0.03, 0.14, 'inc'], [JEWEL, 'resAll', 0.015, 0.07]],
  gem_thunder: [[HAND, 'attackSpeed', 0.02, 0.09, 'inc'], [HEAD, 'critChance', 0.01, 0.05], [CHEST, 'dodgeChance', 0.01, 0.06], [JEWEL, 'critDamage', 0.04, 0.25]], gem_jade: [[HAND, 'lifeOnHit', 1, 22], [HEAD, 'lifeOnKill', 3, 70], [CHEST, 'vit', 3, 50], [JEWEL, 'shieldPower', 0.05, 0.4]], gem_gold: [[HAND, 'main', 4, 95], [HEAD, 'areaSize', 0.02, 0.12], [CHEST, 'armor', 8, 280], [JEWEL, 'resourceCost', 0.02, 0.09]],
};
const lvK = (lv: number): number => 1 + lv / 12, slotOf = (it: OldItem): ItemSlot => DB.itemBases.get(it.base)!.slot;

/** 这一处原来给的全部属性；道基、体魄单列。 */
function given(it: OldItem, slot: SlotId, n: number): { mods: StatMod[]; main: number; vit: number } {
  const mods: StatMod[] = []; let main = 0, vit = 0; const put = (stat: string, value: number, kind?: StatMod['kind']): void => { if (stat === 'main') main += value; else if (stat === 'vit') vit += value; else if (stat === 'lifeOnHit') mods.push({ stat: 'lifeRegen', value: value * 2 }); /* 旧的击中回复按每秒两下折 */ else mods.push({ stat: stat as StatId, value, ...(kind ? { kind } : {}) }); };
  if (n && slot !== 'weapon') { if (/offhand|amulet|ring/.test(slot)) put('damage', n * 0.01); else { put('maxLife', n * 0.006, 'inc'); put('armor', n * 0.006, 'inc'); } } if (it.armor) put('armor', it.armor); for (const i of it.implicits ?? []) put(i.stat, i.value, i.kind);
  for (const a of it.affixes) { const o = oldOf(a.id); if (o) put(a.id === 'main' || a.id === 'vit' ? a.id : o[1], a.value, o[2]); } for (const g of it.sockets ?? []) { const e = g && GEMS[g.gem]?.find((x) => x[0].includes(slotOf(it))); if (e) put(e[1], e[2] + (e[3] - e[2]) * Math.pow(g!.tier / 7, 1.45), e[4]); } return { mods, main, vit };
}
/** 按旧规则算这身原来的伤害与坚韧：在替身上把装备给的属性换回旧的。 */
function before(sim: Sim, old: Partial<Record<SlotId, OldItem>>): Power {
  const h = sim.hero, v = withEquip(sim, {}), a = v.player, s = a.stats; let main = 10 + h.level * 3, vit = 0;
  for (const [slot, it] of Object.entries(old) as [SlotId, OldItem][]) { const g = given(it, slot, h.temper[slot] ?? 0); main += g.main; vit += g.vit; setPower(a, 'gear:' + slot, { mods: g.mods }); }
  const P = h.paragon, more: StatMod[] = [...DB.paragon.values()].filter((p) => P[p.id] && !['dx_main', 'dx_vit', 'dx_loh'].includes(p.id)).map((p) => ({ stat: p.stat, value: p.per * P[p.id]!, ...(p.kind ? { kind: p.kind } : {}) })); main += 5 * (P.dx_main ?? 0); vit += 4 * (P.dx_vit ?? 0); if (P.dx_loh) more.push({ stat: 'lifeRegen', value: 4 * P.dx_loh }); setPower(a, 'paragon', { mods: more });
  const w = old.weapon?.damage, avg = w ? ((w[0] + w[1]) / 2) * (1 + 0.03 * (h.temper.weapon ?? 0)) : 8; s.setBase('weaponDamage', avg * (1 + main * 0.002)); s.setBase('maxLife', 110 + (h.level - 1) * 26 + vit * 10); s.setBase('armor', 10 + h.level * 5); return evaluate(v);
}
const place = (a: OldAffix): number => { const q = (Math.abs(a.value) - Math.abs(a.min)) / (Math.abs(a.max) - Math.abs(a.min)); return Number.isFinite(q) ? Math.min(1, Math.max(0, q)) : 0.5; };
/** 折成新样式：旧词条归到继任的属性，掷得好的仍然好；不够的按该部位可出的补齐。 */
function convert(o: OldItem): ItemInstance {
  const slot = slotOf(o), L = o.legendary ? DB.legendaries.get(o.legendary) : undefined, forced = L?.affixes ?? DB.sets.get(o.set ?? '')?.pieces.find((p) => p.id === o.setPiece)?.affixes ?? [], q = new Map<AttrId, number>(); for (const a of o.affixes) { const t = oldOf(a.id)?.[0]; if (t) q.set(t, Math.max(q.get(t) ?? 0, place(a))); }
  const it: ItemInstance = { uid: o.uid, base: o.base, quality: QUALITY_NAME[o.quality] ? o.quality : 'magic', ilvl: o.ilvl, name: o.name, affixes: [] }; for (const k of ['ancient', 'roll', 'set', 'setPiece', 'isNew', 'locked'] as const) if (o[k] !== undefined) (it as unknown as Record<string, unknown>)[k] = o[k]; if (L) it.legendary = L.id;
  if (o.damage) it.damage = o.damage.map((d) => Math.max(1, Math.round(d * weaponLevel(o.ilvl)))) as [number, number]; const mains = MAINS[slot], main = mains.length ? [...forced, ...q.keys()].find((a) => mains.includes(a)) ?? mains[o.uid % mains.length]! : undefined; if (main) it.main = attrAt(main, true, o.ilvl, q.get(main) ?? 0.5, mainK(it));
  const k = o.ancient ? ANCIENT : 1; for (const a of [...forced, ...q.keys()]) if (it.affixes.length < SUB_COUNT[it.quality] && a !== main && SUBS[slot].includes(a) && !it.affixes.some((x) => x.id === a)) it.affixes.push(attrAt(a, false, o.ilvl, q.get(a) ?? 0.5, k));
  while (it.affixes.length < SUB_COUNT[it.quality]) { const pool = subPool(slot, main, it.affixes); it.affixes.push(attrAt(pool[(o.uid + it.affixes.length) % pool.length]!, false, o.ilvl, 0.5, k)); } return it;
}
const HURT = new Set<AttrId>(['atk', 'crit', 'critdmg', 'aspd']), LIVE = new Set<AttrId>(['life']);
/** 在区间里挪动身上几件的数值，使伤害与坚韧对上原来的；区间不够，余下的摊给兵刃伤害与气血。 */
function fit(sim: Sim, goal: Power): void {
  const worn = Object.values(sim.hero.equip), all = worn.flatMap((i) => (i.main ? [i.main, ...i.affixes] : i.affixes)), now = (): Power => evaluate(withEquip(sim, {})), lines = (g: Set<AttrId>): RolledAffix[] => all.filter((a) => g.has(a.id));
  const slide = (l: RolledAffix[], k: keyof Power): void => { let lo = 0, hi = 1; for (let i = 0; i < 9; i++) { const q = (lo + hi) / 2; for (const a of l) a.value = Math.round((a.min + (a.max - a.min) * q) * 1000) / 1000; if (now()[k] < goal[k]) lo = q; else hi = q; } };
  for (let i = 0; i < 2; i++) { slide(lines(LIVE), 'toughness'); slide(lines(HURT), 'damage'); }
  const w = sim.hero.equip.weapon?.damage; if (w) { const k = goal.damage / now().damage; w[0] = Math.max(1, Math.round(w[0] * k)); w[1] = Math.max(1, Math.round(w[1] * k)); }
  const l = lines(LIVE); let lo = 0.3, hi = 3; const base = l.map((a) => a.value), set = (k: number): void => l.forEach((a, i) => { a.value = Math.round(base[i]! * k * 1000) / 1000; }); for (let i = 0; i < 10; i++) { const k = (lo + hi) / 2; set(k); if (now().toughness < goal.toughness) lo = k; else hi = k; } for (const a of l) { a.max = Math.max(a.max, a.value); a.min = Math.min(a.min, a.value); }
}
/** 把版本 1 的主角换算成现在的样子。raw 为存档里的原始数据。 */
export function migrate(sim: Sim, raw: Record<string, unknown>): void {
  const h = sim.hero, ok = (o: OldItem | null | undefined): o is OldItem => !!o && DB.itemBases.has(o.base), old: Partial<Record<SlotId, OldItem>> = {}, bag = (h.bag as unknown as (OldItem | null)[]); let ember = 0;
  const gem = (t: number): number => 4 * 2 ** t; for (const [k, v] of Object.entries(h.equip) as unknown as [SlotId, OldItem][]) { if (ok(v)) { old[k] = v; h.equip[k] = convert(v); } else delete h.equip[k]; }
  h.bag = bag.map((o) => { if (!ok(o)) return null; for (const g of o.sockets ?? []) if (g) ember += gem(g.tier); return convert(o); }); for (const o of [...Object.values(old), ...bag]) if (o?.reforges) ember += 8 * lvK(o.ilvl) * o.reforges;
  for (const [k, n] of Object.entries((raw.gems ?? {}) as Record<string, number>)) ember += gem(Number(k.split(':')[1]) || 0) * n; ember += Math.min(Number(raw.gold ?? 0) / 40, 100 * lvK(h.level)); h.ember = Math.round((Number.isFinite(h.ember) ? h.ember : 0) + ember);
  if (Object.keys(old).length) fit(sim, before(sim, old));
}
