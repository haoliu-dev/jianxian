import type { ItemInstance, SkillDef } from '../data/types';
import { DB, need } from '../data/registry';
import { QUALITY_NAME, SLOT_NAME } from '../data/types';
import { describeAffix, itemScore, qualityLabel } from '../sim/items';
import { cooldownOf, costOf, resourceInfo } from '../sim/hero';
import type { Sim } from '../sim/sim';
const STAT: Record<string, string> = { critChance: '暴击率', critDamage: '暴击伤害', attackSpeed: '攻击速度', maxLife: '气血', damage: '伤害', moveSpeed: '移动速度', resAll: '全抗性', cooldown: '冷却缩减', main: '道基', vit: '体魄', armor: '护甲', lifeRegen: '每秒回复', maxResource: '资源上限' };
const FLAT = new Set(['maxLife', 'main', 'vit', 'armor', 'lifeRegen', 'maxResource']);
export function itemHtml(it: ItemInstance, cmp?: ItemInstance): string {
  const b = need(DB.itemBases, it.base); const L = it.legendary ? DB.legendaries.get(it.legendary) : undefined, S = it.set ? DB.sets.get(it.set) : undefined; const rows = it.affixes.map((a) => { const d = DB.affixes.get(a.id); return `<li class="${d?.tier ?? 'minor'}">${describeAffix(a)}</li>`; }).join(''); const imp = (it.implicits ?? []).map((i) => `<li class="imp">${STAT[i.stat] ?? i.stat} +${FLAT.has(i.stat) ? i.value : (i.value * 100).toFixed(1).replace(/\.0$/, '') + '%'}</li>`).join('');
  const main = it.damage ? `<div class="big">${it.damage[0]}–${it.damage[1]}<small> 伤害 · 每秒 ${(b.aps ?? 1).toFixed(2)} 击</small></div>` : it.armor ? `<div class="big">${it.armor}<small> 护甲</small></div>` : ''; let diff = ''; if (cmp && cmp !== it) { const d = Math.round((itemScore(it) / Math.max(1, itemScore(cmp)) - 1) * 100); diff = `<div class="diff ${d >= 0 ? 'up' : 'dn'}">相较已装备 ${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}%</div>`; }
  return `<div class="tt q-${it.quality}"><h4>${it.name}</h4><div class="sub">${qualityLabel(it)} · ${SLOT_NAME[b.slot]}<span>物等 ${it.ilvl}</span></div>${main}<ul>${imp}${rows}</ul>${L ? `<div class="leg">${L.desc(it.roll ?? 0)}</div>` : ''}${S ? `<div class="set">${S.name}${S.bonuses.map((x) => `<p>(${x.count}) ${x.desc}</p>`).join('')}</div>` : ''}${it.sockets?.length ? `<div class="sock">${it.sockets.map((g) => (g ? '◆' : '◇')).join(' ')}</div>` : ''}${L?.lore ? `<div class="lore">${L.lore}</div>` : ''}${diff}</div>`;
}
export function skillHtml(sim: Sim, s: SkillDef, extra = ''): string { const cd = cooldownOf(sim, s.id), co = Math.round(costOf(sim, s.id)); return `<div class="tt"><h4>${s.name}</h4><div class="sub">${[co ? `消耗 ${co} ${resourceInfo(s.cls).name}` : '', cd ? `冷却 ${cd.toFixed(1)} 秒` : ''].filter(Boolean).join(' · ') || '无消耗'}</div><p>${s.desc(s)}</p>${s.flavor ? `<div class="lore">${s.flavor}</div>` : ''}${extra}</div>`; }
void QUALITY_NAME;
/** 全局浮窗：元素带 data-tip 回调即可。 */
export class Tooltip {
  private box: HTMLElement; private src = new Map<Element, () => string>();
  constructor(root: HTMLElement) { this.box = document.createElement('div'); this.box.className = 'tooltip'; root.appendChild(this.box); }
  bind(e: HTMLElement, f: () => string): void { this.src.set(e, f); e.addEventListener('pointerenter', () => this.show(e)); e.addEventListener('pointerleave', () => this.hide()); e.addEventListener('focus', () => this.show(e)); }
  show(e: Element): void { const f = this.src.get(e); const h = f?.() ?? ''; if (!h) { this.hide(); return; } this.box.innerHTML = h; this.box.classList.add('on'); const r = e.getBoundingClientRect(), w = this.box.offsetWidth, hh = this.box.offsetHeight; let x = r.right + 10; if (x + w > innerWidth - 8) x = r.left - w - 10; if (x < 8) x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)); let y = r.top + r.height / 2 - hh / 2; if (r.top > innerHeight * 0.8) y = r.top - hh - 12; this.box.style.transform = `translate(${x}px,${Math.max(8, Math.min(innerHeight - hh - 8, y))}px)`; }
  hide(): void { this.box.classList.remove('on'); }
}
