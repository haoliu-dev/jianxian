import { SEAL, SEALS, type SealDef } from '../../data/seals';
import { DB } from '../../data/registry';
import type { LegendaryDef } from '../../data/types';
import { resetSeals } from '../behaviors/seals';
import { rollItem } from '../itemgen';
import { spawnDrop } from '../loot';
import { removePowers, setPower } from '../powers';
import type { Sim } from '../sim';
import type { Result } from '../crafting';

/** 渊印存档：own 已得；on 按键位生效；offer 待选（没选就一直留着）。 */
export interface SealSave { own: string[]; on: (string | null)[]; offer: string[] }
export const newSeals = (): SealSave => ({ own: [], on: [null, null, null, null, null], offer: [] });
/** 首通必得仙器的层 */
export const GIFTS = [5, 10, 15, 20];

/** 把生效的渊印挂到主角身上；不在渊里就全部卸下。换区、换印后调用。 */
export function applySeals(sim: Sim): void { const p = sim.player; removePowers(p, 'seal:'); if (sim.map?.def.kind !== 'rift') return; resetSeals(); for (const id of sim.hero.seals.on) { const d = id && SEAL.get(id); if (d) setPower(p, 'seal:' + d.id, d.power); } }
/** 过关给三枚：没有的里面挑，键位尽量不同，空着的键优先。 */
export function offerSeals(sim: Sim): string[] {
  const S = sim.hero.seals, left = sim.rng.shuffle(SEALS.filter((s) => !S.own.includes(s.id))).sort((a, b) => Number(!!S.on[a.slot]) - Number(!!S.on[b.slot])), out: SealDef[] = [];
  for (const s of left) if (out.length < 3 && !out.some((o) => o.slot === s.slot)) out.push(s); for (const s of left) if (out.length < 3 && !out.includes(s)) out.push(s); return (S.offer = out.map((s) => s.id));
}
export function pickSeal(sim: Sim, id: string): Result { const S = sim.hero.seals; if (!S.offer.includes(id)) return { ok: false, reason: '不在这三枚里' }; S.offer = []; S.own.push(id); return wearSeal(sim, id); }
export function wearSeal(sim: Sim, id: string): Result { const S = sim.hero.seals, d = SEAL.get(id); if (!d || !S.own.includes(id)) return { ok: false, reason: '还没得到这枚渊印' }; S.on[d.slot] = id; applySeals(sim); sim.bus.emit('seal:wear', { seal: id, slot: d.slot }); return { ok: true }; }

/** 当前流派用得上的：改的正是装着的技能，或与技能无关的通用件。 */
function fits(sim: Sim, l: LegendaryDef): number { const on = sim.hero.slots.map((s) => s?.skill), p = l.power(l.roll?.min ?? 0), ref = [...(p.skills ?? []).map((s) => s.skill), ...(p.triggers ?? []).flatMap((t) => [t.if?.skill ?? []].flat())].filter((s) => DB.skills.has(s)); return !ref.length ? (l.cls ? 2 : 1) : ref.some((s) => on.includes(s)) ? 3 : 0; }
/** 首通保底：掉一件还没有的仙器，先挑正合当前技能的。 */
export function giftLegendary(sim: Sim, x: number, z: number): void {
  const h = sim.hero, have = new Set([...h.bag, ...Object.values(h.equip)].map((i) => i?.legendary).filter(Boolean).concat(Object.keys(h.codex))); const pool = sim.rng.shuffle([...DB.legendaries.values()].filter((l) => (!l.cls || l.cls === h.cls) && !l.notFor?.includes(h.cls) && !have.has(l.id) && (l.minLevel ?? 0) <= h.level)); const l = pool.sort((a, b) => fits(sim, b) - fits(sim, a))[0];
  const it = rollItem(sim, h.level, l ? { legendary: l.id } : { quality: 'legendary' }); spawnDrop(sim, { kind: 'item', item: it, quality: it.quality, name: it.name }, x, z, 0);
}
