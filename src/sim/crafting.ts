/**
 * 锻造与经济的命令接口。UI 只调用这里：每个操作返回 {ok:true,...} 或 {ok:false, reason}（reason 可直接显示）。
 * 所有操作先校验再扣费，失败不产生任何改变；涉及已穿戴物品时自动重算角色。价格用 xxxCost 查询。
 */
import type { GemInstance, ItemInstance, ItemQuality, ItemSlot, ParagonDef, RolledAffix, SlotId } from '../data/types';
import { DB, need } from '../data/registry';
import { GAMBLE, MATERIAL_NAME, SOCKET_CAP, gemUpgradeChance } from '../data/loot_tables';
import { ANCIENT, affixPool, ancientChance, legendaryPool, rollAffix, rollItem } from './itemgen';
import { refreshHero } from './hero';
import { spawnDrop } from './loot';
import type { Sim } from './sim';

export type ItemRef = { at: 'bag' | 'stash'; i: number } | { at: 'equip'; slot: SlotId };
export type Cost = { gold?: number; dust?: number; essence?: number; ember?: number };
export type Result<T = object> = ({ ok: true } & T) | { ok: false; reason: string };
const no = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });
const ORDER: ItemQuality[] = ['common', 'magic', 'rare', 'legendary', 'set'];

// ───── 存取与支付 ─────
export function getItem(sim: Sim, r: ItemRef): ItemInstance | null { const h = sim.hero; return (r.at === 'equip' ? h.equip[r.slot] : h[r.at][r.i]) ?? null; }
function setItem(sim: Sim, r: ItemRef, it: ItemInstance | null): void { const h = sim.hero; if (r.at === 'equip') { if (it) h.equip[r.slot] = it; else delete h.equip[r.slot]; } else h[r.at][r.i] = it; changed(sim, r); }
function changed(sim: Sim, r: ItemRef): void { if (r.at === 'equip') { refreshHero(sim); sim.bus.emit('player:loadout', { reason: 'equip' }); } }
export const slotOf = (it: ItemInstance): ItemSlot => need(DB.itemBases, it.base).slot;
export function lacking(sim: Sim, c: Cost): string | null { const h = sim.hero; if ((c.gold ?? 0) > h.gold) return '灵石不足'; for (const k of ['dust', 'essence', 'ember'] as const) if ((c[k] ?? 0) > (h.materials[k] ?? 0)) return MATERIAL_NAME[k] + '不足'; return null; }
function pay(sim: Sim, c: Cost): void { const h = sim.hero; h.gold -= c.gold ?? 0; for (const k of ['dust', 'essence', 'ember'] as const) if (c[k]) h.materials[k] = (h.materials[k] ?? 0) - c[k]!; }
function gain(sim: Sim, c: Cost): void { const h = sim.hero; h.gold += c.gold ?? 0; for (const k of ['dust', 'essence', 'ember'] as const) if (c[k]) h.materials[k] = (h.materials[k] ?? 0) + c[k]!; }
const lvK = (lv: number): number => 1 + lv / 12;
const craftLv = (sim: Sim): number => sim.hero.level;

