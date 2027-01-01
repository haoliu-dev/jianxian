import { autoRune, setRune, setVariant } from '../../src/sim/hero';
import { readFileSync } from 'node:fs';
import { load } from './act1';
import { fight } from './duelist';
import { CLS, seconds, wear } from './newmove';
/** 真头目：头一招、逐个换一招、全换，各打二十场，看用时与伤害来源。存档是 Row[]（见 act1）。
 *  用法：node tools/sim/run.mjs newmove_boss <头目> <boss|miniboss> <派> [招,…] [存档.json] */
export default function main(a: string[]): void {
  const H = JSON.parse(readFileSync(a[4] ?? '.tmp/hero_all.json', 'utf8')) as { cls: string; hero: object }[], id = a[0]!, tier = a[1] as 'boss';
  for (const c of CLS) if (a[2] === c) { const only = a[3]?.split(','); const S = seconds(c).map((d) => d.id); let base = 0; for (const use of [[], ...S.filter((x) => !only || only.includes(x)).map((x) => [x]), S, ...(c === 'monk' ? [['mo_sweep_a']] : [])]) { let t = 0, n = 0; const by = new Map<string, number>();
    for (const row of H.filter((r) => r.cls === c && id in r.hero).slice(0, 10)) for (const k of [5, 6]) { const s = load(row as never, id, k); wear(s, use.filter((x) => S.includes(x))); for (const x of S) delete s.hero.runes[x]; for (const l of s.hero.slots) if (l && S.includes(l.skill)) l.rune = null; autoRune(s); const W = use.find((x) => x.includes('mo_sweep_a')); if (W) { setVariant(s, 'mo_sweep'); setRune(s, 'mo_sweep', 'mo_sweep_a'); } let tot = 0; const m = new Map<string, number>(); s.bus.on('hit', (e) => { if (e.byPlayer) { m.set(e.skill, (m.get(e.skill) ?? 0) + e.amount); tot += e.amount; } }); const f = fight(s, id, tier, { quiet: true }); t += f.t; n++; for (const [x, v] of m) by.set(x, (by.get(x) ?? 0) + v / tot); }
    const m = t / n; base ||= m; console.log(`QI ${c} ${use.length ? use.length > 1 ? '全换' : use[0] : '头一招'} 均 ${m.toFixed(1)} 秒 折伤害 ${((base / m) * 100).toFixed(0)}% | ${[...by].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([x, v]) => x + ((v / n) * 100).toFixed(0)).join(' ')}`); } }
}
