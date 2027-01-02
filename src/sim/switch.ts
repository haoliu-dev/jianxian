/**
 * 随时换人：同一份进度，换成同等级的另一派。六件装备与强化三派共用，换的只是招式与各自戴着的特效。
 * UI 用：sim.switchBar(cls) 为 null 才能换，否则是可直接显示的缘由；switchView(sim) 给三派各一行；sim.switchClass(cls) 真换。
 */
import { CLASS_IDS, type ClassId } from '../data/types';
import { CHARM } from '../data/charms';
import { DB } from '../data/registry';
import { Actor } from './actor';
import type { Result } from './crafting';
import { cdOf, cooldownOf, fitSlots, refreshHero, SLOT, type Hero } from './hero';
import { standIn } from './itemeval';
import type { Sim } from './sim';
import { carryStatus } from './statuses';

export const CLASS_ZH: Record<ClassId, string> = { sword: '剑修', talisman: '符修', monk: '体修' };
/** 开没开换人。眼下新开局就开着；等剧情里补上点破「三世身」那段，再改由剧情来立这面旗 */
export const OPEN = 'flag:three_lives';
export const switchOpen = (h: Hero): boolean => !!h.seen[OPEN];
const stands = new WeakMap<Hero, { ver: number; of: Map<ClassId, Sim> }>();
/** 换过去之后的样子（替身）。身上没变就不重算。 */
export function stand(sim: Sim, to: ClassId): Sim { const h = sim.hero; if (to === h.cls) return sim; let b = stands.get(h); if (!b || b.ver !== h.gearVer) stands.set(h, (b = { ver: h.gearVer, of: new Map() })); let v = b.of.get(to); if (!v) b.of.set(to, (v = standIn(sim, { cls: to }))); return v; }

// ───── 换人 ─────
/** 现在不能换的缘由；能换为 null。 */
export function switchBar(sim: Sim, to?: ClassId): string | null {
  const P = sim.player, r = sim.world.rf.run; if (!switchOpen(sim.hero)) return '还没到能换人的时候'; if (to === sim.hero.cls) return '正是此人';
  if (P.dead) return '先站起来再说'; if (sim.trial) return '渡劫途中换不得人'; if (sim.cine || sim.world.quiet) return '这会儿换不得人';
  if (sim.map.def.kind === 'rift' && r?.phase === 'guard' && sim.byId.get(r.guardian)?.dead === false) return '守关战里换不得人'; if (sim.actors.some((a) => a.boss?.started && !a.dead && !a.good)) return '头目当前，换不得人';
  if (sim.combatT > 0) return '还在交手，脱身三秒后再换'; return P.dash || P.y > 0.05 || P.stunned ? '站稳了再换' : null;
}
const freshOf = (h: Hero, cls: ClassId): number => h.fresh.filter((id) => CHARM.get(id)?.cls === cls).length;
export interface SwitchRow { cls: ClassId; name: string; on: boolean; bar: string | null; /** 离开这段时间替他攒下几张还没看过的新特效 */ better: number }
export const switchView = (sim: Sim): SwitchRow[] => CLASS_IDS.map((cls) => ({ cls, name: CLASS_ZH[cls], on: cls === sim.hero.cls, bar: switchBar(sim, cls), better: freshOf(sim.hero, cls) }));

/** 跟着人走的状态：祭坛之类写在世界里的；门派自己的一律收掉 */
const WORLD = new Set(['landing_ward', 'lamp_fire', 'cloud_step', 'lotus_step', 'toad_slime', 'wine_courage', 'wx_brand', 'life_seal']);
/** 旧门派留在场上的一切：出到一半的招、随从、场、投射物、预警 */
function sweep(sim: Sim, old: Actor): void {
  sim.cancelAction(old, true); old.action = null; old.dash = null; const his = (a: Actor): boolean => a === old || a.owner === old.id;
  for (const z of sim.zones) if (his(z.ctx.src)) sim.bus.emit('zone:end', { id: z.id, visual: z.def.visual, x: z.x, z: z.z }); sim.zones = sim.zones.filter((z) => !his(z.ctx.src)); sim.projectiles = sim.projectiles.filter((p) => !his(p.ctx.src)); sim.telegraphs = sim.telegraphs.filter((g) => !his(g.src));
  for (const m of sim.minionsOf(old)) { m.onExpire = null; sim.bus.emit('fx', { id: 'summon_end', x: m.x, z: m.z, y: 0, dir: 0, scale: m.scale, actor: m.id }); sim.despawn(m); }
}
export function switchClass(sim: Sim, to: ClassId): Result<{ better: number }> {
  const bar = switchBar(sim, to); if (bar) return { ok: false, reason: bar }; const h = sim.hero, old = sim.player, from = h.cls, ratio = old.life / old.maxLife;
  /* 冷却按键位带过去：换人刷不出一个现成的战技或闪避 */ const busy = h.slots.map((l) => { if (!l) return null; const c = cdOf(sim, l.skill); return { miss: c.max - c.charges, t: c.t }; });
  sweep(sim, old);
  h.cls = to; fitSlots(h); sim.count('switches');
  const p = new Actor(old.id, 'player', to, null, h.name, true); p.surface = old.surface; p.mass = old.mass; p.radius = old.radius; p.x = old.x; p.z = old.z; p.px = old.px; p.pz = old.pz; p.facing = old.facing; p.pfacing = old.pfacing; p.hurtT = old.hurtT; old.dead = true; sim.player = p; sim.actors[sim.actors.indexOf(old)] = p; sim.byId.set(p.id, p);
  refreshHero(sim); for (const s of old.statuses) if (!s.good || WORLD.has(s.def.id) || [...DB.shrines.values()].some((x) => x.status === s.def.id)) carryStatus(p, s); p.life = Math.max(1, Math.min(p.maxLife, ratio * p.maxLife));
  h.slots.forEach((l, i) => { const o = busy[i]; if (!l || !o?.miss || i === SLOT.ultimate) return; const c = cdOf(sim, l.skill), n = Math.min(c.max, o.miss); if (c.max - c.charges < n) c.charges = c.max - n; c.t = Math.max(c.t, Math.min(o.t, cooldownOf(sim, l.skill)), 0.001); });
  sim.control.reset(); sim.ward.reset(); sim.innate.reset(); sim.might.reset(); sim.refreshLists(); const better = freshOf(h, to);
  sim.bus.emit('player:class', { from, to, better, x: p.x, z: p.z }); if (better) sim.bus.emit('notice', { text: `${CLASS_ZH[to]}多了 ${better} 张新特效`, tone: 'good' }); return { ok: true, better };
}
