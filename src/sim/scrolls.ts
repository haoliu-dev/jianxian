/**
 * 战利品：属性卷与特效卷。
 * 属性卷更高就自己附上，用不上的化成余烬；特效卷是新打法，得了便一直在，重复的升一品。
 * 秘境用：giveCharm / nextCharm / dropScroll / scrollSpan。界面用：charmView / wearCharm / seenCharm。
 */
import { attrName } from '../data/attrs';
import { baseCharm, CHARM, charmsOf, MAX_RANK } from '../data/charms';
import { CELLS, attrsOf, capOf, rollSpan } from '../data/gear';
import { CHARM_DROP } from '../data/loot_tables';
import { CLASS_IDS, SLOT_CATS, SLOT_NAME, type CharmDef, type ClassId, type SkillCategory } from '../data/types';
import type { AttrId } from '../data/attrs';
import type { SlotId } from '../data/types';
import type { Result } from './crafting';
import { rankOf, refreshHero, skillsOf, wornOf, type Hero } from './hero';
import { spawnDrop } from './loot';
import type { Sim } from './sim';

// ───── 属性卷 ─────
export interface Scroll { slot: SlotId; attr: AttrId; value: number }
const round = (v: number): number => Math.round(v * 1000) / 1000;
const held = (h: Hero, slot: SlotId, attr: AttrId): number => h.gear[slot].attrs[attrsOf(slot).indexOf(attr)] ?? 0;
/** 某层灵卷掷在上限的几成之间 */
export const scrollSpan = (layer: number): [number, number] => rollSpan(layer);
/** 掷一张：随机两格里挑落后的那格。sure 为久旱那张：给全身最落后的一格，且一定更高；样样到顶就没有 */
export function rollScroll(sim: Sim, lv: number, layer: number, sure = false): Scroll | null {
  const h = sim.hero, [lo, hi] = scrollSpan(layer), lag = (c: (typeof CELLS)[number]): number => held(h, c.slot, c.attr) / capOf(c.slot, c.attr, lv, layer), a = sim.rng.pick(CELLS), b = sim.rng.pick(CELLS), c = sure ? CELLS.reduce((m, x) => (lag(x) < lag(m) ? x : m)) : lag(b) < lag(a) ? b : a, cap = capOf(c.slot, c.attr, lv, layer);
  let value = cap * sim.rng.range(lo, hi); if (sure) { const now = held(h, c.slot, c.attr); if (cap < now + 0.002) return null; value = Math.max(value, Math.min(cap, now + Math.max(0.002, (cap - now) * 0.5))); } /* 只舍不入，不越上限 */ return { slot: c.slot, attr: c.attr, value: Math.floor(value * 1000) / 1000 };
}
export const scrollName = (h: Hero, s: Scroll): string => `${SLOT_NAME[s.slot]}·${attrName(s.attr, h.cls)}`;
export function dropScroll(sim: Sim, lv: number, layer: number, x: number, z: number, i: number, sure = false): boolean { const scroll = rollScroll(sim, lv, layer, sure); if (!scroll) return false; spawnDrop(sim, { kind: 'scroll', scroll, name: scrollName(sim.hero, scroll) }, x, z, i); return true; }
/** 更高就附上，返回原来多少；不更高返回 null */
export function attach(sim: Sim, s: Scroll): number | null { const h = sim.hero, g = h.gear[s.slot], i = attrsOf(s.slot).indexOf(s.attr), was = g.attrs[i] ?? 0; if (i < 0 || round(s.value) <= round(was)) return null; g.attrs[i] = s.value; h.gearVer++; refreshHero(sim); return was; }

