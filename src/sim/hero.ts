import { newSeals, type SealSave } from './world/seals';
import type { ClassId, ItemInstance, PotionDef, PowerDef, SkillCategory, SkillDef, SlotId, StatId } from '../data/types';
import { SLOT_CATS, SLOTS } from '../data/types';
import { DB, need } from '../data/registry';
import { heroArmor, heroLife, weaponBase, xpNeed, MAX_LEVEL, MOMENTUM } from '../data/curves';
import { ATTRS } from '../data/attrs';
import { temperK } from '../data/loot_tables';
import type { Actor } from './actor';
import type { Sim } from './sim';
import { RECOIL } from './innate';
import type { WorldSave } from './world/world';
import { removePower, removePowers, setPower, skillVer } from './powers';

export interface Loadout { skill: string; rune: string | null }
export type Worn = Partial<Record<SlotId, ItemInstance>>;
/** 一派自有的那份，换下去时收着。没有 slots = 还没上过场，只是替他存了几件装备；got 是存了更强装备的部位 */
export interface Kit { equip: Worn; slots?: (Loadout | null)[]; passives?: (string | null)[]; paragon?: Record<string, number>; codexActive?: (string | null)[]; got?: SlotId[] }
export interface SkillCd { charges: number; t: number; max: number }
/** 五格下标 */
export const SLOT = { primary: 0, core: 1, guard: 2, ultimate: 3, mobility: 4 } as const satisfies Record<SkillCategory, number>;
export const BAG_SIZE = 60;

/** 主角长期状态（进存档）+ 运行时冷却等。 */
export class Hero {
  cls: ClassId = 'sword'; name = '无名'; level = 1; xp = 0; realm = 0;
  /** 0 普攻 1 范围 2 护身 3 绝技 4 身法；没解锁的键为 null */
  slots: (Loadout | null)[] = [null, null, null, null, null];
  /** 势 0–100，满了才能放绝技；换绝技不清零 */
  momentum = 0;
  runes: Record<string, string | null> = {};           // 每技能记住所选符纹
  passives: (string | null)[] = [null, null, null, null];
  equip: Partial<Record<SlotId, ItemInstance>> = {};
  bag: (ItemInstance | null)[] = new Array<ItemInstance | null>(BAG_SIZE).fill(null);
  /** 余烬：唯一材料。 */
  ember = 0;
  /** 部位强化等级：跟部位不跟装备，换装不丢。 */
  temper: Partial<Record<SlotId, number>> = {};
  /** 入包保留的最低品质；更低且不是提升的自动化为余烬。 */
  keep: 'rare' | 'legendary' = 'legendary';
  /** 上次变强之后斩了多少，久旱则定向掉一件。 */
  dry = 0;
  /** 烬渊渊印 */
  seals: SealSave = newSeals();
  killsToPotion = 0;
  /** 万宝录：拆解仙器录下的能力与启用的 3 个 */
  codex: Record<string, number> = {}; codexActive: (string | null)[] = [null, null, null];
  paragon: Record<string, number> = {}; paragonLevel = 0; paragonXp = 0;
  quests: Record<string, { step: number; progress: number; done: boolean }> = {}; seen: Record<string, boolean> = {};
  world: WorldSave | null = null; area = ''; pity = 0; playTime = 0;
  /** 累计统计：kill:<id> 等键随用随加。 */
  stats: Record<string, number> & { damage: number; maxHit: number; kills: number; deaths: number } = { damage: 0, maxHit: 0, kills: 0, deaths: 0 };
  /** 护身自动施放：挨打时自己张开。旧存档没有这一项，按开启算 */
  guardAuto = true;
  /** 换下去的另两派各自的一份，见 switch.ts */
  kits: Partial<Record<ClassId, Kit>> = {};
  /** 本派自己的、眼下被折算件顶下来的 */
  shelf: Worn = {};
  /** 归另两派、还没来得及比的掉落 */
  mail: { cls: ClassId; it: ItemInstance }[] = [];
  // 运行时
  /** 每次重算递增，供装备评估缓存。 */
  gearVer = 0;
  cds = new Map<string, SkillCd>(); potions = 4; potionCd = 0; streak = 0; streakT = 0; bestStreak = 0;
}
export const HERO_SAVE_KEYS = ['cls', 'name', 'level', 'xp', 'realm', 'slots', 'momentum', 'runes', 'passives', 'equip', 'bag', 'ember', 'temper', 'keep', 'dry', 'seals', 'killsToPotion', 'codex', 'codexActive', 'paragon', 'paragonLevel', 'paragonXp', 'quests', 'seen', 'world', 'area', 'pity', 'playTime', 'stats', 'guardAuto', 'kits', 'shelf', 'mail'] as const;

