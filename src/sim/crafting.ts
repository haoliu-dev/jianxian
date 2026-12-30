/**
 * 锻造与经济的命令接口。UI 只调用这里：每个操作返回 {ok:true,...} 或 {ok:false, reason}（reason 可直接显示）。
 * 所有操作先校验再扣费，失败不产生任何改变；涉及已穿戴物品时自动重算角色。价格用 xxxCost 查询。
 */
import type { ItemInstance, ItemQuality, ItemSlot, ParagonDef, RolledAffix, SlotId } from '../data/types';
import { SLOTS } from '../data/types';
import { DB, need } from '../data/registry';
import { SOCKET_CAP, temperCapAt, temperMods } from '../data/loot_tables';
import { ANCIENT, affixPool, rollAffix } from './itemgen';
import { refreshHero } from './hero';
import { addGem, dissolve, popGems } from './loot';
import type { Sim } from './sim';

export type ItemRef = { at: 'bag'; i: number } | { at: 'equip'; slot: SlotId };
/** 灵石与余烬是仅有的两种花费。 */
export type Cost = { gold?: number; ember?: number };
export type Result<T = object> = ({ ok: true } & T) | { ok: false; reason: string };
const no = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });
const ORDER: ItemQuality[] = ['magic', 'rare', 'legendary', 'set'];

// ───── 存取与支付 ─────
export function getItem(sim: Sim, r: ItemRef): ItemInstance | null { const h = sim.hero; return (r.at === 'equip' ? h.equip[r.slot] : h.bag[r.i]) ?? null; }
function setItem(sim: Sim, r: ItemRef, it: ItemInstance | null): void { const h = sim.hero; if (r.at === 'equip') { if (it) h.equip[r.slot] = it; else delete h.equip[r.slot]; } else h.bag[r.i] = it; changed(sim, r); }
function changed(sim: Sim, r: ItemRef): void { sim.hero.gearVer++; if (r.at === 'equip') { refreshHero(sim); sim.bus.emit('player:loadout', { reason: 'equip' }); } }
export const slotOf = (it: ItemInstance): ItemSlot => need(DB.itemBases, it.base).slot;
export function lacking(sim: Sim, c: Cost): string | null { const h = sim.hero, e = (c.ember ?? 0) - h.ember, g = (c.gold ?? 0) - h.gold; return e > 0 || g > 0 ? `还差 ${[e > 0 ? `${Math.ceil(e)} 余烬` : '', g > 0 ? `${Math.ceil(g)} 灵石` : ''].filter(Boolean).join('、')}` : null; }
function pay(sim: Sim, c: Cost): void { sim.hero.gold -= c.gold ?? 0; sim.hero.ember -= c.ember ?? 0; }
const lvK = (lv: number): number => 1 + lv / 12;

// ───── 分解 ─────
export function salvage(sim: Sim, r: ItemRef): Result<{ ember: number }> { const it = getItem(sim, r); if (!it) return no('没有物品'); if (it.locked) return no('物品已上锁'); if (r.at === 'equip') return no('请先卸下'); setItem(sim, r, null); const ember = dissolve(sim, it); sim.bus.emit('item:salvage', { count: 1 }); return { ok: true, ember }; }
export function toggleLock(sim: Sim, r: ItemRef): boolean { const it = getItem(sim, r); if (!it) return false; it.locked = !it.locked; return it.locked; }

