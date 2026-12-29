import { defineContent } from '../../types';
/** 随机事件，四种。script 为 sim/behaviors 的事件脚本 id，params 语义见 docs/STORY.md §6。奖励均按角色等级缩放。 */
const R = (xp: number, gold: number, chest?: 'common' | 'rich' | 'cursed') => ({ xp, gold, scaled: true as const, ...(chest ? { chest } : {}) });
export default defineContent({
  events: [
    { id: 'ev_vigil', name: '守一炷香', kind: 'defend', script: 'ev_defend', desc: '土地庙前最后一炷香。香不断，土地公就还当值。',
      params: { object: 'incense', radius: 7, life: 10, wave: 'any:9', every: 9 }, time: 60, areas: ['qingming_road', 'huangci_village', 'zhenhun_tomb'], rewards: R(0.2, 10, 'rich'),
      lines: { offer: '牌位上贴着条子：外出，香灭前回。', start: '香头亮了一下。', success: '香烧完了。牌位自己转了个身，坐正了。', fail: '条子上的字变了：不回了。' } },
    { id: 'ev_sealed', name: '贴封条的箱子', kind: 'cursed_chest', script: 'ev_cursed_chest', desc: '封条上写着「勿开」。落款的人已经开过了。',
      params: { waves: 4, wave: 'any:8', every: 8, bonusKills: 26 }, time: 45, rewards: R(0.22, 20, 'cursed'),
      lines: { offer: '封条：勿开。', start: '封条背面还有一行：说了勿开。', success: '箱子叹了口气，松了口。', fail: '箱子合上了。它不高兴。' } },
    { id: 'ev_altar', name: '借寿坛', kind: 'altar', script: 'ev_altar', desc: '献出三成气血，换一段时间的力气。坛上有借据，没有还据。',
      params: { cost: 0.3, buff: 'random_shrine', duration: 60, elite: 1 }, rewards: R(0.05, 0),
      lines: { offer: '坛上刻着：可借，不赊。', success: '你听见有人在旁边落了一笔账。' } },
    { id: 'ev_thief', name: '搬财小鬼', kind: 'chase', script: 'ev_thief', desc: '背着口袋，见人就跑。打一下，漏一把。',
      params: { model: 'paper_doll', speed: 6.4, life: 14, dropEvery: 0.08, portalAt: 22 }, time: 22, rewards: R(0.12, 40),
      lines: { offer: '口袋比它人还大，里头叮当响。', start: '它看见你看见它了。', success: '口袋破了。它抱着破口袋，很伤心。', fail: '它钻回地里，伸出手把鞋也拿走了。' } },
  ],
});
