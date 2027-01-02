import type { DamageSpec, Effect } from '../data/types';
import type { Actor, Ctx } from './actor';
import type { Sim } from './sim';
import { guarded } from './autoguard';
import { damage, mitigate, strike, type DmgInfo } from './combat';
import { inShape, runEffects } from './effects';
import type { Telegraph } from './projectiles';
import { SLOT } from './hero';
import { angDiff, dirOf, dx, dz, hyp } from '../core/math';

/** 三派本命的全部数字。百分比都是气血上限的比例。 */
export const DRINK = { per: 0.01, low: 0.005, high: 0.015, stop: 2, core: 0.04, ult: 0.1, gap: 0.6, edge: 0.4 };
/** 剑修·剑势：命中一次涨几段（普攻、范围、绝技），停手 hold 秒后每秒散 fade 段，一下疼过 big 成气血才掉一段、gap 秒内只掉一次；drink 为零到三段时命中回血打几折 */
export const EDGE = { max: 3, primary: 0.25, core: 0.5, ultimate: 1, hold: 3, fade: 1, big: 0.02, gap: 0.5, drink: [0.2, 0.5, 0.75, 1] as const };
/** 剑修·识破：敌招 see 秒内要落到身上时闪开，剑势直接满，四周慢到 slow 倍 time 秒，身上无敌 safe 秒，keep 秒内下一招必定暴击、暴击伤害另加 crit；held 秒内算「顶住了」蓄势 */
export const RIPOSTE = { see: 0.5, keep: 2, crit: 0.8, slow: 0.25, time: 0.8, safe: 0.9, held: 0.9 };
export const HEX = { need: 3, take: 0.06, out: 0.08, burst: 4, cd: 4, show: 0.18, mast: 0.8 };
export const RECOIL = { hurt: 10, per: 200, one: 30, rate: 40, melee: 7, cd: 2.5, r: 4.5, coef: 2.6, boss: 1, shield: 0.14, lone: 0, more: 0.04, slip: 20, slipGain: 40, slipMove: 1, rage: 20, calm: 4, fade: 12, mast: 0.6, wall: 0.3, solo: 0.27 };

/** 四种咒各占一位：灼烧、感电、迟缓、虚弱。减速的几种算同一种 */
const CURSE: Record<string, number> = { burn: 1, shock: 2, chill: 4, slow: 4, freeze: 4, ta_mire: 4, ta_weak: 8 };
export const hexMask = (a: Actor): number => { let m = 0; if (a.hexK > 0) for (const s of a.statuses) if (s.good) m |= CURSE[s.def.id] ?? 0; return m; };
const bits = (m: number): number => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
/** 身上有几种咒。状态一有增减就重数一遍 */
export function countHex(a: Actor): void { a.hex = a.hexK > 0 ? bits(hexMask(a)) : 0; }

/** 剑修·饮血、符修·咒缠、体修·反震：一级就有，挂在命中、挨打、加状态三处。 */
export class Innate {
  /** 剑修：还能回多少（每秒按上限添，停手清零） */
  private fuel = 0; private idle = 9; private bigAt = -9; private shown = 0; private showT = 0; private threadAt = -9;
  /** 剑修·剑势 0–3，可带小数 */ edge = 0; private lostAt = -9; private keepAt = -99; /** 剑修：上次识破的时刻 */ sawAt = -9;
  /** 剑修：上次看过的那记身法或移形 */
  private seen = 0; /** 剑修：识破的是谁的招，下一剑先找他算账 */ foe = 0;
  /** 体修：反震攒到几分（满 100） */
  gauge = 0; private rateLeft = RECOIL.rate; private readyAt = 0; private calmT = 0; private blocked = false; /** 体修：罩着他的红圈，与当时站的地方 */ private under = new Map<Telegraph, { x: number; z: number; own: number }>(); private lx = 0; private lz = 0;
  constructor(private sim: Sim) {}
  reset(): void { this.fuel = 0; this.idle = 9; this.shown = 0; this.gauge = 0; this.calmT = 0; this.edge = 0; this.sawAt = this.lostAt = -9; this.keepAt = -99; this.under.clear(); }
  /** 体修金纹亮了几格（0–5） */
  get marks(): number { return Math.min(5, Math.floor(this.gauge / 20)); }
  /** 界面用：本派看家的那一格格。n 亮了几格 / max 共几格；full 已到顶。符修不在自己身上显示，看敌人 */
  get sign(): { name: string; n: number; max: number; full: boolean } | null {
    const c = this.sim.hero.cls; if (c === 'sword') { const n = Math.floor(this.edge + 1e-6); return { name: '剑势', n, max: EDGE.max, full: n >= EDGE.max }; }
    if (c === 'monk') return { name: '金纹', n: this.marks, max: 5, full: this.marks >= 5 }; return null;
  }
  get mastery(): number { return this.sim.player.stats.get('mastery'); }
  /** 主角自己又按了一次护身：可以再挡一记重招换满格 */
  pressed(): void { this.blocked = false; }

