import { defineContent, type ClassId, type ItemBaseDef, type ItemSlot, type StatId, type WeaponKind } from '../../types';
type Look = 1 | 2 | 3; const lookOf = (lv: number): Look => (lv < 14 ? 1 : lv < 35 ? 2 : 3);
type Imp = [StatId, number, number, ('inc' | 'flat')?];
const imp = (l: Imp[]): NonNullable<ItemBaseDef['implicit']> => l.map(([stat, min, max, kind]) => ({ stat, min, max, ...(kind ? { kind } : {}) }));
const W = (id: string, name: string, cls: ClassId, weaponKind: WeaponKind, minLevel: number, aps: number, damageMult: number, icon: string, i?: Imp[]): ItemBaseDef => ({ id, name, slot: 'weapon', cls, weaponKind, minLevel, aps, damageMult, icon: icon + lookOf(minLevel), look: lookOf(minLevel), ...(i ? { implicit: imp(i) } : {}) });
const O = (id: string, name: string, cls: ClassId, minLevel: number, icon: string, armorMult: number, i: Imp[]): ItemBaseDef => ({ id, name, slot: 'offhand', cls, minLevel, armorMult, icon, look: lookOf(minLevel), implicit: imp(i) });
const A = (id: string, name: string, slot: ItemSlot, minLevel: number, armorMult: number, i?: Imp[]): ItemBaseDef => ({ id, name, slot, minLevel, armorMult, icon: slot + lookOf(minLevel), look: lookOf(minLevel), ...(i ? { implicit: imp(i) } : {}) });
const J = (id: string, name: string, slot: 'amulet' | 'ring', minLevel: number, i: Imp[]): ItemBaseDef => ({ id, name, slot, minLevel, icon: slot + (minLevel < 14 ? 1 : 2), look: lookOf(minLevel), implicit: imp(i) });