// ───── 分解与出售 ─────
export function salvageValue(it: ItemInstance): Cost { const k = lvK(it.ilvl); return it.quality === 'common' ? { dust: Math.ceil(k) } : it.quality === 'magic' ? { dust: Math.ceil(2 * k) } : it.quality === 'rare' ? { dust: Math.ceil(2 * k), essence: 1 + Math.floor(it.ilvl / 25) } : { essence: 2 + Math.floor(it.ilvl / 20), ember: it.ancient ? 3 : 1 }; }
export const sellValue = (it: ItemInstance): number => Math.round((4 + it.ilvl * 1.6) * { common: 1, magic: 2, rare: 5, legendary: 20, set: 20 }[it.quality]);
/** 取下所有宝石放回宝石囊。 */
function popGems(sim: Sim, it: ItemInstance): void { it.sockets?.forEach((g, i) => { if (g) { stow(sim, g); it.sockets![i] = null; } }); }
function stow(sim: Sim, g: GemInstance): void { const h = sim.hero; if (g.legendary) h.gems['L:' + g.gem] = g.tier + 1; else { const k = `${g.gem}:${g.tier}`; h.gems[k] = (h.gems[k] ?? 0) + 1; } }
export function salvage(sim: Sim, r: ItemRef): Result<{ gained: Cost }> { const it = getItem(sim, r); if (!it) return no('没有物品'); if (it.locked) return no('物品已上锁'); if (r.at === 'equip') return no('请先卸下'); popGems(sim, it); const g = salvageValue(it); setItem(sim, r, null); gain(sim, g); sim.count('salvage'); sim.bus.emit('item:salvage', { count: 1 }); return { ok: true, gained: g }; }
/** 一键分解行囊中品质不高于 max 的未锁物品；keepUpgrade 可传入判定以保留提升装。 */
export function salvageAll(sim: Sim, max: ItemQuality, keepUpgrade?: (it: ItemInstance) => boolean): Result<{ count: number; gained: Cost }> { const sum: Cost = {}; let n = 0; sim.hero.bag.forEach((it, i) => { if (!it || it.locked || ORDER.indexOf(it.quality) > ORDER.indexOf(max) || keepUpgrade?.(it)) return; popGems(sim, it); const g = salvageValue(it); gain(sim, g); for (const k of Object.keys(g) as (keyof Cost)[]) sum[k] = (sum[k] ?? 0) + g[k]!; sim.hero.bag[i] = null; n++; }); if (!n) return no('没有可分解的物品'); sim.count('salvage', n); sim.bus.emit('item:salvage', { count: n }); return { ok: true, count: n, gained: sum }; }
export function sell(sim: Sim, r: ItemRef): Result<{ gold: number }> { const it = getItem(sim, r); if (!it) return no('没有物品'); if (it.locked) return no('物品已上锁'); if (r.at === 'equip') return no('请先卸下'); popGems(sim, it); const gold = sellValue(it); setItem(sim, r, null); sim.hero.gold += gold; return { ok: true, gold }; }
export function toggleLock(sim: Sim, r: ItemRef): boolean { const it = getItem(sim, r); if (!it) return false; it.locked = !it.locked; return it.locked; }

// ───── 洗炼：一件物品只能洗同一条词缀；付费后从「原词缀 + 2 候选」中挑一 ─────
export function reforgeCost(it: ItemInstance): Cost { const n = it.reforges ?? 0, k = lvK(it.ilvl), hi = it.quality === 'legendary' || it.quality === 'set'; return { gold: Math.round(120 * k * k * Math.pow(1.25, Math.min(n, 14))), dust: Math.round(3 * k), essence: hi ? 3 : 1 }; }
export function canReforge(it: ItemInstance, index: number): string | null { if (!it.affixes[index]) return '没有这条词缀'; if (it.quality !== 'rare' && it.quality !== 'legendary' && it.quality !== 'set') return '只有宝品以上可以洗炼'; const o = it.affixes.findIndex((a) => a.reforged); if (o >= 0 && o !== index) return '此物已洗炼过另一条词缀'; if (it.reforge) return '尚有未决的洗炼结果'; return null; }
export function reforge(sim: Sim, r: ItemRef, index: number): Result<{ options: RolledAffix[] }> {
  const it = getItem(sim, r); if (!it) return no('没有物品'); const bad = canReforge(it, index); if (bad) return no(bad); const c = reforgeCost(it), lack = lacking(sim, c); if (lack) return no(lack);
  const used = new Set(it.affixes.filter((_, i) => i !== index).map((a) => need(DB.affixes, a.id).group)); const pool = affixPool(slotOf(it), sim.hero.cls, used, it.ilvl); if (!pool.length) return no('没有可洗出的词缀');
  pay(sim, c); it.reforges = (it.reforges ?? 0) + 1; const options: RolledAffix[] = []; const k = it.ancient ? ANCIENT : 1; for (let i = 0; i < 2; i++) { const rest = pool.filter((p) => !options.some((o) => o.id === p.id)); if (rest.length) options.push({ ...rollAffix(sim.rng, sim.rng.weighted(rest, (a) => a.weight), it.ilvl, k), reforged: true }); }
  it.reforge = { index, options }; sim.bus.emit('item:craft', { kind: 'reforge', quality: it.quality }); return { ok: true, options };
}
/** choice：-1 保留原词缀，0/1 选候选。 */
export function reforgePick(sim: Sim, r: ItemRef, choice: number): Result { const it = getItem(sim, r), q = it?.reforge; if (!it || !q) return no('没有待定的洗炼'); const o = choice < 0 ? { ...it.affixes[q.index]!, reforged: true } : q.options[choice]; if (!o) return no('没有这个候选'); it.affixes[q.index] = o; delete it.reforge; changed(sim, r); return { ok: true }; }

