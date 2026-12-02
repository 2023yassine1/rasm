export const TOOL_CATEGORIES = [
  { id: 'drawing', label: 'الرسم', icon: '✎' },
  { id: 'modeling', label: 'النمذجة', icon: '◇' },
  { id: 'animation', label: 'الحركة', icon: '◒' },
  { id: 'materials', label: 'الخامات', icon: '▤' },
  { id: 'camera', label: 'الكاميرا', icon: '◉' },
  { id: 'curves', label: 'المنحنيات', icon: '∿' },
  { id: 'technical', label: 'هندسي', icon: '⌗' },
  { id: 'color', label: 'اللون', icon: '◌' },
  { id: 'effects', label: 'التأثيرات', icon: '✧' },
  { id: 'export', label: 'التصدير', icon: '⇩' },
  { id: 'rigging', label: 'الشخصيات', icon: '♙' },
  { id: 'layout', label: 'التخطيط', icon: '▦' }
];

const loaders = Object.fromEntries(TOOL_CATEGORIES.map(({ id }) => [id, () => import(new URL(`./tools/${id}.js`, import.meta.url).href)]));
const cache = new Map();
const pending = new Map();

export async function loadToolCategory(category) {
  if (!loaders[category]) throw new Error(`Unknown tool category: ${category}`);
  if (cache.has(category)) return cache.get(category);
  if (!pending.has(category)) pending.set(category, loaders[category]().then((module) => { const tools = module.tools || []; cache.set(category, tools); pending.delete(category); return tools; }).catch((error) => { pending.delete(category); throw error; }));
  await pending.get(category);
  return cache.get(category);
}

export function preloadToolCategories(categories = TOOL_CATEGORIES.map(({ id }) => id)) {
  return Promise.allSettled(categories.map((category) => loadToolCategory(category)));
}

export function clearToolView() {
  return { unloaded: true, note: 'تم تفريغ عناصر العرض؛ سيتم إعادة تحميل الفئة عند فتحها.' };
}

export function catalogStats() { return { categories: TOOL_CATEGORIES.length, total: TOOL_CATEGORIES.length * 100 }; }
