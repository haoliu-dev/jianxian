/**
 * 事件 → 音效的纯数据映射（不依赖 WebAudio/DOM，可在 node 里测试）。
 * 查找顺序：精确 id → 关键词规则 → 类别缺省。新增技能/怪/特效时，只要 id 含有常见英文关键词就会自动得到合适的声音，
 * 想精确指定则在对应表里加一行，或在数据里用 {kind:'sfx', id:'<音效 id>'}。
 */
import type { EventMap, EventName } from '../core/events';
import type { Element, HitWeight, SlotId } from '../data/types/common';
import { CHARM, PART_OF } from '../data/charms';

export interface Cue {
  id: string;
  gain?: number;
  /** 播放速率（音高）。 */
  rate?: number;
  delay?: number;
  /** 先收住这个 id 正在响或排着队的声音；id 为空串时只收声不出声。 */ stops?: string;
  x?: number; z?: number;
}
export type CueIn = string | Cue | null | undefined | false;
type Rules = readonly (readonly [RegExp, string | null])[];

const match = (rules: Rules, id: string): string | null | undefined => {
  for (const [re, v] of rules) if (re.test(id)) return v;
  return undefined;
};

// ───────── 玩家技能：cast = 起手，release = 出伤帧 ─────────
export interface SkillSfx { cast?: string; release?: string; stages?: readonly string[] }
export const SKILLS: Record<string, SkillSfx> = {
  sw_flow: { stages: ['sword_slash1', 'sword_slash2', 'sword_slash3'] },
  sw_wave: { cast: 'sword_wave_cast', release: 'sword_wave' },
  sw_dash: { cast: 'blink', release: 'sword_dash' },
  sw_heaven: { cast: 'sword_ult_rise' },
  mo_quell: { cast: 'rush' },
};
/** 按职业前缀 + 关键词推断（GDD 技能名的英文/拼音写法）。 */
export const SKILL_RULES: readonly (readonly [RegExp, SkillSfx])[] = [
  [/^sw_.*(heaven|ult|feixian)/, { cast: 'sword_ult_rise' }],
  [/^sw_.*(rain|wanjian)/, { cast: 'sword_rain_cast' }],
  [/^sw_/, { release: 'sword_slash1' }],
  [/^ta_.*(pool|storm|heaven|sky|leichi|ult|nine)/, { cast: 'storm_cast' }],
  [/^ta_.*(chain|five|wulei|orthodox|thunder5|law)/, { cast: 'thunder_cast', release: 'chain_thunder' }],
  [/^ta_.*(bolt|lightning|yinlei|thunder|spark|shock)/, { cast: 'fu_flick', release: 'bolt' }],
  [/^ta_.*(rain|meteor|inferno|burn|fentian|sky_?fire|blaze)/, { cast: 'firerain_cast' }],
  [/^ta_.*(fire|flame|lihuo|ember)/, { cast: 'fu_flick', release: 'fire_shot' }],
  [/^ta_.*(ice|frost|cold|xuanbing|nova)/, { cast: 'frost_cast', release: 'frost_burst' }],
  [/^ta_.*(blink|wind|escape|dun|flash|step)/, { cast: 'blink' }],
  [/^ta_.*(seal|mount|stamp|zhenyue|yin)/, { cast: 'seal_fall' }],
  [/^ta_.*(doll|paper|puppet|summon|zhiren)/, { cast: 'fu_flick', release: 'doll_summon' }],
  [/^ta_/, { cast: 'fu_flick' }],
  [/^mo_.*(form|avatar|giant|golden|faxiang|titan|ult|heaven)/, { cast: 'giant_on' }],
  [/^mo_.*(roar|shout|lion|shihou)/, { release: 'lion_roar' }],
  [/^mo_.*(iron|shirt|cloth|bell|guard|shield|skin)/, { release: 'iron_shirt' }],
  [/^mo_.*(grab|pull|dragon|hook|seize|qinlong)/, { cast: 'dragon_grab' }],
  [/^mo_.*(charge|rush|dash|vajra|chong)/, { cast: 'rush' }],
  [/^mo_.*(sweep|army|whirl|hengsao|spin)/, { release: 'sweep' }],
  [/^mo_.*(quake|fissure|demon|fumo|wave|crack_line)/, { release: 'fissure' }],
  [/^mo_.*(palm|split|earth|liedi|slam)/, { release: 'palm_quake' }],
  [/^mo_.*(fist|punch|beng|combo)/, { stages: ['fist1', 'fist2', 'fist3'] }],
  [/^mo_/, { release: 'fist2' }],
];
export function skillSfx(id: string): SkillSfx | null {
  const e = SKILLS[id];
  if (e) return e;
  for (const [re, v] of SKILL_RULES) if (re.test(id)) return v;
  return null;
}

