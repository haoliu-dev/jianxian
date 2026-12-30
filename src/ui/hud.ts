import { SLOT_CATS } from '../data/types';
import type { EventBus } from '../core/events';
import { DB } from '../data/registry';
import { ELEMENT_NAME, type ItemInstance } from '../data/types';
import { gateOf } from '../sim/combat';
import { temperAll } from '../sim/crafting';
import { equipBest, upgradeScore } from '../sim/itemeval';
import { MAX_LEVEL, xpNeed, MOMENTUM } from '../data/curves';
import type { CameraRig } from '../render/camera';
import { potionOf, cdOf, cooldownOf, costOf, resourceInfo, skillDef, variantsOf } from '../sim/hero';
import { REALM_NAMES } from '../sim/world_api';
import type { Sim } from '../sim/sim';
import type { Actor } from '../sim/actor';
import type { Action, Input } from '../input/input';
import { add, cls, css, esc, html, mmss, num, pulse, text } from './dom';
import { Ui } from './core';
import { glyph, initGlyphs, withKeys } from './glyph';
import { gemIcon, hex, icon, itemIcon, matIcon, potionIcon, skillIcon, statusIcon } from './icons';
import { Items } from './items';
import { guides, toneIcon } from './guides';
import { restOf } from './way';
import { breakWith } from './brace';
import { PoiseBar } from './poise';
import { Waymark } from './waymark';
import { Minimap } from './minimap';
import { Orb } from './orb';
import { bagView } from './panels/bag';
import { questsView, rewardText } from './panels/journal';
import { mapView } from './panels/map';
import { riftView, smithView } from './panels/npc';
import { sealsView } from './panels/seals';
import { paragonView, skillsView, SLOT_ACT } from './panels/skills';
import { face } from './portrait';
import { cinematicView, dialogueView, loreView } from './panels/story';
import { AllyTags } from './ally';
import { reply, shopOf } from './talk';
import { menuView, settingsView, type MenuHooks } from './panels/system';
import { cmpBegin, compare } from './tooltip';
import { Tutorial } from './tutorial';

interface SlotEl { root: HTMLElement; ic: HTMLElement; cd: HTMLElement; num: HTMLElement; ch: HTMLElement; id: string }
/** 寻常喝一口的间隔是 0.6 秒，超过它才算被禁了药 */ const BAN = 0.7;
type Tone = 'info' | 'good' | 'bad' | 'epic';
interface Ceremony { html: string; cls: string; time: number; pri: number; snd?: 'stamp' }
/** 战斗 HUD：只读 sim，订阅事件；点击通过 input / Ui 反馈。 */
export class Hud {
  readonly root: HTMLElement; readonly ui: Ui; readonly items: Items; readonly map = new Minimap(); readonly dialogue: ReturnType<typeof dialogueView>; readonly cinematic: ReturnType<typeof cinematicView>; private lore: ReturnType<typeof loreView>; readonly tutorial: Tutorial;
  private hp = new Orb(['#ff5a3c', '#a8160e', '#3c0505']); private mp = new Orb(['#a8dcff', '#2f7ac8', '#0a1f4a']); private mpCls = ''; private hpT: HTMLElement; private mpT: HTMLElement; private slots: SlotEl[] = []; private mom: HTMLElement; private momI: HTMLElement; private momT: HTMLElement; private momK = 0; private potion: SlotEl; private xp: HTMLElement; private lv: HTMLElement; private xpT: HTMLElement; private potId = '';
  private target: HTMLElement; private tName: HTMLElement; private tSub: HTMLElement; private tBar: HTMLElement; private tLag: HTMLElement; private tid = 0; private tT = 0; private lag = 1; private boss: HTMLElement; private bId = 0; private bLag = 1; private bT = 0;
  private labels: HTMLElement; private prompt: HTMLElement; private notices: HTMLElement; private feed: HTMLElement; private title: HTMLElement; private stage: HTMLElement; private queue: Ceremony[] = []; private stageT = 0; private streak: HTMLElement; private streakT = 0; private deadEl: HTMLElement; private buffs: HTMLElement; private buffKey = ''; private area: HTMLElement; private track: HTMLElement; private voice: HTMLElement; private voiceT = 0; private allies?: AllyTags; private nearAt: { x: number; z: number } | null = null; private barks: { e: HTMLElement; x: number; z: number; t: number; ok?: boolean }[] = []; private saveEl: HTMLElement; private low: HTMLElement; private fps: HTMLElement; showFps = false;
  private overlay = false; private pt = { x: 0, y: 0 }; private frame = 0; private full = 0; private onPlay = false; private better: { uid: number; t: number } | null = null; private betterEl: HTMLElement; /** 「更强」卡片阈值（0.08 = 8%） */ upAt = 0.08; private lvup: HTMLElement; private lvT = 0; private trialEl: HTMLElement; private trialK = 0; private cur: Ceremony | null = null;

