import type { Sim } from '../sim/sim';
import { add, cls, css, html, pulse, text } from './dom';
import { glyph, type GlyphId } from './glyph';

const KEYS: readonly GlyphId[] = ['primary', 'core', 'ultimate', 'dodge'];
/** 连着提示同一个键至少多久才换，免得图标乱跳 */
const STEADY = 0.3;
/** 气势量表：级名、三格、倍率；格下细线是还剩多久掉一级，外圈注满便变身；变身后整条变成倒计时。数据全来自 Might.gauge */
export class MightBar {
  private root: HTMLElement; private nm: HTMLElement; private cells: HTMLElement[]; private box: HTMLElement; private clock: HTMLElement; private x: HTMLElement; private key: HTMLElement; private lv = 0; private formed = false; private t = 0; private want = -1;
  /** 设置里可关 */ hints = true; /** 现在该按哪一格，-1 没有 */ slot = -1;
  constructor(parent: HTMLElement) {
    this.root = add(parent, 'div', 'mgt'); this.nm = add(this.root, 'b'); this.box = add(this.root, 'div', 'cells'); this.cells = [0, 1, 2].map(() => add(add(this.box, 'i'), 'u')); this.clock = add(this.box, 's'); this.x = add(this.root, 'em'); this.key = add(this.root, 'span', 'hk');
    this.root.dataset.tip = 't:气势越高伤害越重。换着键打、打中就涨；停手才掉，挨打不掉';
  }
  update(s: Sim, dt: number): void {
    const g = s.might.gauge, form = !!g.form; text(this.nm, g.title); text(this.x, `×${g.mult}`); this.root.dataset.lv = form ? '4' : String(g.level);
    this.cells.forEach((u, i) => css(u, 'transform', `scaleX(${(i < g.level ? 1 : i === g.level ? g.next : 0).toFixed(3)})`));
    css(this.box, '--left', (g.level || g.next ? g.left : 0).toFixed(3)); css(this.box, '--over', Math.max(0, g.over).toFixed(3)); cls(this.box, 'near', g.over > 0.02 && !form); cls(this.root, 'form', form); cls(this.root, 'rest', g.rest); if (g.form) css(this.clock, 'transform', `scaleX(${(g.form.left / g.form.of).toFixed(3)})`);
    if (form !== this.formed) { this.formed = form; pulse(this.root, 'up'); } else if (g.level > this.lv && !form) pulse(this.root, 'up'); this.lv = g.level;
    const to = this.hints && g.hint ? g.hint.slot : -1; if (to === this.slot) this.t = 0; else if (to !== this.want) { this.want = to; this.t = 0; } else if ((this.t += dt) > (g.hint?.why === 'dodge' ? 0 : STEADY)) this.slot = to;
    cls(this.key, 'on', this.slot >= 0); if (this.slot >= 0) html(this.key, glyph(KEYS[this.slot]!));
  }
}
