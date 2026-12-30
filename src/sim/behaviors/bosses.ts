import type { Element } from '../../data/types';
import { DEG, dirOf, dx, dz, hyp } from '../../core/math';
import { blast, dmg, line } from '../../data/monsterkit';
import { runEffects } from '../effects';
import type { Actor, Ctx } from '../actor';
import type { Sim } from '../sim';
import { guarded, sealLife } from '../autoguard';
import type { Behavior } from './index';

const home = (a: Actor): { x: number; z: number; R: number } => ({ x: a.ai!.mem.homeX ?? a.x, z: a.ai!.mem.homeZ ?? a.z, R: a.ai!.mem.R ?? a.boss?.def.arenaR ?? 15 });
const at = (c: Ctx, x: number, z: number, dir = c.dir): Ctx => ({ ...c, x, z, dir, aimX: x, aimZ: z, depth: 1 });
/** 首领召来的东西：无掉落，随首领一起散 */
function add(sim: Sim, a: Actor, unit: string, x: number, z: number): Actor | null { const g = sim.map.grid.nearest(x, z, 0.6, 5); if (!g) return null; const o = sim.spawnMonster(unit, g.x, g.z, { owner: a.id, level: a.level, pack: a.pack }); o.noLoot = true; o.spawnT = 0.8; o.ai!.mode = 'chase'; o.facing = o.pfacing = dirOf(sim.player.x - g.x, sim.player.z - g.z); sim.bus.emit('fx', { id: 'emerge', x: g.x, z: g.z, y: 0, dir: 0, scale: 1, actor: o.id }); sim.bus.emit('actor:spawn', { actor: o.id, kind: o.kind, def: o.defId, tier: o.tier, x: g.x, z: g.z }); return o; }

export const behaviors: Record<string, Behavior> = {
  /** 全场条带交替：宽 w 的带先单后双，走一步就能站到空处 */
  stripes(sim, c, a) {
    const H = home(c.src), w = Number(a.w), t = Number(a.time), gap = Number(a.gap), waves = Number(a.waves), el = String(a.el) as Element; const dir = dirOf(sim.player.x - c.src.x, sim.player.z - c.src.z) + (a.across ? 90 * DEG : 0), n = Math.ceil((H.R * 2) / w);
    for (let k = 0; k < waves; k++) for (let i = k % 2; i < n; i += 2) { const s = (i - (n - 1) / 2) * w, half = Math.sqrt(Math.max(0, H.R * H.R - s * s)); if (half < 2) continue; const x = H.x + dz(dir) * s - dx(dir) * half, z = H.z - dx(dir) * s - dz(dir) * half; runEffects(sim, [blast(line(half * 2, w * 0.92), t, dmg(Number(a.coef), el, { knock: 0 }), { anchor: 'origin', delay: k * gap, shake: i < 2 ? 0.35 : 0, also: [{ kind: 'fx', id: String(a.fx ?? 'song_row'), anchor: 'origin', params: { len: half * 2 } }] })], at(c, x, z, dir)); }
  },
  /** 跃到场心 */
  to_center(sim, c, a) { const H = home(c.src); runEffects(sim, [{ kind: 'leap', time: Number(a.time), height: 5, iframe: true }], { ...c, aimX: H.x, aimZ: H.z }); },
  /** 蝉蜕：原地留下一具壳独立作战，真身退到远处 */
  shed_husk(sim, c, a) {
    const s = c.src, H = home(s), P = sim.player; const x = s.x, z = s.z; const h = add(sim, s, String(a.unit), x, z); if (h) { sim.addStatus(h, h, 'husk'); sim.addStatus(s, s, 'husk_bond'); if (!s.ai!.mem.bond) { s.ai!.mem.bond = 1; sim.bus.emit('notice', { text: '旧壳替他挡着，先打碎壳', tone: 'info' }); } } sim.bus.emit('fx', { id: 'shed_husk', x, z, y: 0, dir: s.facing, scale: 1, actor: s.id });
    let best = { x, z, d: -1 }; for (let i = 0; i < 12; i++) { const u = (i / 12) * 6.283, q = { x: H.x + dx(u) * H.R * 0.6, z: H.z + dz(u) * H.R * 0.6 }; if (sim.map.grid.dist(q.x, q.z) < s.radius) continue; const d = Math.min(hyp(q.x - P.x, q.z - P.z), hyp(q.x - x, q.z - z)); if (d > best.d) best = { ...q, d }; } s.teleport(best.x, best.z); s.facing = s.pfacing = dirOf(P.x - s.x, P.z - s.z);
  },
  /** 蓄势那一下挨实了：气脉封住一阵。每场头一回只封一半工夫，当是教一次 */
  seal_life(sim, c, a) { const p = sim.player, m = c.src.ai!.mem, T = Number(a.time); if (p.dead || p.hurtT > 0 || p.lastSkill !== c.skill || guarded(sim)) return; sealLife(sim, m.sealed ? T : T / 2, String(m.sealed ? a.tip2 : a.tip)); m.sealed = 1; },
  /** 收魂没被打散、也没护住自己：收走的魂补他的身，最多补回这一阶段开头 */
  reap_feed(sim, c, a) { const s = c.src, p = sim.player; if (s.dead || !s.boss || p.dead || guarded(sim)) return; const top = s.boss.def.phases[s.boss.phase]!.at * s.maxLife, n = Math.min(top - s.life, s.maxLife * Number(a.pct)); if (n <= 0) return; s.life += n; sim.bus.emit('fx', { id: 'husk_backlash', x: s.x, z: s.z, y: 0, dir: 0, scale: 1, actor: s.id, params: { tx: p.x, tz: p.z } }); sim.bus.emit('notice', { text: `${String(a.text ?? '他收走一缕魂，补回了气血')}${p.status('life_seal') ? '' : '——下回蓄势用 {core} 打散'}`, tone: 'bad' }); },
  husk_bond_check(sim, c) { const s = c.src; if (!sim.actors.some((o) => !o.dead && o.owner === s.id && o.status('husk'))) sim.removeStatus(s, 'husk_bond'); },
  /** 壳碎：真身受创，破绽大开 */
  husk_broken(sim, c, a) { const o = sim.byId.get(c.src.owner); if (!o || o.dead) return; sim.removeStatus(o, 'husk_bond'); if (o.boss?.trans! > 0) return; sim.cancelAction(o, true); sim.addStatus(o, o, 'exposed', Number(a.time)); o.ai!.mem.gap = sim.time + Number(a.time); o.ai!.mem.chain = 0; sim.bus.emit('fx', { id: 'husk_backlash', x: o.x, z: o.z, y: 0, dir: 0, scale: 1, actor: o.id, params: { tx: c.src.x, tz: c.src.z } }); sim.bus.emit('shake', { strength: 0.5, duration: 0.4, x: o.x, z: o.z }); },
  /** 登天三震之后，残翼撑不住，坠地 */
  wings_fail(sim, c, a) { const s = c.src; sim.cancelAction(s, true); sim.addStatus(s, s, 'exposed', Number(a.time)); s.ai!.mem.gap = sim.time + Number(a.time); s.ai!.mem.heat = 0; s.ai!.mem.chain = 0; s.dash = null; sim.bus.emit('fx', { id: 'ground_slam', x: s.x, z: s.z, y: 0, dir: 0, scale: 2, actor: s.id }); },
};
