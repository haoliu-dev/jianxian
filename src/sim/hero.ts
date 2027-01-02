import type { ClassId, PassiveDef, PotionDef, PowerDef, SkillCategory, SkillDef, SlotId, StatId } from '../data/types';
import { SLOT_CATS, SLOTS } from '../data/types';
import { DB, need } from '../data/registry';
import { heroArmor, heroLife, weaponBase, xpNeed, MAX_LEVEL, ENERGY } from '../data/curves';
import { ATTRS } from '../data/attrs';
import { attrsOf, CAP, capOf, GEAR, honed, ROLL } from '../data/gear';
import { baseKeyed, CHARM, rankK, type Keyed } from '../data/charms';
import type { Actor } from './actor';
import type { Sim } from './sim';
import { THORN } from './innate';
import { FORM } from './might';
import type { WorldSave } from './world/world';
import { removePower, removePowers, setPower, skillVer } from './powers';

export interface Loadout { skill: string }
/** 一件装备：强化几级，三条属性各多少（小数，次序见 gear.ts） */
export interface Gear { temper: number; attrs: number[] }
export type Gears = Record<SlotId, Gear>;
/** 新开局的一身：每格七成 */
export const freshGear = (lv = 1): Gears => Object.fromEntries(SLOTS.map((s) => [s, { temper: 0, attrs: attrsOf(s).map((a) => Math.round(capOf(s, a, lv) * ROLL.lo * 1000) / 1000) }])) as Gears;
export interface SkillCd { charges: number; t: number; max: number }
/** 四键下标 */
export const SLOT = { primary: 0, core: 1, ultimate: 2, mobility: 3 } as const satisfies Record<SkillCategory, number>;

/** 主角长期状态（进存档）+ 运行时冷却等。 */
export class Hero {
  cls: ClassId = 'sword'; name = '无名'; level = 1; xp = 0; realm = 0;
  /** 0 普攻 1 战技 2 绝技 3 闪避；没解锁的键为 null。每派每键只有一招，读档时重排 */
  slots: (Loadout | null)[] = [null, null, null, null];
  /** 能量 0–100，满了才能放绝技 */
  momentum = 0;
  /** 六件穿定的装备：三派共用 */
  gear: Gears = freshGear();
  /** 余烬：唯一材料，只用来强化。 */
  ember = 0;
  /** 得过的特效与品级；白送的基础款不在里面时算一品 */
  charms: Record<string, number> = {};
  /** 三派各键戴着哪一张，没写的是基础款 */
  worn: Partial<Record<ClassId, Partial<Keyed>>> = {};
  /** 新得的、还没看过的特效，先后有序 */
  fresh: string[] = [];
  /** 上次变强之后斩了多少，久旱则掉一张一定更高的灵卷。 */
  dry = 0;
  /** 离上一张特效卷打了几秒、打到几秒该掉 */
  charmT = 0; charmAt = 0;
  killsToPotion = 0;
  paragonLevel = 0; paragonXp = 0;
  quests: Record<string, { step: number; progress: number; done: boolean }> = {}; seen: Record<string, boolean> = {};
  world: WorldSave | null = null; area = ''; playTime = 0;
  /** 累计统计：kill:<id> 等键随用随加。 */
  stats: Record<string, number> & { damage: number; maxHit: number; kills: number; deaths: number } = { damage: 0, maxHit: 0, kills: 0, deaths: 0 };
  // 运行时
  /** 每次重算递增，供装备评估缓存。 */
  gearVer = 0;
  cds = new Map<string, SkillCd>(); potions = 4; potionCd = 0; streak = 0; streakT = 0; bestStreak = 0;
}
export const HERO_SAVE_KEYS = ['cls', 'name', 'level', 'xp', 'realm', 'slots', 'momentum', 'gear', 'ember', 'charms', 'worn', 'fresh', 'dry', 'charmT', 'charmAt', 'killsToPotion', 'paragonLevel', 'paragonXp', 'quests', 'seen', 'world', 'area', 'playTime', 'stats'] as const;
/** 某派四键上戴着的特效 */
export const wornOf = (h: Hero, cls: ClassId = h.cls): Keyed => ({ ...baseKeyed(cls), ...h.worn[cls] });
/** 第几品；没得过是 0 */
export const rankOf = (h: Hero, id: string): number => h.charms[id] ?? (CHARM.get(id)?.base ? 1 : 0);

/** 三派身板：气血、护甲、兵刃伤害各乘几成 */
export const BODY: Record<ClassId, { life: number; armor: number; damage: number }> = { sword: { life: 0.88, armor: 0.85, damage: 1.12 }, talisman: { life: 1.02, armor: 1, damage: 0.88 }, monk: { life: 1.15, armor: 1.25, damage: 0.9 } };
/** 体修的反震力：近战打他的人受到的反伤，跟着等级长（每十级一档，档间按比例过渡） */
const THORNS = [4, 15, 46, 117, 290, 745, 1900];
export const thornsAt = (lv: number): number => { const k = Math.min(6, Math.max(0, lv / 10)), i = Math.min(5, Math.floor(k)); return THORNS[i]! * (THORNS[i + 1]! / THORNS[i]!) ** (k - i); };

