/** 显卡计时: 三幕与城镇各取一个固定机位，冻住世界，量整帧与各部分(逐项藏掉看差值)。两把尺：「连画」=连画八帧等显卡画完的平均毫秒，决定会不会掉帧，各部分都按它算；「查询」=计时查询，把各步之间的空等也算进去、低负载时显卡还会降频，只作参考(曾把辉光误报成 8ms，实为不到 1ms)，并各存一张图供改前改后对比。
 *  QUIET_OK=1 tools/lock.sh node tools/shot.mjs --script tools/gpu.mjs     环境变量 TAG=图名后缀 BRIEF=1(只量整帧) */
import { loadavg } from 'node:os';
const SPOTS = [['qixia_town', '', 1, 0], ['qingming_road', '', 10, 0.12], ['xuezhu_sea', 'm2_1:1', 22, 0.3], ['duantian_ridge', 'm3_1:0', 34, 0.3]];
export default async (g) => {
  const tag = process.env.TAG ?? 'now', brief = !!process.env.BRIEF;
  for (const [area, quest, lv, at] of SPOTS) {
    const out = await g.ev(`G.setLevel(${lv});await G.go('${area}'${quest ? `,'${quest}'` : ''});await G.setSeed(7,'${area}');G.god(true);${at ? `G.along(${at});` : ''}G.clear();G.freeze(true);await new Promise(r=>setTimeout(r,1800));
      const V=G.game.view,gl=V.gl,c=gl.getContext(),E=c.getExtension('EXT_disjoint_timer_query_webgl2'),s=G.sim,p=s.player,px=new Uint8Array(4),raf=()=>new Promise(r=>requestAnimationFrame(r));V.dynamicRes=false;V.step(0);G.game.manual=true;
      if(!${brief})for(let i=0;i<14;i++)G.spawn('bandit_blade',1,4+i%4);if(!G.__u){G.__u=1}const F=()=>V.frame(s,1,1e-6,p.x,p.z-3,1/60);for(let i=0;i<20;i++){F();await raf()}
      const once=async()=>{if(!E){const t=performance.now();for(let i=0;i<5;i++)F();c.readPixels(0,0,1,1,c.RGBA,c.UNSIGNED_BYTE,px);return (performance.now()-t)/5}const q=c.createQuery();c.beginQuery(E.TIME_ELAPSED_EXT,q);F();c.endQuery(E.TIME_ELAPSED_EXT);c.flush();for(let k=0;k<60;k++){await raf();if(c.getQueryParameter(q,c.QUERY_RESULT_AVAILABLE))break}const v=c.getParameter(E.GPU_DISJOINT_EXT)?NaN:c.getQueryParameter(q,c.QUERY_RESULT)/1e6;c.deleteQuery(q);return v};
      const mid=a=>a.length?a.sort((x,y)=>x-y)[a.length>>1]:-1,rd=()=>c.readPixels(0,0,1,1,c.RGBA,c.UNSIGNED_BYTE,px),med=async(n=9)=>{const a=[];for(let i=0;i<4;i++){F();await raf()}for(let i=0;i<n;i++){rd();const t=performance.now();for(let k=0;k<8;k++)F();rd();a.push((performance.now()-t)/8);await raf()}return mid(a)},tq=async()=>{const a=[];for(let i=0;i<25;i++){const v=await once();if(v===v)a.push(v)}return mid(a)};
      const o={timer:!!E,px:V.w+'x'+V.h,full:await med(21),query:await tq()};if(!${brief}){const T=async(n,on,off)=>{on();o[n]=await med();off()},hide=(n,m)=>m&&T(n,()=>m.visible=false,()=>m.visible=true);await hide('地面',V.terrain.group);await hide('场景件',V.props.group);await hide('草',V.props.grass?.mesh);await hide('怪',V.monsters.group);await hide('主角',V.hero.root);await hide('特效',V.fx.group);await T('环境遮蔽',()=>V.post.useAO=false,()=>V.post.useAO=true);await T('辉光',()=>V.post.useBloom=false,()=>V.post.useBloom=true);await T('阴影图',()=>gl.shadowMap.autoUpdate=false,()=>gl.shadowMap.autoUpdate=true);const L=V.lights.pool.length;await T('八盏点光',()=>V.lights.setCount(0),()=>V.lights.setCount(L));await T('抗锯齿',()=>V.post.setMsaa(0),()=>V.post.setMsaa(4));o.full2=await med()}
      V.fx.group.visible=false;V.weather.group.visible=false;V.monsters.group.visible=false;for(let i=0;i<6;i++){F();await raf()}F();return o`);
    await g.shot(`.tmp/gpu_${area}_${tag}.png`.replace('.tmp', process.env.OUT ?? '.tmp'), { type: 'png', quality: undefined });
    await g.ev('G.game.view.fx.group.visible=G.game.view.weather.group.visible=G.game.view.monsters.group.visible=true;G.game.manual=false;G.freeze(false)');
    const f = out.full; console.log(`${area} ${out.px} 整帧 连画 ${f.toFixed(2)}ms 查询 ${out.timer ? out.query.toFixed(2) : '无'} 负载 ${loadavg()[0].toFixed(1)} | ` + Object.entries(out).filter(([k]) => !['timer', 'px', 'full', 'full2', 'query'].includes(k)).map(([k, v]) => `${k} ${(f - v).toFixed(2)}`).join(' ') + (out.full2 ? ` | 复测 ${out.full2.toFixed(2)}` : ''));
  }
};
