import type { ItemInstance, SlotId } from '../../data/types';
import { DB, need } from '../../data/registry';
import { diffAt } from '../../data/curves';
import { SLOTS } from '../../data/types';
import { SOCKET_CAP } from '../../data/loot_tables';
import * as C from '../../sim/crafting';
import { describeAffix, describeRange, qualityLabel, rollQuality01 } from '../../sim/items';
import type { Sim } from '../../sim/sim';
import { btn, type Ui, type View } from '../core';
import { big, esc, pct } from '../dom';
import { gemIcon, ghostIcon, itemIcon, legendaryIcon } from '../icons';
import { SLOT_ZH } from '../items';
import { costHtml, gemText } from '../tooltip';
import { purse } from './bag';
import { gateText } from './seals';

export type Msg = (t: string, tone: 'info' | 'good' | 'bad') => void; export interface NpcCtx { ui: Ui; sim: () => Sim; msg: Msg }
/** 命令结果 → 声音与提示 */
const run = (c: NpcCtx, r: { ok: boolean; reason?: string }, snd: 'confirm' | 'coin' | 'stamp' = 'confirm', ok = ''): boolean => { c.ui.snd(r.ok ? snd : 'error'); if (!r.ok) c.msg(r.reason ?? '', 'bad'); else if (ok) c.msg(ok, 'good'); return r.ok; };

/**
 * 铁匠：一屏办完。左：十个部位与强化；中：选中那件的洗炼与镶嵌；右：万宝录。
 * 只处理身上穿的，不必来回挑拣行囊。
 */
