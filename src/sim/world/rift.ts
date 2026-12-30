import type { AreaDef } from '../../data/types';
import { DB } from '../../data/registry';
import type { Actor } from '../actor';
import { dropItem } from '../loot';
import { guardOf, spawnGuard } from './guardian';
import { GIFTS, giftLegendary, offerSeals } from './seals';
import { addObject, monsterOf, spawnWave } from './spawn';
import type { World } from './world';

export interface RiftRun { seed: number; def: AreaDef; name: string; layer: number; kills: number; goal: number; guardian: number; phase: 'fill' | 'guard' | 'done'; supply: number }
const WORTH: Record<string, number> = { trash: 1, minion_of_gold: 1, blue: 4, gold: 7, miniboss: 9 };
/** 守渊者气血系数。胚子厚薄（黄皮子到石兽差十倍）只留一点余味，免得抽到厚皮怪就磨五分钟。 */
const GUARD = 1.25;
/** 烬渊：借已走过的地貌重排一遍，杀满进度即现守渊者，斩之开箱。 */
export class Rift {
  run: RiftRun | null = null;
  constructor(private w: World) {}
  open(layer: number): RiftRun {
    const s = this.w.sim, rng = s.rng, seed = rng.int(1, 1e9); const pool = [...DB.areas.values()].filter((a) => a.act > 0 && a.kind !== 'rift'), seen = pool.filter((a) => s.hero.seen['area:' + a.id]); const base = seen.length ? rng.pick(seen) : pool[0]!; const others = [...DB.packs.values()].filter((p) => DB.areas.get(p.area ?? '')?.act === base.act && p.area !== base.id && (p.minLevel ?? 0) <= s.hero.level);
    // 地貌与怪群错配：同一张地皮，每趟打法不同
    const packs = [...base.packs, ...rng.shuffle(others).slice(0, 3).map((p) => p.id)]; const { boss: _b, bossGate: _g, gates: _t, miniboss: _m, lore: _l, ...rest } = base; void [_b, _g, _t, _m, _l];
    const def: AreaDef = { ...rest, id: 'rift', name: `烬渊·${layer} 层`, subtitle: base.name + '的倒影', kind: 'rift', level: [1, 60], packs, density: base.density * 1.15, elites: { blue: base.elites.blue + 2, gold: base.elites.gold + 1 }, events: [], eventCount: 0, chests: 0, shrines: 3, exits: [], waypoint: false, theme: { ...base.theme, grade: { ...base.theme.grade, saturation: base.theme.grade.saturation * 0.82 }, fog: { ...base.theme.fog, density: base.theme.fog.density * 1.2 } } };
    DB.areas.set('rift', def); return (this.run = { seed, def, name: base.name, layer, kills: 0, goal: 150, guardian: 0, phase: 'fill', supply: 5 });
  }
  get progress(): number { const r = this.run; return !r ? 0 : r.phase === 'fill' ? Math.min(1, r.kills / r.goal) : 1; }
  kill(a: Actor): void {
    const r = this.run, s = this.w.sim; if (!r || a.good || s.map.def.id !== 'rift') return; if (a.id === r.guardian && a.id) return this.clear(a); if (r.phase !== 'fill') return; r.kills += WORTH[a.tier] ?? 1; if (r.kills < r.goal) return;
    r.phase = 'guard'; const G = guardOf(r.layer); s.bus.emit('notice', { text: G ? `${G.name}醒了` : '守渊者醒了', tone: 'epic' }); if (G) { s.after(1.1, () => { r.guardian = spawnGuard(s, r.layer).id; }); return; } const P = s.player, p = s.map.grid.nearest(P.x + s.rng.range(-5, 5), P.z - 6, 1.4, 10) ?? P; const pool = [...new Set(r.def.packs.flatMap((k) => DB.packs.get(k)?.members.map((m) => m.monster) ?? []))].filter((m) => { const d = DB.monsters.get(m); return d && d.role !== 'trash' && d.role !== 'bomber' && d.speed > 0; });
    s.bus.emit('fx', { id: 'event_ring', x: p.x, z: p.z, y: 0, dir: 0, scale: 5, actor: 0 }); s.after(1.1, () => { const g = s.spawnMonster(monsterOf(pool.length ? s.rng.pick(pool) : 'paper_doll'), p.x, p.z, { tier: 'miniboss', affixes: s.rollAffixes(4, 'gold').filter((k) => k !== 'leech').slice(0, s.hero.level >= 10 ? 3 : 2) }); g.name = '守渊者·' + (g.def?.name ?? ''); s.toughen(g, GUARD * Math.pow(g.def?.life ?? 1, -0.8)); r.guardian = g.id; if (g.ai) g.ai.mode = 'chase'; s.bus.emit('boss:start', { actor: g.id, def: g.defId, name: g.name, title: '烬渊' }); });
  }
  private clear(a: Actor): void {
    const r = this.run!, s = this.w.sim, lv = s.hero.level; r.phase = 'done'; s.bus.emit('boss:end', { def: a.defId, victory: true }); s.count('rifts'); const S = s.hero.stats, first = r.layer > (S.rift_best ?? 0); S.rift_best = Math.max(S.rift_best ?? 0, r.layer); this.w.q.event('rift'); this.w.rewardChest('boss', a.x, a.z); for (let i = 0; i < 4; i++) dropItem(s, lv, i === 0 && s.rng.chance(0.4 * s.diff.legendary) ? 'legendary' : 'rare', a.x, a.z, i); const g = s.map.grid.nearest(a.x + 3, a.z + 2, 1, 8) ?? a; if (guardOf(r.layer)) { if (first && GIFTS.includes(r.layer)) giftLegendary(s, a.x, a.z); /* 最深的一关可以反复打，直到集齐 */ if (r.layer + 5 > (S.rift_best ?? 0) && offerSeals(s).length) s.after(1.6, () => { s.bus.emit('seal:offer', { layer: r.layer, seals: [...s.hero.seals.offer] }); s.bus.emit('ui:open', { panel: 'seals' }); }); } addObject(s, { kind: 'exit', def: 'portal', x: g.x, z: g.z, radius: 1, label: '回 栖霞镇', data: 'town' }); s.bus.emit('notice', { text: `第 ${r.layer} 层已过，第 ${r.layer + 1} 层开了`, tone: 'epic' });
  }
  /** 刷满之前怪不会断。 */
  tick(dt: number): void { const r = this.run, s = this.w.sim; if (!r || r.phase !== 'fill' || s.map.def.id !== 'rift' || (r.supply -= dt) > 0) return; r.supply = 4; if (s.actors.filter((a) => a.kind === 'monster' && !a.dead).length < 12) spawnWave(s, 'any:10,blue:1', s.player.x, s.player.z, { r0: 13, r1: 18 }); }
}
