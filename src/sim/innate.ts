import type { Actor, Ctx } from './actor';
import type { Sim } from './sim';
import { strike, type DmgInfo } from './combat';
import { stiffen } from './impact';
import { inShape, runEffects } from './effects';
import { FEAT, held, MIGHT } from './might';
import { fire } from './powers';
import { angDiff, dirOf, dx, dz, hyp } from '../core/math';

/** 键位次序与标签同名 */
const SLOTS = ['primary', 'core', 'ultimate', 'mobility'] as const;
/** 三派本命的全部数字。百分比都是气血上限的比例。 */
export const DRINK = { per: 0.01, low: 0.005, high: 0.015, stop: 2, core: 0.04, ult: 0.1, gap: 0.6, edge: 0.4, /** 剑势零到三级时，回血打几折 */ sip: [0.5, 0.65, 0.88, 1.25] as const };
/** 剑修·识破：敌招 see 秒内要落到身上时闪开，剑势直接三级，四周慢到 slow 倍 time 秒，身上无敌 safe 秒，keep 秒内下一招必定暴击、暴击伤害另加 crit；held 秒内算「顶住了」蓄势 */
export const RIPOSTE = { see: 0.65, keep: 2, crit: 3, slow: 0.25, time: 0.8, safe: 0.9, held: 0.9 };
/** 体修化境：挨的打有 flags.soak 成化成护盾，最多攒到气血 max 成，留 keep 秒 */
export const SOAK = { max: 0.2, keep: 4 };
/** 符修·碎符：冻住、定住的吃到火，自己受 coef、旁边 r 米内受 near，同一个敌人 gap 秒内只碎一次；energy 为一次攒多少能量 */
export const SHARD = { coef: 6, near: 3, r: 3, gap: 1, mast: 0.8, energy: 5, /** 连锁：风遁聚过的，chain 米内控着的一起碎；超过 free 个起，每多一个这一轮都重 each 成，至多 top 成 */ chain: 6, free: 2, each: 0.2, top: 0.8, /** 身边 alone 米内没有小怪时，落单的精英替连锁多吃 solo 成；头目要攒满寒意才碎一回，多吃 boss 倍，化境里和刚收势时按 formed 算（本就重），免得一波带走 */ /** 绝技落在冻住的身上，blast 米内一齐碎，各多重 big 成 */ blast: 7, big: 5, hot: 2, solo: 1.2, boss: 4, formed: -0.4, alone: 10, /** 散兵（room 米内同伙不过 mates 只）连中 full 张火符就贴满，自己碎；keep 秒没中就掉。头目另算寒意 */ full: 8, mates: 2, room: 6, keep: 3, /** 被风遁聚过的，tied 秒内冻上才算拴在一起；冻上以后再留 bound 秒等火 */ tied: 1.5, bound: 4 };
/** 符修·寒意：头目冻不住，该冻几秒就积几秒 × per，迟缓一次积 chill；满 full 僵直 time 秒，之后 rest 秒不再积；久不添 keep 秒后慢慢散 */
export const COLD = { full: 100, per: 20, chill: 6, time: 1.5, rest: 6, keep: 6, fade: 8 };
/** 体修·金身：挨的伤害（按原样算，不扣掉它自己挡的那份）记下来，到时或再按一次还给 r 米内：base + 每损失一条命 per，封顶 cap。cut 挡几成写在状态 mo_iron 里；soon 秒内再按不算，免得连按白放 */
export const GOLD = { r: 5.5, base: 8, per: 90, cap: 36, cut: 0.6, energy: 8, mast: 0.6, soon: 0.4, /** 挨了几下再自己按，重几成；等它到时自己散就没有 */ own: 2 };
/** 化境少了以后拉平三派：平时（不在化境）各多重几成 */
export const EVEN = { sword: 1.16, talisman: 1, monk: 1.22 };
/** 反震力随专精长几成 */
export const THORN = { mast: 0.6 };

