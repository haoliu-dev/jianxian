import { defineContent } from '../../types';
import { effs, note } from '../../patch';
type Piece = [string, string, string, string[], string?];
const P = (l: Piece[]) => l.map(([id, name, base, affixes, lore]) => ({ id, name, base, affixes, ...(lore ? { lore } : {}) }));
/** 六套装，每派两套，2/4/6 件。2 件改手感，4 件定循环，6 件给爆发来源。 */
export default defineContent({
  sets: [
    { id: 'set_lingxiao', name: '凌霄遗剑', cls: 'sword', minLevel: 20,
      pieces: P([['lx_head', '凌霄·剑冠', 'head_cloud', ['t_core', 'main'], '掌门冠。掌门死前把它埋了，又后悔，挖出来戴上。'], ['lx_chest', '凌霄·剑袍', 'chest_cloud', ['t_sword', 'vit']], ['lx_bracer', '凌霄·御剑腕', 'bracer_cloud', ['crit', 'main']], ['lx_belt', '凌霄·悬剑带', 'belt_cloud', ['cdr', 'main']], ['lx_boots', '凌霄·踏剑履', 'boots_thunder', ['move', 'main']], ['lx_off', '凌霄·万剑匣', 'off_sheath_jade', ['t_sword', 'area'], '匣上刻着三百七十二个名字，每柄剑一个。']]),
      bonuses: [
        { count: 2, desc: '剑轮与剑阵·困龙的持续时间翻倍。', power: { skills: ['sw_wheel', 'sw_array'].map((skill) => ({ skill, apply: (s) => { for (const z of effs(s, 'zone')) z.duration *= 2; for (const e of effs(s, 'status')) if (e.id === 'sword_curtain') e.duration = (e.duration ?? 6) * 2; } })) } },
        { count: 4, desc: '剑轮或剑阵存在期间，飞剑技能伤害提高 60%。', power: { skills: ['sw_wheel', 'sw_array'].map((skill) => ({ skill, apply: (s) => { for (const z of effs(s, 'zone')) (z.onTick ??= []).push({ kind: 'status', to: 'self', id: 'set_lingxiao' }); } })) } },
        { count: 6, desc: '施放主攻或核心技能时，剑轮与每座剑阵各射出 3 柄追踪飞剑，每柄造成 120% 伤害并再弹向 3 名敌人（每 0.2 秒至多一次）。', power: { skills: [{ skill: 'sw_wheel', apply: (s) => { for (const z of effs(s, 'zone')) if (z.visual === 'sword_wheel') z.tag = 'sword_wheel'; } }, { skill: 'sw_array', apply: (s) => { for (const z of effs(s, 'zone')) if (z.visual.startsWith('sword_array')) z.tag = 'sword_array'; } }],
          triggers: (['primary', 'core'] as const).map((tag) => ({ on: 'cast' as const, if: { tag }, icd: 0.2, do: ['sword_wheel', 'sword_array'].map((t) => ({ kind: 'zones' as const, tag: t, do: [{ kind: 'projectile' as const, visual: 'flying_sword', anchor: 'origin' as const, count: 3, spread: 360, homing: 540, speed: 20, radius: 0.5, range: 14, pierce: 1, bounce: 3, damage: { coef: 1.2, element: 'physical' as const, weight: 'medium' as const, knock: 0.3 } }] })) })) } },
      ] },
    { id: 'set_duanyue', name: '断岳孤锋', cls: 'sword', minLevel: 24,
      pieces: P([['dy_head', '断岳·铁笠', 'head_ghost', ['crit', 'main'], '笠檐缺了一角，那一角在他仇人的喉咙里。'], ['dy_chest', '断岳·残甲', 'chest_soldier', ['vit', 'life_pct']], ['dy_bracer', '断岳·缚腕', 'bracer_ghost', ['t_primary', 'crit']], ['dy_belt', '断岳·绞索', 'belt_bone', ['main', 'gain']], ['dy_boots', '断岳·草履', 'boots_grave', ['move', 't_mob']], ['dy_amulet', '断岳·山骨', 'amulet_eye', ['critdmg', 'elite'], '一小块山。大的那块还在他背上。']]),
      bonuses: [
        { count: 2, desc: '流云三式每次命中，使凝锋与天外飞仙的冷却缩短 0.5 秒（每 0.1 秒至多一次）。', power: { triggers: [{ on: 'hit', if: { skill: 'sw_flow' }, icd: 0.1, do: [{ kind: 'cooldown', skill: 'sw_focus', reduce: 0.5 }, { kind: 'cooldown', skill: 'sw_heaven', reduce: 0.5 }] }] } },
        { count: 4, desc: '凝锋或天外飞仙命中后，8 秒内近身技能伤害提高 100%。', power: { triggers: [{ on: 'hit', if: { skill: ['sw_focus', 'sw_heaven'] }, do: [{ kind: 'status', to: 'self', id: 'set_duanyue' }] }] } },
        { count: 6, desc: '施放凝锋或天外飞仙时，剑影在 0.4 秒后重现此招，造成未蓄力伤害的 220%。', power: { triggers: [{ on: 'cast', if: { skill: ['sw_focus', 'sw_heaven'] }, do: [{ kind: 'call', fn: 'it_echo', args: { mult: 2.2, wait: 0.4 } }] }] } },
      ] },
    { id: 'set_leibu', name: '五雷天师', cls: 'talisman', minLevel: 20,
      pieces: P([['lb_head', '五雷·雷纹冠', 'head_cloud', ['t_core', 'crit'], '天师被自己请来的雷劈中，头冠完好，天师不完好。'], ['lb_chest', '五雷·法衣', 'chest_cloud', ['vit', 'cost']], ['lb_bracer', '五雷·掌心印', 'bracer_cloud', ['d_lightning', 'crit']], ['lb_belt', '五雷·令旗带', 'belt_cloud', ['cdr', 'main']], ['lb_boots', '五雷·禹步履', 'boots_thunder', ['move', 'main']], ['lb_off', '五雷·都功印', 'off_seal_jade', ['d_lightning', 'area'], '印泥是红的，但不是朱砂。']]),
      bonuses: [
        { count: 2, desc: '五雷正法多弹跳 3 次，且必定使目标感电。', power: { skills: [{ skill: 'ta_chain', apply: (s) => { for (const c of effs(s, 'chain')) { c.jumps += 3; c.damage.statuses = [...(c.damage.statuses ?? []).filter((x) => x.id !== 'shock'), { id: 'shock' }]; } note(s, '必定使目标感电。'); } }] } },
        { count: 4, desc: '命中感电的敌人时获得 1 层雷威：雷霆伤害提高 6%，持续 6 秒，至多 15 层（每 0.1 秒至多一层）。', power: { triggers: [{ on: 'hit', if: { targetStatus: 'shock' }, icd: 0.1, do: [{ kind: 'status', to: 'self', id: 'set_leiwei' }] }] } },
        { count: 6, desc: '施放五雷正法时，5 道天雷劈向瞄准处 5 米内的敌人，每道造成 90% 雷霆伤害。', power: { triggers: [{ on: 'cast', if: { skill: 'ta_chain' }, do: [{ kind: 'scatter', anchor: 'origin', count: 5, radius: 5, interval: 0.1, seekEnemies: 1, do: [{ kind: 'fx', id: 'thunder_strike', anchor: 'origin', scale: 1.8 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 1.8 }, damage: { coef: 0.9, element: 'lightning', weight: 'heavy' } }] }] }] } },
      ] },
    { id: 'set_zhiyi', name: '纸衣神君', cls: 'talisman', minLevel: 24,
      pieces: P([['zy_head', '纸衣·面具', 'head_ghost', ['main', 'crit'], '面具后面还是一张纸。'], ['zy_chest', '纸衣·寿袍', 'chest_heaven', ['m_dmg', 'vit']], ['zy_bracer', '纸衣·剪刀腕', 'bracer_ghost', ['d_fire', 'main']], ['zy_belt', '纸衣·白绦', 'belt_bone', ['main', 'cdr']], ['zy_boots', '纸衣·纸靴', 'boots_grave', ['move', 'main']], ['zy_amulet', '纸衣·买路钱', 'amulet_moon', ['critdmg', 'd_fire'], '神君从不走夜路。夜路会自己过来，收了钱再走。']]),
      bonuses: [
        { count: 2, desc: '纸人傀儡不再随时间消散，每次多召 1 具，上限 +1。', power: { skills: [{ skill: 'ta_doll', apply: (s) => { for (const u of effs(s, 'summon')) { delete u.duration; u.count += 1; if (u.max) u.max += 1; } note(s, '纸人不会随时间消散。'); } }] } },
        { count: 4, desc: '每具存活的纸人使你的伤害提高 10%、受到的伤害降低 4%，至多计 8 具。', power: { dynamic: [{ per: 'minions', max: 8, mod: { stat: 'damage', value: 0.1 } }, { per: 'minions', max: 8, mod: { stat: 'damageReduction', value: 0.04 } }] } },
        { count: 6, desc: '施放主攻或核心技能时，每具纸人替你施放一道离火符，造成 70% 的伤害（每 0.3 秒至多一次）。', power: { triggers: (['primary', 'core'] as const).map((tag) => ({ on: 'cast' as const, if: { tag }, icd: 0.3, do: [{ kind: 'call' as const, fn: 'it_minion_cast', args: { skill: 'ta_fire', mult: 0.7 } }] })) } },
      ] },
    { id: 'set_budong', name: '不动明王', cls: 'monk', minLevel: 20,
      pieces: P([['bd_head', '不动·怒目盔', 'head_ghost', ['vit', 'main'], '怒目是因为盔太紧。'], ['bd_chest', '不动·磐石衣', 'chest_soldier', ['thorns', 'vit']], ['bd_bracer', '不动·锁骨环', 'bracer_ghost', ['thorns', 'block']], ['bd_belt', '不动·千钧带', 'belt_bone', ['thorns', 'life_pct']], ['bd_boots', '不动·生根履', 'boots_grave', ['vit', 'main']], ['bd_off', '不动·火焰光背', 'off_bowl', ['block', 'cdr'], '背后有火的人，从来不怕冷，也从来不能回头。']]),
      bonuses: [
        { count: 2, desc: '格挡率提高 15%，荆棘提高 100%。', power: { mods: [{ stat: 'blockChance', value: 0.15 }, { stat: 'thorns', kind: 'inc', value: 1 }] } },
        { count: 4, desc: '受到伤害时，对 5 米内所有敌人造成荆棘值 200% 的金光伤害（每 0.25 秒至多一次）；施放核心技能时以四倍威力触发一次；受到的近战伤害降低 15%。', power: { mods: [{ stat: 'meleeReduction', value: 0.15 }], triggers: [{ on: 'hurt', icd: 0.25, do: [{ kind: 'call', fn: 'it_thorns_nova', args: { mult: 2, r: 5 } }] }, { on: 'cast', if: { tag: 'core' }, do: [{ kind: 'call', fn: 'it_thorns_nova', args: { mult: 8, r: 5 } }] }] } },
        { count: 6, desc: '铁布衫冷却缩短 40%；铁布衫存续期间，每秒对 7 米内所有敌人造成荆棘值 1000% 的金光伤害，施放核心技能会立刻多震一次（每 0.3 秒至多一次）；每次挨打还会让罡气多撑 0.5 秒，越挨打越不倒。', power: { mods: [{ stat: 'cd:mo_iron', value: 0.4 }], triggers: [{ on: 'interval', every: 1, if: { selfStatus: 'mo_iron' }, do: [{ kind: 'call', fn: 'it_thorns_nova', args: { mult: 10, r: 7 } }] }, { on: 'cast', icd: 0.3, if: { tag: 'core', selfStatus: 'mo_iron' }, do: [{ kind: 'call', fn: 'it_thorns_nova', args: { mult: 10, r: 7 } }] }, { on: 'hurt', icd: 0.5, if: { selfStatus: 'mo_iron' }, do: [{ kind: 'call', fn: 'it_extend', args: { status: 'mo_iron', sec: 0.5, max: 6 } }] }] } },
      ] },
    { id: 'set_xiangmo', name: '降魔金刚', cls: 'monk', minLevel: 24,
      pieces: P([['xm_head', '降魔·戒箍', 'head_cloud', ['t_core', 'crit'], '念咒的人已经死了，箍还在收紧。'], ['xm_chest', '降魔·虎皮裙', 'chest_cloud', ['t_melee', 'vit']], ['xm_bracer', '降魔·缚龙臂', 'bracer_cloud', ['crit', 'main']], ['xm_belt', '降魔·骷髅带', 'belt_cloud', ['main', 'gain']], ['xm_boots', '降魔·踏莲靴', 'boots_thunder', ['move', 't_mob']], ['xm_amulet', '降魔·金刚橛', 'amulet_eye', ['critdmg', 'main'], '钉过七十二个妖，第七十三个是自己。']]),
      bonuses: [
        { count: 2, desc: '金刚冲多 1 次充能，冷却缩短 30%。', power: { mods: [{ stat: 'cd:mo_charge', value: 0.3 }], skills: [{ skill: 'mo_charge', apply: (s) => { s.charges = (s.charges ?? 1) + 1; } }] } },
        { count: 4, desc: '金刚冲每撞中一名敌人，8 秒内核心技能伤害提高 22%，至多 6 层。', power: { triggers: [{ on: 'hit', if: { skill: 'mo_charge' }, do: [{ kind: 'status', to: 'self', id: 'set_xiangmo' }] }] } },
        { count: 6, desc: '施放伏魔震后，地裂再次迸发两次余震，每次造成 60% 的伤害；余震不会再引出余震。', power: { triggers: [{ on: 'cast', if: { skill: 'mo_quake' }, do: [{ kind: 'call', fn: 'it_echo', args: { mult: 0.6, wait: 0.35, n: 2, gap: 0.35, lean: true } }] }] } },
      ] },
  ],
});