const RESOURCE: Record<ClassId, { name: string; max: number; regen: number; start: number; color: number }> = {
  sword: { name: '剑意', max: 100, regen: 0, start: 40, color: 0x6fb4ff }, talisman: { name: '灵力', max: 200, regen: 17, start: 200, color: 0x5fb8a0 }, monk: { name: '血怒', max: 100, regen: -2.5, start: 0, color: 0xc8321e },
};
/** 三派身板：气血、护甲、兵刃伤害各乘几成；mob 是小怪打上来要疼几倍（十级前按比例过渡），三派都不加罚 */
export const BODY: Record<ClassId, { life: number; armor: number; damage: number; mob: number }> = { sword: { life: 0.88, armor: 0.85, damage: 1.12, mob: 1 }, talisman: { life: 0.92, armor: 0.9, damage: 0.88, mob: 1 }, monk: { life: 1.15, armor: 1.25, damage: 0.9, mob: 1 } };
/** 体修的反震力：近战打他的人受到的反伤，跟着等级长（每十级一档，档间按比例过渡） */
const THORNS = [4, 15, 46, 117, 290, 745, 1900];
export const thornsAt = (lv: number): number => { const k = Math.min(6, Math.max(0, lv / 10)), i = Math.min(5, Math.floor(k)); return THORNS[i]! * (THORNS[i + 1]! / THORNS[i]!) ** (k - i); };
export const resourceInfo = (c: ClassId) => RESOURCE[c];

