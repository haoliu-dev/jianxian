import { SLOTS, type ItemInstance, type SlotId } from '../../data/types';
import { armorDR, xpNeed } from '../../data/curves';
import { attrName } from '../../data/attrs';
import { DB, need } from '../../data/registry';
import { compareItem, equipBest, equipBestView, evaluate, upgradeScore } from '../../sim/itemeval';
import { CODEX_SLOTS, endSalvage, getItem, salvage, salvageAll, salvagePlan, setCodex, temper, temperAll, temperAllView, temperCap, temperWhy, toggleLock, undoInfo, undoSalvage, type ItemRef } from '../../sim/crafting';
import { codexRoom } from '../../sim/nudge';
import { REALM_NAMES } from '../../sim/world_api';
import type { Sim } from '../../sim/sim';
import type { Ui, View } from '../core';
import { big, num, pct } from '../dom';
import { glyph, type GlyphId } from '../glyph';
import { suitName } from '../statname';
import { legendaryIcon, matIcon } from '../icons';
import { cell } from '../items';
import { itemCard, pctDiff, temperCard } from '../card';
import { riftButton } from './rift';
import { parseRef } from '../tooltip';

export const CLASS_NAME = { sword: '剑修', talisman: '符修', monk: '体修' } as const; export const SCHOOL = { sword: '凌霄剑宗', talisman: '太乙符箓门', monk: '不动金刚寺' } as const;
type Msg = (t: string, tone: 'info' | 'good' | 'bad') => void;
/** 长按 X 拆单件，点按拆全部可拆的 */
const HOLD = 0.45;

/** 自己的底子：装备能动的九种，加护甲减伤 */
export function statRows(s: Sim): string {
  const S = s.player.stats, c = s.hero.cls, row = (n: string, v: string): string => `<li><span>${n}</span><b>${v}</b></li>`;
  return `<ul class="ic-s">${row('攻击', '+' + pct(S.get('damage')))}${row('气血', num(s.player.maxLife))}${row('护甲减伤', pct(armorDR(S.get('armor'), s.hero.level)))}${row('暴击率', pct(S.get('critChance')))}${row('暴击伤害', '+' + pct(S.get('critDamage')))}${row('每秒攻击', (S.get('attackSpeed') * 1.3).toFixed(2))}${row('冷却', '−' + pct(Math.min(0.6, S.get('cooldown'))))}${row('聚势', '+' + pct(S.get('momentumGain')))}${row(attrName('mastery', c), '+' + pct(S.get('mastery')))}${row('移速', S.get('moveSpeed').toFixed(1) + ' 米/秒')}</ul>`;
}

/**
 * 行囊：左边身上，中间行囊，右边说清选中的那件。打完一波停五秒，三键办完：
 * Y 换上更强的，X 拆掉可拆的，RT 一键强化，都不用挪焦点。
 */
