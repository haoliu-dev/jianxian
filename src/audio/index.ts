/**
 * 音频管理器入口。
 *   const audio = createAudio(bus);            // 立刻可用，首个用户手势后才真正发声
 *   audio.setListener(x, z);                   // 每帧：主角位置（可附镜头右方向）
 *   audio.update(dt);                          // 每帧：心跳等计时
 *   audio.setClass('sword');                   // 选角/读档后，预载该职业音效包
 *   audio.setVolume('music', 0.7);             // 或通过 settings:change(key 含 master/music/sfx/ambience/ui)
 * 只订阅事件，从不发出事件；任何加载/解码失败都只告警，不影响游戏。
 */
import type { EventBus, EventMap, EventName } from '../core/events';
import { AudioEngine } from './engine';
import type { AudioManifest, Bus } from './engine';
import { MusicDirector } from './music';
import { CLASS_PACK, EVENTS, cuesFor, voiceOf } from './table';
import type { RuleCtx } from './table';

export type { Bus, AudioManifest } from './engine';
export interface GameAudio {
  setListener(x: number, z: number, rightX?: number, rightZ?: number): void;
  update(dt: number): void;
  setClass(cls: string): void;
  /** 先备好另一派的音效，换人时不必等 */
  warmClass(cls: string): void;
  /** 进区时预解码这些怪的音色；至多等 4 秒，没解锁就先记着。 */
  prepare(defs: readonly string[]): Promise<void>;
  setVolume(bus: Bus, v: number): void;
  getVolume(bus: Bus): number;
  play(id: string, opts?: { x?: number; z?: number; gain?: number; rate?: number }): void;
  preloadMusic(track: string): void;
  /** 供调试/烟测读取。 */
  debug(): Record<string, unknown>;
  dispose(): void;
}
const VOLUME_KEY: [RegExp, Bus][] = [[/master|total/i, 'master'], [/music|bgm/i, 'music'], [/ambien|amb$/i, 'ambience'], [/\bui|uiVol|interface/i, 'ui'], [/sfx|sound|effect/i, 'sfx']];
/** 设置键 → 总线；非音量键返回 null。 */
export function volumeKey(key: string): Bus | null {
  if (!/vol|audio/i.test(key)) return null;
  return VOLUME_KEY.find(([re]) => re.test(key))?.[1] ?? null;
}