  tick(p: Actor, dt: number): void {
    const s = this.sim;
    if (s.hero.cls === 'sword') {
      const r0 = p.action; if (r0 && r0.uid !== this.seen) { this.seen = r0.uid; if (r0.stage !== 9 && r0.skill?.tags.includes('dash') && (this.foe = this.sharp(this.sx, this.sz, p.radius)?.id ?? 0)) this.ready(p); }
      this.sx = p.x; this.sz = p.z; if (this.idle > EDGE.hold && this.edge > 0) this.edge = Math.max(0, this.edge - EDGE.fade * dt); this.show(p);
      if ((this.idle += dt) > DRINK.stop) this.fuel = 0; else { const r = this.rate(p); this.fuel = Math.min(r, this.fuel + r * dt); }
      if (this.shown > 0 && (this.showT -= dt) <= 0) { s.bus.emit('heal', { target: p.id, amount: this.shown, x: p.x, z: p.z, source: 'drink' }); this.shown = 0; }
    } else if (s.hero.cls === 'monk') {
      this.slip(p); this.rateLeft = Math.min(RECOIL.rate, this.rateLeft + RECOIL.rate * dt);
      if (s.combatT > 0) this.calmT = 0; else if ((this.calmT += dt) > RECOIL.calm) this.gauge = Math.max(0, this.gauge - RECOIL.fade * dt);
      if (this.gauge >= 100 && s.time >= this.readyAt && !p.stunned) this.quake(p);
      const n = this.marks, cur = p.status('mo_marks'); if (n !== (cur?.stacks ?? 0)) { if (cur) s.removeStatus(p, 'mo_marks'); if (n) s.addStatus(p, p, 'mo_marks', 1e6, n); }
    }
  }
  private sx = 0; private sz = 0;
  /** 剑势有几段就挂几层 */
  private show(p: Actor): void { const n = Math.floor(this.edge + 1e-6), cur = p.status('sw_edge')?.stacks ?? 0; if (n === cur) return; if (cur) this.sim.removeStatus(p, 'sw_edge'); if (n) this.sim.addStatus(p, p, 'sw_edge', 1e6, n); }
  private raise(v: number, p: Actor): void { this.edge = Math.min(EDGE.max, this.edge + v * (1 + (p.flags.edgeUp ?? 0))); }
  private get sip(): number { return EDGE.drink[Math.min(3, Math.floor(this.edge + 1e-6))]!; }
  /** 剑修每秒最多回几成：越残越多，剑势越高越多 */
  private rate(p: Actor): number { const k = p.life / p.maxLife; return this.sip * (DRINK.low + (DRINK.high - DRINK.low) * (1 - k)) * (1 + this.mastery / 2) * (p.flags.drink && k < 0.5 ? 1.5 : 1); }

