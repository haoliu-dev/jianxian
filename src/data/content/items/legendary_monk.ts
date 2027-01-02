import { defineContent } from '../../types';
import { append, effs, keyed, pct as p } from '../../patch';
/** 体修仙器。 */
export default defineContent({
  legendaries: [
    { id: 'leg_beng', name: '崩山', base: 'fist_wrap', needs: 'mo_fist', cls: 'monk', affixes: ['atk', 'aspd'], roll: { min: 0.6, max: 0.9, pct: true }, lore: '他一拳打在山上，山没有动。第二天，山搬走了。', desc: (r) => `崩拳每一拳都荡开震波，对 5 米内敌人造成 ${p(r)} 伤害。`,
      power: (r) => ({ skills: [{ skill: 'mo_fist', apply: (s) => { for (const g of s.stages) g.timeline[0]!.do.push({ kind: 'fx', id: 'ring_wave', scale: 5, delay: 0.08 }, { kind: 'strike', delay: 0.08, shape: { kind: 'circle', r: 5 }, damage: { coef: r, element: 'physical', weight: 'medium', knock: 0.3 } }); } }] }) },
    { id: 'leg_liedi', name: '地脉指环', base: 'ring_jade', cls: 'monk', affixes: ['atk', 'surge'], minLevel: 10, lore: '指环内侧刻着一条河，每逢地动，水位便涨一分。', ...keyed('primary') },
    { id: 'leg_fumo', name: '伏魔杵', base: 'off_fish', cls: 'monk', affixes: ['atk'], minLevel: 15, lore: '杵上三道凹痕，是三个不肯伏法的魔留下的牙印。', ...keyed('ultimate') },
    { id: 'leg_qianjun', name: '千军带', base: 'belt_bone', cls: 'monk', affixes: ['surge', 'life'], minLevel: 32, lore: '带上每一个扣眼，都曾系过一个人的头发。', ...keyed('core') },
    { id: 'leg_jingang', name: '撞钟人', base: 'boots_cloud', needs: 'mo_charge', cls: 'monk', affixes: ['atk'], minLevel: 14, roll: { min: 1.6, max: 2.4, pct: true }, lore: '寺里的钟碎了，撞钟的人就去撞别的。', desc: (r) => `金刚冲终点震地，对 3.5 米内造成 ${p(r)} 伤害并击飞；每撞中一名敌人，闪避冷却缩短 0.5 秒。`,
      power: (r) => ({ skills: [{ skill: 'mo_charge', apply: (s) => { for (const d of effs(s, 'dash')) (d.onEnd ??= []).push({ kind: 'fx', id: 'ground_slam', anchor: 'origin', scale: 3.5 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3.5 }, damage: { coef: r, element: 'physical', weight: 'heavy', knock: 1, up: 0.8 } }, { kind: 'shake', strength: 0.25 }); } }], triggers: [{ on: 'hit', if: { skill: 'mo_charge' }, do: [{ kind: 'cooldown', skill: 'dodge', reduce: 0.5 }] }] }) },
    { id: 'leg_shihou', name: '无舌狮', base: 'head_ghost', cls: 'monk', affixes: ['life', 'cdr'], minLevel: 28, lore: '石狮的舌头被人敲走了。此后每夜三更，它仍在吼。', ...keyed('core') },
    { id: 'leg_tiebu', name: '百衲金衣', base: 'chest_soldier', cls: 'monk', affixes: ['life', 'mastery'], minLevel: 34, lore: '一百个死人各出一块布，说是下次换他们替你挡。', ...keyed('core') },
    { id: 'leg_qinlong', name: '擒龙索', base: 'bracer_ghost', cls: 'monk', affixes: ['crit', 'life'], minLevel: 24, lore: '索的一端拴着手腕，另一端拴着所有不肯过来的东西。', ...keyed('core') },
    { id: 'leg_faxiang', name: '法相金轮', base: 'amulet_eye', cls: 'monk', affixes: ['atk'], minLevel: 40, lore: '佛像背后的光圈，拆下来是一个轮子，还在转。', ...keyed('ultimate') },
    { id: 'leg_xuesha', name: '血煞珠', base: 'off_beads_bone', cls: 'monk', affixes: ['atk', 'critdmg'], minLevel: 26, roll: { min: 0.15, max: 0.25, pct: true }, lore: '一百零八颗，颗颗是同一个人的。没人知道他哪来这么多骨头。', desc: (r) => `放战技扣 4% 气血，战技伤害提高 ${p(r)}。每放 5 次，把四周敌人扯到身边重创。`,
      power: (r) => ({ mods: [{ stat: 'tag:core', value: r }], skills: [{ skill: '*', apply: (s) => { if (!s.tags.includes('core')) return; for (const e of effs(s, 'strike')) e.damage.boss = 0.5; append(s, { kind: 'call', fn: 'it_pay_life', args: { pct: 0.04, floor: 0.3 } }); } }], triggers: [{ on: 'cast', if: { tag: 'core' }, count: 5, do: [{ kind: 'fx', id: 'rage_flare', scale: 2 }, { kind: 'fx', id: 'sweep_blood', scale: 7 }, { kind: 'knock', shape: { kind: 'circle', r: 7 }, dist: 4, dir: 'toward' }, { kind: 'call', fn: 'it_blood_burst', args: { r: 7, base: 4, per: 1.2, max: 10 } }, { kind: 'shake', strength: 0.4 }] }] }) },
    { id: 'leg_bumie', name: '不灭心灯', base: 'ring_bone', cls: 'monk', affixes: ['atk'], minLevel: 30, roll: { min: 2.5, max: 3.8, pct: true }, lore: '灯油是他自己的。', desc: (r) => `每受到 6 次伤害，心灯迸出金光，对 5 米内造成 ${p(r)} 金光伤害，并给你 6% 气血上限的护盾。`,
      power: (r) => ({ triggers: [{ on: 'hurt', count: 6, do: [{ kind: 'fx', id: 'gold_nova', anchor: 'self', scale: 5 }, { kind: 'strike', anchor: 'self', shape: { kind: 'circle', r: 5 }, damage: { coef: r, element: 'holy', weight: 'medium', knock: 1 } }, { kind: 'call', fn: 'it_add_shield', args: { pct: 0.06, max: 0.18, dur: 5 } }] }] }) },
    { id: 'leg_sheli', name: '舍利杖', base: 'staff_moon', cls: 'monk', affixes: ['atk', 'mastery'], minLevel: 38, roll: { min: 3, max: 5, pct: true }, lore: '杖头嵌着一枚牙。方丈说那是舍利，牙不同意。', desc: (r) => `格挡率提高 15%；受到伤害时，对 5 米内所有敌人造成你反震力 ${p(r)} 的金光伤害（每 0.3 秒至多一次）。自带 600 点反震力。`,
      power: (r) => ({ mods: [{ stat: 'blockChance', value: 0.15 }, { stat: 'thorns', value: 600 }], triggers: [{ on: 'hurt', icd: 0.3, do: [{ kind: 'call', fn: 'it_thorns_nova', args: { mult: r, r: 5 } }] }] }) },
  ],
});
