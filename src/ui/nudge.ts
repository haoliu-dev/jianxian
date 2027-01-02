import { DB, need } from '../data/registry';
import { SLOT_CATS, type SetDef } from '../data/types';
import { CODEX_SLOTS } from '../sim/crafting';
import { resourceInfo, setVariant } from '../sim/hero';
import { asked, bestCodex, bestPassive, fillCodex, fillPassive, leaning, paragonIdle, spreadParagon, untried } from '../sim/nudge';
import { equipBestView, suitView } from '../sim/itemeval';
import type { Sim } from '../sim/sim';
import { passiveSlots } from '../sim/world_api';
import { add, cls, esc, pulse } from './dom';
import { glyph, type GlyphId } from './glyph';
import { suitName } from './statname';
import { hex, icon, itemIcon, legendaryIcon, passiveIcon, skillIcon } from './icons';

/** 一张提示卡：说一件事，按换装那个键就办成。go 返回下一张（比如“再按换回”），没有就收 */
export interface Tip { id: string; ic: string; color?: string; small: string; title: string; text: string; key: string; time?: number; /** 交战中也亮 */ hot?: boolean; /** 刚学的，插到最前 */ fresh?: boolean; /** 不等喘息，立刻提 */ now?: boolean; /** 换招：一次只提一招，打过一阵才提下一招 */ move?: string; go(): Tip | null | void; /** 还作数吗：面板里已经自己办了就收 */ ok?(): boolean }
const SLOT_KEY: readonly GlyphId[] = ['primary', 'core', 'guard', 'ultimate', 'dodge'];
/** 每键第二招一句话：和头一招差在哪 */
export const BLURB: Record<string, string> = { sw_flying: '飞剑刺远处', sw_rain: '远处落剑雨', sw_array: '脚下布阵，绞住一圈', sw_heaven: '腾空砸下，震飞一片', ta_bolt: '指哪劈哪，不会落空', ta_frost: '冰锥向四周炸开', ta_seal: '大印砸过去，震晕一片', ta_storm: '留一片雷池，电个不停', mo_palm: '掌风打一条直线', mo_sweep: '旋身扫一圈', mo_roar: '一声吼晕身边敌人', mo_avatar: '化金身，八秒伤害大涨' };
const CAT = { primary: '普攻', core: '范围', guard: '护身', ultimate: '绝技', mobility: '身法' } as const;

/** 提过一招后，要再打这么多秒才提下一招；两张不同的卡之间也留一口气 */
const PRACTICE = 60, BREATH = 8;

