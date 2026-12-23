/* فحص التركيز والإعلان في التنقل والرجوع والحذف والكتابة: يطبع ما حدث فعلًا (للتقرير)، والأحكام في الاختبارات. */
'use strict';
const T = require('./tree'),
  A = require('./app');
const log = (n, x) => console.log(n + ' → ' + (typeof x === 'string' ? x : JSON.stringify(x)));
const fs1 = f => (f.lost ? 'ضائع (BODY)' : `${f.tag}${f.id ? '#' + f.id : ''} «${f.t.slice(0, 45)}»`);

(async () => {
  const { browser, page: p, S } = await A.open();
  const wait = ms => p.waitForTimeout(ms),
    F = async () => fs1(await T.focus(p)),
    say = async () =>
      (await T.live(p))
        .filter(x => x.seen)
        .map(x => `[${x.el}] ${x.t.slice(0, 160)}${x.gone != null ? ` (${x.why} بعد ${x.gone}ms)` : ''}`),
    cur = () => p.evaluate(() => App.current()),
    step = async (n, f) => {
      try {
        await f();
      } catch (e) {
        log(n, 'تعذّر: ' + e.message.slice(0, 160));
      }
    };
  const tabsTo = async (sel, max = 60) => {
    for (let i = 1; i <= max; i++) {
      await p.keyboard.press('Tab');
      if (await p.evaluate(s => !!document.activeElement.closest(s), sel)) return i;
    }
    return '>' + max;
  };
  await step('رابط التخطي في p-hub', async () => {
    await A.enter(p, 'p-hub', S);
    await wait(200);
    await p.focus('.skip');
    await p.keyboard.press('Enter');
    await wait(100);
    log('رابط التخطي في p-hub: التركيز بعده', await F());
    log('  عدد ضغطات Tab حتى أول عنصر في المحتوى', String(await tabsTo('main')));
  });
  await step('التبويب', async () => {
    await A.enter(p, 'p-hub', S);
    await wait(200);
    await T.live(p);
    await p.focus('#ws [data-ws=p-cols]');
    await p.keyboard.press('Enter');
    await wait(400);
    log('تبويب «الأعمدة»: التركيز', await F());
    log('  الإعلان', await say());
    log('  Tab حتى المحتوى', String(await tabsTo('main')));
    await A.enter(p, 'p-ready', S);
    await wait(200);
    await T.live(p);
    await p.focus('#ws [data-ws=p-daily]');
    await p.keyboard.press('Enter');
    await wait(600);
    log('تبويب «رسالة اليوم»: إعلانات في منطقتين', await say());
  });
  await step('الرجوع من طالب', async () => {
    await A.enter(p, 'u-list', S);
    await wait(200);
    await p.locator('#u-list button', { hasText: 'محمد سعد' }).first().focus();
    await p.keyboard.press('Enter');
    await wait(250);
    log('فتح طالب: الشاشة والتركيز', (await cur()) + ' ' + (await F()));
    await p.keyboard.press('Escape');
    await wait(250);
    log('  Esc: الشاشة والتركيز', (await cur()) + ' ' + (await F()));
  });
  await step('زر رجوع الجوال', async () => {
    await p.evaluate(() => App.go('s-home'));
    await p.evaluate(() => App.go('u-list'));
    await p.evaluate(sid => Studs.showStud(sid), S.sid1);
    await p.click('#backBtn');
    await wait(150);
    const a = await cur();
    const h = await p.evaluate(() => history.length);
    const seq = [];
    for (let i = 0; i < 4; i++) {
      await p.evaluate(() => history.back());
      await wait(250);
      seq.push(await cur());
    }
    log('رجوع بزر التطبيق ثم أربع مرات بزر الجوال', { a, seq, h });
  });
  await step('Alt+رقم', async () => {
    const o = [];
    for (let i = 1; i <= 8; i++) {
      await p.keyboard.press('Alt+' + i);
      await wait(120);
      o.push(i + ':' + (await cur()));
    }
    log('Alt+١..٨ والشريط السفلي أربعة أقسام', o.join(' '));
  });
  await step('إدخال خاطئ', async () => {
    for (const [scr, btn] of [
      ['u-add', '#u-add button.block'],
      ['r-add', '#r-add button.block'],
      ['e-new', '#e-new button:not(.item)'],
      ['p-new', '#p-new button:not(.item)']
    ]) {
      await A.enter(p, scr, S);
      await wait(200);
      const f0 = await F();
      await T.live(p);
      const b = p.locator(btn).filter({ visible: true }).first();
      const n = await b.textContent();
      await b.focus();
      await p.keyboard.press('Enter');
      await wait(500);
      const inv = await p.evaluate(() => [...document.querySelectorAll('[aria-invalid=true]')].map(e => e.id));
      log(`إرسال فارغ ${scr} «${n.trim().slice(0, 25)}»`, {
        عند_الفتح: f0,
        بعد: await F(),
        aria_invalid: inv,
        إعلان: await say()
      });
    }
  });
  await step('الكتابة', async () => {
    const o = [];
    for (const id of await A.screens(p)) {
      if (id.startsWith('c-')) continue;
      try {
        await A.enter(p, id, S);
      } catch (e) {
        continue;
      }
      await wait(60);
      await p.evaluate(() => document.querySelectorAll('.screen:not([hidden]) details').forEach(d => (d.open = true)));
      const sels = await p.evaluate(
        id =>
          [...document.querySelectorAll(`#${id} input[type=text],#${id} textarea`)]
            .filter(e => e.checkVisibility() && !e.readOnly && !e.disabled && e.id)
            .slice(0, 4)
            .map(e => e.id),
        id
      );
      for (const s of sels) {
        await wait(80);
        await T.live(p);
        await p.evaluate(s => document.getElementById(s)?.focus(), s);
        for (const c of '٣ب٤') {
          await p.keyboard.type(c);
          await wait(160);
        }
        await wait(150);
        const l = (await T.live(p)).filter(x => x.seen),
          f = await T.focus(p);
        const h = await p.evaluate(s => {
          const e = document.getElementById(s);
          return e ? e.value.slice(-3) : 'زال الحقل';
        }, s);
        if (l.length || f.id !== s)
          o.push(
            `${id}#${s}: ${l.length} إعلانات لثلاثة أحرف${f.id !== s ? '، التركيز انتقل إلى ' + fs1(f) : ''}${l[0] ? '، منها «' + l[0].t.slice(0, 90) + '» في ' + l[0].el : ''}`
          );
      }
    }
    console.log('إعلانات أثناء الكتابة:\n  ' + o.join('\n  '));
  });
  await step('الحذف', async () => {
    await A.enter(p, 'u-stud', S);
    await wait(200);
    await T.live(p);
    await p.focus('#u-sdel');
    await p.keyboard.press('Enter');
    await wait(300);
    log('حذف طالب، الضغطة الأولى', {
      f: await F(),
      s: await say(),
      hint: await p.evaluate(() => document.getElementById('u-sdel').textContent)
    });
    await wait(6200);
    log('  بعد ٦٫٥ ثوان: اسم الزر (بلا إعلان؟)', {
      b: await p.evaluate(() => document.getElementById('u-sdel').textContent),
      s: await say()
    });
    await p.keyboard.press('Enter');
    await wait(200);
    await T.live(p);
    await p.keyboard.press('Enter');
    await wait(500);
    log('  بعد الحذف', { cur: await cur(), f: await F(), s: await say() });
  });
  await step('بقاء الإعلان', async () => {
    await wait(300);
    await p.evaluate(() => App.go('s-more'));
    await wait(200);
    log(
      'الإعلان القديم بعد مغادرة الشاشة ما زال في شجرة القراءة',
      (await T.flatTree(p)).filter(e => e.kind === 'live').map(T.speak)
    );
  });
  await browser.close();

  const w = await A.open({ w: 1280, h: 900 });
  await A.enter(w.page, 'u-list', w.S);
  await w.page.waitForTimeout(200);
  await w.page.locator('#u-list button', { hasText: 'محمد سعد' }).first().focus();
  await w.page.keyboard.press('Enter');
  await w.page.waitForTimeout(300);
  log('عرض ١٢٨٠: بعد فتح طالب من القائمة', fs1(await T.focus(w.page)));
  console.log(
    T.print(await T.flatTree(w.page))
      .split('\n')
      .slice(0, 70)
      .join('\n')
  );
  await w.browser.close();

  const n = await A.open({ seedIt: false });
  await n.page.waitForTimeout(1500);
  log('أول تشغيل: التركيز', fs1(await T.focus(n.page)));
  log(
    '  الإعلانات',
    (await T.live(n.page)).map(x => (x.seen ? '' : '(مخفي) ') + x.t.slice(0, 200))
  );
  console.log(T.print(await T.flatTree(n.page)));
  await n.browser.close();
})().catch(e => {
  console.error(e);
  process.exit(1);
});
