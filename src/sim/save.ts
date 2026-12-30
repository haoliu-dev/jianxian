import { fitSlots, Hero, HERO_SAVE_KEYS } from './hero';
import type { ItemInstance, SlotId } from '../data/types';
import { QUALITY_NAME } from '../data/types';
import { DB } from '../data/registry';
import type { Sim } from './sim';
import { setUid } from './items';

export const SAVE_VERSION = 1;
export interface SaveData { version: number; savedAt: number; hero: Record<string, unknown>; areaSeed: number }
/** 纯 JSON。只存主角长期状态；区域内容由种子重生成。 */
export function serialize(sim: Sim): SaveData { sim.world.persist(); const h = sim.hero as unknown as Record<string, unknown>; const hero: Record<string, unknown> = {}; for (const k of HERO_SAVE_KEYS) hero[k] = h[k]; return { version: SAVE_VERSION, savedAt: Date.now(), hero: JSON.parse(JSON.stringify(hero)) as Record<string, unknown>, areaSeed: sim.areaSeed }; }
export function deserialize(sim: Sim, d: SaveData): void {
  if (d.version > SAVE_VERSION) throw new Error('存档来自更新的版本'); const h = new Hero(); const t = h as unknown as Record<string, unknown>; for (const k of HERO_SAVE_KEYS) if (d.hero[k] !== undefined) t[k] = d.hero[k]; scrub(h); fitSlots(h); sim.hero = h; sim.world.forget(); let m = 0; for (const i of [...h.bag, ...Object.values(h.equip)]) if (i && i.uid > m) m = i.uid; setUid(m + 1);
}
/** 旧存档里已删除的词条、底材、仙器不得让游戏崩溃：认不出的词缀去掉，认不出底材的物品去掉。 */
function scrub(h: Hero): void {
  const fix = (it: ItemInstance | null | undefined): ItemInstance | null => { if (!it || !DB.itemBases.has(it.base)) return null; if (!QUALITY_NAME[it.quality]) it.quality = 'magic'; it.sockets = it.sockets?.map((g) => (g && DB.gems.has(g.gem) ? g : null)) ?? []; it.affixes = it.affixes.filter((a) => DB.affixes.has(a.id)); if (it.reforge && (!it.affixes[it.reforge.index] || it.reforge.options.some((a) => !DB.affixes.has(a.id)))) delete it.reforge; if (it.legendary && !DB.legendaries.has(it.legendary)) delete it.legendary; return it; };
  h.bag = h.bag.map(fix); for (const [k, v] of Object.entries(h.equip) as [SlotId, ItemInstance][]) { const f = fix(v); if (f) h.equip[k] = f; else delete h.equip[k]; } for (const k of Object.keys(h.gems)) if (!DB.gems.has(k.split(':')[0]!)) delete h.gems[k]; for (const k of Object.keys(h.paragon)) if (!DB.paragon.has(k)) delete h.paragon[k]; if (!Number.isFinite(h.ember)) h.ember = 0;
}
const KEY = 'jinxiaolu.save.';
export const saveSlot = (sim: Sim, slot: number): boolean => { try { localStorage.setItem(KEY + slot, JSON.stringify(serialize(sim))); return true; } catch { return false; } };
export const readSlot = (slot: number): SaveData | null => { try { const s = localStorage.getItem(KEY + slot); return s ? (JSON.parse(s) as SaveData) : null; } catch { return null; } };
export const deleteSlot = (slot: number): void => localStorage.removeItem(KEY + slot);
