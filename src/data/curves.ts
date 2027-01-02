/** 全局数值曲线。平衡只改这里与各表倍率。 */
import type { Tier } from '../core/events';
export const MAX_LEVEL = 60;
/** 同级常规兵刃平均伤。weaponLevel 是等级带来的那份（旧版另算在角色身上）。 */
export const weaponLevel = (lv: number) => 1.02 + 0.0085 * lv;
export const weaponBase = (lv: number) => (10 * Math.pow(1.105, lv - 1) + (lv - 1) * 1.2) * weaponLevel(lv);
/** 玩家裸装气血与护甲：只看等级，装备再按百分比往上加。 */
export const heroLife = (lv: number) => 110 + (lv - 1) * 33 + (lv - 1) ** 2 * 0.42 + Math.max(0, lv - 40) ** 2 * 3.1;
/** 装备上没有抗性与护甲词条，后期的硬度全在这两条里：同级头目最重一击，最脆的剑修约掉四成多。 */
export const heroArmor = (lv: number) => 15 + (lv - 1) * 35 + 30 * Math.max(0, lv - 20) + 60 * Math.max(0, lv - 40);
/** 怪物基准气血：杂兵 life≈1 时同级 1–2 击。 */
export const monsterLife = (lv: number) => 15 * Math.pow(1.15, lv - 1) + (lv - 1) * 4;
/** 怪物基准单击伤害。 */
export const monsterDamage = (lv: number) => 6 * Math.pow(1.08, lv - 1) + (lv - 1) * 2.3;
export const monsterXp = (lv: number) => 9 * Math.pow(1.085, lv - 1) + lv;
/** 升到下一级所需。前两级极快(首 60 秒升 2 级)。 */
export const xpNeed = (lv: number) => Math.round((lv === 1 ? 60 : lv === 2 ? 150 : 230 + (lv - 2) * 130) * Math.pow(1.088, lv - 1));
/** 护甲/抗性减伤。 */
export const armorDR = (armor: number, attackerLv: number) => armor / (armor + 50 * attackerLv + 60);

export const TIER: Record<Tier, { life: number; damage: number; xp: number; scale: number; poise: number; kb: number; drops: number }> = {
  trash:          { life: 1,   damage: 1,    xp: 1,  scale: 1,    poise: 1, kb: 1,    drops: 1 },
  blue:           { life: 6.5,  damage: 1.25, xp: 5,  scale: 1.12, poise: 3, kb: 0.45, drops: 4 },
  gold:           { life: 13,  damage: 1.5,  xp: 14, scale: 1.32, poise: 7, kb: 0.2,  drops: 10 },
  minion_of_gold: { life: 2.4, damage: 1.1,  xp: 2,  scale: 1.04, poise: 1.5, kb: 0.8, drops: 1.4 },
  miniboss:       { life: 60,  damage: 1.7,  xp: 40, scale: 1.4,  poise: 14, kb: 0.05, drops: 18 },
  boss:           { life: 1,   damage: 1,    xp: 1,  scale: 1,    poise: 40, kb: 0,   drops: 40 },
};
/** 打击分量 → 顿帧(tick)、打断值、震屏 */
export const WEIGHT = {
  light:   { self: 2, target: 3,  stagger: 6,  shake: 0.06 },
  medium:  { self: 3, target: 5,  stagger: 12, shake: 0.13 },
  heavy:   { self: 5, target: 8,  stagger: 26, shake: 0.28 },
  massive: { self: 8, target: 12, stagger: 60, shake: 0.55 },
} as const;
/** 小怪挨打后的踉跄秒数(在顿帧之后起算)；cut=起手被打断另加，bowl=被飞来的同伙撞上 */
export const FLINCH = { light: 0.3, medium: 0.42, heavy: 0.62, massive: 0.8, cut: 0.2, bowl: 0.45 } as const;
/** 精英与头目的韧性条：上限=base+怪物自身韧性×per；down=打空后瘫几秒；hold=此后几秒内只吃 POISE_GUARD 倍打断值；POISE_CALM=多久不挨打开始回 */
export const POISE = {
  blue: { base: 60, per: 1.5, down: 0.9, hold: 4 }, gold: { base: 130, per: 2, down: 1, hold: 5 },
  miniboss: { base: 380, per: 0, down: 1.8, hold: 8 }, boss: { base: 620, per: 0, down: 2.2, hold: 10 },
} as const;
export const POISE_CALM = 1.6, POISE_GUARD = 0.35;
/** 门派手感：顿帧(自身/目标)、震屏、击退的倍率。符修轻而远，体修重而近。 */
export const FEEL: Record<'sword' | 'talisman' | 'monk', { self: number; target: number; shake: number; knock: number }> = {
  sword:    { self: 1,   target: 1,    shake: 1,    knock: 1 },
  talisman: { self: 0,   target: 0.6,  shake: 0.5,  knock: 0.55 },
  monk:     { self: 1.5, target: 1.45, shake: 1.45, knock: 1.35 },
};
/** 精英(蓝/金/小头目)随等级追加的气血倍率：抵消中后期技能与装备的乘算，使 TTK 稳定在 5–10 秒（长度靠词缀机制，不靠血）。标定见 tools/sim/gear_curve.ts。 */
export const eliteLife = (tier: Tier, lv: number) => tier === 'blue' || tier === 'gold' || tier === 'miniboss' ? 1 + (tier === 'miniboss' ? 1.9 : 3.4) * Math.min(1, Math.max(0, (lv - 12) / 28)) : 1;

