import { defineContent } from '../../types';
import { pay, once, scene } from '../../storykit';
/** 幕二主线与支线。 */
export default defineContent({
  quests: [
    { id: 'm2_1', name: '红线', kind: 'main', act: 2, requires: ['m1_3'], auto: true, next: 'm2_2', desc: '古墓底下有水声。水从竹海来，竹子一半是绿的。', rewards: { ...pay(23, 0.5, 30), item: 'rare' }, steps: [
      { kind: 'talk', target: 'weidu', area: 'qixia_town', dialogue: 'q21_wei', text: '在栖霞镇找魏渡问河的事' },
      { kind: 'track', target: 'red_thread', area: 'xuezhu_sea', count: 5, at: 'path', label: '系在竹上的红线', prop: 'red_thread', text: '沿竹林路拾起系在竹上的红线', onDone: { dialogue: 'q21_thread' } },
      { kind: 'choice', target: 'asheng', area: 'xuezhu_sea', at: 'landmark', dialogue: 'q21_sheng', text: '和红线尽头的阿生说话' },
      { kind: 'survive', target: 'bamboo_bloom', area: 'xuezhu_sea', time: 60, prop: 'bam_cut', text: '朝妖怪砍倒竹子砸它们，撑到竹花落尽', waves: { spawn: 'bamboo_fiend:4,moth_spirit:6', every: 10 }, onStart: { dialogue: 'q21_bloom' } },
      { kind: 'kill', target: 'bamboo_fiend', area: 'xuezhu_sea', count: 1, tier: 'miniboss', name: '竹王·千节', voice: 'mb_bamboo', at: 'end', text: '去竹海尽头，砍倒竹王' },
      { kind: 'interact', target: 'drain_mouth', area: 'xuezhu_sea', count: 1, at: 'end', label: '干涸的河口', text: '从竹海尽头的河口下去' },
    ] },
    { id: 'm2_2', name: '四十一号', kind: 'main', act: 2, requires: ['m2_1'], auto: true, next: 'm2_3', desc: '沉水城泡了三十年，城里还有灯。莲花开得很好。', rewards: { ...pay(29, 0.5, 35), item: 'rare' }, steps: [
      { kind: 'interact', target: 'water_bell', area: 'chenshui_city', count: 3, at: 'path', label: '镇水钟', prop: 'sunk_bell', text: '沿路敲响三口镇水钟' },
      { kind: 'collect', target: 'boat_tag', area: 'chenshui_city', count: 8, label: '船牌', drop: { from: 'koi_spirit', chance: 0.4 }, text: '在沉水城击败锦鲤精，取船牌', onDone: { dialogue: 'q22_tag' } },
      { kind: 'escort', target: 'river_lamp', area: 'chenshui_city', at: 'end', label: '河灯', text: '跟着河灯，护它漂到城心', waves: { spawn: 'moth_spirit:7,crab_general:1', every: 16 }, onStart: { dialogue: 'q22_lamp' }, onDone: { dialogue: 'q22_lamp_end' }, fail: { text: '灯灭了。上游又漂下来一盏，是同一只手点的。' } },
      { kind: 'kill', target: 'snake_archer', area: 'chenshui_city', count: 1, tier: 'miniboss', name: '城守夫人·柳氏', voice: 'mb_liu', at: 'end', text: '去城守府，击败柳氏' },
    ] },
    { id: 'm2_3', name: '九只摇篮', kind: 'main', act: 2, requires: ['m2_2'], auto: true, next: 'm3_1', desc: '往下走，有人在唱摇篮曲。', rewards: { ...pay(35, 0.6, 50), item: 'legendary' }, steps: [
      { kind: 'interact', target: 'cradle', area: 'gumu_nest', count: 3, at: 'path', label: '摇篮', text: '沿路查看三只摇篮', onDone: { dialogue: 'q23_cradle' } },
      { kind: 'defend', target: 'censer', area: 'gumu_nest', time: 60, at: 'landmark', label: '驱蛊香炉', text: '到巢中点燃香炉，守到烧完', waves: { spawn: 'moth_spirit:8,gold_toad:1', every: 11 }, onStart: { dialogue: 'q23_censer' }, fail: { text: '香断了。炉底还压着半截，重新点上。' } },
      { kind: 'chase', target: 'snake_archer', area: 'gumu_nest', time: 50, at: 'branch', name: '抱襁褓的青蛇女', text: '在巢里追上抱襁褓的蛇女', onStart: { dialogue: 'q23_chase' }, onDone: { dialogue: 'q23_baby' }, fail: { text: '哭声绕了一圈，又近了。她也找不到出路。' } },
      { kind: 'boss', target: 'boss_nine_infant', area: 'gumu_nest', text: '去巢底，击败九婴' },
      { kind: 'talk', target: 'wumu', area: 'qixia_town', dialogue: 'q23_wumu', text: '回栖霞镇，把九块烬给无目' },
    ] },
    // ── 支线 ──
    { id: 's_wei', name: '数过两遍', kind: 'side', act: 2, requires: ['m2_2'], desc: '魏渡的船只载四十人。你捞到一块四十一号的船牌。', rewards: { ...pay(30, 0.25, 15), gems: 1 }, steps: [
      { kind: 'interact', target: 'pier_post', area: 'chenshui_city', count: 1, at: 'branch', label: '码头木桩', text: '去沉水城的岔路挂回船牌' },
      { kind: 'talk', target: 'weidu', area: 'qixia_town', dialogue: 'sw_end', text: '回栖霞镇，告诉魏渡' },
    ] },
    { id: 's_toad', name: '六只蟾蜍', kind: 'side', act: 2, requires: ['m2_1'], desc: '白芷要六份金蟾的蟾酥，给阿生那样的人驱蛊。', rewards: { ...pay(27, 0.25, 20) }, steps: [
      { kind: 'collect', target: 'toad_gland', area: 'chenshui_city', count: 6, label: '蟾酥', drop: { from: 'gold_toad', chance: 1 }, text: '在沉水城击败金蟾，取蟾酥' },
      { kind: 'talk', target: 'baizhi', area: 'qixia_town', dialogue: 'st_end', text: '回栖霞镇，把蟾酥给白芷' },
    ] },
    { id: 's_coat', name: '油纸衣', kind: 'side', act: 2, requires: ['m1_3'], desc: '小满想淋一回雨。她需要一件不透水的衣裳。', rewards: { ...pay(24, 0.25, 10), item: 'rare' }, steps: [
      { kind: 'collect', target: 'oil_paper', area: 'xuezhu_sea', count: 5, label: '桐油竹纸', drop: { from: 'bamboo_fiend', chance: 0.4 }, text: '在竹海击败竹妖，取五张竹纸' },
      { kind: 'talk', target: 'xiaoman', area: 'qixia_town', dialogue: 'sc_end', text: '回栖霞镇，把竹纸给小满' },
    ] },
    { id: 's_coffin', name: '半仙之死', kind: 'side', act: 2, requires: ['m2_1'], desc: '钱半仙算准自己今夜死。他想请个见证。', rewards: { ...pay(26, 0.25, 60), item: 'rare' }, steps: [
      { kind: 'defend', target: 'qian_coffin', area: 'huangci_village', time: 80, at: 'landmark', label: '棺材', text: '去荒祠村守棺材，守到天亮', waves: { spawn: 'paper_doll:6,weasel_spirit:2,lantern_spirit:2', every: 13 }, onStart: { dialogue: 'sq_guard' }, onDone: { dialogue: 'sq_dawn' }, fail: { text: '棺材板掀了。钱半仙自己又盖上了：「没到时辰！」' } },
      { kind: 'talk', target: 'qianbanxian', area: 'qixia_town', dialogue: 'sq_end', text: '回栖霞镇，找钱半仙结账' },
    ] },
  ],
  dialogues: [
    scene('q21_wei', 'weidu', ['古墓底下那水，是我那条河。', '三十年前它半夜改道，往地底去了。沉水城也跟着去了。', '>怎么走？', '竹海里有人系红线。一路系过去的。', '没见谁系回来。']),
    scene('q21_thread', 'narrator', ['#后来几段线，是拆了袖子接上的。', '#最后一根系在一个人的手腕上。他还有气。']),
    scene('q21_sheng', 'asheng', ['别踩那么重！它听得见。……好了，睡着了。', '>谁睡着了？', '我肚子里这个。我捡了块天金，巫师说要买，给了我一碗汤。', '我娘还等着盖瓦房。你要么给我一刀，要么拉我一把。别站着看。'], { choices: [
      { text: '「撑住。镇上有大夫。」', goto: 'q21_save', action: 'flag:asheng_saved' }, { text: '「你要带什么话？」', goto: 'q21_kill', action: 'flag:asheng_dead' }] }),
    scene('q21_save', 'asheng', ['路上它要是醒了，你就走快些。', '……你走得离我远些。']),
    scene('q21_kill', 'asheng', ['跟我娘说，瓦房盖好了。青瓦。', '#很快。他没有出声，它也没有。', '#他怀里有封信，写着荒祠村。你见过那户人家。']),
    scene('q21_bloom', 'narrator', ['#满山的竹子同时开了花，白的，很好看。', '#竹子六十年开一回花，开完就死。看样子它们不想自己死。']),
    scene('q22_tag', 'narrator', ['#鱼肚里八块船牌。七块是磨花的旧号，一块刻着：四十一。', '#老魏的船，只载四十人。']),
    scene('q22_lamp', 'aheng', ['劳驾。这盏灯要送到城心去，我抱着孩子，腾不出手。', '>……你怀里没有孩子。', '是么。', '那你走快些，别叫灯灭了。']),
    scene('q22_lamp_end', 'aheng', ['多谢。往下走的时候，脚步放轻些。', '他们觉浅。']),
    scene('q23_cradle', 'narrator', ['#看了三只，都是空的，里头还温着。', '#再往里数，一共九只。都在晃。']),
    scene('q23_censer', 'narrator', ['#满墙都是合着翅膀的灯蛾，一起一伏，像在喘气。', '#香炉里还有大半炉香。香不断，它们不醒。']),
    scene('q23_chase', 'narrator', ['#一个青蛇女抱着襁褓往深处跑。', '#襁褓在哭。是活的。']),
    scene('q23_baby', 'narrator', ['#她没有还手，把襁褓递过来，像是早就在等人接。', '#孩子抓住你一根指头，力气很大。远处的歌声停了一停，又接着唱。']),
    scene('q23_wumu', 'wumu', ['九块，都在这儿了？', '#他一块一块摸过去，摸得很慢。', '>不烫手？', '凉的。凉的才要命。', '烬热着，里头的东西就睡着。烧了三百年，快凉透了。', '>里头是什么？', '没有脸的东西。天上管它叫无相。那夜的火，烧的就是它。', '>书上说，天庭是叫魔攻破的。', '从来没有人攻过。守得太好，才没人晓得里头出了事。']),
    once('sw_start', 'weidu', { questDone: 'm2_2' }, ['#你把刻着四十一的船牌放在他手边。', '……那夜我数到四十，回头看她。她说，你数你的。', '船是她从岸上推开的。我以为她上来了。', '沉水城码头有根木桩，牌子原是挂在那儿的。劳你挂回去。'], { priority: 13, onEnd: { startQuest: 's_wei' } }),
    scene('sw_end', 'weidu', ['挂上了？', '>桩上刻着四十道杠，旁边还有一道浅的。', '四十道是我刻的。', '#他看了一会儿自己的手。', '……她又替我数了一遍。']),
    once('st_start', 'baizhi', { questDone: 'm2_1', act: 2 }, ['蛊怕蟾酥，人也怕。差别只在用量。', '沉水城里有金蟾，吐出来的钱别捡，烫手。替我取六份蟾酥。'], { priority: 11, onEnd: { startQuest: 's_toad' } }),
    scene('st_end', 'baizhi', ['六份，够了。甲方喂蟾蜍，乙方我自己喝。', '>不能都喂蟾蜍？', '蟾蜍不肯写脉案。']),
    once('sc_start', 'xiaoman', { questDone: 'm1_3', act: 2 }, ['淋雨是什么样子的？我只看过，没淋过。', '钱伯伯说竹妖身上的纸不怕水。他还说，不许告诉你是他说的。'], { priority: 9, onEnd: { startQuest: 's_coat' } }),
    scene('sc_end', 'xiaoman', ['#衣裳大了些，袖子盖住手。她走到檐外，把脸仰起来。', '……原来是凉的，一滴一滴的。', '#她站了很久。那天没有人催她回来。']),
    once('sq_start', 'qianbanxian', { questDone: 'm2_1', act: 2 }, ['就是今夜。荒祠村有口现成的棺材，我先躺进去，省得麻烦别人抬。', '你替我守着。勾魂的来了，就说我搬家了。'], { priority: 11, onEnd: { startQuest: 's_coffin' } }),
    scene('sq_guard', 'qianbanxian', ['来啦？别敲，我正酝酿着呢。', '#棺材盖合上了。片刻，里头响起了鼾声。']),
    scene('sq_dawn', 'qianbanxian', ['#鼾声停了。', '天亮了？……我没死？', '不可能。我这辈子就算准过这一回。']),
    scene('sq_end', 'qianbanxian', ['我想明白了。日子没错，是上头没人记账了。', '贵客，你说这世上现在死的人，都算谁批的？', '#他把给你的谢礼数了两遍，头一回没有少给。']),
  ],
});
