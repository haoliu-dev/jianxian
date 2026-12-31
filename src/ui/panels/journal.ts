import { DB } from '../../data/registry';
import { xpNeed } from '../../data/curves';
import type { QuestDef } from '../../data/types';
import type { QuestView } from '../../sim/world_api';
import type { Sim } from '../../sim/sim';
import { btn, type Ui, type View } from '../core';
import { caseBoard } from './cases';
import type { GlyphId } from '../glyph';
import { mmss, num } from '../dom';

const KIND: Record<QuestDef['kind'], string> = { main: '主线', side: '支线' };
export function rewardText(s: Sim, d: QuestDef): string { const r = d.rewards, lv = s.hero.level, k = r.scaled; return [r.xp ? `修为 ${num(k ? r.xp * xpNeed(lv) : r.xp)}` : '', r.ember ? `余烬 ${num(r.ember)}` : '', r.item ? (r.item === 'legendary' ? '仙器一件' : '宝品一件') : ''].filter(Boolean).join('　'); }
export function questsView(ui: Ui, sim: () => Sim): View {
  let sel = '', kase = ''; const B = caseBoard(ui, sim, () => ui.refresh()); const v: View = { id: 'quests', title: '任务', kind: 'full', ribbon: true, tab: 'now', first: '.ql.on,.ql,button.cs-go,.cso', tabs: () => [{ id: 'now', name: '在办' }, { id: 'case', name: '谜案', badge: sim().world.cases().some((c) => c.state === 'ready') }, { id: 'done', name: '了结' }],
    /* 从人物那里来：直接翻到那一桩，开始指认 */ open(arg) { B.reset(); if (arg?.startsWith('case:')) { v.tab = 'case'; kase = arg.slice(5); B.act.point!(kase); } else if (v.tab === 'case' && !sim().world.cases().length) v.tab = 'now'; },
    render() {
      if (v.tab === 'case') { const L = sim().world.cases(); if (!L.some((c) => c.def.id === kase)) kase = (L.find((c) => c.state === 'ready') ?? L.at(-1))?.def.id ?? ''; return `${L.length > 1 && !B.picking() ? `<div class="cs-l">${L.map((c) => `<button class="btn sm${c.def.id === kase ? ' pri' : ''}" data-act="kase:${c.def.id}">${c.def.name}</button>`).join('')}</div>` : ''}${B.html(kase)}`; }
      const s = sim(), done = v.tab === 'done', l = s.world.quests().filter((q) => q.done === done), tr = s.world.tracked(); if (!l.some((q) => q.def.id === sel)) sel = l.find((q) => q.def.id === tr)?.def.id ?? l[0]?.def.id ?? ''; const cur = l.find((q) => q.def.id === sel);
      const list = (['main', 'side'] as const).map((k) => { const g = l.filter((q) => q.def.kind === k); return g.length ? `<h5>${KIND[k]}</h5>${g.map((q) => `<button class="ql${q.def.id === sel ? ' on' : ''} k-${k}" data-act="sel:${q.def.id}" data-k="q_${q.def.id}"><b>${q.def.name}</b><small>${done ? '已了结' : prog(q)}</small>${q.def.id === tr && !done ? '<i class="tk"></i>' : ''}</button>`).join('')}` : ''; }).join('');
      return `<div class="jr"><div class="jl" data-scroll="jl">${list || `<p class="empty">${done ? '还没有了结的事。' : '眼下没有要办的事。去镇上问问。'}</p>`}</div><div class="paper" data-scroll="jp">${cur ? page(s, cur, tr) : '<p class="none">一页白纸。</p>'}</div></div>`;
    },
    /* 指认时只剩左右选、定、返回：不许一滑手翻到别的页 */ key: (k) => v.tab === 'case' && (k === 'back' ? B.back() : B.picking() && !['left', 'right', 'ok', 'okUp', 'start'].includes(k)),
    act: { ...B.act, kase: (id) => { kase = id; }, sel: (id) => { sel = id; }, track: (id) => { sim().world.track(id); ui.snd('stamp'); }, map: () => { ui.open('map'); return false; } }, hints: () => v.tab === 'case' ? [...(sim().world.cases().some((c) => c.def.id === kase && c.state === 'ready') ? [['ok', '指认'] as [GlyphId, string]] : []), ...(B.picking() ? [] : [['sub', '换页'] as [GlyphId, string]]), ['back', '返回']] : [['ok', '选择／追踪'], ['sub', '换页'], ['tab', '换面板'], ['back', '返回']] }; return v;
}
const prog = (q: QuestView): string => (q.goal > 1 ? `${q.text}　${q.progress}/${q.goal}` : q.text);
function page(s: Sim, q: QuestView, tr: string | null): string { const d = q.def; return `<span class="seal">${KIND[d.kind]}</span><h3>${d.name}</h3><p class="qd">${d.desc}</p>${q.done && 'found' in d && d.found ? `<p class="fd"><b>查到</b>${d.found}</p>` : ''}<ol>${d.steps.slice(0, q.done ? undefined : q.step + 1).map((x, i) => { const ok = q.done || i < q.step; return `<li class="${ok ? 'ok' : 'now'}">${x.text}${!ok && q.goal > 1 ? `<b>${q.progress}/${q.goal}</b>` : ''}${!ok && q.timeLeft !== undefined ? `<b>${mmss(q.timeLeft)}</b>` : ''}${x.area && !ok ? `<small>${DB.areaTexts.get(x.area)?.name ?? ''}</small>` : ''}</li>`; }).join('')}</ol>${rewardText(s, d) ? `<p class="rw">酬　${rewardText(s, d)}</p>` : ''}${q.done ? '<span class="stamp">了结</span>' : `<div class="btns">${btn('track:' + d.id, d.id === tr ? '正在追踪' : '追踪', { c: 'ink', dis: d.id === tr ? '已在追踪' : null })}${btn('map', '看舆图', { c: 'ink' })}</div>`}`; }