// ───── 铸造 ─────
export function forgeCost(q: 'rare' | 'legendary', slot: ItemSlot, lv: number): Cost { const k = lvK(lv), s = slot === 'weapon' || slot === 'amulet' ? 1.5 : 1; return q === 'rare' ? { gold: Math.round(80 * k * k * s), dust: Math.round(12 * k * s), essence: Math.round(2 * s) } : { gold: Math.round(600 * k * k * s), essence: Math.round(12 * k * s), ember: Math.round(4 * s) }; }
/** 按指定部位铸造随机宝品或随机仙器，进行囊。 */
export function forge(sim: Sim, slot: ItemSlot, q: 'rare' | 'legendary'): Result<{ item: ItemInstance }> { const lv = craftLv(sim); if (!sim.hero.bag.includes(null)) return no('行囊已满'); if (q === 'legendary' && !legendaryPool(sim.hero.cls, lv, slot).length) return no('以你的修为，此部位尚无仙器可铸'); const c = forgeCost(q, slot, lv), lack = lacking(sim, c); if (lack) return no(lack); pay(sim, c); const item = rollItem(sim, lv, { quality: q, slot }); sim.addToBag(item); if (item.legendary) sim.hero.seen['leg:' + item.legendary] = true; sim.count('forge'); sim.bus.emit('item:craft', { kind: 'forge', quality: item.quality }); return { ok: true, item }; }
/** 重铸：同一件仙器/套装按当前等级重掷全部数值，可能成为上古。 */
export function recastCost(it: ItemInstance, lv: number): Cost { const k = lvK(Math.max(lv, it.ilvl)); return { gold: Math.round(900 * k * k), essence: Math.round(8 * k), ember: 3 }; }
export function recast(sim: Sim, r: ItemRef): Result<{ item: ItemInstance }> {
  const it = getItem(sim, r); if (!it) return no('没有物品'); if (!it.legendary && !it.set) return no('只有仙器与套装可以重铸'); const lv = Math.max(it.ilvl, craftLv(sim)); const c = recastCost(it, lv), lack = lacking(sim, c); if (lack) return no(lack); pay(sim, c);
  const n = rollItem(sim, lv, { ...(it.legendary ? { legendary: it.legendary } : { setPiece: it.setPiece! }), ancientChance: ancientChance(sim, lv) }); n.uid = it.uid; n.isNew = false; if (it.locked) n.locked = true; const s = Math.max(it.sockets?.length ?? 0, n.sockets?.length ?? 0); if (s) n.sockets = Array.from({ length: s }, (_, i) => it.sockets?.[i] ?? null); setItem(sim, r, n); sim.bus.emit('item:craft', { kind: 'forge', quality: n.quality }); return { ok: true, item: n };
}

