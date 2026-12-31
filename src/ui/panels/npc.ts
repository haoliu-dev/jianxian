import { diffAt } from '../../data/curves';
import type { Sim } from '../../sim/sim';
import type { RiftView } from '../../sim/world_api';
import { FAST } from '../../sim/world/rift';
import { btn, type Ui, type View } from '../core';
import { big, pct } from '../dom';
import { gateText } from './seals';

export type Msg = (t: string, tone: 'info' | 'good' | 'bad') => void; export interface NpcCtx { ui: Ui; sim: () => Sim; msg: Msg }
/** 命令结果 → 声音与提示 */
const run = (c: NpcCtx, r: { ok: boolean; reason?: string }, snd: 'confirm' | 'coin' | 'stamp' = 'confirm', ok = ''): boolean => { c.ui.snd(r.ok ? snd : 'error'); if (!r.ok) c.msg(r.reason ?? '', 'bad'); else if (ok) c.msg(ok, 'good'); return r.ok; };

const mul = (v: number): string => (v >= 100 ? big(v) : v >= 10 ? v.toFixed(0) : v.toFixed(v % 1 ? 2 : 0));
/** 秘境：只有一个数字。层数越深，敌人越凶，所得越厚。 */
const mins = (n: number): string => `${Math.floor(n / 60)} 分${n % 60 === 30 ? '半' : n % 60 ? ` ${n % 60} 秒` : '钟'}`;
/** 打得快就少走几层：两档各一句；跳不了就只说老规矩 */
function quick(lv: number, f: RiftView['fast']): string {
  if (!f) return '通关此层，便可入更深一层'; const [a, b] = FAST; return f.max > b.down ? `${mins(a.sec)}内打完，直达第 ${lv + f.max} 层守关<br>${mins(b.sec)}内打完，直下 ${b.down} 层` : `${mins(b.sec)}内打完，直下 ${f.max} 层，便是守关`;
}
export function riftView(c: NpcCtx): View {
  const { ui, sim } = c; let lv = 0; const seal = (): string => { const v = sim().world.seals(), n = v.offer.length; return n ? btn('seals', '渊印待选', { c: 'red' }) : v.list.some((x) => x.owned) ? btn('seals', '换渊印') : ''; }; return { id: 'rift', title: '烬渊', kind: 'center', first: '.btn.pri', open() { lv = 0; },
    render() {
      const r = sim().world.rift(); if (r.running) return `<div class="shut"><h3>${r.running.name}</h3><p>这一局还没走完，进度 ${pct(r.running.progress, 0)}</p></div><div class="btns">${btn('quit', '放弃这一局<small>按住</small>', { c: 'red', hold: 800 })}${seal()}${btn('back', `回到第 ${r.running.layer} 层`, { c: 'pri' })}</div>`; if (!r.unlocked) return '<div class="shut"><h3>炉火未开</h3><p>古墓里那位了结之前，下面不会打开。</p></div>'; if (!lv) lv = Math.max(1, r.maxLayer);
      const D = diffAt(lv); return `<div class="shut"><p>杀满进度，守渊者现身，斩之得宝。</p><p class="gate">${gateText(sim())}</p><div class="lvs">${btn('lv:-10', '−10', { c: 'sm' })}${btn('lv:-1', '−1', { c: 'sm' })}<b class="lay">${lv}<small>层</small></b>${btn('lv:1', '＋1', { c: 'sm' })}${btn('lv:10', '＋10', { c: 'sm' })}</div><p class="rk"><span>怪物气血 <b>×${mul(D.life)}</b></span><span>怪物伤害 <b>×${mul(D.damage)}</b></span><span class="g">掉落 <b>×${mul(D.loot)}</b></span><span class="g">仙器几率 <b>×${mul(D.legendary)}</b></span></p><p class="${lv >= r.maxLayer && r.fast ? 'gate' : 'dimt'}">${lv >= r.maxLayer ? quick(lv, r.fast) : `最深可入第 ${r.maxLayer} 层`}</p></div><div class="btns">${seal()}${btn('go', `入第 ${lv} 层`, { c: 'pri' })}</div>`;
    },
    act: { seals: () => { ui.open('seals'); return false; }, quit: () => { if (run(c, sim().world.quitRift(), 'stamp', '这一局作罢，可另选层数')) { lv = 0; ui.refresh(); ui.focus('.btn.pri'); } return false; },
      /* 渡口还开着就回到离开的地方，否则从这一层的入口接着打 */
      back: () => { const w = sim().world, r = w.rift().running; if (r && run(c, w.backToRift(), 'stamp')) ui.closeAll(); return false; }, lv: (d) => { lv = Math.max(1, Math.min(sim().world.rift().maxLayer, lv + Number(d))); }, go: () => { if (run(c, sim().world.startRift(lv), 'stamp')) ui.closeAll(); return false; } }, hints: () => [['ok', '确认'], ['back', '离开']] };
}
