import { writeFileSync, readFileSync } from 'node:fs';
import { DB } from '../../src/data/registry';
/** 由真实技能表重写 docs/SKILL_IDS.md 的第 2–4 节，免得数字与文档脱节。 */
export default function main(): void {
  const CAT: Record<string, string> = { primary: '普攻', core: '范围', guard: '护身', ultimate: '绝技', mobility: '身法' }, HEAD = { talisman: '## 2. 符修 · 太乙符箓门（灵力 200，每秒回 14）', monk: '## 3. 体修 · 不动金刚寺外门（血怒 100，脱战衰减，受击与攻击获得）', sword: '## 4. 剑修 · 凌霄剑宗（剑意 100）' };
  let o = '';
  for (const [cls, h] of Object.entries(HEAD)) {
    o += `${h}\n\n`; const l = [...DB.skills.values()].filter((s) => s.cls === cls).sort((a, b) => a.unlock - b.unlock);
    for (const s of l) {
      const c = [s.cost ? `耗 ${s.cost}` : '', s.gain ? `得 ${s.gain}` : '', s.cooldown ? `${s.cooldown} 秒${(s.charges ?? 1) > 1 ? ' ×' + s.charges : ''}` : ''].filter(Boolean).join('，');
      o += `**\`${s.id}\` ${s.name}** ${s.unlock} 级 · ${CAT[s.category] ?? s.category} · ${s.tags.join(' ')} · ${c}\n${s.desc(s)}\n${s.runes.map((r) => `- \`_${r.id.slice(-1)}\` ${r.name}(${r.unlock}) ${r.desc}`).join('\n')}\n\n`;
    }
  }
  const p = 'docs/SKILL_IDS.md', t = readFileSync(p, 'utf8'), a = t.indexOf('## 2. '), b = t.indexOf('## 5. '); writeFileSync(p, t.slice(0, a) + o + t.slice(b)); console.log('SKILL_IDS 已更新');
}
