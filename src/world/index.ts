import type { AreaDef } from '../data/types';
import type { AreaMap, Generator } from './map';
export * from './map'; export * from './grid';

/** src/world/generators/<id>.ts 默认导出 Generator，文件名即 layout.generator。 */
const gens = import.meta.glob<{ default: Generator }>('./generators/*.ts', { eager: true });
const table = new Map<string, Generator>();
for (const [p, m] of Object.entries(gens)) table.set(p.replace(/^.*\/|\.ts$/g, ''), m.default);

export function generateArea(def: AreaDef, seed: number): AreaMap {
  const g = table.get(def.layout.generator); if (!g) throw new Error(`未知布局生成器 ${def.layout.generator}`);
  return g(def, seed);
}
