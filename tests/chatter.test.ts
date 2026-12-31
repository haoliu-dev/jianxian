import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { bark } from '../src/sim/behaviors/monsters';
import { say, tickMiniboss } from '../src/sim/boss';
import { REPEAT } from '../src/sim/chatter';
import { Sim } from '../src/sim/sim';

const make = (): { s: Sim; heard: string[] } => { const s = new Sim(new EventBus(), 'talk'), heard: string[] = []; s.newHero('sword'); s.debug.noSpawn = s.debug.freezeAI = s.debug.god = true; s.enterArea('qingming_road'); s.bus.on('bark', (e) => heard.push(e.text)); return { s, heard }; };
describe('妖怪的嘴', () => {
  it('同一句三分钟内不说第二遍；说完了就闭嘴；三分钟后又能说', () => {
    const { s, heard } = make(), a = s.spawnMonster('mushroom_spirit', 0, 0);
    for (let i = 0; i < 17; i++) { bark(s, a, 'weasel_spurn'); s.time += 10; } expect(heard).toHaveLength(2); expect(new Set(heard).size).toBe(2);
    s.time += REPEAT; bark(s, a, 'weasel_spurn'); expect(heard).toHaveLength(3);
  });
  it('一只在说，别的不插嘴；头目说话时小怪也安静', () => {
    const { s, heard } = make(), a = s.spawnMonster('mushroom_spirit', 0, 0); bark(s, a, 'weasel_spurn'); bark(s, a, 'gang_rout'); s.combatT = 0; s.bus.emit('actor:aggro', { actor: 1, def: 'bandit_blade', tier: 'trash', pack: 1, x: 0, z: 0 }); expect(heard).toHaveLength(1);
    s.time += 10; say(s, a, ['我数到三，你们都别出声，听我说完。']); bark(s, a, 'gang_rout'); expect(heard).toHaveLength(1); s.time += 10; bark(s, a, 'gang_rout'); expect(heard).toHaveLength(2);
  });
  it('小头目的挑衅每句一场只说一次', () => {
    const { s } = make(), v = DB.voices.get('mb_lu')!, a = s.spawnMonster('mb_lu', s.player.x + 5, s.player.z), said: string[] = []; s.bus.on('voice', (e) => said.push(e.text)); a.ai!.mode = 'chase';
    for (let i = 0; i < 200; i++) { tickMiniboss(s, a); s.time += 1; for (const t of (s as unknown as { timers: { fn: () => void }[] }).timers.splice(0)) t.fn(); }
    for (const t of v.taunts!) expect(said.filter((x) => x === t), t).toHaveLength(1);
  });
  it('同一桩奇遇不连着两张图出', () => {
    const s = new Sim(new EventBus(), 'ev'); s.newHero('sword'); s.debug.freezeAI = s.debug.god = true; let last: string[] = [], n = 0; const A = ['qingming_road', 'huangci_village', 'zhenhun_tomb', 'xuezhu_sea', 'chenshui_city'];
    for (let i = 0; i < 15; i++) { s.enterArea(A[(i * 2) % 5]!, 100 + i); const now = (s.world.ev as unknown as { list: { def: { id: string } }[] }).list.map((e) => e.def.id); if (!now.length) continue; for (const k of now) expect(last).not.toContain(k); last = now; n++; } expect(n).toBeGreaterThan(8);
  });
});
