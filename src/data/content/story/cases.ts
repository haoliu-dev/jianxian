import { defineContent } from '../../types';
import { air, key } from '../../storykit';
/** 谜案。线索三条、任意次序；指认指错只有当事人一句。规则见 docs/STORY.md §6。 */
export default defineContent({
  cases: [
    { id: 'c_paper', act: 1, name: '小满为什么怕水', subject: 'xiaoman', blank: '小满是——',
      clues: [
        { id: 'a', area: 'qingming_road', art: 'clue_paper_a', at: 'branch', prop: 'gate', label: '门框上的刻痕', text: '量身高的刻痕：三年，一寸没长。' },
        { id: 'b', area: 'huangci_village', art: 'clue_paper_b', drop: 'mb_papermaker', label: '沈三娘的账', text: '沈三娘最后一件活：童女，点睛。' },
        { id: 'c', area: 'qixia_town', art: 'clue_paper_c', at: { x: 2.4, z: -6.4 }, prop: 'jar', label: '一叠空碗', text: '每顿都给她盛，每顿都喂了狗。' },
      ],
      options: [
        { id: 'umbrella', text: '成了精的油伞', reply: '伞是伞，我是我。' }, { id: 'rabbit', text: '兔子灯', reply: '兔子灯不会数到一百，我会。' },
        { id: 'paper', text: '纸扎的童女' }, { id: 'ghost', text: '阿娘的鬼魂', reply: '鬼又不怕水，钱伯伯说的。' },
      ], answer: 'paper', scroll: 'case_paper', dialogue: 'k7', reward: { legendary: 'leg_buwen' } },
  ],
  dialogues: [
    key('k7', 'xiaoman', ['我早知道了。手划破了，没流血。', '你别告诉他们，他们会难过。'], [{ text: '递给她一件油纸衣', goto: 'k7_rain' }]),
    air('k7_rain', 'xiaoman', ['#她走到檐外，仰起脸。', '原来雨是凉的。']),
  ],
  cinematics: [
    { id: 'case_paper', kind: 'interlude', lines: [
      { text: '小满没了第七天，阿娘扎了一个她。', hold: 7, art: 'paper_1' },
      { text: '有人来买这双眼睛，阿娘领他们进了山。', hold: 7, art: 'paper_2' },
    ] },
  ],
});
