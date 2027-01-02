import { SEAL, SEALS, type SealDef } from '../../data/seals';
import { DB } from '../../data/registry';
import { SLOTS, type ItemInstance, type ItemSlot, type LegendaryDef } from '../../data/types';
import { resetSeals } from '../behaviors/seals';
import { finer, isUpgrade } from '../itemeval';
import { liftFrom, rollItem } from '../itemgen';
import { dropItem, spawnDrop } from '../loot';
import { removePowers, setPower } from '../powers';
import type { Sim } from '../sim';
import type { Result } from '../crafting';

/** 渊印存档：own 已得；on 按键位生效；offer 待选（没选就一直留着）；owed 还欠几次三选一，待选空了就补上；gone 旧印被撤、还没补完（1 还没告诉玩家，2 已告诉）。 */
export interface SealSave { own: string[]; on: (string | null)[]; offer: string[]; owed?: number; gone?: 1 | 2 }
export const newSeals = (): SealSave => ({ own: [], on: [null, null, null, null, null], offer: [] });
/** 第几枚渊印在哪道守关给：前五道每道一枚，之后拉开，最后一枚在第 60 层。 */
export const SEAL_GATES = [5, 10, 15, 20, 25, 35, 45, 60] as const;
/** 已得的，连同还没选、还欠着的 */
const sealsHeld = (S: SealSave): number => S.own.length + (S.offer.length ? 1 : 0) + (S.owed ?? 0);
/** 打通 best 层后该不该再给一枚：按层数该有几枚算，旧档多拿的不收回，也不重复给。 */
export const sealDue = (sim: Sim, best: number): boolean => sealsHeld(sim.hero.seals) < SEAL_GATES.filter((l) => l <= best).length;
/** 下一枚渊印在第几层守关；集齐了是 null */
export function nextSeal(sim: Sim): number | null { const at = SEAL_GATES[sealsHeld(sim.hero.seals)]; return at === undefined ? null : Math.max(at, (Math.floor((sim.hero.stats.rift_best ?? 0) / 5) + 1) * 5); }
/** 到这一层为止，守关首通给没有的仙器；再往下给套装缺的那一件 */
const LEGENDS = 20;
export interface Gift { layer: number; name: string; piece?: string; ancient?: boolean; set?: { name: string; have: number; of: number } }
/** 往下最近那道守关首通给什么：身上正穿的那套（两件起）里缺的一件，没有就看件数最多的；一套齐了逐件给它的上古，再换下一套。 */
export function nextGift(sim: Sim): Gift {
  const h = sim.hero, layer = (Math.floor((h.stats.rift_best ?? 0) / 5) + 1) * 5; if (layer <= LEGENDS) return { layer, name: '仙器' };
  const own = [...h.bag, ...Object.values(h.equip), ...sim.drops.map((d) => d.item)], has = (id: string, ancient: boolean): Set<string | undefined> => new Set(own.flatMap((i) => (i?.set === id && (i.ancient || !ancient) ? [i.setPiece] : []))), on = (l?: string[]): boolean => !l || h.slots.some((s) => s && l.includes(s.skill));
  const l = [...DB.sets.values()].filter((S) => S.cls === h.cls).map((S) => ({ S, fit: S.bonuses.filter((b) => on(b.needs)).length, n: has(S.id, false).size, on: Object.values(h.equip).filter((i) => i.set === S.id).length })).map((x) => ({ ...x, on: x.on > 1 ? x.on : 0 })).sort((a, b) => b.on - a.on || b.n - a.n || b.fit - a.fit);
  for (const { S } of l) for (const ancient of [false, true]) { const got = has(S.id, ancient), p = S.pieces.find((x) => !got.has(x.id)), old = ancient ? '上古' : ''; if (p) return { layer, name: old + p.name, piece: p.id, ancient, set: { name: old + S.name, have: got.size, of: S.pieces.length } }; }
  return { layer, name: '仙器' };
}
/** 任务栏那一句 */
export const giftText = (sim: Sim): string => { const g = nextGift(sim); return g.set ? `${g.set.name} ${g.set.have}/${g.set.of}，下一件在第 ${g.layer} 层` : `第 ${g.layer} 层首通，必得一件仙器`; };
/** 守关首通发奖。上古件照手上那件做，换上一定更强。 */
export function giveGift(sim: Sim, g: Gift, x: number, z: number): void { if (!g.piece) return giftLegendary(sim, x, z); const it = rollItem(sim, sim.hero.level, { setPiece: g.piece, ...(g.ancient ? { ancientChance: 1 } : {}) }), old = g.ancient && (Object.values(sim.hero.equip).find((i) => i.setPiece === g.piece) ?? sim.hero.bag.filter((i): i is ItemInstance => i?.setPiece === g.piece).sort((a, b) => (finer(a, b) ? -1 : 1))[0]); if (old) liftFrom(it, old); sim.hero.seen['set:' + g.piece] = true; spawnDrop(sim, { kind: 'item', item: it, quality: 'set', name: it.name }, x, z, 0); }

