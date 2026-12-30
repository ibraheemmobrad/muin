// اختبارات مُعين المعلّم — تشغيل: node tests/run.js  (يحتاج NODE_PATH لحزم jszip و pdf-lib و axe-core)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const JSZip = require('../node_modules/jszip');
const { PDFDocument } = require('../node_modules/pdf-lib');
const NM = path.resolve(__dirname, '../node_modules');
const { wrap, FILE, external } = require('./lib');
const LIB = {
  'jszip.min.js': NM + '/jszip/dist/jszip.min.js',
  'jspdf.umd.min.js': NM + '/jspdf/dist/jspdf.umd.min.js',
  'pptxgen.bundle.js': NM + '/pptxgenjs/dist/pptxgen.bundle.js'
};
const MOCK = `(()=>{const M=window.__m={saved:[],dl:true,dlErr:null,sample:null,tts:true,dict:true,spoken:[]};
const b64=async d=>{const u=new Uint8Array(d instanceof Blob?await d.arrayBuffer():typeof d==='string'?new TextEncoder().encode(d):d);let s='';for(const x of u)s+=String.fromCharCode(x);return btoa(s)};
let fin,st;
window.claude={use:async n=>{await new Promise(r=>setTimeout(r,50));
 if(n==='downloads')return M.dl?{save:async({filename,data})=>{if(M.dlErr)throw{code:M.dlErr};M.saved.push({filename,b64:await b64(data)});return{status:'saved'}}}:null;
 if(n==='sample')return M.sample?Object.assign(async(p,o)=>{M.calls=(M.calls||0)+1;M.prompt=p;M.opts=o||{};M.imgs=o&&o.images?[].concat(o.images).map(b=>b.type+':'+b.size):[];const r=await M.sample(p,o);if(r&&r.code)throw r;return{text:typeof r==='string'?r:JSON.stringify(r),truncated:false}},{json:async(p,o)=>{M.calls=(M.calls||0)+1;M.prompt=p;M.opts=o||{};M.imgs=o&&o.images?[].concat(o.images).map(b=>b.type+':'+b.size):[];const r=await M.sample(p,o);if(r&&r.code)throw r;return r},limits:async()=>M.noimg?{maxPromptBytes:262144}:{maxPromptBytes:262144,images:{maxCount:5,maxInputBytes:2e7,mediaTypes:['image/png']}}}):null;
 if(n==='tts')return M.tts?{speak:async t=>{M.spoken.push(t)},stop(){},onState(){}}:null;
 if(n==='dictation')return M.dict?{start:async()=>{M.started=(M.started||0)+1;st&&st({state:'listening'})},stop:async()=>{st&&st({state:'idle',reason:'stopped'})},onFinal:f=>fin=f,onPartial(){},onState:f=>st=f,_say:t=>fin({text:t})}:null;
 return null}};
window.__say=t=>fin&&fin({text:t});})();`;
const results = [];
let browser;
async function page(opts = {}, init = '') {
  const ctx = await browser.newContext({
    viewport: opts.vp || { width: 1300, height: 1000 },
    colorScheme: opts.dark ? 'dark' : 'light'
  });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/, r => {
    const f = Object.keys(LIB).find(k => r.request().url().endsWith(k));
    f ? r.fulfill({ path: LIB[f], contentType: 'text/javascript' }) : r.abort();
  });
  if (!opts.nomock) await p.addInitScript(MOCK);
  if (init) await p.addInitScript(init);
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 30000 });
  await p.waitForTimeout(400);
  return wrap(p);
}
const settle = p => p.waitForTimeout(700);
const status = p => p.textContent('#status');
async function lastSave(p, n = 1) {
  for (let i = 0; i < 60; i++) {
    const s = await p.evaluate(() => __m.saved);
    if (s.length >= n) return s[n - 1];
    await p.waitForTimeout(150);
  }
  return null;
}
async function T(name, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push(['❌', name, e.message.split('\n')[0]]);
  }
  /* لا صفحة مشتركة بين اختبارين. وكانت تبقى كلها مفتوحة (أكثر من ١٢٠) حتى ينهار المتصفح */
  for (const c of browser.contexts()) await c.close().catch(() => {});
}
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
// counts "ink" pixels of a canvas (index i) inside a rect, ink = differs strongly from paper colour
const ink = (p, i, x, y, w, h) =>
  p.evaluate(
    ([i, x, y, w, h]) => {
      const c = document.querySelectorAll('#gal canvas')[i],
        d = c.getContext('2d').getImageData(x, y, w, h).data,
        bg = c.getContext('2d').getImageData(c.width / 2, c.height - 60, 1, 1).data;
      let n = 0;
      for (let k = 0; k < d.length; k += 4)
        if (Math.abs(d[k] - bg[0]) + Math.abs(d[k + 1] - bg[1]) + Math.abs(d[k + 2] - bg[2]) > 120) n++;
      return n;
    },
    [i, x, y, w, h]
  );
