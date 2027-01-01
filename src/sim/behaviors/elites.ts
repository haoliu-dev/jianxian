import { hyp } from '../../core/math';
import { runEffects } from '../effects';
import { strike } from '../combat';
import type { Actor } from '../actor';
import type { Sim } from '../sim';
import type { Behavior } from './index';
import { circle, dmg } from '../../data/monsterkit';

const far = (sim: Sim, a: Actor): number => (sim.player.dead ? 1e9 : hyp(sim.player.x - a.x, sim.player.z - a.z));
/** 点到线段距离 */
const seg = (px: number, pz: number, ax: number, az: number, bx: number, bz: number): number => { const vx = bx - ax, vz = bz - az, L = vx * vx + vz * vz || 1; const k = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L)); return hyp(px - ax - vx * k, pz - az - vz * k); };
/** 同包同词缀的蓝怪轮流放，不一齐放：地上只有一个圈要躲 */
const myTurn = (sim: Sim, s: Actor, fx: string): boolean => { const l = sim.actors.filter((o) => !o.dead && !o.noLoot && o.pack === s.pack && o.affixes.includes(fx)); return l.length < 2 || l[Math.floor(sim.time / 6) % l.length] === s; };
export const behaviors: Record<string, Behavior> = {
  /** 冰封：在玩家脚下预警后冰爆 */
  elite_frost(sim, c) { const p = sim.player; if (far(sim, c.src) > 15 || !myTurn(sim, c.src, 'frost')) return; runEffects(sim, [{ kind: 'telegraph', anchor: 'target', shape: circle(2.6), time: 1.2, do: [{ kind: 'fx', id: 'frost_burst', anchor: 'origin', scale: 2.6 }, { kind: 'strike', anchor: 'origin', shape: circle(2.6), damage: dmg(1.2, 'cold', { st: [{ id: 'freeze', duration: 1 }, { id: 'chill' }] }) }] }], { ...c, target: p }); },
  elite_thunder(sim, c) { if (far(sim, c.src) > 12 || !myTurn(sim, c.src, 'thunder_ring')) return; const ring = { kind: 'ring' as const, r: 4, width: 1.8 }; runEffects(sim, [{ kind: 'telegraph', anchor: 'self', shape: ring, time: 1.1, do: [{ kind: 'fx', id: 'thunder_ring', scale: 4, anchor: 'origin' }, { kind: 'strike', anchor: 'origin', shape: ring, damage: dmg(1.5, 'lightning', { st: [{ id: 'shock' }] }) }] }], c); },
  elite_mirror(sim, c) { const s = c.src, m = s.ai!.mem, k = s.life / s.maxLife; const n = k < 0.35 ? 2 : k < 0.68 ? 1 : 0; if ((m.mirror ?? 0) >= n) return; m.mirror = n; runEffects(sim, [{ kind: 'fx', id: 'mirror_split', scale: 1 }], c); for (let i = 0; i < 2; i++) { const g = sim.map.grid.nearest(s.x + sim.rng.range(-2.5, 2.5), s.z + sim.rng.range(-2.5, 2.5), s.radius, 5); if (!g) continue; const o = sim.spawnMonster(s.defId, g.x, g.z, { pack: s.pack, owner: s.id, level: s.level }); o.noLoot = true; o.name = s.name; o.scale = s.scale; o.deathStyle = 'shatter'; o.form = 'mirror:' + s.defId; o.stats.setBase('weaponDamage', s.stats.get('weaponDamage') * 0.3); o.stats.setBase('maxLife', s.maxLife * 0.06); o.life = o.maxLife; o.hidden = false; o.spawnT = 0.5; o.ai!.mode = 'chase'; o.expire = sim.time + 8; } },
  /** 吸魂：索 4 秒一放、3.5 秒一歇；8 米外断 */
  elite_leech(sim, c) { const s = c.src, m = s.ai!.mem, p = sim.player; m.lt = (m.lt ?? 0) + 0.25; const d = far(sim, s); if (m.lt < 0) return; /* 身上同时只牵一根魂索：几只吸魂精英轮着来，看得清是谁在抽 */ if (m.lt <= 0.25 && sim.actors.some((q) => q !== s && !q.dead && (q.ai?.mem.lt ?? 0) > 0 && far(sim, q) < 9)) { m.lt = 0; return; } if (d > 7.5 || s.stunned) { if (m.lt > 0.5) m.lt = -2; else m.lt = 0; return; } s.links = s.links.filter((l) => l.kind !== 'leech'); s.links.push({ to: p, kind: 'leech', until: sim.time + 0.32 }); if (m.lt > 4) { m.lt = -3.5; return; } if (m.lt > 0.8 && Math.round(m.lt * 4) % 2 === 0) { if (strike(sim, { ...c, gained: { n: 0 } }, p, { ...dmg(0.16, 'physical', { knock: 0, stagger: 0 }) }) > 0) sim.heal(s, s.maxLife * 0.008, 'skill', true); } },
  /** 火链：同包精英与随从两两相连（最多三条） */
  elite_chain(sim, c) { const s = c.src, p = sim.player; s.links = s.links.filter((l) => l.kind !== 'fire'); let n = 0; for (const o of sim.actors) { if (n >= 3 || o === s || o.dead || o.hidden || o.pack !== s.pack || !(o.elite || o.tier === 'minion_of_gold') || (o.affixes.includes('fire_chain') && o.id < s.id)) continue; if (hyp(o.x - s.x, o.z - s.z) > 10) continue; n++; s.links.push({ to: o, kind: 'fire', until: sim.time + 0.3 }); if (!p.dead && sim.time > (s.ai!.mem.fc ?? 0) && seg(p.x, p.z, s.x, s.z, o.x, o.z) < 0.55 && hyp(p.x - s.x, p.z - s.z) > 1.1 && hyp(p.x - o.x, p.z - o.z) > 1.1) { s.ai!.mem.fc = sim.time + 0.35; strike(sim, { ...c, gained: { n: 0 } }, p, dmg(0.3, 'fire', { knock: 0, stagger: 0, st: [{ id: 'burn', duration: 1 }] })); } } },
  elite_sentry(sim, c) { if (far(sim, c.src) > 14 || !myTurn(sim, c.src, 'sentry')) return; const s = c.src, sp = sim.rng.chance(0.5) ? 48 : -48; for (const k of [0, Math.PI]) runEffects(sim, [{ kind: 'zone', visual: 'sentry_beam', anchor: 'self', shape: { kind: 'line', len: 6.5, width: 0.7 }, duration: 7, interval: 0.25, arm: 1, spin: sp, damage: dmg(0.45, 'fire', { knock: 0, stagger: 0 }) }], { ...c, dir: s.facing + k }); },
};
