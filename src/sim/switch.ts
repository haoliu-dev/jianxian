/**
 * 随时换人：同一份进度，换成同等级的另一派。
 * 三派各有自己的一身装备、招式符纹、心法、道行分配与万宝录选用；其余共用。换过去时逐个部位比：那派自己的，还是把别派那身折成那派的，取更强的。
 * 折算件（ItemInstance.lent）只穿不拿：不进行囊、不能拆、不再往下折。最终穿什么只由三派各自真有的东西决定，来回换多少次都一样。
 * UI 用：sim.switchBar(cls) 为 null 才能换，否则是可直接显示的缘由；switchView(sim) 给三派各一行；sim.switchClass(cls) 真换。
 */
import { CLASS_IDS, SLOTS, type ClassId, type ItemInstance, type ItemSlot, type SlotId } from '../data/types';
import { DB, need } from '../data/registry';
import { LEG_KIN, SET_KIN } from '../data/kin';
import { clamp } from '../core/math';
import { Actor } from './actor';
import { endSalvage, type Result } from './crafting';
import { autoRune, cdOf, cooldownOf, fitSlots, Hero, refreshHero, resourceInfo, SLOT, type Worn } from './hero';
import { compareItem, evaluate, fitsClass, withEquip } from './itemeval';
import { weaponScale } from './itemgen';
import { dissolve, stow } from './loot';
import { bestCodex, bestPassive, spreadParagon } from './nudge';
import type { Sim } from './sim';
import { carryStatus } from './statuses';
import { applySeals } from './world/seals';

export const CLASS_ZH: Record<ClassId, string> = { sword: '剑修', talisman: '符修', monk: '体修' };
/** 开没开换人。眼下新开局就开着；等剧情里补上点破「三世身」那段，再改由剧情来立这面旗 */
export const OPEN = 'flag:three_lives';
export const switchOpen = (h: Hero): boolean => !!h.seen[OPEN];

// ───── 折算 ─────
const count = (o: object): number => Object.keys(o).length;
/** 那派真有的一身，不算折算来的 */
export const ownOf = (h: Hero, c: ClassId): Worn => (c === h.cls ? { ...(Object.fromEntries(Object.entries(h.equip).filter(([, it]) => !it.lent)) as Worn), ...h.shelf } : h.kits[c]?.equip ?? {});
/** 兵刃法宝换成那派的底材：同一档样子里挑物等、快慢最接近的 */
function baseFor(id: string, to: ClassId): string {
  const b = need(DB.itemBases, id); if (!b.cls || b.cls === to) return id; const gap = (x: typeof b): number => Math.abs(x.minLevel - b.minLevel) + Math.abs((x.damageMult ?? 1) - (b.damageMult ?? 1)) * 20 + (x.look === b.look ? 0 : 100);
  return [...DB.itemBases.values()].filter((x) => x.slot === b.slot && x.cls === to).reduce((m, x) => (gap(x) < gap(m) ? x : m)).id;
}
const wearable = (id: string, to: ClassId): boolean => { const L = need(DB.legendaries, id); return (!L.cls || L.cls === to) && !L.notFor?.includes(to); };
/** 仙器 id 换到 to 派的候选，先后有序 */
export function legKin(id: string, to: ClassId): string[] {
  const L = need(DB.legendaries, id); if (wearable(id, to)) return [id]; const row = LEG_KIN[need(DB.itemBases, L.base).slot as ItemSlot], i = L.cls ? row[L.cls].indexOf(id) : 0, l = row[to], k = Math.min(Math.max(0, i), l.length - 1); return [l[k]!, ...l.filter((_, j) => j !== k)];
}
/** 一件折成 to 派的样子：品质、物等、数值照搬。used 是这一身已经有的仙器能力，slots 是那派眼下装的招，用不上的能力往后排。 */
export function convertItem(it: ItemInstance, from: ClassId, h: Pick<Hero, 'cls' | 'slots' | 'seen'>, used: Set<string>): ItemInstance {
  const to = h.cls, o: ItemInstance = { ...it, affixes: it.affixes, uid: -(it.uid * 3 + 1 + CLASS_IDS.indexOf(to)), lent: { from, name: it.name } }; delete o.locked; delete o.isNew; const was = need(DB.itemBases, it.base);
  if (it.legendary && DB.legendaries.has(it.legendary)) {
    const A = need(DB.legendaries, it.legendary), rank = (id: string): number => { const L = need(DB.legendaries, id); return (used.has(id) ? 8 : 0) + (L.needs && !h.slots.some((s) => s?.skill === L.needs) ? 4 : 0) + ((L.minLevel ?? 0) > it.ilvl ? 2 : 0) + (h.seen['leg:' + id] ? 0 : 1); }, l = legKin(it.legendary, to), id = l.reduce((m, x) => (rank(x) < rank(m) ? x : m)), B = need(DB.legendaries, id);
    if (id !== it.legendary) { o.legendary = id; o.base = B.base; o.name = B.name; delete o.roll; if (B.roll) { const { min, max, step = 0.01 } = B.roll, r = A.roll, q = r && r.max > r.min ? clamp(((it.roll ?? r.min) - r.min) / (r.max - r.min), 0, 1) : 0.5; o.roll = clamp(Math.round(Math.round((min + (max - min) * q) / step) * step * 1e4) / 1e4, min, max); } } used.add(id);
  } else if (it.set) { const id = SET_KIN.find((r) => r[from] === it.set)?.[to], p = id && DB.sets.get(id)?.pieces.find((x) => need(DB.itemBases, x.base).slot === was.slot); if (p) { o.set = id; o.setPiece = p.id; o.base = p.base; o.name = p.name; } else { delete o.set; delete o.setPiece; } }
  else { o.base = baseFor(it.base, to); o.name = it.name.replace(was.name, need(DB.itemBases, o.base).name); }
  if (it.damage) o.damage = weaponScale(it.damage, was, need(DB.itemBases, o.base)); return o;
}
function convertAll(worn: Worn, from: ClassId, h: Hero): Worn {
  const used = new Set(Object.values(worn).flatMap((it) => (it.legendary && DB.legendaries.has(it.legendary) && wearable(it.legendary, h.cls) ? [it.legendary] : []))), out: Worn = {};
  for (const s of SLOTS) { const it = worn[s]; if (!it) continue; if (it.legendary && used.has(it.legendary)) used.delete(it.legendary); out[s] = convertItem(it, from, h, used); } return out;
}