// ───────── 视觉 id（projectile / zone / fx）→ 声音 ─────────
/** 投射物发射。玩家技能的发射声已由 release 负责，因此飞剑/符火这里为 null。 */
export const PROJECTILE_SPAWN: Rules = [
  [/^wx_/, null],
  [/^(ice_spike|fire_rain|fire_meteor|star_sword|mountain_seal|palm_surge|paper_coin)/, null],     // 三派技能：发射声由 cast/release 负责
  [/^charm_(sword|wave|turn)/, null], [/(flying|rain|planted|giant)_?sword|sword_wave|whirl|firebolt|lihuo|talisman/, null],
  [/foxfire|ghostfire|wisp|soul|skull/, 'mob_ghostfire'],
  [/arrow|bolt_wood|needle|dart|spine|thorn/, 'mob_arrow'],
  [/venom|poison|spit|acid|toad|gu|_water/, 'mob_spit'],
  [/ice|frost|snow|shard/, 'mob_ice'],
  [/thunder|lightning|shock|spark/, 'mob_lightning'],
  [/wraith|ghost/, 'affix_wraith'],
  [/fire|ember|flame/, 'mob_ghostfire'],
  [/rock|stone|boulder|spear|halberd|blade|axe/, 'mob_spear'],
];
export const PROJECTILE_HIT: Rules = [
  [/^wx_/, null],
  [/^nine_water/, 'koi_splash'],
  [/^fire_talisman/, 'fire_hit'],
  [/rain_sword|planted_sword/, 'sword_rain_hit'], [/giant_sword/, 'sword_ult_impact'], [/sword|blade/, 'sword_fly_hit'],
  [/meteor|firerain/, 'meteor_hit'], [/seal|mount/, 'seal_impact'],
  [/foxfire|ghostfire|wisp|soul/, 'mob_ghostfire_hit'], [/fire|flame|ember|lihuo/, 'fire_hit'],
  [/arrow|needle|dart|spine|thorn|bolt_wood/, 'mob_arrow_hit'], [/venom|poison|spit|acid|gu/, 'mob_poison_pool'],
  [/ice|frost|snow|shard/, 'elem_cold'], [/thunder|lightning|shock|spark/, 'mob_lightning'], [/paper|talisman/, 'break_paper'],
  [/rock|stone|boulder/, 'break_stone'],
];
export const ZONE_SPAWN: Rules = [
  [/^wx_/, null],
  [/^charm_(cage|array|planted|shade)/, null], [/sword_array/, null], [/sword_wheel/, null], [/giant_sword/, null], [/poison|venom|toxic|miasma|toad_pool/, 'mob_poison_pool'],
  [/ember|fire|flame|burn|lava/, 'flame_zone'], [/thunder|lightning|storm/, 'thunder_cast'], [/ice|frost|snow/, 'mob_ice'],
  [/void|vortex|pull|black/, 'affix_vortex'], [/shrine|holy|gold/, 'shrine'],
];
export const ZONE_TICK: Rules = [
  [/^wx_/, null],
  [/^bolt_scar/, 'elem_lightning'],
  [/sword_wheel/, 'sword_wheel_tick'], [/sword_array|^charm_(cage|array)/, 'sword_array_tick'], [/thunder|storm|pool_lightning/, 'storm_strike'],
  [/rain|meteor/, 'meteor_hit'], [/ember|fire|flame|burn/, 'elem_fire'], [/poison|venom|toxic|miasma/, null], [/ice|frost|snow/, 'elem_cold'],
];
/** 'fx' cue：多数是纯视觉，只有命中这些规则的才出声。 */
export const FX: Rules = [
  // 三派技能：主声已由 cast/release 发出，这里只给二次爆发补声，避免被下面的怪物规则误配
  [/^(frost_(seal|ring)|seal_mark|thunder_cast|bolt_strike(_pull)?$|fist_slam|quake_(line|gather|blood)|lion_roar)/, null],
  // 附魔特效：一张一声，听声就知道哪张响了
  [/^charm_volley/, 'sword_wave'], [/^charm_cage_end/, 'sword_rain_hit'], [/^charm_cage/, 'sword_rain_hit'], [/^charm_echo_sword/, 'sword_intent'],
  [/^charm_slip/, 'sword_intent'], [/^charm_gather/, 'affix_vortex'], [/^charm_(crack|echo)$/, 'sword_intent'], [/^charm_pop/, 'poise_break'], [/^charm_seal/, 'poise_break'], [/^charm_blood/, 'hit_massive'], [/^charm_repay_mark/, 'affix_vortex'], [/^charm_(repay|patch)/, 'hit_massive'], [/^charm_phoenix/, 'elem_fire'], [/^charm_leapfrost/, null],
  [/^quake_after/, 'fissure'], [/^bell_toll|^gold_nova/, 'hit_massive'], [/^bolt_strike|^thunder_net/, 'bolt'], [/^thunder_strike|^heaven_bolt/, 'storm_strike'],
  [/^paper_burst/, 'doll_poof'], [/^inferno/, 'meteor_hit'], [/^burn_spread/, 'elem_fire'],
  // 幕一：一听就知道该做什么
  [/^weasel_thanks/, 'weasel_thanks'], [/^fart_puff/, 'weasel_fart'], [/^spore_pop/, 'spore_pop'], [/^lantern_swell/, 'lantern_fuse'], [/^lantern_fly/, 'lantern_fly'], [/^mob_burst/, 'lantern_burst'], [/^statue_wake/, 'statue_wake'], [/^emerge/, 'mob_burrow'],
  [/^paper_(fold|toss)/, 'maker_fold'], [/^paper_horse/, 'paper_horse'], [/^chain_throw/, 'ge_hook'], [/^cocoon_drop/, 'ge_cocoon'], [/^wing_gust/, 'ge_dive'], [/^shed_husk/, 'ge_shed'], [/^ge_nail/, 'ge_cocoon'], [/^husk_backlash/, 'ge_husk_break'], [/^boss_payback/, 'ge_husk_break'], [/^boss_cornered/, 'affix_vortex'],
  // 幕二：起手一声(何时躲) + 破绽一声(何时打)，其余不占耳朵
  [/^bamboo_topple/, 'bamboo_topple'], [/^bamboo_/, 'mob_slam'], [/^bow_draw/, 'bow_tension'], [/^(bow_loose|arrow_drop)/, 'mob_arrow'], [/^arrow_clang/, 'reflect'], [/^arrow_back/, null],
  [/^toad_gape/, 'toad_gape'], [/^toad_tongue/, 'toad_tongue'], [/^toad_gulp/, 'toad_gulp'], [/^toad_spit/, 'toad_burst_out'], [/^coin_drop/, 'coin_drop'], [/^crab_spin/, 'crab_roll'], [/^crab_knock/, 'crab_knock'], [/^koi_splash/, 'koi_splash'], [/^wine_drink/, 'wine_gulp'], [/^lantern_blast/, 'lantern_burst'],
  // 九婴：歌停=齐噬倒计时，干咬=落下，上行钟=该冲上去
  [/^neck_sever/, 'neck_sever'], [/^neck_sear/, 'neck_sear'], [/^nine_breath/, 'nine_fire_breath'], [/^head_rise/, 'neck_regrow'], [/^nine_hush/, 'nine_hush'], [/^nine_bite/, 'nine_devour'], [/^(nine_safe|nine_sew|koi_scales|moth_|heavy_tell)/, null],
  [/^drink$/, 'drink'], [/^hex_burst/, 'hex_burst'], [/^hex_chain$/, 'sword_ult_impact'], [/^ta_gather$/, 'affix_vortex'], [/^vajra$/, 'vajra'], [/^might_up$/, 'sword_intent'], [/^form_on_/, 'sword_ult_impact'], [/^form_off_/, 'sword_ult_rise'], [/^sword_legion$/, 'sword_ult_rise'], [/^light_rush$/, 'blink'], [/^dharma_palm$/, 'giant_on'], [/^dharma_rush$/, 'iron_shirt'], [/^dharma_wave$/, 'vajra'], [/^storm_all$/, 'sword_ult_impact'], [/^storm_gather$/, 'frost_burst'], [/^ward_shade$/, 'blink'], [/^ward_frost$/, 'frost_burst'], [/^ward_gold$/, 'iron_shirt'], [/^quell_slam$/, 'hit_massive'], [/^riposte_ready$/, 'sword_intent'], [/^riposte$/, 'hit_massive'], [/^shade_step$/, null],
  [/^cast_break/, 'cast_break'], [/^poise_break/, 'poise_break'], [/^bowl$/, 'body_bowl'], [/^brace_ring/, 'affix_vortex'], [/^brace_blast/, 'hit_massive'], [/^brace_/, null],
  [/^wx_seal_fall/, 'wx_seal_fall'], [/^wx_seal_back/, 'wx_seal_back'], [/^wx_mask_break/, 'wx_mask_break'], [/^wx_ember_burst/, 'wx_ember_burst'], [/^wx_lamp/, 'wx_ember'], [/^wx_seal_burst/, 'mob_explode'], [/^wx_/, null],
  [/^ink_mark/, 'ink_mark'], [/^ink_trip/, 'ink_trip'], [/^mirror_backfire/, 'mirror_backfire'], [/^(ink_verdict|mirror_gaze|mirror_split)/, null],
  // 幕三：脚下与机关
  [/^ice_warn/, 'ice_warn'], [/^ice_burst/, 'ice_break'], [/^ice_plunge/, 'ice_plunge'], [/^lift_warn/, 'lift_warn'], [/^lift_drop/, 'lift_drop'], [/^void_fall/, 'void_fall'], [/^chain_fall/, 'chain_cut'], [/^lamp_kindle/, 'lamp_kindle'], [/^egg_stir/, 'egg_stir'],
  [/^(shout|dust_puff|boss_|trib_|line_burst|arc_burst|spear_line|claw_arc)/, null],
  [/^(dash|dodge|afterimage)$/, null],
  [/^leap/, 'mob_swing_heavy'], [/charge_full/, 'sword_intent'], [/transform_/, 'giant_on'], [/cheat_death/, 'realm_ready'], [/summon_end/, 'doll_poof'],
  [/blink_out/, 'blink'], [/blink_in|blink_line/, null], [/rain_sword|sword_rain/, 'sword_rain_hit'], [/giant_sword|heaven_(land|impact|slam)|sword_fall/, 'sword_ult_impact'],
  [/sword_(burst|explode)|focus/, 'sword_burst'], [/sword/, null],
  [/frost_burst|ice_(burst|nova)|freeze/, 'frost_burst'], [/shatter/, 'status_shatter'], [/thunder_ring|elite_thunder/, 'mob_lightning'],
  [/chain/, 'bolt'], [/lightning|thunder|bolt/, 'mob_lightning'], [/meteor/, 'meteor_hit'], [/seal/, 'seal_impact'],
  [/corpse_(burst|explo)|explo|bloat|ember_burst|burst/, 'mob_explode'], [/fissure|quake|crack|ground|slam|shock_?wave|impact|stomp/, 'mob_slam'],
  [/revive|resurrect/, 'mob_revive'], [/summon|spawn|rise/, 'mob_summon'], [/roar|howl/, 'mob_buff'], [/teleport|blink/, 'mob_teleport'],
  [/reflect/, 'reflect'], [/ward|shield|barrier/, 'affix_ward'], [/pull|vortex|void/, 'affix_vortex'], [/mirror|clone/, 'affix_mirror'], [/leech|drain|lifesteal/, 'affix_leech'],
];
// ───────── 怪物招式（按技能 id 关键词） ─────────
export const MOB_CAST: Rules = [
  [/^(bamboo_whip|bamboo_root_hold|king_(sweep$|roots|topple))/, 'bamboo_bend'], [/^crab_(scuttle|raise)/, 'crab_clack'], [/^toad_swell/, 'toad_gape'], [/^ape_roar_up/, 'ape_leap'], [/^(mirror_gather|double_ult)/, 'mirror_copy'], [/^moth_dive/, 'moth_flutter'], [/^koi_leap/, 'koi_gather'],
  [/^(mirror_shard|fallen_verdict|ape_sweep|crane_cut|remnant_bash)/, null], [/^colossus_stomp/, 'colossus_stomp'],
  [/^ape_leap/, 'ape_leap'], [/^remnant_thrust/, 'remnant_thrust'], [/^mirror_copy/, 'mirror_copy'], [/^fallen_blink/, 'fallen_blink'], [/^colossus_hammer/, 'colossus_hammer'], [/^crane_draw/, 'crane_draw'],
  [/^wx_borrow/, 'wx_borrow'], [/^wx_decree/, 'wx_decree'], [/^wx_/, 'wx_windup'],   // 余烬的蓄势声由 fx wx_lamp 按落下时刻对齐
 
  [/^nw_spit/, 'nine_water_charge'], [/^nf_breath/, 'nine_fire_charge'], [/^np_lob/, 'nine_poison_charge'], [/^nine_(rattle|lull)/, 'nine_rattle'], [/^nine_cradle/, 'nine_cradle'],
  [/^boar_charge/, 'boar_snort'], [/^mushroom_spore_lob/, 'spore_lob'], [/^(weasel_beg|weasel_fart|mushroom_umbrella|lantern_fuse|bandit_rally|chief_gang|chief_whirl|maker_|ge_wing_dive|ge_cicada|ge_soul_hook)/, null],
  [/fuse|self_?destruct|swell/, 'mob_fuse'], [/charge|pounce|lunge|leap|rush/, 'mob_charge'], [/burrow|ambush|emerge/, 'mob_burrow'],
];
export const MOB_RELEASE: Rules = [
  [/^wx_(palm|rage|echo|step)/, 'mob_swing_heavy'], [/^wx_/, null], [/^colossus_hammer/, 'mob_slam'], [/^crane_draw/, 'mob_spear'], [/^mirror_copy/, 'reflect'], [/^ape_leap/, 'mob_slam'], [/^(mirror_shard|fallen_verdict|ape_sweep|crane_cut|remnant_bash)/, 'mob_swing_heavy'], [/^colossus_stomp/, 'mob_slam'],
  [/^(toad_tongue|snake_draw|liu_(draw|fan|cups)|nw_spit|nf_breath|nine_|koi_leap|king_(roots|shoots))/, null], [/^np_lob/, 'mob_spit'], [/^king_topple/, 'mob_slam'],
  // 幕一有个性的招式。主声由 fx / 状态触发的写 null，避免一招响两遍
  [/^(weasel_beg|weasel_fart|mushroom_|lantern_fuse|maker_fold|maker_horse|general_muster|ge_wing_dive|ge_cocoon|ge_soul_hook)/, null],
  [/^(bandit_rally|chief_gang)/, 'bandit_rally'], [/^chief_whirl/, 'chief_whirl'], [/^boar_charge/, 'boar_charge'], [/^ge_cicada|screech|scream/, 'ge_screech'],
  [/bell|toll/, 'boss_bell'], [/talisman_(storm|volley)|paper_storm/, 'boss_talisman_storm'],
  [/shock_?wave|cataclysm/, 'boss_shock'], [/great_?blade|cleave|judg/, 'boss_blade'],
  [/revive|resurrect|raise/, 'mob_revive'], [/summon|call/, 'mob_summon'], [/buff|chant|bless|totem|drum/, 'mob_buff'], [/explo|burst|detonate/, 'mob_explode'],
  [/shield|bash|block/, 'mob_shield'], [/spear|thrust|pierce|stab|halberd/, 'mob_spear'], [/beam|ray|gaze/, 'mob_beam'], [/teleport|blink|shift/, 'mob_teleport'],
  [/grab|drag|drown|pull|web|tongue/, 'mob_grab'], [/slam|smash|stomp|quake|pound|crush|hammer|pillar/, 'mob_slam'],
  [/bolt|shoot|arrow|spit|throw|fire|flame|ice|frost|thunder|lightning/, null],        // 由投射物/区域发声
  [/heavy|sweep|swing|spin|whirl/, 'mob_swing_heavy'], [/./, 'mob_swing'],
];
/** 三派招牌命中层（每次出手一声）：剑“铮”、拳“咚”；雷“炸”由元素层负责。 */
const CLASS_HIT: Partial<Record<string, string>> = { sword: 'hit_edge', monk: 'hit_fist' };
/** 状态施加音；VOICES = 有专属喉音的怪物（含 Boss），其他 id 用相近的声音代替。 */
export const STATUS: Rules = [
  [/^begging/, 'weasel_beg'], [/^spurned/, 'weasel_spurn'], [/^rout/, 'bandit_rout'], [/^dizzy/, 'boar_dizzy'], [/^umbrella/, 'mushroom_umbrella'], [/^guard_broken/, 'guard_break'], [/^cicada_wings/, 'ge_wings'],
  [/^flipped/, 'crab_flip'], [/^flopping/, 'koi_flop'], [/^retching/, 'toad_retch'], [/^bar_stuck/, 'bar_stuck'], [/^(fallen_landing|fallen_down)/, null], [/^nine_open/, 'nine_open'],
  [/^freeze|frozen/, 'status_freeze'], [/^stun/, 'status_stun'], [/^fear/, 'status_fear'],
];
export const VOICES = ['bandit_blade', 'weasel_spirit', 'mushroom_spirit', 'boar_brute', 'paper_doll', 'lantern_spirit', 'terracotta_guard', 'stone_guardian', 'ge_husk', 'heart_demon', 'boss_corpse_immortal',
  'bamboo_fiend', 'snake_archer', 'gold_toad', 'crab_general', 'moth_spirit', 'koi_spirit', 'nine_head', 'boss_nine_infant',
  'snow_ape', 'heaven_remnant', 'mirror_spirit', 'fallen_immortal', 'heaven_colossus', 'crane_swordsman', 'boss_wuxiang'];
