// المقرأة بواجهتها الجديدة: تبويبها في الطلاب، والمجموعة (الأزواج والطلاب والإعداد)، والأسرة، والنصوص، والبطاقة.
const { chromium } = require('playwright');
const T = require('./fixtures/teacher');
const results = [];
const only = process.env.ONLY && process.env.ONLY.split(',');
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
async function t(name, fn) {
  if (only && !only.some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push(['❌', name, String((e && e.message) || e).slice(0, 1000)]);
  }
  console.log('- ' + results.at(-1).join(' '));
}
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  const go = async h => (await p.evaluate(x => (location.hash = x), h), await p.waitForTimeout(700));
  const title = async () => (await p.textContent('#screen-title')) || '';
  const status = async () => (await p.textContent('#status')) || '';
  const waitSay = async re => {
    for (let i = 0; i < 30; i++) {
      const s = await status();
      if (re.test(s)) return s;
      await p.waitForTimeout(300);
    }
    throw new Error('لم يُقل ' + re + ' بل: ' + (await status()));
  };
  const G = name => p.evaluate(n => Maqraa.d.groups.find(g => g.name === n) || null, name);
  const F = name => p.evaluate(n => Maqraa.d.fams.find(f => f.name === n) || null, name);
  const yes = async () => {
    await p.waitForSelector('dialog.ask[open]');
    await p.click('dialog.ask .acts button.btn:not(.soft)');
    await p.waitForTimeout(400);
  };
  const no = async () => {
    await p.waitForSelector('dialog.ask[open]');
    await p.click('dialog.ask .acts button.soft');
    await p.waitForTimeout(400);
  };
  let gid = '',
    fid = '';

  await t('1.1 تبويب «المقرأة» في الطلاب يعرض المجموعات والأسر ويفتح المجموعة', async () => {
    await go('#/studs/maqraa');
    const t1 = await p.textContent('main');
    ok(t1.includes('مقرأة العصر') && t1.includes('الكبار'), 'المجموعات');
    ok(t1.includes('أحمد الفهد') && t1.includes('عبد الرحمن السالم'), 'الأسر');
    gid = (await G('مقرأة العصر')).id;
    fid = (await F('أحمد الفهد')).id;
    await p.click('main a:has-text("مقرأة العصر")');
    await p.waitForTimeout(700);
    ok((await title()) === 'مقرأة العصر', await title());
    ok((await p.$$('[role=tab]')).length === 3, 'ثلاثة تبويبات');
  });

  await t('2.1 أزواج الأسبوع: لكل زوج رسالة لكل ولي، وفيها نص يُقرأ', async () => {
    await go('#/maqraa-g/' + gid);
    const n = (await p.$$('main section.card[role=group] h2')).length;
    ok(n >= 3, 'أزواج وغياب ورسالة: ' + n);
    await p.click('main details.fold > summary >> nth=0');
    const v = await p.inputValue('main details[open] textarea >> nth=0');
    ok(v.includes('الأسبوع') || v.length > 20, v);
  });

  await t('2.2 الغياب يُحفظ ويُلغى، وزر الإرجاع يظهر ثم يمسحه بعد التأكيد', async () => {
    const before = await G('مقرأة العصر');
    const sid = before.members[2].id;
    const w = await p.evaluate(() => Maqraa.S.st.w);
    const box = p.locator('fieldset:has(legend:text("حدّد من لن يسمّع")) label:has-text("سعد العمري") input');
    await box.check();
    await waitSay(/سعد العمري غائب/);
    ok((await G('مقرأة العصر')).wk[w].absent.includes(sid), 'لم يُحفظ الغياب');
    await p.click('main button:text-is("أرجع أزواج هذا الأسبوع كما يضعها الدوري")');
    await no();
    ok((await G('مقرأة العصر')).wk[w].absent.includes(sid), 'الإلغاء مسح الغياب');
    await p.click('main button:text-is("أرجع أزواج هذا الأسبوع كما يضعها الدوري")');
    await yes();
    const after = (await G('مقرأة العصر')).wk[w];
    ok(!after || !after.absent.length, after);
  });

  await t('2.3 تثبيت الزوج وفكّه يصلان إلى الحالة', async () => {
    const before = (await G('مقرأة العصر')).lock.length;
    const cb = p.locator('main label:has-text("ثبّت هذا الزوج") input >> nth=0');
    const was = await cb.isChecked();
    await cb.setChecked(!was);
    await p.waitForTimeout(400);
    ok((await G('مقرأة العصر')).lock.length === before + (was ? -1 : 1), 'لم يتغير التثبيت');
    await p.locator('main label:has-text("ثبّت هذا الزوج") input >> nth=0').setChecked(was);
  });

  await t('3.1 الطلاب: إضافة اسم مكتوب، ثم نقله، ثم إخراجه بتأكيد', async () => {
    await go('#/maqraa-g/' + gid + '/members');
    const n0 = (await G('مقرأة العصر')).members.length;
    await p.fill('#mm-new', 'عمر التجريبي');
    await p.click('main button:text-is("أضف الأسماء")');
    await waitSay(/أضفتُ/);
    const g1 = await G('مقرأة العصر');
    ok(
      g1.members.length === n0 + 1 && g1.members.at(-1).name === 'عمر التجريبي',
      g1.members.map(m => m.name)
    );
    const m = g1.members.at(-1);
    await p.click('#mm-up-' + m.id);
    await p.waitForTimeout(400);
    ok((await G('مقرأة العصر')).members.at(-2).name === 'عمر التجريبي', 'لم يصعد');
    ok(await p.evaluate(() => document.activeElement && document.activeElement.id.startsWith('mm-up-')), 'ضاع التركيز');
    await p.click('main button[aria-label="أخرج عمر التجريبي من المجموعة"]');
    await no();
    ok((await G('مقرأة العصر')).members.length === n0 + 1, 'الإلغاء أخرجه');
    await p.click('main button[aria-label="أخرج عمر التجريبي من المجموعة"]');
    await yes();
    ok((await G('مقرأة العصر')).members.length === n0, 'لم يخرج');
  });

  await t('3.2 الإعداد: تغيير الاسم والطريقة يُحفظان، وحذف المجموعة يطلب تأكيدًا', async () => {
    await go('#/maqraa-g/' + gid + '/setup');
    await p.fill('#ms-name', 'مقرأة المغرب');
    await p.press('#ms-name', 'Tab');
    await waitSay(/صار اسم المجموعة/);
    ok(!!(await G('مقرأة المغرب')), 'الاسم');
    await p.click('main label:has-text("الكبير مع الصغير") input');
    await p.waitForTimeout(400);
    ok((await G('مقرأة المغرب')).method === 'big', (await G('مقرأة المغرب')).method);
    await p.fill('#ms-name', 'مقرأة العصر');
    await p.press('#ms-name', 'Tab');
    await p.waitForTimeout(400);
    await p.click('main label:has(span:text-is("دوري")) input');
    await p.click('main button:has-text("احذف المجموعة")');
    await no();
    ok(!!(await G('مقرأة العصر')), 'الإلغاء حذفها');
  });

  await t('4.1 الأسرة: من يحفظ معه والنصيب يُحفظان، والرسالة تتغير', async () => {
    await go('#/maqraa-h/' + fid);
    await p.fill('#mf-who', 'أبوه');
    await p.press('#mf-who', 'Tab');
    await waitSay(/يحفظ معه أبوه/);
    ok((await F('أحمد الفهد')).who === 'أبوه', 'who');
    await p.click('main label:has-text("عدد من الآيات") input');
    await p.waitForTimeout(300);
    ok((await F('أحمد الفهد')).portion === 'ayat', 'portion');
    ok(await p.isVisible('#mf-n'), 'حقل عدد الآيات');
    await p.click('main label:has-text("نصف الدرس") input');
    await p.waitForTimeout(300);
  });

  await t('4.2 أسرة جديدة من النافذة، ثم حذفها بتأكيد', async () => {
    await go('#/studs/maqraa');
    await p.click('main button:has-text("أسرة جديدة")');
    await p.waitForSelector('dialog.sheet[open]');
    await p.fill('#mq-fam-new', 'طالب تجريبي');
    await p.click('dialog.sheet button:text-is("أضف الأسرة")');
    await p.waitForTimeout(800);
    ok(!!(await F('طالب تجريبي')), 'لم تُضف');
    ok((await title()) === 'طالب تجريبي', await title());
    await p.click('main button:has-text("احذف الأسرة")');
    await no();
    ok(!!(await F('طالب تجريبي')), 'الإلغاء حذفها');
    await p.click('main button:has-text("احذف الأسرة")');
    await yes();
    ok(!(await F('طالب تجريبي')), 'لم تُحذف');
  });

  await t('5.1 النصوص: التعديل يُحفظ، والإرجاع يعيد الأصل', async () => {
    await go('#/maqraa-t');
    await p.fill('#mt-ask', 'ردّوا بكلمة تمّ');
    await p.waitForTimeout(400);
    ok(await p.evaluate(() => Maqraa.d.texts.ask === 'ردّوا بكلمة تمّ'), 'لم يُحفظ');
    await p.click('main button:text-is("أرجع النصوص الأصلية")');
    await p.waitForTimeout(400);
    ok(await p.evaluate(() => Maqraa.d.texts.ask === Maqraa.M.T0.ask), 'لم يرجع');
  });

  await t('6.1 بطاقة الزوج: تُرسم، ولها وصف، وتغيير اللون يُحفظ', async () => {
    await go('#/maqraa-c/pair/' + gid + '/0');
    await p.waitForSelector('main canvas');
    await p.waitForTimeout(900);
    const d = await p.evaluate(() => {
      const c = document.querySelector('main canvas');
      const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < x.length; i += 4000) if (x[i]) n++;
      return { w: c.width, n, label: c.getAttribute('aria-label') };
    });
    ok(d.w > 500 && d.n > 50 && d.label && d.label.length > 20, d);
    await p.selectOption('main select', 'royal');
    await p.waitForTimeout(400);
    ok((await G('مقرأة العصر')).color === 'royal', 'اللون');
    await p.click('main button:text-is("صف البطاقة وافحصها")');
    await waitSay(/الفحص|ملاحظات/);
  });

  await t('6.2 بطاقة البيت تُرسم من شاشة الأسرة', async () => {
    await go('#/maqraa-h/' + fid);
    await p.click('main a:has-text("بطاقة البيت")');
    await p.waitForSelector('main canvas');
    await p.waitForTimeout(900);
    ok((await title()).includes('بطاقة البيت'), await title());
  });

  await t('7.1 مجموعة محذوفة: الشاشة تقول ذلك بدل أن تنكسر', async () => {
    await go('#/maqraa-g/لا-وجود-لها');
    ok((await p.textContent('main')).includes('لم تُفتح مجموعة'), await p.textContent('main'));
  });

  await t('2.4 تغيير الشريك لهذا الأسبوع وحده، والتركيز يبقى على قائمته، وتنقّل الأسابيع', async () => {
    await go('#/maqraa-g/' + gid);
    const U = () =>
      p.evaluate(() => {
        const g = Maqraa.d.groups.find(x => x.name === 'مقرأة العصر');
        return Maqraa.S.units(g).map(u => u.map(x => g.members.find(m => m.id === x).name));
      });
    const u0 = await U();
    ok(u0.length >= 2, u0);
    const a = u0[0][0],
      c = u0[1][0];
    const idOf = n =>
      p.evaluate(x => Maqraa.d.groups.find(g => g.name === 'مقرأة العصر').members.find(m => m.name === x).id, n);
    await p.selectOption('#mp-s-' + (await idOf(a)), await idOf(c));
    await waitSay(/اخترتُ شريك/);
    await p.waitForTimeout(500);
    const u1 = await U();
    ok(
      u1.some(u => u.includes(a) && u.includes(c)),
      u1
    );
    ok(JSON.stringify(u1.flat().sort()) === JSON.stringify(u0.flat().sort()), 'ضاع طالب');
    ok(
      (await p.evaluate(() => document.activeElement && document.activeElement.id)) === 'mp-s-' + (await idOf(a)),
      'ضاع التركيز'
    );
    const w0 = await p.evaluate(() => Maqraa.S.st.w);
    await p.click('main button[aria-label="الأسبوع التالي"]');
    await p.waitForTimeout(400);
    const w1 = await p.evaluate(() => Maqraa.S.st.w);
    ok(w1 > w0, [w0, w1]);
    ok(JSON.stringify(await U()) !== JSON.stringify(u1), 'الأزواج لم تتغير في الأسبوع التالي');
    await p.click('main button:text-is("هذا الأسبوع")');
    await p.waitForTimeout(400);
    ok((await p.evaluate(() => Maqraa.S.st.w)) === w0, 'لم يرجع');
    ok(JSON.stringify(await U()) === JSON.stringify(u1), 'التعديل خرج من أسبوعه');
    await p.click('main button:text-is("أرجع أزواج هذا الأسبوع كما يضعها الدوري")');
    await yes();
  });

  await t('3.3 إضافة طلاب من قائمة الطلاب: المحدَّدون، ثم الكل', async () => {
    await go('#/maqraa-g/' + (await G('الكبار')).id + '/members');
    const pool = await p.evaluate(() =>
      Maqraa.S.planStudents().filter(
        n => !Maqraa.d.groups.find(g => g.name === 'الكبار').members.some(m => m.name === n)
      )
    );
    ok(pool.length >= 2, pool);
    const n0 = (await G('الكبار')).members.length;
    await p.click('main fieldset label:has(span:text-is("' + pool[0] + '")) input');
    await p.click('main button:text-is("أضف المحدَّدين")');
    await waitSay(/أضفتُ/);
    ok((await G('الكبار')).members.length === n0 + 1, 'المحدَّد');
    await p.click('main button:text-is("أضف كل الطلاب")');
    await p.waitForTimeout(500);
    const all = await p.evaluate(() => Maqraa.S.planStudents().length);
    ok((await G('الكبار')).members.length >= all, 'الكل');
  });

  await t('4.3 سطر مقرأة البيت في «رسالة اليوم»: مطفأ حتى يُفعَّل من النصوص', async () => {
    await go('#/maqraa-t');
    const was = await p.evaluate(() => Maqraa.d.texts.homeLine);
    await p.click('main label:has(span:text-is("أضف سطر مقرأة البيت إلى «رسالة اليوم»")) input');
    await p.waitForTimeout(400);
    ok((await p.evaluate(() => Maqraa.d.texts.homeLine)) === !was, 'لم يتغير');
    await p.click('main label:has(span:text-is("أضف سطر مقرأة البيت إلى «رسالة اليوم»")) input');
    await p.waitForTimeout(300);
    ok((await p.evaluate(() => Maqraa.d.texts.homeLine)) === was, 'لم يرجع');
  });

  await t('6.3 مشاركة البطاقة مع رسالتها وتنزيلها باسمها', async () => {
    await go('#/maqraa-c/pair/' + gid + '/0');
    await p.waitForSelector('main canvas');
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      window.__shared = [];
      navigator.canShare = () => true;
      navigator.share = async d =>
        void window.__shared.push({ n: (d.files || []).map(f => f.name + ':' + f.type), t: d.text || '' });
    });
    const names = await p.evaluate(() => {
      const g = Maqraa.d.groups.find(x => x.name === 'مقرأة العصر');
      return Maqraa.S.units(g)[0].map(x => g.members.find(m => m.id === x).name);
    });
    await p.click('main button:text-is("شارك الصورة والرسالة")');
    await waitSay(/شاركت/);
    const sh = await p.evaluate(() => window.__shared[0]);
    ok(JSON.stringify(sh.n) === JSON.stringify(['بطاقة المقرأة - ' + names.join(' و') + '.png:image/png']), sh.n);
    ok(sh.t.length > 30, 'رسالة البطاقة');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('main button:text-is("نزّل الصورة")')]);
    ok(dl.suggestedFilename() === 'بطاقة المقرأة - ' + names.join(' و') + '.png', dl.suggestedFilename());
  });

  await t('7.2 ما يُحفظ يبقى بعد إعادة التحميل', async () => {
    await p.evaluate(() => Maqraa.S.setTexts({ ask: 'ردّوا بـ «تمّ»' }));
    await p.evaluate(() => Store.flush());
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await p.waitForTimeout(600);
    const r = await p.evaluate(() => ({
      g: Maqraa.d.groups.map(g => g.name),
      f: Maqraa.d.fams.map(f => f.name),
      a: Maqraa.d.texts.ask
    }));
    ok(
      r.g.includes('مقرأة العصر') && r.g.includes('الكبار') && r.f.includes('أحمد الفهد') && r.a === 'ردّوا بـ «تمّ»',
      r
    );
    await p.evaluate(() => Maqraa.S.setTexts({ ask: Maqraa.M.T0.ask }));
  });

  await t('8.1 النسخة الاحتياطية تحمل المقرأة، والاستعادة في جهاز آخر تعيدها كما هي', async () => {
    const buf = await T.backup('d-2026-12-23');
    const { ctx: c2, page: p2 } = await T.open(browser, 'a-2026-12-11');
    await p2.evaluate(x => (location.hash = x), '#/backup');
    await p2.waitForTimeout(700);
    await p2.setInputFiles('#bkFile', { name: 'نسخة.zip', mimeType: 'application/zip', buffer: buf });
    await p2.waitForSelector('#bkInfo:not([hidden])', { timeout: 15000 });
    await p2.click('#bkReplace');
    await p2.waitForSelector('dialog[open]');
    await p2.click('dialog[open] .acts button:not(.soft)');
    await p2.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 15000 });
    await p2.waitForLoadState('load', { timeout: 30000 }).catch(() => {});
    await p2.waitForSelector('body[data-ready]', { timeout: 60000 });
    await p2.waitForTimeout(1500);
    const r = await p2.evaluate(() => ({
      g: Maqraa.d.groups.map(g => [g.name, g.members.length]),
      f: Maqraa.d.fams.map(f => f.name)
    }));
    const want = {
      g: [
        ['مقرأة العصر', 5],
        ['الكبار', 2]
      ],
      f: ['أحمد الفهد', 'عبد الرحمن السالم']
    };
    ok(JSON.stringify(r) === JSON.stringify(want), [r, want]);
    await c2.close();
  });

  await t(
    '9.0 قارئ الشاشة والشاشات الصغيرة: axe بلا مخالفة جسيمة، بلا تمرير أفقي، والأزرار ٤٤ نقطة فأكثر',
    async () => {
      const routes = () => [
        '#/maqraa',
        '#/maqraa-g/' + gid,
        '#/maqraa-g/' + gid + '/members',
        '#/maqraa-g/' + gid + '/setup',
        '#/maqraa-h/' + fid,
        '#/maqraa-t',
        '#/maqraa-c/pair/' + gid + '/0',
        '#/maqraa-c/home/' + fid
      ];
      const bad = [];
      for (const dark of [false, true]) {
        const { ctx: c, page: q } = await T.open(browser, 'd-2026-12-23', {
          ctx: { colorScheme: dark ? 'dark' : 'light' }
        });
        await q.waitForSelector('#screen-title');
        await q.addScriptTag({ path: require('path').resolve(__dirname, '../node_modules/axe-core/axe.min.js') });
        for (const h of routes()) {
          await q.evaluate(x => (location.hash = x), h);
          await q.waitForTimeout(500);
          await q.evaluate(() => document.querySelectorAll('main details').forEach(d => (d.open = true)));
          const r = await q.evaluate(async () =>
            (await axe.run('main')).violations
              .filter(v => ['serious', 'critical'].includes(v.impact))
              .map(v => v.id + ':' + v.nodes[0].target)
          );
          if (r.length) bad.push((dark ? 'داكن ' : '') + h + ' ' + r.join(','));
        }
        await c.close();
      }
      for (const w of [320, 360, 390]) {
        const { ctx: c, page: q } = await T.open(browser, 'd-2026-12-23', {
          ctx: { viewport: { width: w, height: 740 } }
        });
        await q.waitForSelector('#screen-title');
        for (const h of routes()) {
          await q.evaluate(x => (location.hash = x), h);
          await q.waitForTimeout(400);
          await q.evaluate(() => document.querySelectorAll('main details').forEach(d => (d.open = true)));
          const o = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (o > 1) bad.push(w + ' ' + h + ' تمرير أفقي ' + o);
          if (w === 390) {
            const small = await q.evaluate(() =>
              [
                ...document.querySelectorAll(
                  'main button, main select, main input:not([type=radio]):not([type=checkbox])'
                )
              ]
                .filter(b => b.offsetParent && b.getBoundingClientRect().height < 44)
                .map(b => b.id || b.getAttribute('aria-label') || b.textContent.trim().slice(0, 20))
            );
            if (small.length) bad.push(h + ' أزرار صغيرة: ' + small.join('،'));
          }
        }
        await c.close();
      }
      ok(!bad.length, bad.join(' | '));
    }
  );

  await t('9.1 لا أخطاء في الصفحة', async () => {
    ok(!errs.length, errs);
  });
  await ctx.close();
  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log((bad ? 'FAIL' : 'PASS') + ': ' + results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