// ───── 强化：稳定进阶线。跟部位不跟装备 ─────
export const temperCap = (sim: Sim): number => temperCapAt(sim.hero.level);
/** 下一级的花费。 */
export function temperCost(sim: Sim, slot: SlotId): Cost { const n = sim.hero.temper[slot] ?? 0; return { ember: Math.round(5 * (1 + n / 3.5) * (1 + n * 0.12)), gold: Math.round(20 * Math.pow(1 + n / 3, 2)) }; }
export const temperText = (slot: SlotId, n: number): string => n <= 0 ? '未强化' : temperMods(slot, n).map((m) => `${{ weaponDamage: '兵刃伤害', damage: '伤害', maxLife: '气血', armor: '护甲' }[m.stat as 'damage']} +${Math.round(m.value * 1000) / 10}%`).join('，');
const temperBar = (sim: Sim, slot: SlotId): string | null => !sim.hero.equip[slot] ? '此处没有装备' : (sim.hero.temper[slot] ?? 0) >= temperCap(sim) ? '已到当前修为的上限' : lacking(sim, temperCost(sim, slot));
export function temper(sim: Sim, slot: SlotId): Result<{ level: number }> { const bad = temperBar(sim, slot); if (bad) return no(bad); pay(sim, temperCost(sim, slot)); const level = (sim.hero.temper[slot] ?? 0) + 1; sim.hero.temper[slot] = level; refreshHero(sim); sim.count('temper'); sim.bus.emit('item:craft', { kind: 'temper', quality: sim.hero.equip[slot]!.quality }); return { ok: true, level }; }
/** 当前强化得起的部位里最低的一个（兵刃优先）。 */
export function temperReady(sim: Sim): SlotId | null { let best: SlotId | null = null, bn = 1e9; for (const s of SLOTS) { const n = (sim.hero.temper[s] ?? 0) - (s === 'weapon' ? 1.5 : 0); if (n < bn && !temperBar(sim, s)) { bn = n; best = s; } } return best; }
/** 一处都强化不了时，差的是什么：说最便宜那一处 */
export function temperWhy(sim: Sim): string { let best: Cost | null = null; for (const s of SLOTS) { if (!sim.hero.equip[s] || (sim.hero.temper[s] ?? 0) >= temperCap(sim)) continue; const c = temperCost(sim, s); if (!best || c.ember! < best.ember!) best = c; } return best ? lacking(sim, best) ?? '' : Object.keys(sim.hero.equip).length ? `各处都已强化到上限 +${temperCap(sim)}，升级后上限会涨` : '身上没有装备'; }
/** 一键强化：由低到高直到钱料用尽。 */
export function temperAll(sim: Sim): Result<{ count: number }> { let count = 0; for (let s = temperReady(sim); s && count < 999; s = temperReady(sim)) { pay(sim, temperCost(sim, s)); sim.hero.temper[s] = (sim.hero.temper[s] ?? 0) + 1; count++; } if (!count) return no(temperWhy(sim)); refreshHero(sim); sim.count('temper', count); sim.bus.emit('item:craft', { kind: 'temper', quality: null }); return { ok: true, count }; }

// ───── 洗炼：一件物品只能洗同一条词缀；付费后从「原词缀 + 2 候选」中挑一 ─────
export function reforgeCost(it: ItemInstance): Cost { const n = it.reforges ?? 0, k = lvK(it.ilvl), hi = it.quality === 'legendary' || it.quality === 'set'; return { gold: Math.round(120 * k * k * Math.pow(1.25, Math.min(n, 14))), ember: Math.round((hi ? 14 : 8) * k) }; }
export function canReforge(it: ItemInstance, index: number): string | null { if (!it.affixes[index]) return '没有这条词缀'; if (it.quality !== 'rare' && it.quality !== 'legendary' && it.quality !== 'set') return '只有宝品以上可以洗炼'; const o = it.affixes.findIndex((a) => a.reforged); if (o >= 0 && o !== index) return '此物已洗炼过另一条词缀'; if (it.reforge) return '尚有未决的洗炼结果'; return null; }
export function reforge(sim: Sim, r: ItemRef, index: number): Result<{ options: RolledAffix[] }> {
  const it = getItem(sim, r); if (!it) return no('没有物品'); const bad = canReforge(it, index); if (bad) return no(bad); const c = reforgeCost(it), lack = lacking(sim, c); if (lack) return no(lack);
  const used = new Set(it.affixes.filter((_, i) => i !== index).map((a) => need(DB.affixes, a.id).group)); const pool = affixPool(slotOf(it), sim.hero.cls, used, it.ilvl); if (!pool.length) return no('没有可洗出的词缀');
  pay(sim, c); it.reforges = (it.reforges ?? 0) + 1; const options: RolledAffix[] = []; const k = it.ancient ? ANCIENT : 1; for (let i = 0; i < 2; i++) { const rest = pool.filter((p) => !options.some((o) => o.id === p.id)); if (rest.length) options.push({ ...rollAffix(sim.rng, sim.rng.weighted(rest, (a) => a.weight), it.ilvl, k), reforged: true }); }
  it.reforge = { index, options }; sim.bus.emit('item:craft', { kind: 'reforge', quality: it.quality }); return { ok: true, options };
}
/** choice：-1 保留原词缀，0/1 选候选。 */
export function reforgePick(sim: Sim, r: ItemRef, choice: number): Result { const it = getItem(sim, r), q = it?.reforge; if (!it || !q) return no('没有待定的洗炼'); const o = choice < 0 ? { ...it.affixes[q.index]!, reforged: true } : q.options[choice]; if (!o) return no('没有这个候选'); it.affixes[q.index] = o; delete it.reforge; changed(sim, r); return { ok: true }; }