/** 秘境层数：唯一的难度。主线恒为 1 层；层数同时抬高挑战与奖励，没有上限。 */
export interface Diff { layer: number; life: number; damage: number; xp: number; gold: number; /** 守渊者必给几张灵卷 */ sure: number; /** 词条至少掷到几成：0.3 即不低于三成 */ fine: number }
/** 烬渊里压平怪的底血：抽到哪张地貌都差不多费力。山贼那样的小怪照旧，巨灵原本是它的二十一倍，压到三倍多，看着仍是大块头 */
const FLAT = { from: 1.5, pow: 0.4, elite: 0.88 };
export const riftBulk = (life: number): number => (life <= FLAT.from ? life : FLAT.from * (life / FLAT.from) ** FLAT.pow);
export const riftElite = FLAT.elite;
/** 打倒一只小怪算几分进度：压平后还剩多厚就算多少，带盾、披甲的再加三成；最少一分 */
export const riftWorth = (life: number, tough: boolean): number => Math.max(1, (riftBulk(life) / 1.25) * (tough ? 1.3 : 1));
/** 十六层以前又厚又重地涨；往后气血慢慢长，伤害涨得更快：深层的墙是挨不起，不是磨不动。 */
const STEEP = 15, DEEP = { life: 1.055, damage: 1.1 };
/** 烬渊从这一层起怪敢一起上：同时放远招的从三只放到五只，精英与守关见面就出头一招 */
export const BOLD = 30;
/** 倒下 falls 次还剩几张必给的：每倒一次去掉四分之一，零头算玩家的，倒四次才扣光 */
export const sureLeft = (sure: number, falls: number): number => Math.max(0, sure - Math.floor((sure * falls) / 4));
/** 守渊者给特效卷的几率：起步三成半，越深越高，七成封顶；倒一次少四分之一。连着 RIFT_DRY 局没出，下一局必出，倒几次都算数 */
export const RIFT_DRY = 2;
export const charmOdds = (layer: number, falls = 0): number => Math.min(0.7, 0.35 + (Math.max(1, layer) - 1) * 0.01) * Math.max(0, 1 - falls / 4);
/** 奖励涨在质量，不涨件数：必给的灵卷从一张到四张为止；成色、余烬、经验一层比一层高，没有封顶 */
const prize = (layer: number): Pick<Diff, 'sure' | 'fine'> => { const n = Math.max(0, layer - 1); return { sure: Math.min(4, 1 + Math.floor(layer / 15)), fine: 1 - 1 / (1 + n * 0.02) }; };
export const diffAt = (layer: number): Diff => { const n = Math.max(0, layer - 1), a = Math.min(n, STEEP), b = n - a, rich = (1 + n * 0.07) * 1.04 ** n; return { layer, life: 1.127 ** a * DEEP.life ** b, damage: 1.065 ** a * DEEP.damage ** b, xp: rich, gold: rich, ...prize(layer) }; };

/** 打死大家伙的慢放：k 倍速，持续 t 真实秒 */
export const SLOW = { gold: { k: 0.25, t: 0.3 }, miniboss: { k: 0.2, t: 0.45 } } as const;
/** 主角顿帧额度：一口气最多 cap 帧，每秒回 rate 帧；密集命中也不会连成一片卡顿。 */
export const STOP = { cap: 8, rate: 5 };
/** 能量：绞在绝技图标上，满 max 才放得出。普攻、战技、闪避打中各给多少写在招式的 gain 里（一次出手只算一回），斩小怪 kill、精英 elite（绝技斩的不算），另有识破、碎符、金身反击。
 *  rate/burst 是所有来源合计每秒的上限：不堆聚势时放完绝技至少 12 秒才再满，聚势最多把上限抬到 cap 倍。刚学会绝技送 gift。 */
export const ENERGY = { max: 100, kill: 1.5, elite: 5, rate: 6, burst: 12, cap: 1.3, gift: 50 };
