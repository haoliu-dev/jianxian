import { defineContent, type QuestDef, type QuestStep } from '../../types';
/** 韩十七的悬赏簿：每轮抽 5 张。desc 是她写的案由。 */
const b = (id: string, name: string, act: 1 | 2 | 3, desc: string, steps: QuestStep[], xp = 0.12, gold = 15): QuestDef => ({ id, name, kind: 'bounty', act, desc, steps, rewards: { xp, gold, scaled: true } });
const kill = (target: string, area: string, count: number, text: string, x: Partial<QuestStep> = {}): QuestStep => ({ kind: 'kill', target, area, count, text, ...x });
const mini = (target: string, area: string, name: string): QuestStep => ({ kind: 'kill', target, area, count: 1, tier: 'miniboss', name, text: `缉拿${name}` });
export default defineContent({
  quests: [
    b('b_corpse', '夜游', 1, '死者三十余名，未经许可，夜间在官道行走。', [kill('walking_corpse', 'qingming_road', 35, '劝返行尸')]),
    b('b_doll', '逃税', 1, '纸扎人一批，未缴冥税，流窜山道。', [kill('paper_doll', 'qingming_road', 40, '焚毁纸扎人')]),
    b('b_gourd', '偷油贼', 1, '某纸扎人背灯油两桶在逃。物证易燃，小心。', [mini('paper_doll', 'huangci_village', '两桶油')], 0.14, 20),
    b('b_ghost', '抢食', 1, '饿鬼聚众抢夺供品。供品已吃完，正在吃供桌。', [kill('hungry_ghost', 'huangci_village', 25, '驱散饿鬼')]),
    b('b_well', '捂井', 1, '村中水井遭人投物。投的是人。守井一刻，待其沉底。', [{ kind: 'defend', target: 'village_well', area: 'huangci_village', time: 60, label: '水井', prop: 'well', text: '守住水井', waves: { spawn: 'walking_corpse:6,bloat_corpse:1', every: 11 } }], 0.15),
    b('b_spear', '冒领军饷', 1, '阴兵一队，阵亡后仍按月领饷，累计九十年。', [kill('yin_spearman', 'zhenhun_tomb', 18, '清点阴兵')]),
    b('b_beast', '石兽伤人', 1, '镇墓兽离座。家属称其平日老实。', [mini('tomb_beast', 'zhenhun_tomb', '老实')], 0.15),
    b('b_ge', '重审葛玄同', 1, '犯人于烬渊中再次出现，声称上次不算。', [{ kind: 'boss', target: 'boss_corpse_immortal', area: 'zhenhun_tomb', text: '再办一次葛玄同' }], 0.22, 40),
    b('b_bamboo', '竹子越界', 2, '竹林昨夜南移二里，踩坏菜地。菜主是我。', [kill('bamboo_fiend', 'xuezhu_sea', 22, '把竹妖打回去')]),
    b('b_bat', '噪声', 2, '血蝠成群，彻夜不止。白大夫三天没睡，药抓错了一回。', [kill('blood_bat', 'xuezhu_sea', 45, '清理血蝠')]),
    b('b_thread', '寻人', 2, '有人沿竹海系红线寻兄，未归。取回线头，给家里一个说法。', [{ kind: 'track', target: 'red_thread', area: 'xuezhu_sea', count: 5, label: '红线', text: '取回红线' }], 0.13),
    b('b_shaman', '无照行医', 2, '巫蛊师以汤药换活人。汤里没有姜，与招牌不符。', [mini('gu_shaman', 'xuezhu_sea', '汤先生')], 0.15),
    b('b_drown', '拉客', 2, '水鬼在码头强行拉客。船早没有了。', [kill('drowned', 'chenshui_city', 24, '驱散水鬼')]),
    b('b_snake', '占道设宴', 2, '蛇女多名，于城中大路摆酒，客人未见离席。', [kill('snake_archer', 'chenshui_city', 14, '散席')]),
    b('b_puppet', '力士寻主', 2, '傀儡力士丢了主人，见人就问，问法是用拳头。', [mini('puppet_brute', 'chenshui_city', '找爹的')], 0.15),
    b('b_nine', '夜啼', 2, '有妇人携九婴夜间喧哗。属实。屡劝不止。', [{ kind: 'boss', target: 'boss_nine_infant', area: 'gumu_nest', text: '再哄一次九婴蛊母' }], 0.22, 40),
    b('b_ape', '雪人', 3, '孩童报案，称堆的雪人自己走了。追回，不必完整。', [kill('snow_ape', 'duantian_ridge', 15, '追回雪魈')]),
    b('b_crow', '偷钥匙', 3, '雷鸦窃取全镇钥匙。韩某昨夜翻墙回家。', [{ kind: 'chase', target: 'thunder_crow', area: 'duantian_ridge', time: 45, name: '惯偷', text: '追回钥匙' }], 0.14),
    b('b_guard', '遣散', 3, '天兵残部三百年未领遣散文书。文书在此，烦请送达。', [kill('heaven_remnant', 'tiangong_ruin', 24, '遣散天兵')]),
    b('b_giant', '门神', 3, '巨灵守门，门已无存。劝其离岗，劝不动则拆。', [mini('heaven_colossus', 'tiangong_ruin', '不下班的')], 0.15),
    b('b_immortal', '高空抛物', 3, '坠仙屡次从天上掉下来，砸坏屋顶四处。', [kill('fallen_immortal', 'tiangong_ruin', 12, '清理坠仙')]),
    b('b_faceless', '冒名', 3, '无面者冒领户籍。凡手印冰凉者，一概注销。', [kill('faceless', 'siming_hall', 16, '注销无面者')]),
    b('b_wuxiang', '身份不明', 3, '死者一名，反复死亡，姓名不详。', [{ kind: 'boss', target: 'boss_wuxiang', area: 'siming_hall', text: '再去问一次它的名字' }], 0.25, 50),
    b('b_elite', '挂号的', 3, '近来凶徒多有名号，不好记。凡有名号者，五名。', [{ kind: 'kill', target: 'any', count: 5, tier: 'gold', text: '击杀任意首领精英' }], 0.18, 25),
  ],
});