/** 把生效的渊印挂到主角身上；不在渊里就全部卸下。换区、换印后调用。 */
export function applySeals(sim: Sim): void { const p = sim.player; removePowers(p, 'seal:'); if (sim.hero.seals.gone === 1 && sim.map?.def.kind === 'town') sim.after(1.5, () => redress(sim)); if (sim.map?.def.kind !== 'rift') return; resetSeals(); for (const id of sim.hero.seals.on) { const d = id && SEAL.get(id); if (d) setPower(p, 'seal:' + d.id, d.power); } }
/** 过关给三枚：没有的里面挑，键位尽量不同，空着的键优先。上一次还没选就先记着，选完接着给。 */
export function offerSeals(sim: Sim): string[] {
  const S = sim.hero.seals; if (S.offer.length) { const n = S.owed ?? 0; if (S.own.length + n + 1 < SEALS.length) S.owed = n + 1; return S.offer; }
  const left = sim.rng.shuffle(SEALS.filter((s) => !S.own.includes(s.id))).sort((a, b) => Number(!!S.on[a.slot]) - Number(!!S.on[b.slot])), out: SealDef[] = [];
  for (const s of left) if (out.length < 3 && !out.some((o) => o.slot === s.slot)) out.push(s); for (const s of left) if (out.length < 3 && !out.includes(s)) out.push(s); return (S.offer = out.map((s) => s.id));
}
export function pickSeal(sim: Sim, id: string): Result { const S = sim.hero.seals; if (!S.offer.includes(id)) return { ok: false, reason: '不在这三枚里' }; S.offer = []; S.own.push(id); const r = wearSeal(sim, id); settle(sim); return r; }
/** 旧档进镇：补上被撤的渊印，当面打开三选一，只打开一次 */
function redress(sim: Sim): void { const S = sim.hero.seals; if (S.gone !== 1) return; S.gone = 2; settle(sim); if (S.offer.length) sim.bus.emit('ui:open', { panel: 'seals' }); }
/** 补发欠下的三选一；八枚已齐就改给一件没有的仙器。 */
function settle(sim: Sim): void { const S = sim.hero.seals, p = sim.player; while (S.owed && !S.offer.length) { S.owed--; if (!offerSeals(sim).length) { giftLegendary(sim, p.x, p.z); sim.bus.emit('notice', { text: '收势、定渊两枚渊印已撤去。其余已齐，补你一件仙器', tone: 'epic' }); } } if (!S.owed) { delete S.owed; if (!S.offer.length) delete S.gone; } }
export function wearSeal(sim: Sim, id: string): Result { const S = sim.hero.seals, d = SEAL.get(id); if (!d || !S.own.includes(id)) return { ok: false, reason: '还没得到这枚渊印' }; S.on[d.slot] = id; applySeals(sim); sim.bus.emit('seal:wear', { seal: id, slot: d.slot }); return { ok: true }; }

/** 当前流派用得上的：改的正是装着的技能，或与技能无关的通用件。 */
function fits(sim: Sim, l: LegendaryDef): number { const on = sim.hero.slots.map((s) => s?.skill), p = l.power(l.roll?.min ?? 0), ref = [...(p.skills ?? []).map((s) => s.skill), ...(p.triggers ?? []).flatMap((t) => [t.if?.skill ?? []].flat())].filter((s) => DB.skills.has(s)); return !ref.length ? (l.cls ? 2 : 1) : ref.some((s) => on.includes(s)) ? 3 : 0; }
/** 本门能用、还没得过的仙器 */
function lacking(sim: Sim): LegendaryDef[] { const h = sim.hero, have = new Set([...h.bag, ...Object.values(h.equip), ...sim.drops.map((d) => d.item)].map((i) => i?.legendary).filter(Boolean).concat(Object.keys(h.codex))); return [...DB.legendaries.values()].filter((l) => (!l.cls || l.cls === h.cls) && !l.notFor?.includes(h.cls) && !have.has(l.id) && (l.minLevel ?? 0) <= h.level); }
/** 守渊者必给的头一件：换上就更强的仙器。各部位轮着掷，头一件更强的就是它；掷不出就给一件没有的；全都有了，照身上那件仙器做成上古。 */
export function giftBetter(sim: Sim, x: number, z: number): void {
  const h = sim.hero, give = (it: ItemInstance): void => { if (it.legendary) { sim.count('legendary'); h.seen['leg:' + it.legendary] = true; } if (it.setPiece) h.seen['set:' + it.setPiece] = true; spawnDrop(sim, { kind: 'item', item: it, quality: it.quality, name: it.name }, x, z, 0); };
  for (let k = 0; k < 3; k++) for (const s of sim.rng.shuffle([...SLOTS])) { const it = rollItem(sim, h.level, { quality: 'legendary', slot: s.replace(/\d$/, '') as ItemSlot }); if (isUpgrade(sim, it)) return give(it); }
  if (lacking(sim).length) return giftLegendary(sim, x, z); const old = sim.rng.shuffle(Object.values(h.equip).filter((i) => i.legendary && !i.ancient))[0]; if (!old) return dropItem(sim, h.level, 'legendary', x, z, 0);
  const it = rollItem(sim, h.level, { legendary: old.legendary!, ancientChance: 1 }); liftFrom(it, old); give(it);
}
/** 首通保底：掉一件还没有的仙器，先挑正合当前技能的。 */
export function giftLegendary(sim: Sim, x: number, z: number): void {
  const h = sim.hero, pool = sim.rng.shuffle(lacking(sim)); const l = pool.sort((a, b) => fits(sim, b) - fits(sim, a))[0];
  const it = rollItem(sim, h.level, l ? { legendary: l.id } : { quality: 'legendary' }); spawnDrop(sim, { kind: 'item', item: it, quality: it.quality, name: it.name }, x, z, 0);
}
