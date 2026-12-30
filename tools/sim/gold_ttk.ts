import type { Sim } from '../../src/sim/sim';
import { Duelist, hero } from './duelist';
const q = (l: number[], k: number): number => { const a = [...l].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * k))]! : NaN; };
class B extends Duelist { protected override foe(sim: Sim) { return sim.nearestEnemy(sim.player, sim.player.x, sim.player.z, 14); } }
/** 金怪时长抽样：在区域里逐组刷金怪连随从，量首击到金怪倒下的秒数。用法: node tools/sim/run.mjs gold_ttk huangci_village 10 [每职业只数] [职业] */
export default function main(a: string[]): void {
  const area = a[0]!, lv = Number(a[1]), N = Number(a[2] ?? 6), all: number[] = [], per = new Map<string, number[]>(); let die = 0, late = 0; const put = (k: string, t: number): void => { const l = per.get(k); if (l) l.push(t); else per.set(k, [t]); };
  for (const cls of ['sword', 'talisman', 'monk'] as const) { if (a[3] && a[3] !== cls) continue; for (let n = 0; n < N; n++) {
    const s = hero(cls, lv, 45 + n * 7); s.debug.noSpawn = true; s.debug.god = false; s.enterArea(area, 3 + n); const p = s.player, spots = s.map.packs; s.hero.potions = 4; const k = spots[(n * 5 + 2) % spots.length]!, st = s.map.grid.nearest(k.x, k.z + 7, 0.6, 12) ?? k; p.teleport(st.x, st.z); s.player.life = p.maxLife;
    const g = s.spawnPack({ pack: k.pack, x: k.x, z: k.z, rank: 'gold' }).find((m) => m.tier === 'gold')!; let t0 = 0, dead = false; s.bus.on('hit', (e) => { if (e.target === g.id && !t0) t0 = s.time; }); s.bus.on('player:death', () => { dead = true; });
    const b = new B(0.12); for (let i = 0; i < 90 * 60 && !g.dead && !dead; i++) s.step(b.next(s)); if (dead) { die++; continue; } if (!g.dead) { late++; put('未完 ' + g.def!.id, 90); all.push(90); continue; } const t = s.time - t0; all.push(t); put(cls, t); put(g.def!.id, t); for (const x of g.affixes) put('  ' + x, t); } }
  console.log(`${area} Lv${lv} 金怪 n${all.length} 中位 ${q(all, 0.5).toFixed(1)}s p90 ${q(all, 0.9).toFixed(1)}s 最长 ${Math.max(...all).toFixed(1)}s 主角死 ${die} 九十秒未完 ${late}`); for (const [k, l] of [...per].sort((x, y) => q(y[1], 0.5) - q(x[1], 0.5))) console.log(`  ${k.padEnd(18)} n${l.length} 中位 ${q(l, 0.5).toFixed(1)} 最长 ${Math.max(...l).toFixed(1)}`);
}
