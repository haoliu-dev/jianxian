import type { Effect } from './effects';
import type { PowerDef } from './skills';

export type Weather = 'none' | 'rain' | 'storm' | 'snow' | 'ash' | 'spores' | 'petals';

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
  grass?: { density: number; color: number; color2: number; height: number };
  /** 边界外：hill 山坡抬升；cliff 断崖；wall 墙；water 水；void 云海。 */
  edge: 'hill' | 'cliff' | 'wall' | 'water' | 'void';
  /** 地面起伏幅度(米)。 */
  relief: number;
  backdrop?: 'mountains' | 'bamboo' | 'ruins' | 'palace' | 'none';
}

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
  light?: { color: number; intensity: number; radius: number; y: number; flicker: number };
  sway?: number;                    // 风动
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
  exits: { to: string; at: 'start' | 'end' | string; label: string; needQuest?: string }[];
  npcs?: { npc: string; at: string }[];
  waypoint?: boolean;
}

export interface NpcDef {
  id: string; name: string; title: string; model: string;
  services?: ('smith' | 'alchemist' | 'merchant' | 'stash' | 'waypoint' | 'rift' | 'story' | 'bounty')[];
  /** 闲话（近身气泡）。 */
  barks?: string[];
}

export interface QuestStep {
  kind: 'reach' | 'kill' | 'interact' | 'talk' | 'collect' | 'survive' | 'escort' | 'event' | 'boss';
  /** 目标：区域/标记/怪物/NPC/物体 id。 */
  target: string;
  area?: string;
  count?: number; time?: number;
  text: string;                     // 任务追踪文字
  onStart?: { dialogue?: string; spawn?: string }; onDone?: { dialogue?: string };
}
export interface QuestDef {
  id: string; name: string; kind: 'main' | 'side' | 'bounty'; act: 1 | 2 | 3;
  desc: string;
  steps: QuestStep[];
  requires?: string[];
  auto?: boolean;                   // 前置满足自动接取
  rewards: { xp?: number; gold?: number; item?: 'rare' | 'legendary'; gems?: number };
  next?: string;
}
export interface DialogueDef {
  id: string; npc: string;
  /** 满足条件时可用；多条满足取 priority 最高、未看过的。 */
  when?: { act?: number; questActive?: string; questDone?: string; questStep?: [string, number]; seen?: string };
  priority?: number; once?: boolean;
  lines: { who: string; text: string }[];
  choices?: { text: string; goto?: string; action?: string }[];
  onEnd?: { startQuest?: string; advance?: string; open?: string };
}
export interface LoreDef { id: string; title: string; text: string; area?: string; kind: 'stele' | 'letter' | 'talk' }

export interface WorldEventDef {
  id: string; name: string; desc: string;
  kind: 'escort' | 'defend' | 'cursed_chest' | 'altar' | 'merchant' | 'hostage' | 'hunt';
  areas?: string[];
  /** src/sim/behaviors 事件脚本 id；params 给它。 */
  script: string;
  params?: Record<string, number | string>;
  time?: number;
  rewards: { xp: number; gold: number; chest?: 'common' | 'rich' | 'cursed' };
}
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
export interface DifficultyDef { id: string; name: string; tier: number; life: number; damage: number; loot: number; xp: number; gold: number; legendary: number; minLevel?: number }
export interface ParagonDef { id: string; name: string; group: 'offense' | 'defense' | 'utility' | 'resource'; stat: import('./stats').StatId; kind?: 'flat' | 'inc'; per: number; max: number; text: string }
export interface AchievementDef { id: string; name: string; desc: string; points: number; hidden?: boolean; /** 累计统计项(sim.stats 键)与目标值 */ stat: string; goal: number }
export interface RiftThemeDef { id: string; name: string; area: string; packs: string[]; guardians: string[] }
