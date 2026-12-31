import { KEY_COLOR, SEAL_KEYS, SEALS, type SealDef } from '../../data/seals';
import type { Sim } from '../../sim/sim';
import type { Ui, View } from '../core';
import { glyph } from '../glyph';
import { hex } from '../icons';
import { SLOT_ACT } from './skills';

type Msg = (t: string, tone: 'info' | 'good' | 'bad') => void;
const stamp = (d: SealDef): string => `<i class="stp">${d.name}</i>`;
const key = (i: number): string => `<span class="slk">${glyph(SLOT_ACT[i]!)}<b>${SEAL_KEYS[i]}</b></span>`;
/** 往下最近一道关，祭坛与渊印页共用 */
export function gateText(s: Sim): string { const g = s.world.seals().gate; return `${g.left ? `再过 ${g.left} 层，` : ''}第 ${g.layer} 层由${g.name}守关，首通必得${g.gift}${g.seal === g.layer ? '，渊印再选一枚' : g.seal ? `。下一枚渊印在第 ${g.seal} 层` : ''}`; }
/** 有待选的先三选一；没有则一键两枚，按一下就换；没有渊印的键不列。功法页与祭坛共用。 */
export function sealsHtml(s: Sim): string {
  const v = s.world.seals(); if (v.offer.length) return `<div class="s3"><p>${v.gone ? '收势、定渊两枚渊印已撤去，按你原有的枚数补你重选' : '过关得一枚，立刻换上'}${v.owed ? `。选完这枚，还能再选 ${v.owed} 次` : ''}。渊印只在烬渊里生效</p><div class="s3c">${v.offer.map((d) => { const old = v.list.find((x) => x.on && x.def.slot === d.slot)?.def; return `<button class="s3b" style="--c:${hex(KEY_COLOR[d.slot]!)}" data-act="pick:${d.id}" data-k="pk_${d.id}">${key(d.slot)}${stamp(d)}<b class="chg">${d.change}</b><p>${d.desc}</p>${old ? `<small>换下 ${old.name}，之后可换回</small>` : ''}</button>`; }).join('')}</div></div>`;
  return `<div class="sls"><p>${v.list.some((x) => x.owned) ? '同键两枚用一枚，随时可换，只在烬渊里生效' : '渊印只在烬渊里生效'}。${gateText(s)}</p>${SEAL_KEYS.map((_, i) => !v.list.some((x) => x.def.slot === i) ? '' : `<div class="kr" style="--c:${hex(KEY_COLOR[i]!)}">${key(i)}${v.list.filter((x) => x.def.slot === i).map(({ def: d, owned, on }) => `<button class="slb${on ? ' use' : ''}${owned ? '' : ' lock'}" data-act="wear:${d.id}" data-k="sl_${d.id}">${stamp(d)}<span><b>${d.change}</b><p>${d.desc}</p></span>${on ? '<em>在用</em>' : owned ? '' : '<em>未得</em>'}</button>`).join('')}</div>`).join('')}</div>`;
}
let shownAt = 0;
/** 头目刚倒时手还在连按：面板打开后半秒多才认选择 */
export const sealsShown = (): void => { shownAt = performance.now(); };
export function sealActs(ui: Ui, sim: () => Sim, msg: Msg, picked?: () => void): NonNullable<View['act']> {
  const name = (id: string): string => SEALS.find((x) => x.id === id)?.name ?? '';
  return {
    pick: (id) => { if (performance.now() - shownAt < 700) return false; const r = sim().world.pickSeal(id); if (!r.ok) { ui.snd('error'); msg(r.reason, 'bad'); return; } ui.snd('stamp'); msg(`渊印·${name(id)} 已换上`, 'good'); if (picked && !sim().world.seals().offer.length) { picked(); return false; } shownAt = performance.now(); return; },
    wear: (id) => { const s = sim(), x = s.world.seals().list.find((q) => q.def.id === id); if (!x || x.on) return; if (!x.owned) { ui.snd('error'); msg(gateText(s), 'info'); return; } const r = s.world.wearSeal(id); ui.snd(r.ok ? 'confirm' : 'error'); if (!r.ok) msg(r.reason, 'bad'); },
  };
}
export function sealsView(ui: Ui, sim: () => Sim, msg: Msg): View {
  return { id: 'seals', title: '渊印', kind: 'full', first: '.s3b,.slb.use,.slb', open: sealsShown, render: () => sealsHtml(sim()), act: sealActs(ui, sim, msg, () => ui.closeAll()),
    hints: () => (sim().world.seals().offer.length ? [['ok', '选这枚'], ['back', '稍后在功法里选']] : [['ok', '换上'], ['back', '返回']]) };
}
