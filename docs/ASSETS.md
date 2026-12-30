# 资产契约（代码与美术/音频之间的接口）
- 单位米，Y 上，GLB 正面朝 +Z，脚底原点。人形身高 1.8。
- 模型 public/assets/models/<id>.glb；清单 public/assets/manifest.json 由构建脚本生成：{models:{id:{file,clips:[{name,duration,loop,events:{hit:[t],step:[t]}}],sockets,height,radius}},audio:{id:{file(s),bus,loop,gain}}}
- 人形剪辑名：idle, idle_combat, run, dodge, attack1, attack2, attack3, thrust, cast_point, cast_up, cast_slam, channel, charge, leap, spin, hit, stun, death, breakthrough。怪物最少：idle, run, attack1, hit, death（另可 attack2, special, spawn, idle_combat）。全部原地(in-place)。
- 挂点骨骼：hand_r, hand_l, head, back, chest, foot_l, foot_r。武器为独立 GLB，握把在原点、刃朝 +Y。
- 主角网格按部件分：body, head, hair, robe, shoulder, bracer, boots，便于换装档 t1/t2/t3。
- 场景件 public/assets/models/env/<act>_<name>.glb，适合 InstancedMesh(单网格≤2材质)。
- 主角：hero_sword, hero_talisman, hero_monk(可共用骨架)。怪 id：walking_corpse, paper_doll, hungry_ghost, yin_spearman, foxfire_monk, bloat_corpse, soul_caller, tomb_beast, bamboo_fiend, gu_swarm, blood_bat, drowned, snake_archer, puppet_brute, venom_toad, gu_shaman, snow_ape, ice_bone_swordsman, heaven_remnant, thunder_crow, fallen_immortal, heaven_colossus, ember_spirit, faceless；Boss: boss_corpse_immortal, boss_nine_infant, boss_wuxiang
- 代码在资产缺失时用简易程序占位体，资产落地后自动替换，不阻塞。

## 场景件清单（幕一：栖霞镇 town / 地牢套件 dun / 荒祠村 burnt）
- 清单字段：`bbox`[min,max]、`box` 建议碰撞（半径，或 [半宽x,半宽z]，无则不挡路）、`colliders` 多个 [x,z,半宽x,半宽z]、`light` 建议点光 [x,y,z,颜色,强度,半径]、`walk` 可走面高度、`rise` 台阶升高、`tall` 高于视线（挡住角色时应淡出）、`sway` 风摆幅度、`trap` 陷阱。均为局部坐标，随摆放旋转。
- ★ = 撑起画面/玩法的核心件，先摆这些；其余只在画面空时补。
- 地牢网格：4m 模数。墙段沿 X、厚 .8、高 3.4，中心放在格边中点；转角/丁字/十字/端头在格点放 `dun_pier`。屏幕下方（近侧 +Z）一律用 `dun_wall_low`（高约 1）+ `dun_pier_low`，侧墙可用全高。门洞净宽 2.0。城墙 5m 模数。
- 地刺：`plate`（收起）与 `spikes`（伸出）同位切换。火焰/烟由特效挂在 `light` 位置。

