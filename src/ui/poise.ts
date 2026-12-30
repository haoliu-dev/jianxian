import type { Actor } from '../sim/actor';
import { poiseLeft } from '../sim/impact';
import { cls, css } from './dom';

/** 血条下的韧性细条：越打越短，打空即碎；头目垮下来真的多吃伤害，才写出「破绽」；刚垮过的一阵转暗灰，表示眼下打不动。 */
export class PoiseBar {
  private el = document.createElement('div'); private fill = document.createElement('i'); private tag = document.createElement('b'); private lag = 1; private id = 0;
  constructor() { this.el.className = 'psb'; this.tag.textContent = '破绽'; this.el.append(this.fill, this.tag); }
  /** host 会被整段重画，故每帧确认自己还挂在血条后面 */
  update(host: HTMLElement, a: Actor, dt: number): void {
    const bar = host.querySelector('.bb,.hb'); if (bar && this.el.previousElementSibling !== bar) bar.after(this.el); const k = poiseLeft(a), weak = !!a.status('exposed') && a.staggerT > 0, open = weak || (a.poiseT > 0 && a.staggerT > 0); if (a.id !== this.id) { this.id = a.id; this.lag = Math.max(0, k); }
    cls(this.el, 'on', k >= 0 && !a.dead); if (k < 0) return; this.lag += (k - this.lag) * Math.min(1, dt * 16); cls(this.el, 'open', open); cls(this.el, 'weak', weak); cls(this.el, 'hard', !open && a.poiseT > 0); css(this.fill, 'transform', `scaleX(${(open ? 0 : this.lag).toFixed(3)})`);
  }
}
