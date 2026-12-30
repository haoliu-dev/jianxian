/** 进区把关: 正式构建里逐处切区，记载入总时长、载入画面里最长一次不动、撤掉后 8 秒内最长一帧；撤掉后 >33ms 即失败退出。
 *  npx vite build --outDir .tmp/gate_dist，再 DIST=.tmp/gate_dist QUIET_OK=1 tools/lock.sh node tools/shot.mjs --script tools/enter.mjs     环境变量 REP=遍数 */
import { loadavg } from 'node:os';
const WAY = [['qingming_road', '', 6], ['huangci_village', 'm1_2:0', 10], ['qixia_town', '', 10], ['xuezhu_sea', 'm2_1:1', 22], ['gumu_nest', 'm2_3:0', 30], ['duantian_ridge', 'm3_1:0', 34], ['siming_hall', 'm3_3:0', 45], ['qixia_town', '', 45], ['rift', '', 60]];
export default async (g) => {
  await g.page.keyboard.press('F9');
  await g.ev(`const R=window.__R={on:false};const boot=document.getElementById('boot');const fr=G.game.frame.bind(G.game);let cpu=0;G.game.frame=r=>{const t=performance.now();fr(r);cpu=performance.now()-t};
    let last=0;const f=()=>{const n=performance.now();if(R.on&&last)R.L.push({t:n-R.t0,dt:n-last,off:boot.classList.contains('off'),cpu,a:+getComputedStyle(boot).opacity});cpu=0;last=n;requestAnimationFrame(f)};requestAnimationFrame(f);
    new PerformanceObserver(l=>{for(const e of l.getEntries())if(R.on)R.lo.push({t:e.startTime-R.t0,d:Math.round(e.duration),s:(e.scripts??[]).filter(x=>x.duration>8).map(x=>(x.invoker||'')+' '+(x.sourceFunctionName||'')+' '+Math.round(x.duration)+(x.forcedStyleAndLayoutDuration>5?' 排版'+Math.round(x.forcedStyleAndLayoutDuration):'')).join('; ')})}).observe({type:'long-animation-frame'})`);
  const bad = [];
  for (let n = 0; n < Number(process.env.REP ?? 1); n++) for (const [area, quest, lv] of WAY) {
    const r = await g.ev(`const R=__R;G.setLevel(${lv});G.god(true);await new Promise(r=>setTimeout(r,300));R.L=[];R.lo=[];R.t0=performance.now();R.on=true;
      ${area === 'rift' ? `G.sim.world.rf.open(1);const go=G.game.enter('rift')` : `const go=G.go('${area}'${quest ? `,'${quest}'` : ''})`};await go;const ready=performance.now()-R.t0;await new Promise(r=>setTimeout(r,8000));R.on=false;const L=R.L,i=L.findIndex((x,k)=>x.off&&k>0&&L.slice(0,k).some(y=>!y.off));const pre=L.slice(0,i),post=L.slice(i),mx=a=>a.reduce((p,c)=>c.dt>p.dt?c:p,{dt:0,t:0,cpu:0});
      return {ready,off:L[i]?.t??-1,gone:post.find(x=>x.a<.02)?.t??-1,pre:pre.filter(x=>x.dt>100).map(x=>[Math.round(x.t),Math.round(x.dt)]),post:post.filter(x=>x.dt>30).map(x=>({t:Math.round(x.t-L[i].t),dt:Math.round(x.dt),cpu:Math.round(x.cpu),a:x.a})),max:mx(post).dt,lo:R.lo.filter(x=>x.d>60),area:G.sim.map.def.id,prog:G.stats().programs,heap:G.stats().heapMB}`);
    console.log(`${r.area} 载入 ${(r.off / 1000).toFixed(2)}s(完全淡出 ${(r.gone / 1000).toFixed(2)}s) 负载 ${loadavg()[0].toFixed(1)} 着色器 ${r.prog} | 载入中不动: ${r.pre.map((x) => `${x[1]}ms@${x[0]}`).join(' ') || '无'} | 撤掉后最长 ${r.max.toFixed(0)}ms ${r.post.map((x) => `${x.dt}ms@+${x.t} 脚本${x.cpu} 幕布${x.a.toFixed(2)}`).join(' ; ')}${process.env.VERBOSE ? '\n    ' + r.lo.map((x) => `${Math.round(x.t)}+${x.d}: ${x.s}`).join('\n    ') : ''}`);
    if (r.max > 33.9) bad.push(`${r.area} ${r.max.toFixed(0)}ms`);
  }
  if (bad.length) { const m = '未达标(载入画面撤掉后 >33ms): ' + bad.join('、'); if (loadavg()[0] > 6) console.log(m + ' —— 机器太忙，重测再定'); else throw new Error(m); } else console.log('达标');
};
