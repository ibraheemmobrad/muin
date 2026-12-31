// إدارة المقررات: أنظمة المستويات ومستوياتها، وترتيب الفروع والخطط ونقلها، ومراحل الخطة، على بيانات معلّم حقيقية.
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
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(900));
const D = p => p.evaluate(() => JSON.parse(JSON.stringify(Curr.S.st.d)));
const yes = p => p.click('.acts button:not(.soft)');
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  await p.waitForFunction(() => Plans.metas().length > 0, null, { timeout: 30000 });

  await t('1.1 نظام جديد ثم مستوى فيه يُحفظان ويبقيان بعد التحديث', async () => {
    await hash(p, '#/lvls');
    const n0 = (await D(p)).lad.length;
    await p.fill('#ln', 'نظام التجربة');
    await p.click('button:has-text("أضف النظام")');
    await p.waitForTimeout(700);
    let d = await D(p);
    ok(d.lad.length === n0 + 1, 'لم يُحفظ النظام');
    const lad = d.lad.find(x => x.name === 'نظام التجربة');
    await p.fill('#nl' + lad.id, 'المستوى التجريبي');
    await p.click('section[aria-label="نظام نظام التجربة"] button:has-text("أضف أول مستوى")');
    await p.waitForTimeout(700);
    await p.reload();
    await p.waitForSelector('#screen-title');
    d = await D(p);
    const l2 = d.lad.find(x => x.name === 'نظام التجربة');
    ok(l2 && l2.levels.length === 1 && l2.levels[0].name === 'المستوى التجريبي', JSON.stringify(l2));
    if (process.env.SABOTAGE) ok(false, 'تخريب متعمّد');
  });

  await t('2.1 مستويات: إضافة ثانٍ وتحريكه إلى أعلى درجة وحذفه بتأكيد', async () => {
    await hash(p, '#/lvls');
    let d = await D(p);
    const lad = d.lad.find(x => x.name === 'نظام التجربة');
    await p.fill('#nl' + lad.id, 'الثاني');
    await p.click('section[aria-label="نظام نظام التجربة"] button:has-text("أضف مستوى")');
    await p.waitForTimeout(700);
    await p.click('section[aria-label="نظام نظام التجربة"] li.card:has-text("الثاني") button.row');
    await p.click(
      'section[aria-label="نظام نظام التجربة"] li.card:has-text("الثاني") button:has-text("إلى أعلى درجة")'
    );
    await p.waitForTimeout(700);
    d = await D(p);
    ok(d.lad.find(x => x.name === 'نظام التجربة').levels[0].name === 'الثاني', 'لم يتحرك');
    await p.click('section[aria-label="نظام نظام التجربة"] li.card:has-text("الثاني") button:has-text("احذف المستوى")');
    await p.waitForTimeout(400);
    await p.click('.acts button.soft');
    await p.waitForTimeout(400);
    ok((await D(p)).lad.find(x => x.name === 'نظام التجربة').levels.length === 2, 'الإلغاء حذف');
    await p.click('section[aria-label="نظام نظام التجربة"] li.card:has-text("الثاني") button:has-text("احذف المستوى")');
    await p.waitForTimeout(400);
    await yes(p);
    await p.waitForTimeout(800);
    ok((await D(p)).lad.find(x => x.name === 'نظام التجربة').levels.length === 1, 'لم يُحذف');
  });

  await t('3.1 وضع الترتيب: نقل خطة من الأعلى إلى فرع جديد', async () => {
    await hash(p, '#/courses');
    await p.click('button:has-text("فرع جديد")');
    await p.fill('#fn', 'فرع النقل');
    await p.click('.sheet button:has-text("أضف الفرع")');
    await p.waitForTimeout(800);
    const info = await p.evaluate(() => {
      const d = Curr.S.st.d;
      const r = d.root.find(x => x.t === 'p');
      return {
        pid: r && r.id,
        name: r && Curr.S.meta(r.id).name,
        fid: Object.values(d.f).find(f => f.name === 'فرع النقل')?.id
      };
    });
    ok(info.pid && info.fid, JSON.stringify(info));
    await p.click('button:has-text("رتّب ما هنا أو انقله")');
    await p.click('main button.row:has-text("' + info.name + '")');
    await p.waitForTimeout(500);
    await p.selectOption('#mv-to', info.fid);
    await p.click('.sheet button.btn:text-is("انقل")');
    await p.waitForTimeout(800);
    const d = await D(p);
    ok(
      d.f[info.fid].items.some(r => r.id === info.pid),
      JSON.stringify(d.f[info.fid])
    );
    ok(!d.root.some(r => r.id === info.pid), 'بقيت في الأعلى');
  });

  await t('4.1 مرحلة الخطة: اختيار مرحلة وجعلها تقود يُحفظان', async () => {
    const pid = await p.evaluate(() => {
      const d = Curr.S.st.d;
      const walk = L => {
        for (const r of L) {
          if (r.t === 'p') return r.id;
          if (r.t === 'f') {
            const x = walk(d.f[r.id].items);
            if (x) return x;
          }
        }
      };
      return walk(d.root);
    });
    await hash(p, '#/plan/' + pid);
    await p.selectOption('#ph-n', '1');
    await p.waitForTimeout(600);
    await p.check('section[aria-label="مرحلة الخطة في فرعها"] input[type=checkbox]');
    await p.waitForTimeout(600);
    const r = await p.evaluate(id => {
      const d = Curr.S.st.d;
      const w = Curr.M.where(d, id);
      return Curr.M.itemsOf(d, w.parent)[w.i];
    }, pid);
    ok(r.ph === 1 && r.lead === true, JSON.stringify(r));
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