/** 丹药随境界自动换成当前最好的一种。 */
export const potionOf = (h: Hero): PotionDef => [...DB.potions.values()].filter((p) => p.unlockRealm <= h.realm).reduce((a, b) => (b.unlockRealm > a.unlockRealm ? b : a));
/** 由等级/装备/被动/境界重算主角全部能力。换装、升级、换技能后调用。 */
export function refreshHero(sim: Sim): void {
  const h = sim.hero, a = sim.player, s = a.stats, B = BODY[h.cls]; h.gearVer++; const ratio = a.life / Math.max(1, a.maxLife); a.level = h.level;
  s.setBase('maxLife', heroLife(h.level) * B.life); s.setBase('critChance', 0.06); s.setBase('critDamage', 0.5); s.setBase('attackSpeed', 1); s.setBase('moveSpeed', 6.3); s.setBase('lifeRegen', 1 + h.level * 0.5);
  s.setBase('resourceOnKill', h.cls === 'sword' ? 10 : 0); s.setBase('dodgeCharges', 2); s.setBase('dodgeRecharge', 4.5); const pot = potionOf(h); s.setBase('potionCharges', pot.charges); s.setBase('blockAmount', heroLife(h.level) * 0.12); s.setBase('armor', heroArmor(h.level) * B.armor); const R = RESOURCE[h.cls]; s.setBase('maxResource', R.max); s.setBase('resourceRegen', R.regen);
  removePowers(a, 'gear:'); removePowers(a, 'passive:'); removePowers(a, 'set:'); removePowers(a, 'codex:'); removePowers(a, 'realm:'); removePowers(a, 'rune:'); removePower(a, 'paragon'); removePower(a, 'potion'); if (pot.power) setPower(a, 'potion', pot.power);
  let wd = weaponBase(1) * 0.8, aps = 1.3; const sets = new Map<string, number>();
  for (const slot of SLOTS) {
    const it = h.equip[slot]; if (!it) continue; const K = temperK(h.temper[slot] ?? 0), mods: NonNullable<PowerDef['mods']> = [];
    if (it.damage) { wd = ((it.damage[0] + it.damage[1]) / 2) * K.main; aps = need(DB.itemBases, it.base).aps ?? 1.3; }
    if (it.main) mods.push(...ATTRS[it.main.id].mods(it.main.value * K.main, h.cls)); for (const x of it.affixes) mods.push(...ATTRS[x.id].mods(x.value * K.sub, h.cls));
    setPower(a, 'gear:' + slot, { mods }); if (it.legendary) { const L = DB.legendaries.get(it.legendary); if (L) setPower(a, 'gear:L:' + it.legendary, L.power(it.roll ?? 0)); } if (it.set) sets.set(it.set, (sets.get(it.set) ?? 0) + 1);
  }
  s.setBase('mastery', 0); s.setBase('weaponDamage', wd * B.damage); s.setBase('attackSpeed', aps / 1.3);
  for (const id of h.codexActive) { const L = id ? DB.legendaries.get(id) : undefined; if (L && id && !a.powers.has('gear:L:' + id)) setPower(a, 'codex:' + id, L.power(h.codex[id] ?? L.roll?.min ?? 0)); }
  for (const [id, n] of sets) for (const b of DB.sets.get(id)?.bonuses ?? []) if ((n >= 2 ? n + (a.flags.setMinus ?? 0) : n) >= b.count) setPower(a, `set:${id}:${b.count}`, b.power);
  const inn = DB.passives.get(h.cls + '_innate'); if (inn) setPower(a, 'passive:innate', inn.power);
  for (const id of h.passives) { const p = id ? DB.passives.get(id) : undefined; if (p) setPower(a, 'passive:' + p.id, p.power); }
  for (const r of DB.realms.values()) if (r.id <= h.realm) setPower(a, 'realm:' + r.id, r.power);
  if (h.paragonLevel) setPower(a, 'paragon', { mods: [...DB.paragon.values()].filter((p) => h.paragon[p.id]).map((p) => ({ stat: p.stat, value: p.per * h.paragon[p.id]!, ...(p.kind ? { kind: p.kind } : {}) })) });
  for (const l of h.slots) if (l?.rune) { const r = DB.skills.get(l.skill)?.runes.find((x) => x.id === l.rune); if (r?.power) setPower(a, 'rune:' + r.id, r.power); }
  s.setBase('thorns', h.cls === 'monk' ? thornsAt(h.level) * (1 + RECOIL.mast * s.get('mastery')) : 0);
  a.life = Math.max(1, ratio * a.maxLife);
  defs.delete(h); for (const l of h.slots) if (l) cdOf(sim, l.skill);
}