| 件 | 尺寸 宽×高×深 m | 碰撞 | 用途 |
|---|---|---|---|
| ★town_apothecary | 6.9×5.4×6.3 | ±3.1×±2.2 | 药铺(白芷)，药柜在左开间，NPC 站 (-1.8,0,2.9)；带光 |
| ★town_gate | 7.3×8.0×3.6 | 见 colliders | 镇门，净宽 3.2m；匾朝+Z(城外)；碰撞见 colliders[x,z,半宽x,半宽z]；带光 |
| ★town_house_a | 7.3×5.3×5.8 | ±3.3×±2.3 | 民居·青瓦三开间，亮窗，门朝+Z；带光 |
| ★town_house_b | 7.3×7.7×6.1 | ±3×±2.4 | 民居·二层木楼(酒旗)，门朝+Z；带光 |
| ★town_house_c | 7.1×4.5×5.1 | ±2.6×±2 | 民居·茅顶土屋，右侧柴棚；带光 |
| ★town_prayer_tree | 8.7×8.2×6.4 | r2.7 | 镇中心地标·祈福古银杏，香炉朝 +Z；带光 |
| ★town_rift_altar | 4.3×2.7×4.3 | 无 | 秘境祭坛，中央悬浮烬核 y=1.45，正面 +Z；walk 0.42；带光 |
| ★town_smithy | 6.6×5.5×5.0 | ±3×±2 | 铁匠铺(欧冶残)，NPC 站于砧右前 (1.2,0,2.6)；带光 |
| ★town_stall | 4.1×2.5×1.9 | ±1.6×±0.9 | 杂货摊(钱半仙)，NPC 站摊后 (0,0,-.5)；带光 |
| ★town_stash | 2.1×1.2×1.3 | ±1.05×±0.66 | 镇上藏宝箱(仓库)，正面 +Z；带光 |
| ★town_story_shed | 4.5×3.1×4.5 | ±2.1×±1.4 | 说书棚(无目)，NPC 站案后 (0,.33,-.6)；前方条凳；带光 |
| ★town_wall | 5.0×3.7×2.2 | ±2.5×±0.75 | 城墙直段，5m 模数，垛口朝+Z(城外) |
| town_barrels | 2.2×0.9×2.1 | r0.85 | 木桶、粮袋、箩筐一组(可破坏) |
| town_boat | 1.9×1.4×6.8 | ±0.85×±2.8 | 乌篷船，船头 +Z；水面约在 y=.18；带光 |
| town_brazier | 0.7×1.2×0.7 | 无 | 铁篮火盆(夜间照明)，火焰特效挂 y=1.1；带光 |
| town_dock | 3.1×2.9×7.0 | 无 | 渡口木码头，沿Z长7m，台面高 .46，近岸端 -Z；柱深入水下1.4m；walk 0.46；带光 |
| town_drying_rack | 3.5×1.9×1.2 | ±1.6×±0.35 | 晾衣晒鱼架 |
| town_firewood | 2.5×1.1×1.0 | ±0.9×±0.45 | 柴垛与劈柴墩 |
| town_lantern_string | 6.4×3.5×0.4 | 见 colliders | 跨街灯笼串，两柱间距 6m；带光 |
| town_notice_board | 2.7×2.5×1.0 | ±1.05×±0.2 | 悬赏榜；带光 |
| town_table_set | 1.6×1.0×2.0 | 无 | 茶桌条凳；带光 |
| town_wall_corner | 3.4×5.5×3.1 | ±1.45×±1.45 | 城墙角台/端头，四面同构；带光 |
| ★dun_boss_seal | 6.8×3.6×6.8 | r1.0 | 幕一 Boss 场地中央·九钉镇尸坛 R3.4，坛面可走；棺碰撞半径 1.0；walk 0.36；带光 |
| ★dun_brazier | 0.8×1.3×0.6 | r0.42 | 青铜鼎火盆，火焰特效挂 y=1.1；带光 |
| ★dun_figurine | 0.7×2.3×0.5 | r0.35 | 陪葬陶俑(持戈) 高 1.8 |
| ★dun_pier | 1.4×3.5×1.4 | ±0.62×±0.62 | 墙角/丁字/十字接点，放在 4m 网格顶点 |
| ★dun_pier_low | 1.2×1.7×1.2 | ±0.62×±0.62 | 近侧矮墙的接点 |
| ★dun_tomb_door | 4.0×3.9×1.1 | ±2×±0.5 | 墓门(关)，4m 段；任务件 tomb_gate |
| ★dun_trap_plate | 2.0×0.1×2.0 | 无 | 地刺板(收起态)，2×2m，贴地 .05 |
| ★dun_trap_spikes | 2.0×0.8×2.0 | 无 | 地刺(伸出态)，与 plate 同位切换 |
| ★dun_urns | 1.7×0.7×1.4 | r0.6 | 冥器陶瓮(可破坏) |
| ★dun_wall | 4.0×3.4×1.0 | ±2×±0.45 | 墓墙直段 4m，双面 |
| ★dun_wall_broken | 4.0×3.4×2.6 | ±2×±0.6 | 破墙段 4m，仍阻挡 |
| ★dun_wall_door | 4.0×3.4×1.2 | 见 colliders | 门洞段 4m，净宽 2.0 |
| ★dun_wall_low | 4.0×1.0×1.0 | ±2×±0.45 | 近侧(屏幕下方)矮墙 4m，不挡视线 |
| dun_arch | 4.3×4.1×0.9 | 见 colliders | 过道石拱 跨 4m 高 4.1 |
| dun_bones | 1.1×0.3×1.0 | 无 | 骨堆(无碰撞) |
| dun_candles | 0.8×0.3×0.7 | 无 | 长明烛簇与头骨；带光 |
| dun_chains | 4.1×1.0×0.5 | 见 colliders | 石桩铁链围栏，桩距 3.6m |
| dun_coffin_upright | 1.1×2.4×0.8 | ±0.52×±0.36 | 立棺，背靠墙放 |
| dun_figurine_broken | 1.4×1.3×1.0 | r0.35 | 残俑 |
| dun_lever | 0.9×1.4×0.9 | r0.5 | 机关轮枢(可交互)，轮面朝 +Z；带光 |
| dun_pillar | 1.1×4.1×1.1 | r0.55 | 盘龙石柱 高 4 |
| dun_rubble | 2.1×0.5×1.8 | r0.8 | 坠石堆 |
| dun_sarcophagus | 2.1×1.2×2.9 | ±0.8×±1.4 | 开盖石椁，长轴 Z；带光 |
| dun_steps | 4.6×1.7×3.0 | 无 | 墓阶 宽 4，自 +Z 向 -Z 升 1.02m，进深 2.5；rise 1.02 |
| dun_trap_firehead | 0.9×1.6×0.8 | ±0.46×±0.3 | 喷火兽首，喷口 (0,.94,.6) 朝 +Z；带光 |
| dun_wall_mural | 4.0×3.4×1.0 | ±2×±0.45 | 壁画墙 4m，双面同画 |
| ★burnt_bell | 2.7×2.8×1.6 | 见 colliders | 村口警钟(任务件 village_bell) |
| ★burnt_corpse_mat | 0.8×0.4×2.1 | 无 | 草席裹尸(单)，长轴 Z |
| ★burnt_debris | 2.2×0.8×1.8 | r0.7 | 焦梁堆，余火；带光 |
| ★burnt_hall | 8.3×6.9×7.5 | ±3.7×±2.7 | 荒祠正堂，台基高 .55，正面 +Z；带光 |
| ★burnt_house_a | 6.0×3.5×4.8 | ±3×±2.2 | 焚毁民居·柱架残立；带光 |
| ★burnt_house_b | 6.0×3.0×4.7 | ±2.8×±2.1 | 焚毁民居·塌坐瓦顶；带光 |
| ★burnt_pailou | 4.2×3.6×0.8 | 见 colliders | 白幡丧门，净宽 3.2；带光 |
| ★burnt_paper_horse | 0.5×1.8×2.0 | ±0.3×±0.7 | 纸马，头朝 +Z |
| ★burnt_paper_rack | 3.3×2.0×0.7 | ±1.5×±0.3 | 晾纸人架(纸衣+面具) |
| ★burnt_tree_a | 2.6×5.0×2.0 | 无 | 焦树·余火；带光 |
| burnt_paper_bench | 2.1×1.1×1.4 | ±1.05×±0.4 | 扎纸案；带光 |
| burnt_paper_frame | 1.1×1.7×0.7 | 无 | 半糊的纸人竹骨，眼未点 |
| burnt_tree_b | 2.8×4.3×2.2 | 无 | 焦树·断 |

