import type { ClassId, LegendaryDef } from '../../src/data/types';
import { CLASS_IDS } from '../../src/data/types';
import { DB } from '../../src/data/registry';
import { Bot } from '../../src/sim/bot';
import { refreshHero, setVariant } from '../../src/sim/hero';
import type { Sim } from '../../src/sim/sim';
import { fighter } from './class_compare';
import { BUILDS, dress, type Build } from './builds';

/** 每件仙器的特效值多少：60 级满身宝品机器人真打，同种子「有它」对「没它」，只加特效不加词缀。
 *  群=清 5 波厚血怪群的秒数缩短；单=磨厚血金精英的秒数缩短；险=同一场少掉多少血。三项都不到 5% 的是废件。用法: leg_worth [种子数=4] [职业|builds=在成套流派里逐件抽掉] [只测某件] */
const refs = (l: LegendaryDef): string[] => { const p = l.power((l.roll?.min ?? 0)), out: string[] = []; for (const s of p.skills ?? []) out.push(s.skill); for (const t of p.triggers ?? []) for (const s of [t.if?.skill ?? []].flat()) out.push(s); for (const m of p.mods ?? []) out.push(m.stat.replace(/^\w+:/, '')); return out.filter((s) => DB.skills.has(s)); };
interface R { pack: number; solo: number; hurt: number }
const bare = (cls: ClassId, seed: number, use: string[], leg: LegendaryDef | null): Sim => { const s = fighter(cls, 60, seed), h = s.hero; for (const k of use) setVariant(s, k); if (leg) { h.codex[leg.id] = leg.roll ? (leg.roll.min + leg.roll.max) / 2 : 0; h.codexActive[0] = leg.id; } refreshHero(s); return s; };
/** 成套流派里抽掉一件的特效（词缀留着）。 */
const without = (b: Build, seed: number, id: string | null): Sim => { const s = dress(b, seed), h = s.hero; if (id) { h.codexActive = h.codexActive.map((x) => (x === id ? null : x)); for (const it of Object.values(h.equip)) if (it.legendary === id) delete it.legendary; } refreshHero(s); Object.assign(s.map.grid, { dist: () => 50, clear: () => true, resolve: () => undefined }); s.debug.noSpawn = true; return s; };
function fight(s: Sim, k0: number): R {
  const p = s.player, b = new Bot(); b.autoEquip = false; const packs: number[] = []; const hx = p.x, hz = p.z; let hurt = 0;
  const go = (n: number, tier: 'trash' | 'gold', k: number, cap: number): number => { p.teleport(hx, hz); p.life = p.maxLife; for (let i = 0; i < n; i++) { const r = n > 1 ? 5 + (i % 5) * 0.7 : 5, m = s.spawnMonster(i % 6 === 5 ? 'dummy_archer' : 'walking_corpse', hx + Math.cos(i * 2.4) * r, hz + Math.sin(i * 2.4) * r, { level: 60, tier }); m.stats.setBase('maxLife', m.maxLife * k); m.life = m.maxLife; s.wake(m); }
    let t = 0; while (t < cap * 60 && s.actors.some((m) => !m.good && !m.dead)) { const l = p.life; s.step(b.next(s)); s.drops = []; if (t % 60 === 59) for (const m of s.actors) if (!m.good && !m.dead) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (d > 9) m.teleport(p.x + ((m.x - p.x) / d) * 6, p.z + ((m.z - p.z) / d) * 6); } if (p.life < l) hurt += (l - p.life) / p.maxLife; if (p.life < p.maxLife * 0.35) p.life = p.maxLife; t++; } for (const m of [...s.actors]) if (m !== p && !m.good) s.despawn(m); return t / 60; };
  for (let w = 0; w < 7; w++) packs.push(go(12, 'trash', 5 * k0, 60)); packs.sort((x, y) => x - y); const solos = [0, 1, 2].map(() => go(1, 'gold', 6 * k0, 90)).sort((x, y) => x - y); return { pack: packs.slice(1, 6).reduce((x, y) => x + y, 0), solo: solos[1]!, hurt };
}
export default function main(a: string[]): void {
  if (a[1] === 'builds') { const n = Number(a[0] ?? 3), f = (v: number): string => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(0)}%`; for (const b of BUILDS) { const run = (id: string | null): R => Array.from({ length: n }, (_, i) => fight(without(b, i * 11 + 3, id), 8)).reduce((x, y) => ({ pack: x.pack + y.pack, solo: x.solo + y.solo, hurt: x.hurt + y.hurt })); const w = run(null); console.log(`${b.name}（怪群 ${(w.pack / n / 5).toFixed(1)} 秒，单体 ${(w.solo / n).toFixed(1)} 秒）：` + [...b.legs, ...b.codex.filter((x) => x !== null)].map((id) => { const o = run(id); return `${DB.legendaries.get(id)!.name} 群${f(o.pack / w.pack - 1)} 单${f(o.solo / w.solo - 1)} 险${f(o.hurt / w.hurt - 1)}`; }).join('；')); } return; }
  const n = Number(a[0] ?? 4), only = a[2]; const sum = (l: R[]): R => l.reduce((x, y) => ({ pack: x.pack + y.pack, solo: x.solo + y.solo, hurt: x.hurt + y.hurt }), { pack: 0, solo: 0, hurt: 0 });
  for (const cls of a[1] ? [a[1] as ClassId] : CLASS_IDS) { const base = new Map<string, R>(); const rows: { l: LegendaryDef; g: number; s: number; h: number }[] = [];
    for (const l of DB.legendaries.values()) { if ((l.cls && l.cls !== cls) || l.notFor?.includes(cls as 'monk') || (only && l.id !== only)) continue; const use = refs(l), key = use.join(); const run = (x: LegendaryDef | null): R => sum(Array.from({ length: n }, (_, i) => fight(bare(cls, i * 17 + 5, use, x), 1))); if (!base.has(key)) base.set(key, run(null)); const b = base.get(key)!, w = run(l); rows.push({ l, g: b.pack / w.pack - 1, s: b.solo / w.solo - 1, h: 1 - w.hurt / b.hurt }); }
    console.log(`\n## ${cls}\n| 仙器 | 群 | 单 | 险 | |\n|---|---|---|---|---|`); const f = (v: number): string => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(0)}%`; for (const r of rows.sort((x, y) => y.g + y.s * 0.5 - x.g - x.s * 0.5)) console.log(`| ${r.l.name} | ${f(r.g)} | ${f(r.s)} | ${f(r.h)} | ${Math.max(r.g, r.s, r.h) < 0.05 ? '废' : ''} |`); }
}