const VOICE_SET: ReadonlySet<string> = new Set(VOICES);
const VOICE_RULES: Rules = [
  [/^mb_colossus/, 'heaven_colossus'], [/^mb_usher/, 'fallen_immortal'], [/^mb_(double|extra)/, 'mirror_spirit'], [/^mb_lu$/, 'heaven_remnant'],
  [/^nine_/, 'nine_head'], [/bamboo/, 'bamboo_fiend'], [/snake|_liu/, 'snake_archer'], [/toad|frog/, 'gold_toad'], [/crab/, 'crab_general'], [/moth/, 'moth_spirit'], [/koi|fish/, 'koi_spirit'],
  [/corpse|ge_xuan|^boss_/, 'boss_corpse_immortal'], [/husk|cicada|insect|spider|scorpion/, 'ge_husk'], [/heart_|faceless|mirror|demon/, 'heart_demon'], [/bandit|papermaker|cultist|soldier/, 'bandit_blade'], [/terracotta|clay|puppet/, 'terracotta_guard'],
  [/paper|doll|^ta_/, 'paper_doll'], [/lantern|ember|fire|ghost|wraith/, 'lantern_spirit'], [/mushroom|tree|flower|vine|lotus|water/, 'mushroom_spirit'], [/stone|golem|colossus|giant|titan/, 'stone_guardian'],
  [/boar|ape|bear|ox|tiger/, 'boar_brute'], [/weasel|fox|rat|bat|bird|crow|swarm/, 'weasel_spirit'], [/./, 'bandit_blade'],
];
/** 同族大个子压低嗓音。 */
const FORM = [1, 1.16, 0.84];                                                       // 空袍→虚影(尖)→烬火(沉)
const pitchOf = (def: string, form = 0): number => (def === 'boss_wuxiang' ? FORM[form] ?? 1 : def.startsWith('mb_') ? 0.84 : 1);
export const voiceOf = (def: string): string => (VOICE_SET.has(def) ? def : match(VOICE_RULES, def)!);
/** 会挨打但没有嗓子的东西：蛇女射出的箭、断颈的肉桩。 */
const MUTE = /^(snake_arrow|wx_seal|nine_stump)/;
const cry = (def: string, kind: string, e: { x: number; z: number }, gain = 1, r = 1): Cue | null => (MUTE.test(def) ? null : at(`${voiceOf(def)}_${kind}`, e, gain, r));
export const isBoss = (def: string): boolean => voiceOf(def).startsWith('boss_');

