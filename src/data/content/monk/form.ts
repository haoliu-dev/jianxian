import { defineContent, type Effect, type SkillDef } from '../../types';
import { effs } from '../../patch';

/** 体修化境·金刚法相：四招都大一倍，主效果的位置不变，灵卷照样改得到。数字集中在这里调 */
export const FA = { big: 1.5, fist: 0.68, wave: 0.72, waveR: 5.5, palm: 0.04, palmR: 2.5, rush: 1.3, dash: 12, width: 5.5, bell: 1.8, quell: 0.8 };
/** 普攻：每一拳都砸出一圈冲击波 */
function fist(s: SkillDef): void {
  s.stages.forEach((g, i) => {
    for (const e of effs({ ...s, stages: [g] }, 'strike')) { if (e.shape.kind === 'arc' || e.shape.kind === 'circle') e.shape.r *= FA.big; e.damage.coef *= FA.fist; } for (const e of effs({ ...s, stages: [g] }, 'fx')) if (e.id === 'fist_slam' || e.id === 'ring_wave') e.scale = (e.scale ?? 4) * FA.big;
    const k = i === 2 ? 1.8 : 1, r = FA.waveR * (i === 2 ? 1.3 : 1), add: Effect[] = [{ kind: 'fx', id: 'dharma_wave', forward: 1.6, scale: r, params: { heavy: i === 2 ? 1 : 0 } }, { kind: 'strike', forward: 1.6, shape: { kind: 'circle', r }, damage: { coef: FA.wave * k, element: 'holy', weight: 'heavy', knock: 0.8, up: i === 2 ? 0.8 : 0 } }, { kind: 'shake', strength: i === 2 ? 0.45 : 0.24 }]; g.timeline[0]!.do.push(...add);
  });
}
/** 战技：法相一掌拍下，当场反震全场，不用先挨打 */
function palm(s: SkillDef): void {
  const keep = effs(s, 'status').filter((e) => e.id !== 'mo_iron'), g = s.stages[0]!; delete s.recast; g.anim = 'cast_slam'; g.duration = 0.5; g.cancelAt = 0.34; g.moveCancelAt = 0.36;
  g.timeline = [{ at: 0.04, do: [{ kind: 'fx', id: 'dharma_palm', scale: 9 }, ...keep] }, { at: 0.24, do: [{ kind: 'call', fn: 'mo_release', args: { k: FA.palm, wide: FA.palmR } }, { kind: 'shake', strength: 0.8 }] }];
  s.desc = () => '法相一掌拍下，当场反震全场，不用硬扛。';
}
/** 闪避：直线碾过去，撞到的全飞，停下再震一圈 */
function charge(s: SkillDef): void {
  for (const d of effs(s, 'dash')) {
    d.distance = FA.dash; d.time = 0.32; d.width = FA.width; d.drag = false; if (d.damage) Object.assign(d.damage, { coef: d.damage.coef * FA.rush, weight: 'massive', knock: 4.5, up: 1.4 });
    for (const e of d.onImpact ?? []) { if (e.kind === 'fx') e.scale = (e.scale ?? 4) * FA.big; if (e.kind === 'strike' && e.shape.kind === 'circle') e.shape.r *= FA.big; }
    (d.onEnd ??= []).push({ kind: 'fx', id: 'dharma_wave', anchor: 'origin', scale: 6, params: { heavy: 1 } }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 6 }, damage: { coef: FA.bell, element: 'holy', weight: 'massive', knock: 2, up: 0.8 } }, { kind: 'shake', strength: 0.5 });
  }
  for (const e of effs(s, 'fx')) if (e.id === 'charge_start') { e.id = 'dharma_rush'; e.params = { len: FA.dash }; }
}
/** 绝技：跳得更高，砸得更宽 */
function quell(s: SkillDef): void {
  for (const l of effs(s, 'leap')) l.height = 6.5; for (const e of effs(s, 'strike')) if (e.shape.kind === 'circle') { e.shape.r *= FA.big; e.damage.coef *= FA.quell; } for (const e of effs(s, 'fx')) if (e.id === 'quell_slam' || e.id === 'nirvana') e.scale = (e.scale ?? 8) * FA.big;
}
export default defineContent({
  statuses: [{
    id: 'form_avatar', name: '金刚法相', desc: '身量大一倍，拳拳震地', kind: 'buff', duration: 99, hidden: true, icon: 'mo_avatar', fx: 'dharma_aura',
    power: {
      flags: { harden: 0.35 }, mods: [{ stat: 'cd:mo_iron', value: 0.5 }, { stat: 'ccReduction', value: 1 }, { stat: 'momentumGain', value: 0.6 }], triggers: [{ on: 'hit', icd: 0.3, do: [{ kind: 'heal', pct: 0.01 }] }],
      skills: [{ skill: 'mo_fist', apply: fist }, { skill: 'mo_iron', apply: palm }, { skill: 'mo_charge', apply: charge }, { skill: 'mo_quell', apply: quell }],
    },
  }],
});
