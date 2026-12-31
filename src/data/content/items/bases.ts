import { defineContent, type ClassId, type ItemBaseDef, type ItemSlot, type WeaponKind } from '../../types';
type Look = 1 | 2 | 3; const lookOf = (lv: number): Look => (lv < 14 ? 1 : lv < 35 ? 2 : 3);
const W = (id: string, name: string, cls: ClassId, weaponKind: WeaponKind, minLevel: number, aps: number, damageMult: number, icon: string): ItemBaseDef => ({ id, name, slot: 'weapon', cls, weaponKind, minLevel, aps, damageMult, icon: icon + lookOf(minLevel), look: lookOf(minLevel) });
const O = (id: string, name: string, cls: ClassId, minLevel: number, icon: string): ItemBaseDef => ({ id, name, slot: 'offhand', cls, minLevel, icon, look: lookOf(minLevel) });
const A = (id: string, name: string, slot: ItemSlot, minLevel: number): ItemBaseDef => ({ id, name, slot, minLevel, icon: slot + lookOf(minLevel), look: lookOf(minLevel) });
const J = (id: string, name: string, slot: 'amulet' | 'ring', minLevel: number): ItemBaseDef => ({ id, name, slot, minLevel, icon: slot + (minLevel < 14 ? 1 : 2), look: lookOf(minLevel) });