### 明亮山水件（`vale_*`，青冥山道与镇外通用）
- `vale_cliff`：8m 模块。当背墙放 y=0；当崖边放 y=-5（顶面齐地，正面朝外）。崖外放 `vale_peak_*`（下沉，让峰顶在视线内）+ 云海平面，不留黑边。
- `vale_bridge` 字段 `arch`=[半跨, 拱高]：桥面高 y=1.1·cos(πx/8)^1.15。`vale_terraces`/`vale_peak_*` 是背景件，不可走。
- 草、花、芦苇用实例化大量撒，每丛 ≤80 三角；水面由引擎水材质画，瀑布件只含水帘与溅沫。

| 件 | 尺寸 宽×高×深 m | 碰撞 | 用途 |
|---|---|---|---|
| ★vale_bridge | 8.0×2.8×4.1 | 见 colliders | 石拱桥，沿 X 跨 8m，净宽 2.4；桥面高 y=1.1·cos(πx/8)^1.15 |
| ★vale_cliff | 8.0×5.4×3.8 | ±4×±1.4 | 崖壁 8m 模块，正面 +Z，顶高 5 |
| ★vale_flowers | 1.2×0.4×1.1 | 无 | 野花丛 |
| ★vale_ginkgo | 6.8×7.8×6.2 | r0.5 | 古银杏·大(高 7，冠径 6) |
| ★vale_ginkgo_b | 4.1×5.4×4.0 | r0.3 | 银杏·小(高 5) |
| ★vale_grass | 1.1×0.4×1.0 | 无 | 嫩草丛(大量实例化) |
| ★vale_maple | 6.1×5.3×4.8 | r0.4 | 红枫(高 5，冠径 5) |
| ★vale_pavilion | 6.1×6.1×7.0 | 见 colliders | 六角观景亭，开口朝 ±Z 附近两面，台面高 .4；带光 |
| ★vale_pine | 6.7×5.7×4.2 | r0.4 | 迎客松(高 5) |
| ★vale_rock | 2.8×1.8×1.9 | r1.15 | 暖色山石(顶青苔) |
| ★vale_tea_row | 3.8×1.0×1.3 | ±1.5×±0.4 | 茶垄 3m 模块，沿 X(可作矮挡) |
| ★vale_waterfall | 6.8×5.4×5.3 | ±3.2×±1.6 | 溪瀑(高 4.5)，潭口朝 +Z |
| vale_bush | 2.0×1.2×1.4 | r0.6 | 圆灌木 |
| vale_crystal | 1.9×1.9×1.6 | r0.75 | 玉晶矿(可破坏/点缀)；带光 |
| vale_lotus | 2.3×1.0×2.2 | 无 | 荷花荷叶(y=水面) |
| vale_peak_a | 14.0×27.2×10.5 | 无 | 远景奇峰·高(高 26)，原点在底，沉入云海 |
| vale_peak_b | 15.8×18.5×14.7 | 无 | 远景奇峰·叠(高 17) |
| vale_reeds | 1.4×1.5×1.5 | 无 | 芦苇丛(水边，高 1.6) |
| vale_terraces | 11.1×3.6×10.1 | ±5.5×±2.6 | 三叠茶梯田，背景件，正面 +Z，顶高 2.7 |

