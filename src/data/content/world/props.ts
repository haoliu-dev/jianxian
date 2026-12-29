import { defineContent } from '../../types';
/** 路过的人。场景件见 props.gen.ts；任务物件的外观见 render/objects.ts 的 CUSTOM 表。 */
export default defineContent({
  npcs: [{ id: 'peddler', name: '鬼市货郎', title: '路过的', model: 'npc_qianbanxian', barks: ['看货，别看我。', '不讲价，赶路。'] }],
});
