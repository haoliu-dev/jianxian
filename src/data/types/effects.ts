import type { Element, HitWeight } from './common';
import type { SkillTag, StatId } from './stats';

/**
 * 技能/怪物招式/仙器触发共用的「效果原语」。执行器在 src/sim/effects.ts，一个 kind 一个函数。
 * 时间单位秒，距离米，角度用度。所有列表按顺序执行。
 * 现有原语拼不出来时用 { kind:'call', fn } 调用 src/sim/behaviors/ 下注册的函数，不要改执行器。
 */

/** 作用点：self 施法者脚下；aim 瞄准点(受 range 限制)；target 当前目标；origin 上下文原点(投射物/区域/命中点)。 */
export type Anchor = 'self' | 'aim' | 'target' | 'origin';

export type Shape =
  | { kind: 'circle'; r: number }
  | { kind: 'arc'; r: number; angle: number; inner?: number }
  | { kind: 'line'; len: number; width: number }
  | { kind: 'ring'; r: number; width: number };

export interface DamageSpec {
  /** 武器伤倍率（怪物为基础伤害倍率）。 */
  coef: number;
  element: Element;
  weight?: HitWeight;              // 缺省 medium
  /** 对头目、小头目的倍率 */
  boss?: number;
  /** 额外暴击率/暴伤（本次）。 */
  crit?: number;
  critDamage?: number;
  /** 击退米数；up>0 击飞高度(仅表现+滞空眩晕)。 */
  knock?: number;
  up?: number;
  /** 打断值，默认随 weight；超过目标韧性则硬直。 */
  stagger?: number;
  statuses?: StatusApply[];
  /** 对带指定状态目标的倍率。 */
  bonusVs?: { status: string; mult: number; /** 每多一层再加 */ perStack?: number; /** 命中后移除该状态 */ consume?: boolean }[];
  /** 条件暴击率：目标带状态 / 目标气血高于比例。 */
  critVs?: { status?: string; lifeAbove?: number; crit: number }[];
  /** 距施法者超过 dist 米时的倍率。 */
  far?: { dist: number; mult: number };
  /** 不可闪避/必中（区域大招）。 */
  unavoidable?: boolean;
  /** 命中每个目标回多少资源（优先于 SkillDef.gain）。 */
  gain?: number;
}

export interface StatusApply { id: string; /** 目标身上已有 id 时，再添上这一种 */ or?: string; chance?: number; duration?: number; stacks?: number }

/** 条件（全部满足）。 */
export interface Cond {
  selfStatus?: string; notSelfStatus?: string;
  targetStatus?: string; targetElite?: boolean; targetCC?: boolean;
  lifeBelow?: number; lifeAbove?: number;                 // 施法者气血比例
  targetLifeBelow?: number; targetLifeAbove?: number;
  resourceAtLeast?: number;                               // 资源比例 0..1
  resourceBelow?: number;
  crit?: boolean; killed?: boolean;                       // 触发语境
  skill?: string | string[]; tag?: SkillTag;              // 触发它的技能
  distAbove?: number; distBelow?: number;
  element?: Element;
  enemiesNear?: { radius: number; count: number };
  hits?: number;                                          // 本次施放已命中至少 N 次
  shielded?: boolean;                                     // 施法者有护盾
  minions?: number;                                       // 至少有 N 个召唤物
  alliesNear?: { radius: number; count: number };         // 附近同伴数（不含自己）
}

interface Base {
  /** 相对父时间点的延迟秒。 */
  delay?: number;
  chance?: number;
  if?: Cond;
}

