// اختبارات مصمم الكتب: ترتيب الصفحات (لا آية تُقطع، ولا بيت، ولا عنوان وحده في آخر الصفحة، ولا نص خارج حدوده)،
// والحفظ والنسخ الاحتياطي، والشاشات بقارئ الشاشة: ما يُعلَن بعد كل خطوة، وبقاء التركيز، وملف PDF.
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/book.test.js
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..'),
  { FILE, external } = require('./lib');
const { PDFDocument } = require(path.join(ROOT, 'node_modules/pdf-lib'));
const results = [];
let browser;
const t0 = Date.now();
async function T(name, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push([
      '❌',
      name,
      String((e && e.message) || e)
        .split('\n')[0]
        .slice(0, 500)
    ]);
  }
  process.stdout.write('.');
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
async function page(o = {}) {
  const ctx =
    o.ctx || (await browser.newContext({ viewport: o.vp || { width: 390, height: 844 }, acceptDownloads: true }));
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text()))
      p.errors.push('console: ' + m.text());
  });
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  return p;
}
const close = p => p.context().close();
const noErr = p => ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));
const hush = p =>
  p.evaluate(() => {
    document.getElementById('status').textContent = '';
  });
async function said(p, re, ms = 20000) {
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
const cur = p => p.evaluate(() => App.current());
const focused = p => p.evaluate(() => document.activeElement && document.activeElement.id);
/* كتاب للتجربة يُبنى في الصفحة: fill دالة تُنفَّذ هناك على الكتاب (b) والنموذج (M) */
const mkBook = (p, kind, fill, arg) =>
  p.evaluate(
    async ([kind, fill, arg]) => {
      const B = window.Books,
        M = B.M;
      B.create(kind);
      const b = B.cur;
      new Function('b', 'M', 'arg', fill)(b, M, arg);
      await B.relayout();
      return B.lay.pages.length;
    },
    [kind, fill, arg || null]
  );
/* كل ما في الصفحات: قطع كل صفحة بنوعها وموضعها، والمحتوى الذي حولها */
const pieces = p =>
  p.evaluate(() => {
    const L = Books.lay;
    return {
      G: L.G,
      probs: L.probs,
      lessons: L.lessons,
      front: L.front,
      pages: L.pages.map(pg => ({
        kind: pg.kind || '',
        key: pg.T.key,
        y: pg.y,
        ps: pg.pieces.map(q => ({
          k: q.it.kind,
          l: q.it.lesson,
          y: q.y,
          h: q.f.h,
          first: q.f.first,
          last: q.f.last,
          part: q.f.part || '',
          rows: q.f.rows.length,
          label: q.it.label,
          forced: q.f.forced || ''
        }))
      }))
    };
  });
const FILL_Q = `b.title='كتاب الحفظ';const L=b.units[0].lessons;const l=L[0];l.t='النبأ';l.secs[0].s=78;l.secs[0].a=1;l.secs[0].b=40;
 l.secs[1].t='الكلمة: معناها\\nعمّ: عن أي شيء\\nمهادًا: فراشًا';l.secs[1].rows=M.tableRows(l.secs[1].t,':');l.secs[2].t='مثال لسبب النزول.';
 const l2=M.freshLesson(b.tpl,'البقرة');l2.secs[0].s=2;l2.secs[0].a=1;l2.secs[0].b=60;L.push(l2);
 const l3=M.freshLesson(b.tpl,'النازعات');l3.secs[0].s=79;l3.secs[0].a=1;l3.secs[0].b=46;L.push(l3);`;

(async () => {
  browser = await chromium.launch();

  /* ---------- ١) ترتيب الصفحات ---------- */
  await T(
    '1.1 الآيات لا تُقطع إلا عند نهاية آية: أجزاء كل سورة متصلة بلا تكرار ولا نقص، والبسملة في أول السورة',
    async () => {
      const p = await page();
      await mkBook(p, 'quran', FILL_Q);
      const P = await pieces(p);
      const got = {};
      for (const pg of P.pages)
        for (const q of pg.ps)
          if (q.k === 'quran') {
            const m = q.part.match(/\(([٠-٩]+)(?:–([٠-٩]+))?\)/);
            ok(m, 'جزء بلا آيات ' + q.part);
            const n = s => +s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
            (got[q.l] = got[q.l] || []).push([n(m[1]), n(m[2] || m[1]), q.forced]);
          }
      const want = { 0: [1, 40], 1: [1, 60], 2: [1, 46] };
      for (const l in want) {
        const g = got[l];
        ok(g && g.length, 'لا آيات في الدرس ' + l);
        ok(g[0][0] === want[l][0] && g[g.length - 1][1] === want[l][1], 'الدرس ' + l + ' ' + JSON.stringify(g));
        for (let i = 1; i < g.length; i++)
          ok(g[i][0] === g[i - 1][1] + 1, 'فجوة أو تكرار في الدرس ' + l + ': ' + JSON.stringify(g));
        ok(
          g.every(x => !x[2]),
          'آية قُطعت ' + JSON.stringify(g)
        );
      }
      ok(got[1].length >= 3, 'البقرة ١–٦٠ في صفحات قليلة: ' + got[1].length);
      const d = await p.evaluate(() => Books.E.describePage(Books.lay, Books.lay.pages[Books.lay.lessons[1].p0]));
      ok(/^الصفحة [٠-٩]+ بلون [؀-ۿ]+: تتمة آيات سورة البقرة \([٠-٩]+–[٠-٩]+\)، (نحو|الصفحة)/.test(d), d);
      noErr(p);
      await close(p);
    }
  );

  await T('1.2 لا شيء خارج حدود الصفحة، ولا عنوان أو رأس درس وحده في آخر صفحة، ولا صفحة فارغة', async () => {
    const p = await page();
    await mkBook(p, 'quran', FILL_Q);
    const P = await pieces(p);
    const G = P.G;
    P.pages.forEach((pg, i) => {
      if (pg.kind) return;
      ok(pg.ps.length, 'صفحة فارغة ' + (i + 1));
      pg.ps.forEach(q =>
        ok(
          q.y >= G.y0 - 0.5 && q.y + q.h <= G.y1 + 0.5,
          'الصفحة ' +
            (i + 1) +
            ': ' +
            q.k +
            ' من ' +
            Math.round(q.y) +
            ' إلى ' +
            Math.round(q.y + q.h) +
            ' والحد ' +
            Math.round(G.y1)
        )
      );
      const last = pg.ps[pg.ps.length - 1];
      ok(
        pg.ps.length === 1 || !['label', 'lesson', 'unit', 'head'].includes(last.k),
        'الصفحة ' + (i + 1) + ' تنتهي بـ' + last.k
      );
    });
    ok(!P.probs.some(x => x.lvl === 'err'), JSON.stringify(P.probs));
    noErr(p);
    await close(p);
  });

  await T('1.3 كل نص مرسوم داخل الإطار في الهويات الاثنتي عشرة والمقاسين وأحجام الخط', async () => {
    const p = await page();
    const bad = await p.evaluate(async () => {
      const B = Books,
        M = B.M,
        E = B.E,
        out = [];
      B.create('mutoon');
      const b = B.cur,
        l = b.units[0].lessons[0];
      l.t = 'درس بعنوان طويل نسبيًا ليختبر التفاف عنوان الدرس على أكثر من سطر في الرأس';
      l.secs[0].t = 'يقول راجي رحمة الغفور * دومًا سليمان هو الجمزوري\nالحمد لله مصليًا على * محمد وآله ومن تلا';
      l.secs[0].rows = M.poemRows(l.secs[0].t);
      l.secs[1].t = 'فقرة '.repeat(120);
      l.secs[2].t = 'احفظ '.repeat(40);
      for (const k of ['quran', 'hadith', 'dhikr', 'table', 'list']) {
        const s = M.freshSec(k, { title: 'قسم ' + k });
        l.secs.push(s);
      }
      const S = l.secs;
      S[3].s = 2;
      S[3].a = 255;
      S[3].b = 257;
      S[4].rawi = 'عن عمر رضي الله عنه قال:';
      S[4].t = 'إنما الأعمال بالنيات وإنما لكل امرئ ما نوى '.repeat(3);
      S[4].src = 'متفق عليه';
      S[5].t = 'سبحان الله وبحمده';
      S[5].n = 'مئة مرة';
      S[5].fadl = 'حُطّت خطاياه وإن كانت مثل زبد البحر';
      S[5].src = 'متفق عليه';
      S[6].t =
        'أ: ب: ج\n' +
        Array.from({ length: 30 }, (_, i) => 'كلمة ' + i + ': معنى طويل بعض الشيء ' + i + ': ملاحظة').join('\n');
      S[6].rows = M.tableRows(S[6].t, ':');
      S[7].t = 'بند أول\nبند ثان طويل '.repeat(3);
      const c = document.createElement('canvas'),
        x = c.getContext('2d'),
        of = x.fillText;
      for (const id of PlanDraw.KEYS)
        for (const size of ['a4', 'a5'])
          for (const fs of id === 'emerald' ? ['s', 'm', 'l', 'xl'] : ['m']) {
            b.look = M.normLook({ ...b.look, id, size, fs, color: 'book' });
            const lay = await E.layout(b),
              G = lay.G,
              k = 0.2;
            c.width = Math.round(G.W * k);
            c.height = Math.round(G.H * k);
            x.fillText = function (t, X, Y) {
              const tr = this.getTransform(),
                w = this.measureText(t).width * tr.a,
                al = this.textAlign,
                px = tr.e + X * tr.a,
                left = al === 'right' ? px - w : al === 'center' ? px - w / 2 : px;
              if (String(t).trim() && (left < G.x0 * k - 3 || left + w > G.x1 * k + 3))
                out.push(
                  id +
                    '/' +
                    size +
                    '/' +
                    fs +
                    ': «' +
                    String(t).slice(0, 20) +
                    '» من ' +
                    Math.round(left) +
                    ' إلى ' +
                    Math.round(left + w) +
                    ' والحدود ' +
                    Math.round(G.x0 * k) +
                    '–' +
                    Math.round(G.x1 * k)
                );
              return of.call(this, t, X, Y);
            };
            for (const pg of lay.pages) E.drawPage(x, lay, pg, k);
            x.fillText = of;
            if (lay.probs.some(q => q.lvl === 'err'))
              out.push(id + '/' + size + '/' + fs + ': ' + lay.probs.map(q => q.msg).join(' '));
          }
      return out;
    });
    ok(!bad.length, bad.length + ' — ' + bad.slice(0, 4).join(' | '));
    noErr(p);
    await close(p);
  });

  await T(
    '1.4 الجدول الطويل ينقسم بين الصفحات ويتكرر صف عناوينه، والبيت لا يُقطع، والعنوان الفرعي يبقى مع ما بعده',
    async () => {
      const p = await page();
      await mkBook(
        p,
        'hadith',
        `const l=b.units[0].lessons[0];l.secs[0].t='نص';l.secs[1].t='الكلمة: معناها\\n'+Array.from({length:70},(_,i)=>'كلمة '+(i+1)+': معناها').join('\\n');l.secs[1].rows=M.tableRows(l.secs[1].t,':');
  const po=M.freshSec('poem',{title:'منظومة'});po.t=Array.from({length:60},(_,i)=>'صدر البيت رقم '+(i+1)+' * وعجز البيت رقم '+(i+1)).join('\\n');po.rows=M.poemRows(po.t);l.secs.push(po);`
      );
      const P = await pieces(p);
      const tb = P.pages.flatMap(pg => pg.ps).filter(q => q.k === 'table');
      ok(tb.length >= 2, 'الجدول في صفحة واحدة');
      eq(
        tb.reduce((a, q) => a + q.rows, 0),
        70,
        'صفوف الجدول'
      );
      const top = await p.evaluate(() => {
        const it = Books.lay.pages.flatMap(pg => pg.pieces).find(q => q.it.kind === 'table' && !q.f.first);
        return it && it.it.top(false);
      });
      ok(top > 0, 'لا صف عناوين في تتمة الجدول');
      const po = P.pages.flatMap(pg => pg.ps).filter(q => q.k === 'poem');
      ok(po.length >= 2, 'الأبيات في صفحة واحدة');
      eq(
        po.reduce((a, q) => a + q.rows, 0),
        60,
        'الأبيات صف لكل بيت'
      );
      const d = await p.evaluate(() => {
        const L = Books.lay;
        return L.pages.map(pg => Books.E.describePage(L, pg)).join(' ');
      });
      ok(/تتمة جدول فيه [٠-٩]+ صف/.test(d) && /تتمة الأبيات: [٠-٩]+ (أبيات|بيتًا)/.test(d), d);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '1.5 الفحص: آية أطول من الصفحة تُقسم وتُذكر، والمدى الخاطئ يُصحَّح ويُذكر، والقسم الفارغ لا يُطبع، والدرس الفارغ يُذكر',
    async () => {
      const p = await page();
      await mkBook(
        p,
        'quran',
        `b.look.size='a5';b.look.fs='xl';const L=b.units[0].lessons;L[0].secs[0].s=2;L[0].secs[0].a=282;L[0].secs[0].b=282;
  const l2=M.freshLesson(b.tpl);l2.secs[0].s=114;l2.secs[0].a=3;l2.secs[0].b=9;L.push(l2);const l3=M.freshLesson(b.tpl);l3.secs[0].s=112;l3.secs[0].a=4;l3.secs[0].b=2;L.push(l3);L.push(M.freshLesson(b.tpl));`
      );
      const P = await pieces(p),
        m = P.probs.map(x => x.msg).join(' | ');
      ok(/الدرس ١: الآية ٢٨٢ أطول من صفحة، فقُسمت بين صفحتين\./.test(m), m);
      ok(/الدرس ٢: سورة الناس فيها ٦ آية، فأُخذت الآيات إلى آخرها\./.test(m), m);
      ok(/الدرس ٣: نهاية الآيات قبل بدايتها في سورة الإخلاص\./.test(m), m);
      ok(/الدرس ٤: لا محتوى فيه بعد\./.test(m), m);
      ok(!P.pages.flatMap(pg => pg.ps).some(q => q.k === 'table' || q.k === 'box'), 'قسم فارغ طُبع');
      noErr(p);
      await close(p);
    }
  );

  await T('1.6 الألوان: لون للكتاب، أو لكل وحدة، أو لكل درس، والدرس الملوّن يبدأ في صفحة جديدة', async () => {
    const p = await page();
    const r = await p.evaluate(async () => {
      const B = Books,
        M = B.M;
      B.create('lessons');
      const b = B.cur;
      b.unitsOn = true;
      b.units[0].t = 'الأولى';
      b.units[0].lessons[0].secs[0].t = 'نص قصير';
      b.units[0].lessons.push(M.freshLesson(b.tpl));
      b.units[0].lessons[1].secs[0].t = 'نص ثان';
      b.units.push({ id: 'u2', t: 'الثانية', lessons: [M.freshLesson(b.tpl)] });
      b.units[1].lessons[0].secs[0].t = 'نص ثالث';
      const o = {};
      for (const c of ['book', 'unit', 'lesson']) {
        b.look.color = c;
        b.look.newPage = false;
        await B.relayout();
        const L = B.lay;
        o[c] = L.lessons.map(a => L.pages[a.p0 - 1].T.key + '@' + a.p0);
      }
      return o;
    });
    const k = a => a.map(x => x.split('@')[0]),
      pg = a => a.map(x => +x.split('@')[1]);
    eq(new Set(k(r.book)).size, 1, 'لون الكتاب');
    ok(k(r.unit)[0] === k(r.unit)[1] && k(r.unit)[1] !== k(r.unit)[2], 'لون الوحدة ' + r.unit);
    ok(new Set(k(r.lesson)).size === 3, 'لون الدرس ' + r.lesson);
    ok(pg(r.book)[0] === pg(r.book)[1], 'مع لون واحد وبلا صفحة جديدة يتتابع الدرسان في صفحة ' + r.book);
    ok(pg(r.lesson)[1] > pg(r.lesson)[0], 'الدرس الملوّن في صفحة جديدة ' + r.lesson);
    noErr(p);
    await close(p);
  });

  await T('1.7 الرسم ثابت: الصفحة نفسها تُرسم بالبكسلات نفسها كل مرة', async () => {
    const p = await page();
    await mkBook(p, 'kids', `b.units[0].lessons[0].secs[0].t='نشاط';`);
    const h = await p.evaluate(() => {
      const f = () => {
        const c = Books.E.canvasOf(Books.lay, Books.lay.pages[0], 0.15),
          d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let s = 0;
        for (let i = 0; i < d.length; i += 7) s = (s * 31 + d[i]) >>> 0;
        return s;
      };
      return [f(), f()];
    });
    eq(h[0], h[1], 'بصمة الرسم');
    noErr(p);
    await close(p);
  });

  /* ---------- ٢) الحفظ ---------- */
  await T(
    '2.1 الكتاب يُحفظ بعد كل تعديل ويبقى بعد إعادة الفتح، والقسم من نوع لا يعرفه الإصدار يبقى كما هو',
    async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      let p = await page({ ctx });
      const id = await p.evaluate(async () => {
        Books.create('quran');
        const b = Books.cur;
        b.secret = { x: 1 };
        b.units[0].lessons[0].secs.push({ id: 'sx', k: 'future', title: 'نوع جديد', z: [1, 2] });
        Books.cur.title = 'محفوظ';
        /* يُحفظ عبر التعديل المعتاد */ Books.openLesson(b.units[0].lessons[0].id);
        await new Promise(r => setTimeout(r, 50));
        return b.id;
      });
      await p.fill('#b-lt', 'درس محفوظ');
      await p.waitForTimeout(300);
      await p.evaluate(() => Store.flush());
      const k = await p.evaluate(id => [Store.get('muin-book-' + id), Store.get('muin-books')], id);
      ok(k[0] && k[1], 'لم يُحفظ');
      ok(
        JSON.parse(k[1]).list.some(e => e.id === id && e.n === 1),
        k[1]
      );
      await p.close();
      p = await page({ ctx });
      const b = await p.evaluate(id => {
        const L = Books.list;
        Books.open(id);
        return { inList: L.some(e => e.id === id), b: Books.cur };
      }, id);
      ok(b.inList, 'ليس في القائمة');
      eq(b.b.units[0].lessons[0].t, 'درس محفوظ');
      const fx = b.b.units[0].lessons[0].secs.find(s => s.k === 'future');
      ok(fx && fx.z && fx.z[1] === 2, 'القسم المجهول ' + JSON.stringify(fx));
      const pr = await p.evaluate(async () => {
        await Books.relayout();
        return Books.lay.probs.map(x => x.msg).join(' ');
      });
      ok(/نوع لا يعرفه هذا الإصدار/.test(pr), pr);
      noErr(p);
      await ctx.close();
    }
  );

  await T('2.2 فهرس تالف يُصلح من الكتب المحفوظة، وكتاب تالف لا يكسر القائمة', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    let p = await page({ ctx });
    await p.evaluate(async () => {
      Books.create('adhkar');
      Store.set('muin-books', '{خطأ');
      Store.set('muin-book-bad', '[1,2');
      await Store.flush();
    });
    await p.close();
    p = await page({ ctx });
    const r = await p.evaluate(() => ({ n: Books.list.length, kinds: Books.list.map(e => e.kind) }));
    eq(r, { n: 1, kinds: ['adhkar'] });
    noErr(p);
    await ctx.close();
  });

  await T('2.3 النسخة الاحتياطية فيها الكتب وتُذكر، والاستعادة مع الإبقاء تضيف الكتاب وتُحدّث الأقدم', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    const p = await page({ ctx });
    await p.evaluate(async () => {
      Books.create('quran');
      Books.cur.title = 'كتاب النسخة';
      Books.create('kids');
      await Store.flush();
    });
    await p.evaluate(() => App.go('s-backup'));
    await hush(p);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bkSave')]);
    const f = await dl.path();
    const t = await said(p, /^حُفظت النسخة الاحتياطية/);
    ok(/وكتابان و/.test(t), t);
    const p2 = await page();
    await p2.evaluate(async () => {
      Books.create('blank');
      await Store.flush();
    });
    await p2.evaluate(() => App.go('s-backup'));
    await p2.setInputFiles('#bkFile', f);
    const info = await said(p2, /^نسخة محفوظة/);
    ok(/وكتابان و/.test(info), info);
    await Promise.all([
      p2.waitForEvent('load'),
      p2
        .click('#bkMerge')
        .then(() => p2.waitForSelector('#s-ask[open]', { timeout: 5000 }))
        .then(() =>
          p2.evaluate(() => {
            window.__old = true;
            document.getElementById('s-askYes').click();
          })
        )
        .then(() => p2.waitForFunction(() => !window.__old, null, { timeout: 60000 }))
    ]);
    await p2.waitForSelector('body[data-ready]');
    const m = await said(p2, /^اكتملت الاستعادة/);
    ok(/أُضيف كتابان/.test(m), m);
    eq(await p2.evaluate(() => Books.list.length), 3, 'الكتب بعد الدمج');
    noErr(p);
    await close(p2);
    await ctx.close();
  });

  /* ---------- ٣) الشاشات ---------- */
  await T('3.1 «كتبي» من تبويب التصميم: القوالب السبعة، وكتاب جديد يُفتح ويُعلَن، وملخص الكتاب', async () => {
    const p = await page();
    await p.evaluate(() => App.tab('design'));
    await p.click('#d-books');
    eq(await cur(p), 'b-list');
    ok(/لا كتب بعد/.test(await p.textContent('#b-listHint')), 'التلميح');
    eq((await p.$$('[id^=b-new-]')).length, 7, 'القوالب');
    await hush(p);
    await p.click('#b-new-quran');
    eq(await cur(p), 'b-hub');
    ok(/^كتاب جديد: كتاب حفظ القرآن، فيه درس واحد بأقسام القالب/.test(await said(p, /^كتاب جديد/)), 'الإعلان');
    await p.waitForFunction(() =>
      /^الكتاب ٣ صفحات بمقاس A4، فيه درس واحد\. وفي أوله الغلاف وصفحة البيانات\. الهوية زمرّدي، ولون لكل درس\./.test(
        document.getElementById('b-sum').textContent
      )
    );
    eq(await p.textContent('#scrTitle'), 'كتاب الحفظ');
    await hush(p);
    await p.click('#b-sumBtn');
    await said(p, /^الكتاب ٣ صفحات/);
    await p.evaluate(() => App.go('b-list'));
    ok(/عندك كتاب واحد/.test(await p.textContent('#b-listHint')), 'القائمة');
    noErr(p);
    await close(p);
  });

  await T(
    '3.2 محرر الدرس: السورة والآيات بالتحقق المسموع، والجدول يُفهم ويُقال، وإضافة قسم ونقله يُعلَنان ويبقى التركيز، والتراجع',
    async () => {
      const p = await page();
      await p.evaluate(() => {
        Books.create('quran');
        Books.openLesson(Books.cur.units[0].lessons[0].id);
      });
      await p.waitForSelector('#b-lt');
      eq(await cur(p), 'b-lesson');
      eq(await p.textContent('#scrTitle'), 'الدرس ١');
      const sid = await p.evaluate(() => Books.cur.units[0].lessons[0].secs[0].id);
      await p.waitForSelector('#b-qs-' + sid);
      await hush(p);
      await p.selectOption('#b-qs-' + sid, '78');
      ok(
        /^سورة النبإ، ٤٠ آية\. أُخذت الآيات من ١ إلى ١٠، وغيّر «إلى الآية» كما تشاء\. الدرس ١ في الصفحة ٣\.$/.test(
          await said(p, /^سورة النبإ/)
        ),
        'إعلان السورة'
      );
      await p.fill('#b-qb-' + sid, '١٦');
      const chk = await p.textContent('#b-qchk-' + sid);
      ok(
        /^سورة النبإ، من الآية ١ إلى ١٦، ١٦ آية\. أولها: «عَمَّ يَتَسَآءَلُونَ عَنِ ٱلنَّبَإِ», وآخرها|^سورة النبإ، من الآية ١ إلى ١٦، ١٦ آية\. أولها: «.+»، وآخرها: «.+»\.$/.test(
          chk
        ),
        chk
      );
      await p.fill('#b-qb-' + sid, '٥٠');
      ok(/في السورة ٤٠ آية فقط\./.test(await p.textContent('#b-qchk-' + sid)), 'تنبيه المدى');
      await p.fill('#b-qb-' + sid, '١٦');
      const tid = await p.evaluate(() => Books.cur.units[0].lessons[0].secs[1].id);
      ok((await p.inputValue('#b-t-' + tid)).startsWith('الكلمة: معناها'), 'نص الجدول من النموذج');
      await p.fill('#b-t-' + tid, 'الكلمة: معناها\nعمّ: عن أي شيء\nمهادًا: فراشًا');
      eq(await p.textContent('#b-tsay-' + tid), 'فهمت عمودين، وصفين، عناوينها: الكلمة، معناها.');
      await hush(p);
      await p.selectOption('#b-addSecK', 'hadith');
      ok(/الراوي/.test(await p.textContent('#b-addSecH')), 'وصف النوع');
      await p.click('#b-addSec');
      ok(/^أُضيف قسم «حديث» في آخر الدرس\. الدرس ١ في /.test(await said(p, /^أُضيف قسم/)), 'إعلان الإضافة');
      const hid = await p.evaluate(() => {
        const s = Books.cur.units[0].lessons[0].secs;
        return s[s.length - 1].id;
      });
      await p
        .waitForFunction(
          id =>
            (document.activeElement && document.activeElement.id === 'b-sec-' + id) ||
            (document.activeElement.closest && document.activeElement.closest('#b-sec-' + id)),
          hid
        )
        .catch(() => {});
      await hush(p);
      await p.click('#b-smvu-' + hid);
      eq(await said(p, /^صار حديث/), 'صار حديث القسم ٣ من ٤. الدرس ١ في الصفحة ٣.', 'إعلان النقل');
      await p.waitForTimeout(100);
      eq(await focused(p), 'b-smvu-' + hid, 'التركيز بعد النقل');
      eq(await p.evaluate(() => Books.cur.units[0].lessons[0].secs.map(s => s.k)), ['quran', 'table', 'hadith', 'box']);
      await hush(p);
      await p.evaluate(() => App.go('b-hub'));
      await p.click('#b-undo');
      await said(p, /^تراجعت عن آخر تعديل\. الكتاب الآن ٣ صفحات\.$/);
      eq(
        await p.evaluate(() => Books.cur.units[0].lessons[0].secs.map(s => s.k)),
        ['quran', 'table', 'box', 'hadith'],
        'بعد التراجع'
      );
      noErr(p);
      await close(p);
    }
  );

  await T('3.3 الدروس والوحدات: إضافة درس ونقله وحذفه بتأكيد، والوحدات تُضاف وتُحذف فتنتقل دروسها', async () => {
    const p = await page();
    await p.evaluate(() => {
      Books.create('lessons');
      App.go('b-lessons');
    });
    await p.waitForSelector('#b-addLesson');
    await hush(p);
    await p.click('#b-addLesson');
    ok(/^أُضيف الدرس ٢ بأقسام نموذج الدرس\./.test(await said(p, /^أُضيف الدرس/)), 'إعلان الدرس');
    const ids = await p.evaluate(() => Books.cur.units[0].lessons.map(l => l.id));
    await hush(p);
    await p.click('#b-lmvu-' + ids[1]);
    await said(p, /^صار الدرس ١\./);
    eq(await p.evaluate(() => Books.cur.units[0].lessons.map(l => l.id)), [ids[1], ids[0]]);
    await hush(p);
    await p.click('[aria-label="احذف الدرس ٢"]');
    eq(await p.textContent('#s-askT'), 'احذف الدرس ٢؟');
    eq(await p.evaluate(() => Books.cur.units[0].lessons.length), 2, 'حُذف قبل التأكيد');
    await p.click('#s-askYes');
    await said(p, /^حُذف الدرس ٢\. يمكنك التراجع\./);
    eq(await p.evaluate(() => Books.cur.units[0].lessons.length), 1);
    await hush(p);
    await p.check('#b-unitsOn');
    await said(p, /^الكتاب مقسّم إلى وحدات، وفيه وحدة واحدة\./);
    await hush(p);
    await p.click('#b-addLesson');
    await said(p, /^أُضيفت الوحدة ٢، وفيها درس جديد/);
    const u = await p.evaluate(() => Books.cur.units.map(u => u.id));
    await p.fill('#b-ut-' + u[1], 'العقيدة');
    await hush(p);
    await p.click('[aria-label="احذف الوحدة الثانية: العقيدة وانقل دروسها"], [aria-label^="احذف الوحدة الثانية"]');
    ok(/^حُذفت الوحدة، وانتقلت دروسها إلى الوحدة ١\./.test(await said(p, /^حُذفت الوحدة/)), 'حذف الوحدة');
    eq(await p.evaluate(() => [Books.cur.units.length, Books.cur.units[0].lessons.length]), [1, 2]);
    noErr(p);
    await close(p);
  });

  await T('3.4 نموذج الدرس: إضافة قسم إليه وتطبيقه على كل الدروس دون حذف ما كُتب', async () => {
    const p = await page();
    await p.evaluate(async () => {
      Books.create('lessons');
      const b = Books.cur;
      b.units[0].lessons[0].secs[0].t = 'نص محفوظ';
      b.units[0].lessons.push(Books.M.freshLesson(b.tpl));
      await Books.relayout();
      App.go('b-tpl');
    });
    await p.waitForSelector('#b-addSlot');
    await p.selectOption('#b-addSlotK', 'list');
    await hush(p);
    await p.click('#b-addSlot');
    await said(p, /^أُضيف «قائمة» إلى نموذج الدرس/);
    await hush(p);
    await p.click('#b-applyTpl');
    eq(await said(p, /^طُبّق النموذج/), 'طُبّق النموذج على درسين، وأُضيف قسمان. لم يُحذف شيء مما كتبت.');
    const r = await p.evaluate(() =>
      Books.cur.units[0].lessons.map(l => l.secs.map(s => s.k).join() + '|' + l.secs[0].t)
    );
    eq(r, ['para,box,quiz,list|نص محفوظ', 'para,box,quiz,list|']);
    await hush(p);
    await p.click('#b-applyTpl');
    await said(p, /^كل الدروس على النموذج، فلم يتغير شيء\.$/);
    noErr(p);
    await close(p);
  });

  await T('3.5 الشكل: تغيير الهوية والمقاس وحجم الخط يُعلَن مع أثره على عدد الصفحات', async () => {
    const p = await page();
    await mkBook(p, 'quran', FILL_Q);
    await p.evaluate(() => App.go('b-look'));
    await p.waitForSelector('#b-lookId');
    await hush(p);
    await p.selectOption('#b-lookId', 'navy');
    ok(/^الهوية: [؀-ۿ]+\./.test(await said(p, /^الهوية/)), 'الهوية');
    const n0 = await p.evaluate(() => Books.lay.pages.length);
    await hush(p);
    await p.check('input[name=b-size][value=a5]');
    const m = await said(p, /^المقاس A5\./);
    ok(new RegExp('^المقاس A5\\. صار الكتاب .+ بعد أن كان ').test(m), m);
    ok((await p.evaluate(() => Books.lay.pages.length)) > n0, 'A5 أكثر صفحات');
    await hush(p);
    await p.check('input[name=b-fs][value=xl]');
    await said(p, /^حجم الخط كبير جدًا\./);
    await hush(p);
    await p.selectOption('#b-tf', 'Reem Kufi');
    await said(p, /^خط العناوين: الكوفي\./);
    eq(await p.evaluate(() => Books.cur.look), {
      id: 'navy',
      color: 'lesson',
      tint: 1,
      size: 'a5',
      fs: 'xl',
      tf: 'Reem Kufi',
      bf: '',
      newPage: true,
      header: false
    });
    noErr(p);
    await close(p);
  });

  await T('3.6 الصفحات والفحص: وصف لكل صفحة وصورة مصغرة، وملاحظة الفحص تفتح الدرس', async () => {
    const p = await page();
    await mkBook(
      p,
      'quran',
      `const L=b.units[0].lessons;L[0].secs[0].s=114;L[0].secs[0].a=1;L[0].secs[0].b=9;L.push(M.freshLesson(b.tpl));`
    );
    await p.evaluate(() => App.go('b-pages'));
    await p.waitForSelector('.bk-pages li');
    const n = await p.evaluate(() => Books.lay.pages.length);
    eq((await p.$$('.bk-pages li p')).length, n, 'وصف لكل صفحة');
    const p0 = await p.evaluate(() => Books.lay.lessons[0].p0);
    await p.waitForFunction(n => document.querySelectorAll('.bk-thumb canvas').length === n, n);
    const d1 = await p.textContent('.bk-pages li:nth-child(' + p0 + ') p');
    ok(/^الصفحة [٠-٩]+ بلون زمرّدي: رأس الدرس ١ مع شارة رقمه، ثم «آيات الحفظ»: آيات سورة الناس \(١–٦\)/.test(d1), d1);
    const pr = await p.textContent('.bk-probs');
    ok(/الدرس ١: سورة الناس فيها ٦ آية/.test(pr) && /الدرس ٢: لا محتوى فيه بعد\./.test(pr), pr);
    await p.click('.bk-probs li:nth-child(2) button');
    eq(await cur(p), 'b-lesson');
    eq(await p.textContent('#scrTitle'), 'الدرس ٢');
    noErr(p);
    await close(p);
  });

  await T('3.7 PDF للطباعة بعدد الصفحات ومقاس A4، والأخف أصغر حجمًا، ويُعلَن الحفظ', async () => {
    const p = await page();
    const n = await mkBook(p, 'quran', FILL_Q);
    await p.evaluate(() => App.go('b-hub'));
    await hush(p);
    const [d1] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#b-pdf')]);
    const f1 = fs.readFileSync(await d1.path());
    ok(/^كتاب الحفظ\.pdf$/.test(d1.suggestedFilename()), d1.suggestedFilename());
    await said(p, /كتاب الحفظ\.pdf/, 60000);
    const doc = await PDFDocument.load(f1);
    eq(doc.getPageCount(), n, 'عدد الصفحات');
    const sz = doc.getPage(0).getSize();
    ok(Math.abs(sz.width - 595.3) < 1 && Math.abs(sz.height - 841.9) < 1, JSON.stringify(sz));
    await p.waitForFunction(() => !document.getElementById('b-pdfLight').disabled);
    const [d2] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#b-pdfLight')]);
    const f2 = fs.readFileSync(await d2.path());
    ok(f2.length < f1.length * 0.6, 'الأخف ' + f2.length + ' والطباعة ' + f1.length);
    noErr(p);
    await close(p);
  });

  await T('3.8 ملف الكتاب: الاسم، والنسخ، والحذف بتأكيد', async () => {
    const p = await page();
    await p.evaluate(() => {
      Books.create('adhkar');
      App.go('b-file');
    });
    await p.fill('#b-fname', 'أذكار الصباح');
    await p.evaluate(() => App.go('b-hub'));
    eq(await p.textContent('#scrTitle'), 'أذكار الصباح');
    await p.evaluate(() => App.go('b-file'));
    await hush(p);
    await p.click('#b-fDup');
    await said(p, /^نُسخ الكتاب، وأنت الآن في النسخة: أذكار الصباح \(نسخة\)\.$/);
    eq(await p.evaluate(() => Books.list.length), 2);
    await p.evaluate(() => App.go('b-file'));
    await hush(p);
    await p.click('#b-fDel');
    eq(await p.textContent('#s-askT'), 'احذف الكتاب «أذكار الصباح (نسخة)»؟');
    eq(await p.evaluate(() => Books.list.length), 2, 'حُذف قبل التأكيد');
    await p.click('#s-askYes');
    await said(p, /^حُذف الكتاب «أذكار الصباح \(نسخة\)»\.$/);
    eq(await cur(p), 'b-list');
    eq(await p.evaluate(() => Books.list.map(e => e.name)), ['أذكار الصباح']);
    noErr(p);
    await close(p);
  });

  await T('3.9 على شاشة هاتف صغيرة (٣٦٠ بكسل) لا يخرج شيء من شاشات الكتاب عن الشاشة', async () => {
    const p = await page({ vp: { width: 360, height: 740 } });
    await mkBook(p, 'quran', FILL_Q);
    const bad = [];
    for (const s of ['b-list', 'b-hub', 'b-lessons', 'b-lesson', 'b-tpl', 'b-look', 'b-pages', 'b-file']) {
      await p.evaluate(s => {
        if (s === 'b-lesson') Books.openLesson(Books.cur.units[0].lessons[0].id);
        else App.go(s);
      }, s);
      await p.waitForTimeout(250);
      const w = await p.evaluate(() => {
        const W = document.documentElement.clientWidth;
        return [...document.querySelectorAll('.screen:not([hidden]) *')]
          .filter(e => {
            const r = e.getBoundingClientRect();
            return r.width && (r.right > W + 1 || r.left < -1);
          })
          .map(e => e.tagName + '#' + e.id)
          .slice(0, 3);
      });
      if (w.length) bad.push(s + ': ' + w.join(','));
    }
    ok(!bad.length, bad.join(' | '));
    noErr(p);
    await close(p);
  });

  /* ---------- ٤) الكتاب كاملًا: أول الكتاب، والكتيّب، والصور ---------- */
  await T(
    '4.1 أول الكتاب بالترتيب: الغلاف، وبيانات الطالب، والمقدمة، والفهرس بأرقام صفحات الدروس، ثم الدروس',
    async () => {
      const p = await page();
      await mkBook(
        p,
        'quran',
        FILL_Q +
          `b.unitsOn=true;b.units[0].t='جزء عمّ';b.front.intro='الحمد لله وحده.\\nهذا كتاب لحلقتنا.';b.author='أبو محمد';b.sub='من النبأ';b.level='المستوى الأول';b.org='حلقة النور';b.year='١٤٤٨هـ';`
      );
      const r = await p.evaluate(() => {
        const L = Books.lay,
          E = Books.E;
        return {
          kinds: L.pages
            .slice(0, L.front)
            .map(pg => pg.kind || pg.pieces.map(q => q.it.kind + ':' + q.it.label).join(',')),
          front: L.front,
          p0: L.lessons.map(a => a.p0),
          d: L.pages.slice(0, L.front).map(pg => E.describePage(L, pg)),
          sum: E.summary(Books.cur, L),
          toc: (() => {
            const c = document.createElement('canvas').getContext('2d'),
              of = c.fillText,
              t = [];
            c.fillText = function (x) {
              t.push(String(x));
              return of.apply(this, arguments);
            };
            const pg = L.pages.find(pg => pg.pieces.some(q => q.it.kind === 'toc'));
            E.drawPage(c, L, pg, 0.05);
            return t;
          })()
        };
      });
      eq(r.kinds.slice(0, 2), ['cover', 'info']);
      ok(/fhead:المقدمة/.test(r.kinds[2]) && /sign:أبو محمد/.test(r.kinds[2]), r.kinds[2]);
      ok(/fhead:الفهرس,toc:الفهرس/.test(r.kinds[3]), r.kinds[3]);
      eq(r.front, 4);
      eq(r.p0[0], 5, 'الدرس الأول بعد أول الكتاب');
      ok(
        /^الصفحة ١، الغلاف بلون زمرّدي: في أعلاه اسم الحلقة «حلقة النور» وتحته زخرفة، ثم لوحة كبيرة بلون الهوية فيها العنوان «كتاب الحفظ» في سطر واحد، وتحته العنوان الفرعي «من النبأ»، ثم «المستوى الأول» في شارة، وفي أسفله «إعداد: أبو محمد»، والعام «١٤٤٨هـ»\.$/.test(
          r.d[0]
        ),
        r.d[0]
      );
      ok(
        /^الصفحة ٢، بيانات الطالب: .*، وتحته ٦ خانات بخطوط نقاط تُكتب باليد: اسم الطالب، والحلقة، والمستوى، واسم المعلّم، وتاريخ البدء، وتاريخ الإتمام\.$/.test(
          r.d[1]
        ),
        r.d[1]
      );
      ok(/وفي أوله الغلاف وصفحة البيانات والمقدمة والفهرس\./.test(r.sum), r.sum);
      const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
      for (const [i, t] of [
        [0, 'الدرس ١: النبأ'],
        [1, 'الدرس ٢: البقرة'],
        [2, 'الدرس ٣: النازعات']
      ]) {
        const k = r.toc.indexOf(t);
        ok(k >= 0 && r.toc[k + 1] === ar(r.p0[i]), t + ' في الفهرس ' + JSON.stringify(r.toc));
      }
      ok(r.toc.includes('الوحدة الأولى: جزء عمّ'), 'عنوان الوحدة في الفهرس');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.2 الغلاف: العنوان الطويل يصغر خطه ليتسع، والطويل جدًا يُنبَّه إليه، والغلاف بلا عنوان يُنبَّه إليه، ولا نص خارج الصفحة',
    async () => {
      const p = await page();
      const r = await p.evaluate(async () => {
        const B = Books,
          o = {};
        B.create('lessons');
        const b = B.cur;
        b.units[0].lessons[0].secs[0].t = 'نص';
        for (const [k, t] of [
          ['short', 'الفقه الميسر'],
          ['long', 'شرح منظومة تحفة الأطفال والغلمان في تجويد القرآن للشيخ سليمان الجمزوري رحمه الله'],
          ['huge', 'عنوان '.repeat(60)],
          ['none', '']
        ]) {
          b.title = t;
          await B.relayout();
          o[k] = B.lay.probs.map(x => x.msg).join(' | ');
        }
        const c = document.createElement('canvas').getContext('2d'),
          of = c.fillText,
          bad = [];
        b.title = 'شرح منظومة تحفة الأطفال والغلمان في تجويد القرآن';
        b.org = 'جمعية تحفيظ القرآن الكريم بالمنطقة الشرقية';
        b.level = 'المستوى الثالث المتقدم';
        b.author = 'الأستاذ عبد الرحمن بن عبد الله';
        await B.relayout();
        const L = B.lay;
        c.fillText = function (t, x, y, mw) {
          const tr = this.getTransform(),
            w = Math.min(this.measureText(t).width, mw || 1e9) * tr.a,
            al = this.textAlign,
            px = tr.e + x * tr.a,
            l = al === 'right' ? px - w : al === 'center' ? px - w / 2 : px;
          if (l < L.G.x0 * 0.1 - 2 || l + w > L.G.x1 * 0.1 + 2) bad.push(String(t));
          return of.apply(this, arguments);
        };
        B.E.drawPage(c, L, L.pages[0], 0.1);
        return { o, bad };
      });
      ok(!/الغلاف|العنوان/.test(r.o.short), r.o.short);
      ok(/صغر خط العنوان في الغلاف/.test(r.o.long) || !/أطول/.test(r.o.long), r.o.long);
      ok(/عنوان الكتاب أطول من لوحة الغلاف حتى بأصغر خط/.test(r.o.huge), r.o.huge);
      ok(/الغلاف بلا عنوان/.test(r.o.none), r.o.none);
      ok(!r.bad.length, 'خارج الصفحة: ' + r.bad.join(' | '));
      noErr(p);
      await close(p);
    }
  );

  await T('4.3 اسم الكتاب أعلى كل صفحة يُنزل المحتوى ولا يُرسم في الغلاف ولا صفحة البيانات', async () => {
    const p = await page();
    await mkBook(p, 'quran', FILL_Q);
    const r = await p.evaluate(async () => {
      const B = Books,
        b = B.cur,
        y0 = B.lay.G.y0;
      b.look.header = true;
      await B.relayout();
      const L = B.lay,
        seen = [];
      for (const i of [0, 1, L.front]) {
        const c = document.createElement('canvas').getContext('2d'),
          of = c.fillText;
        c.fillText = function (t) {
          if (t === 'كتاب الحفظ') seen.push(i);
          return of.apply(this, arguments);
        };
        B.E.drawPage(c, L, L.pages[i], 0.05);
      }
      return { d: L.G.y0 - y0, head: L.G.yHead, seen, front: L.front };
    });
    ok(r.d > 0 && r.head > 0, JSON.stringify(r));
    eq(r.seen.filter(i => i === r.front).length, 1, 'اسم الكتاب في صفحة الدرس');
    ok(!r.seen.includes(1), 'في صفحة البيانات');
    noErr(p);
    await close(p);
  });

  await T('4.4 الكتيّب: كل صفحة مرة واحدة، وترتيب الطيّ للكتاب العربي، وملف PDF بأوراق A4 بالعرض', async () => {
    const p = await page();
    const o = await p.evaluate(() => {
      const r = {};
      for (let n = 1; n <= 13; n++) r[n] = Books.E.bookletOrder(n);
      return r;
    });
    for (const n in o) {
      const f = o[n].flat(),
        N = Math.ceil(n / 4) * 4;
      eq(o[n].length, N / 2, 'وجوه ' + n);
      for (let i = 0; i < n; i++) eq(f.filter(x => x === i).length, 1, 'الصفحة ' + i + ' من ' + n);
      eq(f.filter(x => x < 0).length, N - n, 'البيضاء ' + n);
    }
    eq(
      o[8],
      [
        [0, 7],
        [6, 1],
        [2, 5],
        [4, 3]
      ],
      'ترتيب ٨ صفحات'
    );
    await mkBook(
      p,
      'adhkar',
      `b.look.size='a5';const L=b.units[0].lessons;L[0].secs[0].t='سبحان الله';for(let i=0;i<4;i++){const l=M.freshLesson(b.tpl,'ذكر '+i);l.secs[0].t='الحمد لله';L.push(l)}`
    );
    const n = await p.evaluate(() => Books.lay.pages.length);
    await p.evaluate(() => App.go('b-hub'));
    ok(!(await p.isDisabled('#b-booklet')), 'زر الكتيّب معطّل في A5');
    await hush(p);
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#b-booklet')]);
    ok(/ - كتيب\.pdf$/.test(d.suggestedFilename()), d.suggestedFilename());
    const m = await said(p, /اطبعه على الوجهين/, 60000);
    const sh = Math.ceil(n / 4);
    ok(new RegExp('فيه ' + (sh === 1 ? 'ورقة واحدة' : sh === 2 ? 'ورقتان' : '[٠-٩]+ أوراق')).test(m), m);
    const doc = await PDFDocument.load(fs.readFileSync(await d.path()));
    eq(doc.getPageCount(), sh * 2, 'الوجوه');
    const z = doc.getPage(0).getSize();
    ok(Math.abs(z.width - 841.9) < 1 && Math.abs(z.height - 595.3) < 1, JSON.stringify(z));
    await p.evaluate(async () => {
      Books.cur.look.size = 'a4';
      await Books.relayout();
    });
    ok(await p.isDisabled('#b-booklet'), 'الكتيّب متاح في A4');
    noErr(p);
    await close(p);
  });

  await T('4.5 صور الصفحات: ملف مضغوط فيه صورة لكل صفحة بالترتيب', async () => {
    const p = await page();
    const n = await mkBook(p, 'kids', `b.units[0].lessons[0].secs[0].t='نشاط';`);
    await p.evaluate(() => App.go('b-hub'));
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#b-imgs')]);
    ok(/ - صور\.zip$/.test(d.suggestedFilename()), d.suggestedFilename());
    const JSZip = require(path.join(ROOT, 'node_modules/jszip'));
    const z = await JSZip.loadAsync(fs.readFileSync(await d.path()));
    const names = Object.keys(z.files).sort();
    eq(
      names,
      Array.from({ length: n }, (_, i) => 'صفحة ' + String(i + 1).padStart(2, '0') + '.jpg')
    );
    const b = await z.file(names[0]).async('uint8array');
    ok(b[0] === 0xff && b[1] === 0xd8, 'ليست JPEG');
    noErr(p);
    await close(p);
  });

  await T(
    '4.6 شاشتا «بيانات الكتاب» و«أول الكتاب»: الخانات تُحفظ، وكل خيار يُعلَن مع أثره، والمقدمة تُزيح الدروس',
    async () => {
      const p = await page();
      await p.evaluate(() => {
        Books.create('lessons');
        App.go('b-info');
      });
      for (const [k, v] of [
        ['title', 'الآداب'],
        ['sub', 'للصغار'],
        ['level', 'الأول'],
        ['org', 'حلقة الفجر'],
        ['author', 'المعلّم'],
        ['year', '١٤٤٨']
      ])
        await p.fill('#b-' + k, v);
      await p.waitForTimeout(500);
      const b = await p.evaluate(() => Books.cur);
      eq(
        [b.title, b.sub, b.level, b.org, b.author, b.year],
        ['الآداب', 'للصغار', 'الأول', 'حلقة الفجر', 'المعلّم', '١٤٤٨']
      );
      await p.evaluate(() => App.go('b-front'));
      eq(
        await p.evaluate(() => Books.lay.pages.map(x => x.kind || (x.pieces[0] && x.pieces[0].it.kind))),
        ['cover', 'info', 'lesson'],
        'الدرس الأول في صفحة وحده بعد أول الكتاب'
      );
      await hush(p);
      await p.uncheck('#b-fcover');
      ok(
        /^لا غلاف للكتاب\. صار الكتاب صفحتين بعد أن كان ٣ صفحات\./.test(await said(p, /^لا غلاف للكتاب\./)),
        await p.textContent('#status')
      );
      await hush(p);
      await p.check('#b-fcover');
      await said(p, /^للكتاب غلاف\. صار الكتاب ٣ صفحات بعد أن كان صفحتين\./);
      await hush(p);
      await p.check('#b-ftoc');
      await p.uncheck('#b-ftoc');
      await said(p, /^لا فهرس\./);
      await p.check('#b-ftoc');
      await said(p, /^في أول الكتاب فهرس الدروس\. يظهر حين يكون في الكتاب درسان أو أكثر\./);
      await p.fill('#b-ffields', 'الاسم\nالجوال');
      await p.fill('#b-fintro', 'مقدمة قصيرة');
      await p.waitForTimeout(900);
      const r = await p.evaluate(() => ({
        f: Books.cur.front,
        front: Books.lay.front,
        d: Books.E.describePage(Books.lay, Books.lay.pages[1])
      }));
      eq(r.f.fields, 'الاسم\nالجوال');
      eq(r.front, 3, 'الغلاف والبيانات والمقدمة');
      ok(/خانتان بخطوط نقاط تُكتب باليد: الاسم، والجوال\./.test(r.d), r.d);
      noErr(p);
      await close(p);
    }
  );

  /* ---------- ٥) أنواع أخرى: الأسئلة، والمتابعة، والمساحة، والصورة، والمصدر، والكلمات المشروحة ---------- */
  const FILL_N = `b.front.cover=false;b.front.info=false;const l=b.units[0].lessons[0];l.secs=[];
const q=M.freshSec('quiz',{title:'أسئلة'});q.t='ما معنى «الصبر»؟\\nأكمل: الصبر ... الإيمان\\nكم ركعة في الفجر؟\\n- ركعتان\\n- ثلاث';l.secs.push(q);
const tf=M.freshSec('quiz',{style:'tf'});tf.t='الصبر من الإيمان.\\nالفجر أربع ركعات.';l.secs.push(tf);
l.secs.push(M.freshSec('track',{cnt:3}));l.secs.push(M.freshSec('space',{cnt:4}));l.secs.push(M.freshSec('space',{style:'frame',cnt:40}));
const bx=M.freshSec('box');bx.t='الصبر ثلاثة أنواع.';bx.src='كتاب للتجربة';l.secs.push(bx);
const cv=document.createElement('canvas');cv.width=300;cv.height=200;cv.getContext('2d').fillRect(0,0,300,200);
const im=M.freshSec('image',{w:'half'});Object.assign(im,{img:cv.toDataURL('image/png'),iw:300,ih:200,alt:'مربع أسود',t:'تعليق'});l.secs.push(im);
const im2=M.freshSec('image');Object.assign(im2,{img:cv.toDataURL('image/png'),iw:300,ih:200});l.secs.push(im2);`;
  await T(
    '5.1 الأسئلة وجدول المتابعة والمساحة والصورة ومصدر المربع: تُرسم داخل الصفحة، وتُوصف، ويُنبَّه إلى ما يلزم',
    async () => {
      const p = await page();
      await mkBook(p, 'blank', FILL_N);
      const r = await p.evaluate(() => {
        const L = Books.lay,
          E = Books.E,
          G = L.G,
          bad = [],
          txt = [];
        let imgs = 0;
        for (const pg of L.pages) {
          for (const q of pg.pieces) if (q.y < G.y0 - 0.5 || q.y + q.f.h > G.y1 + 0.5) bad.push(pg.n + ':' + q.it.kind);
          const c = document.createElement('canvas').getContext('2d'),
            of = c.fillText,
            od = c.drawImage;
          c.fillText = function (t) {
            txt.push(String(t));
            return of.apply(this, arguments);
          };
          c.drawImage = function (im) {
            if (im instanceof HTMLImageElement && im.src.startsWith('data:image/png')) imgs++;
            return od.apply(this, arguments);
          };
          E.drawPage(c, L, pg, 0.05);
        }
        return {
          d: L.pages.map(pg => E.describePage(L, pg)).join(' '),
          probs: L.probs.map(x => x.msg),
          bad,
          imgs,
          src: txt.includes('المصدر: كتاب للتجربة')
        };
      });
      for (const f of [
        '«أسئلة»: ٣ أسئلة، منها أسئلة باختيارات، وتحت كل سؤال بلا اختيارات سطران للإجابة',
        'سؤالان، أمام كل عبارة قوسان لصح أو خطأ',
        'جدول متابعة فيه ٣ صفوف فارغة، أعمدته: التاريخ، التسميع، التقدير، توقيع المعلّم',
        '٤ أسطر للكتابة',
        'إطار فارغ للرسم',
        'مربع «فائدة»',
        'صورة «مربع أسود» بنصف عرض الصفحة، وتحتها تعليق',
        'صورة بلا وصف'
      ])
        ok(r.d.includes(f), 'الوصف بلا: ' + f + ' — ' + r.d);
      ok(r.probs.includes('الدرس ١: إطار الرسم أطول من صفحة، فصار بطول الصفحة.'), r.probs.join(' | '));
      ok(r.probs.includes('الدرس ١: صورة بلا وصف. اكتب وصفها ليُقرأ لك في وصف الصفحة.'), r.probs.join(' | '));
      eq(r.bad, [], 'خارج الحدود');
      eq(r.imgs, 2, 'الصورتان');
      ok(r.src, 'المصدر في المربع');
      noErr(p);
      await close(p);
    }
  );

  await T('5.2 الكلمات المشروحة تُلوَّن في الآيات ولو اختلف الرسم، ويُنبَّه إلى ما لم يوجد منها', async () => {
    const p = await page();
    const u = await p.evaluate(() => {
      const M = Books.M,
        s = M.skel,
        m = M.skelMatch;
      return [
        s('يَتَسَآءَلُونَ') === s('يتساءلون'),
        m(s('وَٱلۡجِبَالَ'), s('الجبال')),
        m(s('وَٱلۡجِبَالَ'), s('جبال')),
        s('ٱلصَّلَوٰةَ') === s('الصلاة'),
        s('ٱلۡمَلَٰٓئِكَةِ') === s('الملائكة'),
        m(s('بِٱلۡحَقِّ'), s('الحق')),
        !m(s('قَالَ'), s('ال')),
        !m(s('عَلِيمٌ'), s('عظيم')),
        M.meanings({
          secs: [
            {
              k: 'table',
              title: 'أحكام',
              head: true,
              rows: [
                ['الحكم', 'مثاله'],
                ['إظهار', 'من آمن']
              ]
            }
          ]
        }).length === 0
      ];
    });
    eq(u, [true, true, true, true, true, true, true, true, true]);
    await mkBook(
      p,
      'quran',
      FILL_Q +
        `b.front.cover=false;b.front.info=false;const m=b.units[0].lessons[0].secs[1];m.t='الكلمة: معناها\\nعمّ: عن أي شيء\\nالنبأ العظيم: الخبر العظيم\\nمهادًا: فراشًا\\nكلمة غائبة: للتجربة';m.rows=M.tableRows(m.t,':');`
    );
    const look = () =>
      p.evaluate(() => {
        const L = Books.lay,
          E = Books.E,
          S = Books.M.skel,
          pg = L.pages[L.lessons[0].p0 - 1],
          c = document.createElement('canvas').getContext('2d'),
          of = c.fillText,
          t = [];
        c.fillText = function (x) {
          t.push([String(x), String(this.fillStyle)]);
          return of.apply(this, arguments);
        };
        E.drawPage(c, L, pg, 0.05);
        const col = w => (t.find(([x]) => S(x) === S(w)) || [])[1];
        return {
          d: E.describePage(L, pg),
          probs: L.probs.filter(x => /معاني الكلمات/.test(x.msg)).map(x => x.msg),
          hi: col('عم'),
          plain: col('يتساءلون')
        };
      });
    let r = await look();
    ok(/ملوّن فيها ٤ كلمات مشروحة/.test(r.d), r.d);
    ok(r.hi && r.plain && r.hi !== r.plain, 'لون الكلمة المشروحة ' + r.hi + ' ' + r.plain);
    eq(r.probs, [
      'الدرس ١: من معاني الكلمات لم أجد في الآيات كلمة واحدة: «كلمة غائبة». إن أردت تلوينها فاكتبها في الجدول كما هي في الآيات.'
    ]);
    await p.evaluate(async () => {
      Books.cur.units[0].lessons[0].secs[0].mark = false;
      await Books.relayout();
    });
    r = await look();
    ok(!/ملوّن/.test(r.d), r.d);
    eq(r.probs, []);
    eq(r.hi, r.plain, 'بلا تلوين');
    noErr(p);
    await close(p);
  });

  await T('5.3 المحرر: الأسئلة تُفهم وتُقال، والصورة تُختار فتُصغَّر وتُوصف، ومصدر المربع، وتلوين الكلمات', async () => {
    const p = await page();
    await p.evaluate(() => {
      Books.create('blank');
      Books.openLesson(Books.cur.units[0].lessons[0].id);
    });
    await p.waitForSelector('#b-addSec');
    const last = () =>
      p.evaluate(() => {
        const s = Books.cur.units[0].lessons[0].secs;
        return s[s.length - 1].id;
      });
    await p.selectOption('#b-addSecK', 'quiz');
    await hush(p);
    await p.click('#b-addSec');
    await said(p, /^أُضيف قسم «أسئلة وتمارين»/);
    const qid = await last();
    await p.fill('#b-t-' + qid, 'ما معنى الصبر؟\nأكمل: الصبر ... الإيمان\nكم ركعة في الفجر؟\n- ركعتان\n- ثلاث');
    eq(await p.textContent('#b-qsay-' + qid), 'فهمت ٣ أسئلة، منها سؤال باختيارات، وسؤال فيه فراغ.');
    await hush(p);
    await p.selectOption('#b-cnt-' + qid, '3');
    await said(p, /^تحت كل سؤال ٣ أسطر للإجابة\./);
    await hush(p);
    await p.selectOption('#b-qstyle-' + qid, 'tf');
    await said(p, /^صح أو خطأ: قوسان أمام كل عبارة\./);
    ok(!(await p.$('#b-cnt-' + qid)), 'لا أسطر إجابة في صح أو خطأ');
    await p.selectOption('#b-addSecK', 'image');
    await hush(p);
    await p.click('#b-addSec');
    await said(p, /^أُضيف قسم «صورة»/);
    const iid = await last();
    const png = await p.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 3000;
      c.height = 2000;
      const x = c.getContext('2d');
      x.fillStyle = '#2a7';
      x.fillRect(0, 0, 3000, 2000);
      return c.toDataURL('image/png').split(',')[1];
    });
    await hush(p);
    await p.setInputFiles('#b-img-' + iid, {
      name: 'شعار الحلقة.png',
      mimeType: 'image/png',
      buffer: Buffer.from(png, 'base64')
    });
    const m = await said(p, /^أُضيفت الصورة/, 30000);
    ok(/^أُضيفت الصورة: أفقية، وحجمها [٠-٩]+ كيلوبايت\. وصفها الآن اسم ملفها «شعار الحلقة»، فغيّره إن شئت\./.test(m), m);
    const s = await p.evaluate(id => Books.cur.units[0].lessons[0].secs.find(x => x.id === id), iid);
    eq([s.iw, s.ih, s.alt, s.img.slice(0, 15)], [1600, 1067, 'شعار الحلقة', 'data:image/jpeg']);
    ok(
      /^في القسم صورة أفقية، حجمها [٠-٩]+ كيلوبايت، ووصفها «شعار الحلقة»\.$/.test(
        await p.textContent('#b-img-' + iid + '-h')
      ),
      'وصف الصورة في المحرر'
    );
    await hush(p);
    await p.selectOption('#b-imgw-' + iid, 'half');
    await said(p, /^الصورة بنصف عرض الصفحة\./);
    await hush(p);
    await p.setInputFiles('#b-img-' + iid, { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') });
    await said(p, /^هذا الملف ليس صورة/);
    await p.evaluate(() => {
      Books.create('quran');
      Books.openLesson(Books.cur.units[0].lessons[0].id);
    });
    const ids = await p.evaluate(() => Books.cur.units[0].lessons[0].secs.map(s => s.id));
    await p.waitForSelector('#b-src-' + ids[2]);
    await hush(p);
    await p.uncheck('#b-mark-' + ids[0]);
    await said(p, /^لا تلوين للكلمات في الآيات\./);
    eq(await p.evaluate(() => Books.cur.units[0].lessons[0].secs[0].mark), false);
    noErr(p);
    await close(p);
  });

  await T('5.4 حفظ الأنواع الجديدة: تبقى حقولها بعد الحفظ والفتح، والقيم الخاطئة تُصحَّح', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const M = Books.M,
        b = M.fresh('blank'),
        l = b.units[0].lessons[0];
      l.secs = [
        { id: 'q1', k: 'quiz', title: '', t: 'س؟', style: 'tf', cnt: 5, num: false },
        { id: 't1', k: 'track', title: '', t: 'أ\nب', cnt: 99 },
        { id: 's1', k: 'space', title: '', style: 'zzz', cnt: 0 },
        { id: 'i1', k: 'image', title: '', img: 'javascript:alert(1)', iw: 10, ih: 5, alt: 'و', w: 'huge' },
        {
          id: 'i2',
          k: 'image',
          title: '',
          img: 'data:image/png;base64,AAAA',
          iw: 10,
          ih: 5,
          alt: 'و',
          w: 'half',
          t: 'ت'
        },
        { id: 'b1', k: 'box', title: '', t: 'ن', style: 'note', src: 'م' },
        { id: 'r1', k: 'quran', title: '', s: 78, a: 1, b: 5, mark: false }
      ];
      const n = M.normBook(JSON.parse(JSON.stringify(b)), b.id),
        x = Object.fromEntries(n.units[0].lessons[0].secs.map(s => [s.id, s]));
      return [
        x.q1.style,
        x.q1.cnt,
        x.q1.num,
        x.t1.cnt,
        x.t1.t,
        x.s1.style,
        x.s1.cnt,
        x.i1.img,
        x.i1.w,
        x.i2.img,
        x.i2.w,
        x.i2.t,
        x.b1.src,
        x.r1.mark,
        M.filled(x.i1),
        M.filled(x.s1)
      ];
    });
    eq(r, [
      'tf',
      5,
      false,
      30,
      'أ\nب',
      'lines',
      1,
      '',
      'full',
      'data:image/png;base64,AAAA',
      'half',
      'ت',
      'م',
      false,
      false,
      true
    ]);
    noErr(p);
    await close(p);
  });

  /* ---------- ٦) الاستيراد والمكتبة: وورد، والجدول من ملف، والتحويل والنسخ، وقوالبي ---------- */
  const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  async function mkDocx(p) {
    const JSZip = require(path.join(ROOT, 'node_modules/jszip'));
    const png = await p.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 60;
      c.height = 40;
      c.getContext('2d').fillRect(0, 0, 60, 40);
      return c.toDataURL('image/png').split(',')[1];
    });
    const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"',
      P = (t, st, np) =>
        '<w:p>' +
        (st || np
          ? '<w:pPr>' +
            (st ? '<w:pStyle w:val="' + st + '"/>' : '') +
            (np ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : '') +
            '</w:pPr>'
          : '') +
        '<w:r><w:t xml:space="preserve">' +
        t +
        '</w:t></w:r></w:p>',
      IMG = (rid, alt) =>
        '<w:p><w:r><w:drawing><wp:inline><wp:docPr id="1" name="x"' +
        (alt ? ' descr="' + alt + '"' : '') +
        '/><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="' +
        rid +
        '"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>',
      C = t => '<w:tc><w:p><w:r><w:t>' + t + '</w:t></w:r></w:p></w:tc>';
    const body =
      P('كتاب الآداب', 'Title') +
      P('مقدمة الكتاب.') +
      P('آداب الطعام', 'a1') +
      P('التسمية', 'Heading2') +
      '<w:p><w:r><w:t xml:space="preserve">يسمّي المسلم </w:t></w:r><w:r><w:t>قبل الأكل.</w:t></w:r></w:p>' +
      P('وهي سنة.') +
      P('بسم الله', '', 1) +
      P('الأكل باليمين', '', 1) +
      P('فائدة', 'Heading3') +
      '<w:p><w:r><w:t>باقٍ</w:t></w:r><w:del><w:r><w:delText>محذوف</w:delText></w:r></w:del></w:p><w:tbl><w:tr>' +
      C('الكلمة') +
      C('معناها') +
      '</w:tr><w:tr>' +
      C('يمين') +
      C('اليد اليمنى') +
      '</w:tr></w:tbl>' +
      IMG('rId5', 'صحن طعام') +
      P('الحمد', 'Heading2') +
      P('يحمد الله بعد الأكل.') +
      P('آداب النوم', 'a1') +
      P('الوضوء قبل النوم', 'Heading2') +
      P('يتوضأ ثم ينام.') +
      IMG('rId6', '');
    const z = new JSZip();
    z.file(
      'word/document.xml',
      '<w:document ' +
        W +
        ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>' +
        body +
        '</w:body></w:document>'
    );
    z.file(
      'word/styles.xml',
      '<w:styles ' +
        W +
        '><w:style w:type="paragraph" w:styleId="a1"><w:name w:val="heading 1"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/></w:style></w:styles>'
    );
    z.file(
      'word/numbering.xml',
      '<w:numbering ' +
        W +
        '><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'
    );
    z.file(
      'word/_rels/document.xml.rels',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId5" Type="image" Target="media/image1.png"/><Relationship Id="rId6" Type="image" Target="media/image2.emf"/></Relationships>'
    );
    z.file('word/media/image1.png', Buffer.from(png, 'base64'));
    z.file('word/media/image2.emf', Buffer.from('not an image'));
    return { name: 'آداب.docx', mimeType: DOCX_MIME, buffer: await z.generateAsync({ type: 'nodebuffer' }) };
  }
  const shape = () =>
    Books.cur.units
      .map(
        u =>
          u.t +
          '[' +
          u.lessons
            .map(l => l.t + ':' + l.secs.map(s => s.k + (s.k === 'list' ? (s.num ? '#' : '•') : '')).join(','))
            .join(' / ') +
          ']'
      )
      .join(' ');

  await T(
    '6.1 كتاب من ملف وورد: العناوين وحدات ودروس، والفقرات والقوائم والجداول والصور أقسام، وما قبل أول عنوان مقدمة، ثم دروس تُضاف من ملف',
    async () => {
      const p = await page();
      const f = await mkDocx(p);
      await p.evaluate(() => App.go('b-list'));
      await hush(p);
      await p.setInputFiles('#b-docxNew', f);
      const m = await said(p, /^صنعت كتاب/, 60000);
      ok(
        m.startsWith(
          'صنعت كتاب «كتاب الآداب» من الملف: وحدتان، و٣ دروس، فيها ٥ فقرات، وعنوان فرعي واحد، وقائمة واحدة، وجدول واحد، وصورة واحدة. ولم أنقل صورة واحدة لأن صيغتها لا تُفتح في المتصفح. والنص الذي قبل أول عنوان صار مقدمة الكتاب.'
        ),
        m
      );
      eq(await cur(p), 'b-hub');
      const r = await p.evaluate(s => {
        const b = Books.cur,
          l = b.units[0].lessons[0];
        return {
          shape: new Function('return (' + s + ')()')(),
          intro: b.front.intro,
          on: b.unitsOn,
          t: l.secs[0].t,
          list: l.secs[1].t,
          head: l.secs[2].t,
          p2: l.secs[3].t,
          rows: l.secs[4].rows,
          alt: l.secs[5].alt,
          img: l.secs[5].img.slice(0, 10)
        };
      }, shape.toString());
      eq(
        r.shape,
        'آداب الطعام[التسمية:para,list#,head,para,table,image / الحمد:para] آداب النوم[الوضوء قبل النوم:para]'
      );
      eq(
        [r.intro, r.on, r.t, r.list, r.head, r.p2, r.alt, r.img],
        [
          'مقدمة الكتاب.',
          true,
          'يسمّي المسلم قبل الأكل.\nوهي سنة.',
          'بسم الله\nالأكل باليمين',
          'فائدة',
          'باقٍ',
          'صحن طعام',
          'data:image'
        ]
      );
      eq(r.rows, [
        ['الكلمة', 'معناها'],
        ['يمين', 'اليد اليمنى']
      ]);
      await p.evaluate(() => App.go('b-lessons'));
      await hush(p);
      await p.setInputFiles('#b-docxAdd', f);
      ok(/^أضفت من الملف وحدتان، و٣ دروس/.test(await said(p, /^أضفت من الملف/, 60000)), 'الإضافة');
      eq(await p.evaluate(() => [Books.cur.units.length, Books.M.lessonsOf(Books.cur).length]), [4, 6]);
      await hush(p);
      await p.setInputFiles('#b-docxAdd', { name: 'x.doc', mimeType: 'application/msword', buffer: Buffer.from('x') });
      await said(p, /^اختر ملف وورد بصيغة docx/);
      await hush(p);
      await p.setInputFiles('#b-docxAdd', { name: 'x.docx', mimeType: DOCX_MIME, buffer: Buffer.from('not a zip') });
      await said(p, /^تعذّرت قراءة الملف/, 30000);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '6.2 تحويل القسم إلى نوع آخر يبقي نصه، ونسخ القسم إلى درس آخر، ونسخ الدرس في الكتاب نفسه وإلى كتاب آخر',
    async () => {
      const p = await page();
      const other = await p.evaluate(() => {
        Books.create('blank');
        const b = Books.cur;
        b.title = 'كتاب آخر';
        Store.set('muin-book-' + b.id, JSON.stringify(b));
        return b.id;
      });
      await p.evaluate(() => {
        Books.create('lessons');
        const b = Books.cur,
          M = Books.M;
        b.units[0].lessons.push(M.freshLesson(b.tpl, 'الثاني'));
        b.units[0].lessons[0].secs[0].t = 'عن عمر رضي الله عنه قال\nإنما الأعمال بالنيات';
        Books.relayout();
        Books.openLesson(b.units[0].lessons[0].id);
      });
      const [sid, l2] = await p.evaluate(() => [
        Books.cur.units[0].lessons[0].secs[0].id,
        Books.cur.units[0].lessons[1].id
      ]);
      await p.waitForSelector('#b-sec-' + sid);
      await hush(p);
      await p.selectOption('#b-sconv-' + sid, 'hadith');
      ok(/^صار القسم حديث\./.test(await said(p, /^صار القسم/)), 'التحويل');
      eq(
        await p.evaluate(id => {
          const s = Books.cur.units[0].lessons[0].secs.find(x => x.id === id);
          return [s.k, s.t];
        }, sid),
        ['hadith', 'عن عمر رضي الله عنه قال\nإنما الأعمال بالنيات']
      );
      await hush(p);
      await p.selectOption('#b-sconv-' + sid, 'table');
      await said(p, /^صار القسم جدول\./);
      await hush(p);
      await p.selectOption('#b-scopy-' + sid, l2);
      await p.click('#b-scopyGo-' + sid);
      ok(/^نُسخ القسم إلى آخر الدرس ٢\./.test(await said(p, /^نُسخ القسم/)), 'نسخ القسم');
      eq(
        await p.evaluate(() => {
          const L = Books.cur.units[0].lessons;
          return [L[1].secs.map(s => s.k).join(), L[1].secs[L[1].secs.length - 1].id !== L[0].secs[0].id];
        }),
        ['para,box,quiz,table', true]
      );
      await p.click('summary:has-text("انسخ هذا الدرس")');
      await hush(p);
      await p.click('#b-copyLesson');
      {
        const m = await said(p, /^نُسخ الدرس/);
        ok(/^نُسخ الدرس، والنسخة بعده: الدرس ٢\./.test(m), m);
      }
      eq(await p.evaluate(() => Books.cur.units[0].lessons.length), 3);
      await hush(p);
      await p.selectOption('#b-copyTo', other);
      await p.click('#b-copyLesson');
      eq(await said(p, /^نُسخ الدرس ١ /), 'نُسخ الدرس ١ إلى كتاب «كتاب آخر»، فصار فيه الدرس ٢. وبقي هذا الكتاب مفتوحًا.');
      const mine = await p.evaluate(() => Books.cur.id);
      eq(
        await p.evaluate(o => {
          Books.open(o);
          return Books.M.lessonsOf(Books.cur)
            .map(l => l.secs.map(s => s.k).join())
            .join(' / ');
        }, other),
        'para / table,box,quiz'
      );
      ok(mine !== other);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '6.3 «قوالبي»: يُحفظ نموذج الدرس وشكل الكتاب باسم، فيبدأ منه كتاب جديد، ويُحدَّث ويُحذف بتأكيد، ولا يُحسب كتابًا',
    async () => {
      const p = await page();
      const src = await p.evaluate(() => {
        Books.create('kids');
        App.go('b-tpl');
        const b = Books.cur;
        return [b.tpl.map(s => s.k).join(), JSON.stringify(b.look)];
      });
      await p.fill('#b-utplName', 'كراسة الحروف');
      await hush(p);
      await p.click('#b-utplSave');
      ok(/^حُفظ القالب «كراسة الحروف»/.test(await said(p, /^حُفظ القالب/)), 'الحفظ');
      await hush(p);
      await p.click('#b-utplSave');
      await said(p, /^حُدّث القالب «كراسة الحروف»/);
      const tid = await p.evaluate(() => {
        App.go('b-list');
        const s = Books.utpls();
        return s.length === 1 && s[0].id;
      });
      ok(tid, 'قالب واحد');
      await p.waitForSelector('#b-utpl-' + tid);
      const n0 = await p.evaluate(() => Books.list.length);
      await hush(p);
      await p.click('#b-utpl-' + tid);
      await said(p, /^كتاب جديد من قالبك «كراسة الحروف»/);
      eq(await cur(p), 'b-hub');
      eq(
        await p.evaluate(() => {
          const b = Books.cur;
          return [b.title, b.tpl.map(s => s.k).join(), JSON.stringify(b.look), Books.M.lessonsOf(b).length];
        }),
        ['كراسة الحروف', src[0], src[1], 1]
      );
      eq(await p.evaluate(() => Books.list.length), n0 + 1, 'كتاب واحد جديد، والقالب ليس كتابًا');
      await p.evaluate(() => App.go('b-list'));
      await hush(p);
      await p.click('#b-utplDel-' + tid);
      eq(await p.textContent('#s-askT'), 'احذف القالب «كراسة الحروف»؟');
      await hush(p);
      await p.click('#s-askYes');
      await said(p, /^حُذف القالب «كراسة الحروف»/);
      eq(
        await p.evaluate(() => [
          Books.utpls().length,
          Books.M.normUTpls({
            v: 1,
            list: [{ id: 'x', name: '', slots: [{ k: 'para' }] }, { id: 'y', name: 'ب', slots: [] }, 'z']
          }).length
        ]),
        [0, 0]
      );
      noErr(p);
      await close(p);
    }
  );

  await T('6.4 الجدول من ملف CSV أو نص بمسافات الجدولة، بترميز UTF-8 أو UTF-16', async () => {
    const p = await page();
    await p.evaluate(() => {
      Books.create('quran');
      Books.openLesson(Books.cur.units[0].lessons[0].id);
    });
    const tid = await p.evaluate(() => Books.cur.units[0].lessons[0].secs[1].id);
    await p.waitForSelector('#b-tfile-' + tid);
    await hush(p);
    await p.setInputFiles('#b-tfile-' + tid, {
      name: 'معاني.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('﻿الكلمة,معناها\nعمّ,"عن أي شيء، وعمّ يسألون"\nمهادا,فراشا\n')
    });
    {
      const m = await said(p, /^ملأت الجدول/);
      ok(m.startsWith('ملأت الجدول من الملف: عمودان، وصفان بعد صف العناوين.'), m);
    }
    eq(await p.evaluate(id => Books.cur.units[0].lessons[0].secs.find(s => s.id === id).rows, tid), [
      ['الكلمة', 'معناها'],
      ['عمّ', 'عن أي شيء، وعمّ يسألون'],
      ['مهادا', 'فراشا']
    ]);
    await hush(p);
    await p.setInputFiles('#b-tfile-' + tid, {
      name: 'م.txt',
      mimeType: 'text/plain',
      buffer: Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('الكلمة\tمعناها\nسباتا\tراحة', 'utf16le')])
    });
    await said(p, /^ملأت الجدول من الملف: عمودان، وصف واحد بعد صف العناوين\./);
    noErr(p);
    await close(p);
  });

  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.length - pass;
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const md =
    '# نتائج اختبارات مصمم الكتب\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    secs +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  fs.writeFileSync(require('./lib').results('book'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
