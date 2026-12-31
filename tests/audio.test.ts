import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { EventMap, EventName } from '../src/core/events';
import { DB } from '../src/data/registry';
import type { AudioManifest } from '../src/audio/engine';
import { volumeKey } from '../src/audio/index';
import { layerGains } from '../src/audio/music';
import { AMBIENCES, EVENTS, FX, GROUND, META, MOB_CAST, MOB_RELEASE, PROJECTILE_HIT, PROJECTILE_SPAWN, SKILLS, SKILL_RULES, STATUS, SUITES, VOICES, ZONE_SPAWN, ZONE_TICK, ambienceOf, cuesFor, metaOf, skillSfx, stageOf, suiteOf, voiceOf } from '../src/audio/table';

const A = 'public/assets/', man = JSON.parse(readFileSync(A + 'audio/audio.json', 'utf8')) as AudioManifest;
const has = (id: string): boolean => !!man.audio[id]?.clips?.length;
const ctx = { cls: 'sword', rnd: () => 0, trial: false };
const pos = { x: 1, z: 2 };

/** 每个事件的取值组合：覆盖规则表的所有分支。 */
const S = ['flesh', 'bone', 'paper', 'spirit', 'stone', 'wood', 'armor', 'chitin', 'ice', 'fur', 'pottery', 'spore', 'lantern', 'husk'], EL = ['physical', 'fire', 'lightning', 'cold', 'poison', 'holy'];
const Q = ['magic', 'rare', 'legendary', 'set'], K = ['item', 'gold', 'orb', 'ember', 'gem'], V = [...VOICES];
const names = ['wx_seal_fall', 'wx_seal_back', 'wx_mask_break', 'wx_ember_burst', 'wx_lamp', 'wx_mask_on', 'wx_slip', 'wx_tears', 'ink_mark', 'ink_trip', 'mirror_backfire', 'mirror_gaze', 'mirror_split', 'foxfire', 'arrow', 'venom', 'ice', 'thunder', 'wraith', 'ember', 'rock', 'rain_sword', 'giant_sword', 'flying_sword', 'meteor', 'seal', 'paper', 'shrine', 'void', 'poison_pool', 'sword_wheel', 'sword_array', 'storm', 'leap', 'charge_full', 'transform_x', 'cheat_death', 'summon_end', 'blink_out', 'sword_burst', 'frost_burst', 'shatter', 'chain', 'corpse_burst', 'fissure', 'revive', 'summon', 'roar', 'teleport', 'reflect', 'ward', 'mirror', 'leech', 'weasel_thanks', 'fart_puff', 'spore_pop', 'lantern_swell', 'lantern_fly', 'mob_burst', 'statue_wake', 'emerge', 'paper_fold', 'paper_horse', 'chain_throw', 'cocoon_drop', 'wing_gust', 'shed_husk', 'husk_backlash', 'bamboo_topple', 'bow_draw', 'toad_gape', 'toad_tongue', 'toad_gulp', 'toad_spit', 'coin_drop', 'crab_spin', 'crab_knock', 'koi_splash', 'wine_drink', 'lantern_blast', 'neck_sever', 'neck_sear', 'nine_breath', 'head_rise', 'nine_hush', 'nine_bite', 'nine_water', 'toad_pool', 'ice_warn', 'ice_burst', 'ice_plunge', 'lift_warn', 'lift_drop', 'void_fall', 'chain_fall', 'lamp_kindle', 'egg_stir', 'cast_break', 'poise_break', 'bowl'];
const mob = ['fuse', 'charge', 'burrow', 'bell', 'talisman_storm', 'tentacle', 'screech', 'egg', 'ember_rain', 'void', 'silence', 'volley', 'shockwave', 'judgement', 'revive', 'summon', 'buff', 'explode', 'shield', 'spear', 'beam', 'blink', 'grab', 'slam', 'heavy', 'claw'];
const skills = [...Object.keys(SKILLS), 'sw_x', ...['pool', 'chain', 'bolt', 'meteor', 'fire', 'ice', 'blink', 'seal', 'doll', 'x'].map((s) => 'ta_' + s), ...['form', 'roar', 'iron', 'grab', 'charge', 'sweep', 'fissure', 'palm', 'fist', 'x'].map((s) => 'mo_' + s)];
type AnyEv = Record<string, unknown>;
const CASES: Partial<Record<EventName, AnyEv[]>> = {
  'skill:cast': [...skills.map((skill) => ({ kind: 'player', actorDef: 'sword', skill, stage: 0, rate: 1 })), ...mob.flatMap((skill) => [{ kind: 'monster', actorDef: 'bandit_blade', skill, stage: 0, rate: 1 }]), ...V.map((d) => ({ kind: 'monster', actorDef: d, skill: 'claw', stage: 0, rate: 1 })), { kind: 'minion', actorDef: 'doll', skill: 'x', stage: 0, rate: 1 }],
  'skill:release': [...skills.flatMap((skill) => [0, 1, 2, 7].map((stage) => ({ kind: 'player', actorDef: 'sword', skill, stage }))), ...mob.map((skill) => ({ kind: 'monster', actorDef: 'bandit_blade', skill, stage: 0 }))],
  'skill:denied': [{ reason: 'cooldown' }], 'skill:ready': [{}],
  'hit': S.flatMap((surface) => EL.flatMap((element) => ['light', 'medium', 'heavy', 'massive'].map((weight) => ({ targetKind: 'monster', targetDef: V[(S.indexOf(surface) * 3 + EL.indexOf(element)) % V.length], surface, element, weight, crit: true, combo: 0, byPlayer: true, blocked: weight === 'light' && element === 'fire', killed: false })))),
  'miss': [{ reason: 'dodge' }, { reason: 'immune' }], 'heal': [{ source: 'orb' }, { source: 'skill' }], 'shield:break': [{}], 'status:add': ['freeze', 'stun', 'fear', 'burn', 'begging', 'spurned', 'rout', 'dizzy', 'umbrella', 'guard_broken', 'cicada_wings', 'flipped', 'flopping', 'retching', 'nine_open', 'bar_stuck', 'fallen_landing', 'mirror_ward', 'wx_face_rage'].map((status) => ({ status })),
  'actor:death': [...V.map((def) => ({ kind: 'monster', def, tier: 'trash', style: 'normal' })), ...['normal', 'launch', 'shatter', 'burst', 'ash'].flatMap((style) => S.map((surface) => ({ kind: 'monster', def: 'mb_bandit', tier: 'gold', style, surface }))), { kind: 'minion' }],
  'actor:aggro': [...V.map((def) => ({ def, tier: 'trash' })), ...['blue', 'gold', 'miniboss'].map((tier) => ({ def: 'x', tier }))], 'telegraph': [{ lethal: true }, { lethal: false }], 'stagger': [{ heavy: true }],
  'step': ['mud', 'cobble', 'grass', 'snow', 'water', 'plank'].map((ground) => ({ kind: 'player', def: 'sword', ground, wet: 1 })).concat([{ kind: 'monster', def: 'stone_guardian', ground: 'mud', wet: 0 }]),
  'projectile:spawn': names.map((visual) => ({ visual })), 'projectile:hit': names.map((visual) => ({ visual, wall: false })), 'zone:spawn': names.map((visual) => ({ visual })), 'zone:tick': names.map((visual) => ({ visual })), 'fx': names.map((id) => ({ id })), 'sfx': ['quest_touch', 'trap_fire', 'trap_spikes', 'waypoint', 'gate_open'].map((id) => ({ id })),
  'player:hurt': [{ pct: 0.05 }, { pct: 0.4 }], 'player:resourceFull': [{ on: true }], 'player:level': [{ unlockedSkills: ['a'] }], 'player:realm': ['ready', 'start', 'success', 'fail'].map((phase) => ({ phase })), 'player:streak': [10, 40, 70].map((count) => ({ count })),
  'seal:offer': [{}], 'seal:wear': [{}], 'player:momentum': [{ filled: true }], 'player:dodge': [{}], 'player:death': [{}], 'player:respawn': [{}], 'player:potion': [{}],
  'drop:spawn': K.map((kind) => ({ kind, fromX: 0, fromZ: 0 })), 'drop:land': [...K.map((kind) => ({ kind, quality: null })), ...Q.map((quality) => ({ kind: 'item', quality, ancient: false })), { kind: 'item', quality: 'legendary', ancient: true }],
  'drop:pickup': [...K.map((kind) => ({ kind, quality: null, chain: 2, ember: 0 })), { kind: 'item', quality: 'legendary', ember: 0 }, { kind: 'item', quality: 'magic', ember: 2, chain: 1 }, { kind: 'item', quality: 'rare', ember: 0, upgrade: true }], 'item:equip': ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'].map((slot) => ({ slot, quality: 'legendary' })), 'item:salvage': [{}], 'item:craft': ['temper', 'reforge', 'socket', 'extract'].map((kind) => ({ kind })), 'gem:fuse': [{ gem: 'gem_fire', tier: 3 }],
  'area:enter': [{ first: true }], 'object:interact': [{ kind: 'door', def: '' }, { kind: 'stele', def: '' }], 'object:break': [{ surface: 'wood', def: '' }, { surface: 'paper', def: '' }, { surface: 'flesh', def: 'egg' }, { surface: 'stone', def: 'jar' }, { surface: 'stone', def: 'grave' }], 'chest:open': ['common', 'rich', 'cursed', 'boss'].map((tier) => ({ tier })), 'shrine:use': [{}], 'checkpoint': [{}],
  'event:state': ['offered', 'started', 'success', 'failed'].map((state) => ({ state })), 'quest:update': ['started', 'done'].map((state) => ({ state })), 'dialogue:start': [{}], 'dialogue:line': [{ index: 1 }], 'dialogue:end': [{}], 'lore:read': [{}], 'clue:found': [{}],
  'boss:start': V.filter((d) => d.startsWith('boss_')).map((def) => ({ def })), 'boss:phase': [{ def: 'boss_corpse_immortal' }], 'boss:end': [{ def: 'boss_corpse_immortal', victory: true }], 'portal': ['channel', 'open', 'cancel', 'arrive'].map((phase) => ({ phase })), 'thunder': [{ delay: 1, intensity: 1 }, { delay: 0, intensity: 0.2 }], 'notice': ['info', 'good', 'bad', 'epic'].map((tone) => ({ tone })),
  'cinematic:line': [{ art: 'leave_2' }],
  'ui:sound': ['hover', 'click', 'confirm', 'back', 'open', 'close', 'tab', 'error', 'equip', 'coin', 'stamp'].map((id) => ({ id })), 'ui:panel': [{ open: true }, { open: false }],
};
const fire = (n: EventName, e: AnyEv, c = ctx): string[] => cuesFor(n, { ...pos, dot: false, ...e } as unknown as EventMap[typeof n], c).map((q) => q.id);

