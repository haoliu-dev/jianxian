import type { DamageSpec, Effect, SkillDef, SlotId } from '../data/types';
import { DB, need } from '../data/registry';
import { ELEMENT_NAME, SLOT_NAME } from '../data/types';
import { offense } from '../sim/combat';
import { cooldownOf, costOf, resourceInfo, skillDef } from '../sim/hero';
import { getItem, type ItemRef } from '../sim/crafting';
import { itemCard } from './card';
import type { Sim } from '../sim/sim';
import { AUTO_POWER } from '../sim/autoguard';
import { add, big, cn, esc, pct } from './dom';
import { glyph } from './glyph';
import { tagName } from './statname';
import { rem } from './theme';

export const parseRef = (s: string): ItemRef => { const [a, b] = s.split(':') as [string, string]; return a === 'equip' ? { at: 'equip', slot: b as SlotId } : { at: 'bag', i: Number(b) }; };
export const refStr = (r: ItemRef): string => (r.at === 'equip' ? 'equip:' + r.slot : r.at + ':' + r.i);
const roll = (L: { roll?: { min: number; max: number; pct?: boolean } }, v: number): string => (L.roll && L.roll.min !== L.roll.max ? `<span class="rg">[${L.roll.pct ? pct(L.roll.min) + '–' + pct(L.roll.max) : L.roll.min + '–' + L.roll.max}]${v >= L.roll.max ? '<i class="mx">满</i>' : ''}</span>` : '');

const firstDamage = (l: readonly Effect[]): DamageSpec | null => { for (const e of l) { const d = (e as { damage?: DamageSpec }).damage; if (d) return d; for (const k of ['do', 'onEnd', 'onLand', 'onHit', 'onTick'] as const) { const c = (e as unknown as Record<string, Effect[] | undefined>)[k]; if (Array.isArray(c)) { const r = firstDamage(c); if (r) return r; } } } return null; };
const CAT = { primary: '普攻', core: '范围', guard: '护身', ultimate: '绝技', mobility: '身法' };
/** 技能浮窗：描述从当前最终定义取数，另给出按现有装备算的实际单击伤害。 */
/** 按现有装备算的实际单击伤害 */
export function hitHtml(sim: Sim, id: string): string { const base = need(DB.skills, id), mine = base.cls === sim.hero.cls, s: SkillDef = mine ? skillDef(sim, id) : base; let sp: DamageSpec | null = null; for (const g of s.stages) for (const t of g.timeline) sp ??= firstDamage(t.do); if (!sp || !mine) return ''; const v = offense(sim.player, id, s.tags, sp.element) * sp.coef, c = 1 + sim.player.stats.get('critDamage'); return `<div class="hit"><span>${ELEMENT_NAME[sp.element]}</span>单次命中 <b>${big(v)}</b>　暴击 <b class="cr">${big(v * c)}</b></div>`; }
/** 自动张开时打折的是哪一段：只有护盾与持续时间，用词跟各招正文对得上。%=几成 */
const AUTO_CUT: Record<string, string> = { sw_wheel: '只替你闪开、无敌%时间，不算识破', sw_array: '剑阵只留%时间', ta_doll: '护盾和减伤时间只有%，纸人不减', ta_seal: '减伤时间只有%，伤害和眩晕不减', mo_iron: '护盾量和持续时间只有%', mo_roar: '减伤时间只有%，伤害和眩晕不减' };
const autoCut = (sim: Sim, id: string): string => { const t = AUTO_CUT[id] ?? '护盾和持续时间只有%'; return (id === 'mo_roar' && sim.hero.runes[id] === 'mo_roar_a' ? t.replace('和眩晕', '') : t).replace('%', cn(Math.round(AUTO_POWER * 10)) + '成'); };
/** 护身技能都带的一段：自动施放开着没有、怎么切、差在哪 */
export const guardNote = (sim: Sim, id: string): string => (need(DB.skills, id).category === 'guard' && need(DB.skills, id).cls === sim.hero.cls ? `<div class="gnote"><b>自动施放：${sim.hero.guardAuto ? '开' : '关'}</b>长按 ${glyph('guard')} 切换<p>自动张开时，${autoCut(sim, id)}；${sim.hero.cls === 'sword' ? '要识破、要剑势满，得自己掐准了闪' : '提前手动放是十成，也才顶得住蓄势重招'}。</p></div>` : '');
export function skillHtml(sim: Sim, id: string, o: { rune?: string | null } = {}): string {
  const base = need(DB.skills, id), mine = base.cls === sim.hero.cls, s: SkillDef = mine ? skillDef(sim, id) : base; const cd = mine ? cooldownOf(sim, id) : (s.cooldown ?? 0), co = Math.round(mine ? costOf(sim, id) : (s.cost ?? 0)), R = resourceInfo(s.cls);
  const meta = [co ? `消耗 <b>${co}</b> ${R.name}` : '', s.gain ? `命中得 <b>${s.gain}</b> ${R.name}` : '', cd ? `冷却 <b>${cd.toFixed(1)}</b> 秒` : '', s.category === 'ultimate' ? '势满可放' : '', (s.charges ?? 1) > 1 ? `充能 <b>${s.charges}</b>` : ''].filter(Boolean).join('<i>·</i>'); const hit = hitHtml(sim, id);
  const rn = base.runes.find((r) => r.id === (o.rune === undefined ? sim.hero.runes[id] : o.rune)); return `<div class="tt sk"><div class="hd"><div><h4>${s.name}</h4><div class="sub">${CAT[s.category]}　${s.tags.filter((t) => t !== s.category).map(tagName).join(' ')}</div></div></div>${meta ? `<div class="meta">${meta}</div>` : ''}<p>${s.desc(s)}</p>${guardNote(sim, id)}${hit}${rn && mine ? `<div class="pw rnp"><b>符纹·${rn.name}</b>${rn.desc}</div>` : ''}${s.flavor ? `<div class="lore">${s.flavor}</div>` : ''}${sim.hero.level < s.unlock && mine ? `<div class="req">${s.unlock} 级习得</div>` : ''}</div>`;
}
const simple = (t: string, d: string, x = ''): string => `<div class="tt sk"><h4>${t}</h4><p>${d}</p>${x}</div>`;

