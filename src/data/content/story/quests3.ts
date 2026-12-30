import { defineContent } from '../../types';
import { pay, once, scene } from '../../storykit';
/** 幕三主线、支线、终局抉择与完结后的烬渊。 */
export default defineContent({
  quests: [
    { id: 'm3_1', name: '口令', kind: 'main', act: 3, requires: ['m2_3'], auto: true, next: 'm3_2', desc: '天宫的北门塌在断天岭上。门还有人守。', rewards: { ...pay(41, 0.5, 40), item: 'rare' }, steps: [
      { kind: 'talk', target: 'wumu', area: 'qixia_town', dialogue: 'q31_wumu', text: '在栖霞镇找无目问上天的路' },
      { kind: 'reach', target: 'duantian_ridge', text: '从栖霞镇北去断天雪岭' },
      { kind: 'choice', target: 'last_guard', area: 'duantian_ridge', at: 'landmark', hint: 'dt_1', dialogue: 'q31_guard', text: '和守门的末班天兵对口令' },
      { kind: 'interact', target: 'beacon', area: 'duantian_ridge', count: 4, at: 'path', label: '烽灯', prop: 'lantern', text: '沿雪岭点亮四座烽灯', onDone: { dialogue: 'q31_beacon' } },
      { kind: 'chase', target: 'crane_swordsman', area: 'duantian_ridge', time: 55, at: 'end', name: '衔钥的白鹤', text: '追上白鹤，夺回门钥', onStart: { dialogue: 'q31_crane' }, fail: { text: '白鹤落回原处，理了理羽毛，等你再来。' } },
      { kind: 'kill', target: 'heaven_colossus', area: 'duantian_ridge', count: 1, tier: 'miniboss', name: '北门巨灵', voice: 'mb_colossus', at: 'end', text: '去北门前，击败北门巨灵' },
    ] },
    { id: 'm3_2', name: '交班', kind: 'main', act: 3, requires: ['m3_1'], auto: true, next: 'm3_3', desc: '天宫碎了，班还在值。', rewards: { ...pay(46, 0.5, 45), item: 'rare' }, steps: [
      { kind: 'interact', target: 'palace_lamp', area: 'tiangong_ruin', count: 3, at: 'path', label: '宫灯', prop: 'lantern', text: '沿天宫廊道点亮三盏宫灯', onStart: { dialogue: 'q32_lamp' } },
      { kind: 'survive', target: 'falling_terrace', area: 'tiangong_ruin', time: 70, text: '守在石台上，撑到下一块飘近', waves: { spawn: 'heaven_remnant:4,crane_swordsman:1', every: 10 } },
      { kind: 'escort', target: 'last_guard', area: 'tiangong_ruin', at: 'branch', text: '陪末班天兵走到南廊', waves: { spawn: 'heaven_remnant:3,fallen_immortal:1', every: 16 }, onStart: { dialogue: 'q32_guard' }, onDone: { dialogue: 'q32_relief' }, fail: { text: '末班拄着枪站起来：「不碍事。再来。」' } },
      { kind: 'kill', target: 'fallen_immortal', area: 'tiangong_ruin', count: 1, tier: 'miniboss', name: '司礼仙官', voice: 'mb_usher', at: 'end', text: '去正殿门口，击败司礼仙官' },
    ] },
    { id: 'm3_3', name: '还亮着么', kind: 'main', act: 3, requires: ['m3_2'], auto: true, next: 'm3_4', desc: '司命殿记着世上每一个人的名字。', rewards: { ...pay(51, 0.8, 80), item: 'legendary' }, steps: [
      { kind: 'collect', target: 'life_page', area: 'siming_hall', count: 6, label: '司命簿散页', drop: { from: 'mirror_spirit', chance: 0.5 }, text: '击败铜镜妖，夺回六张簿页' },
      { kind: 'interact', target: 'life_book', area: 'siming_hall', count: 1, at: 'landmark', label: '司命簿', text: '去大殿中央翻看司命簿', onDone: { dialogue: 'q33_book' } },
      { kind: 'kill', target: 'mirror_spirit', area: 'siming_hall', count: 1, tier: 'miniboss', name: '你', voice: 'mb_double', at: 'branch', text: '找到冒充你的镜影，击败它' },
      { kind: 'choice', target: 'wumu', area: 'siming_hall', at: 'end', dialogue: 'q33_wumu1', text: '去御座前和无目说话' },
      { kind: 'boss', target: 'boss_wuxiang', area: 'siming_hall', text: '登上御座，击败无相' },
    ] },
    { id: 'm3_4', name: '没烧净的', kind: 'main', act: 3, requires: ['m3_3'], auto: true, desc: '烬渊里还有些旧东西。去走一走，看自己还剩几分力气。', rewards: { ...pay(52, 0.3, 50), gems: 2 }, steps: [
      { kind: 'talk', target: 'wumu', area: 'qixia_town', dialogue: 'q34_wumu', text: '回栖霞镇，找无目听书' },
      { kind: 'event', target: 'rift', count: 1, text: '从栖霞镇祭坛进烬渊，通关' },
    ] },
    // ── 支线 ──
    { id: 's_sixteen', name: '出差', kind: 'side', act: 3, requires: ['m2_3'], desc: '陆十六往北追一个人，没有回来。韩十七想把账销了。', rewards: { ...pay(42, 0.25, 20), item: 'rare' }, steps: [
      { kind: 'track', target: 'ice_footprint', area: 'duantian_ridge', count: 6, at: 'branch', label: '冻住的脚印', prop: 'boot_prints', text: '在雪岭跟着脚印往前找', onDone: { dialogue: 'ss_found' } },
      { kind: 'kill', target: 'heaven_remnant', area: 'duantian_ridge', count: 1, tier: 'miniboss', name: '捕头·陆十六', voice: 'mb_lu', at: 'branch', text: '击败陆十六，收回腰牌' },
      { kind: 'talk', target: 'hanshiqi', area: 'qixia_town', dialogue: 'ss_end', text: '回栖霞镇，把腰牌给韩十七' },
    ] },
    { id: 's_extra', name: '四十四口', kind: 'side', act: 3, requires: ['m3_1'], desc: '在籍四十三口，点出四十四。挨个问问，冬至那天在哪儿。', rewards: { ...pay(44, 0.3, 25), item: 'rare' }, steps: [
      { kind: 'talk', target: 'ouyecan', area: 'qixia_town', dialogue: 'sx_ouye', text: '在栖霞镇问欧冶残' },
      { kind: 'talk', target: 'qianbanxian', area: 'qixia_town', dialogue: 'sx_qian', text: '在栖霞镇问钱半仙' },
      { kind: 'talk', target: 'xiaoman', area: 'qixia_town', dialogue: 'sx_man', text: '在栖霞镇问小满' },
      { kind: 'choice', target: 'hanshiqi', area: 'qixia_town', dialogue: 'sx_han', text: '告诉韩十七，多出来的是谁' },
      { kind: 'kill', target: 'mirror_spirit', area: 'qingming_road', count: 1, tier: 'miniboss', name: '第四十四口', voice: 'mb_extra', at: 'start', text: '回青冥山道口，击败它' },
    ] },
  ],
  dialogues: [
    scene('q31_wumu', 'wumu', ['往北，断天岭。天宫的北门塌在那儿，台阶还剩一半。', '>你跟我去？', '我腿脚慢，你先走。等我讲完这回书。', '>还剩几回？', '……就这一回了。']),
    scene('q31_guard', 'last_guard', ['#甲里没有人，只有一团霜。枪端得很正。', '站住。口令。'], { choices: [
      { text: '「天佑。」', goto: 'q31_wrong', action: 'spawn:heaven_remnant:5' }, { text: '「灯在。」', goto: 'q31_right', action: 'flag:guard_password' }, { text: '「我是来换防的。」', goto: 'q31_joke' }] }),
    scene('q31_wrong', 'last_guard', ['不对。来人！', '#来的还真不少。', '……再问一遍。口令。'], { choices: [{ text: '「灯在。」', goto: 'q31_right', action: 'flag:guard_password' }, { text: '「不记得了。」', goto: 'q31_forgot' }] }),
    scene('q31_joke', 'last_guard', ['……当真？', '#枪尖垂下去一寸，又抬起来。', '不成。换防的也得报口令。'], { choices: [{ text: '「灯在。」', goto: 'q31_right', action: 'flag:guard_password' }, { text: '「不记得了。」', goto: 'q31_forgot' }] }),
    scene('q31_forgot', 'last_guard', ['……其实我也快不记得了。', '来，你跟我念一遍：灯在。', '#你念了。他长出一口气，白的。']),
    scene('q31_right', 'last_guard', ['对。……对！三百年了，你是头一个答上来的。', '前头四座烽灯灭了。换防的看不见灯，就不来。劳驾你。', '我不能离岗。']),
    scene('q31_beacon', 'last_guard', ['#四盏灯，从岭上一直亮到天边。', '看见了，看见了。这回他们该来了。']),
    scene('q31_crane', 'narrator', ['#白鹤衔走了北门的钥匙。看门的是它的旧主人，它不肯给生人。']),
    scene('q32_lamp', 'narrator', ['#东廊、西廊、御座，三处宫灯都灭着。', '#值灯簿的末页写着：今夜，从外头往里点。']),
    scene('q32_guard', 'last_guard', ['灯亮了，换防的还没来。我自己过去交班吧，南廊，不远。', '>你不守了？', '规矩是守到灯亮。', '管灯的那位大人可好？他夜夜打我跟前过，都说一句「风不大」。']),
    scene('q32_relief', 'last_guard', ['#南廊没有人。廊柱上靠着一副空甲。', '老张，我来交班。', '#他等了一会儿，在空甲旁边坐下，把枪靠好。', '……不急。你歇你的。']),
    scene('q33_book', 'narrator', ['#你找到自己那一行。空的。纸边焦了，还温着。', '#往前翻三页，有个姓钱的，寿数写着冬至前一天。', '#勾魂的笔搁在旁边，墨干了三百年。']),
    scene('q33_wumu1', 'wumu', ['来了。', '>你怎么上来的？', '走惯了。东边九百级，第三级缺个角。', '#他面前有一盏没有点的灯。', '值灯簿你看见了。那是我的字。'], { choices: [{ text: '「三千六百零一盏。」', goto: 'q33_wumu2' }] }),
    scene('q33_wumu2', 'wumu', ['仙人飞升，要斩去旧名、旧脸、旧日亏欠。斩下来的，都扔进一口井。', '没人问过，井满了怎么办。', '它爬上来，穿着百官的脸上朝。奏对还比从前清楚些。', '那位察觉了。他叫我点灯，从外头往里点，末一盏是他自己。', '我答应过他不闭眼。'], { choices: [{ text: '「我胸口这块呢？」', goto: 'q33_wumu3' }] }),
    scene('q33_wumu3', 'wumu', ['是他的心火。它一凉，底下那个就醒。我得找个暖和地方搁着。', '那年冬天，山门外有只篮子，里头的孩子哭得很响。', '葛玄同是闻着火去的。你满门的命，算在我这儿。', '#他把火折子放在你手里。', '座上那个快醒了。你说怎么办，我照办。'], { choices: [
      { text: '「再点一次。这回烧我。」', goto: 'q33_fire', action: 'flag:ending_fire' }, { text: '「把名字还给他们。」', goto: 'q33_names', action: 'flag:ending_names' }, { text: '「它没有脸。用我的。」', goto: 'q33_crown', action: 'flag:ending_crown' }] }),
    scene('q33_fire', 'wumu', ['……行。', '我三百年没点过灯了。你坐稳，别动。', '>我先把上一位请下来。']),
    scene('q33_names', 'wumu', ['簿子不全，缺了许多页。', '缺的那些，我背得出来。这三百年，我夜里就干这个。', '>它不会站着听我们念。', '那就劳你按住它。']),
    scene('q33_crown', 'wumu', ['当年坐上去的那位，也是这么说的。', '头几年，他还记得自己爱喝什么茶。', '#他没有再劝。他把那盏灯挪开了些，给你让路。']),
    scene('q34_wumu', 'wumu', ['回来了。坐。', '底下那个散了，散下来的碎片还没有。都落在烬渊里，一层压着一层。', '>多深？', '没人到过底。到过底的，没人上来说。']),
    once('ss_start', 'hanshiqi', { questDone: 'm2_3', act: 3 }, ['陆十六出差，三个月了。差旅的账对不上，我得销。', '他往断天岭去的。靴子左跟钉过掌，脚印认得出来。'], { priority: 9, onEnd: { startQuest: 's_sixteen' } }),
    scene('ss_found', 'narrator', ['#脚印绕了一个大圈，踩回头一个脚印里。他一直在追自己。', '#半路上少了一副天兵的空甲。大约是冷，捡来穿了。']),
    scene('ss_end', 'hanshiqi', ['#你把腰牌放在桌上。十六号。', '他追的那个，追到没有？', '>追到了。', '……好。出差改殉职，补发抚恤。', '#她把十六号的抽屉合上，又拉开，看了一眼。']),
    once('sx_start', 'hanshiqi', { questDone: 'm3_1', act: 3 }, ['四十四口，多一口。脸都对，名字都对，不能一个个切开看。', '你替我去问，冬至那天在哪儿。真的人，总有句废话可说。'], { priority: 9, onEnd: { startQuest: 's_extra' } }),
    scene('sx_ouye', 'ouyecan', ['冬至？打铁！', '小满送来一碗饺子，没有馅。她说馅是心意。', '我吃了两碗。']),
    scene('sx_qian', 'qianbanxian', ['冬至我刚死里逃生，在白芷那儿躺着。', '她给我把过脉，说我虚。你说她是不是看出来了？']),
    scene('sx_man', 'xiaoman', ['冬至我看见你了呀。', '你站在雨里，没打伞。身上是干的。']),
    scene('sx_han', 'hanshiqi', ['>多出来的那个，长着我的脸。', '我猜到了。所以我现在问你：你是哪一个？'], { choices: [
      { text: '伸出手，按手印', goto: 'sx_a' }, { text: '「你说呢。」', goto: 'sx_b' }, { text: '「我也想知道。」', goto: 'sx_c' }] }),
    scene('sx_a', 'hanshiqi', ['#她拿旧印比了两遍。', '热的。行，是你。去把另一个销了。']),
    scene('sx_b', 'hanshiqi', ['……敢这么答的，多半是真的。手印还是要按。', '热的。去把另一个销了。']),
    scene('sx_c', 'hanshiqi', ['它不会这么答。', '山道上有人看见它。早去早回，我给你留着名字。']),
  ],
});
