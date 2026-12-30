import { dx, dz, hyp } from '../../core/math';
import { DB } from '../../data/registry';
import { circle, dmg } from '../../data/monsterkit';
import { damage, push, type DmgInfo } from '../combat';
import { runEffects } from '../effects';
import type { Sim, WorldObject } from '../sim';
import type { Actor } from '../actor';
import { Perils } from './perils';
import { addObject, spawnWave } from './spawn';

/**
 * 场地特色：打得动、踩得着、会帮忙也会坑人的地形。
 * 竹障(斩断即倒，砸一溜、开捷径) / 浅水与莲叶(蹚水慢，踏莲快) / 灯火(打翻成火，引蛾自焚) / 卵囊(走近会孵，先打破就没事) / 铜钟(敲响震晕一圈) / 长明灯(路过即燃，越点越强) / 金锁(一剑断，砸一圈) / 冰面与坠台(见 perils)。
 */
const FALL = 5.5, WADE = new Set(['koi_spirit', 'moth_spirit', 'crab_general']);
export class Field {
  private walls = new Map<number, Map<number, number>>(); private heat = new Map<number, number>(); private pad = 0;
  readonly perils: Perils;
  constructor(private sim: Sim) { this.perils = new Perils(sim); }
  /** 进区时把还立着的竹障压进通行图；离开再回来，断的还是断的。 */
  enter(): void {
    const s = this.sim; this.heat.clear(); this.perils.enter(); const old = s.map.walls; this.walls = old ?? new Map(); if (old) return; s.map.walls = this.walls;
    for (const k of s.map.markersOf('lamp')) addObject(s, { kind: 'custom', def: 'fate_lamp_off', x: k.x, z: k.z, dir: k.dir, radius: 0.4, used: true, label: '', data: 'lamp' });
    for (const o of s.objects) { const w = DB.props.get(o.def)?.wall; if (!w || o.used) continue; const undo = new Map<number, number>(); s.map.grid.stampBox(o.x, o.z, o.dir, w[0] * o.scale, w[1] * o.scale, undo); this.walls.set(o.id, undo); }
  }
  /** 平地里冒出一丛老竹，横在 dir 方向上；斩断即朝外倒。 */
  grow(x: number, z: number, dir: number): boolean {
    const s = this.sim, g = s.map.grid; if (g.dist(x, z) < 1 || s.actors.some((a) => !a.dead && hyp(a.x - x, a.z - z) < 2) || s.objects.some((o) => !o.used && hyp(o.x - x, o.z - z) < 3)) return false; const w = DB.props.get('bam_cut')!.wall!, undo = new Map<number, number>();
    const o = addObject(s, { kind: 'breakable', def: 'bam_cut', x, z, dir, radius: 1.7, label: '', data: 'grown' }); g.stampBox(x, z, dir, w[0], w[1], undo); this.walls.set(o.id, undo); s.bus.emit('fx', { id: 'summon_end', x, z, y: 0, dir, scale: 1.4, actor: 0 }); return true;
  }
  /** 冒出来的竹子枯掉。 */
  wilt(): void { const s = this.sim, l = s.objects.filter((o) => o.data === 'grown'); for (const o of l) { const undo = this.walls.get(o.id); if (undo) for (const [i, v] of undo) s.map.grid.sdf[i] = v; this.walls.delete(o.id); } s.objects = s.objects.filter((o) => o.data !== 'grown'); }
  broken(o: WorldObject, dir: number): void {
    if (o.def === 'fate_chain') this.unchain(o);
    const undo = this.walls.get(o.id); if (undo) { for (const [i, v] of undo) this.sim.map.grid.sdf[i] = v; this.walls.delete(o.id); this.topple(o, dir); }
  }
  /** 竹障朝受力那一面倒下。 */
  private topple(o: WorldObject, dir: number): void {
    const s = this.sim, side = Math.cos(dir - o.dir) >= 0 ? 0 : Math.PI, d = o.dir + side, T = 0.36, cx = o.x + dx(d) * FALL / 2, cz = o.z + dz(d) * FALL / 2; for (const k of [-1.1, 0, 1.1]) s.bus.emit('fx', { id: 'bamboo_topple', x: o.x + Math.cos(d) * k, z: o.z - Math.sin(d) * k, y: 0, dir: d + k * 0.08, scale: 1, actor: 0, params: { len: FALL, time: T } });
    s.after(T, () => { let n = 0; for (const a of s.enemiesIn(s.player, cx, cz, FALL / 2 + 2)) { const rx = a.x - o.x, rz = a.z - o.z, f = rx * dx(d) + rz * dz(d), q = Math.abs(rx * Math.cos(d) - rz * Math.sin(d)); if (f < -0.4 || f > FALL + a.radius || q > 1.9 + a.radius) continue; n++; this.hurt(a, a.elite ? 0.12 : 0.6, 'bamboo_fall', d); if (!a.dead && !a.boss) s.addStatus(a, a, 'dizzy', 1.6); } s.bus.emit('shake', { strength: 0.22 + Math.min(0.3, n * 0.05), duration: 0.22, x: cx, z: cz }); });
  }
  private hurt(a: Actor, pct: number, skill: string, dir: number): void { const i: DmgInfo = { skill, crit: !a.elite, element: 'physical', weight: 'heavy', dir, x: a.x, z: a.z, dot: false, blocked: false, combo: 2, byPlayer: true, depth: 2 }; damage(this.sim, this.sim.player, a, a.maxLife * pct, i, 1.6); }
  /** 镇水钟：一圈妖怪震得站不住。 */
  toll(o: WorldObject): void {
    const s = this.sim; s.bus.emit('fx', { id: 'bell_toll', x: o.x, z: o.z, y: 0, dir: 0, scale: 13, actor: 0 }); s.bus.emit('shake', { strength: 0.45, duration: 0.6, x: o.x, z: o.z }); s.bus.emit('sfx', { id: 'gate_open', x: o.x, z: o.z });
    for (const a of s.enemiesIn(s.player, o.x, o.z, 13)) { const u = Math.atan2(a.x - o.x, a.z - o.z); if (!a.boss) s.addStatus(a, a, 'dizzy', a.elite ? 1.4 : 2.8); push(a, dx(u), dz(u), 2.4 / Math.max(1, a.mass * 0.5)); }
  }
  /** 金锁断了：垂天那一截砸下来。 */
  private unchain(o: WorldObject): void {
    const s = this.sim; addObject(s, { kind: 'custom', def: 'fate_chain_cut', x: o.x, z: o.z, dir: o.dir, radius: 0.95, used: true, label: '', data: 'cut' }); s.bus.emit('fx', { id: 'chain_fall', x: o.x, z: o.z, y: 0, dir: o.dir, scale: 5, actor: 0 });
    s.after(0.28, () => { for (const a of s.enemiesIn(s.player, o.x, o.z, 5)) { this.hurt(a, a.elite ? 0.12 : 0.6, 'chain_fall', Math.atan2(a.x - o.x, a.z - o.z)); if (!a.dead && !a.boss) s.addStatus(a, a, 'dizzy', a.elite ? 0.9 : 1.8); } s.bus.emit('shake', { strength: 0.5, duration: 0.35, x: o.x, z: o.z }); });
  }
  /** 点着一盏长明灯：回血、照晕四周，攻击再涨一截；离殿才散。 */
  private kindle(o: WorldObject): void {
    const s = this.sim, P = s.player, all = s.objects.filter((k) => k.data === 'lamp'); o.def = 'fate_lamp'; const n = all.filter((k) => k.def === 'fate_lamp').length; s.addStatus(P, P, 'lamp_fire'); P.life = Math.min(P.maxLife, P.life + P.maxLife * 0.15);
    s.bus.emit('fx', { id: 'lamp_kindle', x: o.x, z: o.z, y: 0, dir: 0, scale: 8, actor: 0 }); s.bus.emit('sfx', { id: 'quest_touch', x: o.x, z: o.z }); s.bus.emit('notice', { text: `长明灯 ${n} / ${all.length}　攻击 +${n * 4}%`, tone: 'good' }); for (const a of s.enemiesIn(P, o.x, o.z, 8)) if (!a.boss) s.addStatus(a, a, 'dizzy', a.elite ? 0.8 : 1.6);
  }
  tick(): void {
    const s = this.sim, P = s.player, m = s.map; if (P.dead) return; this.perils.tick();
    if (s.tick % 12 === 0 && s.map.def.id === 'siming_hall') { for (const o of s.objects) if (o.def === 'fate_lamp_off' && o.data === 'lamp' && hyp(o.x - P.x, o.z - P.z) < 3.4) this.kindle(o); }
    if (m.pads.length && !m.hasWater && s.tick % 6 === 0) { const c = m.pads.find((q) => hyp(q.x - P.x, q.z - P.z) < 1.5); if (c) { s.addStatus(P, P, 'cloud_step'); if (this.pad !== c.id) { this.pad = c.id; s.bus.emit('fx', { id: 'lotus_bloom', x: c.x, z: c.z, y: 0.1, dir: 0, scale: 1, actor: P.id }); } } else this.pad = 0; }
    if (m.hasWater && s.tick % 6 === 0) {
      const leaf = m.pads.find((q) => hyp(q.x - P.x, q.z - P.z) < 1.25); if (leaf) { s.addStatus(P, P, 'lotus_step'); if (this.pad !== leaf.id) { this.pad = leaf.id; s.bus.emit('fx', { id: 'lotus_bloom', x: leaf.x, z: leaf.z, y: 0.1, dir: 0, scale: 1, actor: P.id }); } } else this.pad = 0;
      if (s.tick % 12 === 0) for (const a of s.actors) { if (a.dead || a.y > 0.4 || a.boss || WADE.has(a.defId) || Math.abs(a.x - P.x) > 24 || Math.abs(a.z - P.z) > 22 || !m.water(a.x, a.z) || a.status('lotus_step')) continue; s.addStatus(a, a, 'wading'); }
    }
    if (s.tick % 15 === 0) for (const o of s.objects) {
      if (o.used || o.kind !== 'breakable' || !DB.props.get(o.def)?.hatch || hyp(o.x - P.x, o.z - P.z) > 6.5) continue;
      const h = (this.heat.get(o.id) ?? 0) + 0.25; this.heat.set(o.id, h); s.bus.emit('fx', { id: 'egg_stir', x: o.x, z: o.z, y: 0, dir: 0, scale: h / 3, actor: 0 }); if (h < 3) continue;
      o.used = true; s.bus.emit('object:break', { id: o.id, def: o.def, surface: 'flesh', x: o.x, z: o.z }); spawnWave(s, DB.props.get(o.def)!.hatch!, o.x, o.z, { r0: 0.3, r1: 1.4 });
    }
  }
}
/** 灯碎了：火泼一地。烧怪不烧人，灯蛾见了会自己扑进来。 */
export const spill = (sim: Sim, x: number, z: number): void => runEffects(sim, [{ kind: 'zone', visual: 'moth_flame', anchor: 'origin', shape: circle(2.2), duration: 5, interval: 0.4, tag: 'flame', maxActive: 7, damage: dmg(0.45, 'fire', { stagger: 0, knock: 0 }) }], { src: sim.player, skill: 'moth_flame', tags: [], x, z, dir: 0, aimX: x, aimZ: z, mult: 1, size: 1, depth: 2, gain: 0, gained: { n: 0 } });
