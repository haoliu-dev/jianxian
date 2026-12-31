import type { AreaDef } from '../data/types';
import type { AreaMap, Generator } from './map';
export * from './map'; export * from './grid';

/** src/world/generators/<id>.ts 默认导出 Generator，文件名即 layout.generator。 */
/** 用到时才取，免得打包后拿到空的 */
const gens = () => import.meta.glob<{ default: Generator }>('./generators/*.ts', { eager: true });
let table: Map<string, Generator> | null = null;
export const generatorTable = (): Map<string, Generator> => (table ??= new Map(Object.entries(gens()).map(([p, m]) => [p.replace(/^.*\/|\.ts$/g, ''), m.default])));

export function generateArea(def: AreaDef, seed: number): AreaMap {
  const g = generatorTable().get(def.layout.generator); if (!g) throw new Error(`未知布局生成器 ${def.layout.generator}`);
  // 约五十张图里有一张会被杂物堵断主路：查出来就换个种子重排。同一存档种子永远得到同一张图
  let m!: AreaMap; for (let k = 0; k < 8; k++) { m = g(def, seed + k * 7919); sealPockets(m); if (sound(m)) break; } return m;
}
/** 要紧的标记是否都从起点走得到（封口之后，走得到 ⇔ 近旁还有落脚处）。 */
function sound(map: AreaMap): boolean {
  return map.markers.every((k) => { if (k.kind === 'lore' || k.kind === 'trap' || k.kind === 'gate') return true; const p = map.grid.nearest(k.x, k.z, 0.46, 6); return !!p && Math.hypot(p.x - k.x, p.z - k.z) < 5.5; });
}
/** 树、墙、茶垄摆完后可能围出走不进也走不出的小口袋。从起点灌一遍，灌不到的封死：怪不会生在里头，人也不会闪进去出不来。 */
function sealPockets(map: AreaMap): void {
  const g = map.grid, R = 0.46, p = map.marker('start') ?? map.markers[0], s = p && g.nearest(p.x, p.z, R, 10); if (!s) return; const seen = new Uint8Array(g.sdf.length), st = [g.cz(s.z) * g.cols + g.cx(s.x)]; seen[st[0]!] = 1;
  while (st.length) { const k = st.pop()!; for (const d of [1, -1, g.cols, -g.cols]) { const q = k + d; if (q >= 0 && q < seen.length && !seen[q] && g.sdf[q]! >= R) { seen[q] = 1; st.push(q); } } }
  // 主角比怪瘦(0.42)：离主路一格开外、只容得下主角的窄缝也封上。冲刺穿得进，走路却贴着两边挤不出来
  for (let k = 0; k < seen.length; k++) if (!seen[k] && (g.sdf[k]! >= R || g.sdf[k]! >= 0.42 && !seen[k + 1] && !seen[k - 1] && !seen[k + g.cols] && !seen[k - g.cols])) g.sdf[k] = -0.2;
}
