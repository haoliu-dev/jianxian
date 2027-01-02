import { CHARM, MAX_RANK } from '../data/charms';
import { attrsOf } from '../data/gear';
import { CLASS_IDS, SLOTS, type SkillCategory } from '../data/types';
import { fitSlots, freshGear, Hero, HERO_SAVE_KEYS, rankOf } from './hero';
import type { Sim } from './sim';
import { migrate } from './legacy';

/** 5：六件穿定，战利品改成属性卷与特效卷（1–4 由 legacy.ts 换算）；4：三派各自有一份，旧档直接可以换人；3：荒祠村的药方并进敲门，少一步 */
export const SAVE_VERSION = 5;
export interface SaveData { version: number; savedAt: number; hero: Record<string, unknown>; areaSeed: number }
/** 纯 JSON。只存主角长期状态；区域内容由种子重生成。 */
export function serialize(sim: Sim): SaveData { sim.world.persist(); const h = sim.hero as unknown as Record<string, unknown>; const hero: Record<string, unknown> = {}; for (const k of HERO_SAVE_KEYS) hero[k] = h[k]; return { version: SAVE_VERSION, savedAt: Date.now(), hero: JSON.parse(JSON.stringify(hero)) as Record<string, unknown>, areaSeed: sim.areaSeed }; }
export function deserialize(sim: Sim, d: SaveData): void {
  if (d.version > SAVE_VERSION) throw new Error('存档来自更新的版本'); const h = new Hero(), t = h as unknown as Record<string, unknown>; for (const k of HERO_SAVE_KEYS) if (d.hero[k] !== undefined) t[k] = d.hero[k]; scrub(h); fitSlots(h); sim.might.over = 0; sim.hero = h; if (d.version < 5) migrate(sim, d.version, d.hero);
  const V = h.quests.m1_2; if (d.version < 3 && V && !V.done && V.step) { if (V.step === 1) V.progress = 0; else V.step--; } if (d.version < 4) h.seen['flag:three_lives'] = true; sim.world.forget();
}
/** 删掉的特效、写坏的数不得让游戏崩溃：认不出的去掉，缺的补上。 */
function scrub(h: Hero): void {
  if (!Number.isFinite(h.ember)) h.ember = 0; const F = freshGear(h.level); for (const s of SLOTS) { const g = h.gear[s]; if (!g) { h.gear[s] = F[s]; continue; } if (!Number.isFinite(g.temper)) g.temper = 0; g.attrs = attrsOf(s).map((_, i) => (Number.isFinite(g.attrs?.[i]) ? g.attrs[i]! : F[s].attrs[i]!)); }
  for (const [id, n] of Object.entries(h.charms)) if (!CHARM.has(id)) delete h.charms[id]; else h.charms[id] = Math.min(MAX_RANK, Math.max(1, Math.round(n) || 1)); h.fresh = h.fresh.filter((id) => rankOf(h, id) > 0);
  for (const cls of CLASS_IDS) for (const [k, id] of Object.entries(h.worn[cls] ?? {})) { const c = CHARM.get(id); if (c?.cls !== cls || c.key !== k || !rankOf(h, id)) delete h.worn[cls]![k as SkillCategory]; }
}
const KEY = 'jinxiaolu.save.';
export const saveSlot = (sim: Sim, slot: number): boolean => { try { localStorage.setItem(KEY + slot, JSON.stringify(serialize(sim))); return true; } catch { return false; } };
export const readSlot = (slot: number): SaveData | null => { try { const s = localStorage.getItem(KEY + slot); return s ? (JSON.parse(s) as SaveData) : null; } catch { return null; } };
export const deleteSlot = (slot: number): void => localStorage.removeItem(KEY + slot);
/** 旧版本的档换算之前，原样另存一份，绝不盖掉先前的备份。没什么要备份的、备好了的都算成。 */
export function backupSlot(slot: number): boolean {
  try { const raw = localStorage.getItem(KEY + slot), v = raw ? (JSON.parse(raw) as SaveData).version : SAVE_VERSION; if (!raw || v >= SAVE_VERSION) return true; for (let i = 0; i < 20; i++) { const k = `jinxiaolu.backup.${slot}.v${v}${i ? '.' + i : ''}`, had = localStorage.getItem(k); if (had === raw) return true; if (had === null) { localStorage.setItem(k, raw); return true; } } return false; } catch { return false; }
}
