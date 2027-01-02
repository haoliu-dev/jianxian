import type { EventBus } from '../core/events';
import { add, cls, css } from '../ui/dom';
import type { Action, Input } from './input';

/** 一招怎么瞄：无方向可言的为 null，按下即放 */
export interface Reach { kind: 'dir' | 'point'; range: number; r: number }
export interface TouchHooks { /** 人在场上、没开面板 */ live(): boolean; /** 眼前有可交互的东西 */ near(): boolean; /** 这个键上的招 */ reach(a: Action): Reach | null }
/** 地上的瞄准指示，相对主角 */
export interface AimMark { kind: 'dir' | 'point'; dx: number; dz: number; range: number; r: number; off: boolean }

/** 键位只在这里定：技能栏里哪些格子搬到右手十字(位置在 touch.css 的 [data-t=…])，各自怎么按。
 *  hold=按住一直算按着；aim=按住可拖出方向或落点，松手才放。没列出的格子手机上不显示。 */
const PLAY: Partial<Record<Action, 'hold' | 'aim' | 'tap'>> = { primary: 'hold', core: 'aim', ultimate: 'aim', dodge: 'tap', potion: 'tap' };
/** 摇杆推满的像素；不到这个比例算没推 */
const STICK = 52, DEAD = 0.14, /** 拖过这么远才算在瞄准；拖满对应最远射程 */ DRAG = 14, PULL = 78, /** 手指偏出键外多远仍算按中（半径的倍数） */ SLOP = 1.45, /** 松手后这一指向最多等多久 */ KEEP = 600;
interface Press { a: Action; el: HTMLElement; x0: number; y0: number; x: number; y: number; reach: Reach | null }