/** 立即对形状内敌人结算伤害。 */
export interface StrikeEffect extends Base {
  kind: 'strike'; shape: Shape; damage: DamageSpec;
  anchor?: Anchor; forward?: number; turn?: number;       // forward 前移, turn 相对朝向旋转角
  maxTargets?: number; exact?: boolean;                   // exact 按脚下中心点判，不算身宽(有生路提示的招)
  share?: string;                                         // 同一次施放里同名的几道，头目与小头目只吃先到的那道
  onHit?: Effect[];                                       // 每个命中目标，origin=目标
  onFirstHit?: Effect[];                                  // 有命中时一次
}
/** 投射物。 */
export interface ProjectileEffect extends Base {
  kind: 'projectile';
  visual: string;                                         // render/fx 里的投射物视图 id
  damage?: DamageSpec;
  speed: number; radius: number; range: number;
  count?: number; spread?: number;                        // spread=总扇角；count>1 均分
  jitter?: number;                                        // 随机角度偏移
  stagger?: number;                                       // 多枚之间的间隔秒
  parallel?: number;                                      // >0 时平行排列，间距米
  pierce?: number;                                        // 可穿透目标数，-1 无限
  bounce?: number; bounceRadius?: number;                 // 命中后弹向附近敌人次数
  homing?: number;                                        // 转向速率 度/秒
  returns?: boolean;                                      // 到头返回施法者，可再次命中
  thin?: number;                                          // 每多穿一人伤害减几成，至多减半
  back?: number;                                          // 返程伤害倍率，默认 1
  accel?: number;
  /** 抛物线：直接飞到 aim，过程中不碰撞，落地触发 onEnd。 */
  lob?: { height: number; time: number };
  /** 从天而降到 anchor（剑雨）。time 为坠落时间。 */
  sky?: { height: number; time: number };
  anchor?: Anchor; forward?: number;
  wall?: 'stop' | 'pass' | 'bounce';
  hitsOnce?: boolean;                                     // 同批共享命中表，避免贴脸霰弹
  onHit?: Effect[]; onEnd?: Effect[];
  trail?: { every: number; do: Effect[] };                // 每飞 N 米触发
  onReturn?: Effect[];
}
/** 持续区域。 */
export interface ZoneEffect extends Base {
  kind: 'zone'; visual: string;
  shape: Shape; duration: number; interval: number;       // interval<=0 则只有 onEnter/onEnd
  anchor?: Anchor; forward?: number;
  follow?: 'self' | 'target' | 'none';
  /** 困住：已在圈内的敌人走不出去（Boss 除外）。 */
  cage?: boolean;
  arm?: number;                                           // 生效延迟
  move?: { speed: number };                               // 朝施放方向移动
  spin?: number;                                          // 线/扇形自转 度/秒
  damage?: DamageSpec;                                    // 每跳
  statuses?: StatusApply[];                               // 每跳给范围内敌人
  allyStatuses?: StatusApply[];                           // 每跳给范围内友方
  pull?: number;                                          // 每秒吸向中心米数
  blocksProjectiles?: boolean;
  onTick?: Effect[]; onEnd?: Effect[];
  maxActive?: number;                                     // 同施法者同 visual 最多几个，超出顶掉最早的
  tag?: string;                                           // 供其他技能查询/引爆
}
/** 突进。 */
export interface DashEffect extends Base {
  kind: 'dash'; distance: number; time: number;
  toAim?: boolean;                                        // 距离不超过瞄准点
  back?: boolean;                                         // 反向
  iframe?: boolean; throughActors?: boolean;              // 缺省 true
  damage?: DamageSpec; width?: number;                    // 沿途伤害，每目标一次
  drag?: boolean;                                         // 推着目标走
  onHit?: Effect[]; onEnd?: Effect[];
  stopOnHit?: boolean;
  /** 撞上墙或精英时停下并触发一次。 */
  onImpact?: Effect[];
  /** 沿途每 every 米触发。 */
  trail?: { every: number; do: Effect[] };
}
export interface LeapEffect extends Base { kind: 'leap'; time: number; height: number; maxRange?: number; iframe?: boolean; onLand?: Effect[] }
export interface BlinkEffect extends Base { kind: 'blink'; range: number; to?: 'aim' | 'behindTarget' | 'random' | 'away'; onLeave?: Effect[]; onArrive?: Effect[] }
export interface StatusEffect extends Base {
  kind: 'status'; to: 'self' | 'target' | 'enemies' | 'allies' | 'minions'; radius?: number; anchor?: Anchor;
  id: string; duration?: number; stacks?: number; remove?: boolean;
}
export interface KnockEffect extends Base { kind: 'knock'; shape: Shape; dist: number; dir: 'away' | 'forward' | 'toward'; up?: number; anchor?: Anchor }
export interface SummonEffect extends Base {
  kind: 'summon'; unit: string;                           // MonsterDef id（召唤物也用 MonsterDef）
  count: number; duration?: number; max?: number; radius?: number; anchor?: Anchor;
  inheritDamage?: number;                                 // 召唤物基础伤害 = 施法者武器伤 × 此值
  lifeMult?: number;
  /** 镜像：复制施法者外观/属性。 */
  mirror?: boolean;
  /** 到时消散（或被新召唤顶替）时，以主人为来源触发。 */
  onExpire?: Effect[];
}
export interface ChainEffect extends Base { kind: 'chain'; visual: string; damage: DamageSpec; jumps: number; radius: number; falloff?: number; /** 递增的上限倍率 */ growMax?: number; range?: number; interval?: number; onHit?: Effect[]; rehit?: boolean; /** 同时从 N 名不同敌人起链 */ forks?: number; /** 最后一跳触发 */ onLast?: Effect[] }
export interface HealEffect extends Base { kind: 'heal'; to?: 'self' | 'allies'; pct?: number; flat?: number; radius?: number }
export interface ResourceEffect extends Base { kind: 'resource'; amount: number }
/** 涨势（满 100 可放绝技）。由绝技触发的一律不算。 */
export interface MomentumEffect extends Base { kind: 'momentum'; amount: number }
export interface ShieldEffect extends Base { kind: 'shield'; pct: number; duration: number }
export interface CooldownEffect extends Base { kind: 'cooldown'; /** all=护身与身法；dodge=当前身法。绝技没有冷却，写了无效 */ skill: string | 'all' | 'dodge' | 'potion'; reduce?: number; pct?: number; reset?: boolean }
export interface RepeatEffect extends Base { kind: 'repeat'; count: number; interval: number; do: Effect[]; turnPer?: number }
/** 在 anchor 周围随机撒点，每点以该点为 origin 执行 do。 */
export interface ScatterEffect extends Base { kind: 'scatter'; count: number; radius: number; interval: number; anchor?: Anchor; do: Effect[]; seekEnemies?: number; /** 中心随施法者移动 */ follow?: boolean }
export interface RandomEffect extends Base { kind: 'random'; pick?: number; options: Effect[][] }
/** 敌方地面预警，time 秒后在同一位置执行 do。do 中 anchor 用 origin。 */
export interface TelegraphEffect extends Base { kind: 'telegraph'; shape: Shape; time: number; anchor?: Anchor; forward?: number; turn?: number; lethal?: boolean; /** 小怪的重手：照样画圈。小怪其余招式只有抬手与闪光 */ heavy?: boolean; lead?: number; do: Effect[] }
/** 消耗/利用附近尸体。 */
export interface CorpseEffect extends Base { kind: 'corpses'; radius: number; max: number; consume?: boolean; revive?: { lifePct: number }; do?: Effect[] }
export interface TransformEffect extends Base { kind: 'transform'; form: string; duration: number }
/** 引爆/操作自己的区域（按 tag）。 */
export interface ZonesEffect extends Base { kind: 'zones'; tag: string; end?: boolean; extend?: number; do?: Effect[] }
export interface FxEffect extends Base { kind: 'fx'; id: string; anchor?: Anchor; forward?: number; y?: number; scale?: number; turn?: number; attach?: boolean; params?: Record<string, number | string> }
export interface SfxEffect extends Base { kind: 'sfx'; id: string; gain?: number; pitch?: number }
export interface ShakeEffect extends Base { kind: 'shake'; strength: number; duration?: number }
export interface SlowmoEffect extends Base { kind: 'slowmo'; scale: number; duration: number }
/** 逃生舱：src/sim/behaviors 里注册的函数。 */
export interface CallEffect extends Base { kind: 'call'; fn: string; args?: Record<string, number | string | boolean> }

