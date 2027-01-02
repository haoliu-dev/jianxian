/** 极简 DOM 工具。 */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
export function add<K extends keyof HTMLElementTagNameMap>(p: Element, tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] { const e = el(tag, cls, html); p.appendChild(e); return e; }
/** 仅在变化时写 DOM，避免每帧布局 */
export function text(e: HTMLElement & { _t?: string }, s: string): void { if (e._t !== s) { e._t = s; e.textContent = s; } }
export function html(e: HTMLElement & { _h?: string }, s: string): boolean { if (e._h === s) return false; e._h = s; e.innerHTML = s; return true; }
export function css(e: HTMLElement & { _s?: Record<string, string> }, k: string, v: string): void { const m = (e._s ??= {}); if (m[k] !== v) { m[k] = v; e.style.setProperty(k, v); } }
export function cls(e: HTMLElement, c: string, on: boolean): void { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); }
/** 重放一次性 CSS 动画类：先摘掉，隔一帧再挂上。不去读布局逼浏览器当场重排，混战里那一下要 5–20ms。 */
export function pulse(e: HTMLElement, c: string): void { if (!e.classList.contains(c)) { e.classList.add(c); return; } e.classList.remove(c); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add(c))); }
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const num = (n: number): string => Math.round(n).toLocaleString('zh-CN');
/** 大数：1.2万、3.4亿 */
export const big = (n: number): string => (n >= 1e8 ? (n / 1e8).toFixed(2) + '亿' : n >= 1e5 ? (n / 1e4).toFixed(n >= 1e6 ? 0 : 1) + '万' : num(n));
export const pct = (v: number, d = 1): string => (v * 100).toFixed(d).replace(/\.0+$/, '') + '%';
/** 秒 → m:ss */
export const mmss = (t: number): string => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
export const hms = (t: number): string => (t >= 3600 ? `${Math.floor(t / 3600)} 时 ` : '') + `${Math.floor((t % 3600) / 60)} 分`;
const CN = '零一二三四五六七八九十';
export const cn = (n: number): string => (n <= 10 ? CN[n]! : n < 20 ? '十' + CN[n - 10] : n < 100 ? CN[Math.floor(n / 10)] + '十' + (n % 10 ? CN[n % 10] : '') : String(n));
/** 涨跌几成：绿涨红跌，差不多就写持平 */
export const pctDiff = (name: string, v: number): string => { const n = Math.round(v * 100); return n ? `<i class="${n > 0 ? 'up' : 'dn'}">${name} ${n > 0 ? '+' : '−'}${Math.abs(n)}%</i>` : `<i>${name} 持平</i>`; };