// ───── 宝石 ─────
export const gemKey = (gem: string, tier: number): string => `${gem}:${tier}`;
export const gemCount = (sim: Sim, gem: string, tier: number): number => sim.hero.gems[gemKey(gem, tier)] ?? 0;
export function drillCost(it: ItemInstance): Cost { const k = lvK(it.ilvl); return { gold: Math.round(500 * k * k), ember: Math.round(20 * k * (1 + (it.sockets?.length ?? 0))) }; }
/** 开孔，至部位上限。 */
export function drill(sim: Sim, r: ItemRef): Result { const it = getItem(sim, r); if (!it) return no('没有物品'); if ((it.sockets?.length ?? 0) >= (SOCKET_CAP[slotOf(it)] ?? 0)) return no('此物不能再开孔'); const c = drillCost(it), lack = lacking(sim, c); if (lack) return no(lack); pay(sim, c); (it.sockets ??= []).push(null); sim.bus.emit('item:craft', { kind: 'socket', quality: it.quality }); return { ok: true }; }
/** 镶嵌；原有宝石退回宝石囊。 */
export function socket(sim: Sim, r: ItemRef, index: number, gem: string, tier = 0): Result {
  const it = getItem(sim, r); if (!it?.sockets || index < 0 || index >= it.sockets.length) return no('没有这个孔'); const h = sim.hero, slot = slotOf(it), d = DB.gems.get(gem);
  if (!d || gemCount(sim, gem, tier) < 1) return no('没有这颗宝石'); if (!d.effects.some((e) => e.slots.includes(slot))) return no('此宝石不能嵌入该部位'); const k = gemKey(gem, tier); if (--h.gems[k]! <= 0) delete h.gems[k];
  const old = it.sockets[index]; it.sockets[index] = { gem, tier }; if (old) addGem(sim, old.gem, old.tier); changed(sim, r); sim.count('sockets'); sim.bus.emit('item:craft', { kind: 'socket', quality: it.quality }); return { ok: true };
}
export function unsocket(sim: Sim, r: ItemRef, index: number): Result { const it = getItem(sim, r), g = it?.sockets?.[index]; if (!it || !g) return no('孔中没有宝石'); it.sockets![index] = null; addGem(sim, g.gem, g.tier); changed(sim, r); return { ok: true }; }
// ───── 万宝录：提取仙器能力，兵器/防具/佩饰各启用一条 ─────
export const CODEX_SLOTS = [{ name: '兵器', slots: ['weapon', 'offhand'] }, { name: '防具', slots: ['head', 'chest', 'bracer', 'belt', 'boots'] }, { name: '佩饰', slots: ['amulet', 'ring'] }] as const satisfies readonly { name: string; slots: readonly ItemSlot[] }[];
export const extractCost = (lv: number): Cost => ({ gold: Math.round(400 * lvK(lv) ** 2), ember: Math.round(40 * lvK(lv)) });
/** 销毁物品，录下其能力；已录过的只在 roll 更高时才可再录。 */
export function extract(sim: Sim, r: ItemRef): Result<{ id: string; roll: number }> { const it = getItem(sim, r); if (!it?.legendary) return no('只有仙器可以提取'); if (it.locked) return no('物品已上锁'); if (r.at === 'equip') return no('请先卸下'); const h = sim.hero, id = it.legendary, roll = it.roll ?? 0; if (id in h.codex && h.codex[id]! >= roll) return no('万宝录中已有更好的一份'); const c = extractCost(it.ilvl), lack = lacking(sim, c); if (lack) return no(lack); pay(sim, c); popGems(sim, it); setItem(sim, r, null); h.codex[id] = roll; if (h.codexActive.includes(id)) refreshHero(sim); sim.count('extracts'); sim.bus.emit('item:craft', { kind: 'extract', quality: 'legendary' }); return { ok: true, id, roll }; }
export function setCodex(sim: Sim, slot: number, id: string | null): Result { const h = sim.hero, s = CODEX_SLOTS[slot]; if (!s) return no('没有这个位置'); if (id !== null) { const l = DB.legendaries.get(id); if (!l || !(id in h.codex)) return no('尚未录入'); if ((l.cls && l.cls !== h.cls) || l.notFor?.includes(h.cls)) return no('非本门之物'); if (!(s.slots as readonly ItemSlot[]).includes(need(DB.itemBases, l.base).slot)) return no(`此位只容${s.name}`); } h.codexActive[slot] = id; refreshHero(sim); sim.bus.emit('player:loadout', { reason: 'equip' }); return { ok: true }; }

