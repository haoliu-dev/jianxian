import type { Effect } from './effects';
import type { PowerDef } from './skills';

export type Weather = 'none' | 'rain' | 'storm' | 'snow' | 'ash' | 'spores' | 'petals' | 'leaves';

/** 区域美术主题。颜色 0xRRGGBB(sRGB)。render/theme 消费。 */
export interface AreaTheme {
  /** 四种混合地材 [主地面, 道路, 次地面/植被, 岩壁]；id 见 render/terrain/materials。 */
  ground: [string, string, string, string];
  sun: { color: number; intensity: number; azimuth: number; elevation: number };
  hemi: { sky: number; ground: number; intensity: number };
  heroLight: { color: number; intensity: number; radius: number };
  fog: { color: number; high: number; density: number; height: number; start: number; mist: number };
  grade: { tint: number; shadow: number; saturation: number; contrast: number; exposure: number; vignette: number };
  weather: Weather; weatherIntensity: number;
  wetness: number;                  // 0..1 地面湿润/水洼
  wind: number;
  grass?: { density: number; color: number; color2: number; height: number; /** 主地面就是草地：除路面、岩壁、次地面外处处长草 */ main?: boolean };
  /** 边界外：hill 山坡抬升；cliff 断崖；wall 墙(墙外全黑)；cave 洞壁；water 水；void 云海；vale 背靠崖壁、临云海；flat 平地。 */
  edge: 'hill' | 'cliff' | 'wall' | 'cave' | 'water' | 'void' | 'vale' | 'flat';
  /** 水面：高度(米)与颜色。低于此高度的地面被水盖住。 */
  water?: { y: number; color: number; deep: number; /** 静水：不起沫，只映天光。 */ still?: boolean };
  /** 云海：不画地形，只在 y 处垫一层云（场景件自带台面）。 */
  cloudsea?: { y: number; color: number };
  /** 地面起伏幅度(米)。 */
  relief: number;
  backdrop?: 'mountains' | 'bamboo' | 'ruins' | 'palace' | 'none';
  /** 天光环境：天顶/地平/日晕颜色与反射强度。给了 sky 即为「亮场景」：主光方位按 sun.azimuth 如实使用（不再强制逆光）。 */
  sky?: { top: number; horizon: number; glow: number; intensity: number };
  /** 流动云影强度 0..1；体积光束颜色与强度。 */
  cloud?: number; shafts?: { color: number; strength: number };
  /** 场景件整体增益与树叶染色（mix 0..1 向 color 靠拢）。 */
  /** 灯火在本区的强度系数（白昼调低）。 */
  lampK?: number;
  propGain?: number; leaf?: { color: number; mix: number };
}

export interface PropLight { color: number; intensity: number; radius: number; y: number; flicker: number; x?: number; z?: number; flame?: boolean }
/** 散布的场景件规则。 */
export interface PropRule {
  prop: string;                     // PropDef id
  /** 每 100㎡ 数量。 */
  density: number;
  where: 'path' | 'field' | 'edge' | 'outside' | 'any';
  cluster?: number;                 // 成簇数量
  scale?: [number, number];
  minGap?: number;
}
export interface PropDef {
  id: string;
  /** public/assets/models/env/<model>.glb；缺失时用 fallback 程序体。 */
  model: string;
  fallback: string;                 // render/props/fallback 注册的形状 id
  radius: number;                   // 碰撞半径，0 不挡路
  tall?: boolean;                   // 会遮挡主角，参与淡出
  breakable?: { life: number; surface: import('./common').Surface; loot?: number; onBreak?: Effect[] };
  /** x/z 为模型局部坐标，随 rot/scale 变换；flame=false 只打光不画火苗。 */
  light?: PropLight; lights?: PropLight[];
  /** 盒碰撞 [局部x, 局部z, 半宽x, 半宽z]；给了它就不再用 radius 圆。 */
  colliders?: [number, number, number, number][];
  /** 可破坏的路障：立着时按 [半宽, 半厚] 挡路，打断后放行并朝受力方向倒下。 */
  wall?: [number, number];
  /** 卵囊：主角走近片刻便孵出这些怪；先打破就没事。 */
  hatch?: SpawnSpec;
  sway?: number;                    // 风动
  /** 可踩上去的台面高度（米）；addDeck 会把脚下地面抬到这里。 */
  walk?: number;
  scale?: number;
}

