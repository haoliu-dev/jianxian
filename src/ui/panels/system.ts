import { rebind, type Action, type Input } from '../../input/input';
import { PHONE, TOUCH } from '../../input/device';
import type { ClassId } from '../../data/types';
import type { Sim } from '../../sim/sim';
import { switchOpen, switchView } from '../../sim/switch';
import { btn, slider, type Ui, type View } from '../core';
import { keyName, padGlyph } from '../glyph';
import type { Settings } from '../settings';

export interface MenuHooks { get<K extends keyof Settings>(k: K): Settings[K]; set<K extends keyof Settings>(k: K, v: Settings[K]): void; reset(): void; toTitle(): void; resetTutorial(): void; /** 换成另一派；换不成返回缘由 */ swap(c: ClassId): Promise<string | null>; /** 全屏开关；浏览器不支持时 can 为假 */ screen(): { can: boolean; on: boolean; toggle(): void } }

/** 换人：三派各一行，能换的点了就换。数据全在 sim/switch.ts 的 switchView */
export function swapView(ui: Ui, sim: () => Sim, h: MenuHooks, msg: (t: string, tone: 'info' | 'good' | 'bad') => void): View {
  let busy = ''; return { id: 'swap', title: '换人', kind: 'center', modal: true, cls: 'pause bare swap', first: '.mb:not(.on)',
    render: () => { const s = sim(), l = switchView(s), bar = l.find((r) => !r.on)?.bar; return `<h2>换人</h2><p class="dimt">${busy ? '这就换人…' : bar ?? '同一份进度，换一派来打'}</p><div class="mbs">${l.map((r) => `<button class="mb c-${r.cls}${r.on ? ' on' : ''}${r.cls === busy ? ' come' : ''}${busy ? (r.cls === busy ? '' : ' dis') : !r.on && r.bar ? ' dis' : ''}" data-act="to:${r.cls}">${r.name}<small>${s.hero.level} 级${r.on ? '　正在场上' : r.better ? `　多了 ${r.better} 件更强的` : ''}</small></button>`).join('')}</div>`; },
    act: { to: (c) => { if (busy) return false; if (c === sim().hero.cls) { ui.closeAll(); return false; } busy = c; ui.refresh(); void h.swap(c as ClassId).then((bad) => { if (bad) { ui.snd('error'); msg(bad, 'bad'); ui.refresh(); } else ui.closeAll(); }).finally(() => { busy = ''; ui.refresh(); }); return false; } }, hints: () => [['ok', '换他上'], ['back', '返回']] };
}
export function menuView(ui: Ui, h: MenuHooks, sim: () => Sim): View {
  return { id: 'menu', title: '暂停', kind: 'center', modal: true, cls: 'pause bare', first: '.mb',
    render: () => `<h2>暂歇</h2><div class="mbs">${[['resume', '回到游戏'], ...(switchOpen(sim().hero) ? [['swap', '换人']] : []), ['p:bag', '行囊'], ['p:skills', '功法'], ['p:quests', '任务'], ['p:map', '舆图'], ['settings', '设置'], ...(h.screen().can ? [['full', h.screen().on ? '退出全屏' : '全屏']] : []), ['quit', '存档并回到标题']].map(([a, n]) => `<button class="mb" data-act="${a}">${n}</button>`).join('')}</div>`,
    act: { resume: () => { ui.closeAll(); return false; }, p: (id) => { ui.closeAll(); ui.open(id); return false; }, swap: () => { ui.open('swap'); return false; }, settings: () => { ui.open('settings'); return false; }, full: () => { h.screen().toggle(); return false; }, quit: () => { ui.closeAll(); h.toTitle(); return false; } }, hints: () => [['ok', '选定'], ['back', '回到游戏']] };
}

const KB: [string, [Action, string][]][] = [
  ['招式', [['core', '战技'], ['ultimate', '绝技'], ['dodge', '闪避'], ['potion', '服丹'], ['stand', '原地施展']]],
  ['行动', [['interact', '交互'], ['wear', '换装强化'], ['trial', '渡劫（按住）'], ['guide', '引路'], ['portal', '回镇'], ['up', '向上走'], ['down', '向下走'], ['left', '向左走'], ['right', '向右走']]],
  ['界面', [['bag', '行囊'], ['skills', '功法'], ['quests', '任务'], ['map', '舆图'], ['minimap', '叠加地图'], ['menu', '菜单'], ['full', '全屏']]],
];
const PB: [Action, string][] = [['primary', '普攻'], ['core', '战技'], ['ultimate', '绝技'], ['dodge', '闪避'], ['interact', '交互'], ['potion', '服丹'], ['wear', '换装强化'], ['trial', '渡劫（按住）'], ['guide', '引路'], ['portal', '回镇'], ['bag', '行囊'], ['skills', '功法'], ['map', '舆图'], ['menu', '菜单']];