  /** 站在 (x,z) 不动，马上要挨谁一下：看将落的招、贴身的抬手（最普通的劈抓连预警都没有）、飞来的箭矢 */
  private sharp(x: number, z: number, rad: number): Actor | undefined {
    const s = this.sim, R = rad + 0.35;
    return s.actors.find((a) => { const q = a.action; if (a.good || a.dead || a.hidden || !q?.ms || q.ms.telegraph || q.released) return false; const left = ((q.def.timeline[0]?.at ?? 0) - q.t) / q.rate, d = hyp(x - a.x, z - a.z); return left < RIPOSTE.see && d < Math.min(4, q.ms.range[1]) + a.radius + R && (d < a.radius + R || Math.abs(angDiff(a.facing, dirOf(x - a.x, z - a.z))) < 1.2); })
      ?? s.telegraphs.find((t) => !t.src.good && !t.dead && t.time - t.t < RIPOSTE.see && inShape(t.shape, t.x + dx(t.dir) * t.forward, t.z + dz(t.dir) * t.forward, t.dir, x, z, R))?.src
      ?? s.projectiles.find((q) => { if (q.ctx.src.good || q.dead || q.def.lob || q.def.sky || q.speed <= 0) return false; const u = (x - q.x) * dx(q.dir) + (z - q.z) * dz(q.dir); return u > -0.5 && u < q.speed * RIPOSTE.see * 0.7 && Math.abs((x - q.x) * dz(q.dir) - (z - q.z) * dx(q.dir)) < R + q.radius; })?.ctx.src;
  }
  /** 体修·让招：红圈罩到过你，落下时人已挪到圈外，金纹涨两格，slip 秒内金刚震都带足护盾。只认自己走开和身法（own），普攻冲近、出招前移、被推开、原地没动、圈自己打空都不算 */
  private slip(p: Actor): void {
    const s = this.sim, inn = (g: Telegraph): boolean => inShape(g.shape, g.x, g.z, g.dir, p.x, p.z, p.radius) && !g.holes?.some((h) => hyp(h.x - p.x, h.z - p.z) < h.r);
    const r = p.action, own = (!r || r.skill?.category === 'mobility') && Math.hypot(p.kx, p.kz) < 0.5 ? hyp(p.x - this.lx, p.z - this.lz) : 0; this.lx = p.x; this.lz = p.z; for (const a of this.under.values()) a.own += own;
    for (const g of s.telegraphs) if (!g.src.good && !g.quiet && !this.under.has(g) && inn(g)) this.under.set(g, { x: p.x, z: p.z, own: 0 });
    let ok = false; for (const [g, at] of this.under) if (g.dead) { this.under.delete(g); if (g.t >= g.time && !g.src.dead && !p.dead && !inn(g) && at.own >= RECOIL.slipMove && hyp(p.x - at.x, p.z - at.z) >= RECOIL.slipMove) ok = true; }
    if (!ok) return; if ((p.status('mo_slip')?.t ?? 0) < RECOIL.slip - 1) s.bus.emit('fx', { id: 'mo_slip', x: p.x, z: p.z, y: 0, dir: p.facing, scale: 1, actor: p.id }); s.count('slip'); s.addStatus(p, p, 'mo_slip', RECOIL.slip); this.gain(RECOIL.slipGain);
  }
  /** 识破：剑势满、四周慢、下一招必定暴击 */
  private ready(p: Actor): void {
    const s = this.sim; this.sawAt = s.time; this.edge = EDGE.max; this.idle = 0; p.invuln = Math.max(p.invuln, RIPOSTE.safe); s.hush(RIPOSTE.slow, RIPOSTE.time); s.addStatus(p, p, 'sw_riposte', RIPOSTE.keep); s.count('riposte_ready'); s.bus.emit('fx', { id: 'riposte_ready', x: p.x, z: p.z, y: 0, dir: p.facing, scale: 1, actor: p.id });
    const back = p.flags.shiftBack ?? 0, l = s.hero.slots[SLOT.guard]; if (back && l) s.reduceCooldown(l.skill, back, 0, false);
  }
  /** 识破后的那一招：第一下命中时兑现，同一次出手的每一剑都必定暴击 */
  sure(c: Ctx, t: Actor): boolean {
    const s = this.sim, p = s.player, g = c.gained as Ctx['gained'] & { sure?: boolean }; if (c.src !== p || s.hero.cls !== 'sword') return false; if (g.sure) return true;
    if (c.depth > 0 || c.zone || !p.status('sw_riposte') || !c.tags.some((k) => k === 'primary' || k === 'core' || k === 'ultimate')) return false;
    g.sure = true; s.removeStatus(p, 'sw_riposte'); s.count('riposte'); s.bus.emit('fx', { id: 'riposte', x: t.x, z: t.z, y: 0, dir: hyp(t.x - p.x, t.z - p.z) > 0.1 ? dirOf(t.x - p.x, t.z - p.z) : p.facing, scale: 1, actor: 0 }); return true;
  }
  /** 剑修专精也磨利花剑意的招和绝技 */
  keen(tags: readonly string[]): number { return this.sim.hero.cls === 'sword' && (tags.includes('core') || tags.includes('ultimate')) ? 1 + DRINK.edge * this.mastery : 1; }

