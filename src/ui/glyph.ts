import type { Action, Input } from '../input/input';
/** 按键图标：<kbd data-g>。换设备/改键时统一重绘，任何面板都不用自己监听。 */
export type GlyphId = Action | 'ok' | 'back' | 'alt' | 'cmp' | 'tab' | 'sub' | 'scroll' | 'move' | 'tabL' | 'tabR' | 'subL' | 'subR';
const NAMES: Record<string, string> = { Mouse0: '左键', Mouse1: '中键', Mouse2: '右键', Mouse3: '侧键1', Mouse4: '侧键2', Space: '空格', ShiftLeft: 'Shift', ShiftRight: '右Shift', AltLeft: 'Alt', AltRight: '右Alt', ControlLeft: 'Ctrl', ControlRight: '右Ctrl', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backspace: '退格', CapsLock: '大写' };
export const keyName = (c: string): string => NAMES[c] ?? c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, '小键盘');
const X = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3'], P = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3']; const COL_X = ['#7fc06a', '#e0604a', '#5f9fe0', '#e8c050'], COL_P = ['#8fb0e8', '#e88078', '#e098c8', '#7fd0b0'];
const SHAPE = ['<path d="M7 7l10 10M17 7L7 17"/>', '<circle cx="12" cy="12" r="5.6"/>', '<path d="M7 7h10v10H7z"/>', '<path d="M12 6l6.2 10.8H5.8z"/>'];
const DP = ['M9 3h6v6H9z', 'M9 15h6v6H9z', 'M3 9h6v6H3z', 'M15 9h6v6h-6z'];
/** 手柄按钮编号 → 图标 */
export function padGlyph(i: number, set: 'xbox' | 'ps'): string {
  if (i < 4) { const c = (set === 'ps' ? COL_P : COL_X)[i]; return `<svg class="pb" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#14161a" stroke="${c}" stroke-width="1.6"/>${set === 'ps' ? `<g fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round">${SHAPE[i]}</g>` : `<text x="12" y="16.8" text-anchor="middle" font-size="13.5" font-weight="700" font-family="Arial,sans-serif" fill="${c}">${X[i]}</text>`}</svg>`; }
  if (i >= 12 && i < 16) return `<svg class="pb" viewBox="0 0 24 24"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="#14161a" stroke="#b8ad94" stroke-width="1.4"/><path d="${DP[i - 12]}" fill="#f0dca8"/></svg>`;
  return `<b class="pt${i >= 10 ? ' stk' : ''}">${(set === 'ps' ? P : X)[i] ?? '?'}</b>`;
}
const stick = (l: string): string => `<b class="pt stk">${l}</b>`;
let inp: Input | null = null;
export function glyphOf(id: GlyphId): string {
  if (!inp) return ''; const pad = inp.device === 'pad', s = inp.glyphSet;
  if (pad) { switch (id) { case 'ok': return padGlyph(0, s); case 'back': return padGlyph(1, s); case 'alt': return padGlyph(2, s); case 'cmp': return padGlyph(3, s); case 'tab': return padGlyph(4, s) + padGlyph(5, s); case 'sub': return padGlyph(6, s) + padGlyph(7, s); case 'tabL': return padGlyph(4, s); case 'tabR': return padGlyph(5, s); case 'subL': return padGlyph(6, s); case 'subR': return padGlyph(7, s); case 'scroll': return stick('R'); case 'move': return stick('L'); case 'interact': return padGlyph(inp.pad.interact ?? 0, s); default: { const i = inp.pad[id]; return i === undefined ? '' : padGlyph(i, s); } } }
  switch (id) { case 'ok': return '左键'; case 'back': return keyName('Escape'); case 'alt': return '右键'; case 'cmp': case 'tab': case 'sub': case 'tabL': case 'tabR': case 'subL': case 'subR': case 'move': return ''; case 'scroll': return '滚轮'; case 'primary': return inp.wasd || !inp.keys.primary.length ? '左键' : keyName(inp.keys.primary[0]!); default: { const k = inp.keys[id][0]; return k ? keyName(k) : '未绑定'; } }
}
/** HTML 片段；设备变化时由 refreshGlyphs 就地更新。 */
export const glyph = (id: GlyphId, cls = ''): string => { const h = glyphOf(id); return `<kbd class="g ${cls}${h.startsWith('<') ? ' pad' : ''}" data-g="${id}">${h}</kbd>`; };
export function refreshGlyphs(root: ParentNode = document): void { for (const e of root.querySelectorAll<HTMLElement>('kbd[data-g]')) { const h = glyphOf(e.dataset.g as GlyphId); if (e.innerHTML !== h) e.innerHTML = h; e.classList.toggle('pad', h.startsWith('<')); e.classList.toggle('none', !h); } }
export function initGlyphs(i: Input): void { inp = i; }
/** 文案里的 {动作} 替换成按键图标 */
export const withKeys = (s: string): string => s.replace(/\{(\w+)\}/g, (_, k: string) => glyph(k as GlyphId));