// ───── 替身：坐到那派之后会是什么样 ─────
/** 自己的东西差这么一点也优先穿自己的 */
const OWN = 0.004;
/** 三派真有的东西里，逐部位挑出这派最强的一身 */
function dress(v: Sim): void {
  const h = v.hero, own = ownOf(h, h.cls), pools = [own, ...CLASS_IDS.filter((c) => c !== h.cls).map((c) => convertAll(ownOf(h, c), c, h))].filter(count), fill = (e: Worn): Worn => Object.assign({}, ...[...pools].reverse(), e) as Worn; let best = own;
  if (pools.length === 1) best = pools[0]!; else if (pools.length) {
    const t = withEquip(v, {}), worth = (e: Worn): number => { t.hero.equip = e; refreshHero(t); const p = evaluate(t); return (Math.log(p.damage) * 1.2 + Math.log(p.toughness)) / 2.2 - OWN * Object.values(e).filter((x) => x.lent).length; }; let top = -1e9;
    for (const e of pools.map(fill)) { const w = worth(e); if (w > top) { top = w; best = e; } }
    for (let n = 0, moved = true; moved && n < 2; n++) { moved = false; for (const s of SLOTS) for (const p of pools) { const x = p[s]; if (!x || x === best[s]) continue; const e = { ...best, [s]: x }, w = worth(e); if (w > top + 1e-9) { top = w; best = e; moved = true; } } }
  }
  h.equip = { ...best }; h.shelf = {}; for (const s of SLOTS) if (own[s] && own[s] !== best[s]) h.shelf[s] = own[s]; refreshHero(v);
}
/** 身上的套装认哪一招，就把那招装上：头一回坐过来，套装不能哑着 */
function suitSkills(v: Sim): boolean {
  const h = v.hero; let done = false; for (const S of DB.sets.values()) { const n = Object.values(h.equip).filter((x) => x.set === S.id).length; for (const b of S.bonuses) { if (n < b.count || !b.needs || h.slots.some((l) => l && b.needs!.includes(l.skill))) continue; const d = b.needs.map((id) => DB.skills.get(id)).filter((x) => x && x.unlock <= h.level).sort((x, y) => x!.unlock - y!.unlock)[0]; if (d) { h.slots[SLOT[d.category]] = { skill: d.id, rune: h.runes[d.id] ?? null }; done = true; } } } return done;
}
/** 在替身上坐到 to 派。原主一概不动。 */
function seat(sim: Sim, to: ClassId): Sim {
  const o = sim.hero, h = Object.assign(new Hero(), o) as Hero; h.cds = new Map(); h.runes = { ...o.runes }; h.kits = { ...o.kits, [o.cls]: { equip: ownOf(o, o.cls), slots: o.slots, passives: o.passives, paragon: o.paragon, codexActive: o.codexActive } };
  const k = h.kits[to] ?? { equip: {} }, fresh = !k.slots; delete h.kits[to]; h.cls = to; h.equip = k.equip; h.shelf = {}; h.slots = k.slots?.map((l) => l && { ...l }) ?? [null, null, null, null, null]; h.passives = [...(k.passives ?? [null, null, null, null])]; h.paragon = { ...k.paragon }; h.codexActive = [...(k.codexActive ?? [null, null, null])];
  const v = Object.create(sim) as Sim, a = new Actor(-1, 'player', to, null, '', true); v.hero = h; v.player = a; fitSlots(h); autoRune(v); /* 自己分过的道行不替他动 */ if (fresh) spreadParagon(v); dress(v);
  if (fresh) { if (suitSkills(v)) dress(v); for (let p = bestPassive(v); p; p = bestPassive(v)) { h.passives[p.slot] = p.id; refreshHero(v); } for (let c = bestCodex(v); c; c = bestCodex(v)) { h.codexActive[c.slot] = c.id; refreshHero(v); } }
  a.life = a.maxLife; return v;
}
const stands = new WeakMap<Hero, { ver: number; of: Map<ClassId, Sim> }>();
/** 换过去之后的样子（替身）。身上、行囊外的东西没变就不重算。 */
export function stand(sim: Sim, to: ClassId): Sim { const h = sim.hero; if (to === h.cls) return sim; let b = stands.get(h); if (!b || b.ver !== h.gearVer) stands.set(h, (b = { ver: h.gearVer, of: new Map() })); let v = b.of.get(to); if (!v) b.of.set(to, (v = seat(sim, to))); return v; }

