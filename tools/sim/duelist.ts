import { DB } from '../../src/data/registry';
import type { ClassId } from '../../src/data/types';
import type { Tier } from '../../src/core/events';
import { dx, dz, hyp } from '../../src/core/math';
import { Bot } from '../../src/sim/bot';
import { inShape } from '../../src/sim/effects';
import { refreshHero } from '../../src/sim/hero';
import type { Intent } from '../../src/sim/player';
import type { Actor } from '../../src/sim/actor';
import type { Sim } from '../../src/sim/sim';
import { level } from './gear_curve';
import { cdOf, costOf, skillDef, SLOT } from '../../src/sim/hero';
const ready = (s: Sim): boolean => { const l = s.hero.slots[SLOT.mobility]; return !!l && cdOf(s, l.skill).charges > 0; };

/** 会看圈的机器人：0.3 秒反应、按失误率漏看，走位优先、来不及才闪避。代表认真打的普通玩家。 */
export class Duelist extends Bot {
  private seen = new Map<number, boolean>(); constructor(private miss = 0.12) { super(); this.dodge = false; this.autoEquip = false; }
  /** 单挑场：拉开距离也别把对手跟丢 */
  protected override foe(sim: Sim): Actor | undefined { return sim.nearestEnemy(sim.player, sim.player.x, sim.player.z, 20); }
  /** 符修灵力攒满却站在范围招外头，会走近几步去放，不会一直远远点普攻 */
  private closeIn(sim: Sim, it: Intent): void { const h = sim.hero, p = sim.player, l = h.slots[SLOT.core], f = this.foe(sim); if (!this.useSkills || h.cls !== 'talisman' || !l || !f || p.action || cdOf(sim, l.skill).charges < 1 || p.resource < 2 * costOf(sim, l.skill)) return; const d = hyp(f.x - p.x, f.z - p.z); if (d < skillDef(sim, l.skill).range) return; it.smart = it.smartPressed = false; it.moveX = (f.x - p.x) / d; it.moveZ = (f.z - p.z) / d; }
  override next(sim: Sim): Intent {
    const it = super.next(sim), p = sim.player, g = sim.map.grid; if (p.dead) return it; this.closeIn(sim, it); const bad = sim.telegraphs.filter((t) => { if (t.src.good || t.dead) return false; let ok = this.seen.get(t.id); if (ok === undefined) this.seen.set(t.id, (ok = Math.random() > this.miss)); return ok && (t.t > 0.3 || t.time - t.t < 0.3 && t.t > 0.2); });
    const lamps = sim.zones.filter((z) => z.def.tag === 'lamp'), rad = p.radius + 0.25, inn = (x: number, z: number, now: number): number => { let n = 0; const lit = lamps.some((l) => hyp(l.x - x, l.z - z) < 2.3); for (const t of bad) if (t.skill === 'wx_ember') { if (!lit) n += 2; } else if (t.time - t.t < 0.95 && inShape(t.shape, t.x + dx(t.dir) * t.forward, t.z + dz(t.dir) * t.forward, t.dir, x, z, rad)) n += t.time - t.t < now + 0.25 ? 3 : 1; for (const z2 of sim.zones) if (!z2.ctx.src.good && z2.def.damage && inShape(z2.def.shape, z2.x, z2.z, z2.dir, x, z, rad + 0.2)) n += 1; for (const q of sim.projectiles) if (!q.ctx.src.good && !q.def.lob && !q.def.sky) { const u = (x - q.x) * dx(q.dir) + (z - q.z) * dz(q.dir), s = Math.abs((x - q.x) * dz(q.dir) - (z - q.z) * dx(q.dir)); if (u > 0 && u < 4 && s < rad + q.radius) n += 1; } return n; };
    const here = inn(p.x, p.z, 0); if (!here) return it; let best = { s: here * 10, x: p.x, z: p.z, d: 0 };
    for (let i = 0; i < 16; i++) for (const d of [0.8, 1.6, 2.6, 3.8, 5.2]) { const a = (i / 16) * 6.283, x = p.x + dx(a) * d, z = p.z + dz(a) * d; if (g.dist(x, z) < 0.5) continue; const s = inn(x, z, d / 5.5) * 10 + d; if (s < best.s) best = { s, x, z, d }; }
    if (lamps.length && !lamps.some((l) => hyp(l.x - p.x, l.z - p.z) < 2) && bad.some((t) => t.skill === 'wx_ember')) { const l = lamps.reduce((a, b) => (hyp(a.x - p.x, a.z - p.z) < hyp(b.x - p.x, b.z - p.z) ? a : b)); best = { s: 0, x: l.x, z: l.z, d: hyp(l.x - p.x, l.z - p.z) }; }
    if (!best.d) return it; const m = { ...it, smart: false, smartPressed: false, held: it.held.map(() => false), pressed: it.pressed.map(() => false), moveX: (best.x - p.x) / best.d, moveZ: (best.z - p.z) / best.d, aimX: best.x, aimZ: best.z }; const left = Math.min(9, ...bad.filter((t) => inShape(t.shape, t.x + dx(t.dir) * t.forward, t.z + dz(t.dir) * t.forward, t.dir, p.x, p.z, rad)).map((t) => t.time - t.t)); if (this.useSkills && left < best.d / 6 && left < 0.3 && ready(sim)) m.dodge = true; return m;
  }
}
/** five 五个键都用；walk 只按普攻、会走出圈但不闪；stand 只按普攻、原地硬吃。三种都会喝药 */
export type Mode = 'five' | 'walk' | 'stand';
class Fool extends Bot { constructor() { super(); this.dodge = this.useSkills = this.autoEquip = false; } protected override foe(sim: Sim): Actor | undefined { return sim.nearestEnemy(sim.player, sim.player.x, sim.player.z, 20); } }
/** 开打前查场：除了 b 和它自己的部件，不许有别的敌人；有就直接报错，不出数 */
export function alone(sim: Sim, b: Actor): void { const l = sim.actors.filter((q) => q.kind === 'monster' && !q.good && !q.dead && q !== b && q.owner !== b.id); if (l.length) throw new Error(`单挑场不干净，多出 ${l.length} 个：${l.slice(0, 6).map((q) => q.defId).join('、')}`); }
export interface Fight { won: boolean; t: number; taken: number; potions: number; low: number; src: Map<string, [number, number]>; big: number }
export function hero(cls: ClassId, lv: number, seed: number): Sim { let out!: Sim; try { level(cls, seed, (s, l) => { if (l === lv) { out = s; throw 0; } }); } catch (e) { if (e !== 0) throw e; } out.hero.level = lv; refreshHero(out); return out; }
export function fight(sim: Sim, id: string, tier: Tier, o: { mode?: Mode; miss?: number; max?: number; affixes?: string[] } = {}): Fight {
  sim.debug.noSpawn = true; sim.enterArea('zhenhun_tomb', 3); const mk = sim.map.marker('boss')!, p = sim.player; sim.objects = sim.objects.filter((k) => hyp(k.x - mk.x, k.z - mk.z) > 40); p.teleport(mk.x, mk.z + 7); p.life = p.maxLife; sim.hero.potions = Math.round(p.stats.get('potionCharges')); sim.hero.cds.clear();
  const b = sim.spawnMonster(id, mk.x, mk.z, { tier, level: sim.hero.level, pack: 1, ...(o.affixes ? { affixes: o.affixes } : {}) }), bot = o.mode === 'stand' ? new Fool() : new Duelist(o.miss ?? 0.12); if (o.mode === 'walk') bot.useSkills = false; sim.wake(b); const r: Fight = { won: false, t: 0, taken: 0, potions: sim.hero.potions, low: 1, src: new Map(), big: 0 }; let start = 0;
  const off = sim.bus.on('hit', (e) => { if (e.target !== p.id) return; const k = e.amount / p.maxLife; r.taken += k; r.big = Math.max(r.big, k); const q = r.src.get(e.skill) ?? [0, 0]; q[0] += k; q[1]++; r.src.set(e.skill, q); });
  /* 单挑场必须干净：地图自带的真身或散兵混进来，用时与死因全不可信 */ alone(sim, b);
  for (let i = 0; i < 60 * (o.max ?? 400); i++) { sim.step(bot.next(sim)); if (!start && b.life < b.maxLife) start = sim.time; r.low = Math.min(r.low, p.life / p.maxLife); if (p.dead || b.dead) break; } off(); r.won = b.dead; r.t = sim.time - start; r.potions -= sim.hero.potions; return r;
}
/** 用法：node tools/sim/run.mjs duelist boss_corpse_immortal 13 [场数] [职业] */
export default function main(a: string[]): void {
  const id = a[0] ?? 'boss_corpse_immortal', lv = Number(a[1] ?? 13), n = Number(a[2] ?? 4), only = a[3]; const d = DB.monsters.get(id) ?? DB.bosses.get(id)!; const tier: Tier = DB.bosses.has(id) ? 'boss' : d.base ? 'miniboss' : ((a[4] as Tier) ?? 'gold');
  for (const cls of ['sword', 'talisman', 'monk'] as const) { if (only && only !== 'all' && only !== cls) continue; const l = Array.from({ length: n }, (_, i) => fight(hero(cls, lv, 11 + i * 17), id, tier)); const src = new Map<string, [number, number]>(); for (const f of l) for (const [k, v] of f.src) { const q = src.get(k) ?? [0, 0]; q[0] += v[0]; q[1] += v[1]; src.set(k, q); }
    console.log(`${cls} ${d.name} Lv${lv}: 胜 ${l.filter((f) => f.won).length}/${n} 用时 ${l.map((f) => f.t.toFixed(0) + (f.won ? '' : '×')).join('/')}s 受伤 ${l.map((f) => (f.taken * 100).toFixed(0) + '%').join('/')} 药 ${l.map((f) => f.potions).join('/')} 最重一击 ${(Math.max(...l.map((f) => f.big)) * 100).toFixed(0)}%`); console.log('  ' + [...src].sort((x, y) => y[1][0] - x[1][0]).slice(0, 9).map(([k, v]) => `${k} ${(v[0] / n * 100).toFixed(0)}%×${(v[1] / n).toFixed(1)}`).join('  ')); }
}
