import { createGeneratedTools } from './catalog-utils.js';

const generated = createGeneratedTools('animation', 'أداة حركة', 'الحركة');
const connected = [{ id: 'keyframe', name: 'إطار مفتاحي', description: 'حفظ وضعية العنصر', icon: '◇', linked: true, category: 'animation' },{ id: 'record', name: 'تسجيل الحركة', description: 'بدء تسجيل الحركة', icon: '●', linked: true, category: 'animation' }];
export const tools = [...connected, ...generated.slice(0, 100 - connected.length)];
