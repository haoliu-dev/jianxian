import fs from 'node:fs';
import type { ClassId } from '../../src/data/types';
import { DB } from '../../src/data/registry';
import { hyp } from '../../src/core/math';
import { load, type Row } from './act1';
import { Duelist, fight, hero } from './duelist';
import { installDummy } from '../../tests/fixtures/dummy';
import { rollItem } from '../../src/sim/itemgen';
import { refreshHero } from '../../src/sim/hero';
import type { Sim } from '../../src/sim/sim';

/** 同级单体：拿主线存档里的真主角（真实招式、符纹、装备），按五键打 1 个（或 n 个）不死的头目级靶子，报每秒伤害与各招占比。
 *  用法：node tools/sim/run.mjs single <存档,存档…> [秒数=45] [靶子数=1，0 为真打这一关] [每派最多几个主角=8] [另测自然练到的等级=10,45]
 *  换副手对比：single swap <体修存档> <门> [几个主角] */
const DOOR = ['mb_papermaker', 'boss_corpse_immortal', 'mb_bamboo', 'mb_liu', 'boss_nine_infant', 'boss_wuxiang'], CLS: ClassId[] = ['sword', 'talisman', 'monk'], CN = { sword: '剑', talisman: '符', monk: '体' };
export function dps(s: Sim, k: number, sec: number, n: number): { v: number; by: Map<string, [number, number]> } {
  let z = 77 + k; const mr = Math.random; Math.random = () => (z = (z * 48271) % 2147483647) / 2147483647;
  s.debug.noSpawn = true; if (s.map.def.id !== 'zhenhun_tomb') s.enterArea('zhenhun_tomb', 3); const p = s.player; const mk = s.map.marker('boss')!; s.objects = s.objects.filter((o) => hyp(o.x - mk.x, o.z - mk.z) > 40); for (const a of [...s.actors]) if (a.kind === 'monster') s.despawn(a); p.teleport(mk.x, mk.z + 5); s.hero.momentum = 0; s.debug.god = true;
  const ms = Array.from({ length: n }, (_, i) => { const m = s.spawnMonster('walking_corpse', mk.x + (i ? Math.cos(i * 1.05) * 1.6 : 0), mk.z + (i ? Math.sin(i * 1.05) * 1.6 : 0), { tier: 'boss', level: s.hero.level, pack: 1 }); m.stats.setBase('maxLife', 1e13); m.life = m.maxLife; m.mass = 1e6; m.stats.setBase('moveSpeed', 0); s.wake(m); return m; });
  const by = new Map<string, [number, number]>(); let sum = 0, t0 = 0; s.bus.on('hit', (e) => { if (!e.byPlayer || !ms.some((m) => m.id === e.target)) return; t0 ||= s.time; sum += e.amount; const q = by.get(e.skill) ?? [0, 0]; q[0] += e.amount; q[1]++; by.set(e.skill, q); });
  const b = new Duelist(0.12); for (let i = 0; i < 60 * 240 && (!t0 || s.time - t0 < sec); i++) s.step(b.next(s)); Math.random = mr; return { v: sum / sec, by };
}
/** 割草：一拨 10 只同级小怪，剩两只就补下一拨；不开无敌，回血、掉球、喝药都算。报每分钟杀数，倒下就停 */
export function mow(s: Sim, k: number, sec: number): { kpm: number; died: boolean } {
  let z = 77 + k; const mr = Math.random; Math.random = () => (z = (z * 48271) % 2147483647) / 2147483647; s.debug.noSpawn = true; if (s.map.def.id !== 'zhenhun_tomb') s.enterArea('zhenhun_tomb', 3); const p = s.player; const mk = s.map.marker('boss')!; s.objects = s.objects.filter((o) => hyp(o.x - mk.x, o.z - mk.z) > 40); for (const a of [...s.actors]) if (a.kind === 'monster') s.despawn(a); p.teleport(mk.x, mk.z); p.life = p.maxLife; s.hero.potions = Math.round(p.stats.get('potionCharges'));
  let n = 0; let t0 = 0; const mine = new Set<number>(), b = new Duelist(0.12); s.bus.on('actor:death', (e) => { if (mine.delete(e.actor)) { n++; t0 ||= s.time; } });
  for (let i = 0; i < 60 * 300 && (!t0 || s.time - t0 < sec) && !p.dead; i++) { if (mine.size <= 2) for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283, d = 4 + Math.random() * 4, m = s.spawnMonster('walking_corpse', mk.x + Math.cos(a) * d, mk.z + Math.sin(a) * d, { tier: i ? 'trash' : 'blue', level: s.hero.level, pack: 1 }); s.wake(m); mine.add(m.id); } s.step(b.next(s)); }
  Math.random = mr; return { kpm: n / ((s.time - t0) / 60), died: p.dead };
}
/** 真打这一关：每秒伤害按"从第一下到倒下"算，躲招、转阶段、打小弟都算在里面 */
export function real(s: Sim, id: string, k: number): { v: number; t: number; won: boolean; other: number; by: Map<string, [number, number]> } {
  const by = new Map<string, [number, number]>(); let sum = 0, other = 0; s.bus.on('hit', (e) => { if (!e.byPlayer) return; const t = s.byId.get(e.target); if (!t) return; if (t.def?.id !== id) { other += e.amount; return; } sum += e.amount; const q = by.get(e.skill) ?? [0, 0]; q[0] += e.amount; q[1]++; by.set(e.skill, q); });
  let z = 77 + k; const mr = Math.random; Math.random = () => (z = (z * 48271) % 2147483647) / 2147483647; const f = fight(s, id, id.startsWith('mb') ? 'miniboss' : 'boss', { quiet: true }); Math.random = mr; return { v: sum / f.t, t: f.t, won: f.won, other: other / Math.max(1, sum + other), by };
}
const mid = (l: number[]): number => { const q = [...l].sort((x, y) => x - y), h = q.length >> 1; return q.length % 2 ? q[h]! : (q[h - 1]! + q[h]!) / 2; }, span = (l: number[], u = 1, f = 1): string => `${(mid(l) / u).toFixed(f)}（${(Math.min(...l) / u).toFixed(f)}–${(Math.max(...l) / u).toFixed(f)}）`;
/** 换副手：single swap <体修存档> <门> [几个主角]，同一个主角只换副手，看单体、群体、割草 */
function swap(a: string[]): void {
  const id = a[1]!, rows = (JSON.parse(fs.readFileSync(a[0]!, 'utf8')) as Row[]).filter((r) => r.hero[id]).slice(0, Number(a[2] ?? 6));
  for (const [n, what] of [['同级宝器', ''], ['伏魔杵', 'leg_fumo'], ['血煞珠', 'leg_xuesha']] as const) { const mk = (r: Row, k: number): Sim => { const s = load(r, id, k), it = rollItem(s, s.hero.level, { ancientChance: 0, ...(what ? { quality: 'legendary', legendary: what } : { quality: 'rare', slot: 'offhand' }) }); if (what) it.roll = what === 'leg_fumo' ? 0.7 : 0.2; it.sockets = undefined; s.hero.equip.offhand = it; refreshHero(s); return s; };
    const one = rows.map((r, k) => dps(mk(r, k), k, 30, 1).v), six = rows.map((r, k) => dps(mk(r, k), k, 30, 6).v), m = rows.map((r, k) => mow(mk(r, k), k, 90)), R = rows.map((r, k) => real(mk(r, k), id, k)); console.log(`${id} ${n}: 真打 ${span(R.map((q) => q.t), 1, 0)} 秒 胜 ${R.filter((q) => q.won).length}/${R.length}  单体 ${span(one, 1e3)}k  六靶 ${span(six, 1e3)}k  割草 ${span(m.map((q) => q.kpm))} 杀/分 倒下 ${m.filter((q) => q.died).length}/${m.length}`); }
}
export default function main(a: string[]): void {
  installDummy(); // 不装的话 walking_corpse 会退成纸扎人，火抗 -60%，符修的数平白高三成
  if (a[0] === 'swap') return swap(a.slice(1));
  const rows = a[0]!.split(',').flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')) as Row[]), sec = Number(a[1] ?? 45), n = Number(a[2] ?? 1), cap = Number(a[3] ?? 8), nat = (a[4] ?? '').split(',').filter(Boolean).map(Number);
  const line = (tag: string, cls: ClassId, base: { v: number }, l: { v: number; t?: number; won?: boolean; other?: number; by: Map<string, [number, number]> }[]): void => {
    const v = l.map((q) => q.v), by = new Map<string, [number, number]>(); for (const q of l) for (const [k, [d, c]] of q.by) { const o = by.get(k) ?? [0, 0]; o[0] += d; o[1] += c; by.set(k, o); } if (cls === 'sword') base.v = mid(v); const D = [...by.values()].reduce((x, y) => x + y[0], 0);
    console.log(`${tag} ${CN[cls]} ${n ? `${n}靶` : `实战 ${span(l.map((q) => q.t!), 1, 0)} 秒 胜 ${l.filter((q) => q.won).length}/${l.length} 打小弟 ${((l.reduce((x, q) => x + q.other!, 0) / l.length) * 100).toFixed(0)}% `} ×${base.v ? (mid(v) / base.v).toFixed(2) : '-'} ${span(v, 1e3)}k/秒 ${[...by].sort((x, y) => y[1][0] - x[1][0]).slice(0, 6).map(([k, [d, c]]) => `${k.replace(/^gear:L:(.*)$/, (_, q: string) => DB.legendaries.get(q)?.name ?? q)} ${((d / D) * 100).toFixed(0)}%/${(c / l.length).toFixed(0)}下`).join(' ')}`); };
  if (n) for (const lv of nat) { const base = { v: 0 }; for (const cls of CLS) line(`自然练到 ${lv} 级`, cls, base, Array.from({ length: cap }, (_, k) => dps(hero(cls, lv, k + 1), k, sec, n))); }
  for (const id of DOOR) { const base = { v: 0 }; for (const cls of CLS) { const g = rows.filter((r) => r.cls === cls && r.hero[id]).slice(0, cap), lv = g.map((r) => r.lv[id]!); if (g.length) line(`${id} ${Math.min(...lv)}–${Math.max(...lv)} 级`, cls, base, g.map((r, k) => (n ? dps(load(r, id, k), k, sec, n) : real(load(r, id, k), id, k)))); } }
}
