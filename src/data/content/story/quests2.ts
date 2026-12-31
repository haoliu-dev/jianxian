import { defineContent } from '../../types';
import { air, key, pay } from '../../storykit';
/** 幕二主线：谁把火放进篮子。分场见 docs/STORY.md §5。 */
export default defineContent({
  quests: [
    { id: 'm2_1', name: '红线', kind: 'main', act: 2, ask: '谁把火放进篮子？', requires: ['m1_3'], auto: true, next: 'm2_2', desc: '篮子是沉水城编的。水从竹海来，先穿过竹海。', rewards: { ...pay(23, 0.5, 30), item: 'rare' }, steps: [
      { kind: 'reach', target: 'xuezhu_sea', text: '在渡口登船，去血竹海' },
      { kind: 'track', target: 'red_thread', area: 'xuezhu_sea', count: 5, at: 'path', label: '系在竹上的红线', prop: 'red_thread', text: '沿竹林路拾起系在竹上的红线', onDone: { dialogue: 'q21_thread' } },
      { kind: 'choice', target: 'asheng', area: 'xuezhu_sea', at: 'landmark', dialogue: 'q21_sheng', text: '去红线尽头：割断红线，或给他一刀', acts: [
        { label: '割断红线', prop: 'quest_mark', flag: 'asheng_saved', dialogue: 'q21_save', spawn: 'moth_spirit:6' },
        { label: '给他一刀', prop: 'quest_mark', flag: 'asheng_dead', dialogue: 'q21_kill', ember: 12 },
      ] },
      { kind: 'survive', target: 'bamboo_bloom', area: 'xuezhu_sea', time: 60, prop: 'bam_cut', text: '朝妖怪砍倒竹子砸它们，撑到竹花落尽', waves: { spawn: 'bamboo_fiend:4,moth_spirit:6', every: 10 }, onStart: { dialogue: 'q21_bloom' } },
      { kind: 'kill', target: 'bamboo_fiend', area: 'xuezhu_sea', count: 1, tier: 'miniboss', name: '竹王·千节', voice: 'mb_bamboo', at: 'end', text: '去竹海尽头，砍倒竹王' },
      { kind: 'interact', target: 'drain_mouth', area: 'xuezhu_sea', count: 1, at: 'end', label: '干涸的河口', text: '从竹海尽头的河口下去' },
    ] },
    { id: 'm2_2', name: '四十一号', kind: 'main', act: 2, ask: '谁把火放进篮子？', requires: ['m2_1'], auto: true, next: 'm2_3', desc: '沉水城泡了三十年，城里还有灯。莲花开得很好。', rewards: { ...pay(29, 0.5, 35), item: 'rare' }, steps: [
      { kind: 'interact', target: 'water_bell', area: 'chenshui_city', count: 3, at: 'path', label: '镇水钟', prop: 'sunk_bell', text: '沿路敲响三口镇水钟', onStart: { scroll: 'scroll_sunk' } },
      { kind: 'collect', target: 'boat_tag', area: 'chenshui_city', count: 1, label: '四十一号船牌', drop: { from: 'koi_spirit', chance: 0.2 }, text: '在沉水城击败锦鲤精，剖鱼腹', onDone: { dialogue: 'q22_tag' } },
      { kind: 'escort', target: 'river_lamp', area: 'chenshui_city', at: 'end', label: '河灯', text: '跟着河灯，护它漂到城心', waves: { spawn: 'moth_spirit:7,crab_general:1', every: 16 }, onStart: { dialogue: 'q22_lamp' }, onDone: { dialogue: 'q22_lamp_end' }, fail: { text: '灯灭了。上游又漂下来一盏，是同一只手点的。' } },
      { kind: 'kill', target: 'snake_archer', area: 'chenshui_city', count: 1, tier: 'miniboss', name: '城守夫人·柳氏', voice: 'mb_liu', at: 'end', text: '去城守府，击败柳氏' },
    ] },
    { id: 'm2_3', name: '九只摇篮', kind: 'main', act: 2, ask: '谁把火放进篮子？', requires: ['m2_2'], auto: true, next: 'm3_1', desc: '往下走，有人在唱摇篮曲。', rewards: { ...pay(35, 0.6, 50), item: 'legendary' }, steps: [
      { kind: 'interact', target: 'cradle', area: 'gumu_nest', count: 3, at: 'path', label: '摇篮', text: '沿路查看三只摇篮', onDone: { dialogue: 'q23_cradle' } },
      { kind: 'defend', target: 'censer', area: 'gumu_nest', time: 60, at: 'landmark', label: '驱蛊香炉', text: '到巢中点燃香炉，守到烧完', waves: { spawn: 'moth_spirit:8,gold_toad:1', every: 11 }, onStart: { dialogue: 'q23_censer' }, fail: { text: '香断了。炉底还压着半截，重新点上。' } },
      { kind: 'chase', target: 'snake_archer', area: 'gumu_nest', time: 50, at: 'branch', name: '抱襁褓的青蛇女', text: '在巢里追上抱襁褓的蛇女', onStart: { dialogue: 'q23_chase' }, onDone: { dialogue: 'q23_baby' }, fail: { text: '哭声绕了一圈，又近了。她也找不到出路。' } },
      { kind: 'boss', target: 'boss_nine_infant', area: 'gumu_nest', text: '去巢底，击败九婴', onDone: { scroll: 'scroll_infant' } },
      { kind: 'talk', target: 'wumu', area: 'qixia_town', dialogue: 'k6', text: '回栖霞镇，拿九块凉烬问无目' },
    ] },
  ],
  dialogues: [
    // ── 关键对话 ──
    key('k6', 'wumu', ['九块都凉透了。……', '>你的手在抖。九婴记得提灯的瞎子，是不是你？', '是我。那年你冷，它也冷。', '>你到底是谁？'], [{ text: '把空篮子放到他手里' }]),
    // ── 边走边说 ──
    air('q21_thread', 'narrator', ['#红线另一头，系在人手腕上。']),
    air('q21_sheng', 'asheng', ['我吞了块天金。凉的，会动。', '割了线，或者给我一刀。快。']),
    air('q21_save', 'asheng', ['它醒了！你挡着，我往渡口跑！']),
    air('q21_kill', 'asheng', ['跟我娘说，瓦房盖好了。青瓦。', '#他怀里滚出一块凉烬。']),
    air('q21_bloom', 'narrator', ['#满山竹子开了花。开完就死。']),
    air('q22_tag', 'narrator', ['#鱼肚里有块船牌：四十一号。', '#老魏的船只载四十人。多的是谁？']),
    air('q22_lamp', 'aheng', ['劳驾，把这盏灯送到城心。', '你怀里那簇火，我见过。', '它走到哪，哪里就不敢冷。']),
    air('q22_lamp_end', 'aheng', ['那瞎子点灯，总说一句：风不大。', '往下走，脚步轻些。他们觉浅。']),
    air('q23_cradle', 'narrator', ['#摇篮跟你的篮子，是一个编法。', '#九只，都在晃。']),
    air('q23_censer', 'narrator', ['#灯蛾贴满了墙。香一断就醒。']),
    air('q23_chase', 'narrator', ['#蛇女抱着襁褓跑。里头是活的。']),
    air('q23_baby', 'narrator', ['#她没还手，把孩子递给了你。']),
  ],
});
