import type { ItemInstance, ItemSlot, SlotId } from '../data/types';
import { DB, need } from '../data/registry';
import { SLOT_NAME } from '../data/types';
import { extract, extractCost, getItem, lacking, moveItem, salvage, toggleLock, type ItemRef } from '../sim/crafting';
import type { Sim } from '../sim/sim';
import type { Ui } from './core';
import { el } from './dom';
import { ghostIcon, itemIcon } from './icons';
import { cmpBegin, compare, parseRef, refStr, upCached, upgrade, wearable } from './tooltip';

export const SLOT_ZH = (s: SlotId): string => SLOT_NAME[s.startsWith('ring') ? 'ring' : (s as ItemSlot)];
/** 一格。sel=选中；dim=不可选。 */
export function cell(ref: string, it: ItemInstance | null | undefined, sim: Sim, o: { ghost?: string; sel?: boolean; dim?: boolean; foot?: string; big?: boolean } = {}): string {
  const c = ['cell']; let h = ''; if (it) { c.push('has', 'q-' + it.quality); if (it.ancient) c.push('anc'); if (it.isNew) h += '<i class="nw"></i>'; if (it.locked) h += '<i class="lk"></i>'; if (it.sockets?.length) h += `<i class="so">${it.sockets.map((g) => (g ? '<b class="f"></b>' : '<b></b>')).join('')}</i>`; if (!ref.startsWith('equip')) { if (!wearable(sim, it)) h += '<i class="nc"></i>'; else { h += `<i class="ar${upCached(it) ? ' up' : ''}" data-uid="${it.uid}"></i>`; } } } if (ref.startsWith('equip')) { const n = sim.hero.temper[ref.slice(6) as SlotId] ?? 0; if (n) h += `<i class="tp">+${n}</i>`; } if (o.sel) c.push('sel'); if (o.dim) c.push('dim');
  return `<div class="${c.join(' ')}" data-ref="${ref}"${o.foot ? ` data-foot="${o.foot}"` : ''}>${it ? itemIcon(it) : o.ghost ? `<span class="gh">${ghostIcon(o.ghost)}</span>` : ''}${h}</div>`;
}
/** 物品交互中枢：点击、右键、拖拽、菜单在行囊与装备位间一致。 */
export class Items {
  private drag: { ref: string; el: HTMLElement; ghost: HTMLElement | null; x: number; y: number } | null = null; onMsg: (t: string, tone: 'info' | 'good' | 'bad') => void = () => {}; private queue: number[] = [];
  constructor(private ui: Ui, private sim: () => Sim) {
    ui.onRef = (r, how, e) => this.act(r, how, e); const R = ui.root;
    R.addEventListener('pointerdown', (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>('[data-ref]'); if (e.button === 0 && c && getItem(this.sim(), parseRef(c.dataset.ref!)) && !e.shiftKey && !e.ctrlKey) this.drag = { ref: c.dataset.ref!, el: c, ghost: null, x: e.clientX, y: e.clientY }; });
    addEventListener('pointermove', (e) => { const d = this.drag; if (!d) return; if (!d.ghost) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; d.ghost = el('div', 'drag', itemIcon(getItem(this.sim(), parseRef(d.ref))!)); R.appendChild(d.ghost); d.el.classList.add('lift'); ui.tip.over(null); } d.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`; });
    addEventListener('pointerup', (e) => { const d = this.drag; this.drag = null; if (!d?.ghost) return; d.ghost.remove(); d.el.classList.remove('lift'); const t = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-ref],.view'); const stop = (ev: Event): void => { ev.stopPropagation(); ev.preventDefault(); }; R.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => R.removeEventListener('click', stop, true), 30); if (t?.dataset.ref) { if (t.dataset.ref !== d.ref) this.done(moveItem(this.sim(), parseRef(d.ref), parseRef(t.dataset.ref)), 'equip'); } });
  }
  private done(r: { ok: boolean; reason?: string }, snd: 'equip' | 'click' | 'coin' = 'click'): boolean { if (r.ok) this.ui.snd(snd); else { this.ui.snd('error'); this.onMsg(r.reason ?? '不能如此', 'bad'); } this.ui.refresh(); return r.ok; }
  equip(ref: ItemRef, it: ItemInstance): void {
    const s = this.sim(); if (ref.at === 'equip') { this.done(s.unequip(ref.slot) ? { ok: true } : { ok: false, reason: '行囊已满' }, 'equip'); return; } if (!wearable(s, it)) { this.done({ ok: false, reason: '非本门之物' }); return; }
    const sl = need(DB.itemBases, it.base).slot; if (sl === 'ring') { const to = this.ui.tip.side === 1 ? 'ring1' : this.ui.tip.side === 2 ? 'ring2' : (compare(s, it)?.slot ?? 'ring1'); this.done(moveItem(s, ref, { at: 'equip', slot: to }), 'equip'); return; } this.done({ ok: s.equipFromBag(ref.i), reason: '穿戴不了' }, 'equip');
  }
  act(rs: string, how: 'ok' | 'alt' | 'cmp' | 'shift' | 'ctrl', e: HTMLElement): void {
    const s = this.sim(), ref = parseRef(rs), it = getItem(s, ref); if (how === 'cmp') { const t = this.ui.tip; t.side = (t.side + 1) % 4; if (t.side && it && need(DB.itemBases, it.base).slot !== 'ring') t.side = t.side === 1 ? 3 : t.side; t.refresh(); this.ui.snd('hover'); return; } if (!it) return; if (it.isNew) it.isNew = false;
    const pad = this.ui.input.device === 'pad' || !!document.body.dataset.keynav; if (how === 'shift') { toggleLock(s, ref); this.ui.snd('click'); this.ui.refresh(); return; } if (how === 'ctrl') return;
    const primary = (): void => { this.equip(ref, it); };
    if (pad ? how === 'ok' : how === 'alt') { primary(); return; } this.menu(ref, it, e, primary);
  }
  private menu(ref: ItemRef, it: ItemInstance, e: HTMLElement, primary: () => void): void {
    const s = this.sim(), worn = ref.at === 'equip', hi = it.quality === 'legendary' || it.quality === 'set'; const ring = need(DB.itemBases, it.base).slot === 'ring' && !worn;
    const l = [{ id: 'main', name: worn ? '卸下' : '装备', off: !worn && !wearable(s, it) ? '非本门' : undefined }]; if (ring && ref.at === 'bag') l.push({ id: 'r1', name: '戴在左手', off: undefined }, { id: 'r2', name: '戴在右手', off: undefined }); const more: { id: string; name: string; off?: string | undefined; hold?: number; red?: boolean }[] = [...l, { id: 'lock', name: it.locked ? '解锁' : '上锁' }]; if (!worn) more.push(...(it.legendary && !((s.hero.codex[it.legendary] ?? -1) >= (it.roll ?? 0)) ? [{ id: 'ext', name: '录入万宝录', off: it.locked ? '已锁' : lacking(s, extractCost(it.ilvl)) ?? undefined, hold: 700 }] : []), { id: 'salv', name: '分解', off: it.locked ? '已锁' : undefined, ...(hi ? { hold: 700 } : {}), red: true });
    this.ui.menu(e, more, (id) => { if (id === 'main') primary(); else if (id === 'r1' || id === 'r2') this.done(moveItem(s, ref, { at: 'equip', slot: id === 'r1' ? 'ring1' : 'ring2' }), 'equip'); else if (id === 'lock') { toggleLock(s, ref); this.ui.refresh(); } else if (id === 'ext') { if (this.done(extract(s, ref), 'equip')) this.onMsg('录入万宝录，去欧冶残处启用', 'good'); } else if (id === 'salv') this.done(salvage(s, ref), 'coin'); });
  }
  /** 每帧少量补算行囊箭头，避免开面板卡顿 */
  frame(): void {
    const s = this.sim(), els = document.querySelectorAll<HTMLElement>('.cell .ar[data-uid]:not(.ok)'); if (!els.length) return; cmpBegin(s); const t = performance.now(); for (const a of els) { const it = getItem(s, parseRef(a.parentElement!.dataset.ref!)); if (it && upCached(it) === undefined && performance.now() - t > 4) break; a.classList.add('ok'); if (it) a.classList.toggle('up', upgrade(s, it)); }
  }
  refOf = refStr;
}
