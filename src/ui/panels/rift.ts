import type { Sim } from '../../sim/sim';
import { charmOdds, sureLeft } from '../../data/curves';
import type { RiftOffer } from '../../sim/world_api';
import { btn, type Ui, type View } from '../core';
import { num, pct } from '../dom';
import { glyph } from '../glyph';

type Msg = (t: string, tone: 'info' | 'good' | 'bad') => void;
/** 按自己的伤害与坚韧估的四档 */
export const GRADE = ['轻松', '相当', '凶险', '九死一生'] as const;
const TIP = ['扫过去就是，给的也少', '正合身手，收获最多', '招招要躲，慢一点也打得下来', '挨一下就倒，先去强化'] as const;

/**
 * 秘境：一页选层。左边一条深浅，左右拨；右边写清这一层给什么，比上一层多的标绿。
 * 同一页管动身、接着打、暂离、打完再下一层，不另开面板。
 */
export function riftView(ui: Ui, sim: () => Sim, msg: Msg): View {
  let lv = 1, was = 0; const W = (): Sim['world'] => sim().world;
  const run = (r: { ok: boolean; reason?: string }): boolean => { ui.snd(r.ok ? 'stamp' : 'error'); if (!r.ok) msg(r.reason ?? '', 'bad'); return r.ok; };
  const go = (r: { ok: boolean; reason?: string }): false => { if (run(r)) ui.closeAll(); else ui.refresh(); return false; };
  const pick = (n: number): void => { const v = W().rift(), to = Math.max(1, Math.min(v.maxLayer, n)); if (v.running) return; if (to === lv) { ui.snd('error'); return; } was = lv; lv = to; W().pickRift(lv); };
  /** 一条深浅：选中的在当中，守关层写名字，够不着的灰着 */
  function ladder(max: number): string {
    const gate = Math.ceil((max + 1) / 5) * 5, a = Math.max(1, Math.min(lv - 4, gate - 8)); let h = ''; for (let n = a; n < a + 9; n++) { const o = W().riftAt(n), off = n > max; h += `<button class="ly nonav g${o.grade}${n === lv ? ' on' : ''}${off ? ' dis' : ''}${o.guard ? ' gt' : ''}" data-act="to:${n}"><i></i><b>${n}</b>${o.guard ? `<small>${o.guard.split(' · ').pop()}</small>` : ''}</button>`; } return `<div class="lad">${h}</div>`;
  }
  function prize(o: RiftOffer, p: RiftOffer | null, falls: number): string {
    const row = (n: string, v: string, now: number, old: number | undefined, d: (x: number) => string): string => { const up = old !== undefined && now > old; return `<li class="${up ? 'up' : ''}"><span>${n}</span><b>${v}</b><em>${up ? '▲' + d(now - old) : ''}</em></li>`; }, sure = sureLeft(o.sure, falls);
    return `<ul class="pz">${row('守渊者必给灵卷', `${sure} 张`, sure, p?.sure, (x) => `${x} 张`)}${o.first?.gift ? '' : row(o.due ? `守渊者给特效卷<small>${o.due === 1 ? '这局没出，下局必出' : '连着两局没出，第三局必出'}</small>` : '守渊者给特效卷', o.due ? pct(charmOdds(o.layer, falls), 0) : '这局必出', o.due ? charmOdds(o.layer, falls) : 1, p ? (p.due ? charmOdds(p.layer, falls) : 1) : undefined, (x) => pct(x, 0))}${row('灵卷至少是上限的', pct(o.fine, 0), o.fine, p?.fine, (x) => pct(x, 1))}${row('余烬约', num(o.ember), o.ember, p?.ember, num)}</ul>`;
  }
  const first = (o: RiftOffer): string => (!o.first ? '<div class="rfst old"><h4>首次通过</h4><p>这一层早就过了，只拿上面这些。</p></div>' : `<div class="rfst"><h4>首次通过另给</h4><p>${o.first.gift ? `<b>${o.first.gift.fresh ? '新特效' : '升品'}「${o.first.gift.name}」</b>` : ''}<span>最深可入第 ${o.first.open} 层</span></p></div>`);
  return {
    id: 'rift', title: '秘境', kind: 'full', ribbon: true, first: '.go', open() { const v = W().rift(); lv = v.pick; was = v.running ? 0 : lv - 1; },
    render() {
      const v = W().rift(), r = v.running; if (!v.unlocked) return '<div class="shut"><h3>炉火未开</h3><p>古墓里那位了结之前，下面不会打开。</p></div>'; if (r) lv = r.layer; else lv = Math.min(lv, v.maxLayer);
      const o = W().riftAt(lv), p = was > 0 && was < lv && !r ? W().riftAt(was) : null;
      const left = r ? `<div class="lay"><small>第</small>${lv}<small>层</small></div><p class="gr"><b>${r.name}</b><span>还没走完，进度 ${pct(r.progress, 0)}</span></p><div class="xb"><i style="width:${Math.round(r.progress * 100)}%"></i></div>`
        : `<div class="lvs"><button class="ar nonav${lv <= 1 ? ' dis' : ''}" data-act="lv:-1" aria-label="浅一层"><i>▲</i></button><div class="lay"><small>第</small>${lv}<small>层</small></div><button class="ar nonav${lv >= v.maxLayer ? ' dis' : ''}" data-act="lv:1" aria-label="深一层"><i class="r">▲</i></button></div><p class="gr g${o.grade}"><b>${GRADE[o.grade]}</b><span>${o.grade === 3 && lv <= v.best ? '你过得来，只是一步也不能错' : TIP[o.grade]}</span></p>${ladder(v.maxLayer)}<p class="dimt">已过第 ${v.best} 层，最深可选第 ${v.maxLayer} 层</p>`;
      const main = r ? (v.inside ? btn('shut', `接着打第 ${lv} 层`, { c: 'pri go', k: 'go' }) : btn('back', `接着打第 ${lv} 层`, { c: 'pri go', k: 'go', dis: v.bar })) : btn('go', `${v.inside ? (lv > v.best ? '再下一层：' : '再来：') : '入'}第 ${lv} 层`, { c: 'pri go', k: 'go', dis: v.bar });
      const side = `${v.inside ? btn('leave', `${r ? '暂离' : '离开'}，回${v.from}`) : ''}${r ? btn('quit', '放弃这一局<small>按住</small>', { c: 'red', hold: 800 }) : ''}`;
      return `<div class="rfpg"><div class="rfd">${left}</div><div class="rfp"><h3>这一层给什么</h3>${prize(o, p, r?.falls ?? 0)}${first(o)}<p class="dimt">杀满进度，守渊者现身，斩之得宝。必给的都比身上的高。每倒下一次，灵卷与特效卷的几率都少四分之一；路上捡的都归你。</p></div><div class="rgo">${main}${v.bar && !(r && v.inside) ? `<p class="why">${v.bar}</p>` : ''}<div class="sb">${side}</div></div></div>`;
    },
    act: {
      lv: (d) => pick(lv + Number(d)), to: (n) => pick(Number(n)), go: () => go(W().startRift(lv)), back: () => go(W().backToRift()), leave: () => go(W().leaveRift()), shut: () => { ui.closeAll(); return false; },
      quit: () => { const inside = W().rift().inside; if (!run(W().quitRift())) return false; msg('这一局作罢', 'info'); if (inside) { ui.closeAll(); return false; } const v = W().rift(); lv = v.pick; was = lv - 1; ui.refresh(); ui.focus('.go'); return false; },
    },
    key(k) { if (k !== 'left' && k !== 'right' || W().rift().running || !W().rift().unlocked) return false; const n = lv; pick(lv + (k === 'left' ? -1 : 1)); if (lv !== n) { ui.snd('hover'); ui.refresh(); } return true; },
    hints: () => [['move', '左右选层'], ['ok', '动身'], ['tab', '换面板'], ['back', '返回']],
  };
}
/** 人物页底下的那颗按钮 */
export function riftButton(s: Sim): string {
  const v = s.world.rift(), r = v.running, o = v.unlocked ? s.world.riftAt(v.pick) : null, sub = v.bar ?? (r ? `第 ${r.layer} 层没走完　${pct(r.progress, 0)}` : o ? `第 ${v.pick} 层　<em class="g${o.grade}">${GRADE[o.grade]}</em>` : '');
  return `<button class="bgo go${v.bar ? ' off' : ''}" data-act="@open:rift">${glyph('tabL', 'padonly')}<span><b>${v.inside ? '秘境' : '入秘境'}</b><small>${sub}</small></span></button>`;
}
