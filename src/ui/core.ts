import type { EventBus } from '../core/events';
import type { Input, Verb } from '../input/input';
import { add, cls, el, esc } from './dom';
import { glyph, refreshGlyphs, type GlyphId } from './glyph';
import { Tooltip } from './tooltip';

/**
 * 界面内核。一个面板 = 一个 View：render() 返回 HTML，状态变了就 ui.refresh()。
 * 交互全部声明在属性里，由这里统一委托，键鼠/手柄/方向键天然通用：
 *   data-act="名:参数"  点击/确认时调用 view.act[名](参数, 元素)，之后自动刷新(返回 false 则不刷新)
 *   data-hold="毫秒"    需要按住才生效     data-tip="类:参数"  悬停或聚焦时显示浮窗(见 tooltip.ts)
 *   data-ref="bag:3"    物品格，行为由 items.ts 接管     data-slide="键"  滑条，左右键调节(view.slide)
 *   data-scroll="名"    滚动容器，刷新后保留位置         data-k  焦点记忆键(缺省取 act/ref/slide)
 */
export type Kind = 'full' | 'left' | 'right' | 'center' | 'bottom' | 'screen';
export interface Tab { id: string; name: string; badge?: boolean | number }
export interface View {
  id: string; title: string; kind: Kind; modal?: boolean;
  /** 参与顶部主页签（LB/RB 循环） */
  ribbon?: boolean; icon?: string; /** 主页签上的红点；不给就看各分页有没有红点 */ badge?(): boolean;
  cls?: string;
  tabs?(): Tab[]; tab?: string;
  render(): string; act?: Record<string, (arg: string, el: HTMLElement) => void | boolean>;
  slide?(key: string, v: number, done: boolean): void;
  open?(arg?: string): void; close?(): void; after?(root: HTMLElement): void;
  hints?(): [GlyphId, string][];
  /** 返回 true 表示已处理 */
  key?(v: Verb, cur: HTMLElement | null): boolean;
  frame?(dt: number, root: HTMLElement): void;
  /** 对白、绘卷、碑文：交互键、空格、点任何地方都当确认 */
  talk?: boolean;
  /** Esc/B 不关闭 */
  sticky?: boolean;
  /** 首个焦点选择器 */
  first?: string;
}
interface Surf { v: View; el: HTMLElement; body: HTMLElement; key: string }
const NAV = '[data-act],[data-ref],[data-slide],[data-nav]';
type Snd = 'hover' | 'click' | 'confirm' | 'back' | 'open' | 'close' | 'tab' | 'error' | 'equip' | 'coin' | 'stamp';

