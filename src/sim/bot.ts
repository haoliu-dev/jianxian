import { hyp } from '../core/math';
import { DB } from '../data/registry';
import { pendingCharm, wearCharm } from './scrolls';
import { temperAll } from './crafting';
import { cdOf, skillDef, SLOT } from './hero';
import { ENERGY } from '../data/curves';
import { emptyIntent, type Intent } from './player';
import type { Actor } from './actor';
import type { Sim } from './sim';

/** 自动打怪机器人：供烟测、平衡与截图脚本使用。沿主路推进，遇敌战斗、躲预警、换特效与强化。 */
export class Bot {
  private way = 0; private t = 0; private stuck = 0; private lx = 0; private lz = 0; autoEquip = true; useSkills = true; dodge = true; /** 不会闪也肯挪步：走出脚下的圈 */ walk = false;
  next(sim: Sim): Intent {
    const it = emptyIntent(), p = sim.player, h = sim.hero, mv = h.slots[SLOT.mobility]; this.t++; if (p.dead) return it; const foe = this.foe(sim);
    if (this.autoEquip && this.t % 60 === 0) { const c = pendingCharm(sim); if (c) wearCharm(sim, c.next.id); temperAll(sim); }
    if (this.dodge && mv && cdOf(sim, mv.skill).charges > 0) for (const g of sim.telegraphs) if (!g.src.good && g.time - g.t < 0.25 && hyp(g.x - p.x, g.z - p.z) < 3.2) { it.dodge = true; it.aimX = p.x + (p.x - g.x) * 5; it.aimZ = p.z + (p.z - g.z) * 5 + 0.5; return it; }
    if ((this.dodge || this.walk) && this.shelter(sim, it)) return it;
    if ((this.dodge || this.walk) && this.sidestep(sim, it)) return it;
    if (p.life / p.maxLife < 0.4 && h.potions > 0) it.potion = true;
    if (foe) { it.aimX = foe.x; it.aimZ = foe.z; it.hover = foe.id; it.smart = true; if (!sim.control.lock || sim.byId.get(sim.control.lock)?.dead !== false) it.smartPressed = true; if (this.useSkills && this.t % 8 === 0) this.fight(sim, it, foe); const r = p.action; if (r?.def.channel && r.skill) it.held[SLOT[r.skill.category]] = true; /* 按住才转的招，别一松手就停 */ return it; }
    const sp = sim.map.spine; if (!sp.length) return it; if (this.way >= sp.length) this.way = 0; for (let i = this.way; i < Math.min(sp.length, this.way + 40); i++) if (hyp(sp[i]!.x - p.x, sp[i]!.z - p.z) < 6) this.way = i; while (this.way < sp.length - 1 && hyp(sp[this.way]!.x - p.x, sp[this.way]!.z - p.z) < 3.5) this.way++; const g = sp[this.way]!; it.smart = true; it.aimX = g.x; it.aimZ = g.z; it.smartPressed = this.t % 30 === 0;
    if (this.t % 60 === 0) { if (hyp(p.x - this.lx, p.z - this.lz) < 0.6) { if (++this.stuck > 3) { this.way = Math.min(sp.length - 1, this.way + 3); this.stuck = 0; } } else this.stuck = 0; this.lx = p.x; this.lz = p.z; }
    return it;
  }
  /** 满场都是火、只留几处生路的招：走到最近的生路里，到了照打 */
  private shelter(sim: Sim, it: Intent): boolean {
    const p = sim.player, g = sim.telegraphs.find((t) => !t.src.good && !t.dead && t.holes?.length && t.t > 0.3); if (!g || p.action) return false;
    const h = [...g.holes!].sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]!, d = hyp(h.x - p.x, h.z - p.z); if (d < h.r - 0.6) return false; it.moveX = (h.x - p.x) / d; it.moveZ = (h.z - p.z) / d; return true;
  }
  /** 没有身法可用时，像人一样走出脚下的圆形预警。只管招式之间的空当，不打断自己。 */
  private sidestep(sim: Sim, it: Intent): boolean {
    const p = sim.player, bad = sim.telegraphs.filter((g) => !g.src.good && !g.dead && g.shape.kind === 'circle' && hyp(g.x - p.x, g.z - p.z) < g.shape.r + 4), hit = (x: number, z: number): number => bad.reduce((n, g) => n + (g.shape.kind === 'circle' && hyp(g.x - x, g.z - z) < g.shape.r + p.radius + 0.2 ? 1 : 0), 0); if (p.action || !hit(p.x, p.z)) return false;
    let best = 99, bx = 0, bz = 0; for (const d of [1.6, 2.8, 4]) for (let i = 0; i < 12; i++) { const a = i * 0.5236, c = Math.cos(a), q = Math.sin(a), x = p.x + c * d, z = p.z + q * d; if (!sim.map.grid.clear(p.x, p.z, x, z, p.radius)) continue; const v = hit(x, z) * 10 + d; if (v < best) { best = v; bx = c; bz = q; } }
    if (best > 98) return false; it.moveX = bx; it.moveZ = bz; if (p.life / p.maxLife < 0.4 && sim.hero.potions > 0) it.potion = true; return true;
  }
  /** 三派共用的出招判断：能量满了见群或强敌就放绝技，战技好了就放；闪避留一次保命，多的用来贴近或拉开。不看气势，算「基本操作」。 */
  private fight(sim: Sim, it: Intent, foe: Actor): void {
    const h = sim.hero, p = sim.player, far = Math.max(0, hyp(foe.x - p.x, foe.z - p.z) - foe.radius), near = sim.countEnemies(p, p.x, p.z, 4.5), pack = sim.countEnemies(p, foe.x, foe.z, 4), hard = foe.elite || !!foe.boss, soft = h.cls === 'talisman';
    const can = (s: number): boolean => { const l = h.slots[s]; return !!l && cdOf(sim, l.skill).charges > 0; }, go = (s: number): void => { it.pressed[s] = it.held[s] = true; };
    // 蓄势：够得着就用战技或绝技打散，体修开金身顶住，再不行闪开那一下
    const br = sim.enemiesIn(p, p.x, p.z, 16).find((a) => a.flags.braced && a.action); if (br) { const a = br.action!, left = ((a.def.timeline[0]?.at ?? 0) - a.t) / a.rate, d = hyp(br.x - p.x, br.z - p.z), s = can(SLOT.core) ? SLOT.core : can(SLOT.ultimate) && h.momentum >= ENERGY.max ? SLOT.ultimate : -1; it.aimX = br.x; it.aimZ = br.z; it.hover = br.id;
      if (s >= 0 && d < Math.min(8, skillDef(sim, h.slots[s]!.skill).range)) return go(s); if (left < 0.5 && d < 16) { if (h.cls === 'monk' && can(SLOT.core)) return go(SLOT.core); if (left < 0.22 && can(SLOT.mobility)) { it.dodge = true; it.aimX = p.x + (p.x - br.x) * 5; it.aimZ = p.z + (p.z - br.z) * 5 + 0.5; } } return; }
    if (can(SLOT.ultimate) && h.momentum >= ENERGY.max && far < skillDef(sim, h.slots[SLOT.ultimate]!.skill).range && (hard || pack >= 4)) return go(SLOT.ultimate);
    if (can(SLOT.core) && far < skillDef(sim, h.slots[SLOT.core]!.skill).range && (h.cls !== 'monk' || near >= 2 || hard)) return go(SLOT.core);
    const mv = h.slots[SLOT.mobility]; if (this.dodge && mv && cdOf(sim, mv.skill).charges >= 2 && (soft ? near >= 2 && far < 3.5 : far > 3.5 && far < 9)) { it.dodge = true; it.hover = 0; it.smart = false; if (soft) { it.aimX = p.x + (p.x - foe.x) * 5; it.aimZ = p.z + (p.z - foe.z) * 5; } }
  }
  protected foe(sim: Sim): Actor | undefined { return sim.nearestEnemy(sim.player, sim.player.x, sim.player.z, 11); }
  get progress(): number { return this.way; }
}

