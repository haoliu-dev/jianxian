/** 这台设备主要靠手指点：手机、平板。接了手柄或鼠标后以 input.device 为准，这里只管开局的默认。 */
const has = typeof matchMedia === 'function' && typeof navigator !== 'undefined';
export const TOUCH = has && matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
/** 手机：短边不到 500 点。界面按手机重排，画质默认走手机档 */
export const PHONE = TOUCH && Math.min(screen.width, screen.height) < 500;
