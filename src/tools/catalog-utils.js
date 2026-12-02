export function createGeneratedTools(category, label, description) {
  const prefixes = ['أساسي', 'متقدم', 'ذكي', 'دقيق', 'سريع', 'متجه', 'منظوري', 'شبكي', 'إجرائي', 'تحليلي'];
  const tools = [];
  for (let index = 1; index <= 100; index += 1) {
    const prefix = prefixes[(index - 1) % prefixes.length];
    tools.push({ id: `${category}-${index}`, name: `${prefix} ${label} ${index}`, description: `${description} قابلة للتحميل عند الطلب`, icon: index % 4 === 0 ? '◇' : index % 3 === 0 ? '∿' : '✦', linked: false, category });
  }
  return tools;
}