/** 三派看家本事：剑修识破与饮血、符修碎符与寒意、体修金身。一级就有，挂在命中、挨打、加状态三处。攒级见 might.ts */
export class Innate {
  /** 剑修：还能回多少（每秒按上限添，停手清零） */
  private fuel = 0; private idle = 9; private bigAt = -9; private shown = 0; private showT = 0; private threadAt = -9;
  /** 剑修：上次识破的时刻 */ sawAt = -9;
  /** 剑修：上次看过的那记身法或移形 */
  private seen = 0; /** 剑修：识破的是谁的招，下一剑先找他算账 */ foe = 0;
  /** 体修：金身记下的伤害，几条命 */ stored = 0;
  constructor(private sim: Sim) {}
  reset(): void { this.took = 0; this.parried = false; this.stung = -9; this.fuel = 0; this.idle = 9; this.shown = 0; this.stored = 0; this.sawAt = this.until = this.lookAt = -9; }
  get mastery(): number { return this.sim.player.stats.get('mastery'); }

  tick(p: Actor, dt: number): void {
    const s = this.sim;
    if (s.hero.cls === 'sword') {
      const r0 = p.action; if (r0 && r0.uid !== this.seen) { this.seen = r0.uid; if (r0.skill?.tags.includes('dash') && (this.foe = this.sharp(this.sx, this.sz, p.radius)?.id ?? (s.time < this.until ? this.threat : 0))) this.ready(p); } this.looming();
      this.sx = p.x; this.sz = p.z; this.show(p);
      if ((this.idle += dt) > DRINK.stop) this.fuel = 0; else { const r = this.rate(p); this.fuel = Math.min(r, this.fuel + r * dt); }
      if (this.shown > 0 && (this.showT -= dt) <= 0) { s.bus.emit('heal', { target: p.id, amount: this.shown, x: p.x, z: p.z, source: 'drink' }); this.shown = 0; }
    } else if (s.hero.cls === 'talisman') { this.frozen(dt); const r = p.action; if (r && r.uid !== this.seen) { this.seen = r.uid; if (r.skill?.category === 'ultimate') s.after(0.25, () => this.blast(r.aimX, r.aimZ)); } this.show(p, 'ta_rings'); } else this.show(p, 'mo_zeal');
  }
  private sx = 0; private sz = 0;
  /** 气势有几级就挂几层，给身上的剑光、金焰看 */
  private show(p: Actor, id = 'sw_edge'): void { const n = this.sim.might.level, cur = p.status(id)?.stacks ?? 0; if (n === cur) return; if (cur) this.sim.removeStatus(p, id); if (n) this.sim.addStatus(p, p, id, 1e6, n); }
  private get sip(): number { return DRINK.sip[this.sim.might.level]!; }
  /** 剑修每秒最多回几成：越残越多，剑势越高越多 */
  private rate(p: Actor): number { const k = p.life / p.maxLife; return this.sip * (DRINK.low + (DRINK.high - DRINK.low) * (1 - k)) * (1 + this.mastery / 2) ; }