/** 丹药随境界自动换成当前最好的一种。 */
export const potionOf = (h: Hero): PotionDef => [...DB.potions.values()].filter((p) => p.unlockRealm <= h.realm).reduce((a, b) => (b.unlockRealm > a.unlockRealm ? b : a));
/** 由等级、装备、境界重算主角全部能力。升级、换特效、强化后调用。 */
export function refreshHero(sim: Sim): void {
  const h = sim.hero, a = sim.player, s = a.stats, B = BODY[h.cls]; h.gearVer++; const ratio = a.life / Math.max(1, a.maxLife); a.level = h.level;
  s.setBase('maxLife', heroLife(h.level) * B.life); s.setBase('critChance', 0.06); s.setBase('critDamage', 0.5); s.setBase('attackSpeed', 1); s.setBase('moveSpeed', 6.3); s.setBase('lifeRegen', 1 + h.level * 0.5);
  s.setBase('dodgeCharges', 2); s.setBase('dodgeRecharge', 4.5); const pot = potionOf(h); s.setBase('potionCharges', pot.charges); s.setBase('blockAmount', heroLife(h.level) * 0.12); s.setBase('armor', heroArmor(h.level) * B.armor);
  for (const k of ['gear:', 'passive:', 'realm:', 'charm:']) removePowers(a, k); removePower(a, 'paragon'); removePower(a, 'potion'); if (pot.power) setPower(a, 'potion', pot.power);
  const T = (slot: SlotId): number => h.gear[slot].temper * GEAR[slot].temper, BASE: Record<Exclude<SlotId, 'weapon'>, NonNullable<PowerDef['mods']>[number]> = { offhand: { stat: 'tag:core', value: T('offhand') }, head: { stat: 'tag:ultimate', value: T('head') }, boots: { stat: 'armor', kind: 'inc', value: T('boots') }, chest: { stat: 'maxLife', kind: 'inc', value: T('chest') }, amulet: { stat: 'critDamage', value: T('amulet') } };
  for (const slot of SLOTS) setPower(a, 'gear:' + slot, { mods: [...(slot === 'weapon' ? [] : [BASE[slot]]), ...attrsOf(slot).flatMap((id, i) => ATTRS[id].mods(h.gear[slot].attrs[i]!, h.cls))] });
  s.setBase('mastery', 0); s.setBase('weaponDamage', weaponBase(h.level) * honed(h.stats.rift_best ?? 0) * (1 + T('weapon')) * B.damage);
  const inn = DB.passives.get(h.cls + '_innate'); if (inn) setPower(a, 'passive:innate', inn.power);
  for (const p of sixOf(h.cls)) if (p.unlock <= h.level) setPower(a, 'passive:' + p.id, p.power);
  for (const r of DB.realms.values()) if (r.id <= h.realm) setPower(a, 'realm:' + r.id, r.power);
  // 全身合计封顶：只数长期的（装备、境界），战斗里临时的加成不算
  const over: NonNullable<PowerDef['mods']> = []; for (const [stat, max] of Object.entries(CAP) as [keyof typeof CAP, number][]) { let n = stat === 'critChance' ? 0.06 : 0, kind: 'inc' | undefined; for (const [k, { power }] of a.powers) if (k.startsWith('gear:') || k.startsWith('realm:')) for (const m of power.mods ?? []) if (m.stat === stat) { n += m.value; if (m.kind === 'inc') kind = 'inc'; } if (n > max) over.push({ stat, value: max - n, ...(kind ? { kind } : {}) }); } if (over.length) setPower(a, 'gear:cap', { mods: over });
  if (h.paragonLevel) setPower(a, 'paragon', { mods: [{ stat: 'damage', value: DAO.damage * h.paragonLevel }, { stat: 'maxLife', kind: 'inc', value: DAO.life * h.paragonLevel }] });
  s.setBase('thorns', h.cls === 'monk' ? thornsAt(h.level) * (1 + THORN.mast * s.get('mastery')) : 0);
  for (const [key, id] of Object.entries(wornOf(h))) { const c = CHARM.get(id); if (c) setPower(a, 'charm:' + key, c.power(rankK(rankOf(h, id)))); }
  a.life = Math.max(1, ratio * a.maxLife);
  defs.delete(h); for (const l of h.slots) if (l) cdOf(sim, l.skill);
}

