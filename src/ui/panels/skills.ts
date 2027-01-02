import { SLOT_CATS, type ClassId, type SkillDef } from '../../data/types';
import { DB } from '../../data/registry';
import { cooldownOf, DAO, sixOf, skillDef, skillsOf } from '../../sim/hero';
import { FORMS } from '../../sim/might';
import { REALM_NAMES } from '../../sim/world_api';
import type { Sim } from '../../sim/sim';
import { btn, type Ui, type View } from '../core';
import { num } from '../dom';
import { glyph } from '../glyph';
import { hex, icon, passiveIcon, skillIcon } from '../icons';

export const SLOT_ACT = ['primary', 'core', 'ultimate', 'dodge'] as const;
export const CAT: Record<SkillDef['category'], string> = { primary: '普攻', core: '战技', ultimate: '绝技', mobility: '闪避' };
type Msg = (t: string, tone: 'info' | 'good' | 'bad') => void;
/** 满级后的道行只报总数 */
const dao = (s: Sim): string => { const n = s.hero.paragonLevel; return n ? `<p class="daol">道行 <b>${num(n)}</b> 重　伤害 +${(DAO.damage * n * 100).toFixed(1)}%　气血 +${(DAO.life * n * 100).toFixed(1)}%</p>` : ''; };

/** 化境是什么、怎么更快攒：一行说完 */
const HOW: Record<ClassId, string> = { sword: '红圈将落再闪，识破后马上接战技或绝技，一次注一大截', talisman: '先冻住再用火连碎三只以上，或碎落单的精英、头目，一次注一大截', monk: '开金身挨够了再按一次战技还回去，一次注一大截' };
const form = (s: Sim): string => { const h = s.hero, F = FORMS[h.cls]; return F ? `<p class="fml"><b>化境·${F.name}</b>${s.might.gauge.over < 0 ? '六级解锁。' : ''}气势三级后注满量表外圈就变身几秒，四招全换。${HOW[h.cls]}</p>` : ''; };
export function skillsView(ui: Ui, sim: () => Sim, msg: Msg): View {
  /** 一页看完：上面四招，下面本命六重 */
  function skills(s: Sim): string {
    const h = s.hero, when = (d: SkillDef): string => { const cd = cooldownOf(s, d.id), n = skillDef(s, d.id).charges ?? 1; return h.level < d.unlock ? `${d.unlock} 级习得` : d.category === 'ultimate' ? '能量满了可放' : cd ? `${cd.toFixed(1)} 秒一次${n > 1 ? `，可存 ${n} 次` : ''}` : '随时可放'; };
    const four = SLOT_CATS.map((c, i) => { const d = skillsOf(h.cls).find((x) => x.category === c); if (!d) return ''; const f = skillDef(s, d.id); return `<div class="k4${h.level >= d.unlock ? '' : ' lock'}" style="--c:${hex(d.color)}" data-nav data-k="k4_${i}"><span class="ic">${skillIcon(d)}</span><div class="kh">${glyph(SLOT_ACT[i]!)}<small>${CAT[c]}</small></div><h3>${d.name}</h3><p>${f.desc(f)}</p><em>${when(d)}</em></div>`; }).join('');
    const six = sixOf(h.cls).map((p) => `<div class="k6${h.level >= p.unlock ? ' on' : ''}" data-nav data-k="${p.id}"><span class="ic">${passiveIcon(p.id, p.icon, p.name, 0xe0b860)}</span><b>${p.name}</b><small>${h.level >= p.unlock ? '已点亮' : `${p.unlock} 级自动点亮`}</small><p>${p.desc}</p></div>`).join('');
    return `<div class="fn"><div class="four">${four}</div><h5>本命六重<small>到级自动点亮，不用选</small></h5><div class="six">${six}</div>${form(s)}${dao(s)}</div>`;
  }
  function realms(s: Sim): string {
    const h = s.hero, t = s.world.trial(); const l = REALM_NAMES.map((n, i) => { const r = DB.realms.get(String(i)); return { n, i, lv: r?.level ?? (i ? i * 10 : 1), d: r?.desc ?? (i ? '' : '入门。气在身，不在天。') }; });
    return `<div class="rlm"><div class="path" data-scroll="rl">${l.map((r) => `<div class="rn${r.i === h.realm ? ' cur' : r.i < h.realm ? ' past' : ''}"><i>${r.n[0]}</i><div><b>${r.n}</b><small>${r.lv} 级</small><p>${r.d}</p></div></div>`).join('')}</div><div class="tri">${icon('ta_storm', '#a8c8ff')}${t ? `<h3>${t.realm.name}之劫</h3><p>劫云落雷九十秒，心魔化你的模样来问你。撑过去，境界便是你的；撑不过，改日再来，不伤分毫。</p><p class="ds">${t.realm.desc}</p>${btn('trial', '引动天劫<small>按住</small>', { c: 'red', hold: 800, dis: t.locked ?? t.bar })}${!t.locked && t.bar ? `<small class="why">${t.bar}</small>` : ''}` : '<h3>已至大乘</h3><p>天上已经没有天了。剩下的路叫道行，每一步都算数。</p>'}</div></div>`;
  }
  const v: View = { id: 'skills', title: '功法', kind: 'full', ribbon: true, tab: 'skills', first: '.k4,.slb,.rn.cur', tabs: () => [{ id: 'skills', name: '四招' }, { id: 'realm', name: '境界', badge: !!sim().world.trial() && !sim().world.trial()!.locked }],
    render: () => { const s = sim(); return v.tab === 'realm' ? realms(s) : skills(s); },
    act: { trial: () => { const r = sim().world.startTrial(); if (r.ok) ui.closeAll(); else msg(r.reason, 'bad'); } },
    hints: () => (v.tab === 'skills' ? [['sub', '换页'], ['tab', '换面板'], ['back', '返回']] : [['ok', '确认'], ['sub', '换页'], ['back', '返回']]) };
  return v;
}
