// يجعل الاختبارات القديمة تعمل مع شاشات التطبيق: قبل أي تفاعل مع عنصر تُفتح الشاشة التي فيه.
// prefix: يضيف t- لمعرّفات قسم التجويد.
const mapSel = (s, prefix) =>
  prefix && typeof s === 'string'
    ? s.replace(/#(?!t-|status\b|scrTitle\b|screen-title\b|backBtn\b|appTheme\b)([A-Za-z_][\w-]*)/g, '#t-$1')
    : s;
function wrap(p, prefix) {
  for (const m of [
    'click',
    'fill',
    'check',
    'uncheck',
    'selectOption',
    'setInputFiles',
    'focus',
    'press',
    'type',
    'textContent',
    'inputValue',
    'getAttribute',
    'isDisabled',
    'isEnabled',
    '$$eval',
    '$eval',
    'isVisible',
    'isHidden',
    'waitForSelector',
    'dispatchEvent'
  ]) {
    const o = p[m].bind(p);
    p[m] = async (sel, ...a) => {
      sel = mapSel(sel, prefix);
      if (
        typeof sel === 'string' &&
        ![
          '$$eval',
          '$eval',
          'textContent',
          'getAttribute',
          'inputValue',
          'isDisabled',
          'isEnabled',
          'waitForSelector'
        ].includes(m)
      )
        await p
          .evaluate(s => {
            const el = document.querySelector(s);
            if (el && typeof App !== 'undefined') App.reveal(el);
          }, sel)
          .catch(() => {});
      return o(sel, ...a);
    };
  }
  const oe = p.waitForEvent.bind(p);
  return p;
}
/** نافذة التأكيد (src/ui/ask.ts): تُنتظر، ويُضغط زر الحذف فيها، ويعود نصها. وno يضغط «إلغاء» */
async function sure(p, no) {
  await p.waitForSelector('#s-ask[open]', { timeout: 5000 });
  const t = await p.evaluate(
    () => document.getElementById('s-askT').textContent + ' ' + document.getElementById('s-askP').textContent
  );
  await p.evaluate(no => document.getElementById(no ? 's-askNo' : 's-askYes').click(), !!no);
  await p.waitForSelector('#s-ask:not([open])', { state: 'attached' });
  await p.waitForTimeout(160);
  return t.trim();
}
module.exports = { wrap, mapSel, sure };

// نسخة التطبيق التي تُختبر: الرابط المثبت site/، يُقدَّم من خادم محلي تحت /muin/ كما في GitHub Pages،
// وفيه عامل الخدمة والملفات المستقلة. (لا نسخة ملف واحد بعد الآن)
const fs = require('fs'),
  path = require('path'),
  http = require('http');
const ROOT = path.resolve(__dirname, '..'),
  APP = 'site';
let FILE = '',
  ORIGIN = '';
{
  const SITE = path.join(ROOT, 'site'),
    MIME = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.woff2': 'font/woff2',
      '.ttf': 'font/ttf',
      '.png': 'image/png',
      '.webmanifest': 'application/manifest+json',
      '.json': 'application/json'
    };
  const srv = http
    .createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]);
      const f = path.join(SITE, u.startsWith('/muin/') ? u.slice(6) || 'index.html' : '\0');
      if (!f.startsWith(SITE + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
        r.writeHead(404);
        r.end();
        return;
      }
      r.writeHead(200, {
        'Content-Type': MIME[path.extname(f)] || 'application/octet-stream',
        'Cache-Control': 'max-age=600'
      });
      r.end(fs.readFileSync(f));
    })
    .listen(0);
  srv.unref();
  ORIGIN = 'http://127.0.0.1:' + srv.address().port;
  FILE = ORIGIN + '/muin/';
}
/** طلب إلى خارج التطبيق: يُمنع في الاختبارات (يعمل التطبيق دون إنترنت) */
const external = u => !(['file:', 'data:', 'blob:'].includes(u.protocol) || (ORIGIN && u.origin === ORIGIN));
/** ملف النتائج */
const results = name => path.join(__dirname, 'results-' + name + '.md');
Object.assign(module.exports, { APP, FILE, ORIGIN, external, results });

/* الأقسام المطويّة (details.fold، معايير docs/ui-standards.md): الاختبارات الوظيفية تفتحها عند ظهورها
   لتصل إلى حقولها كما يفتحها المعلّم، وفتحها وطيّها وإعلان حالتها يُختبر في density.test.js الذي يضع KEEP_FOLDS=1. */
if (!process.env.KEEP_FOLDS) {
  const { chromium } = require('playwright');
  if (!chromium.__foldsPatched) {
    chromium.__foldsPatched = true;
    const OPEN = () => {
      const o = () => document.querySelectorAll('details.fold:not([open])').forEach(d => (d.open = true));
      new MutationObserver(o).observe(document, { childList: true, subtree: true });
      document.addEventListener('DOMContentLoaded', o);
    };
    const L = chromium.launch.bind(chromium);
    chromium.launch = async (...a) => {
      const b = await L(...a),
        nc = b.newContext.bind(b);
      b.newContext = async (...x) => {
        const c = await nc(...x);
        await c.addInitScript(OPEN);
        return c;
      };
      const np = b.newPage.bind(b);
      b.newPage = async (...x) => {
        const p = await np(...x);
        await p.context().addInitScript(OPEN);
        return p;
      };
      return b;
    };
  }
}
