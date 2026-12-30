import type { DamageSpec, Effect, ItemInstance, SkillDef, SlotId } from '../data/types';
import { DB, need } from '../data/registry';
import { ELEMENT_NAME, SLOT_NAME } from '../data/types';
import { SOCKET_CAP } from '../data/loot_tables';
import { offense } from '../sim/combat';
import { compareEquip, isUpgrade, type Compare } from '../sim/itemeval';
import { describeAffix, describeRange, qualityLabel, rollQuality01 } from '../sim/items';
import { cooldownOf, costOf, resourceInfo, skillDef } from '../sim/hero';
import { emberOf } from '../sim/loot';
import { getItem, slotOf, temperText, type Cost, type ItemRef } from '../sim/crafting';
import type { Sim } from '../sim/sim';
import { AUTO_POWER } from '../sim/autoguard';
import { add, big, cn, esc, num, pct } from './dom';
import { glyph } from './glyph';
import { gemIcon, itemIcon, matIcon } from './icons';
import { fmtStat, statInfo, tagName } from './statname';
import { rem } from './theme';

export const parseRef = (s: string): ItemRef => { const [a, b] = s.split(':') as [string, string]; return a === 'equip' ? { at: 'equip', slot: b as SlotId } : { at: 'bag', i: Number(b) }; };
export const refStr = (r: ItemRef): string => (r.at === 'equip' ? 'equip:' + r.slot : r.at + ':' + r.i);
/** 费用：不足的项标红 */
export function costHtml(sim: Sim, c: Cost): string { const h = sim.hero, o: string[] = []; if (c.gold) o.push(`<span class="cost${h.gold < c.gold ? ' lack' : ''}">${matIcon('gold')}${num(c.gold)}</span>`); if (c.ember) o.push(`<span class="cost${h.ember < c.ember ? ' lack' : ''}">${matIcon('ember')}${num(c.ember)}</span>`); return o.join('') || '<span class="cost">无需花费</span>'; }

// ───── 换装比较缓存：真实换装计算较重，按装备组合缓存 ─────
const cmpCache = new Map<string, Compare>(), upCache = new Map<number, boolean>(); let cmpKey = '';
const equipKey = (sim: Sim): string => { const h = sim.hero; let k = h.level + ':' + h.realm + ':'; for (const [s, i] of Object.entries(h.equip)) if (i) k += s + i.uid + (i.reforges ?? 0) + (i.sockets?.map((g) => (g ? g.gem + g.tier : '-')).join('') ?? ''); return k + h.slots.map((s) => (s ? s.skill + s.rune : '-')).join() + h.passives.join() + h.codexActive.join() + Object.values(h.paragon).join() + Object.values(h.temper).join(); };
export const wearable = (sim: Sim, it: ItemInstance): boolean => { const c = need(DB.itemBases, it.base).cls; return !c || c === sim.hero.cls; };
/** 每次开面板前调用一次，装备组合变了就作废缓存 */
export function cmpBegin(sim: Sim): void { const k = equipKey(sim); if (k !== cmpKey) { cmpKey = k; cmpCache.clear(); upCache.clear(); } }
export function compare(sim: Sim, it: ItemInstance, to?: SlotId): Compare | null { if (!wearable(sim, it)) return null; const k = it.uid + (to ?? ''); let c = cmpCache.get(k); if (!c) { c = compareEquip(sim, it, to); cmpCache.set(k, c); } return c; }
/** 是否更强：判定权在 sim（isUpgrade），这里只按当前装备组合缓存 */
export const upCached = (it: ItemInstance): boolean | undefined => upCache.get(it.uid);
export function upgrade(sim: Sim, it: ItemInstance): boolean { let v = upCache.get(it.uid); if (v === undefined) { v = wearable(sim, it) && isUpgrade(sim, it); upCache.set(it.uid, v); } return v; }

