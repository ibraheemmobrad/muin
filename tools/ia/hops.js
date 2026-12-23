// أقل عدد ضغطات من كل جذر إلى كل شاشة: من graph.json وتبويبات مساحات العمل في core.js.
// تشغيل: node tools/ia/hops.js graph.json > hops.json
const fs = require('fs'),
  path = require('path');
const g = JSON.parse(fs.readFileSync(process.argv[2]));
const core = fs.readFileSync(path.join(__dirname, '../../src/core.js'), 'utf8');
const WS = eval(
  core
    .slice(core.indexOf('const WS =') + 10, core.indexOf('const wsOf'))
    .trim()
    .replace(/;$/, '')
);
const adj = {},
  add = (a, to, by, w = 1) => {
    (adj[a] = adj[a] || []).push({ to, by, w });
  }; /* زر داخل مطويّ: ضغطتان */
for (const [a, es] of Object.entries(g)) for (const e of es) add(a, e.to, e.by, e.fold ? 2 : 1);
for (const [, tabs] of WS)
  for (const t of tabs)
    for (const m of [t[0], ...t.slice(2)]) for (const u of tabs) if (u[0] !== m) add(m, u[0], 'تبويب «' + u[1] + '»');
const TABBAR = [
  ['s-home', 'اليوم'],
  ['u-list', 'الطلاب'],
  ['s-tools', 'الأدوات'],
  ['s-more', 'المزيد']
];
/* الوصول من فتح التطبيق على «اليوم»؛ شريط التبويب ضغطة من أي مكان */
for (const a of Object.keys(g)) for (const [to, n] of TABBAR) if (to !== a) add(a, to, '[' + n + ']');
const d = { 's-home': { n: 0, path: [] } },
  Q = ['s-home'];
while (Q.length) {
  Q.sort((a, b) => d[a].n - d[b].n);
  const a = Q.shift();
  for (const e of adj[a] || [])
    if (!d[e.to] || d[a].n + e.w < d[e.to].n) {
      d[e.to] = { n: d[a].n + e.w, path: [...d[a].path, e.by] };
      Q.push(e.to);
    }
}
console.log(JSON.stringify(d, null, 1));
