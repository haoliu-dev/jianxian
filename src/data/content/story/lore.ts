import { defineContent } from '../../types';
/**
 * 残碑、遗书、手札。幕一只剩两块路牌（qm_1 在 act1/area.ts），其余并进了绘卷与谜案；幕二幕三的待并。
 */
export default defineContent({
  lore: [
    // 栖霞镇 / 青冥山道
    { id: 'qx_1', kind: 'stele', sign: true, area: 'qixia_town', title: '镇口石', text: '来者报姓名。走时也报，免得人等。' },
    // 血竹海
    { id: 'xz_2', kind: 'stele', sign: true, area: 'xuezhu_sea', title: '竹海界碑', text: '竹子本是青的。河改了道，转红。' },
    // 沉水幽都
    { id: 'cs_1', kind: 'stele', sign: true, area: 'chenshui_city', title: '镇水钟铭', text: '钟敲三口，水退三尺。别数第四声。' },
    // 蛊母巢
    // 断天雪岭
    { id: 'dt_1', kind: 'letter', area: 'duantian_ridge', title: '天兵家书', text: '家中勿念，天上伙食尚可。\n今夜口令是「灯在」，我写在这里，免得忘。换防的迟了，想是雪大。' },
    { id: 'dt_2', kind: 'stele', area: 'duantian_ridge', title: '北门画到碑', text: '张、李、赵、王，皆画了到。\n往下是第二夜，只有一个画到。往下十万余行，都是同一个人。' },
    { id: 'dt_3', kind: 'stele', area: 'duantian_ridge', title: '登仙须知', text: '凡登此门者，先去名，次去相，末去情。\n去下之物，请投左手边井中，勿随地乱扔。' },
    { id: 'dt_4', kind: 'stele', area: 'duantian_ridge', title: '路祭文·又', text: '此处葬三十六人。\n原是三十七，有一个夜里自己走了。往南，像是认得路。' },
    // 崩坏天宫
    { id: 'tg_1', kind: 'letter', area: 'tiangong_ruin', title: '值灯簿', text: '酉时三刻起点灯。先御座，次西廊，末东廊。三千六百盏，无一不亮。\n风不大。' },
    { id: 'tg_2', kind: 'letter', area: 'tiangong_ruin', title: '值灯簿·末页', text: '今夜次序反过来：先东廊，次西廊，末御座。\n三千六百零一盏。\n风不大。' },
    { id: 'tg_3', kind: 'letter', area: 'tiangong_ruin', title: '井官呈文', text: '斩相井水位又升。所弃旧名旧相，本应自行消散，近日却在井底互相打听自己是谁。请拨银加高井栏。\n批：准。' },
    { id: 'tg_4', kind: 'letter', area: 'tiangong_ruin', title: '起居注残页', text: '朝会，百官奏对如流。帝问左相乳名，左相答：不记得。问右相，亦不记得。问遍阶下，皆笑答不记得。\n是夜帝不寐，命人数灯。' },
    { id: 'tg_5', kind: 'letter', area: 'tiangong_ruin', title: '帝手书', text: '朕幼时放羊，丢过一只，找了一夜。后来什么都没丢过，也什么都不记得找。\n今夜之事交司火去办。他手稳，不多问。' },
    // 司命殿
    { id: 'sm_1', kind: 'letter', area: 'siming_hall', title: '司命簿散页·沈', text: '沈三娘，寿四十一，已勾。沈小满，寿六，已勾。\n（墨迹底下又长出一行，极淡）沈小满，寿' },
    { id: 'sm_2', kind: 'letter', area: 'siming_hall', title: '司命簿散页·陈', text: '陈满仓，寿六十七。\n死因：药。\n死因（改）：贪。\n死因（再改）：贪药。' },
    { id: 'sm_3', kind: 'letter', area: 'siming_hall', title: '司命簿散页·白', text: '白芷，功过相抵，余一百一十三。\n记功记过，尚未议定。' },
    { id: 'sm_4', kind: 'letter', area: 'siming_hall', title: '司命辞呈', text: '无人可勾，亦无人报到。臣请回乡。\n又：臣忘了乡在何处，烦请查一查簿子。\n又：簿子在臣手上。查过了，没有臣。' },
  ],
});
