/** 逐区走一遍，记下每区要取哪些模型与地表贴图，写进 src/data/area_files.gen.ts，供「边玩边下」排单子。
 *  换了场景件、怪、地图生成器后跑一次: tools/lock.sh node tools/prefetch.mjs。不跑也不会缺模型，只是少取几件、进区时多等一会儿。 */
import { writeFileSync } from 'node:fs';
import { openGame } from './browser.mjs';
const g = await openGame({ quality: 'low', size: '640x360' });
try {
  const out = await g.ev(`const {assets}=await import('/src/render/assets.ts');assets.ahead=()=>{};const first=[...assets.cache.keys()];let S=new Set();const m=assets.model.bind(assets),t=assets.texture.bind(assets);assets.model=(id,l)=>{if(assets.has(id))S.add(id);return m(id,l)};assets.texture=(id)=>{S.add(id);return t(id)};
    const R={},all=[...G.DB.areas.values()].filter(a=>a.id!=='rift').map(a=>a.id);for(const a of all){const U=new Set();for(const [c,lv,seed] of [['sword',1,7],['talisman',30,11]]){S=new Set();try{await G.cls(c,lv,a,seed)}catch(e){console.warn(a,String(e))}for(const id of S)if(!/^(hero_|weapon_)/.test(id))U.add(id)}R[a]=[...U]}R.qingming_road=[...new Set([...R.qingming_road,...first])].filter(id=>!/^(hero_|weapon_)/.test(id));
    for(let n=1;n<=6;n++){S=new Set();G.setLevel(40);G.sim.world.rf.open(n);await G.game.enter('rift');R.rift=[...new Set([...(R.rift??[]),...S])].filter(id=>!/^(hero_|weapon_)/.test(id))}return R`);
  for (const [a, l] of Object.entries(out)) console.log(a, l.length);
  writeFileSync(new URL('../src/data/area_files.gen.ts', import.meta.url), `/** 由 tools/prefetch.mjs 生成，勿手改。区 → 要用的模型与地表贴图 id。 */\nexport const AREA_FILES: Record<string, string> = {\n${Object.entries(out).map(([a, l]) => `  ${a}: '${l.join(' ')}',`).join('\n')}\n};\n`);
} finally { console.log(g.errors.slice(0, 5)); await g.close(); process.exit(0); }