### 幕二件（血竹海 `bam_*` / 沉水幽都 `sunk_*` / 蛊母巢 `hive_*`）
- 同位替换：`bam_cut`→`bam_cut_broken`（斩断开路）、`hive_eggs`→`hive_eggs_burst`（击破）、`bam_grove`↔`bam_red`（净化/侵蚀）。约定：**红竹障可斩，碧竹不可斩**，靠颜色一眼可辨。
- 幽都水路：`sunk_bridge` 沿 X 每 4m 一段，面高 .30，与 `sunk_dais` 台面同高，桥转弯用莲台接；水面建议 y≈-.12（莲、灯放水面，灯随波轻晃）。
- 巢用 4m 网格，`hive_wall/_low/pier/pier_low/arch` 与 dun 套件同名同尺寸。`hive_pool` 带 `trap:poison`。

| 件 | 尺寸 宽×高×深 m | 碰撞 | 用途 |
|---|---|---|---|
| ★bam_cut | 4.9×3.4×3.3 | ±1.65×±0.35 | 可斩竹障·整(宽 3.2，沿 X 挡路)；斩断后换 bam_cut_broken |
| ★bam_cut_broken | 5.0×0.8×4.7 | 无 | 可斩竹障·断(可通行，与 bam_cut 同位) |
| ★bam_grove | 4.8×6.7×4.3 | r0.75 | 碧竹丛·大(5 竿，高 6.5) |
| ★bam_lodge | 6.6×4.9×5.1 | 见 colliders | 竹寮·歇脚敞棚(NPC/宝箱/事件点)，台面 .36，正面 +Z；带光 |
| ★bam_red | 4.8×6.3×3.7 | r0.75 | 赤竹丛(烬蚀)，与 bam_grove 同位替换 |
| ★bam_root | 5.3×5.3×5.2 | r1.45 | 赤竹母根·烬心(可击破的侵蚀源/刷怪点)，正面 +Z；带光 |
| bam_fence | 4.1×1.4×0.9 | ±2×±0.16 | 竹篱 4m 模块(沿 X)，矮挡 |
| bam_pair | 3.5×6.0×3.1 | r0.35 | 碧竹·双竿斜(疏处/路边) |
| bam_shoots | 3.0×1.1×2.1 | r0.45 | 竹笋与苔石(路边点缀/可采) |
| ★sunk_bell | 4.9×5.9×3.5 | ±1.75×±1 | 镇水铜钟(可敲：震慑/开水道)，正面与撞木 +Z；带光 |
| ★sunk_bridge | 4.1×2.7×3.2 | 见 colliders | 石桥 4m 模块(沿 X 首尾相接)，净宽 2.8，面高 .30；远侧 -Z 有栏，近侧矮缘 |
| ★sunk_dais | 5.3×1.7×5.4 | 无 | 发光莲台 R2，台面 .30，与石桥同高(桥与桥的转折落脚点/机关/复苏)；带光 |
| ★sunk_lamp | 1.7×0.4×1.1 | 无 | 莲灯浮·三盏(y=水面，宜随波轻晃)；带光 |
| ★sunk_lotus | 3.6×1.0×3.3 | 无 | 夜莲(发光)，y=水面；带光 |
| ★sunk_tower | 7.5×7.9×5.8 | ±3.5×±2.6 | 半淹楼阁(地标/阻挡)，水面约 y=0，正面 +Z；带光 |
| sunk_bridge_end | 4.2×2.7×3.2 | 无 | 断桥端头，断口朝 +X(死路/跳台/宝箱位) |
| sunk_gate | 6.4×6.7×2.0 | 见 colliders | 幽都石坊(区域入口)，净宽 3.6，匾朝 +Z；带光 |
| sunk_moonwall | 4.1×3.7×1.0 | ±2×±0.26 | 月窗墙 4m 模块(沿 X)，隔断视线与路线 |
| ★hive_arch | 4.7×4.0×1.6 | 见 colliders | 巢门(4m 格)，净宽 2.4，垂挂荧卵；带光 |
| ★hive_eggs | 2.8×1.3×2.5 | r0.95 | 卵囊簇·整(可击破/到时孵化)；带光 |
| ★hive_eggs_burst | 2.8×0.7×3.0 | 无 | 卵囊簇·破(同位替换，可走)；带光 |
| ★hive_mushroom | 3.3×3.4×3.0 | r0.62 | 巨菌伞(主光源，高 3.2)；带光 |
| ★hive_pier | 1.7×3.7×1.7 | ±0.5×±0.5 | 巢柱：墙角/丁字接点(4m 网格顶点)，也可独立立柱 |
| ★hive_pool | 4.3×0.3×3.8 | 无 | 毒潭 R1.7(地面危险区，逼走位)；带光 |
| ★hive_wall | 4.0×3.5×1.4 | ±2×±0.5 | 巢壁 4m 模块，双面可看，正面 +Z；与 dun 套件同网格；带光 |
| ★hive_wall_low | 4.0×0.9×1.4 | ±2×±0.42 | 巢壁·近侧矮段(屏幕下方) |
| hive_pier_low | 1.7×1.2×1.8 | ±0.5×±0.5 | 近侧矮墙接点 |
| hive_shrooms | 1.2×0.8×1.0 | 无 | 小菌簇(铺路边，可实例化)；带光 |

