import { defineContent, type Effect, type SkillDef } from '../../types';
import { effs } from '../../patch';

/** 剑修化境·万剑随身：四招各换一副样子，主效果的位置不变，灵卷照样改得到。数字集中在这里调 */
export const WAN = { slash: 0.46, gale: 0.8, fly: 0.1, flies: 5, rain: 0.75, swords: 44, field: 8.5, cut: 3.2, dash: 10, fall: 1.1, big: 1.45, /** 剑气、剑雨（绝技略高些）打头目、小头目只算几成：清群要爽，头目别一口气打没 */ lone: 0.68 };
const GOLD = 0xffb640;
/** 普攻：剑弧放大转金，同一剑甩出一道长剑气，再齐射一把飞剑 */
function flow(s: SkillDef): void {
  s.stages.forEach((g, i) => {
    const t = g.timeline[0]!; for (const e of t.do) { if (e.kind === 'fx' && e.id === 'slash') { e.params = { ...e.params, r: Number(e.params?.r ?? 3) * 1.25, color: GOLD, heavy: 1 }; } if (e.kind === 'strike') { e.damage.coef *= WAN.slash; if (e.shape.kind === 'arc') e.shape.r *= 1.25; } }
    const k = i === 2 ? 1.9 : 1, add: Effect[] = [
      { kind: 'projectile', visual: 'sword_gale', speed: 30, radius: 3.4, range: 15, pierce: -1, hitsOnce: true, wall: 'pass', damage: { coef: WAN.gale * k, boss: WAN.lone, element: 'physical', weight: 'medium', knock: 0.5 } },
      { kind: 'projectile', visual: 'flying_sword_gold', speed: 24, radius: 0.5, range: 15, count: WAN.flies + (i === 2 ? 4 : 0), spread: i === 2 ? 150 : 90, homing: 420, pierce: 1, damage: { coef: WAN.fly * k, element: 'physical', weight: 'light', knock: 0.1 } },
    ]; t.do.push(...add);
  });
}
/** 战技：万剑归宗，剑雨铺满前方 */
function rain(s: SkillDef): void {
  const p = effs(s, 'projectile')[0], g = s.stages[0]!; if (!p) return; g.anim = 'cast_up'; g.poise = true; s.targeting = 'point'; s.range = 8;
  g.timeline = [{ at: 0.13, do: [{ kind: 'fx', id: 'sword_legion', anchor: 'aim', scale: WAN.field }, { kind: 'scatter', anchor: 'aim', count: WAN.swords, radius: WAN.field, interval: 0.028, seekEnemies: 0.72, delay: 0.16, do: [{ kind: 'projectile', visual: 'gold_rain_sword', anchor: 'origin', speed: 0, radius: 2.4, range: 0, sky: { height: 13, time: 0.26 }, damage: { ...p.damage!, coef: WAN.rain, boss: WAN.lone, weight: 'medium', knock: 0.3 } }] }, { kind: 'shake', strength: 0.35, delay: 0.4 }] }];
  s.desc = () => `万剑归宗：${WAN.swords} 柄剑从天而降，铺满前方。`;
}
/** 闪避：化一道剑光穿过去，路上全斩 */
function light(s: SkillDef): void {
  for (const d of effs(s, 'dash')) { d.distance = WAN.dash; d.width = 4.2; if (d.damage) d.damage.coef = WAN.cut; } for (const z of effs(s, 'zone')) for (const e of z.onEnd ?? []) { if (e.kind === 'fx') e.scale = 5; if (e.kind === 'strike' && e.shape.kind === 'circle') e.shape.r = 5; } // 惊鸿
  for (const e of effs(s, 'fx')) if (e.id === 'dash_streak') { e.id = 'light_rush'; e.attach = false; e.params = { len: WAN.dash }; }
}
/** 绝技：更宽、更重，落地再溅一圈剑 */
function fall(s: SkillDef): void {
  for (const e of effs(s, 'strike')) if (e.shape.kind === 'circle' && e.damage.weight === 'massive') { e.shape.r *= WAN.big; e.damage.coef *= WAN.fall; e.damage.boss = 0.76; } for (const e of effs(s, 'fx')) if (e.id === 'heaven_impact' || e.id === 'heaven_sword') e.scale = (e.scale ?? 6) * WAN.big;
  for (const l of effs(s, 'leap')) for (const e of l.onLand ?? []) if (e.kind === 'scatter') { e.count *= 2; e.interval /= 2; e.radius *= 1.3; } // 万仞
}
export default defineContent({
  statuses: [{
    id: 'form_sword', name: '万剑随身', desc: '剑随身走，招招成阵', kind: 'buff', duration: 99, hidden: true, icon: 'heaven', fx: 'sword_wings',
    power: {
      flags: { steady: 1 }, mods: [{ stat: 'cd:sw_wave', value: 0.5 }, { stat: 'ccReduction', value: 1 }, { stat: 'momentumGain', value: 0.6 }], triggers: [{ on: 'hit', icd: 0.3, do: [{ kind: 'heal', pct: 0.01 }] }],
      skills: [{ skill: 'sw_flow', apply: flow }, { skill: 'sw_wave', apply: rain }, { skill: 'sw_dash', apply: light }, { skill: 'sw_heaven', apply: fall }],
    },
  }],
});
