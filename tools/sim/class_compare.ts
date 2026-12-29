import type { ClassId, SlotId } from '../../src/data/types';
import { DB } from '../../src/data/registry';
import type { Sim } from '../../src/sim/sim';
import { Bot } from '../../src/sim/bot';
import { compareEquip } from '../../src/sim/itemeval';
import { rollItem } from '../../src/sim/itemgen';
import { refreshHero, setRune, setSlot } from '../../src/sim/hero';
import { lab } from './loot_report';

/** 三派同级同装对照：机器人真打。清图=连清 4 波各 14 只杂兵的秒数；单体=打一只金精英的秒数；险=清图时损失的气血倍数。 */
const LOAD: Record<ClassId, [string, string?][]> = {
  sword: [['sw_flow', 'sw_flow_b'], ['sw_wave', 'sw_wave_a'], ['sw_dash', 'sw_dash_b'], ['sw_wheel', 'sw_wheel_a'], ['sw_array', 'sw_array_a'], ['sw_heaven', 'sw_heaven_b']],
  talisman: [['ta_fire', 'ta_fire_a'], ['ta_chain', 'ta_chain_b'], ['ta_blink', 'ta_blink_b'], ['ta_doll', 'ta_doll_a'], ['ta_seal', 'ta_seal_c'], ['ta_storm', 'ta_storm_a']],
  monk: [['mo_fist', 'mo_fist_b'], ['mo_quake', 'mo_quake_a'], ['mo_charge', 'mo_charge_b'], ['mo_roar', 'mo_roar_b'], ['mo_drag', 'mo_drag_b'], ['mo_avatar', 'mo_avatar_a']],
};
const SL: SlotId[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
export function fighter(cls: ClassId, lv: number, seed: number): Sim {
  const s = lab(lv, cls, seed), h = s.hero; h.level = lv; h.slots.fill(null); refreshHero(s);
  LOAD[cls].forEach(([id, r], i) => { setSlot(s, i, id); if (r) setRune(s, id, r); });
  h.equip = { weapon: rollItem(s, lv, { quality: 'rare', slot: 'weapon' }) }; refreshHero(s);
  for (const sl of SL) { let bv = -9; for (let i = 0; i < 3; i++) { const it = rollItem(s, lv, { quality: 'rare', slot: sl.replace(/\d/, '') as 'ring' }), c = compareEquip(s, it, sl), v = c.damage + c.toughness; if (v > bv) { bv = v; h.equip[sl] = it; } } refreshHero(s); }
  Object.assign(s.map.grid, { dist: () => 50, clear: () => true, resolve: () => undefined }); s.debug.noSpawn = true; s.player.life = s.player.maxLife; return s;
}
function clean(s: Sim): void { for (const a of [...s.actors]) if (a !== s.player && !a.good) s.despawn(a); s.zones = []; s.projectiles = []; s.telegraphs = []; }
export function run(cls: ClassId, lv: number, seed: number): { clear: number; single: number; risk: number; by: Map<string, number> } {
  const by = new Map<string, number>(); const s = fighter(cls, lv, seed), p = s.player, b = new Bot(); b.autoEquip = false; let hurt = 0; s.debug.god = false; s.bus.on('hit', (e) => { if (e.byPlayer) by.set(e.skill, (by.get(e.skill) ?? 0) + e.amount); });
  const hx = p.x, hz = p.z; let clear = 0;
  for (let w = 0; w < 4; w++) { p.life = p.maxLife; p.teleport(hx, hz); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 6 + (i % 5) * 0.7, q = s.map.grid.nearest(hx + Math.cos(a) * r * (i < 9 ? 1 : 0.7), hz + Math.sin(a) * r, 0.5, 6)!; const m = s.spawnMonster(i % 7 === 6 ? 'dummy_archer' : 'walking_corpse', q.x, q.z, { level: lv }); s.wake(m); m.noLoot = true; } let t = 0; while (t < 60 * 60 && s.actors.some((a) => !a.good && !a.dead)) { if (t % 60 === 59) for (const m of s.actors) if (!m.good && !m.dead) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (d > 10) m.teleport(p.x + (m.x - p.x) / d * 8, p.z + (m.z - p.z) / d * 8); } const l = p.life; s.step(b.next(s)); if (p.life < l) hurt += (l - p.life) / p.maxLife; if (p.life < p.maxLife * 0.5) p.life = p.maxLife; t++; } clear += t / 60; clean(s); }
  let single = 0; for (let k = 0; k < 2; k++) { s.hero.cds.clear(); p.teleport(hx, hz); p.life = p.maxLife; const m = s.spawnMonster('walking_corpse', hx + 5, hz, { level: lv, tier: 'gold' }); s.wake(m); let t = 0; while (!m.dead && t < 60 * 90) { s.step(b.next(s)); if (p.life < p.maxLife * 0.5) p.life = p.maxLife; t++; } single += t / 120; clean(s); }
  return { clear, single, risk: hurt / 4, by };
}
export default function main(a: string[]): void {
  const n = Number(a[0] ?? 4), lvs = a[1] ? a[1].split(',').map(Number) : [10, 25, 45, 60]; void DB;
  for (const lv of lvs) { const R = (['sword', 'talisman', 'monk'] as const).map((c) => { const l = Array.from({ length: n }, (_, i) => run(c, lv, i * 17 + 5)); const m = (f: (r: (typeof l)[number]) => number): number => l.reduce((x, y) => x + f(y), 0) / n; const by = new Map<string, number>(); for (const r of l) for (const [k, v] of r.by) by.set(k, (by.get(k) ?? 0) + v); const T = [...by.values()].reduce((x, y) => x + y, 0); return { c, clear: m((r) => r.clear), single: m((r) => r.single), risk: m((r) => r.risk), top: [...by].sort((x, y) => y[1] - x[1]).slice(0, 7).map(([k, v]) => `${k} ${Math.round((v / T) * 100)}`).join(' ') }; });
    const mc = R.reduce((x, r) => x + r.clear, 0) / 3, ms = R.reduce((x, r) => x + r.single, 0) / 3; console.log(`\n## ${lv} 级`); for (const r of R) console.log(`${r.c.padEnd(9)} 清图 ${r.clear.toFixed(1)}s (${(r.clear / mc).toFixed(2)})  单体 ${r.single.toFixed(1)}s (${(r.single / ms).toFixed(2)})  险 ${r.risk.toFixed(2)}  | ${r.top}`); }
}
