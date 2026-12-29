import * as THREE from 'three';
import type { Actor } from '../sim/actor';
import type { Sim } from '../sim/sim';
import { DB } from '../data/registry';
import { angDiff, wrap } from '../core/math';
import { assets } from './assets';
import { placeholderModel } from './placeholder';
import { Crowd, type BakedClip } from './crowd';
import { clipTime } from './hero';
import type { Fx } from './fx/system';

interface Anim { key: string; clip: BakedClip | null; t: number; old: number; blend: number; fade: number; frame: number; flash: number; seen: number; alt: number; spawn: number; seed: number; push: number }
const RANGE = 25, BLUE = new THREE.Color(0x4f8cff), GOLD = new THREE.Color(0xffa63a), HOVER = new THREE.Color(0xff5a3a), GOOD = new THREE.Color(0x6fd8c0), tmp = new THREE.Color();
/** 所有非主角角色：按模型归入 Crowd，每种 1–2 个 draw call。 */
export class Monsters {
  readonly group = new THREE.Group(); private crowds = new Map<string, Crowd>(); private loading = new Set<string>(); private anims = new Map<number, Anim>(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private UP = new THREE.Vector3(0, 1, 0); private ax = new THREE.Vector3(); hover = 0; visible = 0;
  /** 进区前预载；缺模型用占位体，保证不出现空气怪。 */
  async preload(ids: Iterable<string>): Promise<void> { await Promise.all([...new Set(ids)].map((d) => this.load(d))); }
  private async load(defId: string): Promise<void> { const d = DB.monsters.get(defId); if (!d) return; const id = d.model ?? d.id; if (this.crowds.has(id) || this.loading.has(id)) return; this.loading.add(id); const m = (await assets.model(id)) ?? placeholderModel(id, d.tint ?? 0x777777, d.height, d.mass > 2 ? 1.5 : 1); const c = new Crowd(m, d.role === 'boss' ? 4 : 110); this.crowds.set(id, c); this.group.add(c.group); }
  retain(ids: Iterable<string>): void { const keep = new Set([...ids].map((i) => DB.monsters.get(i)?.model ?? i)); for (const [k, c] of this.crowds) if (!keep.has(k)) { c.dispose(); this.crowds.delete(k); this.loading.delete(k); } this.anims.clear(); }
  update(sim: Sim, al: number, dt: number, fx: Fx): void {
    for (const c of this.crowds.values()) c.begin(); this.visible = 0; const P = sim.player; const list = sim.actors; for (let pass = 0; pass < 2; pass++) for (const a of list) if (a !== P && a.dead === (pass === 1)) this.one(sim, a, al, dt, fx);
    for (const c of this.crowds.values()) c.end(); if (this.anims.size > 400) for (const k of this.anims.keys()) if (!sim.byId.has(k)) this.anims.delete(k);
  }
  private one(sim: Sim, a: Actor, al: number, dt: number, fx: Fx): void {
    const P = sim.player; if (a.hidden || a.deadT > 1e8 || Math.abs(a.x - P.x) > RANGE || Math.abs(a.z - P.z + 2) > RANGE * 0.8) return; if (a.dead && (a.deathStyle === 'shatter' || a.deathStyle === 'burst')) return; const d = a.def; if (!d) return; const c = this.crowds.get(d.model ?? d.id); if (!c) { void this.load(d.id); return; }
    let n = this.anims.get(a.id); if (!n) this.anims.set(a.id, (n = { key: '', clip: null, t: 0, old: 0, blend: 0, fade: 0.1, frame: 0, flash: 0, seen: a.flash, alt: 0, spawn: a.spawnT, seed: (a.id * 0.618) % 1, push: 0 }));
    const speed = Math.hypot(a.vx, a.vz), r = a.action, frozen = a.frozen || a.hitstop > 0 ? 0 : 1; let name = 'idle', key = 'idle', fade = 0.16, t = -1, k = 1;
    if (a.dead) { name = key = 'death'; fade = 0.06; k = a.deathStyle === 'launch' ? 1.5 : 1.15; }
    else if (a.spawnT > 0) { name = key = 'spawn'; n.spawn = Math.max(n.spawn, a.spawnT); }
    else if (r) { name = r.def.anim; key = 'act' + r.uid; fade = 0.1; if (key !== n.key) n.alt++; if (name === 'attack1' && n.alt & 1 && c.clips.has('attack2')) name = 'attack2'; }
    else if (a.staggerT > 0 || (a.hurtT < 0.18 && !a.elite && speed < 1.5)) { name = 'hit'; key = 'hit' + (a.staggerT > 0 ? 's' : a.flash); fade = 0.04; }
    else if (speed > 0.35) { name = key = 'run'; k = speed / a.scale; }
    const clip = c.clips.get(name) ?? c.clips.get(r ? 'attack1' : 'idle') ?? c.clips.get('idle')!; if (name === 'run') k /= clip.info.speed ?? 4; if (key !== n.key) { n.old = n.frame; n.blend = n.key ? 1 : 0; n.fade = fade; n.t = clip.info.loop ? n.seed * clip.info.duration : 0; n.key = key; n.clip = clip; }
    const D = clip.info.duration; if (r && !clip.info.loop) t = clipTime(r, D, clip.info.events.hit?.[0]); else if (a.spawnT > 0 && !a.dead) t = D * (1 - a.spawnT / Math.max(0.01, n.spawn)); if (t >= 0) n.t = t; else n.t += dt * k * frozen; n.frame = c.frame(clip, n.t); n.blend = Math.max(0, n.blend - (dt * frozen) / n.fade);
    const x = a.px + (a.x - a.px) * al, z = a.pz + (a.z - a.pz) * al, g = sim.map.height(x, z), ay = a.py + (a.y - a.py) * al; let dis = 0; if (a.dead) dis = a.deathStyle === 'ash' ? Math.min(1, a.deadT / 1.1) : a.corpse && a.deadT < 9 ? 0 : Math.min(1, (a.deadT - (a.corpse ? 9 : 1.4)) / 2.4); if (dis >= 1) return; dis = Math.max(0, dis);
    // 朝向：死亡时转向受击来源，便于向后倒
    let f = wrap(a.pfacing + angDiff(a.pfacing, a.facing) * al); if (a.dead) f = a.facing + angDiff(a.facing, a.deathDir + Math.PI) * Math.min(1, a.deadT * 9); this.q.setFromAxisAngle(this.UP, f); const jit = a.hitstop > 0 ? Math.sin(a.hitstop * 9.7) * 0.045 : 0;
    if (a.dead && a.deathStyle === 'launch' && a.id % 3 === 0 && a.deadT < 0.62) { const w = a.deadT / 0.62; this.ax.set(Math.cos(a.deathDir), 0, -Math.sin(a.deathDir)); this.q2.setFromAxisAngle(this.ax, w * w * (3 - 2 * w) * 6.283); this.q.premultiply(this.q2); }
    if (a.flash !== n.seen) { n.seen = a.flash; n.flash = a.flashCrit ? 0.95 : 0.6; n.push = 1; } n.flash = Math.max(0, n.flash - dt * 8); n.push = Math.max(0, n.push - dt * 9); const S = a.scale, sq = n.push * 0.07;
    this.p.set(x + jit, g + ay - (a.dead && dis > 0 && a.deathStyle !== 'ash' ? dis * 0.25 : 0), z); this.m.compose(this.p, this.q, this.s.set(S * (1 + sq), S * (1 - sq), S * (1 + sq)));
    let tint: THREE.Color | null = null, ta = 0; if (a.tier === 'blue') { tint = BLUE; ta = 0.3; } else if (a.tier === 'gold' || a.tier === 'miniboss') { tint = GOLD; ta = 0.34; } else if (a.good) { tint = GOOD; ta = 0.5; } for (const st of a.statuses) if (st.def.tint !== undefined) { tint = tmp.set(st.def.tint); ta = 0.6; } if (this.hover === a.id && !a.dead) { tint = HOVER; ta = Math.max(ta, 0.55); } if (a.dead) ta *= Math.max(0, 1 - a.deadT * 2);
    c.push(this.m, n.frame, n.old, n.blend, n.flash, dis, a.dead ? 0.35 : 0.8, n.seed, tint, ta); this.visible++; if (a.dead) { if (a.deathStyle === 'ash' && Math.random() < dt * 30) fx.emit({ tex: 'ember', x, y: g + 0.5, z, spread: 0.5, up: [0.6, 1.8], size: [0.03, 0.07], life: [0.4, 1], color: 0xff7a2a, bright: 4 }); if (a.deadT < 1.2) fx.shadow(x, z, a.radius * 1.5, 0.35 * (1 - a.deadT / 1.2)); return; }
    fx.shadow(x, z, a.radius * 1.55, 0.5 / (1 + ay)); for (const af of a.affixes) { const v = DB.eliteAffixes.get(af)?.fx; if (v) fx.attach.get(v)?.(fx, a, x, g + ay, z, a.height, dt); } this.attach(fx, a, x, g + ay, z, dt);
  }
  attach(fx: Fx, a: Actor, x: number, y: number, z: number, dt: number): void { for (const s of a.statuses) if (s.def.fx) fx.attach.get(s.def.fx)?.(fx, a, x, y, z, a.height, dt); }
}
