/** 说明浮窗把关：每一张都自上而下、每行 22–30 字、不出屏。用法: tools/lock.sh node tools/tips.mjs [输出目录] */
import { openGame } from './browser.mjs';
const out = process.argv[2] ?? '.tmp/shots'; let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
for (const [size, dpr] of (process.env.SZ ? [[process.env.SZ, 1]] : [['1440x789', 2], ['1600x900', 1], ['1180x820', 1]])) {
  const g = await openGame({ size, dpr }); const { ev, sleep, page } = g; const T = size.split('x')[0];
  try {
    await ev('G.god();G.setLevel(40)'); await sleep(1); await ev('G.game.hud.ui.closeAll()');
    const r = await ev(`const u=G.game.hud.ui,o=[],w=[];const all=[...[...G.DB.skills.values()].map(s=>"skill:"+s.id),...[...G.DB.passives.keys()].map(x=>"passive:"+x),...[...G.DB.statuses.keys()].map(x=>"status:"+x)];
      const e=document.createElement("i");e.style.cssText="position:fixed;left:40%;top:40%;width:9px;height:9px";u.root.appendChild(e);
      for(const a of all){e.dataset.tip=a;u.tip.over(null);u.tip.over(e);const t=document.querySelector(".tooltip.on .tt");if(!t)continue;const b=t.getBoundingClientRect(),k=[...t.children];let y=-1e9,x=null;for(const c of k){const q=c.getBoundingClientRect();if(q.top<y-1)x="横排";y=q.bottom;if(q.width<b.width*.8)x="窄列"}
        if(b.left<0||b.right>innerWidth+1||b.top<0||b.bottom>innerHeight+1)x="出屏";if(x)o.push(a+" "+x);for(const p of t.querySelectorAll("p,.pw"))if(p.textContent.length>40){const c=getComputedStyle(p);w.push(+((p.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight))/parseFloat(c.fontSize)).toFixed(1))}}
      e.remove();u.tip.over(null);return {n:all.length,bad:o,min:Math.min(...w),max:Math.max(...w)}`);
    console.log(size, JSON.stringify(r).slice(0, 700)); ok(!r.bad.length, `${size} ${r.n} 张说明全部自上而下、不出屏`); ok(r.min >= 22 && r.max <= 30, `${size} 正文每行 ${r.min}–${r.max} 字`);
    await ev('G.game.hud.ui.open("skills")'); await sleep(0.5); await g.shot(`${out}/tip_skills_${T}.jpg`);
  } catch (e) { bad++; console.log('ERR', e.message.slice(0, 500)); }
  console.log([...new Set(g.errors)].slice(0, 3).join('\n').slice(0, 600)); await g.close();
}
console.log('失败', bad); process.exit(bad ? 1 : 0);
