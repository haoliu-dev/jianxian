/** 说明浮窗把关：每一张都自上而下、每行 22–30 字、不出屏；手柄焦点走到哪招，右侧详情就是哪招。用法: tools/lock.sh node tools/tips.mjs [输出目录] */
import { openGame } from './browser.mjs';
const out = process.argv[2] ?? '.tmp/shots'; let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
for (const [size, dpr] of (process.env.SZ ? [[process.env.SZ, 1]] : [['1440x789', 2], ['1600x900', 1], ['1180x820', 1]])) {
  const g = await openGame({ size, dpr }); const { ev, sleep, page } = g; const T = size.split('x')[0];
  try {
    await ev('window.__p={id:"Xbox 360 Controller (XInput STANDARD GAMEPAD)",axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),connected:true};G.god();G.setLevel(40)'); await sleep(1); await ev('G.game.hud.ui.closeAll()');
    const r = await ev(`const u=G.game.hud.ui,o=[],w=[];const all=[...[...G.DB.skills.values()].flatMap(s=>["skill:"+s.id,...s.runes.map(r=>"rune:"+s.id+"/"+r.id)]),...[...G.DB.passives.keys()].map(x=>"passive:"+x),...[...G.DB.legendaries.keys()].map(x=>"leg:"+x),...[...G.DB.statuses.keys()].map(x=>"status:"+x),...[...G.DB.gems.keys()].map(x=>"gem:"+x+"/2")];
      const e=document.createElement("i");e.style.cssText="position:fixed;left:40%;top:40%;width:9px;height:9px";u.root.appendChild(e);
      for(const a of all){e.dataset.tip=a;u.tip.over(null);u.tip.over(e);const t=document.querySelector(".tooltip.on .tt");if(!t)continue;const b=t.getBoundingClientRect(),k=[...t.children];let y=-1e9,x=null;for(const c of k){const q=c.getBoundingClientRect();if(q.top<y-1)x="横排";y=q.bottom;if(q.width<b.width*.8)x="窄列"}
        if(b.left<0||b.right>innerWidth+1||b.top<0||b.bottom>innerHeight+1)x="出屏";if(x)o.push(a+" "+x);for(const p of t.querySelectorAll("p,.pw"))if(p.textContent.length>40){const c=getComputedStyle(p);w.push(+((p.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight))/parseFloat(c.fontSize)).toFixed(1))}}
      e.remove();u.tip.over(null);return {n:all.length,bad:o,min:Math.min(...w),max:Math.max(...w)}`);
    console.log(size, JSON.stringify(r).slice(0, 700)); ok(!r.bad.length, `${size} ${r.n} 张说明全部自上而下、不出屏`); ok(r.min >= 22 && r.max <= 30, `${size} 正文每行 ${r.min}–${r.max} 字`);
    // 鼠标：点着流云三式，悬停剑气斩
    await ev('G.game.hud.ui.open("skills")'); await sleep(0.5); const sc = page.locator('.sc'); await sc.nth(0).click(); await sleep(0.3); await sc.nth(1).hover(); await sleep(0.4); await g.shot(`${out}/tip_mouse_${T}.jpg`);
    const m = await ev('return {t:document.querySelector(".tooltip.on h4")?.textContent,h:document.querySelector(".sc.foc b")?.textContent}'); ok(m.t === m.h, `${size} 鼠标悬停 ${m.h}，说明是 ${m.t}`);
    // 手柄：逐招走，详情同名；按两下进符纹；按左回来
    await ev('navigator.getGamepads=()=>[__p]'); const tap = async (i) => { await ev(`__p.buttons[${i}]={pressed:true,value:1}`); await sleep(0.08); await ev(`__p.buttons[${i}]={pressed:false,value:0}`); await sleep(0.25); };
    const st = () => ev('return {f:document.querySelector(".sc.foc b")?.textContent,d:document.querySelector(".det h3")?.textContent,r:!!document.querySelector(".ru.foc"),tip:!!document.querySelector(".tooltip.on"),w:(()=>{const p=document.querySelector(".det .ds");return p.clientWidth/parseFloat(getComputedStyle(p).fontSize)})()}');
    let miss = 0; const saw = []; for (const i of [12, 12, 12, 12, 13, 15, 13, 14, 13, 15, 13]) { await tap(i); const s = await st(); if (s.f && s.f !== s.d) miss++; if (s.tip) miss++; saw.push(s.f + '=' + s.d); } console.log(saw.join(' ')); const s = await st(); ok(!miss, `${size} 手柄走到哪招详情就是哪招`); ok(s.w >= 22 && s.w <= 31, `${size} 详情正文每行 ${s.w.toFixed(1)} 字`); await g.shot(`${out}/tip_pad_${T}.jpg`);
    await sleep(1.2); await tap(0); await sleep(1.2); await tap(0); const a = await st(); ok(a.r && a.d === s.d, `${size} 换招后再按，进这一招的符纹`); await tap(14); const b = await st(); ok(b.f === s.d, `${size} 按左回到这一招`);
    for (const k of ['passives', 'seals']) { await ev(`const u=G.game.hud.ui;u.get("skills").tab="${k}";u.refresh()`); await sleep(0.3); await g.shot(`${out}/tip_${k}_${T}.jpg`); }
    // 物品：行囊里带比较的双张
    await ev('G.game.hud.ui.closeAll();navigator.getGamepads=()=>[]'); await ev('G.give("legendary",5);G.give("rare",6);G.give("set",3)'); await ev('G.game.hud.ui.open("bag")'); await sleep(0.4); await page.mouse.move(5, 5); await page.mouse.move(30, 30); const c = page.locator('.cell[data-ref^="bag:"]').first(); if (await c.count()) { await c.hover(); await sleep(0.4); const q = await ev('return [...document.querySelectorAll(".tooltip.on .tt")].map(t=>{const b=t.getBoundingClientRect();return [b.left|0,b.right|0,b.top|0,b.bottom|0]})'); console.log('物品', JSON.stringify(q)); ok(q.length > 0 && q.every((b) => b[0] >= 0 && b[1] <= innerW(size) && b[3] <= innerH(size)), `${size} 物品说明不出屏`); } else console.log('行囊空，物品未查'); await g.shot(`${out}/tip_item_${T}.jpg`);
  } catch (e) { bad++; console.log('ERR', e.message.slice(0, 500)); }
  console.log([...new Set(g.errors)].slice(0, 3).join('\n').slice(0, 600)); await g.close();
}
function innerW(s) { return +s.split('x')[0]; } function innerH(s) { return +s.split('x')[1]; }
console.log('失败', bad); process.exit(bad ? 1 : 0);
