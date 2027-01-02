import { KEY_COLOR, KEY_ZH, MAX_RANK, PART_OF, rankK, RANK_ZH } from '../../data/charms';
import { armorDR, xpNeed } from '../../data/curves';
import { attrName } from '../../data/attrs';
import { artOf, attrsOf, capOf, GEAR } from '../../data/gear';
import { DB } from '../../data/registry';
import { SLOT_CATS, SLOT_NAME, type SkillCategory, type SlotId } from '../../data/types';
import { temperAll, temperAllView, temperWhy } from '../../sim/crafting';
import { rankOf, SLOT, wornOf } from '../../sim/hero';
import { evaluate } from '../../sim/itemeval';
import { charmView, seenCharm, wearCharm } from '../../sim/scrolls';
import { CLASS_ZH, switchOpen } from '../../sim/switch';
import { REALM_NAMES } from '../../sim/world_api';
import type { Sim } from '../../sim/sim';
import { btn, type Ui, type View } from '../core';
import { big, esc, num, pct, pctDiff } from '../dom';
import { glyph, type GlyphId } from '../glyph';
import { charmIcon, gearIcon, hex, matIcon } from '../icons';
import { riftButton } from './rift';
import { SLOT_ACT } from './skills';

type Msg = (t: string, tone: 'info' | 'good' | 'bad') => void;
const SIDES: [SlotId[], SlotId[]] = [['weapon', 'offhand', 'head'], ['boots', 'chest', 'amulet']];
const dots = (n: number): string => `<i class="rk" aria-label="${RANK_ZH[n] ?? ''}">${Array.from({ length: MAX_RANK }, (_, i) => `<u${i < n ? ' class="f"' : ''}></u>`).join('')}</i>`;

/** 自己的底子：点开伤害、坚韧那一格才看 */
function statRows(s: Sim): string {
  const S = s.player.stats, row = (n: string, v: string): string => `<li><span>${n}</span><b>${v}</b></li>`;
  return `<ul class="pstat">${row('攻击', '+' + pct(S.get('damage')))}${row('气血', num(s.player.maxLife))}${row('护甲减伤', pct(armorDR(S.get('armor'), s.hero.level)))}${row('暴击率', pct(S.get('critChance')))}${row('暴击伤害', '+' + pct(S.get('critDamage')))}${row('攻速', '+' + pct(S.get('attackSpeed') - 1))}${row('冷却', '−' + pct(S.get('cooldown')))}${row('聚势', '+' + pct(S.get('momentumGain')))}${row(attrName('mastery', s.hero.cls), '+' + pct(S.get('mastery')))}${row('移速', S.get('moveSpeed').toFixed(1) + ' 米/秒')}</ul>`;
}
/** 一件：强化、样子、三条属性。条越满越接近这一级的上限 */
function gear(s: Sim, slot: SlotId): string {
  const h = s.hero, g = h.gear[slot], best = h.stats.rift_best ?? 0, art = artOf(slot, h.cls, h.realm), G = GEAR[slot];
  return `<div class="pg" data-tip="t:${SLOT_NAME[slot]}　强化涨${G.base}，现在 +${Math.round(g.temper * G.temper * 100)}%。更高的灵卷会自己附上，条满就是这一级的上限"><span class="ic">${gearIcon(slot, h.cls, h.realm)}</span><div><h4>${art.name}<b>+${g.temper}</b></h4><ul>${attrsOf(slot).map((a, i) => { const v = g.attrs[i]!, k = Math.min(1, v / capOf(slot, a, h.level, best)); return `<li${k > 0.985 ? ' class="top"' : ''} style="--k:${k.toFixed(3)}"><span>${attrName(a, h.cls)}</span><b>${pct(v, v < 0.1 ? 1 : 0)}</b></li>`; }).join('')}</ul></div></div>`;
}

/**
 * 人物：一屏看完。中间是人，两边六件，下面四个键各戴着哪张特效，最底下是强化、入秘境、换人。
 * 平时不用来：属性卷自己附，新特效在战斗里一键就换；来这儿是想换打法。
 */
