/** 全屏把关：按钮、快捷键、菜单、设置都能进出；全屏时 Esc 先关面板；记住选择；手柄被拒有提示。用法: tools/lock.sh node tools/fullscreen.mjs [输出目录] */
import { openGame } from './browser.mjs';
const out = process.argv[2] ?? '.tmp/shots'; let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const g = await openGame({ size: process.env.SZ ?? '1600x900' }); const { ev, sleep, page } = g; const on = () => ev('return !!document.fullscreenElement'), any = () => ev('return G.game.hud.ui.any'), want = () => ev('return JSON.parse(localStorage.getItem("jinxiaolu.settings")??"{}").full'); const key = async (k) => { await page.keyboard.press(k); await sleep(0.7); };
try {
  await ev('G.god();G.game.hud.ui.closeAll()'); await sleep(0.5); await g.shot(`${out}/fs_btn.jpg`); await page.locator('.fsb').click(); await sleep(0.8); ok(await on(), '点角落按钮进全屏'); ok(await want(), '记住全屏'); await g.shot(`${out}/fs_on.jpg`);
  console.log('Keyboard Lock', await ev('return !!navigator.keyboard?.lock'), '安全上下文', await ev('return isSecureContext'));
  await key('KeyI'); ok(await any(), '开行囊'); await key('Escape'); ok(!(await any()) && (await on()), 'Esc 只关面板，仍全屏');
  await key('Escape'); ok(await any(), '没开面板时 Esc 开菜单'); ok((await page.locator('.pause .mb[data-act=full]').innerText()) === '退出全屏', '菜单写着退出全屏'); await g.shot(`${out}/fs_menu.jpg`); await page.locator('.pause .mb[data-act=full]').click(); await sleep(0.8); ok(!(await on()) && !(await want()), '菜单退出全屏并记住'); ok((await page.locator('.pause .mb[data-act=full]').innerText()) === '全屏', '菜单字样跟着变'); await key('Escape');
  await key('KeyP'); ok(await on(), 'P 键进全屏'); await key('KeyP'); ok(!(await on()), 'P 键退全屏');
  await ev('G.game.hud.ui.open("settings");G.game.hud.ui.get("settings").tab="video";G.game.hud.ui.refresh()'); await page.locator('.v-settings [data-act=full]').click(); await sleep(0.8); ok(await on(), '设置里进全屏'); await g.shot(`${out}/fs_set.jpg`);
  // 锁不了键的退路：浏览器自己退出全屏（面板开着）→ 关面板，下次点按回全屏
  await ev('G.game.hud.ui.closeAll()'); await key('KeyP'); await ev('const k=navigator.keyboard;Object.defineProperty(navigator,"keyboard",{value:undefined,configurable:true})'); await key('KeyP'); ok(await on(), '无键盘锁时照样进'); await key('KeyI'); await page.mouse.move(800, 400); await ev('return document.exitFullscreen()'); await sleep(0.7); ok(!(await any()) && !(await on()) && (await want()), '退路：面板先关，心意还在'); await page.mouse.click(800, 300); await sleep(0.8); ok(await on(), '退路：下一次点按自动回全屏');
  await ev('return document.exitFullscreen()'); await sleep(0.7); await page.mouse.click(800, 300); await sleep(0.7); ok(!(await on()) && !(await want()), '没开面板时按 Esc 当真退出，不再拉回去');
  const again = async () => { await page.mouse.click(800, 300); await sleep(0.7); return on(); };
  await key('KeyP'); await key('KeyI'); await page.mouse.move(700, 2); await ev('return document.exitFullscreen()'); await sleep(0.7); ok(!(await want()) && (await any()), '开着面板、光标在顶边点系统退出：记成窗口，面板不动'); await ev('G.game.hud.ui.closeAll()'); ok(!(await again()), '之后点按不拉回');
  // 有的浏览器会先把 Esc 交给页面再退全屏
  const esc = 'dispatchEvent(new KeyboardEvent("keydown",{code:"Escape",key:"Escape",bubbles:true}));return document.exitFullscreen()'; await key('KeyP'); await key('KeyI'); await ev('document.body.' + esc); await sleep(0.7); ok(!(await any()) && (await want()), 'Esc 先到页面：关了面板，心意还在'); ok(await again(), '下次点按回全屏');
  await ev('document.body.' + esc); await sleep(0.7); ok(!(await want()), '没开面板，Esc 先到页面：当真退出'); await ev('G.game.hud.ui.closeAll()'); ok(!(await again()), '不拉回');
  // 手柄：没有真实点按时会被拒，要有提示，点画面能补上
  // 注意 page.evaluate 自带"真实操作"凭据，会让浏览器误放行：所以按键预先排好，这段时间不碰页面（凭据约 5 秒失效），再读结果
  await ev('G.game.hud.ui.closeAll();window.__p={id:"Xbox 360 Controller (XInput STANDARD GAMEPAD)",axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),connected:true};navigator.getGamepads=()=>[__p];const at=(t,i)=>{setTimeout(()=>{__p.buttons[i]={pressed:true,value:1}},t);setTimeout(()=>{__p.buttons[i]={pressed:false,value:0}},t+100)};at(500,9);setTimeout(()=>G.game.hud.ui.focus("[data-act=full]"),1200);setTimeout(()=>{window.__act=navigator.userActivation.isActive},7900);at(8000,0)');
  await sleep(9); await g.shot(`${out}/fs_pad.jpg`); const r = await ev('return {act:window.__act,on:!!document.fullscreenElement,say:document.querySelector(".fst.on")?.textContent}'); console.log('手柄', JSON.stringify(r)); ok(!r.act && !r.on && /请点一下/.test(r.say ?? ''), '没有真实点按时手柄被拒，按钮旁有提示'); await page.mouse.click(900, 640); await sleep(0.8); ok(await on(), '照提示点一下，进全屏');
  // 重开：记住全屏，头一次点按生效
  await page.goto(`${g.url}?debug`); await page.waitForFunction(() => window.__ready); await sleep(1); ok((await want()) === true, '重开后仍记着全屏'); ok(!(await on()), '重开时先是窗口'); await page.mouse.click(300, 200); await sleep(0.8); ok(await on(), '头一次点按就回到全屏'); await g.shot(`${out}/fs_title.jpg`);
} catch (e) { bad++; console.log('ERR', e.message.slice(0, 600)); }
console.log([...new Set(g.errors)].slice(0, 4).join('\n').slice(0, 800)); console.log('失败', bad); await g.close(); process.exit(bad ? 1 : 0);