// ───── 换人 ─────
/** 现在不能换的缘由；能换为 null。 */
export function switchBar(sim: Sim, to?: ClassId): string | null {
  const P = sim.player, r = sim.world.rf.run; if (!switchOpen(sim.hero)) return '还没到能换人的时候'; if (to === sim.hero.cls) return '正是此人';
  if (P.dead) return '先站起来再说'; if (sim.trial) return '渡劫途中换不得人'; if (sim.cine || sim.world.quiet) return '这会儿换不得人';
  if (sim.map.def.kind === 'rift' && r?.phase === 'guard' && sim.byId.get(r.guardian)?.dead === false) return '守关战里换不得人'; if (sim.actors.some((a) => a.boss?.started && !a.dead && !a.good)) return '头目当前，换不得人';
  if (sim.combatT > 0) return '还在交手，脱身三秒后再换'; return P.dash || P.y > 0.05 || P.stunned ? '站稳了再换' : null;
}
export interface SwitchRow { cls: ClassId; name: string; on: boolean; bar: string | null; /** 离开这段时间替他存下几件更强的 */ better: number }
export const switchView = (sim: Sim): SwitchRow[] => CLASS_IDS.map((cls) => ({ cls, name: CLASS_ZH[cls], on: cls === sim.hero.cls, bar: switchBar(sim, cls), better: sim.hero.kits[cls]?.got?.length ?? 0 }));

