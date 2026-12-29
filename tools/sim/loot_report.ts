import { EventBus } from '../../src/core/events';
import { DB, need } from '../../src/data/registry';
import type { ItemQuality } from '../../src/data/types';
import type { Tier } from '../../src/core/events';
import { Sim } from '../../src/sim/sim';
import { rollItem } from '../../src/sim/itemgen';
import { dropFor, rollQuality } from '../../src/sim/loot';
import { refreshHero } from '../../src/sim/hero';

/** 一次典型推图的击杀构成（每 100 只）。 */
export const MIX: [Tier, number][] = [['trash', 87.5], ['minion_of_gold', 7], ['blue', 4], ['gold', 1.4], ['miniboss', 0.1]];
const Q: ItemQuality[] = ['common', 'magic', 'rare', 'legendary', 'set'];
const pc = (v: number, d = 2): string => (v * 100).toFixed(d) + '%';
export function lab(level: number, cls: 'sword' | 'talisman' | 'monk' = 'sword', seed = 7): Sim { const s = new Sim(new EventBus(), seed); s.debug.noSpawn = true; s.newHero(cls); s.hero.level = level; s.enterArea('qingming_road', seed); s.objects = []; Object.assign(s.map.grid, { nearest: (x: number, z: number) => ({ x, z }) }); refreshHero(s); return s; }
export default function main(args: string[]): void {
  const N = Number(args[0] ?? 100000); const t0 = Date.now();
  console.log(`# 掉落模拟：每行 ${N} 次击杀，构成 ${MIX.map(([t, w]) => t + ' ' + w + '%').join(' / ')}\n`);
  console.log('| 场景 | 件/百杀 | 凡 | 灵 | 宝 | 仙 | 青 | 橙青间隔(件) 中位/90%/最长 | 每件橙青所需击杀 | 上古占橙青 | 宝石/百杀 | 前20件橙不重复 |\n|---|---|---|---|---|---|---|---|---|---|---|---|');
  const row = (name: string, level: number, diff: string, luck: number): void => {
    const s = lab(level); s.diff = need(DB.difficulties, diff); s.player.stats.setBase('luck', luck); const mons = new Map(MIX.map(([t]) => [t, s.spawnMonster('walking_corpse', 0, 0, { level, tier: t })])); const n: Record<string, number> = {}; let items = 0, gems = 0, anc = 0, gap = 0; const gaps: number[] = [], first: string[] = [];
    s.hero.seen.firstElite = true; for (let i = 0; i < N; i++) { dropFor(s, mons.get(s.rng.weighted(MIX, (m) => m[1])[0])!); for (const d of s.drops) { if (d.kind === 'gem') gems++; if (d.kind !== 'item') continue; items++; gap++; const q = d.item!.quality; n[q] = (n[q] ?? 0) + 1; if (q === 'legendary' || q === 'set') { gaps.push(gap); gap = 0; if (d.item!.ancient) anc++; if (d.item!.legendary && first.length < 20) first.push(d.item!.legendary); } } s.drops = []; }
    gaps.sort((a, b) => a - b); const at = (p: number): number => gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * p))] ?? 0; const top = gaps.length;
    console.log(`| ${name} | ${((items / N) * 100).toFixed(1)} | ${Q.map((q) => pc((n[q] ?? 0) / items)).join(' | ')} | ${at(0.5)}/${at(0.9)}/${at(1)} | ${(N / Math.max(1, top)).toFixed(0)} | ${pc(anc / Math.max(1, top), 1)} | ${((gems / N) * 100).toFixed(1)} | ${new Set(first).size}/${first.length} |`);
  };
  row('5 级 凡尘', 5, 'mortal', 0); row('20 级 凡尘', 20, 'mortal', 0); row('40 级 凡尘', 40, 'mortal', 0); row('60 级 凡尘', 60, 'mortal', 0); row('60 级 凡尘 魔寻100%', 60, 'mortal', 1);
  for (const d of [...DB.difficulties.values()].filter((x) => x.id !== 'mortal')) row(`60 级 ${d.name}`, 60, d.id, 0);
  console.log('\n## 单怪阶品质（60 级凡尘，每阶 ' + N + ' 件）\n\n| 怪阶 | 凡 | 灵 | 宝 | 仙 | 青 |\n|---|---|---|---|---|---|');
  for (const [t, b] of [['trash', 1], ['minion_of_gold', 1.2], ['blue', 1.7], ['gold', 3], ['miniboss', 4], ['boss', 6]] as const) { const s = lab(60), n: Record<string, number> = {}; for (let i = 0; i < N; i++) { const q = rollQuality(s, b); n[q] = (n[q] ?? 0) + 1; } console.log(`| ${t}(×${b}) | ${Q.map((q) => pc((n[q] ?? 0) / N)).join(' | ')} |`); }
  const s = lab(60), af = new Map<string, number>(); let tot = 0; for (let i = 0; i < N; i++) for (const a of rollItem(s, 60, { quality: 'rare' }).affixes) { af.set(a.id, (af.get(a.id) ?? 0) + 1); tot++; } const l = [...af].sort((a, b) => b[1] - a[1]); const never = [...DB.affixes.values()].filter((a) => (!a.cls || a.cls === 'sword') && !af.has(a.id)).map((a) => a.id);
  console.log(`\n## 词缀（剑修 60 级宝品 ${N} 件，共 ${tot} 条，${af.size} 种）\n\n最常见：${l.slice(0, 8).map(([k, v]) => `${k} ${pc(v / tot, 1)}`).join('、')}\n最少见：${l.slice(-8).map(([k, v]) => `${k} ${pc(v / tot, 2)}`).join('、')}\n从未出现：${never.join('、') || '无'}`);
  console.error(`用时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
