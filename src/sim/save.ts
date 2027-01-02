import { fitSlots, Hero, HERO_SAVE_KEYS } from './hero';
import type { ItemInstance, SlotId } from '../data/types';
import { DB } from '../data/registry';
import { SEAL } from '../data/seals';
import type { Sim } from './sim';
import { setUid } from './items';
import { migrate } from './legacy';

/** 4：三派各自有一份，旧档直接可以换人；2：装备并成九种属性（旧档由 legacy.ts 换算）；3：荒祠村的药方并进敲门，少一步 */
export const SAVE_VERSION = 4;
export interface SaveData { version: number; savedAt: number; hero: Record<string, unknown>; areaSeed: number }
/** 纯 JSON。只存主角长期状态；区域内容由种子重生成。 */
export function serialize(sim: Sim): SaveData { sim.world.persist(); const h = sim.hero as unknown as Record<string, unknown>; const hero: Record<string, unknown> = {}; for (const k of HERO_SAVE_KEYS) hero[k] = h[k]; return { version: SAVE_VERSION, savedAt: Date.now(), hero: JSON.parse(JSON.stringify(hero)) as Record<string, unknown>, areaSeed: sim.areaSeed }; }
export function deserialize(sim: Sim, d: SaveData): void {
  if (d.version > SAVE_VERSION) throw new Error('存档来自更新的版本'); const h = new Hero(); const t = h as unknown as Record<string, unknown>; for (const k of HERO_SAVE_KEYS) if (d.hero[k] !== undefined) t[k] = d.hero[k]; scrub(h); fitSlots(h); sim.hero = h; if (d.version < 2) migrate(sim, d.hero); const V = h.quests.m1_2; if (d.version < 3 && V && !V.done && V.step) { if (V.step === 1) V.progress = 0; else V.step--; } if (d.version < 4) h.seen['flag:three_lives'] = true; sim.world.forget(); let m = 0; for (const i of [...h.bag, ...Object.values(h.equip), ...Object.values(h.shelf), ...Object.values(h.kits).flatMap((k) => Object.values(k.equip)), ...h.mail.map((x) => x.it)]) if (i && i.uid > m) m = i.uid; setUid(m + 1);
}
/** 已删除的仙器、道行、渊印不得让游戏崩溃：认不出底材的物品去掉，认不出能力的只留数值。 */
function scrub(h: Hero): void {
  const fix = (it: ItemInstance | null): ItemInstance | null => { if (!it || !DB.itemBases.has(it.base)) return null; if (it.legendary && !DB.legendaries.has(it.legendary)) delete it.legendary; return it; };
  h.bag = h.bag.map(fix); h.mail = h.mail.filter((x) => fix(x.it)); for (const e of [h.equip, h.shelf, ...Object.values(h.kits).map((k) => k.equip)]) for (const [k, v] of Object.entries(e) as [SlotId, ItemInstance][]) if (!fix(v)) delete e[k]; for (const q of [h.paragon, ...Object.values(h.kits).map((k) => k.paragon ?? {})]) for (const k of Object.keys(q)) if (!DB.paragon.has(k)) delete q[k]; if (!Number.isFinite(h.ember)) h.ember = 0;
  /* 已删的渊印：摘下，得过几枚就补几次三选一；待选里有的，整组重发 */
  const S = h.seals, known = (id: string | null): id is string => !!id && SEAL.has(id), own = S.own.filter(known); let owed = (S.owed ?? 0) + S.own.length - own.length; S.own = own; S.on = S.on.map((id) => (known(id) ? id : null)); if (!S.offer.every(known)) { S.offer = []; owed++; } if (owed > (S.owed ?? 0)) S.gone = 1; if (owed) S.owed = owed;
}
const KEY = 'jinxiaolu.save.';
export const saveSlot = (sim: Sim, slot: number): boolean => { try { localStorage.setItem(KEY + slot, JSON.stringify(serialize(sim))); return true; } catch { return false; } };
export const readSlot = (slot: number): SaveData | null => { try { const s = localStorage.getItem(KEY + slot); return s ? (JSON.parse(s) as SaveData) : null; } catch { return null; } };
export const deleteSlot = (slot: number): void => localStorage.removeItem(KEY + slot);