export interface AreaDef {
  id: string; name: string; subtitle: string;
  act: 0 | 1 | 2 | 3;
  kind: 'town' | 'field' | 'dungeon' | 'arena' | 'rift';
  level: [number, number];
  theme: AreaTheme;
  /** src/world/generators 注册的生成器 id + 参数。 */
  layout: { generator: string; size: [number, number]; params?: Record<string, number | string | boolean> };
  props: PropRule[];
  /** PackDef id。 */
  packs: string[];
  /** 平均每 100㎡ 可走面积怪数。 */
  density: number;
  elites: { blue: number; gold: number };  // 全图数量
  miniboss?: string;
  boss?: string;
  events?: string[];                // WorldEventDef id 池
  eventCount?: number;
  chests: number; shrines: number; lore?: string[];
  music: string; ambience: string;
  /** needQuest：须已完成；arrive：到达对面的哪个标记（缺省对面 start）。 */
  exits: { to: string; at: 'start' | 'end' | string; label: string; needQuest?: string; arrive?: string }[];
  /** 封门：at 为生成器给出的 gate 标记 id，任务 quest 推进到第 step 步(0 起)前关闭。 */
  gates?: { at: string; quest: string; step: number; prop: string; hint: string }[];
  /** Boss 在任务到达此步后才现身（之后每次进入都有）。 */
  bossGate?: { quest: string; step: number };
  npcs?: { npc: string; at: string }[];
  waypoint?: boolean;
  /** 名字都还了的那一夜：同一座镇子换上夜色。 */
  night?: Partial<AreaTheme>;
}

export interface NpcDef {
  id: string; name: string; title: string; model: string;
  services?: ('waypoint' | 'rift' | 'story')[];
  /** 闲话（近身气泡）。 */
  barks?: string[];
  /** 按当前幕覆盖 barks（4 = 主线完结后）。 */
  barksByAct?: Record<number, string[]>;
}

/** 刷怪串：'怪物id:数量,怪物id:数量'。 */
export type SpawnSpec = string;

