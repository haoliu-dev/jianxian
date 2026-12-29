import type { Content } from './types';

/**
 * 内容注册表。src/data/content/ 下每个 .ts 默认导出 defineContent({...})，启动时自动合并；重复 id 直接报错。
 * 用法：DB.skills.get('sw_flow')（可能 undefined）或 need(DB.skills, 'sw_flow')（缺失抛错）。
 */
type Row<K extends keyof Content> = NonNullable<Content[K]>[number];
type Tables = { [K in keyof Required<Content>]: Map<string, Row<K>> };

const KEYS = ['skills', 'passives', 'statuses', 'monsters', 'bosses', 'eliteAffixes', 'packs', 'itemBases', 'affixes', 'legendaries', 'sets', 'gems', 'legendaryGems', 'areas', 'props', 'npcs', 'quests', 'dialogues', 'lore', 'events', 'shrines', 'realms', 'potions', 'difficulties', 'paragon', 'achievements', 'riftThemes', 'cinematics', 'voices', 'areaTexts', 'tips', 'bestiary'] as const satisfies readonly (keyof Content)[];

export const DB = Object.fromEntries(KEYS.map((k) => [k, new Map()])) as unknown as Tables;

const mods = import.meta.glob<{ default: Content }>('./content/**/*.ts', { eager: true });
for (const [file, m] of Object.entries(mods)) {
  if (!m.default) throw new Error(`内容文件缺少默认导出: ${file}`);
  for (const k of KEYS) {
    const rows = m.default[k] as { id: string | number }[] | undefined;
    if (!rows) continue;
    const table = DB[k] as unknown as Map<string, unknown>;
    for (const r of rows) {
      const id = String(r.id);
      if (table.has(id)) throw new Error(`重复的 ${k} id: ${id} (${file})`);
      table.set(id, r);
    }
  }
}
// Boss 也能按怪物查到
for (const [id, b] of DB.bosses) DB.monsters.set(id, b);

export function need<T>(table: Map<string, T>, id: string): T {
  const v = table.get(id);
  if (v === undefined) throw new Error(`数据缺失: ${id}`);
  return v;
}
