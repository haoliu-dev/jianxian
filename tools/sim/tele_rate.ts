import type { Sim } from '../../src/sim/sim';
import { Duelist, hero } from './duelist';
const q = (l: number[], k: number): number => { const a = [...l].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * k))]! : NaN; };
class B extends Duelist { protected override foe(sim: Sim) { return sim.nearestEnemy(sim.player, sim.player.x, sim.player.z, 11); } }
/** 节奏体检：每分钟预警数(分致命/来源)、各档怪从首击到击杀的秒数(分词缀)、受伤来源。用法: node tools/sim/run.mjs tele_rate qingming_road 6 [秒] [张数] [职业] */
export default function main(a: string[]): void {
  const area = a[0]!, lv = Number(a[1]), T = Number(a[2] ?? 150), N = Number(a[3] ?? 3), tele = new Map<string, number>(), hurt = new Map<string, number>(), ttk = new Map<string, number[]>(); let min = 0, total = 0, lethal = 0, kills = 0, die = 0;
  const add = (m: Map<string, number>, k: string, v: number): void => { m.set(k, (m.get(k) ?? 0) + v); }; const put = (k: string, v: number): void => { const l = ttk.get(k); if (l) l.push(v); else ttk.set(k, [v]); };
  for (const cls of ['sword', 'talisman', 'monk'] as const) { if (a[4] && a[4] !== cls) continue; const row: string[] = []; for (let n = 0; n < N; n++) {
    const s = hero(cls, lv, 45 + n * 7); s.debug.noSpawn = s.debug.god = false; s.enterArea(area, 3 + n); const p = s.player, first = new Map<number, number>(); s.hero.potions = 4; let mine = 0;
    s.bus.on('telegraph', (e) => { if (Math.hypot(e.x - p.x, e.z - p.z) > 12) return; mine++; if (e.lethal) lethal++; add(tele, e.def + '/' + e.skill + (e.lethal ? '!' : ''), 1); });
    s.bus.on('hit', (e) => { if (e.target === p.id) add(hurt, e.skill, e.amount / p.maxLife); else if (!first.has(e.target)) first.set(e.target, s.time); });
    s.bus.on('actor:death', (e) => { const m = s.byId.get(e.actor), f = first.get(e.actor); if (!m || m.good || m.noLoot || f === undefined) return; kills++; const t = s.time - f; put(e.tier, t); if (e.tier === 'blue' || e.tier === 'gold') for (const x of m.affixes) put('  ' + x, t); }); s.bus.on('player:death', () => die++);
    const b = new B(0.12); for (let i = 0; i < T * 60; i++) s.step(b.next(s)); min += T / 60; total += mine; row.push((mine / (T / 60)).toFixed(0)); } console.log(cls, '预警/分', row.join(' ')); }
  const top = (m: Map<string, number>, f: (v: number) => string): string => [...m].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, v]) => k + ' ' + f(v)).join('  ');
  console.log(`${area} Lv${lv}: 预警 ${(total / min).toFixed(1)}/分 (致命 ${(lethal / min).toFixed(1)}) 击杀 ${(kills / min).toFixed(0)}/分 死 ${die}\n 圈 ${top(tele, (v) => (v / min).toFixed(1))}\n 伤 ${top(hurt, (v) => ((v / min) * 100).toFixed(0) + '%/分')}`);
  for (const [k, l] of [...ttk].sort((x, y) => (x[0] < y[0] ? 1 : -1))) console.log(` ${k.padEnd(16)} n${l.length} 中位 ${q(l, 0.5).toFixed(1)}s p90 ${q(l, 0.9).toFixed(1)}s 最长 ${Math.max(...l).toFixed(1)}s`);
}
