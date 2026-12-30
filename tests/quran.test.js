// اختبارات المصحف والتظليل والهوية والسلاسل والمخرجات — تشغيل: npm run build && node tests/quran.test.js
const { chromium } = require('playwright');
require('./lib');
const fs = require('fs'),
  path = require('path'),
  zlib = require('zlib'),
  crypto = require('crypto'),
  { execFileSync } = require('child_process');
const JSZip = require('../node_modules/jszip');
const { PDFDocument } = require('../node_modules/pdf-lib');
const { wrap, FILE, external } = require('./lib');
const ROOT = path.resolve(__dirname, '..'),
  FX = path.join(__dirname, '.fixtures');
fs.mkdirSync(FX, { recursive: true });
const results = [];
let browser;
const t0 = Date.now();
const LOGO = path.join(FX, 'logo.png');
execFileSync('ffmpeg', [
  '-y',
  '-v',
  'error',
  '-f',
  'lavfi',
  '-i',
  'color=c=0x00AA66:s=240x120',
  '-frames:v',
  '1',
  LOGO
]);
const SIG = path.join(FX, 'sig.png');
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=0x223399:s=400x120', '-frames:v', '1', SIG]);
const BADIMG = path.join(FX, 'badimg2.png');
fs.writeFileSync(BADIMG, 'not an image');
async function page(o = {}) {
  const ctx =
    o.ctx || (await browser.newContext({ viewport: o.vp || { width: 1300, height: 1000 }, acceptDownloads: true }));
  const p = await ctx.newPage();
  p.errors = [];
  p.net = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error') p.errors.push('console: ' + m.text());
  });
  await p.route(external, r => {
    p.net.push(r.request().url());
    r.abort();
  });
  await p.addInitScript(
    `window.__ann=[];document.addEventListener('DOMContentLoaded',()=>{const s=document.getElementById('status');new MutationObserver(()=>{if(s.textContent)__ann.push(s.textContent)}).observe(s,{childList:true,characterData:true,subtree:true})})`
  );
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 30000 });
  await p.evaluate(() => Q.load());
  return wrap(p, false);
}
async function T(name, fn) {
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push([
      '❌',
      name,
      String(e.message || e)
        .split('\n')[0]
        .slice(0, 300)
    ]);
  }
  /* لا صفحة مشتركة بين اختبارين. وكانت تبقى كلها مفتوحة حتى تنفد الذاكرة وينهار المتصفح */
  for (const c of browser.contexts()) await c.close().catch(() => {});
  process.stdout.write('.');
}
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
const status = p => p.textContent('#status');
async function waitStatus(p, re, ms = 20000) {
  const e = Date.now() + ms;
  let s;
  while (Date.now() < e) {
    s = await status(p);
    if (re.test(s)) return s;
    await p.waitForTimeout(100);
  }
  throw new Error('لم يظهر الإعلان ' + re + ' — آخر إعلان: ' + s);
}
async function download(p, sel, ms = 120000) {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: ms }), p.click(sel)]);
  return { name: d.suggestedFilename(), buf: fs.readFileSync(await d.path()) };
}
const setLesson = (p, l) =>
  p.evaluate(l => {
    lesson = normalize(l);
    cur = 0;
    save();
    syncAll();
  }, l);
const sl = (layout, vals = {}, x = {}) => Object.assign({ layout, vals }, x);
const axe = async p => {
  await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
  return p.evaluate(async () =>
    (await axe.run()).violations
      .filter(v => ['serious', 'critical'].includes(v.impact))
      .map(v => v.id + ':' + v.nodes.length + ' ' + v.nodes[0].target)
  );
};
function probe(buf, ext) {
  const f = path.join(FX, 'q-out.' + ext);
  fs.writeFileSync(f, buf);
  return JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f]).toString()
  );
}
/* بكسلات مختلفة بين رسمين */
const diff = (p, a, b) =>
  p.evaluate(
    ([a, b]) =>
      new Promise(ok => {
        const ld = s =>
          new Promise(r => {
            const i = new Image();
            i.onload = () => r(i);
            i.src = s;
          });
        Promise.all([ld(a), ld(b)]).then(([x, y]) => {
          const c = document.createElement('canvas');
          c.width = x.width;
          c.height = x.height;
          const g = c.getContext('2d');
          g.drawImage(x, 0, 0);
          const A = g.getImageData(0, 0, c.width, c.height).data;
          g.clearRect(0, 0, c.width, c.height);
          g.drawImage(y, 0, 0);
          const B = g.getImageData(0, 0, c.width, c.height).data;
          let n = 0;
          for (let i = 0; i < A.length; i += 4)
            if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 40) n++;
          ok(n);
        });
      }),
    [a, b]
  );
const shot = (p, s, step = Infinity) =>
  p.evaluate(
    ([s, st]) => {
      const c = document.createElement('canvas');
      c.width = 960;
      c.height = 540;
      render(c.getContext('2d'), s, lesson, st == null ? Infinity : st, { noWm: true });
      return c.toDataURL();
    },
    [s, step]
  );
const KAWTHAR = sl('آية قرآنية', { title: 'سورة الكوثر', verse: '' });