  /** 主角亲手打中一下（combo 为这次出手的第几个） */
  hit(c: Ctx, t: Actor, dealt: number, combo: number): void {
    const s = this.sim, p = s.player; if (c.src !== p || c.depth > 0) return;
    if (s.hero.cls === 'monk') { if (combo === 0 && c.tags.includes('melee')) this.gain(RECOIL.melee * (p.flags.feast ? 2 : 1)); return; }
    if (s.hero.cls !== 'sword') return;
    const big = c.tags.includes('ultimate') ? DRINK.ult : c.tags.includes('core') ? DRINK.core : 0; if (this.idle > DRINK.stop) this.fuel = 0; this.idle = 0; if (combo === 0 && !c.zone) this.raise(c.tags.includes('ultimate') ? EDGE.ultimate : big ? EDGE.core : EDGE.primary, p);
    if (big) { // 花了剑意或势的招，一次出手回一口，打中几个都一样
      const g = c.gained as Ctx['gained'] & { drunk?: boolean }; if (g.drunk || c.zone || s.time - this.bigAt < DRINK.gap) return; g.drunk = true; this.bigAt = s.time;
      const v = this.pour(p, p.maxLife * big * this.sip * (1 + this.mastery) * (p.life < p.maxLife * 0.5 ? 2 : 1)); if (v > 0) { s.bus.emit('heal', { target: p.id, amount: v, x: p.x, z: p.z, source: 'drink' }); this.thread(t, big > DRINK.core ? 2.2 : 1.4); } return;
    }
    const base = p.stats.get('weaponDamage'), v = Math.min(this.fuel, (dealt / Math.max(1, base)) * DRINK.per * (1 + 1.5 * (1 - p.life / p.maxLife)) * (1 + this.mastery)); if (v <= 0) return;
    this.fuel -= v; const got = this.pour(p, v * p.maxLife); if (got <= 0) return; if (this.shown <= 0) this.showT = 0.6; this.shown += got; if (s.time - this.threadAt > 0.2) this.thread(t, 0.6);
  }
  private pour(p: Actor, v: number): number { const b = p.life; this.sim.heal(p, v, 'drink', true); return p.life - b; }
  private thread(t: Actor, k: number): void { this.threadAt = this.sim.time; this.sim.bus.emit('fx', { id: 'drink', x: t.x, z: t.z, y: 0, dir: 0, scale: k, actor: this.sim.player.id }); }

