import type { ItemInstance, ItemSlot, SlotId } from '../data/types';
import { DB, need } from '../data/registry';
import { CLASS_IDS, SLOT_NAME } from '../data/types';
import { CLASS_ZH } from '../sim/switch';
import { fitsClass, compareItem, dormant, statLines, type Compare, type StatLine } from '../sim/itemeval';
import { emberOf } from '../sim/loot';
import { slotOf, temperView } from '../sim/crafting';
import type { Sim } from '../sim/sim';
import { esc } from './dom';
import { glyph } from './glyph';
import { itemIcon, matIcon } from './icons';

export const SLOT_ZH = (s: SlotId): string => SLOT_NAME[s.startsWith('ring') ? 'ring' : (s as ItemSlot)];
/** ▲ 绿 / ▼ 红；小于半个百分点不写；翻了几倍的写“大增”，不报吓人的数 */
export const pctDiff = (n: string, v: number): string => { const p = Math.round(v * 100); if (v > 3 || v < -0.75) return `<span>${n} <b class="${v > 0 ? 'u' : 'n'}">${v > 0 ? '▲大增' : '▼大减'}</b></span>`; return `<span>${n} ${p ? `<b class="${p > 0 ? 'u' : 'n'}">${p > 0 ? '▲' : '▼'}${Math.abs(p)}%</b>` : '<b>不变</b>'}</span>`; };
const VERDICT: Record<Compare['verdict'], [string, string]> = { better: ['更强', 'up'], same: ['相当', 'eq'], worse: ['更弱', 'dn'], depends: ['看打法', 'dep'] };
const d = (l: StatLine): string => (l.deltaText ? `<i class="${(l.delta ?? 0) > 0 ? 'u' : 'n'}">${l.deltaText}</i>` : l.delta === undefined ? '' : '<i></i>');
const power = (it: ItemInstance): string => { const L = it.legendary ? DB.legendaries.get(it.legendary) : undefined; return L ? L.desc(it.roll ?? 0) : ''; };
/** 主属性一个大数，副属性一条一行 */
function stats(l: StatLine[]): string { const m = l.find((x) => x.main && !x.gone), s = l.filter((x) => !x.main && !x.gone); return `${m ? `<div class="ic-m"><span>${m.label}</span><b>${m.text}</b>${d(m)}</div>` : ''}${s.length ? `<ul class="ic-s">${s.map((x) => `<li${x.top ? ' class="top"' : ''}><span>${x.label}</span><b>${x.text}</b>${d(x)}</li>`).join('')}</ul>` : ''}`; }
function setLine(sim: Sim, it: ItemInstance, full: boolean): string {
  const S = it.set ? DB.sets.get(it.set) : undefined; if (!S) return ''; const own = new Set(Object.values(sim.hero.equip).filter((x) => x?.set === S.id).map((x) => x!.setPiece ?? x!.name)), n = own.size, eff = n >= 2 ? n + (sim.player.flags.setMinus ?? 0) : n;
  return `<div class="ic-set"><b>${S.name}</b>　身上 ${n}/${S.pieces.length} 件</div>${full ? S.bonuses.map((x) => `<p class="ic-b${eff >= x.count ? ' on' : ''}"><b>${x.count} 件</b>${x.desc}</p>`).join('') : ''}`;
}
/** 详情：平时收着，按住 LT / Alt 才在右半边展开 */
function detail(sim: Sim, it: ItemInstance, l: StatLine[]): string {
  const L = it.legendary ? DB.legendaries.get(it.legendary) : undefined, r = L?.roll, codex = L ? (L.id in sim.hero.codex ? (sim.hero.codex[L.id]! >= (it.roll ?? 0) ? '已收录' : '拆掉可更新') : '拆掉即收录') : '';
  const row = (a: string, b: string, c = ''): string => `<div><span>${a}</span><span${c ? ` class="${c}"` : ''}>${b}</span></div>`;
  return `<div class="ic-det">${l.filter((x) => !x.gone && x.range).map((x) => row(x.label, x.range)).join('')}${r && r.min !== r.max ? row('能力强弱', r.pct ? `${Math.round(r.min * 100)}%–${Math.round(r.max * 100)}%` : `${r.min}–${r.max}`) : ''}${l.filter((x) => x.gone && x.deltaText).map((x) => row(`少了${x.label}`, x.deltaText!, 'n')).join('')}${codex ? row('万宝录', codex) : ''}${row('拆得余烬', String(emberOf(it)))}${row('物等', String(it.ilvl))}</div>`;
}
/** 装备卡。第一行就是结论。worn=这件穿在哪个部位；more=展开详情 */
export function itemCard(sim: Sim, it: ItemInstance, o: { worn?: SlotId; more?: boolean; btns?: string; hint?: boolean } = {}): string {
  const c = o.worn ? null : compareItem(sim, it), l = o.worn ? statLines(sim, it, o.worn) : c ? c.perStat : statLines(sim, it), z = o.worn ? dormant(sim, it) : c?.dormant, pw = power(it), old = c ? sim.hero.equip[c.slot] : undefined;
  let h = `<div class="icard${o.more ? ' wide' : ''} q-${it.quality}${it.ancient ? ' anc' : ''}">${o.more ? '<div class="ic-two"><div>' : ''}`;
  if (c) { const [t, k] = VERDICT[c.verdict]; h += `<div class="ic-v ${k}">${t}${c.salvageable ? '<small>可拆</small>' : ''}</div><div class="ic-d">${pctDiff('伤害', c.damage)}${pctDiff('坚韧', c.toughness)}</div>`; } else if (!o.worn) h += `<div class="ic-v dn">${CLASS_IDS.filter((x) => fitsClass(it, x)).map((x) => CLASS_ZH[x]).join('、')}所用</div>`;
  h += `<div class="ic-n"><div class="cell has q-${it.quality}">${itemIcon(it)}</div><div><b>${esc(it.name)}</b><small>${SLOT_NAME[slotOf(it)]}${it.ancient ? '　上古' : ''}${it.locked ? '　已锁' : ''}${it.lent ? `　折自${CLASS_ZH[it.lent.from]}的「${esc(it.lent.name)}」` : ''}</small></div></div>`;
  if (pw) h += `<p class="ic-l">${pw}</p>`; if (z) h += `<p class="ic-z">${z}</p>`; h += stats(l) + (o.more ? '' : setLine(sim, it, false));
  if (c && c.verdict !== 'better') h += `<p class="ic-r">${c.reason}</p>`; if (o.more) h += `</div><div>${setLine(sim, it, true)}${detail(sim, it, l)}</div></div>`;
  return `${h}${o.btns ?? ''}${o.hint === false ? '' : `<div class="ic-f">${old ? `<span>对比　${esc(old.name)}</span>` : c ? '<span>原来空着</span>' : '<span></span>'}${o.more ? '' : `<span class="ic-k"><span class="padonly">${glyph('subL')}</span><kbd class="kbmonly">Alt</kbd>按住看详情</span>`}</div>`}</div>`;
}
/** 选中身上的部位：上半截强化，下半截是这件本身 */
export function temperCard(sim: Sim, slot: SlotId, o: { more?: boolean } = {}): string {
  const it = sim.hero.equip[slot]; if (!it) return `<div class="icard"><div class="ic-t">${SLOT_ZH(slot)}</div><p class="ic-r">还空着。先打一件回来。</p></div>`; const v = temperView(sim, slot), full = v.level >= v.cap, at = v.nextAt || v.level, lo = Math.max(0, at - 5);
  return `<div class="icard${o.more ? ' wide' : ''} q-${it.quality}"><div class="ic-t">强化·${SLOT_ZH(slot)}</div><div class="ic-up"><b data-lv="${slot}">+${v.level}</b>${full ? '<u>已到顶</u>' : `<u>→</u><em>+${v.level + 1}</em>${pctDiff('伤害', v.damage).includes('不变') ? pctDiff('坚韧', v.toughness) : pctDiff('伤害', v.damage)}`}</div>${v.nextAt && !o.more ? `<div class="ic-p">${[1, 2, 3, 4, 5].map((i) => `<i class="${lo + i <= v.level ? 'f' : lo + i === v.level + 1 ? 'nxt5' : ''}"></i>`).join('')}</div><div class="ic-q"><span>再 ${v.toNext} 级到 +${v.nextAt}</span><span class="u">副属性 +5%</span></div>` : ''}${full || o.more ? '' : `<button class="ic-go nonav${v.blocked ? ' dis' : ''}" data-act="tm:${slot}">${v.blocked ? v.blocked : `<span class="padonly">${glyph('ok')}</span>强化　${matIcon('ember')}${v.ember}`}</button>`}${itemCard(sim, it, { worn: slot, ...(o.more ? { more: true } : {}) }).replace('class="icard', 'class="icard in')}</div>`;
}