describe('音效映射', () => {
  it('每个有规则的事件都有用例，且所有分支指向存在的音效', () => {
    for (const n of Object.keys(EVENTS) as EventName[]) {
      if (!EVENTS[n] || n === 'cinematic') continue;   // cinematic 只收声不出声
      const cases = CASES[n]; expect(cases, `事件 ${n} 缺少用例`).toBeTruthy();
      const ids = new Set(cases!.flatMap((e) => ['sword', 'talisman', 'monk'].flatMap((cls) => [...fire(n, e, { ...ctx, cls }), ...fire(n, e, { ...ctx, cls, trial: true })])));
      expect(ids.size, `事件 ${n} 没有任何声音`).toBeGreaterThan(0);
      for (const id of ids) expect(has(id), `${n} → ${id} 不存在`).toBe(true);
    }
  });
  it('规则表里写到的每个音效 id 都存在', () => {
    for (const t of [PROJECTILE_SPAWN, PROJECTILE_HIT, ZONE_SPAWN, ZONE_TICK, FX, MOB_CAST, MOB_RELEASE, GROUND, STATUS]) for (const [re, id] of t) if (id) expect(has(id), `${re} → ${id}`).toBe(true);
    for (const s of [...Object.values(SKILLS), ...SKILL_RULES.map((r) => r[1])]) for (const id of [s.cast, s.release, ...(s.stages ?? [])]) if (id) expect(has(id), id).toBe(true);
    for (const v of VOICES) for (const k of ['aggro', 'attack', 'hurt', 'death']) expect(has(`${v}_${k}`)).toBe(true);
  });
  it('现有内容数据：职业技能、怪物、区域都能解析到声音', () => {
    for (const s of DB.skills.values()) { const r = skillSfx(s.id); expect(r && (r.cast || r.release || r.stages), `技能 ${s.id}`).toBeTruthy(); }
    for (const m of DB.monsters.keys()) expect(has(voiceOf(m) + '_death')).toBe(true);
    for (const m of DB.monsters.values()) for (const k of m.skills ?? []) for (const n of ['skill:cast', 'skill:release'] as const) for (const id of fire(n, { kind: 'monster', actorDef: m.id, skill: k.id, stage: 0, rate: 1 })) expect(has(id), `${m.id}/${k.id} → ${id}`).toBe(true);
    for (const a of DB.areas.values()) { expect(SUITES[suiteOf(a.music)]).toBeTruthy(); const amb = ambienceOf(a.ambience); if (amb) expect(AMBIENCES).toContain(amb); }
  });
  it('要命的提示盖得过群怪，且彼此不同声', () => {
    const warn = ['nine_hush', 'nine_devour', 'nine_open', 'ice_warn', 'lift_warn', 'neck_sever'];
    for (const id of warn) { const m = metaOf(id); expect(m.pri, id).toBeGreaterThanOrEqual(9); expect(m.duck, id).toBeTruthy(); }
    expect(fire('fx', { id: 'nine_hush' })).toEqual(['nine_hush']); expect(fire('fx', { id: 'nine_bite' })).toEqual(['nine_devour']); expect(fire('status:add', { status: 'nine_open' })).toEqual(['nine_open']);
    expect(fire('fx', { id: 'husk_backlash', params: { tx: pos.x } })).toEqual([]); expect(fire('fx', { id: 'husk_backlash', params: { tx: pos.x + 5 } })).toEqual(['ge_husk_break']);
  });
  it('无相三大招蓄势各不同声、压得住场，落下另有其声；三形态嗓音不同', () => {
    const f = (n: 'skill:cast' | 'skill:release', skill: string): string[] => fire(n, { kind: 'monster', actorDef: 'boss_wuxiang', skill, stage: 0, rate: 1 });
    const q = (id: string, params: Record<string, unknown>) => cuesFor('fx', { ...pos, id, params } as unknown as EventMap['fx'], { ...ctx } as Parameters<typeof cuesFor>[2]);
    for (const id of ['wx_borrow_rage', 'wx_decree']) expect(f('skill:cast', id).some((k) => id.startsWith(k))).toBe(true);
    for (const time of [3.1, 2.3]) expect(q('wx_lamp', { time })).toMatchObject([{ id: 'wx_ember', delay: time - 1.6 }]);
    expect(q('wx_seal_fall', { time: 1.1 }).map((k) => [k.id, k.delay])).toEqual([['wx_seal_fall', 0], ['wx_seal_land', 1.1]]);
    expect(q('wx_seal_back', { time: 0.4 }).map((k) => [k.id, k.delay ?? 0])).toEqual([['wx_seal_back', 0], ['wx_seal_slam', 0.4]]);
    expect(q('poise_break', { boss: true })).toMatchObject([{ id: 'poise_break_boss', stops: 'wx_ember' }]);
    for (const id of ['wx_borrow', 'wx_decree', 'wx_ember', 'wx_seal_fall']) { const m = metaOf(id); expect(m.pri).toBe(10); expect(m.duck).toBeTruthy(); expect(m.hold).toBeGreaterThan(1); }
    expect(f('skill:cast', 'wx_palm')).toContain('wx_windup');
    const c = { ...ctx } as Parameters<typeof cuesFor>[2], hurt = { ...CASES['hit']![0]!, ...pos, dot: false, targetDef: 'boss_wuxiang', killed: false, weight: 'heavy' };
    const rate = [0, 1, 2].map((phase) => { cuesFor('boss:phase', { ...pos, def: 'boss_wuxiang', phase } as unknown as EventMap['boss:phase'], c); return cuesFor('hit', hurt as unknown as EventMap['hit'], c).find((q) => q.id === 'boss_wuxiang_hurt')?.rate ?? 1; }); expect(new Set(rate).size).toBe(3);
  });
  it('幕三六怪各有嗓音，重招起手各有其声', () => {
    const m = { snow_ape: 'ape_leap', heaven_remnant: 'remnant_thrust', mirror_spirit: 'mirror_copy', fallen_immortal: 'fallen_blink', heaven_colossus: 'colossus_hammer', crane_swordsman: 'crane_draw' };
    for (const [def, skill] of Object.entries(m)) { expect(voiceOf(def)).toBe(def); expect(fire('skill:cast', { kind: 'monster', actorDef: def, skill, stage: 0, rate: 1 })).toContain(skill); }
  });
  it('绘卷敲门四下：字幕一收，敲门声跟着收', () => {
    const c = (phase: string) => cuesFor('cinematic', { id: 'interlude_2', phase } as unknown as EventMap['cinematic'], { ...ctx } as Parameters<typeof cuesFor>[2]);
    expect(c('start')).toEqual([]); expect(c('end')).toEqual([{ id: '', stops: 'knock_four' }]); const l = (art?: string) => cuesFor('cinematic:line', { id: 'interlude_2', index: 0, art } as unknown as EventMap['cinematic:line'], { ...ctx } as Parameters<typeof cuesFor>[2]);
    expect(l('leave_2')).toMatchObject([{ id: 'knock_four', delay: 0.5 }]); for (const art of ['leave_1', undefined]) expect(l(art)).toEqual([{ id: '', stops: 'knock_four' }]); expect(has('knock_four')).toBe(true); expect(metaOf('knock_four').rev).toBe(0);
  });
  it('三派本命：普攻饮血不出声，大口饮血、引爆、金刚震各有其声', () => {
    const f = (id: string, scale: number): string[] => fire('fx', { id, scale }); expect(f('drink', 0.6)).toEqual([]); expect(f('drink', 1.4)).toEqual(['drink']); expect(f('hex_full', 1)).toEqual(['hex_full']); expect(f('hex_burst', 1.2)).toEqual(['hex_burst']); expect(f('vajra', 4)).toEqual(['vajra']);
    for (const id of ['drink', 'hex_full', 'hex_burst', 'vajra']) expect(has(id), id).toBe(true);
  });
  it('点灯一盏比一盏高', () => {
    const c = { ...ctx } as Parameters<typeof cuesFor>[2];
    const r = [0, 1, 2].map(() => cuesFor('fx', { ...pos, id: 'lamp_kindle', scale: 8 } as unknown as EventMap['fx'], c)[0]!.rate!); expect(r[0]).toBeCloseTo(1); expect(r[1]!).toBeGreaterThan(r[0]!); expect(r[2]!).toBeGreaterThan(r[1]!);
  });
  it('打击：力道三级各有其声且变体 ≥3；断招、破韧两档各不相同', () => {
    const h = { ...CASES['hit']![0]!, element: 'physical', blocked: false, crit: false }, lay = ['light', 'medium', 'heavy'].map((weight) => fire('hit', { ...h, weight }).find((id) => /^hit_(light|medium|heavy)$/.test(id)));
    expect(lay).toEqual(['hit_light', 'hit_medium', 'hit_heavy']); for (const id of lay) expect(man.audio[id!]!.clips!.length).toBeGreaterThanOrEqual(3);
    expect(fire('fx', { id: 'cast_break' })).toEqual(['cast_break']); expect(fire('fx', { id: 'poise_break' })).toEqual(['poise_break']); expect(fire('fx', { id: 'poise_break', params: { boss: 1 } })).toEqual(['poise_break_boss']); expect(has('poise_break_boss')).toBe(true);
  });
  it('连斩抬高命中音，12 连封顶，断连复位；低频重击不变调', () => {
    const r = (hype: number, id: string): number => cuesFor('hit', { ...CASES['hit']![0]!, ...pos, element: 'physical', blocked: false, weight: 'heavy', surface: 'flesh', dot: false, hype } as unknown as EventMap['hit'], ctx).find((q) => q.id === id)!.rate!;
    expect(r(6 / 40, 'hit_flesh')).toBeGreaterThan(r(0, 'hit_flesh')); expect(r(1, 'hit_flesh')).toBeCloseTo(r(12 / 40, 'hit_flesh')); expect(r(1, 'hit_flesh') / r(0, 'hit_flesh')).toBeCloseTo(2 ** 0.25); expect(r(1, 'hit_heavy')).toBe(r(0, 'hit_heavy'));
  });
  it('箭与断颈肉桩没有嗓子', () => { for (const def of ['snake_arrow', 'nine_stump']) expect(fire('actor:death', { kind: 'monster', def, tier: 'trash', style: 'normal' })).toEqual([]); });
  it('dot 不出命中声；一次命中大群只响前几声', () => {
    const h = CASES['hit']![0]!;
    expect(fire('hit', { ...h, dot: true })).toEqual([]); expect(fire('hit', { ...h, combo: 9 })).toEqual([]);
  });
  it('连续拾取沿五声音阶上行且不走音', () => {
    const r = [0, 1, 2, 3, 4, 5].map((chain) => cuesFor('drop:pickup', { kind: 'gold', chain } as unknown as EventMap['drop:pickup'], ctx)[0]!.rate!);
    expect(r.every((x, i) => !i || x > r[i - 1]!)).toBe(true); expect(r[5]! / r[0]!).toBeCloseTo(2, 5); expect(metaOf('pick_gold').jit).toBe(0);
  });
  it('播放策略对任意 id 都有缺省', () => { expect(META.at(-1)![0].test('任意')).toBe(true); expect(metaOf('land_legendary').duck).toBeTruthy(); expect(metaOf('step_mud').pri).toBeLessThan(metaOf('hit_flesh').pri); });
});

