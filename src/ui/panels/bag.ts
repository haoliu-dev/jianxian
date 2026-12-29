import { SLOTS } from '../../data/types';
import { armorDR, xpNeed } from '../../data/curves';
import { DB } from '../../data/registry';
import { equipBest, evaluate } from '../../sim/itemeval';
import { resourceInfo } from '../../sim/hero';
import { sortItems, temperAll, temperReady } from '../../sim/crafting';
import { REALM_NAMES } from '../../sim/world_api';
import type { Sim } from '../../sim/sim';
import { btn, type Ui, type View } from '../core';
import { big, hms, num, pct } from '../dom';
import { glyph } from '../glyph';
import { matIcon } from '../icons';
import { cell } from '../items';
import { cmpBegin } from '../tooltip';
import { fmtStat, statInfo } from '../statname';

export const CLASS_NAME = { sword: '剑修', talisman: '符修', monk: '体修' } as const; export const SCHOOL = { sword: '凌霄剑宗', talisman: '太乙符箓门', monk: '不动金刚寺' } as const;
export const purse = (s: Sim): string => `<div class="purse"><span data-tip="t:灵石：洗炼、开孔的花费">${matIcon('gold')}${num(s.hero.gold)}</span><span data-tip="t:余烬：强化装备的唯一材料，拆解装备所得">${matIcon('ember')}${num(s.hero.ember)}</span></div>`;
const G1: [string, string[]][] = [
  ['杀伐', ['weaponDamage', 'aspd', 'main', 'damage', 'critChance', 'critDamage', 'dmgVsElite', 'dmgVsCC', 'dmgClose', 'dmgFar', 'areaSize', 'dotDamage', 'resPen']],
  ['守御', ['maxLife', 'vit', 'armor', 'dr', 'resAll', 'res', 'dodgeChance', 'blockChance', 'damageReduction', 'eliteReduction', 'thorns', 'lifeRegen', 'lifeOnHit', 'lifeOnKill']],
  ['周天', ['maxResource', 'resourceRegen', 'cooldown', 'resourceCost', 'resourceGain', 'moveSpeed', 'dodgeRecharge', 'luck']],
];
const NOTE: Record<string, string> = { main: '每点提高 0.2% 伤害', vit: '每点增加 10 点气血上限', armor: '按攻击者等级折算为减伤', resAll: '对所有元素伤害的减免', critDamage: '暴击时额外造成的伤害', luck: '提高宝品以上装备的掉落', cooldown: '至多 60%', weaponDamage: '所有技能伤害以此为基数' };
export function statRows(s: Sim): string {
  const S = s.player.stats; const row = (n: string, v: string, tip = ''): string => `<li${tip ? ` data-tip="t:${tip}"` : ''}><span>${n}</span><b>${v}</b></li>`;
  return G1.map(([t, l]) => `<h5>${t}</h5><ul>${l.map((k) => { if (k === 'aspd') return row('每秒攻击', (S.get('attackSpeed') * 1.3).toFixed(2)); if (k === 'dr') return row('护甲减伤', pct(armorDR(S.get('armor'), s.hero.level))); if (k === 'moveSpeed') return row('移动速度', S.get('moveSpeed').toFixed(1) + ' 米/秒'); if (k === 'dodgeRecharge') return row('闪避回充', S.get('dodgeRecharge').toFixed(1) + ' 秒'); if (k === 'maxResource') return row(resourceInfo(s.hero.cls).name + '上限', num(S.get('maxResource'))); if (k === 'res') return (['physical', 'fire', 'lightning', 'cold', 'poison'] as const).map((e) => [e, S.get(`res:${e}`)] as const).filter(([, v]) => v).map(([e, v]) => row(statInfo('res:' + e)[0], pct(v))).join(''); const v = S.get(k as 'main'); if (!v && !['critChance', 'resAll', 'cooldown', 'damage'].includes(k)) return ''; return row(statInfo(k)[0], fmtStat(k, v), NOTE[k]); }).join('')}</ul>`).join('');
}
export function bagView(ui: Ui, sim: () => Sim, msg: (t: string) => void, doll: () => string): View {
  const v: View = { id: 'bag', title: '行囊', kind: 'full', ribbon: true, first: '.grid .cell.has',
    render() {
      const s = sim(), h = s.hero; cmpBegin(s); const n = h.bag.filter(Boolean).length; const eq = SLOTS.map((x) => `<div class="es e-${x}">${cell('equip:' + x, h.equip[x], s, { ghost: x })}</div>`).join('');
      const grid = `<div class="gridwrap"><div class="grid">${h.bag.map((it, i) => cell('bag:' + i, it, s)).join('')}</div><footer>${purse(s)}<span class="cnt${n >= 60 ? ' full' : ''}">${n}/60</span>${btn('sort', '整理', { c: 'sm' })}</footer><p class="kbh kbmonly">右键装备　左键更多　拖动换位　Shift+左键上锁</p></div>`;
      const E = evaluate(s), need_ = xpNeed(h.level), R = DB.realms.get(String(h.realm)); return `<div class="bagfull"><div class="charstat"><div class="pwr"><div data-tip="t:按当前技能与装备估算的每秒输出。触发类效果不计入。"><small>伤害</small><b>${big(E.damage)}</b></div><div data-tip="t:扛得住多少伤害：气血、护甲、抗性与减免的合计。"><small>坚韧</small><b>${big(E.toughness)}</b></div></div><div class="stats" data-scroll="stats">${statRows(s)}</div></div><div class="doll"><div class="who"><h3>${h.name}</h3><p>${SCHOOL[h.cls]}·${CLASS_NAME[h.cls]}　${R?.name ?? REALM_NAMES[h.realm] ?? ''}　${h.level} 级</p><div class="xb"><i style="width:${Math.min(100, (h.xp / need_) * 100)}%"></i></div></div><div class="fig">${doll()}</div>${eq}<div class="quick">${btn('best', `${glyph('wear')}一键换上更强的`, { c: 'pri', k: 'best' })}${btn('temper', '一键强化', { k: 'temper', dis: temperReady(s) ? null : '余烬不足，或已强化到当前修为的上限' })}</div><div class="life"><span>历时 ${hms(h.playTime)}</span><span>斩敌 ${num(h.stats.kills)}</span><span>身死 ${num(h.stats.deaths)}</span></div></div>${grid}</div>`;
    },
    act: { sort: () => { sortItems(sim()); }, best: () => { const n = equipBest(sim()); ui.snd(n ? 'equip' : 'error'); msg(n ? `换上 ${n} 件更强的` : '身上已是最好的'); }, temper: () => { const r = temperAll(sim()); if (r.ok) { ui.snd('stamp'); msg(`强化 ${r.count} 次`); } else { ui.snd('error'); msg(r.reason); } } },
    key(k) { if (k === 'cmp' && !ui.focused?.dataset.ref) { v.act!.best!('', ui.root); ui.refresh(); return true; } return false; },
    close() { const h = sim().hero; for (const i of h.bag) if (i) i.isNew = false; },
    hints() { return [['ok', '装备'], ['alt', '分解·上锁'], ['cmp', '切换比较'], ['scroll', '滚动'], ['back', '返回']]; },
  }; return v;
}
