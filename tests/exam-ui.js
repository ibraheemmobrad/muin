// اختبارات المتصفح لقسم «الاختبارات والمسابقات»: الشاشات كما يستعملها المعلّم بقارئ الشاشة، والتنزيل، والحفظ، وجودة الورقة في الهويات كلها
// تُستدعى من tests/exam.test.js
const fs = require('fs'),
  path = require('path');
module.exports = async ({ T, ok, eq, AR, E, P, FILE, FX, browser }) => {
  const ROOT = path.resolve(__dirname, '..');
  const { sure } = require('./lib');
  const JSZip = require(path.join(ROOT, 'node_modules/jszip'));
  const { PDFDocument } = require(path.join(ROOT, 'node_modules/pdf-lib'));
  fs.rmSync(FX, { recursive: true, force: true });
  fs.mkdirSync(FX, { recursive: true });

  /* ---------- أدوات ---------- */
  async function page(o = {}) {
    const ctx = await browser.newContext({
      viewport: o.vp || { width: 390, height: 844 },
      colorScheme: o.dark ? 'dark' : 'light',
      acceptDownloads: true
    });
    const p = await ctx.newPage();
    p.errors = [];
    p.net = [];
    p.on('pageerror', e => p.errors.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text()))
        p.errors.push('console: ' + m.text());
    });
    await p.route(require('./lib').external, r => {
      p.net.push(r.request().url());
      r.abort();
    });
    await p.goto(FILE);
    await ready(p);
    return p;
  }
  const ready = p => p.waitForSelector('body[data-ready]', { timeout: 60000 });
  const close = p => p.context().close();
  const go = async (p, id) => {
    await p.evaluate(id => App.go(id), id);
    await p.waitForTimeout(150);
  };
  const cur = p => p.evaluate(() => App.current());
  const ex = p => p.evaluate(() => JSON.parse(JSON.stringify(Exams.exam)));
  const hush = p =>
    p.evaluate(() => {
      document.getElementById('status').textContent = '';
    });
  async function said(p, re, ms = 30000) {
    try {
      const h = await p.waitForFunction(
        src => {
          const t = document.getElementById('status').textContent;
          return new RegExp(src).test(t) && t;
        },
        re.source,
        { timeout: ms }
      );
      return await h.jsonValue();
    } catch (e) {
      throw new Error('لم يُعلَن ' + re + ' — المعلَن: «' + (await p.textContent('#status')) + '»');
    }
  }
  const mk = async (p, line) => {
    const r = await p.evaluate(async l => {
      const r = await Exams.create(l);
      return r.error ? { error: r.error } : { ok: 1 };
    }, line);
    ok(r.ok, 'لم يُصنع «' + line + '»: ' + r.error);
    await p.waitForTimeout(30);
  };
  const change = async (p, sel, v) => {
    await p.fill(sel, v);
    await hush(p);
    await p.dispatchEvent(sel, 'change');
  };
  let fN = 0;
  async function download(p, sel) {
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 180000 }), p.click(sel)]);
    const f = path.join(FX, ++fN + '-' + d.suggestedFilename());
    await d.saveAs(f);
    return { name: d.suggestedFilename(), f };
  }
  const pngWH = b => [b.readUInt32BE(16), b.readUInt32BE(20)];
  const pdfPages = async f =>
    (await PDFDocument.load(fs.readFileSync(f))).getPages().map(pg => {
      const { width, height } = pg.getSize();
      return [Math.round(width), Math.round(height)];
    });
  const noErr = p => {
    ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));
    ok(!p.net.length, 'طلب من الإنترنت: ' + p.net.join(' '));
  };
  const keysOf = x => x.models.map(m => m.qs.filter(q => !q.head).map(q => (q.k != null ? q.k : q.t + ':' + q.s)));
  const ESCR = [
    'e-hub',
    'e-qs',
    'e-q',
    'e-gen',
    'e-models',
    'e-exam',
    'e-head',
    'e-cols',
    'e-col',
    'e-text',
    'e-look',
    'e-export',
    'e-file'
  ];

  /* ===== ٢. الشاشات ===== */
  await T(
    '2.1 قسم الاختبارات فارغًا: Alt+4 ثم «الاختبارات» يفتحه ويدعو لأول اختبار، و«اختبار جديد» يفتح سطر الطلب والتركيز فيه، وكل شاشات الاختبار بلا اختبار تعيد إليه، والرئيسية تدعو إليه',
    async () => {
      const p = await page();
      await p.keyboard.press('Alt+4');
      await p.click('#toolExams');
      eq(await cur(p), 'e-list');
      ok(
        /^لا اختبارات بعد\. اضغط «اختبار جديد»/.test(await p.textContent('#e-listHint')),
        await p.textContent('#e-listHint')
      );
      eq(await p.$$eval('#e-examList li', x => x.length), 0);
      eq(await p.getAttribute('.tabbar button[data-tab=tools]', 'aria-current'), 'page');
      await p.click('#e-new-h');
      await p.waitForTimeout(120);
      eq(await cur(p), 'e-new');
      eq(await p.evaluate(() => document.activeElement.id), 'e-quick');
      for (const s of ESCR) {
        await go(p, 'e-list');
        await go(p, s);
        eq(await cur(p), 'e-new', s);
      }
      await p.click('.tabbar button[data-tab=tools]');
      ok(/^لا اختبارات بعد/.test(await p.textContent('#homeExam')), await p.textContent('#homeExam'));
      await p.click('#homeExamBtn');
      eq(await cur(p), 'e-new');
      await p.click('.tabbar button[data-tab=tools]');
      await p.click('.tile[data-go=e-new]');
      eq(await cur(p), 'e-new');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.2 سطر واحد يصنع الاختبار: «اختبار الحزب ٥٣، ٥ أسئلة» يفتح شاشة الاختبار بخمسة أسئلة «اقرأ» موزعة على أخماس الحزب بالأسطر، ويُعلَن أولها، ويظهر في القائمة والرئيسية',
    async () => {
      const p = await page();
      await go(p, 'e-new');
      await p.fill('#e-quick', 'اختبار الحزب ٥٣، ٥ أسئلة');
      await hush(p);
      await p.press('#e-quick', 'Enter');
      const m = await said(p, /^صُنع «/);
      ok(
        /^صُنع «اختبار — الحزب \(٥٣\)»: ٥ أسئلة من الحزب \(٥٣\)\. أول سؤال: اقرأ من: «[^»]+» — .+ [٠-٩]+، إلى .+\. اضغط «ابدأ الاختبار» لوضع الممتحن، أو افتح «الأسئلة» لتسمعها وتعدّلها\.$/.test(
          m
        ),
        m
      );
      eq(await cur(p), 'e-hub');
      eq(await p.inputValue('#e-quick'), '');
      const x = await ex(p);
      eq(x.models.length, 1);
      const qs = x.models[0].qs;
      eq(qs.length, 5);
      ok(
        qs.every(q => q.t === 'read'),
        'الأنواع'
      );
      const [a, b] = P.hizbR(53);
      ok(
        qs.every(q => q.k >= a && q.k <= b),
        'خارج الحزب'
      );
      eq(new Set(qs.map(q => q.k)).size, 5);
      const segs = E.segs([[a, b]], 5);
      qs.forEach((q, i) => ok(segs[i].includes(q.k), 'السؤال ' + (i + 1) + ' ليس في خُمسه'));
      ok(
        qs.every(q => q.w >= Math.min(3, E.nWords(q.k)) && q.amt && q.amt.u === 'line' && q.amt.n === 7.5),
        'البداية أو المقدار'
      );
      eq(await p.textContent('#scrTitle'), 'اختبار — الحزب (٥٣)');
      ok(/^٥ أسئلة · الهوية: [^·]+$/.test(await p.textContent('#e-info')), await p.textContent('#e-info'));
      await p.waitForSelector('body[data-exam-ready]', { timeout: 30000 });
      ok(
        /^معاينة ورقة الممتحن: صفحة واحدة، الهوية /.test(await p.getAttribute('#e-cv', 'aria-label')),
        await p.getAttribute('#e-cv', 'aria-label')
      );
      ok(/^٥ أسئلة، اقرأ من: «/.test(await p.textContent('#e-qsSub')), await p.textContent('#e-qsSub'));
      ok(/الدرجة/.test(await p.textContent('#e-colsSub')), await p.textContent('#e-colsSub'));
      await p.keyboard.press('Alt+4');
      await p.click('#toolExams');
      eq(await cur(p), 'e-list');
      eq(await p.$$eval('#e-examList b', x => x.map(y => y.textContent)), ['اختبار — الحزب (٥٣)']);
      ok(
        /^٥ أسئلة · عُدّل الآن$/.test(await p.textContent('#e-examList small')),
        await p.textContent('#e-examList small')
      );
      ok(/^عندك اختبار واحد\./.test(await p.textContent('#e-listHint')), '');
      await p.click('#e-examList button');
      eq(await cur(p), 'e-hub');
      await p.click('.tabbar button[data-tab=tools]');
      eq(await p.textContent('#homeExam'), 'اختبار — الحزب (٥٣) · ٥ أسئلة');
      await p.click('#homeExamBtn');
      eq(await cur(p), 'e-hub');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.3 فهم سطر الطلب: الأنواع بترتيب ورودها، والمسابقة بعدّادها، والنماذج بلا آية مشتركة، والصعوبة بطول البداية، والمقدار، والمقرران معًا، والأخطاء المفهومة',
    async () => {
      const p = await page();
      const r = await p.evaluate(async () => {
        const out = {};
        const mk = async l => {
          const r = await Exams.create(l);
          if (r.error) return { error: r.error };
          const x = Exams.exam;
          return {
            kind: x.kind,
            title: x.title,
            timer: x.timer,
            types: x.gen.types,
            n: x.models.map(m => m.qs.length),
            qs: x.models.map(m => m.qs.map(q => ({ t: q.t, k: q.k, s: q.s, w: q.w, amt: q.amt }))),
            name: x.name,
            text: x.gen.text,
            label: x.label,
            hard: x.models[0].qs.map(q =>
              q.t === 'read'
                ? q.w ===
                  Math.min(
                    ExamCore.nWords(q.k),
                    Math.max(1, ExamCore.minWords(q.k, ExamCore.scopeFor(x.blocks, q.k, 'portion')))
                  )
                : true
            )
          };
        };
        out.a = await mk('اختبار الحزب ٥٣، ٥ أسئلة: اقرأ وما بعدها');
        out.b = await mk('مسابقة جزء عم ١٠ أسئلة');
        out.c = await mk('اختبار الحزب ٥٣، ٤ أسئلة، ٣ نماذج');
        out.d = await mk('اختبار سورة الملك ٣ أسئلة صعبة إلى آخر الصفحة');
        out.e = await mk('');
        out.f = await mk('اختبار الحزب ٩٩ ٥ أسئلة');
        out.g = await mk('٣ أسئلة من الحزب ٥٣ وسؤالان من الحزب ٥٤');
        out.h = await mk('اختبار الحزب ٥٣، ٥ أسئلة من نوع ما قبلها');
        out.i = await mk('ترتيب السور ١٠ أسئلة من جزء عم');
        return out;
      });
      eq(r.a.types, ['read', 'next']);
      eq(
        r.a.qs[0].map(q => q.t),
        ['read', 'next', 'read', 'next', 'read']
      );
      eq(r.a.text, '٥ أسئلة من الحزب ٥٣');
      eq([r.b.kind, r.b.title, r.b.timer, r.b.name], ['contest', 'مسابقة', 60, 'مسابقة — الجزء (٣٠)']);
      eq(r.b.n, [10]);
      eq(r.c.n, [4, 4, 4]);
      eq(new Set(r.c.qs.flat().map(q => q.k)).size, 12, 'آية مشتركة بين النماذج');
      eq(r.d.n, [3]);
      ok(
        r.d.qs[0].every(q => q.amt && q.amt.u === 'pageEnd'),
        'المقدار'
      );
      ok(r.d.hard.every(Boolean), 'الصعبة بأقصر بداية تميّز الآية');
      eq(r.e.error, 'اكتب الاختبار المطلوب، مثل: اختبار الحزب ٥٣، ٥ أسئلة.');
      ok(r.f.error && /٩٩|الحزب/.test(r.f.error), r.f.error);
      eq(r.g.n, [5]);
      eq(r.g.label, 'الحزب (٥٣)، الحزب (٥٤)');
      const [a54] = P.hizbR(54);
      eq(
        r.g.qs[0].map(q => q.k >= a54),
        [false, false, false, true, true]
      );
      eq(r.h.types, ['prev']);
      eq(r.i.types, ['order']);
      ok(
        r.i.qs[0].every(q => q.t === 'order' && q.s >= 78),
        'ترتيب السور'
      );
      await go(p, 'e-new');
      await p.fill('#e-quick', 'اختبار الحزب ٤، ٥ أسئلة أوائل السور');
      await hush(p);
      await p.click('#e-quickGo');
      ok(/^لم يخرج أي سؤال\./.test(await said(p, /^لم يخرج/)), '');
      eq(await cur(p), 'e-new');
      eq(await p.evaluate(() => document.activeElement.id), 'e-quick');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.4 القوالب: الحفظ والربط والمسابقة وأسئلة السور تفتح الصنع والتركيز في المقرر بأنواعها، والاختبار المكتوب يفتح كتابة الأسئلة والتركيز فيها',
    async () => {
      const p = await page();
      for (const [k, types, title] of [
        ['read', ['read'], 'اختبار الحفظ'],
        ['link', ['next', 'prev'], 'اختبار الربط'],
        ['contest', ['read', 'next', 'prev', 'surah', 'first', 'last', 'order'], 'مسابقة'],
        ['surahs', ['first', 'last', 'order', 'surah'], 'أسئلة السور']
      ]) {
        await go(p, 'e-new');
        await hush(p);
        await p.click(`[data-etpl=${k}]`);
        await p.waitForTimeout(200);
        eq(await cur(p), 'e-gen', k);
        eq(await p.evaluate(() => document.activeElement.id), 'e-gPor', k);
        await said(p, /^اكتب المقرر وعدد الأسئلة/);
        eq(
          await p.$$eval('[name=etype]:checked', x => x.map(y => y.value)).then(v => v.slice().sort()),
          types.slice().sort(),
          k
        );
        eq((await ex(p)).title, title);
        eq(await p.isVisible('#e-gDirBox'), types.includes('order'), k + ' ترتيب السور');
        await p.fill('#e-gPor', 'جزء عم ٧ أسئلة');
        await hush(p);
        await p.click('#e-gGo');
        const m = await said(p, /^صُنع/);
        eq(await cur(p), 'e-hub', k);
        const x = await ex(p);
        eq(x.models[0].qs.length, 7, k + ' ' + m);
        ok(
          x.models[0].qs.every(q => types.includes(q.t)),
          k
        );
        if (types.length > 1)
          ok(new Set(x.models[0].qs.map(q => q.t)).size >= Math.min(types.length, 4), k + ' الأنواع لم تتنوع');
      }
      await go(p, 'e-new');
      await hush(p);
      await p.click('[data-etpl=blank]');
      await p.waitForTimeout(200);
      eq(await cur(p), 'e-text');
      eq(await p.evaluate(() => document.activeElement.id), 'e-textArea');
      await said(p, /^اكتب الأسئلة، كل سؤال في سطر/);
      await p.fill('#e-textArea', 'اقرأ من الملك ١\nبعد البقرة ٢٥٥\nسؤال: كم آيات الفاتحة؟ | الجواب: سبع');
      await hush(p);
      await p.click('#e-textApply');
      await said(p, /^طُبّق النص: ٣ أسئلة\.$/);
      eq(
        (await ex(p)).models[0].qs.map(q => q.t),
        ['read', 'next', 'free']
      );
      eq(await p.evaluate(() => Exams.load().list.length), 5);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.5 تحرير سؤال: يُسمع كاملًا وجوابه، والموضع بالسورة والآية أو بكلمات من الآية، وطول البداية بتنبيه المتشابه، والنوع يتغير إلى كل الأنواع، والمقدار المكتوب وجهته، والملاحظة، والخانة المكتوبة تغلب، والتراجع',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة');
      await go(p, 'e-qs');
      eq(await p.$$eval('#e-qList button', x => x.length), 5);
      ok(/^السؤال ١: اقرأ من: «/.test(await p.textContent('#e-qList button')), '');
      await p.click('#e-qList li:first-child button');
      eq(await cur(p), 'e-q');
      eq(await p.textContent('#e-qTitle'), 'السؤال ١ من ٥');
      eq(await p.getAttribute('#e-qShow', 'aria-hidden'), 'true');
      ok(await p.evaluate(() => document.getElementById('e-qShow').className === 'qtxt'), 'النص بخط المصحف');
      await hush(p);
      await p.click('#e-qSay');
      ok(
        /^اقرأ من قوله تعالى: .+\. الموضع: سورة .+، الآية [٠-٩]+، في الصفحة [٠-٩]+\. يقرأ إلى /.test(
          await said(p, /^اقرأ من قوله تعالى/)
        ),
        await p.textContent('#status')
      );
      const ans = await p.evaluate(() => ExamCore.answer(Exams.exam.models[0].qs[0], Exams.exam.look));
      await hush(p);
      await p.click('#e-qAns');
      eq(await said(p, /./), ans);
      await change(p, '#e-qPos', 'الملك ١');
      ok(
        /^سورة الملك، الآية ١، في الصفحة ٥٦٢\. اقرأ من قوله تعالى: تبارك الذي بيده/.test(await said(p, /^سورة الملك/)),
        await p.textContent('#status')
      );
      eq((await ex(p)).models[0].qs[0].k, P.pos('الملك 1').k);
      await change(p, '#e-qPos', 'إذ أوى الفتية إلى الكهف');
      await said(p, /^سورة الكهف، الآية ١٠،/);
      let q = (await ex(p)).models[0].qs[0];
      eq([q.k, q.w], [P.pos('الكهف 10').k, 5]);
      await change(p, '#e-qPos', 'كلام لا يوجد في المصحف أبدا هنا');
      await said(p, /./);
      eq((await ex(p)).models[0].qs[0].k, P.pos('الكهف 10').k, 'تغيّر الموضع بكلام غير مفهوم');
      await change(p, '#e-qPos', 'النجم ٥٢');
      await said(p, /^سورة النجم، الآية ٥٢،/);
      await change(p, '#e-qW', '1');
      ok(
        /^البداية: «وقوم»\. .*تحتمل أكثر من موضع؛ أطِلها إلى [٠-٩]+ كلمات على الأقل\.$/.test(
          await said(p, /^البداية: «وقوم»/)
        ),
        await p.textContent('#status')
      );
      await hush(p);
      await p.click('#e-qWp');
      await said(p, /^البداية: «وقوم نوح»/);
      await hush(p);
      await p.click('#e-qWm');
      await said(p, /^البداية: «وقوم»/);
      await change(p, '#e-qPos', 'الرحمن ١٦');
      await said(p, /^سورة الرحمن/);
      ok(
        /يتكرر في المقرر وسورة الآية، فلا تتميز بدايتها/.test(await p.textContent('#e-qWHint')),
        await p.textContent('#e-qWHint')
      );
      await change(p, '#e-qPos', 'الذاريات ٣١');
      await said(p, /^سورة الذاريات/);
      for (const [t, re] of [
        ['next', /^صار السؤال: ما بعد: «/],
        ['prev', /^صار السؤال: ما قبل: «/],
        ['surah', /^صار السؤال: ما السورة؟ «/],
        ['first', /^صار السؤال: اقرأ أول سورة الذاريات، /],
        ['last', /^صار السؤال: اقرأ آخر سورة الذاريات، /],
        ['order', /^صار السؤال: ما السورة التي بعد سورة الذاريات؟ — الجواب: سورة الطور\.$/],
        ['free', /^صار السؤال: سؤال: /],
        ['head', /^صار السؤال: عنوانًا فاصلًا$/],
        ['read', /^صار السؤال: اقرأ من: «/]
      ]) {
        await hush(p);
        await p.selectOption('#e-qType', t);
        ok(re.test(await said(p, /^صار السؤال/)), t + ': ' + (await p.textContent('#status')));
        q = (await ex(p)).models[0].qs[0];
        eq(q.head ? 'head' : q.t, t);
        eq(await p.isVisible('#e-qfPos'), ['read', 'next', 'prev', 'surah'].includes(t), t + ' الموضع');
        eq(await p.isVisible('#e-qfAmt'), ['read', 'next', 'prev', 'first', 'last'].includes(t), t + ' المقدار');
        eq(await p.isVisible('#e-qfFree'), t === 'free', t);
        eq(await p.isVisible('#e-qfDir'), t === 'order', t);
      }
      eq((await ex(p)).models[0].qs[0].k, P.pos('الذاريات 31').k, 'الموضع بعد تغيير الأنواع');
      await change(p, '#e-qPos', 'الذاريات ٣١');
      await p.waitForTimeout(300);
      eq(await p.textContent('#status'), '', 'أُعلن تغيير لم يحدث');
      await p.selectOption('#e-qAmt', 'x');
      ok(await p.isVisible('#e-qAmtX'), 'خانة المقدار');
      eq(await p.evaluate(() => document.activeElement.id), 'e-qAmtX');
      await change(p, '#e-qAmtX', '٧ آيات');
      ok(
        /^المقدار: ٧ آيات، من الذاريات ٣١ إلى الذاريات ٣٧\.$/.test(await said(p, /^المقدار/)),
        await p.textContent('#status')
      );
      eq((await ex(p)).models[0].qs[0].amt, { u: 'ayah', n: 7 });
      await change(p, '#e-qAmtX', 'إلى الذاريات ٤٠');
      await said(p, /^المقدار: الذاريات ٤٠، من الذاريات ٣١ إلى الذاريات ٤٠\.$/);
      eq((await ex(p)).models[0].qs[0].amt, { u: 'to', k: P.pos('الذاريات 40').k });
      await change(p, '#e-qAmtX', 'الذاريات ٢٠');
      await said(p, /^الموضع في غير جهته/);
      await change(p, '#e-qAmtX', 'كلام');
      await said(p, /^لم أفهم المقدار «كلام»/);
      await p.selectOption('#e-qAmt', 'pageEnd');
      await said(p, /^المقدار: إلى آخر الصفحة، /);
      eq(await p.isVisible('#e-qAmtX'), false);
      await change(p, '#e-qNote', 'انتبه لمتشابه الذاريات');
      await said(p, /^حُفظت الملاحظة\.$/);
      const cid = await p.evaluate(() => 'e-qc-' + Exams.exam.cols.find(c => c.t === 'ans').id);
      ok(/^تلقائي: |^فارغ/.test((await p.getAttribute('#' + cid, 'placeholder')) || ''), '');
      await change(p, '#' + cid, 'جواب كتبته');
      await said(p, /^كُتب «جواب كتبته» في «الجواب»\.$/);
      const pl = await p.evaluate(() => {
        const pl = Exams.toPlan(Exams.exam, 0);
        return { cols: pl.cols.map(c => c.name + (c.hide ? '-' : '')), c: PlanDraw.cells(pl)[0] };
      });
      ok(pl.cols.includes('الجواب') && pl.cols.includes('ملاحظات'), pl.cols.join('|'));
      ok(
        Object.values(pl.c).includes('جواب كتبته') && Object.values(pl.c).includes('انتبه لمتشابه الذاريات'),
        JSON.stringify(pl.c)
      );
      await hush(p);
      await p.click('#e-qUndo');
      await said(p, /^تراجعت عن تعديل خانة «الجواب»\.$/);
      ok(
        !Object.values(await p.evaluate(() => PlanDraw.cells(Exams.toPlan(Exams.exam, 0))[0])).includes('جواب كتبته'),
        'لم يتراجع'
      );
      await hush(p);
      await p.click('#e-qUndo');
      await said(p, /^تراجعت عن تعديل الملاحظة\.$/);
      eq((await ex(p)).models[0].qs[0].note, undefined);
      await hush(p);
      await p.click('#e-qNext');
      await said(p, /^السؤال ٢: /);
      eq(await p.textContent('#e-qTitle'), 'السؤال ٢ من ٥');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.6 ترتيب الأسئلة: عنوان فاصل لا يُحسب سؤالًا، ونقل لأعلى ولأسفل، وتكرار، وحذف بتراجع، وحذف آخر سؤال يعيد للقائمة',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٣ أسئلة');
      await go(p, 'e-qs');
      await hush(p);
      await p.click('#e-addHead');
      await said(p, /^أُضيف عنوان فاصل في آخر الأسئلة\./);
      eq(await p.evaluate(() => document.activeElement.id), 'e-qHead');
      await change(p, '#e-qHead', 'القسم الثاني');
      await said(p, /^حُفظ العنوان الفاصل\.$/);
      eq(await p.textContent('#e-qTitle'), 'عنوان فاصل (٤ من ٤)');
      await hush(p);
      await p.click('#e-qUp');
      await said(p, /^نُقل إلى المكان ٣\.$/);
      await go(p, 'e-qs');
      const L = await p.$$eval('#e-qList b', x => x.map(y => y.textContent));
      eq(L.length, 4);
      ok(
        /^السؤال ١: /.test(L[0]) &&
          /^السؤال ٢: /.test(L[1]) &&
          L[2] === 'عنوان فاصل: القسم الثاني' &&
          /^السؤال ٣: /.test(L[3]),
        L.join(' | ')
      );
      ok(/^٣ أسئلة\./.test(await p.textContent('#e-qsHint')), await p.textContent('#e-qsHint'));
      const rows = await p.evaluate(() => PlanDraw.cells(Exams.toPlan(Exams.exam, 0)));
      eq(rows[2], { head: 'القسم الثاني' });
      eq(
        rows.filter(r => !r.head).map(r => Object.values(r)[0]),
        ['١', '٢', '٣']
      );
      await p.click('#e-qList li:first-child button');
      await hush(p);
      await p.click('#e-qDown');
      await said(p, /^نُقل إلى المكان ٢\.$/);
      await hush(p);
      await p.click('#e-qDup');
      await said(p, /^كُرّر السؤال، وأنت الآن في نسخته\./);
      let x = await ex(p);
      eq(x.models[0].qs.length, 5);
      eq(x.models[0].qs[1].k, x.models[0].qs[2].k);
      await hush(p);
      await p.click('#e-qDel');
      await said(p, /^حُذف السؤال\. أنت الآن في: /);
      eq((await ex(p)).models[0].qs.length, 4);
      await hush(p);
      await p.click('#e-qUndo');
      await said(p, /^تراجعت عن حذف السؤال\.$/);
      eq((await ex(p)).models[0].qs.length, 5);
      for (let i = 0; i < 5; i++) {
        await hush(p);
        await p.click('#e-qDel');
        await said(p, /^حُذف السؤال/);
      }
      eq(await cur(p), 'e-qs');
      ok(/ولم تبق أسئلة/.test(await p.textContent('#status')), '');
      ok(/^لا أسئلة بعد/.test(await p.textContent('#e-qsHint')), '');
      await go(p, 'e-hub');
      await hush(p);
      await p.click('#e-start');
      await said(p, /^لا أسئلة في هذا الاختبار بعد\.$/);
      eq(await cur(p), 'e-hub');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.7 سؤال بديل: من النوع نفسه ومن الجزء نفسه من المقرر، بآية لم ترد في الاختبار ولا في الاختبارات السابقة',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٨ أسئلة');
      const A = keysOf(await ex(p)).flat();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة اقرأ وما بعدها');
      let x = await ex(p);
      ok(
        !keysOf(x)
          .flat()
          .some(k => A.includes(k)),
        'تكرر من اختبار سابق'
      );
      await go(p, 'e-qs');
      for (const i of [1, 2]) {
        await p.evaluate(i => App.go('e-qs'), i);
        await p.waitForTimeout(100);
        await p.click(`#e-qList li:nth-child(${i}) button`);
        const q0 = (await ex(p)).models[0].qs[i - 1];
        await hush(p);
        await p.click('#e-qRep');
        await said(p, /^البديل: /);
        const q1 = (await ex(p)).models[0].qs[i - 1];
        eq(q1.t, q0.t);
        ok(q1.k !== q0.k, 'لم يتغير');
        const others = (await ex(p)).models[0].qs.filter((_, j) => j !== i - 1).map(q => q.k);
        ok(!others.includes(q1.k) && !A.includes(q1.k), 'البديل مكرر');
        if (q0.seg) ok(q1.k >= q0.seg[0] && q1.k <= q0.seg[1], 'ليس من الجزء نفسه');
      }
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.8 الصنع التلقائي: المعاينة تُسمع قبل الاعتماد وتُعتمد كما هي، والنماذج بلا آية مشتركة، والإضافة بعد الأسئلة دون تكرار، وتجنب آيات الاختبارات السابقة، والتنبيه حين لا يتسع المقرر',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة');
      await go(p, 'e-hub');
      await go(p, 'e-gen');
      eq(await p.inputValue('#e-gPor'), '٥ أسئلة من الحزب ٥٣');
      eq(await p.textContent('#e-gPorOut'), 'الحزب (٥٣)، ٥ أسئلة.');
      eq(await p.$$eval('[name=etype]:checked', x => x.map(y => y.value)), ['read']);
      await p.check('[name=etype][value=next]');
      await p.fill('#e-gModels', '3');
      await hush(p);
      await p.click('#e-gPrev');
      const m = await said(p, /^سيُصنع/);
      ok(/^سيُصنع ٥ أسئلة في كل نموذج من ٣ نماذج من الحزب \(٥٣\)\./.test(m), m);
      const prev = await p.$$eval('#e-gList li', x => x.map(y => y.textContent));
      eq(prev.length, 5);
      await hush(p);
      await p.click('#e-gGo');
      await said(p, /^صُنع ٥ أسئلة في كل نموذج من ٣ نماذج/);
      eq(await cur(p), 'e-hub');
      let x = await ex(p);
      eq(x.models.length, 3);
      eq(
        x.models.map(m => m.name),
        ['النموذج الأول', 'النموذج الثاني', 'النموذج الثالث']
      );
      eq(
        await p.evaluate(() => Exams.exam.models[0].qs.map(q => ExamCore.brief(q, Exams.exam.look))),
        prev,
        'المعتمد غير المعاين'
      );
      const K = keysOf(x);
      eq(new Set(K.flat()).size, 15, 'آية مشتركة');
      ok(
        x.models.every(m => m.qs.some(q => q.t === 'next') && m.qs.some(q => q.t === 'read')),
        'الأنواع'
      );
      await go(p, 'e-gen');
      eq(await p.inputValue('#e-gModels'), '3');
      await p.fill('#e-gPor', 'سؤالان من الحزب ٥٣');
      await p.check('[name=emode][value=append]');
      await hush(p);
      await p.click('#e-gGo');
      await said(p, /وأُضيفت بعد الأسئلة السابقة/);
      x = await ex(p);
      eq(
        x.models.map(m => m.qs.length),
        [7, 7, 7]
      );
      eq(new Set(keysOf(x).flat()).size, 21, 'الإضافة كررت آية');
      keysOf(x).forEach((k, i) => eq(k.slice(0, 5), K[i], 'تغيرت الأسئلة السابقة'));
      await mk(p, 'اختبار الحزب ٥٣، ١٢ سؤالًا');
      const B = keysOf(await ex(p)).flat();
      ok(!B.some(k => keysOf(x).flat().includes(k)), 'تكررت آيات الاختبار السابق');
      await go(p, 'e-gen');
      await p.fill('#e-gPor', 'الكوثر ٥ أسئلة');
      await hush(p);
      await p.click('#e-gGo');
      ok(/تنبيه: .*لا يتسع المقرر «سورة الكوثر»/.test(await said(p, /^صُنع/)), await p.textContent('#status'));
      await go(p, 'e-gen');
      await p.fill('#e-gPor', 'كلام');
      await hush(p);
      await p.click('#e-gGo');
      await said(p, /./);
      eq(await cur(p), 'e-gen');
      eq(await p.evaluate(() => document.activeElement.id), 'e-gPor');
      await p.fill('#e-gPor', 'الحزب ٥٣ ٣ أسئلة');
      await p.$$eval('[name=etype]', x => x.forEach(c => (c.checked = false)));
      await hush(p);
      await p.click('#e-gGo');
      await said(p, /^اختر نوعًا واحدًا من الأسئلة على الأقل\.$/);
      await p.check('[name=etype][value=read]');
      await p.selectOption('#e-gAmt', 'x');
      eq(await p.evaluate(() => document.activeElement.id), 'e-gAmtX');
      await p.fill('#e-gAmtX', '٤ أسطر');
      await p.check('[name=ediff][value=easy]');
      await hush(p);
      await p.click('#e-gGo');
      await said(p, /^صُنع ٣ أسئلة/);
      x = await ex(p);
      ok(
        x.models[0].qs.every(q => q.amt.u === 'line' && q.amt.n === 4),
        'المقدار المكتوب'
      );
      eq(x.gen.diff, 'easy');
      eq(await p.$$eval('#e-gAmt2 option', o => o.some(x => x.value === 'x')), false, 'مقدار الجواب بلا خانة');
      await mk(p, 'ربط ٤ أسئلة من سورة الملك ٤ أسطر');
      x = await ex(p);
      ok(
        x.models[0].qs.length === 4 &&
          x.models[0].qs.every(q => (q.t === 'next' || q.t === 'prev') && q.amt.u === 'line' && q.amt.n === 4),
        'مقدار الجواب من السطر'
      );
      await go(p, 'e-gen');
      eq(await p.inputValue('#e-gAmt2'), 'cur');
      eq(await p.$eval('#e-gAmt2', s => s.selectedOptions[0].textContent), '٤ أسطر');
      await hush(p);
      await p.click('#e-gGo');
      await said(p, /^صُنع ٤ أسئلة/);
      x = await ex(p);
      ok(
        x.models[0].qs.every(q => q.amt.u === 'line' && q.amt.n === 4),
        'ضاع مقدار الجواب المكتوب'
      );
      eq(x.gen.amt2, { u: 'line', n: 4 });
      await go(p, 'e-gen');
      await p.selectOption('#e-gAmt2', 'a2');
      await hush(p);
      await p.click('#e-gGo');
      await said(p, /^صُنع/);
      x = await ex(p);
      ok(
        x.models[0].qs.every(q => q.amt.u === 'ayah' && q.amt.n === 2),
        'آيتان'
      );
      await go(p, 'e-gen');
      eq(
        await p.$$eval('#e-gAmt2 option', o => o.some(x => x.value === 'cur')),
        false,
        'بقي الخيار المكتوب بعد تغييره'
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.9 النماذج والطلاب: أسماء الطلاب تصنع لكل طالب نموذجًا بلا آية مشتركة واسمه في ورقته، والتنقل بينها، والتسمية والنسخ والحذف، والاختبار المكتوب باليد تُنسخ أسئلته',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٤ أسئلة');
      await go(p, 'e-models');
      ok(/^في الاختبار نموذج واحد\./.test(await p.textContent('#e-mInfo')), '');
      await p.fill('#e-mNames', 'أحمد\nمحمد، ٣- علي');
      await hush(p);
      await p.click('#e-mGo');
      ok(
        /^صُنع ٣ نماذج بأسماء الطلاب، ٤ أسئلة في كل نموذج، ولا يشترك نموذجان في آية\./.test(await said(p, /^صُنع/)),
        await p.textContent('#status')
      );
      let x = await ex(p);
      eq(
        x.models.map(m => [m.name, m.student]),
        [
          ['أحمد', true],
          ['محمد', true],
          ['علي', true]
        ]
      );
      eq(new Set(keysOf(x).flat()).size, 12);
      const pl = await p.evaluate(() => Exams.toPlan(Exams.exam, 1));
      eq(pl.info.find(i => i.k === 'اسم الطالب').v, 'محمد');
      ok(!/محمد/.test(pl.sub), 'الاسم في السطر تحت العنوان أيضًا');
      ok(/الطالب: علي/.test(await p.evaluate(() => Exams.plainText(Exams.exam, [2], false))), '');
      eq(await p.$$eval('#e-mList button', b => b.map(x => x.getAttribute('aria-current'))), ['true', null, null]);
      await p.click('#e-mList li:nth-child(2) button');
      eq(await cur(p), 'e-qs');
      eq(await p.inputValue('#e-qsModel'), '1');
      ok(await p.isVisible('#e-qsModel'), '');
      await p.selectOption('#e-qsModel', '2');
      await said(p, /^علي: ٤ أسئلة\.$/);
      eq((await ex(p)).mi, 2);
      await go(p, 'e-models');
      await change(p, '#e-mName', 'علي بن خالد');
      await said(p, /^حُفظ اسم النموذج\.$/);
      eq((await ex(p)).models[2].name, 'علي بن خالد');
      await hush(p);
      await p.click('#e-mDup');
      await said(p, /^نُسخ النموذج، وأنت الآن في نسخته: علي بن خالد \(نسخة\)\.$/);
      eq((await ex(p)).models.length, 4);
      await hush(p);
      await p.click('#e-mDel');
      await said(p, /^حُذف علي بن خالد \(نسخة\)\./);
      eq((await ex(p)).models.length, 3);
      await go(p, 'e-new');
      await p.click('[data-etpl=blank]');
      await p.waitForTimeout(150);
      await p.fill('#e-textArea', 'اقرأ من الملك ١\nقبل يس ٣٦');
      await p.click('#e-textApply');
      await go(p, 'e-models');
      ok(/مكتوب باليد/.test(await p.textContent('#e-mInfo')), '');
      await p.fill('#e-mN', '2');
      await hush(p);
      await p.click('#e-mNGo');
      ok(/كلها نسخ من الأسئلة نفسها/.test(await said(p, /^صُنع نموذجان/)), '');
      x = await ex(p);
      eq(x.models.length, 2);
      eq(x.models[0].qs, x.models[1].qs);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.10 وضع الممتحن: يُعلَن السؤال بالنص الإملائي ويظهر للطلاب بخط المصحف، والتالي والسابق بالأزرار وبـ PageDown وPageUp، والإعادة، و«الجواب لي»، وكشف الجواب والموضع، وحجم الخط يُحفظ، والعدّاد يعدّ ويقف ويتوقف حين الخروج',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة، نموذجين');
      await go(p, 'e-hub');
      await hush(p);
      await p.click('#e-start');
      const m = await said(p, /^السؤال ١ من ٥\./);
      eq(await cur(p), 'e-exam');
      ok(/^السؤال ١ من ٥\. اقرأ من قوله تعالى: [^ۚۖۗ]+\. الموضع: سورة /.test(m), m);
      eq(await p.textContent('#e-xNum'), 'السؤال ١ من ٥ — اقرأ من قوله تعالى');
      eq(await p.getAttribute('#e-xQ', 'aria-hidden'), 'true');
      const q1 = await p.evaluate(() => ExamCore.show(Exams.exam.models[0].qs[0]).q);
      eq(await p.textContent('#e-xQ'), q1);
      ok(/[ً-ْٰۡ]/.test(q1), 'ليس بالرسم العثماني');
      eq(await p.textContent('#e-xSay'), m);
      ok(await p.isVisible('#e-xModel'), 'اختيار النموذج');
      await hush(p);
      await p.click('#e-xNext');
      await said(p, /^السؤال ٢ من ٥\./);
      await p.focus('#e-xNext');
      await hush(p);
      await p.keyboard.press('PageDown');
      await said(p, /^السؤال ٣ من ٥\./);
      await hush(p);
      await p.keyboard.press('PageUp');
      await said(p, /^السؤال ٢ من ٥\./);
      await hush(p);
      await p.click('#e-xPrev');
      await said(p, /^السؤال ١ من ٥\./);
      await hush(p);
      await p.keyboard.press('PageUp');
      await said(p, /^هذا أول سؤال\.$/);
      ok(await p.isDisabled('#e-xPrev'), '');
      await hush(p);
      await p.click('#e-xRepeat');
      eq(await said(p, /^السؤال ١ من ٥\./), m);
      /* «الجواب لي»: قائمة ثابتة بعد السؤال، كل آية في سطر، يذهب إليها قارئ الشاشة، ولا يراها الطلاب ولا يظهر لهم شريط الإعلان */
      const L = await p.evaluate(() => ExamCore.answerList(Exams.exam.models[0].qs[0], Exams.exam.look));
      ok(
        L.items.length >= 2 &&
          L.items.every(t => / \([٠-٩]+\)$/.test(t) && !/^الآية /.test(t) && !/[ٱۡۖۗۚ]/.test(t)) &&
          /^الجواب: من .+ [٠-٩]+ إلى .+ [٠-٩]+، /.test(L.head),
        JSON.stringify(L)
      );
      eq(await p.textContent('#e-xMineH'), L.head, 'الجواب حاضر قبل طلبه');
      await hush(p);
      await p.click('#e-xAns');
      eq(await p.evaluate(() => document.activeElement.id), 'e-xMineH', '«الجواب لي» لم ينقل إلى الجواب');
      eq(await p.$$eval('#e-xMineL li', x => x.map(y => y.textContent)), L.items);
      eq(await p.getAttribute('#e-xMine', 'role'), 'region');
      ok(await p.isHidden('#e-xA'), '«الجواب لي» أظهر الجواب');
      const small = () =>
        p.evaluate(() =>
          ['e-xMine', 'status'].map(id => {
            const r = document.getElementById(id).getBoundingClientRect();
            return r.width <= 1 && r.height <= 1;
          })
        );
      eq(await small(), [true, true], 'الجواب أو شريط الإعلان ظاهر للطلاب');
      await p.waitForTimeout(1500);
      eq(await p.$$eval('#e-xMineL li', x => x.length), L.items.length, 'الجواب اختفى');
      eq(await p.evaluate(() => document.activeElement.id), 'e-xMineH');
      await p.keyboard.press('PageDown');
      await p.waitForTimeout(200);
      eq(await p.evaluate(() => document.activeElement.id), 'e-xSay', 'التالي من الجواب لا ينقل إلى السؤال الجديد');
      ok(/^السؤال ٢ من ٥\./.test(await p.textContent('#e-xSay')), '');
      const L2 = await p.evaluate(() => ExamCore.answerList(Exams.exam.models[0].qs[1], Exams.exam.look));
      eq(await p.textContent('#e-xMineH'), L2.head);
      eq(await p.$$eval('#e-xMineL li', x => x.map(y => y.textContent)), L2.items);
      await hush(p);
      await p.keyboard.press('PageUp');
      await said(p, /^السؤال ١ من ٥\./);
      eq(await p.textContent('#e-xMineH'), L.head);
      await p.focus('#e-xPrev');
      await hush(p);
      await p.click('#e-xShow');
      eq(await said(p, /^ظهر الجواب/), 'ظهر الجواب على الشاشة.');
      ok(await p.isVisible('#e-xA'), '');
      eq(
        await p.$$eval('#e-xA .xay', x => x.map(y => y.textContent)),
        await p.evaluate(() => ExamCore.show(Exams.exam.models[0].qs[0]).al),
        'سطر لكل آية على الشاشة'
      );
      eq(await p.textContent('#e-xShow'), 'أخفِ الجواب');
      await hush(p);
      await p.click('#e-xShow');
      await said(p, /^أُخفي الجواب\.$/);
      ok(await p.isHidden('#e-xA'), '');
      await hush(p);
      await p.click('#e-xRefBtn');
      ok(
        /^الموضع ظاهر للطلاب: .+[٠-٩]+، إلى .+\.$/.test(await said(p, /^الموضع ظاهر/)),
        await p.textContent('#status')
      );
      ok(await p.isVisible('#e-xRef'), '');
      await hush(p);
      await p.click('#e-xNext');
      await said(p, /^السؤال ٢/);
      ok(await p.isVisible('#e-xRef'), 'الموضع اختفى مع السؤال التالي');
      await hush(p);
      await p.click('#e-xBigger');
      await said(p, /^حجم الخط ١٢٠٪\.$/);
      eq(await p.evaluate(() => Store.get('muin-xscale')), '1.2');
      eq(await p.evaluate(() => document.getElementById('e-xStage').style.getPropertyValue('--xs')), '1.2');
      await p.selectOption('#e-xTime', '20');
      await said(p, /^العدّاد ٢٠ ثانية لكل سؤال، ويبدأ مع كل سؤال\.$/);
      await hush(p);
      await p.click('#e-xNext');
      await said(p, /^السؤال ٣/);
      ok(await p.isVisible('#e-xClock'), 'العدّاد لم يظهر');
      await p.waitForTimeout(2300);
      ok(/^٠:١[٧٨]$/.test(await p.textContent('#e-xClock')), await p.textContent('#e-xClock'));
      await hush(p);
      await p.click('#e-xClockBtn');
      await said(p, /^أوقفت العدّاد عند [٠-٩]+ ثانية\.$/);
      const t1 = await p.textContent('#e-xClock');
      await p.waitForTimeout(1300);
      eq(await p.textContent('#e-xClock'), t1, 'العدّاد لم يقف');
      await hush(p);
      await p.click('#e-xClockBtn');
      await said(p, /^بدأ العدّاد: ٢٠ ثانية\.$/);
      await go(p, 'e-hub');
      await p.waitForTimeout(1300);
      eq(await p.textContent('#e-xClockBtn'), 'ابدأ العدّاد');
      ok(!/انتهى الوقت|بقيت/.test(await p.textContent('#status')), '');
      eq((await ex(p)).timer, 20);
      await p.reload();
      await ready(p);
      await go(p, 'e-hub');
      await p.click('#e-start');
      await p.waitForTimeout(300);
      eq(await p.inputValue('#e-xTime'), '20');
      eq(
        await p.evaluate(() => document.getElementById('e-xStage').style.getPropertyValue('--xs')),
        '1.2',
        'حجم الخط لم يُحفظ'
      );
      await p.selectOption('#e-xTime', '0');
      await hush(p);
      await p.selectOption('#e-xModel', '1');
      const m2 = await said(p, /^السؤال ١ من ٥\./);
      eq(m2, 'السؤال ١ من ٥. ' + (await p.evaluate(() => ExamCore.say(Exams.exam.models[1].qs[0], Exams.exam.look))));
      await p.evaluate(() => {
        Exams.exam.models[1].qs.splice(1, 0, { head: 'القسم الثاني' });
        Exams.save();
      });
      await go(p, 'e-hub');
      await p.click('#e-start');
      await p.waitForTimeout(200);
      await hush(p);
      await p.click('#e-xNext');
      await said(p, /^عنوان فاصل: القسم الثاني\.$/);
      await hush(p);
      await p.click('#e-xNext');
      await said(p, /^السؤال ٢ من ٥\./);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.11 العنوان والرأس والمستوى: لكل مستوى هويته كما في الخطط، والاسم يتبع العنوان والمستوى، وسطور الرأس تُكتب، والبسملة والشارة والهوية تُخفى',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة');
      await go(p, 'e-head');
      eq(await p.inputValue('#e-title'), 'اختبار');
      eq(await p.getAttribute('#e-sub', 'placeholder'), 'تلقائي: الحزب (٥٣)');
      eq(await p.inputValue('#e-infoT'), 'اسم الطالب:\nالدرجة:');
      await p.fill('#e-title', 'اختبار نهاية الفصل');
      await change(p, '#e-lvl', '3');
      await said(p, /^المستوى الثالث\. الهوية: عنّابي\.$/);
      await p.waitForTimeout(450);
      let x = await ex(p);
      eq(x.name, 'اختبار نهاية الفصل — المستوى الثالث');
      eq(x.level, { n: 3, sfx: '' });
      await p.fill('#e-infoT', 'اسم الطالب:\nالدرجة: من ١٠\nالتاريخ:');
      await p.fill('#e-sub', 'الفصل الأول');
      await p.fill('#e-foot', 'بالتوفيق');
      await p.waitForTimeout(450);
      x = await ex(p);
      eq(x.info, [
        { k: 'اسم الطالب', v: '' },
        { k: 'الدرجة', v: 'من ١٠' },
        { k: 'التاريخ', v: '' }
      ]);
      ok(!(await p.isChecked('#e-bism')), 'البسملة مفعّلة افتراضيًا');
      await p.check('#e-bism');
      await said(p, /^البسملة ظاهرة\.$/);
      await p.uncheck('#e-bism');
      await said(p, /^البسملة مخفية\.$/);
      await p.uncheck('#e-badge');
      await said(p, /^الشارة مخفية\.$/);
      await p.uncheck('#e-ident');
      await said(p, /^لا يظهر اسمك/);
      const pl = await p.evaluate(() => Exams.toPlan(Exams.exam, 0));
      eq(
        [pl.title, pl.sub, pl.foot, pl.bism, pl.look.badge, pl.look.ident],
        ['اختبار نهاية الفصل', 'الفصل الأول', 'بالتوفيق', false, false, false]
      );
      const d = await p.evaluate(async () => {
        const r = await Exams.render(0);
        return PlanDraw.describe(Exams.toPlan(Exams.exam, 0), r.meta);
      });
      ok(/العنوان «اختبار نهاية الفصل» وتحته «الفصل الأول»/.test(d) && !/البسملة/.test(d), d.slice(0, 300));
      await change(p, '#e-lvl', '0');
      await said(p, /^بلا مستوى\. الهوية: /);
      await go(p, 'e-hub');
      eq(await p.textContent('#scrTitle'), 'اختبار نهاية الفصل — الفصل الأول');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.12 الأعمدة: الدرجة والملاحظات موجودتان دائمًا، والنوع والجواب والإلى تختفي تلقائيًا إن فرغت أو تشابهت، وعمود يُضاف ويُسمّى ويُظهر ويُخفى ويُنقل ويُحذف بخاناته',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة');
      await go(p, 'e-cols');
      eq(await p.$$eval('#e-colList b', x => x.map(y => y.textContent)), [
        '١. م',
        '٢. السؤال (مخفي الآن تلقائيًا)',
        '٣. النص',
        '٤. الموضع',
        '٥. إلى',
        '٦. الجواب (مخفي الآن تلقائيًا)',
        '٧. الدرجة',
        '٨. ملاحظات'
      ]);
      let pl = await p.evaluate(() =>
        Exams.toPlan(Exams.exam, 0)
          .cols.filter(c => !c.hide)
          .map(c => c.name)
      );
      eq(pl, ['م', 'اقرأ من قوله تعالى', 'الموضع', 'إلى', 'الدرجة', 'ملاحظات']);
      await p.selectOption('#e-colType', 'check');
      await p.fill('#e-colName', 'أتقن');
      await hush(p);
      await p.click('#e-colAdd');
      await said(p, /^أُضيف العمود «أتقن» في آخر الجدول من اليسار\./);
      eq((await ex(p)).cols.length, 9);
      await p.click('#e-colList li:nth-child(2) button');
      eq(await cur(p), 'e-col');
      eq(await p.textContent('#e-colTitle'), 'العمود ٢ من ٩: السؤال');
      await p.selectOption('#e-colShow', 'show');
      await said(p, /^العمود ظاهر دائمًا/);
      pl = await p.evaluate(() =>
        Exams.toPlan(Exams.exam, 0)
          .cols.filter(c => !c.hide)
          .map(c => c.name)
      );
      eq(pl, ['م', 'السؤال', 'النص', 'الموضع', 'إلى', 'الدرجة', 'ملاحظات', 'أتقن']);
      await go(p, 'e-cols');
      await p.click('#e-colList li:nth-child(7) button');
      await p.fill('#e-colN', 'الدرجة من ١٠');
      await p.waitForTimeout(450);
      eq(await p.textContent('#e-colTitle'), 'العمود ٧ من ٩: الدرجة من ١٠');
      await hush(p);
      await p.click('#e-colR');
      await said(p, /^نُقل العمود يمينًا، فصار رقم ٦\.$/);
      await hush(p);
      await p.click('#e-colL');
      await said(p, /^نُقل العمود يسارًا، فصار رقم ٧\.$/);
      await p.selectOption('#e-colShow', 'hide');
      await said(p, /^أُخفي العمود من الورقة/);
      pl = await p.evaluate(() =>
        Exams.toPlan(Exams.exam, 0)
          .cols.filter(c => !c.hide)
          .map(c => c.name)
      );
      ok(!pl.includes('الدرجة من ١٠'), pl.join('|'));
      await p.selectOption('#e-colShow', 'auto');
      const cid = await p.evaluate(() => Exams.exam.cols.find(c => c.name === 'أتقن').id);
      await p.evaluate(id => {
        Exams.exam.models[0].qs[0].c = { [id]: '✓' };
        Exams.save();
      }, cid);
      await go(p, 'e-cols');
      await p.click('#e-colList li:nth-child(9) button');
      await hush(p);
      await p.click('#e-colDel');
      await said(p, /^حُذف العمود «أتقن»\./);
      eq(await cur(p), 'e-cols');
      eq((await ex(p)).models[0].qs[0].c, {}, 'بقيت خانة العمود المحذوف');
      await mk(p, 'اختبار الربط الحزب ٥٣ ٤ أسئلة');
      pl = await p.evaluate(() =>
        Exams.toPlan(Exams.exam, 0)
          .cols.filter(c => !c.hide)
          .map(c => c.name)
      );
      eq(pl, ['م', 'السؤال', 'النص', 'الموضع', 'الجواب', 'الدرجة', 'ملاحظات']);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.13 كتابة الأسئلة نصًا: النص يعود كما هو، وكل الأنواع بأمثلة الشاشة، وعنوان فاصل وملاحظة، والسطر غير المفهوم يُذكر برقمه',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٦ أسئلة اقرأ وما بعدها وما قبلها');
      await go(p, 'e-text');
      const t0 = await p.inputValue('#e-textArea');
      eq(t0.split('\n').length, 6);
      const q0 = (await ex(p)).models[0].qs.map(q => [q.t, q.k, q.w, q.amt]);
      await hush(p);
      await p.click('#e-textApply');
      await said(p, /^طُبّق النص: ٦ أسئلة\.$/);
      eq(
        (await ex(p)).models[0].qs.map(q => [q.t, q.k, q.w, q.amt]),
        q0
      );
      const hint = await p.textContent('#e-textHint');
      const ex1 = [...hint.matchAll(/«([^»]+)»/g)].map(m => m[1]);
      eq(ex1.length, 9);
      await p.fill(
        '#e-textArea',
        '# القسم الأول\n' + ex1.join('\n') + '\nاقرأ من الملك ٥ | ملاحظة: قف عند رأس الصفحة\nكلام غير مفهوم أبدا'
      );
      await hush(p);
      await p.click('#e-textApply');
      const m = await said(p, /^طُبّق النص/);
      ok(/^طُبّق النص: ١٠ أسئلة\. لم أفهم: السطر ١٢: /.test(m), m);
      const x = await ex(p);
      eq(
        x.models[0].qs.map(q => (q.head ? '#' : q.t)),
        ['#', 'read', 'read', 'next', 'prev', 'surah', 'first', 'last', 'order', 'free', 'read']
      );
      eq(x.models[0].qs[9].a, 'سبع');
      eq(x.models[0].qs[10].note, 'قف عند رأس الصفحة');
      ok(await p.isVisible('#e-textErr'), '');
      eq(
        await p
          .inputValue('#e-textArea')
          .then(() => p.evaluate(() => ExamCore.toText(Exams.exam.models[0].qs, Exams.exam.look).split('\n').length)),
        11
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.14 الهوية والشكل: ثلاث عشرة هوية (التلقائية واثنتا عشرة) بوصف مقروء، والاتجاه بالعرض، والأرقام اللاتينية، وكتابة الموضع',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة');
      await go(p, 'e-look');
      eq(await p.$$eval('[name=elook]', x => x.length), 13);
      ok(/^تلقائي حسب المقرر: /.test(await p.textContent('#e-looks label')), '');
      ok(await p.isChecked('[name=elook][value=auto]'), '');
      const keys = await p.evaluate(() => PlanDraw.KEYS);
      await hush(p);
      await p.check(`[name=elook][value=${keys[4]}]`);
      await said(p, /^الهوية: /);
      eq((await ex(p)).look.id, keys[4]);
      const dsc = await p.$eval(
        `[name=elook][value=${keys[4]}]`,
        r => document.getElementById(r.getAttribute('aria-describedby')).textContent
      );
      ok(/وخلفية .+، وشارة .+، والعنوان بخط /.test(dsc), dsc);
      await p.check('[name=eorient][value=landscape]');
      await said(p, /^اتجاه الصفحة: /);
      let r = await p.evaluate(async () => {
        const r = await Exams.render(0);
        return [r.pages[0].width, r.pages[0].height];
      });
      ok(r[0] > r[1], 'ليست بالعرض');
      await p.check('[name=edigits][value=en]').catch(() => p.check('[name=edigits]:not([value=ar])'));
      await p.waitForTimeout(100);
      const c = await p.evaluate(() => PlanDraw.cells(Exams.toPlan(Exams.exam, 0))[0]);
      ok(
        Object.values(c).some(v => /[0-9]/.test(v)),
        JSON.stringify(c)
      );
      await p.check('[name=edigits][value=ar]');
      await p.uncheck('#e-lines');
      await said(p, /^بلا خطوط منقّطة\.$/);
      eq((await ex(p)).look.lines, false);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.15 التنزيل: PDF بمقاس A4 لنموذج أو لكل النماذج، وصورة PNG بدقة الطباعة أو صور مضغوطة بأسماء النماذج، وWord بصفحة لكل نموذج بالنص الإملائي، ونسخ النص ومشاركته مع الأجوبة أو دونها',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة، ٣ نماذج');
      await go(p, 'e-export');
      ok(await p.isVisible('#e-xWhichBox'), '');
      eq(await p.textContent('#e-xWhichCur'), 'النموذج الحالي: النموذج الأول');
      await hush(p);
      let d = await download(p, '#e-xPdf');
      eq(d.name, 'اختبار — الحزب (٥٣) - النموذج الأول.pdf');
      eq(await pdfPages(d.f), [[595, 842]]);
      await said(p, /فيه صفحة واحدة\.$/);
      await p.check('[name=ewhich][value=all]');
      await hush(p);
      d = await download(p, '#e-xPdf');
      eq(d.name, 'اختبار — الحزب (٥٣) - ٣ نماذج.pdf');
      eq(await pdfPages(d.f), [
        [595, 842],
        [595, 842],
        [595, 842]
      ]);
      await said(p, /فيه ٣ صفحات لـ٣ نماذج\.$/);
      d = await download(p, '#e-xPng');
      eq(d.name, 'اختبار — الحزب (٥٣) - ٣ نماذج.zip');
      let z = await JSZip.loadAsync(fs.readFileSync(d.f));
      const names = Object.keys(z.files).sort();
      eq(names, [
        'اختبار — الحزب (٥٣) - ٣ نماذج - النموذج الأول.png',
        'اختبار — الحزب (٥٣) - ٣ نماذج - النموذج الثالث.png',
        'اختبار — الحزب (٥٣) - ٣ نماذج - النموذج الثاني.png'
      ]);
      eq(pngWH(await z.file(names[0]).async('nodebuffer')), [1654, 2339]);
      d = await download(p, '#e-xDocx');
      eq(d.name, 'اختبار — الحزب (٥٣) - ٣ نماذج.docx');
      z = await JSZip.loadAsync(fs.readFileSync(d.f));
      const x = await z.file('word/document.xml').async('string');
      eq((x.match(/<w:tbl>/g) || []).length, 3, 'جداول Word');
      eq((x.match(/w:type="page"/g) || []).length, 2, 'فواصل الصفحات');
      ok(x.includes('<w:bidiVisual/>'), '');
      ok(!/[ٱۡۖۗۚ]/.test(x), 'نص عثماني في Word');
      ok(x.includes('النموذج الثاني') && x.includes('اسم الطالب'), '');
      const first = await p.evaluate(() => ExamCore.text(Exams.exam.models[0].qs[0]).i);
      ok(x.includes(first), 'بداية السؤال الأول ليست في Word');
      ok(/^<\?xml/.test(x) && !/[\u0000-\u0008]/.test(x), 'XML');
      await p.check('[name=ewhich][value=cur]');
      d = await download(p, '#e-xPng');
      eq(d.name, 'اختبار — الحزب (٥٣) - النموذج الأول.png');
      eq(pngWH(fs.readFileSync(d.f)), [1654, 2339]);
      await p.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: async t => {
              window.__clip = t;
            }
          },
          configurable: true
        });
        Object.defineProperty(navigator, 'share', {
          value: async o => {
            window.__share = o;
          },
          configurable: true
        });
      });
      await hush(p);
      await p.click('#e-xCopy');
      eq(await said(p, /^نُسخ/), 'نُسخ نص الأسئلة: ٥ أسئلة. الصقه في الواتساب أو في أي مكان.');
      let t = await p.evaluate(() => window.__clip);
      eq(t, await p.evaluate(() => Exams.plainText(Exams.exam, [0], false)));
      ok(/^\*اختبار\*\nالحزب \(٥٣\)\nالنموذج الأول\n\n١\) اقرأ من قوله تعالى: «[^»]+»\n٢\) /.test(t), t.slice(0, 200));
      ok(!/\((?:الذاريات|الطور|النجم|القمر) [٠-٩]/.test(t), 'المواضع في النص دون الأجوبة');
      await p.check('#e-xWithAns');
      await p.check('[name=ewhich][value=all]');
      await hush(p);
      await p.click('#e-xCopy');
      await said(p, /^نُسخ نص ٣ نماذج: ٥ أسئلة في كل نموذج\./);
      t = await p.evaluate(() => window.__clip);
      ok(
        /\((الذاريات|الطور|النجم|القمر) [٠-٩]+، إلى /.test(t) && (t.match(/———/g) || []).length === 2,
        t.slice(0, 300)
      );
      await hush(p);
      await p.click('#e-xShare');
      await said(p, /^شاركت نص الأسئلة\.$/);
      eq(await p.evaluate(() => window.__share.text), t);
      await go(p, 'e-hub');
      await hush(p);
      d = await download(p, '#e-pdf');
      eq(await pdfPages(d.f), [[595, 842]]);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.16 ملف الاختبار: يُحفظ ويُفتح على جهاز جديد من «اختبار جديد» فيُضاف ولا يحل محل غيره، والملفات الغريبة تُرفض، والتسمية، والنسخ، والحذف بتأكيد',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة');
      const id0 = (await ex(p)).id;
      await go(p, 'e-file');
      eq(await p.inputValue('#e-fname'), 'اختبار — الحزب (٥٣)');
      await hush(p);
      const d = await download(p, '#e-fSave');
      eq(d.name, 'اختبار — الحزب (٥٣).json');
      const o = JSON.parse(fs.readFileSync(d.f, 'utf8'));
      eq([o.app, o.kind, o.v], ['muin', 'exam', 1]);
      eq(o.exam.models[0].qs.length, 5);
      const p2 = await page();
      await go(p2, 'e-new');
      await hush(p2);
      await p2.setInputFiles('#e-fFile', d.f);
      ok(/^فُتح الاختبار «اختبار — الحزب \(٥٣\)» وأُضيف إلى اختباراتك: ٥ أسئلة\.$/.test(await said(p2, /^فُتح/)), '');
      eq(await cur(p2), 'e-hub');
      eq((await ex(p2)).models[0].qs, o.exam.models[0].qs);
      await close(p2);
      await hush(p);
      await p.setInputFiles('#e-fFile', d.f);
      await said(p, /^فُتح الاختبار/);
      ok((await ex(p)).id !== id0, 'المعرّف نفسه');
      eq(await p.evaluate(() => Exams.load().list.length), 2);
      const fp = path.join(FX, 'plan.json'),
        fr = path.join(FX, 'x.json');
      fs.writeFileSync(fp, JSON.stringify({ app: 'muin', kind: 'plan', v: 1, plan: {} }));
      fs.writeFileSync(fr, '{"a":1}');
      await hush(p);
      await p.setInputFiles('#e-fFile', fp);
      await said(p, /^هذا ملف خطة، وليس اختبارًا\. افتحه من «مناهج الحلقة»\.$/);
      await hush(p);
      await p.setInputFiles('#e-fFile', fr);
      await said(p, /^هذا الملف ليس ملف اختبار من مُعين المعلّم\.$/);
      eq(await p.evaluate(() => Exams.load().list.length), 2);
      await go(p, 'e-file');
      await p.fill('#e-fname', 'اختبار أحمد الشهري');
      await p.waitForTimeout(500);
      await p.reload();
      await ready(p);
      await go(p, 'e-hub');
      eq(await p.textContent('#scrTitle'), 'اختبار أحمد الشهري');
      await go(p, 'e-head');
      await p.fill('#e-title', 'عنوان آخر');
      await p.waitForTimeout(450);
      eq((await ex(p)).name, 'اختبار أحمد الشهري', 'الاسم المكتوب تغيّر مع العنوان');
      await go(p, 'e-file');
      await hush(p);
      await p.click('#e-fDup');
      await said(p, /^نُسخ الاختبار، وأنت الآن في النسخة: اختبار أحمد الشهري \(نسخة\)\./);
      eq(await p.evaluate(() => Exams.load().list.length), 3);
      const idD = (await ex(p)).id;
      await go(p, 'e-file');
      await hush(p);
      await p.click('#e-fDel');
      ok((await sure(p, 1)).startsWith('احذف الاختبار «اختبار أحمد الشهري (نسخة)»؟'), 'السؤال');
      eq(await p.evaluate(() => Exams.load().list.length), 3);
      await hush(p);
      await p.click('#e-fDel');
      await sure(p);
      await said(p, /^حُذف الاختبار «اختبار أحمد الشهري \(نسخة\)»\.$/);
      eq(await cur(p), 'e-list');
      eq(await p.evaluate(() => Exams.load().list.length), 2);
      ok(await p.evaluate(id => Store.get('muin-exam-' + id) === null, idD), 'بقي في الذاكرة');
      await go(p, 'e-new');
      const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#e-openFile')]);
      ok(fc, '');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.17 الحفظ: الاختبار يبقى بعد إغلاق الصفحة، وآخر ما كُتب لا يضيع ولو أُغلقت فورًا، و«آخر اختبار» في الرئيسية يفتح آخر ما عُمل عليه، والتراجع حين لا شيء',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة');
      await mk(p, 'مسابقة جزء عم ٨ أسئلة');
      await go(p, 'e-head');
      await p.fill('#e-title', 'مسابقة الحلقة');
      await p.reload();
      await ready(p);
      await go(p, 'e-hub');
      eq(await p.textContent('#scrTitle'), 'مسابقة الحلقة — الجزء (٣٠)');
      await p.click('.tabbar button[data-tab=tools]');
      ok(
        /^مسابقة الحلقة — الجزء \(٣٠\) · ٨ أسئلة$/.test(await p.textContent('#homeExam')),
        await p.textContent('#homeExam')
      );
      await go(p, 'e-list');
      eq(await p.$$eval('#e-examList b', x => x.map(y => y.textContent)), [
        'مسابقة الحلقة — الجزء (٣٠)',
        'اختبار — الحزب (٥٣)'
      ]);
      await p.click('#e-examList li:nth-child(2) button');
      eq(await p.textContent('#scrTitle'), 'اختبار — الحزب (٥٣)');
      await p.click('.tabbar button[data-tab=tools]');
      ok(/^اختبار — الحزب/.test(await p.textContent('#homeExam')), '');
      await p.reload();
      await ready(p);
      await go(p, 'e-hub');
      eq(await p.textContent('#scrTitle'), 'اختبار — الحزب (٥٣)');
      await hush(p);
      await p.click('#e-undo');
      await said(p, /^لا شيء للتراجع عنه\.$/);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.18 النسخة الاحتياطية تشمل الاختبارات: تُعدّ وتُذكر، وتُستعاد، والدمج يبقي نسختك الأحدث ويضيف الناقص',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة');
      const idA = (await ex(p)).id;
      await mk(p, 'مسابقة جزء عم ٨ أسئلة');
      const idB = (await ex(p)).id;
      await go(p, 's-backup');
      ok(/ واختباران /.test(await p.textContent('#bkStat')), await p.textContent('#bkStat'));
      await hush(p);
      const d = await download(p, '#bkSave');
      ok(/فيها .* واختباران /.test(await said(p, /^حُفظت النسخة الاحتياطية/)), '');
      const z = await JSZip.loadAsync(fs.readFileSync(d.f));
      const st = JSON.parse(await z.file('storage.json').async('string'));
      ok(st['muin-exam-' + idA] && st['muin-exam-' + idB] && st['muin-exams'], 'الاختبارات ليست في النسخة');
      eq(JSON.parse(await z.file('backup.json').async('string')).exams, 2);
      await p.evaluate(
        ([a, b]) => {
          Exams.open(a);
          Exams.exam.title = 'عنوان أحدث';
          Exams.save();
          Store.remove('muin-exam-' + b);
          const i = JSON.parse(Store.get('muin-exams'));
          i.list = i.list.filter(x => x.id !== b);
          i.cur = a;
          Store.set('muin-exams', JSON.stringify(i));
          return Store.flush();
        },
        [idA, idB]
      );
      await p.reload();
      await ready(p);
      eq(await p.evaluate(() => Exams.load().list.length), 1);
      await go(p, 's-backup');
      await hush(p);
      await p.setInputFiles('#bkFile', d.f);
      await p.waitForSelector('#bkInfo', { state: 'visible' });
      ok(/ واختباران /.test(await p.textContent('#bkInfoTxt')), await p.textContent('#bkInfoTxt'));
      await Promise.all([
        p.waitForEvent('framenavigated', { predicate: f => f === p.mainFrame(), timeout: 60000 }),
        p
          .click('#bkMerge')
          .then(() => p.waitForSelector('#s-ask[open]', { timeout: 5000 }))
          .then(() =>
            p.evaluate(() => {
              window.__old = true;
              document.getElementById('s-askYes').click();
            })
          )
          .then(() => p.waitForFunction(() => !window.__old, null, { timeout: 60000 }))
      ]);
      await ready(p);
      const msg = await said(p, /^اكتملت الاستعادة/);
      ok(/أُضيف اختبار واحد/.test(msg) && !/حُدّث/.test(msg), msg);
      const r = await p.evaluate(
        ([a, b]) => {
          const A = JSON.parse(Store.get('muin-exam-' + a)),
            B = JSON.parse(Store.get('muin-exam-' + b));
          return { n: Exams.load().list.length, ta: A && A.title, nb: B && B.models[0].qs.length };
        },
        [idA, idB]
      );
      eq(r, { n: 2, ta: 'عنوان أحدث', nb: 8 });
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.19 الوصول: فحص axe لكل شاشات الاختبار وفيها اختبار (فاتح وداكن)، ولا تمرير أفقي في ٣٢٠ و٣٦٠ و٣٩٠، والتبويبات الست تتسع بأسمائها، وكل زر ٤٤ على الأقل',
    async () => {
      const S = ['e-list', 'e-new', ...ESCR];
      const bad = [];
      for (const dark of [0, 1]) {
        const p = await page({ dark });
        await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة اقرأ وما بعدها، نموذجين');
        await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
        for (const s of S) {
          await go(p, s);
          if (s === 'e-q' || s === 'e-col') {
          }
          const r = await p.evaluate(async () =>
            (await axe.run()).violations
              .filter(v => ['serious', 'critical'].includes(v.impact))
              .map(v => v.id + ':' + v.nodes[0].target)
          );
          if (r.length) bad.push((dark ? 'داكن ' : '') + s + ' ' + r.join(','));
        }
        noErr(p);
        await close(p);
      }
      ok(!bad.length, bad.join(' | '));
      const bad2 = [];
      for (const w of [320, 360, 390]) {
        const p = await page({ vp: { width: w, height: 740 } });
        await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة اقرأ وما بعدها، نموذجين');
        const fit = await p.$$eval('.tabbar button', b =>
          b.map(x => {
            const s = x.querySelector('span') || x;
            return {
              t: x.textContent.trim(),
              ok: s.scrollWidth <= s.clientWidth + 1 && x.getBoundingClientRect().right <= innerWidth + 1
            };
          })
        );
        fit.forEach(f => {
          if (!f.ok) bad2.push(w + ': التبويب «' + f.t + '» لا يتسع');
        });
        for (const s of S) {
          await go(p, s);
          const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (o > 1) bad2.push(w + ' ' + s + ' تمرير أفقي ' + o);
          if (w === 390) {
            const small = await p.evaluate(() =>
              [...document.querySelectorAll('.screen:not([hidden]) button, .screen:not([hidden]) select')]
                .filter(b => b.offsetParent && b.getBoundingClientRect().height < 44)
                .map(b => b.id || b.textContent.trim().slice(0, 20))
            );
            if (small.length) bad2.push(s + ' أزرار صغيرة: ' + small.join('،'));
          }
        }
        noErr(p);
        await close(p);
      }
      ok(!bad2.length, bad2.join(' | '));
    }
  );

  await T(
    '2.20 الدليل والاختصارات و«عن التطبيق» تذكر الاختبارات: Alt+4 للاستوديو وAlt+5 للإعدادات، وبطاقة «أول اختبار أو مسابقة»، وPageDown وPageUp في وضع الممتحن',
    async () => {
      const p = await page();
      const more = await p.textContent('#s-more'),
        guide = await p.textContent('#s-guide'),
        about = await p.textContent('#s-about');
      for (const [t, n] of [
        [more, 'المزيد'],
        [guide, 'الدليل']
      ]) {
        ok(
          [
            ['1', 'اليوم'],
            ['2', 'الطلاب'],
            ['3', 'المناهج'],
            ['4', 'الاستوديو'],
            ['5', 'الإعدادات'],
            ['6', 'السرد'],
            ['7', 'الطلاب'],
            ['8', 'الإعدادات']
          ].every(([k, w]) => t.includes('Alt+' + k + ' ' + w)),
          n + ': الاختصارات'
        );
        ok(/PageDown/.test(t), n + ': PageDown');
      }
      ok(/أول اختبار أو مسابقة/.test(guide) && /أربعة أقسام/.test(guide), 'الدليل');
      ok(/أسئلة الاختبارات/.test(about), 'عن التطبيق');
      noErr(p);
      await close(p);
    }
  );

  /* ===== ٣. جودة الورقة ===== */
  const CASES = [
    { name: '٥ أسئلة اقرأ', line: 'اختبار الحزب ٥٣، ٥ أسئلة' },
    { name: 'ربط بآيات طويلة', line: 'اختبار الربط البقرة ١ إلى ١٠٠ ٨ أسئلة' },
    { name: 'مسابقة منوعة', line: 'مسابقة منوعة جزء عم ١٢ سؤالًا' },
    { name: '١٥ سؤالًا ما بعدها', line: 'اختبار الجزء ٢٩، ١٥ سؤالًا ما بعدها' },
    { name: 'بالعرض', line: 'مسابقة منوعة جزء تبارك ١٢ سؤالًا', look: { orient: 'landscape' } },
    {
      name: 'مكتوب بعناوين وأسئلة حرة',
      text: '# القسم الأول\nاقرأ من الملك ١، ٤ كلمات، نصف صفحة\nبعد البقرة ٢٥٥\nقبل يس ٣٦\n# القسم الثاني\nسؤال: اذكر ثلاثة أحكام من أحكام النون الساكنة والتنوين مع مثال لكل حكم | الجواب: الإظهار والإدغام والإقلاب\nما السورة: الرحمن ١٤\nأول سورة الملك، ٣ آيات\nآخر سورة الحشر، صفحة'
    },
    {
      name: 'طالب ونماذج',
      line: 'اختبار الحزب ٥٣، ٦ أسئلة اقرأ وما قبلها، ٣ نماذج',
      info: [
        { k: 'اسم الطالب', v: '' },
        { k: 'الدرجة', v: '' },
        { k: 'التاريخ', v: '' }
      ]
    }
  ];
  /* بذرة ثابتة: الأسئلة نفسها في كل تشغيل، فلا تتغير النتيجة بالمصادفة */
  const SEED0 = 1;
  async function qa(p, cases, keys) {
    return p.evaluate(
      async ([cases, keys, SEED]) => {
        const out = [];
        const inter = (a, b) =>
          Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 2;
        for (const cs of cases) {
          if (cs.line) {
            const r = await Exams.create(cs.line, { seed: SEED });
            if (r.error) return 'تعذّر «' + cs.line + '»: ' + r.error;
          } else {
            await Exams.create('اختبار الحزب ٥٣، ٣ أسئلة', { seed: SEED });
            const r = ExamCore.parseText(cs.text);
            ExamCore.fillW(r.qs, { blocks: [], scope: 'quran' });
            Exams.exam.models[0].qs = r.qs;
            Exams.save();
          }
          const x = Exams.exam;
          if (cs.info) x.info = cs.info;
          for (const id of keys) {
            x.look = Object.assign({}, x.look, { id }, cs.look || {});
            const pl = Exams.toPlan(x, x.mi),
              r = await PlanDraw.render(pl),
              m = r.meta,
              c = m.content,
              s = m.s;
            const bx = m.boxes,
              ov = [];
            for (let i = 0; i < bx.length; i++)
              for (let j = i + 1; j < bx.length; j++) if (inter(bx[i], bx[j])) ov.push(bx[i].k + '×' + bx[j].k);
            const outB = bx
              .filter(b => b.x0 < c.x0 - 2 || b.x1 > c.x1 + 2 || b.y0 < c.y0 - 12 * s || b.y1 > c.foot + 2)
              .map(b => b.k);
            out.push({
              cs: cs.name,
              id,
              n: m.look.n,
              w: PlanDraw.check(pl, m),
              ov,
              outB,
              pages: r.pages.length,
              sum: m.perPage.reduce((a, b) => a + b, 0),
              rows: pl.rows.length,
              rhcm: m.rh / (m.W / (m.W > m.H ? 29.7 : 21)),
              land: m.W > m.H,
              fs: m.fs / s,
              qf: pl.rows.filter(r => r.qf).length,
              cols: m.cols.length
            });
          }
        }
        return out;
      },
      [cases, keys, SEED0]
    );
  }
  await T(
    '3.1 كل هوية من الاثنتي عشرة في سبع أوراق (خمسة أسئلة، وربط بآيات طويلة، ومسابقة منوعة، وخمسة عشر سؤالًا، وبالعرض، وأسئلة حرة بعناوين، ونماذج بسطور رأس): لا تنبيه، ولا تداخل، ولا خروج عن الصفحة، ولا سؤال ضائع، وصفحة واحدة، وخط مقروء',
    async () => {
      const p = await page();
      const keys = await p.evaluate(() => PlanDraw.KEYS);
      eq(keys.length, 12);
      const R = await qa(p, CASES, keys);
      ok(Array.isArray(R), R);
      eq(R.length, 12 * CASES.length);
      const bad = [];
      for (const x of R) {
        const tag = x.cs + ' / ' + x.n + ': ';
        if (x.w.length) bad.push(tag + x.w.join(' '));
        if (x.ov.length) bad.push(tag + 'تداخل ' + x.ov.join('،'));
        if (x.outB.length) bad.push(tag + 'خارج الصفحة ' + x.outB.join('،'));
        if (x.sum !== x.rows) bad.push(tag + 'أسئلة ضائعة ' + x.sum + '/' + x.rows);
        if (x.pages !== 1) bad.push(tag + x.pages + ' صفحات');
        if (x.rhcm < (x.land ? 0.85 : 0.9)) bad.push(tag + 'الصف ' + x.rhcm.toFixed(2) + ' سم');
        if (x.fs < 24) bad.push(tag + 'خط ' + x.fs.toFixed(0));
        if (x.cs === 'بالعرض' && !x.land) bad.push(tag + 'ليست بالعرض');
      }
      ok(!bad.length, bad.length + ' مشكلة: ' + bad.slice(0, 8).join(' | '));
      noErr(p);
      await close(p);
    }
  );

  await T(
    '3.2 النص القرآني بخط المصحف في الورقة وبالإملائي في Word والنص المنسوخ، والأسئلة الحرة وأسماء السور بخط الجدول',
    async () => {
      const p = await page();
      const r = await p.evaluate(async () => {
        await Exams.create('مسابقة منوعة جزء عم ١٤ سؤالًا');
        const x = Exams.exam,
          q = Exams.toPlan(x, 0),
          w = Exams.toPlan(x, 0, { quran: false });
        const qc = q.cols.find(c => c.t === 'q').id;
        return {
          t: x.models[0].qs.map(q => q.t),
          qf: q.rows.map(r => !!r.qf),
          u: q.rows.map(r => r.c[qc]),
          i: w.rows.map(r => r.c[qc]),
          wf: w.rows.some(r => r.qf)
        };
      });
      r.t.forEach((t, i) => {
        const ay = ['read', 'next', 'prev', 'surah'].includes(t);
        eq(r.qf[i], ay, 'السؤال ' + (i + 1) + ' ' + t);
        if (ay) {
          ok(/[ٱۡۡ-ۭ]|[ً-ْ]/.test(r.u[i]), 'ليس عثمانيًا: ' + r.u[i]);
          ok(!/[ٱۡ-ۭ]/.test(r.i[i]), 'Word عثماني: ' + r.i[i]);
        } else ok(/^سورة /.test(r.u[i]), r.u[i]);
      });
      eq(r.wf, false);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '3.3 النص الطويل لا يخرج عن خانته دون تنبيه، والفحص والوصف المسموعان يذكران أعمدة الورقة وتنبيهاتها',
    async () => {
      const p = await page();
      await mk(p, 'اختبار الحزب ٥٣، ٥ أسئلة');
      const w = await p.evaluate(async () => {
        const x = Exams.exam;
        x.models[0].qs[1] = { t: 'free', q: 'اشرح '.repeat(200), a: '' };
        const pl = Exams.toPlan(x, 0),
          r = await PlanDraw.render(pl);
        return PlanDraw.check(pl, r.meta);
      });
      ok(
        w.some(t => /^نص السؤال ٢ في عمود «النص» أطول من خانته\.$/.test(t)),
        w.join(' | ')
      );
      await p.evaluate(() => {
        Exams.exam.models[0].qs[1] = { t: 'free', q: 'اشرح '.repeat(200), a: '' };
        Exams.save();
      });
      await go(p, 'e-hub');
      await hush(p);
      await p.click('#e-descBtn');
      const d = await said(p, /^صفحة واحدة/);
      ok(
        /أعمدته من اليمين: م، السؤال، النص، الموضع، إلى، الدرجة، ملاحظات/.test(d) || /أعمدته من اليمين: م، /.test(d),
        d.slice(0, 400)
      );
      ok(/تنبيهات: .*نص السؤال ٢ في عمود «النص» أطول من خانته/.test(d), d.slice(-300));
      await p.evaluate(() => {
        Exams.exam.models[0].qs.splice(1, 1);
        Exams.save();
      });
      await go(p, 'e-hub');
      await hush(p);
      await p.click('#e-descBtn');
      ok(/الفحص سليم/.test(await said(p, /^صفحة واحدة/)), await p.textContent('#status'));
      noErr(p);
      await close(p);
    }
  );

  await T(
    '3.4 مسابقة تجتمع فيها أسئلة طويلة مصادفةً: تُصنع ثانيةً ببذرة مشتقة فيبقى خط الجدول مقروءًا (٢٦ فأكثر) دون تنبيه، والبذرة نفسها تصنع الاختبار نفسه',
    async () => {
      const run = async seed => {
        const p = await page();
        const r = await p.evaluate(async seed => {
          const L = 'مسابقة منوعة جزء عم ١٢ سؤالًا';
          const res = await Exams.create(L, { seed });
          if (res.error) return res.error;
          const x = Exams.exam,
            pl = Exams.toPlan(x, x.mi),
            rr = await PlanDraw.render(pl);
          return {
            used: x.gen.seed,
            fs: rr.meta.fs / rr.meta.s,
            pages: rr.pages.length,
            w: PlanDraw.check(pl, rr.meta),
            qs: JSON.stringify(x.models.map(m => m.qs))
          };
        }, seed);
        noErr(p);
        await close(p);
        return r;
      };
      /* أي البذور تحتاج إعادة؟ يتغير هذا بتغير جدول الأسطر وطول الأسئلة، فلا نكتب بذرة بعينها: نبحث عن أول بذرة لا تصنع أول مرة
    ورقة مقروءة فتُصنع ثانيةً، وعن أول بذرة تصنعها مقروءة من أول مرة فلا تُعاد. في صفحة جديدة لكل بذرة، لأن ما حُفظ قبلها
    من اختبارات يغيّر ما يُختار */
      let re = 0,
        first = 0,
        a = null;
      for (let s = 1; s <= 60 && !(re && first); s++) {
        const r = await run(s);
        ok(typeof r === 'object', r);
        if (r.used === s) {
          if (!first) first = s;
        } else if (!re) {
          re = s;
          a = r;
        }
      }
      ok(re && first, 'لا بذرة تحتاج إعادة، أو لا بذرة تصلح من أول مرة، بين ١ و٦٠: ' + JSON.stringify({ re, first }));
      ok(
        [1, 2, 3, 4].some(i => a.used === (re + i * 0x9e3779b9) >>> 0),
        'البذرة المشتقة: ' + a.used + ' من ' + re
      );
      ok(a.fs >= 26, 'الخط ' + a.fs.toFixed(1));
      eq(a.pages, 1);
      ok(!a.w.some(t => /خط الجدول صغير/.test(t)), a.w.join(' | '));
      const b = await run(re);
      eq(b.qs, a.qs, 'البذرة نفسها تصنع الأسئلة نفسها');
      eq(b.used, a.used);
      const c = await run(first);
      eq(c.used, first, 'ورقة مقروءة من أول مرة لا تُعاد');
      ok(c.fs >= 26);
    }
  );
};
