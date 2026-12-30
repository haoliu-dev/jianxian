import { dirOf, dx, dz, hyp } from '../../core/math';
import { EL, arc, blast, circle, dmg, fx, line, march, tele } from '../../data/monsterkit';
import { damage, push, type DmgInfo } from '../combat';
import { inShape, runEffects } from '../effects';
import { spawnDrop } from '../loot';
import { bark } from './monsters';
import type { Actor } from '../actor';
import type { Sim } from '../sim';
import { guarded, sealLife } from '../autoguard';
import type { Behavior } from './index';

const emit = (sim: Sim, id: string, x: number, z: number, dir: number, scale: number, actor = 0, params: Record<string, number | string> = {}): void => sim.bus.emit('fx', { id, x, z, y: 0, dir, scale, actor, params });
const info = (o: Actor, skill: string, dir: number, p: Partial<DmgInfo> = {}): DmgInfo => ({ skill, crit: false, element: 'physical', weight: 'heavy', dir, x: o.x, z: o.z, dot: false, blocked: false, combo: 2, byPlayer: true, depth: 2, ...p });
/** 主角借妖怪之力伤妖怪：按最大气血比例，记在主角名下 */
const share = (sim: Sim, o: Actor, pct: number, elite: number, skill: string, dir: number, force = 1.6): void => { if (!o.dead && !o.hidden) damage(sim, sim.player, o, o.maxLife * (o.elite ? elite : pct), info(o, skill, dir, { crit: !o.elite }), force); };
const coins = (sim: Sim, a: Actor, n: number, x = a.x, z = a.z): void => { if (!a.noLoot) for (let i = 0; i < n; i++) spawnDrop(sim, { kind: 'gold', name: '灵石', amount: Math.round(3 + a.level * 1.2) }, x, z, i); };
const boss = (a: Actor): boolean => !!a.boss || a.defId.startsWith('nine_');

// ───────── 九婴 ─────────
/** 齐噬够得着的半径 = 颈长 4.7 + 前扑 6.5 + 头长 */
const BITE_R = 13;
type Slot = { u: number; el: 'water' | 'fire' | 'poison'; wake: number; st: 'sleep' | 'head' | 'stump' | 'sealed'; a: Actor | null; t: number; /** 已长回过一次：再斩就断根，免得够不着断颈的人原地打转 */ old: boolean };
interface Nest { slots: Slot[]; told: number; open: boolean; /** 正在缝的断颈 */ sew?: Slot[] | undefined; /** 缝过几回、其中几回没应对 */ sewn?: number; missed?: number; /** 线断之后母身敞开到几时 */ openT?: number }
const nests = new WeakMap<Actor, Nest>();
/** 八方九首：水火毒相间；wake = 第几阶段醒 */
const NINE: [Slot['el'], number][] = [['water', 0], ['poison', 2], ['fire', 1], ['fire', 0], ['poison', 1], ['water', 2], ['poison', 0], ['water', 3], ['fire', 3]];
/** 头全在时替母身挡下的份额；斩一颗薄一层 */
const GUARD = 0.6;
const NECK = 4.7, REGROW = 7.5, SEW_OPEN = 4.5;
const nestOf = (a: Actor): Nest => { let n = nests.get(a); if (!n || !a.ai!.mem.arena) { a.ai!.mem.arena = 1; nests.set(a, (n = { slots: NINE.map(([el, wake], i) => ({ u: (i * 40 * Math.PI) / 180, el, wake, st: 'sleep', a: null, t: 0, old: false })), told: 0, open: false })); } return n; };
function tell(sim: Sim, n: Nest, bit: number, text: string, tone: 'info' | 'good' | 'bad'): void { if (n.told & bit) return; n.told |= bit; sim.bus.emit('notice', { text, tone }); }
function grow(sim: Sim, a: Actor, s: Slot, unit: string, life: number): Actor { const o = sim.spawnMonster(unit, a.x + dx(s.u) * NECK, a.z + dz(s.u) * NECK, { owner: a.id, level: a.level, pack: a.pack }); o.noLoot = true; if (a.boss?.def.quiet) o.stats.setBase('weaponDamage', o.stats.get('weaponDamage') * 0.4); /* 渊内层数已把伤害抬上去，九张嘴齐吐别叠得躲不开 */ o.life = o.maxLife * life; o.facing = o.pfacing = s.u; o.ai!.mode = 'chase'; o.spawnT = unit === 'nine_stump' ? 0 : 0.9; s.a = o; s.t = 0; sim.bus.emit('actor:spawn', { actor: o.id, kind: o.kind, def: o.defId, tier: o.tier, x: o.x, z: o.z }); return o; }
const hurtCore = (sim: Sim, a: Actor, pct: number, dir: number): void => { if (!a.dead && a.boss!.trans <= 0) damage(sim, sim.player, a, a.maxLife * pct, info(a, 'nine_sever', dir, { crit: true }), 0); };
function seal(sim: Sim, a: Actor, s: Slot, how: 'fire' | 'crush' | 'old'): void {
  const o = s.a!; if (s.st !== 'stump') return; s.st = 'sealed'; s.a = null; emit(sim, 'neck_sear', o.x, o.z, s.u, 1, a.id, { how }); if (!o.dead) sim.despawn(o); sim.bus.emit('shake', { strength: 0.35, duration: 0.3, x: o.x, z: o.z }); sim.slowmo(0.35, 0.16);
  tell(sim, nestOf(a), 2, how === 'fire' ? '断颈已灼焦，这颗头再也长不回来' : how === 'old' ? '同一颗头斩两回便断了根，再也长不回来' : '断颈已捣烂，这颗头再也长不回来', 'good'); hurtCore(sim, a, 0.012, s.u);
}

