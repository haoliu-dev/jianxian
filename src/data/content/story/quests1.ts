import { defineContent } from '../../types';
import { air, key, pay } from '../../storykit';
/** 幕一主线：谁灭了山门，为什么放过我。分场见 docs/STORY.md §5。 */
const WHY = '为什么只有我活着？';
export default defineContent({
  quests: [
    { id: 'm1_1', name: '下山', kind: 'main', act: 1, auto: true, next: 'm1_2', ask: WHY, desc: '全山死绝，只剩你一个。山下的栖霞镇还亮着灯。', rewards: { ...pay(5, 0.5, 20), item: 'rare' }, steps: [
      { kind: 'kill', target: 'any', area: 'qingming_road', count: 25, text: '沿山道下山，击败25个敌人' },
      { kind: 'track', target: 'lantern_drop', area: 'qingming_road', count: 6, at: 'path', label: '小满的兔子灯', prop: 'rabbit_lantern', text: '沿路拾起小满掉落的兔子灯', onStart: { dialogue: 'q11_track' } },
      { kind: 'talk', target: 'xiaoman', area: 'qingming_road', at: 'landmark', dialogue: 'k1', text: '和檐下避雨的小满说话' },
      { kind: 'escort', target: 'xiaoman', area: 'qingming_road', at: 'end', text: '带小满走到山口', waves: { spawn: 'bandit_blade:5,weasel_spirit:2', every: 18 }, fail: { text: '小满躲水珠，退回檐下等你了。' }, onDone: { dialogue: 'q11_arrive' } },
      { kind: 'kill', target: 'bandit_blade', area: 'qingming_road', count: 1, tier: 'miniboss', name: '大当家·过山响', voice: 'mb_bandit', at: 'end', text: '在山口击败过山响', waves: { spawn: 'bandit_blade:6', every: 20 } },
      { kind: 'talk', target: 'wumu', area: 'qixia_town', dialogue: 'k2', text: '去栖霞镇，问无目是谁灭的门' },
    ] },
    { id: 'm1_2', name: '荒祠旧方', kind: 'main', act: 1, requires: ['m1_1'], auto: true, next: 'm1_3', ask: WHY, desc: '去古墓要穿过荒祠村。那村子三个月没人应门。', rewards: { ...pay(11, 0.5, 25), item: 'rare' }, steps: [
      { kind: 'interact', target: 'village_door', area: 'huangci_village', count: 4, at: 'branch', label: '敲门', prop: 'gate', text: '敲开荒祠村的四户门', onDone: { dialogue: 'q12_door' } },
      { kind: 'collect', target: 'prescription', area: 'huangci_village', count: 5, label: '药方', drop: { from: 'paper_doll', chance: 0.34 }, text: '在荒祠村击败纸扎人，取药方', onDone: { dialogue: 'q12_rx' } },
      { kind: 'defend', target: 'village_bell', area: 'huangci_village', time: 75, at: 'landmark', label: '村钟', prop: 'gate', text: '到村中敲响村钟，守住它', waves: { spawn: 'paper_doll:8,lantern_spirit:2', every: 12 }, onStart: { dialogue: 'q12_bell' }, onDone: { dialogue: 'q12_bell_end' }, fail: { text: '钟哑了。哑婆闩上门，等你再来。' } },
      { kind: 'kill', target: 'paper_doll', area: 'huangci_village', count: 1, tier: 'miniboss', name: '纸扎匠·裘三', voice: 'mb_papermaker', at: 'end', text: '去村尾纸坊，击败裘三' },
      { kind: 'choice', target: 'baizhi', area: 'qixia_town', dialogue: 'k3', text: '回栖霞镇，拿药方问白芷' },
    ] },
    { id: 'm1_3', name: '尸解', kind: 'main', act: 1, requires: ['m1_2'], auto: true, next: 'm2_1', ask: WHY, desc: '葛玄同躲回了镇魂古墓。他知道你胸口的火是什么。', rewards: { ...pay(17, 0.6, 40), item: 'legendary' }, steps: [
      { kind: 'reach', target: 'huangci_village', text: '去荒祠村，古墓在村子后头', onStart: { dialogue: 'q13_ouye' } },
      { kind: 'reach', target: 'zhenhun_tomb', text: '穿过荒祠村，进镇魂古墓' },
      { kind: 'kill', target: 'terracotta_guard', area: 'zhenhun_tomb', count: 12, text: '打碎墓里十二尊陶俑', onStart: { dialogue: 'q13_gate' } },
      { kind: 'survive', target: 'funeral', area: 'zhenhun_tomb', time: 60, text: '守在原地，撑过这场出殡', waves: { spawn: 'paper_doll:10,terracotta_guard:2', every: 10 }, onStart: { dialogue: 'q13_funeral' } },
      { kind: 'chase', target: 'weasel_spirit', area: 'zhenhun_tomb', time: 50, at: 'branch', name: '叼钉的黄大仙', text: '在墓里追上偷钉的黄鼠狼', onStart: { dialogue: 'q13_chase' }, onDone: { dialogue: 'q13_weasel' }, fail: { text: '它绕了一圈，又跑回原处。' } },
      { kind: 'boss', target: 'boss_corpse_immortal', area: 'zhenhun_tomb', text: '去墓底，击败葛玄同', onDone: { dialogue: 'k4' } },
      { kind: 'talk', target: 'weidu', area: 'qixia_town', dialogue: 'k5', ask: '谁把火放进篮子？', text: '回栖霞镇，拿篮子问船家魏渡' },
    ] },
  ],
  dialogues: [
    // ── 关键对话 ──
    key('k1', 'xiaoman', ['雨停了吗？我一滴都不能沾。', '>山上的人都死了。山下还有人吗？', '镇上有好多人。阿娘叫我在这儿等雨停。', '>雨早停了。来，手给我。'], [{ text: '伸手牵她' }]),
    key('k2', 'wumu', ['背生残翅的是葛玄同。十年前就该钉死在古墓里。', '>他碰我胸口的火，手烧成了灰。', '这火，谁给你的？', '>师父说，我是山门外篮子里捡的。捡来就有火。'], [{ text: '让他摸一摸火', goto: 'k2_fire' }]),
    air('k2_fire', 'wumu', ['#他的手停在火上，一点没烧着。', '古墓在荒祠村后头。去吧。']),
    key('k3', 'baizhi', ['药是我的。一百一十三口，喝了都死了。', '>药里的天金粉是什么？', '烬。和你胸口烧着的，是同一种东西。', '别的都是凉的。为什么只有你这块是热的？'], [{ text: '药方还给你', goto: 'k3_ret', action: 'flag:bz_returned' }, { text: '药方交给韩十七', goto: 'k3_rep', action: 'flag:bz_reported' }]),
    air('k3_ret', 'baizhi', ['好。我钉在墙上，天天看见。']),
    air('k3_rep', 'baizhi', ['该交。写下来，就不会越记越轻。']),
    key('k4', 'boss_corpse_immortal', ['你胸口那簇火，我找了十年。', '>我是篮子里捡的。这火是谁放的？', '为找它，我杀光你一山的人。谁放的，我也不知道。', '我搜遍了山，原来有人把它放在篮子里。'], [{ text: '翻开他抱着的篮子' }], { onEnd: { scroll: 'scroll_corpse' } }),
    key('k5', 'weidu', ['这篮子是沉水城编的。城沉了三十年了。', '>有人用它装过一簇火。城里谁还记得？', '编篮子的女人还在底下。只是不像人了。', '水从竹海来。上船，我送你。'], [{ text: '收好篮子，上船' }]),
    // ── 边走边说 ──
    air('q11_track', 'narrator', ['#兔子灯，耳朵上写着“小满”。']),
    air('q11_arrive', 'xiaoman', ['到啦！你看，一滴都没沾上。']),
    air('q12_door', 'narrator', ['#三户没人应。第四户是张纸脸。']),
    air('q12_rx', 'narrator', ['#五张药方，落款都是栖霞白芷。', '#末一味：天金粉，一钱。']),
    air('q12_bell', 'yapo', ['#哑婆比划：钟一响，纸人都会来。']),
    air('q12_bell_end', 'yapo', ['#哑婆领着七个人，从后门走了。']),
    air('q13_ouye', 'ouyecan', ['墓里那九枚钉是我打的。短了三分。']),
    air('q13_gate', 'narrator', ['#陶俑齐刷刷转过头来。']),
    air('q13_funeral', 'narrator', ['#没人吹唢呐。轿帘上是你的生辰。']),
    air('q13_chase', 'narrator', ['#黄鼠狼叼走第九枚钉，作了个揖。']),
    air('q13_weasel', 'narrator', ['#黄鼠狼吐出钉子：您看我像仙么？']),
  ],
});
