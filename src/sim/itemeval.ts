import type { ClassId, DamageSpec, Effect, ItemInstance, RolledAffix, SetDef, SkillDef, SlotId } from '../data/types';
import { DB, need } from '../data/registry';
import { armorDR } from '../data/curves';
import { attrName, type AttrId } from '../data/attrs';
import { temperK } from '../data/loot_tables';
import { Actor } from './actor';
import { offense } from './combat';
import { Hero, SLOT, cooldownOf, refreshHero, skillDef } from './hero';
import { ANCIENT } from './itemgen';
import { GOLD } from './innate';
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
/** 金身还回去的那一下不在招式数据里，按挨掉一成气血估 */
const tank = (): number => GOLD.base + GOLD.per * 0.1; // 互相引用，不能在加载时就读
/** 专精每 1.0 折算成多少伤害与坚韧：本命机制进不了面板，按实战测得的份额给；三派每 0.1 都约值 2–3%。 */
const MASTERY = { sword: { damage: 0.2, toughness: 0.05 }, talisman: { damage: 0.23, toughness: 0.06 }, monk: { damage: 0.12, toughness: 0.17 } } as const;
/** 这一档认的招装着没有 */
const usable = (sim: Sim, b: SetDef['bonuses'][number]): boolean => !b.needs || sim.hero.slots.some((s) => s && b.needs!.includes(s.skill));
/** 生效的套装档里面板算不到的那部分。认的那一招没装上就不算。 */
function setWorth(sim: Sim): Power { const w = { damage: 1, toughness: 1 }; for (const S of DB.sets.values()) for (const b of S.bonuses) if (sim.player.powers.has(`set:${S.id}:${b.count}`) && usable(sim, b)) { w.damage *= 1 + b.worth[0] * Object.entries(b.fit ?? {}).reduce((k, [id, x]) => (sim.hero.slots.some((l) => l?.skill === id) ? k * x : k), 1); w.toughness *= 1 + b.worth[1]; } return w; }
/** 一种用得上的仙器能力，面板算不到的那部分平均值多少伤害：十件杂牌仙器六种配招实打，每件 3.4%–4.8%（builds motley）。 */
const LEG = 0.045;
const awake = (sim: Sim): number => { let n = 0; for (const k of sim.player.powers.keys()) { const id = k.startsWith('gear:L:') ? k.slice(7) : k.startsWith('codex:') ? k.slice(6) : ''; if (id && !dormantId(sim, id)) n++; } return n; };
/** 角色强度：伤害 = 主攻持续输出 + 其余技能按冷却/资源折算；坚韧 = 有效气血。仙器能力与套装按实打的份额折算。 */
export function bare(sim: Sim): Power {
  const p = sim.player, h = sim.hero, s = p.stats; const crit = Math.min(1, s.get('critChance')); let cond = 1 + crit * s.get('critDamage'); cond *= 1 + s.get('dmgVsElite') * 0.4; cond *= 1 + s.get('dmgVsCC') * 0.35; cond *= 1 + s.get('dmgVsLowLife') * 0.3; cond *= 1 + s.get('dmgVsHealthy') * 0.25; cond *= 1 + (s.get('dmgClose') + s.get('dmgFar')) * 0.5;
  let dps = 0; const one = (d: SkillDef): { v: number; t: number } => { let v = 0, t = 0; for (const g of d.stages) { let c = 0, sp: DamageSpec | null = null; for (const x of g.timeline) { const q = coefOf(x.do); c += q.c; sp ??= q.spec; } if (sp) v += c * offense(p, d.id, d.tags, sp.element); t += (g.cancelAt ?? g.duration) / (g.speed === 'none' ? 1 : Math.max(0.3, s.get('attackSpeed'))); } return { v, t }; };
  h.slots.forEach((l, i) => { if (!l || !DB.skills.has(l.skill)) return; const d = skillDef(sim, l.skill), q = one(d); if (l.skill === 'mo_iron') q.v += tank() * offense(p, d.id, d.tags, 'holy'); const cd = i === SLOT.ultimate ? 15 / (1 + s.get('momentumGain')) : i === SLOT.mobility ? 9 : cooldownOf(sim, l.skill); if (i === 0) dps += q.v / Math.max(0.1, q.t); else dps += q.v / Math.max(cd, q.t, 0.4) * (i === 1 ? 0.8 : 0.6); });
  if (!dps) dps = offense(p, '', [], 'physical') * s.get('attackSpeed') * 2;
  let ehp = p.maxLife / (1 - armorDR(Math.max(0, s.get('armor')), p.level)); ehp /= 1 - Math.min(0.8, s.get('resAll')); ehp /= Math.max(0.1, 1 - s.get('damageReduction')); ehp /= 1 - Math.min(0.6, s.get('dodgeChance')); ehp *= 1 + s.get('blockChance') * 0.3; ehp *= 1 + (s.get('eliteReduction') + s.get('meleeReduction')) * 0.4; ehp += s.get('lifeRegen') * 6 / (1 - armorDR(Math.max(0, s.get('armor')), p.level));
  // 冷却不涨伤害，涨的是护身与身法有多常在手：按一成冷却抵 7% 坚韧估
  const cd = Math.min(0.6, Math.max(0, s.get('cooldown'))); ehp *= 1 + (GUARD * cd) / (1 - cd);
  const M = MASTERY[h.cls], m = s.get('mastery'), W = setWorth(sim); return { damage: dps * cond * (1 + M.damage * m) * W.damage, toughness: ehp * (1 + M.toughness * m) * W.toughness };
}
/** 属性换算之上，每件用得上的仙器能力再加一份：面板、推荐与强化都看这个。 */
export function evaluate(sim: Sim): Power { const p = bare(sim); return { ...p, damage: p.damage * (1 + LEG) ** awake(sim) }; }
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
const WORTH = 0.03;
/** 这件仙器认的招没装上，能力在睡 */
export const dormantId = (sim: Sim, id: string): boolean => { const n = DB.legendaries.get(id)?.needs; return !!n && !sim.hero.slots.some((s) => s?.skill === n); };
/** 仙器认的那一招没装上：说清楚是哪一招。 */
export function dormant(sim: Sim, it: ItemInstance): string | null { return it.legendary && dormantId(sim, it.legendary) ? `你没在用「${need(DB.skills, need(DB.legendaries, it.legendary).needs!).name}」，这个能力发挥不出来` : null; }
type Worn = Partial<Record<SlotId, ItemInstance>>;
/** 身上（含万宝录）用得上的能力与已激活的套装档。 */
function gifts(sim: Sim, equip: Worn): Set<string> {
  const m = new Set<string>(), n = new Map<string, number>(); for (const it of Object.values(equip)) { if (it.legendary && !dormantId(sim, it.legendary)) m.add(it.legendary); if (it.set) n.set(it.set, (n.get(it.set) ?? 0) + 1); } for (const id of sim.hero.codexActive) if (id && !dormantId(sim, id)) m.add(id);
  for (const [id, k] of n) for (const b of DB.sets.get(id)?.bonuses ?? []) if (k >= b.count) m.add(`${id}:${b.count}`); return m;
}
/** 一身换另一身强多少：取对数再加权，来回比是同一个数，不会甲强过乙、乙又强过甲地换个不停。 */
const score = (now: Power, was: Power): number => (Math.log(now.damage / was.damage) * 1.2 + Math.log(now.toughness / was.toughness)) / 2.2;
interface Judge { v: number; c: Compare }
interface Book { ver: number; now: Power; own: Set<string>; memo: Map<string, Judge> }
const books = new WeakMap<Hero, Book>();
function book(sim: Sim): Book { const h = sim.hero; let b = books.get(h); if (!b || b.ver !== h.gearVer) books.set(h, (b = { ver: h.gearVer, now: evaluate(withEquip(sim, {})), own: gifts(sim, h.equip), memo: new Map() })); return b; }
function judge(sim: Sim, it: ItemInstance, to?: SlotId): Judge {
  const b = book(sim), key = it.uid + (it.locked ? 'L' : '') + (to ?? ''), hit = b.memo.get(key); if (hit) return hit; const h = sim.hero, part = need(DB.itemBases, it.base).slot, slots: SlotId[] = to ? [to] : part === 'ring' ? ['ring1', 'ring2'] : [part];
  const [best] = slots.map((slot) => { const e = evaluate(withEquip(sim, { [slot]: it })), damage = e.damage / b.now.damage - 1, toughness = e.toughness / b.now.toughness - 1, next = gifts(sim, { ...h.equip, [slot]: it }); return { slot, damage, toughness, next, v: score(e, b.now) }; }).sort((x, y) => y.v - x.v);
  const { v, slot, damage, toughness, next } = best!, old = h.equip[slot], gain = [...next].some((k) => !b.own.has(k)), loss = [...b.own].filter((k) => !next.has(k));
  // 能力换来换去而总账接近：不硬判强弱，留给玩家自己看
  const verdict: Compare['verdict'] = !old ? 'better' : (gain || loss.length) && Math.abs(v) <= (gain && loss.length ? WORTH * 2 : WORTH) ? 'depends' : v > WORTH || (v > 0 && lifts(it, old)) ? 'better' : v < -WORTH ? 'worse' : 'same';
  const c: Compare = { verdict, slot, damage, toughness, reason: why(verdict, old, damage, toughness, gain, loss), salvageable: !it.locked && (verdict === 'worse' || verdict === 'same') && !wanted(sim, it), perStat: versus(sim, it, slot) }, z = dormant(sim, it); if (z) c.dormant = z; const r = { v, c }; b.memo.set(key, r); return r;
}
/** 能力有得有失：差距超过一成就把代价说出来，不说“接近” */
const FAR = 0.1;
function trade(damage: number, toughness: number, gain: boolean): string {
  const l = ([['伤害', damage], ['坚韧', toughness]] as const).filter(([, v]) => Math.abs(v) > FAR), t = (up: boolean): string => l.filter(([, v]) => v > 0 === up).map(([n, v]) => `${n}${up ? '高' : '低'} ${Math.round(Math.abs(v) * 100)}%`).join('、'), a = t(true), b = t(false);
  return !l.length ? '数值接近，能力不同' : gain ? (b ? `多一份能力，但${a ? a + '、' : ''}${b}` : `${a}，能力不同`) : a ? `${a}，但少一份能力` : b;
}
function why(verdict: Compare['verdict'], old: ItemInstance | undefined, damage: number, toughness: number, gain: boolean, loss: string[]): string {
  if (!old) return '这个部位还空着'; const [set, n] = loss.find((k) => k.includes(':'))?.split(':') ?? []; if (set && verdict !== 'better') return `会拆散「${need(DB.sets, set).name}」的 ${n} 件效果`;
  if (verdict === 'worse') return `身上的「${old.name}」更强`; if (verdict === 'same') return `和身上的「${old.name}」差不多`; if (verdict === 'depends') return trade(damage, toughness, gain); const d = Math.abs(damage) < 0.02 ? 0 : damage, t = Math.abs(toughness) < 0.02 ? 0 : toughness;
  return d > 0 ? (t > 0 ? '伤害、坚韧都更高' : t < 0 ? '伤害更高，坚韧略低' : '伤害更高') : t > 0 ? (d < 0 ? '更耐打，伤害略低' : '更耐打') : gain ? '多一份能力' : '综合更强';
}
/** 是不是身上那件套装部件的上古：任务栏在数它，强一点就换，弱一点也留着。 */
const lifts = (it: ItemInstance, on: ItemInstance): boolean => !!it.ancient && !on.ancient && !!it.setPiece && it.setPiece === on.setPiece;
/** 留着还有用：能力没录过，或是能成套的那件（同一件有几份只留最好的）。 */
function wanted(sim: Sim, it: ItemInstance): boolean {
  const h = sim.hero, worn = Object.values(h.equip).filter((x) => !x.lent); if (it.legendary) return !(it.legendary in h.codex) && !worn.some((x) => x.legendary === it.legendary);
  if (!it.set || worn.some((x) => x.setPiece === it.setPiece && !lifts(it, x))) return false; const l = [...worn, ...h.bag].filter((x): x is ItemInstance => x?.set === it.set);
  return new Set(l.map((x) => x.setPiece)).size >= 2 && !l.some((x) => x !== it && x.setPiece === it.setPiece && finer(x, it));
}
/** 同一件套装部件哪份更好：物等、上古、掷点，再相同看先后。 */
export function finer(a: ItemInstance, b: ItemInstance): boolean { const q = (x: ItemInstance): number => x.ilvl * (x.ancient ? ANCIENT : 1) + [x.main, ...x.affixes].reduce((n, r) => n + (r && r.max > r.min ? (r.value - r.min) / (r.max - r.min) : 0), 0), d = q(a) - q(b); return d ? d > 0 : a.uid < b.uid; }
/** 这件某派穿不穿得：底材、仙器能力、套装都得对 */
export const fitsClass = (it: ItemInstance, c: ClassId): boolean => { const L = it.legendary ? DB.legendaries.get(it.legendary) : undefined; return [need(DB.itemBases, it.base).cls, L?.cls, it.set ? DB.sets.get(it.set)?.cls : undefined].every((x) => !x || x === c) && !L?.notFor?.includes(c); };
const mine = (sim: Sim, it: ItemInstance): boolean => fitsClass(it, sim.hero.cls);
/** 换上这件怎么样；非本门之物为 null。戒指不指定部位时取更合适的一侧。同一身装备只算一次。 */
export const compareItem = (sim: Sim, it: ItemInstance, to?: SlotId): Compare | null => (mine(sim, it) ? judge(sim, it, to).c : null);
/** 换上它的综合提升（0.1 = 强一成）；非本门之物为 -1。 */
export const upgradeScore = (sim: Sim, it: ItemInstance): number => (mine(sim, it) ? judge(sim, it).v : -1);
/** 界面箭头、自动保留、一键换装共用的唯一判据。 */
export const isUpgrade = (sim: Sim, it: ItemInstance): boolean => compareItem(sim, it)?.verdict === 'better';
interface Picks { l: { i: number; slot: SlotId }[]; v: Sim; now: Power; set?: { name: string; count: number } | undefined }
const sizes = (l: Iterable<ItemInstance | null>, id: string): number => new Set([...l].flatMap((x) => (x?.set === id ? [x.setPiece] : []))).size;
/** 从现在这身出发，先穿齐某一套（可不给），再反复取当前提升最大的一件，直到没有更强的。在替身上推演，不动真身。 */
function climb(sim: Sim, set?: string, whole = false): Picks {
  const l: Picks['l'] = [], v = withEquip(sim, {}), h = v.hero, put = (i: number, slot: SlotId): void => { const it = h.bag[i]!; l.push({ i, slot }); /* 折算件换下就没了，原来那件回到手里 */ h.bag[i] = (h.equip[slot]?.lent ? h.shelf[slot] : h.equip[slot]) ?? null; h.equip[slot] = it; }; h.bag = [...sim.hero.bag];
  if (set) { h.bag.forEach((it, i) => { if (it?.set !== set) return; const slot = need(DB.itemBases, it.base).slot as SlotId, on = h.equip[slot]; if (!on || on.setPiece !== it.setPiece || finer(it, on)) put(i, slot); }); refreshHero(v);
    // 高档认的招没装上，多穿的件数白占部位：穿到用得上的那一档为止，换回损失最小的几件
    if (!whole) for (let n = sizes(Object.values(h.equip) as ItemInstance[], set) - need(DB.sets, set).bonuses.reduce((m, b) => (usable(sim, b) ? Math.max(m, b.count) : m), 2); n > 0; n--) { const r = l.filter(({ i, slot }) => h.bag[i] && h.equip[slot]?.set === set && h.bag[i]!.set !== set).map((x) => ({ x, s: score(evaluate(withEquip(v, { [x.slot]: h.bag[x.i]! })), book(sim).now) })).sort((a, b) => b.s - a.s)[0]; if (!r) break; put(r.x.i, r.x.slot); refreshHero(v); } }
  // 一遍全看，从提升最大的往下逐件复核着换；差得远的后面几遍不再看，满包也只要几十毫秒
  let at = h.bag.map((_, i) => i); for (let k = 0; k < 6; k++) { const r = at.flatMap((i) => (h.bag[i] && mine(v, h.bag[i]) ? [{ i, s: upgradeScore(v, h.bag[i]) }] : [])).sort((a, b) => b.s - a.s), n = l.length; at = r.filter((x) => x.s > -0.1).map((x) => x.i); for (const { i } of r) { const it = h.bag[i]!; if (upgradeScore(v, it) <= 0) { if (l.length > n) continue; break; } if (isUpgrade(v, it)) { const slot = judge(v, it).c.slot, on = h.equip[slot]; if (whole && on?.set === set && it.setPiece !== on?.setPiece) continue; put(i, slot); refreshHero(v); } } if (l.length === n) break; }
  return { l, v, now: evaluate(v) };
}
const plans = new WeakMap<Hero, { key: string; p: Picks }>();
/** 一键换装的挑选：逐件比之外，再试每一套「能凑出的全穿上」，整身更强就整套换。 */
function hunt(sim: Sim): Picks {
  const h = sim.hero, from = book(sim).now, worth = (p: Picks): number => score(p.now, from);
  let best = climb(sim), top = worth(best) + WORTH; const worn = Object.values(h.equip); for (const S of DB.sets.values()) { if (S.cls !== h.cls || !h.bag.some((x) => x?.set === S.id) || sizes([...h.bag, ...worn], S.id) < 2) continue; const p = climb(sim, S.id), v = worth(p), count = sizes(Object.values(p.v.hero.equip) as ItemInstance[], S.id); if (v <= top) continue; top = v; best = count > sizes(worn, S.id) ? { ...p, set: { name: S.name, count } } : p; }
  return best;
}
/** 挑到没有更强的为止：按一次就到头，再按不会又换 */
function picks(sim: Sim): Picks {
  const h = sim.hero, key = h.gearVer + ':' + h.bag.map((x) => (x ? x.uid : '')).join(), hit = plans.get(h); if (hit?.key === key) return hit.p;
  let p = hunt(sim); for (let k = 0; k < 3 && p.l.length; k++) { const n = hunt(p.v); if (!n.l.length) break; p = { ...n, l: [...p.l, ...n.l], set: n.set ?? p.set }; }
  if (p.set) { const id = [...DB.sets.values()].find((S) => S.name === p.set!.name)!.id, count = sizes(Object.values(p.v.hero.equip) as ItemInstance[], id); p.set = count > sizes(Object.values(h.equip), id) ? { name: p.set.name, count } : undefined; }
  plans.set(h, { key, p }); return p;
}
/** 刚捡到的这件能不能凑出更强的一套：把手上这套全穿上只估一次，战斗里随捡随算不卡手。 */
export function suitUp(sim: Sim, it: ItemInstance): boolean {
  if (!it.set) return false; const h = sim.hero, on: Worn = {}; for (const x of h.bag) if (x?.set === it.set) { const slot = need(DB.itemBases, x!.base).slot as SlotId, y = on[slot] ?? h.equip[slot]; if (!y || y.setPiece !== x!.setPiece || finer(x!, y)) on[slot] = x!; }
  const equip = { ...h.equip, ...on }, b = book(sim); return sizes(Object.values(equip) as ItemInstance[], it.set) >= 2 && score(evaluate(withEquip(sim, on)), b.now) > WORTH;
}
/** 一键换上会怎样：换几件，伤害坚韧涨多少；靠凑齐一套变强的，说出是哪一套、几件。 */
export function equipBestView(sim: Sim): { count: number; damage: number; toughness: number; set?: { name: string; count: number } } { const { v, now, set } = picks(sim), a = book(sim).now, E = sim.hero.equip; return { count: Object.entries(v.hero.equip).filter(([k, it]) => E[k as SlotId] !== it).length, damage: now.damage / a.damage - 1, toughness: now.toughness / a.toughness - 1, ...(set ? { set } : {}) }; }
/** 一键换装，返回换上的件数。换下的留在行囊里。 */
export function equipBest(sim: Sim): number { const { l } = picks(sim), { count } = equipBestView(sim); for (const { i, slot } of l) sim.equipFromBag(i, slot); return count; }
/** 齐了一整套、还没全穿上：整套穿上，其余部位换成最好的，会怎样。better 为假多半是招式对不上。 */
export interface SuitView { id: string; name: string; of: number; damage: number; toughness: number; better: boolean }
const suitOf = (sim: Sim, id: string): { S: SetDef; all: boolean; worn: boolean } => { const h = sim.hero, S = need(DB.sets, id), E = Object.values(h.equip), n = S.pieces.length; return { S, all: sizes([...h.bag, ...E], id) >= n, worn: sizes(E, id) >= n }; };
const suits = new WeakMap<Hero, { key: string; p: Picks }>();
function suitPlan(sim: Sim, id: string): Picks | null { const { all, worn } = suitOf(sim, id); if (!all || worn) return null; const h = sim.hero, key = id + h.gearVer + ':' + h.bag.map((x) => (x ? x.uid : '')).join(), hit = suits.get(h); if (hit?.key === key) return hit.p; const p = climb(sim, id, true); suits.set(h, { key, p }); return p; }
export function suitView(sim: Sim, id: string): SuitView | null { const p = suitPlan(sim, id); if (!p) return null; const b = book(sim), S = need(DB.sets, id); return { id, name: S.name, of: S.pieces.length, damage: p.now.damage / b.now.damage - 1, toughness: p.now.toughness / b.now.toughness - 1, better: S.bonuses.every((x) => x.count < S.pieces.length || usable(sim, x)) && score(p.now, b.now) > WORTH }; }
/** 整套穿上，返回换了几件。换下的留在行囊。 */
export function wearSuit(sim: Sim, id: string): number { const p = suitPlan(sim, id); if (!p) return 0; const E = sim.hero.equip, n = Object.entries(p.v.hero.equip).filter(([k, it]) => E[k as SlotId] !== it).length; for (const { i, slot } of p.l) sim.equipFromBag(i, slot); return n; }
/** 凑齐了没说过的，说一次；已经全穿在身上的不必说。 */
export function tellSuits(sim: Sim): void { const h = sim.hero; for (const S of DB.sets.values()) { if (S.cls !== h.cls || h.seen['suit:' + S.id]) continue; const { all, worn } = suitOf(sim, S.id); if (!all) continue; h.seen['suit:' + S.id] = true; if (!worn) sim.bus.emit('suit:full', { set: S.id }); } }