export function smithView(c: NpcCtx): View {
  const { ui, sim } = c; let slot: SlotId = 'weapon'; const ref = (): C.ItemRef => ({ at: 'equip', slot });
  const left = (s: Sim): string => { const cap = C.temperCap(s), rd = C.temperReady(s); return `<section class="sm-l"><h5>强化<small>跟着部位走，换装不丢　上限 +${cap}</small></h5><div class="tms">${SLOTS.map((x) => { const n = s.hero.temper[x] ?? 0, it = s.hero.equip[x], full = n >= cap, cost = C.temperCost(s, x), lack = full ? '已到当前修为的上限' : C.lacking(s, cost); return `<div class="tm${x === slot ? ' on' : ''}"><button class="ts" data-act="sel:${x}" data-k="s_${x}"><span class="cell${it ? ` has q-${it.quality}` : ''}">${it ? itemIcon(it) : `<span class="gh">${ghostIcon(x.replace(/\d$/, ''))}</span>`}</span><span class="tn"><b>${SLOT_ZH(x)}　<i>+${n}</i></b><small>${C.temperText(x, n + (full ? 0 : 1))}</small></span></button>${full ? '<em>圆满</em>' : `<button class="btn sm up1${lack ? ' dis' : ''}" data-act="tm:${x}" data-k="u_${x}"${lack ? ` data-tip="t:${lack}"` : ''}>${costHtml(s, cost)}</button>`}</div>`; }).join('')}</div><div class="btns">${btn('tmall', '一键强化', { c: 'pri', dis: rd ? null : C.temperWhy(s) })}${rd ? '' : `<small class="why">${C.temperWhy(s)}</small>`}</div></section>`; };
  const affix = (a: ItemInstance['affixes'][number]): string => `<b>${describeAffix(a)}</b><span class="rg">[${describeRange(a)}]<i class="q" style="--q:${rollQuality01(a).toFixed(2)}"></i></span>`;
  const mid = (s: Sim): string => {
    const it = s.hero.equip[slot]; if (!it) return `<section class="sm-m"><p class="empty">${SLOT_ZH(slot)}上还没有东西。先去打一件。</p></section>`; const p = it.reforge, sl = C.slotOf(it), cap = SOCKET_CAP[sl] ?? 0, n = it.sockets?.length ?? 0, cost = C.reforgeCost(it), low = it.quality !== 'rare' && it.quality !== 'legendary' && it.quality !== 'set', dc = C.drillCost(it);
    const head = `<div class="pick"><div class="cell has q-${it.quality}${it.ancient ? ' anc' : ''}" data-tip="worn:${slot}">${itemIcon(it)}</div><div><b class="q-${it.quality}">${esc(it.name)}</b><small>${qualityLabel(it)}　${SLOT_ZH(slot)}</small></div></div>`;
    const rf = low ? '<p class="dimt">宝品以上才经得起洗炼</p>' : p ? `<div class="rfl three">${[[it.affixes[p.index]!, -1] as const, ...p.options.map((o, i) => [o, i] as const)].map(([a, i]) => `<button class="rfo${i >= 0 ? ' new' : ''}" data-act="pick:${i}"><small>${i < 0 ? '原' : '新'}</small>${affix(a)}</button>`).join('')}</div>` : `<div class="rfl">${it.affixes.map((a, i) => { const bad = C.canReforge(it, i) ?? C.lacking(s, cost); return `<button class="rfo${bad ? ' dis' : ''}${a.reforged ? ' on' : ''}" data-act="rf:${i}"${bad ? ` data-tip="t:${bad}"` : ''}>${affix(a)}</button>`; }).join('')}</div>`;
    const gems = [...DB.gems.values()].filter((g) => g.effects.some((e) => e.slots.includes(sl))).flatMap((g) => [7, 6, 5, 4, 3, 2, 1, 0].filter((t) => C.gemCount(s, g.id, t)).map((t) => ({ g, t, k: C.gemCount(s, g.id, t) })));
    const so = !cap ? '<p class="dimt">此部位不能镶嵌</p>' : `<div class="socks">${(it.sockets ?? []).map((g, i) => `<button class="sok${g ? '' : ' em'}" data-act="un:${i}"${g ? ' data-tip="t:点击取下，宝石不损"' : ''}>${g ? gemIcon(g.gem, g.tier) : ''}<span>${g ? gemText(g.gem, g.tier, sl) : '空孔'}</span></button>`).join('')}${n < cap ? `<div class="drill">${btn('drill', '开孔', { c: 'sm', dis: C.lacking(s, dc) })}<span class="costs">${costHtml(s, dc)}</span></div>` : ''}</div>${n ? `<div class="gems">${gems.map(({ g, t, k }) => `<button class="gm" data-act="gem:${g.id}/${t}" data-tip="t:${g.tiers[t]}　${gemText(g.id, t, sl).replace(/<[^>]*>/g, '')}">${gemIcon(g.id, t)}<b>${k}</b></button>`).join('') || '<p class="empty">囊中没有合用的宝石</p>'}</div>` : ''}`;
    return `<section class="sm-m" data-scroll="mid">${head}<h5>洗炼<small>${p ? '三选其一' : it.affixes.some((a) => a.reforged) ? '只能反复洗同一条' : '挑一条词缀，洗出两个新的供你选'}</small></h5>${rf}${low || p ? '' : `<p class="costs">每次 ${costHtml(s, cost)}</p>`}<h5>镶嵌<small>点宝石即嵌入，满孔则换下最弱的</small></h5>${so}</section>`;
  };
  const right = (s: Sim): string => {
    const h = s.hero, own = Object.keys(h.codex).map((i) => DB.legendaries.get(i)).filter((x): x is NonNullable<typeof x> => !!x && (!x.cls || x.cls === h.cls)), grp = (b: string): number => C.CODEX_SLOTS.findIndex((x) => (x.slots as readonly string[]).includes(need(DB.itemBases, b).slot));
    const fresh = h.bag.flatMap((it, i) => (it?.legendary && !it.locked && !((h.codex[it.legendary] ?? -1) >= (it.roll ?? 0) && it.legendary in h.codex) ? [{ it, i }] : [])).slice(0, 6);
    return `<section class="sm-r"><h5>万宝录<small>三类各启用一条，不必穿在身上</small></h5><div class="cxs">${C.CODEX_SLOTS.map((x, i) => { const id = h.codexActive[i]; return `<button class="cxa${id ? '' : ' em'}" data-act="off:${i}"${id ? ` data-tip="leg:${id}"` : ''}><small>${x.name}</small>${id ? legendaryIcon(id) : ''}<b>${id ? DB.legendaries.get(id)?.name : '未启用'}</b></button>`; }).join('')}</div><div class="tiles sm" data-scroll="cx">${own.map((l) => `<button class="tile q-legendary${h.codexActive[grp(l.base)] === l.id ? ' on' : ''}" data-act="use:${grp(l.base)}/${l.id}" data-tip="leg:${l.id}">${legendaryIcon(l.id)}<small>${l.name}</small></button>`).join('') || '<p class="empty">把用不上的仙器录进来，能力便归你所有</p>'}</div>${fresh.length ? `<h5>行囊中可录入<small>按住录入，原物化为飞灰</small></h5><div class="exs">${fresh.map(({ it, i }) => { const lack = C.lacking(s, C.extractCost(it.ilvl)); return `<button class="cell has q-legendary${lack ? ' dis' : ''}" data-act="ext:${i}" data-hold="600" data-k="e_${it.uid}" data-tip="${lack ? `t:${lack}` : `bagleg:${i}`}">${itemIcon(it)}</button>`; }).join('')}<span class="costs">${costHtml(s, C.extractCost(fresh[0]!.it.ilvl))}</span></div>` : ''}</section>`;
  };
  ui.tip.providers.worn = (x) => ui.tip.providers.item!('equip:' + x, document.body); ui.tip.providers.bagleg = (i) => ui.tip.providers.item!('bag:' + i, document.body);
  return { id: 'smith', title: '欧冶残的铺子', kind: 'full', first: '.tm.on .ts', open() { const s = sim(); slot = SLOTS.find((x) => s.hero.equip[x]?.reforge) ?? C.temperReady(s) ?? 'weapon'; },
    render: () => { const s = sim(); return `<div class="smith">${left(s)}${mid(s)}${right(s)}</div><div class="smf">${purse(s)}</div>`; },
    act: {
      sel: (x) => { slot = x as SlotId; }, tm: (x) => { slot = x as SlotId; run(c, C.temper(sim(), slot), 'stamp'); }, tmall: () => { const r = C.temperAll(sim()); run(c, r, 'stamp', r.ok ? `强化 ${r.count} 次` : ''); },
      rf: (i) => { if (run(c, C.reforge(sim(), ref(), Number(i)), 'stamp')) { ui.refresh(); ui.focus('.rfo.new'); return false; } return; }, pick: (i) => { run(c, C.reforgePick(sim(), ref(), Number(i))); },
      drill: () => { run(c, C.drill(sim(), ref()), 'stamp', '开孔已成'); }, un: (i) => { if (sim().hero.equip[slot]?.sockets?.[Number(i)]) run(c, C.unsocket(sim(), ref(), Number(i)), 'coin'); },
      gem: (a) => { const s = sim(), so = s.hero.equip[slot]?.sockets, [g, t] = a.split('/') as [string, string]; if (!so?.length) return; let f = so.indexOf(null); if (f < 0) { f = so.reduce((m, x, i) => (x!.tier < so[m]!.tier ? i : m), 0); if (!C.unsocket(s, ref(), f).ok) return; } run(c, C.socket(s, ref(), f, g, Number(t)), 'stamp'); },
      ext: (i) => { run(c, C.extract(sim(), { at: 'bag', i: Number(i) }), 'stamp', '录入万宝录'); }, use: (a) => { const [g, id] = a.split('/') as [string, string], h = sim().hero; run(c, C.setCodex(sim(), Number(g), h.codexActive[Number(g)] === id ? null : id)); }, off: (i) => { if (sim().hero.codexActive[Number(i)]) run(c, C.setCodex(sim(), Number(i), null)); },
    }, hints: () => [['ok', '确认'], ['scroll', '滚动'], ['back', '离开']] };
}
const mul = (v: number): string => (v >= 100 ? big(v) : v >= 10 ? v.toFixed(0) : v.toFixed(v % 1 ? 2 : 0));
/** 秘境：只有一个数字。层数越深，敌人越凶，所得越厚。 */
export function riftView(c: NpcCtx): View {
  const { ui, sim } = c; let lv = 0; const seal = (): string => { const v = sim().world.seals(), n = v.offer.length; return n ? btn('seals', '渊印待选', { c: 'red' }) : v.list.some((x) => x.owned) ? btn('seals', '换渊印') : ''; }; return { id: 'rift', title: '烬渊', kind: 'center', first: '.btn.pri', open() { lv = 0; },
    render() {
      const r = sim().world.rift(); if (r.running) return `<div class="shut"><h3>${r.running.name}</h3><p>进度 ${pct(r.running.progress, 0)}</p></div><div class="btns">${seal()}</div>`; if (!r.unlocked) return '<div class="shut"><h3>炉火未开</h3><p>古墓里那位了结之前，下面不会打开。</p></div>'; if (!lv) lv = Math.max(1, r.maxLayer);
      const D = diffAt(lv); return `<div class="shut"><p>杀满进度，守渊者现身，斩之得宝。</p><p class="gate">${gateText(sim())}</p><div class="lvs">${btn('lv:-10', '−10', { c: 'sm' })}${btn('lv:-1', '−1', { c: 'sm' })}<b class="lay">${lv}<small>层</small></b>${btn('lv:1', '＋1', { c: 'sm' })}${btn('lv:10', '＋10', { c: 'sm' })}</div><p class="rk"><span>怪物气血 <b>×${mul(D.life)}</b></span><span>怪物伤害 <b>×${mul(D.damage)}</b></span><span class="g">掉落 <b>×${mul(D.loot)}</b></span><span class="g">仙器几率 <b>×${mul(D.legendary)}</b></span></p><p class="dimt">${lv >= r.maxLayer ? '通关此层，便可入更深一层' : `最深可入第 ${r.maxLayer} 层`}</p></div><div class="btns">${seal()}${btn('go', `入第 ${lv} 层`, { c: 'pri' })}</div>`;
    },
    act: { seals: () => { ui.open('seals'); return false; }, lv: (d) => { lv = Math.max(1, Math.min(sim().world.rift().maxLayer, lv + Number(d))); }, go: () => { if (run(c, sim().world.startRift(lv), 'stamp')) ui.closeAll(); return false; } }, hints: () => [['ok', '确认'], ['back', '离开']] };
}