/** 全局浮窗：元素写 data-tip="类:参数"，类在 providers 里登记；data-ref 的物品自动带比较。 */
export class Tooltip {
  private box: HTMLElement; private src: HTMLElement | null = null; sim: () => Sim = () => { throw new Error('tooltip 未绑定'); };
  readonly providers: Record<string, (arg: string, e: HTMLElement) => string> = {
    t: (a) => `<div class="tt tx">${esc(a)}</div>`, h: (_, e) => `<div class="tt tx">${e.dataset.html ?? ''}</div>`, skill: (a) => skillHtml(this.sim(), a),
    rune: (a) => { const [s, r] = a.split('/') as [string, string], d = DB.skills.get(s)?.runes.find((x) => x.id === r); return d ? simple(d.name, d.desc, this.sim().hero.level < d.unlock ? `<div class="req">${d.unlock} 级参悟</div>` : '') : ''; },
    passive: (a) => { const d = DB.passives.get(a); return d ? simple(d.name, d.desc, this.sim().hero.level < d.unlock ? `<div class="req">${d.unlock} 级领悟</div>` : '') : ''; },
    status: (a) => { const d = DB.statuses.get(a); return d ? simple(d.name, d.desc) : ''; }, leg: (a) => { const d = DB.legendaries.get(a), r = this.sim().hero.codex[a] ?? d?.roll?.min ?? 0; return d ? `<div class="tt q-legendary"><h4>${d.name}</h4><div class="sub">${DB.itemBases.get(d.base)?.name}</div><div class="pw">${d.desc(r)}${roll(d, r)}</div>${d.lore ? `<div class="lore">${d.lore}</div>` : ''}</div>` : ''; },
    base: (a) => { const d = DB.itemBases.get(a); return d ? simple(d.name, SLOT_NAME[d.slot]) : ''; },
    item: (a) => { const s = this.sim(), r = parseRef(a), it = getItem(s, r); return it ? `<div class="tt it">${itemCard(s, it, { hint: false, ...(r.at === 'equip' ? { worn: r.slot } : {}) })}</div>` : ''; },
  };
  constructor(root: HTMLElement) { this.box = add(root, 'div', 'tooltip'); }
  /** 行囊开着时，物品不弹浮窗，写进右栏。返回 true = 已接手 */ dock: ((ref: string | null) => boolean) | null = null;
  over(e: HTMLElement | null): void { const r = e?.dataset.ref ?? null; if ((r || !e) && this.dock?.(r) && r) { this.src = null; this.refresh(); return; } if (e === this.src) return; this.src = e; this.refresh(); }
  refresh(): void {
    let e = this.src; if (e && !e.isConnected) { const k = e.dataset.tip, r = e.dataset.ref, id = e.dataset.k ?? e.dataset.act; e = k ? (document.querySelector<HTMLElement>(`[data-tip="${CSS.escape(k)}"]${id && e.dataset.act ? `[data-act="${CSS.escape(id)}"]` : ''}`) ?? document.querySelector<HTMLElement>(`[data-tip="${CSS.escape(k)}"]`)) : r ? document.querySelector<HTMLElement>(`[data-ref="${r}"]`) : null; this.src = e; }
    if (!e) { this.box.classList.remove('on'); return; } const t = e.dataset.tip ?? 'item:' + e.dataset.ref, i = t.indexOf(':'), h = this.providers[t.slice(0, i)]?.(t.slice(i + 1), e) ?? ''; if (!h) { this.box.classList.remove('on'); return; } this.box.innerHTML = h; this.place(e);
  }
  private place(e: HTMLElement): void { const b = this.box; b.classList.add('on'); b.style.transform = 'none'; const g = 0.6 * rem(), r = e.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, W = innerWidth, H = innerHeight; let x = r.right + g, y = r.top + r.height / 2 - h * 0.35, left = false; if (x + w > W - 6) { x = r.left - g - w; left = true; } if (x < 6) { x = Math.max(6, Math.min(W - w - 6, r.left + r.width / 2 - w / 2)); y = r.top - g - h; if (y < 6) y = r.bottom + g; } else if (e.closest('.hud') && r.top > H * 0.75) { x = Math.max(6, Math.min(W - w - 6, r.left + r.width / 2 - w / 2)); y = r.top - g - h; left = false; } b.classList.toggle('rev', left); b.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(6, Math.min(H - h - 6, y)))}px)`; }
}