### 九婴场与幕三件（`hive_altar/hive_cradle`、断天雪岭 `snow_*` / 崩坏天宫 `sky_*` / 司命殿 `fate_*`）
- 九婴场：`hive_altar` 放首领原点、旋转 0；九口颈井在 R3.7、方位 i×40°，颜色依次为 水毒火火毒水毒水火，与 `src/sim/behaviors/act2.ts` 的 NINE/NECK 一致，那边改了这里要跟着改。`hive_cradle` 放场地北侧圈外。
- 同位替换：`snow_ice`→`snow_ice_crack`→`snow_ice_hole`（踩/重击逐级破）；`sky_lift`↔`sky_lift_fall`（**青光可久站，橙光踩上会坠**）；`fate_chain`→`fate_chain_cut`；`fate_lamp`↔`fate_lamp_off`。
- 天宫件台面都是 y=0：`sky_isle` R5、`sky_deck` 4m、`sky_lift` R1.6；岩锥与云头在 y<0，下面须是虚空，不能铺地形。`sky_rail` 贴 R5 台边时，弦心距 4.55、每段转 52°。
- 司命殿用 4m 网格，`fate_shelf` 当墙、`fate_shelf_low` 当近侧矮边；`fate_dial` 可绕 Y 慢转，黑日在正中 R1.36。

