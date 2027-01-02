import type { AttrId } from './attrs';
import type { ClassId, SkillCategory, SlotId } from './types';
/**
 * 六件穿定的装备。全部数值在这一张表里：每件恰好三条属性，每条写“等级或层数 → 上限”。
 * 灵卷的数值掷在上限的 ROLL.lo 到十成之间；玩家不用看这张表，更高的自动附上。
 */
/** 一格：1/20/40/60 级的上限、30 层时的上限、其后每 10 层再加多少（0 = 到顶不涨），单位 % */
export type Cell = readonly [lv1: number, lv20: number, lv40: number, lv60: number, deep30: number, per10: number];
export const GEAR: Record<SlotId, { /** 管哪个键；衣、佩不管键 */ key?: SkillCategory; /** 底子：强化涨的就是它 */ base: string; /** 每强化一级涨几成 */ temper: number; attrs: Partial<Record<AttrId, Cell>> }> = {
  weapon: { key: 'primary', base: '兵刃伤害', temper: 0.03, attrs: { atk: [5, 17, 46, 75, 104, 5], crit: [3, 8, 14, 20, 20, 0], aspd: [3, 8, 14, 20, 20, 0] } },
  offhand: { key: 'core', base: '战技伤害', temper: 0.015, attrs: { atk: [4, 14, 38, 62, 86, 4], cdr: [4, 9, 13, 17, 17, 0], mastery: [12, 28, 46, 65, 84, 3] } },
  head: { key: 'ultimate', base: '绝技伤害', temper: 0.015, attrs: { atk: [4, 14, 38, 62, 86, 4], surge: [8, 18, 26, 34, 34, 0], mastery: [10, 23, 38, 55, 72, 3] } },
  boots: { key: 'mobility', base: '护甲', temper: 0.015, attrs: { move: [6, 11, 16, 20, 20, 0], aspd: [2, 6, 10, 15, 15, 0], cdr: [3, 7, 10, 13, 13, 0] } },
  chest: { base: '气血', temper: 0.01, attrs: { life: [18, 48, 78, 110, 140, 6], surge: [6, 13, 20, 26, 26, 0], mastery: [9, 21, 35, 50, 65, 3] } },
  amulet: { base: '暴击伤害', temper: 0.02, attrs: { crit: [3, 10, 19, 28, 28, 0], critdmg: [20, 55, 102, 145, 195, 8], atk: [4, 14, 38, 62, 86, 4] } },
};
export const attrsOf = (slot: SlotId): AttrId[] => Object.keys(GEAR[slot].attrs) as AttrId[];
/** 全部十八格 */
export const CELLS: readonly { slot: SlotId; attr: AttrId; i: number }[] = (Object.keys(GEAR) as SlotId[]).flatMap((slot) => attrsOf(slot).map((attr, i) => ({ slot, attr, i })));
/** 全身长期生效的合计上限，境界给的也算在内；战斗里临时的加成不算。到顶之后只有攻击、气血、暴击伤害、专精随层数再长 */
export const CAP = { critChance: 0.6, cooldown: 0.35, attackSpeed: 0.4, moveSpeed: 0.25 } as const;
const LV = [1, 20, 40, 60] as const;
/** 某格在这个等级、这一层的上限（小数） */
export function capOf(slot: SlotId, attr: AttrId, lv: number, layer = 0): number {
  const c = GEAR[slot].attrs[attr]!; let i = 0; while (i < 2 && lv >= LV[i + 1]!) i++; const u = Math.min(1, Math.max(0, (lv - LV[i]!) / (LV[i + 1]! - LV[i]!)));
  return (c[i]! + (c[i + 1]! - c[i]!) * u + (Math.min(layer, 30) / 30) * (c[4] - c[3]) + (Math.max(0, layer - 30) / 10) * c[5]) / 100;
}
/** 灵卷掷在上限的几成：浅处 lo 起，越深越贴近十成；30 层起不低于 deep */
export const ROLL = { lo: 0.7, deep: 0.9 };
export const rollSpan = (layer: number): [number, number] => [ROLL.lo + (ROLL.deep - ROLL.lo) * Math.min(1, layer / 30), 1];
/** 兵刃伤害：跟着等级长；过的层越深再利几分 */
export const honed = (layer: number): number => 1 + (layer / 10) * 0.04;

// ───── 样子：穿定不换，到境界自己换模样 ─────
type Look3 = readonly [[id: string, name: string], [id: string, name: string], [id: string, name: string]];
const both = <T>(x: T): Record<ClassId, T> => ({ sword: x, talisman: x, monk: x });
export const ART: Record<SlotId, Record<ClassId, Look3>> = {
  weapon: { sword: [['sword_iron', '铁剑'], ['sword_qing', '青锋剑'], ['sword_star', '陨星剑']], talisman: [['brush_wolf', '狼毫符笔'], ['brush_zhu', '朱砂笔'], ['brush_star', '点星毫']], monk: [['fist_wrap', '缠布拳套'], ['fist_iron', '铁指虎'], ['fist_vajra', '金刚手']] },
  offhand: { sword: [['off_sheath', '剑匣'], ['off_sheath_black', '乌木剑匣'], ['off_sheath_star', '周天剑匣']], talisman: [['off_box', '符匣'], ['off_seal', '铜法印'], ['off_seal_jade', '天师玉印']], monk: [['off_beads', '菩提念珠'], ['off_fish', '铁木鱼'], ['off_sutra', '贝叶经函']] },
  head: both<Look3>([['head_cloth', '束发巾'], ['head_crown', '玄铁冠'], ['head_star', '列宿冠']]),
  boots: both<Look3>([['boots_straw', '芒鞋'], ['boots_cloud', '踏云履'], ['boots_star', '步虚履']]),
  chest: both<Look3>([['chest_cloth', '粗布道袍'], ['chest_crane', '鹤氅'], ['chest_heaven', '天衣']]),
  amulet: both<Look3>([['amulet_bone', '骨符坠'], ['amulet_jade', '古玉坠'], ['amulet_ash', '天烬坠']]),
};
/** 境界 → 外观档 1..3：金丹、化神各换一次 */
export const lookOf = (realm: number): 1 | 2 | 3 => (realm < 2 ? 1 : realm < 4 ? 2 : 3);
export const artOf = (slot: SlotId, cls: ClassId, realm: number): { id: string; name: string } => { const [id, name] = ART[slot][cls][lookOf(realm) - 1]!; return { id, name }; };
