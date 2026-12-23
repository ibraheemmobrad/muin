// يولّد docs/function-inventory.md من جرد main (inv.json) وخريطة الموقع.  node tools/ia/functions.js inv.json hops.json
const fs = require('fs'),
  path = require('path'),
  ROOT = path.join(__dirname, '../..');
const inv = JSON.parse(fs.readFileSync(process.argv[2])),
  hops = JSON.parse(fs.readFileSync(process.argv[3]));
const { DESTS, TABS } = require(ROOT + '/docs/ia-map.js');
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
/* أسماء البيانات التجريبية تُستبدل بوصفها، فلا يُعدّ الصف نفسه وظائف كثيرة */
const NAMES = /أحمد علي|محمد سعد|خالد عمر|أحمد|سالم|خالد|عمر(?=\s|$|:)|محمد/g;
const clean = e =>
  e.name
    .replace(NAMES, '[الطالب]')
    .replace(/مجموعة ١|المجموعة أ/g, '[المجموعة]')
    .replace(/خطة المراجعة — الحزب \([٠-٩]+\)/g, '[الخطة]')
    .replace(/الدرس ١(?!\S)/g, '[الدرس]')
    .replace(/\|/g, '/')
    .slice(0, 60);
const kind = e =>
  e.tag === 'button'
    ? 'زر'
    : e.tag === 'select'
      ? 'قائمة'
      : e.tag === 'textarea'
        ? 'نص طويل'
        : e.tag === 'summary'
          ? 'قسم مطوي'
          : e.type === 'checkbox'
            ? 'مربع'
            : e.type === 'radio'
              ? 'اختيار'
              : e.type === 'file'
                ? 'ملف'
                : 'حقل';
let md = '',
  total = 0;
const block = (id, where) => {
  const r = inv.find(x => x.id === id);
  if (!r) return '';
  const g = {},
    seen = new Set();
  let n = 0;
  for (const e of r.els) {
    const c = clean(e),
      k = kind(e);
    if (!c || seen.has(k + c)) continue;
    seen.add(k + c);
    (g[k] = g[k] || []).push(c);
    n++;
  }
  total += n;
  const h = hops[id];
  return `| \`${id}\` ${r.title.replace(NAMES, '[الطالب]')} | ${where} | ${h ? AR(h.n) : '—'} | ${
    n
      ? Object.entries(g)
          .map(([k, v]) => `**${k}:** ${v.join('، ')}`)
          .join(' · ')
      : 'يظهر محتواها ببيانات غير موجودة في العيّنة'
  } |\n`;
};
for (const [t, n] of TABS) {
  md += `\n## ${n}\n`;
  for (const [id, title, , , S] of DESTS.filter(d => d[2] === t)) {
    md +=
      `\n### ${title}\n\n| الشاشة اليوم | مكانها | ضغطات اليوم | الوظائف |\n|---|---|---|---|\n` +
      block(id, 'الوجهة نفسها');
    for (const s of S) md += block(s[0], s[2] === 'modal' ? 'نافذة' : 'قسم «' + s[1] + '»');
  }
}
fs.writeFileSync(
  ROOT + '/docs/function-inventory.md',
  `# جرد الوظائف

مولَّد بـ\`node tools/ia/functions.js\` من فتح كل شاشة في بناء \`main\` (91e5a3d) ببيانات تجريبية وفتح كل مطويّاتها. ${AR(inv.length)} شاشة، ${AR(inv.reduce((a, r) => a + r.els.length, 0))} عنصرًا تفاعليًا، منها ${AR(total)} مختلفة الاسم.
«ضغطات اليوم» أقل عدد من «اليوم» بالضغط الفعلي. «مكانها» من docs/ia-map.js.

ما لا يشمله: ما لا يظهر إلا بحالة ليست في العيّنة (المستويات وتعديلها، ونقل الخطط القديمة، والتراجع بعد عملية، وتفاصيل فرع فيه خطط)، ورسائل التأكيد، واختصارات لوحة المفاتيح، وعناصر الرأس. والفحص الآلي لبقاء كل معرّف في tests/parity.test.js.
${md}`
);
console.log(total);
