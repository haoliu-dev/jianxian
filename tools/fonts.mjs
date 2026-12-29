/**
 * 字体子集化：扫描 src 与 index.html 里实际出现的字，从 @fontsource 的 OFL 字体裁出 woff2 到 public/assets/fonts。
 * vite 启动/构建时自动检查，字不够才重做；也可手动 `node tools/fonts.mjs --force`。
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'public/assets/fonts');
const FACES = [['serif-400', 'noto-serif-sc', 400], ['serif-700', 'noto-serif-sc', 700], ['brush', 'ma-shan-zheng', 400]];
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
/** 数字、标点与数词：运行时拼接会用到。 */
const EXTRA = ASCII + '一二三四五六七八九十百千万亿零〇两初末甲乙丙丁戊己庚辛壬癸，。、；：？！…—–·「」『』（）《》〈〉“”‘’％＋－×÷°○●◆◇▲▼△▽★☆→←↑↓✕✓✦　';

/** GB2312 一级常用字：玩家起名、后加的文案不至于掉回系统字体。 */
const COMMON = (() => { const d = new TextDecoder('gb2312'); let s = ''; for (let h = 0xb0; h <= 0xd7; h++) for (let l = 0xa1; l <= 0xfe; l++) { if (h === 0xd7 && l > 0xf9) break; s += d.decode(Uint8Array.of(h, l)); } return s; })();

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(ts|css|html)$/.test(f) ? [p] : []; });
export function usedChars() {
  const s = new Set(EXTRA + COMMON); for (const f of [...walk(join(ROOT, 'src')), join(ROOT, 'index.html')]) { const t = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''); for (const c of t) if (c.codePointAt(0) > 0x2000 && c.codePointAt(0) < 0x1f000) s.add(c); }
  return [...s].sort().join('');
}
export async function buildFonts(force = false) {
  const want = usedChars(), rec = join(OUT, 'chars.txt'); const have = existsSync(rec) ? new Set(readFileSync(rec, 'utf8')) : new Set();
  if (!force && FACES.every(([n]) => existsSync(join(OUT, n + '.woff2'))) && [...want].every((c) => have.has(c))) return false;
  const { default: subset } = await import('subset-font'); mkdirSync(OUT, { recursive: true }); let total = 0;
  for (const [name, pkg, w] of FACES) {
    const src = (k) => join(ROOT, `node_modules/@fontsource/${pkg}/files/${pkg}-${k}-${w}-normal.woff2`);
    const b = await subset(readFileSync(src('chinese-simplified')), want, { targetFormat: 'woff2' }); const tmp = join(OUT, `.${name}.${process.pid}`); writeFileSync(tmp, b); renameSync(tmp, join(OUT, name + '.woff2')); total += b.length;
  }
  writeFileSync(rec, want); console.log(`[fonts] ${[...want].length} 字，共 ${(total / 1048576).toFixed(2)} MB`); return true;
}
/** vite 插件：dev 启动与构建前保证子集覆盖全部用字。 */
export const fontsPlugin = () => ({ name: 'jxl-fonts', async configResolved() { if (!process.env.VITEST) await buildFonts(); } });
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const did = await buildFonts(process.argv.includes('--force')); if (!did) console.log('[fonts] 已是最新'); }
