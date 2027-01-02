import type { EventBus, EventMap } from '../core/events';
import { DB } from '../data/registry';
import { ELEMENT_NAME, SLOT_NAME } from '../data/types';
import { attrName } from '../data/attrs';
import { CHARM, KEY_COLOR, RANK_ZH } from '../data/charms';
import { NOTE } from '../sim/legacy';
import { gateOf } from '../sim/combat';
import { temperAll } from '../sim/crafting';
import { ENERGY, MAX_LEVEL, xpNeed } from '../data/curves';
import type { CameraRig } from '../render/camera';
import { cdOf, cooldownOf, paragonNeed, potionOf, SLOT, skillDef, skillsOf } from '../sim/hero';
import { CLASS_ZH } from '../sim/switch';
import { REALM_NAMES } from '../sim/world_api';
import type { Sim } from '../sim/sim';
import type { Actor } from '../sim/actor';
import type { Action, Input } from '../input/input';
import { add, cls, css, esc, html, mmss, num, pct, pulse, text } from './dom';
import { Ui } from './core';
import { glyph, initGlyphs, withKeys } from './glyph';
import { charmIcon, gearIcon, hex, icon, matIcon, potionIcon, skillIcon, statusIcon } from './icons';
import { guides, toneIcon } from './guides';
import { restOf } from './way';
import { breakWith } from './brace';
import type { Zone } from '../render/numbers';
import { PoiseBar } from './poise';
import { MightBar } from './mightbar';
import { Waymark } from './waymark';
import { Nudge } from './nudge';
import { Minimap } from './minimap';
import { Orb } from './orb';
import { rem } from './theme';
import { scrollArt } from './panels/cases';
import { questsView, rewardText } from './panels/journal';
import { mapView } from './panels/map';
import { noteView, personView } from './panels/person';
import { riftView } from './panels/rift';
import { skillsView, SLOT_ACT } from './panels/skills';
import { face } from './portrait';
import { cinematicView, dialogueView, loreView } from './panels/story';
import { AllyTags } from './ally';
import { reply } from './talk';
import { menuView, settingsView, swapView, type MenuHooks } from './panels/system';
import { Tutorial } from './tutorial';

interface SlotEl { root: HTMLElement; ic: HTMLElement; cd: HTMLElement; num: HTMLElement; ch: HTMLElement; /** 触屏：该按它时写为什么 */ hw: HTMLElement; id: string }
/** 寻常喝一口的间隔是 0.6 秒，超过它才算被禁了药 */ const BAN = 0.7;
type Tone = 'info' | 'good' | 'bad' | 'epic';
interface Ceremony { html: string; cls: string; time: number; pri: number; snd?: 'stamp'; /** 任务横幅的序号：只认最新一条，任务又动了就作废 */ news?: number }
/** 战斗 HUD：只读 sim，订阅事件；点击通过 input / Ui 反馈。 */
export class Hud {
  readonly root: HTMLElement; readonly ui: Ui; readonly map = new Minimap(); readonly dialogue: ReturnType<typeof dialogueView>; readonly cinematic: ReturnType<typeof cinematicView>; private lore: ReturnType<typeof loreView>; readonly tutorial: Tutorial;
  private hp = new Orb(['#ff5a3c', '#a8160e', '#3c0505']); private hpT: HTMLElement; private slots: SlotEl[] = []; readonly might: MightBar; /** 血条旁的护体小图标：亮着就是歇好了 */ private wardEl: HTMLElement; private wardAt = -9; private potion: SlotEl; private xp: HTMLElement; private lv: HTMLElement; private xpT: HTMLElement; private potId = '';
  private target: HTMLElement; private tName: HTMLElement; private tSub: HTMLElement; private tBar: HTMLElement; private tLag: HTMLElement; private tid = 0; private tT = 0; private lag = 1; private boss: HTMLElement; private bId = 0; private bLag = 1; private bT = 0;
  private labels: HTMLElement; private prompt: HTMLElement; private notices: HTMLElement; private feed: HTMLElement; private title: HTMLElement; private stage: HTMLElement; private queue: Ceremony[] = []; private stageT = 0; private streak: HTMLElement; private streakT = 0; private deadEl: HTMLElement; private buffs: HTMLElement; private buffKey = ''; private area: HTMLElement; private track: HTMLElement; private voice: HTMLElement; private voiceT = 0; private allies?: AllyTags; private nearAt: { x: number; z: number } | null = null; private barks: { e: HTMLElement; x: number; z: number; t: number; ok?: boolean }[] = []; private saveEl: HTMLElement; private low: HTMLElement; private fps: HTMLElement; showFps = false;
  private clueEl!: HTMLElement; private clueTm = 0; private overlay = false; private pt = { x: 0, y: 0 }; private frame = 0; private fought = false; private full = 0; private onPlay = false; private lvup: HTMLElement; private lvT = 0; private trialEl: HTMLElement; private trialK = 0; private cur: Ceremony | null = null;