// ───── 宝石 ─────
export const gemKey = (gem: string, tier: number): string => `${gem}:${tier}`;
export const gemCount = (sim: Sim, gem: string, tier: number): number => sim.hero.gems[gemKey(gem, tier)] ?? 0;
/** 宝石囊中传说宝石的等级；未持有(或已镶嵌)为 null。存档里记作 等级+1。 */
export const legendaryGemLevel = (sim: Sim, id: string): number | null => { const v = sim.hero.gems['L:' + id]; return v ? v - 1 : null; };
export function drillCost(it: ItemInstance): Cost { const k = lvK(it.ilvl); return { gold: Math.round(500 * k * k), ember: 1 + (it.sockets?.length ?? 0) }; }
/** 开孔，至部位上限。 */
export function drill(sim: Sim, r: ItemRef): Result { const it = getItem(sim, r); if (!it) return no('没有物品'); if ((it.sockets?.length ?? 0) >= (SOCKET_CAP[slotOf(it)] ?? 0)) return no('此物不能再开孔'); const c = drillCost(it), lack = lacking(sim, c); if (lack) return no(lack); pay(sim, c); (it.sockets ??= []).push(null); sim.bus.emit('item:craft', { kind: 'socket', quality: it.quality }); return { ok: true }; }
/** 镶嵌；原有宝石退回宝石囊。传说宝石只入项坠与戒指，且同一颗全身唯一。 */
export function socket(sim: Sim, r: ItemRef, index: number, gem: string, tier = 0): Result {
  const it = getItem(sim, r); if (!it?.sockets || index < 0 || index >= it.sockets.length) return no('没有这个孔'); const h = sim.hero, slot = slotOf(it), leg = DB.legendaryGems.has(gem); let g: GemInstance;
  if (leg) { if (slot !== 'amulet' && slot !== 'ring') return no('传说宝石只能嵌入项坠与戒指'); const lv = legendaryGemLevel(sim, gem); if (lv === null) return no('没有这颗宝石'); g = { gem, tier: lv, legendary: true }; delete h.gems['L:' + gem]; }
  else { const d = DB.gems.get(gem); if (!d || gemCount(sim, gem, tier) < 1) return no('没有这颗宝石'); if (!d.effects.some((e) => e.slots.includes(slot))) return no('此宝石不能嵌入该部位'); g = { gem, tier }; const k = gemKey(gem, tier); if (--h.gems[k]! <= 0) delete h.gems[k]; }
  const old = it.sockets[index]; if (old) stow(sim, old); it.sockets[index] = g; changed(sim, r); sim.count('sockets'); sim.bus.emit('item:craft', { kind: 'socket', quality: it.quality }); return { ok: true };
}
export function unsocket(sim: Sim, r: ItemRef, index: number): Result { const it = getItem(sim, r), g = it?.sockets?.[index]; if (!it || !g) return no('孔中没有宝石'); stow(sim, g); it.sockets![index] = null; changed(sim, r); return { ok: true }; }
export const combineCost = (tier: number): Cost => ({ gold: Math.round(150 * Math.pow(2.6, tier)), ...(tier >= 5 ? { essence: (tier - 4) * 4 } : {}) });
/** 三合一升阶。 */
export function combineGems(sim: Sim, gem: string, tier: number): Result<{ tier: number }> { if (!DB.gems.has(gem)) return no('没有这颗宝石'); if (tier >= 7) return no('已是帝阶'); if (gemCount(sim, gem, tier) < 3) return no('需要三颗同阶宝石'); const c = combineCost(tier), lack = lacking(sim, c); if (lack) return no(lack); pay(sim, c); const h = sim.hero, k = gemKey(gem, tier); h.gems[k]! -= 3; if (!h.gems[k]) delete h.gems[k]; const n = gemKey(gem, tier + 1); h.gems[n] = (h.gems[n] ?? 0) + 1; sim.bus.emit('item:craft', { kind: 'upgrade', quality: null }); return { ok: true, tier: tier + 1 }; }
/** 传说宝石当前所在（囊中或已穿戴/行囊/仓库物品上）。 */
export function findLegendaryGem(sim: Sim, id: string): { level: number; set: (lv: number) => void } | null { const h = sim.hero, lv = legendaryGemLevel(sim, id); if (lv !== null) return { level: lv, set: (v) => { h.gems['L:' + id] = v + 1; } }; const all: (ItemInstance | null | undefined)[] = [...Object.values(h.equip), ...h.bag, ...h.stash]; for (const it of all) for (const g of it?.sockets ?? []) if (g?.legendary && g.gem === id) return { level: g.tier, set: (v) => { g.tier = v; refreshHero(sim); } }; return null; }
/** 获得一颗尚未拥有的传说宝石（秘境守关奖励）；全有则返回 null。 */
export function grantLegendaryGem(sim: Sim): string | null { const p = [...DB.legendaryGems.keys()].filter((id) => !findLegendaryGem(sim, id)); if (!p.length) return null; const id = sim.rng.pick(p); sim.hero.gems['L:' + id] = 1; return id; }
/** 大秘境结算：消耗一次机会尝试升级。次数由秘境流程控制。 */
export function upgradeLegendaryGem(sim: Sim, id: string, layer: number): Result<{ success: boolean; level: number }> { const g = findLegendaryGem(sim, id); if (!g) return no('没有这颗宝石'); const max = need(DB.legendaryGems, id).maxLevel; if (g.level >= max) return no('已至圆满'); const success = sim.rng.chance(gemUpgradeChance(g.level, layer)); if (success) g.set(g.level + 1); sim.bus.emit('item:craft', { kind: 'upgrade', quality: success ? 'legendary' : null }); return { ok: true, success, level: g.level + (success ? 1 : 0) }; }

