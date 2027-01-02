import type { ClassId } from '../data/types';
import { ENERGY } from '../data/curves';
import type { Actor, Ctx } from './actor';
import { ablaze, inRed } from './aim';
import { cdOf, skillDef, SLOT } from './hero';
import { runEffects } from './effects';
import { fire } from './powers';
import type { Sim } from './sim';

/** 三派气势：都是 0–3 级、同一把倍率尺，到顶还有化境一档 form。怎么攒各派不同，倍率只在 strike 里乘这一次（见 Might.of）。
 *  hold 停手几秒掉一级；big 三级时战技、绝技的范围放大几倍 */
export const MIGHT = { mult: [1, 1.4, 2, 3] as const, form: 12, hold: 3, big: 1.25 };
/** 剑修·剑势：换了键打中涨 swap 级，同一个键连着打中涨 same 级、至多到二级，也留不住三级（一次出手只算一次）；识破一步到顶 */
export const EDGE = { swap: 0.4, same: 0.13 };
/** 符修·符阵：换了键打中涨 swap 级，同一个键涨 same，至多到二级；打在冻住、定住的身上不论哪个键都算换了键，再乘 held */
export const ARRAY = { swap: 0.4, held: 1.6, same: 0.11 };
/** 体修·战意：r 米内小怪算 trash 点、精英 elite、头目 boss；打中一次 hit 点（单靠打至多 hits 点）、撞到一个 ram 点、挨一下 hurt 点、开着金身挨一下 iron 点，这部分至多 more 点，每秒散 fade 点。到 at 两个数分别为一二级；涨得再快每秒也只涨 rise 级。
 *  被围、只用拳头至多到二级，三级要自己挣：换着键连打（每换一次 swap 级）、金身反击、一冲撞中 many 个。到了三级光出拳留不住 */
export const ZEAL = { r: 6, trash: 1, elite: 4, boss: 8, hit: 0.5, hits: 2.2, ram: 1, hurt: 1, iron: 4, more: 8, fade: 0.6, at: [4, 7] as const, rise: 0.75, swap: 0.55, many: 3, /** 三级后换一次键折几级注外圈 */ turn: 0.7 };

/** 化境：三级之后接着打组合，外圈注满就变身。name 名字，status 变身期间挂在身上的状态——四招换成什么样写在它的 power.skills 里，样子写在它的 fx 里 */
export interface FormDef { name: string; status: string }
/** 哪派已经有化境；没有的那派外圈不出现、也注不进 */
export const FORMS: Partial<Record<ClassId, FormDef>> = { sword: { name: '万剑随身', status: 'form_sword' }, talisman: { name: '雷火天师', status: 'form_talisman' }, monk: { name: '金刚法相', status: 'form_avatar' } };
/** lv 几级解锁，解锁那一下外圈送满；fill 换键每涨一级的量折成外圈几成（二级时只折一半），换键连打的稳当收入；saw 一记十足的本派绝活注几成，不到二级时减半，gap 秒内几件加起来至多算十足的一记（各派几成十足见 FEAT）；time 变身几秒，每个漂亮动作 add 秒、最长 max 秒；一口气打倒 kills 只也算一个；leak 停手时外圈每秒退几成；after 收势后落回几级；收势后 rest 秒回气：换键只注 tired 成，绝活注 worn 成；赶路时回气快三倍 */
export const FORM = { lv: 6, fill: 0.035, saw: 0.8, gap: 6, time: 6, add: 1, max: 8, kills: 5, leak: 0.04, after: 2, rest: 12, tired: 0.12, worn: 0.5 };
/** 各样绝活算几成十足，乱按碰上的只值零头。剑修：识破 saw，识破后拿战技或绝技兑现 cash；符修：碎一只 few，连碎 chain（两只起，满 many 只才足），一次冻住几只从第二只起每只 ice，风遁的符每聚住一只 tie，落单的精英头目 solo，绝技落在正冻着或刚碎开的身上 boom，calm 秒内挨过打的只算 hurt 成；体修：挨够 hits 下（精英一下顶两下，头目一下就够）或 life 条命自己再按一次 back，到时自己散的打 late 折，开金身后 quick 秒内就顶住一下 parry，一冲撞中多个 ram */
export const FEAT = { saw: 0.03, cash: 0.35, few: 0.08, ice: 0.16, tie: 0.04, chain: 0.5, many: 5, solo: 0.12, boom: 1, calm: 2, hurt: 0.3, back: 0.65, hits: 3, life: 0.15, late: 0.1, quick: 0.7, parry: 0.25, ram: 0.02 };
/** 一波打完去找下一波：没在交手、r 米内也没人了，气势和外圈原样留 keep 秒，之后外圈每秒退 leak 成、气势照旧一级一级掉 */
export const MARCH = { r: 9, keep: 7, leak: 0.1 };
/** 进场：慢放 slow 倍 time 秒，r 米内全震退 push 米；收势余波 out 米震退 back 米 */
const SHOW = { slow: 0.25, time: 0.5, r: 9, push: 4.5, out: 7, back: 2.5 };
const NAME: Record<ClassId, string> = { sword: '剑势', talisman: '符阵', monk: '战意' }, NUM = ['', '一', '二', '三'] as const;