  /** 站在 (x,z) 不动，马上要挨谁一下：看将落的招、贴身的抬手（最普通的劈抓连预警都没有）、飞来的箭矢 */
  private sharp(x: number, z: number, rad: number): Actor | undefined {
    const s = this.sim, R = rad + 0.35;
    return s.actors.find((a) => { const q = a.action; if (a.good || a.dead || a.hidden || !q?.ms || q.ms.telegraph || q.released) return false; const left = ((q.def.timeline[0]?.at ?? 0) - q.t) / q.rate, d = hyp(x - a.x, z - a.z); return left < RIPOSTE.see && d < Math.min(4, q.ms.range[1]) + a.radius + R && (d < a.radius + R || Math.abs(angDiff(a.facing, dirOf(x - a.x, z - a.z))) < 1.2); })
      ?? s.telegraphs.find((t) => !t.src.good && !t.dead && t.time - t.t < RIPOSTE.see && inShape(t.shape, t.x + dx(t.dir) * t.forward, t.z + dz(t.dir) * t.forward, t.dir, x, z, R))?.src
      ?? s.projectiles.find((q) => { if (q.ctx.src.good || q.dead || q.def.lob || q.def.sky || q.speed <= 0) return false; const u = (x - q.x) * dx(q.dir) + (z - q.z) * dz(q.dir); return u > -0.5 && u < q.speed * RIPOSTE.see * 0.7 && Math.abs((x - q.x) * dz(q.dir) - (z - q.z) * dx(q.dir)) < R + q.radius; })?.ctx.src;
  }
  /** 识破：剑势三级、四周慢、下一招必定暴击 */
  private ready(p: Actor): void {
    const s = this.sim; this.sawAt = s.time; this.until = -9; s.might.feat(3, FEAT.saw); s.might.flourish(); p.invuln = Math.max(p.invuln, RIPOSTE.safe); s.hush(RIPOSTE.slow, RIPOSTE.time); s.addStatus(p, p, 'sw_riposte', RIPOSTE.keep); s.count('riposte_ready'); s.bus.emit('fx', { id: 'riposte_ready', x: p.x, z: p.z, y: 0, dir: p.facing, scale: 1, actor: p.id });
    if (p.flags.sawEnergy) s.addMomentum(p.flags.sawEnergy, true); fire(s, p, 'saw', { x: p.x, z: p.z });
  }
  /** 识破后的那一招：第一下命中时兑现，同一次出手的每一剑都必定暴击 */
  sure(c: Ctx, t: Actor): boolean {
    const s = this.sim, p = s.player, g = c.gained as Ctx['gained'] & { sure?: boolean }; if (c.src !== p || s.hero.cls !== 'sword') return false; if (g.sure) return true;
    if (c.depth > 0 || c.zone || !p.status('sw_riposte') || !c.tags.some((k) => k === 'primary' || k === 'core' || k === 'ultimate')) return false;
    g.sure = true; if (!c.tags.includes('primary')) s.might.feat(0, FEAT.cash); s.removeStatus(p, 'sw_riposte'); s.count('riposte'); s.bus.emit('fx', { id: 'riposte', x: t.x, z: t.z, y: 0, dir: hyp(t.x - p.x, t.z - p.z) > 0.1 ? dirOf(t.x - p.x, t.z - p.z) : p.facing, scale: 1, actor: 0 }); return true;
  }
  /** 气势倍率在这里乘，只乘一次；剑修专精另磨利战技和绝技 */
  keen(c: Ctx): number { return this.sim.might.of(c) * (this.sim.might.formT > 0 ? 1 : EVEN[this.sim.hero.cls]) * (this.sim.hero.cls === 'sword' && (c.tags.includes('core') || c.tags.includes('ultimate')) ? 1 + DRINK.edge * this.mastery : 1); }
  /** 站着不动马上要挨一下：提示玩家闪。一帧里可能问几次，隔 0.08 秒才重看 */
  looming(): boolean { const s = this.sim; if (s.time - this.lookAt > 0.08) { this.lookAt = s.time; const a = this.sharp(s.player.x, s.player.z, s.player.radius); if (a && s.hero.cls === 'sword' && s.time >= this.until) { this.until = s.time + RIPOSTE.see; this.threat = a.id; } this.loom = !!a; } return this.loom || s.time < this.until; }
  /** 剑修：看见敌招那一刻起，see 秒内闪都算识破——抬手再快的招，照着字按也来得及 */ private until = -9; private threat = 0;
  private lookAt = -9; private loom = false;