// ───── 万宝录：提取仙器能力，兵器/防具/佩饰各启用一条 ─────
export const CODEX_SLOTS = [{ name: '兵器', slots: ['weapon', 'offhand'] }, { name: '防具', slots: ['head', 'chest', 'bracer', 'belt', 'boots'] }, { name: '佩饰', slots: ['amulet', 'ring'] }] as const satisfies readonly { name: string; slots: readonly ItemSlot[] }[];
export const extractCost = (lv: number): Cost => ({ gold: Math.round(400 * lvK(lv) ** 2), essence: 6, ember: 2 });
/** 销毁物品，录下其能力；已录过的只在 roll 更高时才可再录。 */
export function extract(sim: Sim, r: ItemRef): Result<{ id: string; roll: number }> { const it = getItem(sim, r); if (!it?.legendary) return no('只有仙器可以提取'); if (it.locked) return no('物品已上锁'); if (r.at === 'equip') return no('请先卸下'); const h = sim.hero, id = it.legendary, roll = it.roll ?? 0; if (id in h.codex && h.codex[id]! >= roll) return no('万宝录中已有更好的一份'); const c = extractCost(it.ilvl), lack = lacking(sim, c); if (lack) return no(lack); pay(sim, c); popGems(sim, it); setItem(sim, r, null); h.codex[id] = roll; if (h.codexActive.includes(id)) refreshHero(sim); sim.count('extracts'); sim.bus.emit('item:craft', { kind: 'extract', quality: 'legendary' }); return { ok: true, id, roll }; }
export function setCodex(sim: Sim, slot: number, id: string | null): Result { const h = sim.hero, s = CODEX_SLOTS[slot]; if (!s) return no('没有这个位置'); if (id !== null) { const l = DB.legendaries.get(id); if (!l || !(id in h.codex)) return no('尚未录入'); if ((l.cls && l.cls !== h.cls) || l.notFor?.includes(h.cls)) return no('非本门之物'); if (!(s.slots as readonly ItemSlot[]).includes(need(DB.itemBases, l.base).slot)) return no(`此位只容${s.name}`); } h.codexActive[slot] = id; refreshHero(sim); sim.bus.emit('player:loadout', { reason: 'equip' }); return { ok: true }; }

// ───── 赌装（钱半仙） ─────
export const gamblePrice = (slot: ItemSlot, lv: number): number => Math.round(GAMBLE.price[slot] * (10 + lv * 12));
export function gamble(sim: Sim, slot: ItemSlot): Result<{ item: ItemInstance }> {
  const h = sim.hero, gold = gamblePrice(slot, h.level); if (!h.bag.includes(null)) return no('行囊已满'); if (h.gold < gold) return no('灵石不足'); h.gold -= gold;
  let q = sim.rng.weighted(ORDER, (k) => GAMBLE.quality[k] * (k === 'legendary' || k === 'set' ? 1 + sim.player.stats.get('luck') : 1) * (k === 'set' && h.level < 20 ? 0 : 1)); if (q === 'legendary' && !legendaryPool(h.cls, h.level, slot).length) q = 'rare';
  const item = rollItem(sim, h.level, { quality: q, slot }); if (item.legendary) h.seen['leg:' + item.legendary] = true; sim.addToBag(item); sim.count('gambles'); sim.bus.emit('item:craft', { kind: 'gamble', quality: item.quality }); return { ok: true, item };
}

// ───── 丹房（白芷） ─────
export const potionOwned = (sim: Sim, id: string): boolean => id === 'basic' || !!sim.hero.seen['potion:' + id];
export function potionCost(id: string): Cost { const r = need(DB.potions, id).unlockRealm; return { gold: 300 * r * r + 200 * r, dust: 10 * r, essence: 2 * r + (r > 3 ? 4 : 0) }; }
/** 炼成新丹方并立即换用。 */
export function brewPotion(sim: Sim, id: string): Result { const d = DB.potions.get(id); if (!d) return no('没有这张丹方'); if (potionOwned(sim, id)) return no('已经炼成'); if (sim.hero.realm < d.unlockRealm) return no('境界不足'); const c = potionCost(id), lack = lacking(sim, c); if (lack) return no(lack); pay(sim, c); sim.hero.seen['potion:' + id] = true; sim.bus.emit('item:craft', { kind: 'upgrade', quality: null }); return selectPotion(sim, id); }
export function selectPotion(sim: Sim, id: string): Result { if (!DB.potions.has(id) || !potionOwned(sim, id)) return no('尚未炼成'); const h = sim.hero; h.potionId = id; refreshHero(sim); h.potions = Math.min(h.potions, Math.round(sim.player.stats.get('potionCharges'))); return { ok: true }; }
export const ELIXIRS = ['elx_might', 'elx_iron', 'elx_luck', 'elx_sage'] as const;
export const elixirCost = (sim: Sim): Cost => ({ gold: 40 + sim.hero.level * 18, dust: 4 });
/** 药剂：5 分钟增益，换图保留，死亡失效。同时只能有一种。 */
export function drinkElixir(sim: Sim, id: string): Result { if (!(ELIXIRS as readonly string[]).includes(id)) return no('没有这种药剂'); const c = elixirCost(sim), lack = lacking(sim, c); if (lack) return no(lack); pay(sim, c); const p = sim.player; for (const e of ELIXIRS) sim.removeStatus(p, e); sim.addStatus(p, p, id); return { ok: true }; }

