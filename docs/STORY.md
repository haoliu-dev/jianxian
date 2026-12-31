# 《烬霄录》设定集与剧情契约
> 呈现方式以 GDD §17 为准（2026-12-30）；本文的真相、人物、引擎契约仍有效。
数据在 `src/data/content/story/`，写法辅助在 `src/data/storykit.ts`，校验在 `tests/story.test.ts`。

## 1. 真相（玩家到幕三才拼得全）
- 仙人飞升须斩去旧名、旧相、旧情，斩下的都投进**斩相井**。井满了，爬出来的东西就是**无相**：没有脸，学别人的脸。
- 它顶替了天庭百官。天帝在朝会上问百官乳名，无人记得，于是命**司火仙官**由外向内点灯，烧掉整座天庭，末一盏是他自己（第三千六百零一盏）。
- 落入人间的碎片是**烬**（民间叫天金）。烬热，无相睡；烬凉，无相醒。以水浸烬（沉水城）、以烬入药（荒祠村）、以烬点睛（小满）都是后果。
- **无目即司火仙官**。他答应天帝不闭眼，看着火烧完，眼烫瞎了。天帝的心火由他保管，某年冬天放进山门外一个弃婴的篮子里，那就是主角。葛玄同循火而来灭门，无目认为是自己的错。
- 草木禽兽、旧衣旧镜沾了烬便成精，所以妖怪多有来历，也多半可怜或可笑。
- 天帝本名阿昭，小时候放羊。

## 2. 时间
300 年前天庭塌；30 年前河改道、沉水城沉没；10 年前葛玄同被钉入古墓；3 个月前荒祠村死绝；昨夜灭门。幕二含冬至前一天。

## 3. 三派与主角
三派同在青冥山。葛玄同把有根骨的人拟成名录，一个个「送上天」。主角各有一件心虚事，由心魔说破：剑修洗剑时听见了喊声；符修退朱砂时多逛了一个时辰；体修躲在灶膛里没有应名。
人数：凌霄剑宗 310，太乙门 204，金刚寺 96（主角不在册）。荒祠村 121 口，死 113，哑婆带走 7 人。

荒祠村的病人死在床上；纸扎匠裘三拿药方折成纸人，替死者「留下来」。
**葛玄同学蝉**：一层层蜕壳求仙，旧壳会自己站起来。
**基调**：山河明亮可恋，人照常过日子；烬是侵蚀。悲伤写在好天气里。
剑修是女剑仙：镇民称「姑娘」「女侠」，小满叫「姐姐」。符修、体修的称谓不涉性别。

## 4. 栖霞镇七人
| 人 | 口吻 | 自己的故事 |
|---|---|---|
| 无目 wumu | 说书腔，慢，自嘲 | 见 §1。伏笔：从不点火、茶不凉、记得那夜无风、火苗见他矮一截、「风不大」 |
| 欧冶残 ouyecan | 半聋，嗓门大，骂东西不骂人 | 镇魂钉偷工三分；徒弟阿铁应了炉子里的声音 |
| 白芷 baizhi | 开方子的口气，数目精确 | 天金入药害死 113 人；尝不出味道，完结后尝到甜 |
| 钱半仙 qianbanxian | 油滑生意经 | 算准自己的死期，到期无人来收：司命殿停笔了 |
| 魏渡 weidu | 话极少，报数 | 沉城夜只载四十人，第四十一人是妻子，她把船推开了 |
| 韩十七 hanshiqi | 公文腔 | 十七名捕快只剩她；十六号在雪岭追自己 |
| 小满 xiaoman | 六岁，直来直去 | 沈三娘扎的纸人。她早知道自己是纸的，瞒着大家 |

暗线：幕三镇上多出一个「你」（无相化身）。它敲门四下、鞋是干的、手印是凉的。它只是想知道自己是谁。