describe('音乐', () => {
  it('曲目与环境文件齐全，循环 ≥ 90 秒，同组两层等长', () => {
    for (const s of Object.values(SUITES) as { explore: string; combat?: string }[]) {
      const a = man.audio[s.explore]!; expect(a.loop).toBe(true); expect(a.region![1]).toBeGreaterThanOrEqual(/^boss3[ab]$/.test(s.explore) ? 60 : 90);   // 分段头目曲三段合计 >180 秒
      if (s.combat) expect(man.audio[s.combat]!.region).toEqual(a.region);
    }
    for (const a of AMBIENCES) expect(man.audio['amb_' + a]?.region).toBeTruthy();
    expect(man.audio['victory'] && man.audio['death']).toBeTruthy();
  });
  it('曲目解析', () => {
    for (const s of Object.keys(SUITES)) expect(suiteOf(s)).toBe(s);
    expect(suiteOf('act1_field')).toBe('act1'); expect(suiteOf('x', 'trial')).toBe('tribulation'); expect(suiteOf('x', 'title')).toBe('title'); expect(suiteOf('act1_tomb')).toBe('dungeon');
    expect(['act2_field', 'act2_sunken', 'act2_nest', 'act3_snow', 'act3_sky', 'act3_hall', 'boss_wuxiang'].map((t) => suiteOf(t))).toEqual(['bamboo', 'act2', 'nest', 'snow', 'sky', 'act3', 'boss3']);
    expect([0, 1, 2, 3].map((n) => stageOf('boss3', n))).toEqual(['boss3a', 'boss3b', 'boss3', 'boss3']); expect(stageOf('boss1', 2)).toBe('boss1');
    expect(ambienceOf('rain_forest')).toBe('rain'); expect(ambienceOf('')).toBeNull(); expect(ambienceOf('bamboo_morning')).toBe('morning'); expect(ambienceOf('village_embers')).toBe('dusk'); expect(ambienceOf('tomb')).toBe('dungeon');
  });
  it('战斗层随强度单调上升', () => {
    let p = -1; for (const i of [0, 0.3, 0.5, 0.8, 1]) { const g = layerGains(i, 'combat'); expect(g.combat).toBeGreaterThanOrEqual(p); p = g.combat; }
    expect(layerGains(1, 'combat').combat).toBe(1); expect(layerGains(0, 'explore')).toEqual({ explore: 1, combat: 0 });
  });
  it('体积预算 ≤ 24 MB 且文件都在', () => {
    const files = new Set(Object.values(man.audio).map((a) => a.file)); let n = 0;
    for (const f of files) { expect(existsSync(A + f), f).toBe(true); n += statSync(A + f).size; }
    expect(n).toBeLessThanOrEqual(24e6);
  });
  it('音量键识别', () => { expect(volumeKey('musicVolume')).toBe('music'); expect(volumeKey('volume.master')).toBe('master'); expect(volumeKey('vol_sfx')).toBe('sfx'); expect(volumeKey('fov')).toBeNull(); });
});
