import { describe, expect, it } from 'vitest';
import { DB } from '../src/data/registry';
import { CLASS_IDS } from '../src/data/types';

const MONSTERS = 'bandit_blade weasel_spirit mushroom_spirit boar_brute paper_doll lantern_spirit terracotta_guard stone_guardian bamboo_fiend snake_archer gold_toad crab_general moth_spirit koi_spirit snow_ape crane_swordsman heaven_remnant mirror_spirit fallen_immortal heaven_colossus'.split(' ');
const BOSSES = ['boss_corpse_immortal', 'boss_nine_infant', 'boss_wuxiang'];
const AREAS = ['qingming_road', 'huangci_village', 'zhenhun_tomb', 'xuezhu_sea', 'chenshui_city', 'gumu_nest', 'duantian_ridge', 'tiangong_ruin', 'siming_hall'];
const TOWN = 'qixia_town', TOWNSFOLK = ['wumu', 'ouyecan', 'baizhi', 'qianbanxian', 'weidu', 'hanshiqi', 'xiaoman'];
const mon = new Set([...MONSTERS, ...BOSSES]), area = new Set([...AREAS, TOWN]);
const D = [...DB.dialogues.values()], Q = [...DB.quests.values()], L = [...DB.lore.values()], E = [...DB.events.values()], V = [...DB.voices.values()], C = [...DB.cinematics.values()];
const main = Q.filter((q) => q.kind === 'main');
const flags = new Set(D.flatMap((d) => d.choices ?? []).flatMap((c) => (c.action?.startsWith('flag:') ? [c.action.slice(5)] : [])));
/** 刷怪串；事件里允许 any/blue/gold。 */
const spawn = (s: string, w: string, ev = false): void => { for (const p of s.split(',')) { const [id, n] = p.split(':'); expect(mon.has(id!) || (ev && ['any', 'blue', 'gold'].includes(id!)), `${w}: ${p}`).toBe(true); expect(Number(n), `${w}: ${p}`).toBeGreaterThan(0); } };
const voiceText = (v: (typeof V)[number]): string[] => [...v.intro, ...Object.values(v.introByClass ?? {}).flat(), ...Object.values(v.phases ?? {}).flat(), ...(v.taunts ?? []), ...(v.win ?? []), ...(v.end ?? [])];

