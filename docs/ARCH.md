# 技术架构与协作规约
栈：TypeScript(strict) + Vite + Three.js(WebGL2) ；UI 用原生 DOM/CSS；Vitest 单测；playwright-core + 本机 Chrome 做真机烟测。运行时依赖尽量只有 three。
性能预算(本机 M1 / 1600×900 / 高画质)：60fps 稳定，屏内 60 怪+特效时 ≥50fps；draw call < 300；首载 < 40MB；无持续 GC 抖动(对象池)。
## 目录与归属
src/core 循环(60Hz 固定步 sim+插值渲染)、事件总线、随机(种子)、输入(动作映射)、资源加载、存档
src/sim 纯逻辑，不 import three：实体、战斗、技能执行、AI、掉落、数值、任务。可在 node 里跑
src/data 纯数据表(技能/特效/装备数值/怪/词缀/区域/对白)，类型定义在 src/data/types
src/render 场景、镜头、角色视图、动画、特效、地形、光照、后期
src/world 区域生成、碰撞/寻路网格、出生点、事件
src/ui HUD 与各面板、焦点导航、提示框
src/audio 音频管理
tools/ blender 脚本、音频合成、测试脚本；assets 产物在 public/assets(提交入库)
sim 与 render 之间只经由实体状态快照与事件总线通信。内容=数据+少量行为函数，新增技能/怪不改引擎核心。
## 调试
window.__game (仅 dev 或 ?debug)：teleport/spawn/give/setLevel/setSeed/godmode/stats(fps,drawcalls)/timeScale/step，供自动化与平衡测试使用。
## 迭代原则（用户亲定，最高优先）
- **快速迭代，可玩性第一，宁缺毋滥。** 每次提交前自问：玩家能感到更好玩或更易用吗？答不上来就不加这段逻辑/资产。
- 先做简单能玩的版本，再按试玩结果加深；不为凑 GDD 数量而做。GDD 中的数量是上限参考，不是指标。
- 里程碑改为可玩版本：**A = 三派+镇+幕一全流程+幕一 Boss+基础秘境刷宝循环**（所有人先冲这个）→ B = 幕二 → C = 幕三+终局 → 打磨。
- 提交信息写明"玩家得到什么"。
- **三问（每个功能/数据/资产/界面都要过）**：①可玩性在哪里？②更好玩还是更易用？③删掉它玩家会想念吗？汇报里须逐项写一句"玩家得到什么"，并列出本轮删掉了什么。
## 协作规约(每个 agent 必读)
- 机器只有 8GB 内存、磁盘余 25GB。浏览器测试与 Blender 用 `tools/lock.sh <cmd>` 串行执行；锁分两条道：Blender 一条、浏览器一条，各限一个；包了 Blender 的自写脚本请用 `LOCK_NAME=blender tools/lock.sh …`。单次占锁 ≤3 分钟，长跑拆段；能用 node 无头 sim 测的不要开浏览器；精确测帧率时确认没有 Blender 在跑。用完立即关闭浏览器/dev server；不留后台进程。
- 分支 develop，直接提交到本地；只 `git add` 自己负责的路径；小步提交；不 push、不改 git 配置。别的 agent 同时在同一工作树写代码：不碰别人的文件，确需改动时做最小修改并在汇报里说明。禁止 git stash / reset --hard / checkout 覆盖他人改动。
- 完成标准：`npm run check`(tsc+vitest+build)通过；且**亲眼看过截图**并对照 ART.md 批判过。汇报要如实：未做、未验证、已知问题写清。
- 不留占位文案、"TODO" 假功能、无效果的词缀/符纹。描述与效果必须一致。
- 不请求用户介入。汇报 ≤ 400 字，截图放 docs/shots/(jpg，精选，不堆积)。
