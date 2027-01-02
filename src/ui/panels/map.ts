import type { Sim } from '../../sim/sim';
import type { Ui, View } from '../core';
import { glyph } from '../glyph';
import { mainGuide, TONE, toneIcon, type Tone } from '../guides';
import type { Minimap } from '../minimap';
import { PLACES, worldImage } from '../worldmap';

const LEG: [string, string][] = [['#fff4dc', '自己'], ['#ff5030', '精英'], ['#e0a040', '箱笼'], ['#5fd8b8', '供坛'], ['#ffb050', '引魂灯'], ['#8fffe0', '出口'], ['#7fc8ff', '渡口']];
/** 山河图。本地页可拖动缩放；舆图页列出传送点。ferry=true 时由渡口人打开，直接到舆图页。 */
export function mapView(ui: Ui, sim: () => Sim, m: Minimap, msg: (t: string, k: 'info' | 'bad') => void): View {
  const v: View = { id: 'map', title: '舆图', kind: 'full', ribbon: true, tab: 'here', first: '.wp.cur,.wp', tabs: () => [{ id: 'here', name: '此地' }, { id: 'world', name: '山河' }], open(a) { v.tab = a === 'world' ? 'world' : 'here'; m.resetView(sim()); },
    render() {
      const s = sim(); if (v.tab === 'here') return `<div class="mp"><div class="mh"><h3>${s.map.def.name}</h3><p>${s.map.def.subtitle}</p></div><div class="mc" data-nav data-k="mc"></div><footer class="legend">${(Object.keys(TONE) as Tone[]).map((t) => `<span>${toneIcon(t)}${TONE[t].name}</span>`).join('')}${LEG.map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}<span class="kbmonly">拖动平移　滚轮缩放</span><span class="tkonly">拖动平移　两指开合缩放</span><span class="padonly">${glyph('move')}平移　${glyph('scroll')}缩放</span></footer></div>`;
      const G = mainGuide(s); return `<div class="wm"><img src="${worldImage()}" alt="">${s.world.waypoints().map((w) => { const p = PLACES[w.area]; return p ? `<button class="wp${w.current ? ' cur' : ''}${w.unlocked ? '' : ' lock'}${G?.area === w.area ? ' goal' : ''}" style="left:${p[0]}%;top:${p[1]}%;--gc:${TONE[G?.tone ?? 'main'].css}" data-act="go:${w.area}" data-tip="t:${w.unlocked ? (w.current ? '你在这里' : w.subtitle) : '尚未踏足'}"><i></i><b>${w.unlocked || w.current ? w.name : '？？'}</b></button>` : ''; }).join('')}<span class="cap">山河舆图</span></div>`;
    },
    act: { go: (a) => { const w = sim().world.waypoints().find((x) => x.area === a); if (!w || w.current) return false; if (!w.unlocked) { ui.snd('error'); msg('此处尚未踏足', 'bad'); return false; } const r = sim().world.travel(a); if (r.ok) ui.closeAll(); else { ui.snd('error'); msg(r.reason, 'bad'); } return false; } },
    after(root) {
      const c = root.querySelector<HTMLElement>('.mc'); if (!c) return; c.appendChild(m.big); const P = new Map<number, { x: number; y: number }>(), zoom = (k: number): void => { m.zoom = Math.max(0.35, Math.min(2.4, m.zoom * k)); }, span = (): number => { const [a, b] = [...P.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
      /* 一指平移，两指开合缩放 */ c.onpointerdown = (e) => { P.set(e.pointerId, { x: e.clientX, y: e.clientY }); c.setPointerCapture(e.pointerId); }; c.onpointerup = c.onpointercancel = (e) => { P.delete(e.pointerId); };
      c.onpointermove = (e) => { const d = P.get(e.pointerId); if (!d) return; const was = span(), k = m.big.width / m.big.clientWidth / (3.4 * m.zoom) / P.size; m.pan.x += (e.clientX - d.x) * k; m.pan.y += (e.clientY - d.y) * k; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (was > 20) zoom(span() / was); };
      c.onwheel = (e) => zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12);
    },
    key(k, cur) { if (v.tab !== 'here' || (cur && !cur.classList.contains('mc') && !cur.closest('.mp'))) return false; const st = 14 / m.zoom; if (k === 'left') m.pan.x += st; else if (k === 'right') m.pan.x -= st; else if (k === 'up') m.pan.y += st; else if (k === 'down') m.pan.y -= st; else return false; return true; },
    hints: () => (v.tab === 'here' ? [['move', '平移'], ['sub', '换页'], ['tab', '换面板'], ['back', '返回']] : [['ok', '前往'], ['sub', '换页'], ['back', '返回']]) };
  return v;
}
