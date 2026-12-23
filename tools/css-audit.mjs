// يفحص تنسيق الواجهة بلا متصفح (docs/design-system.md): كل لون ومقاس من الرموز، وكل خاصية مكتوبة مرة واحدة.
// تشغيل: node tools/css-audit.mjs          ويفشل عند أول مخالفة غير مستثناة
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../src/', import.meta.url).pathname;
const FILES = ['tokens', 'base', 'components', 'shell', 'areas', 'adapt'];
const bad = [];
let rules = 0,
  decls = 0;
const seen = new Map();
const splitTop = (s, ch) => {
  const out = [];
  let d = 0,
    cur = '';
  for (const c of s) {
    if (c === '(') d++;
    if (c === ')') d--;
    if (c === ch && !d) {
      out.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  return [...out, cur.trim()].filter(Boolean);
};
function walk(css, file, media) {
  let i = 0;
  while (i < css.length) {
    const o = css.indexOf('{', i);
    if (o < 0) return;
    let d = 1,
      j = o + 1;
    for (; d; j++) d += css[j] === '{' ? 1 : css[j] === '}' ? -1 : 0;
    const sel = css.slice(i, o).replace(/\s+/g, ' ').trim(),
      body = css.slice(o + 1, j - 1);
    i = j;
    if (sel.startsWith('@media')) walk(body, file, sel);
    else if (!sel.startsWith('@')) check(sel, body, file, media);
  }
}
function check(sel, body, file, media) {
  rules++;
  const at = file + '.css «' + sel.slice(0, 70) + '»';
  const props = new Map();
  for (const x of splitTop(body, ';')) {
    decls++;
    const k = x.indexOf(':'),
      p = x.slice(0, k).trim(),
      v = x
        .slice(k + 1)
        .replace(/\s+/g, ' ')
        .trim();
    props.set(p, v);
    if (file === 'tokens') continue;
    if (/#[0-9a-f]{3,8}\b/i.test(v)) bad.push(at + ' لون خام: ' + x);
    if (
      /^(margin|padding|gap|row-gap|column-gap)/.test(p) &&
      /(?<![\w.])[2-9]\d*px|(?<![\w.])1\d+px/.test(v.replace(/calc\(56px \+/, ''))
    )
      bad.push(at + ' مسافة خارج السلّم: ' + p + ': ' + v);
    if (/radius/.test(p) && !v.split(' ').every(t => t === '0' || t.startsWith('var(--r')))
      bad.push(at + ' زاوية خارج السلّم: ' + v);
    if (p === 'font-size' && file !== 'areas' && !/^var\(--t-|^clamp/.test(v))
      bad.push(at + ' مقاس خط خارج السلّم: ' + v);
    if (p === 'font-weight' && !/^var\(--w/.test(v)) bad.push(at + ' وزن خط خارج السلّم: ' + v);
    if (/!important/.test(v) && sel !== '[hidden]') bad.push(at + ' important: ' + x);
  }
  for (const one of splitTop(sel, ','))
    for (const [p, v] of props) {
      const key = media + '|' + one + '|' + p;
      if (seen.has(key)) bad.push(at + ' تكرار: ' + one + ' ' + p + ' (' + seen.get(key) + ' ثم ' + v + ')');
      seen.set(key, v);
    }
}
for (const f of FILES)
  walk(readFileSync(root + 'styles/' + f + '.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), f, '');
/* العلامات: لا مسافات في style */
const src = readdirSync(root, { recursive: true }).filter(f => /\.(html|tsx|js)$/.test(f) && !/libs|quran\.js/.test(f));
for (const f of src) {
  const s = readFileSync(root + f, 'utf8');
  for (const m of s.matchAll(/style="([^"]*)"|style=\{\{([^}]*)\}\}/g)) {
    const v = m[1] ?? m[2];
    if (/(^|[;,\s])(margin|padding)[\w-]*\s*:/i.test(v) || /^\s*height:\s*90/.test(v))
      bad.push(f + ':' + s.slice(0, m.index).split('\n').length + ' مسافة في العلامات: ' + v.trim().slice(0, 60));
  }
}
console.log(bad.join('\n'));
console.log(`${rules} قاعدة، ${decls} تصريحًا. المخالفات: ${bad.length}`);
process.exit(bad.length ? 1 : 0);
