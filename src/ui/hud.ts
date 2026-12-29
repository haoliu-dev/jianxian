import type { EventBus } from '../core/events';
import { DB } from '../data/registry';
import { ELEMENT_NAME } from '../data/types';
import { xpNeed } from '../data/curves';
import type { CameraRig } from '../render/camera';
import { QUALITY_COLOR } from '../render/objects';
import { cdOf, cooldownOf, costOf, resourceInfo, skillDef } from '../sim/hero';
import type { Sim } from '../sim/sim';
import type { Input } from '../input/input';
import { add, cls, css, el, text } from './dom';
import { hex, icon } from './icons';
import { Minimap } from './minimap';
import { Orb } from './orb';
import { PanelManager, bagPanel, lorePanel, mapPanel, menuPanel, skillPanel, type MenuHooks, type UiCtx } from './panels';
import { Tooltip, skillHtml } from './tooltip';

const KBM = ['左键', '右键', '1', '2', '3', '4'], PAD = ['X', 'RT', 'B', 'Y', 'RB', 'R3'];
interface SlotEl { root: HTMLElement; ic: HTMLElement; cd: HTMLElement; num: HTMLElement; ch: HTMLElement; key: HTMLElement; id: string }

/** 战斗 HUD：只读 sim，订阅事件；点击通过 input / PanelManager 反馈。 */
export class Hud {
  readonly root: HTMLElement; readonly tip: Tooltip; readonly panels: PanelManager; readonly map = new Minimap();
  private lore = lorePanel(); private hp = new Orb(['#ff5a3c', '#a8160e', '#3c0505']); private mp = new Orb(['#a8dcff', '#2f7ac8', '#0a1f4a']);
  private hpT: HTMLElement; private mpT: HTMLElement; private slots: SlotEl[] = []; private dodge: SlotEl; private potion: SlotEl; private xp: HTMLElement; private lv: HTMLElement; private xpT: HTMLElement;
  private target: HTMLElement; private tName: HTMLElement; private tSub: HTMLElement; private tBar: HTMLElement; private tLag: HTMLElement; private tid = 0; private tT = 0; private lag = 1;
  private labels: HTMLElement; private pool: HTMLButtonElement[] = []; private prompt: HTMLElement; private notices: HTMLElement; private title: HTMLElement; private streak: HTMLElement; private streakT = 0; private deadEl: HTMLElement; private buffs: HTMLElement; private buffKey = ''; private banner: HTMLElement; private area: HTMLElement;
  private overlay = false; showAll = false; private pt = { x: 0, y: 0 }; private frame = 0; private full = 0; private rects: { l: number; r: number; t: number; b: number }[] = [];

