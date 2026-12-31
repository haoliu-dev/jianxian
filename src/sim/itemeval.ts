import type { DamageSpec, Effect, ItemInstance, RolledAffix, SkillDef, SlotId } from '../data/types';
import { DB, need } from '../data/registry';
import { armorDR } from '../data/curves';
import { attrName, type AttrId } from '../data/attrs';
import { temperK } from '../data/loot_tables';
import { Actor } from './actor';
import { offense } from './combat';
import { Hero, SLOT, cooldownOf, costOf, refreshHero, skillDef } from './hero';
import { updatePowers } from './powers';
import type { Sim } from './sim';

export interface Power { damage: number; toughness: number }
/** 某技能一次施放的伤害系数粗算（单体，延时与区域按跳数计）。 */
function coefOf(l: readonly Effect[]): { c: number; spec: DamageSpec | null } {
  let c = 0, spec: DamageSpec | null = null; const add = (x: { c: number; spec: DamageSpec | null }, k = 1): void => { c += x.c * k; spec ??= x.spec; };
  const seen = new Set<string>(); for (const e of l) {
    if (e.kind === 'strike' && e.share) { if (seen.has(e.share)) continue; seen.add(e.share); }
    const d = (e as { damage?: DamageSpec }).damage; if (d) { spec ??= d; const n = e.kind === 'zone' ? (e.interval > 0 ? e.duration / e.interval : 0) : e.kind === 'projectile' ? 1 + ((e.count ?? 1) - 1) * 0.4 : 1; c += d.coef * n; }
    if (e.kind === 'scatter') add(coefOf(e.do), e.count * 0.35); else if (e.kind === 'repeat') add(coefOf(e.do), e.count); else if (e.kind === 'projectile') add(coefOf(e.onEnd ?? [])); else if (e.kind === 'leap') add(coefOf(e.onLand ?? [])); else if (e.kind === 'dash') add(coefOf(e.onEnd ?? [])); else if (e.kind === 'zone') add(coefOf(e.onEnd ?? [])); else if (e.kind === 'summon') { c += (e.inheritDamage ?? 0) * e.count * 6; }
  } return { c, spec };
}
const GUARD = 0.65;
/** 专精每 1.0 折算成多少伤害与坚韧：本命机制进不了面板，按实战测得的份额给；三派每 0.1 都约值 2–3%。 */
const MASTERY = { sword: { damage: 0.2, toughness: 0.05 }, talisman: { damage: 0.23, toughness: 0.06 }, monk: { damage: 0.12, toughness: 0.17 } } as const;
/** 角色强度：伤害 = 主攻持续输出 + 其余技能按冷却/资源折算；坚韧 = 有效气血。触发类能力不计入。 */
export function evaluate(sim: Sim): Power {
  const p = sim.player, h = sim.hero, s = p.stats; const crit = Math.min(1, s.get('critChance')); let cond = 1 + crit * s.get('critDamage'); cond *= 1 + s.get('dmgVsElite') * 0.4; cond *= 1 + s.get('dmgVsCC') * 0.35; cond *= 1 + s.get('dmgVsLowLife') * 0.3; cond *= 1 + s.get('dmgVsHealthy') * 0.25; cond *= 1 + (s.get('dmgClose') + s.get('dmgFar')) * 0.5;
  let dps = 0; const one = (d: SkillDef): { v: number; t: number } => { let v = 0, t = 0; for (const g of d.stages) { let c = 0, sp: DamageSpec | null = null; for (const x of g.timeline) { const q = coefOf(x.do); c += q.c; sp ??= q.spec; } if (sp) v += c * offense(p, d.id, d.tags, sp.element); t += (g.cancelAt ?? g.duration) / (g.speed === 'none' ? 1 : Math.max(0.3, s.get('attackSpeed'))); } return { v, t }; };
  h.slots.forEach((l, i) => { if (!l || !DB.skills.has(l.skill)) return; const d = skillDef(sim, l.skill), q = one(d); const cd = i === SLOT.ultimate ? 15 / (1 + s.get('momentumGain')) : i === SLOT.mobility ? 9 : cooldownOf(sim, l.skill), cost = costOf(sim, l.skill); if (i === 0) dps += q.v / Math.max(0.1, q.t); else dps += q.v / Math.max(cd, q.t, cost / (18 * (1 + s.get('resourceGain')) + s.get('resourceRegen') + 1), 0.4) * (i === 1 ? 0.8 : 0.6); });
  if (!dps) dps = offense(p, '', [], 'physical') * s.get('attackSpeed') * 2;
  let ehp = p.maxLife / (1 - armorDR(Math.max(0, s.get('armor')), p.level)); ehp /= 1 - Math.min(0.8, s.get('resAll')); ehp /= Math.max(0.1, 1 - s.get('damageReduction')); ehp /= 1 - Math.min(0.6, s.get('dodgeChance')); ehp *= 1 + s.get('blockChance') * 0.3; ehp *= 1 + (s.get('eliteReduction') + s.get('meleeReduction')) * 0.4; ehp += s.get('lifeRegen') * 6 / (1 - armorDR(Math.max(0, s.get('armor')), p.level));
  // 冷却不涨伤害，涨的是护身与身法有多常在手：按一成冷却抵 7% 坚韧估
  const cd = Math.min(0.6, Math.max(0, s.get('cooldown'))); ehp *= 1 + (GUARD * cd) / (1 - cd);
  const M = MASTERY[h.cls], m = s.get('mastery'); return { damage: dps * cond * (1 + M.damage * m), toughness: ehp * (1 + M.toughness * m) };
}
/** 在替身上换装、换强化计算，不触碰真实角色（不重置触发冷却、不发事件）。 */
export function withEquip(sim: Sim, patch: Partial<Record<SlotId, ItemInstance | null>>, temper: Partial<Record<SlotId, number>> = {}): Sim {
  const h = Object.assign(new Hero(), sim.hero) as Hero; h.equip = { ...sim.hero.equip }; h.temper = { ...sim.hero.temper, ...temper }; h.cds = new Map(); for (const [k, v] of Object.entries(patch) as [SlotId, ItemInstance | null][]) { if (v) h.equip[k] = v; else delete h.equip[k]; }
  const a = new Actor(-1, 'player', h.cls, null, '', true); const v = Object.create(sim) as Sim; v.hero = h; v.player = a; refreshHero(v); a.life = a.maxLife; if (sim.map) updatePowers(v, a); return v;
}