## 5. 主线与结局
**幕一（已按 GDD §17 重写；幕二幕三待铺）**：主问题“为什么只有我活着？”，葛玄同倒下后换成“谁把火放进篮子？”（`QuestDef.ask`，单步可用 `QuestStep.ask` 盖过）。
| 场 | 位置 | 得到什么 → 新疑问 | 出手 |
|---|---|---|---|
| 卷1 `opening` | 新档 | 灭门的人碰我的火，手烧着了 → 为什么只有我活着 | 直接能动 |
| K1 小满 `k1` | m1_1#2 | 山下有活人，她在等娘 → 她怎么怕水怕成这样 | 牵她的手 |
| K2 无目 `k2` | m1_1#5 | 是葛玄同；我是篮子里捡的 → 无目碰这火怎么不烧 | 让他摸火 |
| K3 白芷 `k3` | m1_2#4 | 村子死于她药里的烬，与我胸口的火同物 → 为什么我的是热的 | 药方还她／交韩十七 |
| K4 葛玄同 `k4` | m1_3#5 之后 | 他杀人是为找这火，但不知是谁放的 → 谁放的 | 翻开篮子 |
| 卷2 `scroll_corpse` | K4 之后 | 篮底“沉水”；他学蝉成仙的来历 | |
| K5 魏渡 `k5` | m1_3#6 | 篮子出自沉水城 → 幕二 | 上船 |
| 谜案一 `c_paper` | 全幕 | 小满是纸扎的（K7 `k7`） | 递油纸衣 |
任务编号与步数不改（封门、首领门、旧档都认“第几步”），只换内容。
幕一 下山 → 荒祠旧方 → 尸解；幕二 红线 → 四十一号 → 九只摇篮；幕三 口令 → 交班 → 还亮着么 → 没烧净的（开放烬渊）。
抉择与回响：药方（bz_returned / bz_reported；旧档的 bz_burned 按还给她算）→ 白芷的闲话与幕二对白；阿生（asheng_saved / asheng_dead）→ 幕三白芷对白，生还则阿生住进镇里。
结局只有一个：还名 ending_names（原三选一只差一段字幕，且续火、戴冠与战后继续游玩矛盾，已合并）。最后一战打完留 5 秒看它炸开、东西落袋，再播字幕；落幕直接站在镇上祭坛边，任务栏指向烬渊下一层（m3_4 → m3_5，后者是不收尾的长期目标）。

## 6. 引擎契约
**当前幕**：m1_3 完成→2，m2_3 完成→3，m3_3 完成→4。
**标记**：`hero.seen['flag:<id>']`，同时计入 `stats['flag:<id>']=1`。对白看过记 `seen['dlg:<id>']`，`when.seen` 查它。
**四层呈现的字段**
- 关键对话 `key: true`：至多 4 句、每句 24 字；`choices` 一项即“出手”（长按），两项以上为抉择。战斗中触发的等打完再开口。`onEnd.scroll` 说完接绘卷。
- 边走边说 `air: true`：绝不开框，每句 18 字。任务步骤与 goto 到的走字幕，逐句排队；`quip()` 写的闲话走头顶气泡，人走过或搭话时冒出来。
- 绘卷：CinematicDef 每行一幅，`art` 对应 `public/assets/scroll/<art>.webp`，缺图则黑底显字；看过记 `seen['cine:<id>']`。
- 谜案 `CaseDef`（`src/sim/world/cases.ts`）：线索摆在野外（at）或由小头目必掉（drop=步骤的 voice）；离 14 米起胸口的火变亮（`world.heat()`），4 米发 `clue:near`，2.8 米自动拾起发 `clue:found`。三条齐后 `world.accuse()` 指认，或去问当事人；指对放 scroll，再与当事人说 dialogue 即结案给仙器。`world.leads(area)` 为该区未得条数，地图只标“此地还有一条”。进度记 `seen['clue:案:条'] / ['case:案'] / ['done:案']`。
- 路牌：`LoreDef.sign`，走过时亮一句。
- 小雨：结案时发 `story:beat xiaoman_rain`；此后每次进镇掷一次，`world.drizzle()` 为真时画面下雨、小满说“今天下雨”。
- 旧档：删掉的支线进区时折成余烬并记完成；s_coat 按进度折成线索，做完的算结案不再发奖。