function mods(it: ItemInstance): Map<string, number> { const m = new Map<string, number>(); const put = (s: string, k: string | undefined, v: number): void => { const id = s + (k === 'inc' ? '|inc' : ''); m.set(id, (m.get(id) ?? 0) + v); }; if (it.damage) put('weaponDamage', undefined, (it.damage[0] + it.damage[1]) / 2); if (it.armor) put('armor', undefined, it.armor); for (const i of it.implicits ?? []) put(i.stat, i.kind, i.value); for (const a of it.affixes) { const d = DB.affixes.get(a.id); if (d) put(d.stat, d.kind, a.value); } const sl = slotOf(it); for (const g of it.sockets ?? []) if (g) { const e = DB.gems.get(g.gem)?.effects.find((x) => x.slots.includes(sl)); if (e) put(e.stat, e.kind, e.values[g.tier] ?? 0); } return m; }
/** 与已装备物逐项相减 */
export function diffRows(it: ItemInstance, old: ItemInstance | undefined): string { const a = mods(it), b = old ? mods(old) : new Map<string, number>(); const rows: [string, number, string][] = []; for (const k of new Set([...a.keys(), ...b.keys()])) { const d = (a.get(k) ?? 0) - (b.get(k) ?? 0), [s, kind] = k.split('|') as [string, string | undefined]; if (Math.abs(d) < 1e-6) continue; const t = fmtStat(s, Math.abs(d), kind); if (t === '0' || t === '0%') continue; rows.push([statInfo(s, kind)[0], d, t]); } rows.sort((x, y) => Math.sign(y[1]) - Math.sign(x[1])); return rows.map(([n, d, t]) => `<li class="${d > 0 ? 'up' : 'dn'}"><b>${d > 0 ? '+' : '−'}${t}</b>${n}</li>`).join(''); }
const arrow = (v: number): string => { const p = Math.round(v * 1000) / 10; return `<b class="${p > 0.04 ? 'up' : p < -0.04 ? 'dn' : ''}">${p > 0.04 ? '▲ ' + p : p < -0.04 ? '▼ ' + -p : '— 0'}%</b>`; };
export function gemText(gem: string, tier: number, slot: ReturnType<typeof slotOf>): string { const e = DB.gems.get(gem)?.effects.find((x) => x.slots.includes(slot)); return e ? e.text.replace('{v}', e.pct ? pct(e.values[tier] ?? 0) : num(e.values[tier] ?? 0)) : '此处无效'; }
const roll = (L: { roll?: { min: number; max: number; pct?: boolean } }, v: number): string => (L.roll && L.roll.min !== L.roll.max ? `<span class="rg">[${L.roll.pct ? pct(L.roll.min) + '–' + pct(L.roll.max) : L.roll.min + '–' + L.roll.max}]${v >= L.roll.max ? '<i class="mx">满</i>' : ''}</span>` : '');

