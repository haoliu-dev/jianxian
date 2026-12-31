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
  /** 同族轮流：一只出了这招，其余同类小怪 share 秒内不出，地上不会一次铺满圈。精英不受限 */
  share?: number;
  /** 前摇期间的地面预警（从动作开始到第一条 timeline）。 */
  telegraph?: { shape: Shape; forward?: number; anchor?: 'self' | 'aim'; /** 一下能要近半条命：血红圈与专属警声 */ lethal?: boolean; /** 小怪的重手，照样画圈；缺省小怪不画 */ heavy?: boolean };
  if?: Cond;
  /** 仅这些 Boss 阶段可用（0 起）。 */
  phases?: number[];
  /** 前摇中持续转向目标直到第一条 timeline 前多少秒锁定。缺省 0.15。 */
  lockBefore?: number;
  /** 瞄准提前量 0..1。 */
  lead?: number;
  /** 动作一开始就执行的效果（预警圈、喊声、起手光）。 */
  windup?: Effect[];
  /** 连招：本招收势后立刻接下列之一（按顺序掷点，都不中则停）。 */
  chain?: { to: string; chance?: number; if?: Cond }[];
  /** 只能由 chain 接出，不会被主动选中。 */
  chainOnly?: boolean;
  /** 压迫值，缺省 1；累计到 rest.heat 就喘息（Boss/小头目）。 */
  heat?: number;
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
  /** 小头目：半血前、半血后各一招招牌招，没出过就打到血线会当场逼出来（同首领 phases[].sign） */
  signs?: [{ id: string; after?: number }, { id: string; after?: number }];
  /** 每群推一个领头的，只有它会蓄势。min = 同种至少几只才推；有 name 的更壮、改名 */
  lead?: { min: number; name?: string };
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
  ambush?: { radius: number; anim: 'spawn'; time: number; /** 潜伏时看得见：一尊石像，走近或挨打才醒 */ statue?: boolean };
  /** 正面减伤（盾）。 */
  shield?: { arc: number; reduce: number; /** 架势：格挡累计的打断值超过则破防 */ guard?: number; /** 破防后挂的状态，缺省 guard_broken（盾碎，不再挡） */ broken?: string };
  /** 飞行高度(米)。 */
  fly?: number;
  tint?: number; glow?: number;     // 占位体/染色
  lore?: string;                    // 图鉴
  dropMult?: number;
  /** 小头目变体：base 为原怪 id。spawnMonster(base,{tier:'miniboss'}) 自动换成本定义，Actor.defId 仍记原怪。 */
  base?: string;
  /** 同一原怪有多个变体时，优先匹配所在区域。 */
  area?: string;
  title?: string;
  /** Boss/小头目节奏：两招之间的间隔；压迫值累计满后喘息 time 秒（受伤 +25%）。 */
  gap?: [number, number];
  rest?: { heat: number; time: number };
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
    /** 进这一阶段先被钉住几秒：不动不出招、场上清空、可以打；掉血至多 cap(占总血量)。钉完才走 transition 与 onEnter */
    pin?: { time: number; cap: number; status: string; fx: string; notice: string };
    /** 这一阶段的招牌招：没出过就到了血线，会当场逼出来；逼招期间的伤害记账，转阶段后一并发作。after = 起手落地后再过几秒算出完 */
    sign?: { id: string; after?: number };
  }[];
  intro: { line?: string; time: number };
  /** 专属竞技场机制：behaviors 注册的 id，每 tick 调用。 */
  arena?: string;
  music: string;
  /** 场地半径：开战后以出生点为心封场。缺省 15。 */
  arenaR?: number;
  /** 烬渊守关：不说话、不给镜头，战死不发 boss:end(由烬渊收尾)，倒下重来也不回血。 */
  quiet?: boolean;
  /** 开战多少秒后开始狂暴（每 10 秒叠一层），缺省 240。 */
  enrage?: number;
  drops?: { legendary?: string[]; guaranteed?: number; /** 首杀必掉一件，换上当场让总伤害高出这么多 */ first?: number };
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
  /** 所属区域（见 src/data/packs.ts）。 */
  area?: string;
  /** 伏击：全员潜伏，主角踏入半径才一起现身。 */
  ambush?: number;
}
