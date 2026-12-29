import { defineContent } from '../../types';
/** 幕一前期四种怪。前摇全部 ≥0.4s 且有动作/地面提示。 */
export default defineContent({
  monsters: [
    {
      id: 'walking_corpse', name: '行尸', act: 1, role: 'trash', surface: 'flesh', life: 1.35, damage: 1, xp: 1, speed: 2.7, radius: 0.45, height: 1.8, mass: 1, poise: 14, tint: 0x6b7360, resist: { cold: 0.2, holy: -0.25 },
      ai: { brain: 'melee', aggro: 11 }, lore: '埋得太浅，恨得太深。',
      skills: [
        { id: 'corpse_claw', range: [0, 1.5], cooldown: 1.5, action: { anim: 'attack1', duration: 1.05, timeline: [{ at: 0.55, do: [{ kind: 'strike', shape: { kind: 'arc', r: 2, angle: 100 }, damage: { coef: 1, element: 'physical', weight: 'medium' } }] }], lunge: { dist: 0.7, from: 0.4, to: 0.56 } } },
        { id: 'corpse_lunge', range: [2.2, 4.4], cooldown: 7, initialCooldown: 2, weight: 0.7, telegraph: { shape: { kind: 'line', len: 4.6, width: 1.3 } }, action: { anim: 'attack1', duration: 1.3, timeline: [{ at: 0.75, do: [{ kind: 'dash', distance: 4, time: 0.24, width: 1.3, stopOnHit: true, damage: { coef: 1.3, element: 'physical', weight: 'medium', knock: 0.8 } }] }] } },
      ],
    },
    {
      id: 'hungry_ghost', name: '饿鬼', act: 1, role: 'charger', surface: 'flesh', life: 0.8, damage: 0.85, xp: 1.1, speed: 5.4, radius: 0.4, height: 1.5, mass: 0.8, poise: 8, tint: 0x8a6a58,
      ai: { brain: 'charger', aggro: 13 }, lore: '腹大如鼓，喉细如针。它吃下的一切都化作火。',
      skills: [
        { id: 'ghost_pounce', range: [2.6, 6.2], cooldown: 4.2, initialCooldown: 0.4, weight: 3, lockBefore: 0.18, action: { anim: 'attack1', duration: 1, timeline: [{ at: 0.45, do: [{ kind: 'dash', distance: 5.8, time: 0.3, width: 1.3, stopOnHit: true, damage: { coef: 1.15, element: 'physical', weight: 'medium', knock: 0.5 } }] }] } },
        { id: 'ghost_rake', range: [0, 1.4], cooldown: 1.1, action: { anim: 'attack1', duration: 0.75, timeline: [{ at: 0.4, do: [{ kind: 'strike', shape: { kind: 'arc', r: 1.8, angle: 90 }, damage: { coef: 0.75, element: 'physical', weight: 'light' } }] }] } },
      ],
    },
    {
      id: 'paper_doll', name: '纸扎人', act: 1, role: 'trash', surface: 'paper', life: 0.62, damage: 0.7, xp: 0.7, speed: 4.1, radius: 0.36, height: 1.6, mass: 0.6, poise: 6, tint: 0xd8cfc0, resist: { fire: -0.6, physical: 0.05, poison: 0.8 }, immune: ['poison'], deathStyle: 'shatter',
      ai: { brain: 'melee', aggro: 12 }, lore: '眼睛是后来才点上的。',
      skills: [{ id: 'doll_cut', range: [0, 1.3], cooldown: 1.3, action: { anim: 'attack1', duration: 0.8, timeline: [{ at: 0.42, do: [{ kind: 'strike', shape: { kind: 'arc', r: 1.7, angle: 90 }, damage: { coef: 1, element: 'physical', weight: 'light' } }] }], lunge: { dist: 0.6, from: 0.28, to: 0.42 } } }],
    },
    {
      id: 'foxfire_monk', name: '磷火僧', act: 1, role: 'ranged', surface: 'bone', life: 1.05, damage: 1.05, xp: 1.6, speed: 3.1, radius: 0.42, height: 1.9, mass: 1, poise: 12, tint: 0x4d6a62, resist: { fire: 0.4, holy: -0.25 },
      ai: { brain: 'ranged', aggro: 14, prefer: 8, flee: 3.5, strafe: 0.3 }, lore: '他还在念经，只是经文已经烧完了。',
      skills: [
        { id: 'monk_bolt', range: [2, 11], cooldown: 2.4, token: 'ranged', lead: 0.35, action: { anim: 'attack1', duration: 1.1, timeline: [{ at: 0.6, do: [{ kind: 'projectile', visual: 'foxfire', speed: 9.5, radius: 0.35, range: 15, damage: { coef: 1, element: 'fire', weight: 'medium' } }] }] } },
        { id: 'monk_pillar', range: [3, 11], cooldown: 8, initialCooldown: 3, weight: 1.6, token: 'ranged', action: { anim: 'attack1', duration: 1.5, timeline: [{ at: 0.4, do: [{ kind: 'telegraph', anchor: 'target', shape: { kind: 'circle', r: 1.9 }, time: 0.95, lead: 0.35, do: [{ kind: 'fx', id: 'foxfire_pillar', anchor: 'origin', scale: 1.9 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 1.9 }, damage: { coef: 1.7, element: 'fire', weight: 'heavy', statuses: [{ id: 'burn', duration: 2 }] } }] }] }] } },
      ],
    },
  ],
  packs: [
    { id: 'a1_corpses', members: [{ monster: 'walking_corpse', count: [6, 9] }], weight: 1.2, formation: 'cluster' },
    { id: 'a1_dolls', members: [{ monster: 'paper_doll', count: [9, 14] }], weight: 1, formation: 'ring' },
    { id: 'a1_ghosts', members: [{ monster: 'hungry_ghost', count: [4, 6] }, { monster: 'walking_corpse', count: [3, 5] }], weight: 1.1 },
    { id: 'a1_monks', members: [{ monster: 'walking_corpse', count: [5, 8] }, { monster: 'foxfire_monk', count: [1, 3] }], weight: 1.2, formation: 'front_back' },
    { id: 'a1_rite', members: [{ monster: 'paper_doll', count: [8, 12] }, { monster: 'foxfire_monk', count: [2, 2] }], weight: 0.8, formation: 'front_back' },
  ],
});