const s_t = (sim: Sim, x: SlotId): number => sim.hero.temper[x] ?? 0;
/** 物品浮窗。cmp: 与之比较的已装备物；worn: 这件本身穿在身上。 */
export function itemHtml(sim: Sim, it: ItemInstance, o: { cmp?: ItemInstance | undefined; delta?: Compare | null; worn?: boolean; foot?: string; temper?: SlotId } = {}): string {
  const b = need(DB.itemBases, it.base), h = sim.hero; const L = it.legendary ? DB.legendaries.get(it.legendary) : undefined, S = it.set ? DB.sets.get(it.set) : undefined; const no = !!b.cls && b.cls !== h.cls;
  let s = `<div class="tt q-${it.quality}${it.ancient ? ' anc' : ''}${o.worn ? ' worn' : ''}">${o.worn ? '<div class="wtag">已装备</div>' : ''}<div class="hd"><div><h4>${esc(it.name)}</h4><div class="sub">${qualityLabel(it)}　${b.slot === 'weapon' || b.slot === 'offhand' ? b.name + '·' : ''}${SLOT_NAME[b.slot]}</div></div><div class="tic">${itemIcon(it)}</div></div>`;
  if (it.damage) { const aps = b.aps ?? 1, dps = ((it.damage[0] + it.damage[1]) / 2) * aps, od = o.cmp?.damage ? ((o.cmp.damage[0] + o.cmp.damage[1]) / 2) * (need(DB.itemBases, o.cmp.base).aps ?? 1) : 0; s += `<div class="big">${num(dps)}<small>秒伤</small>${od ? `<em class="${dps >= od ? 'up' : 'dn'}">${dps >= od ? '+' : '−'}${num(Math.abs(dps - od))}</em>` : ''}</div><div class="mn">${num(it.damage[0])}–${num(it.damage[1])} 伤害　每秒 ${aps.toFixed(2)} 击</div>`; }
  else if (it.armor) { const d = o.cmp?.armor ? it.armor - o.cmp.armor : 0; s += `<div class="big">${num(it.armor)}<small>护甲</small>${d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${num(Math.abs(d))}</em>` : ''}</div>`; }
  if (o.temper && s_t(sim, o.temper)) s += `<div class="tmp">强化 +${s_t(sim, o.temper)}　${temperText(o.temper, s_t(sim, o.temper))}</div>`;
  if (it.implicits?.length) s += `<ul class="im">${it.implicits.map((i) => `<li>${statInfo(i.stat, i.kind)[0]} +${fmtStat(i.stat, i.value, i.kind)}</li>`).join('')}</ul>`;
  s += `<ul class="af">${it.affixes.map((a) => { const q = rollQuality01(a), r = describeRange(a); return `<li${q >= 0.98 && r ? ' class="top"' : ''}><span>${describeAffix(a)}${a.reforged ? '<i class="rf">洗</i>' : ''}</span>${r ? `<span class="rg">[${r}]<i class="q" style="--q:${q.toFixed(2)}"></i></span>` : ''}</li>`; }).join('')}</ul>`;
  if (L) s += `<div class="pw">${L.desc(it.roll ?? 0)}${roll(L, it.roll ?? 0)}</div>`;
  if (it.sockets?.length) s += `<ul class="sk">${it.sockets.map((g) => (g ? `<li>${gemIcon(g.gem, g.tier)}<span>${gemText(g.gem, g.tier, b.slot)}</span></li>` : '<li class="em"><i></i><span>空孔</span></li>')).join('')}</ul>`;
  if (S) { const own = new Set(Object.values(h.equip).filter((x) => x?.set === S.id).map((x) => x!.setPiece ?? x!.name)), n = own.size, eff = n >= 2 ? n + (sim.player.flags.setMinus ?? 0) : n; s += `<div class="set"><h5>${S.name}<small>${n}/${S.pieces.length}</small></h5><div class="pcs">${S.pieces.map((p) => `<span class="${own.has(p.id) ? 'on' : ''}">${p.name.replace(/^.*·/, '')}</span>`).join('')}</div>${S.bonuses.map((x) => `<p class="${eff >= x.count ? 'on' : ''}"><b>${x.count} 件</b>${x.desc}</p>`).join('')}</div>`; }
  const lore = L?.lore ?? S?.pieces.find((p) => p.id === it.setPiece)?.lore; if (lore) s += `<div class="lore">${lore}</div>`;
  if (o.delta && !o.worn) { const rows = diffRows(it, o.cmp); s += `<div class="dl"><div><span>伤害</span>${arrow(o.delta.damage)}</div><div><span>坚韧</span>${arrow(o.delta.toughness)}</div></div>${rows ? `<ul class="df">${rows}</ul>` : ''}`; }
  const cap = SOCKET_CAP[b.slot] ?? 0; const codex = L ? (L.id in h.codex ? (h.codex[L.id]! >= (it.roll ?? 0) ? '万宝录已收录' : '万宝录可更新') : '可录入万宝录') : ''; 
  s += `<div class="ft"><span>物等 ${it.ilvl}</span>${no ? `<span class="dn">${{ sword: '剑修', talisman: '符修', monk: '体修' }[b.cls!]}专用</span>` : ''}${codex ? `<span class="cx">${codex}</span>` : ''}${it.locked ? '<span class="lk">已锁</span>' : ''}${cap && !it.sockets?.length ? `<span>可开 ${cap} 孔</span>` : ''}<span class="sv">拆得 ${matIcon('ember')}${emberOf(it)}</span></div>${o.foot ?? ''}</div>`;
  return s;
}
const firstDamage = (l: readonly Effect[]): DamageSpec | null => { for (const e of l) { const d = (e as { damage?: DamageSpec }).damage; if (d) return d; for (const k of ['do', 'onEnd', 'onLand', 'onHit', 'onTick'] as const) { const c = (e as unknown as Record<string, Effect[] | undefined>)[k]; if (Array.isArray(c)) { const r = firstDamage(c); if (r) return r; } } } return null; };
const CAT = { primary: '普攻', core: '范围', guard: '护身', ultimate: '绝技', mobility: '身法' };
/** 技能浮窗：描述从当前最终定义取数，另给出按现有装备算的实际单击伤害。 */
/** 按现有装备算的实际单击伤害 */
export function hitHtml(sim: Sim, id: string): string { const base = need(DB.skills, id), mine = base.cls === sim.hero.cls, s: SkillDef = mine ? skillDef(sim, id) : base; let sp: DamageSpec | null = null; for (const g of s.stages) for (const t of g.timeline) sp ??= firstDamage(t.do); if (!sp || !mine) return ''; const v = offense(sim.player, id, s.tags, sp.element) * sp.coef, c = 1 + sim.player.stats.get('critDamage'); return `<div class="hit"><span>${ELEMENT_NAME[sp.element]}</span>单次命中 <b>${big(v)}</b>　暴击 <b class="cr">${big(v * c)}</b></div>`; }
/** 自动张开时打折的是哪一段：只有护盾与持续时间，用词跟各招正文对得上。%=几成 */
const AUTO_CUT: Record<string, string> = { sw_wheel: '剑轮只转%时间', sw_array: '剑阵只留%时间', ta_doll: '护盾和减伤时间只有%，纸人不减', ta_seal: '减伤时间只有%，伤害和眩晕不减', mo_iron: '护盾量和持续时间只有%', mo_roar: '减伤时间只有%，伤害和眩晕不减' };
const autoCut = (sim: Sim, id: string): string => { const t = AUTO_CUT[id] ?? '护盾和持续时间只有%'; return (id === 'mo_roar' && sim.hero.runes[id] === 'mo_roar_a' ? t.replace('和眩晕', '') : t).replace('%', cn(Math.round(AUTO_POWER * 10)) + '成'); };
/** 护身技能都带的一段：自动施放开着没有、怎么切、差在哪 */
export const guardNote = (sim: Sim, id: string): string => (need(DB.skills, id).category === 'guard' && need(DB.skills, id).cls === sim.hero.cls ? `<div class="gnote"><b>自动施放：${sim.hero.guardAuto ? '开' : '关'}</b>长按 ${glyph('guard')} 切换<p>自动张开时，${autoCut(sim, id)}；提前手动放是十成，也才顶得住蓄势重招。</p></div>` : '');
export function skillHtml(sim: Sim, id: string, o: { rune?: string | null } = {}): string {
  const base = need(DB.skills, id), mine = base.cls === sim.hero.cls, s: SkillDef = mine ? skillDef(sim, id) : base; const cd = mine ? cooldownOf(sim, id) : (s.cooldown ?? 0), co = Math.round(mine ? costOf(sim, id) : (s.cost ?? 0)), R = resourceInfo(s.cls);
  const meta = [co ? `消耗 <b>${co}</b> ${R.name}` : '', s.gain ? `命中得 <b>${s.gain}</b> ${R.name}` : '', cd ? `冷却 <b>${cd.toFixed(1)}</b> 秒` : '', s.category === 'ultimate' ? '势满可放' : '', (s.charges ?? 1) > 1 ? `充能 <b>${s.charges}</b>` : ''].filter(Boolean).join('<i>·</i>'); const hit = hitHtml(sim, id);
  const rn = base.runes.find((r) => r.id === (o.rune === undefined ? sim.hero.runes[id] : o.rune)); return `<div class="tt sk"><div class="hd"><div><h4>${s.name}</h4><div class="sub">${CAT[s.category]}　${s.tags.filter((t) => t !== s.category).map(tagName).join(' ')}</div></div></div>${meta ? `<div class="meta">${meta}</div>` : ''}<p>${s.desc(s)}</p>${guardNote(sim, id)}${hit}${rn && mine ? `<div class="pw rnp"><b>符纹·${rn.name}</b>${rn.desc}</div>` : ''}${s.flavor ? `<div class="lore">${s.flavor}</div>` : ''}${sim.hero.level < s.unlock && mine ? `<div class="req">${s.unlock} 级习得</div>` : ''}</div>`;
}
const simple = (t: string, d: string, x = ''): string => `<div class="tt sk"><h4>${t}</h4><p>${d}</p>${x}</div>`;

/** 全局浮窗：元素写 data-tip="类:参数"，类在 providers 里登记；data-ref 的物品自动带比较。 */
export class Tooltip {
  private box: HTMLElement; private src: HTMLElement | null = null; sim: () => Sim = () => { throw new Error('tooltip 未绑定'); }; /** 比较目标：0 自动 1/2 指定戒指位 3 关闭 */ side = 0;
  readonly providers: Record<string, (arg: string, e: HTMLElement) => string> = {
    t: (a) => `<div class="tt tx">${esc(a)}</div>`, h: (_, e) => `<div class="tt tx">${e.dataset.html ?? ''}</div>`, skill: (a) => skillHtml(this.sim(), a),
    rune: (a) => { const [s, r] = a.split('/') as [string, string], d = DB.skills.get(s)?.runes.find((x) => x.id === r); return d ? simple(d.name, d.desc, this.sim().hero.level < d.unlock ? `<div class="req">${d.unlock} 级参悟</div>` : '') : ''; },
    passive: (a) => { const d = DB.passives.get(a); return d ? simple(d.name, d.desc, this.sim().hero.level < d.unlock ? `<div class="req">${d.unlock} 级领悟</div>` : '') : ''; },
    status: (a) => { const d = DB.statuses.get(a); return d ? simple(d.name, d.desc) : ''; }, leg: (a) => { const d = DB.legendaries.get(a), r = this.sim().hero.codex[a] ?? d?.roll?.min ?? 0; return d ? `<div class="tt q-legendary"><h4>${d.name}</h4><div class="sub">${DB.itemBases.get(d.base)?.name}</div><div class="pw">${d.desc(r)}${roll(d, r)}</div>${d.lore ? `<div class="lore">${d.lore}</div>` : ''}</div>` : ''; },
    base: (a) => { const d = DB.itemBases.get(a); return d ? simple(d.name, SLOT_NAME[d.slot]) : ''; }, gem: (a) => { const [g, t] = a.split('/') as [string, string], d = DB.gems.get(g); return d ? `<div class="tt sk"><h4>${d.tiers[Number(t)]}</h4><ul class="im">${d.effects.map((e) => `<li>${e.slots.map((x) => SLOT_NAME[x]).join('/')}：${e.text.replace('{v}', e.pct ? pct(e.values[Number(t)]!) : num(e.values[Number(t)]!))}</li>`).join('')}</ul></div>` : ''; },
    item: (a, e) => this.itemTip(parseRef(a), e.dataset.foot),
  };
  constructor(root: HTMLElement) { this.box = add(root, 'div', 'tooltip'); }
  private itemTip(r: ItemRef, foot?: string): string {
    const s = this.sim(), it = getItem(s, r); if (!it) return r.at === 'equip' ? `<div class="tt tx">${SLOT_NAME[r.slot.startsWith('ring') ? 'ring' : (r.slot as 'weapon')]}　空</div>` : ''; if (r.at === 'equip') return itemHtml(s, it, { worn: true, temper: r.slot }); cmpBegin(s); if (!wearable(s, it) || this.side === 3) return itemHtml(s, it, foot ? { foot } : {});
    const sl = slotOf(it), to: SlotId | undefined = sl === 'ring' ? (this.side === 1 ? 'ring1' : this.side === 2 ? 'ring2' : undefined) : undefined, d = compare(s, it, to), old = d ? s.hero.equip[d.slot] : undefined; return itemHtml(s, it, { cmp: old, delta: d, ...(foot ? { foot } : {}) }) + (old ? itemHtml(s, old, { worn: true, ...(d ? { temper: d.slot } : {}) }) : '');
  }
  over(e: HTMLElement | null): void { if (e === this.src) return; this.src = e; this.refresh(); }
  refresh(): void {
    let e = this.src; if (e && !e.isConnected) { const k = e.dataset.tip, r = e.dataset.ref, id = e.dataset.k ?? e.dataset.act; e = k ? (document.querySelector<HTMLElement>(`[data-tip="${CSS.escape(k)}"]${id && e.dataset.act ? `[data-act="${CSS.escape(id)}"]` : ''}`) ?? document.querySelector<HTMLElement>(`[data-tip="${CSS.escape(k)}"]`)) : r ? document.querySelector<HTMLElement>(`[data-ref="${r}"]`) : null; this.src = e; }
    if (!e) { this.box.classList.remove('on'); return; } const t = e.dataset.tip ?? 'item:' + e.dataset.ref, i = t.indexOf(':'), h = this.providers[t.slice(0, i)]?.(t.slice(i + 1), e) ?? ''; if (!h) { this.box.classList.remove('on'); return; } this.box.innerHTML = h; this.place(e);
  }
  private place(e: HTMLElement): void { const b = this.box; b.classList.add('on'); b.style.transform = 'none'; const g = 0.6 * rem(), r = e.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, W = innerWidth, H = innerHeight; let x = r.right + g, y = r.top + r.height / 2 - h * 0.35, left = false; if (x + w > W - 6) { x = r.left - g - w; left = true; } if (x < 6) { x = Math.max(6, Math.min(W - w - 6, r.left + r.width / 2 - w / 2)); y = r.top - g - h; if (y < 6) y = r.bottom + g; } else if (e.closest('.hud') && r.top > H * 0.75) { x = Math.max(6, Math.min(W - w - 6, r.left + r.width / 2 - w / 2)); y = r.top - g - h; left = false; } b.classList.toggle('rev', left); b.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(6, Math.min(H - h - 6, y)))}px)`; }
}
