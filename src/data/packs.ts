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
  // 竹妖成林：打倒一棵砸倒一片。青蛇女隔着竹丛放箭；蟹将军翻了个，正好滚进竹林
  xuezhu_sea: [
    ['grove', 'bamboo_fiend:9-12', 1.4], ['grove_ambush', 'bamboo_fiend:9-12', 0.9, { formation: 'ring', ambush: 5 }], ['archers', 'bamboo_fiend:6-8 snake_archer:2', 1.2, { formation: 'front_back' }], ['robbers', 'bandit_blade:7-9 snake_archer:1-2', 0.2, { formation: 'front_back' }],
    ['toad', 'gold_toad:1 bamboo_fiend:5-7', 0.8, { formation: 'front_back' }], ['weasels', 'weasel_spirit:4-5 bamboo_fiend:4-5', 0.2], ['moths', 'moth_spirit:9-12 snake_archer:1', 0.9], ['boar', 'boar_brute:1 bamboo_fiend:6-8', 0.4],
  ],
  // 水城：影子在水里，蟹在桥头，蟾在宝库
  chenshui_city: [
    ['koi', 'koi_spirit:4-5', 1.2, { formation: 'ring' }], ['guards', 'crab_general:3 snake_archer:2', 1.2, { formation: 'front_back' }], ['parade', 'crab_general:2-3 moth_spirit:8-10', 1, { formation: 'front_back' }], ['court', 'snake_archer:3 koi_spirit:2-3', 1, { formation: 'front_back' }],
    ['treasury', 'gold_toad:2 crab_general:1', 0.8], ['toad_koi', 'gold_toad:1 koi_spirit:3', 0.7], ['moths', 'moth_spirit:10-13 lantern_spirit:2', 1], ['ambush', 'koi_spirit:3 moth_spirit:7-9', 0.7, { formation: 'ring', ambush: 4.5 }],
  ],
  // 蛊母巢：蛾如云，灯笼是引子；巨蟾守道，红蟹与白纸人在紫地上一眼看得见
  gumu_nest: [
    ['cloud', 'moth_spirit:14-18', 1.4, { formation: 'ring' }], ['lamps', 'moth_spirit:10-13 lantern_spirit:3', 1.3], ['toads', 'gold_toad:2 moth_spirit:6-8', 1, { formation: 'front_back' }], ['wardens', 'crab_general:3 moth_spirit:7-9', 0.9, { formation: 'front_back' }],
    ['archers', 'snake_archer:3 crab_general:2 moth_spirit:4-5', 0.8, { formation: 'front_back' }], ['cradle', 'crab_general:2 paper_doll:9-11 snake_archer:1', 0.8, { formation: 'ring', ambush: 5 }], ['dolls', 'paper_doll:10-12 moth_spirit:6-8', 0.2],
  ],
  // 雪岭：雪猿成群压冰，剑客踏雪，空甲守门——都怕脚下一空
  duantian_ridge: [
    ['apes', 'snow_ape:2 crane_swordsman:4-5', 1.3], ['patrol', 'heaven_remnant:6-8', 1.2, { formation: 'front_back' }], ['cranes', 'crane_swordsman:7-9', 1, { formation: 'ring' }], ['watch', 'heaven_remnant:4-5 snow_ape:1', 1], ['ambush', 'crane_swordsman:7-9', 0.7, { formation: 'ring', ambush: 5 }],
  ],
  // 天宫：站在沿上的都是靶子
  tiangong_ruin: [
    ['guards', 'heaven_remnant:6-8 fallen_immortal:1', 1.3, { formation: 'front_back' }], ['court', 'fallen_immortal:2 crane_swordsman:5-6', 1.1, { formation: 'front_back' }], ['wing', 'crane_swordsman:8-10', 1, { formation: 'ring' }], ['colossus', 'heaven_colossus:1 heaven_remnant:4-5', 0.8],
  ],
  // 司命殿：镜子照人，空甲开路
  siming_hall: [
    ['mirrors', 'mirror_spirit:3 heaven_remnant:5-6', 1.4, { formation: 'front_back' }], ['clerks', 'fallen_immortal:2 mirror_spirit:2 heaven_remnant:3', 1.1, { formation: 'front_back' }], ['honor', 'heaven_remnant:8-10', 1, { formation: 'front_back' }], ['judges', 'heaven_colossus:1 crane_swordsman:5-6', 0.8], ['ambush', 'crane_swordsman:6-8 mirror_spirit:1', 0.6, { formation: 'ring', ambush: 5 }],
  ],
};
const parse = (s: string): PackDef['members'] => s.split(' ').map((m) => { const [monster, n] = m.split(':') as [string, string]; const [a, b] = n.split('-').map(Number) as [number, number?]; return { monster, count: [a, b ?? a] }; });
export const PACKS: PackDef[] = Object.entries(T).flatMap(([area, rows]) => rows.map(([id, m, weight, o]) => ({ id: `${area}_${id}`, area, weight, members: parse(m), elite: true, ...o })));
/** 某区可刷的怪包 id（含伏击）。 */
export const packsOf = (area: string): string[] => (T[area] ?? []).map((r) => `${area}_${r[0]}`);
