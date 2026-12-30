import type { ClassId } from '../../src/data/types';
import { DB } from '../../src/data/registry';
import { Bot } from '../../src/sim/bot';
import { SLOT } from '../../src/sim/hero';
import { fighter } from './class_compare';

/** 五键节奏：同级宝品机器人连清怪群。报 势满间隔(交战秒)、每键每分钟按几次、各键伤害占比。 */
const CN = ['普攻', '范围', '护身', '绝技', '身法'];
export default function main(a: string[]): void {
  const n = Number(a[0] ?? 3), lvs = (a[1] ?? '10,25,60').split(',').map(Number);
  for (const lv of lvs) for (const cls of ['sword', 'talisman', 'monk'] as ClassId[]) {
    const fill: number[] = [], use = [0, 0, 0, 0, 0], dmg = [0, 0, 0, 0, 0]; let other = 0, sec = 0, lost = 0;
    for (let k = 0; k < n; k++) {
      const s = fighter(cls, lv, k * 17 + 5), p = s.player, b = new Bot(); b.autoEquip = false; let eng = 0, from = 0, full = 0; const slot = (id: string): number => { const d = DB.skills.get(id); return d ? SLOT[d.category] : -1; };
      s.bus.on('player:momentum', (e) => { if (e.filled) { fill.push(eng - from); full = eng; } else if (e.delta < 0) { lost += eng - full; from = eng; } }); s.bus.on('skill:cast', (e) => { const i = e.kind === 'player' ? slot(e.skill) : -1; if (i >= 0) use[i]!++; }); s.bus.on('hit', (e) => { if (!e.byPlayer) return; const i = slot(e.skill); if (i >= 0) dmg[i]! += e.amount; else other += e.amount; });
      const hx = p.x, hz = p.z; for (let w = 0; w < 8; w++) { p.life = p.maxLife; p.teleport(hx, hz); for (let i = 0; i < 12; i++) { const r = 5 + (i % 5) * 0.7; const m = s.spawnMonster(i % 6 === 5 ? 'dummy_archer' : 'walking_corpse', hx + Math.cos(i * 2.4) * r, hz + Math.sin(i * 2.4) * r, { level: lv, ...(i === 0 && w % 2 ? { tier: 'gold' as const } : {}) }); s.wake(m); m.noLoot = true; }
        for (let t = 0; t < 3600 && s.actors.some((m) => !m.good && !m.dead); t++) { s.step(b.next(s)); eng += 1 / 60; if (p.life < p.maxLife * 0.4) p.life = p.maxLife; } for (const m of [...s.actors]) if (m !== p && !m.good) s.despawn(m); } sec += eng;
    }
    const D = dmg.reduce((x, y) => x + y, other); fill.sort((x, y) => x - y); console.log(`${lv} 级 ${cls.padEnd(9)} 势满 中位 ${(fill[fill.length >> 1] ?? 0).toFixed(1)}s (${(fill[0] ?? 0).toFixed(1)}–${(fill.at(-1) ?? 0).toFixed(1)}, ${fill.length} 次, 满后闲置 ${(lost / Math.max(1, use[3]!)).toFixed(1)}s) | ` + CN.map((c, i) => `${c} ${((use[i]! / sec) * 60).toFixed(0)}/分 ${((dmg[i]! / D) * 100).toFixed(0)}%`).join(' · ') + ` · 其他 ${((other / D) * 100).toFixed(0)}%`);
  }
}
