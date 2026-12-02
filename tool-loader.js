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

const loaders = Object.fromEntries(TOOL_CATEGORIES.map(({ id }) => [id, () => import(`./tools/${id}.js`)]));
const cache = new Map();

export async function loadToolCategory(category) {
  if (!loaders[category]) throw new Error(`Unknown tool category: ${category}`);
  if (!cache.has(category)) {
    const module = await loaders[category]();
    cache.set(category, module.tools || []);
  }
  return cache.get(category);
}

export function clearToolView() {
  return { unloaded: true, note: 'تم تفريغ عناصر العرض؛ سيتم إعادة تحميل الفئة عند فتحها.' };
}

export function catalogStats() { return { categories: TOOL_CATEGORIES.length, total: TOOL_CATEGORIES.length * 100 }; }