/** 底材。同部位按 minLevel 换代；兵刃分快慢两路，其余部位的底材只管名字与样子。 */
export default defineContent({
  itemBases: [
    // ── 剑修：长剑。快剑叠命中，阔剑重单发 ──
    W('sword_iron', '铁剑', 'sword', 'sword', 1, 1.3, 1, 'sword'),
    W('sword_willow', '柳叶剑', 'sword', 'sword', 4, 1.5, 0.87, 'sword'),
    W('sword_wide', '阔锋剑', 'sword', 'sword', 4, 1.1, 1.18, 'sword'),
    W('sword_qing', '青锋剑', 'sword', 'sword', 15, 1.35, 0.98, 'sword'),
    W('sword_han', '寒水剑', 'sword', 'sword', 18, 1.5, 0.88, 'sword'),
    W('sword_mang', '斩蟒', 'sword', 'sword', 20, 1.1, 1.18, 'sword'),
    W('sword_star', '陨星剑', 'sword', 'sword', 35, 1.35, 0.98, 'sword'),
    W('sword_yu', '听雨剑', 'sword', 'sword', 38, 1.52, 0.87, 'sword'),
    W('sword_jin', '烬余重剑', 'sword', 'sword', 38, 1.08, 1.2, 'sword'),
    W('sword_tian', '天墟古剑', 'sword', 'sword', 52, 1.35, 1, 'sword'),
    W('sword_wuyin', '无音', 'sword', 'sword', 54, 1.55, 0.87, 'sword'),
    // ── 符修：符笔(快)与桃木法剑(重) ──
    W('brush_wolf', '狼毫符笔', 'talisman', 'talisman_brush', 1, 1.3, 1, 'brush'),
    W('brush_peach', '桃木剑', 'talisman', 'talisman_brush', 4, 1.12, 1.16, 'brush'),
    W('brush_zhu', '朱砂笔', 'talisman', 'talisman_brush', 15, 1.35, 0.98, 'brush'),
    W('brush_thunder', '雷击木剑', 'talisman', 'talisman_brush', 18, 1.12, 1.17, 'brush'),
    W('brush_bone', '骨管笔', 'talisman', 'talisman_brush', 35, 1.45, 0.92, 'brush'),
    W('brush_judge', '判官笔', 'talisman', 'talisman_brush', 38, 1.15, 1.16, 'brush'),
    W('brush_star', '点星毫', 'talisman', 'talisman_brush', 52, 1.4, 0.98, 'brush'),
    W('brush_heaven', '敕天木剑', 'talisman', 'talisman_brush', 54, 1.12, 1.19, 'brush'),
    // ── 体修：拳套(快)与禅杖(重) ──
    W('fist_wrap', '缠布拳套', 'monk', 'gauntlet', 1, 1.4, 0.94, 'fist'),
    W('staff_wood', '枣木棍', 'monk', 'staff', 3, 1.08, 1.2, 'staff'),
    W('fist_iron', '铁指虎', 'monk', 'gauntlet', 15, 1.45, 0.92, 'fist'),
    W('staff_ring', '九环锡杖', 'monk', 'staff', 18, 1.08, 1.2, 'staff'),
    W('fist_tiger', '伏虎拳套', 'monk', 'gauntlet', 35, 1.48, 0.91, 'fist'),
    W('staff_moon', '月牙铲', 'monk', 'staff', 38, 1.06, 1.22, 'staff'),
    W('fist_vajra', '金刚手', 'monk', 'gauntlet', 52, 1.5, 0.92, 'fist'),
    W('staff_sumeru', '须弥杖', 'monk', 'staff', 54, 1.06, 1.24, 'staff'),
    // ── 法宝 ──
    O('off_sheath', '剑匣', 'sword', 1, 'sheath'),
    O('off_sheath_black', '乌木剑匣', 'sword', 15, 'sheath'),
    O('off_tassel', '七星剑穗', 'sword', 18, 'sheath'),
    O('off_sheath_jade', '寒玉剑匣', 'sword', 35, 'sheath'),
    O('off_sheath_star', '周天剑匣', 'sword', 52, 'sheath'),
    O('off_box', '符匣', 'talisman', 1, 'seal'),
    O('off_seal', '铜法印', 'talisman', 15, 'seal'),
    O('off_bell', '招魂铃', 'talisman', 18, 'seal'),
    O('off_mirror', '照妖镜', 'talisman', 35, 'seal'),
    O('off_seal_jade', '天师玉印', 'talisman', 52, 'seal'),
    O('off_beads', '菩提念珠', 'monk', 1, 'beads'),
    O('off_fish', '铁木鱼', 'monk', 15, 'beads'),
    O('off_beads_bone', '人骨念珠', 'monk', 18, 'beads'),
    O('off_bowl', '紫金钵', 'monk', 35, 'beads'),
    O('off_sutra', '贝叶经函', 'monk', 52, 'beads'),
    // ── 防具 ──
    A('head_cloth', '束发巾', 'head', 1), A('head_crown', '玄铁冠', 'head', 12), A('head_bamboo', '竹骨笠', 'head', 22), A('head_cloud', '云雷冠', 'head', 35), A('head_ghost', '鬼面盔', 'head', 38), A('head_star', '列宿冠', 'head', 50),
    A('chest_cloth', '粗布道袍', 'chest', 1), A('chest_scale', '鳞甲道衣', 'chest', 12), A('chest_crane', '鹤氅', 'chest', 22), A('chest_cloud', '云雷法衣', 'chest', 35), A('chest_soldier', '阴兵残甲', 'chest', 38), A('chest_heaven', '天衣残缕', 'chest', 50),
    A('bracer_cloth', '缠腕', 'bracer', 1), A('bracer_iron', '铁护腕', 'bracer', 12), A('bracer_snake', '蛇蜕腕', 'bracer', 22), A('bracer_cloud', '云雷腕', 'bracer', 35), A('bracer_ghost', '囚魂锁腕', 'bracer', 38), A('bracer_star', '摘星护臂', 'bracer', 50),
    A('belt_rope', '麻绦', 'belt', 1), A('belt_jade', '玉带', 'belt', 12), A('belt_gourd', '葫芦绦', 'belt', 22), A('belt_cloud', '云雷带', 'belt', 35), A('belt_bone', '百骨带', 'belt', 38), A('belt_star', '银河束带', 'belt', 50),
    A('boots_straw', '芒鞋', 'boots', 1), A('boots_cloud', '踏云履', 'boots', 12), A('boots_wind', '追风屐', 'boots', 22), A('boots_thunder', '云雷靴', 'boots', 35), A('boots_grave', '守陵靴', 'boots', 38), A('boots_star', '步虚履', 'boots', 50),
    // ── 佩饰 ──
    J('amulet_bone', '骨符坠', 'amulet', 1), J('amulet_jade', '古玉坠', 'amulet', 15), J('amulet_lock', '长命锁', 'amulet', 18), J('amulet_eye', '龙睛坠', 'amulet', 35), J('amulet_moon', '残月珏', 'amulet', 38), J('amulet_ash', '天烬坠', 'amulet', 50),
    J('ring_bronze', '铜指环', 'ring', 1), J('ring_jade', '玉扳指', 'ring', 15), J('ring_silver', '银丝戒', 'ring', 18), J('ring_bone', '指骨戒', 'ring', 35), J('ring_coil', '盘蛇戒', 'ring', 38), J('ring_ash', '余烬戒', 'ring', 50),
  ],
});