export interface QuestStep {
  kind: 'reach' | 'kill' | 'interact' | 'talk' | 'collect' | 'survive' | 'escort' | 'event' | 'boss'
    /** defend 守住物体 time 秒；track 沿路铺 count 处踪迹直到下一步的所在，走近即拾，下一处随之亮起；chase 在 time 秒内击倒逃跑的怪；puzzle 按 order 触碰机关；choice 播 dialogue 并作出选择。 */
    | 'defend' | 'track' | 'chase' | 'puzzle' | 'choice';
  /** 目标：区域/标记/怪物/NPC/物体 id。kill 可填 'any'；reach 填区域 id 即进入该区。 */
  target: string;
  area?: string;
  count?: number; time?: number;
  text: string;                     // 任务追踪文字
  /** 任务栏第一行的问题；缺省用任务的 ask。 */
  ask?: string;
  /** 任务栏第二行：为什么做这一步，≤20 字。只说玩家此刻已经知道的事。 */
  why?: string;
  /** event：做完一次不收尾，立刻指向下一次（终局的长期目标）。 */
  endless?: boolean;
  /** scroll：接着放的绘卷，看过不重放。 */
  onStart?: { dialogue?: string; spawn?: SpawnSpec; scroll?: string }; onDone?: { dialogue?: string; scroll?: string };
  /** choice 当场见后果：与对白的选项一一对应，选了哪项就立标记、说一句结果、来怪或落余烬。ember 再乘 1+等级/12。 */
  acts?: { flag: string; dialogue: string; spawn?: SpawnSpec; ember?: number }[];
  /** talk/choice：播放此对白，整条对白链结束即完成本步。 */
  dialogue?: string;
  /** 任务物体的交互名、外观(PropDef id 建议，缺失用占位体)与摆放位置。 */
  label?: string; prop?: string; /** eave：山道中段观景亭的檐下；door：主街旁沿路依次几栋房子的门前，一次只亮一户；seat：镇上无目那张凳子跟前 */ at?: 'start' | 'path' | 'branch' | 'landmark' | 'end' | 'door' | 'eave' | 'seat';
  /** interact：第 i 处触碰后当场的一句与从那里扑出来的怪。 */
  beats?: { text: string; spawn?: SpawnSpec }[];
  /** interact 的末一处扑出怪来：放倒才算完，这时任务文字换成 hold。
   *  survive 且给了 prop：物件停在 at，两排人守着不动；走近才开打，打完留下 wreck。hold 是开打后的任务文字。 */
  wreck?: string; hold?: string;
  /** kill 给了 at 而没有 tier：count 个 target 堵在那一处，只算他们。
   *  kill：指定阶级与显示名（小头目）；voice 为 VoiceDef id。 */
  tier?: 'gold' | 'miniboss'; name?: string; voice?: string;
  /** collect：掉落来源怪物(或 'any')与几率。 */
  drop?: { from: string; chance: number };
  /** puzzle：正确次序，每项是一个机关的刻字；机关摆放次序须打乱。hint 为给出答案的残碑。 */
  order?: string[]; hint?: string;
  /** defend/survive/escort：每 every 秒来一波。 */
  waves?: { spawn: SpawnSpec; every: number };
  /** survive：脚下的台面每隔这么多秒裂开一块，先抖后坠，谁站在上面谁掉下去。 */
  crumble?: number;
  /** 失败（超时/目标被毁/次序错）时的提示与惩罚；之后本步重来，任务不会失败。 */
  fail?: { text: string; spawn?: SpawnSpec };
}
export interface QuestDef {
  id: string; name: string; kind: 'main' | 'side'; act: 1 | 2 | 3;
  desc: string;
  /** 做完以后：查到了什么，一句 ≤30 字。 */
  found?: string;
  /** 这一段玩家在追问什么（任务栏第一行）。 */
  ask?: string;
  steps: QuestStep[];
  requires?: string[];
  auto?: boolean;                   // 前置满足自动接取
  /** scaled=true 时 xp 为「当级升级所需」的倍率，否则为绝对值；ember 恒为绝对值。 */
  rewards: { xp?: number; ember?: number; item?: 'rare' | 'legendary'; scaled?: boolean };
  next?: string;
}
export interface DialogueDef {
  id: string; npc: string;
  /** 满足条件时可用；多条满足取 priority 最高、未看过的。 */
  when?: {
    /** 当前幕：1/2/3，主线完结后为 4。 */
    act?: number;
    questActive?: string; questDone?: string; questStep?: [string, number]; seen?: string;
    cls?: import('./common').ClassId;
    /** 剧情标记，存 hero.seen['flag:'+id]。 */
    flag?: string; notFlag?: string;
    /** 某桩谜案已了结。 */
    caseDone?: string;
  };
  /** story 主动说一次；chat 闲谈，看完可循环；scripted 只由任务步骤或 goto 触发，不参与自动挑选。缺省 story。 */
  kind?: 'story' | 'chat' | 'scripted';
  priority?: number; once?: boolean;
  /** 关键对话：大立绘，至多 4 句、每句 24 字。choices 只有一项即「出手」（长按）。 */
  key?: boolean;
  /** 半身像换一张：key_<npc>_<face>，缺图退回 key_<npc>。 */
  face?: string;
  /** 边走边说：走字幕或头顶气泡，绝不开框；每句 18 字。 */
  air?: boolean;
  /** who：NPC id、Boss id、'hero'(主角) 或 'narrator'(旁白，无头像)。 */
  lines: { who: string; text: string }[];
  /** action：'flag:<id>' 立标记；'spawn:<SpawnSpec>' 刷怪。goto 为后续对白。 */
  /** note：选项下的小字，一句说后果、一句说数。'swap:<甲>:<乙>' 立甲去乙。 */
  choices?: { text: string; goto?: string; action?: string; note?: string[] }[];
  /** 没有选项、说完接着说的下一段。 */
  next?: string;
  /** scroll：说完接着放的绘卷。 */
  onEnd?: { startQuest?: string; advance?: string; open?: string; scroll?: string };
}
/** 谜案的一条线索。at 摆在野外何处（或镇上坐标），靠近自动拾起；drop 为某小头目（步骤的 voice）倒下必得。art 见 assets/scroll/。 */
export interface ClueDef { id: string; area: string; art: string; text: string; label: string; at?: QuestStep['at'] | { x: number; z: number }; prop?: string; drop?: string }
/** 谜案：三条线索找齐，由玩家在案卷板上指认。规则见 docs/STORY.md §6。 */
export interface CaseDef {
  id: string; act: 1 | 2 | 3;
  /** 问题；subject 是当事人；blank 是指认的半句话。 */
  name: string; subject: string; blank: string;
  clues: ClueDef[];
  /** reply：指错时当事人的一句。who/art：选项配的头像或小图。 */
  /** mark：指认卡上那方朱印里的一个字。 */
  options: { id: string; text: string; mark: string; reply?: string }[]; answer: string;
  /** 指对后的小绘卷与关键对话。 */
  scroll: string; dialogue: string;
  /** 听到这段话就知道有这桩案子（一条线索都没有也上案卷板）。 */
  opens?: string;
  reward: { legendary: string };
  /** 结案后：查到了什么，一句。 */
  found: string;
}
export interface LoreDef { id: string; title: string; text: string; area?: string; kind: 'stele' | 'letter' | 'talk'; /** 路牌：走过时亮一句，不弹框 */ sign?: boolean }