| 件 | 尺寸 宽×高×深 m | 碰撞 | 用途 |
|---|---|---|---|
| hive_altar | 11.8×0.3×11.8 | 无 | 九首祭池 R5.6(九婴场中央，可走，几乎平)：中央巢座 R1.7；颈井在 R3.7、方位 i×40°，水/毒/火三色与九首一一对应；带光 |
| hive_veins | 27.4×0.02×26.1 | 无 | 祭池菌脉 R5.5–14.6(贴地纹，厚 2cm)，与 hive_altar 同原点；只用紫，不占预警色 |
| hive_cradle | 10.2×6.1×3.8 | ±4.4×±1.2 | 九摇篮母巢(九婴场北侧背景，宽 10 高 6)，正面 +Z；带光 |
| snow_cliff | 8.9×4.7×3.9 | ±4×±1.2 | 雪崖 8m 模块(沿 X，边界)，正面 +Z |
| snow_hand | 5.5×5.3×4.3 | r1.3 | 仙人石像之手(高 5.3，地标/绕柱挡路)，掌心朝 +Z |
| snow_head | 5.2×3.9×4.9 | r1.95 | 坠落的仙人石首(高 4，地标)，面朝 +Z |
| snow_ice | 5.3×0.3×5.3 | 无 | 裂冰面·整 R2.1(可走；踩过/重击后换 snow_ice_crack，再换 snow_ice_hole) |
| snow_ice_crack | 5.3×0.3×5.3 | 无 | 裂冰面·将破(同位替换，白裂满布=警示) |
| snow_ice_hole | 5.3×0.5×5.3 | 无 | 裂冰面·破(露出寒潭，同位替换；掉落/冻伤区) |
| snow_palace | 9.5×6.5×7.8 | ±3.2×±2.2 | 坠落仙宫残骸(金顶斜插雪中，地标/挡路)，正面 +Z |
| snow_pillar | 5.4×2.1×2.7 | 见 colliders | 断玉柱(残桩+倒伏柱身，矮掩体，可绕打) |
| snow_pine | 4.8×6.8×5.0 | r0.5 | 雪松·大(高 6.8) |
| snow_pine_b | 3.3×4.2×3.4 | r0.35 | 雪松·小(高 4) |
| snow_rock | 2.6×1.4×1.8 | r0.9 | 雪石(高 1.4) |
| sky_cloud | 5.5×1.9×2.6 | 无 | 祥云团(平台边缘/遮接缝，宜缓慢浮动) |
| exit_gate | 5.2×4.3×3.1 | 无 | 出口小牌坊(各区出口通用，由 objects.ts 摆放；渡石仍是青色圆阵石碑)，门前条石朝 +Z |
| sky_deck | 4.0×0.8×3.4 | 无 | 飞桥 4m 模块·窄(沿 X 首尾相接)，面 y=0，净宽 2.8；断桥散板用 |
| sky_span | 4.0×0.8×8.7 | 无 | 飞桥 4m 模块·宽(同上)，净宽 8.2；主路用 |
| sky_gate | 10.4×7.7×2.6 | 见 colliders | 南天门(区域入口/关底门)，中间净宽 4.2，匾朝 +Z |
| sky_hall | 8.0×8.0×6.6 | ±3.9×±2.9 | 琉璃金殿(地标/阻挡，高 7.7)，正面 +Z；带光 |
| sky_isle | 11.0×5.1×10.4 | 无 | 浮空玉台 R5(台面 y=0，战斗平台；底部岩锥下探 5m) |
| sky_lift | 3.4×1.0×3.8 | 无 | 踏台·稳 R1.6(青光=会升降/可久站)，面 y=0；引擎上下移动；带光 |
| sky_lift_fall | 3.4×1.6×3.4 | 无 | 踏台·将坠 R1.6(橙光碎裂=踩上即抖、随后坠落)，与 sky_lift 同位；带光 |
| sky_peach | 6.1×5.5×5.3 | r0.4 | 蟠桃花树(高 5，落英) |
| sky_pillar | 1.2×6.4×1.2 | r0.62 | 盘云玉柱(高 6.3，顶上长明火)；带光 |
| sky_rail | 4.1×1.3×0.3 | ±2×±0.12 | 玉栏 4m 模块(沿 X，高 1.3) |
| fate_chain | 2.0×9.9×2.0 | r0.95 | 垂天金锁·整(可击破：断一条，天倾一分/Boss 失一重护)，高 9.5；带光 |
| fate_chain_cut | 3.8×1.8×2.8 | r0.95 | 垂天金锁·断(同位替换，余锁委地) |
| fate_column | 1.8×6.9×1.8 | r0.85 | 盘龙墨柱(高 6.9)，龙首朝 +Z |
| fate_dial | 12.6×0.2×12.6 | 无 | 命簿星盘 R6.2(Boss 场中央，可走，高 .12)；45° 一瓣八重对称，可缓慢自转；带光 |
| fate_eclipse | 12.0×12.0×0.0 | 无 | 日蚀(直径 12 面片，中心为原点，黑日 R2.4；俯视战斗镜头看不到，供 Boss 登场/标题低机位)；带光 |
| fate_lamp | 1.6×2.8×1.6 | r0.4 | 连枝长明灯·燃(九盏；三千六百盏由外向内点)；带光 |
| fate_lamp_off | 1.6×2.6×1.6 | r0.4 | 连枝长明灯·熄(同位替换：点灯/灭灯机制) |
| fate_shelf | 4.0×4.1×1.1 | ±2×±0.42 | 命簿架墙 4m 模块(4m 网格，正面 +Z)，泛金光者命未尽；带光 |
| fate_shelf_low | 4.0×1.2×0.7 | ±2×±0.34 | 近侧矮阶栏 4m(屏幕下方) |
| fate_throne | 7.2×6.2×5.0 | ±3.6×±2.4 | 天帝空座(场北地标，高 6)，座上倚一根牧羊鞭；正面 +Z；带光 |
| fate_well | 3.5×2.0×3.5 | r1.7 | 斩相井(召唤点/机关/剧情物)：白面从井中浮起；带光 |

