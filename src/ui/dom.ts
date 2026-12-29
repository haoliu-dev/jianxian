/** 极简 DOM 工具。 */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
export function add<K extends keyof HTMLElementTagNameMap>(p: Element, tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] { const e = el(tag, cls, html); p.appendChild(e); return e; }
/** 仅在变化时写 DOM，避免每帧布局 */
export function text(e: HTMLElement & { _t?: string }, s: string): void { if (e._t !== s) { e._t = s; e.textContent = s; } }
export function css(e: HTMLElement & { _s?: Record<string, string> }, k: string, v: string): void { const m = (e._s ??= {}); if (m[k] !== v) { m[k] = v; e.style.setProperty(k, v); } }
export function cls(e: HTMLElement, c: string, on: boolean): void { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); }
