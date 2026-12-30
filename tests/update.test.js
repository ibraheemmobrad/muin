// تحديث الرابط المثبت من بناء قديم (main) إلى البناء الحالي (site/) بعامل خدمة حقيقي.
//   OLD_SITE=/مسار/site-القديم node tests/update.test.js      (الافتراضي: ../muin/site أي بناء main)
// يثبت: ١) يصل التحديث ويعمل بلا تعليق وبيانات المعلّم باقية وتُنزَّل أصول قليلة فقط.
//       ٢) فشل مكتبة تصدير واحدة لا يمنع وصول الإصدار.  ٣) فشل ملف لازم يُبقي القديم عاملًا ولا يكسره.
//       (الخطوط شرط للتثبيت كذلك، لكن بصمتها تتكرر بين الإصدارين فتؤخذ من المخزن ولا يُختبر فشلها هنا.)
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path'),
  http = require('http');
const NEW = path.resolve(__dirname, '../site'),
  OLD = process.env.OLD_SITE || path.resolve(__dirname, '../../muin/site');
if (!fs.existsSync(OLD + '/sw.js')) {
  console.log('# تحديث: تخطّى (لا بناء قديم في ' + OLD + ')');
  process.exit(0);
}
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.bin': 'application/octet-stream'
};
let dir = OLD,
  block = null,
  hits = [];
const srv = http
  .createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    hits.push(u);
    if (block && block.test(u)) {
      r.writeHead(503);
      r.end();
      return;
    }
    const f = path.join(dir, u.startsWith('/muin/') ? u.slice(6) || 'index.html' : '\0');
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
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
let bad = 0;
const ok = (c, m) => {
  console.log((c ? '✓ ' : '❌ ') + m);
  if (!c) bad = 1;
};
const entry = p => p.evaluate(() => document.querySelector('script[type=module]').src.split('/').pop());
async function fresh(b, O) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await c.newPage();
  dir = OLD;
  block = null;
  await p.goto(O);
  await p.waitForSelector('body[data-ready="1"]');
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload();
  await p.waitForSelector('body[data-ready="1"]');
  await p.evaluate(async () => {
    Store.set('muin-probe-upd', 'قيمة ✓');
    await Store.flush();
  });
  return p;
}
const upd = p =>
  p.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    await r.update();
  });
(async () => {
  await new Promise(r => srv.on('listening', r));
  const O = 'http://127.0.0.1:' + srv.address().port + '/muin/';
  const b = await chromium.launch();
  {
    const p = await fresh(b, O);
    const a = await entry(p);
    dir = NEW;
    hits = [];
    await upd(p);
    await p
      .waitForFunction(
        () => {
          const u = document.getElementById('updList');
          return u && !u.hidden;
        },
        null,
        { timeout: 30000 }
      )
      .catch(() => {});
    ok(await p.evaluate(() => !document.getElementById('updList').hidden), '١) ظهر «حدّث التطبيق الآن»');
    const n = hits.filter(u => /assets/.test(u)).length;
    const tot = fs.readdirSync(NEW + '/assets').length;
    ok(n > 0 && n < tot / 2, '١) نُزّل ' + n + ' أصلًا فقط من ' + tot);
    await p.evaluate(() => document.getElementById('updBtn').click());
    await p.waitForSelector('body[data-ready="1"]');
    await p.waitForTimeout(500);
    ok((await entry(p)) !== a, '١) تعمل النسخة الجديدة بعد الزر');
    ok((await p.evaluate(() => Store.get('muin-probe-upd'))) === 'قيمة ✓', '١) بيانات المعلّم باقية');
    ok(await p.evaluate(() => !!window.MuinUpdate), '١) MuinUpdate موجود');
    const had = await p.evaluate(() => !!document.getElementById('pwaUpd'));
    ok(!had, '١) لا شريط بلا تحديث جديد');
    await p.context().close();
  }
  {
    const p = await fresh(b, O);
    dir = NEW;
    block = /\/assets\/jspdf-/;
    await upd(p);
    await p
      .waitForFunction(
        () => {
          const u = document.getElementById('updList');
          return u && !u.hidden;
        },
        null,
        { timeout: 30000 }
      )
      .catch(() => {});
    ok(await p.evaluate(() => !document.getElementById('updList').hidden), '٢) فشل مكتبة jspdf لا يمنع وصول الإصدار');
    block = null;
    await p.evaluate(() => navigator.serviceWorker.controller.postMessage({ type: 'complete' }));
    await p.waitForTimeout(1500);
    ok(
      await p.evaluate(async () => {
        const ks = await caches.keys();
        for (const k of ks) {
          const c = await caches.open(k);
          if ((await c.keys()).some(r => /jspdf-/.test(r.url)) && k !== ks[0]) return true;
        }
        return false;
      }),
      '٢) المكتبة تكتمل بعد العودة'
    );
    await p.context().close();
  }
  {
    const p = await fresh(b, O);
    const a = await entry(p);
    dir = NEW;
    block = /\/assets\/index-.*\.css$/;
    await upd(p);
    await p.waitForTimeout(4000);
    ok(
      await p.evaluate(() => document.getElementById('updList').hidden),
      '٣) فشل ملف لازم (الأنماط): لا يُعلَن تحديث ناقص'
    );
    block = null;
    await p.reload();
    await p.waitForSelector('body[data-ready="1"]');
    ok(
      (await entry(p)) === a && (await p.evaluate(() => Store.get('muin-probe-upd'))) === 'قيمة ✓',
      '٣) القديم يبقى عاملًا وبياناته باقية'
    );
    await p.context().close();
  }
  /* ٤) زر «تحقق من التحديث» في الإعدادات، من البناء الحالي إلى نسخة لاحقة منه (لا يختلف فيها إلا رقم عامل الخدمة) */
  {
    const NEXT = fs.mkdtempSync(path.join(require('os').tmpdir(), 'muin-next-'));
    fs.cpSync(NEW, NEXT, { recursive: true });
    const sw = fs.readFileSync(NEXT + '/sw.js', 'utf8'),
      sw2 = sw.replace(/const V = '([^']+)'/, "const V = '$1-b'");
    ok(sw !== sw2, '٤) بُني إصدار لاحق');
    fs.writeFileSync(NEXT + '/sw.js', sw2);
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }),
      p = await c.newPage();
    dir = NEW;
    block = null;
    await p.goto(O);
    await p.waitForSelector('body[data-ready="1"]');
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.reload();
    await p.waitForSelector('body[data-ready="1"]');
    await p.waitForTimeout(500);
    await p.evaluate(() => App.go('s-more'));
    const press = async re => {
      await p.click('#updCheck');
      await p
        .waitForFunction(r => new RegExp(r).test(document.getElementById('updSub').textContent), re, { timeout: 30000 })
        .catch(() => {});
      return p.textContent('#updSub');
    };
    let t = await press('أحدث إصدار|وصل|تعذّر|لا تتحدّث');
    ok(t === 'عندك أحدث إصدار.', '٤) بلا جديد: ' + t);
    dir = NEXT;
    t = await press('وصل|تعذّر');
    ok(/^وصل إصدار جديد/.test(t) && (await p.isVisible('#updBtn')), '٤) وصل جديد: ' + t);
    await c.close();
    fs.rmSync(NEXT, { recursive: true, force: true });
  }
  await b.close();
  srv.close();
  process.exit(bad);
})();
