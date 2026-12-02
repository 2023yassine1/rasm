import { createGeneratedTools } from './catalog-utils.js';

const generated = createGeneratedTools('drawing', 'أداة رسم', 'الرسم');
const connected = [{ id: 'brush', name: 'فرشاة حرة', description: 'رسم مسار حر', icon: '✎', linked: true, category: 'drawing' },{ id: 'line', name: 'خط هندسي', description: 'رسم خط مستقيم', icon: '╱', linked: true, category: 'drawing' },{ id: 'rectangle', name: 'مستطيل', description: 'رسم مستطيل', icon: '□', linked: true, category: 'drawing' },{ id: 'circle', name: 'دائرة', description: 'رسم دائرة', icon: '○', linked: true, category: 'drawing' },{ id: 'text', name: 'نص عربي', description: 'إضافة نص إلى المشهد', icon: 'T', linked: true, category: 'drawing' },{ id: 'measure', name: 'قياس', description: 'قياس المسافة', icon: '⌇', linked: true, category: 'drawing' }];
export const tools = [...connected, ...generated.slice(0, 100 - connected.length)];