// ───────── 其他表 ─────────
export const GROUND: Rules = [
  [/water|shallow|flood|river|marsh/, 'step_water'], [/snow|ice|frost/, 'step_snow'], [/wood|plank|bridge|floorboard/, 'step_wood'],
  [/cobble|rock|stone|tile|brick|marble|jade|palace|slab|ruin|bone/, 'step_stone'], [/grass|leaf|bamboo|moss|straw|petal/, 'step_grass'], [/./, 'step_mud'],
];
export const stepSfx = (ground: string): string => match(GROUND, ground) ?? 'step_mud';
export const ELEMENT_HIT: Record<Element, string | null> = { physical: null, fire: 'elem_fire', lightning: 'elem_lightning', cold: 'elem_cold', poison: 'elem_poison', holy: 'elem_holy' };
export const WEIGHT_HIT: Record<HitWeight, { layer: string | null; gain: number; rate: number }> = {
  light: { layer: 'hit_light', gain: 0.8, rate: 1.08 }, medium: { layer: 'hit_medium', gain: 1, rate: 1 }, heavy: { layer: 'hit_heavy', gain: 1, rate: 0.94 }, massive: { layer: 'hit_massive', gain: 1, rate: 0.88 },
};
/** 越打越快意：连斩把命中声往上抬，12 连封顶(+3 个半音)，断连即回原调。hype 为 40 连 = 1。低频重击层不抬，分量不能变轻。 */
export const heat = (hype = 0): number => 2 ** (3 * Math.min(1, Math.max(0, hype) * 40 / 12) / 12);
export const EQUIP: Record<SlotId, string> = { weapon: 'equip_metal', offhand: 'equip_jade', head: 'equip_metal', chest: 'equip_cloth', boots: 'equip_cloth', amulet: 'equip_jade' };
/** 连续入袋的音调：沿五声音阶上行两个八度封顶。 */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
export const rise = (chain: number): number => 2 ** (PENTA[Math.min(PENTA.length - 1, Math.max(0, chain))]! / 12) * 0.8;

