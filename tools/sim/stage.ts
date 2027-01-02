import { need, DB } from '../../src/data/registry';
import type { Actor } from '../../src/sim/actor';
import { EventBus } from '../../src/core/events';
import { CHARM, charmsOf } from '../../src/data/charms';
import { attrsOf, capOf } from '../../src/data/gear';
import { CHARM_DROP, temperCapAt } from '../../src/data/loot_tables';
import { SLOT_CATS, SLOTS, type ClassId } from '../../src/data/types';
import { fitSlots, refreshHero, skillsOf, wornOf } from '../../src/sim/hero';
import { Sim } from '../../src/sim/sim';

const KEYS = ['普攻', '战技', '绝技', '闪避'] as const, CLS = { sword: '剑修', talisman: '符修', monk: '体修' } as const;
/** 与游戏里升级同一套规则：每键一招，到级就有。模拟用的主角一律走这里，不另造招式表。 */
export function kit(sim: Sim): void { fitSlots(sim.hero); refreshHero(sim); kitOk(sim); }
/** 该有的招式缺一样就报错：错的角色跑出来的数比没有数更糟 */
export function kitOk(sim: Sim): void {
  const h = sim.hero, bad: string[] = [];
  skillsOf(h.cls).forEach((d, i) => { const l = h.slots[i]; if (d.unlock <= h.level ? l?.skill !== d.id : !!l) bad.push(`${KEYS[i]}不对`); });
  if (bad.length) throw new Error(`${CLS[h.cls]} ${h.level} 级角色不对：${bad.join('、')}`);
}
/** 开场检查：打印主角与场上敌人，并断言敌人只有 foes 和它们自己的部件。每次出数前调用；quiet 只断言，返回的那行自己收着。 */
export function stage(sim: Sim, foes: readonly Actor[], quiet = false): string {
  kitOk(sim); const h = sim.hero, own = new Set(foes.map((f) => f.id)), on = sim.actors.filter((a) => a.kind === 'monster' && !a.good && !a.dead), more = on.filter((a) => !own.has(a.id) && !own.has(a.owner));
  const line = `${CLS[h.cls]} ${h.level} 级 | ${h.slots.map((l, i) => (l ? need(DB.skills, l.skill).name : `${KEYS[i]}无`)).join(' ')} | 兵刃 +${h.gear.weapon.temper}　特效 ${Object.values(wornOf(h)).map((id) => CHARM.get(id)?.name ?? '无').join(' ')} | 敌人 ${on.map((a) => a.def?.name ?? a.defId).join('、') || '无'}`;
  if (!quiet) console.log(line); if (more.length) throw new Error(`场上不干净，多出 ${more.length} 个：${more.slice(0, 6).map((a) => a.defId).join('、')}\n${line}`); if (foes.some((f) => !on.includes(f))) throw new Error(`指定的敌人不在场\n${line}`); return line;
}
/** 照正常进度该有的一身：属性在上限的 fill 成、强化到等级给的上限、特效按等级该得的几张、境界补满。layer 给已过的最深层；rank 特效几品 */
export function grown(cls: ClassId, lv: number, seed = 1, o: { layer?: number; fill?: number; temper?: number; rank?: number; charms?: readonly string[] } = {}): Sim {
  const s = new Sim(new EventBus(), `grown-${seed}`), h = (s.newHero(cls), s.hero), layer = o.layer ?? 0; s.debug.noSpawn = true; h.level = lv; for (const r of DB.realms.values()) if (r.level <= lv) h.realm = Math.max(h.realm, r.id); if (layer) h.stats.rift_best = layer;
  for (const k of SLOTS) h.gear[k] = { temper: o.temper ?? temperCapAt(lv, Math.floor(layer / 5)), attrs: attrsOf(k).map((a) => capOf(k, a, lv, layer) * (o.fill ?? 0.85)) };
  s.enterArea('qingming_road', seed); s.objects = []; for (const a of [...s.actors]) if (a.kind === 'monster') s.despawn(a); const own = charmsOf(cls).filter((c) => !c.base).sort((a, b) => Number(charmsOf(cls, a.key).indexOf(a)) - Number(charmsOf(cls, b.key).indexOf(b)) || SLOT_CATS.indexOf(a.key) - SLOT_CATS.indexOf(b.key)).filter((_, i) => lv >= (CHARM_DROP.fresh[i] ?? 60)); for (const c of own) h.charms[c.id] = o.rank ?? 1;
  for (const id of o.charms ?? own.slice(0, 4).map((c) => c.id)) { const c = CHARM.get(id); if (!c) continue; h.charms[id] = o.rank ?? 1; (h.worn[cls] ??= {})[c.key] = id; } kit(s); s.player.life = s.player.maxLife; return s;
}
