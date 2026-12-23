// يسجّل «بيانات معلّم واقعية قديمة»: يفتح الإصدارات المنشورة فعلًا (من تاريخ gh-pages) واحدًا بعد واحد على المخزن نفسه،
// ويصنع في كل إصدار ما يصنعه المعلّم به، ثم يحفظ ما في المخزن كما كتبه ذلك الإصدار (لا كما نظن أنه يكتبه).
//
//   node tests/fixtures/teacher/record.js     يعيد كتابة a-*.json … d-*.json (نادرًا: ما سُجّل يبقى شاهدًا على الصيغ القديمة)
//
// الأسماء كلها مخترعة. الساعة مثبّتة على يوم كل إصدار وبتوقيت الرياض، والعشوائية مبذورة، فالناتج واحد في كل تشغيل.
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const URL0 = 'http://localhost/muin/';
const html = rev => execFileSync('git', ['show', rev + ':muin.html'], { cwd: ROOT, maxBuffer: 64e6 });

function wav(sec, freq, rate = 8000) {
  const n = Math.round(sec * rate),
    b = Buffer.alloc(44 + n);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write('data', 36);
  b.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) b[44 + i] = 128 + Math.round(Math.sin((i * 2 * Math.PI * freq) / rate) * 90);
  return b.toString('base64');
}

