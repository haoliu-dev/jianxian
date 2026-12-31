import { DB } from '../../data/registry';
import type { CaseView } from '../../sim/world_api';
import type { Sim } from '../../sim/sim';
import type { Ui } from '../core';
import { esc } from '../dom';
import { glyph } from '../glyph';

export const scrollArt = (a: string): string => `${import.meta.env.BASE_URL}assets/scroll/${a}.webp`;
const PIN = [[18, 9.7], [50, 9.7], [82, 9.7]] as const;
/** 案卷板：一个问题，三张物证，红线相连；三张齐了由玩家指认。 */
export function caseBoard(ui: Ui, sim: () => Sim, redraw: () => void): { html(id: string): string; act: Record<string, (a: string) => void | boolean>; back(): boolean; picking(): boolean; reset(): void } {
  let pick = '', wrong: { id: string; who: string; text: string } | null = null; const view = (id: string): CaseView | undefined => sim().world.cases().find((c) => c.def.id === id);
  return {
    html(id) {
      const c = view(id); if (!c) return '<div class="cs-b"><p class="cs-e">还没有案卷。岔路上、精英身上，留心胸口那点火。</p></div>'; const d = c.def, on = (i: number): boolean => c.found.includes(d.clues[i]?.id ?? '');
      if (pick === id && c.state === 'ready') return `<div class="cs-b pk"><h2>${d.blank}</h2><div class="cs-o">${d.options.map((o) => `<button class="cso${wrong?.id === o.id ? ' no' : ''}" data-act="accuse:${id}/${o.id}" data-k="o_${o.id}"><i>${esc(o.mark)}</i><span>${esc(o.text)}</span></button>`).join('')}</div><p class="cs-w">${wrong ? `<b>${esc(wrong.who)}</b>${esc(wrong.text)}` : '&nbsp;'}</p><div class="cs-h"><h4>你手里的线索</h4>${d.clues.map((k) => `<div><img src="${scrollArt(k.art)}" alt="" onerror="this.remove()"><p>${esc(k.text)}</p></div>`).join('')}</div><button class="btn sm nonav kbmonly cs-x" data-act="unpick">先不指认</button></div>`;
      const line = [0, 1].map((i) => { const [a, y] = PIN[i]!, [b] = PIN[i + 1]!; return `<path class="${on(i) && on(i + 1) ? 'on' : ''}" d="M${a} ${y}Q${(a + b) / 2} ${y + 5} ${b} ${y}"/>`; }).join('');
      const card = d.clues.map((k, i) => { const h = on(i); return `<div class="csc${h ? '' : ' em'} t${i}">${h ? `<div class="im"><img src="${scrollArt(k.art)}" alt="" onerror="this.closest('.csc').classList.add('noart')"></div><p>${esc(k.text)}</p>` : `<div class="im">？</div><p>${DB.areaTexts.get(k.area)?.name ?? ''}还有一条</p>`}</div>`; }).join('');
      const A = d.options.find((o) => o.id === d.answer); return `<div class="cs-b"><h2>${d.name}？</h2><svg viewBox="0 0 100 45" preserveAspectRatio="none">${line}</svg><div class="cs-c">${card}</div>${c.state === 'open' ? `<div class="cs-go off">线索 ${c.found.length} / ${d.clues.length}　齐了便可指认</div>` : c.state === 'ready' ? `<button class="cs-go" data-act="point:${id}">${glyph('ok', 'padonly')}指认</button>` : `<div class="cs-go done">${d.blank.replace('——', '')}${A?.text ?? ''}</div>${'found' in d && d.found ? `<p class="cs-f">${d.found}</p>` : ''}`}</div>`;
    },
    act: { unpick: () => { pick = ''; wrong = null; }, point: (id) => { pick = id; wrong = null; }, accuse: (a) => { const [id, o] = a.split('/') as [string, string], r = sim().world.accuse(id, o); if (r.right) { pick = ''; wrong = null; ui.snd('stamp'); ui.closeAll(); return false; } ui.snd('error'); wrong = { id: o, who: DB.npcs.get(r.who)?.name ?? r.who, text: r.text }; return; } },
    back() { if (!pick) return false; pick = ''; wrong = null; redraw(); return true; }, picking: () => !!pick, reset() { pick = ''; wrong = null; },
  };
}
