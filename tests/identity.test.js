// اختبارات هوية الطالب: عضو المقرأة وأسرتها ومجلس السرد يشيرون إلى رقم الطالب، وتغيير الاسم يتبع الرقم لا الاسم.
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/identity.test.js
const { chromium } = require('playwright');
const fs = require('fs');
const { FILE, external } = require('./lib');
const results = [];
let browser;
const t0 = Date.now();
async function T(name, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push(['❌', name, String(e.message || e).slice(0, 500)]);
  }
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
async function page() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) p.errors.push(m.text());
  });
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  return p;
}
const close = p => p.context().close();
const noErr = p => ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));
const W = (p, ms = 400) => p.waitForTimeout(ms);
/** ينتظر حفظ ما كُتب ثم يعيد فتح الصفحة في السياق نفسه (التخزين باقٍ) */
async function reopen(p) {
  await p.evaluate(() => Store.flush());
  await p.reload();
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  await W(p, 600);
}
/** ما حُفظ في التخزين */
const saved = (p, k) => p.evaluate(k => JSON.parse(Store.get(k) || 'null'), k);
const rename = async (p, sid, to) => {
  await p.evaluate(id => Studs.showStud(id), sid);
  await W(p);
  await p.evaluate(() => document.getElementById('u-sttD')?.click());
  await p.fill('#u-sname', to);
  await p.evaluate(() => document.getElementById('u-sttD')?.click());
  await p.press('#u-sname', 'Tab');
  await W(p, 500);
};

