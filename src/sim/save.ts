import { fitSlots, Hero, HERO_SAVE_KEYS } from './hero';
import type { ClassId, ItemInstance, RolledAffix, SlotId } from '../data/types';
import { QUALITY_NAME } from '../data/types';
import { DB } from '../data/registry';
import { SEAL } from '../data/seals';
import type { Sim } from './sim';
import { setUid } from './items';
import { affixAt, affixPool, ANCIENT } from './itemgen';

export const SAVE_VERSION = 1;
export interface SaveData { version: number; savedAt: number; hero: Record<string, unknown>; areaSeed: number }
/** 纯 JSON。只存主角长期状态；区域内容由种子重生成。 */
export function serialize(sim: Sim): SaveData { sim.world.persist(); const h = sim.hero as unknown as Record<string, unknown>; const hero: Record<string, unknown> = {}; for (const k of HERO_SAVE_KEYS) hero[k] = h[k]; return { version: SAVE_VERSION, savedAt: Date.now(), hero: JSON.parse(JSON.stringify(hero)) as Record<string, unknown>, areaSeed: sim.areaSeed }; }
export function deserialize(sim: Sim, d: SaveData): void {
  if (d.version > SAVE_VERSION) throw new Error('存档来自更新的版本'); const h = new Hero(); const t = h as unknown as Record<string, unknown>; for (const k of HERO_SAVE_KEYS) if (d.hero[k] !== undefined) t[k] = d.hero[k]; scrub(h); fitSlots(h); sim.hero = h; sim.world.forget(); let m = 0; for (const i of [...h.bag, ...Object.values(h.equip)]) if (i && i.uid > m) m = i.uid; setUid(m + 1);
}
/** 已删词缀的去处。单招伤害 s_<招式> 归到它所在的键；护身招没有对应伤害词缀，归到冷却。 */
const HEIR: Record<string, string> = { t_sword: 't_core', t_melee: 't_core', t_zone: 't_core', dodge_cd: 'cdr' }, BY_KEY = { primary: 't_primary', core: 't_core', guard: 'cdr', ultimate: 't_ult', mobility: 't_mob' };
const heir = (id: string): string | undefined => { const k = id.startsWith('s_') ? DB.skills.get(id.slice(2)) : undefined; return k ? BY_KEY[k.category] : HEIR[id]; };
/** 原词缀掷在区间的几成处；折算后仍落在新区间的同一位置。 */
const quality = (a: RolledAffix): number => { const q = (Math.abs(a.value) - Math.abs(a.min)) / (Math.abs(a.max) - Math.abs(a.min)); return Number.isFinite(q) ? Math.min(1, Math.max(0, q)) : 0.5; };
/** 换掉已删除的词缀，条数与次序不变：先换成继任者，继任者已在身上就取两者较高档，空出的一条按同档补一条该部位的词缀。 */
function heirs(it: ItemInstance, list: RolledAffix[], cls: ClassId, taken: ReadonlySet<string> = new Set()): RolledAffix[] {
  const k = it.ancient ? ANCIENT : 1, b = DB.itemBases.get(it.base)!, used = new Set(taken), out = list.map((a) => { const d = DB.affixes.get(a.id); if (d) used.add(d.group); return d ? a : null; });
  list.forEach((a, i) => { if (out[i]) return; const q = quality(a), d = DB.affixes.get(heir(a.id) ?? ''); if (d && !used.has(d.group)) { used.add(d.group); out[i] = affixAt(d, it.ilvl, q, k); return; }
    const j = d ? out.findIndex((x) => x?.id === d.id) : -1; if (j >= 0 && q > quality(out[j]!)) out[j] = { ...affixAt(d!, it.ilvl, q, k), ...(out[j]!.reforged ? { reforged: true } : {}) };
    const pool = affixPool(b.slot, b.cls ?? cls, used, it.ilvl); if (!pool.length) return; const n = pool[(it.uid + i) % pool.length]!; used.add(n.group); out[i] = affixAt(n, it.ilvl, q, k); });
  list.forEach((a, i) => { if (a.reforged && out[i]) out[i]!.reforged = true; }); return out.filter((x) => x !== null);
}
/** 旧存档里已删除的词缀、宝石、仙器不得让游戏崩溃，也不得让物品变空：词缀折算，认不出底材的物品去掉。 */
function scrub(h: Hero): void {
  const fix = (it: ItemInstance | null | undefined): ItemInstance | null => { if (!it || !DB.itemBases.has(it.base)) return null; if (!QUALITY_NAME[it.quality]) it.quality = 'magic'; it.sockets = it.sockets?.map((g) => (g && DB.gems.has(g.gem) ? g : null)) ?? []; it.affixes = heirs(it, it.affixes, h.cls); if (it.reforge) { const i = it.reforge.index; if (!it.affixes[i]) delete it.reforge; else it.reforge.options = heirs(it, it.reforge.options, h.cls, new Set(it.affixes.flatMap((a, n) => (n === i ? [] : [DB.affixes.get(a.id)!.group])))); } if (it.legendary && !DB.legendaries.has(it.legendary)) delete it.legendary; return it; };
  h.bag = h.bag.map(fix); for (const [k, v] of Object.entries(h.equip) as [SlotId, ItemInstance][]) { const f = fix(v); if (f) h.equip[k] = f; else delete h.equip[k]; } for (const k of Object.keys(h.gems)) if (!DB.gems.has(k.split(':')[0]!)) delete h.gems[k]; for (const k of Object.keys(h.paragon)) if (!DB.paragon.has(k)) delete h.paragon[k]; if (!Number.isFinite(h.ember)) h.ember = 0;
  /* 已删的渊印：摘下，得过几枚就补几次三选一；待选里有的，整组重发 */
  const S = h.seals, known = (id: string | null): id is string => !!id && SEAL.has(id), own = S.own.filter(known); let owed = (S.owed ?? 0) + S.own.length - own.length; S.own = own; S.on = S.on.map((id) => (known(id) ? id : null)); if (!S.offer.every(known)) { S.offer = []; owed++; } if (owed > (S.owed ?? 0)) S.gone = 1; if (owed) S.owed = owed;
}
const KEY = 'jinxiaolu.save.';
export const saveSlot = (sim: Sim, slot: number): boolean => { try { localStorage.setItem(KEY + slot, JSON.stringify(serialize(sim))); return true; } catch { return false; } };
export const readSlot = (slot: number): SaveData | null => { try { const s = localStorage.getItem(KEY + slot); return s ? (JSON.parse(s) as SaveData) : null; } catch { return null; } };
export const deleteSlot = (slot: number): void => localStorage.removeItem(KEY + slot);
