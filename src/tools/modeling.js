import { createGeneratedTools } from './catalog-utils.js';

const generated = createGeneratedTools('modeling', 'أداة نمذجة', 'النمذجة');
const connected = [{ id: 'cube', name: 'مكعب أولي', description: 'إضافة مكعب', icon: '◇', linked: true, category: 'modeling' },{ id: 'sphere', name: 'كرة أولية', description: 'إضافة كرة', icon: '◉', linked: true, category: 'modeling' }];
export const tools = [...connected, ...generated.slice(0, 100 - connected.length)];
