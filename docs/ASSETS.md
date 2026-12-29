# 资产契约（代码与美术/音频之间的接口）
- 单位米，Y 上，GLB 正面朝 +Z，脚底原点。人形身高 1.8。
- 模型 public/assets/models/<id>.glb；清单 public/assets/manifest.json 由构建脚本生成：{models:{id:{file,clips:[{name,duration,loop,events:{hit:[t],step:[t]}}],sockets,height,radius}},audio:{id:{file(s),bus,loop,gain}}}
- 人形剪辑名：idle, idle_combat, run, dodge, attack1, attack2, attack3, thrust, cast_point, cast_up, cast_slam, channel, charge, leap, spin, hit, stun, death, breakthrough。怪物最少：idle, run, attack1, hit, death（另可 attack2, special, spawn, idle_combat）。全部原地(in-place)。
- 挂点骨骼：hand_r, hand_l, head, back, chest, foot_l, foot_r。武器为独立 GLB，握把在原点、刃朝 +Y。
- 主角网格按部件分：body, head, hair, robe, shoulder, bracer, boots，便于换装档 t1/t2/t3。
- 场景件 public/assets/models/env/<act>_<name>.glb，适合 InstancedMesh(单网格≤2材质)。
- 主角：hero_sword, hero_talisman, hero_monk(可共用骨架)。怪 id：walking_corpse, paper_doll, hungry_ghost, yin_spearman, foxfire_monk, bloat_corpse, soul_caller, tomb_beast, bamboo_fiend, gu_swarm, blood_bat, drowned, snake_archer, puppet_brute, venom_toad, gu_shaman, snow_ape, ice_bone_swordsman, heaven_remnant, thunder_crow, fallen_immortal, heaven_colossus, ember_spirit, faceless；Boss: boss_corpse_immortal, boss_nine_infant, boss_wuxiang
- 代码在资产缺失时用简易程序占位体，资产落地后自动替换，不阻塞。
