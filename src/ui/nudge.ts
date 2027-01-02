import { CHARM, KEY_COLOR, KEY_ZH } from '../data/charms';
import { temperAll, temperAllView } from '../sim/crafting';
import { wornOf } from '../sim/hero';
import { wearCharm } from '../sim/scrolls';
import type { Sim } from '../sim/sim';
import { add, cls, esc, pctDiff, pulse } from './dom';
import { glyph } from './glyph';
import { charmIcon, hex, matIcon } from './icons';

/** 一张提示卡：说一件事，按一个键就办成。go 返回下一张（比如“再按换回”），没有就收 */
interface Tip { id: string; ic: string; color: string; small: string; /** 适合什么：清怪、打头目…… */ tag?: string; /** 手机卡小，只说换下哪张 */ off?: string; title: string; /** 可含标签 */ text: string; key: string; time: number; /** 交战中也亮 */ hot?: boolean; go(): Tip | null; /** 还作数吗：面板里已经自己办了就收 */ ok?(): boolean }
/** 两张不同的卡之间留一口气；强化涨得到这么多才提 */
const BREATH = 8, WORTH = 0.06;

/** 屏侧一张卡，同一时刻只有一张：新特效“现在的／新的”一键换，余烬攒够了一键强化。头目战、说话、开着面板时不冒头，等过去了接着亮 */
export class Nudge {
  readonly el: HTMLElement; private cur: Tip | null = null; private t = 0; private age = 0; private snooze = new Set<string>(); private dirty = 1.5; private shown = false; private rest = 0; private wait = 0;
  constructor(root: HTMLElement, private sim: () => Sim, private hud: { snd(id: 'equip' | 'stamp'): void; say(t: string): void }) { this.el = add(root, 'div', 'better nudge'); }
  /** 刚进一个区：没理会过的新特效再提一遍 */
  enter(): void { this.cur = null; this.shown = false; cls(this.el, 'on', false); this.dirty = 1.5; this.snooze.clear(); }
  /** 有东西变了：稍后重新看一眼 */
  touch(wait = 0.8): void { this.dirty = this.dirty > 0 ? Math.min(this.dirty, wait) : wait; }
  private charm(id: string, old: string): Tip {
    const c = CHARM.get(id)!, was = CHARM.get(old)!; return { id, ic: charmIcon(c), color: hex(KEY_COLOR[c.key]), small: `新特效·${KEY_ZH[c.key]}`, off: was.name, title: c.name, tag: c.tag, text: `${esc(c.text)}<u>现在　${esc(was.name)}<em class="tg">${esc(was.tag)}</em>：${esc(was.text)}</u>`, key: '换上', time: 24, hot: true, ok: () => this.sim().hero.fresh.includes(id) && this.sim().hero.cls === c.cls, go: () => { wearCharm(this.sim(), id); this.hud.snd('equip'); return this.back(id, old); } };
  }
  /** 换上之后几秒里再按一下就换回来 */
  private back(id: string, old: string): Tip { const c = CHARM.get(id)!; return { id: 'back:' + id, ic: charmIcon(c), color: hex(KEY_COLOR[c.key]), small: '已换上', title: c.name, text: '打几下试试，不顺手就换回去', key: '换回', time: 9, hot: true, ok: () => wornOf(this.sim().hero)[c.key] === id, go: () => { wearCharm(this.sim(), old); this.hud.snd('equip'); this.hud.say(`换回了「${CHARM.get(old)!.name}」`); return null; } }; }
  private look(fight: boolean): void {
    const s = this.sim(), h = s.hero, id = h.fresh.find((x) => CHARM.get(x)?.cls === h.cls && !this.snooze.has(x)); if (id) { this.set(this.charm(id, wornOf(h)[CHARM.get(id)!.key])); return; }
    if (fight || this.snooze.has('temper')) return; const v = temperAllView(s); if (v.count && v.damage + v.toughness * 0.5 >= WORTH) this.set({ id: 'temper', ic: matIcon('ember'), color: '#ff9a4a', small: '余烬够用了', title: `强化 ${v.count} 级`, text: `${pctDiff('伤害', v.damage)}　${pctDiff('坚韧', v.toughness)}`, key: '强化', time: 14, go: () => { const r = temperAll(this.sim()); if (r.ok) this.hud.snd('stamp'); return null; } });
  }
  /** busy：此刻不该冒头 */
  update(dt: number, busy: boolean, talking: boolean): void {
    const fight = this.sim().combatT > 0; if (this.rest > 0) this.rest -= dt; if (this.cur?.ok && !this.cur.ok()) { this.cur = null; this.touch(); }
    if (!this.cur && !busy && !talking && this.rest <= 0 && this.dirty > 0 && (this.dirty -= dt) <= 0) { this.look(fight); /* 正打着只提新特效，强化等打完再说 */ if (!this.cur && fight) this.wait = 3; } if (!this.cur && this.wait > 0 && !fight && (this.wait -= dt) <= 0) this.touch(0.1);
    const on = !!this.cur && !busy && (!fight || !!this.cur.hot); this.shown = on; cls(this.el, 'on', on); if (!on) return; this.age += dt; if ((this.t -= dt) <= 0) { this.snooze.add(this.cur!.id); this.close(); }
  }
  private close(): void { this.cur = null; this.shown = false; this.rest = BREATH; cls(this.el, 'on', false); this.touch(); }
  private set(x: Tip): void { this.cur = x; this.t = x.time; this.age = 0; this.el.style.setProperty('--nc', x.color); this.el.innerHTML = `<div class="cell">${x.ic}</div><div><small>${esc(x.small)}${x.off ? `<i>换下${esc(x.off)}</i>` : ''}</small><b>${esc(x.title)}${x.tag ? `<em class="tg">${esc(x.tag)}</em>` : ''}</b><p>${x.text}</p></div><span class="k">${glyph('wear')}${esc(x.key)}</span>`; pulse(this.el, 'pop'); }
  /** 按下换上键。刚冒出来的一瞬不认，免得误换 */
  go(): boolean { if (!this.shown || !this.cur) return false; if (this.age < 0.35) return true; const n = this.cur.go(); if (n) this.set(n); else this.close(); return true; }
}
