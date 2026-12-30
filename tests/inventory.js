// جرد عناصر التحكم من المصدر (بلا متصفح): يستخرج كل معرّف حرفي (id="x" أو id: 'x') من src مع نوع علامته،
// ويستخرج بادئات المعرّفات المركّبة (id="u-gAsg${i}" ← بادئة u-gAsg).
//   node tests/inventory.js freeze   يجمّد الجرد الحالي إلى tests/fixtures/controls-main.json (يُنفَّذ مرة واحدة على main)
//   يُستعمل أيضًا من parity.test.js
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..');
const INT = /^(button|input|select|textarea|a|summary)$/i;
function walk(d, o = []) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) {
      if (!['styles', 'assets'].includes(f.name)) walk(p, o);
    } else if (/\.(html|tsx|ts|js)$/.test(f.name) && !/\.d\.ts$/.test(f.name) && !/(^|\/)(quran|data)\.js$/.test(p))
      o.push(p);
  }
  return o;
}
/** root: جذر المستودع. يعيد {ids:{id:{kind,files}}, prefixes:{prefix:{kind,files}}, screens:[...]} */
function scan(root = ROOT) {
  const ids = {},
    prefixes = {},
    screens = [],
    parts = [],
    modals = [];
  const add = (map, id, kind, rel) => {
    const e = (map[id] = map[id] || { kinds: new Set(), files: new Set() });
    e.kinds.add(kind);
    e.files.add(rel);
  };
  for (const f of walk(path.join(root, 'src'))) {
    const s = fs.readFileSync(f, 'utf8'),
      rel = path.relative(root, f);
    for (const m of s.matchAll(/<([A-Za-z][\w]*)\b([^<>]*?)\bid=(?:"([^"]*)"|\{?['`]([^'`]*)['`]\}?)/g)) {
      const tag = m[1],
        raw = m[3] != null ? m[3] : m[4];
      if (!raw || /^\d/.test(raw)) continue;
      const role = /role="?(button|link|tab|switch|checkbox|radio)/.test(m[2]);
      const kind = INT.test(tag) || role ? 'control' : /^[A-Z]/.test(tag) ? 'component' : 'other';
      const k = raw.indexOf('${');
      if (k === 0) continue;
      if (k > 0) add(prefixes, raw.slice(0, k), kind, rel);
      else add(ids, raw, kind, rel);
    }
    if (/index\.html$/.test(f)) {
      for (const m of s.matchAll(/<(?:section|dialog)\b([^>]*)>/g)) {
        const id = (m[1].match(/\bid="([^"]+)"/) || [])[1];
        if (!id || !/\bclass="(?:[^"]*\s)?(?:screen|part|modal)[\s"]/.test(m[1])) continue;
        screens.push(id);
        if (/^<dialog/.test(m[0])) modals.push(id);
        const po = (m[1].match(/data-part-of="([^"]+)"/) || [])[1];
        if (po) parts.push([id, po]);
      }
    }
  }
  const fin = map =>
    Object.fromEntries(
      Object.entries(map).map(([k, v]) => [
        k,
        {
          kind: v.kinds.has('control') ? 'control' : v.kinds.has('component') ? 'component' : 'other',
          files: [...v.files].sort()
        }
      ])
    );
  return { ids: fin(ids), prefixes: fin(prefixes), screens, parts, modals };
}
module.exports = { scan, ROOT };
if (require.main === module && process.argv[2] === 'freeze') {
  const r = scan(),
    out = path.join(__dirname, 'fixtures', 'controls-main.json');
  const c = Object.values(r.ids).filter(v => v.kind === 'control').length;
  fs.writeFileSync(
    out,
    JSON.stringify(
      {
        note: 'جرد main عند التجميد: معرّفات عناصر التحكم والشاشات. لا يُعدَّل يدويًا.',
        screens: r.screens,
        ids: r.ids,
        prefixes: r.prefixes
      },
      null,
      1
    )
  );
  console.log(
    'ids',
    Object.keys(r.ids).length,
    'controls',
    c,
    'prefixes',
    Object.keys(r.prefixes).length,
    'screens',
    r.screens.length
  );
}
