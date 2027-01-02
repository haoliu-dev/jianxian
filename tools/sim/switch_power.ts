import { CLASS_IDS, type ClassId, type ItemQuality, type ItemSlot, type SlotId } from '../../src/data/types';
import { EventBus } from '../../src/core/events';
import { bare, evaluate } from '../../src/sim/itemeval';
import { rollItem } from '../../src/sim/itemgen';
import { Sim } from '../../src/sim/sim';
import { bestPassive, fillPassive, spreadParagon } from '../../src/sim/nudge';
import { stand } from '../../src/sim/switch';
import { kit } from './stage';
const SL: SlotId[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
export function geared(cls: ClassId, lv: number, q: ItemQuality, seed: number): Sim { const s = new Sim(new EventBus(), seed); s.newHero(cls); const h = s.hero; h.level = lv; h.realm = lv >= 60 ? 3 : lv >= 30 ? 2 : 0; h.paragonLevel = lv >= 60 ? 40 : 0; s.debug.noSpawn = true; s.enterArea('qixia_town'); kit(s); for (const sl of SL) h.equip[sl] = rollItem(s, lv, { quality: q, slot: sl.replace(/\d/, '') as ItemSlot }); kit(s); spreadParagon(s); for (let p = bestPassive(s); p; p = bestPassive(s)) fillPassive(s, p); h.seen['flag:three_lives'] = true; s.player.life = s.player.maxLife; return s; }
/** 换过去那身的面板，除以那派自己按同样品质掷的一身；以及推演一次的毫秒数 */
export default function main(): void {
  for (const lv of [30, 60]) for (const q of ['rare', 'legendary', 'set'] as const) for (const to of CLASS_IDS) { let nat = 0, nt = 0; const N = 12; for (let i = 0; i < N; i++) { const e = evaluate(stand(geared(to, lv, q, 100 + i), to)); nat += Math.log(e.damage); nt += Math.log(e.toughness); } for (const c of CLASS_IDS) if (c !== to) { let d = 0, t = 0, ms = 0, mx = 0; for (let i = 0; i < N; i++) { const s = geared(c, lv, q, i + 1), t0 = performance.now(), v = stand(s, to), u = performance.now() - t0, e = evaluate(v); ms += u; mx = Math.max(mx, u); d += Math.log(e.damage); t += Math.log(e.toughness); } console.log(`${lv} ${q} ${c}→${to} 伤害 ${Math.exp((d - nat) / N).toFixed(2)} 坚韧 ${Math.exp((t - nt) / N).toFixed(2)} 推演 ${(ms / N).toFixed(1)}ms 最长 ${mx.toFixed(1)}`); } } void bare;
}