/** 底材。同部位按 minLevel 换代；一代里并列的底材在攻速/护甲/固有属性上取舍。 */
export default defineContent({
  itemBases: [
    // ── 剑修：长剑。快剑叠命中，阔剑重单发 ──
    W('sword_iron', '铁剑', 'sword', 'sword', 1, 1.3, 1, 'sword'),
    W('sword_willow', '柳叶剑', 'sword', 'sword', 4, 1.5, 0.87, 'sword'),
    W('sword_wide', '阔锋剑', 'sword', 'sword', 4, 1.1, 1.18, 'sword'),
    W('sword_qing', '青锋剑', 'sword', 'sword', 15, 1.35, 0.98, 'sword', [['critChance', 0.01, 0.03]]),
    W('sword_han', '寒水剑', 'sword', 'sword', 18, 1.5, 0.88, 'sword', [['attackSpeed', 0.02, 0.04, 'inc']]),
    W('sword_mang', '斩蟒', 'sword', 'sword', 20, 1.1, 1.18, 'sword', [['critDamage', 0.08, 0.15]]),
    W('sword_star', '陨星剑', 'sword', 'sword', 35, 1.35, 0.98, 'sword', [['critDamage', 0.12, 0.2]]),
    W('sword_yu', '听雨剑', 'sword', 'sword', 38, 1.52, 0.87, 'sword', [['attackSpeed', 0.03, 0.06, 'inc']]),
    W('sword_jin', '烬余重剑', 'sword', 'sword', 38, 1.08, 1.2, 'sword', [['damage', 0.04, 0.08]]),
    W('sword_tian', '天墟古剑', 'sword', 'sword', 52, 1.35, 1, 'sword', [['critDamage', 0.18, 0.28]]),
    W('sword_wuyin', '无音', 'sword', 'sword', 54, 1.55, 0.87, 'sword', [['critChance', 0.03, 0.05]]),
    // ── 符修：符笔(快)与桃木法剑(重) ──
    W('brush_wolf', '狼毫符笔', 'talisman', 'talisman_brush', 1, 1.3, 1, 'brush'),
    W('brush_peach', '桃木剑', 'talisman', 'talisman_brush', 4, 1.12, 1.16, 'brush'),
    W('brush_zhu', '朱砂笔', 'talisman', 'talisman_brush', 15, 1.35, 0.98, 'brush', [['maxResource', 6, 12]]),
    W('brush_thunder', '雷击木剑', 'talisman', 'talisman_brush', 18, 1.12, 1.17, 'brush', [['critDamage', 0.08, 0.15]]),
    W('brush_bone', '骨管笔', 'talisman', 'talisman_brush', 35, 1.45, 0.92, 'brush', [['attackSpeed', 0.03, 0.05, 'inc']]),
    W('brush_judge', '判官笔', 'talisman', 'talisman_brush', 38, 1.15, 1.16, 'brush', [['critChance', 0.02, 0.04]]),
    W('brush_star', '点星毫', 'talisman', 'talisman_brush', 52, 1.4, 0.98, 'brush', [['damage', 0.05, 0.09]]),
    W('brush_heaven', '敕天木剑', 'talisman', 'talisman_brush', 54, 1.12, 1.19, 'brush', [['critDamage', 0.18, 0.28]]),
    // ── 体修：拳套(快)与禅杖(重) ──
    W('fist_wrap', '缠布拳套', 'monk', 'gauntlet', 1, 1.4, 0.94, 'fist'),
    W('staff_wood', '枣木棍', 'monk', 'staff', 3, 1.08, 1.2, 'staff'),
    W('fist_iron', '铁指虎', 'monk', 'gauntlet', 15, 1.45, 0.92, 'fist', [['attackSpeed', 0.02, 0.04, 'inc']]),
    W('staff_ring', '九环锡杖', 'monk', 'staff', 18, 1.08, 1.2, 'staff', [['maxLife', 0.03, 0.05, 'inc']]),
    W('fist_tiger', '伏虎拳套', 'monk', 'gauntlet', 35, 1.48, 0.91, 'fist', [['critChance', 0.02, 0.04]]),
    W('staff_moon', '月牙铲', 'monk', 'staff', 38, 1.06, 1.22, 'staff', [['critDamage', 0.12, 0.2]]),
    W('fist_vajra', '金刚手', 'monk', 'gauntlet', 52, 1.5, 0.92, 'fist', [['damage', 0.05, 0.09]]),
    W('staff_sumeru', '须弥杖', 'monk', 'staff', 54, 1.06, 1.24, 'staff', [['maxLife', 0.06, 0.1, 'inc']]),
    // ── 法宝 ──
    O('off_sheath', '剑匣', 'sword', 1, 'sheath', 0.6, [['critChance', 0.02, 0.04]]),
    O('off_sheath_black', '乌木剑匣', 'sword', 15, 'sheath', 0.7, [['critChance', 0.025, 0.045]]),
    O('off_tassel', '七星剑穗', 'sword', 18, 'sheath', 0.4, [['damage', 0.05, 0.08]]),
    O('off_sheath_jade', '寒玉剑匣', 'sword', 35, 'sheath', 0.8, [['critChance', 0.035, 0.055]]),
    O('off_sheath_star', '周天剑匣', 'sword', 52, 'sheath', 0.9, [['critChance', 0.04, 0.065]]),
    O('off_box', '符匣', 'talisman', 1, 'seal', 0.5, [['cooldown', 0.02, 0.04]]),
    O('off_seal', '铜法印', 'talisman', 15, 'seal', 0.6, [['damage', 0.05, 0.08]]),
    O('off_bell', '招魂铃', 'talisman', 18, 'seal', 0.5, [['cooldown', 0.03, 0.05]]),
    O('off_mirror', '照妖镜', 'talisman', 35, 'seal', 0.7, [['critChance', 0.035, 0.055]]),
    O('off_seal_jade', '天师玉印', 'talisman', 52, 'seal', 0.8, [['cooldown', 0.045, 0.065]]),
    O('off_beads', '菩提念珠', 'monk', 1, 'beads', 0.9, [['maxLife', 0.03, 0.05, 'inc']]),
    O('off_fish', '铁木鱼', 'monk', 15, 'beads', 1.2, [['resAll', 0.02, 0.04]]),
    O('off_beads_bone', '人骨念珠', 'monk', 18, 'beads', 0.9, [['critChance', 0.025, 0.045]]),
    O('off_bowl', '紫金钵', 'monk', 35, 'beads', 1.4, [['maxLife', 0.05, 0.08, 'inc']]),
    O('off_sutra', '贝叶经函', 'monk', 52, 'beads', 1.4, [['damageReduction', 0.03, 0.05]]),
    // ── 防具：每代一式，中后期另有「轻/重」取舍 ──
    A('head_cloth', '束发巾', 'head', 1, 0.9), A('head_crown', '玄铁冠', 'head', 12, 1), A('head_bamboo', '竹骨笠', 'head', 22, 0.85, [['moveSpeed', 0.01, 0.03, 'inc']]), A('head_cloud', '云雷冠', 'head', 35, 1), A('head_ghost', '鬼面盔', 'head', 38, 1.15), A('head_star', '列宿冠', 'head', 50, 1.05, [['critChance', 0.01, 0.02]]),
    A('chest_cloth', '粗布道袍', 'chest', 1, 0.9), A('chest_scale', '鳞甲道衣', 'chest', 12, 1), A('chest_crane', '鹤氅', 'chest', 22, 0.85, [['resAll', 0.02, 0.04]]), A('chest_cloud', '云雷法衣', 'chest', 35, 1), A('chest_soldier', '阴兵残甲', 'chest', 38, 1.18), A('chest_heaven', '天衣残缕', 'chest', 50, 1.05, [['maxLife', 0.03, 0.05, 'inc']]),
    A('bracer_cloth', '缠腕', 'bracer', 1, 0.9), A('bracer_iron', '铁护腕', 'bracer', 12, 1), A('bracer_snake', '蛇蜕腕', 'bracer', 22, 0.85, [['attackSpeed', 0.01, 0.02, 'inc']]), A('bracer_cloud', '云雷腕', 'bracer', 35, 1), A('bracer_ghost', '囚魂锁腕', 'bracer', 38, 1.15), A('bracer_star', '摘星护臂', 'bracer', 50, 1.05, [['critDamage', 0.05, 0.1]]),
    A('belt_rope', '麻绦', 'belt', 1, 0.9), A('belt_jade', '玉带', 'belt', 12, 1), A('belt_gourd', '葫芦绦', 'belt', 22, 0.85, [['maxLife', 0.02, 0.03, 'inc']]), A('belt_cloud', '云雷带', 'belt', 35, 1), A('belt_bone', '百骨带', 'belt', 38, 1.15), A('belt_star', '银河束带', 'belt', 50, 1.05, [['cooldown', 0.01, 0.025]]),
    A('boots_straw', '芒鞋', 'boots', 1, 0.9), A('boots_cloud', '踏云履', 'boots', 12, 1), A('boots_wind', '追风屐', 'boots', 22, 0.8, [['moveSpeed', 0.02, 0.04, 'inc']]), A('boots_thunder', '云雷靴', 'boots', 35, 1), A('boots_grave', '守陵靴', 'boots', 38, 1.15), A('boots_star', '步虚履', 'boots', 50, 1, [['moveSpeed', 0.03, 0.05, 'inc']]),
    // ── 佩饰：固有属性决定选哪一枚 ──
    J('amulet_bone', '骨符坠', 'amulet', 1, [['damage', 0.02, 0.04]]), J('amulet_jade', '古玉坠', 'amulet', 15, [['resAll', 0.03, 0.05]]), J('amulet_lock', '长命锁', 'amulet', 18, [['maxLife', 0.04, 0.06, 'inc']]), J('amulet_eye', '龙睛坠', 'amulet', 35, [['critDamage', 0.12, 0.2]]), J('amulet_moon', '残月珏', 'amulet', 38, [['cooldown', 0.03, 0.05]]), J('amulet_ash', '天烬坠', 'amulet', 50, [['damage', 0.07, 0.11]]),
    J('ring_bronze', '铜指环', 'ring', 1, [['critDamage', 0.03, 0.06]]), J('ring_jade', '玉扳指', 'ring', 15, [['damage', 0.02, 0.04]]), J('ring_silver', '银丝戒', 'ring', 18, [['attackSpeed', 0.02, 0.03, 'inc']]), J('ring_bone', '指骨戒', 'ring', 35, [['critChance', 0.015, 0.025]]), J('ring_coil', '盘蛇戒', 'ring', 38, [['attackSpeed', 0.03, 0.045, 'inc']]), J('ring_ash', '余烬戒', 'ring', 50, [['critDamage', 0.12, 0.18]]),
  ],
});
