import { defineContent } from '../../types';
/**
 * 残碑、遗书、手札。拼起来是六条线：沈三娘与小满、阿生的瓦房、葛玄同的日录、阿蘅与九婴、值灯的人、司命簿。
 * qm_1..qm_4 在 act1/area.ts。
 */
export default defineContent({
  lore: [
    // 栖霞镇 / 青冥山道
    { id: 'qx_1', kind: 'stele', area: 'qixia_town', title: '镇口石', text: '栖霞镇。来者请报姓名。\n走的时候也报一声，免得人等。' },
    { id: 'qm_5', kind: 'letter', area: 'qingming_road', title: '沈三娘手札·三', text: '天金点睛的事传出去了，有人来买她的眼睛。我说在山上，领他们上山。\n小满，你在檐下等雨停，兔子灯别打湿了。雨停了我没回来，会有别人来的。' },
    // 荒祠村
    { id: 'hc_1', kind: 'letter', area: 'huangci_village', title: '里正的收药簿', text: '收栖霞白芷施药一百五十一服。村中一百二十一口，余三十服，暂存我家。\n又：我娘嫌苦，我替她都喝了。' },
    { id: 'hc_2', kind: 'letter', area: 'huangci_village', title: '没有寄出的信', text: '阿生，上一封信收到了，请先生念了三遍。金子别要了，瓦房也别盖了。天冷，你把它搁下，人回来。\n（信封上不知该写哪里，空着。）' },
    { id: 'hc_3', kind: 'stele', area: 'huangci_village', title: '祠堂功德碑', text: '捐钱者列名于后。\n（名字全没了。不是磨的，是一笔一笔舔掉的，石面上还留着舌头的宽窄。）' },
    { id: 'hc_4', kind: 'letter', area: 'huangci_village', title: '沈三娘手札·一', text: '小满没了，第七天。我给人扎了二十年童女，今天给自己扎一个。\n别处都像。眼睛先空着。' },
    // 镇魂古墓
    { id: 'zh_1', kind: 'stele', area: 'zhenhun_tomb', title: '墓门刻石', text: '入此墓者，请把一生倒着走一遍：先死，次病，次老，末生。\n走错一步，从头再来。' },
    { id: 'zh_2', kind: 'letter', area: 'zhenhun_tomb', title: '蝉蜕日录·一', text: '七月初一，断食。初七，沐浴。十五，背上裂开一道缝，出来了。一切如仪。\n十六，无人来接。想是路远。' },
    { id: 'zh_3', kind: 'letter', area: 'zhenhun_tomb', title: '蝉蜕日录·二', text: '蜕下的那层壳自己坐起来，说它才是葛玄同。我把它的嘴缝上了。\n第二层学乖了，没有说话，只是看着我。' },
    { id: 'zh_4', kind: 'letter', area: 'zhenhun_tomb', title: '蝉蜕日录·三', text: '翅膀生出来了，天门还不开。想是只我一人，不值得开。\n我拟了一份名录，把山上有根骨的都写上，一个个送去。送得多了，总有人出来看看。' },
    // 血竹海
    { id: 'xz_1', kind: 'letter', area: 'xuezhu_sea', title: '沈三娘手札·二', text: '天金磨粉，点睛。她眨眼了。\n她问我脸上是什么，我说是雨。她便问，雨是不是都这样咸。' },
    { id: 'xz_2', kind: 'stele', area: 'xuezhu_sea', title: '竹海界碑', text: '此山竹本青，自河改道，转红。\n采笋者慎：笋亦红，味极鲜。食之三日，人亦鲜。' },
    { id: 'xz_3', kind: 'letter', area: 'xuezhu_sea', title: '巫蛊师的价目', text: '活人，换汤一碗。死人，换汤半碗。\n自己走着来的，加一块姜。' },
    { id: 'xz_4', kind: 'letter', area: 'xuezhu_sea', title: '系红线的人', text: '哥，我三十步系一根，你顺着线来。\n哥，线不够了，我拆了袖子。\n哥，我听见你在前头叫我。你怎么走到我前头去了。' },
    // 沉水幽都
    { id: 'cs_1', kind: 'stele', area: 'chenshui_city', title: '镇水钟铭', text: '钟一响，水里的东西便站不住。敲三口，水退三尺。\n（底下另有一行小字：敲完就走，别数第四声。）' },
    { id: 'cs_2', kind: 'letter', area: 'chenshui_city', title: '城守告示', text: '天金入水则凉，凉则无害。着各户将家中天金投入城心井，违者罚米三斗。\n另：井水即日起勿饮。' },
    { id: 'cs_3', kind: 'letter', area: 'chenshui_city', title: '乳娘的领条', text: '今领婴孩九名，均不足岁。府里说每名含一块凉金，含到会说话便取出。\n我问取出以后孩子怎样。书办说，领条上没有这一栏。\n具领人：阿蘅' },
    { id: 'cs_4', kind: 'letter', area: 'chenshui_city', title: '灶台上的字条', text: '老魏：粥在灶上，别等我，先喝。\n今晚水大，你撑船时数人要数准。数不准也不要紧，我在岸上替你再数一遍。' },
    { id: 'cs_5', kind: 'stele', area: 'chenshui_city', title: '井栏童谣', text: '大娃睡，二娃睡，三娃枕着阿娘腿。\n四娃五娃莫踢被，六七八娃别怕水。\n九娃九娃睁开眼，阿娘肚里黑不黑？' },
    // 蛊母巢
    { id: 'gm_1', kind: 'letter', area: 'gumu_nest', title: '阿蘅的手记', text: '明日来取金。我想了一夜：金子可以在孩子嘴里，也可以在我肚子里。\n九块，不难咽。就是凉。' },
    { id: 'gm_2', kind: 'letter', area: 'gumu_nest', title: '饲母日志', text: '母体甚乖。九个孩子早不在了，只要不在她面前提这件事。\n（另一人的笔迹）昨日谁提了？' },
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