describe('剧情：引用', () => {
  it('任务', () => {
    for (const q of Q) {
      expect(q.steps.length, q.id).toBeGreaterThan(0); if (q.next) expect(DB.quests.has(q.next), q.id).toBe(true); for (const r of q.requires ?? []) expect(DB.quests.has(r), q.id + r).toBe(true);
      q.steps.forEach((s, i) => {
        const w = `${q.id}#${i}`; if (s.area) expect(area.has(s.area), w + s.area).toBe(true); for (const d of [s.dialogue, s.onStart?.dialogue, s.onDone?.dialogue]) if (d) expect(DB.dialogues.has(d), w + d).toBe(true);
        if (['talk', 'choice'].includes(s.kind)) { expect(s.dialogue, w).toBeTruthy(); expect(DB.npcs.has(s.target), w).toBe(true); } if (s.kind === 'choice') expect(DB.dialogues.get(s.dialogue!)!.choices?.length, w).toBeGreaterThan(0);
        if (s.kind === 'kill') expect(s.target === 'any' || mon.has(s.target), w + s.target).toBe(true); if (s.kind === 'chase') expect(mon.has(s.target), w).toBe(true); if (s.kind === 'boss') expect(BOSSES).toContain(s.target); if (s.kind === 'reach') expect(area.has(s.target), w).toBe(true);
        if (['defend', 'survive', 'chase'].includes(s.kind)) expect(s.time, w).toBeGreaterThan(0); if (['defend', 'survive', 'escort'].includes(s.kind)) expect(s.waves, w).toBeTruthy();
        if (['collect', 'interact', 'track'].includes(s.kind)) { expect(s.count, w).toBeGreaterThan(0); expect(s.label, w).toBeTruthy(); } if (s.kind === 'collect') { expect(mon.has(s.drop!.from), w).toBe(true); }
        if (s.voice) expect(DB.voices.has(s.voice), w + s.voice).toBe(true); if (s.waves) spawn(s.waves.spawn, w); if (s.fail?.spawn) spawn(s.fail.spawn, w); if (s.onStart?.spawn) spawn(s.onStart.spawn, w);
        if (s.kind === 'puzzle') { const h = DB.lore.get(s.hint!)!; expect(h, w).toBeTruthy(); expect(h.area, w).toBe(s.area); let at = -1; for (const o of s.order!) { const k = h.text.indexOf(o === '生' ? '末生' : o, at + 1); expect(k, `${w} 残碑未按次序写出 ${o}`).toBeGreaterThan(at); at = k; } } else if (s.hint) expect(DB.lore.has(s.hint), w).toBe(true);
      });
    }
  });
  it('主线成链，九区俱全，目标多样', () => {
    const seen: string[] = []; for (let q = DB.quests.get('m1_1'); q; q = q.next ? DB.quests.get(q.next) : undefined) { expect(seen).not.toContain(q.id); seen.push(q.id); }
    expect(seen).toHaveLength(main.length); for (const a of AREAS) { const q = main.find((k) => k.steps.some((s) => s.area === a))!; expect(q, a).toBeTruthy(); expect(new Set(q.steps.map((s) => s.kind)).size, a).toBeGreaterThanOrEqual(3); }
    expect(new Set(main.flatMap((q) => q.steps.map((s) => s.kind))).size).toBeGreaterThanOrEqual(12); for (const a of [1, 2, 3]) expect(main.filter((q) => q.act === a && q.steps.some((s) => s.kind === 'boss'))).toHaveLength(1);
  });
  it('对白：说话人、跳转、条件都存在，脚本对白都有人用', () => {
    const used = new Set(Q.flatMap((q) => q.steps.flatMap((s) => [s.dialogue, s.onStart?.dialogue, s.onDone?.dialogue]))); for (const d of D) for (const c of d.choices ?? []) used.add(c.goto);
    for (const d of D) {
      expect(DB.npcs.has(d.npc) || d.npc === 'narrator', d.id + d.npc).toBe(true); for (const l of d.lines) expect(DB.npcs.has(l.who) || ['hero', 'narrator'].includes(l.who), d.id + l.who).toBe(true);
      for (const c of d.choices ?? []) { if (c.goto) expect(DB.dialogues.has(c.goto), d.id + c.goto).toBe(true); if (c.action?.startsWith('spawn:')) spawn(c.action.slice(6), d.id); else if (c.action) expect(c.action, d.id).toMatch(/^flag:\w+$/); }
      const w = d.when; if (w?.flag) expect(flags.has(w.flag), d.id + w.flag).toBe(true); if (w?.seen) expect(DB.dialogues.has(w.seen), d.id).toBe(true); for (const q of [w?.questDone, w?.questActive]) if (q) expect(DB.quests.has(q), d.id + q).toBe(true);
      if (d.onEnd?.startQuest) expect(DB.quests.get(d.onEnd.startQuest)?.kind, d.id).toBe('side'); if (d.kind === 'scripted') expect(used.has(d.id), `无人使用 ${d.id}`).toBe(true);
    }
    for (const q of Q.filter((k) => k.kind === 'side')) expect(D.some((d) => d.onEnd?.startQuest === q.id), `${q.id} 无人发布`).toBe(true);
  });
  it('事件、成就、台词、残碑、图鉴、区域', () => {
    for (const e of E) { for (const a of e.areas ?? []) expect(area.has(a), e.id).toBe(true); for (const [k, v] of Object.entries(e.params ?? {})) { if (typeof v === 'string' && v.includes(':')) spawn(v, `${e.id}.${k}`, true); if (['npc', 'captive'].includes(k)) expect(DB.npcs.has(String(v)), e.id + v).toBe(true); if (k === 'monster') expect(mon.has(String(v)), e.id).toBe(true); } expect(e.lines, e.id).toBeTruthy(); if (e.time) expect(e.lines!.fail, e.id).toBeTruthy(); }
    for (const a of DB.achievements.values()) { const [k, v] = a.stat.split(':'); if (!v) continue; if (k === 'kill') expect(mon.has(v), a.id).toBe(true); if (k === 'quest') expect(DB.quests.has(v), a.id).toBe(true); if (k === 'flag') expect(flags.has(v), a.id).toBe(true); if (k === 'event') expect(DB.events.has(v), a.id).toBe(true); }
    expect(DB.achievements.get('ach_lore2')!.goal).toBe(L.length);
    for (const b of BOSSES) { const v = DB.voices.get(b)!; expect(v.phases?.[1]?.length && v.phases[2]?.length && v.end?.length, b).toBeTruthy(); } for (const c of CLASS_IDS) expect(DB.voices.has('heart_' + c)).toBe(true); for (const l of [10, 20, 30, 40, 50, 60]) expect(DB.voices.has('trial_' + l)).toBe(true);
    for (const l of L) expect(area.has(l.area!), l.id).toBe(true); for (const id of area) { expect(DB.areaTexts.has(id), id).toBe(true); expect(L.some((l) => l.area === id), id).toBe(true); } expect([...DB.bestiary.keys()].sort()).toEqual([...mon].sort());
    for (const a of DB.areas.values()) { const t = DB.areaTexts.get(a.id); if (t) expect(a.name).toBe(t.name); }
    for (const f of flags) if (f.startsWith('ending_')) expect(DB.cinematics.get(f)?.kind).toBe('ending');
  });
});

