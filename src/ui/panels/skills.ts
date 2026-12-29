import type { ParagonDef, PassiveDef, SkillDef } from '../../data/types';
import { DB, need } from '../../data/registry';
import { MAX_LEVEL } from '../../data/curves';
import { cooldownOf, costOf, isUnlocked, resourceInfo, setPassive, setRune, setSlot, skillDef } from '../../sim/hero';
import { PARAGON_GROUPS, paragonPoints, resetParagon, spendParagon } from '../../sim/crafting';
import { passiveSlots, REALM_NAMES } from '../../sim/world_api';
import type { Sim } from '../../sim/sim';
import { btn, type Ui, type View } from '../core';
import { cn, num } from '../dom';
import { glyph } from '../glyph';
import { hex, icon, passiveIcon, runeIcon, skillIcon } from '../icons';
import { fmtStat, tagName } from '../statname';
import { hitHtml } from '../tooltip';

export const SLOT_ACT = ['primary', 'core', 'skill1', 'skill2', 'skill3', 'skill4'] as const;
const CAT: Record<SkillDef['category'], string> = { primary: '主攻', core: '核心', free: '自由', ultimate: '大招' }; const CAT_ORDER = ['primary', 'core', 'free', 'ultimate'] as const;
const fits = (d: SkillDef, i: number): boolean => (d.category === 'primary' ? i === 0 : i !== 0);
type Msg = (t: string, tone: 'info' | 'good' | 'bad') => void;