/** 每个音效的播放策略，按 id 前缀匹配，先中先用。pri 越大越不会被抢占。 */
export interface Meta { pri: number; /** 同 id 最多并发 */ max: number; /** 同 id 最小间隔秒 */ gap: number; /** 音高随机幅度 */ jit: number; /** 半衰距离(米) */ ref: number; /** 混响送出 */ rev: number; /** 对音乐/环境的压低 dB 与秒数 */ duck?: [number, number]; /** 重击开路：对其余战斗声的瞬时压低 dB */ punch?: number; /** 开路持续秒，缺省 0.09 */ hold?: number; ui?: boolean }
export const META: readonly (readonly [RegExp, Meta])[] = [
  // 要命的提示：不变调、不被抢占、压住音乐；同一拍多个头/多块冰只响一次
  [/^nine_hush/, { pri: 10, max: 1, gap: 1, jit: 0, ref: 60, rev: 0.1, duck: [-20, 1.7], punch: -11, hold: 1.6 }],
  [/^wx_(borrow|decree|ember)$/, { pri: 10, max: 1, gap: 0.5, jit: 0, ref: 60, rev: 0.1, duck: [-14, 1.6], punch: -7, hold: 1.5 }],
  [/^wx_seal_fall/, { pri: 10, max: 2, gap: 0.5, jit: 0, ref: 60, rev: 0.1, duck: [-12, 1.2], punch: -7, hold: 1.05 }],
  [/^wx_seal_slam/, { pri: 10, max: 1, gap: 0.2, jit: 0, ref: 60, rev: 0.2, duck: [-16, 1.2], punch: -18, hold: 0.4 }],
  [/^wx_(mask_break|ember_burst|seal_)/, { pri: 10, max: 2, gap: 0.2, jit: 0.02, ref: 60, rev: 0.2, duck: [-12, 0.6], punch: -16, hold: 0.35 }],
  [/^nine_devour/, { pri: 10, max: 2, gap: 0.2, jit: 0.02, ref: 60, rev: 0.12, duck: [-12, 0.5], punch: -16, hold: 0.35 }],
  [/^nine_open/, { pri: 10, max: 1, gap: 1, jit: 0, ref: 60, rev: 0.15, duck: [-10, 2.2], punch: -8, hold: 0.9 }],
  [/^poise_break_boss/, { pri: 10, max: 1, gap: 0.4, jit: 0, ref: 60, rev: 0.15, duck: [-14, 1.4], punch: -18, hold: 0.35 }],
  [/^poise_break/, { pri: 9, max: 2, gap: 0.15, jit: 0.02, ref: 40, rev: 0.12, duck: [-8, 0.6], punch: -14, hold: 0.18 }],
  [/^cast_break/, { pri: 8, max: 2, gap: 0.11, jit: 0.04, ref: 28, rev: 0.12, duck: [-6, 0.25], punch: -10, hold: 0.16 }],
  [/^knock_four/, { pri: 9, max: 1, gap: 0, jit: 0, ref: 60, rev: 0, duck: [-6, 2.4], ui: true }],
  [/^drink$/, { pri: 6, max: 1, gap: 0.6, jit: 0.03, ref: 30, rev: 0.08 }],
  [/^hex_burst/, { pri: 8, max: 2, gap: 0.12, jit: 0.03, ref: 34, rev: 0.12, duck: [-5, 0.35], punch: -8, hold: 0.16 }],
  [/^vajra$/, { pri: 9, max: 1, gap: 0.3, jit: 0.01, ref: 40, rev: 0.18, duck: [-7, 0.6], punch: -11, hold: 0.25 }],
  [/^body_bowl/, { pri: 6, max: 2, gap: 0.09, jit: 0.08, ref: 18, rev: 0.1 }],
  [/^hit_(light|medium)/, { pri: 6, max: 3, gap: 0.04, jit: 0.06, ref: 18, rev: 0.08 }],
  [/^neck_/, { pri: 9, max: 2, gap: 0.15, jit: 0.02, ref: 40, rev: 0.15, duck: [-5, 0.6], punch: -8 }],
  [/^(ice|lift)_warn/, { pri: 9, max: 2, gap: 0.25, jit: 0, ref: 30, rev: 0.1, duck: [-8, 0.9], punch: -7, hold: 0.85 }],
  [/^(lamp_kindle|chain_cut)/, { pri: 9, max: 2, gap: 0.1, jit: 0, ref: 40, rev: 0.2, duck: [-5, 0.9], punch: -6 }],
  [/^remnant_thrust/, { pri: 8, max: 1, gap: 0.3, jit: 0.03, ref: 24, rev: 0.15 }],
  [/^(ink_(mark|trip)|bar_stuck)/, { pri: 9, max: 1, gap: 0.3, jit: 0, ref: 34, rev: 0.12, duck: [-6, 0.8], punch: -7, hold: 0.5 }],
  [/^mirror_backfire/, { pri: 9, max: 1, gap: 0.15, jit: 0.02, ref: 40, rev: 0.18, duck: [-8, 0.6], punch: -14, hold: 0.18 }],
  [/^(wx_windup|ape_leap|colossus_stomp|mirror_copy|fallen_blink|colossus_hammer|crane_draw)/, { pri: 8, max: 2, gap: 0.14, jit: 0.03, ref: 24, rev: 0.15 }],
  [/^(nine_(water|fire|poison|rattle|cradle)|bow_tension|toad_(gape|burst|retch)|crab_(clack|flip|knock)|koi_flop)/, { pri: 8, max: 3, gap: 0.12, jit: 0.02, ref: 24, rev: 0.15 }],
  [/^bamboo_topple/, { pri: 8, max: 3, gap: 0.1, jit: 0.05, ref: 22, rev: 0.15, punch: -5 }],
  [/^(bamboo_bend|moth_flutter|koi_gather)/, { pri: 6, max: 2, gap: 0.18, jit: 0.06, ref: 16, rev: 0.12 }],
  [/^land_(legendary|set|ancient)/, { pri: 10, max: 2, gap: 0.25, jit: 0, ref: 40, rev: 0.2, duck: [-11, 2.6] }],
  [/^(boss_(start|phase|end)|realm_|giant_on|miniboss)/, { pri: 10, max: 1, gap: 0.5, jit: 0, ref: 60, rev: 0.15, duck: [-8, 2.2] }],
  [/^telegraph_lethal/, { pri: 9, max: 2, gap: 0.3, jit: 0.01, ref: 40, rev: 0.1, duck: [-6, 0.8] }],
  [/^(levelup|player_death|respawn|chest_boss|sword_ult_impact|trib_strike)/, { pri: 9, max: 2, gap: 0.15, jit: 0.02, ref: 40, rev: 0.25, duck: [-6, 1.2] }],
  [/^ui_(event|quest_done|notice_epic)/, { pri: 8, max: 1, gap: 0.3, jit: 0, ref: 99, rev: 0.1, duck: [-4, 1.2], ui: true }],
  [/^ui_/, { pri: 7, max: 3, gap: 0.03, jit: 0.02, ref: 99, rev: 0, ui: true }],
  [/^elite_/, { pri: 8, max: 2, gap: 0.5, jit: 0.02, ref: 30, rev: 0.3, duck: [-5, 1.2] }],
  [/^(hurt|heartbeat|potion|dodge|power_full|streak|skill_unlock)/, { pri: 8, max: 2, gap: 0.08, jit: 0.04, ref: 40, rev: 0.08 }],
  [/^boss_/, { pri: 8, max: 3, gap: 0.12, jit: 0.03, ref: 26, rev: 0.35 }],
  [/^pick_(ember|orb)/, { pri: 6, max: 4, gap: 0.045, jit: 0, ref: 40, rev: 0.12 }],                       // 音阶必须准，不做随机变调
  [/^(pick_upgrade|craft_|ge_shed|ge_husk_break|weasel_thanks)/, { pri: 9, max: 2, gap: 0.12, jit: 0, ref: 40, rev: 0.15, duck: [-5, 0.9] }],
  [/^(ge_|guard_break|statue_wake|lantern_(fuse|burst)|boar_(snort|charge)|weasel_(beg|spurn)|bandit_rally|chief_whirl|paper_horse)/, { pri: 8, max: 3, gap: 0.09, jit: 0.04, ref: 24, rev: 0.2 }],
  [/^bandit_rout/, { pri: 6, max: 3, gap: 0.14, jit: 0.1, ref: 20, rev: 0.2 }],
  [/^(land_|pick_|equip_|craft_|salvage)/, { pri: 6, max: 4, gap: 0.045, jit: 0.03, ref: 18, rev: 0.12 }],
  [/^sword_rain_hit|^meteor_hit|^storm_strike/, { pri: 6, max: 3, gap: 0.1, jit: 0.07, ref: 18, rev: 0.2 }],
  [/^sword_(wheel|array)_tick/, { pri: 4, max: 3, gap: 0.08, jit: 0.08, ref: 16, rev: 0.12 }],
  [/^(sword_|fist|palm|fissure|sweep|rush|lion|iron|dragon|giant|rage|fu_|fire_|bolt|thunder_cast|chain_|frost_|blink|seal_|firerain|doll_|storm_)/, { pri: 7, max: 4, gap: 0.03, jit: 0.05, ref: 20, rev: 0.22 }],
  [/^hit_(edge|fist)/, { pri: 7, max: 3, gap: 0.045, jit: 0.04, ref: 18, rev: 0.12 }],
  [/^hit_(heavy|massive)/, { pri: 8, max: 2, gap: 0.11, jit: 0.05, ref: 20, rev: 0.12, punch: -9 }],
  [/^(crit|stagger|block)/, { pri: 7, max: 3, gap: 0.07, jit: 0.06, ref: 18, rev: 0.15 }],
  [/^hit_/, { pri: 5, max: 5, gap: 0.022, jit: 0.09, ref: 15, rev: 0.12 }],
  [/^elem_/, { pri: 4, max: 3, gap: 0.05, jit: 0.08, ref: 15, rev: 0.12 }],
  [/_death$/, { pri: 5, max: 4, gap: 0.05, jit: 0.08, ref: 17, rev: 0.22 }],
  [/_aggro$/, { pri: 5, max: 2, gap: 0.25, jit: 0.07, ref: 20, rev: 0.3 }],
  [/_(attack|hurt)$/, { pri: 2, max: 2, gap: 0.09, jit: 0.09, ref: 13, rev: 0.18 }],
  [/^step_/, { pri: 1, max: 4, gap: 0.06, jit: 0.1, ref: 10, rev: 0.06 }],
  [/^(miss|mob_swing$)/, { pri: 2, max: 3, gap: 0.06, jit: 0.09, ref: 13, rev: 0.08 }],
  [/^thunder_/, { pri: 6, max: 2, gap: 0.4, jit: 0.06, ref: 60, rev: 0.1 }],
  [/./, { pri: 5, max: 3, gap: 0.05, jit: 0.06, ref: 18, rev: 0.2 }],
];
const metaCache = new Map<string, Meta>();
export function metaOf(id: string): Meta {
  let m = metaCache.get(id);
  if (!m) { m = META.find(([re]) => re.test(id))![1]; metaCache.set(id, m); }
  return m;
}

