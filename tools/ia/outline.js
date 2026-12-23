// ما يمرّ به القارئ في كل وجهة بترتيبه، وارتفاعها وأول عمل أساسي، ولقطة منها.
// تشغيل: node tools/ia/outline.js out.txt shotsDir id id…
const { chromium, seed, enter, open } = require('./common');
const fs = require('fs');
const [, , OUT, DIR, ...ids] = process.argv;
(async () => {
  const b = await chromium.launch(),
    p = await open(b),
    S = await seed(p);
  fs.mkdirSync(DIR, { recursive: true });
  let out = '';
  for (const id of ids) {
    await enter(p, id, S);
    await p.waitForTimeout(350);
    const r = await p.evaluate(() => {
      const cur = document.getElementById(App.current()),
        s = cur.closest('.screen, dialog') || cur;
      const vis = e => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && e.checkVisibility();
      };
      const L = [
        ...s.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,h2,h3,h4,p')
      ].filter(e => vis(e) && !e.matches('.part-h'));
      return {
        cur: App.current(),
        t: document.getElementById('scrTitle').textContent,
        h: Math.round(s.getBoundingClientRect().height),
        n: L.filter(e => e.tagName !== 'P').length,
        L: L.map(
          e =>
            (e.tagName === 'P'
              ? '    ¶ '
              : e.tagName === 'BUTTON'
                ? e.closest('.part-h')
                  ? e.getAttribute('aria-expanded') === 'true'
                    ? '▾ '
                    : '▸ '
                  : e.className
                    ? '[' + e.className.split(' ')[0] + '] '
                    : '[زر] '
                : e.tagName === 'SUMMARY'
                  ? '+ '
                  : e.tagName[0] === 'H'
                    ? '#'.repeat(+e.tagName[1]) + ' '
                    : '<' + e.tagName.toLowerCase() + '> ') +
            ((e.labels && e.labels[0] && e.labels[0].textContent) || e.getAttribute('aria-label') || e.textContent)
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 130) +
            (e.id ? '  #' + e.id : '')
        )
      };
    });
    out += `\n===== ${id} (${r.cur}) «${r.t}» ارتفاع ${r.h}، وقفات ${r.n}\n` + r.L.join('\n') + '\n';
    await p.screenshot({ path: DIR + '/' + id + '.png', fullPage: true });
  }
  if (p.errors.length) out += '\nأخطاء: ' + p.errors.join(' | ');
  fs.writeFileSync(OUT, out);
  await b.close();
})();
