import type { PackDef } from './types';
/** 怪包配方表。写法 '怪物:最少-最多 怪物:n'；第一名为领头（升精英时就是它）。前排+远程+支援搭配，不靠堆数量。 */
type Row = [id: string, members: string, weight: number, o?: Partial<Pick<PackDef, 'formation' | 'ambush' | 'minLevel'>>];
const T: Record<string, Row[]> = {
  // 山贼成群，黄大仙游击；山菇教「先杀后排」，野猪教「引它撞墙」
  qingming_road: [
    ['gang', 'bandit_blade:7-10', 1.3], ['raid', 'bandit_blade:5-7 mushroom_spirit:2', 1, { formation: 'front_back' }], ['weasels', 'weasel_spirit:4-6', 1], ['grove', 'mushroom_spirit:4-5 weasel_spirit:2-3', 1, { formation: 'ring' }], ['boar', 'boar_brute:1 weasel_spirit:3-4', 0.8, { minLevel: 2 }],
    ['ambush', 'bandit_blade:7-9', 0.6, { formation: 'ring', ambush: 5, minLevel: 3 }], ['lanterns', 'bandit_blade:6-8 lantern_spirit:2', 0.6, { minLevel: 3 }],
  ],
  // 纸人与灯笼：一个怕火，一个是火
  huangci_village: [
    ['wedding', 'paper_doll:10-14 lantern_spirit:2-3', 1.4], ['dolls', 'paper_doll:12-16', 0.8, { formation: 'ring' }], ['looters', 'bandit_blade:6-8 lantern_spirit:2', 1], ['weasels', 'weasel_spirit:4-5 paper_doll:5-7', 0.9], ['spores', 'mushroom_spirit:3-4 paper_doll:7-9', 0.9, { formation: 'front_back' }],
    ['boars', 'boar_brute:2 mushroom_spirit:2', 0.8, { formation: 'front_back' }], ['ambush', 'paper_doll:10-13', 0.7, { formation: 'ring', ambush: 4.5 }], ['guards', 'terracotta_guard:3-4 lantern_spirit:2', 0.5, { minLevel: 7 }],
  ],
  // 盾阵、石像；灯笼用来炸盾阵
  zhenhun_tomb: [
    ['phalanx', 'terracotta_guard:5-6 mushroom_spirit:2', 1.2, { formation: 'front_back' }], ['lamps', 'terracotta_guard:4-5 lantern_spirit:3', 1.2, { formation: 'front_back' }], ['statue', 'stone_guardian:1 paper_doll:7-9', 1], ['statues', 'stone_guardian:2', 0.8], ['statue_guard', 'stone_guardian:1 terracotta_guard:3', 0.7, { formation: 'front_back' }],
    ['robbers', 'bandit_blade:7-9 lantern_spirit:2', 0.8], ['ambush', 'paper_doll:12-16', 0.7, { formation: 'ring', ambush: 5 }], ['weasels', 'weasel_spirit:5-6 mushroom_spirit:2', 0.7],
  ],
};
const parse = (s: string): PackDef['members'] => s.split(' ').map((m) => { const [monster, n] = m.split(':') as [string, string]; const [a, b] = n.split('-').map(Number) as [number, number?]; return { monster, count: [a, b ?? a] }; });
export const PACKS: PackDef[] = Object.entries(T).flatMap(([area, rows]) => rows.map(([id, m, weight, o]) => ({ id: `${area}_${id}`, area, weight, members: parse(m), elite: true, ...o })));
/** 某区可刷的怪包 id（含伏击）。 */
export const packsOf = (area: string): string[] => (T[area] ?? []).map((r) => `${area}_${r[0]}`);