// ───── 技能定义缓存：基础 → 符纹 → 能力修改 ─────
const defs = new WeakMap<Hero, Map<string, SkillDef>>(), defVer = new WeakMap<Hero, number>();
/** 深拷贝纯数据，函数按引用保留。 */
export function cloneDef<T>(v: T): T { if (Array.isArray(v)) return v.map((x) => cloneDef(x as unknown)) as T; if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v)) o[k] = cloneDef(x); return o as T; } return v; }
/** 主角当前实际生效的技能定义（含符纹与仙器修改）。UI 描述也用它。 */
export function skillDef(sim: Sim, id: string): SkillDef {
  const ver = skillVer.get(sim.player) ?? 0; if (defVer.get(sim.hero) !== ver) { defVer.set(sim.hero, ver); defs.delete(sim.hero); }
  let m = defs.get(sim.hero); if (!m) defs.set(sim.hero, (m = new Map())); let d = m.get(id); if (d) return d;
  const base = need(DB.skills, id); d = cloneDef(base); const rune = sim.hero.runes[id]; if (rune) base.runes.find((r) => r.id === rune)?.apply(d);
  for (const { power } of sim.player.powers.values()) power.skills?.forEach((k) => { if (k.skill === id || k.skill === '*') k.apply(d!); }); m.set(id, d); return d;
}
/** 开关护身自动施放。按住护身键、右键点技能格都走这里。 */
export function setGuardAuto(sim: Sim, on: boolean): void { if (sim.hero.guardAuto === on) return; sim.hero.guardAuto = on; sim.bus.emit('guard:auto', { on }); }
export function cdOf(sim: Sim, id: string): SkillCd { const d = skillDef(sim, id), max = d.category === 'mobility' ? Math.max(1, Math.round(sim.player.stats.get('dodgeCharges'))) : d.charges ?? 1; let c = sim.hero.cds.get(id); if (!c) sim.hero.cds.set(id, (c = { charges: max, t: 0, max })); c.max = max; if (c.charges > max) c.charges = max; return c; }
export function cooldownOf(sim: Sim, id: string): number { const d = skillDef(sim, id), s = sim.player.stats; if (d.category === 'ultimate') return 0; if (d.category === 'mobility') return Math.max(1, s.get('dodgeRecharge') * (1 - Math.min(0.6, s.get('cooldown')))); return (d.cooldown ?? 0) * Math.max(0.25, (1 - Math.min(0.6, s.get('cooldown'))) * (1 - s.get(`cd:${id}` as StatId))); }
export function costOf(sim: Sim, id: string): number { const d = skillDef(sim, id), s = sim.player.stats; return (d.cost ?? 0) * Math.max(0.2, 1 - s.get('resourceCost') - s.get(`cost:${id}` as StatId)); }
export function isUnlocked(sim: Sim, id: string): boolean { const d = DB.skills.get(id); return !!d && d.cls === sim.hero.cls && sim.hero.level >= d.unlock; }

/** 同一个键上的几招，按解锁先后（含未解锁的）。 */
export const variantsOf = (sim: Sim, slot: number): SkillDef[] => [...DB.skills.values()].filter((d) => d.cls === sim.hero.cls && SLOT[d.category] === slot).sort((x, y) => x.unlock - y.unlock);
/** 换用同键的另一招；它自会落到该在的键上。 */
export function setVariant(sim: Sim, skill: string): void { if (!isUnlocked(sim, skill)) return; const h = sim.hero, i = SLOT[need(DB.skills, skill).category], was = h.slots[i]?.skill; if (was) h.seen['use:' + was] = true; h.seen['use:' + skill] = true; h.slots[i] = { skill, rune: h.runes[skill] ?? null }; refreshHero(sim); sim.bus.emit('player:loadout', { reason: 'skill' }); }
/** 读档后对齐五键：旧档六格随意摆放，每键留玩家装着的那招（多于一招取靠前的），没装则给最早学会的。 */
export function fitSlots(h: Hero): void {
  const old = (h.slots as (Loadout | null)[]).filter((l): l is Loadout => !!l && DB.skills.has(l.skill));
  h.slots = SLOT_CATS.map((c) => { const open = [...DB.skills.values()].filter((d) => d.cls === h.cls && d.category === c && d.unlock <= h.level).sort((x, y) => x.unlock - y.unlock), id = old.find((l) => open.some((d) => d.id === l.skill))?.skill ?? open[0]?.id; return id ? { skill: id, rune: h.runes[id] ?? null } : null; }); if (!Number.isFinite(h.momentum)) h.momentum = 0;
}
export function setRune(sim: Sim, skill: string, rune: string | null): void { const h = sim.hero; const r = DB.skills.get(skill)?.runes.find((x) => x.id === rune); if (rune && (!r || h.level < r.unlock)) return; h.runes[skill] = rune; const s = h.slots.find((x) => x?.skill === skill); if (s) s.rune = rune; refreshHero(sim); sim.bus.emit('player:loadout', { reason: 'rune' }); }
/** 心法槽数：炼气 1 格，此后每境 1 格，至多 4 格。 */
const passiveSlots = (realm: number): number => Math.min(4, 1 + realm);
export function setPassive(sim: Sim, slot: number, id: string | null): void { const h = sim.hero; if (slot < 0 || slot >= passiveSlots(h.realm)) return; if (id) { const p = DB.passives.get(id); if (!p || h.level < p.unlock) return; const o = h.passives.indexOf(id); if (o >= 0) h.passives[o] = null; } h.passives[slot] = id; refreshHero(sim); sim.bus.emit('player:loadout', { reason: 'passive' }); }
/** 新解锁的招：所属的键还空着就装上；已有招在用则不替换，由玩家自己切换。 */
export function autoSlot(sim: Sim, ids: string[]): void { const h = sim.hero; for (const d of ids.map((id) => need(DB.skills, id)).sort((x, y) => x.unlock - y.unlock)) h.slots[SLOT[d.category]] ??= { skill: d.id, rune: h.runes[d.id] ?? null }; }

