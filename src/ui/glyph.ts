import type { Action, Input } from '../input/input';
/** 按键图标：<kbd data-g>。换设备/改键时统一重绘，任何面板都不用自己监听。 */
export type GlyphId = Action | 'ok' | 'back' | 'alt' | 'cmp' | 'tab' | 'sub' | 'scroll' | 'move' | 'tabL' | 'tabR' | 'subL' | 'subR' | 'page';
const NAMES: Record<string, string> = { Mouse0: '左键', Mouse1: '中键', Mouse2: '右键', Mouse3: '侧键1', Mouse4: '侧键2', Space: '空格', ShiftLeft: 'Shift', ShiftRight: '右Shift', AltLeft: 'Alt', AltRight: '右Alt', ControlLeft: 'Ctrl', ControlRight: '右Ctrl', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backspace: '退格', CapsLock: '大写' };
export const keyName = (c: string): string => NAMES[c] ?? c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, '小键盘');
const X = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', '', ''], P = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', '', '']; const COL_X = ['#7fc06a', '#e0604a', '#5f9fe0', '#e8c050'], COL_P = ['#8fb0e8', '#e88078', '#e098c8', '#7fd0b0'];
const SHAPE = ['<path d="M7 7l10 10M17 7L7 17"/>', '<circle cx="12" cy="12" r="5.6"/>', '<path d="M7 7h10v10H7z"/>', '<path d="M12 6l6.2 10.8H5.8z"/>'];
const DP = ['M9 3h6v6H9z', 'M9 15h6v6H9z', 'M3 9h6v6H3z', 'M15 9h6v6h-6z'];
/** 手柄按钮编号 → 图标 */
export function padGlyph(i: number, set: 'xbox' | 'ps'): string {
  if (i < 4) { const c = (set === 'ps' ? COL_P : COL_X)[i]; return `<svg class="pb" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#14161a" stroke="${c}" stroke-width="1.6"/>${set === 'ps' ? `<g fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round">${SHAPE[i]}</g>` : `<text x="12" y="16.8" text-anchor="middle" font-size="13.5" font-weight="700" font-family="Arial,sans-serif" fill="${c}">${X[i]}</text>`}</svg>`; }
  if (i >= 12 && i < 16) return `<svg class="pb" viewBox="0 0 24 24"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="#14161a" stroke="#b8ad94" stroke-width="1.4"/><path d="${DP[i - 12]}" fill="#f0dca8"/></svg>`;
  if (i === 10 || i === 11) return stick(i === 11, true);
  return `<b class="pt">${(set === 'ps' ? P : X)[i] ?? '?'}</b>`;
}
/** 摇杆：图标加中文名，不写 L3 / R3。down = 往下按进去，画一支下压箭头；否则画四向小三角 */
function stick(right: boolean, down = false): string { return `<svg class="pb" viewBox="0 0 24 24"><circle cx="12" cy="13.4" r="9.4" fill="#14161a" stroke="#b8ad94" stroke-width="1.4"/><circle cx="12" cy="13.4" r="5.6" fill="${down ? '#f0dca8' : '#5a5346'}" stroke="#f0dca8" stroke-width="1.2"/>${down ? '<path d="M12 .8v9.4M8.2 7l3.8 4.6L15.8 7" fill="none" stroke="#0a0c0f" stroke-width="5"/><path d="M12 .8v9.4M8.2 7l3.8 4.6L15.8 7" fill="none" stroke="#ff9a4a" stroke-width="2.4"/>' : '<path d="M12 4.8l1.9 2h-3.8zM12 22l1.9-2h-3.8zM3.4 13.4l2-1.9v3.8zM20.6 13.4l-2-1.9v3.8z" fill="#f0dca8"/>'}</svg><b class="stkt">${right ? '右' : '左'}摇杆</b>`; }
/** 触屏没有键帽：文案里写那颗键的名字，按钮上什么都不写 */
const FINGER: Partial<Record<GlyphId, string>> = { primary: '普攻', core: '战技', ultimate: '绝技', dodge: '闪避', potion: '丹药', interact: '交互', guide: '引路', bag: '行囊', skills: '功法', menu: '菜单', wear: '提示卡', move: '左手' };
let inp: Input | null = null;
export function glyphOf(id: GlyphId): string {
  if (!inp) return ''; const pad = inp.device === 'pad', s = inp.glyphSet; if (inp.device === 'touch') return '';
  if (pad) { switch (id) { case 'ok': case 'page': return padGlyph(0, s); case 'back': return padGlyph(1, s); case 'alt': return padGlyph(2, s); case 'cmp': return padGlyph(3, s); case 'tab': return padGlyph(4, s) + padGlyph(5, s); case 'sub': return padGlyph(6, s) + padGlyph(7, s); case 'tabL': return padGlyph(4, s); case 'tabR': return padGlyph(5, s); case 'subL': return padGlyph(6, s); case 'subR': return padGlyph(7, s); case 'scroll': return stick(true); case 'move': return stick(false); case 'interact': return padGlyph(inp.pad.interact ?? 0, s); default: { const i = inp.pad[id]; return i === undefined ? '' : padGlyph(i, s); } } }
  switch (id) { case 'ok': return '左键'; /* 翻页：开口的那个键，或左键 */ case 'page': { const k = inp.keys.interact[0]; return k ? `${keyName(k)} / 左键` : '左键'; } case 'back': return keyName('Escape'); case 'alt': return '右键'; case 'cmp': case 'tab': case 'sub': case 'tabL': case 'tabR': case 'subL': case 'subR': case 'move': return ''; case 'scroll': return '滚轮'; case 'primary': return inp.wasd || !inp.keys.primary.length ? '左键' : keyName(inp.keys.primary[0]!); default: { const k = inp.keys[id][0]; return k ? keyName(k) : '未绑定'; } }
}
/** HTML 片段；设备变化时由 refreshGlyphs 就地更新。 */
export const glyph = (id: GlyphId, cls = ''): string => { const h = glyphOf(id); return `<kbd class="g ${cls}${h.startsWith('<') ? ' pad' : h ? '' : ' none'}" data-g="${id}">${h}</kbd>`; };
export function refreshGlyphs(root: ParentNode = document): void { for (const e of root.querySelectorAll<HTMLElement>('kbd[data-g]')) { const h = glyphOf(e.dataset.g as GlyphId); if (e.innerHTML !== h) e.innerHTML = h; e.classList.toggle('pad', h.startsWith('<')); e.classList.toggle('none', !h); } }
export function initGlyphs(i: Input): void { inp = i; }
/** 文案里的 {动作} 替换成按键图标 */
export const withKeys = (s: string): string => s.replace(/\{(\w+)\}/g, (_, k: string) => { const f = inp?.device === 'touch' ? FINGER[k as GlyphId] : ''; return f ? `<b class="fk">${f}</b>` : glyph(k as GlyphId); });
