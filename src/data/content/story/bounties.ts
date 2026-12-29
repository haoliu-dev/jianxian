import { defineContent, type QuestDef, type QuestStep } from '../../types';
/** 韩十七的悬赏簿：每轮抽 5 张。desc 是她写的案由。 */
const b = (id: string, name: string, act: 1 | 2 | 3, desc: string, steps: QuestStep[], xp = 0.12, gold = 15): QuestDef => ({ id, name, kind: 'bounty', act, desc, steps, rewards: { xp, gold, scaled: true } });
const kill = (target: string, area: string, count: number, text: string, x: Partial<QuestStep> = {}): QuestStep => ({ kind: 'kill', target, area, count, text, ...x });
const mini = (target: string, area: string, name: string): QuestStep => ({ kind: 'kill', target, area, count: 1, tier: 'miniboss', name, text: `缉拿${name}` });
export default defineContent({
  quests: [
    b('b_bandit', '占道收费', 1, '山贼一伙，于山口收取过路钱，不给收据。', [kill('bandit_blade', 'qingming_road', 35, '驱散山贼')]),
    b('b_weasel', '强讨口封', 1, '黄鼠狼多名，拦路问人自己像不像仙。答不像的，熏。', [kill('weasel_spirit', 'qingming_road', 18, '劝返黄大仙')]),
    b('b_mushroom', '误食', 1, '山菇精控告茶农踩踏其家眷。茶农控告其吐孢子。各打五十。', [kill('mushroom_spirit', 'qingming_road', 20, '打山菇精五十')]),
    b('b_boar', '拱墙', 1, '野猪精一头，拱倒衙门西墙。墙是我自己砌的。', [mini('boar_brute', 'qingming_road', '拱墙的')], 0.15),
    b('b_doll', '逃税', 1, '纸扎人一批，未缴冥税，流窜村中。', [kill('paper_doll', 'huangci_village', 40, '焚毁纸扎人')]),
    b('b_lantern', '火烛', 1, '灯笼妖夜间串门，已烧柴房三间。秋燥，从速。', [kill('lantern_spirit', 'huangci_village', 20, '扑灭灯笼妖')]),
    b('b_well', '守井', 1, '全村就剩这口井还甜。纸人要跳，拦住，别把水泡糊了。', [{ kind: 'defend', target: 'village_well', area: 'huangci_village', time: 60, label: '水井', prop: 'well', text: '守住水井', waves: { spawn: 'paper_doll:8,lantern_spirit:1', every: 11 } }], 0.15),
    b('b_guard', '冒领军饷', 1, '陶俑一队，从未上阵，按月领饷，累计九百年。', [kill('terracotta_guard', 'zhenhun_tomb', 18, '清点陶俑')]),
    b('b_beast', '石兽伤人', 1, '镇墓石兽离座。家属称其平日老实。', [mini('stone_guardian', 'zhenhun_tomb', '老实')], 0.15),
    b('b_ge', '重审葛玄同', 1, '犯人再次出现，声称上回伏法的是他的壳。', [{ kind: 'boss', target: 'boss_corpse_immortal', area: 'zhenhun_tomb', text: '再办一次葛玄同' }], 0.22, 40),
    b('b_bamboo', '竹子越界', 2, '竹林昨夜南移二里，踩坏菜地。菜主是我。', [kill('bamboo_fiend', 'xuezhu_sea', 22, '把竹妖打回去')]),
    b('b_thread', '寻人', 2, '有人沿竹海系红线寻兄，未归。取回线头，给家里一个说法。', [{ kind: 'track', target: 'red_thread', area: 'xuezhu_sea', count: 5, label: '红线', text: '取回红线' }], 0.13),
    b('b_moth', '扑灯', 2, '灯蛾妖夜夜扑灯。白大夫三天没睡，药抓错了一回。', [kill('moth_spirit', 'chenshui_city', 45, '清理灯蛾妖')]),
    b('b_koi', '许愿不灵', 2, '苦主三十年前投铜钱一枚，求子。至今未得，要求退钱。', [kill('koi_spirit', 'chenshui_city', 20, '找锦鲤退钱')]),
    b('b_crab', '自封官职', 2, '蟹一只，自称将军，征用码头。查无此人，查无此衔。', [mini('crab_general', 'chenshui_city', '查无此衔')], 0.15),
    b('b_toad', '假币', 2, '金蟾吐钱，花出去三日化水。钱半仙收了一箱。', [kill('gold_toad', 'chenshui_city', 12, '收缴金蟾')]),
    b('b_nine', '夜啼', 2, '有妇人携九婴夜间喧哗。属实。屡劝不止。', [{ kind: 'boss', target: 'boss_nine_infant', area: 'gumu_nest', text: '再哄一次九婴蛊母' }], 0.22, 40),
    b('b_ape', '雪人', 3, '孩童报案，称堆的雪人自己走了。追回，不必完整。', [kill('snow_ape', 'duantian_ridge', 15, '追回雪猿')]),
    b('b_crane', '偷钥匙', 3, '白鹤窃取全镇钥匙。韩某昨夜翻墙回家。', [{ kind: 'chase', target: 'crane_swordsman', area: 'duantian_ridge', time: 45, name: '惯偷', text: '追回钥匙' }], 0.14),
    b('b_armor', '遣散', 3, '天兵残部三百年未领遣散文书。文书在此，烦请送达。', [kill('heaven_remnant', 'tiangong_ruin', 24, '遣散天兵')]),
    b('b_giant', '门神', 3, '巨灵守门，门已无存。劝其离岗，劝不动则拆。', [mini('heaven_colossus', 'tiangong_ruin', '不下班的')], 0.15),
    b('b_immortal', '高空抛物', 3, '坠仙屡次从天上掉下来，砸坏屋顶四处。', [kill('fallen_immortal', 'tiangong_ruin', 12, '清理坠仙')]),
    b('b_mirror', '冒名', 3, '铜镜妖冒领户籍。凡手印冰凉者，一概注销。', [kill('mirror_spirit', 'siming_hall', 16, '注销铜镜妖')]),
    b('b_wuxiang', '身份不明', 3, '死者一名，反复死亡，姓名不详。', [{ kind: 'boss', target: 'boss_wuxiang', area: 'siming_hall', text: '再去问一次它的名字' }], 0.25, 50),
    b('b_elite', '挂号的', 3, '近来凶徒多有名号，不好记。凡有名号者，五名。', [{ kind: 'kill', target: 'any', count: 5, tier: 'gold', text: '击杀任意首领精英' }], 0.18, 25),
  ],
});
