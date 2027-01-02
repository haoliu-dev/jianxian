import type { ClassId, StatMod } from './types';
/** 装备上只会出现这九种属性，全部是百分比（0.12 = 12%）。每件三条、各自到多少封顶，见 gear.ts。 */
export type AttrId = 'atk' | 'life' | 'crit' | 'critdmg' | 'aspd' | 'cdr' | 'surge' | 'mastery' | 'move';
export interface AttrDef { name: string; mods: (v: number, cls: ClassId) => StatMod[] }
export const ATTRS: Record<AttrId, AttrDef> = {
  atk: { name: '攻击', mods: (value) => [{ stat: 'damage', value }] },
  life: { name: '气血', mods: (value) => [{ stat: 'maxLife', kind: 'inc', value }] },
  crit: { name: '暴击率', mods: (value) => [{ stat: 'critChance', value }] },
  critdmg: { name: '暴击伤害', mods: (value) => [{ stat: 'critDamage', value }] },
  aspd: { name: '攻速', mods: (value) => [{ stat: 'attackSpeed', kind: 'inc', value }] },
  cdr: { name: '冷却', mods: (value) => [{ stat: 'cooldown', value }] },
  surge: { name: '聚势', mods: (value) => [{ stat: 'momentumGain', value }] },
  mastery: { name: '专精', mods: (value) => [{ stat: 'mastery', value }] },
  move: { name: '移速', mods: (value) => [{ stat: 'moveSpeed', kind: 'inc', value }] },
};
export const ATTR_IDS = Object.keys(ATTRS) as AttrId[];
/** 专精随门派改名：一条属性，三派三种意思 */
const MASTERY: Record<ClassId, string> = { sword: '饮血', talisman: '咒力', monk: '反震' };
export const attrName = (id: AttrId, cls: ClassId): string => (id === 'mastery' ? MASTERY[cls] : ATTRS[id].name);