/** 映射需要的少量运行时状态（由管理器维护）。 */
export interface RuleCtx {
  /** 当前职业 id。 */ cls: string;
  /** 0..1 随机。 */ rnd: () => number;
  /** 正在渡劫。 */ trial: boolean;
  /** 头目第几形态(0 起)：无相三副嗓子靠变调区分。 */ form?: number;
  /** 本区已点亮的长明灯数，决定音高。 */ lamps?: number;
}
export type Rule<K extends EventName> = (e: EventMap[K], c: RuleCtx) => CueIn | CueIn[];

/** 事件表。每个事件都必须显式登记（null = 有意不发声），新增事件时 tsc 会报缺项。 */
export const EVENTS: { [K in EventName]: Rule<K> | null } = {
  'skill:cast': (e, c) => {
    if (e.kind === 'monster') {
      const m = match(MOB_CAST, e.skill), boss = isBoss(e.actorDef);
      return [m && at(m, e), (boss || c.rnd() < 0.55) && cry(e.actorDef, 'attack', e, boss ? 1 : 0.9, pitchOf(e.actorDef, c.form))];
    }
    if (e.kind === 'minion') return at('doll_attack', e, 0.8);
    const s = skillSfx(e.skill);
    return s?.cast ? at(s.cast, e, 1, rate(e.rate)) : null;
  },
  'skill:release': (e) => {
    if (e.kind === 'monster') { const m = match(MOB_RELEASE, e.skill); return m ? at(m, e) : null; }
    if (e.kind === 'minion') return null;
    const s = skillSfx(e.skill);
    const id = s?.stages ? s.stages[Math.min(e.stage, s.stages.length - 1)] : s?.release;
    return id ? at(id, e) : null;
  },
  'skill:end': null,
  'skill:denied': (e) => (e.reason === 'cc' && !/_(dash|blink|charge)$/.test(e.skill) ? null : 'ui_denied'),
  'skill:ready': () => 'ui_ready',
  'hit': (e, c) => {
    if (e.targetKind === 'player') return e.blocked ? at('block', e) : null;            // 玩家受击由 player:hurt 负责
    if (e.dot) return null;
    const w = WEIGHT_HIT[e.weight], fall = e.combo < 3 ? 1 : e.combo < 8 ? 0.6 : 0;      // 一次命中很多目标时只响前几声
    if (!fall) return null;
    const el = ELEMENT_HIT[e.element], up = e.byPlayer ? heat((e as { hype?: number }).hype) : 1, soft = e.weight === 'light' || e.weight === 'medium', edge = e.byPlayer && e.combo === 0 && !e.blocked && e.element === 'physical' ? CLASS_HIT[c.cls] : undefined;
    return [
      at(e.blocked ? 'block' : 'hit_' + e.surface, e, w.gain * fall * (e.byPlayer ? 1 : 0.6), w.rate * up),
      edge && at(edge, e, e.weight === 'light' ? 0.7 : 1, w.rate * up),
      e.combo === 0 && w.layer && (!soft || (e.byPlayer && !e.blocked)) && at(w.layer, e, 1, soft ? up : 1),
      e.combo < 2 && el && at(el, e, 0.9 * fall),
      e.crit && e.combo < 2 && at('crit', e, 1, up),
      !e.killed && e.combo < 2 && c.rnd() < 0.3 && cry(e.targetDef, 'hurt', e, 0.8, pitchOf(e.targetDef, c.form)),
    ];
  },
  'miss': (e) => at(e.reason === 'immune' ? 'immune' : 'miss', e),
  'heal': (e) => (e.source === 'orb' ? at('pick_orb', e) : e.source === 'skill' ? at('heal', e, 0.8) : null),
  'shield:break': (e) => at('shield_break', e),
  'status:add': (e) => { const m = match(STATUS, e.status); return m ? at(m, e) : null; },
  'status:remove': null,
  'actor:death': (e) => {
    if (e.kind === 'player' || e.kind === 'npc') return null;
    if (e.kind === 'minion') return at('doll_poof', e);
    const big = e.tier !== 'trash' && e.tier !== 'minion_of_gold';
    return [
      cry(e.def, 'death', e, big ? 1.4 : 1, big ? 0.92 * pitchOf(e.def) : 1),
      e.style === 'shatter' && at(e.surface === 'ice' || e.element === 'cold' ? 'status_shatter' : e.surface === 'paper' ? 'break_paper' : e.surface === 'pottery' ? 'break_jar' : 'break_stone', e, 0.8),
      e.style === 'burst' && at('mob_explode', e, 0.7), e.style === 'ash' && at('fire_hit', e, 0.6),
      e.style === 'launch' && at('hit_heavy', e, 0.7), big && at('hit_massive', e, e.tier === 'blue' ? 0.7 : e.tier === 'gold' ? 1 : 1.25, e.tier === 'blue' ? 1.1 : e.tier === 'gold' ? 0.95 : 0.8),
    ];
  },
  'actor:spawn': null,                                  // 仅用于预载音效包
  'actor:aggro': (e) => [cry(e.def, 'aggro', e, 1, pitchOf(e.def)), e.tier === 'blue' ? at('elite_blue', e) : e.tier === 'gold' ? at('elite_gold', e) : e.tier === 'miniboss' ? 'miniboss' : null],
  'telegraph': (e) => at(e.lethal ? 'telegraph_lethal' : 'telegraph', e),
  'stagger': (e) => at('stagger', e, e.heavy ? 1 : 0.6),
  'step': (e, c) => {
    const g = stepSfx(e.ground), v = e.kind === 'player' ? 1 : e.kind === 'npc' ? 0.5 : 0.35;
    return [at(/colossus|stone_guardian|boar/.test(e.def) ? 'giant_step' : g, e, v), e.wet > 0.55 && g !== 'step_water' && c.rnd() < e.wet * 0.6 && at('step_water', e, v * 0.45)];
  },
  'projectile:spawn': (e) => rule(PROJECTILE_SPAWN, e.visual, e),
  'projectile:hit': (e) => rule(PROJECTILE_HIT, e.visual, e, e.wall ? 0.6 : 1),
  'zone:spawn': (e) => rule(ZONE_SPAWN, e.visual, e),
  'zone:tick': (e) => rule(ZONE_TICK, e.visual, e),
  'zone:end': null,
  'fx': (e, c) => {
    if (e.id === 'husk_backlash' && e.params?.['tx'] === e.x) return null;                                   // 九婴敞开：由 nine_open 状态发声
    const q = rule(FX, e.id, e);
    // 剑修特效卷各有一声：飞剑是一声短促的高啸，困龙起阵三响落剑、收阵一记重响，剑影重现带回声
    if (q && e.id === 'charm_volley') return [{ ...q, rate: 1.55, gain: 0.55 }, { ...q, id: 'sword_intent', rate: 1.5, gain: 0.4, delay: 0.03 }];
    if (q && e.id === 'charm_cage') return [0, 0.07, 0.14].map((delay, i) => ({ ...q, rate: 0.75 + i * 0.12, gain: 0.9, delay }));
    if (q && e.id === 'charm_cage_end') return [{ ...q, rate: 1.1 }, { ...q, id: 'hit_massive', rate: 0.9, gain: 0.8, delay: 0.18 }];
    if (q && e.id === 'charm_echo_sword') return [{ ...q, rate: 0.8 }, { ...q, rate: 0.8, gain: 0.4, delay: 0.16 }];
    if (q && e.id === 'lamp_kindle') { c.lamps = (c.lamps ?? 0) + 1; q.rate = rise(c.lamps - 1) / rise(0); }          // 一盏比一盏高：听得出还差几盏
    if (q && e.id === 'nine_bite') q.gain = 1.5; if (q && e.id === 'nine_hush') q.gain = 1.8;
    if (q && e.id === 'poise_break' && e.params?.['boss']) { q.id = 'poise_break_boss'; q.stops = 'wx_ember'; }   // 打断了余烬，吸气声立刻收住，不谎报
    if (q && e.id === 'cast_break' && e.params?.['quiet']) q.gain = 0.55;
    if (q && e.id === 'wx_seal_fall') { const T = Number(e.params?.['time'] ?? 1.1); return [{ ...q, delay: Math.max(0, T - 1.1) }, { ...q, id: 'wx_seal_land', delay: T }]; }
    if (q && e.id === 'wx_seal_back') return [q, { ...q, id: 'wx_seal_slam', delay: Number(e.params?.['time'] ?? 0.4) }];
    if (q && e.id === 'wx_lamp') { q.delay = Math.max(0, Number(e.params?.['time'] ?? 3.1) - 1.6); q.gain = 1.7; }          // 余烬：最后 1.6 秒吸气，与落下对齐
    if (e.id === 'drink' && (e.scale ?? 1) < 1.4) return null;                                                // 普攻回血太密，不出声
    if (q && e.id === 'egg_stir') q.gain = 0.4 + 0.8 * Math.min(1, e.scale ?? 1);
    return q;
  },
  'sfx': (e) => ({ id: e.id, gain: e.gain ?? 1, rate: e.pitch ?? 1, ...(e.x !== undefined && e.z !== undefined ? { x: e.x, z: e.z } : {}) }),
  'shake': null,
  'slowmo': null,                                       // 管理器据此整体降调

  'player:dodge': () => 'dodge',
  'player:hurt': (e) => (e.pct > 0.18 ? 'hurt_heavy' : e.pct > 0.015 ? { id: 'hurt', gain: 0.7 + Math.min(0.5, e.pct * 3) } : null),
  'player:lowlife': null,                               // 管理器循环心跳 + 音乐低通
  'player:death': () => 'player_death',
  'player:respawn': () => 'respawn',
  'player:potion': () => 'potion',
  'player:momentum': (e) => (e.filled ? 'power_full' : null),
  'player:form': (e) => (e.on ? 'realm_success' : 'power_full'),
  'player:xp': null,
  'player:level': (e) => ['levelup', e.unlockedSkills.length > 0 && { id: 'skill_unlock', delay: 1.6 }],
  'player:realm': (e) => `realm_${e.phase}`,
  'player:streak': (e) => (e.count === 0 ? null : e.count === 10 || e.count === 20 ? 'streak1' : e.count === 40 ? 'streak2' : e.count >= 70 && e.count % 35 === 0 ? 'streak3' : null),
  'player:loadout': null,
  'player:class': (e) => at('portal_arrive', e),

  'drop:spawn': (e) => at('drop_toss', { x: e.fromX, z: e.fromZ }, e.kind === 'ember' ? 0.5 : 1),
  'drop:land': (e) => (e.kind === 'charm' ? at('land_legendary', e) : e.kind === 'scroll' ? at('land_magic', e) : e.kind === 'orb' ? null : at('land_material', e)),
  'drop:fly': null,
  'drop:pickup': (e) => {
    if (e.kind === 'charm') return 'pick_legendary'; if (e.kind === 'scroll') return e.up ? 'pick_upgrade' : { id: 'pick_material', gain: 1, rate: rise(e.chain) };
    return { id: `pick_${e.kind}`, gain: 1, rate: rise(e.chain) };
  },
  'charm:wear': (e) => [EQUIP[PART_OF[CHARM.get(e.charm)!.key]], { id: 'power_full', gain: 0.7, delay: 0.1 }],
  'charm:gain': (e) => (e.rank > 1 ? { id: 'power_full', gain: 0.6, delay: 0.1 } : { id: 'ui_notice_epic', gain: 0.8 }),
  'gear:temper': () => 'craft_forge',

  'area:enter': (e, c) => (c.lamps = 0, e.first ? { id: 'ui_notice_epic', gain: 0.6, delay: 0.4 } : null),
  'area:leave': null,
  'object:interact': (e) => at(/door|gate/.test(e.kind + e.def) ? 'door' : 'interact', e),
  'object:break': (e) => at(e.surface === 'flesh' ? 'egg_break' : e.surface === 'wood' ? 'break_wood' : e.surface === 'paper' ? 'break_paper' : /jar|pot|urn|vase|jug/.test(e.def) ? 'break_jar' : 'break_stone', e),
  'chest:open': (e) => at(`chest_${e.tier}`, e),
  'shrine:use': (e) => at('shrine', e),
  'checkpoint': (e) => at('checkpoint', e),
  'event:state': (e) => (e.state === 'started' ? 'ui_event_start' : e.state === 'success' ? 'ui_event_success' : e.state === 'failed' ? 'ui_event_fail' : e.state === 'offered' ? 'ui_notice' : null),
  'quest:update': (e) => (e.state === 'done' ? 'ui_quest_done' : e.state === 'progress' ? null : 'ui_quest_update'),
  'dialogue:start': () => 'ui_talk_open',
  'dialogue:line': (e) => (e.index > 0 ? 'ui_talk' : null),
  'dialogue:end': () => 'ui_close',
  'lore:read': () => 'ui_lore', 'clue:found': () => 'ui_lore', 'clue:near': null, 'case:named': null, 'case:done': null, 'story:beat': null,
  'boss:start': (e, c) => (c.form = 0, ['boss_start', { id: voiceOf(e.def) + '_aggro', delay: 1.1 }]),
  'boss:phase': (e, c) => (c.form = e.phase, ['boss_phase', { id: voiceOf(e.def) + '_aggro', delay: 0.6, rate: pitchOf(e.def, e.phase) }]),
  'boss:end': (e) => (e.victory ? ['boss_end', { id: voiceOf(e.def) + '_death', delay: 0.05 }] : null),
  'portal': (e) => ({ wait: null, channel: 'portal_channel', open: 'portal_open', cancel: 'portal_cancel', arrive: 'portal_arrive' })[e.phase],
  'thunder': (e, c) => (c.trial
    ? [e.delay > 0.5 && at('trib_warn', e, 0.9), { ...at('trib_strike', e), delay: Math.max(0, e.delay) }]
    : { id: e.intensity > 0.6 ? 'thunder_near' : 'thunder_far', gain: 0.5 + e.intensity * 0.5, delay: Math.max(0, e.delay) + (1 - e.intensity) * 1.2 }),
  'music:state': null,                                  // 由 music.ts 处理
  'ui:open': null,
  'voice': null,
  'bark': null,
  'cinematic': (e) => (e.phase === 'end' ? { id: '', stops: 'knock_four' } : null),
  'cinematic:line': (e) => (e.art === 'leave_2' ? { id: 'knock_four', delay: 0.5, stops: 'knock_four' } : { id: '', stops: 'knock_four' }),
  'game:save': null,
  'notice': (e) => ({ info: 'ui_notice', good: 'ui_notice', bad: 'ui_notice_bad', epic: 'ui_notice_epic' })[e.tone],

  'ui:sound': (e) => `ui_${e.id}`,
  'ui:panel': (e) => (e.open ? 'ui_open' : 'ui_close'),
  'settings:change': null,
  'game:pause': null,
  'input:device': null,
};

