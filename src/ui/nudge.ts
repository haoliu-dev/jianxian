import { DB, need } from '../data/registry';
import type { SetDef } from '../data/types';
import { CODEX_SLOTS } from '../sim/crafting';
import { bestCodex, fillCodex } from '../sim/nudge';
import { equipBestView, suitView } from '../sim/itemeval';
import type { Sim } from '../sim/sim';
import { add, cls, esc, pulse } from './dom';
import { glyph } from './glyph';
import { suitName } from './statname';
import { itemIcon, legendaryIcon } from './icons';

/** 一张提示卡：说一件事，按换装那个键就办成。go 返回下一张（比如“再按换回”），没有就收 */
export interface Tip { id: string; ic: string; color?: string; small: string; title: string; text: string; key: string; time?: number; /** 交战中也亮 */ hot?: boolean; /** 不等喘息，立刻提 */ now?: boolean; go(): Tip | null | void; /** 还作数吗：面板里已经自己办了就收 */ ok?(): boolean }
/** 两张不同的卡之间留一口气 */
const BREATH = 8;

/** 屏侧一张卡，同一时刻只有一张；比“更强的装备”先说。头目战、说话、开着面板时不冒头，等过去了接着亮 */
export class Nudge {
  readonly el: HTMLElement; private cur: Tip | null = null; private t = 0; private age = 0; private q: Tip[] = []; private snooze = new Set<string>(); private dirty = 1.5; private shown = false; private rest = 0; private known = -1; private wait = 0; private suitDue = true; private ready: string[] = [];
  constructor(root: HTMLElement, private sim: () => Sim, private hud: { snd(id: 'equip' | 'stamp' | 'confirm'): void; say(t: string): void; /** 一键换齐身上最好的 */ don(): void; /** 整套穿上 */ suit(id: string): void; /** 涨多少才值得提 */ min(): number }) { this.el = add(root, 'div', 'better nudge'); }
  get on(): boolean { return this.shown; }
  /** 刚进一个区：该提的重新提一遍 */
  enter(): void { this.clear(); this.suitDue = true; this.dirty = 1.5; if (this.sim().map?.def.kind === 'town') this.snooze.clear(); }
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
    const c = this.cur; if (c?.id.startsWith('suit:')) this.cur = null; else if (c) { this.cur = null; this.q.unshift(c); }
    this.q.unshift({ id, ic: itemIcon(it), color: '#4fd08a', small: full ? '一套凑齐了' : '更强的一套', title: suitName(b.set), text: pc(b.damage, '伤害') + ' ' + pc(b.toughness, '坚韧'), key: '全穿上', time: 20, hot: true, now: true, ok: () => own(Object.values(h.equip)) < n && own([...h.bag, ...Object.values(h.equip)]) >= n, go: () => (full ? this.hud.suit(S.id) : this.hud.don()) });
  }
  clear(): void { this.cur = null; this.q = []; this.shown = false; cls(this.el, 'on', false); }
  push(t: Tip): void { if (this.cur?.id === t.id || this.q.some((x) => x.id === t.id)) return; this.q.push(t); }
  private look(): void {
    if (this.suitDue) this.suit();
    const s = this.sim(), h = s.hero, free = (id: string): boolean => !this.snooze.has(id);
    const c = free('cx') ? bestCodex(s) : null; if (c) { const d = need(DB.legendaries, c.id); this.push({ id: 'cx', hot: !h.codexActive.some(Boolean), ic: legendaryIcon(c.id), color: '#ff8a2a', small: `万宝录·${CODEX_SLOTS[c.slot]!.name}空着`, title: d.name, text: d.desc(h.codex[c.id] ?? 0).split(/[；。]/)[0]!, key: '启用', ok: () => !h.codexActive[c.slot], go: () => { const l: string[] = []; for (let q: typeof c | null = c; q && l.length < 3; q = bestCodex(s)) { fillCodex(s, q); l.push(need(DB.legendaries, q.id).name); } this.hud.snd('equip'); this.hud.say(`万宝录已启用　${l.join('、')}`); } }); }
  }
  /** busy：此刻不该冒头 */
  update(dt: number, busy: boolean, talking: boolean): void {
    const s = this.sim(), fight = s.combatT > 0, n = Object.keys(s.hero.codex).length; if (n !== this.known) { this.known = n; this.touch(); } if (this.rest > 0) this.rest -= dt;
    /* 平时等打完再看；一路打个不停就不干等，憋够一会儿也看一眼 */ this.wait = this.dirty > 0 && fight ? this.wait + dt : 0; if (!busy && (!fight || this.wait > 20 || this.suitDue) && this.dirty > 0 && (this.dirty -= dt) <= 0) this.look();
    if (this.cur?.ok && !this.cur.ok()) this.cur = null; if (this.q.length) this.q = this.q.filter((x) => !x.ok || x.ok());
    if (!this.cur && !busy && !talking) { const i = this.q.findIndex((x) => (this.rest <= 0 || x.now) && (x.hot || !fight)); if (i >= 0) this.set(this.q.splice(i, 1)[0]!); }
    const on = !!this.cur && !busy && (!fight || !!this.cur.hot); this.shown = on; cls(this.el, 'on', on); if (!on) return; this.age += dt; if ((this.t -= dt) <= 0) { this.snooze.add(this.cur!.id); this.cur = null; this.rest = BREATH; if (this.ready.length) this.gear(); }
  }
  private set(x: Tip): void { this.cur = x; if (x.id.startsWith('suit:')) this.ready = this.ready.filter((k) => !x.id.startsWith(`suit:${k}:`)); this.t = x.time ?? 15; this.age = 0; this.el.style.setProperty('--nc', x.color ?? '#3f9a62'); this.el.innerHTML = `<div class="cell">${x.ic}</div><div><small>${esc(x.small)}</small><b>${esc(x.title)}</b><p>${x.text}</p></div><span class="k">${glyph('wear')}${esc(x.key)}</span>`; pulse(this.el, 'pop'); }
  /** 按下换装键。刚冒出来的一瞬不认，免得本想换装却换了招 */
  go(): boolean { if (!this.shown || !this.cur) return false; if (this.age < 0.35) return true; const x = this.cur; this.cur = null; const n = x.go(); if (n) this.set(n); else { this.rest = BREATH; this.shown = false; cls(this.el, 'on', false); this.touch(); if (this.ready.length) this.suitDue = true; } return true; }
}