/** 走主线的机器人：读任务指引，自己接对白、开箱、过门、打 Boss。回归用。 */
export class StoryBot extends Bot {
  private path: { x: number; z: number }[] = []; private gx = 1e9; private gz = 1e9; private n = 0; private still = 0; private ox = 0; private oz = 0; private skip = new Map<number, number>(); idle = 0; wantRift = false;
  protected override foe(sim: Sim): Actor | undefined { const p = sim.player; let best: Actor | undefined, bd = 1e9; for (const a of sim.enemiesIn(p, p.x, p.z, 11)) { if (a.invuln > 1) continue; const d = sim.flow.distance(a.x, a.z); if (d < 14 && d < bd) { bd = d; best = a; } } return best; }
  override next(sim: Sim): Intent {
    const w = sim.world, p = sim.player, it = emptyIntent(); this.n++; while (w.asking) { const d = DB.dialogues.get(w.asking)!; w.asking = w.finishDialogue(d, d.choices ? 0 : -1); }
    if (p.dead || sim.cine) return it; if (this.foe(sim)) { this.path = []; return super.next(sim); }
    // 只跟玩家看得见的指路标记走：标记有一处不对，这里就过不了关
    const gd = this.wantRift ? undefined : w.guides().find((g) => g.tracked); let t = this.wantRift ? this.rift(sim) : gd ? { ...gd.near, what: gd.what, id: gd.id } : null;
    const ev = w.ev.current(); if (ev?.def.script === 'ev_defend') t = { x: ev.x + 1.6, z: ev.z + 1.2, what: 'stay', id: 0 };
    const extra = sim.objects.find((o) => !o.used && (o.kind === 'chest' || o.kind === 'shrine' || o.kind === 'checkpoint' || o.kind === 'lore' && !sim.hero.seen['lore:' + o.data] || o.data === 'e:go') && hyp(o.x - p.x, o.z - p.z) < 16 && (this.skip.get(o.id) ?? 0) < 600 && sim.flow.distance(o.x, o.z) < 24); if (extra && t?.what !== 'stay') { this.skip.set(extra.id, (this.skip.get(extra.id) ?? 0) + 1); t = { x: extra.x, z: extra.z, what: 'use', id: extra.id }; }
    if (!t) { this.idle++; return super.next(sim); } this.idle = 0; const d = hyp(t.x - p.x, t.z - p.z); it.aimX = t.x; it.aimZ = t.z;
    if (t.what === 'talk' && d < 2.4) { const o = sim.objects.find((k) => k.id === t!.id); const g = o && w.dialogueFor(o.def); if (g) w.asking = g.id; return it; } if ((t.what === 'use' || t.what === 'exit') && d < 3) { if (this.n % 15 === 0) it.interact = { kind: 'object', id: t.id }; return it; } if (t.what === 'stay' && d < 2.5) return it;
    if (hyp(t.x - this.gx, t.z - this.gz) > 2.5 || !this.path.length || hyp(this.path[0]!.x - p.x, this.path[0]!.z - p.z) > 5) { this.gx = t.x; this.gz = t.z; this.path = sim.map.grid.findPath(p.x, p.z, t.x, t.z, 0.5, 400000) ?? []; }
    while (this.path.length && hyp(this.path[0]!.x - p.x, this.path[0]!.z - p.z) < 0.5) this.path.shift(); const g = this.path[0]; if (g) { it.moveX = g.x - p.x; it.moveZ = g.z - p.z; const l = hyp(it.moveX, it.moveZ) || 1; it.moveX /= l; it.moveZ /= l; }
    if (this.n % 45 === 0) { if (hyp(p.x - this.ox, p.z - this.oz) < 0.5) { if (++this.still > 2) { this.path = []; this.still = 0; const q = sim.map.grid.nearest(p.x + sim.rng.range(-3, 3), p.z + sim.rng.range(-3, 3), 0.5, 4); if (q) this.path = [q]; } } else this.still = 0; this.ox = p.x; this.oz = p.z; } return it;
  }
  private rift(sim: Sim): { x: number; z: number; what: 'use' | 'kill' | 'talk' | 'go' | 'stay' | 'exit'; id: number } | null { const p = sim.player; let b: Actor | undefined, bd = 1e9; for (const a of sim.actors) if (a.kind === 'monster' && !a.dead) { const d = hyp(a.x - p.x, a.z - p.z); if (d < bd) { bd = d; b = a; } } return b ? { x: b.x, z: b.z, what: 'kill', id: b.id } : null; }
}
