import type { AreaDef } from '../data/types';
import type { AreaMap, Generator } from './map';
export * from './map'; export * from './grid';

/** src/world/generators/<id>.ts 默认导出 Generator，文件名即 layout.generator。 */
const gens = import.meta.glob<{ default: Generator }>('./generators/*.ts', { eager: true });
const table = new Map<string, Generator>();
for (const [p, m] of Object.entries(gens)) table.set(p.replace(/^.*\/|\.ts$/g, ''), m.default);

export function generateArea(def: AreaDef, seed: number): AreaMap {
  const g = table.get(def.layout.generator); if (!g) throw new Error(`未知布局生成器 ${def.layout.generator}`);
  const m = g(def, seed); sealPockets(m); return m;
}
/** 树、墙、茶垄摆完后可能围出走不进也走不出的小口袋。从起点灌一遍，灌不到的封死：怪不会生在里头，人也不会闪进去出不来。 */
function sealPockets(map: AreaMap): void {
  const g = map.grid, R = 0.46, p = map.marker('start') ?? map.markers[0], s = p && g.nearest(p.x, p.z, R, 10); if (!s) return; const seen = new Uint8Array(g.sdf.length), st = [g.cz(s.z) * g.cols + g.cx(s.x)]; seen[st[0]!] = 1;
  while (st.length) { const k = st.pop()!; for (const d of [1, -1, g.cols, -g.cols]) { const q = k + d; if (q >= 0 && q < seen.length && !seen[q] && g.sdf[q]! >= R) { seen[q] = 1; st.push(q); } } }
  for (let k = 0; k < seen.length; k++) if (!seen[k] && g.sdf[k]! >= R) g.sdf[k] = -0.2;
}
