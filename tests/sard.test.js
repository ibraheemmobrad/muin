// اختبارات مجالس السرد: التبويب والقائمة والإضافة، والمواعيد بالقوائم، والمجلس والعدّادان والحد والإلغاء،
// وسلّم النتائج وفحصه، وبطاقة النتيجة ورسالتها، والتعليمات وتصميمها، والمشاركة، والحفظ والنوافذ والنسخ الاحتياطي،
// وقارئ الشاشة (axe، والتمرير الأفقي، وحجم الأزرار).
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/sard.test.js
const { sure } = require('./lib');
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..'),
  { FILE, external } = require('./lib');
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
  process.stdout.write(results[results.length - 1][0]);
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
async function page(o = {}) {
  const ctx =
    o.ctx ||
    (await browser.newContext({
      viewport: o.vp || { width: 390, height: 844 },
      colorScheme: o.dark ? 'dark' : 'light',
      acceptDownloads: true
    }));
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text()))
      p.errors.push('console: ' + m.text());
  });
  if (o.init) await p.addInitScript(o.init);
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
async function said(p, re, ms = 10000) {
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
const focused = p =>
  p.evaluate(
    () =>
      new Promise(r =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(document.activeElement && document.activeElement.id)))
      )
  );
const stu = (p, id) => p.evaluate(id => Sard.d.students.find(s => s.id === id), id);
/** طالب يُضاف من شاشته كما يضيفه المعلّم */
async function addStu(p, name, level, curr) {
  await p.evaluate(() => App.go('r-list'));
  await p.click('#r-addBtn');
  await p.fill('#r-name', name);
  if (level) await p.fill('#r-level', level);
  if (curr != null) await p.fill('#r-cur', curr);
  await hush(p);
  await p.click('#r-addGo');
  await said(p, /^أضفت /);
  return p.evaluate(n => Sard.d.students.find(s => s.name === n).id, name);
}
/** طالب أنهى مجلسه: أخطاء وتنبيهات، ثم «انتهى المجلس» */
async function done(p, id, m, a) {
  await p.evaluate(id => Sard.open(id) && App.go('r-student'), id);
  for (let i = 0; i < m; i++) await p.click('#r-mPlus');
  for (let i = 0; i < a; i++) await p.click('#r-aPlus');
  await hush(p);
  await p.click('#r-finish');
  await said(p, /^انتهى المجلس\./);
}

