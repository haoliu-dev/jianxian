import type { AreaDef } from '../../data/types';
import { DB } from '../../data/registry';
import { riftWorth } from '../../data/curves';
import type { Actor } from '../actor';
import { dropItem } from '../loot';
import { guardOf, spawnGuard } from './guardian';
import { giveGift, nextGift, offerSeals, sealDue } from './seals';
import { addObject, monsterOf, spawnWave } from './spawn';
import type { World } from './world';

export interface RiftRun { seed: number; def: AreaDef; name: string; layer: number; kills: number; goal: number; guardian: number; phase: 'fill' | 'guard' | 'done'; supply: number; /** 在层里打了几秒 */ time: number }
const clock = (t: number): string => { const n = Math.round(t), m = Math.floor(n / 60), q = n % 60; return [m ? `${m} 分` : '', q || !m ? `${q} 秒` : ''].filter(Boolean).join(' '); };
const WORTH: Record<string, number> = { blue: 6, gold: 11, miniboss: 9 };
/** 哪张地貌都一样密，精英一样多，不让人抽到稀的那张满地找怪 */
const DENSE = 7.8, GOAL = 190;
/** 怪爱扎堆的地貌一招扫一片，散的要一只只追：按机器人实测把总分配平，三派刷满时长相近。改了怪群要重测 */
const PACE: Record<string, number> = { gumu_nest: 1.27, tiangong_ruin: 1.12, huangci_village: 1.05, xuezhu_sea: 1.12, zhenhun_tomb: 0.98, duantian_ridge: 0.98, chenshui_city: 0.88, siming_hall: 1, qingming_road: 0.83 };
/** 打得快就少走几层：从进层到守关者倒下用了 sec 秒以内，一次开 down 层；不越过下一道守关层，渊印与保底仙器一样不漏。慢了没有惩罚。 */
export const FAST = [{ sec: 120, down: 3 }, { sec: 150, down: 2 }] as const;
const toGate = (layer: number): number => Math.floor(layer / 5) * 5 + 5 - layer;
/** 这一层最快能一次开几层、时限多宽；只能开一层就是 null */
export function fastOf(layer: number): { sec: number; max: number } | null { const max = Math.min(toGate(layer), FAST[0].down); return max > 1 ? { sec: FAST[FAST.length - 1]!.sec, max } : null; }
/** 守渊者气血系数。胚子厚薄（黄皮子到石兽差十倍）只留一点余味，免得抽到厚皮怪就磨五分钟。 */
const GUARD = 1.05;
/** 烬渊：借已走过的地貌重排一遍，杀满进度即现守渊者，斩之开箱。 */
export class Rift {
  run: RiftRun | null = null;
  constructor(private w: World) {}
  open(layer: number): RiftRun {
    const s = this.w.sim, rng = s.rng, seed = rng.int(1, 1e9); const pool = [...DB.areas.values()].filter((a) => a.act > 0 && a.kind !== 'rift'), seen = pool.filter((a) => s.hero.seen['area:' + a.id]); const base = seen.length ? rng.pick(seen) : pool[0]!; const others = [...DB.packs.values()].filter((p) => DB.areas.get(p.area ?? '')?.act === base.act && p.area !== base.id && (p.minLevel ?? 0) <= s.hero.level);
    // 地貌与怪群错配：同一张地皮，每趟打法不同
    const packs = [...base.packs, ...rng.shuffle(others).slice(0, 3).map((p) => p.id)]; const { boss: _b, bossGate: _g, gates: _t, miniboss: _m, lore: _l, ...rest } = base; void [_b, _g, _t, _m, _l];
    const def: AreaDef = { ...rest, id: 'rift', name: `烬渊·${layer} 层`, subtitle: base.name + '的倒影', kind: 'rift', level: [1, 60], packs, density: DENSE, elites: { blue: 6, gold: 3 }, events: [], eventCount: 0, chests: 0, shrines: 3, exits: [], waypoint: false, theme: { ...base.theme, grade: { ...base.theme.grade, saturation: base.theme.grade.saturation * 0.82 }, fog: { ...base.theme.fog, density: base.theme.fog.density * 1.2 } } };
    DB.areas.set('rift', def); return (this.run = { seed, def, name: base.name, layer, kills: 0, goal: Math.round(GOAL * (PACE[base.id] ?? 1)), guardian: 0, phase: 'fill', supply: 5, time: 0 });
  }
  get progress(): number { const r = this.run; return !r ? 0 : r.phase === 'fill' ? Math.min(1, r.kills / r.goal) : 1; }
  kill(a: Actor): void {
    const r = this.run, s = this.w.sim; if (!r || a.good || s.map.def.id !== 'rift') return; if (a.id === r.guardian && a.id) return this.clear(a); if (r.phase !== 'fill') return; r.kills += WORTH[a.tier] ?? (a.def ? riftWorth(a.def.life, !!a.def.shield || (a.def.armor ?? 0) >= 0.3) : 1); if (r.kills < r.goal) return;
    r.phase = 'guard'; const G = guardOf(r.layer); s.bus.emit('notice', { text: G ? `${G.name}醒了` : '守渊者醒了', tone: 'epic' }); if (G) { s.after(1.1, () => { r.guardian = spawnGuard(s, r.layer).id; }); return; } const P = s.player, p = s.map.grid.nearest(P.x + s.rng.range(-5, 5), P.z - 6, 1.4, 10) ?? P; const pool = [...new Set(r.def.packs.flatMap((k) => DB.packs.get(k)?.members.map((m) => m.monster) ?? []))].filter((m) => { const d = DB.monsters.get(m); return d && d.role !== 'trash' && d.role !== 'bomber' && d.speed > 0; });
    s.bus.emit('fx', { id: 'event_ring', x: p.x, z: p.z, y: 0, dir: 0, scale: 5, actor: 0 }); s.after(1.1, () => { const g = s.spawnMonster(monsterOf(pool.length ? s.rng.pick(pool) : 'paper_doll'), p.x, p.z, { tier: 'miniboss', affixes: s.rollAffixes(4, 'gold').filter((k) => k !== 'leech').slice(0, s.hero.level >= 10 ? 3 : 2) }); g.name = '守渊者·' + (g.def?.name ?? ''); s.toughen(g, GUARD * Math.pow(g.def?.life ?? 1, -0.95)); r.guardian = g.id; if (g.ai) g.ai.mode = 'chase'; s.bus.emit('boss:start', { actor: g.id, def: g.defId, name: g.name, title: '烬渊' }); });
  }
  private clear(a: Actor): void {
    const r = this.run!, s = this.w.sim, lv = s.hero.level; r.phase = 'done'; s.bus.emit('boss:end', { def: a.defId, victory: true }); s.count('rifts'); const S = s.hero.stats, best = S.rift_best ?? 0, gift = r.layer > best ? nextGift(s) : null, down = Math.min(toGate(r.layer), FAST.find((f) => r.time <= f.sec)?.down ?? 1), open = r.layer + down; S.rift_best = Math.max(best, open - 1); this.w.q.event('rift'); this.w.rewardChest('boss', a.x, a.z); for (let i = 0; i < 4; i++) dropItem(s, lv, i === 0 && s.rng.chance(0.4 * s.diff.legendary) ? 'legendary' : 'rare', a.x, a.z, i); const g = s.map.grid.nearest(a.x + 3, a.z + 2, 1, 8) ?? a; if (guardOf(r.layer)) { if (gift) giveGift(s, gift, a.x, a.z); if (sealDue(s, Math.max(best, r.layer)) && offerSeals(s).length) s.after(1.6, () => { s.bus.emit('seal:offer', { layer: r.layer, seals: [...s.hero.seals.offer] }); s.bus.emit('ui:open', { panel: 'seals' }); }); } addObject(s, { kind: 'exit', def: 'portal', x: g.x, z: g.z, radius: 1, label: '回 栖霞镇', data: 'town' }); s.bus.emit('notice', { text: down > 1 && open > best + 1 ? `用时 ${clock(r.time)}，直下 ${down} 层：第 ${open} 层开了` : `第 ${r.layer} 层已过，第 ${r.layer + 1} 层开了`, tone: 'epic' });
  }
  /** 刷满之前怪不会断。 */
  tick(dt: number): void { const r = this.run, s = this.w.sim; if (r && r.phase !== 'done' && s.map.def.id === 'rift') r.time += dt; if (!r || r.phase !== 'fill' || s.map.def.id !== 'rift' || (r.supply -= dt) > 0) return; r.supply = 4; if (s.actors.filter((a) => a.kind === 'monster' && !a.dead).length < 12) spawnWave(s, 'any:10,blue:1', s.player.x, s.player.z, { r0: 13, r1: 18 }); }
}