export function bagView(ui: Ui, sim: () => Sim, doll: () => string, msg: Msg): View {
  let sel = '', hover = '', more = false, pick = -1, order: number[] = [], xT = -1, xDone = false, plan = { count: 0, ember: 0 }, un: ReturnType<typeof undoInfo> = null; const shown = { d: 0, t: 0, e: 0 }; let last: typeof shown | null = null;
  const h = (): Sim['hero'] => sim().hero;
  /** 排布：更强的在前，可拆的在后，空格垫底。只在开包与批量整理后重排，平时格子不跳 */
  const sort = (): void => { const s = sim(), k = (it: ItemInstance | null): number => { if (!it) return 9; const c = compareItem(s, it); return !c ? 7 : c.verdict === 'better' ? 0 : c.verdict === 'depends' ? 1 : c.salvageable ? 6 : 3; }, v = h().bag.map((it, i) => ({ i, k: k(it), u: it && compareItem(s, it) ? upgradeScore(s, it) : 0 })); order = v.sort((a, b) => a.k - b.k || b.u - a.u || a.i - b.i).map((x) => x.i); };
  const say = (r: { ok: boolean; reason?: string }, snd: 'equip' | 'coin' | 'stamp', good: string): boolean => { ui.snd(r.ok ? snd : 'error'); if (!r.ok) msg((r as { reason: string }).reason, 'bad'); else if (good) msg(good, 'good'); return r.ok; };
  const best = (): void => { const n = equipBest(sim()); if (n) sort(); say(n ? { ok: true } : { ok: false, reason: '身上已是最好的' }, 'equip', ''); };
  const scrapAll = (): void => { const s = sim(); if (!plan.count && un) { undo(); return; } const r = salvageAll(s); if (say(r, 'coin', r.ok && r.codex.length ? `万宝录新收 ${r.codex.length} 条` : '')) sort(); };
  const undo = (): void => { const r = undoSalvage(sim()); if (say(r, 'equip', '')) sort(); };
  const forge = (): void => { const r = temperAll(sim()); say(r, 'stamp', ''); };
  const one = (ref: ItemRef): void => { const it = getItem(sim(), ref); if (!it) return; const r = salvage(sim(), ref); say(r, 'coin', r.ok && r.codex ? '万宝录已收录' : ''); };
  const up = (slot: SlotId): void => { const r = temper(sim(), slot); say(r, 'stamp', ''); };
  const codex = (g: number): { id: string; name: string; desc: string }[] => Object.keys(h().codex).flatMap((id) => { const l = DB.legendaries.get(id); return l && (!l.cls || l.cls === h().cls) && !l.notFor?.includes(h().cls) && (CODEX_SLOTS[g]!.slots as readonly string[]).includes(need(DB.itemBases, l.base).slot) ? [{ id, name: l.name, desc: l.desc(h().codex[id] ?? 0) }] : []; });
  /** 右栏 */
  function dock(): string {
    const s = sim(), ref = pick >= 0 ? `codex:${pick}` : hover || sel;
    if (ref.startsWith('codex:')) { const g = Number(ref.slice(6)), l = codex(g), on = h().codexActive[g]; return `<div class="icard q-legendary"><div class="ic-t">万宝录·${CODEX_SLOTS[g]!.name}</div><p class="ic-r">选一条，不穿在身上也生效。</p><div class="cx-l" data-scroll="cx">${l.map((x) => `<button class="cx-o${x.id === on ? ' on' : ''}${pick < 0 ? ' nonav' : ''}" data-act="use:${g}/${x.id}">${legendaryIcon(x.id)}<div><b>${x.name}${x.id === on ? '<em>启用中</em>' : ''}</b><p>${x.desc}</p></div></button>`).join('') || '<p class="ic-r">拆掉仙器，它的能力就收在这里。</p>'}</div></div>`; }
    if (ref === 'me') return `<div class="icard"><div class="ic-t">${h().name}</div>${statRows(s)}</div>`;
    const r = ref.includes(':') ? parseRef(ref) : null, it = r && getItem(s, r); if (r?.at === 'equip') return temperCard(s, r.slot, { more });
    if (!r || !it) return '<div class="icard"><p class="ic-r">这一格空着。</p></div>';
    return itemCard(s, it, { more, btns: `<div class="ic-bt kbmonly"><button class="btn sm pri" data-act="wear">装备</button><button class="btn sm${it.locked ? ' dis' : ''}" data-act="scrap">拆解</button><button class="btn sm" data-act="lock">${it.locked ? '解锁' : '上锁'}</button></div>` });
  }
  /** 强化不动的缘由：有的部位已到顶，差的余烬说的是其余部位 */
  const forgeWhy = (s: Sim): string => { const cap = temperCap(s), on = (Object.keys(s.hero.equip) as SlotId[]).filter((k) => s.hero.equip[k]), top = on.filter((k) => (s.hero.temper[k] ?? 0) >= cap).length; return !on.length || !top ? temperWhy(s) : top === on.length ? temperWhy(s).replace('各处都', '') : `其余部位${temperWhy(s)}`; };
  function bar(): string {
    const s = sim(), b = equipBestView(s), t = temperAllView(s), B = (act: string, g: GlyphId, name: string, sub: string, off: boolean): string => `<button class="bgo nonav${off ? ' off' : ''}" data-act="${act}"${act === 'scrapall' ? ' style="--h:0"' : ''}>${glyph(g, 'padonly')}<span><b>${name}</b><small>${sub}</small></span></button>`;
    return `<div class="bagbar"><div class="embr">${matIcon('ember')}<span><b data-n="e">${num(shown.e)}</b><small>余烬</small></span></div>${b.count ? B('best', 'cmp', b.set ? `换上${suitName(b.set)}` : `换上更强的 ${b.count} 件`, `${pctDiff('伤害', b.damage)}　${pctDiff('坚韧', b.toughness)}`, false) : B('best', 'cmp', '换上更强的', '身上已是最好的', true)}${plan.count ? B('scrapall', 'alt', `拆掉可拆的 ${plan.count} 件`, `得余烬 ${plan.ember}，可撤回`, false) : un ? B('undo', 'alt', `撤回拆掉的 ${un.count} 件`, un.blocked ?? `退回余烬 ${un.ember}`, !!un.blocked) : B('scrapall', 'alt', '拆掉可拆的', '没有可拆的', true)}${t.count ? B('forge', 'subR', `一键强化 ${t.count} 级`, `花余烬 ${t.ember}　${pctDiff('伤害', t.damage)}`, false) : B('forge', 'subR', '一键强化', forgeWhy(s), true)}</div>`;
  }
  const redock = (root: ParentNode = ui.root): void => { const e = root.querySelector('.v-bag .dock, .dock'); if (e) { e.innerHTML = dock(); fit(e); } };
  /** 字多的卡先收紧一档，仍放不下再截短能力说明（按住详情看全） */
  const fit = (e: Element): void => { const L = [...e.querySelectorAll('.icard')], c = L[0]; /* 强化卡里还套着一张物品卡，里外都要量 */ for (const k of c ? ['tight', 't2'] : []) if (L.some((x) => x.scrollHeight > x.clientHeight + 1)) c!.classList.add(k); };
  const bagRef = (): ItemRef | null => { const r = sel.startsWith('bag:') ? parseRef(sel) : null; return r && getItem(sim(), r) ? r : null; };
  const v: View = { id: 'bag', title: '行囊', kind: 'full', ribbon: true, badge: () => CODEX_SLOTS.some((_, i) => codexRoom(sim(), i)), first: '.grid .cell.has,.es .cell.has',
    open() { more = false; pick = -1; hover = ''; sel = ''; xT = -1; sort(); sel = `bag:${order[0] ?? 0}`; last = null; ui.tip.dock = (ref) => { if (!ui.isOpen('bag')) return false; if (pick >= 0) return true; if (ui.input.device === 'pad' || document.body.dataset.keynav) { if (!ref) return true; sel = ref; hover = ''; } else { const n = ref ?? ''; if (n === hover) return true; hover = n; } redock(); return true; }; },
    render() {
      const s = sim(), H = h(); if (order.length !== H.bag.length) sort(); const p = salvagePlan(s); plan = { count: p.items.length, ember: p.ember }; un = undoInfo(s); const E = evaluate(s); const now = { d: E.damage, t: E.toughness, e: H.ember }; if (!last) Object.assign(shown, now); last = now;
      const R = DB.realms.get(String(H.realm)), n = H.bag.filter(Boolean).length;
      const eq = SLOTS.map((x) => `<div class="es e-${x}">${cell('equip:' + x, H.equip[x], s, { ghost: x, sel: false })}</div>`).join('');
      const cx = CODEX_SLOTS.map((x, i) => { const id = H.codexActive[i]; return `<div class="cxc${id ? '' : ' em'}${pick === i ? ' sel' : ''}" data-ref="codex:${i}">${id ? legendaryIcon(id) : ''}<span><small>${x.name}</small><b>${id ? DB.legendaries.get(id)?.name : codex(i).length ? '可启用' : '空'}</b></span>${codexRoom(s, i) ? '<i class="bd"></i>' : ''}</div>`; }).join('');
      return `<div class="bagfull"><div class="doll"><div class="who"><h3>${H.name}</h3><p><button class="swp" data-act="swap">${CLASS_NAME[H.cls]}<b>换人</b></button>　${R?.name ?? REALM_NAMES[H.realm] ?? ''}　${H.level} 级</p><div class="xb"><i style="width:${Math.min(100, (H.xp / xpNeed(H.level)) * 100)}%"></i></div><div class="pwr" data-ref="me"><div><small>伤害</small><b data-n="d">${big(shown.d)}</b></div><div><small>坚韧</small><b data-n="t">${big(shown.t)}</b></div></div></div><div class="fig">${doll()}</div>${eq}${riftButton(s)}<div class="cxr"><h6>万宝录</h6>${cx}</div></div><div class="gridwrap"><div class="grid">${order.map((i) => cell('bag:' + i, H.bag[i], s)).join('')}</div>${n >= H.bag.length ? '<p class="cnt full">行囊满了，拆几件再走</p>' : ''}</div><div class="dock">${dock()}</div>${bar()}</div>`;
    },
    act: {
      swap: () => { ui.open('swap'); return false; }, best, forge, undo, scrapall: scrapAll, tm: (x) => up(x as SlotId), wear: () => { const r = bagRef(); if (r) ui.onRef(sel, 'alt', ui.root); }, scrap: () => { const r = bagRef(); if (r) one(r); }, lock: () => { const r = bagRef(); if (r) toggleLock(sim(), r); },
      use: (a) => { const [g, id] = a.split('/') as [string, string], k = Number(g); say(setCodex(sim(), k, h().codexActive[k] === id ? null : id), 'equip', ''); leave(k); return false; },
    },
    key(k, cur) {
      const ref = cur?.dataset.ref ?? ''; if (pick >= 0 && k === 'back') { ui.snd('back'); leave(pick); return true; } if (pick >= 0 && k !== 'ok' && k !== 'okUp' && k !== 'up' && k !== 'down') return true;
      if (k === 'alt') { xT = 0; xDone = false; return true; } if (k === 'cmp') { best(); ui.refresh(); return true; } if (k === 'subR') { forge(); ui.refresh(); return true; } if (k === 'subL') return true;
      if (k === 'sel') { const r = ref ? parseRef(ref) : null; if (r && ref !== 'me' && !ref.startsWith('codex') && getItem(sim(), r)) { toggleLock(sim(), r); ui.snd('click'); ui.refresh(); } return true; } return false;
    },
    after(root) { const e = root.querySelector('.dock'); if (e) fit(e); },
    frame(dt, root) {
      const I = ui.input, m = I.holding(6, 'AltLeft', 'AltRight'); if (m !== more) { more = m; redock(root); }
      if (xT >= 0) { xT += dt; const b = root.querySelector<HTMLElement>('.dock .icard'), r = bagRef(); if (!I.holding(2)) { xT = -1; b?.style.removeProperty('--h'); if (!xDone) { scrapAll(); ui.refresh(); } } else if (r && !xDone) { b?.style.setProperty('--h', String(Math.min(1, xT / HOLD))); if (xT >= HOLD) { xDone = true; b?.style.removeProperty('--h'); one(r); ui.refresh(); } } }
      if (last) for (const k of ['d', 't', 'e'] as const) { const to = last[k]; if (shown[k] === to) continue; const e = root.querySelector<HTMLElement>(`[data-n="${k}"]`), gap = to - shown[k]; shown[k] = Math.abs(gap) < Math.max(1, Math.abs(to) * 0.0015) ? to : shown[k] + gap * Math.min(1, dt * 9); if (e) { e.textContent = k === 'e' ? num(shown[k]) : big(shown[k]); e.className = shown[k] === to ? '' : gap > 0 ? 'rise' : 'fall'; } }
    },
    close() { for (const i of h().bag) if (i) i.isNew = false; endSalvage(sim()); hover = ''; pick = -1; },
    hints() { return pick >= 0 ? [['ok', '选用'], ['back', '返回']] : [['ok', '装备／强化'], ['alt', '长按只拆这件'], ['subL', '详情'], ['back', '返回']]; },
  };
  /** 点了一格：手柄直接办事，鼠标与触屏先选中 */
  function enter(g: number): void { if (!codex(g).length) { ui.snd('error'); msg('拆掉仙器，它的能力就收在这里', 'info'); return; } pick = g; ui.snd('click'); ui.refresh(); ui.focus('.cx-o.on,.cx-o'); ui.hints(); }
  function leave(g: number): void { pick = -1; sel = `codex:${g}`; hover = ''; ui.refresh(); ui.focus(`[data-ref="codex:${g}"]`); ui.hints(); }
  const cells = (ref: string): boolean => { if (ref.startsWith('codex:')) { enter(Number(ref.slice(6))); return true; } if (ref === 'me') { sel = ref; redock(); return true; } const pad = ui.input.device === 'pad' || !!document.body.dataset.keynav; if (ref.startsWith('equip:') && pad) { const x = ref.slice(6) as SlotId; if (h().equip[x]) { up(x); ui.refresh(); } return true; } if (!pad) { pick = -1; sel = ref; hover = ''; ui.refresh(); return true; } return false; };
  return Object.assign(v, { cells });
}