export function settingsView(ui: Ui, h: MenuHooks, input: Input): View {
  let wait = '';
  const row = (n: string, c: string, note = ''): string => `<div class="set-r"><span>${n}${note ? `<small>${note}</small>` : ''}</span>${c}</div>`;
  const tog = (k: 'dynRes' | 'fps' | 'numbers' | 'keyHint' | 'colorblind' | 'wasd' | 'vibration' | 'tutorial', n: string, note = ''): string => `<button class="set-r chk${h.get(k) ? ' on' : ''}" data-act="tog:${k}"><span>${n}${note ? `<small>${note}</small>` : ''}</span><i></i></button>`;
  const seg = (k: 'quality' | 'glyphs' | 'keep' | 'sub', n: string, l: [string, string][], note = ''): string => row(n, `<div class="seg">${l.map(([v, t]) => `<button class="${h.get(k) === v ? 'on' : ''}" data-act="seg:${k}/${v}">${t}</button>`).join('')}</div>`, note);
  const vol = (k: 'volMaster' | 'volMusic' | 'volSfx' | 'volAmbience', n: string): string => row(n, slider(k, h.get(k)));
  const T: Record<string, () => string> = {
    game: () => seg('keep', '行囊保留', [['legendary', '仅仙器'], ['rare', '宝品以上']], '低于此品且不比身上强的，入手即化为余烬') + row('更强提示', slider('upAt', h.get('upAt'), 0, 30, 2, '%'), '提升不到这个数的装备静静收进行囊，不弹卡片') + tog('numbers', '伤害飘字') + tog('keyHint', '气势提示键', '量表旁亮出此刻该按哪个键') + tog('tutorial', '新手提示') + row('重看提示', btn('hints', '从头再教', { c: 'sm' })) + row('镜头震动', slider('shake', h.get('shake'), 0, 100, 10, '%')) + row('界面缩放', slider('uiScale', h.get('uiScale'), 85, 110, 5, '%')) + seg('sub', '字幕大小', [['32', '标准'], ['38', '大'], ['46', '特大']]) + tog('colorblind', '色弱辅助', '品质与升降另以形状标出'),
    video: () => seg('quality', '画质', [...(PHONE ? [['phone', '手机'] as [string, string]] : []), ['low', '低'], ['medium', '中'], ['high', '高']]) + tog('dynRes', '动态分辨率', '吃力时自动降低清晰度，保住帧率') + tog('fps', '显示帧率') + (h.screen().can ? row('全屏', btn('full', h.screen().on ? '退出全屏' : '进入全屏', { c: 'sm' }), '记住这次的选择') : ''),
    audio: () => vol('volMaster', '总音量') + vol('volMusic', '音乐') + vol('volSfx', '音效') + vol('volAmbience', '环境'),
    keys: () => tog('wasd', 'WASD 移动', '关闭时左键点地行走') + `<p class="dimt">点一项后按下新键；Esc 作罢</p><div class="kbs">${KB.map(([t, l]) => `<section><h5>${t}</h5>${l.map(([a, n]) => (/^(up|down|left|right)$/.test(a) && !h.get('wasd') ? '' : `<button class="kbr${wait === a ? ' wait' : ''}" data-act="key:${a}"><span>${n}</span><b>${wait === a ? '按键…' : input.keys[a].map(keyName).join(' / ') || '未绑定'}</b></button>`)).join('')}</section>`).join('')}</div>`,
    pad: () => tog('vibration', '震动') + seg('glyphs', '按钮图标', [['auto', '自动'], ['xbox', 'Xbox'], ['ps', 'PlayStation']]) + `<p class="dimt">选一项后按下手柄按钮；左摇杆行走，右摇杆瞄准</p><div class="kbs two">${[PB.slice(0, 6), PB.slice(6)].map((l) => `<section>${l.map(([a, n]) => { const i = input.pad[a]; return `<button class="kbr${wait === 'p' + a ? ' wait' : ''}" data-act="pad:${a}"><span>${n}</span><b>${wait === 'p' + a ? '按钮…' : i === undefined ? '未绑定' : (i === 10 || i === 11 ? '按下 ' : '') + padGlyph(i, input.glyphSet)}</b></button>`; }).join('')}</section>`).join('')}</div>`,
  };
  const v: View = { id: 'settings', title: '设置', kind: 'center', modal: true, cls: 'wide', tab: 'game', first: '.body button,.body [data-slide]', tabs: () => [{ id: 'game', name: '玩法' }, { id: 'video', name: '画面' }, { id: 'audio', name: '声音' }, ...(TOUCH && input.device === 'touch' ? [] : [{ id: 'keys', name: '键鼠' }]), { id: 'pad', name: '手柄' }],
    render: () => `<div class="sets" data-scroll="set">${T[v.tab!]!()}</div><div class="btns">${btn('reset', '恢复默认', { c: 'sm', hold: 700 })}</div>`,
    slide(k, n) { h.set(k as 'shake', n); }, open() { wait = ''; }, close() { input.capture = null; wait = ''; },
    act: {
      tog: (k) => { h.set(k as 'fps', !h.get(k as 'fps')); }, seg: (a) => { const [k, x] = a.split('/') as ['quality', 'high']; h.set(k, x); }, reset: () => { h.reset(); }, hints: () => { h.resetTutorial(); ui.snd('stamp'); }, full: () => { h.screen().toggle(); return false; },
      key: (a) => { wait = a; input.capture = { pad: false, done: (c) => { wait = ''; if (typeof c === 'string') { const K = structuredClone(input.keys); for (const x of Object.keys(K) as Action[]) K[x] = K[x].filter((q) => q !== c); K[a as Action] = [c]; h.set('keys', K); } ui.refresh(); } }; },
      pad: (a) => { if (input.device !== 'pad') { ui.snd('error'); return; } wait = 'p' + a; input.capture = { pad: true, done: (c) => { wait = ''; if (typeof c === 'number') { h.set('pad', rebind(input.pad, a as Action, c)); } ui.refresh(); } }; },
    }, hints: () => [['ok', '更改'], ['tab', '换页'], ['back', '返回']] };
  return v;
}
