import type { ClassId } from '../data/types';
import { DB } from '../data/registry';
import { deleteSlot, readSlot, type SaveData } from '../sim/save';
import { resourceInfo } from '../sim/hero';
import { REALM_NAMES } from '../sim/world_api';
import { btn, type Ui, type View } from './core';
import { esc, hms } from './dom';
import { hex, skillIcon } from './icons';
import { CLASS_NAME, SCHOOL } from './panels/bag';

export const SLOTS_N = 6;
export interface TitleHooks { play(slot: number, d: SaveData): void; create(slot: number, cls: ClassId, name: string): void; /** 背景舞台：null=山水，否则展示该派主角 */ stage(cls: ClassId | null): void }
const INFO: Record<ClassId, { line: string; how: string; res: string; bars: [string, number][] }> = {
  sword: { line: '一剑既出，山河留白。', how: '身法最快。近身连斩积剑意，御飞剑、落剑雨。', res: '出剑渐长，花在杀招上', bars: [['杀伐', 5], ['守御', 2], ['身法', 5], ['群战', 4]] },
  talisman: { line: '符成之时，天地代劳。', how: '远处控场。布符、引雷、起阵，让敌人死在来的路上。', res: '自行回复，节制者长', bars: [['杀伐', 4], ['守御', 2], ['身法', 3], ['群战', 5]] },
  monk: { line: '以身为炉，百劫不坏。', how: '顶在最前。挨得越狠，拳头越重，震地碎甲。', res: '受击与出拳得之，久战不衰', bars: [['杀伐', 4], ['守御', 5], ['身法', 2], ['群战', 3]] },
};
const SUR = '沈陆谢楚顾裴叶宁苏江温燕季容洛云'.split(''), GIV = '清霜 照夜 听澜 未央 无咎 拾微 长歌 折雪 观棋 忘川 青梧 知还 孤鸿 惊蛰 归尘 云起'.split(' '); const dice = (old: string): string => { let n = old; while (n === old) n = SUR[Math.floor(Math.random() * SUR.length)]! + GIV[Math.floor(Math.random() * GIV.length)]!; return n; };
interface Meta { d: SaveData; name: string; cls: ClassId; level: number; realm: number; area: string; time: number }
export function meta(i: number): Meta | null { const d = readSlot(i); if (!d?.hero) return null; const h = d.hero; return { d, name: String(h.name ?? '无名'), cls: (h.cls as ClassId) ?? 'sword', level: Number(h.level ?? 1), realm: Number(h.realm ?? 0), area: String(h.area ?? ''), time: Number(h.playTime ?? 0) }; }

