import { defineContent, type AchievementDef } from '../../types';
const a = (id: string, name: string, desc: string, stat: string, goal: number, points = 10, hidden = false): AchievementDef => ({ id: 'ach_' + id, name, desc, stat, goal, points, ...(hidden ? { hidden } : {}) });
/** 成就。stat 键的含义与埋点见 docs/STORY.md §7。 */
export default defineContent({
  achievements: [
    a('kill1', '开张', '击杀 100 名敌人', 'kills', 100, 5), a('kill2', '生意兴隆', '击杀 2000 名敌人', 'kills', 2000), a('kill3', '供不应求', '击杀 20000 名敌人', 'kills', 20000, 30),
    a('elite1', '有名有姓', '击杀 20 名精英', 'elites', 20), a('elite2', '点名', '击杀 300 名精英', 'elites', 300, 20),
    a('streak1', '收不住手', '连斩达到 50', 'streak_best', 50), a('streak2', '开闸', '连斩达到 200', 'streak_best', 200, 20),
    a('chest', '手欠', '打开 100 只箱子', 'chests', 100), a('break', '碎碎平安', '打碎 500 件坛坛罐罐', 'breaks', 500), a('shrine', '有求必应', '使用 50 次祭坛', 'shrines', 50),
    a('gold', '压弯扁担', '累计获得 100000 灵石', 'gold', 100000, 20), a('leg1', '头一件', '获得第一件仙器', 'legendary', 1, 5), a('leg2', '仙器满屋', '获得 50 件仙器', 'legendary', 50, 20),
    a('death1', '熟门熟路', '死亡 10 次', 'deaths', 10, 5), a('death2', '勾魂的都认得你', '死亡 50 次', 'deaths', 50, 10, true),
    a('bandit', '剿匪', '击退 300 名山贼刀手', 'kill:bandit_blade', 300), a('doll', '付之一炬', '击杀 500 名纸扎人', 'kill:paper_doll', 500), a('weasel', '像仙', '击败 100 只黄大仙', 'kill:weasel_spirit', 100), a('mirror', '认脸', '击碎 200 面铜镜妖', 'kill:mirror_spirit', 200, 15),
    a('ge', '早说啊', '了结葛玄同', 'kill:boss_corpse_immortal', 1, 15), a('nine', '哄睡', '了结九婴蛊母', 'kill:boss_nine_infant', 1, 15), a('wuxiang', '你叫什么', '了结无相', 'kill:boss_wuxiang', 1, 30),
    a('end_fire', '三千六百零二', '以续火作结', 'flag:ending_fire', 1, 20, true), a('end_names', '还名', '以还名作结', 'flag:ending_names', 1, 20, true), a('end_crown', '无名氏', '以戴冠作结', 'flag:ending_crown', 1, 20, true),
    a('lv30', '半山腰', '达到 30 级', 'level', 30), a('lv60', '到顶了', '达到 60 级', 'level', 60, 30), a('realm1', '头一道雷', '渡过第一次天劫', 'realm', 1), a('realm6', '劫后余生', '渡过全部天劫', 'realm', 6, 30),
    a('trial_fail', '改日再来', '渡劫失败一次', 'trial_fail', 1, 5, true), a('demon_bolt', '借刀', '用天劫落雷劈中心魔 5 次', 'demon_bolt', 5, 15),
    a('lore1', '识字', '读过 10 篇残碑遗书', 'lore', 10), a('lore2', '收尸兼收信', '读过全部残碑遗书', 'lore', 38, 20),
    a('lamp', '业余点灯', '替无目点亮三盏灯', 'quest:s_lamp', 1), a('nail', '三分二厘', '找回断钉', 'quest:s_nail', 1), a('coat', '一滴一滴', '给小满做成油纸衣', 'quest:s_coat', 1), a('pier', '四十一', '把船牌挂回码头', 'quest:s_wei', 1), a('sixteen', '销号', '找回陆十六的腰牌', 'quest:s_sixteen', 1), a('extra', '四十三口', '销掉多出来的那一口', 'quest:s_extra', 1),
    a('asheng', '青瓦', '把阿生活着送回镇上', 'flag:asheng_saved', 1, 10, true), a('password', '头一个', '答对北门口令', 'flag:guard_password', 1),
    a('event1', '爱管闲事', '完成 10 次随机事件', 'events', 10), a('event2', '闲事管尽', '完成 60 次随机事件', 'events', 60, 20), a('thief', '物归原主', '追上 10 只搬财小鬼', 'event:ev_thief', 10, 15),
    a('bounty1', '临时工', '完成 5 张悬赏', 'bounties', 5), a('bounty2', '第十八号', '完成 100 张悬赏', 'bounties', 100, 20),
    a('rift1', '往下走', '走通一次烬渊秘境', 'rifts', 1), a('rift20', '不见底', '大秘境到达第 20 层', 'grift_best', 20, 20), a('rift50', '没人上来说', '大秘境到达第 50 层', 'grift_best', 50, 40),
    a('gamble', '押了半个仙', '在钱半仙处开箱 100 次', 'gambles', 100), a('socket', '镶金嵌玉', '镶嵌 20 次宝石', 'sockets', 20), a('extract', '入录', '向万宝录提取 10 种仙器能力', 'extracts', 10, 20),
  ],
});
