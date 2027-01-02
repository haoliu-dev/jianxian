import { dirOf, dx, dz, hyp } from '../../core/math';
import { arc, blast, circle, dmg, fx, line } from '../../data/monsterkit';
import { SLOT_CATS } from '../../data/types/skills';
import type { Effect } from '../../data/types';
import { damage, type DmgInfo } from '../combat';
import { poiseMax, react } from '../impact';
import { runEffects } from '../effects';
import { spawnDrop } from '../loot';
import { DB } from '../../data/registry';
import { skillDef } from '../hero';
import { tame } from '../trial';
import { guarded, holdHint } from '../autoguard';
import { bark } from './monsters';
import type { Actor, Ctx } from '../actor';
import type { Sim } from '../sim';
import type { Behavior } from './index';

const emit = (sim: Sim, id: string, x: number, z: number, dir: number, scale: number, actor = 0, params: Record<string, number | string> = {}): void => sim.bus.emit('fx', { id, x, z, y: 0, dir, scale, actor, params });
const mem = (a: Actor): Record<string, number | undefined> => a.ai!.mem as Record<string, number | undefined>;

/** 镜子照出的五种还手：你按哪个键，它就还哪一种。颜色跟着你那一招走。 */
export const COPY: readonly ((time: number, k: number) => Effect[])[] = [
  /* 普攻 → 三片镜刃 */ (time) => [{ kind: 'projectile', visual: 'mirror_shard', delay: time, speed: 9.5, radius: 0.28, range: 14, count: 3, spread: 34, hitsOnce: true, damage: dmg(0.95, 'holy', { knock: 0.4 }) }],
  /* 范围 → 一道直来的光 */ (time, k) => [blast(line(12, 2.4), time, dmg(1.3 * k, 'holy', { knock: 1.2 }), { heavy: true, shake: 0.2 })],
  /* 护身 → 给自己人也罩一层 */ (time) => [{ kind: 'status', to: 'allies', radius: 7, id: 'mirror_ward', delay: time * 0.6 }, blast(circle(2.6), time, dmg(1, 'holy', { knock: 2.4 }), { heavy: true })],
  /* 绝技 → 你脚下一大片 */ (time, k) => [blast(circle(4), time * 1.25, dmg(2 * k, 'holy', { knock: 2 }), { anchor: 'target', heavy: true, lethal: true, shake: 0.45 })],
  /* 身法 → 扑到你跟前 */ (time) => [blast(arc(5.2, 70), time, dmg(1.2, 'holy', { knock: 1.6 }), { heavy: true })],
];
/** 主角刚出的招归哪个键，-1 = 没在出招 */
export const slotNow = (sim: Sim): number => { const p = sim.player, s = p.action?.skill; return s ? SLOT_CATS.indexOf(s.category) : p.dash?.visual === 'dodge' ? 4 : -1; };

