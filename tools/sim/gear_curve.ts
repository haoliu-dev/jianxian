import { DB, need } from '../../src/data/registry';
import { TIER, armorDR, monsterXp, xpNeed } from '../../src/data/curves';
import type { ClassId, ItemInstance, SlotId } from '../../src/data/types';
import type { Sim } from '../../src/sim/sim';
import { compareEquip, evaluate } from '../../src/sim/itemeval';
import { dropFor } from '../../src/sim/loot';
import { rollItem } from '../../src/sim/itemgen';
import { refreshHero, setSlot, skillDef } from '../../src/sim/hero';
import { Bot } from '../../src/sim/bot';
import { offense } from '../../src/sim/combat';
import { MIX, lab } from './loot_report';

/** 装备强度曲线：按真实掉落从 1 级升到 60 级，边打边换上更强的，逐级量 TTK 与生存。目标：杂兵 1–2 击、精英 8–15 秒、被 8 只杂兵围殴 6–8 秒死。 */
export interface Row { lv: number; hit: number; core: number; blue: number; gold: number; live: number; dps: number; ehp: number; duel: number; wear: string }
const first = (l: readonly { kind: string }[]): number => { for (const e of l as { kind: string; damage?: { coef: number }; do?: { kind: string }[]; onEnd?: { kind: string }[] }[]) { if (e.damage) return e.damage.coef; const c = first(e.do ?? e.onEnd ?? []); if (c) return c; } return 0; };
export function measure(s: Sim, lv = s.hero.level): Row {
  const h = s.hero, p = s.player, P = p.stats, ev = evaluate(s), m = (t: 'trash' | 'blue' | 'gold') => s.spawnMonster('walking_corpse', 0, 0, { level: lv, tier: t }), t = m('trash'), dr = 1 - armorDR(t.stats.get('armor'), lv); const crit = 1 + Math.min(1, P.get('critChance')) * P.get('critDamage');
  const per = (i: number): number => { const l = h.slots[i]; if (!l) return 0; const d = skillDef(s, l.skill); const a = d.stages.map((g) => g.timeline.reduce((x, y) => x + first(y.do), 0)); return (a.reduce((x, y) => x + y, 0) / a.length) * offense(p, d.id, d.tags, 'physical') * crit * dr; };
  const q: Record<string, number> = {}; for (const it of Object.values(h.equip)) if (it) q[it.quality] = (q[it.quality] ?? 0) + 1; const taken = (8 / 2.6) * t.stats.get('weaponDamage'); const blue = m('blue').maxLife, gold = m('gold').maxLife; for (const a of s.actors) if (a !== p) s.despawn(a);
  return { lv, hit: t.maxLife / Math.max(1, per(0)), core: t.maxLife / Math.max(1, per(1)), blue: blue / (ev.damage * dr), gold: gold / (ev.damage * dr), live: ev.toughness / taken, dps: ev.damage, ehp: ev.toughness, duel: duel(s, 'gold'), wear: (['set', 'legendary', 'rare', 'magic', 'common'] as const).filter((k) => q[k]).map((k) => q[k] + { set: '青', legendary: '仙', rare: '宝', magic: '灵', common: '凡' }[k]).join('') };
}
/** 实战 TTK：机器人真打一只会动的金精英，主角无敌，取秒数。 */
export function duel(s: Sim, tier: 'blue' | 'gold', id = 'walking_corpse'): number { const b = new Bot(); b.autoEquip = false; s.debug.god = true; for (const a of s.actors) if (a !== s.player) s.despawn(a); s.zones = []; s.projectiles = []; s.telegraphs = []; s.hero.cds.clear(); s.player.resource = 0; const m = s.spawnMonster(id, s.player.x + 4, s.player.z, { level: s.hero.level, tier }); s.wake(m); let t = 0; while (!m.dead && t < 60 * 90) { s.step(b.next(s)); t++; } s.debug.god = false; return t / 60; }
const LOAD: Record<ClassId, [string, number][]> = { sword: [['sw_flow', 1], ['sw_wave', 1], ['sw_dash', 2], ['sw_wheel', 3], ['sw_rain', 8], ['sw_heaven', 16]], talisman: [], monk: [] };
export function level(cls: ClassId, seed: number, at: (s: Sim, lv: number) => void): Sim {
  const s = lab(1, cls, seed), h = s.hero; const load = LOAD[cls].length ? LOAD[cls] : [...DB.skills.values()].filter((k) => k.cls === cls).map((k): [string, number] => [k.id, k.unlock]);
  h.equip = { weapon: h.equip.weapon ?? rollItem(s, 1, { quality: 'common', slot: 'weapon' }) }; refreshHero(s);
  for (let lv = 1; lv <= 60; lv++) {
    h.level = lv; load.forEach(([id, u], i) => { if (u <= lv && i < 6 && h.slots[i]?.skill !== id) setSlot(s, i, id); }); refreshHero(s); at(s, lv); if (lv === 60) break;
    const w = MIX.reduce((x, y) => x + y[1], 0), xp = MIX.reduce((x, [t, k]) => x + (k / w) * TIER[t].xp, 0) * monsterXp(lv), kills = Math.max(12, Math.round(xpNeed(lv) / xp)); const mons = new Map(MIX.map(([t]) => [t, s.spawnMonster('walking_corpse', 0, 0, { level: lv, tier: t })]));
    for (let i = 0; i < kills; i++) dropFor(s, mons.get(s.rng.weighted(MIX, (m) => m[1])[0])!); for (const d of s.drops) if (d.kind === 'item') wearIfBetter(s, d.item!); s.drops = []; for (const a of s.actors) if (a !== s.player) s.despawn(a);
  } return s;
}
function wearIfBetter(s: Sim, it: ItemInstance): void { const c = compareEquip(s, it); if (c.damage * 1.2 + c.toughness > 0.01) { s.hero.equip[c.slot] = it; refreshHero(s); } }
/** 终局标杆：同等级满身某品质（取 5 套平均）。 */
export function gearset(cls: ClassId, kind: 'naked' | 'rare' | 'leg' | 'ancient', seed: number): Sim {
  const s = lab(60, cls, seed); LOAD[cls].forEach(([id], i) => setSlot(s, i, id)); s.hero.equip = { weapon: rollItem(s, 60, { quality: 'common', slot: 'weapon' }) }; refreshHero(s); if (kind === 'naked') return s;
  const slots: SlotId[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
  for (const sl of slots) { const slot = sl.startsWith('ring') ? 'ring' : sl; let best: ItemInstance | null = null, bv = -9; for (let i = 0; i < (kind === 'rare' ? 12 : 5); i++) { const it = rollItem(s, 60, { quality: kind === 'rare' ? 'rare' : 'legendary', slot: slot as 'ring', ancientChance: kind === 'ancient' ? 1 : 0 }); if (kind !== 'rare') it.sockets = [{ gem: 'gem_fire', tier: kind === 'ancient' ? 7 : 4 }]; if (kind !== 'rare' && it.quality !== 'legendary') continue; const c = compareEquip(s, it, sl); const v = c.damage * 1.2 + c.toughness; if (v > bv) { bv = v; best = it; } } if (best) { s.hero.equip[sl] = best; refreshHero(s); } } return s;
}
export function avg(cls: ClassId, seeds: number): Row[] { const acc = new Map<number, Row[]>(); for (let i = 1; i <= seeds; i++) level(cls, i * 13, (s, lv) => { if (lv === 1 || lv % 5 === 0 || lv === 3) (acc.get(lv) ?? acc.set(lv, []).get(lv)!).push(measure(s)); }); return [...acc.values()].map((l) => { const o = { ...l[0]! }; for (const k of ['hit', 'core', 'blue', 'gold', 'live', 'dps', 'ehp', 'duel'] as const) o[k] = l.reduce((x, y) => x + y[k], 0) / l.length; return o; }); }
export default function main(args: string[]): void {
  const n = Number(args[0] ?? 6), f = (v: number, d = 1): string => v.toFixed(d); need(DB.monsters, 'walking_corpse');
  for (const cls of ['sword'] as const) { console.log(`## 强度曲线 ${cls}（${n} 个种子平均，靶子为行尸 1.35 倍基准血）\n\n| 级 | 杂兵需主攻数 | 杂兵需核心数 | 蓝精英秒 | 金精英秒 | 金精英实战秒 | 8 只围殴撑秒 | 伤害 | 坚韧 | 穿戴(种子1) |\n|---|---|---|---|---|---|---|---|---|---|`); for (const r of avg(cls, n)) console.log(`| ${r.lv} | ${f(r.hit)} | ${f(r.core)} | ${f(r.blue)} | ${f(r.gold)} | ${f(r.duel)} | ${f(r.live)} | ${f(r.dps, 0)} | ${f(r.ehp, 0)} | ${r.wear} |`); }
  console.log('\n## 60 级标杆（剑修，不含触发类特效）\n\n| 装备 | 伤害倍数 | 坚韧倍数 | 金精英实战秒(凡尘) | 围殴撑秒(凡尘) |\n|---|---|---|---|---|'); let b: Row | null = null; for (const [k, name] of [['naked', '仅凡品兵刃'], ['rare', '满身宝品(12选1)'], ['leg', '满身仙器+4阶宝石'], ['ancient', '满身上古+8阶宝石']] as const) { const l = Array.from({ length: n }, (_, i) => measure(gearset('sword', k, i * 7 + 1))); const m = (q: 'dps' | 'ehp' | 'duel' | 'live'): number => l.reduce((x, y) => x + y[q], 0) / n; const r = { ...l[0]!, dps: m('dps'), ehp: m('ehp'), duel: m('duel'), live: m('live') }; b ??= r; console.log(`| ${name} | ×${f(r.dps / b.dps, 2)} | ×${f(r.ehp / b.ehp, 2)} | ${f(r.duel)} | ${f(r.live)} |`); }
}