export function skillsView(ui: Ui, sim: () => Sim, msg: Msg): View {
  let sel = '', psel = 0; const mine = (s: Sim): SkillDef[] => [...DB.skills.values()].filter((d) => d.cls === s.hero.cls).sort((a, b) => a.unlock - b.unlock);
  const bar = (s: Sim): string => `<div class="sbar">${s.hero.slots.map((l, i) => { const d = l && DB.skills.get(l.skill); return `<button class="ss${d && d.id === sel ? ' on' : ''}" data-act="slot:${i}" data-alt="clear:${i}"${d ? ` data-tip="skill:${d.id}"` : ''}><span class="ic">${d ? skillIcon(d) : ''}</span>${glyph(SLOT_ACT[i]!)}<small>${d ? d.name : '空'}</small></button>`; }).join('')}</div>`;
  function skills(s: Sim): string {
    const l = mine(s), h = s.hero; if (!DB.skills.has(sel) || need(DB.skills, sel).cls !== h.cls) sel = h.slots[1]?.skill ?? h.slots[0]?.skill ?? l[0]?.id ?? ''; const cur = need(DB.skills, sel), open = isUnlocked(s, sel), d = skillDef(s, sel), cd = cooldownOf(s, sel), co = Math.round(costOf(s, sel)), at = h.slots.findIndex((x) => x?.skill === sel);
    const list = CAT_ORDER.map((c) => { const g = l.filter((x) => x.category === c); return g.length ? `<h5>${CAT[c]}</h5><div class="cards">${g.map((x) => { const ok = h.level >= x.unlock, i = h.slots.findIndex((q) => q?.skill === x.id), r = x.runes.find((q) => q.id === h.runes[x.id]); return `<button class="sc${x.id === sel ? ' on' : ''}${ok ? '' : ' lock'}" data-act="sel:${x.id}" data-k="sk_${x.id}"><span class="ic">${skillIcon(x)}</span><span class="nm"><b>${x.name}</b><small>${ok ? (r ? `符·${r.name}` : '未附符纹') : `${x.unlock} 级习得`}</small></span>${i >= 0 ? glyph(SLOT_ACT[i]!, 'eq') : ''}</button>`; }).join('')}</div>` : ''; }).join('');
    const runes = cur.runes.map((r) => { const ok = h.level >= r.unlock && open, on = h.runes[sel] === r.id; return `<button class="ru${on ? ' on' : ''}${ok ? '' : ' lock'}" data-act="rune:${r.id}"><span class="ic">${runeIcon(sel, r.id, r.name)}</span><span><b>${r.name}</b>${ok ? '' : `<em>${r.unlock} 级参悟</em>`}<p>${r.desc}</p></span></button>`; }).join('');
    return `<div class="skl"><div class="lst" data-scroll="lst">${bar(s)}${list}</div><div class="det" data-scroll="det"><div class="dh"><span class="ic" style="--c:${hex(cur.color)}">${skillIcon(cur)}</span><div><h3>${cur.name}</h3><p class="fl">${cur.flavor ?? ''}</p><p class="tags"><i>${CAT[cur.category]}</i>${cur.tags.filter((t) => t !== cur.category).map((t) => `<i>${tagName(t)}</i>`).join('')}</p></div></div>
<div class="nums">${co ? `<span><small>消耗</small><b>${co}</b>${resourceInfo(cur.cls).name}</span>` : ''}${d.gain ? `<span><small>命中得</small><b>${d.gain}</b>${resourceInfo(cur.cls).name}</span>` : ''}${cd ? `<span><small>冷却</small><b>${cd.toFixed(1)}</b>秒</span>` : ''}${(d.charges ?? 1) > 1 ? `<span><small>充能</small><b>${d.charges}</b>次</span>` : ''}${d.range > 1 && d.targeting !== 'self' ? `<span><small>距离</small><b>${d.range}</b>米</span>` : ''}</div><p class="ds">${d.desc(d)}</p>${hitHtml(s, sel)}
<div class="asg">${open ? `<span>装入</span>${SLOT_ACT.map((a, i) => (fits(cur, i) ? `<button class="ak${at === i ? ' on' : ''}" data-act="asg:${i}">${glyph(a)}</button>` : '')).join('')}` : `<span class="req">${cur.unlock} 级习得</span>`}</div><h5>符纹<small>同时附一枚，随时可换</small></h5><div class="runes">${runes}</div></div></div>`;
  }
  function passives(s: Sim): string {
    const h = s.hero, all = [...DB.passives.values()].filter((p) => p.cls === h.cls && !p.id.endsWith('_innate')).sort((a, b) => a.unlock - b.unlock), inn = DB.passives.get(h.cls + '_innate'), n = passiveSlots(h.realm); const ic = (p: PassiveDef): string => passiveIcon(p.id, p.icon, p.name, resourceInfo(h.cls).color);
    return `<div class="psv"><div class="ptop">${inn ? `<div class="inn" data-tip="passive:${inn.id}"><span class="ic">${ic(inn)}</span><b>${inn.name}</b><small>本命</small></div>` : ''}${h.passives.map((id, i) => { const p = id ? DB.passives.get(id) : undefined, ok = i < n; return `<button class="ps${psel === i ? ' on' : ''}${ok ? '' : ' lock'}" data-act="pslot:${i}" data-alt="pclear:${i}"${p ? ` data-tip="passive:${p.id}"` : ''}><span class="ic">${p ? ic(p) : ''}</span><b>${p?.name ?? (ok ? '空位' : REALM_NAMES[i] + '开启')}</b></button>`; }).join('')}</div>
<div class="plist" data-scroll="pl">${all.length ? all.map((p) => { const ok = h.level >= p.unlock, i = h.passives.indexOf(p.id); return `<button class="pc${i >= 0 ? ' on' : ''}${ok ? '' : ' lock'}" data-act="pas:${p.id}"><span class="ic">${ic(p)}</span><span><b>${p.name}</b>${ok ? '' : `<em>${p.unlock} 级领悟</em>`}<p>${p.desc}</p></span></button>`; }).join('') : '<p class="empty">心法尚未传下。</p>'}</div></div>`;
  }
  function realms(s: Sim): string {
    const h = s.hero, t = s.world.trial(); const l = REALM_NAMES.map((n, i) => { const r = DB.realms.get(String(i)); return { n, i, lv: r?.level ?? (i ? i * 10 : 1), d: r?.desc ?? (i ? '' : '入门。气在身，不在天。') }; });
    return `<div class="rlm"><div class="path" data-scroll="rl">${l.map((r) => `<div class="rn${r.i === h.realm ? ' cur' : r.i < h.realm ? ' past' : ''}"><i>${r.n[0]}</i><div><b>${r.n}</b><small>${r.lv} 级</small><p>${r.d}</p></div>${r.i < 4 ? `<em>第${cn(r.i + 1)}心法位</em>` : ''}</div>`).join('')}</div><div class="tri">${icon('ta_storm', '#a8c8ff')}${t ? `<h3>${t.realm.name}之劫</h3><p>劫云落雷九十秒，心魔化你的模样来问你。撑过去，境界便是你的；撑不过，改日再来，不伤分毫。</p><p class="ds">${t.realm.desc}</p>${btn('trial', '引动天劫', { c: 'red', hold: 800, dis: t.locked })}` : '<h3>已至大乘</h3><p>天上已经没有天了。剩下的路叫道行，每一步都算数。</p>'}</div></div>`;
  }
  const v: View = { id: 'skills', title: '功法', kind: 'full', ribbon: true, tab: 'skills', first: '.sc.on,.pc,.ps', tabs: () => [{ id: 'skills', name: '招式' }, { id: 'passives', name: '心法' }, { id: 'realm', name: '境界', badge: !!sim().world.trial() && !sim().world.trial()!.locked }],
    render: () => { const s = sim(); return v.tab === 'passives' ? passives(s) : v.tab === 'realm' ? realms(s) : skills(s); },
    act: {
      sel: (id) => { sel = id; if (ui.input.device !== 'pad' && !document.body.dataset.keynav) return; ui.refresh(); ui.focus('[data-act^="asg:"]'); return false; }, slot: (i) => { const l = sim().hero.slots[Number(i)]; if (l) sel = l.skill; else msg('先在下方选一门招式，再装入此位', 'info'); }, clear: (i) => { if (Number(i) > 0) setSlot(sim(), Number(i), null); }, asg: (i) => { const s = sim(), n = Number(i); if (s.hero.slots[n]?.skill === sel) { if (n) setSlot(s, n, null); } else { setSlot(s, n, sel); ui.snd('confirm'); } },
      rune: (r) => { const s = sim(), d = DB.skills.get(sel)?.runes.find((x) => x.id === r); if (!d || !isUnlocked(s, sel)) return; if (s.hero.level < d.unlock) { ui.snd('error'); msg(`${d.unlock} 级参悟`, 'bad'); return; } setRune(s, sel, s.hero.runes[sel] === r ? null : r); ui.snd('confirm'); },
      pslot: (i) => { if (Number(i) < passiveSlots(sim().hero.realm)) psel = Number(i); else { ui.snd('error'); msg(`突破至${REALM_NAMES[Number(i)]}后开启`, 'bad'); } }, pclear: (i) => { setPassive(sim(), Number(i), null); }, pas: (id) => { const s = sim(), h = s.hero, p = DB.passives.get(id)!; if (h.level < p.unlock) { ui.snd('error'); return; } const at = h.passives.indexOf(id); if (at >= 0) { setPassive(s, at, null); return; } const n = passiveSlots(h.realm), free = h.passives.findIndex((x, i) => !x && i < n); setPassive(s, h.passives[psel] && free >= 0 ? free : Math.min(psel, n - 1), id); ui.snd('confirm'); },
      trial: () => { const r = sim().world.startTrial(); if (r.ok) ui.closeAll(); else msg(r.reason, 'bad'); },
    },
    hints: () => (v.tab === 'skills' ? [['ok', '选择／附符'], ['alt', '清空招式位'], ['sub', '换页'], ['tab', '换面板'], ['back', '返回']] : [['ok', '确认'], ['sub', '换页'], ['back', '返回']]) };
  return v;
}
const GROUP: Record<ParagonDef['group'], [string, string]> = { offense: ['攻', '杀伐'], defense: ['守', '守御'], utility: ['行', '行走'], resource: ['养', '周天'] };
export function paragonView(ui: Ui, sim: () => Sim): View {
  return { id: 'paragon', title: '道行', kind: 'full', ribbon: true,
    render() { const s = sim(), h = s.hero, open = h.level >= MAX_LEVEL || h.paragonLevel > 0, nd = 40000 * Math.pow(1.03, h.paragonLevel); return `<div class="dao"><div class="dtop"><h3>道行 <b>${num(h.paragonLevel)}</b> 重</h3>${open ? `<div class="xb"><i style="width:${Math.min(100, (h.paragonXp / nd) * 100)}%"></i></div><small>${num(h.paragonXp)} / ${num(nd)}</small>` : `<p>${MAX_LEVEL} 级后，经验不再长境界，改长道行。四系轮流得点，随时可以重新分配。</p>`}</div><div class="dcols">${PARAGON_GROUPS.map((g) => { const p = paragonPoints(s, g); return `<section class="dc g-${g}"><header><i>${GROUP[g][0]}</i><h4>${GROUP[g][1]}</h4><span class="${p.free ? 'free' : ''}">余 ${p.free} 点</span></header>${[...DB.paragon.values()].filter((x) => x.group === g).map((x) => { const n = h.paragon[x.id] ?? 0; return `<button class="dp${p.free && n < x.max ? '' : ' off'}" data-act="add:${x.id}" data-alt="add10:${x.id}"><b>${x.name}</b><span>${x.text.replace('{v}', fmtStat(x.stat, x.per * n, x.kind))}</span><em>${n}${x.max < 9999 ? `/${x.max}` : ''}</em><small>每点 ${fmtStat(x.stat, x.per, x.kind)}</small></button>`; }).join('')}<div class="rs">${btn('reset:' + g, '重置此系', { c: 'sm', dis: p.free === p.total ? '尚未投入' : null })}</div></section>`; }).join('')}</div></div>`; },
    act: { add: (id) => { const r = spendParagon(sim(), id); ui.snd(r.ok ? 'confirm' : 'error'); }, add10: (id) => { const r = spendParagon(sim(), id, 10); ui.snd(r.ok ? 'confirm' : 'error'); }, reset: (g) => { resetParagon(sim(), g as ParagonDef['group']); } }, hints: () => [['ok', '投入 1 点'], ['alt', '投入 10 点'], ['tab', '换面板'], ['back', '返回']] };
}
