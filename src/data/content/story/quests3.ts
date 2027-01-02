import { defineContent } from '../../types';
import { air, key, pay, scene } from '../../storykit';
/**
 * 幕三主线、支线、终局抉择与完结后的烬渊。
 * 一段一问：无目到底是谁 → 管灯的人怎么让灯全灭了 → 他为什么烧 → 剩下那张脸是谁的。
 */
/** 那盏灯归谁：两条路换的是首领战的打法，数值见 behaviors/act3.ts 的 wx_fate。没打死他之前、通关以后，都能改选。 */
const fate = (share: string, keep: string) => [
  { text: '分一半给灯', goto: share, action: 'swap:lamp_shared:lamp_kept', note: ['你会更经不起打。殿里多一盏灯，踩上去能续命。', '气血上限少一成；多一盏灯，踩上回两成气血。重打可改选'] },
  { text: '全留在胸口', goto: keep, action: 'swap:lamp_kept:lamp_shared', note: ['你出手更重。它的火海会少一盏灯，还手也多一招。', '伤害加一成；头一波火海少一盏灯，「照你」多一招。重打可改选'] },
];
export default defineContent({
  quests: [
    { id: 'm3_1', name: '口令', kind: 'main', act: 3, ask: '无目到底是谁？', requires: ['m2_3'], auto: true, next: 'm3_2', desc: '无目连夜往北走了。', found: '无目从前在天宫管灯，夜夜打北门跟前过。', rewards: { ...pay(41, 0.5, 40), item: 'scroll' }, steps: [
      { kind: 'talk', target: 'xiaoman', area: 'qixia_town', dialogue: 'q31_gone', text: '在栖霞镇问小满，无目去哪了', why: '茶还热着，他走不远' },
      { kind: 'reach', target: 'duantian_ridge', text: '从栖霞镇北去断天雪岭', why: '小满说，他抱着篮子往北走了' },
      { kind: 'choice', target: 'last_guard', area: 'duantian_ridge', at: 'landmark', hint: 'dt_1', dialogue: 'q31_guard', text: '和守门的末班天兵对口令', why: '雪里立着一副甲，拦着上山的路' },
      { kind: 'interact', target: 'beacon', area: 'duantian_ridge', count: 4, at: 'path', label: '烽灯', prop: 'lantern', text: '沿雪岭点亮四座烽灯', why: '看不见灯，换防的就不来', onDone: { dialogue: 'q31_beacon' } },
      { kind: 'chase', target: 'crane_swordsman', area: 'duantian_ridge', time: 55, at: 'end', name: '衔钥的白鹤', text: '在雪岭追上白鹤，夺回门钥', ask: '管灯的人，怎么让灯全灭了？', why: '没有钥匙，开不了北门', onStart: { dialogue: 'q31_crane' }, fail: { text: '白鹤落回原处，理了理羽毛，等你再来。' } },
      { kind: 'kill', target: 'heaven_colossus', area: 'duantian_ridge', count: 1, tier: 'miniboss', name: '北门巨灵', voice: 'mb_colossus', at: 'end', text: '去北门前，击败北门巨灵', ask: '管灯的人，怎么让灯全灭了？', why: '过了北门，就是他管灯的地方' },
    ] },
    { id: 'm3_2', name: '交班', kind: 'main', act: 3, ask: '管灯的人，怎么让灯全灭了？', requires: ['m3_1'], auto: true, next: 'm3_3', desc: '天宫碎了，班还在值。', found: '天庭是无目烧的。满朝只剩空甲。', rewards: { ...pay(46, 0.5, 45), item: 'scroll' }, steps: [
      { kind: 'interact', target: 'palace_lamp', area: 'tiangong_ruin', count: 3, at: 'path', label: '宫灯', prop: 'lantern', text: '沿天宫廊道点亮三盏宫灯', why: '点亮他管过的灯，看他留下什么', onDone: { dialogue: 'q32_lamp' } },
      { kind: 'survive', target: 'falling_terrace', area: 'tiangong_ruin', time: 44, crumble: 3.2, text: '守在石台上，撑到下一块飘近', why: '廊道断了，前头是空的', waves: { spawn: 'heaven_remnant:4,crane_swordsman:1', every: 10 }, onDone: { dialogue: 'q32_mask' } },
      { kind: 'escort', target: 'last_guard', area: 'tiangong_ruin', at: 'branch', text: '陪末班天兵走到南廊', ask: '他为什么烧？', why: '灯亮了，换防的还是没来', waves: { spawn: 'heaven_remnant:7,fallen_immortal:1', every: 0 }, onStart: { dialogue: 'q32_guard' }, onDone: { dialogue: 'q32_relief' }, fail: { text: '末班拄着枪站起来：「不碍事。再来。」' } },
      { kind: 'kill', target: 'fallen_immortal', area: 'tiangong_ruin', count: 1, tier: 'miniboss', name: '司礼仙官', voice: 'mb_usher', at: 'end', text: '去正殿门口，击败司礼仙官', ask: '他为什么烧？', why: '满朝都是空甲，只有他还在迎客' },
    ] },
    { id: 'm3_3', name: '还亮着么', kind: 'main', act: 3, ask: '他为什么烧？', requires: ['m3_2'], auto: true, next: 'm3_home', desc: '司命殿记着世上每一个人的名字。', found: '天帝求他烧的。末一点火给了你，引来了葛玄同。', rewards: { ...pay(51, 0.8, 80), item: 'charm' }, steps: [
      { kind: 'collect', target: 'life_page', area: 'siming_hall', count: 6, label: '司命簿散页', drop: { from: 'mirror_spirit', chance: 0.5 }, text: '在司命殿击败铜镜妖，夺簿页', why: '簿上记着每个人的名字，也该有他' },
      { kind: 'interact', target: 'life_book', area: 'siming_hall', count: 1, at: 'landmark', label: '司命簿', text: '去大殿中央翻看司命簿', why: '散页齐了，翻翻自己那一行', onDone: { dialogue: 'q33_book' } },
      { kind: 'kill', target: 'mirror_spirit', area: 'siming_hall', count: 1, tier: 'miniboss', name: '你', voice: 'mb_double', at: 'branch', text: '在司命殿找到冒牌的你，击败它', ask: '簿上为什么没有你？', why: '有人顶着你的脸，先进了殿' },
      { kind: 'choice', target: 'wumu', area: 'siming_hall', at: 'end', dialogue: 'k9', text: '去御座前和无目说话', why: '御座底下站着个人，抱着篮子' },
      { kind: 'boss', target: 'boss_wuxiang', area: 'siming_hall', text: '登上御座，击败无相', ask: '灯烧完了，它为什么还在？', why: '心火凉了一截，它要醒了', onDone: { dialogue: 'k_end' } },
    ] },
    { id: 'm3_home', name: '剩一张脸', kind: 'main', act: 3, ask: '剩下那张脸，是谁的？', requires: ['m3_3'], auto: true, next: 'm3_4', desc: '夜里回到栖霞镇，自己走一段。', found: '剩下那张脸有了名字，坐在无目的凳子上。', rewards: { ...pay(51, 0.1, 10) }, steps: [
      { kind: 'track', target: 'seat', area: 'qixia_town', count: 4, at: 'seat', label: '河灯', prop: 'river_lamp', text: '跟着河灯，走到无目的凳子', why: '夜里了，镇上还亮着灯', onDone: { scroll: 'ending_home' } },
    ] },
    { id: 'm3_4', name: '没烧净的', kind: 'main', act: 3, ask: '烬渊底下，还有谁没领名字？', requires: ['m3_home'], auto: true, next: 'm3_5', desc: '烬渊里还有些旧东西。', rewards: { ...pay(52, 0.3, 50) }, steps: [
      { kind: 'event', target: 'rift', count: 1, text: '打开人物页点「入秘境」，闯下一层', why: '碎片都落在那儿，一层压着一层' },
    ] },
    { id: 'm3_5', name: '没人到过底', kind: 'main', act: 3, ask: '烬渊有没有底？', requires: ['m3_4'], auto: true, desc: '没人说得清它有多深。', rewards: {}, steps: [
      { kind: 'event', target: 'rift', count: 1, endless: true, text: '打开人物页点「入秘境」，接着闯下一层', why: '每过一道守关，必得一件好东西' },
    ] },
    // ── 支线：谜案「陆十六追的是谁」的那一战 ──
    { id: 's_sixteen', name: '出差', kind: 'side', act: 3, ask: '陆十六追的是谁？', requires: ['m2_3'], auto: true, desc: '陆十六往北追一个人，三个月没有回来。', found: '陆十六倒在雪岭上。追捕簿到了你手里。', rewards: { ...pay(42, 0.25, 20), item: 'scroll' }, steps: [
      { kind: 'kill', target: 'heaven_remnant', area: 'duantian_ridge', count: 1, tier: 'miniboss', name: '捕头·陆十六', voice: 'mb_lu', at: 'branch', text: '去断天雪岭的岔路，击败陆十六', why: '他追人追了三个月，见谁都抓', onStart: { dialogue: 'ss_open' } },
    ] },
  ],
  dialogues: [
    air('q31_gone', 'xiaoman', ['说书爷爷抱着篮子，往北走了。', '@hanshiqi|镇上四十三口，昨夜点出四十四。']),
    key('q31_guard', 'last_guard', ['#甲里没有人，只有一团霜。', '站住。口令。'], [
      { text: '「灯在。」', goto: 'q31_right', action: 'flag:guard_password' }, { text: '「天佑。」', goto: 'q31_wrong', action: 'spawn:heaven_remnant:5' }]),
    air('q31_wrong', 'last_guard', ['不对。来人！', '……身手倒像自己人。算你答对。', '劳驾，把四座烽灯点上。']),
    air('q31_right', 'last_guard', ['对！三百年，头一个答上来的。', '四座烽灯灭了。劳驾你点上。']),
    air('q31_beacon', 'last_guard', ['管灯的大人，夜夜打我跟前过。', '总说一句：风不大。', '>……无目。']),
    air('q31_crane', 'narrator', ['#白鹤衔走了北门的钥匙。', '#它的旧主人，就是守门的。']),
    air('q32_lamp', 'narrator', ['#值灯簿的末页，叫人撕走了。']),
    air('q32_guard', 'last_guard', ['灯亮了，换防的没来。', '我自己去交班。南廊，不远。']),
    air('q33_book', 'narrator', ['#你翻到自己那一行。空的。', '#纸边焦了，还是热的。']),
    // ── 停下来说的两处：天庭是谁烧的；末班交班 ──
    key('q32_mask', 'narrator', ['#掀开面甲，没有人。只塞着值灯簿的末页。', '#「今夜，从外头往里点。」落款：无目。', '#天庭是他烧的。'], [{ text: '收起这一页' }]),
    key('q32_relief', 'last_guard', ['#南廊没有人，靠着一副空甲。', '老张，我来交班。'], [{ text: '替他把灯拨亮', goto: 'q32_sit' }]),
    // 画面黑一下，再亮时他已经坐下，见 world.ts 的 sitDown
    air('q32_sit', 'narrator', ['#他挨着空甲坐下，枪横在膝上。']),
    // ── K9、K10 ──
    key('k9', 'wumu', ['>灯是你烧的。三百年前那一夜。', '座上的天帝求我的。满朝都忘了自己是谁，他也快了。', '他怕忘干净，趁还记得，叫我连他一起烧。', '剩这点心火，得挨着活人。那年山门外，你哭得最响。'], [{ text: '按住胸口', goto: 'k9_debt' }]),
    // 全剧第一问的答案，落在按住胸口之后。那一夜在做什么，三派各认各的；段名加 _<职业> 的由 finishDialogue 挑
    ...[['', '>葛玄同上山那夜，我听见了。没回去。'], ['_talisman', '>葛玄同上山那天，我在集上多逛了一个时辰。'], ['_monk', '>葛玄同点名那夜，我躲在灶膛里，没应。']].map(([c, own]) => scene('k9_debt' + c, 'wumu', [own!], { next: 'k9_sum' })),
    scene('k9_sum', 'wumu', ['他是闻着火去的。这笔账，算我的。'], { next: 'k10' }),
    key('k10', 'wumu', ['#他从篮子里捧出一盏灯，没有点。', '最后一盏。我捧了三百年。', '>点了会怎样？', '你分它一半，你就冷一半。座上那个，快醒了。'], fate('k10_share', 'k10_keep')),
    air('k10_share', 'wumu', ['#灯亮了。他看不见，却把脸转了过去。', '风不大。']),
    air('k10_keep', 'wumu', ['#火顺着胳膊，爬到你手上。', '也好。烧旺些，他认得路。']),
    key('k10_again', 'wumu', ['灯还在我这儿。换个主意？'], fate('k10_lit', 'k10_out')),
    key('k10_lamp', 'narrator', ['#末一盏灯，还搁在御座底下。'], fate('k10_lit', 'k10_out')),
    air('k10_lit', 'narrator', ['#灯又亮了。']),
    air('k10_out', 'narrator', ['#火又爬回你手上。']),
    key('k_end', 'boss_wuxiang', ['灯……还亮着么？'], [{ text: '「亮着。」' }], { onEnd: { scroll: 'ending_names' } }),
    air('ss_open', 'narrator', ['#雪地里两行脚印，一前一后。', '#韩十七说过，陆十六往北追人去了。']),
  ],
});
