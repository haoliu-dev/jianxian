import type { Input } from '../input/input';
import type { Ui } from './core';
import { glyph } from './glyph';
import { add, cls } from './dom';

type Root = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type Doc = Document & { webkitFullscreenElement?: Element | null; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void };
type Keys = { lock?: (k: string[]) => Promise<void>; unlock?: () => void };
interface Hooks { want(): boolean; save(on: boolean): void }

/**
 * 全屏 / 窗口。浏览器只在真实点按里放行，所以：
 *   记住的"全屏"在下次打开后的头一次点按时生效；手柄按下若被拒，记下心意，再点一下画面就进。
 * 全屏时 Esc 先关面板：能锁键（Keyboard Lock，需 https 或本机）就由游戏接 Esc，长按 Esc 才退；
 *   锁不了时 Esc 会被浏览器拿去退全屏，此时若开着面板，替玩家关掉它，下一次点按自动回到全屏。
 *   没开面板时按 Esc，或点系统的退出按钮（手柄、触屏、光标在窗口顶边、系统快捷键），就是真想退出：记成窗口，不再拉回去。
 */
export class FullScreen {
  readonly can: boolean; private btn: HTMLElement; private say: HTMLElement; private sayT = 0; private mine = false; private back = false; private busy = false; private locked = false; private escAt = -1e9; private escOpen = false; private sysAt = -1e9; private touch = false; private edge = false; private gone = false;
  constructor(host: HTMLElement, private ui: Ui, private input: Input, private h: Hooks) {
    const d = document as Doc; this.can = !!(d.fullscreenEnabled || d.webkitFullscreenEnabled); this.btn = add(host, 'button', 'fsb'); this.btn.hidden = !this.can; this.btn.setAttribute('aria-label', '全屏'); this.btn.tabIndex = -1; this.say = add(host, 'div', 'fst'); this.draw(); if (!this.can) return;
    this.btn.addEventListener('click', (e) => { e.stopPropagation(); cls(this.say, 'on', false); ui.tip.over(null); this.toggle(); }); this.btn.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') ui.tip.over(this.btn); }); this.btn.addEventListener('pointerleave', () => ui.tip.over(null));
    addEventListener('keydown', (e) => { if (e.code === 'Escape') { this.escAt = performance.now(); this.escOpen = ui.any; } else if (e.metaKey || e.code === 'F11') this.sysAt = performance.now(); }, true);
    for (const k of ['pointermove', 'pointerdown'] as const) addEventListener(k, (e) => { this.touch = e.pointerType !== 'mouse'; this.edge = e.clientY < 6; }, true); document.addEventListener('mouseleave', (e) => { if (e.clientY < 6) this.edge = true; }); addEventListener('pagehide', () => { this.gone = true; }); addEventListener('pageshow', () => { this.gone = false; });
    // 记住的选择：头一次点按时补上
    this.back = h.want(); const again = (e: Event): void => { if (!this.back || this.on || (e as KeyboardEvent).code === 'Escape' || this.btn.contains(e.target as Node)) return; const k = (e as KeyboardEvent).code; if (k && input.keys.full.includes(k)) return; this.enter(); }; for (const k of ['click', 'keydown', 'touchend']) addEventListener(k, again, true);
    for (const k of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(k, () => this.changed());
  }
  get on(): boolean { const d = document as Doc; return !!(d.fullscreenElement ?? d.webkitFullscreenElement); }
  toggle(): void { if (!this.can) return; if (this.on) { this.mine = true; this.back = false; this.h.save(false); const d = document as Doc; void (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.()); } else { this.h.save(true); this.enter(true); } }
  private enter(asked = false): void {
    if (this.busy) return; this.busy = true; const r = document.documentElement as Root; let p: Promise<void> | void; try { p = r.requestFullscreen ? r.requestFullscreen({ navigationUI: 'hide' }) : r.webkitRequestFullscreen?.(); } catch (e) { p = Promise.reject(e); }
    void Promise.resolve(p).then(() => { this.back = false; if (this.touch) void (screen.orientation as { lock?: (o: string) => Promise<void> } | undefined)?.lock?.('landscape').catch(() => { /* iOS 不让锁，靠横屏提示 */ }); }, () => { this.back = true; if (!asked) return; this.say.textContent = this.input.device === 'pad' ? '手柄按键进不了全屏，请点一下这个按钮' : '浏览器没有放行，请点一下这个按钮'; cls(this.say, 'on', true); clearTimeout(this.sayT); this.sayT = window.setTimeout(() => cls(this.say, 'on', false), 7000); }).finally(() => { this.busy = false; });
  }
  private changed(): void {
    const on = this.on, kb = (navigator as Navigator & { keyboard?: Keys }).keyboard; this.draw(); if (this.ui.any || this.ui.onScreen) this.ui.invalidate();
    if (on) { cls(this.say, 'on', false); this.back = false; this.mine = false; this.locked = false; void kb?.lock?.(['Escape']).then(() => { this.locked = true; }, () => {}); return; } kb?.unlock?.(); if (this.gone) return; const mine = this.mine, locked = this.locked; this.mine = false; this.locked = false; if (mine) return;
    const now = performance.now(), esc = now - this.escAt < 400, asked = !esc && (this.touch || this.edge || this.input.device === 'pad' || now - this.sysAt < 600); if (locked || asked || !(esc ? this.escOpen : this.ui.any)) { this.back = false; this.h.save(false); return; } this.back = true; if (!esc) this.input.onAction('menu');
  }
  private draw(): void { const on = this.on; cls(this.btn, 'in', on); this.btn.dataset.tip = 'fs:'; this.btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="${on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}"/></svg>`; this.ui.tip.providers.fs = () => `<div class="tt tx">${this.on ? '退出全屏' : '全屏'}　${this.input.device === 'kbm' ? glyph('full') : ''}</div>`; }
}
