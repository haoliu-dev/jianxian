/**
 * 行囊里的一切操作：拆解、强化、万宝录、道行、整理。UI 只调用这里：每个操作返回 {ok:true,...} 或 {ok:false, reason}（reason 可直接显示）。
 * 所有操作先校验再扣费，失败不产生任何改变；涉及已穿戴物品时自动重算角色。余烬是唯一的材料。
 */
import type { ItemInstance, ItemQuality, ItemSlot, ParagonDef, SlotId } from '../data/types';
import { SLOTS } from '../data/types';
import { MAX_LEVEL } from '../data/curves';
import { DB, need } from '../data/registry';
import { TEMPER, temperCapAt, temperK } from '../data/loot_tables';
import { refreshHero, type Hero } from './hero';
import { compareItem, evaluate, fitsClass, statLines, withEquip, type Power } from './itemeval';
import { dissolve, emberOf } from './loot';
import { judgeOf } from './switch';
import type { Sim } from './sim';

export type ItemRef = { at: 'bag'; i: number } | { at: 'equip'; slot: SlotId };
export type Result<T = object> = ({ ok: true } & T) | { ok: false; reason: string };
/** 折算件碰不得时的话 */
export const LENT = '从别派那身折来的，不能拿下来';
/** 折算件被换下时，取回本派原来在这个部位的那件 */
export function unshelf(h: Hero, slot: SlotId): ItemInstance | null { const it = h.shelf[slot] ?? null; delete h.shelf[slot]; return it && it.uid !== 0 ? it : null; }
const no = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });
const ORDER: ItemQuality[] = ['magic', 'rare', 'legendary', 'set'];

export function getItem(sim: Sim, r: ItemRef): ItemInstance | null { const h = sim.hero; return (r.at === 'equip' ? h.equip[r.slot] : h.bag[r.i]) ?? null; }
function setItem(sim: Sim, r: ItemRef, it: ItemInstance | null): void { const h = sim.hero; if (r.at === 'equip') { if (it) h.equip[r.slot] = it; else delete h.equip[r.slot]; } else h.bag[r.i] = it; changed(sim, r); }
function changed(sim: Sim, r: ItemRef): void { sim.hero.gearVer++; if (r.at === 'equip') { refreshHero(sim); sim.bus.emit('player:loadout', { reason: 'equip' }); } }
export const slotOf = (it: ItemInstance): ItemSlot => need(DB.itemBases, it.base).slot;
const lack = (sim: Sim, n: number): string | null => (n > sim.hero.ember ? `还差 ${Math.ceil(n - sim.hero.ember)} 余烬` : null);

// ───── 拆解：得余烬，仙器能力自动录入万宝录；关行囊之前可撤回 ─────
interface Undo { it: ItemInstance; ember: number; codex?: number | null }
const undos = new WeakMap<Sim, Undo[]>();
/** 拆掉行囊第 i 格。返回是否录入（或更新）了万宝录。 */
function scrap(sim: Sim, i: number): { ember: number; codex: boolean } {
  const h = sim.hero, it = h.bag[i]!, id = it.legendary, was = id ? h.codex[id] : undefined; h.bag[i] = null; const ember = dissolve(sim, it), codex = !!id && h.codex[id] !== was; let l = undos.get(sim); if (!l) undos.set(sim, (l = [])); l.push({ it, ember, ...(codex ? { codex: was ?? null } : {}) }); return { ember, codex };
}
export function salvage(sim: Sim, r: ItemRef): Result<{ ember: number; codex: boolean }> { const it = getItem(sim, r); if (!it) return no('没有物品'); if (it.locked) return no('物品已上锁'); if (r.at === 'equip') return no('请先卸下'); const got = scrap(sim, r.i); changed(sim, r); sim.bus.emit('item:salvage', { count: 1 }); return { ok: true, ...got }; }
export interface SalvagePlan { items: { i: number; uid: number; ember: number; reason: string }[]; ember: number }
/** 哪些可拆、为什么、共得多少。 */
export function salvagePlan(sim: Sim): SalvagePlan { const items = sim.hero.bag.flatMap((it, i) => { const c = it && compareItem(judgeOf(sim, it), it); return it && c?.salvageable ? [{ i, uid: it.uid, ember: emberOf(it), reason: c.reason }] : []; }); return { items, ember: items.reduce((a, x) => a + x.ember, 0) }; }
export function salvageAll(sim: Sim): Result<{ count: number; ember: number; codex: string[] }> { const { items } = salvagePlan(sim); if (!items.length) return no('没有可拆的'); const codex: string[] = []; let ember = 0; for (const { i } of items) { const id = sim.hero.bag[i]!.legendary, got = scrap(sim, i); ember += got.ember; if (got.codex) codex.push(id!); } sim.hero.gearVer++; sim.bus.emit('item:salvage', { count: items.length }); return { ok: true, count: items.length, ember, codex }; }
/** 本次开行囊以来拆掉的；没有则 null。blocked 是撤不回的缘由。 */
export function undoInfo(sim: Sim): { count: number; ember: number; blocked: string | null } | null { const l = undos.get(sim); if (!l?.length) return null; const ember = l.reduce((a, x) => a + x.ember, 0); return { count: l.length, ember, blocked: sim.hero.ember < ember ? '拆得的余烬已经花掉了' : sim.hero.bag.filter((x) => !x).length < l.length ? '行囊放不下' : null }; }
/** 全部撤回：物归行囊的空格，退还余烬，万宝录复原。 */
export function undoSalvage(sim: Sim): Result<{ count: number }> {
  const l = undos.get(sim), info = undoInfo(sim); if (!l || !info) return no('没有可撤回的'); if (info.blocked) return no(info.blocked); const h = sim.hero;
  for (const u of l.reverse()) { h.bag[h.bag.indexOf(null)] = u.it; h.ember -= u.ember; const id = u.it.legendary; if (u.codex === undefined || !id) continue; if (u.codex === null) { delete h.codex[id]; h.codexActive = h.codexActive.map((x) => (x === id ? null : x)); } else h.codex[id] = u.codex; } sim.count('salvage', -l.length); undos.delete(sim); refreshHero(sim); return { ok: true, count: info.count };
}
/** 关闭行囊时调用，之后不能再撤回。 */
export const endSalvage = (sim: Sim): void => { undos.delete(sim); };
export function toggleLock(sim: Sim, r: ItemRef): boolean { const it = getItem(sim, r); if (!it || it.lent) return false; it.locked = !it.locked; return it.locked; }

