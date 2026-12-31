import type { ActorId, ActorKind, Tier } from '../core/events';
import type { ActionDef, BossDef, Effect, MonsterDef, MonsterSkillDef, PowerDef, SkillDef, SkillTag, StatusDef, Surface, TriggerDef } from '../data/types';
import { StatSheet } from './stats';

export interface StatusInst { def: StatusDef; stacks: number; t: number; dur: number; src: ActorId; dps: number; acc: number; good: boolean }
export interface TriggerRun { def: TriggerDef; key: string; ready: number; n: number; acc: number }

/** 效果执行上下文。 */
export interface Ctx {
  src: Actor; skill: string; tags: readonly SkillTag[];
  /** 原点与朝向 */
  x: number; z: number; dir: number;
  aimX: number; aimZ: number;
  target?: Actor | undefined;
  mult: number;               // 伤害倍率(蓄力/召唤继承)
  size: number;               // 范围倍率
  depth: number;              // 触发深度，0=直接施放
  gain: number;               // 每次命中资源
  gained: { n: number; share?: Set<string> };      // 本次施放已命中数(共享)
  hitset?: Set<ActorId> | undefined;
  /** 死亡触发等：来源已死仍执行 */
  force?: boolean | undefined;
  crit?: boolean | undefined; killed?: boolean | undefined;
  /** 受击类触发：本次伤害占最大气血比例 */
  amount?: number | undefined;
  /** 留在地上的余伤（火场、毒雾），不是迎面一击 */
  zone?: true | undefined;
  /** 这一下落地前，地上亮过圈或线，看得见也躲得开 */
  shown?: boolean | undefined;
}

export interface ActionRun {
  /** 每次施放唯一，视图据此重启动画 */
  uid: number;
  /** 瞄准点不随鼠标更新（回原处的再次施放） */
  lockAim?: boolean;
  def: ActionDef; skill: SkillDef | null; ms: MonsterSkillDef | null; id: string; stage: number;
  t: number; rate: number; idx: number; ctx: Ctx; released: boolean;
  aimX: number; aimZ: number; target: ActorId;
  /** 引导/蓄力 */
  held: boolean; chanT: number; chanAcc: number; charging: boolean; charge: number;
  lunged: number; stopped: boolean; token: 'melee' | 'ranged' | null;
  /** 正冲向目标，时间轴停着；x/z 为起步处 */ rush?: { t: number; x: number; z: number; inside: boolean; /** 半路作罢要退的灵力、是否退一次冷却 */ cost: number; cd: boolean; /** 回锋：推着反方向也照样贴上去 */ sure?: boolean } | null;
}
export interface DashRun { t: number; time: number; dist: number; ux: number; uz: number; done: number; height: number; iframe: boolean; hit: Set<ActorId>; width: number; through: boolean; onTick?: ((a: Actor) => void) | undefined; onEnd?: (() => void) | undefined; stop: boolean; visual: 'dash' | 'leap' | 'dodge' }

export interface AIState {
  mode: 'idle' | 'ambush' | 'alert' | 'chase' | 'circle' | 'recover' | 'flee';
  t: number; think: number; homeX: number; homeZ: number; side: number;
  cds: number[]; goalX: number; goalZ: number; wander: number; path: { x: number; z: number }[] | null; pathT: number;
  target: ActorId; mem: Record<string, number>;
}

