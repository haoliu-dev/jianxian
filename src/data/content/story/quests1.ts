import { defineContent } from '../../types';
import { air, key, pay } from '../../storykit';
/** 幕一主线：谁灭了山门，为什么放过我。分场见 docs/STORY.md §5。 */
const WHY = '为什么只有我活着？';
export default defineContent({
  quests: [
    { id: 'm1_1', name: '下山', kind: 'main', act: 1, auto: true, next: 'm1_2', ask: WHY, desc: '全山死绝，只剩你一个。', found: '灭门的是葛玄同。他碰你胸口的火，手烧成了灰。', rewards: { ...pay(5, 0.5, 20), item: 'rare' }, steps: [
      { kind: 'kill', target: 'any', area: 'qingming_road', count: 25, why: '凶手下山去了，追', text: '沿山道下山，击败25个敌人' },
      { kind: 'track', target: 'lantern_drop', area: 'qingming_road', count: 6, at: 'path', label: '兔子灯', prop: 'rabbit_lantern', why: '有孩子刚从这儿走过，还活着', text: '沿路拾起掉落的兔子灯', onStart: { dialogue: 'q11_track' } },
      { kind: 'talk', target: 'xiaoman', area: 'qingming_road', at: 'eave', dialogue: 'k1', why: '问问她，山下还有没有活人', text: '和亭檐下的小满说话' },
      { kind: 'escort', target: 'xiaoman', area: 'qingming_road', at: 'end', why: '镇上有人，能打听凶手', text: '带小满走到山口', waves: { spawn: 'bandit_blade:5,weasel_spirit:2', every: 18 }, fail: { text: '小满躲水珠，退回檐下等你了。' }, onDone: { dialogue: 'q11_arrive' } },
      { kind: 'kill', target: 'bandit_blade', area: 'qingming_road', count: 1, tier: 'miniboss', name: '大当家·过山响', voice: 'mb_bandit', at: 'end', why: '他带人堵着下山的路', text: '在山口击败过山响', waves: { spawn: 'bandit_blade:6', every: 20 } },
      { kind: 'talk', target: 'wumu', area: 'qixia_town', dialogue: 'k2', why: '小满说，无目什么都知道', text: '去栖霞镇，问无目是谁灭的门' },
    ] },
    { id: 'm1_2', name: '荒祠村', kind: 'main', act: 1, requires: ['m1_1'], auto: true, next: 'm1_3', ask: WHY, desc: '荒祠村三个月没人应门。', found: '全村死于药里的天金粉。方子是白芷开的，她不知情。', rewards: { ...pay(11, 0.5, 25), item: 'rare' }, steps: [
      { kind: 'interact', target: 'village_door', area: 'huangci_village', count: 3, at: 'door', label: '敲门', prop: 'village_door', why: '去古墓要过这村，村里也死绝了', text: '沿村道敲开三户的门', onDone: { dialogue: 'q12_door' }, beats: [
        { text: '桌上四只药碗，都喝干了。' }, { text: '墙上贴着药方，白芷开的，治疫病。' }, { text: '第三户有人应门。一张纸脸。', spawn: 'paper_doll:4' },
      ] },
      { kind: 'collect', target: 'prescription', area: 'huangci_village', count: 5, label: '药方', drop: { from: 'paper_doll', chance: 0.34 }, why: '喝了药的都死了，看方子里有什么', text: '在荒祠村击败纸扎人，收回药方', onDone: { dialogue: 'q12_rx' } },
      { kind: 'defend', target: 'village_bell', area: 'huangci_village', time: 75, at: 'landmark', label: '村钟', prop: 'village_bell', why: '钟声引开纸人，剩下的活人才逃得掉', text: '到村中敲响村钟，守住它', waves: { spawn: 'paper_doll:8,lantern_spirit:2', every: 12 }, onStart: { dialogue: 'q12_bell' }, onDone: { dialogue: 'q12_bell_end' }, fail: { text: '钟哑了。哑婆闩上门，等你再来。' } },
      { kind: 'kill', target: 'paper_doll', area: 'huangci_village', count: 1, tier: 'miniboss', name: '纸扎匠·裘三', voice: 'mb_papermaker', at: 'end', why: '折纸人的住那儿，挡着去古墓的路', text: '去村尾纸坊，击败裘三' },
      { kind: 'choice', target: 'baizhi', area: 'qixia_town', dialogue: 'k3', why: '方子是她开的，天金粉哪儿来的？', text: '拿药方去问白芷' },
    ] },
    { id: 'm1_3', name: '尸解', kind: 'main', act: 1, requires: ['m1_2'], auto: true, next: 'm2_1', ask: WHY, desc: '葛玄同躲回了镇魂古墓。', found: '他屠山，是为找你胸口的火。篮子是沉水城编的。', rewards: { ...pay(17, 0.6, 40), item: 'legendary' }, steps: [
      { kind: 'reach', target: 'huangci_village', why: '葛玄同躲在墓里，找他问个明白', text: '去荒祠村，古墓在村子后头', onStart: { dialogue: 'q13_ouye' } },
      { kind: 'reach', target: 'zhenhun_tomb', why: '葛玄同躲在墓里，找他问个明白', text: '穿过荒祠村，进镇魂古墓' },
      { kind: 'kill', target: 'terracotta_guard', area: 'zhenhun_tomb', count: 12, why: '陶俑守着墓门，碎了门才开', text: '打碎墓里十二尊陶俑', onStart: { dialogue: 'q13_gate' } },
      { kind: 'survive', target: 'funeral', area: 'zhenhun_tomb', time: 60, at: 'landmark', prop: 'paper_sedan', wreck: 'paper_sedan_broken', label: '红纸轿', hold: '撑过这场出殡', why: '它停在去墓底的路当中', text: '走到那顶红纸轿跟前', waves: { spawn: 'paper_doll:10,terracotta_guard:2', every: 10 }, onStart: { dialogue: 'q13_funeral' } },
      { kind: 'chase', target: 'weasel_spirit', area: 'zhenhun_tomb', time: 50, at: 'landmark', name: '叼钉的黄大仙', why: '有第九枚钉，才钉得住葛玄同', text: '在墓里追上偷钉的黄鼠狼', onStart: { dialogue: 'q13_chase' }, onDone: { dialogue: 'q13_weasel' }, fail: { text: '它绕了一圈，又跑回原处。' } },
      { kind: 'boss', target: 'boss_corpse_immortal', area: 'zhenhun_tomb', why: '问他，为什么只有你活着', text: '去墓底，击败葛玄同', onDone: { dialogue: 'k4' } },
      { kind: 'talk', target: 'weidu', area: 'qixia_town', dialogue: 'k5', ask: '谁把火放进篮子？', why: '篮底编着“沉水”，他是沉水的船家', text: '拿篮子去问船家魏渡' },
    ] },
  ],
  dialogues: [
    // ── 关键对话 ──
    key('k1', 'xiaoman', ['雨停了吗？我一滴都不能沾。', '>山上的人都死了。山下还有人吗？', '镇上有好多人。阿娘叫我在这儿等雨停。', '>雨早停了。来，手给我。'], [{ text: '伸手牵她' }]),
    key('k2', 'wumu', ['>是谁灭了我的门？', '葛玄同，背上生着残翅。十年前就该钉死在古墓里。', '>他碰我胸口的火，手烧成了灰。', '这火，谁给你的？'], [{ text: '让他摸一摸火', goto: 'k2_fire' }]),
    air('k2_fire', 'wumu', ['>我是师父从山门外捡的，装在篮子里。', '#他的手停在火上，一点没烧着。', '古墓在荒祠村后头。那村子也死绝了。']),
    key('k3', 'baizhi', ['药是我开的，治疫病。一百一十三口，喝了都死了。', '>你知道天金会死人？', '我自己先喝了三天，没事。只是再也尝不出味道。', '那东西叫烬。都是凉的，只有你胸口这块是热的。'], [{ text: '药方还给你', goto: 'k3_ret', action: 'flag:bz_returned' }, { text: '药方交给捕快韩十七', goto: 'k3_rep', action: 'flag:bz_reported' }]),
    air('k3_ret', 'baizhi', ['好。我钉在墙上，天天看见。']),
    air('k3_rep', 'baizhi', ['该交。写下来，就不会越记越轻。']),
    key('k4', 'boss_corpse_immortal', ['你胸口那簇火，我找了十年。', '>我是篮子里捡的。这火是谁放的？', '为找它，我杀光你一山的人。路，还是别人带的。', '谁放的，我哪知道。原来它一直在篮子里。'], [{ text: '翻开他抱着的篮子' }], { onEnd: { scroll: 'scroll_corpse' } }),
    key('k5', 'weidu', ['这篮子是沉水城编的。城沉了三十年了。', '>有人用它装过一簇火。城里谁还记得？', '编篮子的女人还在底下。只是不像人了。', '水从竹海来。上船，我送你。'], [{ text: '收好篮子，上船' }]),
    // ── 边走边说 ──
    air('q11_track', 'narrator', ['#兔子灯，还亮着。耳朵上写着“小满”。']),
    air('q11_arrive', 'xiaoman', ['到啦！一滴都没沾上。', '你要问事，就问无目，他什么都知道。']),
    air('q12_door', 'narrator', ['#纸人身上折的，全是药方。']),
    air('q12_rx', 'narrator', ['#五张药方，落款都是栖霞白芷。', '#末一味：天金粉。你胸口的火跳了跳。']),
    air('q12_bell', 'yapo', ['#哑婆比划：钟响，纸人都来，活人好走。']),
    air('q12_bell_end', 'yapo', ['#哑婆领着七个人，从后门走了。']),
    air('q13_ouye', 'ouyecan', ['葛玄同是九枚钉钉住的。钉是我打的。', '丢了一枚，他才爬出来。', '找着它，还能再钉他一回。']),
    air('q13_gate', 'narrator', ['#陶俑齐刷刷转过头来。']),
    air('q13_funeral', 'narrator', ['#没人吹唢呐。轿帘上写着你的生辰。']),
    air('q13_chase', 'narrator', ['#轿子散了，掉出一枚钉：第九枚。', '#黄鼠狼叼起就跑，还作了个揖。']),
    air('q13_weasel', 'narrator', ['#黄鼠狼吐出钉子：您看我像仙么？']),
  ],
});