### 地表（`textures/ground_<名>_col.webp` RGB+高度 alpha、`_nrm.webp`，4m 一铺）
- 幕一：grass mud gravel leaves slab scorched；镇 cobble；古墓 tomb（石砖）tombdirt（墓土）；荒祠村 ash（灰烬）
- 明亮户外：meadow（青草地）warmslab（暖石板）teasoil（茶田土）shoal（溪滩卵石）
- 幕二：bamfloor（碧竹苔地）redleaf（赤叶蚀土）moonslab（月白莲纹石板）mycel（菌毯，发光脉仅为颜色）。
- 幕三：snowfield（晴雪）frostslab（覆雪仙道）skytile（玉京砖）fatetile（墨金命砖）。
- 旧暗色地表（bamboo swamp silt drowned flesh / snow snowrock ice jade heavenash）为旧基调，优先用新的。
- 生成：`tools/blender/run_env.sh`/`go.sh` 跑 env_town.py、env_dungeon.py、env_burnt.py、ground2.py、env_vale.py、ground3.py、env_act2.py、ground4.py、env_act3.py、ground5.py；布景小样 `go.sh sheet_scene.py <out.jpg> vale|sunset|bamboo|sunken|hive|nest|snow|sky|fate|gate|tomb|burnt`。

## 怪物 id 更新（2026-12-29）
以 docs/GDD.md §12 为准。废弃：walking_corpse, hungry_ghost, foxfire_monk, bloat_corpse, soul_caller, yin_spearman, tomb_beast, 及其他未列入 §12 的旧 id；替换落地后删除旧模型与数据。
新增幕二三 id：gold_toad, crab_general, moth_spirit, koi_spirit, crane_swordsman, mirror_spirit；沿用 bamboo_fiend, snake_archer, snow_ape, heaven_remnant, fallen_immortal, heaven_colossus。小头目 id：mb_bandit, mb_papermaker, mb_terracotta。
- 幕三已入库(`run.sh yao_h.py <id>`)：crane_swordsman, snow_ape, heaven_remnant, mirror_spirit, fallen_immortal, heaven_colossus；动作 idle run attack1 attack2 special hit stun death spawn，白鹤另有 thrust，空甲另有 guard。Boss 无相三形 boss_wuxiang / _b / _c(`yao_boss3.py`)，按阶段换模型。
- 任务道具：rabbit_lantern(亮) / rabbit_lantern_off(灭)(`rabbit.py`)，正面 +Z。
- 体积上限：角色怪物 ≤45MB、场景 ≤35MB、合计 ≤80MB。角色导出时自动瘦身(`fx/slim.py`：法线 int8、UV uint16、合并碎块，贴图与动画不变)；旧文件可单独跑 `python3 fx/slim.py x.glb`(需 numpy，可用 Blender 自带的 python)。
