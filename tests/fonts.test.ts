import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
// @ts-expect-error 构建脚本是纯 JS，没有类型
import { usedChars } from '../tools/fonts.mjs';
import { SYSTEM_GLYPHS } from '../src/ui/theme';

const fv = createRequire(import.meta.url)('fontverter') as { convert(b: Buffer, to: string): Promise<Uint8Array> };
/** 字体文件里实际有哪些字(读 cmap 表) */
async function glyphs(file: string): Promise<Set<number>> {
  const b = Buffer.from(await fv.convert(readFileSync(file), 'truetype')), out = new Set<number>();
  for (let i = 0; i < b.readUInt16BE(4); i++) {
    const o = 12 + i * 16; if (b.toString('latin1', o, o + 4) !== 'cmap') continue; const c = b.readUInt32BE(o + 8);
    for (let j = 0; j < b.readUInt16BE(c + 2); j++) {
      const s = c + b.readUInt32BE(c + 8 + j * 8), format = b.readUInt16BE(s);
      if (format === 12) for (let q = 0; q < b.readUInt32BE(s + 12); q++) { const e = s + 16 + q * 12; for (let u = b.readUInt32BE(e); u <= b.readUInt32BE(e + 4); u++) out.add(u); }
      if (format === 4) { const n = b.readUInt16BE(s + 6) / 2; for (let q = 0; q < n; q++) for (let u = b.readUInt16BE(s + 16 + n * 2 + q * 2); u <= b.readUInt16BE(s + 14 + q * 2) && u < 65535; u++) out.add(u); }
    }
  } return out;
}
it('随包字体缺的字都在加载时预热过: 战斗中不会因为头一次找系统字体而卡一下', async () => {
  const ok = new Set([...SYSTEM_GLYPHS]), text = [...usedChars()].filter((c) => c.codePointAt(0)! > 0x7e && c !== '　');
  for (const f of ['serif-400', 'serif-700', 'brush']) { const has = await glyphs(`public/assets/fonts/${f}.woff2`); expect(has.size).toBeGreaterThan(3000); expect(text.filter((c) => !has.has(c.codePointAt(0)!) && !ok.has(c)).join(''), f + ' 缺字未预热: 补进 theme.ts 的 SYSTEM_GLYPHS，或先跑 node tools/fonts.mjs').toBe(''); }
});
