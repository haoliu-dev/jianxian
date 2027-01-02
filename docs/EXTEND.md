# 扩展指南

内容靠 `import.meta.glob` 自动收集：**新建文件即生效，不用改注册表**。id 重复会在启动时直接报错。先改数据；原语拼不出来再写 behavior；不要改执行器。

| 要加的东西 | 放哪里 | 导出 |
|---|---|---|
| 技能/被动/状态/怪/怪包/精英词缀/区域/任务/对白… | `src/data/content/**/*.ts` | `export default defineContent({ skills: [...], monsters: [...] })` |
| 特殊技能逻辑（`{kind:'call', fn:'xx'}`） | `src/sim/behaviors/*.ts` | `export const behaviors: Record<string, Behavior>` |
| 附魔特效（每派每键三张，一张基础款） | `src/data/charms/<派>.ts` | 数组一项，`power(k)` 里 k 是品阶倍数；说明不过三十字、两个数，由 `tests/charms.test.ts` 把关 |
| 六件装备的属性与上限 | `src/data/gear.ts` 一张表：等级/层数 → 上限；灵卷掷在上限的七到十成 | — |
| 掉落频率、强化上限 | `src/data/loot_tables.ts` | — |
| 怪物 AI | `src/sim/ai/brains/*.ts` | `export const brains` |
| 区域布局 | `src/world/generators/<id>.ts` | `export default` 一个 `Generator` |
| 特效 | `src/render/fx/recipes/*.ts` | `export const fx: FxModule` |
| 模型 | `public/assets/manifest.json` 有同名条目即用；没有就用占位体 | — |
| 图标 | `src/ui/icons/` 的图样表（程序化水墨，带缓存） | — |
| 面板 | `src/ui/panels/` 写一个 `View`，在 `hud.ts` 里 `ui.register(view)`；按钮写 `data-act="名:参数"`，键鼠与手柄自动通用（属性说明见 `src/ui/core.ts` 文件头） | `View` |
| 设置项 | `src/ui/settings.ts` 加默认值，`game.ts` 的 `apply()` 生效，`panels/system.ts` 放控件 | `Settings` |

类型契约在 `src/data/types/`，字段含义看注释。存档字段见 `HERO_SAVE_KEYS`（`src/sim/hero.ts`），只加不删。

## 约定
- `sim` 不 import three，也不用 `Math.random`/`Date`，随机一律 `sim.rng`。render/ui/audio 只订阅事件（`src/core/events.ts`）、读 sim，绝不回写。
- 朝向：0 = +Z，π/2 = +X，等于 three 的 `rotation.y`。镜头在 +Z 侧，屏幕上方是 -Z。角度字段用度，时间用秒，百分比用小数。
- 技能描述 `desc(s)` 从最终定义里取数，不要写死数字。
- `PowerDef` 是所有长期效果的统一写法（境界、六重、灵卷、装备属性、状态、词缀）。
- `flags` 登记：`cheatDeath`(秒，免死冷却)、`taunt`(召唤物嘲讽权重)。`taunted`、`reflect`(反弹投射物)、`cheatHeal`(免死时回复的气血比例)。气势：`mightUp`(涨得多几成)、`mightHold`(停手多几秒才掉)、`formLong`(化境多几秒)、`steady`(霸体，不减伤)。剑修：`sawEnergy`(识破得多少能量)、`riposteUp`(识破那一招暴击伤害另加)。符修：`hexUp`(碎符伤害多几成)、`hexWide`(碎符多溅几米)。体修：`goldUp`(金身还击多几成)、`goldWide`(还击多几米)、`harden`。加新标志请写到这里。

