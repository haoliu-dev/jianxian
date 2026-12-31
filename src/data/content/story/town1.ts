import { defineContent } from '../../types';
import { quip } from '../../storykit';
/** 幕一：镇民的闲话。头顶气泡，一次一句，走过或搭话时冒出来；说的多是你刚做过的事。 */
const A = { act: 1 }, by = (cls: 'sword' | 'talisman' | 'monk') => ({ act: 1, cls }), after = (questDone: string) => ({ act: 1, questDone });
export default defineContent({
  dialogues: [
    quip('wumu_1b', 'wumu', A, '塌天那夜没有风，灯亮得齐整。'),
    quip('wumu_1c', 'wumu', A, '戒火了。那盏灯，劳驾你点。'),
    quip('wumu_1d', 'wumu', A, '三千六百盏，还是三千六百零一？'),
    quip('wumu_1s', 'wumu', by('sword'), '剑宗的姑娘，左脚落地略重。'),
    quip('wumu_1t', 'wumu', by('talisman'), '你师父欠我两回茶钱，不用还了。'),
    quip('wumu_1m', 'wumu', by('monk'), '寺里的钟停了，我总睡过头。'),
    quip('ouye_1b', 'ouyecan', A, '剑成了，胳膊没了。买主嫌剑重。'),
    quip('ouye_1c', 'ouyecan', A, '我打一百锤，它应一百零一声。'),
    quip('bai_1b', 'baizhi', A, '这丹是甜的。别人告诉我的。'),
    quip('bai_1d', 'baizhi', A, '蜜饯在顶格。小满以为我不知道。'),
    quip('qian_1c', 'qianbanxian', A, '我冬至前一天死，概不赊账。'),
    quip('qian_1d', 'qianbanxian', A, '箱子没开以前，里头都是仙器。'),
    quip('qian_1e', 'qianbanxian', after('m1_2'), '敲过荒祠村的门？手气真硬。'),
    quip('han_1b', 'hanshiqi', A, '衙门十七个人，没销号就算在编。'),
    quip('han_1c', 'hanshiqi', { act: 1, questActive: 'm1_2' }, '荒祠村三个月没交公文，去敲敲门。'),
    quip('han_1e', 'hanshiqi', after('m1_2'), '荒祠村，销号一百一十三个。'),
    quip('han_1s', 'hanshiqi', by('sword'), '剑宗三百一十口，苦主就你一个。'),
    quip('han_1t', 'hanshiqi', by('talisman'), '你山上的朱砂，我替你收了半斤。'),
    quip('han_1m', 'hanshiqi', by('monk'), '名册上没有你，我补了一行。'),
    quip('man_1a', 'xiaoman', after('m1_1'), '你的箱子我没打开过。打开了一下。'),
    quip('man_1b', 'xiaoman', A, '阿娘说数到一百。我数了好多个。'),
    quip('man_1c', 'xiaoman', A, '白芷姐姐量我三回，都说下次。'),
    quip('man_1d', 'xiaoman', A, '我夜里不睡，数你的破烂。八件。'),
    quip('man_1t', 'xiaoman', by('talisman'), '你身上有纸味，跟阿娘一样。'),
    // 药方的下落、小满的事，说开以后一直有人提
    quip('bai_1r', 'baizhi', { flag: 'bz_returned' }, '药方钉在墙上，谁都看得见。'),
    quip('bai_1o', 'baizhi', { flag: 'bz_reported' }, '韩十七来过了。我都认了。'),
    quip('man_rain', 'xiaoman', { flag: 'drizzle' }, '今天下雨，我出门了。'),
    quip('man_told', 'xiaoman', { flag: 'paper_told' }, '油纸衣我洗过了，自己洗的。'),
    quip('bai_told', 'baizhi', { flag: 'paper_told' }, '量个子那回，我就知道了。'),
    // 魏渡：拿到篮子那天起才在渡口
    quip('wei_1b', 'weidu', { act: 2 }, '船每月上油。船不知道河没了。'),
    quip('wei_1c', 'weidu', { act: 2 }, '一船四十人。多一个就过线。'),
    quip('wei_1d', 'weidu', { act: 2 }, '河走那天，我的桶落在泥里。'),
  ],
});
