import type { ClassId } from '../data/types';
import { ENERGY } from '../data/curves';
import { cdOf, skillDef, SLOT } from '../sim/hero';
import { held, type Hint } from '../sim/might';
import type { Sim } from '../sim/sim';
import { add, cls, css, html, pulse, text } from './dom';
import { glyph, type GlyphId } from './glyph';

const KEYS: readonly GlyphId[] = ['primary', 'core', 'ultimate', 'dodge'];
/** 连着提示同一个键至少多久才换，免得图标乱跳 */
const STEADY = 0.3;
/** 眼看要挨打的，立刻亮、立刻收 */
const URGENT = new Set<Hint['why']>(['walk', 'break', 'dodge', 'hold', 'out']);
/** 键旁边的一两个字：为什么按它 */
export const wordOf = (h: Hint, cls: ClassId): string => (h.why === 'up' ? (cls === 'monk' ? '撞' : '换招') : h.why === 'dodge' && cls === 'monk' ? '冲' : { walk: '走开', break: '打散', dodge: '闪', hold: '扛', back: '还', sure: '必暴', shatter: '碎', burst: '放', freeze: '冻', gather: '聚', out: '挣脱' }[h.why]);
/** 转好了、顺手就能放的：战技转好、能量满且气势二级以上，跟前得有够得着的人；符修的闪、体修的冲本身就是一招，转好也算(地上有红圈时留一次保命)，剑修的闪留着识破，不算。越靠后越要紧。只轻轻亮边，不写字；有急事时先看急的 */
export function easy(s: Sim): number[] {
  const p = s.player, h = s.hero, out: number[] = []; if (p.dead || s.cine || s.combatT <= 0 || p.flags.swallowed) return out;
  const near = (i: number): boolean => s.enemiesIn(p, p.x, p.z, Math.max(4, Math.min(9, skillDef(s, h.slots[i]!.skill).range))).some((a) => !a.hidden);
  const ready = (i: number): boolean => { const l = h.slots[i]; return !!l && cdOf(s, l.skill).charges > 0; }, soft = h.cls === 'talisman', q = soft ? s.innate.rune() : null;
  const wait = soft && s.enemiesIn(p, p.x, p.z, 13).some((a) => held(a) || s.time < a.hexCd); // 冻住的还没碎、刚碎开的一秒内不会再碎：闪和玄冰都先留着
  const m = h.slots[SLOT.mobility]; if (m && h.cls !== 'sword' && !wait && !(soft && ready(SLOT.core) && near(SLOT.core)) && cdOf(s, m.skill).charges > (s.telegraphs.length ? 1 : 0) && near(SLOT.mobility)) out.push(SLOT.mobility);
  if (ready(SLOT.core) && !p.status('mo_iron') && !wait && (near(SLOT.core) || (q && s.enemiesIn(p, q.x, q.z, 5).some((a) => !a.hidden)))) out.push(SLOT.core); // 玄冰在留下的符处也炸一圈；金身已经开着、冻住的还没碎，都先别急着再按；符修的绝技等冻住了再放最值
  if (h.slots[SLOT.ultimate] && h.momentum >= ENERGY.max && !(h.cls === 'talisman' && s.might.formT <= 0 && cdOf(s, h.slots[SLOT.core]!.skill).t < 1.5 && !s.enemiesIn(p, p.x, p.z, 12).some((a) => s.innate.chilled(a))) && (s.might.level >= 2 || s.might.formT > 0) && near(SLOT.ultimate)) out.push(SLOT.ultimate); return out;
}
/** 气势量表：级名、三格、倍率；格下细线是还剩多久掉一级，外圈注满便变身；变身后整条变成倒计时。数据全来自 Might.gauge */
export class MightBar {
  private root: HTMLElement; private nm: HTMLElement; private cells: HTMLElement[]; private box: HTMLElement; private clock: HTMLElement; private x: HTMLElement; private key: HTMLElement; private lv = 0; private formed = false; private t = 0; private want: Hint | null = null; private cur: Hint | null = null;
  /** 设置里可关 */ hints = true; /** 这几格轻轻亮边 */ easy: number[] = []; /** 现在该按哪一格，-1 没有 */ get slot(): number { return this.cur?.slot ?? -1; } /** 该走出红圈：这一句不在量表旁，写在主角头顶(hud) */ get flee(): boolean { return this.cur?.why === 'walk'; } /** 为什么，一两个字；没有提示为空 */ word = '';
  constructor(parent: HTMLElement) {
    this.root = add(parent, 'div', 'mgt'); this.nm = add(this.root, 'b'); this.box = add(this.root, 'div', 'cells'); this.cells = [0, 1, 2].map(() => add(add(this.box, 'i'), 'u')); this.clock = add(this.box, 's'); this.x = add(this.root, 'em'); this.key = add(this.root, 'span', 'hk');
    this.root.dataset.tip = 't:气势越高伤害越重。换着键打、打中就涨；停手才掉，挨打不掉';
  }
  update(s: Sim, dt: number): void {
    const g = s.might.gauge, form = !!g.form; text(this.nm, g.title); text(this.x, `×${g.mult}`); this.root.dataset.lv = form ? '4' : String(g.level);
    this.cells.forEach((u, i) => css(u, 'transform', `scaleX(${(i < g.level ? 1 : i === g.level ? g.next : 0).toFixed(3)})`));
    css(this.box, '--left', (g.level || g.next ? g.left : 0).toFixed(3)); css(this.box, '--over', Math.max(0, g.over).toFixed(3)); cls(this.box, 'near', g.over > 0.02 && !form); cls(this.root, 'form', form); cls(this.root, 'rest', g.rest); if (g.form) css(this.clock, 'transform', `scaleX(${(g.form.left / g.form.of).toFixed(3)})`);
    if (form !== this.formed) { this.formed = form; pulse(this.root, 'up'); } else if (g.level > this.lv && !form) pulse(this.root, 'up'); this.lv = g.level;
    const to = this.hints ? g.hint : null, hot = (h: Hint | null): boolean => !!h && URGENT.has(h.why), same = (a: Hint | null, b: Hint | null): boolean => a?.why === b?.why && a?.slot === b?.slot;
    if (same(to, this.cur)) this.t = 0; else { if (!same(to, this.want)) { this.want = to; this.t = 0; } this.t += dt; if (hot(to) || hot(this.cur) || this.t > STEADY) { this.cur = to; this.t = 0; } }
    const c = this.cur; this.easy = this.hints && !(c && URGENT.has(c.why)) ? easy(s) : []; this.word = c ? wordOf(c, s.hero.cls) : ''; const key = !!c && c.slot >= 0; cls(this.key, 'on', key); if (key) html(this.key, `${glyph(KEYS[c.slot]!)}<span>${this.word}</span>`);
  }
}