  /** 主角亲手打中一下（combo 为这次出手的第几个） */
  hit(c: Ctx, t: Actor, dealt: number, combo: number): void {
    const s = this.sim, p = s.player; if (c.src !== p || c.depth > 0) return;
    const slot = SLOTS.findIndex((k) => c.tags.includes(k)); if (slot >= 0) s.might.struck(c, t, slot, combo); if (s.hero.cls === 'talisman' && slot === 1 && combo > 0 && combo < FEAT.many) s.might.feat(0, FEAT.ice * this.poise); if (s.hero.cls === 'talisman' && slot === 0) this.paste(t); if (s.hero.cls !== 'sword') return;
    const big = c.tags.includes('ultimate') ? DRINK.ult : c.tags.includes('core') ? DRINK.core : 0; if (this.idle > DRINK.stop) this.fuel = 0; this.idle = 0;
    if (big) { // 战技与绝技，一次出手回一口，打中几个都一样
      const g = c.gained as Ctx['gained'] & { drunk?: boolean }; if (g.drunk || c.zone || s.time - this.bigAt < DRINK.gap) return; g.drunk = true; this.bigAt = s.time;
      const v = this.pour(p, p.maxLife * big * this.sip * (1 + this.mastery) * (p.life < p.maxLife * 0.5 ? 2 : 1)); if (v > 0) { s.bus.emit('heal', { target: p.id, amount: v, x: p.x, z: p.z, source: 'drink' }); this.thread(t, big > DRINK.core ? 2.2 : 1.4); } return;
    }
    const base = p.stats.get('weaponDamage'), v = Math.min(this.fuel, (dealt / Math.max(1, base)) * DRINK.per * (1 + 1.5 * (1 - p.life / p.maxLife)) * (1 + this.mastery)); if (v <= 0) return;
    this.fuel -= v; const got = this.pour(p, v * p.maxLife); if (got <= 0) return; if (this.shown <= 0) this.showT = 0.6; this.shown += got; if (s.time - this.threadAt > 0.2) this.thread(t, 0.6);
  }
  private pour(p: Actor, v: number): number { const b = p.life; this.sim.heal(p, v, 'drink', true); return p.life - b; }
  private thread(t: Actor, k: number): void { this.threadAt = this.sim.time; this.sim.bus.emit('fx', { id: 'drink', x: t.x, z: t.z, y: 0, dir: 0, scale: k, actor: this.sim.player.id }); }

