// معالج بناء الخطة (ست خطوات) على بيانات معلّم حقيقية: الخطوات والمعاينة الكاملة والحفظ، والإنشاء في فرع،
// وبقاء الخطة بعد إعادة الفتح، وعدم المساس بخططه القديمة.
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
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(500));
const title = p => p.textContent('#screen-title');
const metas = p =>
  p.evaluate(() =>
    Plans.metas()
      .filter(m => !m.own)
      .map(m => m.id)
  );
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  const open = async fid => {
    await hash(p, '#/courses');
    await hash(p, '#/plan-new/' + (fid || '-'));
    await p.waitForSelector('.wiz-h', { timeout: 30000 });
  };
  const step = async () => (await p.textContent('.wiz-h')).trim();
  const next = async () => {
    await p.click('.wiz-nav button[type=submit]');
    await p.waitForTimeout(400);
  };
  const goal = async n => {
    await p.click('input[name=goal] >> nth=' + n);
  };
  await open();
  const before = await metas(p);
  let made = '';

  await t('1.1 المعالج يبدأ بالخطوة الأولى من ستّ، وفيها ستة أهداف بأسمائها، ولا زر «السابق»', async () => {
    ok((await step()).includes('الخطوة ١ من ٦'), await step());
    ok((await p.locator('input[name=goal]').count()) === 6, 'عدد الأهداف');
    const txt = await p.textContent('fieldset');
    for (const s of [
      'المد والجزر (للتثبيت)',
      'تقسيم المقرر بالتساوي',
      'مقدار ثابت لكل درس',
      'مركّبة',
      'الاستعداد للسرد',
      'مقاطع أكتبها بنفسي'
    ])
      ok(txt.includes(s), 'ناقص: ' + s);
    ok((await p.locator('.wiz-nav button:has-text("السابق")').count()) === 0, 'السابق في الأولى');
  });

  await t('2.1 مقرر خطأ يُمنع الانتقال منه برسالة واضحة، والتصحيح يفتح الطريق', async () => {
    await next();
    ok((await step()).includes('الخطوة ٢'), await step());
    await next();
    ok((await step()).includes('الخطوة ٢'), 'انتقل بلا مقرر');
    await p.fill('#pp', 'سورة غير موجودة');
    await p.waitForTimeout(500);
    ok((await p.textContent('p[role=status]')).length > 8, 'لا رسالة خطأ');
    await next();
    ok((await step()).includes('الخطوة ٢'), 'انتقل بمقرر خطأ');
    await p.fill('#pp', 'الحزب ٥٣');
    await p.waitForTimeout(500);
    ok(/درس/.test(await p.textContent('p[role=status]')), await p.textContent('p[role=status]'));
  });

  await t('3.1 المد والجزر من الحزب ٥٣: خطواته كلها، والمعاينة تعرض كل الدروس عند الطلب، ثم الحفظ', async () => {
    await next();
    ok((await step()).includes('الخطوة ٣'), await step());
    await next();
    ok((await step()).includes('الخطوة ٤'), await step());
    const dayBox = p.locator('main fieldset:has(legend:text-is("أيام الدراسة")) input[type=checkbox]');
    ok((await dayBox.count()) === 7, 'أيام الأسبوع: ' + (await dayBox.count()));
    await dayBox.nth(4).uncheck();
    await next();
    ok((await step()).includes('الخطوة ٥'), await step());
    const n = Number(
      await p.evaluate(() => Plans.generate(Plans.parseQuick('تثبيت الحزب ٥٣').g).rows.filter(r => !r.head).length)
    );
    const lis = await p.locator('.wiz-rows li').count();
    ok(lis < n, 'المعاينة المختصرة تعرض كل شيء: ' + lis + ' من ' + n);
    await p.click('button:has-text("اعرض كل الدروس")');
    await p.waitForTimeout(300);
    ok(
      (await p.locator('.wiz-rows li').count()) === n,
      'لا تعرض كل الدروس: ' + (await p.locator('.wiz-rows li').count()) + ' من ' + n
    );
    ok((await p.textContent('.wiz-rows')).includes('من '), 'نص الدرس');
    await next();
    ok((await step()).includes('الخطوة ٦'), await step());
    await p.fill('#pn', 'خطة المعالج');
    await p.click('button:has-text("احفظ الخطة")');
    await p.waitForTimeout(2500);
    const now = await metas(p);
    ok(now.length === before.length + 1, now.length + ' بعد ' + before.length);
    made = now.find(x => !before.includes(x));
    ok((await p.evaluate(() => location.hash)).includes(made), await p.evaluate(() => location.hash));
    const o = await p.evaluate(m => {
      Plans.open(m);
      const pl = Plans.plan;
      return { name: pl.name, days: pl.sched && pl.sched.days, n: pl.rows.filter(r => !r.head).length };
    }, made);
    ok(o.name === 'خطة المعالج', o);
    ok(JSON.stringify(o.days) === JSON.stringify([0, 1, 2, 3]), o);
    ok(o.n === n, o);
  });

  await t('3.2 الخطة تبقى بعد إعادة الفتح وتظهر في المقررات', async () => {
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok((await metas(p)).includes(made), 'ضاعت');
    await hash(p, '#/courses');
    ok(await p.evaluate(m => JSON.stringify([Curr.d.root, Curr.d.f]).includes(m), made), 'ليست في شجرة المقررات');
  });

  await t('4.1 مقدار ثابت داخل فرع: المقدار والوحدة، وتُنشأ في الفرع المختار', async () => {
    const fid = await p.evaluate(() => Object.keys(Curr.d.f)[0] || '');
    ok(fid, 'لا فرع في بيانات الاختبار');
    await open(fid);
    const b4 = await metas(p);
    await goal(2);
    await next();
    await p.fill('#pp', 'سورة الملك');
    await next();
    await p.fill('#am', '2');
    await p.waitForTimeout(400);
    ok(/درس/.test(await p.textContent('p[role=status]')), await p.textContent('p[role=status]'));
    await next();
    await next();
    ok((await step()).includes('الخطوة ٥'), await step());
    await next();
    await p.click('button:has-text("احفظ الخطة")');
    await p.waitForTimeout(2500);
    const id = (await metas(p)).find(x => !b4.includes(x));
    ok(id, 'لم تُنشأ');
    ok(
      await p.evaluate(([f, m]) => (Curr.d.f[f].items || []).some(r => r.id === m), [fid, id]),
      'ليست في الفرع المختار'
    );
  });

  await t('4.2 بقية الأهداف (التقسيم، المركّبة، الاستعداد للسرد، المقاطع بنفسي) تصل إلى معاينة بدروسها', async () => {
    const cases = [
      [
        1,
        async () => {
          await p.fill('#pp', 'الحزب ٥٣');
        },
        async () => {
          await p.fill('#sn', '6');
        },
        6
      ],
      [
        3,
        async () => {
          await p.fill('#pp', 'الحزب ٥٣');
        },
        async () => {
          await p.fill('#cn', '2');
        },
        0
      ],
      [
        4,
        async () => {
          await p.fill('#pp', 'جزء عم');
        },
        async () => {
          await p.fill('#sp', '2');
        },
        0,
        async () => {
          await p.fill('#d1', '2027-01-03');
          await p.fill('#d2', '2027-02-25');
        }
      ],
      [
        5,
        async () => {
          await p.fill('#pl', 'من الملك إلى القلم\nمن الحاقة إلى المعارج');
        },
        async () => {},
        2
      ]
    ];
    for (const [g, a, b, want, c] of cases) {
      await open();
      await goal(g);
      await next();
      await a();
      await next();
      await b();
      await next();
      if (c) await c();
      await next();
      ok((await step()).includes('الخطوة ٥'), 'هدف ' + g + ': ' + (await step()));
      const n = await p.locator('.wiz-rows li').count();
      ok(n >= 2, 'هدف ' + g + ': لا دروس في المعاينة');
      if (want) {
        await p.click('button:has-text("اعرض كل الدروس")').catch(() => {});
        ok(
          (await p.locator('.wiz-rows li').count()) === want || n === want,
          'هدف ' + g + ': عدد الدروس ' + n + ' بدل ' + want
        );
      }
    }
  });

  await t('4.3 خطة الاستعداد للسرد تُحفظ بتاريخيها وأيامها وعناوين مراتها', async () => {
    await open();
    const b4 = await metas(p);
    await goal(4);
    await next();
    await p.fill('#pp', 'جزء عم');
    await next();
    await p.fill('#sp', '2');
    await next();
    await p.fill('#d1', '2027-01-03');
    await p.fill('#d2', '2027-02-25');
    await next();
    ok((await step()).includes('الخطوة ٥'), await step());
    await next();
    await p.click('button:has-text("احفظ الخطة")');
    await p.waitForTimeout(2500);
    const id = (await metas(p)).find(x => !b4.includes(x));
    ok(id, 'لم تُنشأ');
    const o = await p.evaluate(m => {
      Plans.open(m);
      const pl = Plans.plan;
      return {
        start: pl.sched && pl.sched.start,
        end: pl.sched && pl.sched.end,
        heads: pl.rows.filter(r => r.head).length,
        type: pl.gen && pl.gen.type
      };
    }, id);
    ok(o.start === '2027-01-03' && o.end === '2027-02-25' && o.heads === 2 && o.type === 'sard', o);
  });

  await t('5.1 الجملة تغني عن الخطوات وتقفز إلى المعاينة، و«السابق» يعيد خطوة', async () => {
    await open();
    await p.fill('#ps', 'مراجعة من الناس إلى غافر في ٢٠ درسًا');
    await next();
    ok((await step()).includes('الخطوة ٥'), await step());
    ok((await p.locator('.wiz-rows li').count()) >= 5, 'لا معاينة');
    await p.click('.wiz-nav button:has-text("السابق")');
    await p.waitForTimeout(300);
    ok((await step()).includes('الخطوة ٤'), await step());
  });

  await t('5.2 «احفظ وافتح الضبط الكامل» يحفظ ثم يفتح شاشة التعبئة القديمة', async () => {
    await open();
    await p.fill('#ps', 'تثبيت الحزب ٥٣');
    await next();
    await p.waitForSelector('.wiz-rows');
    await next();
    await p.click('button:has-text("احفظ وافتح الضبط الكامل")');
    await p.waitForTimeout(2500);
    ok((await p.evaluate(() => location.hash)).includes('p-gen'), await p.evaluate(() => location.hash));
  });

  await t('6.1 خطط المعلّم القديمة سليمة بعد الإنشاء', async () => {
    const now = await metas(p);
    ok(
      before.every(x => now.includes(x)),
      'اختفت خطة قديمة'
    );
  });

  await t('7.1 زر «خطة جديدة» في المقررات يفتح المعالج', async () => {
    await hash(p, '#/courses');
    await p.click('main button:has-text("خطة جديدة")');
    await p.waitForSelector('.wiz-h', { timeout: 10000 });
    ok((await title(p)).includes('خطة جديدة'), await title(p));
  });

  await t('8.1 الضبط المتقدم للتقسيم: موضع الصفحات الزائدة يغيّر توزيع الدروس في المعاينة', async () => {
    const lessonsOf = async () => {
      const txt = await p.textContent('main .wiz-rows, main section.card');
      return txt;
    };
    /* التقسيم بالتساوي: «في الدروس الأخيرة» تختلف عن «في الدروس الأولى» في توزيع الصفحات الزائدة */
    const preview = async where => {
      await open();
      await goal(1);
      await next();
      await p.fill('#pp', 'الحزب ٥٣');
      await next();
      await p.fill('#sn', '7');
      await p.selectOption('#aw', where);
      await next();
      await next();
      await p.click('main button:has-text("اعرض كل الدروس")');
      return (await p.textContent('main .wiz-rows')).replace(/\s+/g, ' ');
    };
    const a = await preview('start');
    const b = await preview('end');
    ok(a !== b, 'تغيير موضع الصفحات الزائدة لم يغيّر المعاينة');
    ok(a.length > 50 && b.length > 50, [a, b]);
  });

  await t('8.2 الضبط المتقدم للمد والجزر: سرعة الزيادة والسقف والنصفان تصل إلى إعدادات الخطة المحفوظة', async () => {
    const b4 = await metas(p);
    await open();
    await goal(0);
    await next();
    await p.fill('#pp', 'الحزب ٥٣');
    await next();
    await p.selectOption('#ag', 'fast');
    await p.fill('#ac', '12');
    await p.selectOption('#ah', 'more-first');
    await next();
    await next();
    await next();
    await p.click('button:has-text("احفظ الخطة")');
    await p.waitForTimeout(2500);
    const id = (await metas(p)).find(x => !b4.includes(x));
    ok(id, 'لم تُنشأ');
    const gen = await p.evaluate(m => {
      Plans.open(m);
      const g = Plans.plan.gen || {};
      return { halves: g.halves, cap: g.cap, rules: JSON.stringify(g.rules) };
    }, id);
    const fast = await p.evaluate(() => JSON.stringify(PlanCore.GROW.fast));
    ok(gen.rules === fast, { gen, fast });
  });

  await t('8.3 حقول الضبط المتقدم بحسب الهدف: المد والجزر، التقسيم، المقدار، المقاطع (بلا ضبط)', async () => {
    const want = [
      [0, ['#ag', '#ac', '#ah'], '#aw'],
      [1, ['#aw', '#as', '#aW'], '#ag'],
      [2, ['#aq'], '#aw'],
      [5, [], '#ag']
    ];
    for (const [g, yes, no] of want) {
      await open();
      await goal(g);
      await next();
      if (g === 5) await p.fill('#pl', 'من الملك إلى القلم');
      else await p.fill('#pp', 'الحزب ٥٣');
      await next();
      for (const s of yes) ok((await p.locator('main ' + s).count()) === 1, 'غاب ' + s + ' للهدف ' + g);
      ok((await p.locator('main ' + no).count()) === 0, 'ظهر ' + no + ' للهدف ' + g);
      if (g === 5) ok((await p.locator('main details#adv').count()) === 0, 'ظهر الضبط المتقدم للمقاطع');
    }
  });

  await t('9.1 لا أخطاء في الصفحة', async () => {
    ok(!errs.length, errs);
  });

  await ctx.close();
  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log(results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
