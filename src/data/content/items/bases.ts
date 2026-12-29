import { defineContent, type ItemBaseDef } from '../../types';
const A = (id: string, name: string, slot: ItemBaseDef['slot'], minLevel: number, look: 1 | 2 | 3, armorMult: number, icon: string): ItemBaseDef => ({ id, name, slot, minLevel, look, armorMult, icon });
/** 底材。同部位按 minLevel 替换外观档；职业兵刃/法宝用 cls 限定。 */
export default defineContent({
  itemBases: [
    { id: 'sword_iron', name: '铁剑', slot: 'weapon', cls: 'sword', weaponKind: 'sword', minLevel: 1, aps: 1.3, damageMult: 1, icon: 'sword1', look: 1 },
    { id: 'sword_willow', name: '柳叶剑', slot: 'weapon', cls: 'sword', weaponKind: 'sword', minLevel: 4, aps: 1.45, damageMult: 0.9, icon: 'sword1', look: 1 },
    { id: 'sword_wide', name: '阔锋剑', slot: 'weapon', cls: 'sword', weaponKind: 'sword', minLevel: 4, aps: 1.15, damageMult: 1.14, icon: 'sword2', look: 1 },
    { id: 'sword_qing', name: '青锋剑', slot: 'weapon', cls: 'sword', weaponKind: 'sword', minLevel: 15, aps: 1.35, damageMult: 1, icon: 'sword2', look: 2 },
    { id: 'sword_star', name: '陨星剑', slot: 'weapon', cls: 'sword', weaponKind: 'sword', minLevel: 35, aps: 1.35, damageMult: 1, icon: 'sword3', look: 3 },
    { id: 'off_sheath', name: '剑匣', slot: 'offhand', cls: 'sword', minLevel: 1, armorMult: 0.6, icon: 'sheath', look: 1, implicit: [{ stat: 'critChance', min: 0.02, max: 0.04 }] },
    A('head_cloth', '束发巾', 'head', 1, 1, 0.9, 'head1'), A('head_crown', '玄铁冠', 'head', 12, 2, 1, 'head2'), A('head_cloud', '云雷冠', 'head', 35, 3, 1, 'head3'),
    A('chest_cloth', '粗布道袍', 'chest', 1, 1, 0.9, 'chest1'), A('chest_scale', '鳞甲道衣', 'chest', 12, 2, 1, 'chest2'), A('chest_cloud', '云雷法衣', 'chest', 35, 3, 1, 'chest3'),
    A('bracer_cloth', '缠腕', 'bracer', 1, 1, 0.9, 'bracer1'), A('bracer_iron', '铁护腕', 'bracer', 12, 2, 1, 'bracer2'), A('bracer_cloud', '云雷腕', 'bracer', 35, 3, 1, 'bracer3'),
    A('belt_rope', '麻绦', 'belt', 1, 1, 0.9, 'belt1'), A('belt_jade', '玉带', 'belt', 12, 2, 1, 'belt2'), A('belt_cloud', '云雷带', 'belt', 35, 3, 1, 'belt3'),
    A('boots_straw', '芒鞋', 'boots', 1, 1, 0.9, 'boots1'), A('boots_cloud', '踏云履', 'boots', 12, 2, 1, 'boots2'), A('boots_thunder', '云雷靴', 'boots', 35, 3, 1, 'boots3'),
    { id: 'amulet_bone', name: '骨符坠', slot: 'amulet', minLevel: 1, icon: 'amulet1', look: 1 }, { id: 'amulet_jade', name: '古玉坠', slot: 'amulet', minLevel: 15, icon: 'amulet2', look: 2 },
    { id: 'ring_bronze', name: '铜指环', slot: 'ring', minLevel: 1, icon: 'ring1', look: 1 }, { id: 'ring_jade', name: '玉扳指', slot: 'ring', minLevel: 15, icon: 'ring2', look: 2 },
  ],
});
