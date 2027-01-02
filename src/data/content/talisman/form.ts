import { defineContent, type Effect, type SkillDef } from '../../types';
import { effs } from '../../patch';

/** 符修化境·雷火天师：四招都带雷，主效果的位置不变，灵卷照样改得到。数字集中在这里调 */
export const LEI = { fire: 0.31, count: 3, bolt: 0.2, boltR: 2.2, frost: 0.3, fall: 1.4, field: 12, wait: 0.34, blink: 11, pool: 0.3, poolR: 4, rain: 0.6, big: 1.45, storm: 1.2 };
/** 普攻：三道火符自己寻敌，落在谁身上就往谁头上引一道雷 */
function fire(s: SkillDef): void {
  for (const p of effs(s, 'projectile')) { p.count = Math.max(LEI.count, (p.count ?? 1) + 2); p.spread = 46; p.homing = 300; p.damage!.coef *= LEI.fire; p.visual = 'storm_talisman'; (p.onHit ??= []).push({ kind: 'fx', id: 'storm_bolt', anchor: 'origin', scale: LEI.boltR }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: LEI.boltR }, damage: { coef: LEI.bolt, element: 'lightning', weight: 'light', knock: 0.1 } }); }
}
/** 战技：冻住整屏，随即万雷齐落，控着的全碎开 */
function frost(s: SkillDef): void {
  const t = s.stages[0]!.timeline[0]!; for (const e of effs(s, 'strike')) { if (e.shape.kind === 'circle') e.shape.r = LEI.field; e.damage.coef *= LEI.frost; } for (const e of effs(s, 'fx')) if (e.id === 'frost_ring') e.scale = LEI.field;
  t.do.push({ kind: 'fx', id: 'storm_gather', scale: LEI.field }, { kind: 'call', fn: 'ta_thunder', args: { r: LEI.field, coef: LEI.fall }, delay: LEI.wait }, { kind: 'shake', strength: 0.55, delay: LEI.wait });
  s.desc = () => `冻住身周 ${LEI.field} 米，随即万雷齐落，冻住的全部碎开。`;
}
const pool = (): Effect[] => [
  { kind: 'zone', visual: 'storm_pool', tag: 'ta_pool', anchor: 'origin', shape: { kind: 'circle', r: LEI.poolR }, duration: 4, interval: 0.4, maxActive: 3, damage: { coef: LEI.pool, element: 'lightning', weight: 'light', knock: 0, statuses: [{ id: 'chill', duration: 1 }] } },
  { kind: 'fx', id: 'storm_bolt', anchor: 'origin', scale: LEI.poolR }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: LEI.poolR }, damage: { coef: LEI.storm, element: 'lightning', weight: 'medium', knock: 0.6 } }];
/** 闪避：更远，原地炸开一片雷池；学了双生，落点也有一片 */
function blink(s: SkillDef): void { s.range = LEI.blink; for (const b of effs(s, 'blink')) { b.range = LEI.blink; (b.onLeave ??= []).push(...pool()); if (b.onArrive) b.onArrive.push(...pool()); } }
/** 绝技：范围再大一档，火雨里夹着雷 */
function rain(s: SkillDef): void {
  const c = effs(s, 'scatter')[0]; if (!c) return; for (const p of effs(s, 'projectile')) p.damage!.coef *= LEI.rain; for (const e of effs(s, 'strike')) if (e.shape.kind === 'circle') e.shape.r *= LEI.big; for (const e of effs(s, 'fx')) if (e.id === 'fire_circle' || e.id === 'inferno') e.scale = (e.scale ?? 7) * LEI.big;
  c.radius *= LEI.big; c.count = Math.round(c.count * 1.4); c.interval /= 1.4;
  s.stages[0]!.timeline[0]!.do.push({ kind: 'scatter', anchor: 'aim', count: 12, radius: c.radius, interval: 0.17, seekEnemies: 0.8, do: [{ kind: 'fx', id: 'storm_bolt', anchor: 'origin', scale: 3 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3 }, damage: { coef: LEI.storm, element: 'lightning', weight: 'medium', knock: 0.3 } }] });
}
export default defineContent({
  statuses: [{
    id: 'form_talisman', name: '雷火天师', desc: '离地三尺，符落雷随', kind: 'buff', duration: 99, hidden: true, icon: 'ta_rain', fx: 'storm_aura',
    power: {
      flags: { steady: 1 }, mods: [{ stat: 'cd:ta_frost', value: 0.5 }, { stat: 'ccReduction', value: 1 }, { stat: 'momentumGain', value: 0.6 }],
      skills: [{ skill: 'ta_fire', apply: fire }, { skill: 'ta_frost', apply: frost }, { skill: 'ta_blink', apply: blink }, { skill: 'ta_rain', apply: rain }],
    },
  }],
});
