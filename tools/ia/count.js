// عدد الوجهات والأقسام والنوافذ في الصفحة المبنية نفسها، ومطابقتها للخريطة:  node tools/ia/count.js [dist/index.html]
const fs = require('fs'),
  path = require('path');
const { DESTS } = require('../../docs/ia-map.js');
const h = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../dist/index.html'), 'utf8');
const ids = (tag, cls, more = '') =>
  [...h.matchAll(new RegExp('<' + tag + '\\b[^>]*class="' + cls + '"[^>]*>', 'g'))]
    .map(m => m[0])
    .filter(t => t.includes(more))
    .map(t => /\bid="([^"]+)"/.exec(t)[1]);
const screens = ids('section', 'screen'),
  parts = ids('section', 'part', 'data-part-of'),
  dialogs = ids('dialog', 'modal').filter(x => /^(c-item|q-card)$/.test(x)),
  tabs = [...h.matchAll(/<button type="button" data-tab="(\w+)"/g)].map(m => m[1]);
const want = Array.isArray(DESTS) ? DESTS.map(d => d[0]) : Object.keys(DESTS);
console.log(
  'وجهات ' + screens.length + '، أقسام ' + parts.length + '، نوافذ ' + dialogs.length + '، تبويبات ' + tabs.length
);
console.log('في الخريطة وليست في البناء: ' + (want.filter(x => !screens.includes(x)).join('،') || 'لا شيء'));
console.log('في البناء وليست في الخريطة: ' + (screens.filter(x => !want.includes(x)).join('،') || 'لا شيء'));
