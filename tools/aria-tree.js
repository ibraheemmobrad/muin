#!/usr/bin/env node
/* يطبع شجرة القراءة لأي شاشة: ما يُنتظر أن يسمعه المعلّم بالترتيب (الاسم والدور والحالة والوصف).
   الاستعمال (بعد npm run build):
     node tools/aria-tree.js s-home              شاشة بمعرّفها
     node tools/aria-tree.js u-list s-tools      أكثر من شاشة
     node tools/aria-tree.js all --out مجلد       كل الشاشات، ملف لكل شاشة وفهرس بالملاحظات
     --path "الطلاب > أحمد علي"                   بالضغط على العناصر بأسمائها من الرئيسية (لا يعتمد على المعرّفات)
     --empty     بلا بيانات تجريبية              --open      افتح الأقسام المطويّة
     --full      مع الرأس وشريط الأقسام           --lint      الملاحظات وحدها
     --tab       ترتيب التنقل الفعلي بمفتاح Tab    --snapshot  صيغة ariaSnapshot من Playwright
     --json      بيانات خام                       --file f    ملف تطبيق آخر         --w 320     عرض آخر */
'use strict';
const fs = require('fs'),
  path = require('path');
const T = require('./a11y/tree'),
  A = require('./a11y/app');

const args = process.argv.slice(2),
  ids = [],
  o = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) {
    const k = args[i].slice(2);
    o[k] = ['path', 'file', 'w', 'out'].includes(k) ? args[++i] : true;
  } else ids.push(args[i]);
}
if (!ids.length && !o.path) {
  console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].split('/*')[1]);
  process.exit(1);
}

async function tabs(p) {
  await p.evaluate(() => {
    document.activeElement.blur();
    window.getSelection().removeAllRanges();
  });
  const out = [];
  for (let i = 0; i < 400; i++) {
    await p.keyboard.press('Tab');
    const f = await T.focus(p);
    const again = await p.evaluate(() => {
      const a = document.activeElement;
      if (a === document.body || a.__seen) return true;
      a.__seen = true;
      return false;
    });
    if (again) break;
    out.push(`${i + 1}. ${f.tag}${f.id ? '#' + f.id : ''} «${f.t}»${f.seen ? '' : ' ⚠ خارج الشاشة'}`);
  }
  await p.evaluate(() => document.querySelectorAll('*').forEach(e => delete e.__seen));
  return out;
}

(async () => {
  const { browser, page, S } = await A.open({ file: o.file, w: +(o.w || 390), seedIt: !o.empty });
  try {
    const list = ids[0] === 'all' ? (await A.screens(page)).filter(x => !x.startsWith('c-')) : o.path ? ['path'] : ids;
    const index = [];
    for (const id of list) {
      if (id === 'path') {
        for (const step of o.path.split('>').map(x => x.trim())) {
          await page
            .locator('button:visible,a:visible,summary:visible,[role=button]:visible')
            .filter({ hasText: step })
            .first()
            .click();
          await page.waitForTimeout(300);
        }
      } else await A.enter(page, id, S);
      await page.waitForTimeout(350);
      if (o.open) {
        await page.evaluate(() => document.querySelectorAll('details').forEach(d => (d.open = true)));
        await page.waitForTimeout(150);
      }
      const tree = await T.flatTree(page),
        l = o.full ? tree : T.mainOnly(tree),
        notes = T.lint(tree),
        title = await page.title(),
        f = await T.focus(page),
        said = (await T.live(page)).filter(x => x.seen).map(x => x.t);
      if (o.json) {
        console.log(JSON.stringify({ id, title, focus: f, live: said, notes, tree: l }));
        continue;
      }
      const stops = l.filter(T.isStop).length;
      const body = [
        `# ${id} — ${title}`,
        `الوقفات في المحتوى: ${stops}، منها ${l.filter(e => T.INTER.has(e.role)).length} عناصر تفاعل. التركيز عند الفتح: ${f.lost ? '⚠ ضائع' : f.tag + (f.id ? '#' + f.id : '') + ' «' + f.t + '»'}. الإعلان: ${said.join(' | ') || 'لا شيء'}`,
        '',
        o.lint ? '' : o.snapshot ? await page.locator('main').ariaSnapshot() : T.print(l),
        '',
        notes.length ? 'ملاحظات تُراجع:\n' + notes.map(n => `- [${n.k}] ${n.m}`).join('\n') : 'لا ملاحظات آلية.',
        o.tab ? '\nترتيب Tab:\n' + (await tabs(page)).join('\n') : ''
      ].join('\n');
      if (o.out) {
        fs.mkdirSync(o.out, { recursive: true });
        fs.writeFileSync(path.join(o.out, id + '.md'), body);
        index.push(`- ${id} «${title}»: ${stops} وقفة، ${notes.length} ملاحظة`);
      } else console.log(body + '\n');
    }
    if (o.out) {
      fs.writeFileSync(path.join(o.out, 'index.md'), index.join('\n') + '\n');
      console.log(index.join('\n'));
    }
    if (page.errors.length) console.log('أخطاء في الصفحة: ' + page.errors.join(' | '));
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