/** 发布时写进页面的版本号；本地开发没有就不显示 */
const build = (): string => { const v = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content.trim(); return v ? `<p class="build">${esc(v)}</p>` : ''; };
export function titleView(ui: Ui, h: TitleHooks): View {
  let page: 'main' | 'slots' | 'new' = 'main', cls: ClassId = 'sword', name = dice(''), mode: 'load' | 'new' = 'load', slot = 0; const all = (): (Meta | null)[] => Array.from({ length: SLOTS_N }, (_, i) => meta(i)); const latest = (): number => { const l = all(); let b = -1; l.forEach((m, i) => { if (m && (b < 0 || m.d.savedAt > l[b]!.d.savedAt)) b = i; }); return b; };
  const go = (p: typeof page): void => { page = p; h.stage(p === 'new' ? cls : null); ui.refresh(); ui.focus(p === 'main' ? '.mb' : p === 'slots' ? '.slot:not(.dis)' : '.go'); ui.hints(); }; const where = (m: Meta): string => m.area === 'rift' ? '烬渊' : DB.areaTexts.get(m.area)?.name ?? DB.areas.get(m.area)?.name ?? '';
  const main = (): string => { const l = latest(), m = l >= 0 ? meta(l) : null; return `<div class="tl"><h1>烬霄录</h1><p>天火落了三百年，灰还是热的</p></div><div class="mbs">${m ? `<button class="mb big" data-act="cont:${l}">继续<small>${esc(m.name)}　${m.level} 级${CLASS_NAME[m.cls]}　${where(m)}</small></button>` : ''}<button class="mb" data-act="new">新的轮回</button>${m ? '<button class="mb" data-act="load">择卷</button>' : ''}<button class="mb" data-act="settings">设置</button></div>`; };
  const slots = (): string => `<div class="tl sm"><h2>${mode === 'new' ? '落笔于何处' : '择卷'}</h2></div><div class="slots">${all().map((m, i) => `<div class="slw"><button class="slot${m ? ' has c-' + m.cls : ''}${!m && mode === 'load' ? ' dis' : ''}" data-act="slot:${i}">${m ? `<b>${esc(m.name)}</b><em>${m.level}<small>级</small></em><span>${CLASS_NAME[m.cls]}·${REALM_NAMES[m.realm] ?? ''}</span><span>${where(m)}</span><span>历时 ${hms(m.time)}</span>` : `<i>${'壹贰叁肆伍陆'[i]}</i><span>空卷</span>`}</button>${m ? `<button class="btn sm red" data-act="del:${i}" data-hold="1200">焚卷<small>按住</small></button>` : ''}</div>`).join('')}</div><div class="btns">${btn('back', '返回')}</div>`;
  const create = (): string => { const I = INFO[cls], sk = [...DB.skills.values()].filter((s) => s.cls === cls).sort((a, b) => a.unlock - b.unlock).slice(0, 6); return `<div class="clsl">${(['sword', 'talisman', 'monk'] as const).map((c) => `<button class="cl c-${c}${c === cls ? ' on' : ''}" data-act="cls:${c}"><b>${CLASS_NAME[c]}</b><small>${SCHOOL[c]}</small></button>`).join('')}</div><div class="cinfo"><h2>${CLASS_NAME[cls]}</h2><p class="ln">${I.line}</p><p>${I.how}</p><p class="rs">${resourceInfo(cls).name}：${I.res}</p><ul class="bars">${I.bars.map(([n, v]) => `<li><span>${n}</span>${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= v ? 'on' : ''}"></i>`).join('')}</li>`).join('')}</ul><div class="csk">${sk.map((s) => `<span class="ic" style="--c:${hex(s.color)}" data-nav data-k="${s.id}" data-tip="skill:${s.id}">${skillIcon(s)}</span>`).join('')}</div></div><div class="cname"><p class="later">开局之后，三派随时可换</p><label>名号</label><input id="heroname" maxlength="8" value="${esc(name)}" spellcheck="false" autocomplete="off">${btn('dice', '另取', { c: 'sm' })}${btn('back', '返回')}${btn('go', '踏入尘世', { c: 'pri go' })}</div>`; };
  const v: View = { id: 'title', title: '', kind: 'screen', sticky: true, first: '.mb,.go', open() { page = 'main'; h.stage(null); }, render: () => `<div class="tp p-${page}">${build()}${page === 'main' ? main() : page === 'slots' ? slots() : create()}</div>`,
    after(r) { const i = r.querySelector<HTMLInputElement>('#heroname'); if (i) { i.oninput = () => { name = i.value; }; i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }; } },
    key(k) { if (k === 'back' && page !== 'main') { ui.snd('back'); go('main'); return true; } if (page === 'new' && (k === 'tabL' || k === 'tabR')) { const L = ['sword', 'talisman', 'monk'] as const; cls = L[(L.indexOf(cls) + (k === 'tabL' ? 2 : 1)) % 3]!; h.stage(cls); ui.snd('tab'); ui.refresh(); return true; } if (page === 'new' && k === 'cmp') { name = dice(name); ui.refresh(); return true; } return false; },
    act: {
      cont: (i) => { const m = meta(Number(i)); if (m) h.play(Number(i), m.d); return false; }, new: () => { const e = all().findIndex((m) => !m); if (e >= 0) { slot = e; go('new'); } else { mode = 'new'; go('slots'); } return false; }, load: () => { mode = 'load'; go('slots'); return false; }, settings: () => { ui.open('settings'); return false; }, back: () => { go('main'); return false; },
      slot: (i) => { const n = Number(i), m = meta(n); if (mode === 'load') { if (m) h.play(n, m.d); return false; } if (m) { void ui.confirm({ title: `盖过「${m.name}」？`, text: `${m.level} 级${CLASS_NAME[m.cls]}，历时 ${hms(m.time)}。落笔之后，旧卷不可复得。`, ok: '盖过', danger: true, hold: 900 }).then((y) => { if (y) { slot = n; go('new'); } }); return false; } slot = n; go('new'); return false; },
      del: (i) => { deleteSlot(Number(i)); if (!all().some(Boolean)) page = 'main'; }, cls: (c) => { cls = c as ClassId; h.stage(cls); }, dice: () => { name = dice(name); }, go: () => { h.create(slot, cls, [...name.trim()].slice(0, 8).join('') || dice('')); return false; },
    }, hints: () => (page === 'new' ? [['ok', '选定'], ['tab', '换门派'], ['cmp', '另取名号'], ['back', '返回']] : page === 'slots' ? [['ok', '选定'], ['back', '返回']] : [['ok', '选定']]) };
  return v;
}