// ───── 逐条属性 ─────
export interface StatLine {
  id: AttrId | 'weapon'; label: string; main: boolean;
  /** 已算进该部位强化 */
  value: number; text: string;
  /** 相对身上那件的同名属性；没有比较对象时不给 */
  delta?: number; deltaText?: string;
  /** 接近满值 */
  top: boolean; range: string;
  /** 身上有、换上后没有的那条 */
  gone?: boolean;
}
const num = (v: number): string => Math.round(v).toLocaleString('zh-CN'), pc = (v: number): string => (v * 100).toFixed(1).replace(/\.0$/, '') + '%';
/** 这件的全部属性，主属性在前。给了部位就算上那里的强化。 */
export function statLines(sim: Sim, it: ItemInstance, slot?: SlotId): StatLine[] {
  const K = temperK(slot ? sim.hero.temper[slot] ?? 0 : 0), cls = sim.hero.cls, aps = need(DB.itemBases, it.base).aps ?? 1;
  const one = (a: RolledAffix, main: boolean): StatLine => { const k = main ? K.main : K.sub, v = a.value * k; return { id: a.id, label: attrName(a.id, cls), main, value: v, text: '+' + pc(v), top: a.max > a.min && (a.value - a.min) / (a.max - a.min) >= 0.9, range: `${pc(a.min * k)}–${pc(a.max * k)}` }; };
  const l = it.affixes.map((a) => one(a, false)); if (it.main) l.unshift(one(it.main, true));
  if (it.damage) { const [lo, hi] = it.damage.map((x) => x * K.main) as [number, number], v = ((lo + hi) / 2) * aps; l.unshift({ id: 'weapon', label: '秒伤', main: true, value: v, text: num(v), top: false, range: `单击 ${num(lo)}–${num(hi)}，每秒 ${aps.toFixed(2)} 击` }); } return l;
}
function versus(sim: Sim, it: ItemInstance, slot: SlotId): StatLine[] {
  const old = sim.hero.equip[slot], was = new Map((old && old !== it ? statLines(sim, old, slot) : []).map((l) => [l.id, l])), l = statLines(sim, it, slot);
  const diff = (x: StatLine, d: number): void => { const t = x.id === 'weapon' ? num(Math.abs(d)) : pc(Math.abs(d)); x.delta = d; x.deltaText = t === '0' || t === '0%' ? '' : (d > 0 ? '▲' : '▼') + t; };
  for (const x of l) { diff(x, x.value - (was.get(x.id)?.value ?? 0)); was.delete(x.id); } for (const o of was.values()) { diff(o, -o.value); l.push({ ...o, value: 0, text: '', top: false, gone: true }); } return l;
}

