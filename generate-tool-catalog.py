from pathlib import Path

root = Path('/home/ubuntu/formlab3d/src/tools')
root.mkdir(parents=True, exist_ok=True)

categories = {
    'drawing': ('الرسم', 'أداة رسم'),
    'modeling': ('النمذجة', 'أداة نمذجة'),
    'animation': ('الحركة', 'أداة حركة'),
    'materials': ('الخامات', 'أداة خامات'),
    'camera': ('الكاميرا', 'أداة كاميرا'),
    'curves': ('المنحنيات', 'أداة منحنيات'),
    'technical': ('هندسي', 'أداة هندسية'),
    'color': ('اللون', 'أداة لون'),
    'effects': ('التأثيرات', 'أداة تأثير'),
    'export': ('التصدير', 'أداة تصدير'),
    'rigging': ('الشخصيات', 'أداة شخصيات'),
    'layout': ('التخطيط', 'أداة تخطيط'),
}

utility = """export function createGeneratedTools(category, label, description) {\n  const prefixes = ['أساسي', 'متقدم', 'ذكي', 'دقيق', 'سريع', 'متجه', 'منظوري', 'شبكي', 'إجرائي', 'تحليلي'];\n  const tools = [];\n  for (let index = 1; index <= 100; index += 1) {\n    const prefix = prefixes[(index - 1) % prefixes.length];\n    tools.push({ id: `${category}-${index}`, name: `${prefix} ${label} ${index}`, description: `${description} قابلة للتحميل عند الطلب`, icon: index % 4 === 0 ? '◇' : index % 3 === 0 ? '∿' : '✦', linked: false, category });\n  }\n  return tools;\n}\n"""
(root / 'catalog-utils.js').write_text(utility, encoding='utf-8')

for category, (label, description) in categories.items():
    actual = []
    if category == 'drawing':
        actual = [
            ("brush", "فرشاة حرة", "رسم مسار حر", "✎"),
            ("line", "خط هندسي", "رسم خط مستقيم", "╱"),
            ("rectangle", "مستطيل", "رسم مستطيل", "□"),
            ("circle", "دائرة", "رسم دائرة", "○"),
            ("text", "نص عربي", "إضافة نص إلى المشهد", "T"),
            ("measure", "قياس", "قياس المسافة", "⌇"),
        ]
    elif category == 'modeling':
        actual = [("cube", "مكعب أولي", "إضافة مكعب", "◇"), ("sphere", "كرة أولية", "إضافة كرة", "◉")]
    elif category == 'animation':
        actual = [("keyframe", "إطار مفتاحي", "حفظ وضعية العنصر", "◇"), ("record", "تسجيل الحركة", "بدء تسجيل الحركة", "●")]
    lines = ["import { createGeneratedTools } from './catalog-utils.js';", "", f"const generated = createGeneratedTools('{category}', '{description}', '{label}');"]
    if actual:
        lines.append("const connected = " + str([{ 'id': a[0], 'name': a[1], 'description': a[2], 'icon': a[3], 'linked': True, 'category': category } for a in actual]).replace("'", '"').replace('True', 'true') + ";")
        # Rebuild as JS cleanly to avoid Python dict syntax.
        lines[-1] = "const connected = [" + ','.join([f"{{ id: '{a[0]}', name: '{a[1]}', description: '{a[2]}', icon: '{a[3]}', linked: true, category: '{category}' }}" for a in actual]) + "];"
        lines.append("export const tools = [...connected, ...generated.slice(0, 100 - connected.length)];")
    else:
        lines.append("export const tools = generated;")
    (root / f'{category}.js').write_text('\n'.join(lines) + '\n', encoding='utf-8')