// ───── 强化：跟部位不跟装备，只花余烬 ─────
/** 满级后不设上限：余烬越往上越贵，花到哪儿算哪儿，永远用得上。 */
export const temperCap = (sim: Sim): number => (sim.hero.level >= MAX_LEVEL ? Infinity : temperCapAt(sim.hero.level, Math.floor((sim.hero.stats.rift_best ?? 0) / 5)));
const levelOf = (sim: Sim, slot: SlotId): number => sim.hero.temper[slot] ?? 0;
/** 从 n 级强化到下一级的余烬；过了 25 级（升级能给的上限）每级再贵一成半。 */
export const temperEmber = (n: number): number => Math.round(5 * (1 + n / 3.5) * (1 + n * 0.12) * 1.15 ** Math.max(0, n - 25));
const temperBar = (sim: Sim, slot: SlotId): string | null => !sim.hero.equip[slot] ? '此处没有装备' : levelOf(sim, slot) >= temperCap(sim) ? '已到上限' : lack(sim, temperEmber(levelOf(sim, slot)));
const rise = (sim: Sim, from: Power, temper: Partial<Record<SlotId, number>>): Power => { const e = evaluate(withEquip(sim, {}, temper)); return { damage: e.damage / from.damage - 1, toughness: e.toughness / from.toughness - 1 }; };
export interface TemperView {
  slot: SlotId; level: number; cap: number; ember: number; blocked: string | null;
  /** 现在的主、副属性加成 */
  mainPct: number; subPct: number;
  /** 副属性下一档在第几级、还差几级；到顶为 0 */
  nextAt: number; toNext: number;
  /** 再强化一级：主属性变成多少、涨多少，角色总伤害与坚韧涨多少 */
  mainText: string; mainDeltaText: string; damage: number; toughness: number;
}
export function temperView(sim: Sim, slot: SlotId): TemperView {
  const n = levelOf(sim, slot), cap = temperCap(sim), K = temperK(n), at = (Math.floor(n / TEMPER.every) + 1) * TEMPER.every, it = sim.hero.equip[slot], open = !!it && n < cap, v = withEquip(sim, {}, { [slot]: n + 1 }), a = open ? statLines(sim, it, slot)[0]! : null, b = open ? statLines(v, it, slot)[0]! : null, up = open ? rise(sim, evaluate(withEquip(sim, {})), { [slot]: n + 1 }) : { damage: 0, toughness: 0 };
  return { slot, level: n, cap, ember: temperEmber(n), blocked: temperBar(sim, slot), mainPct: K.main - 1, subPct: K.sub - 1, nextAt: at <= cap ? at : 0, toNext: at <= cap ? at - n : 0, mainText: b?.text ?? '', mainDeltaText: a && b ? '▲' + (a.id === 'weapon' ? Math.max(1, Math.round(b.value - a.value)).toLocaleString('zh-CN') : ((b.value - a.value) * 100).toFixed(1) + '%') : '', ...up };
}
export function temper(sim: Sim, slot: SlotId): Result<{ level: number }> { const bad = temperBar(sim, slot); if (bad) return no(bad); const n = levelOf(sim, slot); sim.hero.ember -= temperEmber(n); sim.hero.temper[slot] = n + 1; refreshHero(sim); sim.count('temper'); sim.bus.emit('item:craft', { quality: sim.hero.equip[slot]!.quality }); return { ok: true, level: n + 1 }; }
/** 有没有哪处强化得起：最便宜的一处。 */
export function temperReady(sim: Sim): SlotId | null { let best: SlotId | null = null; for (const s of SLOTS) if (!temperBar(sim, s) && (!best || levelOf(sim, s) < levelOf(sim, best))) best = s; return best; }
/** 一处都强化不了时，差的是什么：说最便宜那一处 */
export function temperWhy(sim: Sim): string { const l = SLOTS.filter((s) => sim.hero.equip[s] && levelOf(sim, s) < temperCap(sim)).map((s) => temperEmber(levelOf(sim, s))); return l.length ? lack(sim, Math.min(...l)) ?? '' : Object.keys(sim.hero.equip).length ? `各处都已到上限 +${temperCap(sim)}，升级或再过一道守关，上限会涨` : '身上没有装备'; }
/** 余烬该花在哪：每次挑「到下一档为止，每点余烬涨得最多」的部位。只推演，不动手。 */
function spread(sim: Sim): { count: number; ember: number; levels: Partial<Record<SlotId, number>> } {
  const cap = temperCap(sim), lv: Partial<Record<SlotId, number>> = {}, at = (s: SlotId): number => lv[s] ?? levelOf(sim, s), slots = SLOTS.filter((s) => sim.hero.equip[s]); let left = sim.hero.ember, count = 0; if (!slots.some((s) => at(s) < cap && temperEmber(at(s)) <= left)) return { count, ember: 0, levels: lv };
  const now = evaluate(withEquip(sim, {})), worth = (s: SlotId): number => { const n = at(s); if (n >= cap) return -1; const to = Math.min(cap, (Math.floor(n / TEMPER.every) + 1) * TEMPER.every); let c = 0; for (let k = n; k < to; k++) c += temperEmber(k); const a = n === levelOf(sim, s) ? { damage: 0, toughness: 0 } : rise(sim, now, { [s]: n }), b = rise(sim, now, { [s]: to }); return ((b.damage - a.damage) * 1.2 + b.toughness - a.toughness + 1e-6) / c; };
  const w = new Map(slots.map((s) => [s, worth(s)])); for (;;) { let best: SlotId | null = null; for (const s of slots) if (at(s) < cap && temperEmber(at(s)) <= left && (!best || w.get(s)! > w.get(best)!)) best = s; if (!best) break; left -= temperEmber(at(best)); lv[best] = at(best) + 1; count++; if (lv[best]! % TEMPER.every === 0) w.set(best, worth(best)); } return { count, ember: sim.hero.ember - left, levels: lv };
}
export function temperAllView(sim: Sim): ReturnType<typeof spread> & Power { const p = spread(sim); return { ...p, ...(p.count ? rise(sim, evaluate(withEquip(sim, {})), p.levels) : { damage: 0, toughness: 0 }) }; }
/** 一键强化：直到余烬用尽。 */
export function temperAll(sim: Sim): Result<{ count: number }> { const p = spread(sim); if (!p.count) return no(temperWhy(sim)); sim.hero.ember -= p.ember; Object.assign(sim.hero.temper, p.levels); refreshHero(sim); sim.count('temper', p.count); sim.bus.emit('item:craft', { quality: null }); return { ok: true, count: p.count }; }

