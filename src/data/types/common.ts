/** 全项目共享的基础枚举。只加不删：存档与音频/美术按字符串引用。 */
export type ClassId = 'sword' | 'talisman' | 'monk';
export type Element = 'physical' | 'fire' | 'lightning' | 'cold' | 'poison' | 'holy';
/** 打击分量：决定顿帧、震屏、音效档位、飘字大小。 */
export type HitWeight = 'light' | 'medium' | 'heavy' | 'massive';
/** 受击者材质：决定命中声与碎屑。 */
export type Surface = 'flesh' | 'bone' | 'paper' | 'spirit' | 'stone' | 'wood' | 'armor' | 'chitin' | 'ice'
  /** 妖怪材质：皮毛 陶 菌伞 灯笼(纸+火) 蝉壳 */
  | 'fur' | 'pottery' | 'spore' | 'lantern' | 'husk';
/** 六件穿定的装备：兵刃、法宝、冠、履各管一个键，衣与佩只管属性 */
export type SlotId = 'weapon' | 'offhand' | 'head' | 'boots' | 'chest' | 'amulet';

export const SLOTS: readonly SlotId[] = ['weapon', 'offhand', 'head', 'boots', 'chest', 'amulet'];
export const ELEMENTS: readonly Element[] = ['physical', 'fire', 'lightning', 'cold', 'poison', 'holy'];
export const CLASS_IDS: readonly ClassId[] = ['sword', 'talisman', 'monk'];

export const ELEMENT_NAME: Record<Element, string> = { physical: '物理', fire: '火焰', lightning: '雷霆', cold: '冰霜', poison: '毒蛊', holy: '金光' };
export const SLOT_NAME: Record<SlotId, string> = { weapon: '兵刃', offhand: '法宝', head: '冠', boots: '履', chest: '衣', amulet: '佩' };