export class Ui {
  private views = new Map<string, View>(); private open_: Surf[] = []; private modals: Surf[] = []; private screen: Surf | null = null; readonly root: HTMLElement; readonly tip: Tooltip; private bar: HTMLElement; private cur: HTMLElement | null = null; private curKey = ''; private curRect: DOMRect | null = null; private holdT = 0; private holdMs = 0; private holdEl: HTMLElement | null = null; private suppress = false; private sliding: HTMLElement | null = null;
  onChange: () => void = () => {}; /** 物品格操作（items.ts 注入） */ onRef: (ref: string, how: 'ok' | 'alt' | 'cmp' | 'shift' | 'ctrl', e: HTMLElement) => void = () => {}; private dirty = false;
  constructor(parent: HTMLElement, readonly bus: EventBus, readonly input: Input) {
    this.root = add(parent, 'div', 'ui'); this.bar = add(this.root, 'div', 'hintbar'); this.tip = new Tooltip(this.root); const R = this.root;
    R.addEventListener('pointerover', (e) => { if (input.device === 'pad') return; const t = e.target as HTMLElement, n = t.closest<HTMLElement>(NAV); if (this.holdEl) return; /* 按着时手抖滑出一点不算松手 */ if (n && this.inScope(n)) this.setCur(n, false); this.tip.over(t.closest<HTMLElement>('[data-tip],[data-ref]')); });
    R.addEventListener('pointerleave', () => this.tip.over(null)); R.addEventListener('pointerdown', (e) => { if (e.button) return; const h = (e.target as HTMLElement).closest<HTMLElement>('[data-hold]'); if (h && !h.hasAttribute('disabled')) this.holdStart(h); const s = (e.target as HTMLElement).closest<HTMLElement>('[data-slide]'); if (s) { this.sliding = s; this.slideAt(s, e.clientX, false); s.setPointerCapture?.(e.pointerId); } });
    R.addEventListener('pointermove', (e) => { if (this.sliding) this.slideAt(this.sliding, e.clientX, false); }); addEventListener('pointerup', (e) => { this.holdEnd(); if (this.sliding) { this.slideAt(this.sliding, e.clientX, true); this.sliding = null; } });
    R.addEventListener('click', (e) => { const t = e.target as HTMLElement; if (this.suppress) { this.suppress = false; return; } const r = t.closest<HTMLElement>('[data-ref]'); if (r) { this.onRef(r.dataset.ref!, e.shiftKey ? 'shift' : e.ctrlKey || e.metaKey ? 'ctrl' : 'ok', r); return; } const a = t.closest<HTMLElement>('[data-act]'); if (a) { if (!a.dataset.hold) this.fire(a); return; } const m = this.modals.at(-1); if (m?.v.talk) m.v.key?.('ok', null); else if (m && t.classList.contains('veil')) this.back(); });
    R.addEventListener('contextmenu', (e) => { e.preventDefault(); const t = e.target as HTMLElement, r = t.closest<HTMLElement>('[data-ref]'); if (r) { this.onRef(r.dataset.ref!, 'alt', r); return; } const a = t.closest<HTMLElement>('[data-alt]'); if (a) this.fire(a, a.dataset.alt!); });
    bus.on('input:device', () => { refreshGlyphs(); this.hints(); if (input.device === 'pad') this.ensure(); else this.tip.over(null); cls(document.body, 'navon', input.device === 'pad'); }); input.onUi = (v) => this.verb(v); input.talking = () => !!this.top()?.v.talk; input.onScroll = (d) => this.scroll(d);
  }
  snd(id: Snd): void { this.bus.emit('ui:sound', { id }); }
  // ───── 面板栈 ─────
  register(v: View): void { this.views.set(v.id, v); } get<T extends View>(id: string): T { return this.views.get(id) as T; } has(id: string): boolean { return this.views.has(id); }
  isOpen(id: string): boolean { return this.open_.some((s) => s.v.id === id) || this.modals.some((s) => s.v.id === id); } get any(): boolean { return this.open_.length + this.modals.length > 0; } get paused(): boolean { return this.any; } get modal(): boolean { return this.modals.length > 0; } get onScreen(): boolean { return !!this.screen; }
  private mk(v: View): Surf { const e = el('section', `view k-${v.kind} v-${v.id} ${v.cls ?? ''}`); e.dataset.view = v.id; if (v.modal) { const w = el('div', 'veil'); w.appendChild(e); this.root.appendChild(w); } else this.root.appendChild(e); return { v, el: e, body: e, key: '' }; }
  open(id: string, arg?: string): void {
    const v = this.views.get(id); if (!v) return; if (this.isOpen(id)) { v.open?.(arg); this.refresh(); return; } if (v.modal) { this.push(v, arg); return; }
    const swap = v.ribbon && this.open_.some((s) => s.v.ribbon); for (const s of [...this.open_]) this.drop(s); this.tip.over(null); v.open?.(arg); const s = this.mk(v); if (swap) s.el.classList.add('swap'); this.open_.push(s); for (const o of this.open_) { this.draw(o); this.bus.emit('ui:panel', { panel: o.v.id, open: true }); } this.snd(swap ? 'tab' : 'open'); this.focusFirst(s); this.changed();
  }
  /** 弹出模态层（确认框、菜单、对白等） */
  push(v: View, arg?: string): void { this.tip.over(null); v.open?.(arg); v.modal = true; const s = this.mk(v); s.key = this.curKey; this.modals.push(s); this.draw(s); this.bus.emit('ui:panel', { panel: v.id, open: true }); this.focusFirst(s); this.changed(); }
  private drop(s: Surf): void { this.open_ = this.open_.filter((x) => x !== s); this.modals = this.modals.filter((x) => x !== s); (s.v.modal ? s.el.parentElement! : s.el).remove(); s.v.close?.(); this.bus.emit('ui:panel', { panel: s.v.id, open: false }); }
  close(id: string, quiet = false): void { const m = this.modals.find((s) => s.v.id === id), s = m ?? this.open_.find((x) => x.v.id === id); if (!s) return; this.tip.over(null); this.holdEnd(); this.drop(s); if (!quiet) this.snd('close'); this.cur = null; this.curKey = m ? s.key : ''; this.refresh(); this.changed(); }
  toggle(id: string): void { if (this.isOpen(id)) this.close(id); else this.open(id); } closeAll(): void { for (const s of [...this.modals, ...this.open_]) this.drop(s); this.tip.over(null); this.cur = null; this.changed(); }
  closeTop(): boolean { const t = this.modals.at(-1) ?? this.open_.at(-1); if (!t) return false; this.close(t.v.id); return true; }
  /** 标题等整屏界面 */
  show(v: View | null): void { this.screen?.el.remove(); this.screen?.v.close?.(); this.screen = null; if (v) { v.open?.(); this.screen = this.mk(v); this.root.prepend(this.screen.el); this.draw(this.screen); this.focusFirst(this.screen); } this.changed(); }
  private changed(): void { document.body.classList.toggle('uiopen', this.any); this.hints(); this.onChange(); }
  private top(): Surf | null { return this.modals.at(-1) ?? this.open_.at(-1) ?? this.screen; }
  private scope(): HTMLElement[] { const m = this.modals.at(-1); return m ? [m.el] : this.open_.length ? this.open_.map((s) => s.el) : this.screen ? [this.screen.el] : []; }
  private inScope(e: Element): boolean { return this.scope().some((s) => s.contains(e)); } private surfOf(e: Element): Surf | undefined { return [...this.modals, ...this.open_, ...(this.screen ? [this.screen] : [])].find((s) => s.el.contains(e)); }
  // ───── 绘制 ─────
  private draw(s: Surf): void {
    const v = s.v, keep = new Map<string, number>(); for (const e of s.el.querySelectorAll<HTMLElement>('[data-scroll]')) keep.set(e.dataset.scroll!, e.scrollTop); const plain = v.kind === 'screen' || v.kind === 'bottom' || v.cls?.includes('bare');
    let h = ''; if (!plain) { const rib = v.ribbon ? [...this.views.values()].filter((x) => x.ribbon) : null; h += rib ? `<header class="rib">${glyph('tabL', 'padonly')}${rib.map((x) => `<button class="rt${x === v ? ' on' : ''}" data-act="@open:${x.id}"><span>${x.title}</span>${(x.badge ? x.badge() : x.tabs?.().some((q) => q.badge)) ? '<i class="bd"></i>' : ''}</button>`).join('')}${glyph('tabR', 'padonly')}</header>` : `<header><h2>${v.title}</h2></header>`; h += `<button class="x" data-act="@close:${v.id}" aria-label="关闭"></button>`; }
    const t = v.tabs?.(); if (t && t.length > 1) h += `<nav class="tabs">${glyph(v.ribbon ? 'subL' : 'tabL', 'padonly')}${t.map((x) => `<button class="tb${x.id === v.tab ? ' on' : ''}" data-act="@tab:${x.id}">${x.name}${x.badge ? `<i class="bd">${x.badge === true ? '' : x.badge}</i>` : ''}</button>`).join('')}${glyph(v.ribbon ? 'subR' : 'tabR', 'padonly')}</nav>`;
    s.el.innerHTML = plain ? v.render() : h + `<div class="body">${v.render()}</div>`; for (const e of s.el.querySelectorAll<HTMLElement>('[data-scroll]')) { const y = keep.get(e.dataset.scroll!); if (y) e.scrollTop = y; } v.after?.(s.el);
  }
  /** 立即重画所有打开的界面，焦点留在原处 */
  refresh(): void { this.dirty = false; const h = this.holdEl, t0 = this.holdT, k = h && this.keyOf(h), id = h && this.surfOf(h)?.v.id; for (const s of [...(this.screen && !this.open_.length ? [this.screen] : []), ...this.open_, ...this.modals]) this.draw(s); this.restore(); /* 按到一半界面重画：换上来的同一颗按钮接着计时 */ if (h && id && this.isOpen(id)) { const e = this.items().find((x) => this.keyOf(x) === k && this.surfOf(x)?.v.id === id); if (e?.dataset.hold) { this.holdEl = e; this.holdT = t0; } } }
  /** 合并到下一帧 */
  invalidate(): void { this.dirty = true; }
  update(dt: number): void { if (this.dirty) this.refresh(); for (const s of [...this.open_, ...this.modals, ...(this.screen ? [this.screen] : [])]) s.v.frame?.(dt, s.el); if (this.holdEl) { /* 按钟表算，不按帧累计：掉帧时手按了多久就是多久 */ const k = (performance.now() - this.holdT) / this.holdMs; this.holdEl.style.setProperty('--h', String(Math.min(1, k))); if (k >= 1) { const e = this.holdEl; this.holdEnd(); this.suppress = this.input.device !== 'pad' && !document.body.dataset.keynav; this.fire(e); if (this.suppress) setTimeout(() => { this.suppress = false; }, 400); } } }
  // ───── 焦点 ─────
  private items(): HTMLElement[] { const o: HTMLElement[] = []; for (const s of this.scope()) for (const e of s.querySelectorAll<HTMLElement>(NAV)) if (e.offsetParent !== null && !e.hasAttribute('disabled') && !e.classList.contains('nonav')) o.push(e); return o; }
  private keyOf(e: HTMLElement): string { const d = e.dataset; return d.k ?? d.ref ?? d.act ?? d.slide ?? ''; }
  private setCur(e: HTMLElement | null, tip = true): void { if (this.cur !== e) { this.cur?.classList.remove('foc'); this.holdEnd(); } this.cur = e; if (!e) return; e.classList.add('foc'); this.curKey = this.keyOf(e); this.curRect = e.getBoundingClientRect(); if (tip) { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); this.tip.over(e.matches('[data-tip],[data-ref]') ? e : e.querySelector<HTMLElement>('[data-tip]')); } }
  /** 手柄或方向键在带焦点 */ get showing(): boolean { return this.input.device === 'pad' || !!document.body.dataset.keynav; }
  private focusFirst(s: Surf): void { const q = s.v.first ? [...s.el.querySelectorAll<HTMLElement>(s.v.first)].find((e) => e.offsetParent !== null) : null; const e = q ?? [...s.el.querySelectorAll<HTMLElement>(NAV)].find((x) => x.offsetParent !== null && !x.closest('header,.tabs') && !x.classList.contains('x') && !x.classList.contains('nonav') && !x.hasAttribute('disabled')) ?? null; this.setCur(e, this.showing); }
  private restore(): void { const l = this.items(); let e = l.find((x) => this.keyOf(x) === this.curKey) ?? null; if (!e && this.curRect && l.length && this.curKey) { const c = this.curRect, cx = c.left + c.width / 2, cy = c.top + c.height / 2; let b = 1e9; for (const x of l) { if (x.closest('header')) continue; const r = x.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy); if (d < b) { b = d; e = x; } } } if (e) this.setCur(e, this.showing); else { const t = this.top(); if (t) this.focusFirst(t); } if (!this.showing) this.tip.refresh(); }
  private ensure(): void { if (this.cur?.isConnected && this.inScope(this.cur)) this.setCur(this.cur); else this.restore(); }
  /** 供面板指定焦点 */
  focus(sel: string): void { for (const s of this.scope()) { const e = s.querySelector<HTMLElement>(sel); if (e) { this.setCur(e, this.showing); return; } } }
  get focused(): HTMLElement | null { return this.cur; }
  private move(v: 'up' | 'down' | 'left' | 'right'): void {
    if (!this.cur?.isConnected || !this.inScope(this.cur)) { this.restore(); return; } const c = this.cur.getBoundingClientRect(), hz = v === 'left' || v === 'right', sg = v === 'right' || v === 'down' ? 1 : -1, cx = c.left + c.width / 2, cy = c.top + c.height / 2; let best: HTMLElement | null = null, bs = 1e9;
    for (const e of this.items()) { if (e === this.cur) continue; const r = e.getBoundingClientRect(); if (!r.width) continue; const x = r.left + r.width / 2, y = r.top + r.height / 2; const main = hz ? (x - cx) * sg : (y - cy) * sg; if (main < 3) continue; const gap = hz ? (sg > 0 ? r.left - c.right : c.left - r.right) : sg > 0 ? r.top - c.bottom : c.top - r.bottom; if (gap < -Math.min(hz ? c.width : c.height, hz ? r.width : r.height) * 0.5) continue; const off = hz ? Math.max(0, r.top - c.bottom, c.top - r.bottom) : Math.max(0, r.left - c.right, c.left - r.right), cen = hz ? Math.abs(y - cy) : Math.abs(x - cx); if (hz && off > r.height * 2 && off > gap) continue; const s = Math.max(0, gap) + off * 3 + cen * 0.18 + (e.classList.contains('x') ? 400 : 0); if (s < bs) { bs = s; best = e; } }
    if (best) { this.setCur(best); this.snd('hover'); } else if (!hz) this.scroll(sg * 90);
  }
  private scroll(d: number): void { const t = this.modals.at(-1) ?? this.surfOf(this.cur ?? document.body) ?? this.top(); if (!t) return; let e = this.cur?.closest<HTMLElement>('[data-scroll]') ?? null; if (!e || e.scrollHeight <= e.clientHeight + 2) e = [...t.el.querySelectorAll<HTMLElement>('[data-scroll]')].find((x) => x.scrollHeight > x.clientHeight + 2) ?? e; e?.scrollBy(0, d); }
  // ───── 动词 ─────
  verb(v: Verb): void {
    const t = this.top(); if (!t) return; if (v === 'skip' && t.v.talk) v = 'ok'; const shown = document.body.classList.contains('navon'); cls(document.body, 'navon', true); if (v !== 'okUp' && t.v.key?.(v, this.cur?.isConnected ? this.cur : null)) return;
    switch (v) {
      case 'up': case 'down': case 'left': case 'right': { if (!shown && this.input.device === 'kbm') { this.ensure(); return; } const s = this.cur?.dataset.slide ? this.cur : null; if (s && (v === 'left' || v === 'right')) { const st = Number(s.dataset.step ?? 5), lo = Number(s.dataset.min ?? 0), hi = Number(s.dataset.max ?? 100); this.setSlide(s, Math.max(lo, Math.min(hi, Number(s.dataset.v) + (v === 'left' ? -st : st))), true); this.snd('hover'); return; } this.move(v); return; }
      case 'ok': { const c = this.cur; if (!c?.isConnected || !this.inScope(c)) { this.restore(); return; } if (c.dataset.hold) { this.holdStart(c); return; } if (c.dataset.ref) this.onRef(c.dataset.ref, 'ok', c); else if (c.dataset.act) this.fire(c); return; }
      case 'okUp': this.holdEnd(); return; case 'back': this.back(); return; case 'start': if (this.any) { this.closeAll(); this.snd('close'); } return; case 'sel': if (this.isOpen('map')) this.close('map'); return;
      case 'alt': case 'cmp': { const c = this.cur; if (!c?.isConnected) return; if (c.dataset.ref) this.onRef(c.dataset.ref, v, c); else if (v === 'alt' && c.dataset.alt) this.fire(c, c.dataset.alt); return; }
      case 'tabL': case 'tabR': case 'subL': case 'subR': this.cycle(t, v); return;
    }
  }
  private cycle(t: Surf, v: Verb): void { const d = v === 'tabL' || v === 'subL' ? -1 : 1, main = v === 'tabL' || v === 'tabR'; if (t.v.modal && !t.v.tabs) return; const host = t; if (host.v.ribbon && main) { const r = [...this.views.values()].filter((x) => x.ribbon), i = r.indexOf(host.v); this.open(r[(i + d + r.length) % r.length]!.id); return; } const T = host.v.tabs?.(); if (!T || T.length < 2) return; const i = T.findIndex((x) => x.id === host.v.tab); this.setTab(host.v, T[(i + d + T.length) % T.length]!.id); }
  private setTab(v: View, id: string): void { v.tab = id; this.snd('tab'); this.tip.over(null); if (this.inTabs()) { this.refresh(); return; } this.curKey = ''; this.refresh(); const s = this.open_.find((x) => x.v === v) ?? this.modals.find((x) => x.v === v) ?? this.screen; if (s) this.focusFirst(s); this.hints(); }
  private inTabs(): boolean { return !!this.cur?.closest('.tabs') && this.showing; }
  back(): void { const t = this.top(); if (!t || t.v.sticky) return; if (t === this.screen) return; this.close(t.v.id); }
  private fire(e: HTMLElement, spec = e.dataset.act ?? ''): void {
    if (e.hasAttribute('disabled') || e.classList.contains('dis')) { this.snd('error'); return; } const i = spec.indexOf(':'), n = i < 0 ? spec : spec.slice(0, i), a = i < 0 ? '' : spec.slice(i + 1), s = this.surfOf(e); if (!s) return; if (n === '@close') { this.close(a); return; } if (n === '@open') { if (!this.isOpen(a)) this.open(a); return; } if (n === '@tab') { this.setTab(s.v, a); return; }
    const f = s.v.act?.[n]; if (!f) return; if (!e.dataset.quiet) this.snd('click'); if (f(a, e) !== false) this.refresh();
  }
  private holdStart(e: HTMLElement): void { if (e.classList.contains('dis') || e.hasAttribute('disabled')) { this.snd('error'); return; } this.holdEl = e; this.holdT = performance.now(); this.holdMs = Number(e.dataset.hold) || 600; } private holdEnd(): void { this.holdEl?.style.setProperty('--h', '0'); this.holdEl = null; }
  private slideAt(e: HTMLElement, x: number, done: boolean): void { const t = e.querySelector('.tr')!.getBoundingClientRect(), lo = Number(e.dataset.min ?? 0), hi = Number(e.dataset.max ?? 100), st = Number(e.dataset.step ?? 5); this.setSlide(e, Math.round((lo + Math.max(0, Math.min(1, (x - t.left) / t.width)) * (hi - lo)) / st) * st, done); }
  private setSlide(e: HTMLElement, v: number, done: boolean): void { const lo = Number(e.dataset.min ?? 0), hi = Number(e.dataset.max ?? 100); e.dataset.v = String(v); e.style.setProperty('--v', String((v - lo) / (hi - lo))); const o = e.querySelector('.vl'); if (o) o.textContent = v + (e.dataset.unit ?? ''); this.surfOf(e)?.v.slide?.(e.dataset.slide!, v, done); }
  /** 底部手柄操作提示 */
  hints(): void { const t = this.top(); const on = !!t && (this.any || !!this.screen); cls(this.bar, 'on', on && this.input.device === 'pad'); if (!t) return; const h: [GlyphId, string][] = t.v.hints?.() ?? [['ok', '确认'], ['back', '返回']]; this.bar.innerHTML = h.map(([g, s]) => `<span>${glyph(g)}${s}</span>`).join(''); }
  // ───── 通用弹层 ─────
  confirm(o: { title: string; text?: string; ok?: string; cancel?: string; danger?: boolean; hold?: number; html?: string }): Promise<boolean> {
    return new Promise((res) => { let r = false; this.push({ id: 'confirm', title: o.title, kind: 'center', modal: true, cls: 'dlg bare', first: '.cancel', render: () => `<h3>${esc(o.title)}</h3>${o.text ? `<p>${esc(o.text)}</p>` : ''}${o.html ?? ''}<div class="btns"><button class="btn cancel" data-act="no">${o.cancel ?? '作罢'}</button><button class="btn ${o.danger ? 'red' : 'pri'}" data-act="yes"${o.hold ? ` data-hold="${o.hold}"` : ''}>${o.ok ?? '确定'}${o.hold ? '<small>按住</small>' : ''}</button></div>`, act: { yes: () => { r = true; this.close('confirm', true); this.snd('confirm'); return false; }, no: () => { this.close('confirm'); return false; } }, close: () => res(r), hints: () => [['ok', o.hold ? '确认（按住）' : '确认'], ['back', '作罢']] }); });
  }
  /** 贴着元素弹出的菜单 */
  menu(at: HTMLElement, items: { id: string; name: string; off?: string | undefined; hold?: number; red?: boolean }[], pick: (id: string) => void, title = ''): void {
    const r = at.getBoundingClientRect(); this.push({ id: 'menu_pop', title, kind: 'center', modal: true, cls: 'pop bare', render: () => (title ? `<h4>${title}</h4>` : '') + items.map((i) => `<button class="mi${i.off ? ' dis' : ''}${i.red ? ' red' : ''}" data-act="p:${i.id}"${i.hold ? ` data-hold="${i.hold}"` : ''}>${i.name}${i.off ? `<small>${i.off}</small>` : i.hold ? '<small>按住</small>' : ''}</button>`).join(''), act: { p: (id) => { this.close('menu_pop', true); pick(id); return false; } }, after: (e) => { const w = e.offsetWidth, h = e.offsetHeight; let x = r.left + r.width * 0.55, y = r.top + r.height * 0.55; if (x + w > innerWidth - 8) x = r.right - r.width * 0.55 - w; if (y + h > innerHeight - 8) y = innerHeight - 8 - h; e.style.left = Math.max(8, x) + 'px'; e.style.top = y + 'px'; } });
  }
}
/** 常用控件片段 */
export const btn = (act: string, label: string, o: { c?: string; dis?: string | null | false; hold?: number; tip?: string; k?: string } = {}): string => `<button class="btn ${o.c ?? ''}${o.dis ? ' dis' : ''}" data-act="${act}"${o.hold ? ` data-hold="${o.hold}"` : ''}${o.k ? ` data-k="${o.k}"` : ''}${o.dis ? ` data-tip="t:${esc(o.dis)}"` : o.tip ? ` data-tip="t:${esc(o.tip)}"` : ''}>${label}</button>`;
export const slider = (key: string, v: number, min = 0, max = 100, step = 5, unit = ''): string => `<div class="sld" data-slide="${key}" data-v="${v}" data-min="${min}" data-max="${max}" data-step="${step}" data-unit="${unit}" style="--v:${(v - min) / (max - min)}"><div class="tr"><i></i><b></b></div><span class="vl">${v}${unit}</span></div>`;