  constructor(parent: HTMLElement, private sim: () => Sim, private bus: EventBus, private input: Input, private cam: CameraRig, hooks: MenuHooks) {
    this.root = add(parent, 'div', 'hud'); this.labels = add(this.root, 'div', 'labels'); this.tip = new Tooltip(parent); this.panels = new PanelManager(parent, bus, this.tip);
    const bar = add(this.root, 'div', 'bar'), L = add(bar, 'div', 'orb l'); L.appendChild(this.hp.cv); this.hpT = add(L, 'span'); const mid = add(bar, 'div', 'mid'); this.buffs = add(mid, 'div', 'buffs'); const row = add(mid, 'div', 'row');
    const slot = (c: string): SlotEl => { const r = add(row, 'div', 'sl ' + c); return { root: r, ic: add(r, 'div', 'ic'), cd: add(r, 'div', 'cd'), num: add(r, 'b', 'num'), ch: add(r, 'i', 'ch'), key: add(r, 'kbd'), id: '' }; };
    this.potion = slot('po'); this.potion.ic.innerHTML = icon('potion', '#ff8a70');
    for (const i of [2, 3, 4, 5, 0, 1]) { const s = slot(i < 2 ? 'main' : ''); this.slots[i] = s; this.tip.bind(s.root, () => { const l = this.sim().hero.slots[i]; return l ? skillHtml(this.sim(), skillDef(this.sim(), l.skill), l.rune ? `<div class="leg">符纹·${DB.skills.get(l.skill)?.runes.find((x) => x.id === l.rune)?.name}</div>` : '') : '<div class="tt"><div class="sub">空位 · 按 K 打开功法</div></div>'; }); s.root.addEventListener('click', () => this.panels.toggle('skills')); }
    this.dodge = slot('po'); this.dodge.ic.innerHTML = icon('dodge', '#a8e0d0');
    const R = add(bar, 'div', 'orb r'); R.appendChild(this.mp.cv); this.mpT = add(R, 'span'); const xb = add(mid, 'div', 'xp'); this.xp = add(xb, 'i'); this.lv = add(xb, 'b'); this.xpT = add(xb, 'span');
    this.target = add(this.root, 'div', 'target'); this.tName = add(this.target, 'h3'); const tb = add(this.target, 'div', 'tb'); this.tLag = add(tb, 'i', 'lag'); this.tBar = add(tb, 'i', 'v'); this.tSub = add(this.target, 'p');
    const mm = add(this.root, 'div', 'mini'); this.area = add(mm, 'div', 'an'); mm.appendChild(this.map.small); mm.addEventListener('click', () => this.panels.toggle('map'));
    this.prompt = add(this.root, 'div', 'prompt'); this.notices = add(this.root, 'div', 'notices'); this.title = add(this.root, 'div', 'title'); this.banner = add(this.root, 'div', 'banner'); this.streak = add(this.root, 'div', 'streak'); this.deadEl = add(this.root, 'div', 'dead', '<h1>身死道未消</h1><p>魂归引魂灯……</p>');
    const ctx: UiCtx = { sim, bus, tip: this.tip, panels: this.panels }; for (const p of [bagPanel(ctx), skillPanel(ctx), mapPanel(this.map, ctx), menuPanel(hooks), this.lore]) this.panels.register(p);
    this.panels.onChange = () => { input.blocked = input.device === 'pad' ? this.panels.any : this.panels.paused; input.release(); bus.emit('game:pause', { paused: this.panels.paused }); }; input.onPadUi = (a) => this.panels.nav(a);
    this.wire(); this.keys();
  }
  private slotOf(skill: string): SlotEl | undefined { const i = this.sim().hero.slots.findIndex((s) => s?.skill === skill); return this.slots[i]; }
  private wire(): void {
    const b = this.bus;
    b.on('hit', (e) => { if (!e.byPlayer) return; const c = this.sim().byId.get(this.tid), t = this.sim().byId.get(e.target); const keepElite = c && !c.dead && c.elite && !t?.elite && this.tT > 0.5, keepHover = this.input.aim.hover && c && !c.dead && !t?.elite; if (this.tid !== e.target && !keepElite && !keepHover) { this.tid = e.target; this.lag = t ? t.life / t.maxLife : 1; } if (this.tid === e.target) this.tT = 3; });
    b.on('player:hurt', (e) => this.hp.kick(1.5 + e.pct * 14));
    b.on('skill:cast', (e) => { if (e.kind !== 'player') return; this.mp.kick(0.7); const s = this.slotOf(e.skill); if (s) this.pulse(s.root, 'use'); }); b.on('skill:ready', (e) => { const s = this.slotOf(e.skill); if (s) this.pulse(s.root, 'rdy'); });
    b.on('skill:denied', (e) => { const s = this.slotOf(e.skill); if (s) this.pulse(s.root, 'no'); if (e.reason === 'resource') this.notice(resourceInfo(this.sim().hero.cls).name + '不足', 'bad'); });
    b.on('notice', (e) => this.notice(e.text, e.tone)); b.on('bag:full', () => this.notice('行囊已满', 'bad'));
    b.on('area:enter', (e) => { this.title.innerHTML = `<h1>${e.name}</h1><p>${DB.areas.get(e.area)?.subtitle ?? ''}</p>`; this.pulse(this.title, 'on'); this.area.textContent = e.name; });
    b.on('player:level', (e) => { const n = e.unlockedSkills.map((s) => DB.skills.get(s)?.name).filter(Boolean), r = e.unlockedRunes.map((x) => [...DB.skills.values()].flatMap((s) => s.runes).find((q) => q.id === x)?.name).filter(Boolean); this.banner.innerHTML = `<h2>修为精进 · ${e.level} 级</h2>${n.length ? `<p>习得功法「${n.join('」「')}」</p>` : ''}${r.length ? `<p>参悟符纹「${r.join('」「')}」</p>` : ''}`; this.pulse(this.banner, 'on'); this.panels.refresh(); });
    b.on('player:streak', (e) => { if (e.count) { this.streak.innerHTML = `<b>${e.count}</b>连斩`; this.streak.style.setProperty('--k', String(Math.min(1, e.count / 60))); this.streakT = 3; this.pulse(this.streak, 'hit'); } else { this.streak.innerHTML = `<b>${e.best}</b>连斩<small>修为 +${e.bonusXp}</small>`; this.streakT = 1.6; } });
    b.on('lore:read', (e) => { this.panels.close('lore'); this.lore.show(e.title, e.text); this.panels.open('lore'); }); b.on('input:device', () => this.keys());
    b.on('drop:pickup', (e) => { if (e.kind !== 'item') return; this.notice(`拾得 ${e.name}`, 'info').style.color = hex(QUALITY_COLOR[e.quality ?? 'common']); this.panels.refresh(); }); b.on('player:loadout', () => { for (const s of this.slots) s.id = ''; });
  }
  private pulse(e: HTMLElement, c: string): void { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }
  notice(t: string, tone: 'info' | 'good' | 'bad' | 'epic'): HTMLElement { const last = this.notices.lastElementChild as HTMLElement | null; if (last?.textContent === t) { this.pulse(last, 'in'); return last; } const e = add(this.notices, 'div', 'in ' + tone); e.textContent = t; setTimeout(() => e.remove(), 2600); while (this.notices.children.length > 5) this.notices.firstChild!.remove(); return e; }
  keys(): void { const pad = this.input.device === 'pad', k = pad ? PAD : KBM; this.slots.forEach((s, i) => text(s.key, k[i]!)); text(this.potion.key, pad ? 'LB' : 'Q'); text(this.dodge.key, pad ? 'A' : '空格'); }
  toggleOverlay(): void { this.overlay = !this.overlay; cls(this.root, 'omap', this.overlay); }

