import { EventBus } from '../../src/core/events';
import { CLASS_IDS, type ClassId } from '../../src/data/types';
import { StoryBot } from '../../src/sim/bot';
import { Sim } from '../../src/sim/sim';
import { equipBest, evaluate, isUpgrade, upgradeScore } from '../../src/sim/itemeval';
import { temperAll } from '../../src/sim/crafting';
import { monsterLife } from '../../src/data/curves';

/** 逐级成长：机器人从新档走主线，见到「更强」就换。每级一行。用法: growth [种子数=3] [职业|all] [到几级=20] [最多分钟=60] */
interface Row { min: number; kills: number; drops: number; swaps: number; jumps: number[]; fill: number; ask: number; many: number; temper: number; dps: number; ehp: number; n: number; area: Set<string> }
export default function main(a: string[]): void {
  const n = Number(a[0] ?? 3), to = Number(a[2] ?? 20), mins = Number(a[3] ?? 60);
  for (const cls of a[1] && a[1] !== 'all' ? [a[1] as ClassId] : CLASS_IDS) {
    const L = new Map<number, Row>(), gaps: number[] = [], dry: string[] = []; const at = (lv: number): Row => { let r = L.get(lv); if (!r) L.set(lv, (r = { min: 0, kills: 0, drops: 0, swaps: 0, jumps: [], fill: 0, ask: 0, many: 0, temper: 0, dps: 0, ehp: 0, n: 0, area: new Set() })); return r; };
    for (let k = 0; k < n; k++) {
      const bus = new EventBus(), s = new Sim(bus, k * 13 + 1), bot = new StoryBot(); bot.autoEquip = false; s.newHero(cls); const door: { to: [string, string | undefined] | null } = { to: null }; s.onExit = (x, p) => { door.to = [x, p]; }; let last = 0, seen = 0;
      const touch = (): void => { const g = s.time - last; gaps.push(g); if (g > 300) dry.push(`${cls}#${k} ${s.hero.level}级 ${(g / 60).toFixed(1)}分`); last = s.time; };
      bus.on('actor:death', (e) => { if (e.kind === 'monster') at(s.hero.level).kills++; }); bus.on('drop:pickup', (e) => { if (e.kind !== 'item') return; const r = at(s.hero.level); r.drops++; if (e.worn) { r.fill++; touch(); } else if (e.upgrade) r.ask++; });
      s.enterArea('qingming_road');
      for (let i = 0; i < mins * 3600 && s.hero.level <= to; i++) { s.step(bot.next(s)); if (door.to) { const [x, p] = door.to; door.to = null; s.enterArea(x, undefined, p); } const r = at(s.hero.level); r.min += 1 / 3600; r.area.add(s.map.def.id);
        if (s.hero.level !== seen) { seen = s.hero.level; const v = evaluate(s); r.dps += v.damage / monsterLife(seen); r.ehp += v.toughness; r.n++; }
        if (i % 60 === 0) { const up = s.hero.bag.filter((x) => x && isUpgrade(s, x)).map((x) => upgradeScore(s, x!)); if (up.length > 1) r.many++; if (up.length) { const c = equipBest(s); r.swaps += c; r.jumps.push(Math.max(...up)); touch(); } const t = temperAll(s); if (t.ok) r.temper += t.count; } }
    }
    const med = (l: number[]): number => [...l].sort((x, y) => x - y)[l.length >> 1] ?? 0; console.log(`\n## ${cls}\n| 级 | 分钟 | 击杀 | 掉件 | 自动补空位 | 换装 | 跳升中位 | 同时两件以上可换 | 强化 | 每秒伤害/怪血 | 地点 |\n|---|---|---|---|---|---|---|---|---|---|---|`);
    for (const [lv, r] of [...L].sort((x, y) => x[0] - y[0])) if (lv <= to) console.log(`| ${lv} | ${(r.min / n).toFixed(1)} | ${Math.round(r.kills / n)} | ${(r.drops / n).toFixed(1)} | ${(r.fill / n).toFixed(1)} | ${(r.swaps / n).toFixed(1)} | ${r.jumps.length ? '+' + (med(r.jumps) * 100).toFixed(0) + '%' : '—'} | ${(r.many / n).toFixed(1)} | ${(r.temper / n).toFixed(1)} | ${(r.dps / Math.max(1, r.n)).toFixed(2)} | ${[...r.area].join(' ')} |`);
    gaps.sort((x, y) => x - y); console.log(`两次变装间隔：中位 ${(med(gaps) / 60).toFixed(1)} 分，九成在 ${((gaps[Math.floor(gaps.length * 0.9)] ?? 0) / 60).toFixed(1)} 分内，最长 ${((gaps.at(-1) ?? 0) / 60).toFixed(1)} 分${dry.length ? '；超 5 分钟：' + dry.join('，') : ''}`);
  }
}