// ───── 技能定义缓存：基础 → 能力修改（本命、化境、附魔） ─────
const defs = new WeakMap<Hero, Map<string, SkillDef>>(), defVer = new WeakMap<Hero, number>();
/** 深拷贝纯数据，函数按引用保留。 */
export function cloneDef<T>(v: T): T { if (Array.isArray(v)) return v.map((x) => cloneDef(x as unknown)) as T; if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v)) o[k] = cloneDef(x); return o as T; } return v; }
/** 主角当前实际生效的技能定义。UI 描述也用它。bare 为真时不算附魔：估强弱时附魔另按份额折 */
export function skillDef(sim: Sim, id: string, bare = false): SkillDef {
  const ver = skillVer.get(sim.player) ?? 0; if (defVer.get(sim.hero) !== ver) { defVer.set(sim.hero, ver); defs.delete(sim.hero); }
  let m = defs.get(sim.hero); if (!m) defs.set(sim.hero, (m = new Map())); const memo = bare ? '-' + id : id; let d = m.get(memo); if (d) return d;
  const base = need(DB.skills, id); d = cloneDef(base);
  /* 附魔的特效最后改：化境里已经换了样的招，照样吃得到 */ const late = (k: string): boolean => k.startsWith('charm:');
  for (const last of [false, true]) for (const [key, { power }] of sim.player.powers) if (late(key) === last && !(bare && last)) power.skills?.forEach((k) => { if (k.skill === id || k.skill === '*') k.apply(d!); }); m.set(memo, d); return d;
}
export function cdOf(sim: Sim, id: string): SkillCd { const d = skillDef(sim, id), max = d.category === 'mobility' ? Math.max(1, Math.round(sim.player.stats.get('dodgeCharges'))) : d.charges ?? 1; let c = sim.hero.cds.get(id); if (!c) sim.hero.cds.set(id, (c = { charges: max, t: 0, max })); c.max = max; if (c.charges > max) c.charges = max; return c; }
export function cooldownOf(sim: Sim, id: string): number { const d = skillDef(sim, id), s = sim.player.stats; if (d.category === 'ultimate') return 0; if (d.category === 'mobility') return Math.max(1, s.get('dodgeRecharge') * (1 - Math.min(0.6, s.get('cooldown')))); return (d.cooldown ?? 0) * Math.max(0.25, (1 - Math.min(0.6, s.get('cooldown'))) * (1 - s.get(`cd:${id}` as StatId))); }
export function isUnlocked(sim: Sim, id: string): boolean { const d = DB.skills.get(id); return !!d && d.cls === sim.hero.cls && sim.hero.level >= d.unlock; }

/** 某派四个键上的招，按键位排（含未解锁的）。 */
export const skillsOf = (cls: ClassId): SkillDef[] => SLOT_CATS.map((c) => [...DB.skills.values()].find((d) => d.cls === cls && d.category === c)!);
/** 本命六重：到级自动点亮，不用选。 */
export const sixOf = (cls: ClassId): PassiveDef[] => [...DB.passives.values()].filter((p) => p.cls === cls && /_six\d$/.test(p.id)).sort((a, b) => a.unlock - b.unlock);
/** 四键对齐：每派每键一招，到级就有。读档、升级、换人都走这里。 */
export function fitSlots(h: Hero): void { h.slots = skillsOf(h.cls).map((d) => (d && d.unlock <= h.level ? { skill: d.id } : null)); if (!Number.isFinite(h.momentum)) h.momentum = 0; }

// ───── 道行 ─────
/** 每涨一级道行，伤害与气血自动各涨这么多 */
export const DAO = { damage: 0.005, life: 0.004 };
/** 升到下一重道行所需经验。 */
export const paragonNeed = (n: number): number => 40000 * Math.pow(1.03, n);

export function grantXp(sim: Sim, amount: number): void {
  const h = sim.hero; amount = Math.round(amount); if (h.level >= MAX_LEVEL) { h.paragonXp += amount; let need2 = paragonNeed(h.paragonLevel); while (h.paragonXp >= need2) { h.paragonXp -= need2; h.paragonLevel++; need2 = paragonNeed(h.paragonLevel); sim.bus.emit('player:level', { level: MAX_LEVEL + h.paragonLevel, unlockedSkills: [], unlockedSix: [] }); } sim.bus.emit('player:xp', { amount, total: h.paragonXp, need: need2 }); return; }
  h.xp += amount; let up = false;
  while (h.level < MAX_LEVEL && h.xp >= xpNeed(h.level)) {
    h.xp -= xpNeed(h.level); h.level++; up = true; const had = !!h.slots[SLOT.ultimate], ns = skillsOf(h.cls).filter((d) => d.unlock === h.level).map((d) => d.id), six = sixOf(h.cls).filter((p) => p.unlock === h.level).map((p) => p.id);
    fitSlots(h); if (!had && h.slots[SLOT.ultimate]) h.momentum = ENERGY.gift; refreshHero(sim); sim.bus.emit('player:level', { level: h.level, unlockedSkills: ns, unlockedSix: six }); if (h.level === FORM.lv) sim.might.unlock();
  }
  if (up) { const a: Actor = sim.player; a.life = a.maxLife; h.potions = Math.round(a.stats.get('potionCharges')); }
  sim.bus.emit('player:xp', { amount, total: h.xp, need: xpNeed(h.level) });
}