/* ---------- المراحل: كل مرحلة إصدارٌ منشور ويومٌ وما صنعه المعلّم فيه ---------- */
const STAGES = [
  {
    name: 'a-2026-12-11',
    rev: '57998cf',
    at: '2026-12-11T20:10:00+03:00',
    note: 'قبل طبقة البيانات: كل النصوص في localStorage، والشعار والتوقيع نصّان، وتصميم واحد (muin-v1). الخطط بأسماء الطلاب في رؤوسها.',
    arg: [wav(0.3, 440), wav(0.2, 660)],
    async run([w1, w2]) {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const blob = b => new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'audio/wav' });
      const png = (w, h, c1) =>
        new Promise(r => {
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const g = c.getContext('2d');
          g.fillStyle = c1;
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#fff';
          g.fillRect(6, 6, w / 2, h / 2);
          c.toBlob(r, 'image/png');
        });
      const type = (id, v) => {
        const e = document.getElementById(id);
        e.value = v;
        e.dispatchEvent(new Event('input', { bubbles: true }));
      };
      /* دروس التجويد */
      lesson.name = 'الإظهار الحلقي';
      lesson.slides[0].vals.title = 'الإظهار الحلقي';
      if ((await attach(lesson.slides[0], blob(w1), 'تلاوة.wav')) !== true) throw new Error('التسجيل');
      save();
      switchTo(
        normalize({
          v: 1,
          id: uid(),
          name: 'أحكام الميم الساكنة',
          world: 'buds',
          palette: 'sky',
          slides: [newSlide('غلاف الدرس', { title: 'أحكام الميم الساكنة', sub: '' })]
        })
      );
      if ((await attach(lesson.slides[0], blob(w2), 'تلاوة ٢.wav')) !== true) throw new Error('التسجيل الثاني');
      save();
      /* الخطط: نسخة لكل طالب، واسمه في رأسها */
      const plan = async (g, who, sched, title) => {
        if (!(await Plans.create(g))) throw new Error('الخطة: ' + document.getElementById('status').textContent);
        const p = Plans.plan;
        if (who) p.info[0].v = who;
        if (sched) p.sched = sched;
        if (title) {
          p.title = title;
          p.autoName = true;
        }
        Plans.save();
        await wait(20);
        return p.id;
      };
      const split = (portion, n) => ({ type: 'split', portion, n, extra: 'end', snap: false, rev: false, ms: 'auto' }),
        madd = portion => ({ type: 'madd', portion, u: 'auto', halves: 'less', ms: 'auto', segs: '' });
      const S = (start, days = [0, 1, 2, 3, 4], more = {}) => ({
        start,
        days,
        cal: 'hijri',
        offT: '',
        off: [],
        ...more
      });
      await plan(madd('الحزب ٦٠'), 'عبدالرحمن السالم', S('2026-12-13'));
      await plan(split('الجزء ٣٠', 20), 'أحمد الفهد', S('2026-12-06'));
      await plan(split('الجزء ٣٠', 20), 'يوسف الحربي', S('2026-12-13', [0, 2, 4]));
      /* إجازة مكتوبة نصًا كما كانت قبل خانات التواريخ */
      await plan(
        split('الجزء ٣٠', 20),
        'سعد العمري',
        S('2026-12-08', [0, 1, 2, 3, 4], {
          offT: '٢٠٢٦-١٢-٢٠ إلى ٢٠٢٦-١٢-٢٤',
          off: ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24']
        })
      );
      /* خطة طالب لم يُحدَّد لها تاريخ */
      await plan(split('الحزب ٥٨', 8), 'محمد الدوسري', null);
      /* خطة انتهت */
      await plan(split('الحزب ٥٩', 5), 'خالد المطيري', S('2026-11-15'));
      /* خطة بلا طالب، وجدول حر */
      await plan(split('الجزء ٢٩', 20), '', null, 'مراجعة جزء تبارك');
      if (!(await Plans.create(null, 'free'))) throw new Error('الجدول الحر');
      Plans.plan.title = 'توزيع الأدوار';
      Plans.save();
      /* الاختبارات */
      for (const t of ['اختبار الحزب ٥٩، ٥ أسئلة', 'اختبار الجزء ٣٠، ١٠ أسئلة']) {
        const r = await Exams.create(t);
        if (!r || r.error) throw new Error('الاختبار: ' + (r && r.error));
        Exams.flush();
        await wait(20);
      }
      /* الهوية والتصميم الوحيد والمظهر */
      await Ident.setImg('logo', new File([await png(96, 96, '#0f5a43')], 'شعار الحلقة.png', { type: 'image/png' }));
      await Ident.setImg('sig', new File([await png(160, 50, '#234')], 'توقيعي.png', { type: 'image/png' }));
      type('signer', 'أبو عبد الله');
      type('org', 'حلقة الفجر');
      type('title', 'شهادة إتمام');
      type('names', 'خالد المطيري\nأحمد الفهد');
      const d = document.querySelector('input[name=apptheme][value=dark]');
      d.checked = true;
      d.dispatchEvent(new Event('change', { bubbles: true }));
      await wait(1000);
    }
  },
  {
    name: 'b-2026-12-17',
    rev: '9038847',
    at: '2026-12-17T21:40:00+03:00',
    note: 'قبل «الطلاب»: مجالس السرد والمقرأة بالأسماء وحدها (وبعضها بكتابة أخرى)، والكتب، و«تصاميمي»، وإعدادات أدوات الخطط.',
    async run() {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const R = Sard.S;
      const add = o => R.add({ est: '', cur: '', level: '', ...o });
      const s1 = add({ name: 'خالد المطيري', level: '٢', cur: 'من سورة الملك إلى سورة المرسلات' });
      const s2 = add({ name: 'احمد الفهد', level: 'الأول', cur: 'من سورة النبأ إلى سورة الناس' });
      const s3 = add({ name: 'عبد الرحمن السالم', level: 'المستوى الأول' });
      const s4 = add({ name: 'ريان القحطاني', level: '٣', cur: 'من سورة المجادلة إلى سورة التحريم' });
      R.update(s1.id, { date: '2026-12-25', time: '16:30' });
      R.update(s2.id, { date: '2026-12-18', time: '17:00' });
      R.st.sel = s4.id;
      R.update(s4.id, { date: '2026-12-12', time: '16:00' });
      R.bumpCount('m', 1);
      R.finish();
      R.st.sel = s3.id;
      R.update(s3.id, { date: '2026-12-11', time: '16:00' });
      R.cancel('لم يكتمل استعداده');
      R.st.sel = '';
      R.change(d => {
        d.days = [5, 6];
        d.slots['2026-12-25'] = ['16:00', '16:30', '17:00'];
        d.texts.close = 'شكرًا لتعاونكم.';
      });
      /* المقرأة */
      const Q = Maqraa.S;
      Q.addGroup();
      Q.editGroup({ name: 'مقرأة العصر', times: 3 });
      Q.addMembers(['أحمد الفهد', 'يوسف الحربي', 'سعد العمري', 'محمد الدوسري', 'فيصل العنزي']);
      const m = Q.grp().members.map(x => x.id);
      Q.setLock(m[0], m[1], true);
      Q.setAbsent(m[4], true);
      Q.addGroup();
      Q.editGroup({ name: 'الكبار', method: 'fixed' });
      Q.addMembers(['خالد المطيري', 'ريان القحطاني']);
      const f = Q.addFam('أحمد الفهد');
      Q.editFam(f.id, { who: 'أمه', portion: 'half' });
      Q.addFam('عبد الرحمن السالم');
      /* خطة مركّبة وأخرى بمقدار ثابت، والإجازات بخانات التواريخ */
      const plan = async (g, who, sched) => {
        if (!(await Plans.create(g))) throw new Error('الخطة: ' + document.getElementById('status').textContent);
        Plans.plan.info[0].v = who;
        Plans.plan.sched = sched;
        Plans.save();
        await wait(20);
      };
      const amount = {
        type: 'amount',
        portion: 'الجزء ٢٨',
        amt: 1,
        unit: 'page',
        nat: true,
        sur: true,
        rub: true,
        W: 0.5,
        rev: false,
        ord: 'fwd',
        ms: 'auto'
      };
      await plan(amount, 'ريان القحطاني', {
        start: '2026-12-14',
        days: [0, 1, 2, 3, 4],
        cal: 'both',
        inCal: 'hijri',
        offL: [{ f: '2026-12-22', t: '' }],
        off: ['2026-12-22']
      });
      await plan(
        { ...amount, type: 'combo', portion: 'الحزب ٥٧', near: 5, farAmt: 5, farU: 'page', cbBase: '' },
        'فيصل العنزي',
        { start: '2026-12-15', days: [0, 1, 2, 3, 4], cal: 'greg', inCal: 'greg', offL: [], off: [] }
      );
      /* إعدادات أدوات الخطط كما تحفظها شاشاتها */
      Store.set('muin-slip', JSON.stringify({ word: 'يُعاد' }));
      Store.set('muin-week-msg', JSON.stringify({ open: 'أهلًا بكم', close: 'شكرًا لكم' }));
      Store.set('muin-daily', JSON.stringify({ ask: 'أخبرونا إذا سمّعتم له.', steps: true }));
      /* التصاميم والكتب */
      Designs.create('card');
      await wait(400);
      Books.create('youth');
      await wait(900);
    }
  },
  {
    name: 'c-2026-12-18',
    rev: 'c48d0e4',
    at: '2026-12-18T06:20:00+03:00',
    note: 'أول إصدار فيه «الطلاب» و«مناهج الحلقة»: فروع برقم مستوى قديم (lvl بلا lv)، وطلاب وإسناد، والخطط القديمة لم تُنقل بعد.',
    async run() {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      await PlanCore.init();
      const mk = async (portion, n) => {
        if (!(await Plans.create({ type: 'split', portion, n, extra: 'end', snap: false, rev: false, ms: 'auto' })))
          throw new Error('الخطة ' + portion);
        Plans.save();
        await wait(20);
        return Plans.plan.id;
      };
      const ids = [];
      for (const [por, n] of [
        ['الحزب ٦٠', 5],
        ['الحزب ٥٩', 5],
        ['الحزب ٥٨', 5],
        ['الحزب ٥٧', 5]
      ])
        ids.push(await mk(por, n));
      Curr.S.change(d => {
        const M = Curr.M,
          a = M.addFolder(d, null, 'المستوى الأول', 1),
          b = M.addFolder(d, null, 'المستوى الثاني', 2),
          x = M.addFolder(d, b, 'مسار سريع');
        M.place(d, ids[0], a);
        M.place(d, ids[1], a);
        M.place(d, ids[2], b);
        M.place(d, ids[3], x);
      });
      const U = Studs.S,
        M = Studs.M;
      U.change(d => {
        const g = M.addGroup(d, 'حلقة العصر'),
          k = M.addGroup(d, 'حلقة المغرب');
        M.addStuds(d, ['أحمد الفهد', 'يوسف الحربي', 'سعد العمري', 'محمد الدوسري'], g);
        M.addStuds(d, ['ناصر الشمري', 'بدر الرشيدي', 'عمر الزهراني'], k);
        M.addStuds(d, ['تركي البقمي']);
      });
      const sid = n => Studs.byName(n).id,
        nm = id => Plans.metas().find(m => m.id === id).name;
      const as = (who, pid, start, o = {}) =>
        U.change(d => {
          M.addAsg(d, {
            sid: sid(who),
            pid,
            name: nm(pid),
            sched: { start, days: [0, 1, 2, 3, 4], cal: 'hijri', inCal: '', offL: [], off: [] },
            ...o
          });
        });
      as('ناصر الشمري', ids[0], '2026-12-13', { after: 'next' });
      as('بدر الرشيدي', ids[0], '2026-12-20', { after: 'again' });
      as('عمر الزهراني', ids[2], '2026-12-14', { dead: '2026-12-17' });
      /* نسخة خاصة بطالب: تغيّر فيها درس */
      const a = Studs.d.asg.find(x => x.sid === sid('عمر الزهراني')).id;
      Plans.asg.open(a);
      Plans.plan.rows[1].c = Object.assign({}, Plans.plan.rows[1].c, { x: 'مع المراجعة' });
      Plans.save();
      if (!Studs.asg(a).own) throw new Error('لم تصر نسخة خاصة');
      await wait(600);
    }
  },
  {
    name: 'd-2026-12-23',
    rev: '23f0077',
    at: '2026-12-23T09:30:00+03:00',
    note: 'الإصدار المنشور قبل الفريق الجديد: نُقلت الخطط القديمة إلى إسنادات عند الفتح (والتراجع ما زال متاحًا)، ومراحل وإجازات وإعادة تسمية.',
    async run() {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const sid = n => (Studs.byName(n) || {}).id;
      if (!Studs.d.asg.some(x => x.sid === sid('أحمد الفهد'))) throw new Error('لم تُنقل الخطط القديمة');
      /* مراحل: خطتان متوازيتان ثم ثالثة */
      Curr.S.change(d => {
        const f = Object.values(d.f).find(x => x.name === 'المستوى الأول'),
          ps = f.items.filter(r => r.t === 'p').map(r => r.id);
        Curr.M.setPhase(d, ps[0], 1, true);
        Curr.M.setPhase(d, ps[1], 2);
      });
      /* إجازة الحلقة */
      Store.set(
        'muin-hol',
        JSON.stringify({ v: 1, list: [{ id: 'h1', name: 'إجازة منتصف العام', f: '2027-01-08', t: '2027-01-16' }] })
      );
      Studs.S.bump();
      /* نسخة خاصة بلا تاريخ: من يُكمل المعلّم تاريخها من شاشة الخطة */
      const pid = Plans.metas().find(m => /الحزب \(٥٧\)/.test(m.name) && !m.own).id;
      Studs.S.change(d => {
        const a = Studs.M.addAsg(d, { sid: sid('تركي البقمي'), pid, name: 'خطة', sched: {} });
        a.sched = {};
      });
      Plans.asg.own(Studs.d.asg.find(a => a.sid === sid('تركي البقمي')).id);
      /* إعادة تسمية كما تفعلها شاشة الطالب */
      const s = Studs.byName('يوسف الحربي');
      Studs.S.change(d => {
        Studs.M.rename(d, s.id, 'يوسف بن علي الحربي');
      });
      dispatchEvent(new CustomEvent('muin-rename', { detail: { from: 'يوسف الحربي', to: 'يوسف بن علي الحربي' } }));
      Studs.roll();
      await wait(900);
    }
  }
];

