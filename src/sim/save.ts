import { Hero, HERO_SAVE_KEYS } from './hero';
import type { Sim } from './sim';
import { setUid } from './items';

export const SAVE_VERSION = 1;
export interface SaveData { version: number; savedAt: number; hero: Record<string, unknown>; areaSeed: number }
/** 纯 JSON。只存主角长期状态；区域内容由种子重生成。 */
export function serialize(sim: Sim): SaveData { const h = sim.hero as unknown as Record<string, unknown>; const hero: Record<string, unknown> = {}; for (const k of HERO_SAVE_KEYS) hero[k] = h[k]; return { version: SAVE_VERSION, savedAt: Date.now(), hero: JSON.parse(JSON.stringify(hero)) as Record<string, unknown>, areaSeed: sim.areaSeed }; }
export function deserialize(sim: Sim, d: SaveData): void {
  if (d.version > SAVE_VERSION) throw new Error('存档来自更新的版本'); const h = new Hero(); const t = h as unknown as Record<string, unknown>; for (const k of HERO_SAVE_KEYS) if (d.hero[k] !== undefined) t[k] = d.hero[k]; sim.hero = h; let m = 0; for (const i of [...h.bag, ...h.stash, ...Object.values(h.equip)]) if (i && i.uid > m) m = i.uid; setUid(m + 1);
}
const KEY = 'jinxiaolu.save.';
export const saveSlot = (sim: Sim, slot: number): boolean => { try { localStorage.setItem(KEY + slot, JSON.stringify(serialize(sim))); return true; } catch { return false; } };
export const readSlot = (slot: number): SaveData | null => { try { const s = localStorage.getItem(KEY + slot); return s ? (JSON.parse(s) as SaveData) : null; } catch { return null; } };
export const deleteSlot = (slot: number): void => localStorage.removeItem(KEY + slot);
