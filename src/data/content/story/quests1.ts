import { defineContent } from '../../types';
import { pay, once, scene } from '../../storykit';
/** 幕一主线与支线。 */
export default defineContent({
  quests: [
    { id: 'm1_1', name: '下山', kind: 'main', act: 1, auto: true, next: 'm1_2', desc: '山门没了，天倒是晴了。山下有个栖霞镇，据说还亮着灯。', rewards: { ...pay(5, 0.5, 20), item: 'rare' }, steps: [
      { kind: 'kill', target: 'any', area: 'qingming_road', count: 25, text: '打下山去' },
      { kind: 'track', target: 'lantern_drop', area: 'qingming_road', count: 3, at: 'path', label: '掉落的灯笼', prop: 'lantern', text: '循着路上掉落的灯笼找过去', onStart: { dialogue: 'q11_track' } },
      { kind: 'talk', target: 'xiaoman', area: 'qingming_road', at: 'landmark', dialogue: 'q11_man', text: '问问檐下等雨停的女孩' },
      { kind: 'escort', target: 'xiaoman', area: 'qingming_road', at: 'end', text: '送小满到山口，别让水滴着她', waves: { spawn: 'bandit_blade:5,weasel_spirit:2', every: 18 }, fail: { text: '风一吹，满树的水珠都下来了。小满退回檐下等你。' }, onDone: { dialogue: 'q11_arrive' } },
      { kind: 'kill', target: 'bandit_blade', area: 'qingming_road', count: 1, tier: 'miniboss', name: '大当家·过山响', voice: 'mb_bandit', at: 'end', text: '山口有人收过路钱', waves: { spawn: 'bandit_blade:6', every: 20 } },
      { kind: 'talk', target: 'hanshiqi', area: 'qixia_town', dialogue: 'q11_han', text: '到栖霞镇，向捕快韩十七报到' },
    ] },
    { id: 'm1_2', name: '荒祠旧方', kind: 'main', act: 1, requires: ['m1_1'], auto: true, next: 'm1_3', desc: '荒祠村三个月没有交公文。韩十七托你去敲敲门。', rewards: { ...pay(11, 0.5, 25), item: 'rare' }, steps: [
      { kind: 'interact', target: 'village_door', area: 'huangci_village', count: 4, at: 'branch', label: '敲门', prop: 'gate', text: '挨户敲门', onDone: { dialogue: 'q12_door' } },
      { kind: 'collect', target: 'prescription', area: 'huangci_village', count: 5, label: '药方', drop: { from: 'paper_doll', chance: 0.34 }, text: '纸人是拿药方折的。拆五张', onDone: { dialogue: 'q12_rx' } },
      { kind: 'defend', target: 'village_bell', area: 'huangci_village', time: 75, at: 'landmark', label: '村钟', prop: 'gate', text: '守住村钟，让祠堂里的活人先走', waves: { spawn: 'paper_doll:8,lantern_spirit:2', every: 12 }, onStart: { dialogue: 'q12_bell' }, onDone: { dialogue: 'q12_bell_end' }, fail: { text: '钟哑了。哑婆把门重新闩上，等你再来。' } },
      { kind: 'kill', target: 'paper_doll', area: 'huangci_village', count: 1, tier: 'miniboss', name: '纸扎匠·裘三', voice: 'mb_papermaker', at: 'end', text: '扎纸作坊还亮着灯。进去' },
      { kind: 'choice', target: 'baizhi', area: 'qixia_town', dialogue: 'q12_choice', text: '拿着药方去见白芷' },
    ] },
    { id: 'm1_3', name: '尸解', kind: 'main', act: 1, requires: ['m1_2'], auto: true, next: 'm2_1', desc: '灭门的是葛玄同。十年前就钉进了镇魂古墓，钉得不够牢。', rewards: { ...pay(17, 0.6, 40), item: 'legendary' }, steps: [
      { kind: 'talk', target: 'ouyecan', area: 'qixia_town', dialogue: 'q13_ouye', text: '向欧冶残打听镇魂墓' },
      { kind: 'reach', target: 'zhenhun_tomb', text: '进入镇魂古墓' },
      { kind: 'puzzle', target: 'tomb_gate', area: 'zhenhun_tomb', at: 'landmark', label: '石门', order: ['死', '病', '老', '生'], hint: 'zh_1', text: '按次序推开四扇石门', onStart: { dialogue: 'q13_gate' }, fail: { text: '走错一步，从头再来。陶俑也从头来。', spawn: 'terracotta_guard:4' } },
      { kind: 'survive', target: 'funeral', area: 'zhenhun_tomb', time: 60, text: '撑过这场出殡', waves: { spawn: 'paper_doll:10,terracotta_guard:2', every: 10 }, onStart: { dialogue: 'q13_funeral' } },
      { kind: 'chase', target: 'weasel_spirit', area: 'zhenhun_tomb', time: 50, at: 'branch', name: '叼钉的黄大仙', text: '追上偷走镇魂钉的黄鼠狼', onStart: { dialogue: 'q13_chase' }, onDone: { dialogue: 'q13_weasel' }, fail: { text: '它绕了一圈，又跑回原处，作了个揖。' } },
      { kind: 'boss', target: 'boss_corpse_immortal', area: 'zhenhun_tomb', text: '了结葛玄同' },
      { kind: 'talk', target: 'wumu', area: 'qixia_town', dialogue: 'q13_wumu', text: '回镇，说给无目听' },
    ] },
    // ── 支线 ──
    { id: 's_lamp', name: '点三盏灯', kind: 'side', act: 1, requires: ['m1_1'], desc: '无目托你看看荒祠村外的三盏石灯。', rewards: { ...pay(9, 0.25, 15), gems: 1 }, steps: [
      { kind: 'interact', target: 'stone_lamp', area: 'huangci_village', count: 3, at: 'path', label: '石灯', prop: 'lantern', text: '点亮三盏石灯' },
      { kind: 'talk', target: 'wumu', area: 'qixia_town', dialogue: 'sl_end', text: '告诉无目，灯亮了' },
    ] },
    { id: 's_nail', name: '短了三分', kind: 'side', act: 1, requires: ['m1_2'], desc: '九枚镇魂钉，有一枚不足秤。欧冶残想把它要回来。', rewards: { ...pay(15, 0.25, 15), item: 'rare' }, steps: [
      { kind: 'interact', target: 'short_nail', area: 'zhenhun_tomb', count: 1, at: 'branch', label: '断钉', text: '在古墓里找那枚断钉' },
      { kind: 'talk', target: 'ouyecan', area: 'qixia_town', dialogue: 'sn_end', text: '把断钉交给欧冶残' },
    ] },
  ],
  dialogues: [
    scene('q11_track', 'narrator', ['#草里有一盏小灯笼，还亮着。旁边的脚印很浅，连露水都没踩散。']),
    scene('q11_man', 'xiaoman', ['你别踩水，会溅到我。', '>你一个人？', '阿娘收账去了，叫我在檐下等雨停。', '>雨停了。', '树上还在滴水，不算停。', '>……我送你去镇上。', '那你走慢点。', '#她撑开一把比自己还大的油伞。']),
    scene('q11_arrive', 'xiaoman', ['到啦！你看，一滴都没有。', '……你头上有片叶子。']),
    scene('q11_han', 'hanshiqi', ['小满是你送来的？她不在失踪名册上，户籍里也没有。先按人算。', '>山上的人都死了。', '知道了。那这案子的苦主就是你。', '#她记下一笔，字写得很慢。', '荒祠村三个月没交公文。你往那边走，替我敲敲门。']),
    scene('q12_door', 'narrator', ['#敲了四户。三户没人应。', '#第四户应了。应门的是张纸糊的脸，笑得很周到。']),
    scene('q12_rx', 'narrator', ['#拆开五个纸人，里头是五张药方。一样的字，一样的落款：栖霞，白芷。', '#末一味写的是「天金粉，一钱」。村里人管烬叫天金。']),
    scene('q12_bell', 'yapo', ['#哑婆指指祠堂，伸出七根指头。又指指钟，做了个敲的手势。', '>钟一响，纸人都往这边来。', '#她点点头，把钟槌塞进你手里。']),
    scene('q12_bell_end', 'yapo', ['#七个人从后门出去了。哑婆走在最后，朝你作了个揖。', '#然后把钟槌要了回去。']),
    scene('q12_choice', 'baizhi', ['放着吧。是我的字。', '>死了一百一十三口。', '头七日，热都退了。我以为成了。', '第八日我没有去。下雨，路不好走。', '#她把五张药方理齐，推回给你。'], { choices: [
      { text: '「你自己留着。」把药方还给她', goto: 'q12_ret', action: 'flag:bz_returned' }, { text: '就着炉火，当面烧了', goto: 'q12_burn', action: 'flag:bz_burned' }, { text: '「这话去跟韩十七说。」', goto: 'q12_rep', action: 'flag:bz_reported' }] }),
    scene('q12_ret', 'baizhi', ['好。我钉在看得见的地方。']),
    scene('q12_burn', 'baizhi', ['#火舌舔到「天金」两个字，绿了一下。', '谢谢。不过我背得出来。']),
    scene('q12_rep', 'baizhi', ['该说的。', '她会写下来。写下来就不会越记越轻。']),
    scene('q13_ouye', 'ouyecan', ['镇魂墓？钉棺材的九枚钉，就是我打的！', '>钉的是谁？', '葛玄同。要学蝉，脱了壳成仙。壳脱了不少，仙没成。', '八枚足秤。第九枚……短了三分。那年料子贵。', '你进去，见着钉子就给我按回去。按不动就使劲！']),
    scene('q13_gate', 'narrator', ['#四扇石门，刻着：生、老、病、死。墓门外的碑上写过该怎么走。']),
    scene('q13_funeral', 'narrator', ['#唢呐响了。纸马走在前头，纸轿走在后头，没有人吹唢呐。', '#轿帘上写着你的生辰。']),
    scene('q13_chase', 'narrator', ['#一只黄鼠狼叼着第九枚钉，直起身子，朝你作了个揖。', '#然后扭头就跑。']),
    scene('q13_weasel', 'narrator', ['#它把钉子吐还给你，理了理胡子：「您看我像人，还是像仙？」', '>像贼。', '#它想了想，点点头。「也是个营生。」']),
    scene('q13_wumu', 'wumu', ['葛玄同临死，问了什么没有？', '>问天门是不是还关着。', '他问晚了。没有关。', '>那怎么上不去？', '门是有框的，得有墙才立得住。墙没了。', '#他给你添茶，添得很满，一滴没洒。']),
    once('sl_start', 'wumu', { act: 1, questDone: 'm1_1' }, ['荒祠村外有三盏石灯，替我看看还亮不亮。不亮就点上。', '>你自己怎么不去？', '我去，就不止亮三盏了。'], { priority: 9, onEnd: { startQuest: 's_lamp' } }),
    scene('sl_end', 'wumu', ['亮了？什么颜色？', '>黄的。头一盏有点偏红。', '芯子短。该剪了。', '>说书的还懂这个？', '讲过一回卖油郎。']),
    once('sn_start', 'ouyecan', { act: 1, questDone: 'm1_2' }, ['你进古墓，替我留神一枚断钉。九枚里头，它最短。', '>要它做什么？', '有个数，在我心里欠了十年。我想量量到底差多少。'], { priority: 9, onEnd: { startQuest: 's_nail' } }),
    scene('sn_end', 'ouyecan', ['#他拿尺量了两回。', '三分二厘。我一直当是三分。', '省下的铁，换了半斤酒。', '酒不错。所以我记到现在。']),
  ],
});