// ───── 万宝录：拆仙器自动录入，兵器/防具/佩饰各启用一条 ─────
export const CODEX_SLOTS = [{ name: '兵器', slots: ['weapon', 'offhand'] }, { name: '防具', slots: ['head', 'chest', 'bracer', 'belt', 'boots'] }, { name: '佩饰', slots: ['amulet', 'ring'] }] as const satisfies readonly { name: string; slots: readonly ItemSlot[] }[];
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
export function moveItem(sim: Sim, a: ItemRef, b: ItemRef): Result { const x = getItem(sim, a), y = getItem(sim, b); if (!x) return no('没有物品'); if (x.lent || (a.at === 'equip' && y?.lent)) return no(LENT); const fits = (it: ItemInstance | null, r: ItemRef): string | null => { if (!it || r.at !== 'equip') return null; const d = need(DB.itemBases, it.base); if (!fitsClass(it, sim.hero.cls)) return '非本门之物'; return (r.slot.startsWith('ring') ? 'ring' : r.slot) === d.slot ? null : '部位不符'; }; const bad = fits(x, b) ?? fits(y, a); if (bad) return no(bad); x.isNew = false; setItem(sim, a, y?.lent && b.at === 'equip' ? unshelf(sim.hero, b.slot) : y); setItem(sim, b, x); if (b.at === 'equip') sim.bus.emit('item:equip', { slot: b.slot, quality: x.quality }); return { ok: true }; }
