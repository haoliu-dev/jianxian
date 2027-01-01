import { hyp } from '../../src/core/math';
import { DB } from '../../src/data/registry';
import { SLOT_CATS, type ClassId, type SkillDef } from '../../src/data/types';
import { cdOf, setVariant, SLOT, variantsOf } from '../../src/sim/hero';
import { deserialize, serialize, type SaveData } from '../../src/sim/save';
import type { Intent } from '../../src/sim/player';
import { Sim } from '../../src/sim/sim';
import { EventBus } from '../../src/core/events';
import { installDummy } from '../../tests/fixtures/dummy';
import { Duelist } from './duelist';
import { level } from './gear_curve';
import { mow } from './single';

/**
 * 新招提示体检：同一个主角、同一身装备，只把一个键换成提示的那招，量换前换后。
 * 单体打一个不死的头目靶，群体打围成一团的六个，割草一拨拨清小怪。护身技好了就放，绝技满了就放，按住的招会按住。
 * 用法：node tools/sim/run.mjs newmove [派,…|all] [招,…|all] [等级,…（L 为学会那级）=L] [主角数=4] [秒=45]
 */
class Hand extends Duelist { constructor() { super(0.12); } override next(s: Sim): Intent { const it = super.next(s), g = s.hero.slots[SLOT.guard], p = s.player; if (g && p.action?.skill?.category !== 'guard' && s.combatT > 0 && cdOf(s, g.skill).charges > 0) it.pressed[SLOT.guard] = it.held[SLOT.guard] = true; return it; } }
export const CLS: ClassId[] = ['sword', 'talisman', 'monk'];
/** 每键的第二招，按学会的先后 */
export const seconds = (cls: ClassId): SkillDef[] => { const l = [...DB.skills.values()].filter((d) => d.cls === cls); return l.filter((d) => l.some((q) => q.category === d.category && q.unlock < d.unlock)).sort((x, y) => x.unlock - y.unlock); };
const POOL = new Map<string, Map<number, SaveData>>();
/** 边打边换装练上来的主角；一次练到顶，沿途每级存一份 */
export function grown(cls: ClassId, lv: number, seed: number, top = lv): Sim {
  const key = `${cls}-${seed}`; let m = POOL.get(key); if (!m?.has(lv)) { const M = (m = new Map<number, SaveData>()); POOL.set(key, M); try { level(cls, 11 + seed * 17, (s, l) => { M.set(l, serialize(s)); if (l >= Math.max(lv, top)) throw 0; }); } catch (e) { if (e !== 0) throw e; } }
  const s = new Sim(new EventBus(), `nm-${seed}`); s.newHero(cls); s.debug.noSpawn = true; deserialize(s, JSON.parse(JSON.stringify(m.get(lv)!)) as SaveData); s.enterArea('zhenhun_tomb', 3); return s;
}
/** 五键都装头一招，再依次换上 use */
export function wear(s: Sim, use: readonly string[]): Sim { SLOT_CATS.forEach((_, i) => { const v = variantsOf(s, i)[0]; if (v) setVariant(s, v.id); }); for (const id of use) setVariant(s, id); return s; }
/** n 个不死靶子，每秒伤害；near 为开打时离多远 */
export function dps(s: Sim, k: number, sec: number, n: number, near = 5): { v: number; by: Map<string, number> } {
  let z = 77 + k; const mr = Math.random; Math.random = () => (z = (z * 48271) % 2147483647) / 2147483647; const p = s.player, mk = s.map.marker('boss')!; s.objects = s.objects.filter((o) => hyp(o.x - mk.x, o.z - mk.z) > 40); for (const a of [...s.actors]) if (a.kind === 'monster') s.despawn(a); p.teleport(mk.x, mk.z + near); s.hero.momentum = 0; s.debug.god = true;
  const ms = Array.from({ length: n }, (_, i) => { const m = s.spawnMonster('walking_corpse', mk.x + (i ? Math.cos(i * 1.05) * 1.6 : 0), mk.z + (i ? Math.sin(i * 1.05) * 1.6 : 0), { tier: 'boss', level: s.hero.level, pack: 1 }); m.stats.setBase('maxLife', 1e13); m.life = m.maxLife; m.mass = 1e6; m.stats.setBase('moveSpeed', 0); s.wake(m); return m; }), ids = new Set(ms.map((m) => m.id));
  const by = new Map<string, number>(); let sum = 0, t0 = 0; s.bus.on('hit', (e) => { if (!e.byPlayer || !ids.has(e.target)) return; t0 ||= s.time; sum += e.amount; by.set(e.skill, (by.get(e.skill) ?? 0) + e.amount); });
  const b = new Hand(); for (let i = 0; i < 60 * 240 && (!t0 || s.time - t0 < sec); i++) s.step(b.next(s)); Math.random = mr; return { v: sum / sec, by };
}
export interface Swap { one: number; six: number; mow: number; note: string; each: number[] }
/** 换前换后之比（几个主角取平均）。before 为此前已经换上的招 */
export function swap(cls: ClassId, id: string, lv: number, o: { n?: number; sec?: number; before?: string[]; top?: number; mow?: boolean; near?: number } = {}): Swap {
  installDummy(); const n = o.n ?? 4, sec = o.sec ?? 45, bf = o.before ?? [], q = { one: 0, six: 0, mow: 0, each: [] as number[] }; let note = '';
  for (let k = 0; k < n; k++) { const mk = (use: string[]): Sim => wear(grown(cls, lv, k, o.top), use), r = (t: 1 | 6): number => { const a = dps(mk(bf), k, sec, t, o.near), b = dps(mk([...bf, id]), k, sec, t, o.near); if (!k && t === 1) note = [a, b].map((x) => [...x.by].sort((i, j) => j[1] - i[1]).slice(0, 6).map(([w, v]) => `${w}${((v / x.v / sec) * 100).toFixed(0)}`).join(' ')).join(' → '); return b.v / a.v; }; const a = r(1); q.each.push(a); q.one += a / n; q.six += r(6) / n; if (o.mow) q.mow += mow(mk([...bf, id]), k, 60).kpm / mow(mk(bf), k, 60).kpm / n; }
  return { ...q, note };
}
export default function main(a: string[]): void {
  const pick = (x: string | undefined, id: string): boolean => !x || x === 'all' || x.split(',').includes(id), P = (v: number): string => (v * 100).toFixed(0) + '%';
  for (const cls of CLS) if (pick(a[0], cls)) for (const [i, d] of seconds(cls).entries()) if (pick(a[1], d.id)) for (const l of (a[2] ?? 'L').split(',')) for (const chain of l === 'L' && i ? [false, true] : [false]) {
    const lv = l === 'L' ? d.unlock : Number(l); if (lv < d.unlock) continue; const r = swap(cls, d.id, lv, { n: Number(a[3] ?? 4), sec: Number(a[4] ?? 45), before: chain ? seconds(cls).slice(0, i).map((x) => x.id) : [], top: 30, mow: true, ...(process.env.NEAR ? { near: Number(process.env.NEAR) } : {}) });
    console.log(`${cls} ${d.name} ${lv}级${chain ? '（前面的都换了）' : ''} 单体 ${P(r.one)}（${r.each.map(P).join(' ')}） 六靶 ${P(r.six)} 割草 ${P(r.mow)} | ${r.note}`);
  }
}
