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

  await t('9.1 لا أخطاء في الصفحة', async () => {
    ok(!errs.length, errs);
  });
  await ctx.close();
  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log((bad ? 'FAIL' : 'PASS') + ': ' + results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