(async () => {
  browser = await chromium.launch();

  /* ---------- ١) التبويب والقائمة والإضافة والمواعيد ---------- */
  await T(
    '1.1 تبويب «السرد»: Alt+6 يفتح «مجالس السرد» وهي تدعو لأول طالب، وتبويب «الطلاب» معلَّم، ومنه تُفتح',
    async () => {
      const p = await page();
      await p.keyboard.press('Alt+6');
      eq(await cur(p), 'r-list');
      eq(await p.textContent('#scrTitle'), 'مجالس السرد');
      eq(await p.getAttribute('.tabbar button[data-tab=studs]', 'aria-current'), 'page');
      ok(
        /^لا طلاب بعد\. حين يُتمّ طالب مستوى، أضفه هنا/.test(await p.textContent('#r-listHint')),
        await p.textContent('#r-listHint')
      );
      ok(!(await p.$('#r-students')), 'قائمة طلاب وهي فارغة');
      await p.click('.tabbar button[data-tab=studs]');
      await p.click('#u-segT');
      await p.click('#u-list [data-go=r-list]');
      eq(await cur(p), 'r-list');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '1.2 إضافة طالب: الاسم أولًا، والموعد التقديري أقرب يوم مجلس بعد مدة الاستعداد، والتركيز عليه في القائمة، والمقرر يُتذكَّر للمستوى ولو كُتب بطريقة أخرى',
    async () => {
      const p = await page();
      await p.keyboard.press('Alt+6');
      await p.click('#r-addBtn');
      eq(await cur(p), 'r-add');
      await hush(p);
      await p.click('#r-addGo');
      await said(p, /^اكتب اسم الطالب أولًا\.$/);
      eq(await focused(p), 'r-name');
      const want = await p.evaluate(() => {
        const d = new Date();
        d.setDate(d.getDate() + 7);
        while (![5, 6].includes(d.getDay())) d.setDate(d.getDate() + 1);
        return Sard.M.iso(d);
      });
      eq(await p.inputValue('#r-est'), want, 'الموعد التقديري');
      ok(
        (await p.textContent('#r-estH')).startsWith('أقرب يوم مجلس (الجمعة والسبت) بعد أسبوع من اليوم: '),
        await p.textContent('#r-estH')
      );
      await p.fill('#r-name', 'عبدالله محمد');
      await p.fill('#r-level', '٨');
      ok((await p.textContent('#r-levelH')).endsWith('سيُكتب: المستوى الثامن.'), await p.textContent('#r-levelH'));
      await p.fill('#r-cur', 'من سورة الملك إلى سورة الناس');
      await hush(p);
      await p.click('#r-addGo');
      await said(
        p,
        /^أضفت عبدالله محمد، المستوى الثامن\. موعده التقديري (الجمعة|السبت) [٠-٩]+ [؀-ۿ]+( [٠-٩]+)?\. وأضفته إلى قائمة الطلاب\. افتحه من القائمة/
      );
      eq(await cur(p), 'r-list');
      const id = await p.evaluate(() => Sard.d.students[0].id);
      eq(await focused(p), 'r-stu-' + id, 'التركيز على الطالب الجديد');
      ok(
        /^عندك طالب واحد بموعد تقديري\. أقرب موعد: عبدالله محمد، تقديريًا /.test(await p.textContent('#r-listHint')),
        await p.textContent('#r-listHint')
      );
      ok(
        /^المستوى الثامن، ينتظر موعده، تقديريًا /.test(await p.textContent('#r-stu-' + id + ' small')),
        await p.textContent('#r-stu-' + id + ' small')
      );
      await p.click('#r-addBtn');
      await p.fill('#r-name', 'يوسف');
      await p.fill('#r-level', 'المستوى الثامن');
      eq(await p.inputValue('#r-cur'), 'من سورة الملك إلى سورة الناس', 'المقرر المتذكَّر');
      ok(/في المرة السابقة/.test(await p.textContent('#r-curH')), await p.textContent('#r-curH'));
      await p.fill('#r-level', 'التاسع');
      eq(await p.inputValue('#r-cur'), '', 'مقرر مستوى آخر');
      await p.fill('#r-level', '٨');
      await hush(p);
      await p.click('#r-addGo');
      await said(p, /^أضفت يوسف/);
      ok(
        /^عندك طالبان، كلاهما بموعد تقديري\./.test(await p.textContent('#r-listHint')),
        await p.textContent('#r-listHint')
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '1.3 المواعيد بقوائم: أيام المجالس القادمة، و«يوم آخر» باليوم والشهر والسنة، والساعة بالدقائق، فيصير «موعده مؤكد»، وأيام المجالس تُغيَّر',
    async () => {
      const p = await page();
      const id = await addStu(p, 'سعد', '٣', 'جزء عمّ');
      await p.click('#r-stu-' + id);
      eq(await cur(p), 'r-student');
      eq(await p.textContent('#scrTitle'), 'سعد');
      const opts = await p.$$eval('#r-sDate option', o => o.map(x => [x.value, x.textContent]));
      eq(opts[0], ['', 'لم نتفق على موعد بعد']);
      eq(opts.length, 22, 'يوما المجالس في عشرة أسابيع');
      ok(
        opts.slice(1, -1).every(([v, t]) => /^(الجمعة|السبت) [٠-٩]+ [؀-ۿ]+( [٠-٩]{4})?(، اليوم)?$/.test(t)),
        JSON.stringify(opts.slice(1, 4))
      );
      eq(opts[21][0], '*');
      await p.selectOption('#r-sDate', opts[3][0]);
      await p.selectOption('#r-sTime-h', '16');
      await p.selectOption('#r-sTime-m', '30');
      {
        const s = await stu(p, id);
        eq([s.date, s.time, s.status], [opts[3][0], '16:30', 'set']);
      }
      ok((await p.textContent('#r-sDateH')).endsWith('، ٤:٣٠ عصرًا.'), await p.textContent('#r-sDateH'));
      ok(/، موعده مؤكد، /.test(await p.textContent('#r-stuHint')), await p.textContent('#r-stuHint'));
      await p.selectOption('#r-sDate', '*');
      eq(await focused(p), 'r-sDate-d', 'التركيز على اليوم');
      const y = await p.evaluate(() => new Date().getFullYear());
      await p.selectOption('#r-sDate-y', String(y + 1));
      await p.selectOption('#r-sDate-m', '2');
      await p.selectOption('#r-sDate-d', '31');
      eq(
        (await stu(p, id)).date,
        y + 1 + '-02-' + (new Date(y + 1, 1, 29).getMonth() === 1 ? '29' : '28'),
        '٣١ فبراير يصير آخر الشهر'
      );
      ok(
        (await p.textContent('#r-sDateH')).includes('فبراير ' + String(y + 1).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d])),
        await p.textContent('#r-sDateH')
      );
      await p.click('#r-sDate-back');
      eq(await focused(p), 'r-sDate');
      eq(await p.inputValue('#r-sDate'), (await stu(p, id)).date, 'اليوم المختار في القائمة');
      await p.selectOption('#r-sTime-h', '-1');
      eq((await stu(p, id)).time, '');
      ok(await p.isDisabled('#r-sTime-m'), 'الدقائق بلا ساعة');
      await p.evaluate(() => App.go('r-set'));
      await p.check('#r-day0');
      await p.uncheck('#r-day6');
      eq(await p.evaluate(() => Sard.d.days), [0, 5]);
      await p.evaluate(() => App.go('r-add'));
      ok(/^أقرب يوم مجلس \(الأحد والجمعة\)/.test(await p.textContent('#r-estH')), await p.textContent('#r-estH'));
      noErr(p);
      await close(p);
    }
  );

  /* ---------- ٢) المجلس وسلّم النتائج ---------- */
  await T(
    '2.1 المجلس: زرّا الخطأ والتنبيه يعلنان العدد والنتيجة، والحد يُعلن مرة، ولا عدد تحت الصفر، و«انتهى المجلس» يفتح البطاقة، وإعادة الفتح تبقي العددين',
    async () => {
      const p = await page();
      const id = await addStu(p, 'عبدالله', '٨', 'من سورة الملك إلى سورة الناس');
      await p.click('#r-stu-' + id);
      eq(await p.textContent('#r-count'), 'الأخطاء: ٠، والتنبيهات: ٠. النتيجة الآن: إتقان تام، الأخضر الزمردي');
      await hush(p);
      await p.click('#r-mMinus');
      await said(p, /^لا أخطاء لتنقصها\.$/);
      await hush(p);
      await p.click('#r-mPlus');
      await said(p, /^الأخطاء ١\. النتيجة الآن: متقن، الأزرق الملكي$/);
      await hush(p);
      await p.click('#r-aPlus');
      await said(p, /^التنبيهات ١\. النتيجة الآن: متقن، الأزرق الملكي$/);
      await p.click('#r-mPlus');
      await hush(p);
      await p.click('#r-mPlus');
      await said(p, /^الأخطاء ٣\. بلغ الحد: ٣ أخطاء\. ألغِ المجلس، أو أكمل إن شئت\.$/);
      ok(await p.isVisible('#r-limit'), 'سطر الحد');
      await hush(p);
      await p.click('#r-mPlus');
      await said(p, /^الأخطاء ٤\. النتيجة الآن: موعد جديد، الأحمر القاني، لا يجتاز$/);
      await p.click('#r-mMinus');
      await p.click('#r-mMinus');
      await p.click('#r-mMinus');
      eq(await p.textContent('#r-count'), 'الأخطاء: ١، والتنبيهات: ١. النتيجة الآن: متقن، الأزرق الملكي');
      await p.selectOption('#r-row', await p.evaluate(() => Sard.S.scheme().rows[0].id));
      await hush(p);
      await p.click('#r-finish');
      await said(p, /^انتهى المجلس\. النتيجة: إتقان تام\. هذه بطاقته\.$/);
      eq(await cur(p), 'r-card');
      {
        const s = await stu(p, id);
        eq([s.status, s.m, s.a, s.date], ['done', 1, 1, await p.evaluate(() => Sard.M.today())]);
      }
      await p.click('#backBtn');
      eq(await cur(p), 'r-student');
      await hush(p);
      await p.click('#r-reopen');
      await said(p, /^رجع المجلس مفتوحًا، والعددان كما هما\.$/);
      {
        const s = await stu(p, id);
        eq([s.status, s.m, s.a], ['set', 1, 1]);
      }
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.2 إلغاء المجلس: يرجع الطالب إلى «يحتاج موعدًا جديدًا» بلا عددين ولا موعد، ورسالة الإلغاء جاهزة تُنسخ',
    async () => {
      const p = await page();
      await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      const id = await addStu(p, 'خالد', '٥', '');
      await p.click('#r-stu-' + id);
      await p.selectOption('#r-sDate', { index: 2 });
      await p.click('#r-mPlus');
      await hush(p);
      await p.click('#r-cancel');
      await said(p, /^أُلغي مجلس خالد، وصار في «يحتاج موعدًا جديدًا»\. رسالة الإلغاء لولي الأمر جاهزة تحت هذا الزر\./);
      {
        const s = await stu(p, id);
        eq([s.status, s.m, s.a, s.date, s.time], ['again', 0, 0, '', '']);
      }
      const t = await p.inputValue('#r-laterText');
      ok(t.startsWith('تحية طيبة،\n\nمجلس السرد — خالد، المستوى الخامس\nتوقّف مجلس السرد اليوم'), t);
      await hush(p);
      await p.click('#r-laterCopy');
      await said(p, /نسخت/);
      eq(await p.evaluate(() => navigator.clipboard.readText()), t, 'المنسوخ');
      await p.evaluate(() => App.go('r-list'));
      ok(/وواحد|بحاجة إلى موعد جديد/.test(await p.textContent('#r-listHint')), await p.textContent('#r-listHint'));
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.3 سلّم النتائج: الصف الأول الذي يطابق العددين معًا، والفحص يكشف الأعداد بلا صف والصف الذي لا يُختار واللونين المتقاربين والاجتياز عند الحد',
    async () => {
      const p = await page();
      await p.keyboard.press('Alt+6');
      await p.click('#r-setBtn');
      await p.click('#r-schBtn');
      eq(await cur(p), 'r-scheme');
      await hush(p);
      await p.click('#r-schCheck');
      await said(p, /^السلّم سليم: كل عدد له صف واحد يُختار، والألوان متمايزة\.$/);
      await p.fill('#r-ra10', '٠');
      eq(await p.evaluate(() => Sard.S.scheme().rows[0].a1), 0, 'التنبيهات إلى صفر');
      eq(
        await p.evaluate(() => {
          const M = Sard.M,
            sc = Sard.S.scheme();
          return [
            [0, 0],
            [0, 1],
            [1, 5],
            [3, 0]
          ].map(([m, a]) => (M.rowFor(sc, m, a) || { word: '—' }).word);
        }),
        ['إتقان تام', '—', 'متقن', 'موعد جديد']
      );
      await p.selectOption('#r-rc1', 'emerald');
      await p.fill('#r-rm02', '١');
      await p.fill('#r-rm12', '١');
      await p.check('#r-rp3');
      await hush(p);
      await p.click('#r-schCheck');
      const w = await said(p, /^ملاحظات على السلّم: /);
      for (const s of [
        'أعداد لا تقع في أي صف، فلا نتيجة لها: الأخطاء ٠ مع التنبيهات ١، والأخطاء ٠ مع التنبيهات ٢',
        'الصف الثالث لا يُختار أبدًا',
        'لونا الصف الأول والصف الثاني متقاربان',
        'الصف الرابع يجتاز بأخطاء تبلغ حد الإلغاء (٣).'
      ])
        ok(w.includes(s), 'ليس في الفحص: ' + s + ' — ' + w);
      await hush(p);
      await p.click('#r-rowAdd');
      const a = await said(p, /^أضفت الصف الخامس\. اكتب كلمته\./);
      ok(/تنبيه: الصف الخامس لا يُختار أبدًا/.test(a), a);
      eq(await focused(p), 'r-rw4');
      await p.click('#r-rup4');
      eq(await p.evaluate(() => Sard.S.scheme().rows.map(r => r.word)), [
        'إتقان تام',
        'متقن',
        'مجتاز',
        '',
        'موعد جديد'
      ]);
      await focused(p);
      await p.waitForTimeout(300);
      await p.fill('#r-limM', '');
      await p.fill('#r-limA', '٢');
      await p.waitForFunction(() => Sard.S.scheme().limA === 2 && Sard.S.scheme().limM === null);
      eq(await p.evaluate(() => [Sard.S.scheme().limM, Sard.S.scheme().limA]), [null, 2]);
      eq(await p.evaluate(() => Sard.M.limitHit(Sard.S.scheme(), 9, 2)), 'تنبيهان');
      noErr(p);
      await close(p);
    }
  );

  await T('2.4 نسخة من السلّم باسم تصير المستعملة، والطالب الذي سرد يبقى على سلّمه، وحذف السلّم بضغطتين', async () => {
    const p = await page();
    const id = await addStu(p, 'منصور', '٤', '');
    await done(p, id, 1, 0);
    const sch0 = await p.evaluate(() => Sard.d.scheme);
    eq((await stu(p, id)).sch, sch0);
    await p.evaluate(() => App.go('r-scheme'));
    await hush(p);
    await p.click('#r-schSave');
    await said(p, /^اكتب اسمًا للنسخة أولًا\.$/);
    await p.fill('#r-schCopy', 'الختمة');
    await hush(p);
    await p.click('#r-schSave');
    await said(p, /^حفظت نسخة من السلّم باسم «الختمة»، وصارت هي السلّم المستعمل\./);
    await p.fill('#r-rw1', 'ممتاز');
    eq(await p.evaluate(() => Sard.d.schemes.map(s => s.name + ':' + s.rows[1].word)), ['سلّمي:متقن', 'الختمة:ممتاز']);
    eq(
      await p.evaluate(
        id =>
          Sard.M.resultOf(
            Sard.d,
            Sard.d.students.find(s => s.id === id)
          ).word,
        id
      ),
      'متقن',
      'الطالب على سلّمه'
    );
    await hush(p);
    await p.click('#r-schDel');
    ok(/سيُحذف السلّم «الختمة»/.test(await sure(p)), 'السؤال');
    await said(p, /^حذفت السلّم «الختمة»\. صار المستعمل «سلّمي»\.$/);
    eq(await p.evaluate(() => Sard.d.schemes.length), 1);
    noErr(p);
    await close(p);
  });

  /* ---------- ٣) البطاقة والرسائل والتعليمات ---------- */
  await T(
    '3.1 بطاقة النتيجة في الاتجاهين والخلفيات الثلاث والمقاسين: المقاس الصحيح، وكل نص داخل الصورة، والوصف المسموع بالاسم والنتيجة',
    async () => {
      const p = await page();
      const id = await addStu(
        p,
        'عبدالرحمن بن عبدالعزيز بن عبدالله الفلاني',
        '١٢',
        'من سورة الأحقاف إلى سورة الناس مع مراجعة ما سبق كاملًا'
      );
      await done(p, id, 2, 1);
      await p.evaluate(
        id => Sard.S.update(id, { note: 'ثبّته الله، وجعله من أهل القرآن الذين هم أهل الله وخاصته، وبارك في والديه.' }),
        id
      );
      const r = await p.evaluate(async id => {
        const S = Sard.S,
          E = Sard.E;
        await E.fonts();
        const s = Sard.d.students.find(x => x.id === id),
          out = [],
          P = CanvasRenderingContext2D.prototype,
          of = P.fillText,
          bad = [];
        P.fillText = function (t, X, Y) {
          const tr = this.getTransform();
          if (tr.b === 0 && tr.c === 0 && String(t).trim()) {
            const w = this.measureText(t).width * tr.a,
              dir = this.direction,
              al = this.textAlign,
              A =
                al === 'start'
                  ? dir === 'rtl'
                    ? 'right'
                    : 'left'
                  : al === 'end'
                    ? dir === 'rtl'
                      ? 'left'
                      : 'right'
                    : al,
              x = tr.e + X * tr.a,
              l = A === 'right' ? x - w : A === 'center' ? x - w / 2 : x;
            if (l < -1 || l + w > this.canvas.width + 1)
              bad.push(
                '«' +
                  String(t).slice(0, 24) +
                  '» من ' +
                  Math.round(l) +
                  ' إلى ' +
                  Math.round(l + w) +
                  ' في ' +
                  this.canvas.width
              );
          }
          return of.apply(this, arguments);
        };
        try {
          for (const dir of ['trip', 'big'])
            for (const bg of ['color', 'dark', 'light'])
              for (const size of ['chat', 'status']) {
                S.setLook({ dir, bg, size, showM: true, showA: true });
                bad.length = 0;
                const cv = document.createElement('canvas'),
                  D = E.cardData(Sard.d, s),
                  rep = E.drawCard(cv, D);
                out.push({
                  k: dir + '/' + bg + '/' + size,
                  W: cv.width,
                  H: cv.height,
                  bad: [...bad],
                  warns: rep.warns,
                  desc: E.describeCard(D)
                });
              }
        } finally {
          P.fillText = of;
        }
        return out;
      }, id);
      eq(r.length, 12);
      for (const x of r) {
        eq([x.W, x.H], x.k.endsWith('chat') ? [1080, 1350] : [1080, 1920], x.k);
        ok(!x.bad.length, x.k + ': ' + x.bad.join(' | '));
        ok(/عبدالرحمن بن عبدالعزيز/.test(x.desc) && /مجتاز/.test(x.desc) && /خطآن/.test(x.desc), x.k + ': ' + x.desc);
      }
      noErr(p);
      await close(p);
    }
  );

  await T(
    '3.2 شاشة البطاقة: الصورة لها وصف، والرسالة فيها التحية والبيانات ورسالة الصف وعبارة الطالب، وإخفاء العددين يحذفهما من الرسالة',
    async () => {
      const p = await page();
      const id = await addStu(p, 'عبدالله محمد', '٨', 'من سورة الملك إلى سورة الناس');
      await done(p, id, 1, 0);
      eq(await cur(p), 'r-card');
      await p.evaluate(id => Sard.S.update(id, { note: 'بارك الله فيه.' }), id);
      await p.waitForTimeout(300);
      {
        const d = (await p.getAttribute('#r-cardCv', 'aria-label')) || '';
        ok(
          /^صورة للمحادثة بشكل «رحلة السرد»: خلفية بالأزرق الملكي /.test(d) &&
            /النتيجة متقن، ثم: بارك الله فيه\. /.test(d) &&
            !/\.\./.test(d),
          'وصف الصورة: ' + d
        );
      }
      eq(await p.getAttribute('#r-cardCv', 'role'), 'img');
      const t = await p.inputValue('#r-cardText');
      ok(
        t.startsWith(
          'تحية طيبة،\n\nنتيجة مجلس السرد\nالطالب: عبدالله محمد\nالمستوى الثامن: من سورة الملك إلى سورة الناس\nالنتيجة: متقن\n'
        ),
        t
      );
      ok(/\n\nسرد المقرر كاملًا بخطأ واحد فقط\. [^\n]+\nبارك الله فيه\.$/.test(t), t);
      await p.check('#r-showM');
      await p.check('#r-showA');
      ok(
        (await p.inputValue('#r-cardText')).includes('\nالأخطاء: خطأ واحد، التنبيهات: بلا تنبيهات\n'),
        await p.inputValue('#r-cardText')
      );
      await p.uncheck('#r-showM');
      await p.uncheck('#r-showA');
      ok(!/الأخطاء:/.test(await p.inputValue('#r-cardText')), 'العددان باقيان');
      await hush(p);
      await p.click('#r-cardSay');
      const d = await said(p, /عبدالله محمد/);
      ok(/متقن/.test(d), d);
      await p.evaluate(() => App.go('r-texts'));
      await p.fill('#r-tOpen', 'حياكم الله،');
      await p.evaluate(() => App.go('r-card'));
      ok((await p.inputValue('#r-cardText')).startsWith('حياكم الله،\n\n'), 'التحية من «النصوص»');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '3.3 التعليمات: الخمس الأولى صورة واحدة، والكثيرة صفحات بخط مقروء كل تعليمة في صفحة واحدة بترتيبها، والعناوين، وترقيم المعلّم يبقى في الرسالة',
    async () => {
      const p = await page();
      const id = await addStu(p, 'سعد', '٣', 'جزء عمّ');
      const r = await p.evaluate(async id => {
        const S = Sard.S,
          E = Sard.E,
          s = Sard.d.students.find(x => x.id === id),
          one = E.layoutInstr(E.instrData(Sard.d, s));
        S.setTexts({
          instr:
            'قبل المجلس:\n' +
            Array.from(
              { length: 14 },
              (_, i) =>
                'تعليمة رقم ' +
                (i + 1) +
                ' فيها كلام كثير عن الاستعداد للمجلس والمراجعة قبل الموعد بيومين على الأقل، ثم التسميع على أحد الوالدين'
            ).join('\n') +
            '\nيوم المجلس:\nاسرد من حفظك.'
        });
        const D = E.instrData(Sard.d, s),
          L = E.layoutInstr(D),
          flat = L.pages.flat();
        const status = E.layoutInstr({ ...D, size: 'status' });
        S.setTexts({ instr: '١. اقرأ المقرر.\n٢. ادخل في موعدك.\n٣) جهّز السماعة.' });
        const own = E.instrText(Sard.d, s);
        return {
          one: one.pages.length,
          px1: one.px,
          n: L.pages.length,
          px: L.px,
          order: flat.map(x => x.i),
          heads: flat.filter(x => x.h).length,
          nums: flat.filter(x => !x.h).map(x => x.n),
          warns: L.warns,
          st: status.pages.length,
          own,
          desc: E.describeInstr(D, L)
        };
      }, id);
      eq(r.one, 1, 'التعليمات الأولى');
      ok(r.px1 >= 38, 'خط الصورة الواحدة ' + r.px1);
      ok(r.n >= 2 && r.px >= 40, 'الصفحات ' + r.n + ' بخط ' + r.px);
      eq(
        r.order,
        Array.from({ length: 17 }, (_, i) => i),
        'كل تعليمة مرة واحدة بترتيبها'
      );
      eq(r.heads, 2);
      eq(
        r.nums,
        Array.from({ length: 15 }, (_, i) => i + 1)
      );
      eq(r.warns, []);
      ok(r.st <= r.n, 'الطولية أقل صفحات');
      ok(r.own.includes('\n١. اقرأ المقرر.\n٢. ادخل في موعدك.\n٣) جهّز السماعة.\n'), r.own);
      ok(/^(صورتان|[٠-٩]+ صور) للمحادثة/.test(r.desc), r.desc);
      await p.evaluate(() => App.go('r-list'));
      await p.click('#r-stu-' + id);
      await p.click('#r-toIns');
      eq(await cur(p), 'r-ins');
      await p.waitForSelector('#r-insCv0');
      eq(await p.$$eval('#r-ins canvas', c => c.length), 1);
      const t = await p.inputValue('#r-insText');
      ok(t.startsWith('تحية طيبة،\n\nتعليمات مجلس السرد — سعد\nالمستوى الثالث\nالمقرر: جزء عمّ\nالموعد التقديري: '), t);
      noErr(p);
      await close(p);
    }
  );

  await T('3.4 المشاركة: الصورة والنص معًا حين يتيحها الجهاز، وإلا تُنزَّل الصورة ويُنسخ النص ويُعلن ذلك', async () => {
    const init = () => {
      window.__shared = [];
      navigator.canShare = () => true;
      navigator.share = async d => {
        window.__shared.push({ n: (d.files || []).map(f => f.name + ':' + f.type), t: d.text || '' });
      };
    };
    {
      const p = await page({ init });
      const id = await addStu(p, 'عبدالله محمد', '٨', 'من سورة الملك إلى سورة الناس');
      await done(p, id, 0, 0);
      await hush(p);
      await p.click('#r-cardShare');
      await said(p, /^شاركت /);
      const sh = await p.evaluate(() => window.__shared);
      eq(sh.length, 1);
      eq(sh[0].n, ['بطاقة نتيجة السرد - عبدالله محمد.png:image/png']);
      ok(sh[0].t.includes('النتيجة: إتقان تام'), sh[0].t);
      noErr(p);
      await close(p);
    }
    {
      const p = await page({
        init: () => {
          delete Navigator.prototype.share;
          delete Navigator.prototype.canShare;
        }
      });
      await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      const id = await addStu(p, 'يوسف', '٨', '');
      await done(p, id, 0, 0);
      await hush(p);
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#r-cardShare')]);
      eq(dl.suggestedFilename(), 'بطاقة نتيجة السرد - يوسف.png');
      const m = await said(p, /^المشاركة غير متاحة هنا، فنزّلت الصورة/);
      ok(/ونسخت نص الرسالة، فألصقه معها في الواتساب\.$/.test(m), m);
      ok((await p.evaluate(() => navigator.clipboard.readText())).includes('الطالب: يوسف'), 'النص المنسوخ');
      const png = fs.readFileSync(await dl.path());
      eq([...png.slice(1, 4)].map(c => String.fromCharCode(c)).join(''), 'PNG');
      ok(png.readUInt32BE(16) === 1080 && png.readUInt32BE(20) === 1350, 'مقاس الصورة');
      noErr(p);
      await close(p);
    }
  });

  /* ---------- ٤) الحفظ والنوافذ والنسخ الاحتياطي ---------- */
  await T(
    '4.1 الطلاب والسلّم والنصوص تبقى بعد إعادة الفتح، وما يُحفظ في نافذة يصل الأخرى، وبيانات تالفة لا تكسر القسم',
    async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      let p = await page({ ctx });
      const id = await addStu(p, 'عبدالله', '٨', 'من سورة الملك إلى سورة الناس');
      await p.evaluate(() => {
        Sard.S.setRow(0, { word: 'ممتاز جدًا' });
        Sard.S.setTexts({ close: 'جزاكم الله خيرًا.' });
      });
      const q = await page({ ctx });
      await q.keyboard.press('Alt+6');
      await addStu(p, 'سالم', '٢', '');
      await q.waitForFunction(() => Sard.d.students.length === 2, null, { timeout: 5000 });
      await q.waitForSelector('#r-students li:nth-child(2)');
      await q.evaluate(() =>
        Sard.S.update(Sard.d.students.find(s => s.name === 'سالم').id, { note: 'من النافذة الثانية' })
      );
      await p.waitForFunction(() => Sard.d.students.some(s => s.note === 'من النافذة الثانية'), null, {
        timeout: 5000
      });
      await p.evaluate(() => Store.flush());
      await p.close();
      await q.close();
      p = await page({ ctx });
      const d = await p.evaluate(() => ({
        n: Sard.d.students.map(s => s.name),
        w: Sard.S.scheme().rows[0].word,
        c: Sard.d.texts.close,
        lv: Sard.S.curFor('٨')
      }));
      eq(d, { n: ['عبدالله', 'سالم'], w: 'ممتاز جدًا', c: 'جزاكم الله خيرًا.', lv: 'من سورة الملك إلى سورة الناس' });
      await p.evaluate(async () => {
        Store.set('muin-sard', '{"students":[{"name":7},{"name":"سليم","m":"x","status":"??"}],"schemes":5');
        await Store.flush();
      });
      await p.close();
      p = await page({ ctx });
      await p.keyboard.press('Alt+6');
      ok(
        /^عندك /.test(await p.textContent('#r-listHint')) || /^لا طلاب/.test(await p.textContent('#r-listHint')),
        await p.textContent('#r-listHint')
      );
      eq(await p.evaluate(() => Sard.S.scheme().rows.length > 0), true, 'السلّم الأصلي');
      noErr(p);
      await ctx.close();
    }
  );

  await T(
    '4.2 النسخة الاحتياطية تذكر طلاب السرد، والاستعادة مع الإبقاء تضيف الناقص وتحدّث الأقدم وتبقي الإعدادات',
    async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
      const p = await page({ ctx });
      const a = await addStu(p, 'عبدالله', '٨', '');
      await addStu(p, 'سالم', '٢', '');
      await p.evaluate(() => {
        Sard.S.setTexts({ close: 'من النسخة' });
      });
      await p.evaluate(() => Store.flush());
      await p.evaluate(() => App.go('s-backup'));
      await hush(p);
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bkSave')]);
      const f = await dl.path();
      {
        const t = await said(p, /^حُفظت النسخة الاحتياطية/);
        ok(/وطالبان في مجالس السرد/.test(t) || /فيها طالبان في مجالس السرد/.test(t), t);
      }
      const p2 = await page();
      const b = await p2.evaluate(async a => {
        Sard.S.add({ name: 'قديم', level: '١', cur: '', est: '' });
        Sard.S.setTexts({ close: 'محلي' });
        await Store.flush();
        return 1;
      }, a);
      await p2.evaluate(() => App.go('s-backup'));
      await p2.setInputFiles('#bkFile', f);
      {
        const info = await said(p2, /^نسخة محفوظة/);
        ok(/طالبان في مجالس السرد/.test(info), info);
      }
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
      ok(/أُضيف إلى مجالس السرد طالبان/.test(m), m);
      eq(await p2.evaluate(() => ({ n: Sard.d.students.map(s => s.name).sort(), c: Sard.d.texts.close })), {
        n: ['سالم', 'عبدالله', 'قديم'].sort(),
        c: 'محلي'
      });
      await close(p2);
      await ctx.close();
    }
  );

  /* ---------- ٥) قارئ الشاشة والشاشات الصغيرة ---------- */
  await T(
    '5.1 فحص axe لكل شاشات السرد (فاتح وداكن)، ولا تمرير أفقي في ٣٢٠ و٣٦٠ و٣٩٠، والأزرار والقوائم لا تقل عن ٤٤ نقطة',
    async () => {
      const S = ['r-list', 'r-add', 'r-student', 'r-card', 'r-ins', 'r-scheme', 'r-texts', 'r-set', 'r-soon', 'r-appt'],
        bad = [];
      const prep = async p => {
        const id = await addStu(p, 'عبدالله', '٨', 'من سورة الملك إلى سورة الناس');
        const b = await addStu(p, 'سالم', '٢', '');
        const c = await addStu(p, 'خالد', '٣', '');
        await done(p, id, 1, 0);
        await p.evaluate(
          ([id, b, c]) => {
            const S = Sard.S,
              tm = S.tomorrow();
            S.update(b, { est: tm });
            S.addSlot(tm, '16:00');
            S.agreeTime(b, tm, '16:00');
            Sard.open(c);
            S.cancel();
            Sard.open(id);
          },
          [id, b, c]
        );
      };
      for (const dark of [0, 1]) {
        const p = await page({ dark });
        await prep(p);
        await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
        for (const s of S) {
          await p.evaluate(s => App.go(s), s);
          await p.waitForTimeout(250);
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
      for (const w of [320, 360, 390]) {
        const p = await page({ vp: { width: w, height: 740 } });
        await prep(p);
        for (const s of S) {
          await p.evaluate(s => App.go(s), s);
          await p.waitForTimeout(200);
          const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (o > 1) bad.push(w + ' ' + s + ' تمرير أفقي ' + o);
          if (w === 390) {
            const small = await p.evaluate(() =>
              [...document.querySelectorAll('.screen:not([hidden]) button, .screen:not([hidden]) select')]
                .filter(b => b.offsetParent && b.getBoundingClientRect().height < 44)
                .map(b => b.id || b.textContent.trim().slice(0, 20))
            );
            if (small.length) bad.push(s + ' أزرار صغيرة: ' + small.join('،'));
          }
        }
        noErr(p);
        await close(p);
      }
      ok(!bad.length, bad.join(' | '));
    }
  );

  /* ---------- ٦) مجالس الغد: الأوقات والاتفاق والتأكيد ---------- */
  const SH = () => {
    window.__shared = [];
    navigator.canShare = () => true;
    navigator.share = async d => {
      window.__shared.push({ n: (d.files || []).map(f => f.name + ':' + f.type), t: d.text || '' });
    };
  };
  const allDays = p => p.evaluate(() => Sard.S.setDays([0, 1, 2, 3, 4, 5, 6]));
  const tmr = p => p.evaluate(() => Sard.S.tomorrow());
  const msg = (p, id, k = 'ag') => p.inputValue(`[aria-labelledby="r-${k}-${id}T"]`);
  await T(
    '6.1 مجالس الغد: الغد أولًا بعدد طلابه، والأوقات تُضاف بزر واحد وتتقدم، ورسالة الاتفاق فيها اليوم والمتاح، والساعة المتفق عليها تؤكد الموعد وتُحذف من رسائل غيره، والتعارض يُعلَن',
    async () => {
      const p = await page({ init: SH });
      await allDays(p);
      const tm = await tmr(p);
      const a = await addStu(p, 'عبدالله محمد', '٨', 'من سورة الملك إلى سورة الناس'),
        b = await addStu(p, 'سالم', '٣', 'جزء عمّ');
      await p.evaluate(
        ([a, b, tm]) => {
          Sard.S.update(a, { est: tm });
          Sard.S.update(b, { est: tm });
        },
        [a, b, tm]
      );
      await p.evaluate(() => App.go('r-list'));
      ok(
        (await p.textContent('#r-soonBtn small')).startsWith('غدًا طالبان، لم تُحدَّد ساعاتهم بعد'),
        await p.textContent('#r-soonBtn small')
      );
      await p.click('#r-soonBtn');
      eq(await cur(p), 'r-soon');
      eq(await p.inputValue('#r-soonDay'), tm);
      ok(
        /^غدًا، [؀-ۿ]+ [٠-٩]+ [؀-ۿ]+( [٠-٩]{4})?: طالبان$/.test(
          await p.$eval('#r-soonDay option:checked', o => o.textContent)
        ),
        await p.$eval('#r-soonDay option:checked', o => o.textContent)
      );
      ok(
        /^غدًا، .*: طالبان، لم تُحدَّد ساعاتهم بعد\.$/.test(await p.textContent('#r-soonHint')),
        await p.textContent('#r-soonHint')
      );
      await p.selectOption('#r-slotT-h', '16');
      await p.selectOption('#r-slotT-m', '0');
      await hush(p);
      await p.click('#r-slotAdd');
      await said(
        p,
        /^أضفت ٤ عصرًا\. أوقات اليوم: ٤ عصرًا\. الساعة في القائمة الآن ٤:٣٠ عصرًا، فاضغط «أضف هذا الوقت» لتضيفه\.$/
      );
      await hush(p);
      await p.click('#r-slotAdd');
      await said(p, /^أضفت ٤:٣٠ عصرًا\. أوقات اليوم: ٤ عصرًا، ٤:٣٠ عصرًا\./);
      await hush(p);
      await p.click('#r-slotAdd');
      await said(p, /^أضفت ٥ عصرًا\./);
      eq(await p.evaluate(tm => Sard.d.slots[tm], tm), ['16:00', '16:30', '17:00']);
      eq([await p.inputValue('#r-slotT-h'), await p.inputValue('#r-slotT-m')], ['17', '30'], 'الساعة التالية');
      await hush(p);
      await p.click('#r-slotAdd');
      await p.click('#r-slotDel-1730');
      await said(p, /^حذفت ٥:٣٠ عصرًا\. بقي: ٤ عصرًا، ٤:٣٠ عصرًا، ٥ عصرًا\.$/);
      {
        const t = await msg(p, a);
        ok(
          /\n\nمجلس السرد — عبدالله محمد، المستوى الثامن\nاليوم المقترح: غدًا، [^\n]+\nالأوقات المتاحة: ٤ عصرًا، أو ٤:٣٠ عصرًا، أو ٥ عصرًا\n\nنرجو أن تخبرونا بالموعد المناسب لكم، لنؤكده لكم\.$/.test(
            t
          ),
          t
        );
      }
      await hush(p);
      await p.click('#r-ag-' + a + 'S');
      await said(p, /^شاركت رسالة الاتفاق\.$/);
      ok((await p.evaluate(() => window.__shared[0].t)).includes('الأوقات المتاحة: '), 'النص المشارَك');
      eq(await p.$$eval('#r-at-' + a + ' option', o => o.map(x => x.textContent)), [
        'لم نتفق على الساعة بعد',
        '٤ عصرًا',
        '٤:٣٠ عصرًا',
        '٥ عصرًا',
        'وقت آخر: أختار الساعة والدقائق'
      ]);
      await hush(p);
      await p.selectOption('#r-at-' + a, '16:30');
      await said(p, /^موعد عبدالله محمد: غدًا، [^،]+، الساعة ٤:٣٠ عصرًا\.$/);
      {
        const s = await stu(p, a);
        eq([s.date, s.time, s.status], [tm, '16:30', 'set']);
      }
      ok(
        (await msg(p, b)).includes('\nالأوقات المتاحة: ٤ عصرًا، أو ٥ عصرًا\n'),
        'الساعة المتفق عليها تُحذف من رسالة غيره: ' + (await msg(p, b))
      );
      {
        const t = await msg(p, a, 'cf');
        ok(
          /\n\nتأكيد موعد مجلس السرد — عبدالله محمد، المستوى الثامن\nالموعد: غدًا، [^\n]+، الساعة ٤:٣٠ عصرًا\nالمقرر: من سورة الملك إلى سورة الناس\n\nنرجو أن يدخل الطالب قبل الموعد بخمس دقائق/.test(
            t
          ),
          t
        );
      }
      ok(
        /: ساعة|حُددت ساعة واحد منهم، وبقي واحد\./.test(await p.textContent('#r-soonHint')),
        await p.textContent('#r-soonHint')
      );
      ok(
        (await p.textContent('#r-slotDel-1630')).endsWith('، متفق عليه مع عبدالله محمد'),
        await p.textContent('#r-slotDel-1630')
      );
      await p.selectOption('#r-at-' + b, '*');
      eq(await focused(p), 'r-at-' + b + '-h', 'التركيز على الساعة');
      await p.selectOption('#r-at-' + b + '-h', '16');
      await hush(p);
      await p.selectOption('#r-at-' + b + '-m', '30');
      await said(p, /الساعة ٤:٣٠ عصرًا\. تنبيه: هذه الساعة متفق عليها مع عبدالله محمد أيضًا\.$/);
      const opts = await p.$$eval('#r-sd-' + b + ' option', o => o.map(x => x.value));
      ok(!opts.includes('*'), 'لا «يوم آخر» هنا');
      const other = opts.find(v => v && v > tm);
      await hush(p);
      await p.selectOption('#r-sd-' + b, other);
      await said(
        p,
        /^نقلت سالم إلى [^،]+ [٠-٩]+ [؀-ۿ]+( [٠-٩]{4})?، الساعة ٤:٣٠ عصرًا\. تجده في ذلك اليوم من «يوم المجلس»\.$/
      );
      eq(await focused(p), 'r-sn-' + a, 'التركيز على الطالب الباقي');
      eq((await stu(p, b)).date, other);
      ok(!(await p.$('#r-sn-' + b)), 'خرج من قائمة الغد');
      await p.selectOption('#r-soonDay', other);
      await p.waitForSelector('#r-sn-' + b);
      ok(await p.$('#r-slotCopy'), 'زر أوقات آخر يوم');
      ok(
        (await p.textContent('#r-slotCopy')).endsWith(': ٤ عصرًا، ٤:٣٠ عصرًا، ٥ عصرًا'),
        await p.textContent('#r-slotCopy')
      );
      await hush(p);
      await p.click('#r-slotCopy');
      await said(p, /^صارت أوقات .*: ٤ عصرًا، ٤:٣٠ عصرًا، ٥ عصرًا\.$/);
      eq(await p.evaluate(o => Sard.d.slots[o], other), ['16:00', '16:30', '17:00']);
      await p.click('#r-ap-' + a).catch(() => {});
      noErr(p);
      await close(p);
    }
  );

  await T(
    '6.2 من يحتاج موعدًا جديدًا: الملغى ومن فات موعده، برسالة فيها أيام المجالس القادمة، واليوم الجديد ينقل إلى يومه ويضع التركيز عليه، والنصوص الجديدة تُعدَّل',
    async () => {
      const p = await page();
      await allDays(p);
      const c = await addStu(p, 'خالد', '٢', ''),
        e = await addStu(p, 'أنس', '٤', '');
      await p.click('#r-stu-' + c);
      await p.click('#r-cancel');
      await p.evaluate(e => {
        const y = new Date();
        y.setDate(y.getDate() - 2);
        Sard.S.update(e, { est: Sard.M.iso(y) });
      }, e);
      await p.evaluate(() => App.go('r-soon'));
      await p.waitForSelector('#r-againH');
      eq(await p.textContent('#r-againH'), 'يحتاجون موعدًا جديدًا: طالبان');
      eq(await p.textContent('#r-ss-' + c), 'المستوى الثاني. أُلغي مجلسه، ويحتاج موعدًا جديدًا.');
      ok(
        /^المستوى الرابع\. فات موعده التقديري [^،]+، ولم نتفق على موعد\.$/.test(await p.textContent('#r-ss-' + e)),
        await p.textContent('#r-ss-' + e)
      );
      {
        const t = await msg(p, c);
        ok(/\n\nموعد جديد: مجلس السرد — خالد، المستوى الثاني\nأيام المجالس القادمة: [^\n]+، و[^\n]+\n\n/.test(t), t);
      }
      const opts = await p.$$eval('#r-nd-' + c + ' option', o => o.map(x => x.value));
      eq(opts[0], '');
      const day = opts[3];
      await hush(p);
      await p.selectOption('#r-nd-' + c, day);
      await said(p, /^موعد خالد: .*\. فتحت ذلك اليوم لتحدد الساعة\.$/);
      eq(await p.inputValue('#r-soonDay'), day, 'الشاشة على اليوم الجديد');
      eq(await focused(p), 'r-sn-' + c);
      {
        const s = await stu(p, c);
        eq([s.date, s.status], [day, 'set']);
      }
      eq(await p.textContent('#r-againH'), 'يحتاجون موعدًا جديدًا: طالب واحد');
      await p.evaluate(() => App.go('r-texts'));
      await p.fill('#r-tAgree', 'أخبرونا بما يناسبكم.');
      await p.fill('#r-tConfirm', 'ننتظره في الموعد.');
      await p.fill('#r-tRemind', 'لا تنسوا الموعد.');
      const r = await p.evaluate(
        ([c]) => {
          const s = Sard.d.students.find(x => x.id === c);
          Sard.S.update(c, { time: '09:00' });
          const s2 = Sard.d.students.find(x => x.id === c);
          return [Sard.E.agreeText(Sard.d, s, s.date), Sard.E.confirmText(Sard.d, s2), Sard.E.remindText(Sard.d, s2)];
        },
        [c]
      );
      ok(r[0].endsWith('أخبرونا بما يناسبكم.'), r[0]);
      ok(/الساعة ٩ صباحًا\n\nننتظره في الموعد\.$/.test(r[1]), r[1]);
      ok(
        /^[^\n]+\n\nتذكير بموعد مجلس السرد — خالد، المستوى الثاني\nالموعد: [^\n]+، الساعة ٩ صباحًا\n\nلا تنسوا الموعد\.$/.test(
          r[2]
        ),
        r[2]
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '6.3 الأوقات والنصوص الجديدة تبقى بعد إعادة الفتح، والبيانات التالفة فيها لا تكسر القسم، والأيام التي مضى عليها أكثر من ٤٥ يومًا تُحذف أوقاتها',
    async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      let p = await page({ ctx });
      const tm = await tmr(p);
      await p.evaluate(tm => {
        const S = Sard.S;
        Sard.d.slots['2020-01-03'] = ['10:00'];
        S.addSlot(tm, '18:15');
        S.setTexts({ agree: 'اتفاق', confirm: 'تأكيد', remind: 'تذكير' });
        S.setALook({ color: 'fuchsia', title: 'رحلتك', kind: 'remind' });
      }, tm);
      await p.evaluate(() => Store.flush());
      await p.close();
      p = await page({ ctx });
      eq(
        await p.evaluate(() => ({
          s: Sard.d.slots,
          t: [Sard.d.texts.agree, Sard.d.texts.confirm, Sard.d.texts.remind],
          a: Sard.d.alook
        })),
        {
          s: { [tm]: ['18:15'] },
          t: ['اتفاق', 'تأكيد', 'تذكير'],
          a: { color: 'fuchsia', title: 'رحلتك', kind: 'remind' }
        }
      );
      await p.evaluate(async () => {
        Store.set(
          'muin-sard',
          JSON.stringify({
            students: [],
            slots: { x: ['1'], '2030-01-01': ['25:00', '09:00', '09:00', 7] },
            alook: { kind: '??', color: 5 },
            texts: { agree: 7 }
          })
        );
        await Store.flush();
      });
      await p.close();
      p = await page({ ctx });
      eq(await p.evaluate(() => ({ s: Sard.d.slots, a: Sard.d.alook, t: Sard.d.texts.agree })), {
        s: { '2030-01-01': ['09:00'] },
        a: { color: 'sky', title: 'موعد مجلس السرد', kind: 'appt' },
        t: 'نرجو أن تخبرونا بالموعد المناسب لكم، لنؤكده لكم.'
      });
      await p.evaluate(() => App.go('r-soon'));
      await p.waitForSelector('#r-soonDay');
      noErr(p);
      await ctx.close();
    }
  );

  /* ---------- ٧) بطاقة الموعد وبطاقة التذكير ---------- */
  await T(
    '7.1 بطاقتا الموعد والتذكير في الاتجاهين والخلفيات الثلاث والمقاسين: المقاس الصحيح، وكل نص داخل الصورة، والوصف بالاسم والموعد، والفحص ينبّه للموعد التقديري',
    async () => {
      const p = await page();
      await allDays(p);
      const id = await addStu(
        p,
        'عبدالرحمن بن عبدالعزيز بن عبدالله الفلاني',
        '١٢',
        'من سورة الأحقاف إلى سورة الناس مع مراجعة ما سبق كاملًا'
      );
      const tm = await tmr(p);
      const r = await p.evaluate(
        async ([id, tm]) => {
          const S = Sard.S,
            E = Sard.E;
          await E.fonts();
          const out = [],
            P = CanvasRenderingContext2D.prototype,
            of = P.fillText,
            bad = [];
          P.fillText = function (t, X, Y) {
            const tr = this.getTransform();
            if (tr.b === 0 && tr.c === 0 && String(t).trim()) {
              const w = this.measureText(t).width * tr.a,
                dir = this.direction,
                al = this.textAlign,
                A =
                  al === 'start'
                    ? dir === 'rtl'
                      ? 'right'
                      : 'left'
                    : al === 'end'
                      ? dir === 'rtl'
                        ? 'left'
                        : 'right'
                      : al,
                x = tr.e + X * tr.a,
                l = A === 'right' ? x - w : A === 'center' ? x - w / 2 : x;
              if (l < -1 || l + w > this.canvas.width + 1)
                bad.push(
                  '«' +
                    String(t).slice(0, 24) +
                    '» من ' +
                    Math.round(l) +
                    ' إلى ' +
                    Math.round(l + w) +
                    ' في ' +
                    this.canvas.width
                );
            }
            return of.apply(this, arguments);
          };
          const est = E.drawAppt(
            document.createElement('canvas'),
            E.apptData(
              Sard.d,
              Sard.d.students.find(x => x.id === id)
            )
          ).warns;
          S.agreeTime(id, tm, '16:30');
          const s = Sard.d.students.find(x => x.id === id);
          try {
            for (const kind of ['appt', 'remind'])
              for (const dir of ['trip', 'big'])
                for (const bg of ['color', 'dark', 'light'])
                  for (const size of ['chat', 'status']) {
                    S.setALook({ kind });
                    S.setLook({ dir, bg, size });
                    bad.length = 0;
                    const cv = document.createElement('canvas'),
                      D = E.apptData(Sard.d, s),
                      rep = E.drawAppt(cv, D);
                    out.push({
                      k: kind + '/' + dir + '/' + bg + '/' + size,
                      W: cv.width,
                      H: cv.height,
                      bad: [...bad],
                      warns: rep.warns,
                      desc: E.describeAppt(D)
                    });
                  }
          } finally {
            P.fillText = of;
          }
          return { out, est };
        },
        [id, tm]
      );
      eq(r.out.length, 24);
      for (const x of r.out) {
        eq([x.W, x.H], x.k.endsWith('chat') ? [1080, 1350] : [1080, 1920], x.k);
        ok(!x.bad.length, x.k + ': ' + x.bad.join(' | '));
        ok(
          /عبدالرحمن بن عبدالعزيز/.test(x.desc) &&
            /٤:٣٠ عصرًا/.test(x.desc) &&
            (x.k.startsWith('remind') ? /«غدًا»/.test(x.desc) : /ورقة تقويم فيها /.test(x.desc)),
          x.k + ': ' + x.desc
        );
        ok(!x.warns.some(w => /تقديري|مضى|لا موعد/.test(w)), x.k + ': ' + x.warns.join(' '));
      }
      ok(r.est[0].startsWith('الموعد تقديري ولم يُتفق عليه بعد'), r.est.join(' | '));
      noErr(p);
      await close(p);
    }
  );

  await T(
    '7.2 شاشة الموعد والتذكير: من ملف الطالب، والنوع يغيّر الصورة والرسالة، والمشاركة باسم الملف الصحيح، واللون والعنوان لها وحدها والشكل مشترك مع بطاقة النتيجة',
    async () => {
      const p = await page({ init: SH });
      await allDays(p);
      const id = await addStu(p, 'يوسف', '٥', 'من سورة النبأ إلى سورة الناس');
      await p.click('#r-stu-' + id);
      ok(/^تقديريًا /.test(await p.textContent('#r-toAppt small')), await p.textContent('#r-toAppt small'));
      await p.click('#r-toAppt');
      eq(await cur(p), 'r-appt');
      await p.waitForTimeout(300);
      {
        const d = await p.getAttribute('#r-apCv', 'aria-label');
        ok(
          /^صورة للمحادثة، بطاقة موعد بشكل «رحلة السرد»: خلفية بالأزرق السماوي /.test(d) && /الحالة تقديرية\./.test(d),
          d
        );
      }
      {
        const t = await p.inputValue('#r-apText');
        ok(
          /^تحية طيبة،\n\nموعد مجلس السرد — يوسف، المستوى الخامس\nالموعد التقديري: [^\n]+، ونتفق معكم على الساعة قبله بيوم\nالمقرر: من سورة النبأ إلى سورة الناس$/.test(
            t
          ),
          t
        );
      }
      await hush(p);
      await p.click('#r-apSay');
      {
        const t = await said(p, /ملاحظات الفحص: /);
        ok(/الموعد تقديري ولم يُتفق عليه بعد/.test(t), t);
      }
      const tm = await tmr(p);
      await p.evaluate(([id, tm]) => Sard.S.agreeTime(id, tm, '17:00'), [id, tm]);
      await p.check('input[name=r-akind][value=remind]');
      await p.waitForTimeout(200);
      {
        const d = await p.getAttribute('#r-apCv', 'aria-label');
        ok(
          /^صورة للمحادثة، بطاقة تذكير بشكل «رحلة السرد»/.test(d) &&
            /«تذكير: رحلتك غدًا»/.test(d) &&
            /الموعد ٥ عصرًا، /.test(d),
          d
        );
      }
      ok(
        /\n\nتذكير بموعد مجلس السرد — يوسف، المستوى الخامس\nالموعد: غدًا، [^\n]+، الساعة ٥ عصرًا\n/.test(
          await p.inputValue('#r-apText')
        ),
        await p.inputValue('#r-apText')
      );
      await hush(p);
      await p.click('#r-apShare');
      await said(p, /^شاركت بطاقة التذكير\.$/);
      {
        const sh = await p.evaluate(() => window.__shared);
        eq(sh[0].n, ['بطاقة تذكير السرد - يوسف.png:image/png']);
        ok(sh[0].t.includes('تذكير بموعد'), sh[0].t);
      }
      await p.check('input[name=r-akind][value=appt]');
      await p.selectOption('#r-apColor', 'orange');
      await p.fill('#r-apTitle', 'رحلة يوسف');
      await p.check('input[name=r-asize][value=status]');
      await p.check('input[name=r-adir][value=big]');
      await p.waitForTimeout(200);
      {
        const d = await p.getAttribute('#r-apCv', 'aria-label');
        ok(
          /^صورة طولية للحالة، بطاقة موعد بشكل «البسيط الكبير»: خلفية بالبرتقالي الناري /.test(d) &&
            /ثم رحلة يوسف\./.test(d) &&
            /شريط مستدير فيه: الساعة ٥ عصرًا\./.test(d),
          d
        );
      }
      eq(
        await p.evaluate(() => [Sard.d.look.size, Sard.d.look.dir, Sard.d.look.title, Sard.d.alook.color]),
        ['status', 'big', 'مجلس السرد', 'orange'],
        'الشكل مشترك، واللون والعنوان للموعد وحده'
      );
      ok(
        /\n\nتأكيد موعد مجلس السرد — يوسف، المستوى الخامس\nالموعد: غدًا، [^\n]+، الساعة ٥ عصرًا\nالمقرر: [^\n]+\n\nنرجو أن يدخل الطالب/.test(
          await p.inputValue('#r-apText')
        ),
        await p.inputValue('#r-apText')
      );
      await p.evaluate(() => App.go('r-soon'));
      await p.click('#r-ap-' + id);
      eq(await cur(p), 'r-appt', 'من مجالس الغد إلى البطاقة');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '8.1 بنية المجلس: الإلغاء يحفظ محاولته بسببها ويفتح جديدة، والحالة تُحسب، وخطوات التجهيز حقول يضعها المعلّم، وتنبيه عدد الإلغاءات، والقديم يُقرأ بلا ضياع',
    async () => {
      const p = await page();
      const W = (p, n) => p.waitForTimeout(n),
        txt = (p, s) => p.textContent(s);
      await p.evaluate(() => {
        Store.set(
          'muin-sard',
          JSON.stringify({
            v: 1,
            students: [
              {
                id: 'o1',
                name: 'قديم',
                level: '٣',
                cur: 'م',
                est: '2027-01-01',
                date: '',
                time: '',
                status: 'wait',
                m: 2,
                a: 1,
                row: '',
                sch: '',
                note: '',
                add: 1,
                upd: 1
              }
            ]
          })
        );
        return Store.flush();
      });
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      eq(
        await p.evaluate(() => {
          const s = Sard.d.students[0];
          return [s.name, s.m, s.tries.length, s.steps.length, Sard.d.steps.length, Sard.d.maxTries];
        }),
        ['قديم', 2, 0, 0, 4, 0],
        'القديم يُقرأ'
      );
      const id = await addStu(p, 'سالم', '٥', 'من النبأ إلى الناس');
      await p.click('#r-stu-' + id);
      ok(!!(await p.$('#r-step-st1')), 'خانات الخطوات');
      await p.check('#r-step-st1');
      await p.check('#r-step-st2');
      await W(p, 200);
      eq(await p.evaluate(id => Sard.d.students.find(s => s.id === id).steps, id), ['st1', 'st2']);
      ok((await txt(p, '#r-stepsLeft')).includes('بقي ٢ من ٤'), await txt(p, '#r-stepsLeft'));
      await p.evaluate(() => App.go('r-list'));
      ok((await txt(p, '#r-stu-' + id)).includes('بقي من خطواته ٢'), await txt(p, '#r-stu-' + id));
      await p.evaluate(() => App.go('r-set'));
      await p.fill('#r-maxTries', '٢');
      await W(p, 150);
      eq(await p.evaluate(() => Sard.d.maxTries), 2);
      const cancel = async why => {
        await p.evaluate(id => {
          Sard.open(id);
          App.go('r-student');
        }, id);
        await p.click('#r-mPlus');
        await p.fill('#r-why', why);
        await hush(p);
        await p.click('#r-cancel');
        return said(p, /^أُلغي مجلس /);
      };
      const s1 = await cancel('انقطع الاتصال');
      eq(
        await p.evaluate(id => {
          const s = Sard.d.students.find(x => x.id === id);
          return [s.status, s.m, s.tries.map(t => [t.res, t.m, t.why])];
        }, id),
        ['again', 0, [['cancel', 1, 'انقطع الاتصال']]],
        'محاولة ملغاة'
      );
      ok(!s1.includes('بلغ الحد الذي ضبطته'), 'لا تنبيه عند الأولى');
      const day = await p.evaluate(() => Sard.M.today());
      await p.evaluate(([id, d]) => Sard.S.update(id, { date: d }), [id, day]);
      eq(await p.evaluate(id => Sard.d.students.find(s => s.id === id).status, id), 'set', 'الحالة تُحسب من الموعد');
      const s2 = await cancel('تأخر ولي الأمر');
      ok(s2.includes('بلغ الحد الذي ضبطته'), s2);
      await p.evaluate(id => {
        Sard.open(id);
        App.go('r-student');
      }, id);
      {
        const t = await txt(p, '#r-tries');
        ok(t.includes('انقطع الاتصال') && t.includes('تأخر ولي الأمر'), t);
      }
      ok(await p.isVisible('#r-triesWarn'), 'تحذير الحد');
      await p.evaluate(([id, d]) => Sard.S.update(id, { date: d }), [id, day]);
      await hush(p);
      await p.click('#r-finish');
      await said(p, /^انتهى المجلس\./);
      await p.evaluate(id => {
        Sard.open(id);
        App.go('r-student');
      }, id);
      await p.click('#r-reopen');
      await hush(p);
      await p.click('#r-finish');
      await said(p, /^انتهى المجلس\./);
      eq(
        await p.evaluate(id => Sard.d.students.find(s => s.id === id).tries.map(t => t.res), id),
        ['cancel', 'cancel', 'done'],
        'محاولة منتهية واحدة'
      );
      await p.evaluate(() => App.go('r-set'));
      await p.fill('#r-stName0', 'أرسلتُ المقرر');
      await p.fill('#r-stNew', 'اتصلتُ بالولي');
      await p.click('#r-stAdd');
      await W(p, 150);
      eq(await p.evaluate(() => Sard.d.steps.map(x => x.name)), [
        'أرسلتُ المقرر',
        'اتفقتُ على الموعد',
        'أرسلتُ التذكير',
        'أرسلتُ البطاقة',
        'اتصلتُ بالولي'
      ]);
      await p.click('#r-stDel1');
      await sure(p);
      await W(p, 200);
      eq(
        await p.evaluate(id => [Sard.d.steps.length, Sard.d.students.find(s => s.id === id).steps], id),
        [4, ['st1']],
        'حذف الخطوة'
      );
      await p.evaluate(() => Store.flush());
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      eq(
        await p.evaluate(id => {
          const s = Sard.d.students.find(x => x.id === id);
          return [s.tries.length, s.steps, Sard.d.maxTries];
        }, id),
        [3, ['st1'], 2],
        'بعد إعادة الفتح'
      );
      noErr(p);
      await close(p);
    }
  );

  await T('9.1 مراحل المجلس: phaseOf وgroupOf تفصل ما فات واليوم والقادم والماضي', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const M = Sard.M,
        n = '2026-06-10';
      return [
        M.phaseOf({ status: 'set', date: '2026-06-09' }, n),
        M.phaseOf({ status: 'set', date: n }, n),
        M.phaseOf({ status: 'set', date: '2026-06-11' }, n),
        M.phaseOf({ status: 'wait', date: '' }, n),
        M.phaseOf({ status: 'again', date: '' }, n),
        M.phaseOf({ status: 'done', date: '2026-06-01' }, n),
        M.groupOf({ status: 'set', date: '2026-06-09' }, n),
        M.groupOf({ status: 'wait', date: '' }, n),
        M.groupOf({ status: 'done', date: '' }, n),
        M.lateDays({ date: '2026-06-07' }, n),
        M.tryWord(2),
        M.tryWord(11)
      ];
    });
    eq(
      r,
      [
        'late',
        'today',
        'soon',
        'open',
        'again',
        'past',
        'now',
        'soon',
        'past',
        3,
        'المحاولة الثانية',
        'المحاولة رقم ١١'
      ],
      'المراحل'
    );
    await close(p);
  });
  await T('9.2 القائمة أقسام بعناوين: اليوم وما فات، ثم من يحتاج موعدًا، ثم القادمة، ثم الماضية', async () => {
    const p = await page();
    const day = n =>
      p.evaluate(n => {
        const t = new Date(Sard.M.today() + 'T12:00:00');
        t.setDate(t.getDate() + n);
        return Sard.M.iso(t);
      }, n);
    const ids = {};
    for (const [k, nm] of [
      ['late', 'أحمد'],
      ['today', 'بلال'],
      ['soon', 'جابر'],
      ['open', 'دانيال'],
      ['again', 'هاشم'],
      ['past', 'وليد']
    ])
      ids[k] = await addStu(p, nm, '٣', 'م');
    const set = (k, o) => p.evaluate(([id, o]) => Sard.S.update(id, o), [ids[k], o]);
    await set('late', { date: await day(-2) });
    await set('today', { date: await day(0) });
    await set('soon', { date: await day(3) });
    await set('again', { status: 'again', date: '' });
    await set('past', { status: 'done', date: await day(-10) });
    await p.evaluate(() => App.go('r-list'));
    const heads = await p.$$eval('#r-students h2.sec-title, #r-students details > summary', es =>
      es.map(e => e.textContent.replace(/\s+/g, ' ').trim())
    );
    eq(heads.length, 4, heads);
    ok(heads[0].startsWith('اليوم وما فات موعده') && heads[0].includes('٢'), heads[0]);
    ok(heads[1].startsWith('يحتاجون موعدًا جديدًا'), heads[1]);
    ok(heads[2].startsWith('القادمة') && heads[2].includes('٢'), heads[2]);
    ok(heads[3].startsWith('الماضية'), heads[3]);
    eq(
      await p.$$eval('#r-list-now li', es =>
        es.map(e => e.querySelector('.item, button, a')?.id || e.firstElementChild.id)
      ),
      ['r-stu-' + ids.late, 'r-stu-' + ids.today],
      'ترتيب قسم اليوم: الأقدم موعدًا أولًا'
    );
    const small = id => p.textContent('#r-stu-' + id + ' small');
    ok(/فات موعده منذ يومين/.test(await small(ids.late)), await small(ids.late));
    ok(!/فات موعده/.test(await small(ids.today)), await small(ids.today));
    ok(await p.isVisible('#r-stu-' + ids.past), 'الماضية مفتوحة حين تقل');
    await p.click('#r-stu-' + ids.late);
    eq(await cur(p), 'r-student', 'يفتح الطالب');
    noErr(p);
    await close(p);
  });
  await T('9.3 المحاولات: رقم المحاولة، وبقي كم قبل الحد، والحد الخاص بالطالب يغلب العام', async () => {
    const p = await page();
    const id = await addStu(p, 'سالم', '٨', 'م');
    const cancel = async why => {
      await p.evaluate(id => {
        Sard.open(id);
        App.go('r-student');
      }, id);
      await p.fill('#r-why', why);
      await hush(p);
      await p.click('#r-cancel');
      await said(p, /^أُلغي مجلس /);
      await p.evaluate(id => {
        Sard.open(id);
        App.go('r-student');
      }, id);
    };
    await cancel('انقطع الإنترنت');
    ok(/المحاولة الثانية جارية/.test(await p.textContent('#r-triesSum')), await p.textContent('#r-triesSum'));
    ok(/لا حدّ لإلغاءاته/.test(await p.textContent('#r-triesSum')), 'بلا حد');
    ok(!(await p.isVisible('#r-triesWarn')), 'لا تحذير');
    await p.fill('#r-sLim', '٢');
    eq((await stu(p, id)).lim, 2, 'الحد الخاص');
    ok(/بقي إلغاء واحد قبل الحد الخاص به/.test(await p.textContent('#r-triesSum')), await p.textContent('#r-triesSum'));
    await cancel('تأخر ولي الأمر');
    const sum = await p.textContent('#r-triesSum');
    ok(/المحاولة الثالثة جارية/.test(sum) && /بلغ حدّ الإلغاء، وهو ٢ لهذا الطالب/.test(sum), sum);
    ok(await p.isVisible('#r-triesWarn'), 'تحذير الحد الخاص');
    const list = await p.textContent('#r-tries');
    ok(/المحاولة الثالثة، جارية الآن/.test(list), list);
    ok(list.indexOf('المحاولة الثانية') < list.indexOf('المحاولة الأولى'), 'الأحدث أولًا');
    ok(list.includes('انقطع الإنترنت') && list.includes('تأخر ولي الأمر'), list);
    await p.evaluate(() => App.go('r-list'));
    ok(
      /المحاولة الثالثة، أُلغي مرتين/.test(await p.textContent('#r-stu-' + id + ' small')),
      await p.textContent('#r-stu-' + id + ' small')
    );
    eq(await p.evaluate(() => Sard.d.maxTries), 0, 'الحد العام لم يتغير');
    noErr(p);
    await close(p);
  });
  await T('9.4 المحاولات: بطاقة محاولة سابقة، وحذف محاولة بسؤال قبله', async () => {
    const p = await page();
    const id = await addStu(p, 'ماجد', '٨', 'م');
    const tries = await p.evaluate(id => {
      Sard.open(id);
      Sard.S.update(id, { m: 3, a: 1 });
      Sard.S.cancel('سبب أول');
      Sard.S.update(id, { m: 1, a: 0 });
      Sard.S.cancel('سبب ثان');
      return Sard.d.students.find(s => s.id === id).tries.map(t => t.id);
    }, id);
    eq(tries.length, 2, 'محاولتان');
    const open = () =>
      p.evaluate(id => {
        Sard.open(id);
        App.go('r-student');
      }, id);
    await open();
    await p.click('#r-trycard-' + tries[0]);
    eq(await cur(p), 'r-card', 'تفتح البطاقة');
    ok(/^المحاولة الأولى، ماجد/.test(await p.textContent('#r-cardHint')), await p.textContent('#r-cardHint'));
    eq(await p.evaluate(() => Sard.S.st.cardTry), tries[0], 'المحاولة المختارة');
    ok(/٣/.test((await p.getAttribute('#r-cardCv', 'aria-label')) || ''), 'وصف البطاقة فيه أخطاء تلك المحاولة');
    await open();
    eq(await p.evaluate(() => Sard.S.st.cardTry), '', 'العودة للطالب تعيد البطاقة الحالية');
    /* الحذف: الإلغاء بلا حذف */
    await p.click('#r-trydel-' + tries[0]);
    await p.waitForSelector('#s-ask[open]');
    await p.keyboard.press('Escape');
    eq((await stu(p, id)).tries.length, 2, 'لم يُحذف شيء');
    await hush(p);
    await p.click('#r-trydel-' + tries[0]);
    await p.waitForSelector('#s-ask[open]');
    await p.click('#s-askYes');
    await said(p, /^حُذفت المحاولة الأولى\./);
    eq(
      (await stu(p, id)).tries.map(t => t.id),
      [tries[1]],
      'بقيت الثانية'
    );
    await p
      .waitForFunction(() => document.activeElement && document.activeElement.id === 'r-triesH', null, {
        timeout: 5000
      })
      .catch(async () => {
        throw new Error('التركيز على عنوان المحاولات، وهو الآن: ' + (await focused(p)));
      });
    await hush(p);
    await p.click('#r-trydel-' + tries[1]);
    await p.waitForSelector('#s-ask[open]');
    await p.click('#s-askYes');
    await said(p, /^حُذفت المحاولة /);
    eq((await stu(p, id)).tries.length, 0);
    ok(!(await p.$('#r-tries')), 'لا قائمة بلا محاولات');
    await p
      .waitForFunction(() => document.activeElement && document.activeElement.id === 'r-finish', null, {
        timeout: 5000
      })
      .catch(async () => {
        throw new Error('التركيز على زر الإنهاء، وهو الآن: ' + (await focused(p)));
      });
    noErr(p);
    await close(p);
  });
  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.length - pass;
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const md =
    '# نتائج اختبارات مجالس السرد\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    secs +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  if (!process.env.ONLY) fs.writeFileSync(require('./lib').results('sard'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
