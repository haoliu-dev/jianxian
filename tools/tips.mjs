/** 说明浮窗把关：每一张都自上而下、每行 22–30 字、不出屏。用法: tools/lock.sh node tools/tips.mjs [输出目录] */
import { openGame } from './browser.mjs';
const out = process.argv[2] ?? '.tmp/shots'; let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
for (const [size, dpr] of (process.env.SZ ? [[process.env.SZ, 1]] : [['1440x789', 2], ['1600x900', 1], ['1180x820', 1]])) {
  const g = await openGame({ size, dpr }); const { ev, sleep, page } = g; const T = size.split('x')[0];
  try {
    await ev('G.god();G.setLevel(40)'); await sleep(1); await ev('G.game.hud.ui.closeAll()');
    const r = await ev(`const u=G.game.hud.ui,o=[],w=[];const all=[...[...G.DB.skills.values()].map(s=>"skill:"+s.id),...[...G.DB.passives.keys()].map(x=>"passive:"+x),...[...G.DB.legendaries.keys()].map(x=>"leg:"+x),...[...G.DB.statuses.keys()].map(x=>"status:"+x),...[...G.DB.gems.keys()].map(x=>"gem:"+x+"/2")];
      const e=document.createElement("i");e.style.cssText="position:fixed;left:40%;top:40%;width:9px;height:9px";u.root.appendChild(e);
      for(const a of all){e.dataset.tip=a;u.tip.over(null);u.tip.over(e);const t=document.querySelector(".tooltip.on .tt");if(!t)continue;const b=t.getBoundingClientRect(),k=[...t.children];let y=-1e9,x=null;for(const c of k){const q=c.getBoundingClientRect();if(q.top<y-1)x="横排";y=q.bottom;if(q.width<b.width*.8)x="窄列"}
        if(b.left<0||b.right>innerWidth+1||b.top<0||b.bottom>innerHeight+1)x="出屏";if(x)o.push(a+" "+x);for(const p of t.querySelectorAll("p,.pw"))if(p.textContent.length>40){const c=getComputedStyle(p);w.push(+((p.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight))/parseFloat(c.fontSize)).toFixed(1))}}
      e.remove();u.tip.over(null);return {n:all.length,bad:o,min:Math.min(...w),max:Math.max(...w)}`);
    console.log(size, JSON.stringify(r).slice(0, 700)); ok(!r.bad.length, `${size} ${r.n} 张说明全部自上而下、不出屏`); ok(r.min >= 22 && r.max <= 30, `${size} 正文每行 ${r.min}–${r.max} 字`);
    await ev('G.game.hud.ui.open("skills")'); await sleep(0.5); await g.shot(`${out}/tip_skills_${T}.jpg`);
    // 物品：行囊里带比较的双张
    await ev('G.game.hud.ui.closeAll();navigator.getGamepads=()=>[]'); await ev('G.give("legendary",5);G.give("rare",6);G.give("set",3)'); await ev('G.game.hud.ui.open("bag")'); await sleep(0.4); await page.mouse.move(5, 5); await page.mouse.move(30, 30); const c = page.locator('.cell[data-ref^="bag:"]').first(); if (await c.count()) { await c.hover(); await sleep(0.4); const q = await ev('return [...document.querySelectorAll(".tooltip.on .tt")].map(t=>{const b=t.getBoundingClientRect();return [b.left|0,b.right|0,b.top|0,b.bottom|0]})'); console.log('物品', JSON.stringify(q)); ok(q.length > 0 && q.every((b) => b[0] >= 0 && b[1] <= innerW(size) && b[3] <= innerH(size)), `${size} 物品说明不出屏`); } else console.log('行囊空，物品未查'); await g.shot(`${out}/tip_item_${T}.jpg`);
  } catch (e) { bad++; console.log('ERR', e.message.slice(0, 500)); }
  console.log([...new Set(g.errors)].slice(0, 3).join('\n').slice(0, 600)); await g.close();
}
function innerW(s) { return +s.split('x')[0]; } function innerH(s) { return +s.split('x')[1]; }
console.log('失败', bad); process.exit(bad ? 1 : 0);