/** 屏侧一张卡，同一时刻只有一张；比“更强的装备”先说。头目战、说话、开着面板时不冒头，等过去了接着亮 */
export class Nudge {
  readonly el: HTMLElement; private cur: Tip | null = null; private t = 0; private age = 0; private q: Tip[] = []; private snooze = new Set<string>(); private dirty = 1.5; private entry = true; private shown = false; private drill = 0; private rest = 0; private known = -1; private wait = 0; private suitDue = true; private ready: string[] = [];
  constructor(root: HTMLElement, private sim: () => Sim, private hud: { snd(id: 'equip' | 'stamp' | 'confirm'): void; say(t: string): void; /** 一键换齐身上最好的 */ don(): void; /** 整套穿上 */ suit(id: string): void; /** 涨多少才值得提 */ min(): number }) { this.el = add(root, 'div', 'better nudge'); }
  get on(): boolean { return this.shown; }
  /** 刚进一个区：该提的重新提一遍 */
  enter(): void { this.clear(); this.suitDue = true; this.entry = true; this.dirty = 1.5; if (this.sim().map?.def.kind === 'town') this.snooze.clear(); }
  /** 有东西变了：稍后重新看一眼 */
  touch(): void { this.dirty = Math.max(this.dirty, 0.8); }
  /** 刚得一件套装，或行囊动过：看看是不是凑得成更强的一套 */
  gear(): void { this.suitDue = true; this.touch(); }
  /** 身上加行囊刚好凑齐一套：等能说话时头一个说 */
  full(set: string): void { if (!this.ready.includes(set)) this.ready.push(set); this.gear(); }
  /** 这套值不值得单独提：凑齐了总要说；没齐就看涨得够不够。已经放过去的，回镇前不再催 */
  fits(b: ReturnType<typeof equipBestView>): { S: SetDef; id: string; full: boolean } | null { const S = b.set && [...DB.sets.values()].find((x) => x.name === b.set!.name); if (!b.set || !S) return null; const id = `suit:${S.id}:${b.set.count}`, full = b.set.count >= S.pieces.length; return this.snooze.has(id) || (!full && b.damage + 0.6 * b.toughness < this.hud.min()) ? null : { S, id, full }; }
  private suit(): void {
    this.suitDue = false; const s = this.sim(), h = s.hero, bag = h.bag.filter((x) => !!x?.set); if (!bag.length) return; let v: ReturnType<typeof suitView> = null; for (const id of [...this.ready]) { const x = suitView(s, id); if (x?.better) { if (!v || x.damage > v.damage) v = x; } else { this.ready.splice(this.ready.indexOf(id), 1); if (x) this.hud.say(`「${x.name}」一套凑齐了，招式还对不上`); } }
    const e = v ? null : equipBestView(s), b = v ? { damage: v.damage, toughness: v.toughness, set: { name: v.name, count: v.of } } : e!, k = v ? { S: need(DB.sets, v.id), id: `suit:${v.id}:${v.of}`, full: true } : this.fits(e!); if (!b.set || !k) return; const { S, id, full } = k, it = bag.find((x) => x!.set === S.id)!, n = b.set.count, own = (l: Iterable<{ set?: string; setPiece?: string } | null | undefined>): number => new Set([...l].filter((x) => x?.set === S.id).map((x) => x!.setPiece)).size;
    const pc = (x: number, k: string): string => (Math.abs(x) < 0.005 ? '' : `<em class="${x > 0 ? 'up' : 'dn'}">${k} ${x > 0 ? '+' : '−'}${Math.abs(Math.round(x * 100))}%</em>`); this.q = this.q.filter((x) => !x.id.startsWith('suit:'));
    const c = this.cur; if (c?.id.startsWith('suit:')) this.cur = null; else if (c && !c.id.startsWith('sw:')) { this.cur = null; this.q.unshift(c); }
    this.q.unshift({ id, ic: itemIcon(it), color: '#4fd08a', small: full ? '一套凑齐了' : '更强的一套', title: suitName(b.set), text: pc(b.damage, '伤害') + ' ' + pc(b.toughness, '坚韧'), key: '全穿上', time: 20, hot: true, now: true, ok: () => own(Object.values(h.equip)) < n && own([...h.bag, ...Object.values(h.equip)]) >= n, go: () => (full ? this.hud.suit(S.id) : this.hud.don()) });
  }
  clear(): void { this.cur = null; this.q = []; this.shown = false; cls(this.el, 'on', false); }
  push(t: Tip): void { if (this.cur?.id === t.id || this.q.some((x) => x.id === t.id)) return; this.q.push(t); }
  /** 学到新招，当场就提 */
  learnt(ids: readonly string[]): void { for (const id of ids) { const d = DB.skills.get(id), slot = d ? SLOT_CATS.indexOf(d.category) : -1, on = this.sim().hero.slots[slot]?.skill; if (d && on && on !== id && BLURB[id] && !leaning(this.sim(), slot, id)) { const c = this.cur; if (c?.move && !c.fresh) this.cur = null; this.q = this.q.filter((x) => !x.move || x.fresh); this.q.unshift(this.move(slot, id, true)); } } }
  private move(slot: number, id: string, fresh: boolean): Tip {
    const s = this.sim(), d = need(DB.skills, id); return { id: 'mv:' + id, ic: skillIcon(d), color: hex(d.color), small: `${fresh ? '新招' : '没试过的招'}　${CAT[d.category]}`, title: d.name, text: BLURB[id] ?? '', key: '换上', time: 16, hot: true, fresh, move: id, ok: () => this.sim().hero.slots[slot]?.skill !== id, go: () => this.swap(slot, id, s.hero.slots[slot]?.skill ?? '') };
  }
  private swap(slot: number, to: string, from: string): Tip | null {
    const s = this.sim(), d = need(DB.skills, to), o = DB.skills.get(from); setVariant(s, to); this.hud.snd('equip'); if (!o || from === to) return null;
    return { id: 'sw:' + to, ic: skillIcon(d), color: hex(d.color), small: '已换上', title: d.name, text: `按 ${glyph(SLOT_KEY[slot]!)} 试试`, key: '换回' + (o.name.length <= 4 ? o.name : ''), time: 12, hot: true, ok: () => s.hero.slots[slot]?.skill === to, go: () => this.swap(slot, from, to) };
  }
  private look(): void {
    if (this.suitDue) this.suit();
    const s = this.sim(), h = s.hero, rc = resourceInfo(h.cls).color, free = (id: string): boolean => !this.snooze.has(id);
    if (this.entry) { this.entry = false; const n = s.map.def.kind === 'rift' ? 0 : paragonIdle(s); if (n) this.push({ id: 'dao', ic: icon('ta_storm', '#ffd98a'), color: '#e0a84a', small: '还没加点', title: `道行 +${n}`, text: Object.keys(h.paragon).length ? '按上次的分法加完' : '按常用的分法加完', key: '加完', time: 25, ok: () => paragonIdle(s) > 0, go: () => { const l = spreadParagon(s); this.hud.snd('stamp'); this.hud.say(l.slice(0, 4).map((x) => `${need(DB.paragon, x.id).name} +${x.n}`).join('　')); } }); }
    if (this.drill <= 0 && !this.q.some((x) => x.move) && !this.cur?.move) { const m = untried(s); if (m && free('mv:' + m.skill)) this.push(this.move(m.slot, m.skill, false)); }
    const p = free('ps') ? bestPassive(s) : null; if (p) { const d = need(DB.passives, p.id), n = h.passives.filter((x, i) => !x && i < passiveSlots(h.realm)).length; this.push({ id: 'ps', ic: passiveIcon(d.id, d.icon, d.name, rc), color: '#5fd8b8', small: `心法空着${n > 1 ? ` ${n} ` : '一'}格`, title: d.name, text: d.desc.split(/[；。]/)[0]!, key: n > 1 ? '放满' : '放上', ok: () => !h.passives[p.slot] && !h.passives.includes(p.id), go: () => { const l: string[] = []; for (let q: typeof p | null = p; q && l.length < 4; q = bestPassive(s)) { fillPassive(s, q); l.push(need(DB.passives, q.id).name); } this.hud.snd('equip'); this.hud.say(`心法已放上　${l.join('、')}`); } }); }
    const c = free('cx') ? bestCodex(s) : null; if (c) { const d = need(DB.legendaries, c.id); this.push({ id: 'cx', hot: !h.codexActive.some(Boolean), ic: legendaryIcon(c.id), color: '#ff8a2a', small: `万宝录·${CODEX_SLOTS[c.slot]!.name}空着`, title: d.name, text: d.desc(h.codex[c.id] ?? 0).split(/[；。]/)[0]!, key: '启用', ok: () => !h.codexActive[c.slot], go: () => { const l: string[] = []; for (let q: typeof c | null = c; q && l.length < 3; q = bestCodex(s)) { fillCodex(s, q); l.push(need(DB.legendaries, q.id).name); } this.hud.snd('equip'); this.hud.say(`万宝录已启用　${l.join('、')}`); } }); }
  }
  /** busy：此刻不该冒头 */
  update(dt: number, busy: boolean, talking: boolean): void {
    const s = this.sim(), fight = s.combatT > 0, n = Object.keys(s.hero.codex).length; if (n !== this.known) { this.known = n; this.touch(); } if (this.rest > 0) this.rest -= dt;
    if (fight && !busy && this.drill > 0 && (this.drill -= dt) <= 0) this.touch();
    /* 平时等打完再看；一路打个不停就不干等，憋够一会儿也看一眼 */ this.wait = this.dirty > 0 && fight ? this.wait + dt : 0; if (!busy && (!fight || this.wait > 20 || this.suitDue) && this.dirty > 0 && (this.dirty -= dt) <= 0) this.look();
    if (this.cur?.ok && !this.cur.ok()) this.cur = null; if (this.q.length) this.q = this.q.filter((x) => !x.ok || x.ok());
    if (!this.cur && !busy && !talking) { const i = this.q.findIndex((x) => (this.rest <= 0 || x.now) && (x.hot || !fight) && (!x.move || this.drill <= 0)); if (i >= 0) this.set(this.q.splice(i, 1)[0]!); }
    const on = !!this.cur && !busy && (!fight || !!this.cur.hot); this.shown = on; cls(this.el, 'on', on); if (!on) return; this.age += dt; if ((this.t -= dt) <= 0) { this.snooze.add(this.cur!.id); this.cur = null; this.rest = BREATH; if (this.ready.length) this.gear(); }
  }
  private set(x: Tip): void { this.cur = x; if (x.id.startsWith('suit:')) this.ready = this.ready.filter((k) => !x.id.startsWith(`suit:${k}:`)); if (x.move) { asked(this.sim(), x.move); this.drill = PRACTICE; } this.t = x.time ?? 15; this.age = 0; this.el.style.setProperty('--nc', x.color ?? '#3f9a62'); this.el.innerHTML = `<div class="cell">${x.ic}</div><div><small>${esc(x.small)}</small><b>${esc(x.title)}</b><p>${x.text}</p></div><span class="k">${glyph('wear')}${esc(x.key)}</span>`; pulse(this.el, 'pop'); }
  /** 按下换装键。刚冒出来的一瞬不认，免得本想换装却换了招 */
  go(): boolean { if (!this.shown || !this.cur) return false; if (this.age < 0.35) return true; const x = this.cur; this.cur = null; const n = x.go(); if (n) this.set(n); else { this.rest = BREATH; this.shown = false; cls(this.el, 'on', false); this.touch(); if (this.ready.length) this.suitDue = true; } return true; }
}