// ───── 特效卷 ─────
const open = (h: Hero, c: CharmDef): boolean => (skillsOf(c.cls).find((d) => d.category === c.key)?.unlock ?? 99) <= h.level;
/** 地上还没飞过来的也算得过了，免得连着给同一张 */
const claimed = (sim: Sim, id: string): number => rankOf(sim.hero, id) + sim.drops.filter((d) => d.kind === 'charm' && d.key === id).length;
/** 还没得过的，按键轮着来：先给新特效最少的那个键 */
function unseen(sim: Sim, cls: ClassId): CharmDef[] { const h = sim.hero, l = charmsOf(cls).filter((c) => open(h, c)), n = (k: SkillCategory): number => l.filter((c) => c.key === k && claimed(sim, c.id) > 0).length; return l.filter((c) => !claimed(sim, c.id)).sort((a, b) => n(a.key) - n(b.key) || SLOT_CATS.indexOf(a.key) - SLOT_CATS.indexOf(b.key)); }
/** 还能升品的：戴着的在前，品低的在前 */
function risers(sim: Sim, cls: ClassId): CharmDef[] { const h = sim.hero, on = new Set(Object.values(wornOf(h, cls))); return charmsOf(cls).filter((c) => open(h, c) && claimed(sim, c.id) > 0 && claimed(sim, c.id) < MAX_RANK).sort((a, b) => Number(on.has(b.id)) - Number(on.has(a.id)) || claimed(sim, a.id) - claimed(sim, b.id)); }
/** 首通会给哪一张：fresh 为真是新特效，为假是升品；全到五品了是 null。只看不动 */
export function nextCharm(sim: Sim): { id: string; name: string; fresh: boolean } | null { const a = unseen(sim, sim.hero.cls)[0], c = a ?? risers(sim, sim.hero.cls)[0]; return c ? { id: c.id, name: c.name, fresh: !!a } : null; }
/** 往下最近一道守关首通得什么：任务栏与选层页都写它 */
export function giftText(sim: Sim): string { const c = nextCharm(sim), at = Math.floor((sim.hero.stats.rift_best ?? 0) / 5) * 5 + 5; return c ? `过了第 ${at} 层守关，${c.fresh ? '得新特效' : '升品'}「${c.name}」` : `第 ${at} 层有守关`; }
/** 平时掉的：几级该有几张新的，没到就升品；满级后新旧各半 */
function pickCharm(sim: Sim): CharmDef | null {
  const h = sim.hero, rng = sim.rng, away = (h.stats.switches ?? 0) > 0 && rng.chance(CHARM_DROP.away), cls = away ? rng.pick(CLASS_IDS.filter((c) => c !== h.cls)) : h.cls, news = unseen(sim, cls), got = charmsOf(cls).filter((c) => !c.base && claimed(sim, c.id)).length, up = risers(sim, cls);
  const fresh = news.length && h.level >= (CHARM_DROP.fresh[got] ?? 60) && (h.level < 60 || !up.length || rng.chance(CHARM_DROP.freshAt60)); if (fresh) return news[0]!; if (!up.length) return news[0] ?? null;
  const on = new Set(Object.values(wornOf(h, cls))); return rng.weighted(up, (c) => (on.has(c.id) ? 3 : 1) / claimed(sim, c.id));
}
/** 掉一张特效卷。fresh：给 nextCharm 说的那一张（头目首杀、守关首通用）。全到五品就折成一大把余烬 */
export function giveCharm(sim: Sim, x: number, z: number, o: { fresh?: boolean } = {}): void {
  const h = sim.hero, c = o.fresh ? CHARM.get(nextCharm(sim)?.id ?? '') ?? null : pickCharm(sim); h.charmT = 0; h.charmAt = sim.rng.range(...CHARM_DROP.every); if (!c) { spawnDrop(sim, { kind: 'ember', amount: Math.round(CHARM_DROP.ember * (1 + h.level / 12)), name: '余烬' }, x, z, 0); return; }
  spawnDrop(sim, { kind: 'charm', key: c.id, name: c.name }, x, z, 0);
}
/** 收下一张：没有的入手待看，有的升一品 */
export function gainCharm(sim: Sim, id: string): number {
  const h = sim.hero, c = CHARM.get(id); if (!c) return 0; const was = rankOf(h, id); if (was >= MAX_RANK) { h.ember += Math.round(CHARM_DROP.ember * (1 + h.level / 12)); return 0; }
  h.charms[id] = was + 1; h.gearVer++; if (!was) h.fresh.push(id); else if (c.cls === h.cls) refreshHero(sim); sim.count('charms'); sim.bus.emit('charm:gain', { charm: id, rank: was + 1 }); return was + 1;
}
/** 换上，随时能换回来 */
export function wearCharm(sim: Sim, id: string): Result { const h = sim.hero, c = CHARM.get(id); if (!c || !rankOf(h, id)) return { ok: false, reason: '还没得过这张特效' }; seenCharm(sim, id); (h.worn[c.cls] ??= {})[c.key] = id; h.gearVer++; if (c.cls === h.cls) { refreshHero(sim); sim.bus.emit('charm:wear', { charm: id }); } return { ok: true }; }
/** 看过了，先不换 */
export function seenCharm(sim: Sim, id: string): void { const l = sim.hero.fresh, i = l.indexOf(id); if (i >= 0) l.splice(i, 1); }
/** 本派头一张还没看过的新特效，连同现在戴着的那张 */
export function pendingCharm(sim: Sim): { now: CharmDef; next: CharmDef } | null { const h = sim.hero, next = h.fresh.map((id) => CHARM.get(id)).find((c) => c?.cls === h.cls); return next ? { now: CHARM.get(wornOf(h)[next.key]) ?? baseCharm(h.cls, next.key), next } : null; }
export interface CharmRow { def: CharmDef; rank: number; on: boolean; fresh: boolean }
/** 某键三张：得没得、几品、戴没戴 */
export const charmView = (sim: Sim, key: SkillCategory): CharmRow[] => charmsOf(sim.hero.cls, key).map((def) => ({ def, rank: rankOf(sim.hero, def.id), on: wornOf(sim.hero)[key] === def.id, fresh: sim.hero.fresh.includes(def.id) }));
/** 打斗时走表；到点后由掉落那头给 */
export function tickCharm(sim: Sim, dt: number): void { const h = sim.hero; if (sim.combatT <= 0 || sim.map?.def.kind === 'rift') return; if (!h.charmAt) h.charmAt = sim.rng.range(...CHARM_DROP.every); h.charmT += dt; }
export const charmDue = (h: Hero, big: boolean): boolean => h.charmAt > 0 && h.charmT >= h.charmAt * (big ? 1 : CHARM_DROP.late);