const dump = () =>
  new Promise((ok, no) => {
    const ls = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      ls[k] = localStorage.getItem(k);
    }
    const q = indexedDB.open('tajweed-studio');
    q.onerror = () => no(String(q.error));
    q.onsuccess = async () => {
      const db = q.result,
        out = { db: db.version, ls, kv: {}, meta: {}, media: {} };
      const rd = s =>
        new Promise(r => {
          if (!db.objectStoreNames.contains(s)) return r();
          const t = db.transaction(s),
            ks = t.objectStore(s).getAllKeys(),
            vs = t.objectStore(s).getAll();
          t.oncomplete = () => {
            ks.result.forEach((k, i) => (out[s][k] = vs.result[i]));
            r();
          };
        });
      for (const s of ['kv', 'meta', 'media']) await rd(s);
      for (const [k, m] of Object.entries(out.media)) {
        const u = new Uint8Array(await m.blob.arrayBuffer());
        out.media[k] = { name: m.name, type: m.blob.type, b64: btoa(String.fromCharCode(...u)) };
      }
      db.close();
      ok(out);
    };
  });

(async () => {
  const only = process.env.OUT || __dirname;
  const browser = await chromium.launch({
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  const ctx = await browser.newContext({
    timezoneId: 'Asia/Riyadh',
    locale: 'ar-SA',
    viewport: { width: 390, height: 844 }
  });
  let body = '';
  await ctx.route('**/*', r =>
    r.request().url() === URL0
      ? r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body })
      : /^(data|blob):/.test(r.request().url())
        ? r.continue()
        : r.abort()
  );
  /* FROM=c يبدأ من المرحلة ج على ما سُجّل قبلها (لتجربة مرحلة وحدها) */
  const from = Math.max(
    0,
    STAGES.findIndex(s => process.env.FROM && s.name.startsWith(process.env.FROM))
  );
  if (from) {
    body = '<!doctype html>';
    const p = await ctx.newPage();
    await p.goto(URL0);
    await p.evaluate(
      require('./index').fill,
      JSON.parse(fs.readFileSync(path.join(__dirname, STAGES[from - 1].name + '.json')))
    );
    await p.close();
  }
  for (const [i, s] of STAGES.entries()) {
    if (i < from) continue;
    body = html(s.rev);
    const p = await ctx.newPage(),
      errs = [];
    /* خطأ معروف في إصدار ١٨ ديسمبر: يحسب خلايا الخطط قبل أن يُحمَّل المصحف. لا يمس ما يُحفظ */
    p.on('pageerror', e => /surahOf/.test(e.stack || '') || errs.push(e.stack || e.message));
    await p.addInitScript(seed => {
      let a = seed;
      Math.random = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }, 1448 + i);
    await p.clock.setFixedTime(new Date(s.at));
    await p.goto(URL0);
    await p.waitForSelector('body[data-ready]', { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(
      async ([src, arg]) => {
        try {
          await (0, eval)('({' + src + '}).run')(arg);
        } catch (e) {
          throw new Error(e.stack || String(e));
        }
      },
      [s.run.toString(), s.arg || null]
    );
    await p.evaluate(() => (window.Store && Store.flush ? Store.flush() : null));
    await p.waitForTimeout(500);
    const d = await p.evaluate(dump);
    if (errs.length) throw new Error(s.name + ': ' + errs.join(' | '));
    await p.close({ runBeforeUnload: false });
    fs.writeFileSync(
      path.join(only, s.name + '.json'),
      JSON.stringify({ name: s.name, rev: s.rev, at: s.at, tz: 'Asia/Riyadh', note: s.note, ...d }, null, 1) + '\n'
    );
    const src = Object.keys(d.kv).length ? d.kv : d.ls;
    console.log(s.name, Object.keys(src).length + ' مفتاحًا', Object.keys(d.media).length + ' وسائط');
  }
  await browser.close();
})().catch(e => {
  console.error(e);
  process.exit(1);
});