export interface WorldEventDef {
  id: string; name: string; desc: string;
  kind: 'escort' | 'defend' | 'cursed_chest' | 'altar' | 'merchant' | 'hostage' | 'hunt' | 'chase' | 'puzzle' | 'duel' | 'ambush' | 'ritual' | 'ember' | 'gamble';
  areas?: string[];
  /** src/sim/behaviors 事件脚本 id；params 给它。 */
  script: string;
  params?: Record<string, number | string>;
  time?: number;
  /** 靠近/开始/成功/失败时的一句字幕。 */
  lines?: { offer: string; start?: string; success: string; fail?: string };
  /** scaled 时 xp 为「当级升级所需」的倍率；ember 是喷出的份数（见 dropEmber）。 */
  rewards: { xp: number; ember: number; chest?: 'common' | 'rich' | 'cursed'; scaled?: boolean };
}
/** 字幕演出：黑屏逐行显现，任意键跳过。 */
export interface CinematicDef {
  id: string; kind: 'opening' | 'interlude' | 'ending';
  /** 触发：area/任务完成由引擎按 id 约定播放，见 docs/STORY.md。 */
  /** 一行一幅；art 为 assets/scroll/<art>.webp，缺图则黑底显字。 */
  lines: { text: string; hold: number; art?: string; cls?: import('./common').ClassId; /** 只在立了此标记时放；'!x' 为没立时放 */ flag?: string }[];
  /** 结局标题。 */
  title?: string;
}
/** 敌方台词（Boss/小头目/心魔/天劫）。id 一般为怪物 id。 */
export interface VoiceDef {
  id: string; name: string;
  intro: string[];
  introByClass?: Partial<Record<import('./common').ClassId, string[]>>;
  /** 立了此标记就改说这几句。 */
  introByFlag?: Record<string, string[]>;
  /** 键为 boss:phase 事件的 phase（1、2）。 */
  phases?: Record<number, string[]>;
  /** 战斗中随机，间隔 ≥12 秒。 */
  taunts?: string[];
  /** 小头目：第一次报名号时停几秒，镜头给他。 */
  pause?: number;
  /** 主角倒下 / 自己倒下。 */
  win?: string[]; end?: string[];
}
/** 区域文案。id = AreaDef.id；first 为首次进入时的一句。 */
export interface AreaTextDef { id: string; name: string; subtitle: string; first?: string }
export interface TipDef { id: string; text: string; kind: 'play' | 'lore' }
/** 图鉴。id = 怪物 id。hint 为首杀后可见的应对提示。 */
export interface BestiaryDef { id: string; name: string; act: 1 | 2 | 3; title: string; text: string; hint: string }
export interface ShrineDef { id: string; name: string; desc: string; duration: number; status: string; color: number }

export interface RealmDef {
  id: number; name: string; level: number;
  desc: string;
  power: PowerDef;
  /** 体表光效等级。 */
  aura: { color: number; intensity: number };
  trial?: { duration: number; bolts: number; demonLevel: number };
}
export interface PotionDef { id: string; name: string; desc: string; heal: number; charges: number; killsPerCharge: number; unlockRealm: number; extra?: Effect[]; power?: PowerDef }
export interface ParagonDef { id: string; name: string; group: 'offense' | 'defense' | 'utility' | 'resource'; stat: import('./stats').StatId; kind?: 'flat' | 'inc'; per: number; max: number; text: string }
export interface RiftThemeDef { id: string; name: string; area: string; packs: string[]; guardians: string[] }