  constructor(parent: HTMLElement, private sim: () => Sim, private bus: EventBus, private input: Input, private cam: CameraRig, hooks: MenuHooks, doll: () => string) {
    initGlyphs(input); this.root = add(parent, 'div', 'hud'); this.ui = new Ui(parent, bus, input); this.ui.tip.sim = sim; const ui = this.ui, msg = (t: string, k: Tone = 'info'): void => { this.notice(t, k); };
    this.low = add(this.root, 'div', 'lowlife'); this.labels = add(this.root, 'div', 'labels');
    const bar = add(this.root, 'div', 'bar'), L = add(bar, 'div', 'orb l'); L.appendChild(this.hp.cv); this.hpT = add(L, 'span'); const mid = add(bar, 'div', 'mid'); this.buffs = add(mid, 'div', 'buffs'); this.might = new MightBar(mid); const row = add(mid, 'div', 'row');
    const slot = (c: string, a: Action): SlotEl => { const r = add(row, 'div', 'sl ' + c); const s = { root: r, ic: add(r, 'div', 'ic'), cd: add(r, 'div', 'cd'), num: add(r, 'b', 'num'), ch: add(r, 'i', 'ch'), hw: add(r, 'b', 'hw'), id: '' }; r.insertAdjacentHTML('beforeend', glyph(a)); return s; };
    this.potion = slot('po', 'potion'); this.potion.root.dataset.tip = 'potion:'; for (const i of [0, 1, 2, 3]) { const s = slot(i === SLOT.ultimate ? 'ult' : 'main', SLOT_ACT[i]!); this.slots[i] = s; add(s.root, 'i', 'flow'); s.root.addEventListener('click', () => ui.toggle('skills')); }
    ui.tip.providers.potion = () => { const h = this.sim().hero, d = potionOf(h); return d ? `<div class="tt sk"><h4>${d.name}</h4><p>${d.desc}</p><div class="sub">再斩 ${Math.max(0, d.killsPerCharge - h.killsToPotion)} 敌回充一枚</div></div>` : ''; };
    this.wardEl = add(L, 'div', 'wardi'); this.wardEl.innerHTML = icon('shield', '#ffd98a') + '<i></i>'; this.wardEl.dataset.tip = 't:护体：挨一下重的自动替你挡后面几下，不用按'; const xb = add(mid, 'div', 'xp'); this.xp = add(xb, 'i'); this.lv = add(xb, 'b'); this.xpT = add(xb, 'span'); this.lvup = add(mid, 'div', 'lvup'); this.trialEl = add(this.root, 'button', 'trialb'); this.trialEl.dataset.tip = 't:劫云落雷九十秒，撑过去便破境；撑不过，不伤分毫'; const hold = (on: boolean) => (): void => { this.trialP = on; }; this.trialEl.addEventListener('pointerdown', hold(true)); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) this.trialEl.addEventListener(k, hold(false)); this.trialEl.addEventListener('contextmenu', (e) => e.preventDefault());
    this.target = add(this.root, 'div', 'target'); this.tName = add(this.target, 'h3'); const tb = add(this.target, 'div', 'hb'); this.tLag = add(tb, 'i', 'lag'); this.tBar = add(tb, 'i', 'v'); add(tb, 'i', 'bk'); this.tSub = add(this.target, 'p'); this.boss = add(this.root, 'div', 'boss');
    const side = add(this.root, 'div', 'side'), mm = add(side, 'div', 'mini'); this.area = add(mm, 'div', 'an'); mm.appendChild(this.map.small); mm.insertAdjacentHTML('beforeend', `<div class="mk">${glyph('map')}</div>`); mm.addEventListener('click', () => { if (this.sim().combatT <= 0) ui.toggle('map'); }); this.track = add(side, 'div', 'track');
    this.map.over.className = 'over'; this.root.appendChild(this.map.over); this.prompt = add(this.root, 'div', 'prompt'); this.brk = add(this.root, 'div', 'prompt brk'); this.fleeEl = add(this.root, 'div', 'flee'); this.notices = add(this.root, 'div', 'notices'); this.nudge = new Nudge(this.root, sim, { snd: (id) => this.ui.snd(id), say: (t) => this.notice(t, 'good') }); this.nudge.el.addEventListener('click', () => this.wear()); this.clueEl = add(side, 'div', 'clue'); this.feed = add(this.root, 'div', 'feed'); this.title = add(this.root, 'div', 'title'); this.stage = add(this.root, 'div', 'stage'); this.streak = add(side, 'div', 'streak'); this.voice = add(this.root, 'div', 'voice'); this.saveEl = add(this.root, 'div', 'saving', `${icon('scroll', '#e8cf94', false)}<span>已录</span>`); this.fps = add(this.root, 'div', 'fps'); this.deadEl = add(this.root, 'div', 'dead');
    let mx = NaN, my = NaN, late: HTMLElement | null = null; const still = (e: PointerEvent): boolean => Number.isNaN(mx) || (e.clientX === mx && e.clientY === my);
    for (const k of ['pointermove', 'pointerdown'] as const) addEventListener(k, (e) => { const go = k === 'pointermove' && !still(e); mx = e.clientX; my = e.clientY; if (go && late) { if (late.isConnected && late.contains(e.target as Node) && (ui.any || sim().combatT <= 0)) ui.tip.over(late); late = null; } }, true);
    this.root.addEventListener('pointerover', (e) => { /* 交战时鼠标常从技能栏上划过，说明框会正盖住人 */ if (input.device === 'kbm' && (ui.any || sim().combatT <= 0)) { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]'); if (still(e)) { /* 是界面自己冒到鼠标底下的，等鼠标动了再说 */ late = t; ui.tip.over(null); } else { late = null; ui.tip.over(t); } } }); this.root.addEventListener('pointerleave', () => ui.tip.over(null));
    this.dialogue = dialogueView(ui, sim); this.cinematic = cinematicView(ui, sim); this.lore = loreView(ui);
    for (const v of [personView(ui, sim, doll, msg), skillsView(ui, sim, msg), questsView(ui, sim), mapView(ui, sim, this.map, msg), riftView(ui, sim, msg), menuView(ui, hooks, sim), swapView(ui, sim, hooks, msg), settingsView(ui, hooks, input), noteView(ui)]) ui.register(v);
    ui.onChange = () => { input.blocked = ui.any || ui.onScreen; bus.emit('game:pause', { paused: ui.any }); }; this.tutorial = new Tutorial(this.tutorEl = add(this.root, 'div', 'hints'), bus, input, sim); this.wire();
  }
  /** 兼容旧脚本：G.game.hud.panels */
  get panels(): Ui { return this.ui; }
  private titleT = 0;
  /** 任务标记该不该让位：有字幕、开着面板、地名正亮着。只看剩余时间，不看类名；头目战里从不让 */
  private hushed(): boolean { return !this.bId && (this.voiceT > 0 || this.ui.any || this.titleT > 0); }
  private slotOf(skill: string): SlotEl | undefined { return this.slots[this.sim().hero.slots.findIndex((s) => s?.skill === skill)]; }
  readonly nudge: Nudge;
  private wire(): void {
    const b = this.bus;
    b.on('hit', (e) => { if (!e.byPlayer) return; const c = this.sim().byId.get(this.tid), t = this.sim().byId.get(e.target); if (t?.tier === 'boss') return; const keepElite = c && !c.dead && c.elite && !t?.elite && this.tT > 0.5, keepHover = this.input.aim.hover && c && !c.dead && !t?.elite; if (this.tid !== e.target && !keepElite && !keepHover) { this.tid = e.target; this.lag = t ? t.life / t.maxLife : 1; } if (this.tid === e.target) this.tT = 3; });
    b.on('player:hurt', (e) => this.hp.kick(1.5 + e.pct * 14)); b.on('player:lowlife', (e) => cls(this.low, 'on', e.on));
    b.on('fx', (e) => { if (e.id === 'riposte_ready') this.input.rumble(0.15, 0.45, 90); });
    b.on('skill:cast', (e) => { if (e.kind !== 'player') return; const s = this.slotOf(e.skill); if (s) pulse(s.root, 'use'); });
    b.on('skill:ready', (e) => { const s = this.slotOf(e.skill); if (s) pulse(s.root, 'rdy'); }); b.on('player:potion', () => pulse(this.potion.root, 'use'));
    b.on('skill:denied', (e) => { const s = e.skill === 'potion' ? this.potion : this.slotOf(e.skill); if (e.skill === 'potion') { const w = this.sim().hero.potionCd; if (e.reason !== 'cooldown') this.potionTip(e.reason === 'empty' ? '丹药已尽' : '气血已满'); else if (w > BAN) this.potionTip(`${Math.ceil(w)} 秒内喝不了药`); } if (s) pulse(s.root, 'no'); if (e.reason === 'momentum' && s) this.slotTip(s.root, '能量未满，多打中几下'); }); b.on('notice', (e) => { if (/^(谜案「.*线索|线索齐了)/.test(e.text)) return; /* 物证小图已经说了 */ this.notice(e.text, e.tone); });
    b.on('portal', (e) => { if (e.phase === 'wait') this.notice('收招站稳便回城', 'info'); else if (e.phase === 'cancel' && e.reason !== 'dead') this.notice(e.reason === 'busy' ? '没能停下，回城作罢' : '回城被打断', 'bad'); });
    b.on('hit', () => { this.clash = 3; }); b.on('clue:found', (e) => this.clue(e)); b.on('clue:near', () => this.input.rumble(0.12, 0.35, 90)); b.on('story:beat', (e) => { if (e.id !== 'blink') return; const d = add(this.root.parentElement!, 'div', 'blink'); setTimeout(() => d.remove(), 1500); }); b.on('case:named', () => { if (this.ui.isOpen('quests')) this.ui.closeAll(); }); b.on('boss:start', (e) => { this.bId = e.actor; this.bLag = 1; this.bT = 0; const d = DB.bosses.get(e.def); this.boss.innerHTML = `<h3>${e.name}</h3><p>${e.title}</p><div class="bb"><i class="lag"></i><i class="v"></i><i class="bk"></i>${(d?.phases ?? []).filter((p) => p.at < 1).map((p) => `<u style="left:${p.at * 100}%"></u>`).join('')}</div>`; cls(this.boss, 'on', true); this.cut(); this.titleT = 1.7; this.title.innerHTML = `<h1>${e.name}</h1><p>${e.title}</p>`; this.title.classList.add('bossin'); pulse(this.title, 'on'); });
    b.on('boss:phase', (e) => { if (e.phase > 0) pulse(this.boss, 'ph'); /* 阶段名是内部叫法，不上屏；转阶段由血条闪光与头目台词交代 */ }); b.on('boss:end', (e) => { this.bId = 0; cls(this.boss, 'on', false); if (e.victory) this.cere('win', `<h2>伏诛</h2><p>${DB.bosses.get(e.def)?.name ?? ''}</p>`, 3.6, 'stamp'); });
    b.on('player:level', (e) => { // 升级不占屏幕中央：脚下光圈由 render 画，这里只在经验条旁落一行小字
      this.nudge.touch(); if (e.level > MAX_LEVEL) return; /* 道行逐重不报 */ if (this.later(() => up(e), 3)) return; up(e); }); b.on('area:enter', () => this.nudge.enter()); b.on('ui:panel', (e) => { if (!e.open) this.nudge.touch(); });
    const up = (e: EventMap['player:level']): void => {
      const sk = e.unlockedSkills.map((s) => DB.skills.get(s)?.name).filter(Boolean), six = e.unlockedSix.map((id) => DB.passives.get(id)).filter((p) => !!p);
      this.lvup.innerHTML = `<b>修为精进　${e.level} 级</b>${sk.length ? `<span>新招　${sk.join('、')}</span>` : ''}${six.map((p) => `<span class="rn">本命「${p.name}」点亮：${p.desc}</span>`).join('')}`; this.lvT = six.length ? 6.5 : sk.length ? 5 : 2.6; cls(this.lvup, 'on', true); pulse(this.lv, 'up'); };
    b.on('player:realm', (e) => { const n = DB.realms.get(String(e.realm))?.name ?? REALM_NAMES[e.realm]; if (e.phase === 'success') this.cere('realm', `<h2>破境</h2><div class="big">${n}</div><p>天劫已渡，劫云自散${potionOf(this.sim().hero).unlockRealm === e.realm ? `　丹药化为${potionOf(this.sim().hero).name}` : ''}</p>`, 5, 'stamp'); else if (e.phase === 'fail') this.notice('劫数未满，改日再来', 'bad'); else if (e.phase === 'ready') this.notice(`修为已足，可渡${n}之劫`, 'epic'); });
    b.on('player:streak', (e) => { if (e.count) { if (e.count < 5) return; this.streak.innerHTML = `<b>${e.count}</b>连斩`; this.streak.style.setProperty('--k', String(Math.min(1, e.count / 60))); this.streakT = 3; pulse(this.streak, 'hit'); } else { this.streak.innerHTML = `<b>${e.best}</b>连斩<small>修为 +${num(e.bonusXp)}</small>`; this.streakT = 1.6; } });
    b.on('lore:read', (e) => { const k = DB.lore.get(e.id)?.kind; this.lore.show(e.title, e.text, k === 'letter' ? '书信' : k === 'talk' ? '口述' : '残碑'); this.ui.push(this.lore); });
    b.on('quest:update', (e) => { const q = DB.quests.get(e.quest); if (!q) return; if (e.state === 'step' || e.state === 'done') { this.tickS = q.steps[e.state === 'step' ? e.step - 1 : q.steps.length - 1]?.text ?? ''; this.tickT = 2; } if (e.state === 'started') { const was = this.closed; this.closed = ''; this.newsQ = e.quest; this.cere('qst', `<small>${was ? `「${was}」了结　` : ''}${q.kind === 'main' ? '主线' : '支线'}</small><h2>${q.name}</h2><p>${q.steps[0]?.text ?? ''}</p>`, 3.2, 'stamp', ++this.news); } else if (e.state === 'done') { this.closed = q.name; this.newsQ = ''; this.cere('qst done', `<small>了结</small><h2>${q.name}</h2><p>${rewardText(this.sim(), q)}</p>`, 3.6, 'stamp', ++this.news); } else if (e.state === 'step') { if (this.newsQ === e.quest) this.news++; pulse(this.track, 'up'); } });
    b.on('event:state', (e) => { if (e.state === 'success') this.cere('qst done', `<small>奇遇</small><h2>${e.name}</h2><p>了结</p>`, 2.6); else if (e.state === 'failed') this.notice(`${e.name}　未成`, 'bad'); });
    b.on('drop:pickup', (e) => {
      if (e.kind === 'ember') this.pickSum('ember', '余烬', e.amount);
      else if (e.kind === 'scroll') { const u = e.up, h = this.sim().hero; if (u) this.pick(gearIcon(u.slot, h.cls, h.realm), `${SLOT_NAME[u.slot]}·${attrName(u.attr, h.cls)}　${pct(u.from)} → ${pct(u.to)}`, 'att'); else if (e.ember) this.pickSum('ember', '余烬', e.ember); this.nudge.touch(2); }
      if (this.ui.any) this.ui.invalidate();
    });
    b.on('charm:gain', (e) => { const c = CHARM.get(e.charm); if (!c) return; this.pick(charmIcon(c), e.rank > 1 ? `「${c.name}」升到${RANK_ZH[e.rank]}` : c.cls === this.sim().hero.cls ? `新特效「${c.name}」` : `${CLASS_ZH[c.cls]}的特效「${c.name}」`, 'att lg', hex(KEY_COLOR[c.key])); this.nudge.touch(0.3); if (this.ui.any) this.ui.invalidate(); });
    b.on('player:momentum', (e) => { if (e.filled) pulse(this.slots[SLOT.ultimate]!.root, 'rdy'); }); b.on('player:form', (e) => { cls(this.root, 'formed', e.on); }); b.on('player:class', (e) => { this.root.dataset.cls = e.to; this.nudge.enter(); this.potId = ''; for (const x of this.slots) x.id = ''; }); b.on('player:loadout', () => { for (const s of this.slots) s.id = ''; }); b.on('voice', (e) => this.subtitle(e));
    b.on('bark', (e) => this.bark(e.text, e.x, e.z, e.name));
    b.on('cinematic', (e) => { const c = DB.cinematics.get(e.id); if (e.phase === 'start' && c) this.cinematic.play(c, () => {}); }); b.on('ui:open', (e) => this.openArg(e.panel, e.arg)); b.on('object:interact', (e) => { if (e.kind === 'npc') this.talk(e.def); });
    b.on('player:death', (e) => { this.deadEl.innerHTML = `<h1>身死道未消</h1><p>${e.by ? `殁于 <b>${esc(e.by)}</b>` : ''}</p><p class="soul"></p>`; }); b.on('game:save', (e) => { if (e.ok) pulse(this.saveEl, 'on'); else this.notice('存档写入失败：浏览器存储已满或被禁用', 'bad'); }); b.on('area:enter', () => { this.boss.classList.remove('on'); this.bId = 0; this.tT = 0; for (const x of this.barks) x.e.remove(); this.barks = []; });
  }
  /** 世界层请求开面板 */
  private openArg(p: string, arg?: string): void { if (p === 'dialogue') { const d = arg ? DB.dialogues.get(arg) : undefined; if (d?.id.startsWith('ask:')) this.ui.open('quests', 'case:' + d.id.slice(4)); else if (d) this.dialogue.play(d); return; } if (p === 'npc') { if (arg) this.talk(arg); return; } if (p === 'waypoints' || p === 'waypoint') { this.ui.open('map', 'world'); return; } this.ui.open(p === 'bag' ? 'char' : p, arg); }
  /** 与 NPC 说话：有新话就说；说尽了，把方才那句再说一遍。从不开面板。 */
  talk(npc: string): void { if (this.ui.any) return; const s = this.sim(), R = reply(s, npc); if (!R) return; if ('say' in R && R.say.id.startsWith('ask:')) { this.ui.open('quests', 'case:' + R.say.id.slice(4)); return; } if ('say' in R && R.say.air) { const a = s.actors.find((x) => x.kind === 'npc' && x.defId === npc); if (a) this.bark(R.say.lines[0]!.text, a.x, a.z, a.name); s.world.finishDialogue(R.say, -1); } else if ('say' in R) this.dialogue.play(R.say); else { const a = s.actors.find((x) => x.kind === 'npc' && x.defId === npc); if (a) this.bark(R.again, a.x, a.z); } }
  /** 头顶气泡：同屏只留一个；已经打起来就不喊了 */
  private bark(text: string, x: number, z: number, name = ''): void { if (this.clash > 0) return; for (const k of this.barks.splice(0)) k.e.remove(); const d = add(this.labels, 'div', 'bark'); if (name) add(d, 'b', '', name); d.append(text); this.barks.push({ e: d, x, z, t: 2.4 + text.length * 0.12 }); }
  /** 得了一条线索：右侧亮一张物证小图，不停手。那句话由字幕说 */
  /** 小图上那条线索还没念的话 */ private clueSay = '';
  private clue(e: { case: string; text: string; art: string; n: number; total: number }): void { const d = DB.cases.get(e.case); if (!d) return; this.clueEl.innerHTML = `<div class="im"><img src="${scrollArt(e.art)}" alt="" onerror="this.parentNode.remove()"></div><div><small>线索 ${e.n} / ${e.total}</small><b>${d.name}</b>${e.n < e.total ? '' : `<p>线索齐了，去镇上问${DB.npcs.get(d.subject)?.name ?? ''}</p>`}</div>`; pulse(this.clueEl, 'on'); clearTimeout(this.clueTm); const T0 = performance.now(), off = (): void => { /* 前头还有人在说，这条线索的话没轮到：小图等它念完再收，至多半分钟 */ const said = !this.clueSay && this.voiceT <= 0; if (said || performance.now() - T0 > 30000) { this.clueSay = ''; this.clueEl.classList.remove('on'); } else this.clueTm = window.setTimeout(off, 500); }; this.clueSay = e.text.replace(/^#/, ''); this.clueTm = window.setTimeout(off, e.n < e.total ? 6000 : 10000); }
  // ───── 提示 ─────
  notice(t: string, tone: Tone): void { if (this.later(() => this.notice(t, tone), 0.9, tone + t)) return; const last = this.notices.lastElementChild as HTMLElement | null; if (last?.textContent === t) { pulse(last, 'in'); return; } const e = add(this.notices, 'div', 'in ' + tone); if (t.includes('{')) e.innerHTML = withKeys(t); else e.textContent = t; setTimeout(() => e.remove(), t.includes('{') ? 5200 : 2600); while (this.notices.children.length > 4) this.notices.firstChild!.remove(); }
  private pick(ic: string, name: string, q: string, color = ''): void { if (this.later(() => this.pick(ic, name, q, color), 0.35)) return; const e = add(this.feed, 'div', q, `${ic}<span>${esc(name)}</span>`); if (color) e.style.setProperty('--qc', color); setTimeout(() => e.remove(), 4200); while (this.feed.children.length > 6) this.feed.firstChild!.remove(); }
  /** 灵石、余烬：短时间内合并成一行滚动累加 */
  private sums = new Map<string, { e: HTMLElement; n: number; tm: number }>();
  private pickSum(id: 'gold' | 'ember', name: string, n: number): void { if (this.calmT > 0) { this.heldSum += n; this.later(() => { const k = this.heldSum; this.heldSum = 0; this.pickSum(id, name, k); }, 0.35, id); return; } let q = this.sums.get(id); if (!q?.e.isConnected) { q = { e: add(this.feed, 'div', id), n: 0, tm: 0 }; this.sums.set(id, q); } q.n += n; const e = q.e; e.innerHTML = `${matIcon(id)}<span>${name} +${num(q.n)}</span>`; clearTimeout(q.tm); q.tm = window.setTimeout(() => e.remove(), 2600); }
  /** 换上键：眼前有提示卡就办那一件；没有就把余烬全花在强化上 */
  wear(): void {
    const s = this.sim(); if (s.player.dead || this.nudge.go()) return; const r = temperAll(s); this.notice(r.ok ? `强化了 ${r.count} 级` : r.reason, r.ok ? 'good' : 'info'); this.ui.snd(r.ok ? 'stamp' : 'error');
  }
  private banMax = 0;
  private trialP = false; private trialR = 0; private trialT = 0; private debts = 0; private opened = false;
  /** 引动天劫：快捷键或经验条旁的按钮，都要按住，免得误触 */
  private trial(): void { const r = this.sim().world.startTrial(); this.ui.snd(r.ok ? 'stamp' : 'error'); if (!r.ok) this.notice(r.reason, 'bad'); }
  private trialBar(s: Sim, dt: number): void {
    /* 刚够格亮整条十二秒：在镇上先说清出镇可渡，到了能渡的地方再亮一回；往后收成带“渡劫”两字的小图标，键位还在、照样能按住；说话、静场、开着面板时都不出 */
    if (this.frame % 10 === 1) { const t = s.world.trial(), on = !!t && !(this.calmT > 0) && !t.locked && !s.trial && !s.player.dead && !this.bId && s.combatT <= 0 && (this.trialK > 0 || !this.hushed()); cls(this.trialEl, 'on', on); if (on) { const n = [...DB.realms.values()].filter((r) => r.id > s.hero.realm && r.level <= s.hero.level).length; if (t.realm.id !== this.trialR || n > this.debts) { this.trialT = 12; this.opened = false; } if (!t.bar && !this.opened) { this.opened = true; this.trialT = 12; } this.trialR = t.realm.id; this.debts = n; } if (t) cls(this.trialEl, 'min', (!!t.bar && s.map.def.kind !== 'town') || (this.trialT <= 0 && this.trialK <= 0)); if (on) { this.trialEl.dataset.tip = `t:${t.realm.name}之劫　${t.bar ?? '落雷九十秒，撑过去便破境；撑不过，不伤分毫'}`; html(this.trialEl, `${icon('ta_storm', '#c8dcff')}<b>${t.realm.name}之劫</b>${t.bar ? `<span>${t.bar}</span>` : `<span>按住</span>${glyph('trial')}`}<span class="z">渡劫</span>`); cls(this.trialEl, 'nogo', !!t.bar); } }
    const can = this.trialEl.classList.contains('on') && !this.trialEl.classList.contains('nogo') && !this.ui.any; if (this.trialT > 0 && !this.ui.any && this.trialEl.classList.contains('on') && !this.trialEl.classList.contains('min')) this.trialT -= dt; if (!can) this.trialP = false; if (can && (this.trialP || this.input.held('trial'))) { if (this.trialK < 1 && (this.trialK += dt / 0.7) >= 1) this.trial(); } else this.trialK = 0; css(this.trialEl, '--h', Math.min(1, this.trialK).toFixed(3));
  }
  private holdEl: HTMLElement | null = null;
  /** 守阵时走出圈外：中上方大字倒数，回圈立刻收 */
  private holdOut(s: Sim): void { const h = s.player.dead || s.cine ? null : s.world.hold(), on = !!h && h.left !== null; if (!on && !this.holdEl) return; const e = (this.holdEl ??= add(this.root, 'div', 'holdout', '<span>回到圈里</span><b></b>')); cls(e, 'on', on); if (on) { const n = String(Math.ceil(h!.left!)), b = e.lastElementChild as HTMLElement; if (b.textContent !== n) { text(b, n); pulse(b, 'tick'); } } }
  /** 喝不了丹药的原因写在药格上方，眼睛本来就看着那里 */
  private potionTip(t: string): void { this.slotTip(this.potion.root, t); }
  /** 贴着技能格正上方冒一句：怪堆里眼睛就在这儿 */
  private slotTip(at: HTMLElement, t: string, sec = 1.6): void { at.querySelector('.tipup')?.remove(); const e = add(at, 'div', 'tipup'); e.textContent = t; e.style.animationDuration = sec + 's'; setTimeout(() => e.remove(), sec * 1000); }
  /** 仪式只有一个舞台：破境、伏诛 4 > 其余 2。 */
  private news = 0; private newsQ = ''; /** 刚了结、横幅还没来得及演的任务名：并进下一条的小字里 */ private closed = '';
  private stale(c: Ceremony | null): boolean { return c?.news !== undefined && c.news !== this.news; }
  private cere(c: string, h: string, time: number, snd?: 'stamp', news?: number): void {
    const pri = c === 'realm' || c === 'win' ? 4 : 2, q: Ceremony = { html: h, cls: c, time, pri, ...(snd ? { snd } : {}), ...(news !== undefined ? { news } : {}) }; this.queue = this.queue.filter((x) => !this.stale(x));
    const at = this.queue.findIndex((x) => x.pri < pri); this.queue.splice(at < 0 ? this.queue.length : at, 0, q); if (this.queue.length > 5) this.queue.pop();
  }
  /** 清空舞台；演了不到六成的放回队首 */
  private cut(): void { const c = this.cur; if (c && this.stageT > c.time * 0.4) this.queue.unshift(c); this.cur = null; this.stage.className = 'stage'; this.stageT = 0; }
  /** 清静的一段路(world.quiet)：只留小地图与主线指引，余下淡出。这时得的奖励、升级、通知、横幅一样不丢，
   *  先压着；清静过后镇子露出来再等三秒，依次放出。calmT > 0 就是还在压着 */
  private still = false; private softT = 0; private calmT = 0; private held: { f: () => void; gap: number; key: string }[] = []; private heldT = 0; private heldSum = 0;
  private later(f: () => void, gap: number, key = ''): boolean { if (!(this.calmT > 0)) return false; const at = key ? this.held.findIndex((x) => x.key === key) : -1; if (at >= 0) this.held[at] = { f, gap, key }; else this.held.push({ f, gap, key }); return true; }
  private release(dt: number): void { if (this.still || this.ui.any || this.titleT > 0 || this.late) return; if (this.calmT > 0) { this.calmT -= dt; return; } if (!this.held.length || (this.heldT -= dt) > 0) return; const x = this.held.shift()!; x.f(); this.heldT = x.gap; }
  private hush(s: Sim, dt: number): void { const q = s.world.quiet; if (q !== this.still) { this.still = q; this.softT = 1; if (q) { this.cut(); this.calmT = 3; } cls(this.root, 'soft', true); cls(this.root, 'still', q); } else if (!q && this.softT > 0 && (this.softT -= dt) <= 0) cls(this.root, 'soft', false); this.release(dt); }
  private ceremonies(s: Sim, dt: number): void {
    /* 地名按自己的钟走完就摘牌，放在最前头：下面任何一处提前返回，都不会让它一直挂着压住别的提示 */ if ((this.titleT -= dt) <= 0 && this.title.classList.contains('on')) this.title.classList.remove('on', 'bossin');
    /* 有对白、面板开着：横幅全收着，合上再演 */ if (this.ui.any) { if (this.cur) this.cut(); if (this.titleT > 0) { this.titleT = 0; this.title.classList.remove('on', 'bossin'); } return; } if (this.stale(this.cur)) { this.cur = null; this.stage.className = 'stage'; this.stageT = 0; } this.queue = this.queue.filter((x) => !this.stale(x));
    /* 交战时场中央留给战斗：任务一类先记着，脱战再完整演；只有伏诛与破境当场就演 */ const fight = s.combatT > 0; if (fight && this.cur && this.cur.pri !== 4) this.cut();
    /* 地名：打着架、有人说话都不出，等清静了再出；出到一半开打就收 */ const busy = fight || this.voiceT > -0.4; if (this.titleT > 0 && busy && !this.title.classList.contains('bossin')) { this.title.classList.remove('on'); this.titleT = 0; } if (this.late && !busy && this.stageT <= 0) { this.late = false; pulse(this.title, 'on'); this.titleT = 4.2; }
    if (this.still || this.calmT > 0) { if (this.cur) this.cut(); return; }
    if (this.titleT > 0) return; if (this.stageT > 0) { this.stageT -= dt; if (this.stageT <= 0) { this.stage.className = 'stage'; this.stageT = -0.25; this.cur = null; } return; } if (this.stageT < 0) { this.stageT = Math.min(0, this.stageT + dt); return; } const at = fight ? this.queue.findIndex((x) => x.pri === 4) : 0, q = at < 0 ? undefined : this.queue.splice(at, 1)[0]; if (!q) return; if (this.voiceT > -0.4 && !fight) { this.queue.unshift(q); return; } this.cur = q; if (q.cls === 'qst done') this.closed = ''; this.stage.innerHTML = q.html; this.stage.className = 'stage on ' + q.cls; this.stage.style.setProperty('--t', q.time + 's'); this.stageT = this.queue.length > 2 ? q.time * 0.6 : q.time; if (q.snd) this.bus.emit('ui:sound', { id: q.snd }); }
  /** 读图结束后由 game 调用：区域名浮现 */
  arrived(): void { const s = this.sim(), d = s.map.def; this.title.classList.remove('bossin'); this.title.innerHTML = `<h1>${d.name}</h1><p>${s.world.subtitle()}</p>`; this.title.classList.remove('on'); this.titleT = 0; this.late = true; this.onPlay = true; cls(this.root, 'formed', s.might.formT > 0); this.root.dataset.cls = s.hero.cls; this.hp.snap(s.player.life / s.player.maxLife); for (const x of this.slots) x.id = ''; this.potId = ''; this.frame = 0; if (s.hero.seen[NOTE]) { delete s.hero.seen[NOTE]; this.ui.open('gearnote'); } }
  show(on: boolean): void { this.onPlay = on; cls(this.root, 'off', !on); if (!on) { this.held = []; this.heldSum = this.calmT = 0; this.queue = []; this.cur = null; this.stage.className = 'stage'; this.voice.classList.remove('on'); this.voiceT = 0; this.subs = []; this.feed.innerHTML = this.notices.innerHTML = ''; } }
  toggleOverlay(): void { this.overlay = !this.overlay; cls(this.root, 'omap', this.overlay); }

  update(dt: number): void {
    this.ui.update(dt); if (!this.onPlay) return; const s = this.sim(), h = s.hero, p = s.player; this.frame++; const bigMap = this.ui.isOpen('map') && this.map.big.isConnected; this.map.update(s, dt, bigMap, this.overlay); cls(this.root, 'dim', this.ui.any); if (this.ui.any && this.frame > 5 && this.frame % 12) return;
    const life = Math.max(0, p.life / p.maxLife); if (this.frame % 2 === 0) this.hp.draw(life, dt * 2, 0, p.shield > 0 ? Math.min(1, p.shield / p.maxLife) : 0); text(this.hpT, p.shield > 0 ? `${Math.ceil(p.life)} +${Math.ceil(p.shield)}` : `${Math.min(Math.ceil(p.life), Math.round(p.maxLife))} / ${Math.round(p.maxLife)}`);
    this.might.update(s, dt); this.flee(s); css(this.wardEl, '--k', (1 - s.ward.ready).toFixed(3)); cls(this.wardEl, 'ok', s.ward.ready >= 1); if (s.ward.at !== this.wardAt) { this.wardAt = s.ward.at; if (s.ward.at > 0) pulse(this.wardEl, 'hit'); }
    this.slots.forEach((e, i) => {
      const l = h.slots[i], hot = this.might.slot === i; cls(e.root, 'hint', hot); cls(e.root, 'easy', !hot && this.might.easy.includes(i)); text(e.hw, hot ? this.might.word : ''); if (!l) { if (e.id !== '-') { e.id = '-'; e.ic.innerHTML = ''; } const at = skillsOf(h.cls)[i]?.unlock ?? 0; if (e.root.dataset.tip !== `t:${at} 级习得`) e.root.dataset.tip = `t:${at} 级习得`; cls(e.root, 'empty', true); text(e.num, at ? `${at}级` : ''); text(e.ch, ''); css(e.cd, '--k', '0'); return; } const d = skillDef(s, l.skill); if (e.id !== l.skill) { e.id = l.skill; e.ic.innerHTML = skillIcon(DB.skills.get(l.skill)!); e.root.dataset.tip = 'skill:' + l.skill; e.root.style.setProperty('--c', hex(d.color)); } cls(e.root, 'empty', false);
      const c = cdOf(s, l.skill), full = cooldownOf(s, l.skill), ult = i === SLOT.ultimate, k = ult ? 1 - h.momentum / ENERGY.max : c.charges < c.max && full ? Math.min(1, c.t / full) : 0; css(e.cd, '--k', k.toFixed(3)); if (ult) cls(e.root, 'full', k <= 0); cls(e.cd, 'soft', c.charges > 0 && !ult); cls(e.root, 'cool', ult ? k > 0 : c.charges <= 0 && c.t > 0); text(e.num, !ult && c.charges <= 0 && c.t > 0 ? (c.t < 1 ? c.t.toFixed(1) : String(Math.ceil(c.t))) : ''); text(e.ch, c.max > 1 ? String(c.charges) : ''); cls(e.root, 'held', this.input.held(SLOT_ACT[i]!));
    });
    const pc = h.potionCd, ban = pc > (this.banMax ? 0 : BAN); if (ban) this.banMax = Math.max(this.banMax, pc); else if (this.banMax) { this.banMax = 0; pulse(this.potion.root, 'rdy'); } cls(this.potion.root, 'ban', ban); css(this.potion.cd, '--k', ban ? (pc / this.banMax).toFixed(3) : '0'); text(this.potion.num, ban ? String(Math.ceil(pc)) : '');
    const ripe = !!p.status('sw_riposte'); cls(this.slots[0]!.root, 'ripe', ripe); cls(this.slots[1]!.root, 'ripe', ripe);
    text(this.potion.ch, String(h.potions)); cls(this.potion.root, 'poor', h.potions <= 0); cls(this.potion.root, 'need', life < 0.35 && !ban && h.potions > 0 && !p.dead); const pid = potionOf(h).id; if (this.potId !== pid) { this.potId = pid; this.potion.ic.innerHTML = potionIcon(pid); }
    const dao = h.level >= MAX_LEVEL, need = dao ? paragonNeed(h.paragonLevel) : xpNeed(h.level), cur = dao ? h.paragonXp : h.xp; css(this.xp, 'transform', `scaleX(${Math.min(1, cur / need).toFixed(4)})`); text(this.lv, dao ? '道 ' + h.paragonLevel : String(h.level)); text(this.xpT, `${num(cur)} / ${num(need)}`);
    if (this.frame % 6 === 0) this.status(s); if (this.frame % 10 === 1) this.tracker(s); this.targetBar(s, dt); this.bossBar(s, dt); this.hush(s, dt); this.ceremonies(s, dt); this.trialBar(s, dt); this.way ??= new Waymark(this.root); if (this.frame % 6 === 0) { if (this.voiceT > 0 && this.voice.classList.contains('vtop')) { const b = this.stage.classList.contains('on') ? this.stage.getBoundingClientRect().bottom : 0; css(this.voice, '--vt', b ? `${Math.round(b + 8)}px` : ''); } let over = false; if (this.stage.classList.contains('on')) { const r = this.stage.getBoundingClientRect(), w = this.way.el.getBoundingClientRect(), g = 1.4 * rem(); over = w.left > r.left - g && w.left < r.right + g && w.top > r.top - 2 * g && w.top < r.bottom + g; } cls(this.way.el, 'mute', over || this.hushed()); /* 金圈压在横幅上就先隐去，横幅收了再亮 */ } this.way.update(s, this.cam, dt); (this.allies ??= new AllyTags(this.labels)).update(s, this.cam); if (this.tickT > 0) this.tickT -= dt; if (this.lvT > 0 && (this.lvT -= dt) <= 0) cls(this.lvup, 'on', false); cls(this.root, 'bossf', this.bId > 0); /* 技能栏上方同时只放一条：升级与新招说明 > 教学 > 台词。教学退回队首稍后再讲，台词挪到画面上方照常放完 */ if (this.frame % 10 === 1) this.duel = s.actors.some((a) => a.tier === 'miniboss' && !a.dead && !a.good && !!a.ai && a.ai.mode !== 'ambush' && Math.hypot(a.x - p.x, a.z - p.z) < (a.ai.mode === 'idle' ? 16 : 30) /* 眼看要碰上也不开口，免得刚冒头又收回 */); this.tutorial.soft = !(this.still || this.calmT > 0 || this.bId > 0); this.tutorial.hold = this.still || this.calmT > 0 || this.bId > 0 || this.duel || this.lvT > 0 || this.voiceT > 0 || this.titleT > 0; this.tutorial.update(dt); if (this.lvT > 0 || this.tutorEl.classList.contains('on')) cls(this.voice, 'vtop', true); this.holdOut(s); this.nudge.update(dt, this.still || this.calmT > 0 || this.bId > 0 || this.duel || this.ui.any || this.ui.onScreen || p.dead || !!s.cine || !!s.trial, this.voiceT > 0 || this.titleT > 0); if (this.streakT > 0 && (this.streakT -= dt) <= 0) this.streak.innerHTML = '';
    this.subtitles(dt); cls(this.deadEl, 'on', p.dead); if (p.dead) { const c = this.deadEl.querySelector<HTMLElement>('.soul'); if (c) text(c, `魂归引魂灯　${Math.max(1, Math.ceil(s.respawnT))}`); } this.barkers(s, dt);
    const br = p.dead || s.cine ? undefined : s.actors.filter((a) => !a.dead && a.flags.braced && a.action && Math.hypot(a.x - p.x, a.z - p.z) < 16).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; const bw = br ? breakWith(s) : null; cls(this.brk, 'on', !!bw); if (br && bw) { html(this.brk, `${withKeys(`{${bw.key}}`)}<span>${bw.text}</span>`); cls(this.brk, 'no', !bw.ok); this.cam.project(br.x, s.map.height(br.x, br.z) + br.y + br.height + 0.5, br.z, innerWidth, innerHeight, this.pt); this.keepOff(); css(this.brk, 'transform', `translate(${Math.round(this.pt.x)}px,${Math.round(Math.max(this.pt.y, innerHeight * 0.17))}px) translate(-50%,-100%)`); }
    const fight = s.combatT > 0; if (fight && !this.fought && !this.ui.any) this.ui.tip.over(null); this.fought = fight; cls(this.root, 'infight', fight); const near = p.dead || s.cine ? null : s.atHand(); cls(this.prompt, 'on', !!near); this.nearAt = near; if (near) { html(this.prompt, `${glyph('interact')}<span>${esc(near.label)}</span>`); this.cam.project(near.x, s.map.height(near.x, near.z) + 2.3, near.z, innerWidth, innerHeight, this.pt); this.keepOff(); css(this.prompt, 'transform', `translate(${Math.round(this.pt.x)}px,${Math.round(this.pt.y)}px) translate(-50%,-100%)`); }
    cls(this.root, 'cine', !!s.cine); cls(this.fps, 'on', this.showFps);
  }
  setFps(n: number): void { if (this.showFps) text(this.fps, n + ' 帧'); }
  private status(s: Sim): void { const l = s.player.statuses.filter((x) => !x.def.hidden).sort((a, b) => Number(a.def.kind === 'buff') - Number(b.def.kind === 'buff')).slice(0, 12), left = (x: (typeof l)[number]): string => (x.dur > 3 && x.t < 9000 ? (x.t > 60 ? Math.ceil(x.t / 60) + '分' : String(Math.max(0, Math.ceil(x.t)))) : ''); const k = l.map((x) => x.def.id + x.stacks + left(x)).join(); if (this.buffKey === k) return; this.buffKey = k; this.buffs.innerHTML = l.map((x) => `<div class="${x.def.kind}" data-tip="status:${x.def.id}">${statusIcon(x.def.id)}<b>${x.stacks > 1 ? x.stacks : ''}</b><small>${left(x)}</small></div>`).join(''); }
  private way: Waymark | null = null; private tickT = 0; private tickS = '';
  private tracker(s: Sim): void {
    const G = guides(s), mark = (id: string): string => { const g = G.find((k) => k.quest === id); return g ? toneIcon(g.tone) : ''; }, far = (id: string): string => { const g = G.find((k) => k.quest === id), d = g?.tracked ? restOf(s) : 0; return d > 5 ? ` <i class="far">${d}米</i>` : ''; }, via = (id: string): string => { const g = G.find((k) => k.quest === id), d = DB.quests.get(id), S = s.hero.quests[id], st = S && d?.steps[S.step]; /* 这一步就是去那儿：正文已经说了，不念两遍 */ if (st?.kind === 'reach' && st.target === g?.next?.area) return ''; return g?.kind === 'exit' && g.next ? `先往${g.next.name}　` : ''; };
    const W = s.world, id = W.tracked(), qs = W.quests(), q = qs.find((x) => x.def.id === id), ev = W.event(), RV = W.rift(), /* 暂离在外时，追踪栏还给任务 */ rf = RV.inside ? RV.running : null; let h = ''; const bar = (k: number): string => `<div class="xb"><i style="width:${Math.round(Math.min(1, k) * 100)}%"></i></div>`;
    if (rf) h += `<div class="tq rift"><b>${rf.name}${rf.layer > 1 ? ` ${rf.layer} 层` : ''}</b>${bar(rf.progress)}${rf.text ? `<span>${rf.text}</span>` : ''}${rf.timeLeft !== undefined ? `<span class="${rf.timeLeft < 60 ? 'hot' : ''}">余 ${mmss(rf.timeLeft)}</span>` : ''}</div>`; if (ev) h += `<div class="tq ev"><b>奇遇·${ev.name}</b><span>${ev.text.replace(/　([^　]+)$/, '　<u>$1</u>')}${ev.goal > 1 ? ` ${ev.progress}/${ev.goal}` : ''}${ev.timeLeft !== undefined ? ` <em>余 ${mmss(ev.timeLeft)}</em>` : ''}</span>${ev.goal > 1 ? bar(ev.progress / ev.goal) : ''}</div>`;
    if (this.tickT > 0 && this.tickS) h += `<div class="tq okd"><span>✓ ${this.tickS}</span></div>`; if (q && !rf && (!this.still || (q.def.kind === 'main' && G.some((k) => k.quest === q.def.id))) /* 静场只留主线；主线也收了就空着 */) h += `<div class="tq k-${q.def.kind}"><b>${mark(q.def.id)}${q.ask ?? q.def.name}${far(q.def.id)}</b>${q.why ? `<i class="why">${q.why}</i>` : ''}<span>${via(q.def.id)}${q.text}${q.goal > 1 ? ` <em>${q.progress}/${q.goal}</em>` : ''}${q.timeLeft !== undefined ? ` <em>${mmss(q.timeLeft)}</em>` : ''}</span></div>`; for (const b of qs.filter((x) => x.def.kind === 'side' && !x.done && x.def.id !== id && x.def.steps.some((t) => t.area === s.map.def.id)).slice(0, 2)) h += `<div class="tq sm"><b>${mark(b.def.id)}${b.def.name}</b><span>${b.text}${b.goal > 1 ? ` <em>${b.progress}/${b.goal}</em>` : ''}</span></div>`; html(this.track, h);
    const L = this.still ? 0 : W.leads(s.map.def.id); html(this.area, `${s.map.def.name}${L ? `<small>此地还有${'零一二三四五六七八九'[L] ?? L}条线索</small>` : ''}`);
  }
  /** 顶部血条占的屏幕区域(NDC：半宽、下沿)；飘字据此让开。没有血条则为 null。
   *  要在一帧最开头调：那时界面还没改动，量尺寸不会逼浏览器当场重排。冒话框让不让位也趁此时量。 */
  barZone(): { w: number; y: number } | null {
    if (this.frame % 6 === 0) { let w = 0, b = 0; for (const e of [this.target, this.boss]) if (e.classList.contains('on')) { const r = e.getBoundingClientRect(); w = Math.max(w, r.width / innerWidth); b = Math.max(b, r.bottom); } this.zone = b ? { w, y: 1 - (2 * b) / innerHeight } : null; if (this.bId) { const m = this.slots[0]!.root.parentElement!.parentElement!.getBoundingClientRect(), S = this.cam.safe, B = this.boss.getBoundingClientRect(); if (B.height) S.top = 0.95 - (2 * B.bottom) / innerHeight; if (m.height) S.bottom = 1 - (2 * m.top) / innerHeight + 0.09; } /* 首领战取景的上下沿：血条之下、技能栏之上 */ for (const k of this.barks) k.ok = this.clearOf(k.e); }
    return this.zone;
  }
  private zone: { w: number; y: number } | null = null;
  private psB = new PoiseBar(); private psT = new PoiseBar();
  private bossBar(s: Sim, dt: number): void { if (!this.bId) return; const b = s.byId.get(this.bId); if (!b || b.dead) { if ((this.bT += dt) > 2.5) { this.bId = 0; cls(this.boss, 'on', false); } return; } const k = Math.max(0, b.life / b.maxLife); this.bLag += (k - this.bLag) * Math.min(1, dt * (this.bLag > k ? 3 : 30)); const v = this.boss.querySelector<HTMLElement>('.v'), l = this.boss.querySelector<HTMLElement>('.lag'); if (v && l) { css(v, 'transform', `scaleX(${k.toFixed(4)})`); css(l, 'transform', `scaleX(${this.bLag.toFixed(4)})`); } this.owed(this.boss, b, k); cls(this.boss, 'inv', b.invuln > 0.3); this.psB.update(this.boss, b, dt); this.cold(s, b); }
  /** 符修打头目：寒意攒了几成（数据见 Innate.coldOf）；刚僵过、暂时不积时变灰 */
  /** 触屏：跟着怪走的提示不落到敌人血条、量表和四个键上 */
  private keepOff(): void { if (this.input.device !== 'touch') return; const W = innerWidth, H = innerHeight; this.pt.y = Math.min(Math.max(this.pt.y, 82), H * 0.62); this.pt.x = Math.min(Math.max(this.pt.x, W * 0.34), W * 0.6); }
  private cold(s: Sim, b: Actor): void { if (s.hero.cls !== 'talisman') { cls(this.root, 'chill', false); return; } const c = s.innate.coldOf(b), on = c.k > 0 || c.rest; let e = this.boss.querySelector<HTMLElement>('.cold'); if (!e) { if (!on) return; e = add(this.boss, 'div', 'cold'); e.innerHTML = '<i></i><b>寒意</b>'; } cls(e, 'on', on); cls(this.root, 'chill', on); cls(e, 'rest', c.rest); css(e.firstElementChild as HTMLElement, 'transform', `scaleX(${(c.rest ? 1 : c.k).toFixed(3)})`); }
  /** 血线锁住时打出的伤害先记着：血条右端往左一段亮色，记得越多越长越亮；转阶段一并扣掉时闪一下 */
  private owed(bar: HTMLElement, b: Actor, k: number): void {
    const e = bar.querySelector<HTMLElement>('.bk'), n = Math.min(k, (gateOf(b)?.bank ?? 0) / b.maxLife), was = this.bank.get(b) ?? 0; if (!e || (!n && !was && !e.classList.contains('on'))) return;
    if (n > 0) { css(e, 'left', `${((k - n) * 100).toFixed(2)}%`); css(e, 'width', `${(n * 100).toFixed(2)}%`); css(e, '--k', Math.min(1, n / 0.08).toFixed(2)); e.classList.remove('pay'); } else if (was > 0 && b.life < b.maxLife) pulse(e, 'pay');
    let w = bar.querySelector<HTMLElement>('.owe'); if (!w) w = add(e.parentElement!, 'b', 'owe'); if (n > 0) { text(w, `已记 ${Math.max(1, Math.round(n * 100))}%`); w.classList.remove('go'); } else if (was > 0 && b.life < b.maxLife) { text(w, `破势 −${Math.max(1, Math.round(was * 100))}%`); pulse(w, 'go'); } cls(w, 'on', n > 0);
    cls(e, 'on', n > 0); this.bank.set(b, n);
  }
  private bank = new WeakMap<Actor, number>(); /** 正和小头目交手：教学先不开口 */ private duel = false;
  private targetBar(s: Sim, dt: number): void {
    const hv = this.input.aim.hover, cur = s.byId.get(this.tid); if (hv && hv !== this.tid && hv !== this.bId && !(cur && !cur.dead && cur.elite && this.tT > 1)) { this.tid = hv; const q = s.byId.get(hv); this.lag = q ? q.life / q.maxLife : 1; } if (hv && hv === this.tid) this.tT = Math.max(this.tT, 0.4); this.tT -= dt; const t = s.byId.get(this.tid), on = !!t && this.tT > 0 && !t.hidden && !t.good && this.tid !== this.bId; cls(this.target, 'on', on); cls(this.target, 'low', !!this.bId); if (!t || !on) return; if (t.dead) this.tT = Math.min(this.tT, 0.7);
    const k = Math.max(0, t.life / t.maxLife); this.lag += (k - this.lag) * Math.min(1, dt * (this.lag > k ? 5 : 30)); css(this.tBar, 'transform', `scaleX(${k.toFixed(4)})`); css(this.tLag, 'transform', `scaleX(${this.lag.toFixed(4)})`); this.owed(this.target, t, k); text(this.tName, t.name); this.psT.update(this.target, t, dt); if (this.target.dataset.tier !== t.tier) this.target.dataset.tier = t.tier; html(this.tSub, t.affixes.length ? t.affixes.map((a) => { const d = DB.eliteAffixes.get(a); return d ? `<i style="--c:${hex(d.color)}">${d.name}</i>` : ''; }).join('') : this.weak(t.def?.resist));
  }
  private weak(r?: Partial<Record<keyof typeof ELEMENT_NAME, number>>): string { return r ? (Object.entries(r) as [keyof typeof ELEMENT_NAME, number][]).filter(([, v]) => v <= -0.2).map(([e]) => '畏' + ELEMENT_NAME[e]).join('　') : ''; }
  /** 字幕只有一条：剧情 3 > Boss 2 > 环境旁白 1。高者打断低者，其余排队；等太久的闲话直接作罢。 */
  private tutorEl: HTMLElement; /** 蓄势的怪头顶：按哪个键打散 */ private brk: HTMLElement; private subs: { html: string; nar: boolean; time: number; pri: number; wait: number }[] = []; private subPri = 0;
  private subtitle(e: { id: string; name: string; text: string; time?: number }): void {
    const boss = !!e.name && (DB.bosses.has(e.id) || DB.voices.has(e.id)), pri = boss ? 2 : e.time !== undefined ? 3 : 1, q = { html: `${e.name && face(e.id) ? `<i class="face" style="background-image:url(${face(e.id)})"></i>` : ''}${e.name ? `<b>${esc(e.name)}</b>` : ''}<span>${esc(e.text)}</span>`, nar: !e.name, time: e.time ?? 1.6 + e.text.length * 0.13, pri, wait: pri === 3 ? 12 : pri === 2 ? 4 : 2.5 };
    if (this.voiceT <= 0 || pri > this.subPri) this.speak(q); else { const at = this.subs.findIndex((x) => x.pri < pri); this.subs.splice(at < 0 ? this.subs.length : at, 0, q); }
  }
  private speak(q: (typeof this.subs)[number]): void { if (this.clueSay && q.html.includes(esc(this.clueSay))) this.clueSay = ''; /* 字幕优先：正挂着的横幅让位，说完再出 */ const c = this.cur; if (this.stageT > 0 && c && c.pri !== 4) { if (this.stageT > c.time * 0.5) this.queue.unshift(c); this.stage.className = 'stage'; this.stageT = 0; this.cur = null; } this.voice.innerHTML = q.html; cls(this.voice, 'nar', q.nar); this.voiceT = q.time; this.subPri = q.pri; cls(this.voice, 'vtop', this.lvT > 0 || this.tutorEl.classList.contains('on')); cls(this.voice, 'on', true); /* 折成两行时，上面的提示跟着垫高 */ css(this.root, '--vh', `${this.voice.offsetHeight}px`); }
  private subtitles(dt: number): void { if (this.voiceT > -0.4) this.voiceT -= dt; /* 负的那一截留给淡出：字没散尽，上面垫着的通知不许落下来 */ cls(this.root, 'spk', this.voiceT > -0.3 && !this.voice.classList.contains('vtop')); for (const q of this.subs) q.wait -= dt; if (this.subs.length) this.subs = this.subs.filter((q) => q.wait > 0); if (this.voiceT > 0) return; const q = this.subs.shift(); if (q) this.speak(q); else cls(this.voice, 'on', false); }
  /** 头顶气泡给字幕、标题、提示让位：压上了就隐去，不叠字 */
  private clearOf(e: HTMLElement): boolean { const r = e.getBoundingClientRect(); if (r.left < 4 || r.top < 4 || r.right > innerWidth - 4 || r.bottom > innerHeight * 0.82) return false; for (const o of [this.voice, this.tutorEl, this.stage, this.title, this.prompt, this.boss, this.nudge.el]) { if (!o?.classList.contains('on')) continue; const q = (o === this.title ? (o.firstElementChild ?? o) : o).getBoundingClientRect(), m = o === this.title ? innerWidth * 0.3 : 0; if (r.right > q.left + m && r.left < q.right - m && r.bottom > q.top - 4 && r.top < q.bottom + 4) return false; } return true; }
  /** 站在红圈里又闪不了：头顶一句“走开”。打架时眼睛在人身上，不在量表上 */
  private fleeEl!: HTMLElement; private fleeOn = false; private fleeAt = { x: 0, y: 0, w: 0, h: 0 };
  private flee(s: Sim): void {
    const on = this.might.flee && !this.ui.any, p = s.player, e = this.fleeEl, f = this.fleeAt; cls(e, 'on', on); if (on && !this.fleeOn) { text(e, this.might.word); f.w = e.offsetWidth; f.h = e.offsetHeight; } this.fleeOn = on; if (!on) return;
    /* 体修变身后人有近两个高，符修变身后离地 */ const h = p.status('form_avatar') ? 3.9 : p.status('form_talisman') ? 2.9 : 2.25; this.cam.project(p.x, s.map.height(p.x, p.z) + p.y + h, p.z, innerWidth, innerHeight, this.pt); f.x = this.pt.x; f.y = Math.max(this.pt.y, innerHeight * 0.17 + f.h); css(e, 'transform', `translate(${Math.round(f.x)}px,${Math.round(f.y)}px) translate(-50%,-100%)`);
  }
  /** 头顶那句占的地方(NDC)，伤害数字绕着走；没亮为空 */
  get fleeZone(): Zone | null { if (!this.fleeOn) return null; const f = this.fleeAt, W = innerWidth, H = innerHeight; return { l: (f.x - f.w / 2) / W * 2 - 1, r: (f.x + f.w / 2) / W * 2 - 1, b: 1 - f.y / H * 2, t: 1 - (f.y - f.h) / H * 2 }; }
  private clash = 0; private late = false; private q2 = { x: 0, y: 0 };
  private barkers(s: Sim, dt: number): void { if (this.clash > 0) this.clash -= dt; for (const b of [...this.barks]) { if ((b.t -= dt) <= 0 || (this.clash > 0 && s.combatT > 0)) { b.e.remove(); this.barks.splice(this.barks.indexOf(b), 1); continue; } this.cam.project(b.x, s.map.height(b.x, b.z) + 2.5, b.z, innerWidth, innerHeight, this.pt); /* 他头上正挂着交谈提示：话往上让一格，不然互相压着 */ const n = this.nearAt, up = n && Math.hypot(n.x - b.x, n.z - b.z) < 1 ? this.prompt.offsetHeight : this.allies?.at(b.x, b.z) ?? 0; /* 不盖主角：横向碰上就抬到她头顶以上 */ let y = this.pt.y - up; const P = s.player, u = rem(), W2 = b.e.offsetWidth / 2, H2 = b.e.offsetHeight; this.cam.project(P.x, s.map.height(P.x, P.z) + 2.1, P.z, innerWidth, innerHeight, this.q2); if (Math.abs(this.pt.x - this.q2.x) < W2 + 2 * u && y > this.q2.y && y - H2 < this.q2.y + 7 * u) y = this.q2.y - 0.4 * u; css(b.e, 'transform', `translate(${Math.round(this.pt.x)}px,${Math.round(y)}px) translate(-50%,-100%)`); css(b.e, 'opacity', b.ok ? String(Math.min(1, b.t * 3)) : '0'); } }
}