/** 手指 → Intent。左半屏按哪儿摇杆就在哪儿；右手十字就是技能栏那几格，冷却与亮起都是原样。 */
export class Touch {
  private stick: { id: number; x: number; y: number } | null = null; private keys = new Map<number, Press>(); private pad: HTMLElement; private knob: HTMLElement; private use: HTMLElement; private no: HTMLElement; private slots = new Map<Action, HTMLElement>(); private t = 0;
  constructor(private hud: HTMLElement, private input: Input, bus: EventBus, private h: TouchHooks) {
    this.pad = add(hud, 'div', 'tk-pad'); this.knob = add(this.pad, 'i'); this.no = add(hud, 'div', 'tk-no', '<i></i><span>拖到这里作罢</span>');
    this.use = add(hud, 'div', 'tk-use'); this.use.dataset.t = 'interact'; add(this.use, 'b').textContent = '交互'; const top = add(hud, 'div', 'tk-top'); for (const [a, n] of [['guide', '引路'], ['bag', '人物'], ['menu', '菜单']] as const) { const b = add(top, 'button', '', n); b.addEventListener('click', () => input.onAction(a)); }
    for (const e of hud.querySelectorAll<HTMLElement>('.sl')) { const a = e.querySelector<HTMLElement>('kbd[data-g]')?.dataset.g as Action | undefined; if (!a) continue; e.dataset.t = PLAY[a] ? a : 'none'; if (PLAY[a]) this.slots.set(a, e); }
    const on = { passive: false, capture: true } as const; document.addEventListener('touchstart', (e) => this.start(e), on); document.addEventListener('touchmove', (e) => this.move(e), on); document.addEventListener('touchend', (e) => this.end(e, false), on); document.addEventListener('touchcancel', (e) => this.end(e, true), on);
    for (const k of ['gesturestart', 'dblclick']) document.addEventListener(k, (e) => { if (input.device === 'touch') e.preventDefault(); }, { passive: false }); document.addEventListener('visibilitychange', () => this.drop()); addEventListener('blur', () => this.drop());
    bus.on('skill:cast', (e) => { if (e.kind === 'player') input.finger.aim = null; });
  }
  /** 手指全当抬起：切走、来电、转屏 */
  drop(): void { this.stick = null; this.keys.clear(); const F = this.input.finger; F.x = F.z = 0; F.held.clear(); F.aim = null; this.show(); }
  /** 点中了哪个键：先看正按着的格子，再看最近的（手指粗，偏一点也算） */
  private hit(x: number, y: number): Action | null {
    let best: Action | null = null, b = SLOP; const see = (a: Action, e: HTMLElement): void => { const r = e.getBoundingClientRect(); if (!r.width) return; const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) / (r.width / 2); if (d < b) { b = d; best = a; } };
    for (const [a, e] of this.slots) see(a, e); if (this.use.classList.contains('on')) see('interact', this.use); return best;
  }
  private start(e: TouchEvent): void {
    if (!this.h.live()) return;
    for (const t of e.changedTouches) {
      const el = t.target as HTMLElement; if (!el.closest?.('.hud,#view')) continue; if (el.closest('button,.better,.mini,.trialb')) continue; e.preventDefault(); this.input.touch(); const a = el.closest('.prompt.on:not(.brk)') ? 'interact' : this.hit(t.clientX, t.clientY);
      if (a) this.down(t.identifier, a, t.clientX, t.clientY); else if (!this.stick && t.clientX < innerWidth * 0.46) { this.stick = { id: t.identifier, x: t.clientX, y: t.clientY }; this.show(); }
    }
  }
  private down(id: number, a: Action, x: number, y: number): void {
    const mode = PLAY[a] ?? 'tap', reach = mode === 'aim' ? this.h.reach(a) : null, el = this.slots.get(a) ?? this.use; this.keys.set(id, { a, el, x0: x, y0: y, x, y, reach }); cls(el, 'held', true);
    if (!reach) this.input.touch(a); if (mode === 'hold') this.input.finger.held.add(a);
  }
  private move(e: TouchEvent): void {
    for (const t of e.changedTouches) {
      const S = this.stick, k = this.keys.get(t.identifier); if (S?.id === t.identifier) {
        e.preventDefault(); let dx = t.clientX - S.x, dy = t.clientY - S.y; const l = Math.hypot(dx, dy); if (l > STICK) { /* 拖过头，底座跟着手走：回推立刻有反应 */ const o = (l - STICK) / l; S.x += dx * o; S.y += dy * o; dx -= dx * o; dy -= dy * o; }
        const m = Math.min(1, l / STICK), v = m < DEAD ? 0 : Math.min(1, (m - DEAD) / (0.8 - DEAD)), q = Math.hypot(dx, dy) || 1, F = this.input.finger; F.x = (dx / q) * v; F.z = (dy / q) * v; css(this.knob, 'transform', `translate(${dx.toFixed(0)}px,${dy.toFixed(0)}px)`); this.show();
      } else if (k) { e.preventDefault(); k.x = t.clientX; k.y = t.clientY; cls(this.no, 'hot', !!this.mark?.off); }
    }
  }
  private end(e: TouchEvent, lost: boolean): void {
    for (const t of e.changedTouches) {
      if (this.stick?.id === t.identifier) { this.stick = null; this.input.finger.x = this.input.finger.z = 0; css(this.knob, 'transform', 'none'); this.show(); e.preventDefault(); continue; }
      const k = this.keys.get(t.identifier); if (!k) continue; e.preventDefault(); k.x = t.clientX; k.y = t.clientY; const m = k.reach && this.aimOf(k); this.keys.delete(t.identifier); if (![...this.keys.values()].some((o) => o.a === k.a)) { this.input.finger.held.delete(k.a); cls(k.el, 'held', false); } cls(this.no, 'hot', false);
      if (!k.reach || lost || m?.off || !this.h.live()) continue; if (m) this.input.finger.aim = { dx: m.dx, dz: m.dz, until: performance.now() + KEEP }; this.input.touch(k.a);
    }
  }
  /** 眼下拖出来的指向；没拖开为 null */
  private aimOf(k: Press): AimMark | null { const R = k.reach!, dx = k.x - k.x0, dy = k.y - k.y0, l = Math.hypot(dx, dy); if (l < DRAG) return null; const c = this.no.getBoundingClientRect(), d = R.kind === 'dir' ? R.range : Math.min(1, (l - DRAG) / (PULL - DRAG)) * R.range; return { kind: R.kind, dx: (dx / l) * d, dz: (dy / l) * d, range: R.range, r: R.r, off: !!c.width && k.x > c.left && k.x < c.right && k.y > c.top && k.y < c.bottom }; }
  /** 正在瞄的那一招，给地上画指示 */
  get mark(): AimMark | null { for (const k of this.keys.values()) if (k.reach) { const m = this.aimOf(k); if (m) return m; } return null; }
  private show(): void { const S = this.stick; cls(this.pad, 'on', !!S); if (S) { css(this.pad, 'left', `${S.x}px`); css(this.pad, 'top', `${S.y}px`); css(this.pad, 'bottom', 'auto'); } else { css(this.pad, 'left', ''); css(this.pad, 'top', ''); css(this.pad, 'bottom', ''); } }
  update(dt: number): void {
    if (this.input.device !== 'touch') return; cls(this.no, 'on', [...this.keys.values()].some((k) => !!k.reach && !!this.aimOf(k))); if ((this.t -= dt) > 0) return; this.t = 0.1; cls(this.use, 'on', this.h.live() && this.h.near());
  }
}
