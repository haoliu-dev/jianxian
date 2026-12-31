import { defineContent } from '../../types';
/** 自动生成：node tools/gen_props.mjs。手工件写在 props.ts。 */
export default defineContent({
  props: [
    { id: 'altar', model: 'act1_altar', fallback: 'crate', radius: 1.1 },
    { id: 'bridge', model: 'act1_bridge', fallback: 'crate', radius: 0 },
    { id: 'chest', model: 'act1_chest', fallback: 'crate', radius: 0.55 },
    { id: 'coffin', model: 'act1_coffin', fallback: 'crate', radius: 0.7 },
    { id: 'grass', model: 'act1_grass', fallback: 'crate', radius: 0 },
    { id: 'house_ruin', model: 'act1_house_ruin', fallback: 'crate', radius: 2.6, tall: true },
    { id: 'rock_tall', model: 'act1_rock_tall', fallback: 'crate', radius: 0.7 },
    { id: 'spirit_banner', model: 'act1_spirit_banner', fallback: 'crate', radius: 0.2, tall: true },
    { id: 'stele', model: 'act1_stele', fallback: 'crate', radius: 0.85 },
    { id: 'steps', model: 'act1_steps', fallback: 'crate', radius: 0 },
    { id: 'stone_lantern_lit', model: 'act1_stone_lantern_lit', fallback: 'crate', radius: 0.4 },
    { id: 'stone_lantern_unlit', model: 'act1_stone_lantern_unlit', fallback: 'crate', radius: 0.4 },
    { id: 'wall_broken', model: 'act1_wall_broken', fallback: 'crate', radius: 1.7 },
    { id: 'waypoint', model: 'act1_waypoint', fallback: 'crate', radius: 1.3 },
    { id: 'bam_cut', model: 'bam_cut', fallback: 'crate', radius: 1.7, tall: true, sway: 0.05, breakable: { life: 1, surface: 'wood', loot: 0.35 }, wall: [1.65, 0.35] }, // 可斩竹障·整(宽 3.2，沿 X 挡路)；斩断后换 bam_cut_broken
    { id: 'bam_cut_broken', model: 'bam_cut_broken', fallback: 'crate', radius: 0 }, // 可斩竹障·断(可通行，与 bam_cut 同位)
    { id: 'bam_fence', model: 'bam_fence', fallback: 'crate', radius: 0, colliders: [[0, 0, 2, 0.16]] }, // 竹篱 4m 模块(沿 X)，矮挡
    { id: 'bam_grove', model: 'bam_grove', fallback: 'lantern', radius: 0.75, tall: true, sway: 0.1 }, // 碧竹丛·大(5 竿，高 6.5)
    { id: 'bam_lodge', model: 'bam_lodge', fallback: 'lantern', radius: 0, colliders: [[0,-1.7,2.55,0.15],[-1.1,-0.3,0.62,0.4],[-2.5,1.7,0.12,0.12],[2.5,1.7,0.12,0.12]], tall: true, walk: 0.36, lights: [{ x: 0, y: 2.1, z: 0.9, color: 0xffb060, intensity: 9, radius: 5, flicker: 0.22 }] }, // 竹寮·歇脚敞棚(NPC/宝箱/事件点)，台面 .36，正面 +Z
    { id: 'bam_pair', model: 'bam_pair', fallback: 'lantern', radius: 0.35, tall: true, sway: 0.1 }, // 碧竹·双竿斜(疏处/路边)
    { id: 'bam_red', model: 'bam_red', fallback: 'lantern', radius: 0.75, tall: true, sway: 0.1 }, // 赤竹丛(烬蚀)，与 bam_grove 同位替换
    { id: 'bam_root', model: 'bam_root', fallback: 'lantern', radius: 1.45, tall: true, lights: [{ x: 0, y: 1.1, z: 1, color: 0xff6a2a, intensity: 14, radius: 6, flicker: 0.22 }] }, // 赤竹母根·烬心(可击破的侵蚀源/刷怪点)，正面 +Z
    { id: 'bam_shoots', model: 'bam_shoots', fallback: 'crate', radius: 0.45 }, // 竹笋与苔石(路边点缀/可采)
    { id: 'burnt_bell', model: 'burnt_bell', fallback: 'lantern', radius: 0, colliders: [[-0.96,0,0.15,0.4],[0.96,0,0.15,0.4]], tall: true }, // 村口警钟(任务件 village_bell)
    { id: 'burnt_corpse_mat', model: 'burnt_corpse_mat', fallback: 'crate', radius: 0 }, // 草席裹尸(单)，长轴 Z
    { id: 'burnt_debris', model: 'burnt_debris', fallback: 'crate', radius: 0.7, lights: [{ x: 0, y: 0.5, z: 0, color: 0xff6a1e, intensity: 7, radius: 4, flicker: 0.22, flame: true }] }, // 焦梁堆，余火
    { id: 'burnt_hall', model: 'burnt_hall', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3.7, 2.7]], tall: true, lights: [{ x: 0, y: 1.7, z: -0.2, color: 0x8fd0a0, intensity: 8, radius: 5, flicker: 0.22 }] }, // 荒祠正堂，台基高 .55，正面 +Z
    { id: 'burnt_house_a', model: 'burnt_house_a', fallback: 'crate', radius: 0, colliders: [[0, 0, 3, 2.2]], tall: true, lights: [{ x: 0.9, y: 0.9, z: 0.2, color: 0xff6a1e, intensity: 14, radius: 6, flicker: 0.22 }] }, // 焚毁民居·柱架残立
    { id: 'burnt_house_b', model: 'burnt_house_b', fallback: 'crate', radius: 0, colliders: [[0, 0, 2.8, 2.1]], tall: true, lights: [{ x: 0.8, y: 1.6, z: 0.2, color: 0xff6a1e, intensity: 12, radius: 5, flicker: 0.22 }] }, // 焚毁民居·塌坐瓦顶
    { id: 'burnt_pailou', model: 'burnt_pailou', fallback: 'lantern', radius: 0, colliders: [[-1.75,0,0.15,0.2],[1.75,0,0.15,0.2]], tall: true, sway: 0.1, lights: [{ x: -1.2, y: 2, z: 0.4, color: 0xcfe6d8, intensity: 9, radius: 5, flicker: 0.22 }, { x: 1.2, y: 2, z: 0.4, color: 0xcfe6d8, intensity: 9, radius: 5, flicker: 0.22 }] }, // 白幡丧门，净宽 3.2
    { id: 'burnt_paper_bench', model: 'burnt_paper_bench', fallback: 'crate', radius: 0, colliders: [[0, 0, 1.05, 0.4]], lights: [{ x: 0.28, y: 1.1, z: -0.1, color: 0xff9a48, intensity: 7, radius: 4, flicker: 0.22 }] }, // 扎纸案
    { id: 'burnt_paper_frame', model: 'burnt_paper_frame', fallback: 'crate', radius: 0 }, // 半糊的纸人竹骨，眼未点
    { id: 'burnt_paper_horse', model: 'burnt_paper_horse', fallback: 'crate', radius: 0, colliders: [[0, 0, 0.3, 0.7]] }, // 纸马，头朝 +Z
    { id: 'burnt_paper_rack', model: 'burnt_paper_rack', fallback: 'crate', radius: 0, colliders: [[0, 0, 1.5, 0.3]], sway: 0.15 }, // 晾纸人架(纸衣+面具)
    { id: 'burnt_tree_a', model: 'burnt_tree_a', fallback: 'lantern', radius: 0, tall: true, sway: 0.05, lights: [{ x: 0, y: 1.47, z: 0.3, color: 0xff6a1e, intensity: 8, radius: 4, flicker: 0.22, flame: true }] }, // 焦树·余火
    { id: 'burnt_tree_b', model: 'burnt_tree_b', fallback: 'lantern', radius: 0, tall: true, sway: 0.05 }, // 焦树·断
    { id: 'dun_arch', model: 'dun_arch', fallback: 'lantern', radius: 0, colliders: [[-1.8,0,0.36,0.44],[1.8,0,0.36,0.44]], tall: true }, // 过道石拱 跨 4m 高 4.1
    { id: 'dun_bones', model: 'dun_bones', fallback: 'crate', radius: 0 }, // 骨堆(无碰撞)
    { id: 'dun_boss_seal', model: 'dun_boss_seal', fallback: 'lantern', radius: 1, tall: true, walk: 0.36, lights: [{ x: 0, y: 1.6, z: 1.4, color: 0xff3a1e, intensity: 26, radius: 9, flicker: 0.22 }, { x: 0, y: 1.6, z: -1.4, color: 0xff3a1e, intensity: 14, radius: 7, flicker: 0.22 }] }, // 幕一 Boss 场地中央·九钉镇尸坛 R3.4，坛面可走；棺碰撞半径 1.0
    { id: 'dun_brazier', model: 'dun_brazier', fallback: 'crate', radius: 0.42, lights: [{ x: 0, y: 1.45, z: 0, color: 0xff7a2a, intensity: 30, radius: 10, flicker: 0.22, flame: true }] }, // 青铜鼎火盆，火焰特效挂 y=1.1
    { id: 'dun_candles', model: 'dun_candles', fallback: 'crate', radius: 0, lights: [{ x: 0, y: 0.5, z: 0, color: 0xffa04a, intensity: 12, radius: 5, flicker: 0.22, flame: true }] }, // 长明烛簇与头骨
    { id: 'dun_chains', model: 'dun_chains', fallback: 'crate', radius: 0, colliders: [[-1.8,0,0.26,0.26],[1.8,0,0.26,0.26]] }, // 石桩铁链围栏，桩距 3.6m
    { id: 'dun_coffin_upright', model: 'dun_coffin_upright', fallback: 'crate', radius: 0, colliders: [[0, 0, 0.52, 0.36]] }, // 立棺，背靠墙放
    { id: 'dun_figurine', model: 'dun_figurine', fallback: 'crate', radius: 0.35 }, // 陪葬陶俑(持戈) 高 1.8
    { id: 'dun_figurine_broken', model: 'dun_figurine_broken', fallback: 'crate', radius: 0.35, breakable: { life: 1, surface: 'stone', loot: 0.35 } }, // 残俑
    { id: 'dun_lever', model: 'dun_lever', fallback: 'crate', radius: 0.5, lights: [{ x: 0, y: 0.7, z: 0.5, color: 0x5fe0b0, intensity: 5, radius: 3, flicker: 0.22 }] }, // 机关轮枢(可交互)，轮面朝 +Z
    { id: 'dun_pier', model: 'dun_pier', fallback: 'crate', radius: 0, colliders: [[0, 0, 0.62, 0.62]], tall: true }, // 墙角/丁字/十字接点，放在 4m 网格顶点
    { id: 'dun_pier_low', model: 'dun_pier_low', fallback: 'crate', radius: 0, colliders: [[0, 0, 0.62, 0.62]] }, // 近侧矮墙的接点
    { id: 'dun_pillar', model: 'dun_pillar', fallback: 'lantern', radius: 0.55, tall: true }, // 盘龙石柱 高 4
    { id: 'dun_rubble', model: 'dun_rubble', fallback: 'crate', radius: 0.8 }, // 坠石堆
    { id: 'dun_sarcophagus', model: 'dun_sarcophagus', fallback: 'crate', radius: 0, colliders: [[0, 0, 0.8, 1.4]], lights: [{ x: 0, y: 1, z: 0, color: 0x5fe08a, intensity: 8, radius: 4, flicker: 0.22 }] }, // 开盖石椁，长轴 Z
    { id: 'dun_steps', model: 'dun_steps', fallback: 'crate', radius: 0 }, // 墓阶 宽 4，自 +Z 向 -Z 升 1.02m，进深 2.5
    { id: 'dun_tomb_door', model: 'dun_tomb_door', fallback: 'crate', radius: 0, colliders: [[0, 0, 2, 0.5]], tall: true }, // 墓门(关)，4m 段；任务件 tomb_gate
    { id: 'dun_trap_firehead', model: 'dun_trap_firehead', fallback: 'crate', radius: 0, colliders: [[0, 0, 0.46, 0.3]], lights: [{ x: 0, y: 1, z: 0.8, color: 0xff6a1e, intensity: 8, radius: 4, flicker: 0.22, flame: true }] }, // 喷火兽首，喷口 (0,.94,.6) 朝 +Z
    { id: 'dun_trap_plate', model: 'dun_trap_plate', fallback: 'crate', radius: 0 }, // 地刺板(收起态)，2×2m，贴地 .05
    { id: 'dun_trap_spikes', model: 'dun_trap_spikes', fallback: 'crate', radius: 0 }, // 地刺(伸出态)，与 plate 同位切换
    { id: 'dun_urns', model: 'dun_urns', fallback: 'crate', radius: 0.6, breakable: { life: 1, surface: 'stone', loot: 0.35 } }, // 冥器陶瓮(可破坏)
    { id: 'dun_wall', model: 'dun_wall', fallback: 'crate', radius: 0, colliders: [[0, 0, 2, 0.45]], tall: true }, // 墓墙直段 4m，双面
    { id: 'dun_wall_broken', model: 'dun_wall_broken', fallback: 'crate', radius: 0, colliders: [[0, 0, 2, 0.6]], tall: true }, // 破墙段 4m，仍阻挡
    { id: 'dun_wall_door', model: 'dun_wall_door', fallback: 'crate', radius: 0, colliders: [[-1.55,0,0.5,0.45],[1.55,0,0.5,0.45]], tall: true }, // 门洞段 4m，净宽 2.0
    { id: 'dun_wall_low', model: 'dun_wall_low', fallback: 'crate', radius: 0, colliders: [[0, 0, 2, 0.45]] }, // 近侧(屏幕下方)矮墙 4m，不挡视线
    { id: 'dun_wall_mural', model: 'dun_wall_mural', fallback: 'crate', radius: 0, colliders: [[0, 0, 2, 0.45]], tall: true }, // 壁画墙 4m，双面同画
    { id: 'exit_gate', model: 'exit_gate', fallback: 'lantern', radius: 0, tall: true }, // 出口小牌坊(各区出口通用，引擎摆放，不带碰撞)，门前条石朝 +Z
    { id: 'fate_chain', model: 'fate_chain', fallback: 'lantern', radius: 1, tall: true, sway: 0.01, breakable: { life: 1, surface: 'armor', loot: 0.35 }, lights: [{ x: 0, y: 1.4, z: 0.6, color: 0xffa040, intensity: 8, radius: 5, flicker: 0.22 }] }, // 垂天金锁·整(可击破：断一条，天倾一分/Boss 失一重护)，高 9.5
    { id: 'fate_chain_cut', model: 'fate_chain_cut', fallback: 'crate', radius: 0.95 }, // 垂天金锁·断(同位替换，余锁委地)
    { id: 'fate_column', model: 'fate_column', fallback: 'lantern', radius: 0.85, tall: true }, // 盘龙墨柱(高 6.9)，龙首朝 +Z
    { id: 'fate_dial', model: 'fate_dial', fallback: 'crate', radius: 0, walk: 0.12, lights: [{ x: 0, y: 1, z: 0, color: 0xff9a40, intensity: 8, radius: 7, flicker: 0.22 }] }, // 命簿星盘 R6.2(Boss 场中央，可走，高 .12)；45° 一瓣八重对称，可缓慢自转
    { id: 'fate_eclipse', model: 'fate_eclipse', fallback: 'lantern', radius: 0, tall: true, lights: [{ x: 0, y: 0, z: 2, color: 0xff8a30, intensity: 20, radius: 14, flicker: 0.22 }] }, // 日蚀(直径 12 面片，中心为原点，黑日 R2.4；俯视战斗镜头看不到，供 Boss 登场/标题低机位)
    { id: 'fate_lamp', model: 'fate_lamp', fallback: 'crate', radius: 0.4, tall: true, lights: [{ x: 0, y: 2.3, z: 0.2, color: 0xffa850, intensity: 13, radius: 7, flicker: 0.22 }] }, // 连枝长明灯·燃(九盏；三千六百盏由外向内点)
    { id: 'fate_lamp_off', model: 'fate_lamp_off', fallback: 'crate', radius: 0.4, tall: true }, // 连枝长明灯·熄(同位替换：点灯/灭灯机制)
    { id: 'fate_shelf', model: 'fate_shelf', fallback: 'lantern', radius: 0, colliders: [[0, 0, 2, 0.42]], tall: true }, // 命簿架墙 4m 模块(4m 网格，正面 +Z)，泛金光者命未尽
    { id: 'fate_shelf_low', model: 'fate_shelf_low', fallback: 'crate', radius: 0, colliders: [[0, 0, 2, 0.34]] }, // 近侧矮阶栏 4m(屏幕下方)
    { id: 'fate_throne', model: 'fate_throne', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3.6, 2.4]], tall: true, lights: [{ x: -2.6, y: 1.9, z: 1.2, color: 0xffa050, intensity: 9, radius: 5, flicker: 0.22 }, { x: 2.6, y: 1.9, z: 1.2, color: 0xffa050, intensity: 9, radius: 5, flicker: 0.22 }, { x: 0, y: 3.9, z: 0.3, color: 0xffb060, intensity: 8, radius: 6, flicker: 0.22 }] }, // 天帝空座(场北地标，高 6)，座上倚一根牧羊鞭；正面 +Z
    { id: 'fate_well', model: 'fate_well', fallback: 'crate', radius: 1.7, lights: [{ x: 0, y: 1.6, z: 0.2, color: 0xb8d4ff, intensity: 5, radius: 5, flicker: 0.22 }] }, // 斩相井(召唤点/机关/剧情物)：白面从井中浮起
    { id: 'guard_empty', model: 'guard_empty', fallback: 'crate', radius: 0 }, // 南廊那副空甲·老张(静物)：脸朝 -Z，背靠原点
    { id: 'guard_rest', model: 'guard_rest', fallback: 'crate', radius: 0 }, // 交班后坐下的末班(静物)：脸朝 +Z，背靠原点；与 guard_empty 同点同向摆
    { id: 'hive_altar', model: 'hive_altar', fallback: 'crate', radius: 0, walk: 0.1, lights: [{ x: 0, y: 6.5, z: 0.5, color: 0xb99cff, intensity: 44, radius: 15, flicker: 0.22 }] }, // 九首祭池 R5.6(九婴场中央，可走，几乎平)：中央巢座 R1.7；颈井在 R3.7、方位 i×40°，水/毒/火三色与九首一一对应
    { id: 'hive_arch', model: 'hive_arch', fallback: 'lantern', radius: 0, colliders: [[-1.72,0,0.5,0.55],[1.72,0,0.5,0.55]], tall: true, lights: [{ x: 0, y: 2.4, z: 0.5, color: 0x8dff7a, intensity: 9, radius: 5, flicker: 0.22 }] }, // 巢门(4m 格)，净宽 2.4，垂挂荧卵
    { id: 'hive_cradle', model: 'hive_cradle', fallback: 'lantern', radius: 0, colliders: [[0, 0, 4.4, 1.2]], tall: true, lights: [{ x: 0, y: 2.6, z: 4.2, color: 0xffb060, intensity: 26, radius: 11, flicker: 0.22 }] }, // 九摇篮母巢(九婴场北侧背景，宽 10 高 6)，正面 +Z
    { id: 'hive_eggs', model: 'hive_eggs', fallback: 'crate', radius: 1, breakable: { life: 1, surface: 'flesh', loot: 0.35 }, hatch: 'moth_spirit:3', lights: [{ x: 0, y: 1.7, z: 0.9, color: 0x8dff7a, intensity: 6, radius: 4.5, flicker: 0.22 }] }, // 卵囊簇·整(可击破/到时孵化)
    { id: 'hive_eggs_burst', model: 'hive_eggs_burst', fallback: 'crate', radius: 0, lights: [{ x: 0, y: 0.9, z: 0.8, color: 0x8dff7a, intensity: 1.5, radius: 3, flicker: 0.22 }] }, // 卵囊簇·破(同位替换，可走)
    { id: 'hive_mushroom', model: 'hive_mushroom', fallback: 'lantern', radius: 0.62, tall: true, sway: 0.02, lights: [{ x: 0.1, y: 2, z: 0.6, color: 0x7dff9a, intensity: 16, radius: 7, flicker: 0.22 }] }, // 巨菌伞(主光源，高 3.2)
    { id: 'hive_pier', model: 'hive_pier', fallback: 'lantern', radius: 0, colliders: [[0, 0, 0.5, 0.5]], tall: true }, // 巢柱：墙角/丁字接点(4m 网格顶点)，也可独立立柱
    { id: 'hive_pier_low', model: 'hive_pier_low', fallback: 'crate', radius: 0, colliders: [[0, 0, 0.5, 0.5]] }, // 近侧矮墙接点
    { id: 'hive_pool', model: 'hive_pool', fallback: 'crate', radius: 0, lights: [{ x: 0, y: 0.6, z: 0, color: 0x8dff7a, intensity: 9, radius: 5, flicker: 0.22 }] }, // 毒潭 R1.7(地面危险区，逼走位)
    { id: 'hive_shrooms', model: 'hive_shrooms', fallback: 'crate', radius: 0, lights: [{ x: 0, y: 0.7, z: 0.2, color: 0xc77dff, intensity: 5, radius: 3.5, flicker: 0.22 }] }, // 小菌簇(铺路边，可实例化)
    { id: 'hive_veins', model: 'hive_veins', fallback: 'crate', radius: 0, walk: 0.02 }, // 祭池菌脉 R5.5–14.6(九婴场贴地纹，厚 2cm，套在 hive_altar 外、同一原点)：暗纹打底、亮丝描线，不挡视线
    { id: 'hive_wall', model: 'hive_wall', fallback: 'lantern', radius: 0, colliders: [[0, 0, 2, 0.5]], tall: true }, // 巢壁 4m 模块，双面可看，正面 +Z；与 dun 套件同网格
    { id: 'hive_wall_low', model: 'hive_wall_low', fallback: 'crate', radius: 0, colliders: [[0, 0, 2, 0.42]] }, // 巢壁·近侧矮段(屏幕下方)
    { id: 'paper_sedan', model: 'paper_sedan', fallback: 'lantern', radius: 0, colliders: [[0, 0, 0.95, 0.95]], tall: true, sway: 0.02, lights: [{ x: 0, y: 1.35, z: 1.15, color: 0xff4a2c, intensity: 7, radius: 4.5, flicker: 0.22 }] }, // 出殡的红纸轿，轿帘朝 +Z，帘上墨写八字；抬杠前后各伸到 z=±2.05
    { id: 'paper_sedan_broken', model: 'paper_sedan_broken', fallback: 'crate', radius: 0, lights: [{ x: 0, y: 0.7, z: 0.3, color: 0xff4a2c, intensity: 4, radius: 3.5, flicker: 0.22 }] }, // 散了架的红纸轿：红纸、竹篾、断杠；无碰撞
    { id: 'rabbit_lantern', model: 'rabbit_lantern', fallback: 'crate', radius: 0, lights: [{ x: 0, y: 0.45, z: 0.25, color: 0xffe2b0, intensity: 12, radius: 5, flicker: 0.22 }] }, // 任务件·小满的兔子灯(亮)，正面 +Z
    { id: 'rabbit_lantern_off', model: 'rabbit_lantern_off', fallback: 'crate', radius: 0 }, // 任务件·小满的兔子灯(灭)，正面 +Z
    { id: 'seated_you', model: 'seated_you', fallback: 'crate', radius: 0 }, // 结尾坐在凳上的你(静物)：脸朝 -Z、背朝 +Z，原点在凳面正下方的地上；凳面高 .46
    { id: 'sky_cloud', model: 'sky_cloud', fallback: 'crate', radius: 0, sway: 0.02 }, // 祥云团(平台边缘/遮接缝，宜缓慢浮动)
    { id: 'sky_deck', model: 'sky_deck', fallback: 'crate', radius: 0, walk: 0.001 }, // 飞桥 4m 模块·窄(沿 X 首尾相接)，面 y=0，净宽 2.8；断桥散板用
    { id: 'sky_gate', model: 'sky_gate', fallback: 'lantern', radius: 0, colliders: [[-2.65,0,0.5,0.5],[-4.35,0,0.5,0.5],[2.65,0,0.5,0.5],[4.35,0,0.5,0.5]], tall: true }, // 南天门(区域入口/关底门)，中间净宽 4.2，匾朝 +Z
    { id: 'sky_hall', model: 'sky_hall', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3.9, 2.9]], tall: true, lights: [{ x: 0, y: 1.9, z: 3, color: 0xffc070, intensity: 12, radius: 6, flicker: 0.22 }] }, // 琉璃金殿(地标/阻挡，高 7.7)，正面 +Z
    { id: 'sky_isle', model: 'sky_isle', fallback: 'crate', radius: 0, walk: 0.001 }, // 浮空玉台 R5(台面 y=0，战斗平台；底部岩锥下探 5m)
    { id: 'sky_lift', model: 'sky_lift', fallback: 'crate', radius: 0, walk: 0.001, lights: [{ x: 0, y: 0.5, z: 0, color: 0x6fdcff, intensity: 9, radius: 5, flicker: 0.22 }] }, // 踏台·稳 R1.6(青光=会升降/可久站)，面 y=0；引擎上下移动
    { id: 'sky_lift_fall', model: 'sky_lift_fall', fallback: 'crate', radius: 0, walk: 0.001, lights: [{ x: 0, y: 0.5, z: 0, color: 0xff9a40, intensity: 9, radius: 5, flicker: 0.22 }] }, // 踏台·将坠 R1.6(橙光碎裂=踩上即抖、随后坠落)，与 sky_lift 同位
    { id: 'sky_peach', model: 'sky_peach', fallback: 'lantern', radius: 0.4, tall: true, sway: 0.05 }, // 蟠桃花树(高 5，落英)
    { id: 'sky_pillar', model: 'sky_pillar', fallback: 'lantern', radius: 0.62, tall: true, lights: [{ x: 0, y: 5.9, z: 0.4, color: 0xffc070, intensity: 8, radius: 6, flicker: 0.22 }] }, // 盘云玉柱(高 6.3，顶上长明火)
    { id: 'sky_rail', model: 'sky_rail', fallback: 'crate', radius: 0, colliders: [[0, 0, 2, 0.12]] }, // 玉栏 4m 模块(沿 X，高 1.3)
    { id: 'sky_span', model: 'sky_span', fallback: 'crate', radius: 0, walk: 0.001 }, // 飞桥 4m 模块·宽(沿 X 首尾相接)，面 y=0，净宽 8.2；主路用
    { id: 'snow_cliff', model: 'snow_cliff', fallback: 'lantern', radius: 0, colliders: [[0, 0, 4, 1.2]], tall: true }, // 雪崖 8m 模块(沿 X，边界)，正面 +Z
    { id: 'snow_hand', model: 'snow_hand', fallback: 'lantern', radius: 1.3, tall: true }, // 仙人石像之手(高 5.3，地标/绕柱挡路)，掌心朝 +Z
    { id: 'snow_head', model: 'snow_head', fallback: 'lantern', radius: 1.95, tall: true }, // 坠落的仙人石首(高 4，地标)，面朝 +Z
    { id: 'snow_ice', model: 'snow_ice', fallback: 'crate', radius: 0, walk: 0.05 }, // 裂冰面·整 R2.1(可走；踩过/重击后换 snow_ice_crack，再换 snow_ice_hole)
    { id: 'snow_ice_crack', model: 'snow_ice_crack', fallback: 'crate', radius: 0, walk: 0.05 }, // 裂冰面·将破(同位替换，白裂满布=警示)
    { id: 'snow_ice_hole', model: 'snow_ice_hole', fallback: 'crate', radius: 0 }, // 裂冰面·破(露出寒潭，同位替换；掉落/冻伤区)
    { id: 'snow_palace', model: 'snow_palace', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3.2, 2.2]], tall: true }, // 坠落仙宫残骸(金顶斜插雪中，地标/挡路)，正面 +Z
    { id: 'snow_pillar', model: 'snow_pillar', fallback: 'crate', radius: 0, colliders: [[0,0,0.6,0.6],[2.45,0.8,1.65,0.5]] }, // 断玉柱(残桩+倒伏柱身，矮掩体，可绕打)
    { id: 'snow_pine', model: 'snow_pine', fallback: 'lantern', radius: 0.5, tall: true, sway: 0.03 }, // 雪松·大(高 6.8)
    { id: 'snow_pine_b', model: 'snow_pine_b', fallback: 'lantern', radius: 0.35, tall: true, sway: 0.04 }, // 雪松·小(高 4)
    { id: 'snow_rock', model: 'snow_rock', fallback: 'crate', radius: 0.9 }, // 雪石(高 1.4)
    { id: 'sunk_bell', model: 'sunk_bell', fallback: 'lantern', radius: 0, colliders: [[0, 0, 1.75, 1]], tall: true, lights: [{ x: 0, y: 1.5, z: 1.4, color: 0x7ff0e0, intensity: 9, radius: 5, flicker: 0.22 }] }, // 镇水铜钟(可敲：震慑/开水道)，正面与撞木 +Z
    { id: 'sunk_bridge', model: 'sunk_bridge', fallback: 'crate', radius: 0, colliders: [[0,-1.45,2,0.14],[0,1.47,2,0.12]], walk: 0.3 }, // 石桥 4m 模块(沿 X 首尾相接)，净宽 2.8，面高 .30；远侧 -Z 有栏，近侧矮缘
    { id: 'sunk_bridge_end', model: 'sunk_bridge_end', fallback: 'crate', radius: 0, walk: 0.3 }, // 断桥端头，断口朝 +X(死路/跳台/宝箱位)
    { id: 'sunk_dais', model: 'sunk_dais', fallback: 'crate', radius: 0, walk: 0.3, lights: [{ x: 0, y: 1.7, z: 0, color: 0x7ff0e0, intensity: 5, radius: 6, flicker: 0.22 }] }, // 发光莲台 R2，台面 .30，与石桥同高(桥与桥的转折落脚点/机关/复苏)
    { id: 'sunk_gate', model: 'sunk_gate', fallback: 'lantern', radius: 0, colliders: [[-2.1,0,0.46,0.5],[2.1,0,0.46,0.5]], tall: true, lights: [{ x: 0, y: 2, z: 0.7, color: 0xffb060, intensity: 10, radius: 6, flicker: 0.22 }] }, // 幽都石坊(区域入口)，净宽 3.6，匾朝 +Z
    { id: 'sunk_lamp', model: 'sunk_lamp', fallback: 'crate', radius: 0, lights: [{ x: 0, y: 0.5, z: 0.2, color: 0xffa050, intensity: 8, radius: 4, flicker: 0.22 }] }, // 莲灯浮·三盏(y=水面，宜随波轻晃)
    { id: 'sunk_lotus', model: 'sunk_lotus', fallback: 'crate', radius: 0 }, // 夜莲(发光)，y=水面
    { id: 'sunk_moonwall', model: 'sunk_moonwall', fallback: 'crate', radius: 0, colliders: [[0, 0, 2, 0.26]], tall: true }, // 月窗墙 4m 模块(沿 X)，隔断视线与路线
    { id: 'sunk_tower', model: 'sunk_tower', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3.5, 2.6]], tall: true, lights: [{ x: 0, y: 1.2, z: 3.2, color: 0xffb060, intensity: 14, radius: 7, flicker: 0.22 }, { x: 0, y: 3.2, z: 2.6, color: 0xffb060, intensity: 6, radius: 5, flicker: 0.22 }] }, // 半淹楼阁(地标/阻挡)，水面约 y=0，正面 +Z
    { id: 'town_apothecary', model: 'town_apothecary', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3.1, 2.2]], tall: true, lights: [{ x: 0.6, y: 2, z: 2.6, color: 0xffa455, intensity: 18, radius: 7, flicker: 0.22 }] }, // 药铺(白芷)，药柜在左开间，NPC 站 (-1.8,0,2.9)
    { id: 'town_barrels', model: 'town_barrels', fallback: 'crate', radius: 0.8, breakable: { life: 1, surface: 'wood', loot: 0.35 } }, // 木桶、粮袋、箩筐一组(可破坏)
    { id: 'town_boat', model: 'town_boat', fallback: 'crate', radius: 0, colliders: [[0, 0, 0.85, 2.8]], lights: [{ x: 0, y: 1, z: 1.3, color: 0xff9a48, intensity: 12, radius: 5, flicker: 0.22 }] }, // 乌篷船，船头 +Z；水面约在 y=.18
    { id: 'town_brazier', model: 'town_brazier', fallback: 'crate', radius: 0, lights: [{ x: 0, y: 1.5, z: 0, color: 0xff7a2a, intensity: 26, radius: 9, flicker: 0.22, flame: true }] }, // 铁篮火盆(夜间照明)，火焰特效挂 y=1.1
    { id: 'town_dock', model: 'town_dock', fallback: 'crate', radius: 0, walk: 0.46, lights: [{ x: 0.8, y: 2.2, z: 3.2, color: 0xff9a48, intensity: 20, radius: 8, flicker: 0.22 }] }, // 渡口木码头，沿Z长7m，台面高 .46，近岸端 -Z；柱深入水下1.4m
    { id: 'town_drying_rack', model: 'town_drying_rack', fallback: 'crate', radius: 0, colliders: [[0, 0, 1.6, 0.35]] }, // 晾衣晒鱼架
    { id: 'town_firewood', model: 'town_firewood', fallback: 'crate', radius: 0, colliders: [[0, 0, 0.9, 0.45]] }, // 柴垛与劈柴墩
    { id: 'town_gate', model: 'town_gate', fallback: 'lantern', radius: 0, colliders: [[-2.6,0,1,1.2],[2.6,0,1,1.2]], tall: true, lights: [{ x: -2.15, y: 2.7, z: 1.9, color: 0xff9a48, intensity: 24, radius: 9, flicker: 0.22 }, { x: 2.15, y: 2.7, z: 1.9, color: 0xff9a48, intensity: 24, radius: 9, flicker: 0.22 }] }, // 镇门，净宽 3.2m；匾朝+Z(城外)；碰撞见 colliders[x,z,半宽x,半宽z]
    { id: 'town_house_a', model: 'town_house_a', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3.3, 2.3]], tall: true, lights: [{ x: 0, y: 2, z: 2.9, color: 0xff9a48, intensity: 18, radius: 7, flicker: 0.22 }] }, // 民居·青瓦三开间，亮窗，门朝+Z
    { id: 'town_house_b', model: 'town_house_b', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3, 2.4]], tall: true, lights: [{ x: 0, y: 2.1, z: 3, color: 0xff9a48, intensity: 18, radius: 7, flicker: 0.22 }] }, // 民居·二层木楼(酒旗)，门朝+Z
    { id: 'town_house_c', model: 'town_house_c', fallback: 'lantern', radius: 0, colliders: [[0, 0, 2.6, 2]], tall: true, lights: [{ x: 0, y: 1.6, z: 2.6, color: 0xff8f40, intensity: 12, radius: 6, flicker: 0.22 }] }, // 民居·茅顶土屋，右侧柴棚
    { id: 'town_lantern_string', model: 'town_lantern_string', fallback: 'lantern', radius: 0, colliders: [[-3,0,0.15,0.15],[3,0,0.15,0.15]], tall: true, lights: [{ x: -1.4, y: 2.3, z: 0, color: 0xff9a48, intensity: 14, radius: 7, flicker: 0.22, flame: true }, { x: 1.4, y: 2.3, z: 0, color: 0xff9a48, intensity: 14, radius: 7, flicker: 0.22 }] }, // 跨街灯笼串，两柱间距 6m
    { id: 'town_notice_board', model: 'town_notice_board', fallback: 'crate', radius: 0, colliders: [[0, 0, 1.05, 0.2]], tall: true, lights: [{ x: -1.22, y: 1.8, z: 0.4, color: 0xff9a48, intensity: 12, radius: 5, flicker: 0.22 }] }, // 悬赏榜
    { id: 'town_prayer_tree', model: 'town_prayer_tree', fallback: 'lantern', radius: 2.7, tall: true, lights: [{ x: 0, y: 1.4, z: 1.1, color: 0xff8a3a, intensity: 10, radius: 6, flicker: 0.22, flame: true }, { x: 0, y: 0.8, z: 3, color: 0xff9a48, intensity: 8, radius: 4, flicker: 0.22 }] }, // 镇中心地标·祈福古银杏，香炉朝 +Z
    { id: 'town_rift_altar', model: 'town_rift_altar', fallback: 'crate', radius: 0, tall: true, walk: 0.42, lights: [{ x: 0, y: 1.5, z: 0, color: 0xff6a1e, intensity: 30, radius: 9, flicker: 0.22, flame: true }] }, // 秘境祭坛，中央悬浮烬核 y=1.45，正面 +Z
    { id: 'town_smithy', model: 'town_smithy', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3, 2]], tall: true, lights: [{ x: -1.25, y: 1.35, z: 1.1, color: 0xff6a1e, intensity: 30, radius: 8, flicker: 0.22, flame: true }] }, // 铁匠铺(欧冶残)，NPC 站于砧右前 (1.2,0,2.6)
    { id: 'town_stall', model: 'town_stall', fallback: 'lantern', radius: 0, colliders: [[0, 0, 1.6, 0.9]], tall: true, lights: [{ x: 0.35, y: 1.6, z: 1, color: 0xff9a48, intensity: 14, radius: 6, flicker: 0.22 }] }, // 杂货摊(钱半仙)，NPC 站摊后 (0,0,-.5)
    { id: 'town_stash', model: 'town_stash', fallback: 'crate', radius: 0, colliders: [[0, 0, 1.05, 0.66]], lights: [{ x: 0, y: 0.9, z: 0.9, color: 0xffb060, intensity: 8, radius: 4, flicker: 0.22 }] }, // 镇上藏宝箱(仓库)，正面 +Z
    { id: 'town_story_shed', model: 'town_story_shed', fallback: 'lantern', radius: 0, colliders: [[0, 0, 2.1, 1.4]], tall: true, lights: [{ x: -1.95, y: 2, z: 1.4, color: 0xff9a48, intensity: 14, radius: 6, flicker: 0.22 }, { x: 1.95, y: 2, z: 1.4, color: 0xff9a48, intensity: 14, radius: 6, flicker: 0.22 }] }, // 说书棚(无目)，NPC 站案后 (0,.33,-.6)；前方条凳
    { id: 'town_table_set', model: 'town_table_set', fallback: 'crate', radius: 0, lights: [{ x: -0.15, y: 1.05, z: -0.1, color: 0xff9a48, intensity: 6, radius: 4, flicker: 0.22 }] }, // 茶桌条凳
    { id: 'town_wall', model: 'town_wall', fallback: 'crate', radius: 0, colliders: [[0, 0, 2.5, 0.75]], tall: true }, // 城墙直段，5m 模数，垛口朝+Z(城外)
    { id: 'town_wall_corner', model: 'town_wall_corner', fallback: 'lantern', radius: 0, colliders: [[0, 0, 1.45, 1.45]], tall: true, lights: [{ x: 0.55, y: 4.9, z: 0, color: 0xff9a48, intensity: 22, radius: 9, flicker: 0.22 }] }, // 城墙角台/端头，四面同构
    { id: 'vale_bridge', model: 'vale_bridge', fallback: 'crate', radius: 0, colliders: [[0,-1.36,4,0.15],[0,1.36,4,0.15]] }, // 石拱桥，沿 X 跨 8m，净宽 2.4；桥面高 y=1.1·cos(πx/8)^1.15
    { id: 'vale_bush', model: 'vale_bush', fallback: 'crate', radius: 0.6 }, // 圆灌木
    { id: 'vale_cliff', model: 'vale_cliff', fallback: 'crate', radius: 0, colliders: [[0, 0, 4, 1.4]], tall: true }, // 崖壁 8m 模块，正面 +Z，顶高 5
    { id: 'vale_crystal', model: 'vale_crystal', fallback: 'crate', radius: 0.75, lights: [{ x: 0, y: 1, z: 0.5, color: 0x7ff0cc, intensity: 6, radius: 4, flicker: 0.22 }] }, // 玉晶矿(可破坏/点缀)
    { id: 'vale_flowers', model: 'vale_flowers', fallback: 'crate', radius: 0, sway: 0.2 }, // 野花丛
    { id: 'vale_ginkgo', model: 'vale_ginkgo', fallback: 'lantern', radius: 0.5, tall: true, sway: 0.05 }, // 古银杏·大(高 7，冠径 6)
    { id: 'vale_ginkgo_b', model: 'vale_ginkgo_b', fallback: 'lantern', radius: 0.3, tall: true, sway: 0.06 }, // 银杏·小(高 5)
    { id: 'vale_grass', model: 'vale_grass', fallback: 'crate', radius: 0, sway: 0.2 }, // 嫩草丛(大量实例化)
    { id: 'vale_lotus', model: 'vale_lotus', fallback: 'crate', radius: 0 }, // 荷花荷叶(y=水面)
    { id: 'vale_maple', model: 'vale_maple', fallback: 'lantern', radius: 0.4, tall: true, sway: 0.06 }, // 红枫(高 5，冠径 5)
    { id: 'vale_pavilion', model: 'vale_pavilion', fallback: 'lantern', radius: 0, colliders: [[0,2.02,0.16,0.16],[1.75,1.01,0.16,0.16],[1.75,-1.01,0.16,0.16],[0,-2.02,0.16,0.16],[-1.75,-1.01,0.16,0.16],[-1.75,1.01,0.16,0.16]], tall: true, walk: 0.4, lights: [{ x: 0, y: 2.3, z: 0, color: 0xffb060, intensity: 10, radius: 5, flicker: 0.22 }] }, // 六角观景亭，开口朝 ±Z 附近两面，台面高 .4
    { id: 'vale_peak_a', model: 'vale_peak_a', fallback: 'lantern', radius: 0, tall: true }, // 远景奇峰·高(高 26)，原点在底，沉入云海
    { id: 'vale_peak_b', model: 'vale_peak_b', fallback: 'lantern', radius: 0, tall: true }, // 远景奇峰·叠(高 17)
    { id: 'vale_pine', model: 'vale_pine', fallback: 'lantern', radius: 0.4, tall: true, sway: 0.03 }, // 迎客松(高 5)
    { id: 'vale_reeds', model: 'vale_reeds', fallback: 'crate', radius: 0, sway: 0.18 }, // 芦苇丛(水边，高 1.6)
    { id: 'vale_rock', model: 'vale_rock', fallback: 'crate', radius: 1.15 }, // 暖色山石(顶青苔)
    { id: 'vale_tea_row', model: 'vale_tea_row', fallback: 'crate', radius: 0, colliders: [[0, 0, 1.5, 0.4]] }, // 茶垄 3m 模块，沿 X(可作矮挡)
    { id: 'vale_terraces', model: 'vale_terraces', fallback: 'crate', radius: 0, colliders: [[0, 0, 5.5, 2.6]], tall: true }, // 三叠茶梯田，背景件，正面 +Z，顶高 2.7
    { id: 'vale_waterfall', model: 'vale_waterfall', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3.2, 1.6]], tall: true }, // 溪瀑(高 4.5)，潭口朝 +Z
    { id: 'village_door', model: 'village_door', fallback: 'crate', radius: 0, tall: true }, // 荒祠村民居双扇门(关)，正面 +Z，贴屋正面立；无碰撞
    { id: 'village_door_open', model: 'village_door_open', fallback: 'crate', radius: 0, tall: true }, // 荒祠村民居双扇门(朝里开)，里头暗；无碰撞
  ],
});
