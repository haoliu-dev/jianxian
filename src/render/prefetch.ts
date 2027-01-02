import type { ClassId } from '../data/types';
import { AREA_FILES } from '../data/area_files.gen';
import { assets } from './assets';

/** 几处地界要用到的文件，按先后排好、去重。名单由 tools/prefetch.mjs 在浏览器里逐区走一遍记下来；漏记的只是到时现下，不会缺。 */
export function filesFor(areas: readonly string[], cls: ClassId): string[] {
  const ids = new Set<string>([`hero_${cls}`, `weapon_${cls}_t1`]); for (const a of areas) for (const id of (AREA_FILES[a] ?? '').split(' ')) if (id) ids.add(id);
  return [...ids].map((id) => assets.file(id)).filter((f): f is string => !!f);
}