export const behaviors: Record<string, Behavior> = {
  // ── 雪猿 ──
  /** 先亮落点，再起跳；起跳前被打断就不跳了 */
  ape_jump(sim, c, a) {
    const s = c.src, r = s.action, at = Number(a.at), T = Number(a.time); if (!r) return; const L = Math.max(0, hyp(r.aimX - s.x, r.aimZ - s.z) - 0.9), u = dirOf(r.aimX - s.x, r.aimZ - s.z), x = s.x + dx(u) * L, z = s.z + dz(u) * L, q = sim.map.grid.nearest(x, z, s.radius * 0.8, 3) ?? { x: s.x, z: s.z }; const m = mem(s); m.apeX = q.x; m.apeZ = q.z;
    const cc: Ctx = { ...c, x: q.x, z: q.z, aimX: q.x, aimZ: q.z, shown: true }; runEffects(sim, [{ kind: 'telegraph', anchor: 'origin', shape: circle(Number(a.r)), time: at + T, heavy: true, do: [] }], cc);
    sim.after(at / r.rate, () => { if (s.dead || s.action !== r) return; runEffects(sim, [{ kind: 'leap', time: T / r.rate, height: 2.6, iframe: false }], { ...cc, dir: u }); });
  },
  /** 落地：震一圈，门闩插死在雪里；脚下是冰，冰就裂 */
  ape_land(sim, c, a) {
    const s = c.src, r = Number(a.r); runEffects(sim, [{ kind: 'strike', shape: circle(r), damage: dmg(1.7, 'physical', { knock: 2.2 }) }, fx('ground_slam', r), { kind: 'shake', strength: 0.4 }], { ...c, x: s.x, z: s.z, shown: true });
    let ice = false; for (const h of sim.map.hazards) if (h.kind === 'ice' && !h.st && hyp(h.x - s.x, h.z - s.z) < h.r + 0.6) { h.load = 1; ice = true; }
    sim.addStatus(s, s, 'bar_stuck', Number(a.stuck) * (s.elite ? 0.7 : 1)); bark(sim, s, ice ? 'ape_ice' : 'ape_stuck', 9);
  },
  // ── 铜镜妖 ──
  mirror_watch(sim, c) { const s = c.src, k = slotNow(sim), m = mem(s); if (s.dead || k < 0 || hyp(sim.player.x - s.x, sim.player.z - s.z) > 14) return; m.saw = k; m.sawC = sim.player.action?.skill?.color ?? 0x9fd8ff; },
  mirror_copy(sim, c, a) {
    const s = c.src, m = mem(s), k = m.saw ?? 0, T = Number(a.time), r = s.action; m.copyT = sim.time + T; emit(sim, 'mirror_gaze', s.x, s.z, c.dir, 1, s.id, { color: m.sawC ?? 0xc8f0ff, time: T, slot: k }); bark(sim, s, 'mirror_copy', 12);
    for (const e of COPY[k]!(T, 1)) { const D = e.delay; if (D) { const { delay: _, ...q } = e; void _; sim.after(D, () => { if (!s.dead && s.action === r) runEffects(sim, [q as Effect], { ...c, x: s.x, z: s.z, dir: dirOf(sim.player.x - s.x, sim.player.z - s.z) }); }); } else runEffects(sim, [e], c); }
  },
  /** 「你」把你的绝技还给你：脚下先亮一大片，起手慢放给你认；放完它没有你的势，空门大开 */
  double_ult(sim, c, a) {
    const s = c.src, r = s.action, T = Number(a.time), P = sim.player, slot = sim.hero.slots.find((q) => q && DB.skills.get(q.skill)?.category === 'ultimate'), d = slot && skillDef(sim, slot.skill); if (!r) return;
    emit(sim, 'mirror_gaze', s.x, s.z, c.dir, 1.5, s.id, { color: d?.color ?? 0xffd890, time: T, slot: 3 }); emit(sim, 'wx_copy', P.x, P.z, 0, 1.3, s.id, { color: d?.color ?? 0xffd890, time: T * 0.8 }); bark(sim, s, 'double_ult', 1); if (d) sim.bus.emit('notice', { text: `它学了你的绝技：${d.name}`, tone: 'bad' });
    const act = d && tame(d.stages[0]!, 0), hits = act?.timeline.some((t) => t.do.some((e) => ['strike', 'projectile', 'zone', 'scatter', 'chain', 'repeat', 'dash'].includes(e.kind))); const at = { ...c, target: P, aimX: P.x, aimZ: P.z };
    runEffects(sim, [blast(circle(4.2), T, dmg(2, 'holy', { knock: 2 }), { anchor: 'target', lethal: true, heavy: true, shake: 0.5 })], at);
    if (act && hits) for (const t of act.timeline) sim.after(T + Math.min(1.1, t.at), () => { if (!s.dead && s.action === r) runEffects(sim, t.do, { ...at, x: s.x, z: s.z, dir: dirOf(at.aimX - s.x, at.aimZ - s.z) }); });
    sim.after(T + 1.5, () => { if (!s.dead && s.action === r) spent(sim, c, 3); });
  },
  /** 抬手时被打碎：那一招没处去，落在它自己人头上 */
  mirror_backfire(sim, c, a) {
    const s = c.src, m = mem(s); if (!((m.copyT ?? 0) > sim.time)) return; const r = Number(a.r); emit(sim, 'mirror_backfire', s.x, s.z, 0, r, s.id, { color: m.sawC ?? 0xc8f0ff }); bark(sim, s, 'mirror_break', 6);
    for (const o of sim.alliesIn(s, s.x, s.z, r)) { if (o === s || o.dead || o.hidden || o.boss) continue; const i: DmgInfo = { skill: 'mirror_backfire', crit: !o.elite, element: 'holy', weight: 'heavy', dir: dirOf(o.x - s.x, o.z - s.z), x: o.x, z: o.z, dot: false, blocked: false, combo: 2, byPlayer: true, depth: 2 }; damage(sim, sim.player, o, o.maxLife * Number(o.elite ? a.elite : a.pct), i, 1.8); }
  },
  // ── 坠仙 ──
  /** 墨先到：落点在主角 near–far 米外，看得见、赶得上 */
  fallen_mark(sim, c, a) {
    const s = c.src, P = sim.player, m = mem(s), g = sim.map.grid, away = dirOf(s.x - P.x, s.z - P.z); let best = { x: s.x, z: s.z }, bs = -1e9;
    for (let i = 0; i < 14; i++) { const u = away + sim.rng.range(-2, 2), L = sim.rng.range(Number(a.near), Number(a.far)), x = P.x + dx(u) * L, z = P.z + dz(u) * L; if (g.dist(x, z) < 0.9 || !g.clear(P.x, P.z, x, z, 0.3)) continue; const v = Math.min(6, hyp(x - s.x, z - s.z)); if (v > bs) { bs = v; best = { x, z }; } }
    m.inkX = best.x; m.inkZ = best.z; emit(sim, 'ink_mark', best.x, best.z, 0, 1.5, s.id, { time: 1.25 });
  },
  fallen_go(sim, c, a) {
    const s = c.src, m = mem(s), x = m.inkX ?? s.x, z = m.inkZ ?? s.z; emit(sim, 'blink_out', s.x, s.z, 0, 1, s.id); s.hidden = true;
    sim.after(Number(a.wait), () => {
      if (s.dead) return; s.hidden = false; s.teleport(x, z); const P = sim.player; s.facing = s.pfacing = dirOf(P.x - x, P.z - z); emit(sim, 'blink_in', x, z, 0, 1, s.id); sim.addStatus(s, s, 'fallen_landing');
      const beaten = sim.zones.some((q) => q.ctx.src.good && q.def.damage && hyp(q.x - x, q.z - z) < 2.4); if (!P.dead && (hyp(P.x - x, P.z - z) < Number(a.catch) || beaten)) behaviors.fallen_trip!(sim, c, { down: Number(a.down) });
    });
  },
  /** 云头被人占了：摔下来，三息爬不起 */
  fallen_trip(sim, c, a) { const s = c.src; if (s.dead || s.status('fallen_down')) return; sim.removeStatus(s, 'fallen_landing'); sim.cancelAction(s, true); sim.addStatus(s, s, 'fallen_down', Number(a.down)); emit(sim, 'ink_trip', s.x, s.z, 0, 1, s.id); sim.bus.emit('shake', { strength: 0.25, duration: 0.2, x: s.x, z: s.z }); sim.slowmo(0.4, 0.1); bark(sim, s, 'immortal_fall', 6); },
  // ── 无相 ──
  wx_arena(sim, c, a) {
    const s = c.src, m = mem(s), ph = Number(a.phase); const k = slotNow(sim), uid = sim.player.action?.uid ?? -1 - Math.floor(sim.player.dash ? sim.time * 2 : 0); if (ph === 2 && k >= 0 && uid !== m.echoUid) { m.echoUid = uid; m.e3 = m.e2; m.e2 = m.e1; m.e1 = k; m.sawC = sim.player.action?.skill?.color ?? 0x9fd8ff; }
    if (s.defId === 'boss_wuxiang') fate(sim, c, m);
    for (const q of KNOWN) if (m['k_' + q] && !s.status('wx_known_' + q)) sim.addStatus(s, s, 'wx_known_' + q);
    // 二形：韧性一空，碎的是脸上那张
    const broke = s.poiseT > (m.wasPoise ?? 0) + 0.5; m.wasPoise = s.poiseT; if (ph !== 1 || !broke) return; const f = FACES.find((q) => s.status('wx_face_' + q)) ?? FACES.find((q) => !s.status('wx_lost_' + q))!; if (!f) return;
    sim.removeStatus(s, 'wx_face_' + f); sim.addStatus(s, s, 'wx_lost_' + f); emit(sim, 'wx_mask_break', s.x, s.z, s.facing, 1, s.id, { face: f }); const left = FACES.filter((q) => !s.status('wx_lost_' + q)).length;
    if (left) { if (left === 2) sim.bus.emit('notice', { text: '碎了一张脸，还有两张', tone: 'good' }); return; }
    for (const q of FACES) sim.removeStatus(s, 'wx_lost_' + q); sim.addStatus(s, s, 'exposed', 5); s.staggerT = Math.max(s.staggerT, 5); m.gap = sim.time + 5.3; m.chain = 0; sim.bus.emit('notice', { text: '三张脸都碎了，它没有脸了', tone: 'good' });
  },
  /** 主机制头一回露面过了：记住（主角倒下重来也不忘），以后上全套 */
  wx_know(sim, c, a) { const s = c.src; mem(s)['k_' + String(a.id)] = 1; sim.addStatus(s, s, 'wx_known_' + String(a.id)); if (a.text) sim.bus.emit('notice', { text: String(a.text), tone: 'info' }); },
  /** 换形：清场、三颗灵珠、喘口气 */
  wx_breath(sim, c) { const s = c.src, P = sim.player; for (const o of sim.actors) if (o.owner === s.id && !o.dead) sim.despawn(o); for (const z of sim.zones) if (z.ctx.src === s && z.def.tag !== 'arena' && z.def.tag !== 'fate_lamp') z.life = 0; for (const f of FACES) { sim.removeStatus(s, 'wx_face_' + f); sim.removeStatus(s, 'wx_lost_' + f); } for (let i = 0; i < 3; i++) spawnDrop(sim, { kind: 'orb', name: '精血' }, P.x + dx(i * 2.1) * 1.6, P.z + dz(i * 2.1) * 1.6, i); },
  /** 敕令：玉玺一方接一方追着砸，落地立着 */
  wx_decree(sim, c, a) {
    const s = c.src, r = s.action, n = Number(a.n), T = Number(a.time), R = Number(a.r), hold = Number(a.hold ?? 6.5); if (!r) return;
    for (let i = 0; i < n; i++) sim.after(i * Number(a.gap), () => { if (s.dead || s.action !== r) return; const P = sim.player, x = P.x + P.vx * 0.25, z = P.z + P.vz * 0.25, g = sim.map.grid.nearest(x, z, 0.8, 4) ?? { x, z }; emit(sim, 'wx_seal_fall', g.x, g.z, 0, R, s.id, { time: T });
      runEffects(sim, [blast(circle(R), T, dmg(Number(a.coef), 'holy', { knock: 1.6 }), { anchor: 'origin', lethal: true, shake: 0.5, also: [...(a.brand ? [{ kind: 'call' as const, fn: 'wx_brand' }] : []), { kind: 'call', fn: 'wx_seal_stand', args: { hold } }] })], { ...c, x: g.x, z: g.z }); });
  },
  wx_seal_stand(sim, c, a) {
    const s = c.src, o = sim.spawnMonster('wx_seal', c.x, c.z, { owner: s.id, level: s.level, pack: s.pack }); o.noLoot = true; o.ai!.mode = 'chase'; o.facing = o.pfacing = 0.35; const hold = Number(a.hold); o.ai!.mem.hold = hold; o.ai!.mem.until = sim.time + hold + 1.1; if (!mem(s).told) { mem(s).told = 1; sim.bus.emit('notice', { text: '玉玺落地：打碎它，砸回去', tone: 'info' }); }
    sim.after(hold, () => { if (o.dead || !sim.byId.has(o.id)) return; runEffects(sim, [blast(circle(3.4), 1.1, dmg(1.8, 'holy', { knock: 2 }), { anchor: 'origin', shake: 0.35, also: [{ kind: 'call', fn: 'suicide' }] })], { ...c, src: o, skill: 'wx_seal_burst', x: o.x, z: o.z }); });
  },
  wx_seal_return(sim, c, a) {
    const o = c.src; if (o.lastSkill === 'suicide' || !c.target?.good) return; const t = sim.byId.get(o.owner); if (!t || t.dead) return; const T = Math.min(0.5, hyp(t.x - o.x, t.z - o.z) / 24 + 0.08), u = dirOf(t.x - o.x, t.z - o.z); emit(sim, 'wx_seal_back', o.x, o.z, u, 1, t.id, { time: T });
    sim.after(T, () => { if (t.dead || (t.boss?.trans ?? 0) > 0) return; const i: DmgInfo = { skill: 'wx_seal_back', crit: true, element: 'holy', weight: 'massive', dir: u, x: t.x, z: t.z, dot: false, blocked: false, combo: 0, byPlayer: true, depth: 2 }; damage(sim, sim.player, t, t.maxLife * Number(a.pct), i, 0); if (!t.dead) react(sim, t, poiseMax(t) * Number(a.poise), 'massive', false); sim.bus.emit('shake', { strength: 0.45, duration: 0.3, x: t.x, z: t.z }); sim.slowmo(0.35, 0.14); });
  },
  /** 血红双圈实打实挨了一下（没躲开、也没开护身）：天火入喉，一阵子喝不了药 */
  wx_brand(sim, c) {
    const P = sim.player; if (P.dead || P.hurtT > 0 || P.lastSkill !== c.skill || guarded(sim)) return; const T = DB.statuses.get('wx_brand')!.duration;
    sim.addStatus(P, P, 'wx_brand', T); /* 记在自己名下：重击后的一瞬无敌会挡掉敌方加的状态 */ sim.hero.potionCd = Math.max(sim.hero.potionCd, T); sim.bus.emit('notice', { text: `天火入喉，${T} 秒喝不了药——血红双圈要躲开，或${holdHint(sim)}`, tone: 'bad' });
  },
  wx_wear(sim, c, a) { const s = c.src; for (const f of FACES) if (f !== a.face) sim.removeStatus(s, 'wx_face_' + f); sim.addStatus(s, s, 'wx_face_' + String(a.face)); },
  /** 照你：依次还你最近按过的三个键。还的是绝技，它就脱力 */
  wx_echo(sim, c, a) {
    const s = c.src, m = mem(s), r = s.action, i = Number(a.i), k = [m.e3, m.e2, m.e1][i - 1] ?? m.e1 ?? 0, T = Number(a.time); emit(sim, 'mirror_gaze', s.x, s.z, c.dir, 1, s.id, { color: COLORS[k]!, time: T, slot: k }); emit(sim, 'wx_copy', sim.player.x, sim.player.z, 0, 1, s.id, { color: COLORS[k]!, time: T * 0.8 });
    for (const e of COPY[k]!(T, 1.15)) { const { delay = 0, ...q } = e; sim.after(delay, () => { if (!s.dead && (!delay || s.action === r)) runEffects(sim, [q as Effect], { ...c, x: s.x, z: s.z, dir: s.facing }); }); }
    if (k === 3) { m.e1 = m.e2 = m.e3 = 0; sim.after(T * 1.25 + 0.1, () => { if (s.dead || s.boss!.trans > 0) return; spent(sim, c, 3.2); if (!m.toldU) { m.toldU = 1; sim.bus.emit('notice', { text: '它学了你的绝技，却没有你的势', tone: 'good' }); } }); }
  },
  /** 余烬：满场皆火，只有灯下能站。先三盏，再一盏；烧完它自己也空了 */
  wx_ember(sim, c, a) {
    const s = c.src, r = s.action, m = mem(s), X = m.homeX ?? s.x, Z = m.homeZ ?? s.z, R = (m.R ?? s.boss?.def.arenaR ?? 15) - 2.5, T = Number(a.time), rr = Number(a.r); if (!r) return;
    const wave = (n: number, time: number, last: boolean): void => {
      if (s.dead || s.action !== r) return; const own = m.lampZ !== undefined && s.defId === 'boss_wuxiang' && share(sim); if (own) relight(sim, c, m); m.emberT = sim.time + time + 0.1; const P = sim.player, lamps: { x: number; z: number }[] = own && !m.lampOut ? [{ x: m.lampX!, z: m.lampZ! }] : [], u0 = sim.rng.range(0, 6.28); for (const l of lamps) emit(sim, 'wx_lamp', l.x, l.z, 0, rr, s.id, { time });
      for (let i = 0; i < n; i++) { const u = u0 + (i / n) * 6.283, L = n === 1 ? 6.5 : 6 + sim.rng.next() * 2, bx = n === 1 ? P.x + dx(u) * L : X + dx(u) * L, bz = n === 1 ? P.z + dz(u) * L : Z + dz(u) * L, d = hyp(bx - X, bz - Z), q = d > R ? { x: X + ((bx - X) / d) * R, z: Z + ((bz - Z) / d) * R } : { x: bx, z: bz }, g = sim.map.grid.nearest(q.x, q.z, 1, 6) ?? q; lamps.push(g); sim.spawnZone({ kind: 'zone', visual: 'wx_lamp', shape: circle(rr), duration: time + 0.3, interval: 0, tag: 'lamp', anchor: 'origin' }, { ...c, x: g.x, z: g.z }); emit(sim, 'wx_lamp', g.x, g.z, 0, rr, s.id, { time, guide: n === 1 ? P.id : 0 }); }
      const inLamp = (x: number, z: number): boolean => lamps.some((l) => hyp(l.x - x, l.z - z) < rr + 0.25); sim.addTelegraph({ shape: circle(R + 2.5), x: X, z: Z, dir: 0, time, src: s, skill: 'wx_ember', lethal: true, follow: false, holes: lamps.map((l) => ({ ...l, r: rr })) });
      sim.after(time, () => { if (s.dead || s.action !== r) return; emit(sim, 'wx_ember_burst', X, Z, 0, R + 2.5, s.id); sim.bus.emit('shake', { strength: 0.7, duration: 0.5, x: X, z: Z }); if (!inLamp(P.x, P.z)) runEffects(sim, [{ kind: 'strike', anchor: 'origin', shape: circle(1), maxTargets: 1, damage: dmg(Number(a.coef), 'fire', { knock: 0 }), ...(a.brand ? { onHit: [{ kind: 'call' as const, fn: 'wx_brand' }] } : {}) }], { ...c, x: P.x, z: P.z, shown: true }); if (last) spent(sim, c, 4); else sim.after(0.35, () => wave(1, 2.3, true)); });
    };
    if (a.one) wave(1, T, true); else wave(s.status('wx_fed') ? 2 : 3, T, false);
  },
};
/** 御座前那盏灯归了谁 */
const share = (sim: Sim): boolean => !!sim.hero.seen['flag:lamp_shared'];
/** 分出去的那盏灯：偏开正中五米，踩上回两成气血、解天火入喉，随即熄灭，十八秒复明。亮着就能躲火海；火海烧着时不熄。 */
export const LAMP = { off: 5, r: 2.7, touch: 1.5, heal: 0.2, again: 18 };
function relight(sim: Sim, c: Ctx, m: ReturnType<typeof mem>): void {
  if (sim.zones.some((z) => z.def.tag === 'fate_lamp' && z.life > 0)) return; m.lampOut = 0; const x = m.lampX!, z = m.lampZ!; sim.spawnZone({ kind: 'zone', visual: 'wx_lamp', shape: circle(LAMP.touch), duration: 1e6, interval: 0, tag: 'fate_lamp', anchor: 'origin' }, { ...c, x, z });
  sim.bus.emit('fx', { id: 'quest_pick', x, z, y: 1, dir: 0, scale: 1.6, actor: 0 });
}
function fate(sim: Sim, c: Ctx, m: ReturnType<typeof mem>): void {
  const s = c.src, P = sim.player, seen = sim.hero.seen; if (P.dead) return;
  const worn = (a: Actor, id: string): void => { const q = a.status(id); if (!q || q.t < 1) sim.addStatus(a, a, id); };
  if (seen['flag:lamp_kept']) { worn(P, 'wx_keen'); worn(s, 'wx_fed'); return; } if (!share(sim)) return; worn(P, 'wx_half');
  if (m.lampZ === undefined) { const X = m.homeX ?? s.x, Z = m.homeZ ?? s.z, g = sim.map.grid.nearest(X - LAMP.off * 0.8, Z + LAMP.off * 0.6, 1, 5) ?? { x: X, z: Z }; m.lampX = g.x; m.lampZ = g.z; }
  if (m.lampOut) { if (sim.time >= m.lampOut) relight(sim, c, m); return; } relight(sim, c, m);
  const hurt = P.life < P.maxLife - 1, brand = !!P.status('wx_brand'); if (!hurt && !brand || hyp(P.x - m.lampX!, P.z - m.lampZ) > LAMP.touch || (m.emberT ?? 0) > sim.time) return;
  if (hurt) sim.heal(P, P.maxLife * LAMP.heal, 'skill'); if (brand) { sim.removeStatus(P, 'wx_brand'); sim.hero.potionCd = 0; }
  for (const z of sim.zones) if (z.def.tag === 'fate_lamp') z.life = 0; m.lampOut = sim.time + LAMP.again; sim.bus.emit('sfx', { id: 'quest_touch', x: P.x, z: P.z }); sim.bus.emit('fx', { id: 'quest_pick', x: P.x, z: P.z, y: 0.8, dir: 0, scale: 1.6, actor: P.id });
}
const KNOWN = ['decree', 'rage', 'laugh', 'grief', 'echo', 'ember'] as const;
const FACES = ['rage', 'laugh', 'grief'] as const;
/** 五个键的颜色，与技能栏的职能对应：普攻 范围 护身 绝技 身法 */
const COLORS = [0xd8f0ff, 0x60a8ff, 0xffd060, 0xff6040, 0x70f0c0] as const;
/** 力竭：收招、门户大开 */
function spent(sim: Sim, c: Ctx, time: number): void { const s = c.src, m = mem(s); sim.cancelAction(s, true); for (const g of sim.telegraphs) if (g.src === s) g.dead = true; sim.addStatus(s, s, 'exposed', time); m.gap = sim.time + time; m.heat = 0; m.chain = 0; s.dash = null; emit(sim, 'ground_slam', s.x, s.z, 0, 2, s.id); }