(async () => {
  browser = await chromium.launch();
  // ---------- ١. المصحف
  await T('1.1 بيانات المصحف داخل الملف مطابقة للمصدر (٦٢٣٦ آية، ١١٤ سورة، البصمة)', async () => {
    const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(ROOT + '/vendor/quran/hafs.json.gz')));
    ok(d.u.length === 6236 && d.i.length === 6236 && d.s.length === 114, 'العدد');
    const p = await page();
    const r = await p.evaluate(() => ({
      n: Q.data.u.length,
      s: Q.data.s.length,
      f: Q.data.u[0],
      last: Q.data.u[6235]
    }));
    ok(r.n === 6236 && r.s === 114, 'داخل التطبيق');
    ok(r.f === d.u[0] && r.last === d.u[6235], 'نص مختلف');
    ok(!p.net.length, 'طلب خارجي');
  });
  await T('1.2 خط مصحف المجمع مضمَّن دون تعديل ومحمَّل', async () => {
    const ttf = fs.readFileSync(ROOT + '/vendor/quran/UthmanicHafs-v-3.0.ttf'),
      A = ROOT + '/site/assets';
    ok(
      fs.readdirSync(A).some(f => /\.ttf$/.test(f) && fs.readFileSync(path.join(A, f)).equals(ttf)),
      'الخط معدَّل أو غير موجود'
    );
    const p = await page();
    ok(await p.evaluate(() => document.fonts.check('40px "KFGQPC HAFS Uthmanic Script"')), 'الخط غير محمَّل');
  });
  await T('1.3 البحث بالمراجع: اسم السورة والرقم، والمدى، و٢:٢٥٥، والأسماء الأخرى', async () => {
    const p = await page();
    const r = await p.evaluate(() =>
      [
        'البقرة ٢٥٥',
        '2:255',
        'الإخلاص ١ إلى ٤',
        'الاخلاص',
        'الآية ٥ من الملك',
        'عم ١-٣',
        'ياسين ١',
        'سورة الكهف 10',
        'تبارك ٢'
      ].map(q => {
        const x = Q.find(q);
        return x.error || Q.ref(x.items);
      })
    );
    ok(
      JSON.stringify(r) ===
        JSON.stringify([
          'سورة البقرة: ٢٥٥',
          'سورة البقرة: ٢٥٥',
          'سورة الإخلاص: ١–٤',
          'سورة الإخلاص: ١–٤',
          'سورة الملك: ٥',
          'سورة النبإ: ١–٣',
          'سورة يس: ١',
          'سورة الكهف: ١٠',
          'سورة الملك: ٢'
        ]),
      r.join(' | ')
    );
  });
  await T('1.4 الأخطاء مفهومة: آية غير موجودة، سورة طويلة، مدى طويل جدًا', async () => {
    const p = await page();
    const r = await p.evaluate(() => ['البقرة ٣٠٠', 'البقرة', 'البقرة ١ إلى ٩٠', ''].map(q => Q.find(q).error || ''));
    ok(/٢٨٦/.test(r[0]) && /طويلة/.test(r[1]) && /أربعين/.test(r[2]) && r[3], r.join(' | '));
  });
  await T('1.5 البحث بكلمات من الآية (دون تشكيل، والإملاء الحديث)', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const a = Q.find('قل هو الله احد'),
        b = Q.find('واقيموا الصلاة'),
        c = Q.find('كلمات لا توجد ابدا هنا');
      return [a.items.map(x => x.s + ':' + x.a).join(), b.total, c.items.length];
    });
    ok(r[0] === '112:1', 'الإخلاص ' + r[0]);
    ok(r[1] > 5, 'الصلاة ' + r[1]);
    ok(r[2] === 0, 'نتيجة خاطئة');
  });
  await T('1.6 التحقق من نص مكتوب: الصحيح يُعرف موضعه، والخطأ يُحدَّد أول كلمة مختلفة', async () => {
    const p = await page();
    const r = await p.evaluate(() => [
      Q.verify('إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ'),
      Q.verify('انا اعطيناك الكوثر الكبير'),
      Q.verify(Q.text(Q.get(2, 255)))
    ]);
    ok(r[0].ok && r[0].at.s === 108 && r[0].at.a === 1, 'الكوثر');
    ok(!r[1].ok && r[1].word === 'الكبير', 'الخطأ: ' + JSON.stringify(r[1]));
    ok(r[2].ok && r[2].at.a === 255, 'مع علامة رقم الآية');
  });
  await T('1.7 شاشة الإدراج: بحث، إعلان، إدراج في الحقل مع رقم الآية والمصدر، والتركيز يعود للحقل', async () => {
    const p = await page();
    await setLesson(p, { name: 'م', world: 'buds', slides: [KAWTHAR] });
    await p.evaluate(() => App.go('t-slide'));
    await p.click('#t-qIns_verse');
    ok((await p.evaluate(() => App.current())) === 't-quran', 'لم تفتح الشاشة');
    await p.fill('#t-qq', 'الكوثر');
    await p.click('#t-qGo');
    await waitStatus(p, /وُجدت سورة الكوثر: ١–٣/);
    ok(
      /^أدرج من سورة الكوثر: إنا أعطيناك الكوثر \(١\)/.test(await p.getAttribute('#t-qr0', 'aria-label')),
      'اسم الزر: الرقم بعد الآية'
    );
    await p.click('#t-qr0');
    await waitStatus(p, /أُدرجت سورة الكوثر: ١–٣ في حقل «الآية»، وكُتب المصدر/);
    const v = await p.evaluate(() => [S().vals.verse, S().vals.source, document.activeElement.id, App.current()]);
    ok(v[0].includes('۝١') && v[0].includes('۝٣') && v[0].includes('\u06DD٢'), 'النص: ' + v[0]);
    ok(v[1] === 'سورة الكوثر: ١–٣', 'المصدر');
    ok(v[2] === 't-f_verse' && v[3] === 't-slide', 'التركيز ' + v[2]);
  });
  await T('1.8 الإدراج دون أرقام، وبالإضافة بعد النص الموجود', async () => {
    const p = await page();
    await setLesson(p, { name: 'م', world: 'buds', slides: [sl('آية قرآنية', { verse: 'نص سابق' })] });
    await p.evaluate(() => App.go('t-slide'));
    await p.click('#t-qIns_verse');
    await p.uncheck('#t-qNum');
    await p.check('#t-qAppend');
    await p.fill('#t-qq', 'الإخلاص ١');
    await p.press('#t-qq', 'Enter');
    await waitStatus(p, /وُجدت/);
    await p.click('#t-qr0');
    await waitStatus(p, /أُدرجت/);
    const v = await p.evaluate(() => S().vals.verse);
    ok(v.startsWith('نص سابق قُلۡ') && !v.includes('۝'), v);
  });
  await T('1.9 الفحص ينبّه إلى نص آية غير مطابق للمصحف، وإلى تعديل نص مُدرج', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'م',
      world: 'buds',
      slides: [sl('آية قرآنية', { title: 'ع', verse: 'قل هو الله واحد', source: 'س' })]
    });
    let m = await p.evaluate(() => checks(0).join(' '));
    ok(/نص «الآية» غير موجود في المصحف.*«واحد»/.test(m), m);
    m = await p.evaluate(() => {
      const s = S();
      s.vals.verse = Q.text(Q.get(112, 1));
      s.qsrc = { verse: { ref: 'x', text: s.vals.verse } };
      return checks(0).join(' ');
    });
    ok(!/المصحف/.test(m), 'تنبيه خاطئ: ' + m);
    m = await p.evaluate(() => {
      S().vals.verse = Q.text(Q.get(112, 1)).replace('أَحَدٌ', 'أَحَدٌ ').trim() + ' ';
      S().vals.verse = S().vals.verse.replace('قُلۡ', 'قُلْ');
      return checks(0).join(' ');
    });
    ok(/تغيّر عمّا أُدرج/.test(m), m);
  });
  await T('1.10 زر «تحقّق من النص» يعلن النتيجة', async () => {
    const p = await page();
    await setLesson(p, { name: 'م', world: 'buds', slides: [sl('آية قرآنية', { verse: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ' })] });
    await p.evaluate(() => App.go('t-slide'));
    await p.click('#t-qChk_verse');
    await waitStatus(p, /موجود في المصحف: سورة الكوثر، الآية ١/);
  });
  await T('1.11 الآيات تُرسم بخط المجمع في الشريحة', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const s = { layout: 'آية قرآنية', vals: { verse: Q.text(Q.get(108, 1, 3)) }, reveal: false };
      const c = document.createElement('canvas');
      c.width = 960;
      c.height = 540;
      const ctx = c.getContext('2d');
      const fonts = [];
      const o = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font');
      Object.defineProperty(ctx, 'font', {
        set(v) {
          fonts.push(v);
          o.set.call(this, v);
        },
        get() {
          return o.get.call(this);
        }
      });
      render(ctx, s, lesson, Infinity, {});
      return fonts.filter(f => /KFGQPC/.test(f)).length;
    });
    ok(r > 0, 'لم يُستعمل الخط');
  });

  // ---------- ٢. محرّك التظليل
  const V = async (p, s, a, b, r) => p.evaluate(([s, a, b, r]) => hlWords(Q.text(Q.get(s, a, b)), r), [s, a, b, r]);
  await T('2.1 «كل تنوين بعده ألف» يجد المواضع الصحيحة', async () => {
    const p = await page();
    const w = await V(p, 112, 1, 4, { kind: 'mark', mark: 'tanween', next: 'اى', scope: 'pair' });
    ok(w.length === 1 && w[0] === 'وًا', 'الإخلاص: ' + w);
    const w2 = await V(p, 2, 2, 5, { kind: 'mark', mark: 'tanween', next: 'اى' });
    ok(w2.length === 2, 'البقرة: ' + w2);
  });
  await T('2.2 النون الساكنة والتنوين، ومنه تنوين الإقلاب المكتوب بميم صغيرة (أَحَدُۢ)', async () => {
    const p = await page();
    const w = await V(p, 112, 1, 4, { kind: 'letter', letters: 'ن', har: 'sakin', tan: true });
    ok(w.length === 4 && w.includes('دُۢ') && w.includes('ن'), w.join('|'));
  });
  await T('2.3 قوالب الأحكام: الإخفاء، الإقلاب، القلقلة، اللام الشمسية والقمرية', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const t = Q.text(Q.get(2, 2, 5)),
        P = n => HL_PRESETS.find(x => x.n.startsWith(n)).r;
      return {
        ikh: hlWords(t, P('الإخفاء الحقيقي')),
        iq: hlWords(Q.text(Q.get(2, 27)), P('الإقلاب')),
        q: hlWords(t, P('حروف القلقلة')),
        sh: hlWords(t, P('اللام الشمسية')),
        qm: hlWords(t, P('اللام القمرية'))
      };
    });
    ok(r.ikh.length === 4 && r.ikh.includes('ن قَ'), 'الإخفاء ' + r.ikh);
    ok(
      r.iq.some(x => x.startsWith('نۢ')),
      'الإقلاب ' + r.iq
    );
    ok(r.q.join() === 'قۡ,بۡ', 'القلقلة ' + r.q);
    ok(r.sh.length === 1 && r.sh[0].startsWith('لص'), 'الشمسية ' + r.sh);
    ok(r.qm.length === 4, 'القمرية ' + r.qm);
  });
  await T('2.4 الآية برقمها، والكلمة بنصها دون تشكيل وبالرسم الإملائي، والموضع المحدد، ورقم الكلمة', async () => {
    const p = await page();
    const ay = await V(p, 2, 2, 5, { kind: 'ayah', ayah: '٣' });
    ok(
      ay.length === 1 &&
        ay[0].startsWith('ٱل') &&
        ay[0].includes('يُنفِقُونَ') &&
        ay[0].endsWith('\u06DD٣') &&
        !ay[0].includes('\u06DD٢'),
      'الآية ' + ay
    );
    const sal = await V(p, 2, 2, 5, { kind: 'word', word: 'الصلاة' });
    ok(sal.length === 1 && sal[0].includes('\u0670'), 'الصلاة ' + sal);
    const rh = await V(p, 1, 1, 3, { kind: 'word', word: 'الرحمن' });
    ok(rh.length === 2, 'الرحمن ' + rh);
    const all = await V(p, 2, 2, 5, { kind: 'word', word: 'يؤمنون' }),
      oc = await V(p, 2, 2, 5, { kind: 'word', word: 'يؤمنون', occ: '2' });
    ok(all.length === 2 && oc.length === 1, 'الموضع الثاني ' + oc);
    const ph = await V(p, 2, 2, 5, { kind: 'word', word: 'يؤمنون بالغيب' });
    ok(ph.join() === 'يُؤۡمِنُونَ بِٱلۡغَيۡبِ', 'عبارة ' + ph);
    const wn = await V(p, 112, 1, 1, { kind: 'wordn', wordn: '٢' });
    ok(wn.join() === 'هُوَ', 'رقم الكلمة ' + wn);
  });
  await T('2.5 الحرف بحركته وموضعه، والحرف في كلمة معيّنة، والحرف قبله', async () => {
    const p = await page();
    const a = await V(p, 112, 1, 4, { kind: 'letter', letters: 'د', pos: 'last' });
    ok(a.length === 5, 'الدال آخر الكلمة ' + a);
    const b = await V(p, 112, 1, 4, { kind: 'letter', letters: 'ل', har: 'any', inWord: 'يلد' });
    ok(b.length === 1, 'في كلمة ' + b);
    const c = await V(p, 112, 1, 4, { kind: 'mark', mark: 'shadda' });
    ok(c.length === 4, 'الشدة ' + c);
    const d = await V(p, 112, 1, 4, { kind: 'mark', mark: 'sukun' });
    ok(d.length === 6, 'السكون ' + d);
  });
  await T('2.6 يعمل على النص الإملائي المشكول أيضًا', async () => {
    const p = await page();
    const r = await p.evaluate(() => [
      hlWords('مِنْ شَرِّ مَا خَلَقَ عَلِيمًا حَكِيمًا', { kind: 'mark', mark: 'tanween', next: 'ا' }).length,
      hlWords('مِنْ شَرِّ', { kind: 'letter', letters: 'ن', har: 'sakin', next: 'ش', cross: true, scope: 'pair' }).join()
    ]);
    ok(r[0] === 2 && r[1] === 'نْ شَ', JSON.stringify(r));
  });
  await T('2.7 التظليل يغيّر الرسم فعلًا بأنواعه الأربعة، وتلوين الحركة وحدها أصغر من تلوين الحرف', async () => {
    const p = await page();
    const base = { layout: 'آية قرآنية', vals: { verse: '', title: '' }, reveal: false };
    const t = await p.evaluate(() => Q.text(Q.get(112, 1, 4)));
    base.vals.verse = t;
    const a = await shot(p, base);
    const n = {};
    for (const st of ['bg', 'color', 'ul', 'box']) {
      n[st] = await diff(
        p,
        a,
        await shot(
          p,
          Object.assign({}, base, {
            hl: [{ id: 'x', f: 'verse', kind: 'word', word: 'الله', style: st, color: 'red' }]
          })
        )
      );
    }
    ok(
      Object.values(n).every(x => x > 30),
      'بعض الطرق لا ترسم: ' + JSON.stringify(n)
    );
    const mk = await diff(
      p,
      a,
      await shot(
        p,
        Object.assign({}, base, {
          hl: [{ id: 'x', f: 'verse', kind: 'mark', mark: 'sukun', style: 'color', color: 'red' }]
        })
      )
    );
    const lt = await diff(
      p,
      a,
      await shot(
        p,
        Object.assign({}, base, {
          hl: [{ id: 'x', f: 'verse', kind: 'letter', letters: 'لد', har: 'sukun', style: 'color', color: 'red' }]
        })
      )
    );
    ok(mk > 5 && mk / 5 < lt / 2, `الحركة ${mk} والحرف ${lt}`);
  });
  await T('2.8 كل تظليل خطوة في الإظهار، ويتحكم فيه شاشة الظهور والاختفاء، ويختفي قبل خطوته', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'م',
      world: 'buds',
      slides: [sl('آية قرآنية', { title: 'ع', verse: '' }, { reveal: true })]
    });
    const r = await p.evaluate(() => {
      const s = S();
      s.vals.verse = Q.text(Q.get(112, 1, 4));
      s.hl = [
        { id: 'a', f: 'verse', kind: 'word', word: 'الله', style: 'bg' },
        { id: 'b', f: 'verse', kind: 'mark', mark: 'tanween', style: 'color', color: 'red' }
      ];
      const pl = plan(s);
      return { n: pl.steps, l: pl.units.map(u => unitLabel(u, s) + '@' + u.in) };
    });
    ok(
      r.l.some(x => /^تظليل «الله»@\d/.test(x)) && r.l.some(x => /^تظليل التنوين بأنواعه@\d/.test(x)),
      r.l.join(' | ')
    );
    const s = await p.evaluate(() => S());
    const a = await shot(p, s, r.n - 2),
      b = await shot(p, s, r.n - 1);
    ok((await diff(p, a, b)) > 30, 'لم يتغير الرسم عند خطوة التظليل');
    await p.evaluate(() => App.go('t-seq'));
    const labs = await p.$$eval('#t-units legend', l => l.map(x => x.textContent));
    ok(
      labs.some(x => x.startsWith('تظليل «الله»')),
      'لا يظهر في شاشة الظهور: ' + labs
    );
  });
  await T('2.9 الوصف المقروء يذكر التظليل وعدد مواضعه، والفحص ينبّه إلى تظليل لا يطابق شيئًا', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const s = {
        layout: 'آية قرآنية',
        vals: { verse: Q.text(Q.get(112, 1, 4)) },
        reveal: false,
        hl: [
          { id: 'a', f: 'verse', kind: 'word', word: 'الله', style: 'bg', color: 'yellow' },
          { id: 'b', f: 'verse', kind: 'word', word: 'موسى' }
        ]
      };
      const c = document.createElement('canvas');
      c.width = 480;
      c.height = 270;
      return [describe(s, lesson), render(c.getContext('2d'), s, lesson, Infinity, {}).warn.join(' ')];
    });
    ok(/تظليل «الله» \(خلفية ملوّنة، أصفر\): موضعان/.test(r[0]), r[0]);
    ok(/«موسى».*لا يطابق شيئًا/.test(r[1]), r[1]);
  });
  await T('2.10 شاشة التظليل: قالب، إعلان المطابقات، إضافة، تعديل، حذف، وتبقى بعد إعادة الفتح', async () => {
    const p = await page();
    await setLesson(p, { name: 'م', world: 'buds', slides: [sl('آية قرآنية', { title: 'ع', verse: '' })] });
    await p.evaluate(() => {
      S().vals.verse = Q.text(Q.get(112, 1, 4));
      save();
      App.go('t-slide');
    });
    ok(!(await p.evaluate(() => document.getElementById('t-hlRow').hidden)), 'السطر مخفي');
    await p.click('[data-go=t-hl]');
    await p.selectOption('#t-hlPreset', { label: 'كل تنوين بعده ألف' });
    await waitStatus(p, /يطابق موضعًا واحدًا: «وًا»/);
    await p.click('#t-hlSave');
    await waitStatus(p, /أُضيف التظليل: كل تنوين بعده ألف، موضع واحد/);
    await p.selectOption('#t-hlKind', 'word');
    await p.fill('#t-hlWord', 'الله');
    await p.selectOption('#t-hlStyle', 'color');
    await p.click('#t-hlSave');
    await waitStatus(p, /أُضيف التظليل: «الله»، موضعان/);
    let L = await p.$$eval('#t-hlList p', l => l.map(x => x.textContent));
    ok(L.length === 2 && /تلوين النص، أصفر\. موضعان/.test(L[1]), L.join(' | '));
    await p.click('#t-hlList li:nth-child(2) button.tonal');
    await p.fill('#t-hlWord', 'الصمد');
    await p.click('#t-hlSave');
    await waitStatus(p, /حُفظ التعديل: «الصمد»، موضع واحد/);
    await p.click('#t-hlList li:nth-child(1) button.danger');
    await waitStatus(p, /حُذف التظليل كل تنوين بعده ألف/);
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    const h = await p.evaluate(() => S().hl);
    ok(h.length === 1 && h[0].word === 'الصمد', 'لم يُحفظ: ' + JSON.stringify(h));
  });
  await T('2.11 شاشة التظليل تُخفي الحقول غير اللازمة، ولكل حقل اسم مقروء، ولا مشكلات وصول', async () => {
    const p = await page();
    await setLesson(p, { name: 'م', world: 'buds', slides: [sl('آية قرآنية', { verse: 'قُلْ هُوَ اللَّهُ أَحَدٌ' })] });
    await p.evaluate(() => App.go('t-hl'));
    await p.selectOption('#t-hlKind', 'ayah');
    let vis = await p.evaluate(() =>
      [...document.querySelectorAll('#t-hlForm [data-k]')].filter(d => !d.hidden).map(d => d.dataset.k)
    );
    ok(vis.join() === 'ayah', 'ظاهر: ' + vis);
    const unl = await p.evaluate(() =>
      [...document.querySelectorAll('#t-hl input,#t-hl select')]
        .filter(e => !e.labels || !e.labels.length)
        .map(e => e.id)
    );
    ok(!unl.length, 'بلا اسم: ' + unl);
    const v = await axe(p);
    ok(!v.length, v.join(' | '));
  });
  await T('2.12 لا يظهر سطر التظليل في شريحة لا نص فيها يمكن تظليله', async () => {
    const p = await page();
    await setLesson(p, { name: 'م', world: 'buds', slides: [sl('فيديو بملء الشاشة')] });
    await p.evaluate(() => App.go('t-slide'));
    ok(await p.evaluate(() => document.getElementById('t-hlRow').hidden), 'ظاهر');
  });
  await T('2.13 التظليل يبقى عند تحويل الدرس إلى نص ثم إعادته، ويُحفظ في ملف الدرس', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'م',
      world: 'buds',
      slides: [
        sl(
          'آية قرآنية',
          { title: 'ع', verse: 'قُلْ هُوَ اللَّهُ أَحَدٌ' },
          { hl: [{ id: 'a', f: 'verse', kind: 'word', word: 'الله' }] }
        )
      ]
    });
    await p.evaluate(() => {
      document.getElementById('t-txt').value = toText();
      document.getElementById('t-txtIn').click();
    });
    await p.waitForTimeout(400);
    ok((await p.evaluate(() => (S().hl || []).length)) === 1, 'ضاع بعد النص');
    const z = await download(p, '#t-saveProj');
    const j = JSON.parse(await (await JSZip.loadAsync(z.buf)).file('lesson.json').async('string'));
    ok(j.slides[0].hl && j.slides[0].hl[0].word === 'الله', 'ليس في ملف الدرس');
  });

  // ---------- ٣. هويتي
  await T('3.1 الاسم والحلقة مشتركان بين «هويتي» والتصميم', async () => {
    const p = await page();
    await p.evaluate(() => App.go('s-id'));
    await p.fill('#s-idName', 'أبو أحمد');
    await p.fill('#s-idOrg', 'حلقة الفرقان');
    const r = await p.evaluate(() => [
      document.getElementById('signer').value,
      document.getElementById('org').value,
      JSON.parse(Store.get('muin-id')).name
    ]);
    ok(r[0] === 'أبو أحمد' && r[1] === 'حلقة الفرقان' && r[2] === 'أبو أحمد', JSON.stringify(r));
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await p.evaluate(() => App.go('s-id'));
    ok((await p.inputValue('#s-idName')) === 'أبو أحمد', 'لم يُحفظ');
  });
  await T('3.2 الشعار والتوقيع: اختيار وإعلان وحفظ، ورفض الملف التالف، وحذف', async () => {
    const p = await page();
    await p.evaluate(() => App.go('s-id'));
    await p.click('#s-idLogoPick').catch(() => {});
    await p.setInputFiles('#s-idFile', LOGO);
    await waitStatus(p, /حُفظ الشعار: logo.png/);
    await p.evaluate(() => document.getElementById('s-idSigPick').click());
    await p.setInputFiles('#s-idFile', SIG);
    await waitStatus(p, /حُفظ التوقيع/);
    await p.evaluate(() => document.getElementById('s-idSigPick').click());
    await p.setInputFiles('#s-idFile', BADIMG);
    await waitStatus(p, /تعذّرت قراءة الصورة/);
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await p.evaluate(() => Ident.ready);
    ok(await p.evaluate(() => Ident.has('logo') && Ident.has('sig')), 'لم يبقيا');
    await p.evaluate(() => App.go('s-id'));
    ok(/الشعار: logo.png/.test(await p.textContent('#s-idSum')), 'الملخص');
    await p.click('#s-idSigRm');
    await waitStatus(p, /حُذف التوقيع/);
    ok(!(await p.evaluate(() => Ident.has('sig'))), 'لم يُحذف');
  });
  await T('3.3 الشعار والتوقيع يظهران في الشهادة والخطاب ويمكن إيقافهما', async () => {
    const p = await page();
    await p.evaluate(() => App.go('s-id'));
    await p.click('#s-idLogoPick').catch(() => {});
    await p.setInputFiles('#s-idFile', LOGO);
    await waitStatus(p, /حُفظ الشعار/);
    await p.evaluate(() => document.getElementById('s-idSigPick').click());
    await p.setInputFiles('#s-idFile', SIG);
    await waitStatus(p, /حُفظ التوقيع/);
    const px = () =>
      p.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = 1600;
        c.height = 1131;
        const g = c.getContext('2d');
        Ident.paintDoc(g, 1600, 1131, 'certificate');
        const d = g.getImageData(0, 0, 1600, 1131).data;
        let n = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
        return n;
      });
    ok((await px()) > 20000, 'لم يُرسما');
    await p.uncheck('#s-idDocs');
    ok((await px()) === 0, 'لم يتوقفا');
    await p.check('#s-idDocs');
    const cert = await p.evaluate(async () => {
      App.go('d-hub');
      await new Promise(r => setTimeout(r, 900));
      const c = document.querySelector('#d-hub canvas, #preview canvas, canvas');
      return !!c;
    });
    ok(cert, 'لا معاينة');
  });
  await T('3.4 العلامة في زاوية الشرائح والفيديو: الشعار والاسم، بالزاوية المختارة', async () => {
    const p = await page();
    await p.evaluate(() => App.go('s-id'));
    await p.fill('#s-idName', 'المعلم');
    await p.click('#s-idLogoPick').catch(() => {});
    await p.setInputFiles('#s-idFile', LOGO);
    await waitStatus(p, /حُفظ الشعار/);
    const s = { layout: 'افتتاحية', vals: { title: 'ع', body: 'ن' }, reveal: false };
    const sh = () =>
      p.evaluate(s => {
        const c = document.createElement('canvas');
        c.width = 960;
        c.height = 540;
        render(c.getContext('2d'), s, lesson, Infinity, {});
        return c.toDataURL();
      }, s);
    const a = await sh();
    await p.selectOption('#s-idWm', 'both');
    const b = await sh();
    ok((await diff(p, a, b)) > 500, 'لم تظهر العلامة');
    const corner = d =>
      p.evaluate(
        ([d]) =>
          new Promise(r => {
            const i = new Image();
            i.onload = () => {
              const c = document.createElement('canvas');
              c.width = 960;
              c.height = 540;
              const g = c.getContext('2d');
              g.drawImage(i, 0, 0);
              r([g.getImageData(60, 30, 1, 1).data[1], g.getImageData(900, 510, 1, 1).data[1]]);
            };
            i.src = d;
          }),
        [d]
      );
    await p.selectOption('#s-idPos', 'br');
    const c2 = await sh();
    ok((await diff(p, b, c2)) > 500, 'لم تتغير الزاوية');
    ok(/الشعار والاسم في زاوية/.test(await p.textContent('#s-idSum')), 'الوصف');
  });
  await T('3.5 شاشة «هويتي» بلا مشكلات وصول', async () => {
    const p = await page();
    await p.evaluate(() => App.go('s-id'));
    const v = await axe(p);
    ok(!v.length, v.join(' | '));
  });

  // ---------- ٤. السلاسل
  const LES = {
    name: 'الإظهار الحلقي',
    world: 'buds',
    defDur: 3,
    slides: [
      sl('غلاف الدرس', { title: '[اسم الدرس]', sub: '[اسم السلسلة]' }, { dur: 3 }),
      sl(
        'اختبار سريع',
        {
          title: 'اختبار سريع',
          question: 'ما حكم النون في «من آمن»؟',
          opta: 'إظهار',
          optb: 'إدغام',
          optc: 'إخفاء',
          optd: 'إقلاب',
          ans: 'أ'
        },
        { dur: 12, reveal: true }
      ),
      sl('صح أم خطأ متعدد', { title: 'صح أم خطأ؟', stmts: 'حروف الإظهار ستة | صح\nالباء منها | خطأ' }, { dur: 12 }),
      sl('رتّب', { title: 'رتّب', order: 'الهمزة\nالهاء\nالعين' }, { dur: 12 }),
      sl('ختام', {}, { dur: 3 })
    ]
  };
  async function series(p) {
    await setLesson(p, LES);
    await p.evaluate(() => App.go('t-series'));
    await p.fill('#t-serName', 'أحكام النون');
    await p.fill('#t-serTotal', '١٠');
    await p.click('#t-serSave');
    await waitStatus(p, /أُنشئت السلسلة «أحكام النون»/);
    await p.fill('#t-serN', '٣');
    await p.dispatchEvent('#t-serN', 'change');
    await waitStatus(p, /رقم الدرس ٣/);
  }
  await T('4.1 إنشاء سلسلة ورقم الدرس وإعلانهما، ويظهر «الدرس ٣ من ١٠» على أول شريحة فقط', async () => {
    const p = await page();
    await series(p);
    ok(/الدرس ٣ من ١٠ في «أحكام النون»/.test(await p.textContent('#t-serInfo')), 'المعلومات');
    const r = await p.evaluate(() => [phApply(lesson.slides[0], lesson).tag, phApply(lesson.slides[1], lesson).tag]);
    ok(r[0] === 'الدرس ٣ من ١٠' && !r[1], JSON.stringify(r));
    ok(
      /أحكام النون، الدرس ٣ من ١٠/.test(await p.evaluate(() => document.getElementById('t-serSub').textContent)),
      'سطر الدرس'
    );
  });
  await T('4.2 العبارات المتغيرة تُستبدل في الرسم ولا يتغير النص المحفوظ', async () => {
    const p = await page();
    await series(p);
    await p.evaluate(() => {
      document.getElementById('signer').value = 'أبو أحمد';
    });
    const r = await p.evaluate(() => {
      const x = phApply(lesson.slides[0], lesson).slide;
      return [x.vals.title, x.vals.sub, lesson.slides[0].vals.title];
    });
    ok(r[0] === 'الإظهار الحلقي' && r[1] === 'أحكام النون' && r[2] === '[اسم الدرس]', JSON.stringify(r));
    const d = await p.evaluate(() => {
      const s = lesson.slides[0];
      const c = document.createElement('canvas');
      c.width = 480;
      c.height = 270;
      return render(c.getContext('2d'), s, lesson, Infinity, {})
        .recs.map(x => x.text)
        .join('|');
    });
    ok(!d.includes('['), 'بقيت العبارة: ' + d);
  });
  await T('4.3 مقدمة وخاتمة جاهزتان تُنشآن في المكتبة وتُضافان عند التصدير (PowerPoint)', async () => {
    const p = await page();
    await series(p);
    await p.click('#t-serMkIntro');
    await waitStatus(p, /أُنشئ درس «مقدمة أحكام النون».*مقدمةً/);
    await p.click('#t-serMkOutro');
    await waitStatus(p, /خاتمةً/);
    ok((await p.evaluate(() => lib.list.map(m => m.name))).includes('مقدمة أحكام النون'), 'ليست في المكتبة');
    await p.evaluate(() => App.go('t-export'));
    ok(!(await p.evaluate(() => document.getElementById('t-serIOW').hidden)), 'خيار الإضافة مخفي');
    ok(/مقدمة وخاتمة السلسلة \(٣ شرائح\)/.test(await p.textContent('#t-serIOL')), await p.textContent('#t-serIOL'));
    await p.uncheck('#t-psteps');
    const z = await download(p, '#t-pptBtn');
    const n = Object.keys((await JSZip.loadAsync(z.buf)).files).filter(f =>
      /^ppt\/slides\/slide\d+\.xml$/.test(f)
    ).length;
    ok(n === 8, 'عدد الشرائح ' + n);
    ok(await p.evaluate(() => lesson.slides.length === 5 && !window.__exp), 'تغيّر الدرس الأصلي');
    await p.uncheck('#t-serIO');
    const z2 = await download(p, '#t-pptBtn');
    const n2 = Object.keys((await JSZip.loadAsync(z2.buf)).files).filter(f =>
      /^ppt\/slides\/slide\d+\.xml$/.test(f)
    ).length;
    ok(n2 === 5, 'دون إضافة ' + n2);
  });
  await T('4.4 لا يُحفظ الدرس المجمَّع مكان الدرس الأصلي أثناء التصدير', async () => {
    const p = await page();
    await series(p);
    await p.click('#t-serMkIntro');
    await waitStatus(p, /أُنشئ/);
    const r = await p.evaluate(async () => {
      const id = lesson.id;
      await withLesson(assembled(lesson, true), async () => {
        save();
      });
      return JSON.parse(Store.get(lkey(id))).slides.length;
    });
    ok(r === 5, 'حُفظ ' + r);
  });
  await T('4.5 تعديل سلسلة وحذفها، ويبقى الدرس', async () => {
    const p = await page();
    await series(p);
    await p.click('#t-serList li button.tonal');
    await p.fill('#t-serTotal', '١٢');
    await p.click('#t-serSave');
    await waitStatus(p, /حُفظت السلسلة/);
    ok(/من ١٢/.test(await p.evaluate(() => phApply(lesson.slides[0], lesson).tag)), 'لم يتعدّل');
    await p.click('#t-serList li button.danger');
    await waitStatus(p, /حُذفت السلسلة «أحكام النون». الدروس نفسها باقية/);
    ok(await p.evaluate(() => !lesson.series && lesson.slides.length === 5), 'الدرس');
  });
  await T('4.6 شاشة السلسلة بلا مشكلات وصول', async () => {
    const p = await page();
    await series(p);
    const v = await axe(p);
    ok(!v.length, v.join(' | '));
  });

  // ---------- ٥. المخرجات
  await T('5.1 ورقة العمل نصًا: أسئلة بخياراتها، وعناصر مخلوطة، وإجابات صحيحة في آخرها', async () => {
    const p = await page();
    await setLesson(p, LES);
    await p.evaluate(() => App.go('t-outs'));
    ok(/٣ شرائح أسئلة/.test(await p.textContent('#t-wsInfo')), 'المعلومات');
    await p.click('#t-wsText');
    const t = await p.inputValue('#t-wsOut');
    ok(/١\) ما حكم النون في «من آمن»؟/.test(t) && /أ\) إظهار/.test(t), 'السؤال الأول');
    ok(/١\) أ\) إظهار/.test(t), 'إجابة الأول');
    ok(/١\) صح، ٢\) خطأ/.test(t), 'صح وخطأ');
    ok(/١\) الهمزة، ٢\) الهاء، ٣\) العين/.test(t), 'الترتيب');
    const ord = t.split('٣) رتّب')[1].split('\n').slice(1, 4).join();
    ok(!/الهمزة.*الهاء.*العين/.test(ord), 'الترتيب غير مخلوط: ' + ord);
  });
  await T('5.2 ورقة العمل وورقة الإجابات ملفا PDF صحيحان بمقاس A4', async () => {
    const p = await page();
    await setLesson(p, LES);
    await p.evaluate(() => App.go('t-outs'));
    for (const [b, re] of [
      ['#t-wsPdf', /ورقة عمل\.pdf/],
      ['#t-wsKey', /ورقة الإجابات\.pdf/]
    ]) {
      const d = await download(p, b);
      ok(re.test(d.name), 'الاسم ' + d.name);
      const pdf = await PDFDocument.load(d.buf);
      ok(pdf.getPageCount() >= 1, 'صفحات');
      const { width, height } = pdf.getPage(0).getSize();
      ok(Math.abs(width - 595.3) < 2 && Math.abs(height - 841.9) < 2, 'المقاس ' + width + 'x' + height);
    }
    await waitStatus(p, /ورقة الإجابات: ٣ أسئلة في صفحة واحدة/);
  });
  await T('5.3 كل أنماط الأسئلة تدخل ورقة العمل دون أخطاء، والأسئلة الكثيرة تتوزع على صفحات', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const F = {
        title: 'ع',
        question: 'سؤال؟',
        opta: 'أ',
        optb: 'ب',
        optc: 'ج',
        optd: 'د',
        ans: '2',
        hint: 'ت',
        body: 'نص ___ هنا',
        reply: 'ج',
        stmts: 'أ | صح\nب | خطأ',
        versegap: 'إِنَّا ___ الْكَوْثَرَ',
        l1: 'أ\nب',
        l2: 'ج\nد',
        l2m: '١\n٢',
        g1: 'م١',
        g2: 'م٢',
        items: 'أ | ١\nب | ٢',
        wrong: 'خ',
        right: 'ص',
        qa: 'س | ج',
        front: 'و',
        back: 'ظ',
        verse: 'إِنَّا أَعْطَيْنَاكَ',
        target: 'أعطيناك',
        rule: 'إظهار',
        order: '١\n٢\n٣',
        clues: 'أ\nب',
        word: 'مَنْ'
      };
      const keep = lesson;
      lesson = { ...keep, slides: [...QLAY].map(k => ({ layout: k, vals: F, id: k })) };
      try {
        const items = wsItems(true);
        const pg = wsPages([...items, ...items, ...items], false);
        return [items.length, QLAY.size, pg.length, items.filter(x => !x.key.length).map(x => x.q)];
      } finally {
        lesson = keep;
      }
    });
    ok(r[0] === r[1], `${r[0]} من ${r[1]}`);
    ok(r[2] >= 3, 'الصفحات ' + r[2]);
    ok(!r[3].length, 'بلا إجابة: ' + r[3]);
  });
  await T('5.4 وصف يوتيوب: فصول بأوقات صحيحة تبدأ من 0:00 وكل فصل عشر ثوانٍ على الأقل، مع المقدمة', async () => {
    const p = await page();
    await series(p);
    await p.click('#t-serMkIntro');
    await waitStatus(p, /أُنشئ/);
    await p.evaluate(() => App.go('t-outs'));
    await p.click('#t-ytBtn');
    await waitStatus(p, /كُتب الوصف وفيه/);
    const t = await p.inputValue('#t-ytOut');
    const ch = t.split('\n').filter(l => /^\d+:\d\d /.test(l));
    ok(ch[0].startsWith('0:00 المقدمة'), t);
    ok(ch.length >= 3, 'الفصول ' + ch.length);
    const s = ch.map(l => {
      const [a, b] = l.split(' ')[0].split(':');
      return +a * 60 + +b;
    });
    ok(
      s.every((x, i) => !i || x - s[i - 1] >= 10),
      'فصل أقصر من ١٠ ثوانٍ: ' + ch
    );
    ok(/من سلسلة «أحكام النون»، الدرس ٣ من ١٠/.test(t), 'السلسلة');
  });
  await T('5.5 الوصف لدرس قصير يشرح لماذا لا فصول، ويُنزَّل ملفًا نصيًا', async () => {
    const p = await page();
    await setLesson(p, { name: 'قصير', world: 'buds', slides: [sl('غلاف الدرس', { title: 'ع' }, { dur: 3 })] });
    await p.evaluate(() => App.go('t-outs'));
    await p.click('#t-ytBtn');
    ok(/ثلاثة فصول على الأقل/.test(await p.inputValue('#t-ytOut')), 'الشرح');
    const d = await download(p, '#t-ytSave');
    ok(/وصف يوتيوب\.txt$/.test(d.name) && d.buf.toString('utf8').includes('قصير'), d.name);
  });
  await T('5.6 الفيديو العمودي ٩:١٦ بالمقاس الصحيح ومعه الصوت والمدة', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'عمودي',
      world: 'buds',
      slides: [
        sl('غلاف الدرس', { title: 'ع' }, { dur: 2 }),
        sl('اختبار سريع', { question: 'س؟', opta: 'أ', optb: 'ب', ans: 'أ' }, { dur: 2 })
      ]
    });
    await p.evaluate(() => App.go('t-export'));
    await p.selectOption('#t-vorient', 'v');
    await p.selectOption('#t-vq', '720');
    const d = await download(p, '#t-vidBtn');
    ok(/\(عمودي\)\.(mp4|webm)$/.test(d.name), d.name);
    const f = probe(d.buf, d.name.split('.').pop());
    const v = f.streams.find(s => s.codec_type === 'video');
    ok(v.width === 720 && v.height === 1280, 'المقاس ' + v.width + 'x' + v.height);
    const dur = +f.format.duration;
    ok(dur > 8 && dur < 14, 'المدة ' + dur);
    await waitStatus(p, /تم حفظ الفيديو العمودي/);
  });
  await T('5.7 مقاطع الأسئلة: مقطع لكل سؤال في ملف مضغوط، عمودي، ويبدأ بشريحة العنوان', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'مقاطع',
      world: 'buds',
      slides: [
        sl('غلاف الدرس', { title: 'ع' }, { dur: 4 }),
        sl('اختبار سريع', { question: 'س١؟', opta: 'أ', optb: 'ب', ans: 'أ' }, { dur: 2 }),
        sl('افتتاحية', { body: 'ش' }, { dur: 2 }),
        sl('صح أم خطأ', { question: 'س٢؟', opta: 'صح', optb: 'خطأ', ans: 'صح' }, { dur: 2 })
      ]
    });
    await p.evaluate(() => App.go('t-outs'));
    ok(/مقطعان/.test(await p.textContent('#t-clipsInfo')), 'المعلومات');
    const d = await download(p, '#t-clipsBtn', 180000);
    const z = await JSZip.loadAsync(d.buf);
    const fs2 = Object.keys(z.files);
    ok(fs2.length === 2 && /^01 سؤال/.test(fs2[0]), fs2.join());
    const f = probe(await z.file(fs2[0]).async('nodebuffer'), fs2[0].split('.').pop());
    const v = f.streams.find(s => s.codec_type === 'video');
    ok(v.width === 720 && v.height === 1280, 'المقاس');
    const dur = +f.format.duration;
    ok(dur > 6 && dur < 12, 'المدة ' + dur + ' (العنوان ٣ ثوانٍ + السؤال)');
    await waitStatus(p, /حُفظت مقطعان عمودية|حُفظت مقطعان/);
  });
  await T('5.8 الإطار العمودي فيه اسم الدرس والسلسلة والهوية', async () => {
    const p = await page();
    await series(p);
    await p.evaluate(() => Ident.setText('signer', 'المعلم'));
    const r = await p.evaluate(() => {
      const txt = [];
      const off = document.createElement('canvas');
      off.width = 1920;
      off.height = 1080;
      const c = document.createElement('canvas');
      c.width = 1080;
      c.height = 1920;
      const g = c.getContext('2d');
      const f = g.fillText.bind(g);
      g.fillText = (t, ...a) => {
        txt.push(t);
        f(t, ...a);
      };
      vframe(g, off, 1080, 1920);
      return txt;
    });
    ok(
      r.includes('الإظهار الحلقي') &&
        r.some(t => /أحكام النون، الدرس ٣ من ١٠/.test(t)) &&
        r.some(t => /المعلم/.test(t)),
      r.join(' | ')
    );
  });
  await T('5.9 شاشة المخرجات بلا مشكلات وصول، ولا أخطاء في الصفحة', async () => {
    const p = await page();
    await setLesson(p, LES);
    await p.evaluate(() => App.go('t-outs'));
    await p.waitForTimeout(400);
    const v = await axe(p);
    ok(!v.length, v.join(' | '));
    ok(!p.errors.length, p.errors.join(' | '));
    ok(!p.net.length, 'طلبات خارجية: ' + p.net.join(' '));
  });

  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.filter(r => r[0] === '❌').length;
  const md =
    `# نتائج اختبارات المصحف والتظليل والهوية والسلاسل والمخرجات\n\nنجح ${pass} وفشل ${fail} — المدة ${Math.round((Date.now() - t0) / 1000)} ثانية\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(require('./lib').results('quran'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})();
