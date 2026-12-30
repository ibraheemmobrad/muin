// تجربة كل جزء من أجزاء التطبيق كما يجرّبه المعلّم: الخانة check في parts.config.json، في متصفح حقيقي.
// الفكرة: افعل ما يفعله المعلّم، ثم أعد فتح الصفحة (فالمحفوظ هو ما يبقى)، ثم اقرأ ما تعرضه الشاشة.
// هذه تصف السلوك الحالي كما هو، ولا تصلح شيئًا. ما أُجري عبر واجهة التطبيق البرمجية (Studs وCurr…) بدل النقر مذكور في سطر كل تجربة.
//
// تشغيل:   bash tests/run.sh parts            (أو ONLY=curriculum,plans node tests/parts.test.js)
//          APP=site bash tests/run.sh parts   (على الرابط المثبت)
// إثبات أن التجربة تقدر أن تفشل:  SABOTAGE=1 node tests/parts.test.js
//   يمسح جداول الجزء من التخزين بعد الفعل وقبل إعادة الفتح، فيجب أن تفشل كل تجربة تعتمد على المحفوظ.
//   (جزء بلا جداول يُخرَّب فيه ما تقرؤه التجربة نفسه: سطر «تخريب» في كل تجربة.)
// تحديث passes في parts.config.json حسب نتيجة هذا التشغيل:  MARK=1 node tests/parts.test.js
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const { FILE, external, results: resFile } = require('./lib');
const ROOT = path.resolve(__dirname, '..');
const CONF = path.join(ROOT, 'parts.config.json');
const parts = JSON.parse(fs.readFileSync(CONF, 'utf8'));
const SAB = !!process.env.SABOTAGE;
const results = [];
let browser;
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
const has = (t, s, m) =>
  ok(t.includes(s), (m || 'لم يظهر') + ': «' + s + '» في «' + t.slice(0, 240).replace(/\s+/g, ' ') + '»');
const W = (p, ms) => p.waitForTimeout(ms || 150);
const T = async (slug, fn) => {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(slug)) return;
  const part = parts.find(x => x.slug === slug);
  const t0 = Date.now();
  try {
    await fn(part);
    results.push([SAB ? '⚠️' : '✅', slug, part.name, Date.now() - t0]);
  } catch (e) {
    results.push([
      '❌',
      slug,
      part.name,
      Date.now() - t0,
      String((e && e.message) || e)
        .split('\n')[0]
        .slice(0, 500)
    ]);
  }
};

/** يفتح التطبيق في سياق (التخزين يبقى بين فتحتين في السياق نفسه) وينتظر جاهزيته */
async function open(ctx) {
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
const noErr = p => ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));
/** تجربة كاملة: act في صفحة، حفظ، إغلاق، فتح جديد، check فيه */
async function flow(part, act, check, o = {}) {
  const ctx = await browser.newContext({
    viewport: o.wide ? { width: 1100, height: 800 } : { width: 390, height: 844 },
    acceptDownloads: true
  });
  try {
    const p = await open(ctx);
    const keep = await act(p);
    await p.evaluate(() => Store.flush());
    if (SAB) await sabotage(p, part, o);
    noErr(p);
    await p.close();
    const q = await open(ctx);
    if (SAB && o.late) await o.late(q);
    await check(q, keep);
    noErr(q);
  } finally {
    await ctx.close();
  }
}
/** التخريب: يمسح جداول الجزء (وتسجيلاته إن كان له) بعد الحفظ، ثم يمنع أي كتابة بعده
 *  كي لا تعيد الصفحة حفظ ما في ذاكرتها حين تُغلق. also: أنماط مفاتيح إضافية يقرؤها الجزء من غيره. */
async function sabotage(p, part, o) {
  const pats = (part.tables || [])
    .filter(t => t !== 'media')
    .map(t => new RegExp('^' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/<id>/g, '.+') + '$'));
  const wm = (part.tables || []).includes('media');
  await p.evaluate(
    async ([src, wm]) => {
      const re = src.map(s => new RegExp(s));
      for (const k of Store.keys()) if (re.some(r => r.test(k))) Store.remove(k);
      await Store.flush();
      if (wm) await Media.clear();
      Store.set = () => true;
      Store.remove = () => true;
      Store.flush = async () => {};
    },
    [[...pats.map(r => r.source), ...(o.also || [])], wm]
  );
}