// ───── 道行（60 级后）：每级一点，四系轮流得点 ─────
export const PARAGON_GROUPS: readonly ParagonDef['group'][] = ['offense', 'defense', 'utility', 'resource'];
export function paragonPoints(sim: Sim, g: ParagonDef['group']): { total: number; free: number } { const h = sim.hero, i = PARAGON_GROUPS.indexOf(g), total = Math.floor((h.paragonLevel + 3 - i) / 4); let used = 0; for (const p of DB.paragon.values()) if (p.group === g) used += h.paragon[p.id] ?? 0; return { total, free: total - used }; }
export function spendParagon(sim: Sim, id: string, n = 1): Result<{ added: number }> { const p = DB.paragon.get(id); if (!p) return no('没有这条道行'); const h = sim.hero, cur = h.paragon[id] ?? 0, add = Math.min(n, paragonPoints(sim, p.group).free, p.max - cur); if (add <= 0) return no(cur >= p.max ? '已至圆满' : '道行点不足'); h.paragon[id] = cur + add; refreshHero(sim); return { ok: true, added: add }; }
export function resetParagon(sim: Sim, g?: ParagonDef['group']): void { for (const p of DB.paragon.values()) if (!g || p.group === g) delete sim.hero.paragon[p.id]; refreshHero(sim); }

// ───── 行囊整理（UI 命令） ─────
const SLOT_ORDER: ItemSlot[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring'];
/** 按品质→部位→物等排序。 */
export function sortItems(sim: Sim): void { const l = sim.hero.bag, part = l.filter((x): x is ItemInstance => !!x).sort((a, b) => ORDER.indexOf(b.quality) - ORDER.indexOf(a.quality) || Number(!!b.ancient) - Number(!!a.ancient) || SLOT_ORDER.indexOf(slotOf(a)) - SLOT_ORDER.indexOf(slotOf(b)) || b.ilvl - a.ilvl || a.uid - b.uid); for (let i = 0; i < l.length; i++) l[i] = part[i] ?? null; }
/** 两处互换（行囊/已穿戴）。放进装备位时校验部位与门派。 */
export function moveItem(sim: Sim, a: ItemRef, b: ItemRef): Result { const x = getItem(sim, a), y = getItem(sim, b); if (!x) return no('没有物品'); const fits = (it: ItemInstance | null, r: ItemRef): string | null => { if (!it || r.at !== 'equip') return null; const d = need(DB.itemBases, it.base); if (d.cls && d.cls !== sim.hero.cls) return '非本门之物'; return (r.slot.startsWith('ring') ? 'ring' : r.slot) === d.slot ? null : '部位不符'; }; const bad = fits(x, b) ?? fits(y, a); if (bad) return no(bad); x.isNew = false; setItem(sim, a, y); setItem(sim, b, x); if (b.at === 'equip') sim.bus.emit('item:equip', { slot: b.slot, quality: x.quality }); return { ok: true }; }
