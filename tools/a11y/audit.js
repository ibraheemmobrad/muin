/* جرد آلي للوصول: لكل شاشة الوقفات والتركيز والملاحظات وaxe، ثم ضغط كل زر لرصد ضياع التركيز والصمت وتتابع الإعلانات.
   node tools/a11y/audit.js scan <ملف.json> [--axe] [--dark]      |   node tools/a11y/audit.js crawl <ملف.json> <بادئة>... */
'use strict';
const fs = require('fs');
const T = require('./tree'),
  A = require('./app');
const [mode, out, ...rest] = process.argv.slice(2);
const flag = f => rest.includes(f);
const save = d => fs.writeFileSync(out, JSON.stringify(d, null, 1));

/* أول إجراء: ما جاء المعلّم ليضغطه أو يملأه، لا التبويبات ولا شريط الأقسام ولا عنوان قسم مطويّ */
const FIRST = e => T.INTER.has(e.role) && e.role !== 'DisclosureTriangle' && !e.st.disabled;

async function scan() {
  const { browser, page, S } = await A.open({ dark: flag('--dark') });
  if (flag('--axe')) await page.addScriptTag({ path: require.resolve('axe-core') });
  const res = {};
  for (const id of await A.screens(page)) {
    if (id.startsWith('c-')) continue;
    try {
      await T.live(page);
      await A.enter(page, id, S);
      await page.waitForTimeout(250);
      const tree = await T.flatTree(page),
        m = T.mainOnly(tree),
        h = tree.findIndex(e => e.role === 'heading' && e.st.level === 1),
        mi = tree.findIndex(e => e.role === 'main' && e.kind === 'open'),
        head = tree.slice(h + 1, mi).filter(T.isStop).length,
        st = m.filter(T.isStop),
        f = st.findIndex(FIRST);
      const r = (res[id] = {
        title: await page.evaluate(() => document.getElementById('scrTitle').textContent),
        tabsBefore: head,
        toFirst: f < 0 ? null : f + 1,
        first: f < 0 ? '' : st[f].name.slice(0, 50),
        stops: st.length,
        folds: st.filter(e => e.role === 'DisclosureTriangle').length,
        inter: st.filter(e => T.INTER.has(e.role)).length,
        focus: await T.focus(page),
        live: (await T.live(page)).filter(x => x.seen),
        h2: m.filter(e => e.role === 'heading').length,
        lint: T.lint(tree)
      });
      if (flag('--axe')) {
        await page.evaluate(() => document.querySelectorAll('details').forEach(d => (d.open = true)));
        await page.waitForTimeout(250);
        const t2 = await T.flatTree(page);
        r.stopsOpen = T.mainOnly(t2).filter(T.isStop).length;
        r.lintOpen = T.lint(t2);
        r.axe = await page.evaluate(async () => {
          const x = await axe.run(document, {
            runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
            resultTypes: ['violations']
          });
          return x.violations.map(v => ({
            id: v.id,
            impact: v.impact,
            n: v.nodes.length,
            ex: v.nodes
              .slice(0, 3)
              .map(n => n.target.join(' ') + ' :: ' + (n.any[0] || n.all[0] || n.none[0] || { message: '' }).message)
          }));
        });
        await page.evaluate(() => document.querySelectorAll('details').forEach(d => (d.open = false)));
      }
    } catch (e) {
      res[id] = { err: String(e.message).slice(0, 200) };
    }
    save(res);
  }
  await browser.close();
}

async function crawl() {
  const pre = rest.filter(x => !x.startsWith('--'));
  /* يُكمل ما بدأه ملف سابق، ويقف بعد ٢٤٠ ثانية: يُعاد الأمر نفسه حتى يقول «تمّ» */
  const res = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).res : [],
    end = Date.now() + 240000,
    had = new Set(res.map(r => r.id));
  const { browser, page, S } = await A.open();
  page.on('filechooser', () => {});
  page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
  const BT = 'button,summary,[role=button],input[type=checkbox],input[type=radio]';
  for (const id of (await A.screens(page)).filter(
    x => pre.some(q => x.startsWith(q)) && !x.startsWith('c-') && !had.has(x)
  )) {
    if (Date.now() > end) {
      await browser.close();
      return console.log('بقي منها، من ' + id);
    }
    const enter = async () => {
      await A.enter(page, id, S);
      await page.waitForTimeout(90);
      await page.evaluate(() =>
        document.querySelectorAll('.screen:not([hidden]) details').forEach(d => (d.open = true))
      );
      return page.evaluate(
        ([id, BT]) =>
          [...document.querySelectorAll('#' + id + ' ' + BT.split(',').join(',#' + id + ' '))].filter(
            e => e.checkVisibility() && !e.disabled
          ).length,
        [id, BT]
      );
    };
    let n = 0;
    try {
      n = await enter();
    } catch (e) {
      res.push({ id, err: e.message.slice(0, 150) });
      continue;
    }
    for (let i = 0; i < Math.min(n, 30); i++) {
      try {
        if (i) await enter();
        await page.waitForTimeout(80);
        await T.live(page);
        const b = await page.evaluate(
          ([id, BT, i]) => {
            const e = [...document.querySelectorAll('#' + id + ' ' + BT.split(',').join(',#' + id + ' '))].filter(
              e => e.checkVisibility() && !e.disabled
            )[i];
            if (!e) return null;
            const t = (
              e.getAttribute('aria-label') ||
              (e.labels && e.labels[0] && e.labels[0].textContent) ||
              e.textContent
            )
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 60);
            window.__h = document.getElementById(id).innerHTML.length;
            e.focus();
            e.click();
            return { t, tag: e.tagName, eid: e.id };
          },
          [id, BT, i]
        );
        if (!b) continue;
        await page.waitForTimeout(260);
        const f = await T.focus(page);
        const a = await page.evaluate(
          id => ({ cur: App.current(), h: document.getElementById(id).innerHTML.length - window.__h }),
          id
        );
        const lv = (await T.live(page)).filter(x => x.seen);
        await page.evaluate(() => document.querySelector('#s-ask[open] #s-askNo')?.click());
        res.push({
          id,
          ...b,
          to: a.cur === id ? '' : a.cur,
          dh: a.h,
          focus: f.lost ? 'ضائع' : f.tag + '#' + f.id + ' ' + f.t.slice(0, 40),
          lost: f.lost,
          live: lv.map(x => ({ t: x.t.slice(0, 260), len: x.t.length, el: x.el, gone: x.gone, why: x.why }))
        });
      } catch (e) {
        res.push({ id, i, err: e.message.slice(0, 150) });
      }
    }
    save({ res, errors: page.errors });
  }
  await browser.close();
  console.log('تمّ: ' + res.length);
}
(mode === 'scan' ? scan() : crawl()).catch(e => {
  console.error(e);
  process.exit(1);
});
