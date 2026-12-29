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
    { id: 'town_apothecary', model: 'town_apothecary', fallback: 'lantern', radius: 0, colliders: [[0, 0, 3.1, 2.2]], tall: true, lights: [{ x: 0.6, y: 2, z: 2.6, color: 0xffa455, intensity: 18, radius: 7, flicker: 0.22 }] }, // 药铺(白芷)，药柜在左开间，NPC 站 (-1.8,0,2.9)
    { id: 'town_barrels', model: 'town_barrels', fallback: 'crate', radius: 0.8, breakable: { life: 1, surface: 'wood', loot: 0.35 } }, // 木桶、粮袋、箩筐一组(可破坏)
    { id: 'town_boat', model: 'town_boat', fallback: 'crate', radius: 0, colliders: [[0, 0, 0.85, 2.8]], lights: [{ x: 0, y: 1, z: 1.3, color: 0xff9a48, intensity: 12, radius: 5, flicker: 0.22 }] }, // 乌篷船，船头 +Z；水面约在 y=.18
    { id: 'town_brazier', model: 'town_brazier', fallback: 'crate', radius: 0, lights: [{ x: 0, y: 1.5, z: 0, color: 0xff7a2a, intensity: 26, radius: 9, flicker: 0.22, flame: true }] }, // 铁篮火盆(夜间照明)，火焰特效挂 y=1.1
    { id: 'town_dock', model: 'town_dock', fallback: 'crate', radius: 0, tall: true, walk: 0.46, lights: [{ x: 0.8, y: 2.2, z: 3.2, color: 0xff9a48, intensity: 20, radius: 8, flicker: 0.22 }] }, // 渡口木码头，沿Z长7m，台面高 .46，近岸端 -Z；柱深入水下1.4m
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
  ],
});