// ───── 道行 ─────
/** 升到下一重道行所需经验。 */
export const paragonNeed = (n: number): number => 40000 * Math.pow(1.03, n);

/** 每招的第一枚符纹到级即自动附上；玩家亲手动过的（含卸下）不再干涉。返回新附上的符纹。 */
export function autoRune(sim: Sim): string[] {
  const h = sim.hero, out: string[] = []; for (const d of DB.skills.values()) { if (d.cls !== h.cls || d.unlock > h.level || h.runes[d.id] !== undefined || !d.runes.length) continue; const r = d.runes.reduce((a, b) => (b.unlock < a.unlock ? b : a)); if (r.unlock > h.level) continue; h.runes[d.id] = r.id; const s = h.slots.find((x) => x?.skill === d.id); if (s) s.rune = r.id; out.push(r.id); } return out;
}

export function grantXp(sim: Sim, amount: number): void {
  const h = sim.hero; amount = Math.round(amount); if (h.level >= MAX_LEVEL) { h.paragonXp += amount; let need2 = paragonNeed(h.paragonLevel); while (h.paragonXp >= need2) { h.paragonXp -= need2; h.paragonLevel++; need2 = paragonNeed(h.paragonLevel); sim.bus.emit('player:level', { level: MAX_LEVEL + h.paragonLevel, unlockedSkills: [], unlockedRunes: [] }); } sim.bus.emit('player:xp', { amount, total: h.paragonXp, need: need2 }); return; }
  h.xp += amount; let up = false;
  while (h.level < MAX_LEVEL && h.xp >= xpNeed(h.level)) {
    h.xp -= xpNeed(h.level); h.level++; up = true; const sk = [...DB.skills.values()].filter((s) => s.cls === h.cls); const ns = sk.filter((s) => s.unlock === h.level).map((s) => s.id), nr = sk.flatMap((s) => s.runes).filter((r) => r.unlock === h.level).map((r) => r.id);
    const had = !!h.slots[SLOT.ultimate]; autoSlot(sim, ns); if (!had && h.slots[SLOT.ultimate]) h.momentum = MOMENTUM.gift; const ar = autoRune(sim); refreshHero(sim); if (ar.length) sim.bus.emit('player:loadout', { reason: 'rune' }); sim.bus.emit('player:level', { level: h.level, unlockedSkills: ns, unlockedRunes: nr, autoRunes: ar });
  }
  if (up) { const a: Actor = sim.player; a.life = a.maxLife; h.potions = Math.round(a.stats.get('potionCharges')); }
  sim.bus.emit('player:xp', { amount, total: h.xp, need: xpNeed(h.level) });
}
