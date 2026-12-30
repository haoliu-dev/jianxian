/** 由 manifest 里的场景件元数据生成 PropDef 表：碰撞盒、灯、遮挡、可破坏。env_art 交付新件后重跑 `node tools/gen_props.mjs`。 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const M = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8')).models;
const area = readFileSync('src/data/content/act1/area.ts', 'utf8'); const taken = new Set([...area.matchAll(/\{ id: '(\w+)', model:/g)].map((m) => m[1]));
const BREAK = { town_barrels: 'wood', dun_urns: 'stone', dun_figurine_broken: 'stone', bamboo_urn: 'stone', bam_cut: 'wood', hive_eggs: 'flesh', fate_chain: 'armor' };
/** 路障(立着挡路，按盒碰撞) 与 会孵的卵囊 */
const WALL = new Set(['bam_cut']), HATCH = { hive_eggs: 'moth_spirit:3' };
const FLAME = /brazier|candles|stove|debris|tree_a|rift_altar|prayer_tree|smithy|firehead|(?<!rabbit_)lantern|torch|incense/; const out = [];
for (const f of readdirSync('public/assets/models/env').sort()) {
  const id0 = f.replace('.glb', ''), m = M[id0]; if (!m || !f.endsWith('.glb')) continue; const id = id0.replace(/^act1_/, ''); if (taken.has(id) || taken.has(id0)) continue; if (id === 'shrine' && taken.has('shrine_ruin')) continue;
  const L = m.light ? (Array.isArray(m.light[0]) ? m.light : [m.light]) : []; const lit = (/^(sunk_lotus|hive_wall|fate_shelf)$/.test(id) ? [] : L).map(([x, y, z, c, i, r], k) => `{ x: ${x}, y: ${y}, z: ${z}, color: 0x${String(c).replace('#', '')}, intensity: ${i}, radius: ${r}, flicker: 0.22${FLAME.test(id) && k === 0 ? ', flame: true' : ''} }`);
  const p = [`id: '${id}'`, `model: '${id0}'`, `fallback: '${m.tall ? 'lantern' : 'crate'}'`]; const b = m.box; const legacy = id0.startsWith('act1_');
  const r = BREAK[id] ? m.radius : typeof b === 'number' ? b : b || m.colliders ? 0 : m.walk || m.trap || (!legacy && !m.box) || /paper|grass|steps|bridge/.test(id) ? 0 : m.radius; p.push(`radius: ${r}`);
  if (m.colliders) p.push(`colliders: ${JSON.stringify(m.colliders)}`); else if (Array.isArray(b) && !BREAK[id]) p.push(`colliders: [[0, 0, ${b[0]}, ${b[1]}]]`);
  if ((m.tall || m.height > 2.4) && id !== 'town_dock' /* 码头踩在脚下，不能当挡视线的淡掉 */) p.push('tall: true'); if (m.walk) p.push(`walk: ${m.walk}`); if (m.sway) p.push(`sway: ${m.sway}`); if (BREAK[id]) p.push(`breakable: { life: 1, surface: '${BREAK[id]}', loot: 0.35 }`); if (WALL.has(id)) p.push(`wall: [${b[0]}, ${b[1]}]`); if (HATCH[id]) p.push(`hatch: '${HATCH[id]}'`); if (lit.length) p.push(`lights: [${lit.join(', ')}]`);
  out.push(`    { ${p.join(', ')} },${m.use ? ` // ${m.use}` : ''}`);
}
writeFileSync('src/data/content/world/props.gen.ts', `import { defineContent } from '../../types';\n/** 自动生成：node tools/gen_props.mjs。手工件写在 props.ts。 */\nexport default defineContent({\n  props: [\n${out.join('\n')}\n  ],\n});\n`); console.log(out.length, '件');