/** 现在特别该做的一件事。slot 哪个键，-1 为不按键；why：walk 走出红圈，break 打散蓄势，dodge 敌招要落了快闪，hold 开金身硬扛，sure 识破后必暴击，shatter 冻住了用火碎，burst 放绝技，freeze 先冻住再炸，gather 先把怪聚成一团，up 换这一招涨势，back 金身挨够了再按一次还回去，out 被吞进肚里，打疼它才出得来 */
export interface Hint { slot: number; why: 'walk' | 'break' | 'dodge' | 'hold' | 'sure' | 'shatter' | 'burst' | 'freeze' | 'gather' | 'up' | 'back' | 'out' }
/** 界面要的全在这里，三派共用，手机版同一份。 */
export interface Gauge {
  /** 剑势 / 符阵 / 战意；变身时是化境的名字 */ name: string; level: number; /** “剑势·三”；零级只有名字 */ title: string; mult: number;
  /** 离下一级走了多少 0–1；到顶为 1 */ next: number; /** 还剩多久会掉一级 1–0；没东西可掉为 0 */ left: number;
  /** 外圈注了几成 0–1；这派还没有化境时为 -1 */ over: number; /** 收势后正在回气，换键注得慢 */ rest: boolean; /** 变身还剩几秒；没变身为 null */ form: { left: number; of: number } | null; hint: Hint | null;
}
/** 三派打对打法时，相对面板的平均倍率（给秘境估难度用）。数字由 tools/sim/styles.ts 量出来，改了三派的强弱要重量 */
export const playK = (sim: Sim): { damage: number; toughness: number } => ({ damage: { sword: 1.8, talisman: 1.8, monk: 1.8 }[sim.hero.cls], toughness: 1 });
type Shared = Ctx['gained'] & { /** 这次出手锁定的倍率 */ might?: number };

export class Might {
  /** 0–3，可带小数 */ v = 0; private idle = 0; private last = -1; private seen: object | null = null; /** 体修：打出来、挨出来的那份点数 */ private more = 0;
  /** 外圈 0–1 */ over = 0; /** 变身还剩几秒，0 没变身 */ formT = 0; private of0 = 1; /** 这回变身已过几秒：从头算起有上限，续不成没完没了 */ private ran = 0; private fell = 0; /** 没人可打已有几秒 */ private calm = 0; /** 收势后还有几秒回气 */ private weary = 0; private featAt = -9; /** 这一段里已经注了几成 */ private fed = 0;
  constructor(private sim: Sim) {}
  /** keep 换区：外圈攒下的带过去，别的从头来 */
  reset(keep = false): void { const had = keep && this.formT <= 0 ? this.over : 0; this.calm = this.weary = 0; this.v = this.idle = this.more = this.over = this.fell = 0; this.last = -1; this.seen = null; if (this.formT > 0) this.leave(true); this.v = 0; this.over = had; }
  get level(): number { return Math.min(3, Math.floor(this.v + 1e-6)); }
  get form(): FormDef | null { return this.formT > 0 ? FORMS[this.sim.hero.cls] ?? null : null; }
  /** 刚收势两秒内 */ get spent(): boolean { return this.weary > FORM.rest - 2; }
  get mult(): number { return this.formT > 0 ? MIGHT.form : MIGHT.mult[this.level]!; }
  /** 主角这一下乘几倍。同一次出手从头到尾按第一下的倍率算，多段招不会打到一半变轻 */
  of(c: Ctx): number { if (c.depth > 0 || c.zone) return this.mult; const g = c.gained as Shared; return (g.might ??= this.mult); }
  /** 涨 v 级；到了顶，余下的注进外圈 */
  add(v: number): void {
    const b = this.level; this.idle = 0; if (this.formT > 0) return; v *= 1 + (this.sim.player.flags.mightUp ?? 0);
    const spill = this.v + v - 3; this.v = Math.min(3, this.v + v); if (this.level > b) this.rang(); if (b >= 2) this.pour((b >= 3 ? Math.max(0, spill) : v * 0.5) * FORM.fill);
  }
  /** 直接到三级，外圈不动 */
  top(): void { const b = this.level; this.idle = 0; if (this.formT > 0) return; this.v = 3; if (b < 3) this.rang(); }
  /** 本派绝活：涨 v 级；外圈按 q 成十足注，gap 秒里几件合起来至多一记 */
  feat(v: number, q = 1): void { const b = this.level, s = this.sim; if (this.formT > 0) return; if (b < 3 && v) this.add(v); this.idle = 0; if (s.time - this.featAt >= FORM.gap) { this.featAt = s.time; this.fed = 0; } q = Math.min(q, 1 - this.fed); this.fed += q; if (q > 0) this.pour(FORM.saw * q * (b < 2 ? 0.5 : 1), true); }
  private rang(): void { const p = this.sim.player; this.sim.count('might:' + this.level); this.sim.bus.emit('fx', { id: 'might_up', x: p.x, z: p.z, y: 0, dir: p.facing, scale: this.level, actor: p.id }); }