/* ---------- عالم التجربة: خطط وطلاب بالواجهة نفسها التي تستعملها الشاشات ---------- */
const GS = (por, n) => ({ type: 'split', portion: por, n: n || 10, extra: 'end', snap: false, rev: false, ms: 'auto' });
const GA = (por, amt, unit) => ({ type: 'amount', portion: por, amt, unit, rev: false, ms: 'auto' });
/** يصنع خطة ويحفظها، ويعيد معرّفها واسمها وعدد دروسها. start: تاريخ البدء بالأيام من اليوم */
const mkPlan = (p, spec, start) =>
  p.evaluate(
    async ([spec, start]) => {
      await PlanCore.init();
      await Plans.create(spec);
      const P = Plans.plan;
      if (start != null)
        P.sched = { start: Plans.asg.addDays(Plans.asg.today(), start), days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg' };
      Plans.save();
      return { id: P.id, name: P.name, rows: (P.rows || []).length };
    },
    [spec, start]
  );
const go = (p, id) => p.evaluate(id => App.go(id), id);
const text = async (p, id) => {
  await go(p, id);
  await W(p, 200);
  return p.evaluate(
    id => (document.getElementById(id) || { innerText: '(لا شاشة)' }).innerText.replace(/\s+/g, ' ').trim(),
    id
  );
};
const addStud = (p, name) => p.evaluate(n => Studs.ensure([n])[n], name);
const download = async (p, sel) => {
  await p.evaluate(s => {
    const e = document.querySelector(s);
    if (e) App.reveal(e);
  }, sel);
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click(sel)]);
  const f = path.join(
    ROOT,
    'tests/.logs',
    'parts-' + Date.now() + '-' + d.suggestedFilename().replace(/[^\w.\u0600-\u06FF-]/g, '_')
  );
  fs.mkdirSync(path.dirname(f), { recursive: true });
  await d.saveAs(f);
  return { name: d.suggestedFilename(), f, size: fs.statSync(f).size };
};

/** تسجيل صوتي قصير مولَّد (نغمات وسكتات) يُحفظ في tests/.logs ويُعاد مساره */
function writeWav(name, segs, rate = 24000) {
  const n = segs.reduce((s, x) => s + Math.round(x[1] * rate), 0),
    b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  let o = 44;
  for (const [f, sec] of segs)
    for (let i = 0, k = Math.round(sec * rate); i < k; i++, o += 2)
      b.writeInt16LE(f ? Math.round(Math.sin((i * 2 * Math.PI * f) / rate) * 12000) : 0, o);
  const f = path.join(ROOT, 'tests/.logs', 'parts-' + name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, b);
  return f;
}
const said = p => p.evaluate(() => (document.getElementById('status') || {}).textContent || '');

