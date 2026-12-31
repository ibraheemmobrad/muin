// بيانات المعلّم الحقيقية المسجَّلة (tests/fixtures/teacher) تُفتح في الواجهة الجديدة:
// لا يضيع مفتاح ولا قيمة، وما تغيّر عند الإقلاع يُذكر باسمه ويُقارن بما يُسمح بتغيّره.
const { chromium } = require('playwright');
const T = require('./fixtures/teacher');
const results = [];
// ما يُسمح أن يضيفه الإقلاع (ترحيل صامت معروف: معرّفات الطلاب، وحقول جديدة، وطلاب السرد الناقصون).
// أما ما كان موجودًا فيجب أن يبقى بقيمته نفسها: لا حقل يضيع ولا قيمة تتبدّل (عدا وقت آخر تعديل upd).
const LOGO = { 'muin-id-logo': 'ident-logo', 'muin-id-sig': 'ident-sig' };
const kept = (a, b, at, lost) => {
  if (a && typeof a === 'object') {
    if (!b || typeof b !== 'object') return lost.push(at);
    for (const k of Object.keys(a)) if (k !== 'upd') kept(a[k], b[k], at + '.' + k, lost);
  } else if (a !== b) lost.push(at);
};
(async () => {
  const browser = await chromium.launch();
  for (const name of T.names()) {
    let line;
    try {
      const d = T.read(name);
      const before = T.texts(d);
      const { ctx, page } = await T.open(browser, name);
      await page.waitForTimeout(1500);
      const after = await T.stored(page);
      if (process.env.SABOTAGE) {
        const k0 = Object.keys(before).find(k => k in after && /^muin-/.test(k));
        after[k0] = after[k0].slice(0, -3); /* إثبات أن الفحص يقدر أن يفشل */
      }
      /* الشعار والتوقيع ينتقلان من نص إلى مخزن الوسائط (ترحيل قديم): يكفي أن يوجدا هناك */
      const media = await page.evaluate(
        async ids => Promise.all(ids.map(async i => !!(await Media.get(i)))),
        Object.values(LOGO)
      );
      const gone = Object.keys(before).filter(
        k => !(k in after) && !/^muin-bk-/.test(k) && !(k in LOGO && media[Object.keys(LOGO).indexOf(k)])
      );
      const changed = [];
      for (const k of Object.keys(before)) {
        if (!(k in after) || after[k] === before[k]) continue;
        let a, b;
        try {
          a = JSON.parse(before[k]);
          b = JSON.parse(after[k]);
        } catch {
          changed.push(k);
          continue;
        }
        const lost = [];
        kept(a, b, k, lost);
        if (lost.length) changed.push(...lost.slice(0, 5));
      }
      /* النقل التلقائي الموثَّق (خطط عليها اسم طالب ← إسنادات، والتراجع عنه محفوظ في muin-mig-undo):
         يُسمح به بشرط إثبات أنه لم يضع شيئًا: اسم الطالب صار طالبًا في القائمة، وكل خطة ما زالت في شجرة المناهج */
      if ('muin-mig-undo' in after) {
        const studs = JSON.parse(after['muin-studs'] || '{}');
        const names = new Set((studs.list || []).map(x => x.name));
        const plansIn = o => {
          const out = new Set(),
            walk = L => (L || []).forEach(r => (r.t === 'p' ? out.add(r.id) : walk(((o.f || {})[r.id] || {}).items)));
          walk(o.root);
          return out;
        };
        const pb = plansIn(JSON.parse(before['muin-curr'] || '{}')),
          pa = plansIn(JSON.parse(after['muin-curr'] || '{}'));
        const gonePlans = [...pb].filter(x => !pa.has(x));
        const okMove = c => {
          if (/^muin-curr\./.test(c)) return !gonePlans.length;
          const m = /^(muin-plan-[^.]+)\.info\.(\d+)\.v$/.exec(c);
          if (!m) return false;
          const old = JSON.parse(before[m[1]]).info[+m[2]].v;
          return names.has(old) && JSON.parse(after[m[1]]).info[+m[2]].v === '';
        };
        for (let i = changed.length - 1; i >= 0; i--) if (okMove(changed[i])) changed.splice(i, 1);
        if (gonePlans.length) changed.push('خطط خرجت من المناهج: ' + gonePlans.length);
      }
      const errs = page.errors.filter(e => !/preload/.test(e));
      line = [
        gone.length || changed.length || errs.length ? '❌' : '✅',
        name,
        'مفاتيح ' + Object.keys(before).length,
        'ضاع: ' + JSON.stringify(gone),
        'تغيّر: ' + JSON.stringify(changed),
        'أخطاء: ' + JSON.stringify(errs)
      ];
      await ctx.close();
    } catch (e) {
      line = ['❌', name, String(e.message || e).slice(0, 300)];
    }
    results.push(line);
    console.log('- ' + line.join(' | '));
  }
  await browser.close();
  process.exit(results.some(r => r[0] === '❌') ? 1 : 0);
})();