export class Actor {
  x = 0; z = 0; px = 0; pz = 0; y = 0; py = 0; vy = 0;
  facing = 0; pfacing = 0;
  vx = 0; vz = 0;                  // 自主移动速度
  kx = 0; kz = 0;                  // 击退速度(指数衰减)
  wantX = 0; wantZ = 0;            // 本 tick 期望速度
  radius = 0.45; height = 1.8; mass = 1; scale = 1;
  life = 1; shield = 0; shieldT = 0; resource = 0;
  readonly stats = new StatSheet();
  statuses: StatusInst[] = [];
  powers = new Map<string, { power: PowerDef; n: number }>();
  triggers: TriggerRun[] = []; flags: Record<string, number> = {};
  hasDynamic = false; auras: { key: string; radius: number; to: 'enemies' | 'allies'; id: string; duration: number }[] = [];
  action: ActionRun | null = null; dash: DashRun | null = null;
  comboSkill = ''; comboStage = 0; comboT = 0;
  hitstop = 0; /** 主角还能吃多少帧顿帧 */ stopFuel = 8; staggerT = 0; staggerAcc = 0; /** 刚被打空韧性，此后几秒更难再打空 */ poiseT = 0; /** 最近一次受力的方向与力道，给画面做晃动 */ hurtDir = 0; hurtF = 0; /** 没挨打但被撞的次数 */ bump = 0; bowlT = -9; /** 飞出去还能撞倒几只 */ shove = 0; invuln = 0; hurtT = 9; slow = 0; vulnerable = 0; /** 符修下的咒：几种、每种的分量、何时能再引爆 */ hex = 0; hexK = 0; hexCd = 0;
  stunned = false; rooted = false; silenced = false; feared = false; frozen = false;
  dead = false; deadT = 0; /** 死后最后一次离地的时刻 */ airT = 0; corpse = false; deathStyle: 'normal' | 'launch' | 'shatter' | 'burst' | 'ash' = 'normal'; deathDir = 0;
  tier: Tier = 'trash'; level = 1; /** 出生时指定了等级，不随主角缩放 */ fixedLevel = false; /** 个体气血倍率，随等级重算时保留 */ lifeK = 1; affixes: string[] = []; pack = 0;
  owner: ActorId = 0; expire = Infinity; surface: Surface = 'flesh'; form = '';
  ai: AIState | null = null;
  boss: { def: BossDef; phase: number; trans: number; started: boolean; /** 被钉住还剩几秒，这几秒里最低掉到几成血 */ pin?: number; pinFloor?: number; /** 招牌招何时算出完(0=还没出)、是否已出完、逼招期间记下的伤害 */ signAt: number; signed: boolean; bank: number } | null = null;
  /** 小头目的两段招牌招：账目与首领同一本，只是没有封场和转阶段 */
  mini: { def: { phases: { at: number; sign?: { id: string; after?: number } }[] }; phase: number; signAt: number; signed: boolean; bank: number } | null = null;
  /** 命中闪白请求计数，render 比较变化 */
  flash = 0; flashCrit = false; spawnT = 0; hidden = false;
  onDeath: Effect[] | null = null; onExpire: { do: Effect[]; ctx: Ctx } | null = null;
  noLoot = false; talk = '';
  /** 被招魂唤起过（不再留尸）与唤起者 */
  revived = false; raisedBy: ActorId = 0;
  /** 最近一次被哪个技能打中（无面者模仿用） */
  lastSkill = '';
  /** 格挡累计 */
  guard = 0;
  /** 可见的连线（增益/锁魂/火链），render 逐帧画；until 为 sim 时间 */
  links: { to: Actor; kind: string; until: number }[] = [];
  /** 要护送的人还在原地等你：打不着，也没人盯 */ waiting = false;
  constructor(readonly id: ActorId, readonly kind: ActorKind, readonly defId: string, readonly def: MonsterDef | null, public name: string, readonly good: boolean) {}
  get maxLife(): number { return this.stats.get('maxLife'); }
  get busy(): boolean { return this.action !== null || this.dash !== null; }
  get canAct(): boolean { return !this.dead && !this.stunned && this.staggerT <= 0 && !this.feared; }
  get elite(): boolean { return this.tier !== 'trash' && this.tier !== 'minion_of_gold'; }
  status(id: string): StatusInst | undefined { for (const s of this.statuses) if (s.def.id === id) return s; return undefined; }
  teleport(x: number, z: number): void { this.x = this.px = x; this.z = this.pz = z; }
}