  // ───── 化境 ─────
  /** 这个人有化境了吗 */
  get open(): boolean { return !!FORMS[this.sim.hero.cls] && this.sim.hero.level >= FORM.lv; }
  /** 刚到解锁的等级：外圈送满，接着打中一下就变身 */
  unlock(): void { const s = this.sim, p = s.player; s.hero.stats.form_gift = 1; this.over = 1; s.bus.emit('fx', { id: 'form_open', x: p.x, z: p.z, y: 0, dir: p.facing, scale: 1, actor: p.id }); }
  private pour(k: number, feat = false): void { if (!this.open || this.formT > 0) return; this.over = Math.min(1, this.over + k * (this.weary > 0 ? feat ? FORM.worn : FORM.tired : 1)); if (this.over >= 1) this.enter(); }
  enter(): void {
    const s = this.sim, p = s.player, F = FORMS[s.hero.cls]; if (!F || p.dead || (s.hero.stats.form_gift && !s.enemiesIn(p, p.x, p.z, 8).some((t) => t.life > 0))) return; /* 解锁送的那一次：八米内没有活敌就先存着 */ this.over = 0; delete s.hero.stats.form_gift; this.fell = this.ran = 0; this.v = 3; this.formT = this.of0 = FORM.time + (p.flags.formLong ?? 0); s.addStatus(p, p, F.status, FORM.max * 99); s.count('form'); s.bus.emit('player:form', { on: true, name: F.name }); s.slowmo(SHOW.slow, SHOW.time); this.wave('on', SHOW.r, SHOW.push); fire(s, p, 'form', { x: p.x, z: p.z });
  }
  /** 进出场的一圈劲风，只推不伤 */
  private wave(k: 'on' | 'off', r: number, dist: number): void { const s = this.sim, p = s.player; s.bus.emit('fx', { id: `form_${k}_${s.hero.cls}`, x: p.x, z: p.z, y: 0, dir: p.facing, scale: r, actor: p.id }); const c: Ctx = { src: p, skill: 'form', tags: [], x: p.x, z: p.z, dir: p.facing, aimX: p.x, aimZ: p.z, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } }; runEffects(s, [{ kind: 'knock', shape: { kind: 'circle', r }, dist, dir: 'away' }, { kind: 'shake', strength: k === 'on' ? 0.9 : 0.35 }], c); }
  /** 漂亮动作：变身中续一秒 */
  flourish(): void { if (this.formT <= 0) return; this.formT = Math.min(FORM.max + (this.sim.player.flags.formLong ?? 0) - this.ran, this.formT + FORM.add); this.of0 = Math.max(this.of0, this.formT); this.sim.count('form_more'); }
  /** 又倒下一只 */
  felled(): void { if (this.formT > 0 && ++this.fell >= FORM.kills) { this.fell = 0; this.flourish(); } }
  /** quiet 换区、换人、倒下时收场，不放余波 */
  private leave(quiet = false): void { const s = this.sim, F = FORMS[s.hero.cls]; this.formT = 0; this.over = 0; this.v = Math.min(this.v, FORM.after); this.idle = 0; this.weary = FORM.rest + (s.player.flags.formLong ?? 0); if (!F) return; s.removeStatus(s.player, F.status); s.bus.emit('player:form', { on: false, name: F.name }); s.bus.emit('fx', { id: 'form_end', x: s.player.x, z: s.player.z, y: 0, dir: s.player.facing, scale: 1, actor: s.player.id }); if (!quiet) this.wave('off', SHOW.out, SHOW.back); if (!quiet) fire(s, s.player, 'formEnd', { x: s.player.x, z: s.player.z }); }

  tick(p: Actor, dt: number): void {
    if (p.dead) { this.reset(); return; } const s = this.sim, hold = MIGHT.hold + (p.flags.mightHold ?? 0);
    if (this.formT > 0) { this.v = 3; this.idle = 0; this.ran += dt; if ((this.formT -= dt) <= 0) this.leave(); return; }
    this.calm = s.combatT < 2 && !s.enemiesIn(p, p.x, p.z, MARCH.r).some((t) => !t.hidden) ? this.calm + dt : 0; if (this.weary > 0) this.weary -= this.calm > 0 ? dt * 4 : dt; if (this.calm > 0 && this.calm < MARCH.keep) { this.idle = 0; if (s.hero.stats.form_gift) this.over = 1; return; }
    this.idle += dt; if (this.idle > (this.calm > 0 ? 1.2 : 2.5) && this.over > 0) this.over = Math.max(0, this.over - (this.calm > 0 ? MARCH.leak : FORM.leak) * dt);
    if (s.hero.stats.form_gift) this.over = 1; /* 解锁送的那一圈不退 */
    if (s.hero.cls === 'monk' && this.crowd(p, dt, hold)) return; // 只有停手、脱离才掉，一次一级；挨打不掉
    if (this.v > 0 && this.idle > hold) { this.idle = 0; this.v = Math.max(0, Math.ceil(this.v - 1e-6) - 1); }
  }
  /** 体修：数一数四周有谁。还撑得住现在这一级就返回真 */
  private crowd(p: Actor, dt: number, hold: number): boolean {
    const s = this.sim; let n = this.more; this.more = Math.max(0, this.more - ZEAL.fade * dt);
    for (const t of s.enemiesIn(p, p.x, p.z, ZEAL.r)) if (!t.hidden && t.def?.ai.brain !== 'inert') n += t.tier === 'boss' ? ZEAL.boss : t.elite ? ZEAL.elite : ZEAL.trash;
    const [a, b] = ZEAL.at, to = n < a ? n / a : n < b ? 1 + (n - a) / (b - a) : 2;
    if (to > this.v) { const l = this.level; this.v = Math.min(to, this.v + ZEAL.rise * dt * (1 + (p.flags.mightUp ?? 0))); if (this.level > l) this.rang(); }
    if (to < this.level) return false; if (this.v > 0) this.idle = Math.min(this.idle, 1.3); return true;
  }
  /** 体修挨了一下 */
  hurt(): void { this.more = Math.min(ZEAL.more, this.more + (this.sim.player.status('mo_iron') ? ZEAL.iron : ZEAL.hurt)); }
  /** 体修换着键打：一路涨，三级后注外圈。金身反击不算亲手打中，由它自己报 */
  turn(slot: number): void { if (slot !== this.last) this.add(this.level >= 3 ? ZEAL.turn : ZEAL.swap); else if (this.level < 3) this.idle = 0; this.last = slot; }
  /** 亲手打中：slot 为哪个键，combo 为这次出手打中的第几个 */
  struck(c: Ctx, t: Actor, slot: number, combo: number): void {
    const cls = this.sim.hero.cls; if (this.sim.hero.stats.form_gift && this.formT <= 0 && this.open) { this.enter(); if (this.formT > 0) return; }
    if (cls === 'monk') { if (slot === SLOT.mobility) { this.more = Math.min(ZEAL.more, this.more + ZEAL.ram); if (combo === ZEAL.many - 1) this.feat(1, FEAT.ram); } else if (!combo && this.more < ZEAL.hits) this.more = Math.min(ZEAL.hits, this.more + ZEAL.hit); if (!c.zone && this.seen !== c.gained) { this.seen = c.gained; this.turn(slot); } return; }
    if (c.zone || this.seen === c.gained) return; this.seen = c.gained; const ice = cls === 'talisman' && held(t), fresh = ice || slot !== this.last, K = cls === 'talisman' ? ARRAY : EDGE; this.last = slot;
    if (fresh) return this.add(K.swap * (ice ? ARRAY.held : 1)); // 换着键打，一路到三级，满了注外圈
    if (this.v < 2) this.add(Math.min(K.same, 2 - this.v)); else if (this.level < 3) this.idle = 0; // 老按一个键：至多二级，三级照样会掉
  }
  /** 给玩家看的提示：只说此刻真能做、又特别该做的；平平常常接着打，就什么都不说。保命 > 打散 > 兑现 > 攒 */
  private hint(): Hint | null {
    const s = this.sim, h = s.hero, p = s.player; if (p.dead || s.cine || s.combatT <= 0) return null; const { primary: P, core: C, ultimate: U, mobility: M } = SLOT, monk = h.cls === 'monk', last = this.last;
    const cds = (i: number): number => { const l = h.slots[i]; return !l ? 0 : i === U ? +(h.momentum >= ENERGY.max) : cdOf(s, l.skill).charges; }, near = new Map<number, Actor[]>(), foes = (r: number): Actor[] => { let l = near.get(r); if (!l) near.set(r, (l = s.enemiesIn(p, p.x, p.z, r).filter((a) => !a.hidden))); return l; };
    if (p.flags.swallowed) return { slot: P, why: 'out' };
    if (cds(C) || cds(U)) for (const a of foes(14)) if (a.flags.braced && a.action) { const d = Math.hypot(a.x - p.x, a.z - p.z) - a.radius, to = (i: number): boolean => cds(i) > 0 && d < (monk ? 5.5 : skillDef(s, h.slots[i]!.skill).range); if (to(C)) return { slot: C, why: 'break' }; if (to(U)) return { slot: U, why: 'break' }; }
    if (p.invuln <= 0.05 && !p.status('mo_iron')) {
      const red = inRed(s, p.x, p.z), loom = s.innate.looming();
      if (monk && loom && cds(C)) return { slot: C, why: 'hold' };
      if (loom && cds(M) && (red || (h.cls === 'sword' && !p.status('sw_riposte')))) return { slot: M, why: 'dodge' };
      if ((red && !cds(M) && !(monk && cds(C))) || ablaze(s, p.x, p.z)) return { slot: -1, why: 'walk' };
    }
    if (s.innate.ripe && !s.innate.looming()) return { slot: C, why: 'back' };
    if (!foes(13).length) return null; const full = this.level >= 3;
    if (p.status('sw_riposte')) { if (cds(U)) return { slot: U, why: 'sure' }; if (cds(C) && foes(9).length) return { slot: C, why: 'sure' }; }
    const talisman = h.cls === 'talisman'; if (talisman && this.knotted()) return { slot: C, why: 'freeze' };
    if (talisman && cds(U) && this.iced) return { slot: U, why: 'burst' };
    if (talisman && foes(13).some(held)) return { slot: P, why: 'shatter' };
    if (cds(U) && full && !talisman && foes(9).length) return { slot: U, why: 'burst' };
    if (talisman) { if (this.herd()) return { slot: M, why: 'gather' }; if (cds(C) && foes(5).length) return { slot: C, why: 'freeze' }; if (this.spare() && foes(6).length || cds(C) && cds(M) && foes(11).length && p.life > p.maxLife * 0.5) return { slot: M, why: 'up' }; }
    else if (h.cls === 'sword') { if (cds(C) && last !== C && foes(8).length) return { slot: C, why: 'up' }; }
    else if (!full && cds(M) > 1 && foes(9).length && (this.level > 1 && last === P || foes(9).length > foes(4).length)) return { slot: M, why: 'up' };
    return cds(U) && this.level >= 2 && foes(9).length && !talisman ? { slot: U, why: 'burst' } : null;
  }
  /** 符修此刻放绝技值不值：十二米内有冻住、沾了符、刚碎开的，或头目寒意过了三成。别派总是值。提示、轻亮边同用这一条 */
  get iced(): boolean { const s = this.sim, p = s.player; return s.hero.cls !== 'talisman' || s.enemiesIn(p, p.x, p.z, 12).some((t) => s.innate.chilled(t)); }
  /** 怪聚在脚下的符边上、还没冻：玄冰在符处也炸一圈 */
  private knotted(): boolean { const s = this.sim, p = s.player, q = this.ready(SLOT.core) ? s.innate.rune() : null; if (!q) return false; const l = s.enemiesIn(p, q.x, q.z, 7); return l.length > 2 && !l.some((t) => t.frozen); }
  /** 值得先聚再冻：身边五只以上，或有精英带着三只以上 */
  private herd(): boolean { const s = this.sim, p = s.player; if (!this.ready(SLOT.mobility) || !this.ready(SLOT.core)) return false; const l = s.enemiesIn(p, p.x, p.z, 8).filter((t) => !t.hidden), n = l.filter((t) => !t.elite).length; return n > 4 || (n > 2 && n < l.length); }
  /** 符修：风遁两次都满着、战技还没好，留一张符在怪脚下也能碎 */
  private spare(): boolean { const s = this.sim; return !this.ready(SLOT.core) && cdOf(s, s.hero.slots[SLOT.core]!.skill).t > 3.5 && cdOf(s, s.hero.slots[SLOT.mobility]!.skill).charges > 1; }
  private ready(i: number): boolean { const s = this.sim, l = s.hero.slots[i]; return !!l && cdOf(s, l.skill).charges > 0; }
  /** 换键的拍子：此刻按哪个键涨得最快，从不留空。给自动打的机器人用 */
  beat(): { slot: number; why: 'up' | 'burst' | 'dodge' | 'hold' | 'freeze' | 'gather' } | null {
    const s = this.sim, h = s.hero, p = s.player, can = (i: number): boolean => { const l = h.slots[i]; return !!l && (i === SLOT.ultimate ? h.momentum >= ENERGY.max : cdOf(s, l.skill).charges > 0); };
    if (p.dead || s.combatT <= 0) return null; const { primary: P, core: C, ultimate: U, mobility: M } = SLOT, foes = (r: number): Actor[] => s.enemiesIn(p, p.x, p.z, r), full = this.level >= 3;
    if (h.cls === 'monk') {
      if (!p.status('mo_iron') && can(C) && s.innate.looming()) return { slot: C, why: 'hold' }; if (can(U) && this.level > 1) return { slot: U, why: 'burst' };
      if (!full && can(M) && (this.level > 1 && this.last === P || foes(9).length > foes(4).length)) return { slot: M, why: 'up' }; return { slot: P, why: 'up' };
    }
    if (h.cls === 'talisman') {
      const ice = foes(16).filter(held); if (this.knotted()) return { slot: C, why: 'freeze' }; if (ice.length) return { slot: P, why: 'up' };
      if (this.herd()) return { slot: M, why: 'gather' }; if (can(C) && foes(5).length) return { slot: C, why: 'freeze' }; if (can(U) && full) return { slot: U, why: 'burst' };
      if (this.spare() && foes(6).length) return { slot: M, why: 'up' }; return { slot: P, why: 'up' };
    }
    if (can(M) && !p.status('sw_riposte') && s.innate.looming()) return { slot: M, why: 'dodge' }; if (can(U) && full) return { slot: U, why: 'burst' };
    if (this.last !== C && can(C)) return { slot: C, why: 'up' }; if (this.last === P && can(M) && cdOf(s, h.slots[M]!.skill).charges > 1) return { slot: M, why: 'up' }; return { slot: P, why: 'up' };
  }
  get gauge(): Gauge {
    const n = this.level, F = this.form, name = F?.name ?? NAME[this.sim.hero.cls], hold = MIGHT.hold + (this.sim.player.flags.mightHold ?? 0);
    return { name, level: n, title: F || !n ? name : `${name}·${NUM[n]}`, mult: this.mult, next: n >= 3 ? 1 : this.v - n, left: F ? this.formT / this.of0 : this.v > 0 ? Math.max(0, 1 - this.idle / hold) : 0, over: this.open ? this.over : -1, rest: this.weary > 0 && this.formT <= 0, form: F ? { left: this.formT, of: this.of0 } : null, hint: this.hint() };
  }
}
/** 冻住、定住、寒僵、踩了风遁的符：吃到火就碎符 */
export const held = (t: Actor): boolean => t.frozen || !!t.status('ta_bind') || !!t.status('ta_numb') || !!t.status('ta_snag');