/** 换下时各派资源还剩多少，离场期间照常回复或消退 */
const purses = new WeakMap<Hero, Partial<Record<ClassId, { v: number; at: number }>>>();
/** 跟着人走的状态：祭坛、渊印之类写在世界里的；门派自己的一律收掉 */
const WORLD = new Set(['landing_ward', 'lamp_fire', 'cloud_step', 'lotus_step', 'toad_slime', 'wine_courage', 'wx_brand', 'life_seal']);
/** 旧门派留在场上的一切：出到一半的招、随从、场、投射物、预警 */
function sweep(sim: Sim, old: Actor): void {
  sim.cancelAction(old, true); old.action = null; old.dash = null; const his = (a: Actor): boolean => a === old || a.owner === old.id;
  for (const z of sim.zones) if (his(z.ctx.src)) sim.bus.emit('zone:end', { id: z.id, visual: z.def.visual, x: z.x, z: z.z }); sim.zones = sim.zones.filter((z) => !his(z.ctx.src)); sim.projectiles = sim.projectiles.filter((p) => !his(p.ctx.src)); sim.telegraphs = sim.telegraphs.filter((g) => !his(g.src));
  for (const m of sim.minionsOf(old)) { m.onExpire = null; sim.bus.emit('fx', { id: 'summon_end', x: m.x, z: m.z, y: 0, dir: 0, scale: m.scale, actor: m.id }); sim.despawn(m); }
}
export function switchClass(sim: Sim, to: ClassId): Result<{ better: number }> {
  const bar = switchBar(sim, to); if (bar) return { ok: false, reason: bar }; const h = sim.hero, old = sim.player, from = h.cls, v = stand(sim, to).hero, got = h.kits[to]?.got ?? [], ratio = old.life / old.maxLife; endSalvage(sim);
  /* 冷却按键位带过去：换人刷不出一个现成的护身或身法 */ const busy = h.slots.map((l) => { if (!l) return null; const c = cdOf(sim, l.skill); return { miss: c.max - c.charges, t: c.t }; });
  let bag = purses.get(h); if (!bag) purses.set(h, (bag = {})); bag[from] = { v: old.resource, at: sim.time }; sweep(sim, old);
  for (const k of ['cls', 'kits', 'shelf', 'equip', 'slots', 'passives', 'paragon', 'codexActive', 'runes'] as const) (h as unknown as Record<string, unknown>)[k] = v[k];
  const p = new Actor(old.id, 'player', to, null, h.name, true); p.surface = old.surface; p.mass = old.mass; p.radius = old.radius; p.x = old.x; p.z = old.z; p.px = old.px; p.pz = old.pz; p.facing = old.facing; p.pfacing = old.pfacing; p.hurtT = old.hurtT; old.dead = true; sim.player = p; sim.actors[sim.actors.indexOf(old)] = p; sim.byId.set(p.id, p);
  refreshHero(sim); applySeals(sim); for (const s of old.statuses) if (!s.good || WORLD.has(s.def.id) || [...DB.shrines.values()].some((x) => x.status === s.def.id)) carryStatus(p, s); p.life = Math.max(1, Math.min(p.maxLife, ratio * p.maxLife));
  const R = resourceInfo(to), b = bag[to]; p.resource = clamp(b ? b.v + R.regen * (sim.time - b.at) : R.start, 0, p.stats.get('maxResource'));
  h.slots.forEach((l, i) => { const o = busy[i]; if (!l || !o?.miss || i === SLOT.ultimate) return; const c = cdOf(sim, l.skill), n = Math.min(c.max, o.miss); if (c.max - c.charges < n) c.charges = c.max - n; c.t = Math.max(c.t, Math.min(o.t, cooldownOf(sim, l.skill)), 0.001); });
  sim.control.reset(); sim.ward.reset(); sim.innate.reset(); sim.refreshLists(); sim.addResource(p, 0); const better = got.filter((s) => h.equip[s] && !h.equip[s]!.lent).length;
  sim.bus.emit('player:class', { from, to, better, x: p.x, z: p.z }); if (better) sim.bus.emit('notice', { text: `${CLASS_ZH[to]}多了 ${better} 件更强的`, tone: 'good' }); return { ok: true, better };
}

// ───── 替另外两派收着的掉落 ─────
/** 随机掉落里有几成归另两派 */
export const AWAY = 0.1;
/** 归谁：另两派里随机一个，掷装备时当他是主角 */
export function awayClass(sim: Sim): { cls: ClassId; as: Sim } { const cls = sim.rng.pick(CLASS_IDS.filter((c) => c !== sim.hero.cls)), as = Object.create(sim) as Sim; as.hero = Object.assign(Object.create(sim.hero) as Hero, { cls }); return { cls, as }; }
/** 比那派换上来时会穿的那身强就替他收着，否则化成余烬。要推演一整身，打斗里先攒着，闲下来再看。 */
function settle(sim: Sim, cls: ClassId, it: ItemInstance): void {
  const h = sim.hero; if (cls === h.cls) { if (!stow(sim, it)) dissolve(sim, it); return; } const c = compareItem(stand(sim, cls), it); if (c?.verdict !== 'better') { dissolve(sim, it); return; }
  const k = h.kits[cls] ?? { equip: {} }, old = k.equip[c.slot]; it.isNew = false; h.kits[cls] = { ...k, equip: { ...k.equip, [c.slot]: it }, got: [...new Set([...(k.got ?? []), c.slot])] }; h.gearVer++; if (old && old.uid > 0 && !(old.locked && stow(sim, old))) dissolve(sim, old);
}
export function settleMail(sim: Sim, n: number): void { const m = sim.hero.mail; while (m.length && n-- > 0) { const { cls, it } = m.shift()!; settle(sim, cls, it); } }
/** 行囊里别派的东西，由那派自己来比 */
export const judgeOf = (sim: Sim, it: ItemInstance): Sim => (switchOpen(sim.hero) && !fitsClass(it, sim.hero.cls) ? stand(sim, CLASS_IDS.find((c) => fitsClass(it, c)) ?? sim.hero.cls) : sim);
