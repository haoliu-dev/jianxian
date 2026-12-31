import { defineContent } from '../../types';
import { air, key } from '../../storykit';
/** 谜案。线索三条、任意次序；指认指错只有当事人一句。规则见 docs/STORY.md §6。 */
export default defineContent({
  cases: [
    { id: 'c_paper', act: 1, name: '小满为什么怕水', found: '小满是沈三娘扎的纸人。真小满早没了。她自己知道。', subject: 'xiaoman', blank: '小满是——',
      clues: [
        { id: 'a', area: 'qingming_road', art: 'clue_paper_a', at: 'branch', prop: 'village_door_open', label: '门框上的刻痕', text: '量身高的刻痕：三年，一寸没长。' },
        { id: 'b', area: 'huangci_village', art: 'clue_paper_b', drop: 'mb_papermaker', label: '沈三娘的账', text: '沈三娘最后一笔：眼睛一双，不收钱。' },
        { id: 'c', area: 'qixia_town', art: 'clue_paper_c', at: { x: 2.4, z: -6.4 }, prop: 'jar', label: '一叠空碗', text: '每顿都给她盛，每顿都喂了狗。' },
      ],
      options: [
        { id: 'umbrella', text: '成了精的油伞', mark: '伞', reply: '伞是伞，我是我。' }, { id: 'rabbit', text: '兔子灯', mark: '灯', reply: '兔子灯不会数到一百，我会。' },
        { id: 'paper', text: '纸扎的童女', mark: '纸' }, { id: 'ghost', text: '阿娘的鬼魂', mark: '魂', reply: '鬼又不怕水，钱伯伯说的。' },
      ], answer: 'paper', scroll: 'case_paper', dialogue: 'k7', reward: { legendary: 'leg_buwen' } },
    // 桨：没上船；册：不收钱；鞋：是女人。每个错选只违一条，缺哪条都剩两个可疑的
    { id: 'c_tag', act: 2, name: '四十一号是谁', found: '四十一号是魏渡的妻子。她把船推开，自己没上。', subject: 'weidu', blank: '四十一号是——', opens: 'q22_tag',
      clues: [
        { id: 'a', area: 'xuezhu_sea', art: 'clue_tag_a', at: 'branch', prop: 'quest_mark', label: '魏渡的旧桨', text: '旧桨四十道：上船一个，刻一道。' },
        { id: 'b', area: 'chenshui_city', art: 'clue_tag_b', drop: 'mb_liu', label: '乘船册', text: '第四十一行没写名字，只批：不收钱。' },
        { id: 'c', area: 'gumu_nest', art: 'clue_tag_c', at: 'branch', prop: 'quest_mark', label: '一只旧鞋', text: '一只女人的鞋，挂在断了的船绳上。' },
      ],
      options: [
        { id: 'baby', text: '抱着的孩子', mark: '孩', reply: '孩子穿不下那只鞋。' }, { id: 'aheng', text: '编篮子的阿蘅', mark: '篮', reply: '她的船钱，我收了。人没来。' },
        { id: 'wife', text: '魏渡的妻子', mark: '妻' }, { id: 'hand', text: '船上的帮工', mark: '工', reply: '帮工上了船。桨上有她一道。' },
      ], answer: 'wife', scroll: 'case_tag', dialogue: 'k8', reward: { legendary: 'leg_jifeng' } },
    // 脚印：穿官靴；酒账：会喝酒；追捕簿：三个月。每个错选只违一条
    { id: 'c_lu', act: 3, name: '陆十六追的是谁', found: '陆十六绕着雪山，追了三个月自己的脚印。', subject: 'hanshiqi', blank: '他追的是——', opens: 'ss_open',
      clues: [
        { id: 'a', area: 'duantian_ridge', art: 'clue_lu_a', at: 'path', prop: 'boot_prints', label: '前头那行脚印', text: '前头那行脚印，左跟也钉着官靴的掌。' },
        { id: 'b', area: 'qixia_town', art: 'clue_lu_b', at: { x: 10.4, z: 2.6 }, prop: 'jar', label: '酒肆的欠账单', text: '他追的人赊过酒：热的两壶，喝干了。' },
        { id: 'c', area: 'duantian_ridge', art: 'clue_lu_c', drop: 'mb_lu', label: '追捕簿', text: '追捕簿：三个月了，他总快我一步。' },
      ],
      options: [
        { id: 'bandit', text: '逃上山的贼', mark: '贼', reply: '贼穿不起官靴。' }, { id: 'ghost', text: '死去的同僚', mark: '鬼', reply: '死了的不赊酒。' },
        { id: 'double', text: '会学人样的假人', mark: '假', reply: '它来镇上才几天。他走了三个月。' }, { id: 'self', text: '他自己', mark: '己' },
      ], answer: 'self', scroll: 'case_lu', dialogue: 'k_lu', reward: { legendary: 'leg_yinguo' } },
    // 指印：有手；铜镜：看得见；石阶：有分量
    { id: 'c_extra', act: 3, name: '镇上多出来的是谁', found: '多出来的那口照着你长。你给它起了名，入了籍。', subject: 'hanshiqi', blank: '多出来的是——', opens: 'q31_gone',
      clues: [
        { id: 'a', area: 'qixia_town', art: 'clue_extra_a', at: { x: -10.6, z: 5.6 }, prop: 'quest_mark', label: '门环上的指印', text: '夜里敲门四下，门环上留着指印。' },
        { id: 'b', area: 'tiangong_ruin', art: 'clue_extra_b', at: 'branch', prop: 'quest_mark', label: '一面小铜镜', text: '一面小铜镜，有人对着照了半宿。' },
        { id: 'c', area: 'tiangong_ruin', art: 'clue_extra_c', drop: 'mb_usher', label: '迎客簿', text: '迎客簿：昨有一客，踩裂了一级石阶。' },
      ],
      options: [
        { id: 'guard', text: '下山的天兵', mark: '兵', reply: '那副甲里没有手。' }, { id: 'wumu', text: '没走远的无目', mark: '盲', reply: '他照镜子做什么。' },
        { id: 'xiaoman', text: '夜里乱跑的小满', mark: '纸', reply: '小满踩不裂石阶。' }, { id: 'me', text: '另一个我', mark: '我' },
      ], answer: 'me', scroll: 'case_extra', dialogue: 'k_extra', reward: { legendary: 'leg_tianshu' } },
  ],
  dialogues: [
    key('k_lu', 'hanshiqi', ['他追的那个，追到没有？', '>追到了。是他自己。', '……出差改殉职，补发抚恤。', '十六号，我亲手合上。'], [{ text: '把腰牌放进抽屉', goto: 'k_lu_shut' }]),
    air('k_lu_shut', 'hanshiqi', ['#抽屉合上了。', '#她又拉开，看了一眼。']),
    key('k_extra', 'hanshiqi', ['镇上多出一口，长着你的脸。', '户籍上不能空着。它叫什么？'], [{ text: '阿四', goto: 'k_extra_in', action: 'flag:named_asi' }, { text: '冬至', goto: 'k_extra_in', action: 'flag:named_dongzhi' }, { text: '余生', goto: 'k_extra_in', action: 'flag:named_yusheng' }]),
    air('k_extra_in', 'hanshiqi', ['#她蘸了墨，一笔一笔写上去。', '在籍四十四口。齐了。']),
    key('k8', 'weidu', ['我数到四十，回头看她。她说，你数你的。', '船动了，我以为她上来了。', '码头桩上多一道，刻得浅。不是我刻的。'], [{ text: '把船牌还给他', goto: 'k8_tag' }]),
    air('k8_tag', 'weidu', ['#他把船牌挂上船头。', '下回开船，载四十一个。']),
    key('k7', 'xiaoman', ['我早知道了。手划破了，没流血。', '你别告诉他们，他们会难过。'], [{ text: '递给她一件油纸衣', goto: 'k7_rain' }], { face: 'paper' }),
    air('k7_rain', 'xiaoman', ['#她走到檐外，仰起脸。', '原来雨是凉的。']),
  ],
  cinematics: [
    { id: 'case_lu', kind: 'interlude', lines: [
      { text: '雪里的脚印绕了一大圈，又踩回自己的。', hold: 7, art: 'lu_1' },
      { text: '他追了三个月，抓到的是自己。', hold: 7, art: 'lu_2' },
    ] },
    { id: 'case_extra', kind: 'interlude', lines: [
      { text: '它照了半宿镜子，想看出自己是谁。', hold: 7, art: 'extra_1' },
      { text: '它敲遍了全镇的门，没有人应。', hold: 7, art: 'extra_2' },
    ] },
    { id: 'case_tag', kind: 'interlude', lines: [
      { text: '绳子断了。她在岸上，把船推了出去。', hold: 7, art: 'tag_1' },
      { text: '水漫到码头，她替他又数了一遍。', hold: 7, art: 'tag_2' },
    ] },
    { id: 'case_paper', kind: 'interlude', lines: [
      { text: '小满没了第七天，沈三娘照着女儿扎了一个。', hold: 7, art: 'paper_1' },
      { text: '眼睛是天金点的。葛玄同来取，阿娘引他进了山。', hold: 7, art: 'paper_2' },
    ] },
  ],
});