function rate(r: number): number { return Math.min(1.25, Math.max(0.85, 1 + (r - 1) * 0.35)); }
function at(id: string, e: { x: number; z: number }, gain = 1, r = 1): Cue { return { id, x: e.x, z: e.z, gain, rate: r }; }
function rule(rules: Rules, key: string, e: { x: number; z: number }, gain = 1): Cue | null { const m = match(rules, key); return m ? at(m, e, gain) : null; }

/** 执行一条事件规则，得到要播放的 cue 列表。 */
export function cuesFor<K extends EventName>(name: K, e: EventMap[K], c: RuleCtx): Cue[] {
  const r = EVENTS[name] as Rule<K> | null;
  if (!r) return [];
  const out = r(e, c), list = Array.isArray(out) ? out : [out], cues: Cue[] = [];
  for (const q of list) if (q) cues.push(typeof q === 'string' ? { id: q } : q);
  return cues;
}

// ───────── 音乐与环境 ─────────
/** 曲目组：explore 常驻，combat 层同步叠加。 */
export const SUITES = {
  title: { explore: 'title' }, town: { explore: 'town' },
  act1: { explore: 'act1_explore', combat: 'act1_combat' }, act2: { explore: 'act2_explore', combat: 'act2_combat' }, act3: { explore: 'act3_explore', combat: 'act3_combat' },
  dungeon: { explore: 'dungeon' }, rift: { explore: 'rift' }, tribulation: { explore: 'tribulation' },
  boss1: { explore: 'boss1' }, boss2: { explore: 'boss2' }, boss3: { explore: 'boss3' },
  bamboo: { explore: 'bamboo_explore', combat: 'bamboo_combat' }, nest: { explore: 'nest_explore', combat: 'nest_combat' }, snow: { explore: 'snow_explore', combat: 'snow_combat' }, sky: { explore: 'sky_explore', combat: 'sky_combat' },
  boss3a: { explore: 'boss3a' }, boss3b: { explore: 'boss3b' },
} as const satisfies Record<string, { explore: string; combat?: string }>;
export type SuiteId = keyof typeof SUITES;
/** 分阶段递进的头目曲：第几阶段放第几首。 */
export const STAGED: Partial<Record<SuiteId, readonly SuiteId[]>> = { boss3: ['boss3a', 'boss3b', 'boss3'] };
export const stageOf = (s: SuiteId, stage: number): SuiteId => { const l = STAGED[s]; return l ? l[Math.min(l.length - 1, Math.max(0, stage))]! : s; };
const SUITE_RULES: readonly (readonly [RegExp, SuiteId])[] = [
  [/boss.*(1|corpse)|ge_?xuan/, 'boss1'], [/boss.*(2|nine|infant|gu)|mother/, 'boss2'], [/boss.*(3|wuxiang|emperor)|wuxiang/, 'boss3'],
  [/act2_field|bamboo/, 'bamboo'], [/act2_nest/, 'nest'], [/act3_snow/, 'snow'], [/act3_sky/, 'sky'], [/act3_hall|siming/, 'act3'],
  [/title|menu/, 'title'], [/town|qixia|hub/, 'town'], [/trib|trial|realm/, 'tribulation'], [/rift|secret|abyss/, 'rift'],
  [/dungeon|tomb|crypt|cave|nest|hall|undercity|act\d_d/, 'dungeon'], [/act1|qing|ruin|village/, 'act1'], [/act2|blood|water|sunken/, 'act2'], [/act3|snow|heaven|palace|sky/, 'act3'], [/boss/, 'boss1'],
];
export function suiteOf(track: string, mode: EventMap['music:state']['mode'] = 'explore'): SuiteId {
  if (mode === 'title') return 'title';
  if (mode === 'trial') return 'tribulation';
  if (track in SUITES) return track as SuiteId;
  return SUITE_RULES.find(([re]) => re.test(track))?.[1] ?? 'act1';
}
export const AMBIENCES = ['rain', 'wind', 'bamboo', 'water', 'snow', 'dungeon', 'town', 'void', 'morning', 'dusk'] as const;
export type AmbienceId = (typeof AMBIENCES)[number];
const AMB_RULES: readonly (readonly [RegExp, AmbienceId | null])[] = [
  [/none|silence/, null], [/morning|dawn/, 'morning'], [/dusk|ember|sunset/, 'dusk'], [/rain|storm/, 'rain'], [/bamboo/, 'bamboo'], [/snow|blizzard|ice/, 'snow'], [/town|hub|village_day/, 'town'], [/tomb|dungeon|crypt|cave|nest|hall/, 'dungeon'], [/water|sunken|drown|swamp|river/, 'water'], [/void|rift|heaven|sky|palace|abyss/, 'void'], [/./, 'wind'],
];
export const ambienceOf = (id: string): AmbienceId | null => (id ? AMB_RULES.find(([re]) => re.test(id))![1] : null);
/** 每种环境的混响(秒, 湿量)。 */
export const SPACE: Record<AmbienceId, [number, number]> = { rain: [1.4, 0.5], wind: [1.6, 0.5], bamboo: [0.9, 0.45], water: [2.6, 0.9], snow: [1.2, 0.35], dungeon: [2.8, 1], town: [0.8, 0.4], void: [3.2, 0.9], morning: [1.2, 0.4], dusk: [1.2, 0.4] };
/** 预载：怪物/职业 → 音效包。 */
export const CLASS_PACK: Record<string, string> = { sword: 'sword', talisman: 'talisman', monk: 'monk' };