## 例：加一个技能
```ts
// src/data/content/sword/skills_extra.ts
import { defineContent } from '../../types';
export default defineContent({ skills: [{
  id: 'sw_echo', cls: 'sword', name: '回声剑', icon: 'wave', color: 0x8fd8ff, category: 'core', tags: ['core', 'melee', 'aoe'],
  unlock: 5, cooldown: 6, targeting: 'direction', range: 3,
  desc: () => '向前重斩，造成 220% 伤害并击退。',
  stages: [{ anim: 'attack3', duration: 0.6, cancelAt: 0.4, timeline: [{ at: 0.18, do: [
    { kind: 'fx', id: 'slash', params: { r: 3.4, arc: 200, color: 0xffc46a, heavy: 1 } },
    { kind: 'strike', shape: { kind: 'arc', r: 3.4, angle: 190 }, damage: { coef: 2.2, element: 'physical', weight: 'heavy', knock: 2 } },
  ] }] }],
}] });
```
四键四招：`category` 取 primary 普攻 / core 战技（只看冷却）/ ultimate 绝技（能量满才放，不写冷却）/ mobility 闪避（次数与冷却由属性定），`tags` 里要带同名标签；每派每键只有一招，没有变式与符纹。颜色跟键走：素白、湛蓝、鎏金、紫。
招式的改写（本命六重、灵卷、化境）一律写成 `power.skills: [{ skill, apply }]`，用 `effs(s, 'projectile' | 'strike' | …)` 找到主效果再改，找不到就跳过；先后是本命 → 六重 → 化境 → 键名以 `charm:` 开头的灵卷。触发时机另有 `saw` 识破、`shatter` 碎符、`release` 金身还击、`ward` 护体、`form` 变身、`formEnd` 收势。
气势（`src/sim/might.ts`）：三派共用 0–3 级与一把倍率尺，倍率只在 `strike` 里乘一次；化境在 `FORMS` 里登记名字与状态。护体（`src/sim/ward.ts`）自动触发，不占键。
手感：`timeline[0].at` 是命中帧（主攻 ≤0.14 才脆）；`cancelAt` 决定连招节奏；`moveCancelAt` 决定收招能否走开；`weight` 决定顿帧、震屏、飘字与音效档位（数值在 `src/data/curves.ts` 的 `WEIGHT`）。视图会自动把剪辑里的 `hit` 事件对齐到 `timeline[0].at`。

## 怪物
`MonsterDef.ai.brain` 选内置大脑：melee charger ranged shield bomber support brute assassin brood boss minion。前摇（`timeline[0].at`）≥0.4 秒；范围招给 `telegraph` 或用 `{kind:'telegraph', time, do}`，`do` 里 `anchor:'origin'`。`token` 控制同时出手人数。再写一个 `PackDef`，并加进区域的 `packs`。Boss 用 `bosses`，阶段在 `phases`，场地机制写成 behavior 并填到 `arena`。
- 招式速记见 `src/data/monsterkit.ts`（move/tele/blast/march/spokes/rings/rain/swing）。`windup` 起手即执行；`chain` 接下一招，`chainOnly` 不会主动选中；受击反应用 `power.triggers` 的 `hurt` + `call('cast_skill',{id})`。
- 小头目：`base`+`area` 写成原怪变体，`spawnMonster(base,{tier:'miniboss'})` 自动替换，id 与台词 id 相同；`gap/rest` 控制节奏，压迫值 `heat` 满即喘息。
- `ambush.statue` 为看得见的石像（走近或挨打才醒）；`shield.guard` 为碎盾所需打断值；`fly` 为离地高度。怪包写在 `src/data/packs.ts` 一行一包，`ambush` 整包潜伏。
- 怪物标志：`noShield`（盾失效）、`phalanx`（结阵）、`warded`（免疫直接命中）、`fly`（额外离地米数）。材质 `surface` 决定受击与死亡碎屑（`src/render/combat.ts`）。

## 区域
`AreaDef.layout.generator` 指向生成器文件名。生成器用 `src/world/build.ts` 的积木：`spline/carve`（挖路）→ `finishGrid` → `shapeTerrain` → `paintTerrain` → `addProp/scatterProps` → `placePacks` → 推 `markers`（start、end、chest、shrine、lore、checkpoint、npc）。地材在 `src/render/terrain.ts` 的 `GROUND`（可用 `tex` 引用 manifest.textures 底图，glsl 里以 `T` 取得）；光、雾、调色、天气全部写在 `theme`。切区域：出口的 `to` 填区域 id。

## 特效
一个文件可导出四类：`recipes`（一次性，由 `{kind:'fx', id}` 触发）、`projectiles`（按 `visual` 逐帧画，`hit` 画命中）、`zones`（`spawn/draw/end`）、`attach`（按状态或词缀的 `fx` 挂在角色身上）。
```ts
import type { FxModule } from '../system';
export const fx: FxModule = { recipes: {
  my_burst(f, e) {
    const y = f.groundY(e.x, e.z);
    f.shader('ring', { x: e.x, z: e.z, scale: e.scale, life: 0.4, color: 0xff7a2a, params: [0.2, 1, 0, 0] });
    f.emit({ tex: 'ember', n: 20, x: e.x, y: y + 0.4, z: e.z, speed: [2, 6], up: [2, 5], gravity: 9, size: [0.03, 0.07], life: [0.4, 0.9], color: 0xffa040, bright: 5, bounce: true });
    f.decal('scorch', e.x, e.z, e.scale, 0x060504); f.light(e.x, y + 1, e.z, 0xff8030, 60, 9, 0.3);
  },
} };
```
- `emit` 粒子；`shader` 面片（slash ring beam column dome burst）；`decal` 贴花；`light` 瞬时光；`sprite`、`sword`、`lights.add` 只画当帧（用于逐帧回调）。
- `add: 1` 是发光，`add: 0` 是墨与烟（会遮挡）。`bright` 超过 3 会被泛光冲白，大面积效果控制在 1.2 以内。
- `glow(x,y,z,色,强度,半径)` 逐帧点光（投射物、区域），`solid` 逐帧画实体（纸/冰锥/印/铜钱），`linger(秒, fn)` 让一次性特效继续逐帧画，`ground/footRing` 逐帧贴地。点光一律走 `light/glow`：亮天与贴近主角时会自动压低，直接用 `lights.add` 会把地面和人照白。
- 亮地与暗地共用一套配方：着色器末尾的 `cover()` 按 `uDay` 自动加深浅色、加墨边。配方只管选饱和的外色与浅色芯子，不要另写亮地分支。
- 特效会在主角身形处自动让开（`GLSL_CLEAR`），自写材质若会盖住主角也要乘上 `heroClear()`。着色器里 `pow` 的底数先 clamp：MSAA 外插会出负值→NaN→泛光成白块。贴地平面材质要 `DoubleSide`。
- 掉落模型在 `src/render/objects.ts` 的 `dropModel`；怪在被惊动时按主角等级定级（`Sim.scaleToHero`），`spawnMonster` 显式传 `level` 则固定。
- 数据引用了没注册的 id，控制台会警告一次 `[fx] 未注册`，烟测也会因此失败。

