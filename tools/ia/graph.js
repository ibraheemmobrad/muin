// خريطة التنقل الفعلية بالضغط: من كل شاشة يُضغط كل زر ظاهر (بعد فتح المطويّ) ويُسجَّل أين وصل المعلّم.
// تشغيل: node tools/ia/graph.js inv.json out.json <من> <إلى>   (مدى الشاشات، ليبقى الأمر دون ٥ دقائق)
const { chromium, seed, enter, open } = require('./common');
const fs = require('fs');
const [, , INV, OUT, A = 0, B = 999] = process.argv;
(async () => {
  const inv = JSON.parse(fs.readFileSync(INV))
    .filter(r => !r.err)
    .slice(+A, +B);
  const b = await chromium.launch();
  const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT)) : {};
  const t0 = Date.now(),
    LIM = +(process.env.LIM || 270) * 1000;
  let p, S;
  const fresh = async () => {
    if (p) await p.context().close();
    p = await open(b);
    S = await seed(p);
    await p.waitForTimeout(200);
  };
  const goto = async id => {
    if (id.startsWith('c-')) {
      await p.evaluate(() => App.go('p-list'));
      await p.waitForTimeout(60);
      if (!(await p.evaluate(() => Object.keys(Curr.d.f).length))) {
        await p.click('#c-newF');
        await p.waitForTimeout(150);
      }
      if (id === 'c-branch') await p.evaluate(() => Curr.show(Object.keys(Curr.d.f).pop()));
      else await p.evaluate(id => App.go(id), id);
    } else await enter(p, id, S);
    await p.waitForTimeout(60);
    return (await p.evaluate(() => App.current())) === id;
  };
  await fresh();
  for (const r of inv) {
    if (out[r.id]) continue;
    if (Date.now() - t0 > LIM) {
      console.log('توقّف عند', r.id);
      break;
    }
    const edges = [],
      seen = new Set();
    /* صفوف القوائم المتشابهة (.item داخل li بلا معرّف): أول ثلاثة تكفي */
    let rows = 0;
    const btns = r.els.filter(e => e.tag === 'button' && !/حذف|احذف|امسح|استبدل/.test(e.name));
    for (const e of btns) {
      const k = e.id || e.name;
      if (seen.has(k)) continue;
      seen.add(k);
      if (e.list && !e.id && !e.go && ++rows > 20) continue;
      if (edges.length > 45) break;
      try {
        if (!(await goto(r.id))) {
          await fresh();
          if (!(await goto(r.id))) break;
        }
        const res = await p.evaluate(
          async ([id, e]) => {
            const s = document.getElementById(id);
            s.querySelectorAll('details').forEach(d => (d.open = true));
            const el =
              (e.id && s.querySelector('#' + CSS.escape(e.id))) ||
              [...s.querySelectorAll('button')].find(
                b =>
                  b.checkVisibility() &&
                  (b.querySelector('b') || b).textContent.replace(/\s+/g, ' ').trim().slice(0, 90) === e.name
              );
            if (!el || el.disabled) return null;
            el.click();
            await new Promise(r => setTimeout(r, 90));
            return App.current();
          },
          [r.id, e]
        );
        if (res && res !== r.id) edges.push({ by: e.name, id: e.id, to: res, fold: e.fold });
      } catch (x) {
        await fresh();
      }
    }
    out[r.id] = edges;
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  }
  console.log(Object.keys(out).length, 'شاشة,', ((Date.now() - t0) / 1000) | 0, 'ث');
  await b.close();
})();
