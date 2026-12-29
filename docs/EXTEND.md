# 扩展指南

内容靠 `import.meta.glob` 自动收集：**新建文件即生效，不用改注册表**。id 重复会在启动时直接报错。先改数据；原语拼不出来再写 behavior；不要改执行器。

| 要加的东西 | 放哪里 | 导出 |
|---|---|---|
| 技能/符纹/被动/状态/怪/怪包/精英词缀/装备/区域/任务/对白… | `src/data/content/**/*.ts` | `export default defineContent({ skills: [...], monsters: [...] })` |
| 特殊技能逻辑（`{kind:'call', fn:'xx'}`） | `src/sim/behaviors/*.ts` | `export const behaviors: Record<string, Behavior>` |
| 怪物 AI | `src/sim/ai/brains/*.ts` | `export const brains` |
| 区域布局 | `src/world/generators/<id>.ts` | `export default` 一个 `Generator` |
| 特效 | `src/render/fx/recipes/*.ts` | `export const fx: FxModule` |
| 模型 | `public/assets/manifest.json` 有同名条目即用；没有就用占位体 | — |
| 图标 | `src/ui/icons.ts` 的 `P` 表 | — |
| 面板 | `PanelManager.register(panel)`，可聚焦元素加 `data-nav` 即支持手柄 | `Panel` |

类型契约在 `src/data/types/`，字段含义看注释。存档字段见 `HERO_SAVE_KEYS`（`src/sim/hero.ts`），只加不删。

## 约定
- `sim` 不 import three，也不用 `Math.random`/`Date`，随机一律 `sim.rng`。render/ui/audio 只订阅事件（`src/core/events.ts`）、读 sim，绝不回写。
- 朝向：0 = +Z，π/2 = +X，等于 three 的 `rotation.y`。镜头在 +Z 侧，屏幕上方是 -Z。角度字段用度，时间用秒，百分比用小数。
- 技能描述 `desc(s)` 从最终定义里取数，不要写死数字。
- `PowerDef` 是所有长期效果的统一写法（被动、仙器、套装、宝石、状态、词缀、境界）。
- `flags` 登记：`cheatDeath`(秒，免死冷却)、`setMinus`(套装所需件数 -N)、`taunt`(召唤物嘲讽权重)。`taunted`、`reflect`(反弹投射物)、`cheatHeal`(免死时回复的气血比例)。加新标志请写到这里。

## 例：加一个技能
```ts
// src/data/content/sword/skills_extra.ts
import { defineContent } from '../../types';
export default defineContent({ skills: [{
  id: 'sw_echo', cls: 'sword', name: '回声剑', icon: 'wave', color: 0x8fd8ff, category: 'free', tags: ['melee', 'aoe'],
  unlock: 5, cost: 15, cooldown: 6, targeting: 'direction', range: 3,
  desc: () => '向前重斩，造成 220% 伤害并击退。',
  stages: [{ anim: 'attack3', duration: 0.6, cancelAt: 0.4, timeline: [{ at: 0.18, do: [
    { kind: 'fx', id: 'slash', params: { r: 3.4, arc: 200, color: 0xffc46a, heavy: 1 } },
    { kind: 'strike', shape: { kind: 'arc', r: 3.4, angle: 190 }, damage: { coef: 2.2, element: 'physical', weight: 'heavy', knock: 2 } },
  ] }] }],
  runes: [{ id: 'sw_echo_a', name: '余震', desc: '0.4 秒后原地再震一次，造成 90% 伤害。', unlock: 9,
    apply: (s) => { s.stages[0]!.timeline[0]!.do.push({ kind: 'strike', delay: 0.4, shape: { kind: 'circle', r: 3 }, damage: { coef: 0.9, element: 'physical', weight: 'medium' } }); } }],
}] });
```
手感：`timeline[0].at` 是命中帧（主攻 ≤0.14 才脆）；`cancelAt` 决定连招节奏；`moveCancelAt` 决定收招能否走开；`weight` 决定顿帧、震屏、飘字与音效档位（数值在 `src/data/curves.ts` 的 `WEIGHT`）。视图会自动把剪辑里的 `hit` 事件对齐到 `timeline[0].at`。

## 怪物
`MonsterDef.ai.brain` 选内置大脑：melee charger ranged shield bomber support brute assassin brood boss minion。前摇（`timeline[0].at`）≥0.4 秒；范围招给 `telegraph` 或用 `{kind:'telegraph', time, do}`，`do` 里 `anchor:'origin'`。`token` 控制同时出手人数。再写一个 `PackDef`，并加进区域的 `packs`。Boss 用 `bosses`，阶段在 `phases`，场地机制写成 behavior 并填到 `arena`。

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
- 特效会在主角身形处自动让开（`GLSL_CLEAR`），自写材质若会盖住主角也要乘上 `heroClear()`。着色器里 `pow` 的底数先 clamp：MSAA 外插会出负值→NaN→泛光成白块。贴地平面材质要 `DoubleSide`。
- 掉落模型在 `src/render/objects.ts` 的 `dropModel`；怪在被惊动时按主角等级定级（`Sim.scaleToHero`），`spawnMonster` 显式传 `level` 则固定。
- 数据引用了没注册的 id，控制台会警告一次 `[fx] 未注册`，烟测也会因此失败。

## 声音
- `glow(x,y,z,色,强度,半径)` 逐帧点光（投射物、区域），`solid` 逐帧画实体（纸/冰锥/印/铜钱），`linger(秒, fn)` 让一次性特效继续逐帧画，`ground/footRing` 逐帧贴地。点光一律走 `light/glow`：亮天与贴近主角时会自动压低，直接用 `lights.add` 会把地面和人照白。
- 亮地与暗地共用一套配方：着色器末尾的 `cover()` 按 `uDay` 自动加深浅色、加墨边。配方只管选饱和的外色与浅色芯子，不要另写亮地分支。
音效表在 `src/audio/table.ts`，按技能/特效/投射物 id 匹配；需要指定时在数据里写 `{ kind: 'sfx', id }`，id 是 `public/assets/audio/audio.json` 里的键。新增事件必须在该表的 `EVENTS` 登记。

## 看效果
```bash
npm run shot -- --name wave --eval "G.along(.2);G.setLevel(20);G.god();G.slot(1,'sw_wave','sw_wave_b');G.pack('a1_corpses');G.bot()" --wait 2 --frames 4 --every 0.2
npm run shot -- --script .tmp/my.mjs     # export default async ({ ev, sleep, shot, perf, page }) => {}
npm run smoke                            # 键鼠、手柄、60 秒自动战斗
npm run check                            # tsc + vitest + build
```
图在 `.tmp/shots/`。`window.__game`（开发模式或 `?debug`）：`teleport along spawn pack give drop setLevel xp slot resource setSeed god freeze clear timeScale manual step cast bot panel hud perf/stats`。URL 参数：`?fresh`（不读写存档）`&seed=7&quality=high|medium|low`。浏览器与 Blender 一律经 `tools/lock.sh` 排队。
