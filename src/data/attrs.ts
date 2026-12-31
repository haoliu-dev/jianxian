import type { ClassId, ItemSlot, StatMod } from './types';
/**
 * 装备上只会出现这九种属性，全部是百分比（0.12 = 12%）；兵刃的主属性是兵刃伤害，另算。
 * main/sub：[1 级下限, 上限, 60 级下限, 上限]，单位 %。60 级上限乘上古 1.3、强化到顶（主 ×1.75、副 ×1.25）后，
 * 暴击率全身合计不过七成、冷却不过三成、移速不过两成五：加上心法与道行也到不了 75%、40%、35%。
 */
export type AttrId = 'atk' | 'life' | 'crit' | 'critdmg' | 'aspd' | 'cdr' | 'surge' | 'mastery' | 'move';
type Span = [number, number, number, number];
export interface AttrDef { name: string; main?: Span; sub?: Span; mods: (v: number, cls: ClassId) => StatMod[] }
export const ATTRS: Record<AttrId, AttrDef> = {
  atk: { name: '攻击', main: [5, 7, 28, 36], sub: [2, 3, 7, 10], mods: (value) => [{ stat: 'damage', value }] },
  life: { name: '气血', main: [6, 9, 30, 38], sub: [3, 5, 8, 12], mods: (value) => [{ stat: 'maxLife', kind: 'inc', value }] },
  crit: { name: '暴击率', main: [2, 3, 5.5, 7], sub: [0.6, 0.8, 1.4, 2], mods: (value) => [{ stat: 'critChance', value }] },
  critdmg: { name: '暴击伤害', main: [10, 14, 50, 62], sub: [4, 6, 13, 18], mods: (value) => [{ stat: 'critDamage', value }] },
  aspd: { name: '攻速', main: [2, 3, 5.5, 7], sub: [1, 1.5, 2.5, 3.8], mods: (value) => [{ stat: 'attackSpeed', kind: 'inc', value }] },
  cdr: { name: '冷却', main: [2.5, 3.5, 5, 6.5], sub: [1, 1.5, 2, 3], mods: (value) => [{ stat: 'cooldown', value }] },
  surge: { name: '聚势', main: [5, 7, 13, 17], sub: [2, 3, 6, 9], mods: (value, cls) => [{ stat: 'momentumGain', value }, { stat: 'resourceGain', value }, ...(cls === 'talisman' ? [{ stat: 'resourceRegen' as const, kind: 'inc' as const, value }] : [])] },
  mastery: { name: '专精', main: [8, 11, 28, 36], sub: [3, 4, 9, 13], mods: (value) => [{ stat: 'mastery', value }] },
  move: { name: '移速', main: [4, 5, 8, 10], mods: (value) => [{ stat: 'moveSpeed', kind: 'inc', value }] },
};
export const ATTR_IDS = Object.keys(ATTRS) as AttrId[];
/** 专精随门派改名：一条属性，三派三种意思 */
const MASTERY: Record<ClassId, string> = { sword: '饮血', talisman: '咒力', monk: '反震' };
export const attrName = (id: AttrId, cls: ClassId): string => (id === 'mastery' ? MASTERY[cls] : ATTRS[id].name);
/** 主属性由部位定；并列的随机取一。兵刃的主属性是兵刃伤害 */
export const MAINS: Record<ItemSlot, readonly AttrId[]> = { weapon: [], offhand: ['mastery'], head: ['crit', 'critdmg'], chest: ['life'], bracer: ['atk'], belt: ['cdr', 'surge'], boots: ['move'], amulet: ['atk', 'critdmg'], ring: ['atk', 'crit', 'aspd'] };
/** 各部位可出的副属性。暴击率只在兵刃、护腕出副属性，攻速、冷却也只在三四处，免得堆过头；同件不与主属性重复 */
export const SUBS: Record<ItemSlot, readonly AttrId[]> = {
  weapon: ['atk', 'crit', 'critdmg', 'aspd', 'surge', 'mastery'], offhand: ['atk', 'critdmg', 'cdr', 'surge', 'life'], head: ['atk', 'cdr', 'life', 'surge', 'mastery'], chest: ['atk', 'critdmg', 'surge', 'mastery'], bracer: ['crit', 'critdmg', 'aspd', 'life', 'mastery'],
  belt: ['atk', 'critdmg', 'life', 'surge', 'mastery'], boots: ['atk', 'cdr', 'life', 'surge', 'mastery'], amulet: ['atk', 'critdmg', 'cdr', 'life', 'surge', 'mastery'], ring: ['atk', 'critdmg', 'aspd', 'life', 'surge', 'mastery'],
};
const STEP: [number, number][] = [[1, 0], [20, 0.38], [40, 0.7], [60, 1]];
/** 某物等的掷点区间（小数）。k：品质与上古的倍率 */
export function span(id: AttrId, main: boolean, ilvl: number, k = 1): [number, number] {
  const s = (main ? ATTRS[id].main : ATTRS[id].sub)!; let i = 0; while (i < 2 && ilvl >= STEP[i + 1]![0]) i++; const [a, x] = STEP[i]!, [b, y] = STEP[i + 1]!, u = x + ((Math.min(60, ilvl) - a) / (b - a)) * (y - x), f = (lo: number, hi: number): number => Math.round((lo + (hi - lo) * u) * k * 10) / 1000; return [f(s[0], s[2]), f(s[1], s[3])];
}