const fill = (p, id, v) => p.fill('#' + id, v);
(async () => {
  browser = await chromium.launch();
  // ---------- 1. التحميل والأساسيات
  await T('1.1 الصفحة تفتح دون أخطاء برمجية', async () => {
    const p = await page();
    ok(!p.errors.length, p.errors.join('|'));
    ok((await p.$$eval('#gal canvas', c => c.length)) === 1, 'لا توجد معاينة');
  });
  await T('1.2 الصفحة تعمل دون خدمات Claude (بلا mock)', async () => {
    const p = await page({ nomock: 1 });
    ok(!p.errors.length, p.errors.join('|'));
    ok(await p.isHidden('#d-ai-h'), 'قسم الصياغة ظاهر رغم عدم توفره');
  });
  await T('1.3 اللغة والاتجاه عربي RTL', async () => {
    const p = await page();
    ok(await p.evaluate(() => document.documentElement.lang === 'ar' && document.dir === 'rtl'), 'lang/dir');
  });
  await T('1.4 التاريخ الهجري يُملأ تلقائيًا', async () => {
    const p = await page();
    ok(/\d|[٠-٩]/.test(await p.inputValue('#date')), 'التاريخ فارغ');
  });
  // ---------- 2. سهولة الوصول
  await T('2.1 فحص axe-core: لا مخالفات جسيمة أو حرجة', async () => {
    const p = await page();
    await p.addScriptTag({ path: NM + '/axe-core/axe.min.js' });
    const r = await p.evaluate(async () =>
      (await axe.run()).violations
        .filter(v => ['serious', 'critical'].includes(v.impact))
        .map(v => v.id + ':' + v.nodes.length)
    );
    ok(!r.length, r.join(', '));
  });
  await T('2.2 فحص axe-core في الوضع الليلي', async () => {
    const p = await page({ dark: 1 });
    await p.addScriptTag({ path: NM + '/axe-core/axe.min.js' });
    const r = await p.evaluate(async () =>
      (await axe.run()).violations
        .filter(v => ['serious', 'critical'].includes(v.impact))
        .map(v => v.id + ':' + v.nodes.length)
    );
    ok(!r.length, r.join(', '));
  });
  await T('2.3 كل خانة إدخال لها اسم مقروء', async () => {
    const p = await page();
    const bad = await p.$$eval('input,textarea', e =>
      e.filter(x => !x.labels.length && !x.getAttribute('aria-label')).map(x => x.id || x.name)
    );
    ok(!bad.length, bad.join(','));
  });
  await T('2.4 كل زر له اسم', async () => {
    const p = await page();
    const bad = await p.$$eval(
      'button',
      b => b.filter(x => !x.textContent.trim() && !x.getAttribute('aria-label')).length
    );
    ok(!bad, bad + ' زر بلا اسم');
  });
  await T('2.5 المعاينة لها وصف نصي (role=img + aria-label)', async () => {
    const p = await page();
    const a = await p.$eval('#gal canvas', c => c.getAttribute('role') + '|' + c.getAttribute('aria-label'));
    ok(/^img\|.*عبدالله/.test(a), a);
  });
  await T('2.6 منطقة الإعلانات الحية موجودة', async () => {
    const p = await page();
    ok(
      await p.$eval('#status', s => s.getAttribute('role') === 'status' && s.getAttribute('aria-live') === 'polite'),
      ''
    );
  });
  await T('2.7 لوحة المفاتيح تصل إلى أزرار كل شاشة', async () => {
    const p = await page();
    const need = {
      'd-hub': ['pngBtn', 'pdfBtn', 'sumBtn'],
      'd-ai': ['aiBtn'],
      'd-look': ['varBtn'],
      'd-edit': ['resetAll', 'elState', 'elHide'],
      'd-eye': ['checkBtn', 'layoutBtn']
    };
    const miss = [];
    for (const [sc, ids] of Object.entries(need)) {
      await p.evaluate(s => App.go(s), sc);
      const seen = new Set();
      for (let i = 0; i < 60; i++) {
        await p.keyboard.press('Tab');
        seen.add(await p.evaluate(() => document.activeElement.id));
      }
      for (const x of ids) {
        if ((await p.isVisible('#' + x)) && !seen.has(x)) miss.push(sc + ':' + x);
      }
    }
    ok(!miss.length, 'لم يصل إلى: ' + miss);
  });
  await T('2.8 ترتيب العناوين سليم (h1 ثم h2)', async () => {
    const p = await page();
    const h = await p.$$eval('h1,h2,h3', e => e.map(x => x.tagName));
    ok(h[0] === 'H1' && h.filter(x => x === 'H1').length === 1, h.join());
  });
  await T('2.9 الحقول المخفية لا يصل إليها المفتاح Tab', async () => {
    const p = await page();
    ok(await p.$eval('#slides', e => e.offsetParent === null), 'حقل الشرائح ظاهر مع الشهادة');
  });
  await T('2.10 مؤشر التركيز ظاهر', async () => {
    const p = await page();
    await p.focus('#title');
    await p.keyboard.press('Tab');
    const o = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    ok(o !== 'none', '');
  });
  // ---------- 3. الأنواع والحقول
  await T('3.1 تبديل النوع يغيّر الحقول والنصوص الافتراضية', async () => {
    const p = await page();
    await p.check('input[value=letter]');
    await settle(p);
    ok((await p.inputValue('#title')).includes('دعوة'), 'العنوان لم يتغير');
    ok(await p.isVisible('#names'), '');
    await p.check('input[value=slides]');
    await settle(p);
    ok((await p.isVisible('#slides')) && (await p.isHidden('#names')), 'حقول الشرائح');
    ok(await p.isVisible('#pptBtn'), 'زر PowerPoint');
  });
  await T('3.2 تبديل النوع لا يمحو ما كتبه المعلّم', async () => {
    const p = await page();
    await fill(p, 'title', 'شهادة الحافظ المتقن');
    await p.check('input[value=card]');
    await settle(p);
    ok((await p.inputValue('#title')) === 'شهادة الحافظ المتقن', 'مُسح العنوان');
  });
  await T('3.3 عدة أسماء = عدة مستندات', async () => {
    const p = await page();
    await fill(p, 'names', 'أحمد\nيوسف\n\n  مريم  ');
    await settle(p);
    ok((await p.$$eval('#gal canvas', c => c.length)) === 3, 'العدد غير صحيح');
  });
  await T('3.4 بدون اسم = مستند واحد بلا اسم', async () => {
    const p = await page();
    await fill(p, 'names', '');
    await settle(p);
    ok((await p.$$eval('#gal canvas', c => c.length)) === 1, '');
  });
  await T('3.5 الشرائح: عدد صحيح مع شريحة العنوان', async () => {
    const p = await page();
    await p.check('input[value=slides]');
    await settle(p);
    ok((await p.$$eval('#gal canvas', c => c.length)) === 5, '');
  });
  await T('3.6 الشرائح: نص فارغ لا يسبب خطأ', async () => {
    const p = await page();
    await p.check('input[value=slides]');
    await fill(p, 'slides', '');
    await settle(p);
    ok(!p.errors.length, p.errors.join());
    ok((await p.$$eval('#gal canvas', c => c.length)) === 1, '');
  });
  await T('3.7 الشرائح: أسطر فارغة متعددة ومسافات', async () => {
    const p = await page();
    await p.check('input[value=slides]');
    await fill(p, 'slides', '\n\nأ\n- ب\n\n\n\nج\n   \n');
    await settle(p);
    ok((await p.$$eval('#gal canvas', c => c.length)) === 3, '');
  });
  await T('3.8 ٣٠ طالبًا: المعاينة محدودة مع ملاحظة', async () => {
    const p = await page();
    await fill(p, 'names', Array.from({ length: 30 }, (_, i) => 'طالب ' + (i + 1)).join('\n'));
    await settle(p);
    ok((await p.$$eval('#gal canvas', c => c.length)) === 24, '');
    ok((await p.textContent('#gal')).includes('6'), 'ملاحظة الباقي');
  });
  await T('3.9 الألوان تغيّر التصميم', async () => {
    const p = await page();
    const px = () =>
      p.evaluate(() =>
        [...document.querySelector('#gal canvas').getContext('2d').getImageData(50, 300, 1, 1).data].join()
      );
    const a = await px();
    await p.check('input[value=maroon]');
    await settle(p);
    ok(a !== (await px()), 'لم يتغير اللون');
  });
  // ---------- 4. التخطيط والنصوص الطويلة (لا خروج عن الإطار)
  const LONG = 'بارك الله فيك وجعلك من أهل القرآن وخاصته ونفع بك الأمة وأقر بك عين والديك '.repeat(12);
  await T('4.1 شهادة: نص طويل جدًا لا يصل إلى منطقة التوقيع', async () => {
    const p = await page();
    await fill(p, 'body', LONG.repeat(3));
    await settle(p);
    ok((await ink(p, 0, 560, 885, 480, 90)) === 0, 'النص تداخل مع التذييل');
    ok(await p.isVisible('#warn'), 'لا يوجد تنبيه بالاختصار');
  });
  await T('4.2 شهادة: عنوان طويل لا يخرج عن الإطار', async () => {
    const p = await page();
    await fill(p, 'title', 'شهادة شكر وتقدير وعرفان بمناسبة إتمام حفظ كتاب الله كاملًا');
    await settle(p);
    ok((await ink(p, 0, 78, 250, 22, 120)) + (await ink(p, 0, 1500, 250, 22, 120)) === 0, 'العنوان خرج عن الإطار');
  });
  await T('4.3 شهادة: اسم طويل لا يخرج عن الإطار', async () => {
    const p = await page();
    await fill(p, 'names', 'عبدالرحمن بن عبدالعزيز بن عبدالله بن محمد بن عبدالمحسن آل عبدالكريم');
    await settle(p);
    ok((await ink(p, 0, 78, 500, 22, 100)) + (await ink(p, 0, 1500, 500, 22, 100)) === 0, 'الاسم خرج عن الإطار');
  });
  await T('4.4 شهادة: مقدمة طويلة لا تخرج', async () => {
    const p = await page();
    await fill(
      p,
      'intro',
      'يسرّ إدارة الحلقة ومعلميها أن يمنحوا هذه الشهادة تقديرًا وعرفانًا وتشجيعًا للطالب المتميز الخلوق'
    );
    await settle(p);
    ok((await ink(p, 0, 78, 430, 22, 60)) + (await ink(p, 0, 1500, 430, 22, 60)) === 0, '');
  });
  await T('4.5 شهادة: اسم معلم وتاريخ طويلان لا يتداخلان', async () => {
    const p = await page();
    await fill(p, 'signer', 'الشيخ عبدالرحمن بن عبدالعزيز آل عبدالكريم');
    await fill(p, 'date', 'الخميس التاسع والعشرون من جمادى الآخرة ١٤٤٨هـ');
    await settle(p);
    ok((await ink(p, 0, 770, 940, 60, 80)) === 0, 'التذييل متداخل');
  });
  await T('4.6 بطاقة: نص وعنوان طويلان داخل الإطار', async () => {
    const p = await page();
    await p.check('input[value=card]');
    await fill(p, 'title', 'أحسنت يا بطل القرآن المتميز في الحفظ والتلاوة');
    await fill(p, 'body', LONG);
    await settle(p);
    ok((await ink(p, 0, 54, 260, 16, 700)) + (await ink(p, 0, 1010, 260, 16, 700)) === 0, 'خروج أفقي');
    ok((await ink(p, 0, 200, 960, 680, 40)) === 0, 'النص تداخل مع التوقيع');
  });
  await T('4.7 خطاب: نص طويل جدًا لا يتجاوز منطقة التوقيع', async () => {
    const p = await page();
    await p.check('input[value=letter]');
    await fill(p, 'body', (LONG + '\n\n').repeat(3));
    await settle(p);
    ok((await ink(p, 0, 500, 1380, 640, 140)) === 0, 'تجاوز النص');
  });
  await T('4.8 خطاب: موضوع طويل داخل الصفحة', async () => {
    const p = await page();
    await p.check('input[value=letter]');
    await fill(p, 'title', 'دعوة كريمة لحضور الحفل الختامي السنوي لتكريم الطلاب الحافظين لكتاب الله تعالى في الحلقة');
    await settle(p);
    ok((await ink(p, 0, 0, 300, 100, 300)) + (await ink(p, 0, 1140, 300, 100, 300)) === 0, '');
  });
  await T('4.9 شريحة: عنوان طويل لا يخرج', async () => {
    const p = await page();
    await p.check('input[value=slides]');
    await fill(p, 'slides', 'عنوان طويل جدًا لشريحة تشرح أحكام النون الساكنة والتنوين بالتفصيل الممل مع الأمثلة\nنقطة');
    await settle(p);
    ok((await ink(p, 1, 0, 60, 80, 140)) === 0, 'العنوان خرج');
  });
  await T('4.10 شريحة: نقاط كثيرة لا تتجاوز الحافة السفلية', async () => {
    const p = await page();
    await p.check('input[value=slides]');
    await fill(
      p,
      'slides',
      'كثير\n' +
        Array.from(
          { length: 14 },
          (_, i) => 'نقطة طويلة نسبيًا رقم ' + (i + 1) + ' تشرح فكرة من الأفكار المهمة في الدرس'
        ).join('\n')
    );
    await settle(p);
    ok((await ink(p, 1, 200, 850, 1200, 50)) === 0, 'تجاوز النقاط');
  });
  await T('4.11 الخطوط العربية محمّلة قبل الرسم', async () => {
    const p = await page();
    ok(
      await p.evaluate(
        () => document.fonts.check('700 40px Amiri') && document.fonts.check('40px "Noto Naskh Arabic"')
      ),
      'الخطوط غير محمّلة'
    );
  });
  // ---------- 5. الحفظ والمراجعة
  await T('5.1 القيم تُحفظ بعد إعادة الفتح', async () => {
    const p = await page();
    await fill(p, 'signer', 'أ. إبراهيم');
    await p.check('input[value=card]');
    await p.check('input[value=blue]');
    await p.reload();
    await settle(p);
    ok((await p.inputValue('#signer')) === 'أ. إبراهيم', '');
    ok((await p.isChecked('input[value=card]')) && (await p.isChecked('input[value=blue]')), '');
  });
  await T('5.2 تعطل التخزين المحلي لا يكسر الصفحة', async () => {
    const p = await page({}, `Object.defineProperty(window,'localStorage',{get(){throw new Error('x')}})`);
    ok(!p.errors.length, p.errors.join());
    ok((await p.$$eval('#gal canvas', c => c.length)) === 1, '');
  });
  await T('5.3 زر المراجعة يعلن محتوى المستند', async () => {
    const p = await page();
    await p.click('#sumBtn');
    await p.waitForTimeout(200);
    const s = await status(p);
    ok(s.includes('شهادة تقدير') && s.includes('عبدالله'), s);
  });
  await T('5.4 المراجعة: صيغة الأعداد في الشرائح', async () => {
    const p = await page();
    await p.check('input[value=slides]');
    await p.click('#sumBtn');
    await p.waitForTimeout(200);
    const s = await status(p);
    ok(!/\b2 نقاط|\b1 نقاط/.test(s), s.slice(0, 120));
  });
  await T('5.5 نص خبيث لا يُنفَّذ', async () => {
    const p = await page();
    await fill(p, 'names', '<img src=x onerror="window.__x=1">');
    await settle(p);
    await p.click('#sumBtn');
    await p.waitForTimeout(300);
    ok(!(await p.evaluate(() => window.__x)), 'نُفّذ');
  });
  await T('5.6 الاستماع (TTS) يقرأ الملخص', async () => {
    const p = await page();
    await p.click('#ttsBtn');
    await p.waitForTimeout(200);
    ok((await p.evaluate(() => __m.spoken[0] || '')).includes('شهادة'), '');
  });
  // ---------- 6. التنزيل
  const saveB = async (p, btn, n = 1) => {
    await p.click(btn);
    const s = await lastSave(p, n);
    ok(s, 'لم يُحفظ ملف: ' + (await status(p)));
    return { name: s.filename, buf: Buffer.from(s.b64, 'base64') };
  };
  await T('6.1 صورة واحدة PNG', async () => {
    const p = await page();
    const f = await saveB(p, '#pngBtn');
    ok(f.name === 'شهادة تقدير.png', f.name);
    ok(f.buf.slice(1, 4).toString() === 'PNG', '');
    await p.waitForTimeout(300);
    ok((await status(p)).includes('تم حفظ'), await status(p));
  });
  await T('6.2 عدة طلاب = ملف مضغوط بعدد الصور', async () => {
    const p = await page();
    await fill(p, 'names', 'أحمد\nيوسف\nمريم');
    await settle(p);
    const f = await saveB(p, '#pngBtn');
    ok(f.name.endsWith('.zip'), f.name);
    const z = await JSZip.loadAsync(f.buf);
    ok(Object.keys(z.files).length === 3, Object.keys(z.files).join());
  });
  await T('6.3 PDF بعدد صفحات صحيح ومقاس A4 أفقي', async () => {
    const p = await page();
    await fill(p, 'names', 'أحمد\nيوسف');
    await settle(p);
    const f = await saveB(p, '#pdfBtn');
    const d = await PDFDocument.load(f.buf);
    const pg = d.getPages();
    ok(pg.length === 2, 'صفحات ' + pg.length);
    const { width, height } = pg[0].getSize();
    ok(Math.abs(width - 841.9) < 2 && Math.abs(height - 595.3) < 2, width + 'x' + height);
  });
  await T('6.4 PDF للخطاب A4 طولي', async () => {
    const p = await page();
    await p.check('input[value=letter]');
    await settle(p);
    const f = await saveB(p, '#pdfBtn');
    const { width, height } = (await PDFDocument.load(f.buf)).getPages()[0].getSize();
    ok(width < height && Math.abs(width - 595.3) < 2, width + 'x' + height);
  });
  await T('6.5 عرض PowerPoint بعدد الشرائح والنص العربي', async () => {
    const p = await page();
    await p.check('input[value=slides]');
    await settle(p);
    const f = await saveB(p, '#pptBtn');
    ok(f.name.endsWith('.pptx'), f.name);
    const z = await JSZip.loadAsync(f.buf);
    const sl = Object.keys(z.files).filter(k => /^ppt\/slides\/slide\d+\.xml$/.test(k));
    ok(sl.length === 5, 'شرائح ' + sl.length);
    const x = await z.file('ppt/slides/slide2.xml').async('string');
    ok(x.includes('الإظهار'), 'النص مفقود');
    ok(/rtl="1"/.test(x), 'بلا RTL');
  });
  await T('6.6 الشرائح صورًا = ملف مضغوط', async () => {
    const p = await page();
    await p.check('input[value=slides]');
    await settle(p);
    const f = await saveB(p, '#pngBtn');
    const z = await JSZip.loadAsync(f.buf);
    ok(Object.keys(z.files).length === 5, '');
  });
  await T('6.7 اسم الملف ينظَّف من الرموز الممنوعة', async () => {
    const p = await page();
    await fill(p, 'title', 'شهادة: "متميز"/2026?');
    await settle(p);
    const f = await saveB(p, '#pngBtn');
    ok(!/[\\/:*?"<>|]/.test(f.name), f.name);
  });
  await T('6.8 عنوان فارغ = اسم ملف افتراضي', async () => {
    const p = await page();
    await fill(p, 'title', '');
    await settle(p);
    const f = await saveB(p, '#pngBtn');
    ok(f.name === 'شهادة تقدير.png', f.name);
  });
  await T('6.9 رفض التنزيل يعلَن بوضوح', async () => {
    const p = await page();
    await p.evaluate(() => (__m.dlErr = 'declined'));
    await p.click('#pngBtn');
    await p.waitForTimeout(800);
    ok((await status(p)).includes('أُلغي'), await status(p));
  });
  await T('6.10 دون خدمة الحفظ في Claude: يُنزَّل الملف من المتصفح مباشرة', async () => {
    const u = await browser.newContext({ acceptDownloads: true });
    const pg = wrap(await u.newPage());
    await pg.addInitScript(MOCK + ';window.__m.dl=false;');
    await pg.goto(FILE);
    await pg.waitForSelector('body[data-ready]');
    const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('#pngBtn')]);
    ok(d.suggestedFilename().endsWith('.png'), d.suggestedFilename());
    await pg.waitForTimeout(300);
    ok((await pg.textContent('#status')).includes('تنزيل'), await pg.textContent('#status'));
  });
  await T('6.11 ضغط التنزيل فور الفتح (قبل جاهزية الخدمة)', async () => {
    const ctx = await browser.newContext();
    const pg = wrap(await ctx.newPage());
    await pg.addInitScript(MOCK.replace('setTimeout(r,50)', 'setTimeout(r,1500)'));
    await pg.goto(FILE);
    await pg.waitForSelector('body[data-ready]');
    await pg.click('#pngBtn');
    await pg.waitForTimeout(2500);
    const s = await pg.evaluate(() => __m.saved.length);
    ok(s === 1, 'رسالة: ' + (await pg.textContent('#status')));
  });
  await T('6.12 الأزرار تتعطل أثناء التجهيز ثم تعود', async () => {
    const p = await page();
    await p.check('input[value=slides]');
    await settle(p);
    await p.click('#pptBtn');
    const d = await p.isDisabled('#pdfBtn');
    await lastSave(p);
    await p.waitForTimeout(200);
    ok(d && !(await p.isDisabled('#pdfBtn')), '');
  });
  await T('6.13 التصدير يعمل والشبكة مقطوعة تمامًا (المكتبات مضمّنة)', async () => {
    const ctx = await browser.newContext();
    const pg = wrap(await ctx.newPage());
    const net = [];
    await pg.addInitScript(MOCK);
    await pg.route(external, r => {
      net.push(r.request().url());
      r.abort();
    });
    await pg.goto(FILE);
    await pg.waitForSelector('body[data-ready]');
    for (const b of ['#pdfBtn', '#pngBtn']) {
      await pg.click(b);
      await pg.waitForTimeout(1500);
    }
    await pg.click('input[value=slides]');
    await pg.waitForTimeout(600);
    await pg.click('#pptBtn');
    await pg.waitForTimeout(2500);
    const s = await pg.evaluate(() => __m.saved.map(x => x.filename.split('.').pop()).join(','));
    ok(s === 'pdf,png,pptx', s + ' | ' + (await pg.textContent('#status')));
    ok(!net.length, net.join(' '));
  });
  // ---------- 7. الصياغة الذكية
  const withSample = async (fnSrc, extra = '') => {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } });
    const pg = await ctx.newPage();
    pg.errors = [];
    pg.on('pageerror', e => pg.errors.push(e.message));
    await pg.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/, r => r.abort());
    await pg.addInitScript(MOCK + `;window.__m.sample=${fnSrc};${extra}`);
    await pg.goto(FILE);
    await pg.waitForSelector('body[data-ready]');
    await pg.waitForTimeout(400);
    return wrap(pg);
  };
  await T('7.1 الصياغة تملأ الحقول وتغيّر النوع', async () => {
    const p = await withSample(
      '()=>({type:"letter",title:"تنبيه بالغياب",intro:"المكرّم ولي أمر الطالب",names:["خالد","سعد"],body:"السلام عليكم\\n\\nنود إفادتكم",org:"",signer:""})'
    );
    ok(await p.isVisible('#d-ai-h'), 'قسم الصياغة مخفي');
    await fill(p, 'desc', 'خطاب غياب لخالد وسعد');
    await p.click('#aiBtn');
    await p.waitForTimeout(900);
    ok(await p.isChecked('input[value=letter]'), 'النوع');
    ok((await p.inputValue('#names')) === 'خالد\nسعد', 'الأسماء');
    ok((await p.$$eval('#gal canvas', c => c.length)) === 2, 'العدد');
    ok((await status(p)).includes('تمت الصياغة'), '');
  });
  await T('7.2 الصياغة: وصف فارغ يطلب الكتابة', async () => {
    const p = await withSample('()=>({})');
    await p.click('#aiBtn');
    await p.waitForTimeout(200);
    ok((await status(p)).includes('اكتب'), '');
  });
  await T('7.3 الصياغة: نتيجة غير سليمة لا تكسر الصفحة', async () => {
    const p = await withSample('()=>null');
    await fill(p, 'desc', 'x');
    await p.click('#aiBtn');
    await p.waitForTimeout(400);
    ok((await status(p)).includes('تعذّر'), await status(p));
    ok(!(await p.isDisabled('#aiBtn')), '');
  });
  await T('7.4 الصياغة: قيم غير نصية تُتجاهل', async () => {
    const p = await withSample('()=>({type:"card",title:5,names:"أحمد",body:{a:1},slides:"x"})');
    await fill(p, 'desc', 'x');
    await p.click('#aiBtn');
    await p.waitForTimeout(500);
    ok(!p.errors.length, p.errors.join());
    ok(await p.isChecked('input[value=card]'), '');
  });
  await T('7.5 الصياغة: ازدحام الخدمة يعلَن', async () => {
    const p = await withSample('()=>{throw{code:"rate_limited"}}');
    await fill(p, 'desc', 'x');
    await p.click('#aiBtn');
    await p.waitForTimeout(400);
    ok((await status(p)).includes('مشغولة'), '');
  });
  await T('7.6 الصياغة: شرائح تتحول لنص الشرائح', async () => {
    const p = await withSample(
      '()=>({type:"slides",title:"المدود",slides:[{title:"المد الطبيعي",points:["حركتان"]},{title:"المد المتصل",points:["أربع أو خمس حركات"]}]})'
    );
    await fill(p, 'desc', 'x');
    await p.click('#aiBtn');
    await p.waitForTimeout(600);
    ok(
      (await p.inputValue('#slides')) === 'المد الطبيعي\nحركتان\n\nالمد المتصل\nأربع أو خمس حركات',
      await p.inputValue('#slides')
    );
    ok((await p.$$eval('#gal canvas', c => c.length)) === 3, '');
  });
  await T('7.7 الصياغة: الوصف والنوع الحالي يصلان في الطلب', async () => {
    const p = await withSample('()=>({})');
    await fill(p, 'desc', 'بطاقة لسارة');
    await p.click('#aiBtn');
    await p.waitForTimeout(300);
    const pr = await p.evaluate(() => __m.prompt);
    ok(pr.includes('بطاقة لسارة') && pr.includes('"certificate"'), '');
  });
  // ---------- 8. الإملاء
  await T('8.1 الإملاء يضيف النص للخانة الصحيحة', async () => {
    const p = await page();
    await fill(p, 'body', 'بداية');
    await p.click('.mic[data-t=body]');
    await p.evaluate(() => __say('وتكملة'));
    await p.waitForTimeout(100);
    ok((await p.inputValue('#body')) === 'بداية وتكملة', await p.inputValue('#body'));
  });
  await T('8.2 زر الإملاء يعلن حالته (aria-pressed)', async () => {
    const p = await page();
    const b = '.mic[data-t=body]';
    await p.click(b);
    await p.waitForTimeout(100);
    ok((await p.getAttribute(b, 'aria-pressed')) === 'true', '');
    await p.click(b);
    await p.waitForTimeout(100);
    ok((await p.getAttribute(b, 'aria-pressed')) === 'false', '');
  });
  await T('8.3 الانتقال من زر إملاء لآخر', async () => {
    const p = await withSample('()=>({})');
    await p.click('.mic[data-t=desc]');
    await p.waitForTimeout(100);
    await p.click('.mic[data-t=body]');
    await p.waitForTimeout(150);
    await p.evaluate(() => __say('كلمة'));
    await p.waitForTimeout(100);
    ok((await p.inputValue('#body')).endsWith('كلمة'), 'ذهب النص لخانة أخرى');
    ok((await p.getAttribute('.mic[data-t=body]', 'aria-pressed')) === 'true', 'زر الخانة الثانية لا يظهر أنه يستمع');
    ok((await p.getAttribute('.mic[data-t=desc]', 'aria-pressed')) === 'false', '');
  });
  await T('4.12 نص قصير: لا يظهر تنبيه اختصار', async () => {
    const p = await page();
    ok(await p.isHidden('#warn'), 'تنبيه بلا داعٍ');
  });
  await T('4.13 التنبيه بالاختصار يُذكر في المراجعة', async () => {
    const p = await page();
    await fill(p, 'body', LONG.repeat(3));
    await settle(p);
    await p.click('#sumBtn');
    await p
      .waitForFunction(() => document.getElementById('status').textContent.length > 20, null, { timeout: 5000 })
      .catch(() => {});
    ok((await status(p)).includes('أطول من مساحته'), (await status(p)).slice(-200));
  });
  await T('4.14 كل الأنواع × كل الألوان ترسم دون أخطاء', async () => {
    const p = await page();
    for (const t of ['certificate', 'card', 'letter', 'slides'])
      for (const c of ['green', 'blue', 'maroon', 'kids']) {
        await p.check(`input[value=${t}]`);
        await p.check(`input[value=${c}]`);
        await p.waitForTimeout(450);
      }
    ok(!p.errors.length, p.errors.join());
  });

  // ---------- 10. عين التصميم (المرحلة الأولى)
  const eye = p => p.textContent('#eyeOut');
  const recOf = (p, id, doc = 0) =>
    p.evaluate(
      ([id, doc]) => {
        /* read element state via the public state button */ return null;
      },
      [id, doc]
    );
  const el = async (p, id) => {
    await p.selectOption('#elSel', id);
    await p.waitForTimeout(150);
  };
  const press = async (p, op, n = 1) => {
    for (let i = 0; i < n; i++) {
      await p.click(`[data-op=${op}]`);
      await p.waitForTimeout(120);
    }
    await p.waitForTimeout(250);
  };
  const check = async p => {
    await p.click('#checkBtn');
    await p.waitForTimeout(500);
    return eye(p);
  };
  await T('10.1 الفحص نظيف لكل الأنواع × كل الأنماط بالمحتوى الافتراضي', async () => {
    const p = await page();
    const bad = [];
    for (const t of ['certificate', 'card', 'letter', 'slides'])
      for (const st of ['formal', 'heritage', 'calm', 'kids', 'modern', 'ramadan']) {
        await p.check(`input[name=type][value=${t}]`);
        await p.check(`input[name=style][value=${st}]`);
        await p.waitForTimeout(450);
        const e = await check(p);
        if (!e.includes('لا توجد ملاحظات')) bad.push(t + '/' + st + ': ' + e.replace(/\n/g, ' '));
      }
    ok(!bad.length, bad.join(' || '));
    ok(!p.errors.length, p.errors.join());
  });
  await T('10.2 الفحص يكتشف النص الطويل المختصر', async () => {
    const p = await page();
    await fill(p, 'body', LONG.repeat(3));
    await settle(p);
    ok((await check(p)).includes('أطول من مساحته'), await eye(p));
  });
  await T('10.3 الفحص يكتشف اللون الضعيف', async () => {
    const p = await page();
    await el(p, 'name');
    await p.selectOption('#elColor', 'paper');
    await p.waitForTimeout(500);
    ok((await check(p)).includes('ضعيف الوضوح'), await eye(p));
  });
  await T('10.4 الفحص يكتشف التداخل', async () => {
    const p = await page();
    await el(p, 'name');
    await press(p, 'up', 4);
    ok((await check(p)).includes('يتداخل'), await eye(p));
  });
  await T('10.5 الفحص يكتشف الخروج عن الحدود', async () => {
    const p = await page();
    await el(p, 'title');
    await press(p, 'left', 20);
    ok((await check(p)).includes('الحدود') || (await eye(p)).includes('خارج'), await eye(p));
  });
  await T('10.6 الفحص يكتشف النص الصغير جدًا', async () => {
    const p = await page();
    await el(p, 'dateL');
    await press(p, 'smaller', 8);
    ok((await check(p)).includes('صغير جدًا'), await eye(p));
  });
  await T('10.7 الفحص يكتشف الحقول الفارغة', async () => {
    const p = await page();
    await fill(p, 'title', '');
    await fill(p, 'names', '');
    await settle(p);
    const e = await check(p);
    ok(e.includes('العنوان فارغ') && e.includes('اسم طالب'), e);
  });
  await T('10.8 الفحص يكتشف الفراغ الكبير', async () => {
    const p = await page();
    await el(p, 'body');
    await p.click('#elHide');
    await p.waitForTimeout(500);
    ok((await check(p)).includes('فراغ كبير'), await eye(p));
  });
  await T('10.9 قراءة أماكن العناصر من الأعلى للأسفل', async () => {
    const p = await page();
    await el(p, 'bism');
    await p.click('#elHide');
    await el(p, 'rule');
    await p.click('#elHide');
    await p.waitForTimeout(400);
    await p.click('#layoutBtn');
    await p.waitForTimeout(400);
    const e = await eye(p);
    ok(e.indexOf('البسملة') < e.indexOf('العنوان') && e.indexOf('العنوان') < e.indexOf('اسم الطالب'), 'الترتيب');
    ok(e.includes('في أعلى الصفحة') && e.includes('الأميري'), 'الأوصاف');
    ok(e.includes('عناصر مخفية: الزخرفة الفاصلة'), 'المخفي');
    ok(e.includes('الزخرفة: إطار مزدوج'), 'الزخرفة');
  });
  await T('10.10 «صف لي التصميم» يرسل صورة PNG مع النص المقصود ويعرض الرد', async () => {
    const p = await withSample('()=>"تصميم أنيق بإطار أخضر"');
    await p.click('#descBtn');
    await p.waitForTimeout(800);
    const m = await p.evaluate(() => ({ imgs: __m.imgs, pr: __m.prompt }));
    ok(m.imgs.length === 1 && m.imgs[0].startsWith('image/png'), JSON.stringify(m.imgs));
    ok(m.pr.includes('عبدالله') && m.pr.includes('شهادة تقدير'), 'النص المقصود');
    ok((await eye(p)).includes('بإطار أخضر'), '');
  });
  await T('10.11 وصف الشرائح يرسل صورتين', async () => {
    const p = await withSample('()=>"وصف"');
    await p.check('input[value=slides]');
    await p.waitForTimeout(500);
    await p.click('#descBtn');
    await p.waitForTimeout(800);
    ok((await p.evaluate(() => __m.imgs.length)) === 2, '');
  });
  await T('10.12 التقييم يعرض الدرجة والاقتراحات ويطبّقها بضغطة', async () => {
    const p = await withSample(
      '()=>({score:7,summary:"جميل لكن الاسم صغير",strengths:["ألوان متناسقة"],issues:["الاسم صغير"],suggestions:[{text:"كبّر الاسم",ops:[{op:"scale",id:"name",by:1.3}]},{text:"غير صالح",ops:[{op:"boom"}]}]})'
    );
    await p.click('#critBtn');
    await p.waitForTimeout(800);
    const e = await eye(p);
    ok(e.includes('التقييم 7 من ١٠') && e.includes('ألوان متناسقة') && e.includes('الاسم صغير'), e);
    const b = p.locator('#eyeOut button', { hasText: 'كبّر الاسم' });
    await b.click();
    await p.waitForTimeout(600);
    ok(await b.isDisabled(), 'الزر لم يتعطل');
    await el(p, 'name');
    await p.click('#elState');
    await p.waitForTimeout(200);
    ok((await status(p)).includes('130٪'), await status(p));
  });
  await T('10.13 التقييم: رد غير سليم يعطي رسالة', async () => {
    const p = await withSample('()=>"نص"');
    await p.click('#critBtn');
    await p.waitForTimeout(600);
    ok((await status(p)).includes('تعذّر'), await status(p));
    ok(!(await p.isDisabled('#critBtn')), '');
  });
  await T('10.14 السؤال عن التصميم: يطلب السؤال ثم يرسله مع الصورة', async () => {
    const p = await withSample('()=>"نعم الاسم واضح"');
    await p.click('#askBtn');
    await p.waitForTimeout(200);
    ok((await status(p)).includes('اكتب سؤالك'), '');
    await fill(p, 'askQ', 'هل الاسم واضح؟');
    await p.click('#askBtn');
    await p.waitForTimeout(800);
    ok((await eye(p)).includes('الاسم واضح'), '');
    ok((await p.evaluate(() => __m.prompt)).includes('هل الاسم واضح؟'), '');
    ok((await p.evaluate(() => __m.opts.cache)) === false, 'cache');
  });
  await T('10.15 أزرار النظر تختفي إن لم يُتح إرسال الصور', async () => {
    const p = await withSample('()=>"x"', ';window.__m.noimg=1;');
    ok(await p.isHidden('#eyeAi'), 'ظاهرة');
    ok(await p.isVisible('#checkBtn'), 'الفحص المحلي يجب أن يبقى');
  });
  await T('10.16 شارة الملاحظات تظهر وتختفي', async () => {
    const p = await page();
    ok(await p.isHidden('#warn'), '');
    await fill(p, 'title', '');
    await settle(p);
    ok((await p.textContent('#warn')).includes('ملاحظ'), '');
    await fill(p, 'title', 'شهادة');
    await settle(p);
    ok(await p.isHidden('#warn'), '');
  });
  await T('10.17 التنزيل يعلن ملاحظات الفحص', async () => {
    const p = await page();
    await fill(p, 'title', '');
    await settle(p);
    await p.click('#pngBtn');
    await lastSave(p);
    await p.waitForTimeout(300);
    ok((await status(p)).includes('ملاحظات الفحص'), await status(p));
  });
  await T('10.18 الاستماع لنتيجة العين', async () => {
    const p = await page();
    await p.click('#layoutBtn');
    await p.waitForTimeout(300);
    await p.click('#eyeTts');
    await p.waitForTimeout(200);
    ok((await p.evaluate(() => __m.spoken[0] || '')).includes('البسملة'), '');
  });
  // ---------- 11. محرك التصميم المرن (المرحلة الثانية)
  const state = async (p, id) => {
    await el(p, id);
    await p.click('#elState');
    await p.waitForTimeout(200);
    return status(p);
  };
  await T('11.1 قائمة العناصر تتبع نوع المستند', async () => {
    const p = await page();
    const a = await p.$$eval('#elSel option', o => o.map(x => x.value));
    ok(a.includes('name') && a.includes('bism'), a.join());
    await p.check('input[value=slides]');
    await p.waitForTimeout(300);
    const b = await p.$$eval('#elSel option', o => o.map(x => x.value));
    ok(b.includes('points') && !b.includes('name'), b.join());
  });
  await T('11.2 «أكبر» يكبّر ويعلن الحال', async () => {
    const p = await page();
    await el(p, 'name');
    await p.click('[data-op=bigger]');
    await p.waitForTimeout(500);
    const s = await status(p);
    ok(s.includes('كبّرت') && s.includes('110٪'), s);
  });
  await T('11.3 «أعلى» و«يمين» تحرّك وتغيّر الرسم', async () => {
    const p = await page();
    const px = () => p.evaluate(() => document.querySelector('#gal canvas').toDataURL().length);
    const a = await px();
    await el(p, 'title');
    await press(p, 'up');
    await press(p, 'right');
    ok(a !== (await px()), 'الرسم لم يتغير');
    ok((await status(p)).includes('لليمين'), await status(p));
  });
  await T('11.4 خط العنصر يتغير ويعود', async () => {
    const p = await page();
    await el(p, 'name');
    await p.selectOption('#elFont', 'ruqaa');
    await p.waitForTimeout(500);
    ok((await status(p)).includes('الرقعة'), await status(p));
    await p.selectOption('#elFont', '');
    await p.waitForTimeout(500);
    ok((await status(p)).includes('عاد خط') && (await status(p)).includes('الأميري'), await status(p));
  });
  await T('11.5 لون العنصر ومحاذاته', async () => {
    const p = await page();
    await el(p, 'body');
    await p.selectOption('#elColor', 'main');
    await p.waitForTimeout(400);
    ok((await status(p)).includes('الأخضر الداكن'), await status(p));
    await p.selectOption('#elAlign', 'right');
    await p.waitForTimeout(400);
    ok((await status(p)).includes('لليمين'), await status(p));
  });
  await T('11.5b البسملة المرسومة في الشهادة مخفية في التصميم الجديد ويظهرها المعلّم بزر «إظهار»', async () => {
    const p = await page();
    await el(p, 'bism');
    ok((await state(p, 'bism')).includes('مخفي'), 'ظاهرة افتراضيًا');
    await el(p, 'bism');
    ok((await p.textContent('#elHide')).includes('إظهار'), '');
    await p.click('#elHide');
    await p.waitForTimeout(400);
    ok(!(await state(p, 'bism')).includes('مخفي'), 'لم تظهر');
  });
  await T('11.6 إخفاء وإظهار العنصر', async () => {
    const p = await page();
    await el(p, 'title');
    await p.click('#elHide');
    await p.waitForTimeout(400);
    ok((await p.textContent('#elHide')).includes('إظهار'), '');
    ok((await state(p, 'title')).includes('مخفي'), '');
    await p.click('#elHide');
    await p.waitForTimeout(400);
    ok(!(await state(p, 'title')).includes('مخفي'), '');
  });
  await T('11.7 إعادة عنصر وإعادة الكل', async () => {
    const p = await page();
    await el(p, 'name');
    await press(p, 'bigger', 2);
    await el(p, 'title');
    await press(p, 'up');
    await el(p, 'name');
    await p.click('#elReset');
    await p.waitForTimeout(400);
    ok(!(await state(p, 'name')).includes('الحجم'), '');
    await p.click('#resetAll');
    await p.waitForTimeout(400);
    ok((await status(p)).includes('أعدت كل العناصر'), await status(p));
    await p.click('#resetAll');
    await p.waitForTimeout(300);
    ok((await status(p)).includes('في أماكنها الأصلية'), 'رسالة عند عدم وجود تغيير');
  });
  await T('11.8 التراجع والإعادة', async () => {
    const p = await page();
    ok(await p.isDisabled('#undoBtn'), '');
    await el(p, 'name');
    await press(p, 'bigger');
    await p.check('input[name=style][value=kids]');
    await p.waitForTimeout(500);
    await p.click('#undoBtn');
    await p.waitForTimeout(500);
    ok(await p.isChecked('input[name=style][value=formal]'), 'لم يعد النمط');
    await p.click('#undoBtn');
    await p.waitForTimeout(500);
    ok(!(await state(p, 'name')).includes('الحجم'), 'لم يعد الحجم');
    await p.click('#redoBtn');
    await p.waitForTimeout(500);
    ok((await state(p, 'name')).includes('110٪'), 'الإعادة');
  });
  await T('11.9 النمط يطبّق الألوان والخطوط والزخرفة ويعلن الوصف', async () => {
    const p = await page();
    await p.check('input[name=style][value=ramadan]');
    await p.waitForTimeout(500);
    ok(await p.isChecked('input[name=theme][value=night]'), '');
    ok((await p.inputValue('#decor')) === 'ramadan', '');
    ok((await status(p)).includes('هلال'), await status(p));
  });
  await T('11.10 تغيير جزء من النمط يجعله مخصّصًا', async () => {
    const p = await page();
    await p.selectOption('#tf', 'kufi');
    await p.waitForTimeout(400);
    ok((await p.textContent('#styleDesc')).includes('مخصّص'), '');
    ok(!(await p.$$eval('input[name=style]', i => i.some(x => x.checked))), '');
  });
  await T('11.11 التعديلات تُحفظ بعد إعادة الفتح ولكل نوع وحده', async () => {
    const p = await page();
    await el(p, 'name');
    await press(p, 'bigger');
    await p.check('input[name=style][value=heritage]');
    await p.waitForTimeout(400);
    await p.reload();
    await p.waitForTimeout(900);
    ok(await p.isChecked('input[name=style][value=heritage]'), 'النمط');
    ok((await state(p, 'name')).includes('110٪'), 'الحجم');
    await p.check('input[value=card]');
    await p.waitForTimeout(400);
    ok(!(await state(p, 'name')).includes('الحجم'), 'تسرّب لنوع آخر');
  });
  await T('11.12 ثلاثة اقتراحات مختلفة ويمكن اختيار أحدها', async () => {
    const p = await page();
    await p.click('#varBtn');
    await p.waitForTimeout(1200);
    const h = await p.$$eval('#vars h3', e => e.map(x => x.textContent));
    ok(h.length === 3 && !h.some(x => x.includes('رسمي فخم')), h.join());
    ok((await p.$$eval('#vars canvas', c => c.filter(x => x.getAttribute('aria-label')).length)) === 3, '');
    ok((await status(p)).includes('ثلاثة اقتراحات'), '');
    await p.click('#varBtn');
    await p.waitForTimeout(1200);
    const h2 = await p.$$eval('#vars h3', e => e.map(x => x.textContent));
    ok(h2.join() !== h.join(), 'نفس الاقتراحات');
    await p.locator('#vars button').first().click();
    await p.waitForTimeout(600);
    ok((await p.$$('#vars div')).length === 0, '');
    ok((await status(p)).includes('طبّقت النمط'), await status(p));
  });
  await T('11.13 التعديل بالكلام: عمليات صحيحة تُطبَّق بنموذج سريع', async () => {
    const p = await withSample(
      '()=>({ops:[{op:"scale",id:"name",by:1.2},{op:"move",id:"title",dy:-0.02},{op:"font",id:"titles",font:"ruqaa"},{op:"field",field:"title",value:"شهادة شكر"}],say:"تم"})'
    );
    await fill(p, 'cmd', 'كبّر الاسم وارفع العنوان');
    await p.click('#cmdBtn');
    await p.waitForTimeout(800);
    const s = await status(p);
    ok(s.includes('كبّرت «اسم الطالب»') && s.includes('الرقعة') && s.includes('غيّرت العنوان'), s);
    ok((await p.inputValue('#title')) === 'شهادة شكر', '');
    ok((await p.inputValue('#cmd')) === '', 'لم تُفرغ الخانة');
    const m = await p.evaluate(() => ({ t: __m.opts.modelTier, pr: __m.prompt }));
    ok(m.t === 'quick', '');
    ok(m.pr.includes('name: اسم الطالب'), 'السياق');
  });
  await T('11.14 التعديل بالكلام: عمليات غير صالحة تُتجاهل وتُشرح', async () => {
    const p = await withSample(
      '()=>({ops:[{op:"scale",id:"nope",by:2},{op:"font",id:"name",font:"comic"},{op:"color",id:"name",color:"red"},{op:"scale",id:"name",by:-1},null,"x"],say:"لم أفهم"})'
    );
    await fill(p, 'cmd', 'شيء غريب');
    await p.click('#cmdBtn');
    await p.waitForTimeout(700);
    ok((await status(p)).includes('لم أفهم'), await status(p));
    ok(await p.isDisabled('#undoBtn'), 'سُجّل تعديل وهمي');
    ok(!p.errors.length, p.errors.join());
  });
  await T('11.15 حدود التكبير والتحريك', async () => {
    const p = await page();
    await el(p, 'name');
    await press(p, 'bigger', 14);
    ok((await state(p, 'name')).includes('250٪'), await status(p));
    await press(p, 'up', 30);
    ok(!p.errors.length, '');
  });
  await T('11.16 كل الزخارف × كل الأنواع × كل الألوان دون أخطاء', async () => {
    const p = await page();
    for (const t of ['certificate', 'card', 'letter', 'slides']) {
      await p.check(`input[name=type][value=${t}]`);
      for (const d of ['classic', 'geometric', 'minimal', 'kids', 'band', 'ramadan', 'none']) {
        await p.selectOption('#decor', d);
        for (const c of ['green', 'night']) {
          await p.check(`input[name=theme][value=${c}]`);
          await p.waitForTimeout(250);
        }
      }
    }
    ok(!p.errors.length, p.errors.join());
  });
  await T('11.17 تعديل عناوين الشرائح يسري على كل الشرائح', async () => {
    const p = await page();
    await p.check('input[value=slides]');
    await settle(p);
    const before = await p.$$eval('#gal canvas', c => c.map(x => x.toDataURL().length));
    await el(p, 'stitle');
    await press(p, 'smaller');
    const after = await p.$$eval('#gal canvas', c => c.map(x => x.toDataURL().length));
    ok(after[0] === before[0], 'تغيّرت شريحة العنوان');
    ok(
      after.slice(1).every((v, i) => v !== before[i + 1]),
      'لم تتغير كل الشرائح'
    );
  });
  await T('11.18 ترحيل بيانات النسخة السابقة (لون أزرق محفوظ)', async () => {
    const ctx = await browser.newContext();
    const pg = await ctx.newPage();
    await pg.addInitScript(MOCK);
    await pg.goto(FILE);
    await pg.waitForSelector('body[data-ready]');
    await pg.evaluate(() => {
      for (const k of Store.keys()) Store.remove(k);
      Store.set('muin-v1', JSON.stringify({ type: 'card', theme: 'blue', title: 'قديم', names: 'سعد', body: 'نص' }));
      return Store.flush();
    });
    await pg.reload();
    await pg.waitForSelector('body[data-ready]');
    ok(
      (await pg.isChecked('input[name=theme][value=blue]')) &&
        (await pg.isChecked('input[value=card]')) &&
        (await pg.inputValue('#title')) === 'قديم',
      ''
    );
  });
  await T(
    '11.19 بيانات تصميم تالفة لا تكسر الصفحة: فهرس تالف يُبنى من التصاميم، وتصميم تالف يُترك، وشكل قديم تالف يُفتح بالنمط الرسمي',
    async () => {
      const ctx = await browser.newContext();
      const pg = await ctx.newPage();
      pg.errors = [];
      pg.on('pageerror', e => pg.errors.push(e.message));
      await pg.addInitScript(MOCK);
      await pg.goto(FILE);
      await pg.waitForSelector('body[data-ready]');
      const id = await pg.evaluate(() => {
        const id = Designs.cur.id;
        Store.set('muin-designs', '{كسر');
        Store.set('muin-design-bad1', '{"v":1,"type":"zzz"}');
        Store.set('muin-design-bad2', 'ليس JSON');
        return Store.flush().then(() => id);
      });
      await pg.reload();
      await pg.waitForSelector('body[data-ready]');
      ok(!pg.errors.length, pg.errors.join());
      const r = await pg.evaluate(() => ({
        list: Designs.list.map(e => e.id),
        cur: Designs.cur && Designs.cur.id,
        idx: JSON.parse(Store.get('muin-designs')).list.map(e => e.id)
      }));
      ok(r.list.join() === id && r.cur === id && r.idx.join() === id, 'الفهرس لم يُبنَ من التصاميم ' + JSON.stringify(r));
      const legacy = async v => {
        await pg.evaluate(v => {
          for (const k of Store.keys()) Store.remove(k);
          Store.set('muin-v1', JSON.stringify({ type: 'certificate', title: 'قديم' }));
          Store.set('muin-design-v1', v);
          return Store.flush();
        }, v);
        await pg.reload();
        await pg.waitForSelector('body[data-ready]');
        ok(!pg.errors.length, pg.errors.join());
      };
      await legacy('{"theme":"zzz","ov":5}');
      ok(await pg.isChecked('input[name=style][value=formal]'), 'النمط الرسمي');
      ok((await pg.inputValue('#title')) === 'قديم', 'المحتوى');
      await legacy(
        '{"theme":"green","tf":"amiri","bf":"naskh","decor":"classic","ov":{"certificate":{"name":{"s":"x"}}}}'
      );
      ok((await pg.evaluate(() => Designs.list.length)) === 1, '');
    }
  );
  await T('11.20 حال العنصر الفارغ يُعلن بوضوح', async () => {
    const p = await page();
    await fill(p, 'signer', '');
    await settle(p);
    ok((await state(p, 'signer')).includes('فارغ'), await status(p));
  });
  // ---------- 12. «تصاميمي»: قائمة التصاميم، وملف التصميم، والنقل من الإصدار السابق، والهوية المشتركة، والنوافذ
  const cur = p => p.evaluate(() => App.current());
  const tabD = p => p.evaluate(() => App.tab('design'));
  async function until(fn, ms, what) {
    const end = Date.now() + ms;
    let v;
    while (Date.now() < end) {
      v = await fn();
      if (v) return v;
      await new Promise(r => setTimeout(r, 150));
    }
    throw new Error('انتهت المهلة: ' + what + (v !== undefined ? ' — ' + JSON.stringify(v) : ''));
  }
  const said = (p, re) =>
    until(
      async () => {
        const t = await status(p);
        return re.test(t) && t;
      },
      6000,
      'الإعلان ' + re
    );
  async function win(ctx) {
    const p = await ctx.newPage();
    p.errors = [];
    p.on('pageerror', e => p.errors.push(e.message));
    await p.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/, r => r.abort());
    await p.addInitScript(MOCK);
    await p.goto(FILE);
    await p.waitForSelector('body[data-ready]', { timeout: 30000 });
    await p.waitForTimeout(300);
    return wrap(p);
  }
  const legacyPage = async (v1, d1) => {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } });
    const p = await win(ctx);
    await p.evaluate(
      ([v1, d1]) => {
        for (const k of Store.keys()) Store.remove(k);
        Store.set('muin-v1', v1);
        if (d1) Store.set('muin-design-v1', d1);
        return Store.flush();
      },
      [v1, d1]
    );
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await p.waitForTimeout(300);
    return p;
  };
  await T(
    '12.1 أول فتح: في «تصاميمي» شهادة واحدة مفتوحة، وتبويب التصميم يفتح القائمة بعنوانها، والقائمة تذكر النوع ولمن ومتى عُدّل',
    async () => {
      const p = await page();
      const r = await p.evaluate(() => ({
        n: Designs.list.length,
        type: Designs.cur && Designs.cur.type,
        idx: JSON.parse(Store.get('muin-designs')),
        keys: Store.keys().filter(k => /^muin-design-/.test(k)).length
      }));
      ok(r.n === 1 && r.type === 'certificate' && r.keys === 1 && r.idx.cur === r.idx.list[0].id, JSON.stringify(r));
      await tabD(p);
      ok((await cur(p)) === 'd-list', await cur(p));
      ok((await p.textContent('#scrTitle')) === 'التصاميم والكتب', await p.textContent('#scrTitle'));
      ok(await p.isVisible('#backBtn'), 'زر الرجوع من القائمة إلى «الأدوات»');
      ok(/^عندك تصميم واحد\./.test(await p.textContent('#d-listHint')), await p.textContent('#d-listHint'));
      const it = await p.$$eval('#d-designList li', l => l.map(x => x.textContent));
      ok(
        it.length === 1 && /^شهادة تقدير/.test(it[0]) && /باسم عبدالله محمد/.test(it[0]) && /عُدّل الآن/.test(it[0]),
        it.join('|')
      );
      ok(
        await p.$eval('#d-designList', e => e.tagName === 'OL' && e.getAttribute('aria-label') === 'تصاميمي'),
        'اسم القائمة'
      );
      ok((await p.$$('[id^=d-new-]')).length === 6, 'أنواع التصميم الجديد');
      await p.click('#d-designList li:first-child button');
      ok((await cur(p)) === 'd-hub', await cur(p));
      ok((await p.textContent('#scrTitle')) === 'شهادة تقدير', await p.textContent('#scrTitle'));
      await p.click('#backBtn');
      ok((await cur(p)) === 'd-list', 'الرجوع إلى القائمة');
      ok(!p.errors.length, p.errors.join('|'));
    }
  );
  await T(
    '12.2 تصميم جديد من القائمة: يُنشأ بنوعه ومحتواه الافتراضي ويُفتح ويُعلن، ويظهر أولًا، والسابق باقٍ كما هو',
    async () => {
      const p = await page();
      await fill(p, 'title', 'شهادة الحافظ');
      await settle(p);
      const first = await p.evaluate(() => Designs.cur.id);
      await tabD(p);
      await p.click('#d-new-letter');
      ok((await cur(p)) === 'd-hub', await cur(p));
      ok(await p.isChecked('input[name=type][value=letter]'), 'النوع');
      await said(p, /^تصميم جديد: خطاب لولي الأمر\. ابدأ بالمحتوى/);
      ok((await p.inputValue('#title')).includes('دعوة'), 'محتوى الخطاب');
      ok((await p.$$eval('#gal canvas', c => c.length)) === 1, 'المعاينة');
      const r = await p.evaluate(() => Designs.list.map(e => e.type + ':' + e.title));
      ok(r.length === 2 && r[0].startsWith('letter:') && r[1] === 'certificate:شهادة الحافظ', r.join('|'));
      await tabD(p);
      const it = await p.$$eval('#d-designList li', l => l.map(x => x.textContent));
      ok(it.length === 2 && /^دعوة لحضور/.test(it[0]) && /^شهادة الحافظ/.test(it[1]), it.join('|'));
      ok(/^عندك تصميمان\./.test(await p.textContent('#d-listHint')), '');
      await p.click('#d-designList li:nth-child(2) button');
      ok((await p.inputValue('#title')) === 'شهادة الحافظ', 'لم يبق السابق');
      ok((await p.evaluate(() => Designs.cur.id)) === first, '');
      ok((await p.textContent('#homeDoc')) === 'شهادة تقدير: شهادة الحافظ', await p.textContent('#homeDoc'));
      ok(!p.errors.length, p.errors.join('|'));
    }
  );
  await T('12.3 لكل تصميم شكله وتعديلات عناصره ومحتواه، ولا يختلط تصميمان، ويبقى كل ذلك بعد إعادة الفتح', async () => {
    const p = await page();
    await p.check('input[name=style][value=heritage]');
    await el(p, 'name');
    await press(p, 'bigger');
    await fill(p, 'names', 'سعد');
    await settle(p);
    await tabD(p);
    await p.click('#d-new-certificate');
    await settle(p);
    ok(!(await p.isChecked('input[name=style][value=heritage]')), 'نمط الأول في الجديد');
    ok(!(await state(p, 'name')).includes('110٪'), 'الحجم في الجديد');
    ok((await p.inputValue('#names')) !== 'سعد', 'الأسماء في الجديد');
    await p.check('input[name=style][value=calm]');
    await settle(p);
    await tabD(p);
    await p.click('#d-designList li:nth-child(2) button');
    await settle(p);
    ok(await p.isChecked('input[name=style][value=heritage]'), 'نمط الأول');
    ok((await state(p, 'name')).includes('110٪'), 'حجم الأول');
    ok((await p.inputValue('#names')) === 'سعد', '');
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await p.waitForTimeout(400);
    ok((await p.inputValue('#names')) === 'سعد', 'لم يُفتح آخر تصميم');
    ok(await p.isChecked('input[name=style][value=heritage]'), '');
    /* القائمة بترتيب آخر تعديل، والفتح وحده لا يغيّره: الثاني (عُدّل نمطه آخرًا) أولها */
    await tabD(p);
    ok(
      /^شهادة تقدير.*باسم عبدالله محمد/.test(await p.textContent('#d-designList li:first-child')),
      await p.textContent('#d-designList li:first-child')
    );
    await p.click('#d-designList li:first-child button');
    await settle(p);
    ok(await p.isChecked('input[name=style][value=calm]'), 'نمط الثاني بعد إعادة الفتح');
    ok(!p.errors.length, p.errors.join('|'));
  });
  await T(
    '12.4 «ملف التصميم»: الاسم يظهر في القائمة وعنوان الشاشة والرئيسية، والنسخ مستقل ويُفتح، والحذف بتأكيد يعود إلى القائمة ويُعلن',
    async () => {
      const p = await page();
      ok(
        (await p.textContent('#d-fnameHint')) === 'إن تركته فارغًا سُمّي بعنوانه: «شهادة تقدير».',
        await p.textContent('#d-fnameHint')
      );
      await p.fill('#d-fname', 'شهادات الحفل');
      await settle(p);
      ok((await p.$eval('#d-hub', e => e.dataset.title)) === 'شهادات الحفل', 'عنوان شاشة التصميم');
      ok((await p.textContent('#homeDoc')) === 'شهادة تقدير: شهادات الحفل', await p.textContent('#homeDoc'));
      const id1 = await p.evaluate(() => Designs.cur.id);
      ok(
        (await p.evaluate(id => JSON.parse(Store.get('muin-design-' + id)).name, id1)) === 'شهادات الحفل',
        'الاسم لم يُحفظ'
      );
      await p.click('#d-fDup');
      ok((await cur(p)) === 'd-hub', await cur(p));
      await said(p, /^نُسخ التصميم، وأنت الآن في النسخة: شهادات الحفل \(نسخة\)\.$/);
      ok((await p.textContent('#scrTitle')) === 'شهادات الحفل (نسخة)', await p.textContent('#scrTitle'));
      const id2 = await p.evaluate(() => Designs.cur.id);
      ok(id2 !== id1, 'المعرّف نفسه');
      await fill(p, 'title', 'شهادة النسخة');
      await settle(p);
      ok(
        (await p.evaluate(id => JSON.parse(Store.get('muin-design-' + id)).f.title, id1)) === 'شهادة تقدير',
        'تغيّر الأصل بتعديل النسخة'
      );
      await p.click('#backBtn');
      ok((await cur(p)) === 'd-list', 'الرجوع بعد النسخ');
      ok((await p.$$('#d-designList li')).length === 2, '');
      await p.click('#d-designList li:first-child button');
      await p.evaluate(() => App.go('d-file'));
      await status(p);
      await p.click('#d-fDel');
      ok((await p.textContent('#s-askT')) === 'احذف التصميم «شهادات الحفل (نسخة)»؟', await p.textContent('#s-askT'));
      ok((await p.evaluate(() => Designs.list.length)) === 2, 'حُذف قبل التأكيد');
      await p.click('#s-askYes');
      await until(async () => (await cur(p)) === 'd-list', 5000, 'لم يعد إلى القائمة');
      await said(p, /^حُذف التصميم «شهادات الحفل \(نسخة\)»\.$/);
      const r = await p.evaluate(
        id => ({
          n: Designs.list.length,
          doc: Store.get('muin-design-' + id),
          idx: JSON.parse(Store.get('muin-designs')).list.map(e => e.id)
        }),
        id2
      );
      ok(r.n === 1 && r.doc === null && r.idx.join() === id1, JSON.stringify(r));
      ok(!p.errors.length, p.errors.join('|'));
    }
  );
  await T(
    '12.5 حذف آخر تصميم: القائمة والرئيسية تقولان إنه لا تصاميم، وشاشات التصميم تعود إلى القائمة، ولا يعود مثال بعد إعادة الفتح، ثم يُبدأ تصميم جديد',
    async () => {
      const p = await page();
      await p.click('#d-fDel');
      await p.click('#s-askYes');
      await said(p, /^حُذف التصميم/);
      ok((await cur(p)) === 'd-list', await cur(p));
      ok(/^لا تصاميم بعد\./.test(await p.textContent('#d-listHint')), await p.textContent('#d-listHint'));
      ok(!(await p.$('#d-designList')), 'القائمة الفارغة ظاهرة');
      ok((await p.textContent('#homeDoc')) === 'لا تصاميم بعد', await p.textContent('#homeDoc'));
      ok(
        await p.evaluate(
          () =>
            JSON.parse(Store.get('muin-designs')).list.length === 0 &&
            !Store.keys().some(k => /^muin-design-(?!v1$)/.test(k))
        ),
        'في المخزن'
      );
      for (const s of ['d-hub', 'd-look', 'd-file']) {
        await p.evaluate(s => App.go(s), s);
        ok((await cur(p)) === 'd-list', 'فُتحت ' + s + ' بلا تصميم');
      }
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      ok((await p.evaluate(() => Designs.list.length)) === 0, 'عاد تصميم بعد إعادة الفتح');
      await p.click('#s-tools [data-new=card]');
      ok((await cur(p)) === 'd-hub', await cur(p));
      ok(await p.isChecked('input[name=type][value=card]'), '');
      ok((await p.evaluate(() => Designs.list.length)) === 1, '');
      ok(!p.errors.length, p.errors.join('|'));
    }
  );
  await T(
    '12.6 نقل تصميم الإصدار السابق: المحتوى والشكل وتعديلات العناصر في تصميم واحد، والاسمان في «هويتي»، مرة واحدة، ويبقى الأصل',
    async () => {
      const V1 = JSON.stringify({
          type: 'letter',
          theme: 'green',
          title: 'دعوة الحفل',
          intro: 'إلى ولي الأمر',
          names: 'سعد\nخالد',
          body: 'نص الخطاب',
          date: '١ رمضان',
          signer: 'أبو أحمد',
          org: 'حلقة الفجر'
        }),
        D1 = JSON.stringify({
          style: 'heritage',
          theme: 'maroon',
          tf: 'ruqaa',
          bf: 'naskh',
          decor: 'geometric',
          ov: { letter: { subject: { s: 1.2 } } }
        });
      const p = await legacyPage(V1, D1);
      ok(!p.errors.length, p.errors.join('|'));
      await said(
        p,
        /^تصميمك السابق صار في «التصاميم والكتب» من «الاستوديو»، ومعه كل تصميم جديد تبدؤه\. واسمك واسم حلقتك صارا في «هويتي»، فيظهران في كل تصاميمك\.$/
      );
      const r = await p.evaluate(() => {
        const d = Designs.cur;
        return {
          n: Designs.list.length,
          id: d.id,
          type: d.type,
          f: d.f,
          style: d.look.style,
          s: d.look.ov.letter.subject.s,
          name: d.name,
          v1: Store.get('muin-v1'),
          d1: Store.get('muin-design-v1'),
          ident: [Ident.name(), Ident.org()]
        };
      });
      ok(r.n === 1 && /^old/.test(r.id) && r.type === 'letter' && r.name === '', 'التصميم ' + JSON.stringify(r));
      ok(
        r.f.title === 'دعوة الحفل' &&
          r.f.names === 'سعد\nخالد' &&
          r.f.body === 'نص الخطاب' &&
          r.f.date === '١ رمضان' &&
          r.f.intro === 'إلى ولي الأمر',
        'المحتوى ' + JSON.stringify(r.f)
      );
      ok(r.style === 'heritage' && r.s === 1.2, 'الشكل');
      ok(r.v1 === V1 && r.d1 === D1, 'تغيّر الأصل');
      ok(r.ident.join('|') === 'أبو أحمد|حلقة الفجر', r.ident.join('|'));
      ok(
        (await p.inputValue('#signer')) === 'أبو أحمد' && (await p.inputValue('#org')) === 'حلقة الفجر',
        'خانتا الاسمين'
      );
      ok((await p.$$eval('#gal canvas', c => c.length)) === 2, 'خطابان');
      ok((await state(p, 'subject')).includes('120٪'), 'تعديل الموضوع');
      await fill(p, 'body', 'نص بعد النقل');
      await settle(p);
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      await p.waitForTimeout(300);
      const r2 = await p.evaluate(() => ({ n: Designs.list.length, id: Designs.cur.id, body: Designs.cur.f.body }));
      ok(r2.n === 1 && r2.id === r.id && r2.body === 'نص بعد النقل', 'نُقل مرة أخرى ' + JSON.stringify(r2));
      ok(!p.errors.length, p.errors.join('|'));
    }
  );
  await T('12.7 اسم المعلّم والحلقة واحدان في كل التصاميم و«هويتي»، ويبقيان بعد إعادة الفتح', async () => {
    const p = await page();
    await fill(p, 'signer', 'أبو أحمد');
    await fill(p, 'org', 'حلقة النور');
    await settle(p);
    await tabD(p);
    await p.click('#d-new-letter');
    await settle(p);
    ok(
      (await p.inputValue('#signer')) === 'أبو أحمد' && (await p.inputValue('#org')) === 'حلقة النور',
      'لم يظهرا في التصميم الجديد'
    );
    await p.evaluate(() => App.go('s-id'));
    ok(
      (await p.inputValue('#s-idName')) === 'أبو أحمد' && (await p.inputValue('#s-idOrg')) === 'حلقة النور',
      '«هويتي»'
    );
    await p.fill('#s-idName', 'الأستاذ سعد');
    await settle(p);
    ok((await p.inputValue('#signer')) === 'الأستاذ سعد', 'من «هويتي» إلى التصميم');
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok(
      (await p.inputValue('#signer')) === 'الأستاذ سعد' && (await p.inputValue('#org')) === 'حلقة النور',
      'بعد إعادة الفتح'
    );
    ok(
      await p.evaluate(() => {
        const o = JSON.parse(Store.get('muin-id'));
        return (
          o.name === 'الأستاذ سعد' &&
          o.org === 'حلقة النور' &&
          Store.keys()
            .filter(k => /^muin-design-(?!v1$)/.test(k))
            .every(k => !/الأستاذ سعد|حلقة النور/.test(Store.get(k)))
        );
      }),
      'الاسمان في الهوية وحدها'
    );
    ok(!p.errors.length, p.errors.join('|'));
  });
  await T(
    '12.8 نافذتان: تعديل التصميم المفتوح يصل الأخرى، والتصميم الجديد يظهر في قائمتها، وحذفه يعيدها إلى القائمة ويُعلن',
    async () => {
      const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } });
      const a = await win(ctx),
        b = await win(ctx);
      const id = await a.evaluate(() => Designs.cur.id);
      ok((await b.evaluate(() => Designs.cur.id)) === id, 'التصميم المفتوح');
      await b.evaluate(() => App.go('d-hub'));
      await fill(a, 'title', 'عنوان من الأولى');
      await until(async () => (await b.inputValue('#title')) === 'عنوان من الأولى', 5000, 'التعديل في الثانية');
      await tabD(a);
      await a.click('#d-new-letter');
      await until(async () => (await b.evaluate(() => Designs.list.length)) === 2, 5000, 'التصميم الجديد في الثانية');
      ok((await b.evaluate(() => Designs.cur.id)) === id, 'تغيّر المفتوح في الثانية');
      await b.evaluate(() => App.go('d-list'));
      await until(async () => (await b.$$('#d-designList li')).length === 2, 3000, 'قائمة الثانية');
      await b.evaluate(() => App.go('d-hub'));
      await a.evaluate(id => Designs.open(id), id);
      await a.evaluate(() => App.go('d-file'));
      await a.click('#d-fDel');
      await a.click('#s-askYes');
      await said(a, /^حُذف التصميم «عنوان من الأولى»\.$/);
      await until(async () => (await cur(b)) === 'd-list', 5000, 'الثانية لم تعد إلى القائمة');
      await said(b, /^حُذف هذا التصميم في نافذة أخرى\.$/);
      ok(await b.evaluate(() => Designs.list.length === 1 && Designs.list[0].type === 'letter'), '');
      await b.evaluate(() => Store.flush());
      await a.reload();
      await a.waitForSelector('body[data-ready]');
      ok(await a.evaluate(() => Designs.list.length === 1 && Designs.list[0].type === 'letter'), 'بعد إعادة الفتح');
      ok(!a.errors.length && !b.errors.length, a.errors.concat(b.errors).join('|'));
    }
  );
  // ---------- 13. مجالس السرد: بطاقة الموعد وبطاقة الاجتياز، بحقول يسمّيها المعلّم وسطر لكل طالب
  const sardNew = async (p, k) => {
    await tabD(p);
    await p.click('#d-new-' + k);
    await settle(p);
  };
  const alts = p => p.$$eval('#gal canvas', c => c.map(x => x.getAttribute('aria-label')));
  const ROWS = 'أحمد سالم، الثالث، الأحد ١٥ رجب\nيوسف خالد، الخامس، الاثنين ١٦ رجب، بعد المغرب\nعمر، الثامن، الثلاثاء';
  await T(
    '13.1 بطاقة موعد السرد: بطاقة لكل طالب بموعده، والقيمة الفارغة تأخذ المشتركة، والتطبيق يقرأ ما فهمه من الأسطر، والصور باسم كل طالب',
    async () => {
      const p = await page();
      await sardNew(p, 'remind');
      ok(await p.isChecked('input[name=type][value=remind]'), 'النوع');
      ok(
        (await p.evaluate(() => Designs.cur.sard.fields.map(f => f.label).join())) === 'المستوى,اليوم,الوقت,المكان',
        'الحقول'
      );
      await p.evaluate(() => App.go('d-content'));
      ok(await p.isHidden('#names'), 'خانة الأسماء ظاهرة');
      ok((await p.isVisible('#sardRows')) && (await p.isVisible('#fl3')), 'خانات السرد');
      ok(
        (await p.textContent('#h-sardRows')).includes('الاسم، ثم المستوى، ثم اليوم، ثم الوقت، ثم المكان'),
        await p.textContent('#h-sardRows')
      );
      await fill(p, 'sardRows', ROWS);
      await settle(p);
      const a = await alts(p);
      ok(a.length === 3 && a[1].includes('باسم يوسف خالد'), a.join('|'));
      await p.click('#sardHear');
      await said(
        p,
        /2\. يوسف خالد، المستوى الخامس، اليوم الاثنين ١٦ رجب، الوقت بعد المغرب، المكان مصلى الحلقة \(المشتركة\)\./
      );
      ok(
        (await status(p)).includes('3. عمر، المستوى الثامن، اليوم الثلاثاء، الوقت بعد صلاة العصر (المشتركة)'),
        await status(p)
      );
      const w = await p.$$eval('#gal canvas', c => c.map(x => x.width + 'x' + x.height));
      ok(
        w.every(x => x === '1080x1080'),
        w.join()
      );
      await p.click('#pngBtn');
      const sv = await lastSave(p);
      ok(sv && sv.filename.endsWith('.zip'), sv && sv.filename);
      const z = await JSZip.loadAsync(Buffer.from(sv.b64, 'base64'));
      const fs_ = Object.keys(z.files);
      ok(fs_.length === 3 && fs_[1].includes('يوسف خالد'), fs_.join('|'));
      ok(!p.errors.length, p.errors.join('|'));
    }
  );
  await T('13.2 بطاقة واحدة للمجلس: صفحة طولية فيها كل الأسماء، والمشترك في أعلاها، وملف PDF بمقاس A4', async () => {
    const p = await page();
    await sardNew(p, 'remind');
    await fill(p, 'sardRows', ROWS);
    await p.check('#sardAll');
    await settle(p);
    const w = await p.$$eval('#gal canvas', c => c.map(x => x.width + 'x' + x.height));
    ok(w.join() === '1240x1754', w.join());
    ok((await alts(p))[0].includes('للمجلس'), (await alts(p))[0]);
    ok((await p.evaluate(() => Designs.cur.sard.mode)) === 'all', '');
    await p.click('#pdfBtn');
    const sv = await lastSave(p);
    ok(sv && sv.filename.endsWith('.pdf'), '');
    const pdf = await PDFDocument.load(Buffer.from(sv.b64, 'base64'));
    const pg = pdf.getPage(0).getSize();
    ok(
      pdf.getPageCount() === 1 && Math.abs(pg.width - 595.3) < 2 && Math.abs(pg.height - 841.9) < 2,
      JSON.stringify(pg)
    );
    await p.check('#sardEach');
    await settle(p);
    ok((await alts(p)).length === 3, 'العودة إلى بطاقة لكل طالب');
    ok(!p.errors.length, p.errors.join('|'));
  });
  await T('13.3 الحقول: تُسمّى وتُضاف وتُقدَّم وتُحذف، وقيمها في أسطر الطلاب تتبعها، والتراجع يعيدها', async () => {
    const p = await page();
    await sardNew(p, 'remind');
    await fill(p, 'sardRows', 'أحمد، الثالث، الأحد\nيوسف، الخامس، الاثنين');
    await settle(p);
    await fill(p, 'fl1', 'يوم السرد');
    await settle(p);
    await p.click('#sardHear');
    await said(p, /1\. أحمد، المستوى الثالث، يوم السرد الأحد/);
    await p.click('text=قدّم «يوم السرد»');
    await settle(p);
    ok(
      (await p.inputValue('#sardRows')) === 'أحمد، الأحد، الثالث\nيوسف، الاثنين، الخامس',
      await p.inputValue('#sardRows')
    );
    ok((await p.inputValue('#fl0')) === 'يوم السرد', '');
    await p.click('text=احذف «يوم السرد»');
    await settle(p);
    ok((await p.inputValue('#sardRows')) === 'أحمد، الثالث\nيوسف، الخامس', await p.inputValue('#sardRows'));
    ok((await p.inputValue('#fl0')) === 'المستوى', '');
    await said(p, /حُذف حقل «يوم السرد»/);
    await p.click('#sardUndo');
    await settle(p);
    ok((await p.inputValue('#sardRows')) === 'أحمد، الأحد، الثالث\nيوسف، الاثنين، الخامس', 'التراجع');
    ok((await p.inputValue('#fl0')) === 'يوم السرد', '');
    await p.click('#fieldAdd');
    await said(p, /أُضيف حقل جديد/);
    ok((await p.inputValue('#fl4')) === 'حقل 5', '');
    await fill(p, 'fl4', 'المصحف');
    await fill(p, 'fv4', 'مصحف المدينة');
    await settle(p);
    await p.click('#sardHear');
    await said(p, /المصحف مصحف المدينة \(المشتركة\)/);
    await fill(p, 'sardRows', 'أحمد، الأحد، الثالث، العصر، المسجد، مصحفه، زيادة');
    await settle(p);
    const c1 = await check(p);
    ok(c1.includes('في سطر أحمد قيم أكثر من الحقول: زيادة'), c1);
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await p.waitForTimeout(400);
    ok((await p.inputValue('#fl4')) === 'المصحف' && (await p.inputValue('#fv4')) === 'مصحف المدينة', 'بعد إعادة الفتح');
    ok(!p.errors.length, p.errors.join('|'));
  });
  await T(
    '13.4 بطاقة الاجتياز: لون كل طالب من كلمة في سطره أينما كانت، وإطار بطاقته بلونه، ومن لا لون له يأخذ الأول وينبَّه المعلّم',
    async () => {
      const p = await page();
      await sardNew(p, 'pass');
      ok((await p.evaluate(() => Designs.cur.sard.fields.map(f => f.label).join())) === 'المستوى', 'حقول الاجتياز');
      await fill(p, 'sardRows', 'أحمد، الثالث، أخضر\nيوسف، ازرق، الخامس\nعمر، الثامن');
      await settle(p);
      const a = await alts(p);
      ok(
        a.length === 3 &&
          a[0].includes('اجتياز بتميّز') &&
          a[1].includes('باسم يوسف، اجتياز متقن') &&
          !/باسم عمر،/.test(a[2]),
        a.join('|')
      );
      const px = await p.evaluate(() =>
        [...document.querySelectorAll('#gal canvas')].map(c =>
          [...c.getContext('2d').getImageData(Math.round(c.width * 0.03), c.height / 2, 1, 1).data].slice(0, 3).join()
        )
      );
      ok(px[0] === '43,138,62' && px[1] === '28,100,176', px.join('|'));
      await p.click('#sardHear');
      await said(
        p,
        /2\. يوسف، اجتياز متقن، المستوى الخامس\. 3\. عمر، اجتياز بتميّز، لأنه لم يُكتب له لون، المستوى الثامن\./
      );
      const c1 = await check(p);
      ok(c1.includes('لم يُكتب لون عمر في سطره، فأخذ اللون الأول: أخضر'), c1);
      ok(!p.errors.length, p.errors.join('|'));
    }
  );
  await T('13.5 ألوان الاجتياز تُعدَّل: الكلمة والعبارة واللون، وتُضاف وتُحذف، وتبقى بعد إعادة الفتح', async () => {
    const p = await page();
    await sardNew(p, 'pass');
    await fill(p, 'sardRows', 'أحمد، الثالث، أزرق\nيوسف، الخامس، ممتاز جدا');
    await settle(p);
    await fill(p, 'gt1', 'متقن جدًا');
    await p.selectOption('#gc1', '#7048e8');
    await settle(p);
    ok((await alts(p))[0].includes('متقن جدًا'), (await alts(p))[0]);
    const px = await p.evaluate(() => {
      const c = document.querySelector('#gal canvas');
      return [...c.getContext('2d').getImageData(Math.round(c.width * 0.03), c.height / 2, 1, 1).data]
        .slice(0, 3)
        .join();
    });
    ok(px === '112,72,232', px);
    await p.click('#gradeAdd');
    await said(p, /أُضيف لون جديد/);
    await fill(p, 'gn4', 'ممتاز جدا');
    await fill(p, 'gt4', 'اجتياز مع مرتبة الشرف');
    await settle(p);
    ok((await alts(p))[1].includes('مرتبة الشرف'), (await alts(p))[1]);
    await p.click('text=احذف «أحمر»');
    await settle(p);
    ok((await p.evaluate(() => Designs.cur.sard.grades.map(g => g.name).join())) === 'أخضر,أزرق,أصفر,ممتاز جدا', '');
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await p.waitForTimeout(400);
    ok(
      (await p.inputValue('#gt1')) === 'متقن جدًا' &&
        (await p.inputValue('#gc1')) === '#7048e8' &&
        (await p.inputValue('#gn3')) === 'ممتاز جدا',
      'بعد إعادة الفتح'
    );
    ok(!p.errors.length, p.errors.join('|'));
  });
  await T(
    '13.6 تغيير النوع: بيانات الموعد التي لم تُغيَّر تصير بيانات الاجتياز، وما كتبه المعلّم يبقى، والبطاقتان من «تصاميمي»، و«مجالس السرد» من «الطلاب»',
    async () => {
      const p = await page();
      await sardNew(p, 'remind');
      await p.check('input[name=type][value=pass]');
      await settle(p);
      ok((await p.evaluate(() => Designs.cur.sard.fields.map(f => f.label).join())) === 'المستوى', '');
      ok((await p.inputValue('#title')) === 'اجتاز مجلس السرد', 'العنوان');
      await fill(p, 'sardRows', 'سعد، العاشر');
      await settle(p);
      await p.check('input[name=type][value=remind]');
      await settle(p);
      ok((await p.inputValue('#sardRows')) === 'سعد، العاشر', 'ضاع ما كتبه');
      await tabD(p);
      ok(
        /بطاقة موعد السرد.*باسم سعد/.test(await p.textContent('#d-designList li:first-child')),
        await p.textContent('#d-designList li:first-child')
      );
      await p.click('.tabbar button[data-tab=studs]');
      await p.click('#u-segT');
      await p.click('#u-list [data-go=r-list]');
      await settle(p);
      ok((await p.evaluate(() => App.current())) === 'r-list', 'من الطلاب');
      ok(!p.errors.length, p.errors.join('|'));
    }
  );
  await T('13.7 فحص axe-core لشاشة محتوى البطاقتين، وكل الزخارف والألوان دون أخطاء', async () => {
    const p = await page();
    await p.addScriptTag({ path: NM + '/axe-core/axe.min.js' });
    for (const k of ['remind', 'pass']) {
      await sardNew(p, k);
      await p.evaluate(() => App.go('d-content'));
      await settle(p);
      const r = await p.evaluate(async () =>
        (await axe.run('#d-content')).violations
          .filter(v => ['serious', 'critical'].includes(v.impact))
          .map(v => v.id + ':' + v.nodes.length)
      );
      ok(!r.length, k + ': ' + r.join(', '));
      for (const m of [0, 1])
        for (const d of ['classic', 'geometric', 'minimal', 'kids', 'band', 'ramadan', 'none']) {
          await p.check(m ? '#sardAll' : '#sardEach');
          await p.selectOption('#decor', d);
          for (const c of ['green', 'night']) {
            await p.check(`input[name=theme][value=${c}]`);
            await p.waitForTimeout(80);
          }
        }
    }
    await settle(p);
    ok(!p.errors.length, p.errors.join('|'));
  });
  // ---------- 9. الشاشات
  await T('9.1 جوال 360px: لا تمرير أفقي', async () => {
    const p = await page({ vp: { width: 360, height: 780 } });
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= 360), '');
  });
  await T('9.2 جوال: كل الأزرار بحجم لمس ≥ 44px', async () => {
    const p = await page({ vp: { width: 360, height: 780 } });
    const s = await p.$$eval(
      'button:not([hidden]),.opt',
      b => b.filter(x => x.offsetParent && x.getBoundingClientRect().height < 44).length
    );
    ok(!s, s + ' عنصر صغير');
  });
  await browser.close();
  const md = [
    '# نتائج اختبارات مُعين المعلّم',
    '',
    ...results.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`),
    '',
    `النتيجة: ${results.filter(r => r[0] === '✅').length} / ${results.length}`
  ].join('\n');
  fs.writeFileSync(require('./lib').results('muin'), md);
  console.log(md);
})();