(async () => {
  browser = await chromium.launch();

  await T('1.1 عضو المقرأة يُضاف برقم طالبه', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const ids = Studs.ensure(['أحمد', 'سالم']);
      Maqraa.S.addGroup();
      Maqraa.S.addMembers(['أحمد', 'سالم', 'غريب']);
      return {
        ids,
        m: Maqraa.d.groups[Maqraa.d.groups.length - 1].members.map(m => ({ name: m.name, sid: m.sid || '' }))
      };
    });
    eq(
      r.m,
      [
        { name: 'أحمد', sid: r.ids['أحمد'] },
        { name: 'سالم', sid: r.ids['سالم'] },
        { name: 'غريب', sid: '' }
      ],
      'من ليس في قائمة الطلاب يبقى بلا رقم ولا يضيع'
    );
    await reopen(p);
    const g = await saved(p, 'muin-maqraa');
    eq(
      g.groups[g.groups.length - 1].members.map(m => m.sid || ''),
      [r.ids['أحمد'], r.ids['سالم'], ''],
      'الرقم محفوظ بعد إعادة الفتح'
    );
    noErr(p);
    await close(p);
  });

  await T('1.2 أسرة الحفظ في البيت تُضاف برقم الطالب', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const ids = Studs.ensure(['سالم']);
      const f = Maqraa.S.addFam('سالم');
      return { id: ids['سالم'], f: (f && f.sid) || '' };
    });
    eq(r.f, r.id);
    noErr(p);
    await close(p);
  });

  await T('1.3 تغيير اسم الطالب يتبع الرقم حتى لو اختلف الاسم المخزَّن', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const ids = Studs.ensure(['أحمد']);
      Maqraa.S.addGroup();
      Maqraa.S.addMembers(['أحمد']);
      /* اسم قديم متبقٍّ في المقرأة لا يطابق اسم الطالب الحالي */
      Maqraa.S.change(() => {
        const m = Maqraa.d.groups[Maqraa.d.groups.length - 1].members[0];
        m.name = 'احمد قديم';
      });
      return ids['أحمد'];
    });
    await rename(p, r, 'أحمد علي');
    const m = await p.evaluate(() => Maqraa.d.groups[Maqraa.d.groups.length - 1].members[0].name);
    eq(m, 'أحمد علي', 'يتبع الرقم لا الاسم القديم');
    noErr(p);
    await close(p);
  });

  await T('1.4 تغيير الاسم يصل إلى الأسرة وإلى مجلس السرد برقم الطالب', async () => {
    const p = await page();
    const sid = await p.evaluate(() => {
      const ids = Studs.ensure(['سالم']);
      Maqraa.S.addFam('سالم');
      Sard.S.add({ name: 'سالم', level: '٨', cur: 'الملك إلى الناس', est: '', sid: ids['سالم'] });
      Sard.S.change(d => {
        d.students[d.students.length - 1].name = 'سالم قديم';
      });
      return ids['سالم'];
    });
    await rename(p, sid, 'سالم أحمد');
    const r = await p.evaluate(() => ({ f: Maqraa.d.fams.map(f => f.name), s: Sard.d.students.map(x => x.name) }));
    eq(r.f, ['سالم أحمد']);
    eq(r.s, ['سالم أحمد'], 'السرد يتبع الرقم لا الاسم');
    noErr(p);
    await close(p);
  });

  await T('1.5 القديم يُربط عند الفتح: الاسم الفريد يُربط، والمكرر والغائب يبقيان كما هما', async () => {
    const p = await page();
    const ids = await p.evaluate(() => Studs.ensure(['خالد', 'سالم']));
    /* بيانات قديمة: لا رقم في أعضاء المقرأة */
    await p.evaluate(ids => {
      const m = (n, i) => ({ id: 'm' + i, name: n });
      Store.set(
        'muin-maqraa',
        JSON.stringify({
          groups: [
            {
              id: 'g1',
              name: 'قديمة',
              method: 'round',
              members: [m('خالد', 1), m('سالم', 2), m('طالب بعيد', 3)],
              fixed: [['m1', 'm2']],
              lock: [],
              start: '2026-01-04',
              what: 'rev',
              times: 2,
              color: 'sky',
              wk: {}
            }
          ],
          fams: [{ id: 'f1', name: 'خالد', who: 'أبوه', portion: 'same', n: 3, color: 'sky' }],
          texts: {}
        })
      );
      return 0;
    }, ids);
    await reopen(p);
    const r = await p.evaluate(() => {
      Maqraa.S.linkAll && Maqraa.S.linkAll();
      return {
        m: Maqraa.d.groups[0].members.map(x => [x.id, x.name, x.sid || '']),
        fixed: Maqraa.d.groups[0].fixed,
        f: Maqraa.d.fams.map(f => [f.name, f.sid || ''])
      };
    });
    eq(
      r.m,
      [
        ['m1', 'خالد', ids['خالد']],
        ['m2', 'سالم', ids['سالم']],
        ['m3', 'طالب بعيد', '']
      ],
      'يُربط الفريد، ومن لا طالب له يبقى بلا رقم ولا يُحذف'
    );
    eq(r.fixed, [['m1', 'm2']], 'معرّفات الأعضاء وأزواجهم لا تتغير');
    eq(r.f, [['خالد', ids['خالد']]]);
    noErr(p);
    await close(p);
  });

  await T('1.6 لا يُربط اسم مكرر: طالبان بالاسم نفسه (من بيانات قديمة)', async () => {
    const p = await page();
    const sid = await p.evaluate(() => {
      Studs.S.change(d => {
        d.list.push({ id: 'dupA', name: 'خالد', grp: '', add: 0 }, { id: 'dupB', name: 'خالد', grp: '', add: 0 });
      });
      Maqraa.S.addGroup();
      Maqraa.S.change(() => {
        Maqraa.d.groups[Maqraa.d.groups.length - 1].members.push({ id: 'z1', name: 'خالد' });
      });
      Maqraa.S.linkAll();
      return Maqraa.d.groups[Maqraa.d.groups.length - 1].members[0].sid || '';
    });
    eq(sid, '', 'الاسم المكرر لا يُحسم وحده');
    noErr(p);
    await close(p);
  });

  await T('1.7 بيانات المقرأة القديمة بلا رقم تعمل كما كانت (الاسم يغيَّر بالاسم)', async () => {
    const p = await page();
    await p.evaluate(() => {
      Store.set(
        'muin-maqraa',
        JSON.stringify({
          groups: [
            {
              id: 'g1',
              name: 'قديمة',
              method: 'round',
              members: [{ id: 'm1', name: 'بعيد' }],
              fixed: [],
              lock: [],
              start: '2026-01-04',
              what: 'rev',
              times: 2,
              color: 'sky',
              wk: {}
            }
          ],
          fams: [],
          texts: {}
        })
      );
    });
    await reopen(p);
    await p.evaluate(() =>
      window.dispatchEvent(new CustomEvent('muin-rename', { detail: { from: 'بعيد', to: 'بعيد جدًا' } }))
    );
    await W(p);
    eq(await p.evaluate(() => Maqraa.d.groups[0].members[0].name), 'بعيد جدًا');
    noErr(p);
    await close(p);
  });

  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.filter(r => r[0] === '❌').length;
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const md =
    '# نتائج اختبارات هوية الطالب\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    secs +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  if (!process.env.ONLY) fs.writeFileSync(require('./lib').results('identity'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