(async () => {
  browser = await chromium.launch();

  /* ١ المناهج: فرع فيه خطة، ثم تحديث الصفحة */
  await T('curriculum', part =>
    flow(
      part,
      async p => {
        const pl = await mkPlan(p, GS('الحزب ٦٠', 8));
        await p.evaluate(
          pid => Curr.S.change(d => Curr.M.place(d, pid, Curr.M.addFolder(d, null, 'فرع التجربة', 1)), 'المناهج'),
          pl.id
        );
        return pl;
      },
      async (p, pl) => {
        eq(await p.evaluate(id => Curr.placeOf(id), pl.id), 'فرع التجربة', 'مكان الخطة');
        const t = await text(p, 'p-list');
        has(t, 'فرع التجربة', 'الفرع في شاشة المناهج');
        await p.click('#p-list button:has-text("فرع التجربة")');
        await W(p, 250);
        const cur = await p.evaluate(() => App.current());
        eq(cur, 'c-branch', 'فتح الفرع');
        has(await text(p, cur), pl.name, 'الخطة داخل الفرع');
      }
    )
  );

  /* ٢ الهوية: اسمي واسم الحلقة، ثم يظهران في تصميم */
  await T('identity', part =>
    flow(
      part,
      async p => {
        await p.evaluate(() => {
          Ident.setText('signer', 'المعلّم أحمد');
          Ident.setText('org', 'حلقة النور');
        });
      },
      async p => {
        eq(await p.evaluate(() => [Ident.name(), Ident.org()]), ['المعلّم أحمد', 'حلقة النور'], 'الهوية بعد التحديث');
        const v = await p.evaluate(async () => {
          Designs.create('certificate');
          await new Promise(r => setTimeout(r, 700));
          return [document.getElementById('signer').value, document.getElementById('org').value];
        });
        eq(v, ['المعلّم أحمد', 'حلقة النور'], 'الهوية في التصميم');
      }
    )
  );

  /* ٣ الخطط: خطة بمقدار صفحة في الدرس، تُحفظ وتظهر في المناهج بدروسها، وتُنزَّل PDF */
  await T('plans', part =>
    flow(
      part,
      async p => mkPlan(p, GA('الجزء ٣٠', 1, 'page')),
      async (p, pl) => {
        ok(pl.rows > 5, 'عدد الدروس عند الصنع: ' + pl.rows);
        const t = await text(p, 'p-list');
        has(t, pl.name, 'الخطة في المناهج');
        const rows = await p.evaluate(async id => {
          await PlanCore.init();
          Plans.open(id);
          return Plans.plan.rows.length;
        }, pl.id);
        eq(rows, pl.rows, 'دروس الخطة بعد التحديث');
        await go(p, 'p-export');
        const d = await download(p, '#p-xPdf');
        ok(/\.pdf$/.test(d.name) && d.size > 2000, 'ملف PDF: ' + d.name + ' ' + d.size);
      }
    )
  );

  /* ٤ الطلاب: طالب باسم، وخطة من المناهج بتاريخ بداية، ثم تحديث الصفحة */
  await T('students', part =>
    flow(
      part,
      async p => {
        const pl = await mkPlan(p, GS('الحزب ٥٩', 6), 0);
        const sid = await addStud(p, 'عبدالله الطالب');
        const start = await p.evaluate(
          ([sid, pid, nm]) => {
            const st = Plans.asg.addDays(Plans.asg.today(), 2);
            Studs.S.change(d =>
              Studs.M.addAsg(d, {
                sid,
                pid,
                name: nm,
                sched: { start: st, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] }
              })
            );
            return st;
          },
          [sid, pl.id, pl.name]
        );
        return { sid, pl, start };
      },
      async (p, k) => {
        const r = await p.evaluate(sid => {
          const d = Studs.d;
          return {
            n: d.list.filter(s => s.name === 'عبدالله الطالب').length,
            a: d.asg.filter(a => a.sid === sid).map(a => a.sched && a.sched.start)
          };
        }, k.sid);
        eq(r.n, 1, 'عدد الطلاب بهذا الاسم');
        eq(r.a, [k.start], 'تاريخ بداية الخطة');
        has(await text(p, 'u-list'), 'عبدالله الطالب', 'الاسم في قائمة الطلاب');
      }
    )
  );

  /* ٥ الحضور: غياب اليوم يؤخّر الخطة يومًا */
  await T('attendance', part =>
    flow(
      part,
      async p => {
        const pl = await mkPlan(p, GS('الحزب ٥٨', 8), 0);
        const sid = await addStud(p, 'خالد الغائب');
        await p.evaluate(
          ([sid, pid, nm]) => {
            Studs.S.change(d =>
              Studs.M.addAsg(d, {
                sid,
                pid,
                name: nm,
                sched: { start: Plans.asg.today(), days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] }
              })
            );
          },
          [sid, pl.id, pl.name]
        );
        const T0 = await p.evaluate(sid => {
          const a = Studs.d.asg.find(x => x.sid === sid);
          return Plans.asg.info(a.id).last;
        }, sid);
        /* الغياب لا يؤخّر الخطة إلا إن كان الطالب مضبوطًا على «تتأخر خطته بغيابه» (خيار في صفحته) */
        await p.evaluate(async sid => {
          Studs.att.save(a => {
            a.eff[sid] = 1;
          });
          await Studs.att.mark([[Plans.asg.today(), sid]], 'a');
        }, sid);
        return { sid, T0 };
      },
      async (p, k) => {
        const r = await p.evaluate(sid => {
          const A = Studs.att.att();
          const a = Studs.d.asg.find(x => x.sid === sid);
          return { day: JSON.stringify(A).includes(sid), last: Plans.asg.info(a.id).last, today: Plans.asg.today() };
        }, k.sid);
        ok(r.day, 'الغياب غير محفوظ بعد التحديث');
        ok(r.last > k.T0, 'الخطة لم تتأخر: آخر درس ' + k.T0 + ' → ' + r.last);
        has(await text(p, 'u-list'), 'خالد الغائب', 'الطالب في قائمة الطلاب');
      }
    )
  );

  /* ٦ رسائل الأولياء: رسالة لكل طالب له درس اليوم، وتحية أغيّرها فتبقى */
  await T('parent-messages', part =>
    flow(
      part,
      async p => {
        const pl = await mkPlan(p, GS('الحزب ٥٧', 8), 0);
        for (const n of ['سالم الأول', 'ماجد الثاني']) {
          const sid = await addStud(p, n);
          await p.evaluate(
            ([sid, pid, nm]) => {
              Studs.S.change(d =>
                Studs.M.addAsg(d, {
                  sid,
                  pid,
                  name: nm,
                  sched: { start: Plans.asg.today(), days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] }
                })
              );
            },
            [sid, pl.id, pl.name]
          );
        }
        const t = await text(p, 'p-daily');
        has(t, 'سالم الأول', 'رسالة الطالب الأول');
        has(t, 'ماجد الثاني', 'رسالة الطالب الثاني');
        await go(p, 'p-parent');
        await W(p, 300);
        await p.fill('#p-prtOpen', 'السلام عليكم ورحمة الله، تحية التجربة');
        await W(p, 300);
      },
      async p => {
        await go(p, 'p-parent');
        await W(p, 300);
        eq(await p.inputValue('#p-prtOpen'), 'السلام عليكم ورحمة الله، تحية التجربة', 'التحية بعد التحديث');
        has(await p.inputValue('#p-prtMsg').catch(() => ''), 'تحية التجربة', 'التحية في الرسالة');
      }
    )
  );

  /* ٧ فحص الاستعداد: اقتراح بدايات من درس الطالب، وإعداداتي تبقى */
  await T('readiness', part =>
    flow(
      part,
      async p => {
        const pl = await mkPlan(p, GS('الحزب ٥٦', 8), 0);
        const sid = await addStud(p, 'يوسف المستعد');
        await p.evaluate(
          ([sid, pid, nm]) => {
            Studs.S.change(d =>
              Studs.M.addAsg(d, {
                sid,
                pid,
                name: nm,
                sched: { start: Plans.asg.today(), days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] }
              })
            );
          },
          [sid, pl.id, pl.name]
        );
        await go(p, 'p-ready');
        await W(p, 300);
        await p.evaluate(() => App.reveal(document.getElementById('p-rdyN')));
        await p.fill('#p-rdyN', '5');
        await p.dispatchEvent('#p-rdyN', 'change');
        await p.check('#p-rdyPick input');
        await p.click('#p-rdyGo');
        await W(p, 500);
        const t = await text(p, 'p-ready');
        ok(/اقترحت|بدايات|١|1/.test(t) && t.length > 80, 'لم تظهر اقتراحات: ' + t.slice(0, 200));
      },
      async p => {
        await go(p, 'p-ready');
        await W(p, 300);
        eq(await p.inputValue('#p-rdyN'), '5', 'عدد البدايات بعد التحديث');
      }
    )
  );

  /* ٨ مجالس السرد: طالب بموعد، وأجده بعد التحديث بحالة منتظر */
  await T('sard', part =>
    flow(
      part,
      async p => {
        await go(p, 'r-list');
        await p.click('#r-addBtn');
        await p.fill('#r-name', 'عمر السارد');
        await p.fill('#r-level', '٨');
        await p.click('#r-addGo');
        await W(p, 500);
        const s = await p.evaluate(() => Sard.d.students.find(x => x.name === 'عمر السارد'));
        ok(s && s.est, 'لم يُضَف الطالب بموعد تقديري: ' + JSON.stringify(s));
        return s.est;
      },
      async (p, est) => {
        const r = await p.evaluate(() =>
          Sard.d.students.filter(x => x.name === 'عمر السارد').map(x => [x.est, x.level])
        );
        eq(r, [[est, '٨']], 'الطالب بعد التحديث');
        const t = await text(p, 'r-list');
        has(t, 'عمر السارد', 'الاسم في مجالس السرد');
        ok(/منتظر|بموعد|موعد/.test(t), 'لا حالة ولا موعد: ' + t.slice(0, 200));
      },
      { also: [] }
    )
  );

  /* ٩ المقرأة: مجموعة بعضو من الطلاب، وأجدها بعد التحديث */
  await T('maqraa', part =>
    flow(
      part,
      async p => {
        await addStud(p, 'هاشم العضو');
        await addStud(p, 'زيد العضو');
        await p.evaluate(() => {
          Maqraa.S.addGroup();
          Maqraa.S.addMembers(['هاشم العضو', 'زيد العضو']);
        });
      },
      async p => {
        const r = await p.evaluate(() => Maqraa.d.groups.map(g => g.members.map(m => m.name)));
        eq(r, [['هاشم العضو', 'زيد العضو']], 'أعضاء المجموعة بعد التحديث');
        const gname = await p.evaluate(() => Maqraa.d.groups[0].name);
        has(await text(p, 'q-hub'), gname, 'المجموعة في قائمة المقرأة');
      }
    )
  );

  /* ١٠ الاختبارات: اختبار من حزب بعشرة أسئلة، ويُنزَّل PDF */
  await T('exams', part =>
    flow(
      part,
      async p => {
        const id = await p.evaluate(async () => {
          const r = await Exams.create('اختبار الحزب ٥٣، ١٠ أسئلة');
          if (r && r.error) throw new Error(r.error);
          return Exams.load().list[0].id;
        });
        return id;
      },
      async (p, id) => {
        const L = await p.evaluate(() => Exams.load().list.map(x => x.id));
        eq(L, [id], 'قائمة الاختبارات بعد التحديث');
        await p.evaluate(id => Exams.open(id), id);
        await go(p, 'e-hub');
        await p.waitForSelector('body[data-exam-ready]', { timeout: 60000 }).catch(() => {});
        const n = await p.evaluate(() => (document.getElementById('e-info') || { textContent: '' }).textContent);
        has(n, '١٠ أسئلة', 'عدد الأسئلة');
        const d = await download(p, '#e-xPdf');
        ok(/\.pdf$/.test(d.name) && d.size > 2000, 'ورقة الاختبار: ' + d.name + ' ' + d.size);
      }
    )
  );

  /* ١١ استوديو التجويد: درس بتسجيل صوتي لشريحة، وأسمعه بعد التحديث */
  await T('tajweed-studio', part =>
    flow(
      part,
      async p => {
        await go(p, 't-lessons');
        await p.evaluate(() => {
          App.reveal(document.getElementById('t-newName'));
        });
        await p.fill('#t-newName', 'درس التجربة');
        await p.click('#t-create');
        await p.waitForFunction(() => /أُنشئ الدرس/.test(document.getElementById('status').textContent), null, {
          timeout: 15000
        });
        const wavf = writeWav('درس.wav', [[440, 1.5]]);
        await go(p, 't-slide');
        await p.setInputFiles('#t-audioFile', wavf);
        await p.waitForFunction(() => /أُرفق التسجيل/.test(document.getElementById('status').textContent), null, {
          timeout: 30000
        });
        return p.evaluate(() => ({
          id: lesson.id,
          n: lesson.slides.length,
          aud: lesson.slides.filter(s => s.audio).length
        }));
      },
      async (p, k) => {
        const r = await p.evaluate(async () => {
          const withAudio = lesson.slides.filter(s => s.audio);
          const m = withAudio.length ? await Media.get(withAudio[0].audio.id) : null;
          return {
            name: lesson.name,
            n: lesson.slides.length,
            aud: withAudio.length,
            size: m && m.blob ? m.blob.size : 0
          };
        });
        eq([r.name, r.n, r.aud], ['درس التجربة', k.n, 1], 'الدرس بعد التحديث');
        ok(r.size > 1000, 'التسجيل لا يُقرأ من التخزين: ' + r.size);
      }
    )
  );

  /* ١٢ السلاسل: سلسلة بدرسين ثم ورقة العمل */
  await T('tajweed-series', part =>
    flow(
      part,
      async p => {
        await go(p, 't-series');
        await p.evaluate(() => App.reveal(document.getElementById('t-serName')));
        await p.fill('#t-serName', 'سلسلة التجربة');
        await p.fill('#t-serTotal', '2');
        await p.click('#t-serSave');
        await W(p, 500);
        const s = await p.evaluate(() => JSON.parse(Store.get('ts-series') || '{}'));
        ok(JSON.stringify(s).includes('سلسلة التجربة'), 'السلسلة لم تُحفظ: ' + JSON.stringify(s).slice(0, 200));
      },
      async p => {
        await go(p, 't-series');
        await W(p, 300);
        has(
          await p.evaluate(() => document.getElementById('t-serList').innerText),
          'سلسلة التجربة',
          'السلسلة بعد التحديث'
        );
        await go(p, 't-ws');
        const d = await download(p, '#t-wsPdf');
        ok(/\.pdf$/.test(d.name) && d.size > 1500, 'ورقة العمل: ' + d.name + ' ' + d.size);
      }
    )
  );

  /* ١٣ قصّ التسجيل: علامات وحذف ثم تقسيم، وتُنسب الأجزاء إلى الشرائح */
  await T('recording-cut', part =>
    flow(
      part,
      async p => {
        const f = writeWav('طويل.wav', [[440, 2], [0, 1], [550, 3], [0, 1], [880, 0.5], [0, 0.3], [660, 2], [0, 1], [770, 1]]); // prettier-ignore
        await go(p, 't-hub');
        await go(p, 't-bulk');
        await p.click('#t-cutOpen');
        await p.setInputFiles('#t-cutFile', f);
        await p.waitForFunction(() => document.getElementById('status').textContent.includes('حُفظ التسجيل'), null, {
          timeout: 90000
        });
        const at = async (t, id) => {
          await p.evaluate(t => (__cut.el.currentTime = t), t);
          await W(p, 120);
          await p.click('#t-' + id);
        };
        await at(2.5, 'cutSplit');
        await at(7.0, 'cutDelA');
        await at(8.0, 'cutDelB');
        await p.click('#t-cutGo');
        await p.waitForFunction(() => lesson.slides.filter(s => s.audio).length >= 2, null, { timeout: 60000 });
        return p.evaluate(() => lesson.slides.filter(s => s.audio).length);
      },
      async (p, n) => {
        const r = await p.evaluate(async () => {
          const out = [];
          for (const s of lesson.slides) if (s.audio) out.push((await Media.get(s.audio.id)).blob.size);
          return out;
        });
        eq(r.length, n, 'الشرائح التي فيها تسجيل بعد التحديث');
        ok(
          r.every(x => x > 1000),
          'أجزاء فارغة: ' + r
        );
      }
    )
  );

  /* ١٤ مكتشف الأمثلة: حكم، ثم مثال يُدرج في شريحة مظلّلًا، وتفضيلاتي تبقى */
  await T('tajweed-finder', part =>
    flow(
      part,
      async p => {
        const r = await p.evaluate(async () => {
          const f = await TjFind.S.ensure();
          const res = f.query({ rule: 'n-ikhfa', g1: 0, g2: 6235 });
          return { hits: res.hits.length };
        });
        ok(r.hits > 10, 'لا أمثلة لحكم الإخفاء: ' + JSON.stringify(r));
        await p.evaluate(() => TjFind.S.set({ short: true }));
        return r;
      },
      async p => {
        const r = await p.evaluate(() => JSON.parse(Store.get('muin-tjfind') || '{}'));
        eq(r.short, true, 'تفضيل «الأقصر أولًا» بعد التحديث');
        const hit = await p.evaluate(async () => {
          const f = await TjFind.S.ensure();
          const h = f.query({ rule: 'n-ikhfa', g1: 0, g2: 6235 }).hits[0];
          return f.phrase(h);
        });
        ok(hit && hit.length > 2, 'لا عبارة لمثال الإخفاء');
      }
    )
  );

  /* ١٥ التصميم: شهادة باسم طالب أحفظها، وتبقى في قائمة التصاميم */
  await T('design', part =>
    flow(
      part,
      async p => {
        const id = await p.evaluate(async () => {
          const d = Designs.create('certificate');
          await new Promise(r => setTimeout(r, 700));
          return d.id;
        });
        await p.evaluate(() => App.reveal(document.getElementById('d-name') || document.body));
        return id;
      },
      async (p, id) => {
        const L = await p.evaluate(() => Designs.list.map(x => x.id));
        ok(L.includes(id), 'التصميم غير موجود بعد التحديث: ' + L);
        has(await text(p, 'd-list'), 'شهادة', 'التصميم في قائمة تصاميمي');
      }
    )
  );

  /* ١٦ اليوم: مجلس سرد غدًا يظهر في الرئيسية، وبالضغط تفتح شاشته */
  await T('today', part =>
    flow(
      part,
      async p => {
        await go(p, 'r-list');
        await p.click('#r-addBtn');
        await p.fill('#r-name', 'بلال اليوم');
        await p.click('#r-addGo');
        await W(p, 500);
        /* موعد المجلس غدًا */
        const s = await p.evaluate(() => {
          const tomorrow = Sard.M.iso(new Date(Date.now() + 864e5));
          Sard.S.change(d => {
            const x = d.students.find(y => y.name === 'بلال اليوم');
            if (x) x.date = tomorrow;
          });
          return Sard.d.students.find(x => x.name === 'بلال اليوم');
        });
        ok(s, 'لم يُضَف الطالب');
      },
      async p => {
        await go(p, 's-home');
        await W(p, 400);
        has(await p.evaluate(() => document.getElementById('s-home').innerText), 'بلال اليوم', 'الطالب في الرئيسية');
        await p.click('#td-sard button');
        await W(p, 400);
        eq(await p.evaluate(() => App.current()), 'r-student', 'الشاشة المفتوحة');
      },
      { also: ['^muin-sard$'] }
    )
  );

  /* ١٧ الكتب: كتاب بدرس وقسم، ويبقى في القائمة */
  await T('books', part =>
    flow(
      part,
      async p => {
        const r = await p.evaluate(() => {
          Books.create('quran');
          Books.cur.title = 'كتاب التجربة';
          return { id: Books.cur.id, units: Books.cur.units.length };
        });
        return r;
      },
      async (p, k) => {
        const list = await p.evaluate(() => JSON.parse(Store.get('muin-books') || '{}'));
        ok(JSON.stringify(list).includes(k.id), 'الكتاب غير موجود في الفهرس: ' + JSON.stringify(list).slice(0, 160));
        has(await text(p, 'b-list'), 'درس واحد', 'الكتاب بدرسه في قائمة الكتب');
      }
    )
  );

  /* ١٨ النسخ الاحتياطي: أنزّل نسخة، وأستعيدها بالاستبدال فتعود بياناتي */
  await T('backup', async part => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    try {
      const p = await open(ctx);
      const pl = await mkPlan(p, GS('الحزب ٥٥', 6));
      await p.evaluate(() => Store.flush());
      await go(p, 's-backup');
      const d = await download(p, '#bkSave');
      ok(/\.zip$/.test(d.name), 'اسم النسخة: ' + d.name);
      /* أغيّر ما عندي بعد النسخة، ثم أستعيد بالاستبدال */
      await p.evaluate(() => {
        const ids = Plans.list ? Plans.list().map(x => x.id) : [];
        return ids;
      });
      await p.evaluate(() => {
        for (const k of Store.keys()) if (/^muin-plan/.test(k)) Store.remove(k);
      });
      await p.evaluate(() => Store.flush());
      await go(p, 's-backup');
      await p.setInputFiles('#bkFile', d.f);
      await p.waitForSelector('#bkInfo', { state: 'visible', timeout: 20000 });
      await p.click('#bkReplace');
      await p.waitForSelector('#s-ask[open]');
      await Promise.all([
        p.waitForEvent('framenavigated', { predicate: fr => fr === p.mainFrame(), timeout: 60000 }),
        p.evaluate(sab => document.getElementById(sab ? 's-askNo' : 's-askYes').click(), SAB)
      ]).catch(e => {
        if (!SAB) throw e;
      });
      await p.waitForSelector('body[data-ready]', { timeout: 60000 });
      await W(p, 1500);
      const back = await p.evaluate(id => !!Store.get('muin-plan-' + id), pl.id);
      ok(
        back,
        'الخطة لم تعد بعد الاستعادة. المفاتيح: ' +
          (await p.evaluate(() => Store.keys().join(',').slice(0, 200))) +
          ' | ' +
          (await p.evaluate(() => (document.getElementById('status') || {}).textContent))
      );
      const msg = await p.evaluate(() => (document.getElementById('status') || {}).textContent);
      ok(/لقطة|احتياطي|اكتملت الاستعادة/.test(msg), 'لا إعلان بعد الاستعادة: «' + msg + '»');
      has(msg, 'وحُفظت قبل ذلك نسخة تلقائية', 'إعلان النسخة المحفوظة قبل الاستبدال');
      noErr(p);
    } finally {
      await ctx.close();
    }
  });

  /* ١٩ التثبيت والدليل: الدليل من الإعدادات، فيه درس نموذجي يفتح */
  await T('install-update', part =>
    flow(
      part,
      async p => {
        await go(p, 's-more');
        await p.click('#s-more [data-go=s-guide]');
        await W(p, 300);
        eq(await p.evaluate(() => App.current()), 's-guide', 'فتح الدليل');
        await p.click('#guideSample');
        await p.waitForFunction(() => App.current() === 't-hub', null, { timeout: 15000 });
      },
      async p => {
        has(await text(p, 's-guide'), 'أهلًا بك', 'الدليل بعد التحديث');
        ok(await p.evaluate(() => !!document.getElementById('guideSample')), 'زر الدرس النموذجي');
      },
      { late: q => q.evaluate(() => document.getElementById('s-guide').remove()) }
    )
  );

  /* ٢٠ البحث الموحّد: Ctrl+K ثم اسم طالب فتظهر نتيجته وتفتح صفحته */
  await T('search', part =>
    flow(
      part,
      async p => {
        await addStud(p, 'حمزة الباحث');
      },
      async p => {
        await p.keyboard.press('Control+k');
        await p.waitForSelector('#sr-q', { timeout: 5000 });
        await p.fill('#sr-q', 'حمزة');
        await W(p, 400);
        const out = await p.evaluate(() => document.getElementById('sr-out').innerText.replace(/\s+/g, ' '));
        has(out, 'حمزة الباحث', 'نتيجة البحث');
        await p.click('#sr-out button:has-text("حمزة الباحث")');
        await W(p, 500);
        const cur = await p.evaluate(() => App.current());
        ok(cur.startsWith('u-'), 'الشاشة المفتوحة: ' + cur);
      },
      { also: ['^muin-studs$'] }
    )
  );

  /* ٢١ سلامة البيانات: أزرع حضورًا لطالب غير موجود، وأفحص فتظهر المشكلة ولا يتغير شيء في بياناتي */
  await T('integrity', part =>
    flow(
      part,
      async p => {
        await addStud(p, 'سلمان السليم');
        await p.evaluate(() => {
          Store.set(
            'muin-att',
            JSON.stringify({
              v: 1,
              after: 15,
              since: '',
              eff: {},
              days: { '2026-03-02': { 'sid-gone': 'a' } },
              miss: []
            })
          );
        });
      },
      async p => {
        /* شاشة «اليوم» تنبّه إلى المشكلة وتفتح بطاقة السلامة */
        await go(p, 's-home');
        await W(p, 500);
        has(
          await p.evaluate(() => document.getElementById('td-data')?.innerText || ''),
          'مشاكل في ربط بياناتك',
          'تنبيه اليوم'
        );
        await p.click('#td-data');
        await W(p, 300);
        eq(await p.evaluate(() => App.current()), 's-backup', 'فتح شاشة النسخ');
        await go(p, 's-backup');
        const before = await p.evaluate(() => JSON.stringify([Store.get('muin-att'), Store.get('muin-studs')]));
        await p.click('#s-intGo');
        await p.waitForSelector('#s-intOut', { timeout: 5000 });
        const out = await p.evaluate(() => document.getElementById('s-intOut').innerText.replace(/\s+/g, ' '));
        has(out, 'sid-gone', 'المشكلة المزروعة');
        has(out, 'الحضور والغياب', 'اسم الجدول');
        await W(p, 300);
        const said = await p.evaluate(() => document.getElementById('status').textContent);
        has(said, 'وجدتُ', 'إعلان النتيجة');
        const after = await p.evaluate(() => JSON.stringify([Store.get('muin-att'), Store.get('muin-studs')]));
        eq(after, before, 'الفحص غيّر بياناتي');
      },
      { also: ['^muin-studs$', '^muin-att$'] }
    )
  );

  await browser.close();
  const mark = results.filter(r => r[0] === '✅').length;
  const out = results
    .map(r => `- ${r[0]} ${r[1]} (${r[2]}) ${Math.round(r[3] / 1000)}ث${r[4] ? '\n    ' + r[4] : ''}`)
    .join('\n');
  fs.writeFileSync(
    resFile('parts'),
    `# تجربة الأجزاء${SAB ? ' (تخريب)' : ''}\n\n${SAB ? '' : 'نجح ' + mark + ' من ' + results.length + '\n\n'}${out}\n`
  );
  console.log(out);
  console.log(
    SAB
      ? `\nتخريب: فشلت ${results.filter(r => r[0] === '❌').length} من ${results.length}`
      : `\nنجح ${mark} من ${results.length}`
  );
  if (process.env.MARK && !SAB && !process.env.ONLY) {
    for (const r of results) parts.find(x => x.slug === r[1]).passes = r[0] === '✅';
    fs.writeFileSync(CONF, '[\n' + parts.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n');
  }
  process.exit(SAB ? 0 : mark === results.length ? 0 : 1);
})();
