import type { Element, Surface } from './common';
import type { ActionDef, Cond, Effect, Shape } from './effects';
import type { PowerDef } from './skills';

export type MonsterRole = 'trash' | 'charger' | 'ranged' | 'shield' | 'bomber' | 'support' | 'brute' | 'assassin' | 'brood';

export interface MonsterSkillDef {
  id: string;
  name?: string;                    // Boss 招式名（可显示）
  action: ActionDef;
  /** 可发动的距离区间。 */
  range: [number, number];
  cooldown: number;
  initialCooldown?: number;
  weight?: number;
  /** 占用攻击令牌类型。melee/ranged 各有全局上限；none 不占（自爆、受限招式）。 */
  token?: 'melee' | 'ranged' | 'none';
  /** 前摇期间的地面预警（从动作开始到第一条 timeline）。 */
  telegraph?: { shape: Shape; forward?: number; anchor?: 'self' | 'aim'; lethal?: boolean };
  if?: Cond;
  /** 仅这些 Boss 阶段可用（0 起）。 */
  phases?: number[];
  /** 前摇中持续转向目标直到第一条 timeline 前多少秒锁定。缺省 0.15。 */
  lockBefore?: number;
  /** 瞄准提前量 0..1。 */
  lead?: number;
}

export interface MonsterAI {
  /** src/sim/ai/brains 注册的 id。内置: melee charger ranged shield bomber support brute assassin brood boss minion */
  brain: string;
  aggro: number;                    // 发现半径
  leash?: number;
  prefer?: number;                  // 理想距离（ranged/support）
  flee?: number;                    // 距离小于此值后撤
  strafe?: number;                  // 0..1 绕圈倾向
  wander?: boolean;
  params?: Record<string, number | string>;
}

export interface MonsterDef {
  id: string; name: string;
  model?: string;                   // 缺省 = id
  act: 0 | 1 | 2 | 3;               // 0=召唤物/通用
  role: MonsterRole | 'boss' | 'minion';
  surface: Surface;
  /** 相对基准曲线的倍率。 */
  life: number; damage: number; xp: number;
  armor?: number;
  speed: number; radius: number; height: number;
  scale?: number;
  mass: number;                     // 击退抗性：1 普通，3 巨力，999 不动
  poise: number;                    // 韧性：受到的 stagger 累积超过则硬直
  resist?: Partial<Record<Element, number>>;
  immune?: string[];                // 免疫的状态 id 或 'cc'
  ai: MonsterAI;
  skills: MonsterSkillDef[];
  power?: PowerDef;
  onDeath?: Effect[];
  deathStyle?: 'normal' | 'shatter' | 'burst' | 'ash';
  corpse?: boolean;                 // 是否留下可利用尸体，缺省 true
  /** 潜伏：玩家进入半径才现身。 */
  ambush?: { radius: number; anim: 'spawn'; time: number };
  /** 正面减伤（盾）。 */
  shield?: { arc: number; reduce: number };
  tint?: number; glow?: number;     // 占位体/染色
  lore?: string;                    // 图鉴
  dropMult?: number;
}

export interface BossDef extends MonsterDef {
  title: string;
  phases: {
    /** 气血低于此比例进入（首阶段填 1）。 */
    at: number;
    name?: string;
    onEnter?: Effect[];
    power?: PowerDef;
    /** 转阶段无敌秒与动画。 */
    transition?: { time: number; anim: ActionDef['anim']; line?: string };
  }[];
  intro: { line?: string; time: number };
  /** 专属竞技场机制：behaviors 注册的 id，每 tick 调用。 */
  arena?: string;
  music: string;
  drops?: { legendary?: string[]; guaranteed?: number };
}

export interface EliteAffixDef {
  id: string; name: string; desc: string;
  color: number;
  /** 视觉附着特效 id。 */
  fx?: string;
  power: PowerDef;
  minLevel?: number;
  /** 不与这些同时出现。 */
  excludes?: string[];
  kinds?: ('blue' | 'gold')[];
}

export interface PackDef {
  id: string;
  /** 职能搭配：成员与数量区间。 */
  members: { monster: string; count: [number, number] }[];
  weight: number;
  minLevel?: number;
  /** formation: 阵型。 */
  formation?: 'cluster' | 'line' | 'ring' | 'front_back';
  elite?: boolean;                  // 可否升格精英
}