**对白挑选**：NPC 上可用的 story（未看过）按 priority 取最高，没有则轮播 chat；scripted 只由步骤或 goto 触发。`onEnd.startQuest` 接支线。
**步骤**（失败后本步重来，任务不会失败）
| kind | 完成条件 |
|---|---|
| reach | 进入 target 区域 |
| kill | 击杀 target（或 any）count 名；给了 tier/name 则在 at 处刷一名指定阶级并改名，代替该区随机小头目 |
| interact / track | 触碰 count 处；interact 有 time 则限时；track 从主角脚下沿路铺到下一步的所在，走近自动拾起，只有当前一处亮着。步骤文案必须说清去哪、做什么；去处由 World.guides() 给出，机器人只读它走完主线（tests/quest_guide：日常 2 种子，发版前 `npm run test:guide` 跑 10 种子） |
| collect | 从 drop.from 以 chance 掉落，自动拾取；建议 3 次不掉必掉 |
| talk / choice | dialogue 整条链（含 goto）播完 |
| escort | target 走/漂到 at。target 是 NPC 或物体（river_lamp），主角离开 12 米则停下；主角走到跟前之前他打不着、也不被盯上；陪走的人会自己跟上，掉队 3 秒或 16 米便到身边。waves.every 写 0 表示路上只有两处固定遭遇（三分之一、三分之二处） |
| defend / survive | 守住物体 / 存活（波数由 time ÷ waves.every 定），清完歇 1.5 秒就来下一波，至多隔 waves.every 秒；defend 离开 24 米倒数 10 秒，超时须重新触碰，波数保留 |
| chase | target 只逃不打（赶不上时会停顿），time 秒内击倒 |
| puzzle | 按 order 触碰；摆放打乱；错则清零并刷 fail.spawn |
| boss / event | boss:end 胜利 / rift 通关 |

`waves.spawn`、`fail.spawn`、`spawn:` 动作格式为 `怪物id:数量,…`；事件参数另可用 any（本区怪组）、blue、gold（本区精英）。
**字幕**：opening 新角色；scroll_corpse 接在 k4 之后；interlude_2 在 m2_3 完成时；ending_names 在 m3_3 完成 5 秒后。
**台词 voices**：Boss 用自身 id（introByClass 优先于 intro，phases 键同 boss:phase），小头目用步骤的 voice。天劫 trial_<等级>：intro 起、win 失败、end 成功；心魔 heart_<职业>。
**NPC**：xiaoman 可复用 paper_doll 缩小。asheng 仅在 asheng_saved 且幕≥3 时在镇上。last_guard 用 heaven_remnant。
**残碑**：按 `lore.area` 投放，区域作者把对应 id 填进 `AreaDef.lore`。cs_1、dt_1、tg_2 是谜底，须放在谜题之前的主路上。

### 事件脚本 params（先只启用这四种，不合格的不加）
| script | 参数 |
|---|---|
| ev_defend | object, radius, life, wave, every |
| ev_cursed_chest | waves, wave, every, bonusKills（达到则加开一箱） |
| ev_altar | cost 气血比例, buff（random_shrine）, duration, elite 招来精英数 |
| ev_thief | model, speed, life, dropEvery（每失此比例血漏一次钱）, portalAt 秒 |

### 怪物 id（GDD §12 的中文名 ↔ 剧情所用 id）
幕一：见 GDD。幕二：bamboo_fiend 竹妖、snake_archer 青蛇女、gold_toad 金蟾、crab_general 蟹将军、moth_spirit 灯蛾妖、koi_spirit 锦鲤妖。
幕三：snow_ape 雪猿、crane_swordsman 白鹤剑客、heaven_remnant 天兵空甲、mirror_spirit 铜镜妖、fallen_immortal 坠仙、heaven_colossus 天将巨灵。
幕一小头目台词：mb_bandit 大当家·过山响、mb_papermaker 纸扎匠·裘三、mb_terracotta 陶俑将军。

## 8. 文风
短句，具体物件，先事后情。旁白不解释感受。一屏 ≤60 字。不用「命运」「黑暗」一类大词，不连用排比。笑话由人物的正经来，不由作者来。
