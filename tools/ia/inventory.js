// يفتح كل شاشة ويستخرج كل عنصر تفاعلي فيها باسمه، والارتفاع والوقفات. الناتج JSON.
// تشغيل: node tools/ia/inventory.js out.json
const { chromium, seed, enter, open } = require('./common');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(),
    p = await open(b),
    S = await seed(p);
  await p.waitForTimeout(400);
  const ids = await p.evaluate(() => [...document.querySelectorAll('section.screen')].map(e => e.id));
  const out = [];
  const grab = id =>
    p.evaluate(id => {
      const s = document.getElementById(id),
        vis = e => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && e.checkVisibility();
        };
      const SEL = 'a[href],button,input:not([type=hidden]),select,textarea,summary';
      const name = e =>
        (
          e.getAttribute('aria-label') ||
          (e.labels && [...e.labels].map(l => l.textContent).join(' ')) ||
          (e.matches('button,summary,a') ? (e.querySelector('b') || e).textContent : '') ||
          e.placeholder ||
          e.id ||
          ''
        )
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 90);
      const h = Math.round(s.getBoundingClientRect().height),
        closed = [...s.querySelectorAll(SEL)].filter(vis).length;
      s.querySelectorAll('details').forEach(d => (d.open = true));
      const els = [...s.querySelectorAll(SEL)].filter(vis).map(e => {
        const c = e.closest('.card,fieldset,details'),
          t = c && c.querySelector('h2,h3,legend,summary');
        return {
          tag: e.tagName.toLowerCase(),
          type: e.type || '',
          id: e.id,
          name: name(e),
          go: e.dataset.go || '',
          fold: !!e.closest('details'),
          list: !!e.closest('li') && e.matches('.item'),
          in: t ? t.textContent.trim().slice(0, 40) : '',
          opts: e.tagName === 'SELECT' ? e.options.length : 0
        };
      });
      return {
        id,
        title: s.dataset.title,
        tab: s.dataset.tab,
        root: s.dataset.root != null,
        h,
        hOpen: Math.round(s.getBoundingClientRect().height),
        stops: closed,
        els
      };
    }, id);
  for (const id of ids) {
    try {
      if (id.startsWith('c-')) {
        await p.evaluate(() => App.go('p-list'));
        await p.waitForTimeout(100);
        if (!(await p.evaluate(() => Object.keys(Curr.d.f).length))) {
          await p.click('#c-newF');
          await p.waitForTimeout(250);
        }
        if (id === 'c-branch') await p.evaluate(() => Curr.show(Object.keys(Curr.d.f).pop()));
        else await p.evaluate(id => App.go(id), id);
      } else await enter(p, id, S);
      await p.waitForTimeout(180);
      const r = await grab(id);
      r.cur = await p.evaluate(() => App.current());
      out.push(r);
    } catch (e) {
      out.push({ id, err: String(e.message).slice(0, 200), els: [] });
    }
  }
  fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
  console.log(
    out.length,
    'شاشة',
    out.reduce((a, r) => a + r.els.length, 0),
    'عنصرًا',
    out.filter(r => r.err || r.cur !== r.id).map(r => r.id + ':' + (r.err || r.cur)),
    p.errors
  );
  await b.close();
})();
