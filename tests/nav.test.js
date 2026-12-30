// اختبارات واجهة التطبيق: الشاشات والتبويب والرجوع وسهولة الوصول على الجوال
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..'),
  { FILE, external } = require('./lib');
const results = [];
let browser;
const t0 = Date.now();
async function page(o = {}) {
  const ctx = await browser.newContext({
    viewport: o.vp || { width: 390, height: 844 },
    colorScheme: o.dark ? 'dark' : 'light',
    acceptDownloads: true,
    hasTouch: !!o.touch
  });
  const p = await ctx.newPage();
  p.errors = [];
  p.net = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(external, r => {
    p.net.push(r.request().url());
    r.abort();
  });
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 30000 });
  if (!o.noPlan)
    await p.evaluate(() => Plans.create({ type: 'madd', portion: 'الحزب ٥١', u: 'auto', halves: 'less', ms: 'auto' }));
  return p;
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
  process.stdout.write('.');
}
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
const cur = p => p.evaluate(() => App.current());
const eq = (a, b, m = '') =>
  ok(JSON.stringify(a) === JSON.stringify(b), m + ' ' + JSON.stringify(a) + ' != ' + JSON.stringify(b));
const noErr = p => ok(!p.errors.length, p.errors.join('|'));
const close = p => p.context().close();
const hub = async p => {
  await p.evaluate(() => App.tab('tajweed'));
  await p.click('#t-lessonList li:first-child button');
};
const visibleScreens = p => p.$$eval('.screen', s => s.filter(x => !x.hidden).map(x => x.id));
const SCREENS = [
  's-home',
  's-tools',
  'd-list',
  'd-hub',
  'd-content',
  'd-look',
  'd-edit',
  'd-eye',
  'd-file',
  't-lessons',
  't-new',
  't-hub',
  't-add',
  't-slide',
  't-seq',
  't-settings',
  't-bulk',
  't-export',
  't-file',
  's-more',
  't-quran',
  't-find',
  't-hl',
  't-outs',
  't-series',
  's-id',
  's-backup',
  's-snaps',
  's-guide',
  's-about',
  'p-list',
  'p-new',
  'p-hub',
  'p-rows',
  'p-row',
  'p-gen',
  'p-head',
  'p-cols',
  'p-col',
  'p-sched',
  'p-text',
  'p-look',
  'p-export',
  'p-file',
  'e-list',
  'e-new',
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
  'e-file',
  'r-list',
  'r-add',
  'r-scheme',
  'r-texts',
  'r-set',
  'r-soon',
  'r-ins',
  'q-hub',
  'q-home',
  'q-texts'
];
const axe = async p => {
  await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
  return p.evaluate(async () =>
    (await axe.run()).violations
      .filter(v => ['serious', 'critical'].includes(v.impact))
      .map(v => v.id + ':' + v.nodes.length + ' ' + v.nodes[0].target)
  );
};
(async () => {
  browser = await chromium.launch();
  await T('1.1 يفتح على الرئيسية: شاشة واحدة ظاهرة، وعنوانها في الشريط العلوي، ولا رجوع', async () => {
    const p = await page();
    ok(!p.errors.length, p.errors.join('|'));
    const v = await visibleScreens(p);
    ok(v.length === 1 && v[0] === 's-home', v);
    ok((await p.textContent('#scrTitle')) === 'اليوم', '');
    ok(await p.isHidden('#backBtn'), 'زر الرجوع ظاهر');
  });
  await T(
    '1.2 شريط التبويب: أربعة أقسام وزر «+»، والإعدادات في الأعلى، والحالي معلَّم (والاختبارات والتجويد والتصميم تحت «الاستوديو»، والسرد تحت «الطلاب»)، والعنوان يتغير والتركيز ينتقل إليه',
    async () => {
      const p = await page();
      const tabs = await p.$$eval('.tabbar button[data-tab]', b => b.map(x => x.textContent.trim()));
      ok(tabs.join(',') === 'اليوم,الطلاب,المناهج,الاستوديو', tabs);
      ok((await p.getAttribute('#navAdd', 'aria-label')) === 'إضافة', 'زر +');
      ok((await p.getAttribute('#setBtn', 'aria-label')) === 'الإعدادات', 'زر الإعدادات');
      for (const [t, title, tab] of [
        ['design', 'التصاميم والكتب', 'tools'],
        ['tajweed', 'دروس التجويد', 'tools'],
        ['plans', 'المناهج', 'plans'],
        ['exams', 'الاختبارات', 'tools'],
        ['sard', 'مجالس السرد', 'studs'],
        ['studs', 'الطلاب', 'studs'],
        ['more', 'الإعدادات', 'more'],
        ['tools', 'الاستوديو', 'tools'],
        ['home', 'اليوم', 'home']
      ]) {
        if (['studs', 'plans', 'more', 'tools', 'home'].includes(t))
          await p.click(`:is(.tabbar,.appbar) button[data-tab=${t}]`);
        else await p.evaluate(x => App.tab(x), t);
        ok((await p.textContent('#scrTitle')) === title, t);
        ok(
          (await p.getAttribute(`:is(.tabbar,.appbar) button[data-tab=${tab}]`, 'aria-current')) === 'page',
          'aria-current ' + t
        );
        ok(
          (await p.$$eval('.tabbar button[aria-current=page], .appbar [aria-current=page]', x => x.length)) === 1,
          'أكثر من تبويب معلَّم ' + t
        );
        ok((await p.evaluate(() => document.activeElement.id)) === 'scrTitle', 'التركيز ' + t);
        ok((await visibleScreens(p)).length === 1, 'أكثر من شاشة');
      }
    }
  );
  await T('1.3 الدخول إلى شاشة فرعية يُظهر زر الرجوع، والرجوع يعيد للشاشة السابقة', async () => {
    const p = await page();
    await p.evaluate(() => App.tab('design'));
    await p.click('#d-designList li:first-child button');
    await p.click('[data-go=d-look]');
    ok((await cur(p)) === 'd-look', '');
    ok(await p.isVisible('#backBtn'), 'لا رجوع');
    await p.click('#backBtn');
    ok((await cur(p)) === 'd-hub', 'الرجوع');
    ok(await p.isVisible('#backBtn'), 'لا رجوع من التصميم إلى «تصاميمي»');
    await p.click('#backBtn');
    ok((await cur(p)) === 'd-list', 'الرجوع إلى «تصاميمي»');
    ok(await p.isVisible('#backBtn'), 'من أول القسم يرجع إلى «الأدوات»');
    await p.click('#backBtn');
    ok((await cur(p)) === 's-tools', 'الرجوع إلى «الأدوات»');
    ok(await p.isHidden('#backBtn'), 'رجوع في «الأدوات»');
  });
  await T('1.4 الرجوع بمفتاح Esc وبـ Alt+سهم، والتنقل بين الأقسام بـ Alt+1..8', async () => {
    const p = await page();
    await p.keyboard.press('Alt+4');
    ok((await cur(p)) === 's-tools', 'Alt+4');
    await p.click('#toolTajweed');
    ok((await cur(p)) === 't-lessons', 'دروس التجويد');
    await p.click('#t-lessonList li:first-child button');
    ok((await cur(p)) === 't-hub', 'فتح الدرس');
    await p.click('[data-go=t-export]');
    await p.keyboard.press('Escape');
    ok((await cur(p)) === 't-hub', 'Esc');
    await p.click('[data-go=t-file]');
    await p.keyboard.press('Alt+ArrowLeft');
    ok((await cur(p)) === 't-hub', 'Alt+Left');
    await p.keyboard.press('Alt+2');
    ok((await cur(p)) === 'u-list', 'Alt+2');
    await p.keyboard.press('Alt+3');
    ok((await cur(p)) === 'p-list', 'Alt+3');
    await p.keyboard.press('Alt+5');
    ok((await cur(p)) === 's-more', 'Alt+5');
    await p.keyboard.press('Alt+6');
    ok((await cur(p)) === 'r-list', 'Alt+6');
    await p.keyboard.press('Alt+7');
    ok((await cur(p)) === 'u-list', 'Alt+7');
    await p.keyboard.press('Alt+8');
    ok((await cur(p)) === 's-more', 'Alt+8');
  });
  await T('1.5 Esc داخل حقل كتابة لا يخرج من الشاشة', async () => {
    const p = await page();
    await p.evaluate(() => App.tab('design'));
    await p.click('#d-designList li:first-child button');
    eq(await p.getAttribute('[data-go=d-content]', 'aria-expanded'), 'true', 'المحتوى يبدأ مفتوحًا');
    await p.focus('#title');
    await p.keyboard.press('Escape');
    ok((await cur(p)) === 'd-hub' && (await p.isVisible('#title')), 'خرج');
  });
  await T('1.6 زر الرجوع في المتصفح أو الجوال يعيد للشاشة السابقة', async () => {
    const p = await page();
    await p.evaluate(() => App.tab('design'));
    await p.click('#d-designList li:first-child button');
    await p.click('[data-go=d-look]');
    ok((await cur(p)) === 'd-look', 'لم يفتح');
    await p.goBack();
    await p.waitForTimeout(200);
    ok((await cur(p)) === 'd-hub', await cur(p));
  });
  await T('1.7 بطاقات «ابدأ جديدًا» في «الاستوديو» تفتح التصميم بالنوع المختار، ودرس التجويد', async () => {
    const p = await page();
    await p.click('.tabbar button[data-tab=tools]');
    await p.click('[data-new=letter]');
    ok((await cur(p)) === 'd-hub', '');
    ok(await p.isChecked('input[name=type][value=letter]'), 'النوع');
    await p.click('.tabbar button[data-tab=tools]');
    await p.click('.tile[data-go=t-lessons]');
    ok((await cur(p)) === 't-lessons', '');
  });
  await T('1.8 «تابع عملك» يذكر آخر تصميم وآخر درس', async () => {
    const p = await page();
    await p.waitForTimeout(300);
    const a = await p.textContent('#homeDoc'),
      b = await p.textContent('#homeLesson');
    ok(/شهادة تقدير/.test(a), a);
    ok(/شرائح/.test(b), b);
  });
  await T('1.9 كل شاشة لها عنوان، وكل شاشة فرعية يُرجَع منها', async () => {
    const p = await page();
    for (const s of SCREENS) {
      await p.evaluate(s => App.go(s), s);
      ok((await p.textContent('#scrTitle')).trim().length > 1, s);
      const root = await p.$eval(
        '#' + s,
        e => e.dataset.root != null && !['design', 'tajweed', 'exams', 'sard'].includes(e.dataset.tab)
      );
      ok(root === (await p.isHidden('#backBtn')), 'رجوع ' + s);
    }
  });
  await T(
    '1.10 «الاستوديو»: ثلاثة أقسام عمل وست بدايات، وكل قسم يُفتح منها ويرجع إليها، وAlt+1..5 بترتيب الشريط وAlt+6..8 كما كانت',
    async () => {
      const p = await page();
      await p.click('.tabbar button[data-tab=tools]');
      eq(await cur(p), 's-tools');
      eq(await p.$$eval('#s-tools .tile b', x => x.map(y => y.textContent)), [
        'الاختبارات',
        'دروس التجويد',
        'التصاميم والكتب',
        'أسئلة اختبار أو مسابقة',
        'شهادة تقدير',
        'بطاقة تشجيع',
        'خطاب لولي الأمر',
        'شرائح عرض',
        'درس تجويد مسجّل'
      ]);
      for (const [id, to] of [
        ['#toolExams', 'e-list'],
        ['#toolTajweed', 't-lessons'],
        ['#toolDesign', 'd-list']
      ]) {
        await p.click(id);
        eq(await cur(p), to);
        ok(await p.isVisible('#backBtn'), 'رجوع ' + to);
        eq(await p.getAttribute('.tabbar button[data-tab=tools]', 'aria-current'), 'page');
        await p.click('#backBtn');
        eq(await cur(p), 's-tools');
      }
      for (const [k, to] of [
        ['Alt+1', 's-home'],
        ['Alt+2', 'u-list'],
        ['Alt+3', 'p-list'],
        ['Alt+4', 's-tools'],
        ['Alt+5', 's-more'],
        ['Alt+6', 'r-list'],
        ['Alt+7', 'u-list'],
        ['Alt+8', 's-more']
      ]) {
        await p.keyboard.press(k);
        eq(await cur(p), to, k);
      }
      noErr(p);
      await close(p);
    }
  );
  await T('1.11 لوحة «اليوم»: مجلس اليوم والفائت يظهران وينفتح الطالب منهما، وتخلو من غير ذلك', async () => {
    const p = await page();
    await p.click('.tabbar button[data-tab=home]');
    ok(/لا شيء عاجل اليوم/.test(await p.textContent('#td-card')), 'فارغة');
    await p.evaluate(() => {
      Sard.S.add({ name: 'أحمد', level: '٣', cur: 'م', est: '', sid: '' });
      Sard.S.add({ name: 'خالد', level: '٥', cur: 'م', est: '', sid: '' });
      const a = Sard.d.students;
      Sard.S.update(a[0].id, { date: Sard.M.today(), time: '16:00' });
      Sard.S.update(a[1].id, { date: '2000-01-01', time: '17:00' });
    });
    await p.waitForTimeout(300);
    const rows = await p.$$eval('#td-sard .item', x => x.map(y => y.textContent));
    eq(rows.length, 2);
    ok(rows[0].startsWith('خالد') && rows[0].includes('فات موعد مجلسه'), rows[0]);
    ok(rows[1].startsWith('أحمد') && rows[1].includes('اليوم'), rows[1]);
    await p.click('#td-sard li:nth-child(2) .item');
    eq(await cur(p), 'r-student');
    eq(await p.textContent('#scrTitle'), 'أحمد');
    await p.click('.tabbar button[data-tab=home]');
    await p.click('#td-daily');
    eq(await cur(p), 'p-daily');
    await p.click('.tabbar button[data-tab=home]');
    await p.click('#td-soon');
    eq(await cur(p), 'r-soon');
    noErr(p);
    await close(p);
  });
  // سهولة الوصول
  await T('2.1 فحص axe لكل الشاشات (فاتح)', async () => {
    const p = await page();
    const bad = [];
    await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
    for (const s of SCREENS) {
      await p.evaluate(s => App.go(s), s);
      await p.waitForTimeout(150);
      const r = await p.evaluate(async () =>
        (await axe.run()).violations
          .filter(v => ['serious', 'critical'].includes(v.impact))
          .map(v => v.id + ':' + v.nodes[0].target)
      );
      if (r.length) bad.push(s + ' ' + r.join(','));
    }
    ok(!bad.length, bad.join(' | '));
  });
  await T('2.2 فحص axe لكل الشاشات (داكن)', async () => {
    const p = await page({ dark: 1 });
    const bad = [];
    await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
    for (const s of SCREENS) {
      await p.evaluate(s => App.go(s), s);
      await p.waitForTimeout(150);
      const r = await p.evaluate(async () =>
        (await axe.run()).violations
          .filter(v => ['serious', 'critical'].includes(v.impact))
          .map(v => v.id + ':' + v.nodes[0].target)
      );
      if (r.length) bad.push(s + ' ' + r.join(','));
    }
    ok(!bad.length, bad.join(' | '));
  });
  await T('2.3 الشاشات المخفية لا تصلها لوحة المفاتيح ولا قارئ الشاشة', async () => {
    const p = await page();
    const ids = new Set();
    for (let i = 0; i < 40; i++) {
      await p.keyboard.press('Tab');
      ids.add(
        await p.evaluate(() => {
          const s = document.activeElement.closest('.screen');
          return s ? s.id : '-';
        })
      );
    }
    ids.delete('-');
    ok(
      [...ids].every(x => x === 's-home'),
      [...ids]
    );
  });
  await T('2.4 شريط التبويب منطقة تنقل لها اسم، وزر الرجوع له اسم', async () => {
    const p = await page();
    ok((await p.getAttribute('.tabbar', 'aria-label')) === 'الأقسام', '');
    ok((await p.getAttribute('#backBtn', 'aria-label')) === 'رجوع', '');
  });
  await T('2.5 الإعلانات تبقى في منطقة الحالة المقروءة، ويختفي شريطها بصريًا بعد قليل', async () => {
    const p = await page();
    await hub(p);
    await p.click('#t-slides li:nth-child(2) button');
    await p.waitForTimeout(300);
    ok(await p.isVisible('#status'), 'لا يظهر');
    ok((await p.getAttribute('#status', 'role')) === 'status', 'role');
    await p.waitForTimeout(9000);
    const st = await p.evaluate(() => {
      const s = document.getElementById('status'),
        r = s.getBoundingClientRect();
      return { w: r.width, h: r.height, d: getComputedStyle(s).display, t: s.textContent };
    });
    ok(st.w <= 1 && st.h <= 1, 'لم يختفِ بصريًا');
    ok(st.d !== 'none' && st.t.length > 0, 'لم يبقَ مقروءًا لقارئ الشاشة');
  });
  // الجوال
  await T('3.1 الجوال (٣٩٠): لا تمرير أفقي في أي شاشة', async () => {
    const p = await page();
    const bad = [];
    for (const s of SCREENS) {
      await p.evaluate(s => App.go(s), s);
      await p.waitForTimeout(80);
      const w = await p.evaluate(() => document.documentElement.scrollWidth);
      if (w > 391) bad.push(s + ':' + w);
    }
    ok(!bad.length, bad.join(' '));
  });
  await T('3.2 الجوال: كل زر ظاهر بارتفاع ٤٤ على الأقل للمس', async () => {
    const p = await page();
    const bad = [];
    for (const s of SCREENS) {
      await p.evaluate(s => App.go(s), s);
      await p.waitForTimeout(80);
      const r = await p.evaluate(() =>
        [...document.querySelectorAll('button,select,input[type=text],input[type=number],textarea,summary')]
          .filter(b => b.offsetParent && b.getBoundingClientRect().height < 44)
          .map(b => (b.id || b.textContent.trim()).slice(0, 20))
      );
      if (r.length) bad.push(s + ':' + r.join('،'));
    }
    ok(!bad.length, bad.join(' | '));
  });
  await T('3.3 شريط التبويب ثابت أسفل الشاشة، والمحتوى لا يختفي تحته', async () => {
    const p = await page();
    await hub(p);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(200);
    const r = await p.evaluate(() => {
      const tb = document.querySelector('.tabbar').getBoundingClientRect(),
        last = [...document.querySelectorAll('#t-hub .list')].pop().getBoundingClientRect();
      return { tb: innerHeight - tb.bottom >= 0 && innerHeight - tb.bottom <= 24, gap: tb.top - last.bottom };
    });
    ok(r.tb, 'الشريط عائم قرب أسفل الشاشة');
    ok(r.gap >= 0, 'المحتوى تحت الشريط ' + r.gap);
  });
  await T('3.4 الحاسوب (١٢٨٠): شريط جانبي على اليمين بأربعة أقسام، ومحتوى أعرض، ولا تمرير أفقي', async () => {
    const p = await page({ vp: { width: 1280, height: 900 } });
    const r = await p.evaluate(() => {
      const a = document.querySelector('.app').getBoundingClientRect(),
        t = document.querySelector('.tabbar').getBoundingClientRect(),
        bs = [...document.querySelectorAll('.tabbar button')].map(b => b.getBoundingClientRect());
      return {
        w: a.width,
        tw: t.width,
        tr: t.right,
        tb: t.bottom,
        vh: innerHeight,
        col: bs.every(b => Math.abs(b.left - bs[0].left) < 2),
        h: bs.every(b => b.height >= 44),
        sx: document.documentElement.scrollWidth > innerWidth
      };
    });
    ok(r.w >= 1000 && r.w <= 1120, 'عرض التطبيق ' + r.w);
    ok(r.tw >= 180 && r.tw <= 230, 'عرض الشريط ' + r.tw);
    ok(r.col, 'الأزرار في عمود');
    ok(r.h, 'ارتفاع الأزرار');
    ok(r.tb <= r.vh + 1, 'الشريط داخل الشاشة');
    ok(!r.sx, 'تمرير أفقي');
    ok((await p.$eval('.tabbar', e => getComputedStyle(e).position)) === 'fixed', 'الشريط ثابت');
    await p.click('.tabbar button[data-tab=tools]');
    ok((await p.evaluate(() => App.current())) === 's-tools', 'ينتقل');
  });
  await T(
    '3.5 الطلاب على الحاسوب: القائمة ولوحة التفاصيل معًا، والاختيار لا يكدّس الرجوع، وتضيق إلى شاشة واحدة',
    async () => {
      const p = await page({ vp: { width: 1280, height: 900 } });
      await p.evaluate(() => {
        Studs.ensure(['أحمد', 'سالم', 'خالد']);
        App.tab('studs');
      });
      await p.waitForTimeout(400);
      const vis = () => p.evaluate(() => [...document.querySelectorAll('.screen:not([hidden])')].map(s => s.id));
      eq(await vis(), ['u-list', 'u-stud']);
      ok(await p.evaluate(() => document.body.classList.contains('split')), 'كلاس split');
      ok((await p.textContent('#u-stud')).includes('اختر طالبًا'), 'لوحة التفاصيل فارغة قبل الاختيار');
      await p.click('#u-list ol .item >> nth=0');
      await p.waitForTimeout(300);
      const nm = async () =>
        p.evaluate(() => ({
          t: scrTitle.textContent,
          c: [...document.querySelectorAll('#u-list .item[aria-current=true] b')].map(b => b.textContent),
          f: document.activeElement.id
        }));
      let r = await nm();
      eq(r.c.length, 1, 'محدد واحد');
      eq(r.t, r.c[0], 'العنوان اسم المحدد');
      eq(r.f, 'scrTitle', 'التركيز على عنوان التفاصيل');
      await p.click('#u-list ol .item >> nth=2');
      await p.waitForTimeout(300);
      r = await nm();
      eq(r.c.length, 1);
      eq(r.t, r.c[0]);
      eq(await vis(), ['u-list', 'u-stud']);
      eq(await cur(p), 'u-stud');
      await p.click('#backBtn');
      eq(await cur(p), 'u-list', 'رجوع واحد يكفي بعد اختيارين');
      eq(await vis(), ['u-list', 'u-stud']);
      await p.setViewportSize({ width: 600, height: 900 });
      await p.waitForTimeout(300);
      eq(await vis(), ['u-list'], 'على الضيق شاشة واحدة');
      ok(!(await p.evaluate(() => document.body.classList.contains('split'))), 'لا split على الضيق');
      await p.click('#u-list ol .item >> nth=1');
      await p.waitForTimeout(300);
      eq(await vis(), ['u-stud'], 'على الضيق يفتح الطالب وحده');
      await p.click('#backBtn');
      eq(await vis(), ['u-list']);
    }
  );
  // التجويد بأسلوب الجوال
  await T('4.1 قائمة الشرائح فيها صور مصغرة، واختيار شريحة يفتح تحريرها بعنوان رقمها', async () => {
    const p = await page();
    await hub(p);
    await p.waitForTimeout(800);
    const n = await p.$$eval('#t-slides img', im => im.filter(i => i.src.startsWith('data:image')).length);
    ok(n === 5, 'المصغرات ' + n);
    await p.click('#t-slides li:nth-child(3) button');
    ok((await cur(p)) === 't-slide', '');
    ok((await p.textContent('#scrTitle')) === 'الشريحة ٣ من ٥', await p.textContent('#scrTitle'));
  });
  await T('4.2 السابقة والتالية داخل التحرير تغيّر الشريحة والعنوان', async () => {
    const p = await page();
    await hub(p);
    await p.click('#t-slides li:nth-child(1) button');
    ok(await p.isDisabled('#t-prevSlide'), '');
    await p.click('#t-nextSlide');
    ok((await p.textContent('#scrTitle')) === 'الشريحة ٢ من ٥', '');
    await p.click('#t-prevSlide');
    ok((await p.textContent('#scrTitle')) === 'الشريحة ١ من ٥', '');
  });
  await T('4.3 «أضف شريحة» يفتح قائمة الأنماط مجمّعة، ولكل نمط وصف بحقوله', async () => {
    const p = await page();
    await hub(p);
    await p.click('#t-add-h');
    ok((await cur(p)) === 't-add', '');
    const r = await p.evaluate(() => ({
      g: document.querySelectorAll('#t-addList ul').length,
      n: document.querySelectorAll('#t-addList [data-layout]').length,
      lab: [...document.querySelectorAll('#t-addList ul')].every(u =>
        document.getElementById(u.getAttribute('aria-labelledby'))
      )
    }));
    ok(r.g === 7 && r.n === 64 && r.lab, JSON.stringify(r));
  });
  await T('4.4 تعديل العنوان يحدّث القائمة والصورة المصغرة', async () => {
    const p = await page();
    await hub(p);
    await p.click('#t-slides li:nth-child(1) button');
    const a = await p.evaluate(() => document.querySelector('#t-slides img').src);
    await p.fill('#t-f_title', 'عنوان جديد');
    await p.waitForTimeout(1200);
    const r = await p.evaluate(() => ({
      t: document.querySelector('#t-slides li b').textContent,
      s: document.querySelector('#t-slides img').src
    }));
    ok(/عنوان جديد/.test(r.t), r.t);
    ok(r.s !== a && r.s.startsWith('data:'), 'المصغرة لم تتغير');
  });
  await T('4.5 تشغيل الدرس ينتقل إلى المعاينة ويظهر زر الإيقاف ويُعيد التركيز عند الانتهاء', async () => {
    const p = await page();
    await p.evaluate(() => {
      lesson.slides.forEach(s => (s.dur = '1'));
      lesson.defDur = 1;
      syncAll();
    });
    await hub(p);
    await p.click('#t-playAll');
    ok((await cur(p)) === 't-slide', '');
    ok(await p.isVisible('#t-stopPlay'), 'لا زر إيقاف');
    ok((await p.evaluate(() => document.activeElement.id)) === 't-stopPlay', 'التركيز');
    await p.click('#t-stopPlay');
    ok(await p.isHidden('#t-stopPlay'), '');
    ok((await p.evaluate(() => document.activeElement.id)) === 't-descBtn', 'التركيز بعد الإيقاف');
  });
  // المزيد
  await T('5.1 مظهر التطبيق الداكن يُحفظ', async () => {
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await p.goto(FILE);
    await p.waitForSelector('body[data-ready]');
    await p.evaluate(() => App.go('s-more'));
    await p.check('input[name=apptheme][value=dark]');
    ok((await p.evaluate(() => document.documentElement.dataset.theme)) === 'dark', '');
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok((await p.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'لم يُحفظ');
  });
  await T('5.3 التنقل في كل الشاشات لا يطلب شيئًا من الإنترنت ولا يُحدث أخطاء', async () => {
    const p = await page();
    for (const s of SCREENS) await p.evaluate(s => App.go(s), s);
    ok(!p.net.length, p.net.join(' '));
    ok(!p.errors.length, p.errors.join('|'));
  });
  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.filter(r => r[0] === '❌').length;
  const md =
    `# نتائج اختبارات واجهة التطبيق\n\nنجح ${pass} وفشل ${fail} — المدة ${Math.round((Date.now() - t0) / 1000)} ثانية\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(require('./lib').results('nav'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})();