  /** 上次挨打 */ private stung = -9; /** 符修刚挨过打，绝活只算 hurt 成：站得住脚才攒得快 */ private get poise(): number { return this.sim.time - this.stung < FEAT.calm ? FEAT.hurt : 1; }
  /** 主角挨了一下：体修涨战意，开着金身就记下来 */
  hurt(i: DmgInfo, part: number, by?: Actor): void {
    const s = this.sim, p = s.player; if (!i.dot && part > 0.01) this.stung = s.time; if (s.hero.cls !== 'monk') return; if (!i.dot && part > 0.004) { s.might.hurt(); if (p.flags.soak) { p.shield = Math.max(p.shield, Math.min(SOAK.max * p.maxLife, p.shield + part * p.flags.soak * p.maxLife)); p.shieldT = Math.max(p.shieldT, SOAK.keep); } }
    if (p.status('mo_iron')) { if (!i.dot) { this.took += by && (by.tier === 'boss' || by.boss) ? FEAT.hits : by?.elite ? 2 : 1; if (s.time - (s.control.recasts.get('mo_iron')?.from ?? -9) < FEAT.quick) this.parried = true; } this.stored += part / (1 - GOLD.cut); s.bus.emit('fx', { id: 'gold_spark', x: p.x, z: p.z, y: 1, dir: 0, scale: 1, actor: p.id }); }
  }
  /** 开着金身挨了几下 */ private took = 0; /** 刚开就顶住了一下 */ private parried = false;
  private fullness(v: number): number { return Math.min(1, Math.max(v / FEAT.life, this.took / FEAT.hits)); }
  /** 金身里挨够了，再按一次正好还回去 */
  get ripe(): boolean { return this.sim.hero.cls === 'monk' && !!this.sim.player.status('mo_iron') && this.sim.control.recasts.has('mo_iron') && this.fullness(this.stored) >= 1; }
  /** 体修·金身：把记下的还给四周。到时、再按一次都算 */
  release(least = 0, wide = 0): void {
    const s = this.sim, p = s.player, v = Math.max(least, this.stored), late = s.control.recasts.has('mo_iron'); /* 没自己再按，到时散的 */ this.stored = 0; s.control.recasts.delete('mo_iron'); if (p.dead || s.hero.cls !== 'monk') return; s.count('goldback');
    const big = s.might.level >= 3, r = (GOLD.r + (p.flags.goldWide ?? 0) + wide) * (big ? MIGHT.big : 1), coef = Math.min(GOLD.cap, GOLD.base + GOLD.per * v) * (1 + GOLD.mast * this.mastery) * (1 + (p.flags.goldUp ?? 0)) * (late || this.fullness(v) < 1 ? 1 : 1 + GOLD.own), k = Math.min(1, v / 0.3);
    runEffects(s, [{ kind: 'fx', id: 'vajra', anchor: 'self', scale: r * (0.8 + 0.3 * k) }, { kind: 'strike', anchor: 'self', shape: { kind: 'circle', r }, damage: { coef, element: 'holy', weight: big || k > 0.5 ? 'massive' : 'heavy', knock: 2.4 } }, { kind: 'momentum', amount: GOLD.energy }, { kind: 'shake', strength: 0.35 + 0.35 * k }], { src: p, skill: 'mo_iron', tags: ['melee', 'core'], x: p.x, z: p.z, dir: p.facing, aimX: p.x, aimZ: p.z, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } });
    s.might.turn(1); if (k > 0.08 || this.took > 2 || this.parried) s.might.feat(1, Math.max(FEAT.back * this.fullness(v) * (late ? FEAT.late : 1), this.parried ? FEAT.parry : 0)); this.took = 0; this.parried = false; if (k > 0.25 || big) s.might.flourish(); fire(s, p, 'release', { x: p.x, z: p.z, amount: v });
  }

  /** 符修刚给敌人添了一种状态：头目的迟缓积寒意 */
  cursed(src: Actor, t: Actor, id: string): void { if (id === 'freeze' && this.roped(t)) this.rope.set(t, this.sim.time + SHARD.bound); if (id === 'chill' && t.tier === 'boss' && !t.good && src === this.sim.player && this.sim.hero.cls === 'talisman') this.chill(t, COLD.chill); }
  /** 头目身上的寒意：k 攒了几成，rest 刚僵过、暂时不积。界面画头目条时读 */
  coldOf(t: Actor): { k: number; rest: boolean } { const m = t.ai?.mem; return { k: Math.min(1, (m?.cold ?? 0) / COLD.full), rest: this.sim.time < (m?.coldRest ?? -9) }; }
  /** 该冻住的落在头目身上：积寒意 */
  numb(src: Actor, t: Actor, sec: number): void { if (src === this.sim.player && this.sim.hero.cls === 'talisman' && t.tier === 'boss') this.chill(t, sec * COLD.per); }
  private chill(t: Actor, v: number): void { const m = t.ai?.mem; if (!m || this.sim.time < (m.coldRest ?? -9)) return; m.cold = Math.min(COLD.full, (m.cold ?? 0) + v); m.coldAt = this.sim.time; }
  /** 寒意满了就僵住；在空中、转阶段时先记着，落地再僵 */
  private frozen(dt: number): void {
    const s = this.sim; for (const t of s.actors) { const m = t.tier === 'boss' && !t.good && !t.dead ? t.ai?.mem : undefined; if (!m?.cold) continue;
      if (m.cold < COLD.full) { if (s.time - (m.coldAt ?? 0) > COLD.keep) m.cold = Math.max(0, m.cold - COLD.fade * dt); continue; }
      if (!stiffen(s, t, COLD.time)) continue; m.cold = 0; m.coldRest = s.time + COLD.rest; s.count('numb'); s.addStatus(s.player, t, 'ta_numb', COLD.time); s.bus.emit('fx', { id: 'frost_burst', x: t.x, z: t.z, y: 0, dir: 0, scale: 2.6, actor: t.id }); }
  }
  /** 这一下打得碎吗：冻住、定住、僵住的敌人吃到火或普攻（换成雷的普攻也算） */
  brittle(c: Ctx, t: Actor, el: string): boolean { return this.sim.hero.cls === 'talisman' && c.depth < 2 && (el === 'fire' || c.tags.includes('primary')) && this.sim.time >= t.hexCd && held(t); }
  /** 离火符贴在散兵身上，贴满了就能碎 */
  private stuck = new WeakMap<Actor, { n: number; at: number }>();
  private paste(t: Actor): void {
    const s = this.sim; if (t.dead || t.tier === 'boss' || held(t) || s.time < t.hexCd) return; const q = this.stuck.get(t), n = (q && s.time - q.at < SHARD.keep ? q.n : 0) + 1; if (n < SHARD.full) { this.stuck.set(t, { n, at: s.time }); return; }
    if (s.enemiesIn(s.player, t.x, t.z, SHARD.room).filter((o) => o !== t).length > SHARD.mates) return; this.stuck.delete(t); s.after(0.12, () => { if (!t.dead && !s.player.dead && s.time >= t.hexCd) { this.crack(t, true, t.elite || t.boss ? 1 + SHARD.solo : 1); s.addMomentum(SHARD.energy); } }); /* 自己碎的不涨气势：光按普攻仍到不了三级 */
  }
  /** 符修：风遁的符刚引动的地方，玄冰认它 */ knot: { x: number; z: number; until: number } | null = null;
  /** 被同一阵风聚到一起的，几秒内一碎全碎 */ private rope = new WeakMap<Actor, number>();
  tie(t: Actor): void { this.rope.set(t, this.sim.time + SHARD.tied); this.sim.might.feat(0, FEAT.tie * this.poise); }
  private roped(t: Actor): boolean { return (this.rope.get(t) ?? -1) > this.sim.time; }
  /** 玄冰也去炸的那张符：场上还没引动的、刚引动的，挑旁边怪多的 */
  rune(): { x: number; z: number } | null {
    const s = this.sim, l: { x: number; z: number }[] = s.zones.filter((z) => z.def.tag === 'ta_snare' && z.life > 0 && z.ctx.src === s.player); if (this.knot && this.knot.until > s.time) l.push(this.knot);
    let best: { x: number; z: number } | null = null, n = 0; for (const q of l) { const k = s.enemiesIn(s.player, q.x, q.z, 5).length; if (k > n) { n = k; best = q; } } return best;
  }
  /** 碎符：控着的敌人炸开，连旁边的一起伤；一起被风遁聚来的跟着全碎，一次碎得越多炸得越狠 */
  shatter(t: Actor): void {
    if (this.sim.player.dead) return; const s = this.sim, l = s.enemiesIn(s.player, t.x, t.z, SHARD.chain).filter((o) => o !== t && held(o) && s.time >= o.hexCd && this.roped(t) && this.roped(o)), n = l.length + 1, pack = s.enemiesIn(s.player, t.x, t.z, SHARD.chain).filter((o) => o === t || held(o)).length, solo = !l.length && (t.elite || !!t.boss || t.tier === 'miniboss' || t.tier === 'boss') && !s.enemiesIn(s.player, t.x, t.z, SHARD.alone).some((o) => o !== t && !o.elite && !o.boss), k = solo ? 1 + (t.tier !== 'boss' ? SHARD.solo : s.might.formT > 0 || s.might.spent ? SHARD.formed : SHARD.boss) : 1 + Math.min(SHARD.top, SHARD.each * Math.max(0, n - SHARD.free)); this.knot = null;
    if (n > SHARD.free) { s.count('hexchain'); s.bus.emit('fx', { id: 'hex_chain', x: t.x, z: t.z, y: 0, dir: 0, scale: n, actor: t.id }); }
    this.crack(t, true, k); for (const o of l) o.hexCd = s.time + SHARD.gap; l.forEach((o, i) => s.after(0.04 * (i + 1), () => { if (!o.dead && !s.player.dead) this.crack(o, true, k); })); this.after(t, solo ? FEAT.solo : pack > 1 ? FEAT.chain * Math.min(1, pack / FEAT.many) : FEAT.few); }
  /** 正冻着，或刚碎开不到 hot 秒，或头目的寒意过了三成 */
  chilled(t: Actor): boolean { return held(t) || this.sim.time - (this.iced.get(t) ?? -9) < SHARD.hot || (t.tier === 'boss' && this.coldOf(t).k >= 0.3); }
  private iced = new WeakMap<Actor, number>();
  /** 绝技一落，blast 米内冻着的、刚碎开的再碎一回，还比平常重：先冻后炸做全了 */
  private blast(x: number, z: number): void { const s = this.sim, l = s.enemiesIn(s.player, x, z, SHARD.blast).filter((t) => this.chilled(t)); if (s.player.dead || !l.length) return; for (const t of l) this.crack(t, false, 1 + SHARD.big); this.after(l[0]!, FEAT.boom); if (l.length > SHARD.free) { s.count('hexchain'); s.bus.emit('fx', { id: 'hex_chain', x: l[0]!.x, z: l[0]!.z, y: 0, dir: 0, scale: l.length, actor: l[0]!.id }); } }
  private after(t: Actor, q: number): void { this.sim.addMomentum(SHARD.energy); this.sim.might.feat(1, q * this.poise); this.sim.might.flourish(); fire(this.sim, this.sim.player, 'shatter', { x: t.x, z: t.z, target: t }); }
  /** 化境：r 米内人人挨一道雷，控着的一起碎开；一次碎多少个都只算一回 */
  thunder(r: number, coef: number): void {
    const s = this.sim, p = s.player; if (p.dead) return; let one: Actor | null = null; s.bus.emit('fx', { id: 'storm_all', x: p.x, z: p.z, y: 0, dir: p.facing, scale: r, actor: p.id });
    for (const t of s.enemiesIn(p, p.x, p.z, r)) { s.bus.emit('fx', { id: 'storm_bolt', x: t.x, z: t.z, y: 0, dir: 0, scale: 1.6, actor: t.id }); if (held(t)) { one ??= t; this.crack(t, false); } if (!t.dead) strike(s, { src: p, skill: 'ta_frost', tags: ['core'], x: t.x, z: t.z, dir: 0, aimX: t.x, aimZ: t.z, target: t, mult: 1, size: 1, depth: 2, gain: 0, gained: { n: 1 } }, t, { coef, element: 'lightning', weight: 'heavy', knock: 0.5 }); }
    if (one) { s.addMomentum(SHARD.energy); s.might.flourish(); fire(s, p, 'shatter', { x: one.x, z: one.z, target: one }); }
  }
  private crack(t: Actor, near = true, k = 1): void {
    const s = this.sim, p = s.player; t.hexCd = s.time + SHARD.gap; s.count('hexburst'); s.bus.emit('fx', { id: 'hex_burst', x: t.x, z: t.z, y: 0, dir: 0, scale: 1.2, actor: t.id });
    const up = k * (1 + SHARD.mast * this.mastery) * (1 + (p.flags.hexUp ?? 0)), c = (): Ctx => ({ src: p, skill: 'hex', tags: [], x: t.x, z: t.z, dir: Math.atan2(t.x - p.x, t.z - p.z), aimX: t.x, aimZ: t.z, target: t, mult: 1, size: 1, depth: 2, gain: 0, gained: { n: 1 } });
    if (held(t)) this.iced.set(t, s.time);
    for (const id of ['freeze', 'ta_bind', 'ta_numb', 'ta_snag']) if (!t.dead && t.status(id)) s.removeStatus(t, id);
    if (!t.dead) strike(s, c(), t, { coef: SHARD.coef * up, element: 'fire', weight: 'heavy', knock: 0.3 }); if (near) for (const o of s.enemiesIn(p, t.x, t.z, SHARD.r + (p.flags.hexWide ?? 0))) if (o !== t) strike(s, c(), o, { coef: SHARD.near * up, element: 'fire', weight: 'medium', knock: 0 });
  }
}