  /** 主角挨了一下：剑修掉一段剑势；体修攒反震，亲手开的护身顶住重招当场攒满 */
  hurt(i: DmgInfo, part: number): void {
    const s = this.sim;
    if (s.hero.cls === 'sword') { if (i.dot || part < EDGE.big || this.edge <= 0 || s.time < this.lostAt + EDGE.gap) return; this.lostAt = s.time; const k = s.player.flags.edgeKeep ?? 0; if (k && s.time >= this.keepAt + k) { this.keepAt = s.time; return; } this.edge = Math.max(0, this.edge - 1); return; }
    if (s.hero.cls !== 'monk') return;
    if (!i.dot && !this.blocked && (i.weight === 'heavy' || i.weight === 'massive') && guarded(s)) { this.blocked = true; this.gauge = 100; return; }
    this.gain(Math.min(RECOIL.one, (i.dot ? 0 : RECOIL.hurt) + part * RECOIL.per));
  }
  /** 攒反震：每秒有上限，被一大群围着也不会连着震 */
  gain(v: number): void { if (this.sim.hero.cls !== 'monk') return; v = Math.min(v, this.rateLeft); this.rateLeft -= v; this.gauge = Math.min(100, this.gauge + v); }
  private quake(p: Actor): void {
    const s = this.sim, m = this.mastery; this.gauge = 0; this.readyAt = s.time + RECOIL.cd; s.count('vajra');
    // 力道摊给震到的人：人越少，每个挨得越重，但总伤害始终是人多更高。二十级起逐级加，四十级封顶
    const n = Math.max(1, s.enemiesIn(p, p.x, p.z, RECOIL.r).length), solo = 1 + (RECOIL.solo * Math.min(20, Math.max(0, p.level - 20))) / Math.sqrt(n);
    const d: DamageSpec = { coef: RECOIL.coef * solo * (1 + RECOIL.mast * m) * (1 + (p.flags.vajraUp ?? 0)), element: 'holy', weight: 'heavy', knock: 3.2, boss: RECOIL.boss };
    const l: Effect[] = [{ kind: 'fx', id: 'vajra', anchor: 'self', scale: RECOIL.r }, { kind: 'strike', anchor: 'self', shape: { kind: 'circle', r: RECOIL.r }, damage: d }, { kind: 'shield', pct: (p.status('mo_slip') ? RECOIL.shield : Math.min(RECOIL.shield, RECOIL.lone + RECOIL.more * (n - 1))) * (1 + RECOIL.wall * m), duration: 4 }, { kind: 'resource', amount: RECOIL.rage }, { kind: 'shake', strength: 0.35 }];
    runEffects(s, l, { src: p, skill: 'vajra', tags: ['melee'], x: p.x, z: p.z, dir: p.facing, aimX: p.x, aimZ: p.z, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } });
  }

  /** 符修（或他的纸人）刚给敌人添了一种状态：数一数，满三种就引爆 */
  cursed(src: Actor, t: Actor, id: string): void {
    const s = this.sim, p = s.player; if (s.hero.cls !== 'talisman' || t.good || !CURSE[id] || (src !== p && src.owner !== p.id)) return;
    t.hexK = 1 + HEX.mast * this.mastery; countHex(t); if (!t.status('ta_hex')) s.addStatus(p, t, 'ta_hex');
    if (t.hex < HEX.need || s.time < t.hexCd) return; t.hexCd = s.time + HEX.cd; s.bus.emit('fx', { id: 'hex_full', x: t.x, z: t.z, y: 0, dir: 0, scale: 1, actor: t.id }); s.after(HEX.show, () => this.burst(p, t));
  }
  private burst(p: Actor, t: Actor): void {
    const s = this.sim; if (t.dead || p.dead) return; s.count('hexburst'); s.bus.emit('fx', { id: 'hex_burst', x: t.x, z: t.z, y: 0, dir: 0, scale: 1.2, actor: t.id });
    let left = 0; for (const st of t.statuses) if (st.good && st.def.dot) left += mitigate(p, t, st.dps * st.stacks * st.t, st.def.dot.element, false);
    const up = (1 + HEX.mast * this.mastery) * (1 + (p.flags.hexUp ?? 0)), c: Ctx = { src: p, skill: 'hex', tags: [], x: t.x, z: t.z, dir: Math.atan2(t.x - p.x, t.z - p.z), aimX: t.x, aimZ: t.z, target: t, mult: 1, size: 1, depth: 2, gain: 0, gained: { n: 1 } };
    // 先结算再清咒：带着灼烧、感电死去的，照样触发那些「死时如何」的能力
    strike(s, c, t, { coef: HEX.burst * up, element: 'fire', weight: 'heavy', knock: 0.3 }); if (!t.dead && left > 0) damage(s, p, t, left * (1 + (p.flags.hexUp ?? 0)), { skill: 'hex', crit: false, element: 'fire', weight: 'medium', dir: 0, x: t.x, z: t.z, dot: true, blocked: false, combo: 1, byPlayer: true, depth: 2 }, 0.4);
    if (!t.dead) for (const st of [...t.statuses]) if (st.good && (CURSE[st.def.id] || st.def.id === 'ta_hex')) s.removeStatus(t, st.def.id); if (p.flags.hexZeal) s.addStatus(p, p, 'ta_zeal');
  }
}
/** 中咒的敌人出手轻几分；专精只加一半，免得堆到打不动人 */
export const hexOut = (a: Actor): number => (a.hex ? Math.max(0.6, 1 - HEX.out * a.hex * (1 + a.hexK) / 2) : 1);
/** 中咒的敌人多受几分 */
export const hexTake = (t: Actor): number => (t.hex ? HEX.take * t.hex * t.hexK : 0);
