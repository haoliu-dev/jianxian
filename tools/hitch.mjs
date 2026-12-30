/** 首遇卡顿: 冷缓存进区，逐种首次刷出本区的怪/精英/头目/随从，记每次首遇的最长帧与缘由。
 *  把关: 新怪接入必须跑过，首遇最长帧 >33ms 即失败退出。先开安静时段(见 lock.sh)，再 QUIET_OK=1 tools/lock.sh node tools/shot.mjs --script tools/hitch.mjs   环境变量 ONLY=只测某一种(可带 REP=遍数，查偶发长帧：会附那一帧的钟点与显卡耗时) AREA=qingming_road|huangci_village|zhenhun_tomb|xuezhu_sea|gumu_nest|duantian_ridge|tiangong_ruin|siming_hall；新怪把 id 加进下面的 CAST */
import { loadavg } from 'node:os';
const CAST = {
  qingming_road: ['', 1, ['bandit_blade', 'mushroom_spirit', 'weasel_spirit', 'boar_brute', 'lantern_spirit', 'paper_doll', 'mb_bandit', 'npc:xiaoman']],
  huangci_village: ['m1_2:0', 8, ['paper_doll', 'lantern_spirit', 'weasel_spirit', 'mushroom_spirit', 'boar_brute', 'terracotta_guard', 'bandit_blade', 'mb_papermaker']],
  zhenhun_tomb: ['m1_3:1', 14, ['terracotta_guard', 'mushroom_spirit', 'lantern_spirit', 'stone_guardian', 'paper_doll', 'bandit_blade', 'weasel_spirit', 'mb_terracotta', 'boss_corpse_immortal']],
  duantian_ridge: ['m3_1:0', 34, ['snow_ape', 'crane_swordsman', 'heaven_remnant']],
  tiangong_ruin: ['m3_2:0', 39, ['crane_swordsman', 'heaven_remnant', 'mirror_spirit', 'fallen_immortal']],
  siming_hall: ['m3_3:0', 45, ['mirror_spirit', 'heaven_remnant', 'fallen_immortal', 'heaven_colossus', 'boss_wuxiang']],
  xuezhu_sea: ['m2_1:1', 22, ['bamboo_fiend', 'snake_archer', 'bandit_blade', 'gold_toad', 'weasel_spirit', 'moth_spirit', 'mb_bamboo']],
  gumu_nest: ['m2_3:0', 30, ['moth_spirit', 'gold_toad', 'crab_general', 'snake_archer', 'bamboo_fiend', 'paper_doll', 'lantern_spirit', 'mb_moth', 'boss_nine_infant']],
};
export default async (g) => {
  const area = process.env.AREA ?? 'qingming_road', [quest, lv, all] = CAST[area], only = process.env.ONLY, ids = only ? Array.from({ length: Number(process.env.REP ?? 1) }, () => only) : all; await g.page.keyboard.press('F9'); // 解锁音频
  let load = g.loadMs; if (area !== 'qingming_road') { await g.ev(`G.setLevel(${lv})`); load = await g.ev(`const t=performance.now();await G.go('${area}','${quest}');return Math.round(performance.now()-t)`); }
  await g.ev(`G.god(true);G.setLevel(${lv});G.along(.35);G.freeze(true);G.clear();
    const F=G.game.frame.bind(G.game),L=window.__log=[];let last=performance.now();const V=G.game.view,I=V.gl.info;window.__mark='';window.I_=()=>I.programs;
    const c=V.gl.getContext(),E=c.getExtension('EXT_disjoint_timer_query_webgl2'),W=[];G.game.frame=(r)=>{const n=performance.now(),dt=n-last;last=n;while(W.length&&c.getQueryParameter(W[0].q,c.QUERY_RESULT_AVAILABLE)){const x=W.shift();x.o.gpu=c.getQueryParameter(x.q,c.QUERY_RESULT)/1e6;c.deleteQuery(x.q)}const o={dt,at:Date.now(),k:window.__mark},q=${only ? 'E&&c.createQuery()' : 'null'};if(q)c.beginQuery(E.TIME_ELAPSED_EXT,q);F(r);if(q){c.endQuery(E.TIME_ELAPSED_EXT);W.push({q,o})}Object.assign(o,{cpu:performance.now()-n,p:I.programs.length,t:I.memory.textures});L.push(o)};`);
  await g.sleep(3); const base = await g.ev("const s=__log.splice(0).slice(30);return Math.max(...s.map(x=>x.dt)).toFixed(1)"); const rows = [];
  const one = async (name, js, live) => {
    const r = await g.ev(`__log.length=0;await new Promise(r=>setTimeout(r,500));const m=G.game.view.monsters,L0=new Set(m.crowds.keys()),a0=G.game.audio.debug(),i0=__log.length,t0=performance.now();${js};const sp=performance.now()-t0;await new Promise(r=>setTimeout(r,1000));const i1=__log.length;${live ? 'G.freeze(false);await new Promise(r=>setTimeout(r,' + (live === true ? 2600 : live) + '));G.freeze(true);' : ''}const s=__log.slice(),A=s.slice(i0,i1+1),B=s.slice(i1+1),pre=s.slice(1,i0),mx=(q)=>q.reduce((a,b)=>b.dt>a.dt?b:a,{dt:0,cpu:0}),a=mx(A),b=mx(B),z=s[s.length-1],q=s[Math.max(0,i0-1)];G.clear();return {pre:mx(pre).dt,first:a.dt,cpu:a.cpu,act:b.dt,acpu:b.cpu,spawn:sp,late:[...m.crowds.keys()].filter(k=>!L0.has(k)),prog:z.p-q.p,tex:z.t-q.t,long:s.map((x,i)=>x.dt>25?[new Date(x.at).toTimeString().slice(0,8),...s.slice(Math.max(0,i-3),i+2).map(y=>Math.round(y.dt)+'/脚本'+Math.round(y.cpu)+'/显卡'+Math.round(y.gpu??-1))].join(' '):0).filter(Boolean),pn:I_().slice(q.p).map(x=>x.name||x.type)}`);
    rows.push({ name, ...r }); await g.sleep(0.3);
  };
  if (process.env.TRIAL) ids.length = 0;
  for (const id of ids) {
    if (id.startsWith('npc:')) { await one('路人 ' + id.slice(4), `const p=G.sim.player,{spawnUnit}=await import('/src/sim/world/spawn.ts'),n=G.DB.npcs.get('${id.slice(4)}');spawnUnit(G.sim,{id:n.id,name:n.name,model:n.model,x:p.x+3,z:p.z-2})`, false); continue; }
    const boss = id.startsWith('boss_'); await one((boss ? '头目 ' : id.startsWith('mb_') ? '小头目 ' : '小怪 ') + id, `G.spawn('${id}',${boss || id.startsWith('mb_') ? 1 : 3},4)`, true);
    if (boss) for (const k of [0.62, 0.3]) await one(`  变身 ${id} 气血${k * 100}%`, `G.spawn('${id}',1,4);for(const a of G.sim.actors)if(a.boss){a.boss.started=true;a.life=a.maxLife*${k}}`, 7000); // 换形要三秒，留足时间看新形头一招
  }
  if (!process.env.TRIAL && !only) { await one('蓝精英', `G.spawn('${ids[0]}',3,4,{tier:'blue',affixes:G.sim.rollAffixes(2,'blue')})`, true); await one('金精英', `G.spawn('${ids[1]}',1,4,{tier:'gold',affixes:G.sim.rollAffixes(3,'gold')})`, true);
  await one('一波 24 只', `const {spawnWave}=await import('/src/sim/world/spawn.ts');const p=G.sim.player;spawnWave(G.sim,'any:24',p.x,p.z)`, true); }
  if (process.env.TRIAL) { await one('天劫开场', `const {startTrial}=await import('/src/sim/trial.ts');G.sim.hero.realm=0;G.setLevel(12);const r=startTrial(G.sim);if(!r.ok)throw new Error(r.reason)`, true); await one('心魔现身', `G.sim.trial.summon()`, true); }
  if (area === 'gumu_nest') { // 九婴整场：首次齐噬、首次断首
    const live = (js, s) => g.ev(`__log.length=0;const seen=[],off=[];const m0=G.game.view.gl.info.programs.length;const t0=performance.now();const f=G.game.bus.on('fx',e=>seen.push([Math.round(performance.now()-t0),e.id]));${js};await new Promise(r=>setTimeout(r,${s}));f?.();let t=0;const bad=[];for(const x of __log){t+=x.dt;if(x.dt>25)bad.push([Math.round(t),Math.round(x.dt),Math.round(x.cpu)])}return {max:Math.max(...__log.map(x=>x.dt)),bad:bad.slice(0,12),near:bad.slice(0,6).map(b=>seen.filter(e=>Math.abs(e[0]-b[0])<120).map(e=>e[1]).slice(0,5)),prog:G.game.view.gl.info.programs.length-m0,ids:[...new Set(seen.map(e=>e[1]))].filter(i=>/nine|bite/.test(i))}`);
    await g.ev("G.clear();G.teleport(...(m=>[m.x,m.z+8])(G.sim.map.marker('boss')));G.spawn('boss_nine_infant',1,8);G.freeze(false);for(const a of G.sim.actors)if(a.boss)a.boss.started=true"); console.log('九婴前 28 秒', JSON.stringify(await live('', 28000)));
    console.log('首次断首', JSON.stringify(await live("const h=G.sim.actors.find(a=>!a.dead&&a.defId.startsWith('nine_head_'));if(!h)throw new Error('没有蛇头');const {damage}=await import('/src/sim/combat.ts');damage(G.sim,G.sim.player,h,h.maxLife*9,{x:h.x,z:h.z,dir:0,skill:'',crit:false,combo:0,depth:1,element:'physical',weight:'heavy',dot:false,byPlayer:true},0);if(!h.dead)throw new Error('头没断')", 4000))); await g.ev('G.freeze(true);G.clear()');
  }
  rows.sort((a, b) => Math.max(b.first, b.act) - Math.max(a.first, a.act)); const f = (x) => x.toFixed(0).padStart(5);
  { const u = await g.ev(`const V=G.game.view,w=(o,k)=>{if(!o[k])return;const f=o[k].bind(o);o[k]=async(...a)=>{const t=performance.now();const r=await f(...a);T[k]=Math.round(performance.now()-t);return r}},T={};w(V.monsters,'preload');w(G.game.audio,'prepare');const f=V.showAll?.bind(V);let s=0;const F=V.frame.bind(V);V.frame=(...a)=>{const t=performance.now();F(...a);V.gl.getContext().finish();if(G.game.loading)s+=performance.now()-t};await G.go('qixia_town');s=0;const t=performance.now();await G.go('${area}'${quest ? `,'${quest}'` : ''});return {total:Math.round(performance.now()-t),...T,warmFrames:Math.round(s)}`); console.log('从镇上再进一次', JSON.stringify(u)); }
  console.log(`${area} 进区 ${load}ms 空场最长帧 ${base}ms 机器负载 ${loadavg()[0].toFixed(1)}(高于 6 的结果作废)\n首遇(ms) CPU | 出手(ms) CPU | 刷怪耗时 | 新着色器 新贴图 | 缘由`);
  for (const r of rows) console.log(`${f(r.first)}${f(r.cpu)} |${f(r.act)}${f(r.acpu)} |${r.spawn.toFixed(1).padStart(6)} |${f(r.prog)}${f(r.tex)} | ${r.name} ${r.late.length ? '现载模型:' + r.late.join(',') : ''} ${r.pn.join(',')}${only && r.long.length ? '\n        长帧(前三帧、本帧、后一帧 间隔/脚本/显卡 ms): ' + r.long.join(' ; ') : ''}`);
  console.log(JSON.stringify(await g.ev("const s=G.stats();return {heap:s.heapMB,tex:s.textures,prog:s.programs,crowds:G.game.view.monsters.crowds.size}")));
  const over = rows.filter((r) => Math.max(r.first, r.act) > 33), hot = loadavg()[0] > 6;
  if (over.length) { const m = `未达标(>33ms): ${over.map((r) => r.name.trim()).join('、')}`; if (hot) console.log(m + ' —— 机器太忙，开安静时段重测再定'); else throw new Error(m); } else console.log('达标: 首遇与首次出手最长帧都 ≤33ms');
};
