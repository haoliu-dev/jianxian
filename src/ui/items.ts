import type { ItemInstance, SlotId } from '../data/types';
import { getItem, LENT, moveItem, toggleLock, type ItemRef } from '../sim/crafting';
import { compareItem } from '../sim/itemeval';
import type { Sim } from '../sim/sim';
import type { Ui, View } from './core';
import { el } from './dom';
import { ghostIcon, itemIcon } from './icons';
import { parseRef } from './tooltip';

/** 一格。角标：绿箭头=换上更强，金「看」=能力不同看打法，灰「拆」=可拆，锁。身上的另写强化等级。 */
export function cell(ref: string, it: ItemInstance | null | undefined, sim: Sim, o: { ghost?: string; sel?: boolean } = {}): string {
  const c = ['cell'], worn = ref.startsWith('equip'); let h = ''; if (it) { c.push('has', 'q-' + it.quality); if (it.ancient) c.push('anc'); if (it.locked) h += '<i class="lk"></i>'; if (!worn) { const k = compareItem(sim, it); if (!k) h += '<i class="nc"></i>'; else if (k.verdict === 'better') h += '<i class="ar up"></i>'; else if (k.verdict === 'depends') h += '<i class="ct see">看</i>'; else if (k.salvageable) { h += '<i class="ct">拆</i>'; c.push('cut'); } } }
  if (worn) { const n = sim.hero.temper[ref.slice(6) as SlotId] ?? 0; if (n) h += `<i class="tp">+${n}</i>`; } if (o.sel) c.push('sel');
  return `<div class="${c.join(' ')}" data-ref="${ref}">${it ? itemIcon(it) : o.ghost ? `<span class="gh">${ghostIcon(o.ghost)}</span>` : ''}${h}</div>`;
}
/** 物品操作中枢：手柄 A / 右键 / 双击 = 装备；左键或点触 = 选中；Shift+左键 = 上锁；拖动也能换装。 */
export class Items {
  private drag: { ref: string; el: HTMLElement; ghost: HTMLElement | null; x: number; y: number } | null = null; onMsg: (t: string, tone: 'info' | 'good' | 'bad') => void = () => {};
  constructor(private ui: Ui, private sim: () => Sim) {
    ui.onRef = (r, how) => this.act(r, how); const R = ui.root;
    R.addEventListener('dblclick', (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>('[data-ref^="bag:"]'); if (c) this.act(c.dataset.ref!, 'alt'); });
    R.addEventListener('pointerdown', (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>('[data-ref]'); if (e.button === 0 && c && /^(bag|equip):/.test(c.dataset.ref!) && getItem(this.sim(), parseRef(c.dataset.ref!)) && !e.shiftKey && !e.ctrlKey) this.drag = { ref: c.dataset.ref!, el: c, ghost: null, x: e.clientX, y: e.clientY }; });
    addEventListener('pointermove', (e) => { const d = this.drag; if (!d) return; if (!d.ghost) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; d.ghost = el('div', 'drag', itemIcon(getItem(this.sim(), parseRef(d.ref))!)); R.appendChild(d.ghost); d.el.classList.add('lift'); ui.tip.over(null); } d.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`; });
    addEventListener('pointerup', (e) => { const d = this.drag; this.drag = null; if (!d?.ghost) return; d.ghost.remove(); d.el.classList.remove('lift'); const t = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-ref^="bag:"],[data-ref^="equip:"]'); const stop = (ev: Event): void => { ev.stopPropagation(); ev.preventDefault(); }; R.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => R.removeEventListener('click', stop, true), 30); if (t?.dataset.ref && t.dataset.ref !== d.ref) this.done(moveItem(this.sim(), parseRef(d.ref), parseRef(t.dataset.ref))); });
  }
  private done(r: { ok: boolean; reason?: string }): void { if (r.ok) this.ui.snd('equip'); else { this.ui.snd('error'); this.onMsg(r.reason ?? '不能如此', 'bad'); } this.ui.refresh(); }
  private equip(ref: ItemRef, it: ItemInstance): void {
    const s = this.sim(); if (ref.at === 'equip') { this.done(s.unequip(ref.slot) ? { ok: true } : { ok: false, reason: it.lent ? LENT : '行囊已满' }); return; }
    const c = compareItem(s, it); this.done(c ? moveItem(s, ref, { at: 'equip', slot: c.slot }) : { ok: false, reason: '非本门之物' });
  }
  private act(rs: string, how: 'ok' | 'alt' | 'cmp' | 'shift' | 'ctrl'): void {
    if (how === 'cmp' || how === 'ctrl') return; const bag = this.ui.get<View & { cells(ref: string): boolean }>('bag'); if (how === 'ok' && bag.cells(rs)) return; if (!/^(bag|equip):/.test(rs)) return;
    const s = this.sim(), ref = parseRef(rs), it = getItem(s, ref); if (!it) return; it.isNew = false; if (how === 'shift') { toggleLock(s, ref); this.ui.snd('click'); this.ui.refresh(); return; } this.equip(ref, it);
  }
}