## 声音
音效表在 `src/audio/table.ts`，按技能/特效/投射物 id 匹配；需要指定时在数据里写 `{ kind: 'sfx', id }`，id 是 `public/assets/audio/audio.json` 里的键。新增事件必须在该表的 `EVENTS` 登记。

## 看效果
```bash
npm run shot -- --name wave --eval "G.along(.2);G.setLevel(20);G.god();G.slot(1,'sw_wave','sw_wave_b');G.pack('a1_corpses');G.bot()" --wait 2 --frames 4 --every 0.2
npm run shot -- --script .tmp/my.mjs     # export default async ({ ev, sleep, shot, perf, page }) => {}
npm run smoke                            # 键鼠、手柄、60 秒自动战斗
npm run check                            # tsc + vitest + build
```
图在 `.tmp/shots/`。`window.__game`（开发模式或 `?debug`）：`teleport along spawn pack give drop setLevel xp slot resource setSeed god freeze clear timeScale manual step cast bot panel hud perf/stats`。URL 参数：`?fresh`（不读写存档）`&seed=7&quality=high|medium|low`。浏览器与 Blender 一律经 `tools/lock.sh` 排队。

## 加一个区域 / 改环境预设
- 区域 = `src/data/content/act*/<名>.ts` 里一个 `AreaDef`：`theme`(环境预设) + `layout`(生成器 id 与参数) + `props`(散布规则) + `packs`/`events`/`exits`。生成器放 `src/world/generators/<id>.ts`，文件名即 id；必须给出 `start`、`end` 标记，出口用标记 id 对应 `exits[].at`。
- 环境预设字段见 `AreaTheme`。给了 `sky` 就是亮场景：主光按 `azimuth` 如实照射、灯火乘 `lampK`、云影 `cloud`、光束 `shafts`、叶色 `leaf`、低处自动成云海。剧情变天直接调 `renderer.setTheme(新预设)`，不必重进区域。
- 亮场景地材：`meadow` `sunpath` `paving` `goldleaf` `karst` `duskearth`（大色块、少噪点），在 `src/render/terrain.ts` 的 `GROUND` 里照样加。
- 场景件入库后跑 `node tools/gen_props.mjs`，碰撞、灯、可踩高度从 manifest 生成到 `world/props.gen.ts`。
- 区里的模型变了跑 `node tools/prefetch.mjs`，重写 `data/area_files.gen.ts`：下一程要用的文件据此在后台先下好。漏跑只是进区时多等一会儿。
- 改完必跑：`npx vitest run tests/world.test.ts`（标记可达、回城、存档、烬渊）与 `node tools/sim/run.mjs campaign <sword|talisman|monk> <种子> m1_3 rift`（从新档打通并出每区报表）。

## 触屏

- 键位映射只在 `input/touch.ts` 的 `PLAY`：技能栏哪一格搬上右手、按住还是拖动瞄准；位置在 `ui/css/touch.css` 的 `[data-t=…]`。没列出的格子手机上不显示。
- 手指走手柄同一条路（`assist` 自动找人）；拖出方向的那一下带 `exact`，照指的放，不吸附。
- 改完跑 `LOCK_NAME=cpu tools/lock.sh node tools/touch.mjs`：手机模拟里只用手指，从新开局打到头目再过一层秘境。
- 动了战斗画面或面板，再跑 `tools/phonesizes.mjs`：八档横屏各量平时、升级瞬间、有提示框三种画面。新教程句子要在 `ui/tutorial.ts` 的 `BRIEF` 里补一句十来个字的手机说法。