export function personView(ui: Ui, sim: () => Sim, doll: () => string, msg: Msg): View {
  let key: SkillCategory | null = null, me = false; const shown = { d: 0, t: 0, e: 0 }; let last: typeof shown | null = null;
  const say = (r: { ok: boolean; reason?: string }, snd: 'equip' | 'stamp'): boolean => { ui.snd(r.ok ? snd : 'error'); if (!r.ok) msg(r.reason ?? '', 'bad'); return r.ok; };
  const forge = (): void => { say(temperAll(sim()), 'stamp'); };
  const leave = (): void => { const k = key; if (!k) return; for (const r of charmView(sim(), k)) seenCharm(sim(), r.def.id); key = null; ui.refresh(); ui.focus(`[data-k="ch_${k}"]`); ui.hints(); };
  /** 四键：大图标写着键位，点开换 */
  function keys(s: Sim): string {
    const h = s.hero, W = wornOf(h); return `<div class="pks">${SLOT_CATS.map((k, i) => {
      const l = charmView(s, k), on = l.find((r) => r.def.id === W[k])!, own = l.filter((r) => r.rank).length, news = l.some((r) => r.fresh), shut = !h.slots[SLOT[k]];
      return `<button class="pk${shut ? ' lock' : ''}" style="--c:${hex(KEY_COLOR[k])}" data-act="key:${k}" data-k="ch_${k}"><span class="ic">${charmIcon(on.def)}</span><span class="tx"><small>${glyph(SLOT_ACT[i]!)}${KEY_ZH[k]}<em>${own}/${l.length}</em></small><b>${on.def.name}<em class="tg">${on.def.tag}</em></b>${dots(on.rank)}</span><p>${on.def.text}</p>${news ? '<i class="bd"></i>' : ''}</button>`;
    }).join('')}</div>`;
  }
  /** 某键三张摊开 */
  function picker(s: Sim, k: SkillCategory): string {
    const i = SLOT[k]; return `<div class="ppick" style="--c:${hex(KEY_COLOR[k])}"><h3>${glyph(SLOT_ACT[i]!)}${KEY_ZH[k]}<small>附在${SLOT_NAME[PART_OF[k]]}上，同时只用一张，随时可换</small></h3><div class="pcs">${charmView(s, k).map((r) => `<button class="pc${r.on ? ' on' : ''}${r.rank ? '' : ' lock'}" data-act="wear:${r.def.id}" data-k="pc_${r.def.id}"><span class="ic">${charmIcon(r.def)}</span><b>${r.def.name}<em class="tg">${r.def.tag}</em></b>${dots(r.rank)}<p>${r.def.text}</p><em>${r.on ? '戴着' : r.rank ? (r.fresh ? '新得，换上试试' : '换上') : '还没得到'}</em>${r.rank > 1 ? `<small>${RANK_ZH[r.rank]}，强了 ${Math.round((rankK(r.rank) - 1) * 100)}%</small>` : r.rank ? '' : '<small>精英、头目、守关都可能掉</small>'}</button>`).join('')}</div>${btn('shut', '返回', { c: 'sm' })}</div>`;
  }
  function bar(s: Sim): string {
    const t = temperAllView(s), B = (act: string, g: GlyphId, name: string, sub: string, off: boolean): string => `<button class="bgo${off ? ' off' : ''}" data-act="${act}">${glyph(g, 'padonly')}<span><b>${name}</b><small>${sub}</small></span></button>`;
    return `<div class="pbar"><div class="embr">${matIcon('ember')}<span><b data-n="e">${num(shown.e)}</b><small>余烬</small></span></div>${t.count ? B('forge', 'subR', `一键强化 ${t.count} 级`, `花余烬 ${num(t.ember)}　${pctDiff('伤害', t.damage)}　${pctDiff('坚韧', t.toughness)}`, false) : B('forge', 'subR', '一键强化', temperWhy(s), true)}${riftButton(s)}${switchOpen(s.hero) ? B('swap', 'cmp', '换人', '六件与强化三派共用', false) : ''}</div>`;
  }
  return {
    id: 'char', title: '人物', kind: 'full', ribbon: true, first: '.pk', badge: () => sim().hero.fresh.some((id) => SLOT_CATS.some((k) => charmView(sim(), k).some((r) => r.def.id === id))),
    open(arg) { key = SLOT_CATS.includes(arg as SkillCategory) ? (arg as SkillCategory) : null; me = false; last = null; },
    render() {
      const s = sim(), h = s.hero, E = evaluate(s), now = { d: E.damage, t: E.toughness, e: h.ember }; if (!last) Object.assign(shown, now); last = now; const col = (l: SlotId[]): string => `<div class="pcol">${l.map((x) => gear(s, x)).join('')}</div>`;
      return `<div class="person">${col(SIDES[0])}<div class="pfig"><div class="who"><h3>${esc(h.name)}</h3><p>${CLASS_ZH[h.cls]}　${DB.realms.get(String(h.realm))?.name ?? REALM_NAMES[h.realm] ?? ''}　${h.level} 级</p><div class="xb"><i style="width:${Math.min(100, (h.xp / xpNeed(h.level)) * 100)}%"></i></div></div><div class="fig">${doll()}</div>${me ? statRows(s) : ''}<button class="pwr" data-act="me"><span><small>伤害</small><b data-n="d">${big(shown.d)}</b></span><span><small>坚韧</small><b data-n="t">${big(shown.t)}</b></span></button></div>${col(SIDES[1])}${key ? picker(s, key) : keys(s) + bar(s)}</div>`;
    },
    act: {
      key: (k) => { key = k as SkillCategory; if (!sim().hero.slots[SLOT[key]]) { key = null; ui.snd('error'); msg('这一键还没学会', 'info'); return false; } ui.refresh(); ui.focus('.pc.on'); ui.hints(); return false; },
      wear: (id) => { const s = sim(); if (!rankOf(s.hero, id)) { ui.snd('error'); msg('还没得到这一张', 'info'); return false; } if (Object.values(wornOf(s.hero)).includes(id)) { leave(); return false; } if (say(wearCharm(s, id), 'equip')) leave(); return false; },
      shut: () => { leave(); return false; }, me: () => { me = !me; }, forge, swap: () => { ui.open('swap'); return false; },
    },
    key(k) { if (k === 'back' && key) { ui.snd('back'); leave(); return true; } if (k === 'subR') { forge(); ui.refresh(); return true; } if (k === 'cmp' && !key && switchOpen(sim().hero)) { ui.open('swap'); return true; } return k === 'subL'; },
    frame(dt, root) { if (last) for (const k of ['d', 't', 'e'] as const) { const to = last[k]; if (shown[k] === to) continue; const e = root.querySelector<HTMLElement>(`[data-n="${k}"]`), gap = to - shown[k]; shown[k] = Math.abs(gap) < Math.max(1, Math.abs(to) * 0.0015) ? to : shown[k] + gap * Math.min(1, dt * 9); if (e) { e.textContent = k === 'e' ? num(shown[k]) : big(shown[k]); e.className = shown[k] === to ? '' : gap > 0 ? 'rise' : 'fall'; } } },
    inner: () => !!key,
    close() { if (key) { for (const r of charmView(sim(), key)) seenCharm(sim(), r.def.id); key = null; } },
    hints: () => (key ? [['ok', '换上'], ['back', '返回']] : [['ok', '换特效'], ['subR', '一键强化'], ['cmp', '换人'], ['back', '返回']]),
  };
}
/** 旧档头一回读进来：说一次换了什么 */
export function noteView(ui: Ui): View {
  return { id: 'gearnote', title: '装备换了个玩法', kind: 'center', modal: true, cls: 'dlg bare', first: '.btn',
    render: () => `<h3>装备换了个玩法</h3><ul class="nlist"><li><b>不用再换装</b>六件穿定在身上，你原来有多强，现在还是多强。</li><li><b>仙器改成特效</b>四个键各戴一张，换的是打法。原来的仙器、套装、渊印都换成了对得上的。</li><li><b>行囊没有了</b>余下的都化成了余烬，一键就能强化。</li></ul><p class="dimt">原来的存档另存了一份，没有动。</p><div class="btns">${btn('go', '看看现在的样子', { c: 'pri' })}</div>`,
    act: { go: () => { ui.close('gearnote', true); ui.open('char'); return false; } }, hints: () => [['ok', '看看'], ['back', '知道了']] };
}
