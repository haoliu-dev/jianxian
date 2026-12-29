/** 全项目共享的基础枚举。只加不删：存档与音频/美术按字符串引用。 */
export type ClassId = 'sword' | 'talisman' | 'monk';
export type Element = 'physical' | 'fire' | 'lightning' | 'cold' | 'poison' | 'holy';
/** 打击分量：决定顿帧、震屏、音效档位、飘字大小。 */
export type HitWeight = 'light' | 'medium' | 'heavy' | 'massive';
/** 受击者材质：决定命中声与碎屑。 */
export type Surface = 'flesh' | 'bone' | 'paper' | 'spirit' | 'stone' | 'wood' | 'armor' | 'chitin' | 'ice'
  /** 妖怪材质：皮毛 陶 菌伞 灯笼(纸+火) 蝉壳 */
  | 'fur' | 'pottery' | 'spore' | 'lantern' | 'husk';
/** 凡/灵/宝/仙器/套装 */
export type ItemQuality = 'magic' | 'rare' | 'legendary' | 'set';
/** 装备栏位（两枚戒指分开）。 */
export type SlotId = 'weapon' | 'offhand' | 'head' | 'chest' | 'bracer' | 'belt' | 'boots' | 'amulet' | 'ring1' | 'ring2';
/** 物品自身的部位（戒指不分左右）。 */
export type ItemSlot = Exclude<SlotId, 'ring1' | 'ring2'> | 'ring';

export const SLOTS: readonly SlotId[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
export const ELEMENTS: readonly Element[] = ['physical', 'fire', 'lightning', 'cold', 'poison', 'holy'];
export const CLASS_IDS: readonly ClassId[] = ['sword', 'talisman', 'monk'];

export const ELEMENT_NAME: Record<Element, string> = { physical: '物理', fire: '火焰', lightning: '雷霆', cold: '冰霜', poison: '毒蛊', holy: '金光' };
export const QUALITY_NAME: Record<ItemQuality, string> = { magic: '灵品', rare: '宝品', legendary: '仙器', set: '套装' };
export const SLOT_NAME: Record<ItemSlot, string> = { weapon: '兵刃', offhand: '法宝', head: '冠', chest: '衣', bracer: '护腕', belt: '腰带', boots: '履', amulet: '项坠', ring: '戒指' };
