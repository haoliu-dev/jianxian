import { defineContent } from '../../types';
import { air, key } from '../../storykit';
/** 谜案。线索三条、任意次序；指认指错只有当事人一句。规则见 docs/STORY.md §6。 */
export default defineContent({
  cases: [
    { id: 'c_paper', act: 1, name: '小满为什么怕水', subject: 'xiaoman', blank: '小满是——',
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
    { id: 'c_tag', act: 2, name: '四十一号是谁', subject: 'weidu', blank: '四十一号是——', opens: 'q22_tag',
      clues: [
        { id: 'a', area: 'xuezhu_sea', art: 'clue_tag_a', at: 'branch', prop: 'quest_mark', label: '魏渡的旧桨', text: '旧桨四十道：上船一个，刻一道。' },
        { id: 'b', area: 'chenshui_city', art: 'clue_tag_b', drop: 'mb_liu', label: '乘船册', text: '第四十一行没写名字，只批：不收钱。' },
        { id: 'c', area: 'gumu_nest', art: 'clue_tag_c', at: 'branch', prop: 'quest_mark', label: '一只旧鞋', text: '一只女人的鞋，挂在断了的船绳上。' },
      ],
      options: [
        { id: 'baby', text: '抱着的孩子', mark: '孩', reply: '孩子穿不下那只鞋。' }, { id: 'aheng', text: '编篮子的阿蘅', mark: '篮', reply: '她的船钱，我收了。人没来。' },
        { id: 'wife', text: '魏渡的妻子', mark: '妻' }, { id: 'hand', text: '船上的帮工', mark: '工', reply: '帮工上了船。桨上有她一道。' },
      ], answer: 'wife', scroll: 'case_tag', dialogue: 'k8', reward: { legendary: 'leg_jifeng' } },
  ],
  dialogues: [
    key('k8', 'weidu', ['我数到四十，回头看她。她说，你数你的。', '船动了，我以为她上来了。', '码头桩上多一道，刻得浅。不是我刻的。'], [{ text: '把船牌还给他', goto: 'k8_tag' }]),
    air('k8_tag', 'weidu', ['#他把船牌挂上船头。', '下回开船，载四十一个。']),
    key('k7', 'xiaoman', ['我早知道了。手划破了，没流血。', '你别告诉他们，他们会难过。'], [{ text: '递给她一件油纸衣', goto: 'k7_rain' }], { face: 'paper' }),
    air('k7_rain', 'xiaoman', ['#她走到檐外，仰起脸。', '原来雨是凉的。']),
  ],
  cinematics: [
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
