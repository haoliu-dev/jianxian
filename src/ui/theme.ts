import { PHONE } from '../input/device';
import { resetIcons } from './icons';
/** 界面基准：1rem = 16px @1600×900，随窗口与玩家缩放变化；上限保证最大的面板(88×49rem)总能放下。 */
let scale = 1;
export function applyScale(ui = scale): void { scale = ui; const w = innerWidth, h = innerHeight; /* 手机：字不小于 12 点，面板改为铺满并各自重排，不再整体缩小 */ if (PHONE) { document.documentElement.style.fontSize = (Math.max(10.5, Math.min(w, h) / 34) * ui).toFixed(3) + 'px'; return; } const k = Math.min(Math.max(Math.min(w / 1600, h / 900), 0.8625) * ui, w / 1440, h / 812); document.documentElement.style.fontSize = (16 * k).toFixed(3) + 'px'; }
export const rem = (): number => parseFloat(document.documentElement.style.fontSize) || 16;

/** 可平铺值噪声 */
function field(S: number, cells: number, seed: number): (x: number, y: number) => number {
  const g = new Float32Array(cells * cells); let h = seed; for (let i = 0; i < g.length; i++) { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9; g[i] = ((h ^ (h >>> 13)) >>> 0) / 4294967296; }
  const s = (t: number): number => t * t * (3 - 2 * t); return (x, y) => { const u = (x / S) * cells, v = (y / S) * cells, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), G = (p: number, q: number): number => g[((q + cells) % cells) * cells + ((p + cells) % cells)]!; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; };
}
function texture(S: number, f: (x: number, y: number) => [number, number, number]): string { const c = document.createElement('canvas'); c.width = c.height = S; const k = c.getContext('2d')!, im = k.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const [r, g, b] = f(x, y), i = (y * S + x) * 4; im.data[i] = r; im.data[i + 1] = g; im.data[i + 2] = b; im.data[i + 3] = 255; } k.putImageData(im, 0, 0); return c.toDataURL('image/webp', 0.86); }

/** 墨底：宿墨层叠的云雾纹；宣纸：帘纹 + 纤维 + 水渍。运行时生成，不占包体。 */
export function initTheme(): void {
  const S = 384, a = field(S, 3, 11), b = field(S, 7, 23), c = field(S, 19, 5), d = field(S, 96, 77); const R = document.documentElement.style;
  const ink = texture(S, (x, y) => { const n = a(x, y) * 0.5 + b(x + a(x, y) * 60, y) * 0.32 + c(x, y) * 0.18, e = Math.abs(((n * 5) % 1) - 0.5) * 2, v = 11 + n * 17 + (e > 0.93 ? 5 : 0) + (d(x, y) - 0.5) * 5; return [v * 0.92, v * 0.98, v * 1.1]; });
  const paper = texture(S, (x, y) => { const n = a(x, y) * 0.6 + b(x, y) * 0.4, l = (y % 6 < 1 ? -4 : 0) + (x % 64 < 1 ? -3 : 0), f = d(x * 0.35, y * 2.2) > 0.86 ? -10 : 0, s = n > 0.62 ? -(n - 0.62) * 90 : 0, v = 214 + (c(x, y) - 0.5) * 16 + (d(x, y) - 0.5) * 12 + l + f + s; return [v, v * 0.925, v * 0.775]; });
  R.setProperty('--tx-ink', `url(${ink})`); R.setProperty('--tx-paper', `url(${paper})`); applyScale(); addEventListener('resize', () => applyScale());
}
/** 随包字体里没有的字(符号与几个生僻字)，要由系统字体补。第一次用到时系统得满世界找，会卡住 30-50 毫秒：旧版首次打完任务目标、弹出「✓」就顿一下。在加载画面里先排一遍版。新文案带来新缺字时 tests/fonts.test.ts 会点名。 */
export const SYSTEM_GLYPHS = '°·×÷–—‘’“”…←↑→↓−□▲△▼▽◆◇○●★☆✓✕✦〇卍啰囍槃橛殛毖氅玕箓耪谰蹚锨';
function warmGlyphs(): void { const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none'; for (const f of ['var(--song)', 'var(--brush)']) for (const w of [400, 700]) { const p = document.createElement('p'); p.style.cssText = `font:${w} 1rem ${f}`; p.textContent = SYSTEM_GLYPHS + '0123456789 +%/ABCxyz'; box.append(p); } document.body.append(box); void box.offsetHeight; box.remove(); }
/** 等字体就绪再画带字的图标，最多等 3 秒。 */
export async function fontsReady(): Promise<void> { await Promise.race([Promise.all(['400 32px "JXL Brush"', '400 16px "JXL Serif"', '700 16px "JXL Serif"'].map((f) => document.fonts.load(f, '烬霄录'))), new Promise((r) => setTimeout(r, 3000))]).catch(() => {}); warmGlyphs(); resetIcons(); }