// ───── 换不换：一句结论 ─────
export interface Compare {
  /** 更强 相当 更弱 看打法 */
  verdict: 'better' | 'same' | 'worse' | 'depends'; slot: SlotId;
  /** 换上后伤害、坚韧的相对变化（0.08 = ▲8%），两边都按该部位的强化算 */
  damage: number; toughness: number; reason: string; salvageable: boolean; perStat: StatLine[];
  /** 仙器能力用不上时的整句 */
  dormant?: string;
}
/** 综合强出这么多才算更强，蝇头小利不打扰玩家。 */
const WORTH = 0.05;
/** 触发类能力折算不成面板，按件给固定估值：用得上的仙器能力一种一份，套装每激活一档一份。 */
const LEG = 0.15, TIER = 0.2;
/** 这件仙器认的招没装上，能力在睡 */
export const dormantId = (sim: Sim, id: string): boolean => { const n = DB.legendaries.get(id)?.needs; return !!n && !sim.hero.slots.some((s) => s?.skill === n); };
/** 仙器认的那一招没装上：说清楚是哪一招。 */
export function dormant(sim: Sim, it: ItemInstance): string | null { return it.legendary && dormantId(sim, it.legendary) ? `你没在用「${need(DB.skills, need(DB.legendaries, it.legendary).needs!).name}」，这个能力发挥不出来` : null; }
type Worn = Partial<Record<SlotId, ItemInstance>>;
/** 身上（含万宝录）用得上的能力与已激活的套装档，各值多少。 */
function gifts(sim: Sim, equip: Worn): Map<string, number> {
  const m = new Map<string, number>(), n = new Map<string, number>(); for (const it of Object.values(equip)) { if (it.legendary && !dormantId(sim, it.legendary)) m.set(it.legendary, LEG); if (it.set) n.set(it.set, (n.get(it.set) ?? 0) + 1); } for (const id of sim.hero.codexActive) if (id && !dormantId(sim, id)) m.set(id, LEG);
  for (const [id, k] of n) for (const b of DB.sets.get(id)?.bonuses ?? []) if (k >= b.count) m.set(`${id}:${b.count}`, TIER); return m;
}
const total = (m: Map<string, number>): number => [...m.values()].reduce((a, b) => a + b, 0);
interface Judge { v: number; c: Compare }
interface Book { ver: number; now: Power; own: Map<string, number>; memo: Map<string, Judge> }
const books = new WeakMap<Hero, Book>();
function book(sim: Sim): Book { const h = sim.hero; let b = books.get(h); if (!b || b.ver !== h.gearVer) books.set(h, (b = { ver: h.gearVer, now: evaluate(withEquip(sim, {})), own: gifts(sim, h.equip), memo: new Map() })); return b; }
function judge(sim: Sim, it: ItemInstance, to?: SlotId): Judge {
  const b = book(sim), key = it.uid + (it.locked ? 'L' : '') + (to ?? ''), hit = b.memo.get(key); if (hit) return hit; const h = sim.hero, part = need(DB.itemBases, it.base).slot, slots: SlotId[] = to ? [to] : part === 'ring' ? ['ring1', 'ring2'] : [part];
  const [best] = slots.map((slot) => { const e = evaluate(withEquip(sim, { [slot]: it })), damage = e.damage / b.now.damage - 1, toughness = e.toughness / b.now.toughness - 1, next = gifts(sim, { ...h.equip, [slot]: it }); return { slot, damage, toughness, next, v: (damage * 1.2 + toughness) / 2.2 + total(next) - total(b.own) }; }).sort((x, y) => y.v - x.v);
  const { v, slot, damage, toughness, next } = best!, old = h.equip[slot], gain = [...next.keys()].some((k) => !b.own.has(k)), loss = [...b.own.keys()].filter((k) => !next.has(k));
  // 能力换来换去而总账接近：不硬判强弱，留给玩家自己看
  const verdict: Compare['verdict'] = !old ? 'better' : (gain || loss.length) && Math.abs(v) <= (gain && loss.length ? WORTH * 2 : WORTH) ? 'depends' : v > WORTH ? 'better' : v < -WORTH ? 'worse' : 'same';
  const c: Compare = { verdict, slot, damage, toughness, reason: why(verdict, old, damage, toughness, gain, loss), salvageable: !it.locked && (verdict === 'worse' || verdict === 'same') && !wanted(sim, it), perStat: versus(sim, it, slot) }, z = dormant(sim, it); if (z) c.dormant = z; const r = { v, c }; b.memo.set(key, r); return r;
}
function why(verdict: Compare['verdict'], old: ItemInstance | undefined, damage: number, toughness: number, gain: boolean, loss: string[]): string {
  if (!old) return '这个部位还空着'; const [set, n] = loss.find((k) => k.includes(':'))?.split(':') ?? []; if (set && verdict !== 'better') return `会拆散「${need(DB.sets, set).name}」的 ${n} 件效果`;
  if (verdict === 'worse') return `身上的「${old.name}」更强`; if (verdict === 'same') return `和身上的「${old.name}」差不多`; if (verdict === 'depends') return '数值接近，能力不同'; const d = Math.abs(damage) < 0.02 ? 0 : damage, t = Math.abs(toughness) < 0.02 ? 0 : toughness;
  return d > 0 ? (t > 0 ? '伤害、坚韧都更高' : t < 0 ? '伤害更高，坚韧略低' : '伤害更高') : t > 0 ? (d < 0 ? '更耐打，伤害略低' : '更耐打') : gain ? '多一份能力' : '综合更强';
}
/** 留着还有用：能力没录过，或是正在凑的套装里缺的那件。 */
function wanted(sim: Sim, it: ItemInstance): boolean {
  const h = sim.hero, worn = Object.values(h.equip); if (it.legendary) return !(it.legendary in h.codex) && !worn.some((x) => x.legendary === it.legendary);
  return !!it.set && !worn.some((x) => x.setPiece === it.setPiece) && new Set([...worn, ...h.bag].flatMap((x) => (x?.set === it.set ? [x!.setPiece] : []))).size >= 2;
}
const mine = (sim: Sim, it: ItemInstance): boolean => { const c = need(DB.itemBases, it.base).cls; return !c || c === sim.hero.cls; };
/** 换上这件怎么样；非本门之物为 null。戒指不指定部位时取更合适的一侧。同一身装备只算一次。 */
export const compareItem = (sim: Sim, it: ItemInstance, to?: SlotId): Compare | null => (mine(sim, it) ? judge(sim, it, to).c : null);
/** 换上它的综合提升（0.1 = 强一成）；非本门之物为 -1。 */
export const upgradeScore = (sim: Sim, it: ItemInstance): number => (mine(sim, it) ? judge(sim, it).v : -1);
/** 界面箭头、自动保留、一键换装共用的唯一判据。 */
export const isUpgrade = (sim: Sim, it: ItemInstance): boolean => compareItem(sim, it)?.verdict === 'better';
/** 一键换装的挑选：反复取当前提升最大的一件，直到没有更强的。在替身上推演，不动真身。 */
function picks(sim: Sim): { l: { i: number; slot: SlotId }[]; v: Sim } {
  const l: { i: number; slot: SlotId }[] = [], v = withEquip(sim, {}), h = v.hero; h.bag = [...sim.hero.bag];
  while (l.length < 30) { let i = -1, top = 0; h.bag.forEach((it, j) => { if (!it || !isUpgrade(v, it)) return; const s = Math.max(1e-6, upgradeScore(v, it)); if (s > top) { top = s; i = j; } }); if (i < 0) break; const it = h.bag[i]!, { slot } = judge(v, it).c; l.push({ i, slot }); h.bag[i] = h.equip[slot] ?? null; h.equip[slot] = it; refreshHero(v); } return { l, v };
}
/** 一键换上会怎样：换几件，伤害坚韧涨多少。 */
export function equipBestView(sim: Sim): { count: number; damage: number; toughness: number } { const { l, v } = picks(sim), a = book(sim).now, b = l.length ? evaluate(v) : a; return { count: l.length, damage: b.damage / a.damage - 1, toughness: b.toughness / a.toughness - 1 }; }
/** 一键换装，返回换上的件数。换下的留在行囊里，标着可拆。 */
export function equipBest(sim: Sim): number { const { l } = picks(sim); for (const { i, slot } of l) sim.equipFromBag(i, slot); return l.length; }
