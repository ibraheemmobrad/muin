// يحسب تباين كل زوج مستعمل في الواجهة من src/styles/tokens.css، فاتحًا وداكنًا، ويفشل إن نزل زوج عن حدّه.
// تشغيل: node tools/contrast.mjs          (بلا متصفح)   و--md يطبع جدولًا للتوثيق
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8').split('@media')[0];
const T = {};
for (const [, n, l, d] of css.matchAll(/--([\w-]+):\s*light-dark\((#\w{6}),\s*(#\w{6})\)/g)) T[n] = [l, d];
for (const [, n, c] of css.matchAll(/--([\w-]+):\s*(#\w{6});/g)) T[n] = [c, c];
const lum = h => {
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/* [الأمام، الخلفية، الحد، أين يُستعمل]. نص ٤٫٥، وحدّ عنصر تحكم أو حلقة تركيز ٣ (WCAG 1.4.3 و1.4.11) */
export const PAIRS = [
  ['ink', 'bg', 4.5, 'نص على الصفحة'],
  ['ink', 'surface', 4.5, 'نص في بطاقة أو سطر أو حقل'],
  ['ink', 'surface2', 4.5, 'سطر أو زر ثانوي تحت المؤشر'],
  ['mute', 'bg', 4.5, 'تلميح على الصفحة، عنوان مجموعة'],
  ['mute', 'surface', 4.5, 'سطر الحال، تبويب غير حالي، نص نائب'],
  ['mute', 'surface2', 4.5, 'سطر الحال تحت المؤشر، شارة محايدة'],
  ['mute', 'tint', 4.5, 'سطر الحال في السطر المحدد'],
  ['mute', 'tint2', 4.5, 'سطر الحال في رأس قسم مفتوح'],
  ['main', 'bg', 4.5, 'رابط على الصفحة'],
  ['main', 'surface', 4.5, 'عنوان قسم، رابط، أيقونة'],
  ['main', 'surface2', 4.5, 'أيقونة على رقاقتها، رأس قسم تحت المؤشر'],
  ['main', 'tint', 4.5, 'زر خفيف، خيار محدد، تبويب حالي'],
  ['main', 'tint2', 4.5, 'رأس قسم مفتوح'],
  ['onmain', 'main', 4.5, 'زر رئيسي'],
  ['onmain', 'main2', 4.5, 'زر رئيسي تحت المؤشر'],
  ['danger', 'surface', 4.5, 'زر حذف، شارة خطر'],
  ['danger', 'bg', 4.5, 'زر حذف خارج بطاقة'],
  ['danger', 'danger-tint', 4.5, 'زر حذف تحت المؤشر، شارة خطر'],
  ['warn', 'warn-tint', 4.5, 'شارة تنبيه'],
  ['warn', 'surface', 4.5, 'نص تنبيه'],
  ['onalert', 'alert', 4.5, 'لوح تحذير'],
  ['onfocus', 'focus', 4.5, 'رابط التخطي'],
  ['onbar', 'bar1', 4.5, 'عنوان الشريط العلوي وأزراره'],
  ['onbar', 'bar3', 4.5, 'عنوان الشريط العلوي وأزراره (طرف التدرّج)'],
  ['field', 'surface', 3, 'حدّ حقل أو خيار'],
  ['field', 'bg', 3, 'حدّ حقل خارج بطاقة'],
  ['main', 'surface', 3, 'حدّ خيار محدد'],
  ['focus', 'bg', 3, 'حلقة التركيز'],
  ['focus', 'surface', 3, 'حلقة التركيز في بطاقة'],
  ['focus', 'surface2', 3, 'حلقة التركيز داخل سطر تحت المؤشر'],
  ['focus', 'tint', 3, 'حلقة التركيز داخل سطر محدد']
];
const MD = process.argv.includes('--md');
if (MD) console.log('| الأمام | الخلفية | أين | الحد | فاتح | داكن |\n|---|---|---|---|---|---|');
let bad = 0;
for (const [f, b, min, where] of PAIRS) {
  if (!T[f] || !T[b]) throw new Error('رمز غير معرّف: ' + f + ' أو ' + b);
  /* لا يُقرَّب إلى أعلى: ٤٫٤٩٦ ليست ٤٫٥ */
  const r = [0, 1].map(i => Math.floor(ratio(T[f][i], T[b][i]) * 100) / 100);
  const ok = r.every(x => x >= min);
  if (!ok) bad++;
  if (MD) console.log(`| ${f} | ${b} | ${where} | ${min} | ${r[0].toFixed(2)} | ${r[1].toFixed(2)} |`);
  else console.log(ok ? '✅' : '❌', f, 'على', b, r.map(x => x.toFixed(2)).join(' / '), '≥', min, where);
}
if (!MD) console.log(bad ? `فشل ${bad} من ${PAIRS.length}` : `نجح ${PAIRS.length} زوجًا في المظهرين`);
process.exit(bad ? 1 : 0);
