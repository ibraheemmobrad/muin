// يفحص خريطة الموقع ويولّد docs/ia.md، ويحسب التنشيطات بعد الخطة لكل شاشة قديمة مقارنة بالقياس.
// تشغيل: node tools/ia/map.js [inv.json hops.json]      (بلا متصفح)
const fs = require('fs'),
  path = require('path');
const ROOT = path.join(__dirname, '../..');
const { TABS, DESTS, LINKS } = require(ROOT + '/docs/ia-map.js');
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'screens-main.json')));
const inv = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2])) : [],
  before = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3])) : {};
const all = DESTS.flatMap(d => [d[0], ...d[4].map(s => s[0])]),
  err = [];
for (const id of old.map(x => x[0])) if (!all.includes(id)) err.push('بلا مكان: ' + id);
for (const id of all) {
  if (!old.some(x => x[0] === id)) err.push('لا وجود له في main: ' + id);
  if (all.filter(x => x === id).length > 1) err.push('مكرر: ' + id);
}
for (const [id, , , , S] of DESTS) {
  const n = S.filter(s => s[2] === 'head' || s[2] === 'open').length;
  if (n > 5) err.push(id + ' رؤوسه ' + n);
  if (S.filter(s => s[2] === 'open').length > 1) err.push(id + ' قسمان مفتوحان');
}
const titles = DESTS.map(d => d[1]);
titles.forEach((t, i) => titles.indexOf(t) !== i && err.push('عنوان وجهة مكرر: ' + t));
if (DESTS.length > 42) err.push('الوجهات ' + DESTS.length);
/* التنشيطات بعد: من «اليوم»؛ تبويب ١، رابط ١، رأس قسم ١، القسم المفتوح ابتداءً ٠ */
const adj = {},
  add = (a, b, w) => (adj[a] = adj[a] || []).push([b, w]);
for (const [, , r] of TABS) if (r !== 's-home') add('s-home', r, 1);
for (const [id, , , from, S] of DESTS) {
  if (from !== 'tab') add(from, id, 1);
  for (const s of S) {
    add(id, s[0], s[2] === 'open' ? 0 : 1);
    add(s[0], id, 0);
  }
}
for (const [a, b] of LINKS) add(a, b, 1);
const after = { 's-home': 0 },
  Q = [['s-home', 0]];
while (Q.length) {
  Q.sort((a, b) => a[1] - b[1]);
  const [a, n] = Q.shift();
  if (after[a] < n) continue;
  for (const [b, w] of adj[a] || [])
    if (after[b] === undefined || n + w < after[b]) {
      after[b] = n + w;
      Q.push([b, n + w]);
    }
}
for (const id of all) if (after[id] === undefined) err.push('لا يُوصل إليه: ' + id);
const secs = all.length - DESTS.length,
  cnt = k => DESTS.flatMap(d => d[4]).filter(s => s[2] === k).length;
const H = {
  head: 'ظاهر، مغلق',
  open: 'ظاهر، **يبدأ مفتوحًا**',
  ctx: 'بلا رأس (من صف أو زر)',
  modal: '**نافذة** فوق أي شاشة'
};
const folds = id => {
  const r = inv.find(x => x.id === id);
  return r ? r.els.filter(e => e.tag === 'summary').length : 0;
};
let md = '';
for (const [t, n, r] of TABS) {
  md += `\n### ${n} (جذره \`${r}\`)\n\n| الوجهة | العنوان | تُفتح من | الأقسام بترتيبها: المعرّف، الرأس، الحال | سطر الحال |\n|---|---|---|---|---|\n`;
  for (const [id, title, tab, from, S] of DESTS.filter(d => d[2] === t)) {
    if (!S.length) md += `| \`${id}\` | ${title} | ${from === 'tab' ? 'التبويب' : '`' + from + '`'} | لا أقسام | |\n`;
    S.forEach(
      (s, i) =>
        (md += `| ${i ? '' : '`' + id + '`'} | ${i ? '' : title} | ${i ? '' : from === 'tab' ? 'التبويب' : '`' + from + '`'} | ${AR(i + 1)}. \`${s[0]}\` **${s[1]}** — ${H[s[2]]}${s[4] ? '، فوق محتوى الأم' : ''} | ${s[3]} |\n`)
    );
  }
}
const rows = Object.keys(before).length
  ? old.map(([id, title]) => ({ id, title, b: before[id] ? before[id].n : null, a: after[id] }))
  : [];
const worse = rows.filter(r => r.b != null && r.a > r.b),
  better = rows.filter(r => r.b != null && r.a < r.b);
const F = path.join(ROOT, 'docs/ia.md'),
  txt = fs.readFileSync(F, 'utf8');
const put = (t, k, v) => {
  const a = `<!-- ${k} -->`,
    b = `<!-- /${k} -->`;
  return t.slice(0, t.indexOf(a) + a.length) + '\n' + v.trim() + '\n' + t.slice(t.indexOf(b));
};
let out = put(txt, 'جدول', md);
out = put(
  out,
  'عدد',
  `**${AR(DESTS.length)} وجهة فيها ${AR(secs)} قسمًا** (= ${AR(all.length)} شاشة قديمة): ${AR(cnt('head'))} رأسًا مغلقًا، ${AR(cnt('open'))} تبدأ مفتوحة، ${AR(cnt('ctx'))} بلا رأس، ${AR(cnt('modal'))} نافذة. أكثر رؤوس في شاشة: ${AR(Math.max(...DESTS.map(d => d[4].filter(s => /head|open/.test(s[2])).length)))}.`
);
out = put(
  out,
  'روابط',
  '| من | إلى | بماذا |\n|---|---|---|\n' + LINKS.map(l => `| \`${l[0]}\` | \`${l[1]}\` | ${l[2]} |`).join('\n')
);
if (rows.length)
  out = put(
    out,
    'تنشيطات',
    `أقل تنشيطات من «اليوم» إلى كل شاشة قديمة: **أقصر ${AR(better.length)}، مثلها ${AR(rows.filter(r => r.b != null && r.a === r.b).length)}، أطول ${AR(worse.length)}**${
      rows.some(r => r.b == null)
        ? '، ولم يُقس اليوم: ' +
          rows
            .filter(r => r.b == null)
            .map(r => r.id)
            .join('، ')
        : ''
    }. المتوسط ${AR((rows.filter(r => r.b != null).reduce((s, r) => s + r.b, 0) / rows.filter(r => r.b != null).length).toFixed(2))} ← ${AR((rows.filter(r => r.b != null).reduce((s, r) => s + r.a, 0) / rows.filter(r => r.b != null).length).toFixed(2))}.\n\n` +
      (worse.length
        ? 'ما طال:\n\n| الشاشة | اليوم | بعد |\n|---|---|---|\n' +
          worse.map(r => `| \`${r.id}\` ${r.title} | ${AR(r.b)} | ${AR(r.a)} |`).join('\n')
        : '')
  );
fs.writeFileSync(F, out);
console.log(
  err.length ? '❌ ' + err.join('\n❌ ') : '✅ الخريطة سليمة',
  '|',
  DESTS.length,
  'وجهة',
  secs,
  'قسمًا | أطول:',
  worse.map(r => r.id + ' ' + r.b + '→' + r.a).join('، ')
);
process.exitCode = err.length ? 1 : 0;