export function createAudio(bus: EventBus, opts: { base?: string } = {}): GameAudio {
  const base = (opts.base ?? import.meta.env.BASE_URL + 'assets/').replace(/\/?$/, '/');
  const ctx: RuleCtx = { cls: 'sword', rnd: Math.random, trial: false };
  const vol: Partial<Record<Bus, number>> = {};
  let eng: AudioEngine | null = null, music: MusicDirector | null = null, lastMusic: EventMap['music:state'] | null = null;
  let lx = 0, lz = 0, rx = 1, rz = 0, low = false, beat = 0, slow = 0, paused = false, disposed = false, starting = false;

  /** 手柄按键在 Safari 不算手势、切后台回来可能停在 interrupted：凡没在响就再请一次，请不动不报错。 */
  let live: AudioContext | null = null, nudge = 0; const wake = (): void => { if (live && live.state !== 'running' && live.state !== 'closed' && !document.hidden) live.resume().catch(() => {}); };
  /** 本区要出场的怪的嗓子，进区时一并解码 */
  let cast: string[] = []; const packs = async (): Promise<void> => { const e = eng; if (!e) return; const l = new Set<string>(); for (const d of cast) { const p = e.manifest.audio[voiceOf(d) + '_attack']?.pack; if (p) l.add(p); if (/^(boss|mb)_/.test(d)) l.add('boss'); } await Promise.all([...l].map((p) => e.loadPack(p))); };
  const start = async (): Promise<void> => {
    if (live) { wake(); if (eng || starting) return; }
    if (starting || disposed) return; starting = true;
    const ac = live ??= new AudioContext({ latencyHint: 'interactive' });
    wake();                                                    // 必须在手势回调栈内调用
    try {
      const r = await fetch(base + 'audio/audio.json'); if (!r.ok) throw new Error('audio.json ' + r.status);
      const man = await r.json() as AudioManifest;
      if (disposed) { void ac.close(); return; }
      eng = new AudioEngine(ac, man, base); music = new MusicDirector(eng);
      for (const b of ['master', 'music', 'sfx', 'ambience', 'ui'] as const) eng.setVolume(b, vol[b] ?? eng.getVolume(b));
      eng.lx = lx; eng.lz = lz; eng.rx = rx; eng.rz = rz;
      if (lastMusic) music.apply(lastMusic);
      await Promise.all([eng.loadPack('ui'), eng.loadPack('common')]);
      await Promise.all([eng.loadPack(CLASS_PACK[ctx.cls] ?? 'sword'), eng.loadPack('loot')]);
      await eng.loadPack('world'); await eng.loadPack('mob'); await packs();
    } catch (e) { console.warn('[audio] 初始化失败', e); starting = false; }
  };
  const GESTURES = ['pointerdown', 'keydown', 'touchend', 'gamepadconnected'] as const;
  const gesture = (): void => void start();
  for (const g of GESTURES) window.addEventListener(g, gesture, { capture: true, passive: true });
  const visibility = (): void => { if (!eng) return; if (document.hidden) void eng.ctx.suspend(); else wake(); };
  document.addEventListener('visibilitychange', visibility);

  const offs: (() => void)[] = [];
  for (const name of Object.keys(EVENTS) as EventName[]) {
    if (!EVENTS[name]) continue;
    offs.push(bus.on(name, (e) => { if (eng) for (const c of cuesFor(name, e as never, ctx)) eng.play(c); }));
  }
  const refreshTone = (): void => { eng?.tone(low ? 1100 : paused ? 1600 : slow > 0 ? 2200 : 20000, 0.2); };
  offs.push(
    bus.on('music:state', (e) => { ctx.trial = e.mode === 'trial'; lastMusic = e; music?.apply(e); }),
    bus.on('actor:spawn', (e) => { if (eng && e.kind === 'monster') { const p = eng.manifest.audio[voiceOf(e.def) + '_attack']?.pack; if (p) void eng.loadPack(p); if (e.tier === 'boss' || e.tier === 'miniboss') void eng.loadPack('boss'); } }),
    bus.on('player:class', (e) => { ctx.cls = e.to; const p = CLASS_PACK[e.to]; if (p && eng) void eng.loadPack(p); }), bus.on('boss:start', () => music?.phase(0)), bus.on('boss:phase', (e) => music?.phase(e.phase)),
    bus.on('player:lowlife', (e) => { low = e.on; beat = 0; refreshTone(); }),
    bus.on('player:death', () => { low = false; refreshTone(); void music?.stinger('death'); }),
    bus.on('boss:end', (e) => { if (e.victory) void music?.stinger('victory'); }),
    bus.on('slowmo', (e) => { if (eng) { slow = Math.max(slow, e.duration); eng.timeScale = 0.72 + 0.28 * e.scale; refreshTone(); } }),
    bus.on('game:pause', (e) => { paused = e.paused; refreshTone(); }),
    bus.on('settings:change', (e) => { const b = volumeKey(e.key); if (!b) return; const v = Number(e.value); if (Number.isFinite(v)) api.setVolume(b, v > 1 ? v / 100 : v); }),
  );

  const api: GameAudio = {
    setListener(x, z, rightX, rightZ) { lx = x; lz = z; if (rightX !== undefined && rightZ !== undefined) { rx = rightX; rz = rightZ; } if (eng) { eng.lx = lx; eng.lz = lz; eng.rx = rx; eng.rz = rz; } },
    update(dt) {
      if (!eng) return; if ((nudge -= dt) <= 0) { nudge = 1; wake(); }
      if (low && !paused && (beat -= dt) <= 0) { beat = 0.92; eng.play({ id: 'heartbeat' }); }
      if (slow > 0 && (slow -= dt) <= 0) { eng.timeScale = 1; refreshTone(); }
    },
    setClass(cls) { ctx.cls = cls; const p = CLASS_PACK[cls]; if (p && eng) void eng.loadPack(p); },
    warmClass(cls) { const p = CLASS_PACK[cls]; if (p && eng) void eng.loadPack(p); },
    setVolume(b, v) { vol[b] = v; eng?.setVolume(b, v); },
    getVolume(b) { return eng?.getVolume(b) ?? vol[b] ?? 0.8; },
    play(id, o) { eng?.play({ id, ...o }); },
    async prepare(defs) { cast = [...new Set(defs)]; await Promise.race([packs(), new Promise((r) => setTimeout(r, 4000))]); },
    preloadMusic(t) { music?.preload(t); },
    debug: () => ({ state: eng?.ctx.state ?? 'locked', ready: eng?.ready ?? false, voices: eng?.activeVoices ?? 0, ...(eng ? { played: eng.stats.played, dropped: eng.stats.dropped, stolen: eng.stats.stolen, unknown: [...eng.stats.unknown] } : {}), ...(music?.debug ?? {}) }),
    dispose() { disposed = true; for (const f of offs) f(); for (const g of GESTURES) window.removeEventListener(g, gesture, { capture: true }); document.removeEventListener('visibilitychange', visibility); eng?.stopAll(); void eng?.ctx.close(); eng = null; music = null; },
  };
  return api;
}
