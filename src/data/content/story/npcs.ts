import { defineContent } from '../../types';
/** 栖霞镇七人与四位过客。口吻见 docs/STORY.md。 */
export default defineContent({
  npcs: [
    { id: 'wumu', name: '无目', title: '说书人', model: 'npc_wumu', services: ['story', 'rift'], barksByAct: {
      1: ['话说三百年前——', '赏钱随意，倒茶要满。', '灯可还亮着？'],
      2: ['水声近了。', '这段书我讲得不好，客官担待。', '灯可还亮着？'],
      3: ['今夜风不大。', '听脚步，是你。', '灯可还亮着？'],
      4: ['书接上回。', '茶凉了也好喝。'] } },
    { id: 'ouyecan', name: '欧冶残', title: '铁匠', model: 'npc_ouyecan', services: ['smith'], barksByAct: {
      1: ['喊大声点！', '东西没毛病，是人有毛病。', '炉子别靠太近，它认生。'],
      2: ['这铁比人诚实。', '喊大声点！', '九十九，一百。停。'],
      3: ['你昨夜不是来过？', '不用喊，我听得见了。', '一百零一……谁数的？'],
      4: ['火旺，进来烤。', '收一半，不能再少。'] } },
    { id: 'baizhi', name: '白芷', title: '丹师', model: 'npc_baizhi', services: ['alchemist'], barksByAct: {
      1: ['一日三服，饭后。', '没病别吃药。', '伸手。'],
      2: ['丙又跑了。', '这味不对。应该不对。', '伸手。'],
      3: ['敲门三下，我才开。', '米汤在炉上，别碰。', '伸手。'],
      4: ['今日无人抓药。很好。', '伸手。'] } },
    { id: 'qianbanxian', name: '钱半仙', title: '商人', model: 'npc_qianbanxian', services: ['merchant'], barksByAct: {
      1: ['开箱无悔，悔也无用。', '贵客印堂发亮！', '不赊账，我赶时间。'],
      2: ['清仓！东家要走了！', '棺材你要不要？八成新。', '开箱无悔，悔也无用。'],
      3: ['死过一回的人，讲信用。', '贵客昨夜手气真好。', '开箱无悔，悔也无用。'],
      4: ['天上地下，独此一家。', '可以赊账了，利息另算。'] } },
    { id: 'weidu', name: '魏渡', title: '渡口人', model: 'npc_weidu', services: ['waypoint'], barksByAct: {
      1: ['踩稳。', '船不卖。', '四十。'],
      2: ['听见水声没有？', '踩稳。', '四十……四十。'],
      3: ['鞋湿了就对了。', '踩稳。', '四十一。'],
      4: ['水回来了。', '四十一，齐了。'] } },
    { id: 'hanshiqi', name: '韩十七', title: '捕快', model: 'npc_hanshiqi', services: ['bounty'], barksByAct: {
      1: ['按手印。', '公文今日又没人收。', '在逃的，迟早在案。'],
      2: ['领赏要签字。', '十七号，在。', '案子一件一件来。'],
      3: ['站住，我再点一遍。', '按手印。要热的。', '四十四……再点一遍。'],
      4: ['今日无案。', '柿子苗到了。'] } },
    { id: 'xiaoman', name: '小满', title: '看箱子的', model: 'npc_xiaoman', services: ['stash'], barksByAct: {
      1: ['我没打开。', '今天会下雨吗？', '你又带破烂回来啦。'],
      2: ['你的箱子会打嗝。', '十八今天也没长牙。', '今天会下雨吗？'],
      3: ['你是哪一个你？', '我闻一下。嗯，是你。', '箱子好好的，我也好好的。'],
      4: ['下雨啦！', '十八会翻身了！'] } },
    { id: 'asheng', name: '阿生', title: '拾金人', model: 'npc_villager', barks: ['别看我肚子。', '青瓦好，不漏。'] },
    { id: 'yapo', name: '哑婆', title: '敲钟人', model: 'npc_villager_old' },
    { id: 'suona', name: '唢呐手', title: '送葬人', model: 'npc_villager', barks: ['还有多远？', '这段我熟。'] },
    { id: 'villager', name: '井里的人', title: '荒祠村民', model: 'npc_villager' },
    { id: 'aheng', name: '阿蘅', title: '提灯的妇人', model: 'npc_aheng' },
    { id: 'last_guard', name: '末班', title: '北门天兵', model: 'heaven_remnant', barks: ['口令。', '换防的快到了。'] },
  ],
});
