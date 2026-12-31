import { defineContent } from '../../types';
/** 开场、幕间、结局字幕，以及一切敌方台词。 */
export default defineContent({
  cinematics: [
    { id: 'opening', kind: 'opening', lines: [
      { text: '三百年前，天上的灯一夜烧光。', hold: 7, art: 'open_1' },
      { text: '昨夜，有人上青冥山，一个活口没留。', hold: 7, art: 'open_2' },
      { text: '轮到你的时候，他的手烧着了。', hold: 7, art: 'open_3' },
      { text: '全山死绝。为什么只有你活着？', hold: 7, art: 'open_4' },
    ] },
    { id: 'scroll_corpse', kind: 'interlude', lines: [
      { text: '篮底编着两个字：沉水。', hold: 6, art: 'corpse_1' },
      { text: '从前有个少年，看蝉脱壳，就能飞上天。', hold: 7, art: 'corpse_2' },
      { text: '他脱了九层，一层比一层不像人。', hold: 7, art: 'corpse_3' },
      { text: '天门没开。他想，缺的是那簇火。', hold: 7, art: 'corpse_4' },
    ] },
    { id: 'scroll_sunk', kind: 'interlude', lines: [
      { text: '三十年前，河半夜改了道。', hold: 6, art: 'sunk_1' },
      { text: '满城的人，来不及喊。', hold: 7, art: 'sunk_2' },
      { text: '井边站着个提灯的瞎子，水绕着他走。', hold: 7.5, art: 'sunk_3' },
    ] },
    { id: 'scroll_infant', kind: 'interlude', lines: [
      { text: '九个孩子嘴里，各含着一块凉金。', hold: 7, art: 'infant_1' },
      { text: '取金那夜，她全吞了下去。', hold: 7, art: 'infant_2' },
      { text: '有个瞎子路过，她给了他一只空篮子。', hold: 7.5, art: 'infant_3' },
      { text: '那年冬天，篮子里有了火和孩子。', hold: 7.5, art: 'infant_4' },
    ] },
    { id: 'interlude_2', kind: 'interlude', lines: [
      { text: '他连夜往北走了。凳子空着，茶还是热的。', hold: 7, art: 'leave_1' },
      { text: '当夜有人挨家敲门，四下。又坐了那张凳子。', hold: 7, art: 'leave_2' },
    ] },
    { id: 'ending_names', kind: 'interlude', lines: [
      { text: '你念一个名字，它就少一张脸。', hold: 7, art: 'names_1' },
      { text: '簿上缺的那些，无目都背得出来。', hold: 7, art: 'names_2' },
      { text: '最后一个，他叫阿昭，从前放羊。', hold: 7, art: 'names_3' },
      { text: '名字都还了。还剩一张脸，没人来领。', hold: 7.5, art: 'names_4' },
    ] },
    { id: 'ending_home', kind: 'ending', title: '还名', lines: [
      { text: '巢底捞上来的篮子，编着「九」。十八睡熟了。', hold: 7, art: 'cradle' },
      { text: '阿四，吃面了。', hold: 6, art: 'stool', flag: 'named_asi' },
      { text: '冬至，吃面了。', hold: 6, art: 'stool', flag: 'named_dongzhi' },
      { text: '余生，吃面了。', hold: 6, art: 'stool', flag: 'named_yusheng' },
      { text: '喂，吃面了。', hold: 6, art: 'stool', flag: '!named' },
    ] },
  ],
  voices: [
    { id: 'boss_corpse_immortal', name: '尸解仙·葛玄同',
      intro: ['你来了。省得我再上一趟山。', '把火给我。'],
      introByClass: { sword: ['山门台阶上，你的火咬了我一口。', '这回我换了只手。'], talisman: ['山道上，你的火咬了我一口。', '我蜕了一层，不怕烫了。'], monk: ['灶膛里，你的火咬了我一口。', '新壳结实。再来。'] },
      phases: { 1: ['又蜕了一层。轻多了。', '你先跟旧的那个聊着。'], 2: ['你师父到死都说，不知道火在哪。'] },
      taunts: ['别动。壳要脱得整，才好看。', '蝉只叫一个夏天。我叫了十年。', '热。真热。就是它。', '哪个是我？都是我。'], win: ['火，归我了。'], end: ['慢着……让我再看一眼……'] },
    { id: 'boss_nine_infant', name: '九婴蛊母·阿蘅',
      intro: ['嘘。', '他们刚睡着。'],
      phases: { 1: ['老三醒了。老五也醒了。', '你高兴了？'], 2: ['老七也醒了。', '你听，都饿了。'], 3: ['九个都醒了。', '都醒了，就都得喂。'] },
      taunts: ['不哭，不哭。这个不好吃也得吃。', '老七，别咬人。……咬轻点。', '这簇火，我认得。', '大娃睡，二娃睡……'], win: ['睡吧。你也睡。'], end: ['那瞎子走到哪，哪里就不敢冷。', '别吹灯。他们怕黑。'] },
    { id: 'boss_wuxiang', name: '无相·天帝残躯',
      intro: ['来者何人？', '算了。你说了，我也记不住。'],
      phases: { 1: ['我这里脸很多。你师父的，我还留着。', '你看，合不合适？'], 2: ['都不合适。', '……还是你那张好。'] },
      taunts: ['朕烧了三百年，你是来添柴，还是来添乱？', '左相，你说。……左相？', '你叫我什么？再叫一声。', '里头很挤。进来说。', '那只羊，你们找到没有？'], win: ['原来我长这样。'], end: ['里头……不挤了。'] },
    // 小头目
    { id: 'mb_bandit', name: '大当家·过山响', intro: ['此山是我开，此树是我栽！', '……后头是什么来着？老二！'], taunts: ['昨夜山上起火，我们是去救火的！', '救着救着，就搬了点东西。'], end: ['弟兄们，散了吧……', '账上还有三吊钱。'] },
    { id: 'mb_papermaker', name: '纸扎匠·裘三', pause: 2.6, intro: ['死了的，我都折回来了。', '还差一个。你转过去，我看看后背。'], taunts: ['折坏了，重来。', '沈三娘会点睛，不肯教我。小气。'], end: ['别沾水……'] },
    { id: 'mb_terracotta', name: '陶俑将军', intro: ['将军有令！', '……将军是我。列阵。'], taunts: ['缺一个人。你站过来。'], end: ['阵……别散……'] },
    { id: 'mb_bamboo', name: '竹王·千节', intro: ['你脚下踩的，是我第九百个孙子。'], taunts: ['刚冒头，多嫩。'], end: ['花……开早了。'] },
    { id: 'mb_liu', name: '城守夫人·柳氏', intro: ['城没有沉。是天太低了。', '客人来迟，罚酒三杯。'], taunts: ['添水。', '席还没散，坐下。'], end: ['老爷，地上……怎么湿了。'] },
    { id: 'mb_colossus', name: '北门巨灵', intro: ['朝会……迟到者……杖四十。', '你……迟了……三百年。'], taunts: ['数到……几了？重来。'], end: ['退……朝……'] },
    { id: 'mb_lu', name: '捕头·陆十六', intro: ['别跑。我看见你的脚印了。'], taunts: ['你跟我穿一样的靴子。'], end: ['……拿住了。', '十七，记一笔。'] },
    { id: 'mb_usher', name: '司礼仙官', intro: ['客到，奏乐！', '……乐呢？'], taunts: ['请上座。上座在您头顶。', '贺礼放左边，人放右边。'], end: ['送客……'] },
    { id: 'mb_double', name: '你', intro: ['我照过你的镇子了。他们待你不错。', '你不在的时候，我替你坐了坐。'], introByClass: { sword: ['你洗剑那夜，我也在水里。'], talisman: ['你退朱砂那天，我也排在队里。'], monk: ['你躲在灶膛里，我替你应了一声。'] }, introByFlag: { named_asi: ['阿四。……叫着还挺顺口。', '名字我收了。脸，也想留着。'], named_dongzhi: ['冬至。……是我来的那天。', '名字我收了。脸，也想留着。'], named_yusheng: ['余生。……你倒舍得给。', '名字我收了。脸，也想留着。'] }, taunts: ['这一招你原先不是这么使的。', '你也没有很像你。'], end: ['那个小的……她说不疼。', '是真的么？'] },
    // 天劫：id = trial_<境界等级>；intro 劫起，taunts 途中，win 失败，end 成功
    { id: 'trial_10', name: '筑基劫', intro: ['云在头顶停住了。它认得你。'], win: ['雷收了。它不急，改日再来。'], end: ['地气入脚。你站得比从前稳了。'] },
    { id: 'trial_20', name: '金丹劫', intro: ['胸口那块烬跳了一下。云也跟着跳了一下。'], win: ['丹没有结成。肚子里像咽了一口冷饭。'], end: ['丹成。它挨着那块烬，两个都热。'] },
    { id: 'trial_30', name: '元婴劫', intro: ['这回不只劈你。它劈的是两个。'], win: ['它缩了回去，不肯出来。'], end: ['你听见有人在你里头，第一次自己喘气。'] },
    { id: 'trial_40', name: '化神劫', intro: ['雷落下来以前，你已经看见它落下来了。'], win: ['看见了，没躲开。'], end: ['你闭着眼，知道镇上谁家熄了灯。'] },
    { id: 'trial_50', name: '渡劫', intro: ['天上没有人，劫还是照落。大约是旧例。'], win: ['旧例不讲情面。'], end: ['云散了，露出一截烧断的天阶。'] },
    { id: 'trial_60', name: '大乘劫', intro: ['再往上，就该斩去点什么了。云在等你挑。'], win: ['你什么都没舍得。它就什么都劈。'], end: ['你什么也没斩，带着全部的东西过来了。'] },
    // 心魔：id = heart_<职业>
    { id: 'heart_sword', name: '心魔', intro: ['后山听得见的，对不对？', '你把水声弄大了些。'], taunts: ['三百一十柄。你洗得真干净。', '师兄喊过你的名字，两声。'], win: ['接着洗吧。'], end: ['……是听见了。那又怎样，你下来了。'] },
    { id: 'heart_talisman', name: '心魔', intro: ['退朱砂，用不了一个下午。', '糖人好吃么？'], taunts: ['你在集上多逛了一个时辰。', '师父等你回来开饭。'], win: ['再逛逛吧，不急。'], end: ['那糖人你一口没吃，化在袖子里了。'] },
    { id: 'heart_monk', name: '心魔', intro: ['灶膛里热不热？', '他们点名，你数着，数到九十六。'], taunts: ['册上没你，你松了口气。', '住持最后看了一眼灶台。'], win: ['没人点你的名。躺着吧。'], end: ['他看灶台，是怕你出来。'] },
  ],
});
