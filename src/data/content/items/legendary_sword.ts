import { defineContent, type ProjectileEffect, type ScatterEffect } from '../../types';
const p = (v: number) => Math.round(v * 100) + '%';
/** 剑修仙器样例：每件改机制。更多件请在 content/items/ 另建文件。 */
export default defineContent({
  legendaries: [
    { id: 'leg_wuming', name: '无鸣', base: 'sword_iron', cls: 'sword', affixes: ['main', 'critdmg'], roll: { min: 0.6, max: 0.9, pct: true }, lore: '铸剑师耳聋后所造。他说此剑出鞘时有声，旁人都说没有。', desc: (r) => `流云三式第三段额外斩出一道剑气，造成 ${p(r)} 武器伤害并贯穿敌人。`,
      power: (r) => ({ skills: [{ skill: 'sw_flow', apply: (s) => { s.stages[2]?.timeline[0]?.do.push({ kind: 'projectile', visual: 'sword_wave', speed: 24, radius: 1.3, range: 11, pierce: -1, damage: { coef: r, element: 'physical', weight: 'medium', knock: 0.8 } }); } }] }) },
    { id: 'leg_guiyuan', name: '归元剑匣', base: 'off_sheath', cls: 'sword', affixes: ['t_sword', 'cdr'], roll: { min: 0.9, max: 1.4, pct: true }, lore: '匣中本有万剑，如今只剩回声。', desc: (r) => `万剑归宗的剑落地后停留 6 秒。施放游龙步斩时，它们全部飞回穿敌，每柄造成 ${p(r)} 伤害。`,
      power: (r) => ({ skills: [
        { skill: 'sw_rain', apply: (s) => { for (const e of s.stages[0]!.timeline[0]!.do) if (e.kind === 'scatter') for (const q of (e as ScatterEffect).do) if (q.kind === 'projectile') ((q as ProjectileEffect).onEnd ??= []).push({ kind: 'zone', visual: 'planted_sword', anchor: 'origin', shape: { kind: 'circle', r: 0.5 }, duration: 6, interval: 0, tag: 'recall_sword', maxActive: 40 }); } },
        { skill: 'sw_dash', apply: (s) => { s.stages[0]!.timeline[0]!.do.push({ kind: 'call', fn: 'recall_swords', args: { coef: r } }); } } ] }) },
    { id: 'leg_yuedong', name: '跃冻履', base: 'boots_straw', affixes: ['move'], roll: { min: 1.2, max: 1.8, pct: true }, lore: '踏过忘川的人说，水面其实是冰。', desc: (r) => `闪避在原地留下寒爆，对 3 米内敌人造成 ${p(r)} 冰霜伤害并冰封 1 秒。`,
      power: (r) => ({ triggers: [{ on: 'dodge', do: [{ kind: 'fx', id: 'frost_burst', anchor: 'origin', scale: 3 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3 }, damage: { coef: r, element: 'cold', weight: 'medium', statuses: [{ id: 'freeze', duration: 1 }] } }] }] }) },
    { id: 'leg_shijin', name: '拾烬', base: 'ring_bronze', affixes: ['crit'], roll: { min: 1.5, max: 2.2, pct: true }, lore: '烬灾那夜，有人在废墟里捡了一整夜的戒指。', desc: (r) => `击杀敌人有 25% 概率使其爆成余烬，对 3 米内敌人造成 ${p(r)} 火焰伤害。`,
      power: (r) => ({ triggers: [{ on: 'kill', chance: 0.25, do: [{ kind: 'fx', id: 'ember_burst', anchor: 'origin', scale: 3 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3 }, damage: { coef: r, element: 'fire', weight: 'medium', knock: 1 } }] }] }) },
    { id: 'leg_buwen', name: '不问归期', base: 'amulet_bone', affixes: ['damage'], roll: { min: 0.06, max: 0.09, pct: true }, lore: '坠子背面刻着一个日期，被人细细磨去了。', desc: (r) => `每有一名敌人在 6 米内，伤害提高 ${p(r)}，至多 6 层。`, power: (r) => ({ dynamic: [{ per: 'enemiesNear', radius: 6, max: 6, mod: { stat: 'damage', value: r } }] }) },
    { id: 'leg_zhixin', name: '纸新娘的盖头', base: 'head_cloth', affixes: ['vit', 'cdr'], roll: { min: 0.35, max: 0.5, pct: true }, source: ['paper_doll'], lore: '她在火里等了三天，等来的是另一具纸人。', desc: (r) => `受到致命伤害时不死并免疫伤害 1.5 秒（冷却 90 秒）；低血时减伤 ${p(r)}（按损失气血比例）。`, power: (r) => ({ flags: { cheatDeath: 90 }, dynamic: [{ per: 'missingLife', max: 1, mod: { stat: 'damageReduction', value: r } }] }) },
  ],
});