describe('剧情：分量与文字', () => {
  it('数量达标', () => {
    for (const n of TOWNSFOLK) { for (const act of [1, 2, 3]) expect(D.filter((d) => d.npc === n && d.when?.act === act && d.kind !== 'scripted' && !d.when.cls && !d.when.flag && !d.onEnd).length, `${n} 幕${act}`).toBeGreaterThanOrEqual(3); for (const c of CLASS_IDS) expect(D.some((d) => d.npc === n && d.when?.cls === c), n + c).toBe(true); }
    expect(L.length).toBeGreaterThanOrEqual(24); expect(E.length).toBeGreaterThanOrEqual(4); expect(Q.filter((q) => q.kind === 'bounty').length).toBeGreaterThanOrEqual(20); expect(DB.achievements.size).toBeGreaterThanOrEqual(40); expect(DB.tips.size).toBeGreaterThanOrEqual(30); expect(C.filter((c) => c.kind === 'ending')).toHaveLength(3);
  });
  const texts: [string, string, number][] = [
    ...D.flatMap((d) => [...d.lines.map((l, i): [string, string, number] => [`${d.id}.${i}`, l.text, 60]), ...(d.choices ?? []).map((c, i): [string, string, number] => [`${d.id}?${i}`, c.text, 20])]),
    ...Q.flatMap((q) => [[q.id, q.desc, 40] as [string, string, number], ...q.steps.flatMap((s, i): [string, string, number][] => [[`${q.id}#${i}`, s.text, 20], ...(s.fail ? [[`${q.id}#${i}!`, s.fail.text, 36] as [string, string, number]] : [])])]),
    ...L.map((l): [string, string, number] => [l.id, l.text, 110]), ...E.flatMap((e) => [[e.id, e.desc, 40] as [string, string, number], ...Object.entries(e.lines ?? {}).map(([k, v]): [string, string, number] => [`${e.id}.${k}`, v, 30])]),
    ...C.flatMap((c) => c.lines.map((l, i): [string, string, number] => [`${c.id}.${i}`, l.text, 36])), ...V.flatMap((v) => voiceText(v).map((t, i): [string, string, number] => [`${v.id}.${i}`, t, 32])),
    ...[...DB.tips.values()].map((t): [string, string, number] => [t.id, t.text, 36]), ...[...DB.bestiary.values()].flatMap((b): [string, string, number][] => [[b.id, b.text, 60], [b.id + '?', b.hint, 36]]), ...[...DB.areaTexts.values()].map((a): [string, string, number] => [a.id, a.first, 24]),
  ];
  it('长度上限', () => { for (const [w, t, n] of texts) { expect(t.trim(), w).toBeTruthy(); expect([...t].length, `${w}「${t}」`).toBeLessThanOrEqual(n); } });
  it('字幕时长够读，开场约十五秒', () => { for (const c of C) for (const l of c.lines) expect([...l.text].length / l.hold, l.text).toBeLessThanOrEqual(11); for (const k of CLASS_IDS) { const t = DB.cinematics.get('opening')!.lines.filter((l) => !l.cls || l.cls === k).reduce((s, l) => s + l.hold, 0); expect(t).toBeGreaterThan(13); expect(t).toBeLessThan(18); } });
  it('无重复句、无半角标点、无网文腔', () => {
    const seen = new Map<string, string>(); const allow = /^flag:|^「(灯在|不记得了)。」$/;
    for (const [w, t] of texts) { if ([...t].length > 6 && !allow.test(t)) { expect(seen.get(t), `重复：${t} ${w}`).toBeUndefined(); seen.set(t, w); } expect(t, w).not.toMatch(/[",;!?]|\.{2,}|undefined|TODO/); expect(t, w).not.toMatch(/命运|宿命|黑暗|恐怖如斯|蝼蚁|逆天|苍生|无尽|深渊|宛如|仿佛/); expect(t, `${w} 西式怪物/旧名单`).not.toMatch(/僵尸|行尸|饿鬼|骷髅|阴兵|尸爆|食尸|恶魔|无面者|雷鸦|血蝠|药剂|材料/); }
  });
});
