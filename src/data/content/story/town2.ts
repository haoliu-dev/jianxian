import { defineContent } from '../../types';
import { quip } from '../../storykit';
/** 幕二：镇民的闲话，头顶气泡。多半指着同两个人：提灯的瞎子，和魏渡缺的那一个。 */
const A = { act: 2 };
export default defineContent({
  dialogues: [
    quip('wumu_2a', 'wumu', A, '竹海我熟。人往有灯处走，总能到。'),
    quip('wumu_2b', 'wumu', A, '天帝怕烫，一盏茶晾三回。'),
    quip('wumu_2c', 'wumu', A, '灯都稳了，管灯的才能走。'),
    quip('wumu_2d', 'wumu', A, '风不大。灯，你只管点。'),
    quip('ouye_2a', 'ouyecan', A, '短的那枚钉，我重打了。足秤。'),
    quip('ouye_2b', 'ouyecan', A, '阿铁应了炉子一声，就没回来。'),
    quip('ouye_2c', 'ouyecan', A, '说书的一过，我炉火就矮一截。'),
    quip('bai_2r', 'baizhi', { act: 2, flag: 'bz_returned' }, '药方在墙上。有人出价，我没卖。'),
    quip('bai_2o', 'baizhi', { act: 2, flag: 'bz_reported' }, '韩十七没牢房，让我先欠着刑期。'),
    quip('bai_2a', 'baizhi', A, '肚子里有人说话，先回来找我。'),
    quip('bai_2c', 'baizhi', A, '无目的眼是烫瞎的，睁着眼烫的。'),
    quip('bai_2s', 'baizhi', { act: 2, flag: 'asheng_saved' }, '阿生喊饿了。三个月来头一个。'),
    quip('bai_2k', 'baizhi', { act: 2, flag: 'asheng_dead' }, '今天多熬了一碗药，没人来喝。'),
    quip('bai_2t', 'baizhi', A, '汤里放没放盐，你替我尝尝。'),
    quip('bai_2d', 'baizhi', A, '敲三下，准是你。全镇就你守规矩。'),
    quip('qian_2a', 'qianbanxian', A, '棺材付了订金，棺材铺老板死了。'),
    quip('qian_2b', 'qianbanxian', A, '老魏命里缺一个人，他自己晓得。'),
    quip('qian_2c', 'qianbanxian', A, '山上茶树成了精，还会还价。'),
    quip('wei_2a', 'weidu', A, '底下有水声。三十年没听见了。'),
    quip('wei_2b', 'weidu', A, '沉城那夜，我撑走一船。四十人。'),
    quip('wei_2c', 'weidu', A, '岸上还有灯。'),
    quip('han_2a', 'hanshiqi', A, '葛玄同的案子结了，十年头一桩。'),
    quip('han_2b', 'hanshiqi', A, '十六号往北追人，一直没回来。'),
    quip('han_2c', 'hanshiqi', A, '有人来报失踪，报的是他自己。'),
    quip('man_2a', 'xiaoman', A, '韩姐姐教我写名字了：小满。'),
    quip('man_2b', 'xiaoman', A, '说书爷爷一来，灯笼就矮一截。'),
    quip('man_2c', 'xiaoman', A, '他在的时候，我不怕火。'),
  ],
});
