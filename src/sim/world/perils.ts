import { dx, dz, hyp } from '../../core/math';
import type { Hazard } from '../../world';
import { damage, type DmgInfo } from '../combat';
import type { Actor } from '../actor';
import type { Sim, WorldObject } from '../sim';

/** 示警多久才塌、塌了多久才复原（秒）。 */
const WARN = { ice: 1, lift: 0.8 } as const, OPEN = { ice: 9, lift: 4 } as const, SLAB = { r: 2.4, warn: 1.1 };
const warn = (h: Hazard): number => (h.slab ? SLAB.warn : WARN[h.kind]);
/**
 * 靠不住的脚下：冰面压多了、挨重招会裂；橙光踏台一踩就坠；云上没有栏杆的地方，打飞就是打下去。
 * 三样都先示警、都不认人——妖怪掉下去就没了，主角只挨一下，回到刚才站稳的地方。
 */
export class Perils {
  private safe = { x: 0, z: 0 }; private cd = new Map<number, number>(); private hitT = 0;
  constructor(private sim: Sim) {}
  enter(): void { const P = this.sim.player; this.safe = { x: P.x, z: P.z }; this.cd.clear(); }
  private near(): Hazard[] { const P = this.sim.player; return this.sim.map.hazards.filter((h) => Math.abs(h.x - P.x) < 26 && Math.abs(h.z - P.z) < 24); }
  private on(a: Actor, h: Hazard, pad = 0): boolean { return hyp(a.x - h.x, a.z - h.z) < h.r - pad; }
  private light(a: Actor): boolean { return a.dead || a.hidden || a.kind === 'npc' || a.y > 0.35 || !!a.dash || !!a.def?.fly || !!a.boss; }
  /** 主角的招式扫过冰面：三下就裂。 */
  struck(f: (o: WorldObject) => boolean): void {
    const s = this.sim; if (!s.map.hazards.length || s.time < this.hitT) return; this.hitT = s.time + 0.12;
    for (const h of this.near()) if (h.kind === 'ice' && !h.st && f({ id: 0, kind: 'breakable', def: 'snow_ice', x: h.x, z: h.z, dir: 0, radius: h.r * 0.6, used: false, life: 1, label: '', data: '', prop: 0, scale: 1 })) h.load += 0.36;
  }
  /** 石台在碎：离 (x,z) 最近、放得下的一块先抖后坠。窄处不裂，已有坑的地方不再裂。 */
  crumble(x: number, z: number): boolean {
    const m = this.sim.map, r = SLAB.r, p = m.grid.dist(x, z) > r ? { x, z } : m.grid.nearest(x, z, r, 3); if (!p || m.hazards.some((h) => hyp(h.x - p.x, h.z - p.z) < h.r + r * 0.7)) return false;
    m.hazards.push({ id: 90000 + this.sim.nextId(), kind: 'lift', x: p.x, z: p.z, r, rot: this.sim.rng.range(0, 6.28), st: 1, t: 0, load: 1, slab: true }); this.sim.bus.emit('fx', { id: 'lift_warn', x: p.x, z: p.z, y: 0, dir: 0, scale: r, actor: 0, params: { time: SLAB.warn } }); return true;
  }
  /** 不再碎了：没坠的收回，坠了的浮上来 */
  mend(): void { const m = this.sim.map; m.hazards = m.hazards.filter((h) => !h.slab || h.st === 2); for (const h of m.hazards) if (h.slab) h.t = Math.max(h.t, OPEN.lift - 0.7); }
  tick(): void {
    const s = this.sim, m = s.map, P = s.player, dt = 1 / 60; if (P.dead || (!m.hazards.length && !m.abyss)) return; const l = this.near();
    if (s.tick % 6 === 0 && P.y < 0.2 && !P.dash && m.grid.dist(P.x, P.z) > 0.8 && !l.some((h) => this.on(P, h, -0.7))) this.safe = { x: P.x, z: P.z };
    for (const h of l) {
      if (h.st === 0) {  // 护送的人在旁边时坠台不塌：末班压着阵
        if (s.tick % 6 === 0) { if (h.kind === 'lift') { if (!this.light(P) && this.on(P, h, 0.25) && !s.actors.some((a) => a.kind === 'npc' && hyp(a.x - h.x, a.z - h.z) < 10)) h.load = 1; } else { let w = 0; for (const a of s.actors) if (!this.light(a) && this.on(a, h, 0.3)) w += a.elite ? 0.9 : a === P ? 0.2 : 0.34; h.load = Math.max(0, h.load + (w - 0.22) * 0.1); } }
        if (h.load >= 1) { h.st = 1; h.t = 0; s.bus.emit('fx', { id: h.kind === 'ice' ? 'ice_warn' : 'lift_warn', x: h.x, z: h.z, y: 0, dir: 0, scale: h.r, actor: 0, params: { time: WARN[h.kind] } }); }
        continue;
      }
      h.t += dt; if (h.st === 1) { if (h.t < warn(h)) continue; h.st = 2; h.t = 0; s.bus.emit('fx', { id: h.kind === 'ice' ? 'ice_burst' : 'lift_drop', x: h.x, z: h.z, y: 0, dir: 0, scale: h.r, actor: 0 }); s.bus.emit('shake', { strength: 0.25, duration: 0.25, x: h.x, z: h.z }); }
      if (h.t > OPEN[h.kind]) { if (h.slab) { m.hazards = m.hazards.filter((q) => q !== h); continue; } h.st = 0; h.t = 0; h.load = 0; continue; }
      for (const a of s.actors) if (!this.light(a) && this.on(a, h, h.kind === 'ice' ? 0.55 : 0.3)) this.fall(a, h.kind === 'ice', h);
    }
    if (m.abyss) for (const a of s.actors) {
      const v = hyp(a.kx, a.kz); if (a.kind !== 'monster' || v < (a.elite ? 7 : 3.2) || a.dead || a.hidden || a.boss || a.def?.fly || Math.abs(a.x - P.x) > 24 || Math.abs(a.z - P.z) > 22) continue; const ux = a.kx / v, uz = a.kz / v, r = a.radius;
      if (m.grid.dist(a.x + ux * (r + 0.4), a.z + uz * (r + 0.4)) < 0.05 && m.height(a.x + ux * (r + 1.3), a.z + uz * (r + 1.3)) < -3) this.fall(a, false);
    }
  }
  /** 掉下去。小怪坠云即死、落水去七成血并冻住；精英扣一截爬回来；主角扣一成二，绝不致死。 */
  private fall(a: Actor, wet: boolean, h?: Hazard): void {
    const s = this.sim; if ((this.cd.get(a.id) ?? 0) > s.time) return; this.cd.set(a.id, s.time + (a.elite ? 4 : 1.5));
    s.bus.emit('fx', { id: wet ? 'ice_plunge' : 'void_fall', x: a.x, z: a.z, y: 0, dir: 0, scale: a.radius * 2, actor: 0 });
    if (a === s.player) {
      if (a.invuln > 0 || s.debug.god) { if (!wet) this.back(a, this.bank(a)); return; } a.life = Math.max(1, a.life - a.maxLife * 0.12); a.hurtT = 0; a.flash++; s.cancelAction(a, true); this.back(a, this.bank(a)); a.invuln = Math.max(a.invuln, 0.9); if (wet) s.addStatus(a, a, 'chill'); s.bus.emit('shake', { strength: 0.35, duration: 0.3, x: a.x, z: a.z }); return;
    }
    const u = h ? Math.atan2(a.x - h.x, a.z - h.z) : 0, i: DmgInfo = { skill: wet ? 'ice_fall' : 'void_fall', crit: !a.elite, element: wet ? 'cold' : 'physical', weight: 'medium', dir: u, x: a.x, z: a.z, dot: false, blocked: false, combo: 2, byPlayer: !a.good, depth: 2 };
    damage(s, s.player, a, a.maxLife * (a.elite ? 0.15 : wet ? 0.7 : 1.5), i, 0); if (a.dead) { if (!wet) a.hidden = true; return; }
    const to = h ? s.map.grid.nearest(h.x + dx(u) * (h.r + 0.7), h.z + dz(u) * (h.r + 0.7), a.radius, 6) : s.map.grid.nearest(a.x + (s.player.x - a.x) * 0.25, a.z + (s.player.z - a.z) * 0.25, a.radius + 0.6, 6); if (to) this.back(a, to); s.addStatus(a, a, wet ? 'freeze' : 'dizzy', a.elite ? 1 : 1.8);
  }
  /** 刚才站稳的地方；若离得太远(被传送/拖拽过)，退回最近的主路。 */
  private bank(a: Actor): { x: number; z: number } { const d = (p: { x: number; z: number }): number => hyp(p.x - a.x, p.z - a.z); let b = this.safe; if (d(b) > 14) for (const p of this.sim.map.spine) if (d(p) < d(b) && !this.sim.map.hazards.some((h) => hyp(h.x - p.x, h.z - p.z) < h.r + 0.6)) b = p;
    /* 刚才站的那块正好塌了：挪到坑沿外 */ const pit = this.sim.map.hazards.find((h) => h.st && hyp(h.x - b.x, h.z - b.z) < h.r + 0.5); if (pit) { const g = this.sim.map.grid; let best = 1e9, q = b; for (let i = 0; i < 24; i++) { const u = i * 0.2618, x = pit.x + dx(u) * (pit.r + 0.9), z = pit.z + dz(u) * (pit.r + 0.9), L = d({ x, z }); if (L < best && g.dist(x, z) > 0.5 && !this.sim.map.hazards.some((h) => hyp(h.x - x, h.z - z) < h.r + 0.4)) { best = L; q = { x, z }; } } return q; } return b; }
  private back(a: Actor, p: { x: number; z: number }): void { a.kx = a.kz = 0; a.teleport(p.x, p.z); }
}