export type Effect =
  | StrikeEffect | ProjectileEffect | ZoneEffect | DashEffect | LeapEffect | BlinkEffect | StatusEffect | KnockEffect
  | SummonEffect | ChainEffect | HealEffect | ResourceEffect | MomentumEffect | ShieldEffect | CooldownEffect | RepeatEffect | ScatterEffect
  | RandomEffect | TelegraphEffect | CorpseEffect | TransformEffect | ZonesEffect | FxEffect | SfxEffect | ShakeEffect | SlowmoEffect | CallEffect;
export type EffectKind = Effect['kind'];

export type AnimId =
  | 'idle' | 'idle_combat' | 'run' | 'dodge' | 'attack1' | 'attack2' | 'attack3' | 'thrust' | 'cast_point' | 'cast_up' | 'cast_slam'
  | 'channel' | 'charge' | 'leap' | 'spin' | 'hit' | 'stun' | 'death' | 'breakthrough' | 'special' | 'spawn';

/**
 * 一次动作 = 动画 + 时间线。时间均为 1.0 速率下的秒，实际按攻速缩放。
 * 动画会被拉伸到让剪辑的 hit 事件与 timeline 第一条对齐，因此只管写手感时间。
 */
export interface ActionDef {
  anim: AnimId;
  duration: number;
  timeline: { at: number; do: Effect[] }[];
  /** 此后可被其他技能/下一段连招取消。缺省=duration。 */
  cancelAt?: number;
  /** 此后移动输入可取消收招。缺省=cancelAt。 */
  moveCancelAt?: number;
  /** 可连到下一段的宽限秒（动作结束后）。 */
  comboWindow?: number;
  /** 缺省 attackSpeed。none=固定时长。 */
  speed?: 'attackSpeed' | 'none';
  /** 前冲步伐：在 [from,to] 内向前移动 dist（贴近目标自动停）。 */
  lunge?: { dist: number; from: number; to: number };
  /** 动作期间可移动的速度比例，缺省 0。 */
  moveSpeed?: number;
  /** 霸体：不会被打断。 */
  poise?: boolean;
  /** 免疫伤害区间。 */
  iframe?: [number, number];
  /** 引导：按住期间每 interval 执行 do，扣 cost；放开/资源尽则收招。 */
  channel?: { interval: number; cost: number; max: number; do: Effect[]; turnRate?: number };
  /** 蓄力：按住最多 time 秒，松开后以 0..1 蓄力度放出（伤害×(1+ratio*bonus)，范围×(1+ratio*size)）。 */
  charge?: { time: number; bonus: number; size?: number; full?: Effect[] };
}

/** 事件触发器：被动/仙器/套装/状态/精英词缀都用它。 */
export interface TriggerDef {
  on: 'cast' | 'hit' | 'crit' | 'kill' | 'hurt' | 'dodge' | 'potion' | 'resourceFull' | 'lowLife' | 'interval' | 'statusApply' | 'death' | 'pickupOrb' | 'shieldBreak' | 'skillEnd' | 'summonDeath';
  if?: Cond;
  chance?: number;
  /** 内置冷却秒。 */
  icd?: number;
  /** on=interval 时的周期秒。 */
  every?: number;
  /** 每 N 次满足才触发一次。 */
  count?: number;
  /** 触发伤害的上下文：origin=命中点/目标处。 */
  do: Effect[];
}
export type { StatId };