// ───── 道行（60 级后）：每级一点，四系轮流得点 ─────
export const PARAGON_GROUPS: readonly ParagonDef['group'][] = ['offense', 'defense', 'utility', 'resource'];
export function paragonPoints(sim: Sim, g: ParagonDef['group']): { total: number; free: number } { const h = sim.hero, i = PARAGON_GROUPS.indexOf(g), total = Math.floor((h.paragonLevel + 3 - i) / 4); let used = 0; for (const p of DB.paragon.values()) if (p.group === g) used += h.paragon[p.id] ?? 0; return { total, free: total - used }; }
export function spendParagon(sim: Sim, id: string, n = 1): Result<{ added: number }> { const p = DB.paragon.get(id); if (!p) return no('没有这条道行'); const h = sim.hero, cur = h.paragon[id] ?? 0, add = Math.min(n, paragonPoints(sim, p.group).free, p.max - cur); if (add <= 0) return no(cur >= p.max ? '已至圆满' : '道行点不足'); h.paragon[id] = cur + add; refreshHero(sim); return { ok: true, added: add }; }
export function resetParagon(sim: Sim, g?: ParagonDef['group']): void { for (const p of DB.paragon.values()) if (!g || p.group === g) delete sim.hero.paragon[p.id]; refreshHero(sim); }

// ───── 行囊整理（UI 命令） ─────
const SLOT_ORDER: ItemSlot[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring'];
/** 按品质→部位→物等排序；range 用于仓库单页。 */
export function sortItems(sim: Sim, at: 'bag' | 'stash', from = 0, to = sim.hero[at].length): void { const l = sim.hero[at], part = l.slice(from, to).filter((x): x is ItemInstance => !!x).sort((a, b) => ORDER.indexOf(b.quality) - ORDER.indexOf(a.quality) || Number(!!b.ancient) - Number(!!a.ancient) || SLOT_ORDER.indexOf(slotOf(a)) - SLOT_ORDER.indexOf(slotOf(b)) || b.ilvl - a.ilvl || a.uid - b.uid); for (let i = from; i < to; i++) l[i] = part[i - from] ?? null; }
/** 两处互换（行囊/仓库/已穿戴）。放进装备位时校验部位与门派。 */
export function moveItem(sim: Sim, a: ItemRef, b: ItemRef): Result { const x = getItem(sim, a), y = getItem(sim, b); if (!x) return no('没有物品'); const fits = (it: ItemInstance | null, r: ItemRef): string | null => { if (!it || r.at !== 'equip') return null; const d = need(DB.itemBases, it.base); if (d.cls && d.cls !== sim.hero.cls) return '非本门之物'; return (r.slot.startsWith('ring') ? 'ring' : r.slot) === d.slot ? null : '部位不符'; }; const bad = fits(x, b) ?? fits(y, a); if (bad) return no(bad); x.isNew = false; setItem(sim, a, y); setItem(sim, b, x); if (b.at === 'equip') sim.bus.emit('item:equip', { slot: b.slot, quality: x.quality }); return { ok: true }; }
/** 存取：放进目标处第一个空格（仓库可限定页）。 */
export function sendItem(sim: Sim, r: ItemRef, to: 'bag' | 'stash', from = 0, end = sim.hero[to].length): Result { const it = getItem(sim, r); if (!it) return no('没有物品'); let i = sim.hero[to].indexOf(null, from); if (i >= end) i = -1; if (i < 0) i = sim.hero[to].indexOf(null); if (i < 0) return no(to === 'bag' ? '行囊已满' : '仓库已满'); it.isNew = false; setItem(sim, r, null); sim.hero[to][i] = it; return { ok: true }; }
/** 丢到脚边。 */
export function discard(sim: Sim, r: ItemRef): Result { const it = getItem(sim, r); if (!it) return no('没有物品'); if (it.locked) return no('物品已上锁'); const p = sim.player; setItem(sim, r, null); spawnDrop(sim, { kind: 'item', item: it, quality: it.quality, name: it.name }, p.x, p.z + 0.6, 0); return { ok: true }; }
