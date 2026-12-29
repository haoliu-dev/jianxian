import { hyp } from '../core/math';
import { cdOf, costOf, skillDef } from './hero';
import { emptyIntent, type Intent } from './player';
import type { Sim } from './sim';

/** 自动打怪机器人：供烟测、平衡与截图脚本使用。沿主路推进，遇敌战斗、躲预警、捡装备。 */
export class Bot {
  private way = 0; private t = 0; private stuck = 0; private lx = 0; private lz = 0; autoEquip = true; useSkills = true; dodge = true;
  next(sim: Sim): Intent {
    const it = emptyIntent(), p = sim.player, h = sim.hero; this.t++; if (p.dead) return it; const foe = sim.nearestEnemy(p, p.x, p.z, 11);
    if (this.autoEquip && this.t % 60 === 0) h.bag.forEach((b, i) => { if (b) { sim.equipFromBag(i); const x = h.bag[i]; if (x && x.uid !== b.uid && scoreOf(x) > scoreOf(b)) sim.equipFromBag(i); h.bag[i] = null; } });
    if (this.dodge && h.dodge.charges > 0) for (const g of sim.telegraphs) if (!g.src.good && g.time - g.t < 0.25 && hyp(g.x - p.x, g.z - p.z) < 3.2) { it.dodge = true; it.aimX = p.x + (p.x - g.x) * 5; it.aimZ = p.z + (p.z - g.z) * 5 + 0.5; return it; }
    if (p.life / p.maxLife < 0.4 && h.potions > 0) it.potion = true;
    const drop = !foe && sim.drops.find((d) => d.kind === 'item' && d.landed && hyp(d.x - p.x, d.z - p.z) < 12); if (drop && sim.hero.bag.includes(null)) { it.aimX = drop.x; it.aimZ = drop.z; if (this.t % 20 === 0) it.interact = { kind: 'drop', id: drop.id }; return it; }
    if (foe) { it.aimX = foe.x; it.aimZ = foe.z; it.hover = foe.id; it.smart = true; if (!sim.control.lock || sim.byId.get(sim.control.lock)?.dead !== false) it.smartPressed = true; if (this.useSkills && this.t % 8 === 0) for (let s = 5; s >= 1; s--) { const l = h.slots[s]; if (!l) continue; const d = skillDef(sim, l.skill); if (cdOf(sim, l.skill).charges > 0 && p.resource >= costOf(sim, l.skill) && hyp(foe.x - p.x, foe.z - p.z) < d.range && (s === 1 || sim.countEnemies(p, foe.x, foe.z, 4) >= 3 || foe.elite)) { it.pressed[s] = it.held[s] = true; break; } } return it; }
    const sp = sim.map.spine; for (let i = this.way; i < Math.min(sp.length, this.way + 40); i++) if (hyp(sp[i]!.x - p.x, sp[i]!.z - p.z) < 6) this.way = i; while (this.way < sp.length - 1 && hyp(sp[this.way]!.x - p.x, sp[this.way]!.z - p.z) < 3.5) this.way++; const g = sp[this.way]!; it.smart = true; it.aimX = g.x; it.aimZ = g.z; it.smartPressed = this.t % 30 === 0;
    if (this.t % 60 === 0) { if (hyp(p.x - this.lx, p.z - this.lz) < 0.6) { if (++this.stuck > 3) { this.way = Math.min(sp.length - 1, this.way + 3); this.stuck = 0; } } else this.stuck = 0; this.lx = p.x; this.lz = p.z; }
    return it;
  }
  get progress(): number { return this.way; }
}
import { itemScore as scoreOf } from './items';