  constructor(parent: HTMLElement, private sim: () => Sim, private bus: EventBus, private input: Input, private cam: CameraRig, hooks: MenuHooks, doll: () => string) {
    initGlyphs(input); this.root = add(parent, 'div', 'hud'); this.ui = new Ui(parent, bus, input); this.ui.tip.sim = sim; this.items = new Items(this.ui, sim); const ui = this.ui, msg = (t: string, k: Tone = 'info'): void => { this.notice(t, k); }; this.items.onMsg = msg;
    this.low = add(this.root, 'div', 'lowlife'); this.labels = add(this.root, 'div', 'labels');
    const bar = add(this.root, 'div', 'bar'), L = add(bar, 'div', 'orb l'); L.appendChild(this.hp.cv); this.hpT = add(L, 'span'); const mid = add(bar, 'div', 'mid'); this.buffs = add(mid, 'div', 'buffs'); this.mom = add(mid, 'div', 'mom'); this.mom.innerHTML = '<b>势</b><div><i></i></div><em></em>'; this.mom.dataset.tip = 't:势：打满一套普攻、放出范围攻击、斩妖都会涨，不会自己掉。满了便可放绝技'; this.momI = this.mom.querySelector('i')!; this.momT = this.mom.querySelector('em')!; const row = add(mid, 'div', 'row');
    const slot = (c: string, a: Action): SlotEl => { const r = add(row, 'div', 'sl ' + c); const s = { root: r, ic: add(r, 'div', 'ic'), cd: add(r, 'div', 'cd'), num: add(r, 'b', 'num'), ch: add(r, 'i', 'ch'), id: '' }; r.insertAdjacentHTML('beforeend', glyph(a)); return s; };
    this.potion = slot('po', 'potion'); this.potion.root.dataset.tip = 'potion:'; for (const i of [0, 1, 2, 3, 4]) { const s = slot(i === 3 ? 'ult' : 'main', SLOT_ACT[i]!); this.slots[i] = s; s.root.addEventListener('click', () => ui.toggle('skills')); }
    ui.tip.providers.potion = () => { const h = this.sim().hero, d = potionOf(h); return d ? `<div class="tt sk"><h4>${d.name}</h4><p>${d.desc}</p><div class="sub">再斩 ${Math.max(0, d.killsPerCharge - h.killsToPotion)} 敌回充一枚</div></div>` : ''; };
    const R = add(bar, 'div', 'orb r'); R.appendChild(this.mp.cv); this.mpT = add(R, 'span'); const xb = add(mid, 'div', 'xp'); this.xp = add(xb, 'i'); this.lv = add(xb, 'b'); this.xpT = add(xb, 'span'); this.lvup = add(mid, 'div', 'lvup'); this.trialEl = add(this.root, 'button', 'trialb'); this.trialEl.dataset.tip = 't:劫云落雷九十秒，撑过去便破境；撑不过，不伤分毫'; const hold = (on: boolean) => (): void => { this.trialP = on; }; this.trialEl.addEventListener('pointerdown', hold(true)); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) this.trialEl.addEventListener(k, hold(false)); this.trialEl.addEventListener('contextmenu', (e) => e.preventDefault());
    this.target = add(this.root, 'div', 'target'); this.tName = add(this.target, 'h3'); const tb = add(this.target, 'div', 'hb'); this.tLag = add(tb, 'i', 'lag'); this.tBar = add(tb, 'i', 'v'); add(tb, 'i', 'bk'); this.tSub = add(this.target, 'p'); this.boss = add(this.root, 'div', 'boss');
    const side = add(this.root, 'div', 'side'), mm = add(side, 'div', 'mini'); this.area = add(mm, 'div', 'an'); mm.appendChild(this.map.small); mm.insertAdjacentHTML('beforeend', `<div class="mk">${glyph('map')}</div>`); mm.addEventListener('click', () => { if (this.sim().combatT <= 0) ui.toggle('map'); }); this.track = add(side, 'div', 'track');
    this.map.over.className = 'over'; this.root.appendChild(this.map.over); this.prompt = add(this.root, 'div', 'prompt'); this.brk = add(this.root, 'div', 'prompt brk'); this.notices = add(this.root, 'div', 'notices'); this.betterEl = add(this.root, 'div', 'better'); this.betterEl.addEventListener('click', () => this.wear()); this.feed = add(this.root, 'div', 'feed'); this.title = add(this.root, 'div', 'title'); this.stage = add(this.root, 'div', 'stage'); this.streak = add(this.root, 'div', 'streak'); this.voice = add(this.root, 'div', 'voice'); this.saveEl = add(this.root, 'div', 'saving', `${icon('scroll', '#e8cf94', false)}<span>已录</span>`); this.fps = add(this.root, 'div', 'fps'); this.deadEl = add(this.root, 'div', 'dead');
    this.root.addEventListener('pointerover', (e) => { if (input.device === 'kbm') ui.tip.over((e.target as HTMLElement).closest<HTMLElement>('[data-tip]')); }); this.root.addEventListener('pointerleave', () => ui.tip.over(null));
    const c = { ui, sim, msg }; this.dialogue = dialogueView(ui, sim, (npc) => { const sv = npc && shopOf(this.sim(), npc); if (this.input.tempo.end(sv ? sv.panel : '') && sv && !this.ui.any) this.ui.open(sv.panel, sv.arg); }); this.cinematic = cinematicView(ui, sim); this.lore = loreView(ui);
    for (const v of [bagView(ui, sim, () => this.wear(), doll), skillsView(ui, sim, msg), paragonView(ui, sim), questsView(ui, sim), mapView(ui, sim, this.map, msg), smithView(c), riftView(c), sealsView(ui, sim, msg), menuView(ui, hooks), settingsView(ui, hooks, input)]) ui.register(v);
    ui.onChange = () => { input.blocked = ui.any || ui.onScreen; bus.emit('game:pause', { paused: ui.any }); }; this.tutorial = new Tutorial(this.tutorEl = add(this.root, 'div', 'hints'), bus, input, sim); this.wire();
  }
  /** 兼容旧脚本：G.game.hud.panels */
  get panels(): Ui { return this.ui; }
  private titleT = 0;
  private slotOf(skill: string): SlotEl | undefined { return this.slots[this.sim().hero.slots.findIndex((s) => s?.skill === skill)]; }
  private wire(): void {
    const b = this.bus;
    b.on('hit', (e) => { if (!e.byPlayer) return; const c = this.sim().byId.get(this.tid), t = this.sim().byId.get(e.target); if (t?.tier === 'boss') return; const keepElite = c && !c.dead && c.elite && !t?.elite && this.tT > 0.5, keepHover = this.input.aim.hover && c && !c.dead && !t?.elite; if (this.tid !== e.target && !keepElite && !keepHover) { this.tid = e.target; this.lag = t ? t.life / t.maxLife : 1; } if (this.tid === e.target) this.tT = 3; });
    b.on('player:hurt', (e) => this.hp.kick(1.5 + e.pct * 14)); b.on('player:lowlife', (e) => cls(this.low, 'on', e.on));
    b.on('skill:cast', (e) => { if (e.kind !== 'player') return; this.mp.kick(0.7); const s = this.slotOf(e.skill); if (s) pulse(s.root, 'use'); }); b.on('skill:ready', (e) => { const s = this.slotOf(e.skill); if (s) pulse(s.root, 'rdy'); }); b.on('player:potion', () => pulse(this.potion.root, 'use'));
    b.on('skill:denied', (e) => { const s = e.skill === 'potion' ? this.potion : this.slotOf(e.skill); if (e.skill === 'potion') { const w = this.sim().hero.potionCd; if (e.reason !== 'cooldown') this.potionTip(e.reason === 'empty' ? '丹药已尽' : '气血已满'); else if (w > BAN) this.potionTip(`${Math.ceil(w)} 秒内喝不了药`); } if (s) pulse(s.root, 'no'); if (e.reason === 'momentum') this.notice('势未满：普攻打满一套、放范围攻击、斩妖都会涨势', 'info'); if (e.reason === 'resource') this.notice(resourceInfo(this.sim().hero.cls).name + '不足', 'bad'); }); b.on('notice', (e) => { this.notice(e.text, e.tone); });
    b.on('portal', (e) => { if (e.phase === 'wait') this.notice('收招站稳便回城', 'info'); else if (e.phase === 'cancel' && e.reason !== 'dead') this.notice(e.reason === 'busy' ? '没能停下，回城作罢' : '回城被打断', 'bad'); }); b.on('gem:fuse', (e) => { const n = DB.gems.get(e.gem)?.tiers[e.tier]; if (n) this.pick(gemIcon(e.gem, e.tier), `三合一　${n}`, 'q-rare'); });
    b.on('boss:start', (e) => { this.bId = e.actor; this.bLag = 1; this.bT = 0; const d = DB.bosses.get(e.def); this.boss.innerHTML = `<h3>${e.name}</h3><p>${e.title}</p><div class="bb"><i class="lag"></i><i class="v"></i><i class="bk"></i>${(d?.phases ?? []).filter((p) => p.at < 1).map((p) => `<u style="left:${p.at * 100}%"></u>`).join('')}</div>`; cls(this.boss, 'on', true); this.cut(); this.titleT = 1.7; this.title.innerHTML = `<h1>${e.name}</h1><p>${e.title}</p>`; this.title.classList.add('bossin'); pulse(this.title, 'on'); });
    b.on('boss:phase', (e) => { if (e.phase > 0) pulse(this.boss, 'ph'); /* 阶段名是内部叫法，不上屏；转阶段由血条闪光与头目台词交代 */ }); b.on('boss:end', (e) => { this.bId = 0; cls(this.boss, 'on', false); if (e.victory) this.cere('win', `<h2>伏诛</h2><p>${DB.bosses.get(e.def)?.name ?? ''}</p>`, 3.6, 'stamp'); });
    b.on('player:level', (e) => { // 升级不占屏幕中央：脚下光圈由 render 画，这里只在经验条旁落一行小字
      const par = e.level > MAX_LEVEL, sk = e.unlockedSkills.map((s) => DB.skills.get(s)?.name).filter(Boolean), ar = (e.autoRunes ?? []).flatMap((id) => { for (const s of DB.skills.values()) { const r = s.runes.find((x) => x.id === id); if (r) return [`${s.name}·${r.name}`]; } return []; });
      this.lvup.innerHTML = `<b>${par ? `道行 ${e.level - MAX_LEVEL} 重` : `修为精进　${e.level} 级`}</b>${sk.length ? `<span>新招　${sk.join('、')}</span>` : ''}${!ar.length && e.unlockedSkills.some((id) => { const d = DB.skills.get(id); return d && variantsOf(this.sim(), SLOT_CATS.indexOf(d.category))[0]?.id !== id; }) ? `<span class="rn">${glyph('skills')}功法里可换上此招</span>` : ''}${ar.length ? `<span class="rn">${ar.length > 2 ? `已附 ${ar.length} 枚符纹` : `已附　${ar.join('、')}`}　${glyph('skills')}可在功法更换</span>` : ''}`; this.lvT = ar.length ? 6.5 : sk.length ? 5 : 2.6; cls(this.lvup, 'on', true); pulse(this.lv, 'up'); });
    b.on('player:realm', (e) => { const n = DB.realms.get(String(e.realm))?.name ?? REALM_NAMES[e.realm]; if (e.phase === 'success') this.cere('realm', `<h2>破境</h2><div class="big">${n}</div><p>天劫已渡，劫云自散${potionOf(this.sim().hero).unlockRealm === e.realm ? `　丹药化为${potionOf(this.sim().hero).name}` : ''}</p>`, 5, 'stamp'); else if (e.phase === 'fail') this.notice('劫数未满，改日再来', 'bad'); else if (e.phase === 'ready') this.notice(`修为已足，可渡${n}之劫`, 'epic'); });
    b.on('player:streak', (e) => { if (e.count) { if (e.count < 5) return; this.streak.innerHTML = `<b>${e.count}</b>连斩`; this.streak.style.setProperty('--k', String(Math.min(1, e.count / 60))); this.streakT = 3; pulse(this.streak, 'hit'); } else { this.streak.innerHTML = `<b>${e.best}</b>连斩<small>修为 +${num(e.bonusXp)}</small>`; this.streakT = 1.6; } });
    b.on('lore:read', (e) => { const k = DB.lore.get(e.id)?.kind; this.lore.show(e.title, e.text, k === 'letter' ? '书信' : k === 'talk' ? '口述' : '残碑'); this.ui.push(this.lore); });
    b.on('quest:update', (e) => { this.input.tempo.quest(); const q = DB.quests.get(e.quest); if (!q) return; if (e.state === 'step' || e.state === 'done') { this.tickS = q.steps[e.state === 'step' ? e.step - 1 : q.steps.length - 1]?.text ?? ''; this.tickT = 2; } if (e.state === 'started') this.cere('qst', `<small>${q.kind === 'main' ? '主线' : '支线'}</small><h2>${q.name}</h2><p>${q.steps[0]?.text ?? ''}</p>`, 3.2, 'stamp'); else if (e.state === 'done') this.cere('qst done', `<small>了结</small><h2>${q.name}</h2><p>${rewardText(this.sim(), q)}</p>`, 3.6, 'stamp'); else if (e.state === 'step') pulse(this.track, 'up'); });
    b.on('event:state', (e) => { if (e.state === 'success') this.cere('qst done', `<small>奇遇</small><h2>${e.name}</h2><p>了结</p>`, 2.6); else if (e.state === 'failed') this.notice(`${e.name}　未成`, 'bad'); });
    b.on('drop:pickup', (e) => {
      if (e.kind === 'gold') this.pickSum('gold', '灵石', e.amount); else if (e.kind === 'ember') this.pickSum('ember', '余烬', e.amount); else if (e.kind === 'gem') this.pick(this.gemIco(e.name), e.name, 'q-rare');
      else if (e.kind === 'item') { if (e.ember > 0) this.pickSum('ember', '余烬', e.ember); else if (e.worn) { const it = Object.values(this.sim().hero.equip).find((i) => i.uid === e.uid); this.pick(it ? itemIcon(it) : '', `已穿上　${e.name}`, 'q-' + e.quality); if (e.quality === 'legendary' || e.quality === 'set') this.legendary(it, e.name); } else { const it = this.sim().hero.bag.find((i) => i?.uid === e.uid) ?? undefined, big = e.upgrade && !!it && upgradeScore(this.sim(), it) >= this.upAt; if (e.quality === 'legendary' || e.quality === 'set') this.legendary(it, e.name); else if (!big) this.pick(it ? itemIcon(it) : '', e.name, 'q-' + e.quality); if (big && it) this.stronger(it); } }
      if (this.ui.any) this.ui.invalidate();
    });
    b.on('player:momentum', (e) => { if (e.filled) { pulse(this.mom, 'fill'); pulse(this.slots[3]!.root, 'rdy'); } }); b.on('player:loadout', () => { for (const s of this.slots) s.id = ''; }); b.on('voice', (e) => this.subtitle(e));
    b.on('bark', (e) => this.bark(e.text, e.x, e.z));
    b.on('cinematic', (e) => { const c = DB.cinematics.get(e.id); if (e.phase === 'end') this.input.tempo.film(); if (e.phase === 'start' && c) this.cinematic.play(c, () => {}); }); b.on('ui:open', (e) => this.openArg(e.panel, e.arg)); b.on('object:interact', (e) => { if (e.kind === 'npc') this.talk(e.def); });
    b.on('player:death', (e) => { this.deadEl.innerHTML = `<h1>身死道未消</h1><p>${e.by ? `殁于 <b>${esc(e.by)}</b>` : ''}</p><p class="soul"></p>`; }); b.on('game:save', (e) => { if (e.ok) pulse(this.saveEl, 'on'); else this.notice('存档写入失败：浏览器存储已满或被禁用', 'bad'); }); b.on('area:enter', () => { this.boss.classList.remove('on'); this.bId = 0; this.tT = 0; for (const x of this.barks) x.e.remove(); this.barks = []; });
  }
  private gemIco(name: string): string { for (const g of DB.gems.values()) { const t = g.tiers.indexOf(name); if (t >= 0) return gemIcon(g.id, t); } return ''; }
  /** 世界层请求开面板 */
  private openArg(p: string, arg?: string): void { if (p === 'dialogue') { const d = arg ? DB.dialogues.get(arg) : undefined; if (d) this.dialogue.play(d); return; } if (p === 'npc') { if (arg) this.talk(arg); return; } if (p === 'waypoints' || p === 'waypoint') { this.ui.open('map', 'world'); return; } this.ui.open(p === 'char' ? 'bag' : p, arg); }
  /** 与 NPC 说话：有新话先说话，说完开铺；没有就直接开铺，纯闲人则闲谈；不在镇上不开铺，只把方才那句再说一遍。 */
  talk(npc: string): void { if (this.ui.any) return; const s = this.sim(), R = reply(s, npc); if (!R) return; if ('say' in R) { this.input.tempo.begin(); this.dialogue.play(R.say, npc); } else if ('open' in R) { if (this.input.tempo.ask(R.open.panel)) this.ui.open(R.open.panel, R.open.arg); } else { const a = s.actors.find((x) => x.kind === 'npc' && x.defId === npc); if (a) this.bark(R.again, a.x, a.z); } }
  private bark(text: string, x: number, z: number): void { const old = this.barks.find((k) => Math.hypot(k.x - x, k.z - z) < 1); if (old) { old.e.remove(); this.barks.splice(this.barks.indexOf(old), 1); } const d = add(this.labels, 'div', 'bark'); d.textContent = text; this.barks.push({ e: d, x, z, t: 2.4 + text.length * 0.12 }); }
  // ───── 提示 ─────
  notice(t: string, tone: Tone): void { const last = this.notices.lastElementChild as HTMLElement | null; if (last?.textContent === t) { pulse(last, 'in'); return; } const e = add(this.notices, 'div', 'in ' + tone); if (t.includes('{')) e.innerHTML = withKeys(t); else e.textContent = t; setTimeout(() => e.remove(), t.includes('{') ? 5200 : 2600); while (this.notices.children.length > 4) this.notices.firstChild!.remove(); }
  private pick(ic: string, name: string, q: string): void { const e = add(this.feed, 'div', q, `${ic}<span>${esc(name)}</span>`); setTimeout(() => e.remove(), 4200); while (this.feed.children.length > 6) this.feed.firstChild!.remove(); }
  /** 灵石、余烬：短时间内合并成一行滚动累加 */
  private sums = new Map<string, { e: HTMLElement; n: number; tm: number }>();
  private pickSum(id: 'gold' | 'ember', name: string, n: number): void { let q = this.sums.get(id); if (!q?.e.isConnected) { q = { e: add(this.feed, 'div', id), n: 0, tm: 0 }; this.sums.set(id, q); } q.n += n; const e = q.e; e.innerHTML = `${matIcon(id)}<span>${name} +${num(q.n)}</span>`; clearTimeout(q.tm); q.tm = window.setTimeout(() => e.remove(), 2600); }
  /** 更强的装备到手：屏侧卡片，12 秒内按一键换上，不打断战斗 */
  private stronger(it: ItemInstance): void { const s = this.sim(); cmpBegin(s); const c = compare(s, it); if (!c) return; const pc = (x: number, n: string): string => (Math.abs(x) < 0.005 ? '' : `<em class="${x > 0 ? 'up' : 'dn'}">${n} ${x > 0 ? '+' : '−'}${Math.abs(Math.round(x * 100))}%</em>`); this.better = { uid: it.uid, t: 12 }; this.betterEl.innerHTML = `<div class="cell has q-${it.quality}">${itemIcon(it)}</div><div><small>更强</small><b class="q-${it.quality}">${esc(it.name)}</b><p>${pc(c.damage, '伤害')}${pc(c.toughness, '坚韧')}</p></div><span class="k">${glyph('wear')}换上</span>`; this.betterEl.classList.add('on'); pulse(this.betterEl, 'pop'); }
  /** 换装键：行囊里所有更强的都换上，余烬够就顺手强化 */
  wear(): void {
    const s = this.sim(); if (s.player.dead) return; const n = equipBest(s), r = temperAll(s), k = r.ok ? r.count : 0; this.notice(n || k ? [n ? `换上 ${n} 件更强的` : '', k ? `强化 ${k} 次` : ''].filter(Boolean).join('，') : '身上已是最好的', n || k ? 'good' : 'info'); this.ui.snd(n ? 'equip' : k ? 'stamp' : 'error'); this.better = null; cls(this.betterEl, 'on', false);
  }
  private banMax = 0;
  private trialP = false;
  /** 引动天劫：快捷键或经验条旁的按钮，都要按住，免得误触 */
  private trial(): void { const r = this.sim().world.startTrial(); this.ui.snd(r.ok ? 'stamp' : 'error'); if (!r.ok) this.notice(r.reason, 'bad'); }
  private trialBar(s: Sim, dt: number): void {
    if (this.frame % 10 === 1) { const t = s.world.trial(), on = !!t && !t.locked && !s.trial && !s.player.dead && !this.bId && s.combatT <= 0; cls(this.trialEl, 'on', on); if (on) { html(this.trialEl, `${icon('ta_storm', '#c8dcff')}<b>${t.realm.name}之劫</b>${t.bar ? `<span>${t.bar}</span>` : `<span>按住</span>${glyph('trial')}<span>渡劫</span>`}`); cls(this.trialEl, 'nogo', !!t.bar); } }
    const can = this.trialEl.classList.contains('on') && !this.trialEl.classList.contains('nogo') && !this.ui.any; if (!can) this.trialP = false; if (can && (this.trialP || this.input.held('trial'))) { if (this.trialK < 1 && (this.trialK += dt / 0.7) >= 1) this.trial(); } else this.trialK = 0; css(this.trialEl, '--h', Math.min(1, this.trialK).toFixed(3));
  }
  private holdEl: HTMLElement | null = null;
  /** 守阵时走出圈外：中上方大字倒数，回圈立刻收 */
  private holdOut(s: Sim): void { const h = s.player.dead || s.cine ? null : s.world.hold(), on = !!h && h.left !== null; if (!on && !this.holdEl) return; const e = (this.holdEl ??= add(this.root, 'div', 'holdout', '<span>回到圈里</span><b></b>')); cls(e, 'on', on); if (on) { const n = String(Math.ceil(h!.left!)), b = e.lastElementChild as HTMLElement; if (b.textContent !== n) { text(b, n); pulse(b, 'tick'); } } }
  /** 喝不了丹药的原因写在药格上方，眼睛本来就看着那里 */
  private potionTip(t: string): void { this.potion.root.querySelector('.tipup')?.remove(); const e = add(this.potion.root, 'div', 'tipup'); e.textContent = t; setTimeout(() => e.remove(), 1600); }
  /** 仪式只有一个舞台：仙器 5 > 破境 4 > 其余 2。仙器立即登台，被打断的稍后补完。 */
  private cere(c: string, h: string, time: number, snd?: 'stamp'): void {
    const pri = c.startsWith('leg') ? 5 : c === 'realm' || c === 'win' ? 4 : 2, q: Ceremony = { html: h, cls: c, time, pri, ...(snd ? { snd } : {}) }; if (pri === 5 && (this.cur?.pri ?? 9) < 5) this.cut(); if (pri === 5) { this.titleT = 0; if (this.stageT < 0) this.stageT = 0; this.title.classList.remove('on'); }
    const at = this.queue.findIndex((x) => x.pri < pri); this.queue.splice(at < 0 ? this.queue.length : at, 0, q); if (this.queue.length > 5) this.queue.pop();
  }
  /** 清空舞台；演了不到六成的放回队首 */
  private cut(): void { const c = this.cur; if (c && this.stageT > c.time * 0.4) this.queue.unshift(c); this.cur = null; this.stage.className = 'stage'; this.stageT = 0; }
  private legendary(it: ItemInstance | undefined, name: string): void { if (this.sim().combatT > 0) this.pick(it ? itemIcon(it) : '', `获得${it?.set ? '套装' : '仙器'}　${name}`, `q-${it?.set ? 'set' : 'legendary'} lg`); const L = it?.legendary ? DB.legendaries.get(it.legendary) : undefined, S = it?.set ? DB.sets.get(it.set) : undefined; this.cere(S ? 'leg set' : 'leg', `<div class="ic">${it ? itemIcon(it) : ''}</div><div><small>${it?.ancient ? '上古' : ''}${S ? '套装' : '仙器'}</small><b>${esc(name)}</b><p>${L ? L.desc(it!.roll ?? 0) : S ? S.name : ''}</p></div>`, 5.2); }
  private ceremonies(s: Sim, dt: number): void {
    /* 交战时场中央留给战斗：仙器、任务一类先记着，脱战再完整演；只有伏诛与破境当场就演 */ const fight = s.combatT > 0; if (fight && this.cur && this.cur.pri !== 4) this.cut();
    if ((this.titleT -= dt) > 0) return; if (this.title.classList.contains('bossin')) this.title.classList.remove('on', 'bossin'); if (this.stageT > 0) { this.stageT -= dt; if (this.stageT <= 0) { this.stage.className = 'stage'; this.stageT = -0.25; this.cur = null; } return; } if (this.stageT < 0) { this.stageT = Math.min(0, this.stageT + dt); return; } const at = fight ? this.queue.findIndex((x) => x.pri === 4) : 0, q = at < 0 ? undefined : this.queue.splice(at, 1)[0]; if (!q) return; this.cur = q; this.stage.innerHTML = q.html; this.stage.className = 'stage on ' + q.cls; this.stage.style.setProperty('--t', q.time + 's'); this.stageT = this.queue.length > 2 ? q.time * 0.6 : q.time; if (q.snd) this.bus.emit('ui:sound', { id: q.snd }); }
  /** 读图结束后由 game 调用：区域名浮现 */
  arrived(): void { const s = this.sim(), d = s.map.def; this.title.classList.remove('bossin'); this.title.innerHTML = `<h1>${d.name}</h1><p>${DB.areaTexts.get(d.id)?.subtitle ?? d.subtitle}</p>`; pulse(this.title, 'on'); this.titleT = 4.2; this.onPlay = true; if (this.mpCls !== s.hero.cls) { this.mpCls = s.hero.cls; this.mp.setHue(s.hero.cls === 'sword' ? ['#a8dcff', '#2f7ac8', '#0a1f4a'] : s.hero.cls === 'talisman' ? ['#c8ffe0', '#2f9a78', '#06302a'] : ['#ffd08a', '#c8641e', '#4a1804']); } this.hp.snap(s.player.life / s.player.maxLife); for (const x of this.slots) x.id = ''; this.potId = ''; this.frame = 0; }
  show(on: boolean): void { this.onPlay = on; cls(this.root, 'off', !on); if (!on) { this.queue = []; this.cur = null; this.stage.className = 'stage'; this.voice.classList.remove('on'); this.voiceT = 0; this.subs = []; this.feed.innerHTML = this.notices.innerHTML = ''; } }
  toggleOverlay(): void { this.overlay = !this.overlay; cls(this.root, 'omap', this.overlay); }

  update(dt: number): void {
    this.ui.update(dt); if (!this.onPlay) return; const s = this.sim(), h = s.hero, p = s.player; this.frame++; if (this.ui.isOpen('bag')) this.items.frame(); const bigMap = this.ui.isOpen('map') && this.map.big.isConnected; this.map.update(s, dt, bigMap, this.overlay); cls(this.root, 'dim', this.ui.any); if (this.ui.any && this.frame > 5 && this.frame % 12) return;
    const life = Math.max(0, p.life / p.maxLife), R = resourceInfo(h.cls), rk = p.resource / p.stats.get('maxResource'); this.full += ((rk >= 0.999 ? 1 : 0) - this.full) * Math.min(1, dt * 6); if (this.frame % 2 === 0) { this.hp.draw(life, dt * 2, 0, p.shield > 0 ? Math.min(1, p.shield / p.maxLife) : 0); this.mp.draw(rk, dt * 2, this.full); } text(this.hpT, p.shield > 0 ? `${Math.ceil(p.life)} +${Math.ceil(p.shield)}` : `${Math.min(Math.ceil(p.life), Math.round(p.maxLife))} / ${Math.round(p.maxLife)}`); text(this.mpT, `${R.name} ${Math.floor(p.resource)}`);
    this.slots.forEach((e, i) => {
      const l = h.slots[i]; if (!l) { if (e.id !== '-') { e.id = '-'; e.ic.innerHTML = ''; } const at = variantsOf(s, i)[0]?.unlock ?? 0; if (e.root.dataset.tip !== `t:${at} 级习得`) e.root.dataset.tip = `t:${at} 级习得`; cls(e.root, 'empty', true); text(e.num, at ? `${at}级` : ''); text(e.ch, ''); css(e.cd, '--k', '0'); return; } const d = skillDef(s, l.skill); if (e.id !== l.skill) { e.id = l.skill; e.ic.innerHTML = skillIcon(DB.skills.get(l.skill)!); e.root.dataset.tip = 'skill:' + l.skill; e.root.style.setProperty('--c', hex(d.color)); } cls(e.root, 'empty', false);
      const c = cdOf(s, l.skill), full = cooldownOf(s, l.skill), ult = i === 3, k = ult ? 1 - h.momentum / 100 : c.charges < c.max && full ? Math.min(1, c.t / full) : 0; if (ult) { css(e.cd, 'transform', `scaleY(${k.toFixed(3)})`); cls(e.root, 'full', k <= 0); } else css(e.cd, '--k', k.toFixed(3)); cls(e.cd, 'soft', c.charges > 0); cls(e.root, 'cool', ult ? h.momentum < 100 : c.charges <= 0 && c.t > 0); text(e.num, ult ? '' : c.charges <= 0 && c.t > 0 ? (c.t < 1 ? c.t.toFixed(1) : String(Math.ceil(c.t))) : ''); text(e.ch, c.max > 1 ? String(c.charges) : ''); cls(e.root, 'poor', p.resource < costOf(s, l.skill)); cls(e.root, 'held', this.input.held(SLOT_ACT[i]!));
    });
    const mk = h.slots[3] ? h.momentum / MOMENTUM.max : 0; cls(this.mom, 'off', !h.slots[3]); this.momK += (mk - this.momK) * Math.min(1, dt * 14); css(this.momI, 'transform', `scaleX(${this.momK.toFixed(4)})`); cls(this.mom, 'full', mk >= 1); text(this.momT, !h.slots[3] ? '' : mk >= 1 ? '可放' : `${Math.floor(mk * 100)}%`);
    const pc = h.potionCd, ban = pc > (this.banMax ? 0 : BAN); if (ban) this.banMax = Math.max(this.banMax, pc); else if (this.banMax) { this.banMax = 0; pulse(this.potion.root, 'rdy'); } cls(this.potion.root, 'ban', ban); css(this.potion.cd, '--k', ban ? (pc / this.banMax).toFixed(3) : '0'); text(this.potion.num, ban ? String(Math.ceil(pc)) : '');
    text(this.potion.ch, String(h.potions)); cls(this.potion.root, 'poor', h.potions <= 0); cls(this.potion.root, 'need', life < 0.35 && !ban && h.potions > 0 && !p.dead); const pid = potionOf(h).id; if (this.potId !== pid) { this.potId = pid; this.potion.ic.innerHTML = potionIcon(pid); }
    const dao = h.level >= MAX_LEVEL, need = dao ? 40000 * Math.pow(1.03, h.paragonLevel) : xpNeed(h.level), cur = dao ? h.paragonXp : h.xp; css(this.xp, 'transform', `scaleX(${Math.min(1, cur / need).toFixed(4)})`); text(this.lv, dao ? '道 ' + h.paragonLevel : String(h.level)); text(this.xpT, `${num(cur)} / ${num(need)}`);
    if (this.frame % 6 === 0) this.status(s); if (this.frame % 10 === 1) this.tracker(s); this.targetBar(s, dt); this.bossBar(s, dt); this.ceremonies(s, dt); this.trialBar(s, dt); (this.way ??= new Waymark(this.root)).update(s, this.cam, dt); (this.allies ??= new AllyTags(this.labels)).update(s, this.cam); if (this.tickT > 0) this.tickT -= dt; if (this.lvT > 0 && (this.lvT -= dt) <= 0) cls(this.lvup, 'on', false); cls(this.root, 'bossf', this.bId > 0); /* 技能栏上方同时只放一条：升级与新招说明 > 教学 > 台词。教学退回队首稍后再讲，台词挪到画面上方照常放完 */ if (this.frame % 10 === 1) this.duel = s.actors.some((a) => a.tier === 'miniboss' && !a.dead && !a.good && !!a.ai && a.ai.mode !== 'ambush' && Math.hypot(a.x - p.x, a.z - p.z) < (a.ai.mode === 'idle' ? 16 : 30) /* 眼看要碰上也不开口，免得刚冒头又收回 */); this.tutorial.hold = this.bId > 0 || this.duel || this.lvT > 0; this.tutorial.later = this.voiceT > 0; this.tutorial.update(dt); if (this.lvT > 0 || this.tutorEl.classList.contains('on')) cls(this.voice, 'vtop', true); this.holdOut(s); if (this.better && ((this.better.t -= dt) <= 0 || !s.hero.bag.some((x) => x?.uid === this.better!.uid))) { this.better = null; cls(this.betterEl, 'on', false); } if (this.streakT > 0 && (this.streakT -= dt) <= 0) this.streak.innerHTML = '';
    this.subtitles(dt); cls(this.deadEl, 'on', p.dead); if (p.dead) { const c = this.deadEl.querySelector<HTMLElement>('.soul'); if (c) text(c, `魂归引魂灯　${Math.max(1, Math.ceil(s.respawnT))}`); } this.barkers(s, dt);
    const br = p.dead || s.cine ? undefined : s.actors.filter((a) => !a.dead && a.flags.braced && a.action && Math.hypot(a.x - p.x, a.z - p.z) < 16).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; const bw = br ? breakWith(s) : null; cls(this.brk, 'on', !!bw); if (br && bw) { html(this.brk, `${glyph(bw.key)}<span>${bw.text}</span>`); cls(this.brk, 'no', !bw.ok); this.cam.project(br.x, s.map.height(br.x, br.z) + br.y + br.height + 0.5, br.z, innerWidth, innerHeight, this.pt); css(this.brk, 'transform', `translate(${Math.round(this.pt.x)}px,${Math.round(Math.max(this.pt.y, innerHeight * 0.17))}px) translate(-50%,-100%)`); }
    cls(this.root, 'infight', s.combatT > 0); const near = p.dead || s.cine ? null : s.atHand(); cls(this.prompt, 'on', !!near); this.nearAt = near; if (near) { html(this.prompt, `${glyph('interact')}<span>${esc(near.label)}</span>`); this.cam.project(near.x, s.map.height(near.x, near.z) + 2.3, near.z, innerWidth, innerHeight, this.pt); css(this.prompt, 'transform', `translate(${Math.round(this.pt.x)}px,${Math.round(this.pt.y)}px) translate(-50%,-100%)`); }
    cls(this.root, 'cine', !!s.cine); cls(this.fps, 'on', this.showFps);
  }
  setFps(n: number): void { if (this.showFps) text(this.fps, n + ' 帧'); }
  private status(s: Sim): void { const l = s.player.statuses.filter((x) => !x.def.hidden).sort((a, b) => Number(a.def.kind === 'buff') - Number(b.def.kind === 'buff')).slice(0, 12), left = (x: (typeof l)[number]): string => (x.dur > 3 && x.t < 9000 ? (x.t > 60 ? Math.ceil(x.t / 60) + '分' : String(Math.max(0, Math.ceil(x.t)))) : ''); const k = l.map((x) => x.def.id + x.stacks + left(x)).join(); if (this.buffKey === k) return; this.buffKey = k; this.buffs.innerHTML = l.map((x) => `<div class="${x.def.kind}" data-tip="status:${x.def.id}">${statusIcon(x.def.id)}<b>${x.stacks > 1 ? x.stacks : ''}</b><small>${left(x)}</small></div>`).join(''); }
  private way: Waymark | null = null; private tickT = 0; private tickS = '';
  private tracker(s: Sim): void {
    const G = guides(s), mark = (id: string): string => { const g = G.find((k) => k.quest === id); return g ? toneIcon(g.tone) : ''; }, far = (id: string): string => { const g = G.find((k) => k.quest === id), d = g?.tracked ? restOf(s) : 0; return d > 5 ? ` <i class="far">${d}米</i>` : ''; }, via = (id: string): string => { const g = G.find((k) => k.quest === id); return g?.kind === 'exit' && g.next ? `先往${g.next.name}　` : ''; };
    const W = s.world, id = W.tracked(), qs = W.quests(), q = qs.find((x) => x.def.id === id), ev = W.event(), rf = W.rift().running; let h = ''; const bar = (k: number): string => `<div class="xb"><i style="width:${Math.round(Math.min(1, k) * 100)}%"></i></div>`;
    if (rf) h += `<div class="tq rift"><b>${rf.name}${rf.layer > 1 ? ` ${rf.layer} 层` : ''}</b>${bar(rf.progress)}${rf.text ? `<span>${rf.text}</span>` : ''}${rf.timeLeft !== undefined ? `<span class="${rf.timeLeft < 60 ? 'hot' : ''}">余 ${mmss(rf.timeLeft)}</span>` : ''}</div>`; if (ev) h += `<div class="tq ev"><b>奇遇·${ev.name}</b><span>${ev.text.replace(/　([^　]+)$/, '　<u>$1</u>')}${ev.goal > 1 ? ` ${ev.progress}/${ev.goal}` : ''}${ev.timeLeft !== undefined ? ` <em>余 ${mmss(ev.timeLeft)}</em>` : ''}</span>${ev.goal > 1 ? bar(ev.progress / ev.goal) : ''}</div>`;
    if (this.tickT > 0 && this.tickS) h += `<div class="tq okd"><span>✓ ${this.tickS}</span></div>`; if (q && !rf) h += `<div class="tq k-${q.def.kind}"><b>${mark(q.def.id)}${q.def.name}${far(q.def.id)}</b><span>${via(q.def.id)}${q.text}${q.goal > 1 ? ` <em>${q.progress}/${q.goal}</em>` : ''}${q.timeLeft !== undefined ? ` <em>${mmss(q.timeLeft)}</em>` : ''}</span></div>`; for (const b of qs.filter((x) => x.def.kind === 'side' && !x.done && x.def.id !== id && x.def.steps.some((t) => t.area === s.map.def.id)).slice(0, 2)) h += `<div class="tq sm"><b>${mark(b.def.id)}${b.def.name}</b><span>${b.text}${b.goal > 1 ? ` <em>${b.progress}/${b.goal}</em>` : ''}</span></div>`; html(this.track, h);
    text(this.area, s.map.def.name);
  }
  /** 顶部血条占的屏幕区域(NDC：半宽、下沿)；飘字据此让开。没有血条则为 null。
   *  要在一帧最开头调：那时界面还没改动，量尺寸不会逼浏览器当场重排。冒话框让不让位也趁此时量。 */
  barZone(): { w: number; y: number } | null {
    if (this.frame % 6 === 0) { let w = 0, b = 0; for (const e of [this.target, this.boss]) if (e.classList.contains('on')) { const r = e.getBoundingClientRect(); w = Math.max(w, r.width / innerWidth); b = Math.max(b, r.bottom); } this.zone = b ? { w, y: 1 - (2 * b) / innerHeight } : null; if (this.bId) { const m = this.mom.getBoundingClientRect(), S = this.cam.safe, B = this.boss.getBoundingClientRect(); if (B.height) S.top = 0.95 - (2 * B.bottom) / innerHeight; if (m.height) S.bottom = 1 - (2 * m.top) / innerHeight + 0.09; } /* 首领战取景的上下沿：血条之下、技能栏之上 */ for (const k of this.barks) k.ok = this.clearOf(k.e); }
    return this.zone;
  }
  private zone: { w: number; y: number } | null = null;
  private psB = new PoiseBar(); private psT = new PoiseBar();
  private bossBar(s: Sim, dt: number): void { if (!this.bId) return; const b = s.byId.get(this.bId); if (!b || b.dead) { if ((this.bT += dt) > 2.5) { this.bId = 0; cls(this.boss, 'on', false); } return; } const k = Math.max(0, b.life / b.maxLife); this.bLag += (k - this.bLag) * Math.min(1, dt * (this.bLag > k ? 3 : 30)); const v = this.boss.querySelector<HTMLElement>('.v'), l = this.boss.querySelector<HTMLElement>('.lag'); if (v && l) { css(v, 'transform', `scaleX(${k.toFixed(4)})`); css(l, 'transform', `scaleX(${this.bLag.toFixed(4)})`); } this.owed(this.boss, b, k); cls(this.boss, 'inv', b.invuln > 0.3); this.psB.update(this.boss, b, dt); }
  /** 血线锁住时打出的伤害先记着：血条右端往左一段亮色，记得越多越长越亮；转阶段一并扣掉时闪一下 */
  private owed(bar: HTMLElement, b: Actor, k: number): void {
    const e = bar.querySelector<HTMLElement>('.bk'), n = Math.min(k, (gateOf(b)?.bank ?? 0) / b.maxLife), was = this.bank.get(b) ?? 0; if (!e || (!n && !was && !e.classList.contains('on'))) return;
    if (n > 0) { css(e, 'left', `${((k - n) * 100).toFixed(2)}%`); css(e, 'width', `${(n * 100).toFixed(2)}%`); css(e, '--k', Math.min(1, n / 0.08).toFixed(2)); e.classList.remove('pay'); } else if (was > 0 && b.life < b.maxLife) pulse(e, 'pay');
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
  private speak(q: (typeof this.subs)[number]): void { this.voice.innerHTML = q.html; cls(this.voice, 'nar', q.nar); this.voiceT = q.time; this.subPri = q.pri; cls(this.voice, 'vtop', this.lvT > 0 || this.tutorEl.classList.contains('on')); cls(this.voice, 'on', true); }
  private subtitles(dt: number): void { if (this.voiceT > 0) this.voiceT -= dt; for (const q of this.subs) q.wait -= dt; if (this.subs.length) this.subs = this.subs.filter((q) => q.wait > 0); if (this.voiceT > 0) return; const q = this.subs.shift(); if (q) this.speak(q); else cls(this.voice, 'on', false); }
  /** 头顶气泡给字幕、标题、提示让位：压上了就隐去，不叠字 */
  private clearOf(e: HTMLElement): boolean { const r = e.getBoundingClientRect(); if (r.left < 4 || r.top < 4 || r.right > innerWidth - 4 || r.bottom > innerHeight * 0.82) return false; for (const o of [this.voice, this.tutorEl, this.stage, this.title, this.prompt, this.boss, this.betterEl]) { if (!o?.classList.contains('on')) continue; const q = (o === this.title ? (o.firstElementChild ?? o) : o).getBoundingClientRect(), m = o === this.title ? innerWidth * 0.3 : 0; if (r.right > q.left + m && r.left < q.right - m && r.bottom > q.top - 4 && r.top < q.bottom + 4) return false; } return true; }
  private barkers(s: Sim, dt: number): void { for (const b of [...this.barks]) { if ((b.t -= dt) <= 0) { b.e.remove(); this.barks.splice(this.barks.indexOf(b), 1); continue; } this.cam.project(b.x, s.map.height(b.x, b.z) + 2.5, b.z, innerWidth, innerHeight, this.pt); /* 他头上正挂着交谈提示：话往上让一格，不然互相压着 */ const n = this.nearAt, up = n && Math.hypot(n.x - b.x, n.z - b.z) < 1 ? this.prompt.offsetHeight : this.allies?.at(b.x, b.z) ?? 0; css(b.e, 'transform', `translate(${Math.round(this.pt.x)}px,${Math.round(this.pt.y - up)}px) translate(-50%,-100%)`); css(b.e, 'opacity', b.ok ? String(Math.min(1, b.t * 3)) : '0'); } }
}
