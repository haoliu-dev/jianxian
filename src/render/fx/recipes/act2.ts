import type { FxModule } from '../system';
import { inward, per } from '../kit';

type E = import('../system').FxEvent;
const n = (e: E, k: string, d: number): number => Number(e.params?.[k] ?? d);

export const fx: FxModule = {
  recipes: {
    /** 致命招起手：气往身上收，最后一刻头顶寒星一闪 */
    heavy_tell(f, e) { const a = f.actor(e.actor), T = n(e, 'time', 1); f.linger(T, (k, dt) => { if (!a || a.dead) return; const y = f.groundY(a.x, a.z) + a.y; per(dt, 40, () => inward(f, a.x, y + a.height * 0.6, a.z, 2.6, 1, 0xff5a20, 0.4)); const s = k > 0.55 ? (k - 0.55) / 0.45 : 0; if (s > 0) f.sprite('flare', a.x, y + a.height + 0.25, a.z, 0.4 + s * 1.5, 0xff4a18, 1, 3.5, 1, f.time * 2); }); },
  },
};