export const behaviors: Record<string, Behavior> = {
  /** 竹倒如山：朝受力方向直挺挺砸下去；砸到的竹妖跟着倒，一路传下去。不伤主角。 */
  bamboo_fall(sim, c, a) {
    const s = c.src, dir = s.deathDir, len = Number(a.len) * s.scale, w = Number(a.width), T = 0.36, x = s.x, z = s.z; emit(sim, 'bamboo_topple', x, z, dir, s.scale, s.id, { len, time: T });
    sim.after(T, () => { let n = 0; for (const o of sim.alliesIn(s, x + dx(dir) * len / 2, z + dz(dir) * len / 2, len / 2 + 1.5)) { if (o === s || o.dead || o.hidden || boss(o) || !inShape(line(len, w), x, z, dir, o.x, o.z, o.radius)) continue; n++; const u = dir + sim.rng.range(-0.35, 0.35); if (o.defId === 'bamboo_fiend' && !o.elite) damage(sim, sim.player, o, o.maxLife * 2, info(o, 'bamboo_fall', u), 0.6); else share(sim, o, Number(a.pct), 0.1, 'bamboo_fall', u); } if (n) sim.bus.emit('shake', { strength: Math.min(0.5, 0.16 + n * 0.06), duration: 0.2, x, z }); });
  },
  /** 满弓一箭：箭是场上的实体，任何招式打中它就往回飞。n 支时扇形散开 */
  snake_shoot(sim, c, a) {
    const s = c.src, len = Number(a.len), v = Number(a.speed), n = Number(a.n ?? 1), spread = Number(a.spread ?? 0) * Math.PI / 180;
    for (let i = 0; i < n; i++) { const dir = c.dir + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0); const o = sim.spawnMonster('snake_arrow', s.x + dx(dir) * 0.9, s.z + dz(dir) * 0.9, { owner: s.id, level: s.level, pack: s.pack }); o.noLoot = true; o.facing = o.pfacing = dir; o.ai!.mode = 'chase'; o.y = 0; o.stats.setBase('weaponDamage', s.stats.get('weaponDamage') * Number(a.coef ?? 1.15)); runEffects(sim, [{ kind: 'dash', distance: len, time: len / v, width: 0.7, stopOnHit: true, damage: dmg(1, 'physical', { knock: 0.8 }), onEnd: [{ kind: 'call', fn: 'suicide' }] }], { ...c, src: o, skill: 'snake_arrow', x: o.x, z: o.z, dir, hitset: undefined, gained: { n: 0 }, target: undefined }); }
    emit(sim, 'bow_loose', s.x, s.z, c.dir, 1, s.id);
  },
  /** 以箭还箭 */
  arrow_return(sim, c, a) {
    const o = c.src; if (o.lastSkill === 'suicide' || !c.target?.good) return; const w = sim.byId.get(o.owner), t = w && !w.dead && !w.hidden ? w : sim.nearestEnemy(sim.player, o.x, o.z, 14); emit(sim, 'arrow_clang', o.x, o.z, o.facing, 1); if (!t) return;
    const T = Math.min(0.42, hyp(t.x - o.x, t.z - o.z) / 30 + 0.06), u = dirOf(t.x - o.x, t.z - o.z); emit(sim, 'arrow_back', o.x, o.z, u, 1, t.id, { time: T }); sim.slowmo(0.35, 0.1);
    sim.after(T, () => { if (t.dead) return; share(sim, t, Number(a.pct), Number(a.elite), 'arrow_back', u, 2.4); if (!t.dead) { sim.cancelAction(t, true); if (!t.boss) sim.addStatus(t, t, 'dizzy', t.tier === 'miniboss' ? 0.9 : 1.8); } bark(sim, t, 'arrow_back', 7); });
  },
  /** 吞下肚：同一时刻肚里只装得下一个主角 */
  toad_swallow(sim, c, a) { const s = c.src, p = c.target; if (!p || p.kind !== 'player' || p.dead || p.flags.swallowed || p.status('toad_slime')) return; const m = s.ai!.mem; m.belly = s.life; m.bellyT = sim.time + Number(a.time); m.gulp = sim.time + 0.7; sim.addStatus(s, s, 'belly_full'); sim.addStatus(p, p, 'swallowed'); sim.addStatus(p, p, 'toad_slime'); emit(sim, 'toad_gulp', s.x, s.z, s.facing, 1, s.id); bark(sim, s, 'toad_gulp', 4); },
  toad_hold(sim, c, a) {
    const s = c.src, p = sim.player, m = s.ai!.mem; if (p.dead) { sim.removeStatus(s, 'belly_full'); return; } const cut = s.maxLife * Number(s.elite ? a.elite : a.pct), hurt = m.belly! - s.life;
    if (hurt >= cut || sim.time > m.bellyT!) {
      const won = hurt >= cut, u = s.facing; sim.removeStatus(s, 'belly_full'); sim.removeStatus(p, 'swallowed'); sim.cancelAction(s, true); const g = sim.map.grid.nearest(s.x + dx(u) * (s.radius + 0.9), s.z + dz(u) * (s.radius + 0.9), p.radius, 4); if (g) p.teleport(g.x, g.z); p.dash = null; p.invuln = Math.max(p.invuln, 0.5); emit(sim, 'toad_spit', s.x, s.z, u, won ? 1.3 : 0.7, s.id); sim.bus.emit('shake', { strength: won ? 0.5 : 0.2, duration: 0.3, x: s.x, z: s.z });
      if (won) { sim.slowmo(0.3, 0.25); sim.addStatus(s, s, 'retching'); coins(sim, s, 5, s.x + dx(u) * 2, s.z + dz(u) * 2); bark(sim, s, 'toad_burst', 4); } else push(p, dx(u), dz(u), 3); return;
    }
    sim.addStatus(p, p, 'swallowed'); if (p.dash) p.dash = null; p.x = s.x; p.z = s.z; p.kx = p.kz = 0; p.y = 0;
    if (sim.time > m.gulp!) { m.gulp = sim.time + 0.8; damage(sim, s, p, p.maxLife * 0.05, info(p, 'toad_digest', 0, { element: 'poison', weight: 'light', dot: true, byPlayer: false }), 0); }
  },
  toad_spit(sim, c) { const s = c.src, p = sim.player; if (p.flags.swallowed && s.status('belly_full')) { sim.removeStatus(p, 'swallowed'); p.invuln = Math.max(p.invuln, 0.4); } emit(sim, 'toad_spit', s.x, s.z, s.facing, 1, s.id); coins(sim, s, 4); },
  /** 翻了个的蟹将军：挨一下滑一段，撞谁谁倒 */
  crab_slide(sim, c, a) {
    const s = c.src, t = c.target ?? sim.player; if (s.dead || s.hurtT > 0) return; const u = dirOf(s.x - t.x, s.z - t.z), hit = new Set<number>(); push(s, dx(u), dz(u), Number(a.dist)); emit(sim, 'crab_spin', s.x, s.z, u, 1, s.id); bark(sim, s, 'crab_flip', 6);
    for (let i = 1; i < 9; i++) sim.after(i * 0.05, () => { if (s.dead) return; for (const o of sim.alliesIn(s, s.x, s.z, s.radius + 1.1)) { if (o === s || o.dead || o.hidden || boss(o) || hit.has(o.id)) continue; hit.add(o.id); const v = dirOf(o.x - s.x, o.z - s.z); push(o, dx(v), dz(v), 2.6 / Math.max(1, o.mass * 0.5)); share(sim, o, Number(a.pct), 0.06, 'crab_bowl', v, 2.2); if (!o.dead && !o.elite) o.staggerT = Math.max(o.staggerT, 0.6); emit(sim, 'crab_knock', o.x, o.z, v, 1); sim.bus.emit('shake', { strength: 0.22, duration: 0.15, x: o.x, z: o.z }); } });
  },
  /** 灯蛾死后余烬：主角的火，也是别的蛾子眼里的灯 */
  moth_kindle(sim, c, a) { if (!c.target?.good || !sim.rng.chance(Number(a.chance))) return; const p = sim.player; runEffects(sim, [{ kind: 'zone', visual: 'moth_flame', anchor: 'origin', shape: circle(Number(a.r)), duration: Number(a.time), interval: 0.35, tag: 'flame', maxActive: 7, damage: dmg(0.3, 'fire', { stagger: 0, knock: 0 }) }], { ...c, src: p, target: undefined, skill: 'moth_flame', depth: 2 }); },
  koi_surface(sim, c) { const s = c.src; s.hidden = false; sim.removeStatus(s, 'koi_diving'); s.ai!.mem.land = sim.time + 4.2; emit(sim, 'koi_splash', s.x, s.z, 0, 1.1, s.id); },
  /** 半空挨刀：掉在岸上扑腾，落点的水花也没了 */
  koi_beach(sim, c, a) { const s = c.src; if (s.dead || s.status('flopping')) return; sim.removeStatus(s, 'koi_airborne'); if (s.dash) s.dash = null; sim.cancelAction(s, true); for (const g of sim.telegraphs) if (g.src === s) g.dead = true; s.vy = 2; sim.addStatus(s, s, 'flopping', Number(a.time)); s.ai!.mem.land = sim.time + Number(a.time) + 2; emit(sim, 'koi_scales', s.x, s.z, 0, 1, s.id); coins(sim, s, 2); bark(sim, s, 'koi_beach', 7); sim.slowmo(0.4, 0.1); },

  // ───────── 小头目 ─────────
  /** 三道竹根成扇形往外拱 */
  root_fan(sim, c, a) { for (const k of [-1, 0, 1]) runEffects(sim, march(1.15, 6, 1.9, 0.15, 0.85, dmg(1.3, 'physical', { knock: 0.5 }), { from: 2.2, also: [fx('bamboo_spike', 1.15, undefined, { anchor: 'origin' })] }), { ...c, dir: c.dir + (k * Number(a.angle) * Math.PI) / 180 }); },
  /** 竹王：每掉四分之一气血被砍掉一节——矮一截、快一截，砍下的那节往外倒 */
  bamboo_king(sim, c) {
    const s = c.src, m = s.ai!.mem; m.s0 ??= s.scale; m.h0 ??= s.height; m.r0 ??= s.radius; const want = Math.min(3, Math.floor((1 - s.life / s.maxLife) * 4 + 1e-6)); if (want === (m.seg ?? 0) || (want === 2 && s.mini?.phase === 0 && !s.mini.signed)) return; const cut = want > (m.seg ?? 0); m.seg = want; const k = [1, 0.8, 0.6, 0.38][want]!; const len = 9 * s.scale / m.s0; s.scale = m.s0 * k; s.height = m.h0 * k; s.radius = m.r0 * Math.max(0.6, k); s.stats.setBase('moveSpeed', s.def!.speed * [1, 1.25, 1.55, 2][want]!); if (!cut) return;
    const u = dirOf(s.x - sim.player.x, s.z - sim.player.z), x = s.x, z = s.z; sim.cancelAction(s, true); sim.addStatus(s, s, 'dizzy', 1.7); bark(sim, s, 'bamboo_cut', 1); sim.slowmo(0.3, 0.25); emit(sim, 'bamboo_topple', x, z, u, m.s0 * 1.1, 0, { len, time: 0.5 }); sim.after(0.5, () => { sim.bus.emit('shake', { strength: 0.6, duration: 0.4, x, z }); for (const o of sim.alliesIn(s, x, z, len + 1)) if (o !== s && !o.dead && inShape(line(len, 2.4), x, z, u, o.x, o.z, o.radius)) damage(sim, sim.player, o, o.maxLife * 2, info(o, 'bamboo_fall', u), 1.5); });
  },
  /** 罚酒三杯：走上去就喝（酒壮胆，伤害提高）；过时没喝，泼成一地毒。三杯全喝了，她自己先懵 */
  liu_cups(sim, c, a) {
    const s = c.src, T = Number(a.time), P = sim.player, u0 = sim.rng.range(0, 6.28); let drunk = 0; bark(sim, s, 'liu_cups', 2);
    for (let i = 0; i < 3; i++) { const u = u0 + i * 2.094, g = sim.map.grid.nearest(P.x + dx(u) * Number(a.r), P.z + dz(u) * Number(a.r), 0.8, 4); if (!g) continue; const z = sim.spawnZone({ kind: 'zone', visual: 'wine_cup', shape: circle(0.95), duration: T, interval: 0, tag: 'cup' }, { ...c, x: g.x, z: g.z }); const look = (): void => { if (z.life <= 0 || s.dead) return; if (!P.dead && hyp(P.x - g.x, P.z - g.z) < 1.35) { z.life = 0; drunk++; sim.addStatus(P, P, 'wine_courage'); emit(sim, 'wine_drink', g.x, g.z, 0, drunk, P.id); if (drunk === 3) { bark(sim, s, 'liu_drunk', 1); sim.cancelAction(s, true); sim.addStatus(s, s, 'dizzy', 2.6); sim.bus.emit('notice', { text: '三杯饮尽，柳氏失了方寸', tone: 'good' }); } return; } if (z.t > T - 0.15) { z.life = 0; runEffects(sim, [blast(circle(3.4), 0.9, dmg(1.9, 'poison', { knock: 1 }), { anchor: 'origin', shake: 0.3 })], { ...c, x: g.x, z: g.z }); return; } sim.after(0.05, look); }; sim.after(0.4, look); }
  },
  /** 灯婆：见不得亮。自己扔的灯、死蛾子的火，都要一头扎进去 */
  lamp_crave(sim, c) {
    const s = c.src, m = s.ai!.mem; if (!s.canAct || s.busy || sim.time < (m.crave ?? 0)) return; let b: { x: number; z: number; life: number } | null = null, d = 13; for (const z of sim.zones) { const L = hyp(z.x - s.x, z.z - s.z); if (z.def.tag === 'flame' && z.life > 0.2 && z.t > 1.1 && L < d) { d = L; b = z; } } if (!b) return; const z = b, u = dirOf(z.x - s.x, z.z - s.z), len = d + 1; m.crave = sim.time + 7; m.gap = sim.time + 2.2; s.facing = u; bark(sim, s, 'lamp_crave', 5);
    runEffects(sim, [tele(line(len, 1.8), 0.85, [{ kind: 'dash', distance: d, time: 0.35, width: 1.8, damage: dmg(1.5, 'physical', { knock: 2 }), onEnd: [fx('lantern_blast', 2.6), { kind: 'call', fn: 'lamp_singe' }] }])], { ...c, x: s.x, z: s.z, dir: u, aimX: z.x, aimZ: z.z }); sim.after(0.9, () => { z.life = Math.max(z.life, 0.6); }); 
  },
  lamp_singe(sim, c) { const s = c.src; for (const z of sim.zones) if (z.def.tag === 'flame' && hyp(z.x - s.x, z.z - s.z) < 2.4) z.life = 0; sim.cancelAction(s, true); damage(sim, sim.player, s, s.maxLife * 0.045, info(s, 'lamp_singe', s.facing, { element: 'fire', crit: true }), 0); sim.addStatus(sim.player, s, 'burn', 3); sim.addStatus(s, s, 'dizzy', 2.4); },
  /** 掷灯：落点一汪火，烧五息 */
  lamp_throw(sim, c) { const P = sim.player; for (const [k, r] of [[0, 0], [0.5, 2.6]] as const) { const u = sim.rng.range(0, 6.28); const x = P.x + dx(u) * r, z = P.z + dz(u) * r; sim.after(k, () => { if (c.src.dead) return; emit(sim, 'lantern_fly', c.src.x, c.src.z, 0, 2, c.src.id, { tx: x, tz: z, time: 0.85 }); runEffects(sim, [blast(circle(2.2), 0.85, dmg(1.3, 'fire'), { anchor: 'origin', also: [{ kind: 'zone', visual: 'lamp_flame', anchor: 'origin', shape: circle(2), duration: 5.5, interval: 0.4, arm: 0.2, tag: 'flame', damage: dmg(0.28, 'fire', { stagger: 0, knock: 0 }) }] })], { ...c, x, z }); }); } },

  // ───────── 九婴蛊母 ─────────
  /** 每帧：头长在哪、断了没有、该不该再长；没有头护着，母身就敞开 */
  nine_nest(sim, c, a) {
    const s = c.src, n = nestOf(s), dt = Number(a.dt), phase = Number(a.phase);
    for (const k of n.slots) {
      if (k.st === 'sleep') { if (k.wake <= phase) { k.st = 'head'; const o = grow(sim, s, k, 'nine_head_' + k.el, 1); emit(sim, 'head_rise', o.x, o.z, k.u, 1, o.id, { el: k.el }); } continue; }
      if (k.st === 'head' && k.a!.dead) { const o = k.a!; k.st = 'stump'; for (const t of sim.telegraphs) if (t.src === s && !t.dead && t.skill === 'nine_devour_all' && Math.abs(t.dir - k.u) < 0.01) { t.dead = true; emit(sim, 'nine_safe', s.x, s.z, k.u, BITE_R, 0, { angle: 38, time: t.time - t.t }); } /* 斩了正要咬的头，那一瓣当场变生路 */ emit(sim, 'neck_sever', o.x, o.z, o.deathDir, 1, s.id, { el: k.el }); sim.despawn(o); grow(sim, s, k, 'nine_stump', 1); hurtCore(sim, s, 0.006, k.u); if (k.old) seal(sim, s, k, 'old'); spawnDrop(sim, { kind: 'orb', name: '精血' }, o.x + dx(k.u) * 1.6, o.z + dz(k.u) * 1.6); sim.bus.emit('shake', { strength: 0.4, duration: 0.3, x: o.x, z: o.z }); tell(sim, n, 1, '断颈正在重生——引火首的火来灼它，或趁早捣烂', 'info'); continue; }
      if (k.st === 'stump') { if (k.a!.dead) { seal(sim, s, k, 'crush'); continue; } if (k.a!.status('burn')) { seal(sim, s, k, 'fire'); continue; } if ((k.t += dt) > REGROW) { const o = k.a!; sim.despawn(o); k.st = 'head'; k.old = true; const h = grow(sim, s, k, 'nine_head_' + k.el, 0.6); emit(sim, 'head_rise', h.x, h.z, k.u, 1, h.id, { el: k.el }); } else k.a!.ai!.mem.regrow = k.t / REGROW; }
      if (k.a && !k.a.dead) { const o = k.a, w = k.st === 'head' ? Math.sin(sim.time * 1.3 + k.u * 3) * 0.05 : 0; o.x = s.x + dx(k.u + w) * NECK; o.z = s.z + dz(k.u + w) * NECK; o.kx = o.kz = 0; }
    }
    // 会应对的人一场至多见四回；一直不理她的，她就一直缝
    if (((n.sewn ?? 0) < 4 || (n.missed ?? 0) > 2) && n.slots.some((k) => k.st === 'sealed')) sim.addStatus(s, s, 'nine_scar', 0.3);
    if (n.sew && !s.status('brace') && s.status('exposed')) { n.sew = undefined; n.openT = sim.time + SEW_OPEN; sim.bus.emit('notice', { text: '线断了！母身敞开，趁现在', tone: 'good' }); }
    const up = sim.time < (n.openT ?? 0) ? 0 : n.slots.filter((k) => k.st === 'head').length, open = !up; s.stats.setBase('damageReduction', GUARD * up / Math.max(1, n.slots.filter((k) => k.st !== 'sleep').length)); if (open) { sim.removeStatus(s, 'nine_guard'); sim.addStatus(s, s, 'nine_open', 0.3); if (!n.open) { sim.cancelAction(s, true); s.ai!.mem.gap = sim.time + 2.2; emit(sim, 'husk_backlash', s.x, s.z, 0, 1, s.id, { tx: s.x, tz: s.z }); if (sim.time >= (n.openT ?? 0)) tell(sim, n, 4, '九婴无首可护，母身敞开了', 'good'); } } else sim.addStatus(s, s, 'nine_guard', 0.3); n.open = open;
  },
  /** 火首吐息扫过断颈，顺手替你灼了 */
  /** 缝颈：挑两截封死的断颈来缝，线从母身牵过去，看得见是哪两截 */
  nine_sew(sim, c, a) { const s = c.src, n = nestOf(s); n.sewn = (n.sewn ?? 0) + 1; s.ai!.mem.teach = n.missed ? 0 : 1; n.sew = n.slots.filter((k) => k.st === 'sealed').slice(-Number(a.n)); for (const k of n.sew) emit(sim, 'nine_sew', s.x + dx(k.u) * NECK, s.z + dz(k.u) * NECK, k.u, 1, s.id, { tx: s.x, tz: s.z, time: Number(a.time), el: k.el }); },
  /** 没打散、也没亲手开护身顶住：缝着的头长回来，挨实了的人一阵子回不了血，下一回也来得更快 */
  nine_regrow(sim, c, a) {
    const s = c.src, n = nestOf(s), l = n.sew ?? [], p = sim.player; n.sew = undefined; if (guarded(sim)) return;
    if (p.hurtT === 0 && !p.dead && p.lastSkill === c.skill) {
      const first = !n.missed; n.missed = (n.missed ?? 0) + 1; sealLife(sim, first ? 7 : 14, first ? '她在缝颈：用 {core} 或绝技打散，或提前按 {guard}' : '下回她缝颈，用 {core} 打散');
    }
    const i = s.def!.skills.findIndex((q) => q.id === 'nine_stitch'); s.ai!.cds[i] = Math.min(s.ai!.cds[i]!, Number(a.again));
    for (const k of l) { if (k.st !== 'sealed') continue; k.st = 'head'; k.old = true; const h = grow(sim, s, k, 'nine_head_' + k.el, 0.6); emit(sim, 'head_rise', h.x, h.z, k.u, 1, h.id, { el: k.el }); }
  },
  nine_sear(sim, c, a) { const b = sim.byId.get(c.src.owner); if (!b) return; for (const k of nestOf(b).slots) if (k.st === 'stump' && k.a && inShape(line(Number(a.len), Number(a.width)), c.src.x, c.src.z, c.dir, k.a.x, k.a.z, 0.7)) seal(sim, b, k, 'fire'); },
  /** 歌声骤停，九首齐噬：每颗醒着的头咬自己那一瓣，断了头的方位就是生路。头太多时分两拨，头一拨咬完、头收回去了才亮第二拨 */
  nine_devour(sim, c, a) {
    const s = c.src, n = nestOf(s), awake = n.slots.filter((k) => k.st === 'head'); if (!awake.length) return runEffects(sim, [blast(circle(7.2), Number(a.time), dmg(1.4, 'physical', { knock: 4 }), { anchor: 'self', shake: 0.5 })], c); /* 一颗头也不剩：母身自己砸一下 */ const two = awake.length >= 7, T = Number(a.time), GAP = 0.95, T2 = 1.35, all = two ? T + GAP + T2 : T; emit(sim, 'nine_hush', s.x, s.z, 0, 1, s.id, { time: T }); s.ai!.mem.gap = Math.max(s.ai!.mem.gap ?? 0, sim.time + all + 0.8);
    for (const k of awake) { sim.cancelAction(k.a!, true); k.a!.ai!.cds.fill(all + 0.9); }
    const volley = (w: number, time: number): void => {
      if (s.dead) return; const l = n.slots.filter((k, i) => k.st === 'head' && (!two || (i & 1) === w)); if (!l.length) return;
      if (awake.length > 3) for (const k of n.slots) if (!l.includes(k)) emit(sim, 'nine_safe', s.x, s.z, k.u, BITE_R, 0, { angle: 38, time });
      for (const k of l) runEffects(sim, [{ kind: 'telegraph', anchor: 'origin', shape: arc(BITE_R, 40), time, lethal: true, do: [{ kind: 'fx', id: 'nine_bite', anchor: 'origin', scale: BITE_R, params: { angle: 40, ...EL[k.el === 'water' ? 'cold' : k.el] } }, { kind: 'strike', anchor: 'origin', shape: arc(BITE_R, 40), exact: true, damage: dmg(4.4, 'physical', { knock: 2 }) }, { kind: 'shake', strength: 0.5 }] }], { ...c, x: s.x, z: s.z, dir: k.u });
    };
    volley(0, T); if (two) sim.after(T + GAP, () => volley(1, T2));
  },
};