  update(dt: number): void {
    const s = this.sim(), h = s.hero, p = s.player; this.frame++; const life = Math.max(0, p.life / p.maxLife), R = resourceInfo(h.cls), rk = p.resource / p.stats.get('maxResource'); this.full += ((rk >= 0.999 ? 1 : 0) - this.full) * Math.min(1, dt * 6);
    if (this.frame % 2 === 0) { this.hp.draw(life, dt * 2, 0); this.mp.draw(rk, dt * 2, this.full); } text(this.hpT, `${Math.ceil(p.life)} / ${Math.round(p.maxLife)}`); text(this.mpT, `${R.name} ${Math.floor(p.resource)}`);
    this.slots.forEach((e, i) => {
      const l = h.slots[i]; if (!l) { if (e.id !== '-') { e.id = '-'; e.ic.innerHTML = ''; } cls(e.root, 'empty', true); return; } const d = skillDef(s, l.skill); if (e.id !== l.skill) { e.id = l.skill; e.ic.innerHTML = icon(d.icon, hex(d.color)); } cls(e.root, 'empty', false);
      const c = cdOf(s, l.skill), full = cooldownOf(s, l.skill), k = c.charges < c.max && full ? Math.min(1, c.t / full) : 0; css(e.cd, '--k', k.toFixed(3)); cls(e.cd, 'soft', c.charges > 0); text(e.num, c.charges <= 0 && c.t > 0 ? (c.t < 1 ? c.t.toFixed(1) : String(Math.ceil(c.t))) : ''); text(e.ch, c.max > 1 ? String(c.charges) : ''); cls(e.root, 'poor', p.resource < costOf(s, l.skill));
    });
    const D = h.dodge; css(this.dodge.cd, '--k', D.charges < D.max ? Math.min(1, D.t / p.stats.get('dodgeRecharge')).toFixed(3) : '0'); cls(this.dodge.cd, 'soft', D.charges > 0); text(this.dodge.ch, String(D.charges)); text(this.potion.ch, String(h.potions)); cls(this.potion.root, 'poor', h.potions <= 0);
    const need = xpNeed(h.level); css(this.xp, 'transform', `scaleX(${Math.min(1, h.xp / need).toFixed(4)})`); text(this.lv, String(h.level)); text(this.xpT, `${h.xp} / ${need}`);
    if (this.frame % 6 === 0) this.status(s); this.targetBar(s, dt);
    const mapOpen = this.panels.isOpen('map'); this.map.update(s, dt, mapOpen || this.overlay); if (this.overlay && !mapOpen && this.map.big.parentElement !== this.root) this.root.appendChild(this.map.big);
    if (this.streakT > 0 && (this.streakT -= dt) <= 0) this.streak.innerHTML = ''; cls(this.deadEl, 'on', p.dead); this.drops(s);
    const near = p.dead ? null : s.nearestInteract(p.x, p.z, 1.9); cls(this.prompt, 'on', !!near); if (near) { text(this.prompt, `${this.input.device === 'pad' ? 'A' : 'E'}　${near.label}`); this.cam.project(near.x, s.map.height(near.x, near.z) + (near.kind === 'object' ? 2.3 : 1.1), near.z, innerWidth, innerHeight, this.pt); css(this.prompt, 'transform', `translate(${Math.round(this.pt.x)}px,${Math.round(this.pt.y)}px) translate(-50%,-100%)`); }
  }
  private status(s: Sim): void { const l = s.player.statuses.filter((x) => !x.def.hidden).slice(0, 8), left = (x: (typeof l)[number]): string => (x.dur > 3 ? String(Math.max(0, Math.ceil(x.t))) : ''); const k = l.map((x) => x.def.id + x.stacks + left(x)).join(); if (this.buffKey === k) return; this.buffKey = k; this.buffs.innerHTML = l.map((x) => `<div class="${x.def.kind}">${icon(x.def.icon ?? 'seal', x.def.kind === 'buff' ? '#9fe0c8' : '#ff9a7a')}<b>${x.stacks > 1 ? x.stacks : ''}</b><small>${left(x)}</small></div>`).join(''); }
  private targetBar(s: Sim, dt: number): void {
    const hv = this.input.aim.hover, cur = s.byId.get(this.tid); if (hv && hv !== this.tid && !(cur && !cur.dead && cur.elite && this.tT > 1)) { this.tid = hv; const q = s.byId.get(hv); this.lag = q ? q.life / q.maxLife : 1; } if (hv && hv === this.tid) this.tT = Math.max(this.tT, 0.4); this.tT -= dt; const t = s.byId.get(this.tid), on = !!t && this.tT > 0 && !t.hidden; cls(this.target, 'on', on); if (!t || !on) return; if (t.dead) this.tT = Math.min(this.tT, 0.7);
    const k = Math.max(0, t.life / t.maxLife); this.lag += (k - this.lag) * Math.min(1, dt * (this.lag > k ? 5 : 30)); css(this.tBar, 'transform', `scaleX(${k.toFixed(4)})`); css(this.tLag, 'transform', `scaleX(${this.lag.toFixed(4)})`); text(this.tName, t.name); if (this.target.dataset.tier !== t.tier) this.target.dataset.tier = t.tier; text(this.tSub, t.affixes.length ? t.affixes.map((a) => DB.eliteAffixes.get(a)?.name).join('　') : this.weak(t.def?.resist));
  }
  private weak(r?: Partial<Record<keyof typeof ELEMENT_NAME, number>>): string { return r ? (Object.entries(r) as [keyof typeof ELEMENT_NAME, number][]).filter(([, v]) => v <= -0.2).map(([e]) => '畏' + ELEMENT_NAME[e]).join('　') : ''; }
  /** 掉落名牌：重要的常显，其余按住 Alt 或靠近显示；重叠时向上错开。 */
  private drops(s: Sim): void {
    const p = s.player, W = innerWidth, H = innerHeight, all = this.showAll || this.input.held('labels'); let n = 0; this.rects.length = 0;
    const list = s.drops.filter((d) => d.kind === 'item' && d.landed && Math.abs(d.x - p.x) < 17 && Math.abs(d.z - p.z) < 13 && (all || (d.quality !== 'common' && d.quality !== 'magic') || Math.hypot(d.x - p.x, d.z - p.z) < 6)).sort((a, b) => b.z - a.z);
    for (const d of list) {
      if (n >= 48) break; let e = this.pool[n]; if (!e) { e = el('button', 'lb'); e.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); this.input.requestInteract({ kind: 'drop', id: Number((ev.currentTarget as HTMLElement).dataset.id) }); }); this.labels.appendChild(e); this.pool.push(e); }
      const id = String(d.id); if (e.dataset.id !== id) { e.dataset.id = id; e.className = `lb q-${d.quality}${d.item?.ancient ? ' anc' : ''}`; e.textContent = d.name; } cls(e, 'off', false); this.cam.project(d.x, s.map.height(d.x, d.z) + 0.75, d.z, W, H, this.pt); const w = d.name.length * 15 + 22, q = { l: this.pt.x - w / 2, r: this.pt.x + w / 2, t: this.pt.y - 13, b: this.pt.y + 13 };
      for (let k = 0; k < 8; k++) { const o = this.rects.find((r) => r.l < q.r && r.r > q.l && r.t < q.b && r.b > q.t); if (!o) break; const dy = q.b - o.t + 2; q.t -= dy; q.b -= dy; } this.rects.push(q); css(e, 'transform', `translate(${Math.round(q.l)}px,${Math.round(q.t)}px)`); css(e, 'width', w + 'px'); n++;
    }
    for (; n < this.pool.length; n++) cls(this.pool[n]!, 'off', true);
  }
}
