/* قسّم تسجيلًا واحدًا على الشرائح (src/tj-cut.js): العلامات والحذف والتقسيم والتراجع والمشغّل على الهاتف
   التسجيل هنا نغمات معروفة بينها سكتات، يولّدها الاختبار وحده.
   node tests/cut.test.js   |   ONLY=2. node tests/cut.test.js */
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
const { wrap, FILE, external, sure } = require('./lib');
const { speech } = require('./speech');
const ROOT = path.resolve(__dirname, '..'),
  FX = path.join(__dirname, '.fixtures');
fs.mkdirSync(FX, { recursive: true });
/** [تردد أو 0 للسكتة، ثوانٍ]… */
function wav(name, segs, rate = 44100) {
  const n = segs.reduce((s, x) => s + Math.round(x[1] * rate), 0),
    b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  let o = 44;
  for (const [f, s] of segs)
    for (let i = 0, k = Math.round(s * rate); i < k; i++, o += 2)
      b.writeInt16LE(f ? Math.round(Math.sin((i * 2 * Math.PI * f) / rate) * 12000) : 0, o);
  const p = path.join(FX, name);
  fs.writeFileSync(p, b);
  return p;
}
/* أ ٠–٢ · سكتة · ب ٣–٦ · سكتة · تأتأة ٧–٧٫٥ · سكتة · ج ٧٫٨–٩٫٨ · سكتة · د ١٠٫٨–١١٫٨ */
const LONG = wav('طويل.wav', [[440, 2], [0, 1], [550, 3], [0, 1], [880, 0.5], [0, 0.3], [660, 2], [0, 1], [770, 1]]); // prettier-ignore
const SHORT = wav('قديم.wav', [[330, 1.2]]);
const sha = b => crypto.createHash('sha1').update(b).digest('hex');
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
const near = (a, b, d, m) => ok(Math.abs(a - b) <= d, `${m}: ${a} بدل ${b}`);
const results = [];
let browser;
async function T(name, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push([
      '❌',
      name,
      String(e.message || e)
        .split('\n')[0]
        .slice(0, 400)
    ]);
  }
  for (const c of browser.contexts()) await c.close().catch(() => {});
  process.stdout.write('.');
}
async function page(o = {}) {
  const ctx = o.ctx || (await browser.newContext({ viewport: o.vp || { width: 390, height: 844 }, hasTouch: true }));
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(external, r => r.abort());
  await p.addInitScript(() => {
    window.__ann = [];
    window.__ms = {};
    window.__vib = [];
    window.__lock = 0;
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.getElementById('status');
      new MutationObserver(() => s.textContent && __ann.push(s.textContent)).observe(s, {
        childList: true,
        characterData: true,
        subtree: true
      });
    });
    const f = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = (k, h) => {
      __ms[k] = h;
      f(k, h);
    };
    navigator.vibrate = x => __vib.push(x);
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          __lock++;
          return { release: async () => void __lock--, addEventListener() {} };
        }
      }
    });
  });
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 30000 });
  return wrap(p);
}
async function said(p, re, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const a = await p.evaluate(() => __ann);
    const h = a.find(x => re.test(x));
    if (h) {
      await p.evaluate(() => (__ann.length = 0));
      return h;
    }
    await p.waitForTimeout(60);
  }
  throw new Error('لم يُعلن ' + re + ' — ' + (await p.evaluate(() => __ann.join(' | '))));
}
async function open(p, file = LONG) {
  await p.evaluate(() => App.go('t-hub'));
  await p.evaluate(() => App.go('t-bulk'));
  await p.click('#t-cutOpen');
  await p.setInputFiles('#t-cutFile', file);
  await said(p, /حُفظ التسجيل/, 90000);
}
/** يضع المؤشر عند الثانية t ثم يضغط */
async function at(p, t, id) {
  await p.evaluate(t => (__cut.el.currentTime = t), t);
  await p.waitForTimeout(80);
  await p.click('#t-' + id);
}
const marks = p => p.evaluate(() => JSON.parse(JSON.stringify(lesson.cut.marks)));
const slides = p =>
  p.evaluate(async () => {
    const out = [];
    for (const s of lesson.slides) {
      if (!s.audio) {
        out.push(null);
        continue;
      }
      const m = await Media.get(s.audio.id),
        ab = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await m.blob.arrayBuffer()),
        d = ab.getChannelData(0),
        /* قوة تردد في الجزء كله */
        pow = f => {
          let a = 0,
            b = 0;
          for (let i = 0; i < d.length; i++) {
            a += d[i] * Math.cos((2 * Math.PI * f * i) / 48000);
            b += d[i] * Math.sin((2 * Math.PI * f * i) / 48000);
          }
          return Math.hypot(a, b) / 48000;
        };
      let jump = 0;
      for (let i = 1; i < d.length; i++) jump = Math.max(jump, Math.abs(d[i] - d[i - 1]));
      out.push({ id: s.audio.id, name: s.audio.name, type: m.type, dur: s.audio.dur, real: ab.duration, jump,
        f: Object.fromEntries([330, 440, 550, 660, 770, 880].map(f => [f, +pow(f).toFixed(3)])) }); // prettier-ignore
    }
    return out;
  });
/** العلامات الكاملة: ثلاث نهايات وحذف التأتأة */
async function four(p) {
  await at(p, 3.1, 'cutSplit');
  await at(p, 6.9, 'cutSplit');
  await p.uncheck('#t-cutSnap');
  await at(p, 7, 'cutDelA');
  await at(p, 7.8, 'cutDelB');
  await p.check('#t-cutSnap');
  await at(p, 10.9, 'cutSplit');
}
const axe = async p => {
  await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
  return p.evaluate(async () =>
    (await axe.run()).violations
      .filter(v => ['serious', 'critical'].includes(v.impact))
      .map(v => v.id + ':' + v.nodes.map(n => n.target).join(','))
  );
};

(async () => {
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  // ---------- ١. المنطق
  await T('1.1 الأجزاء بعدد الفواصل + ١، والحذف العابر للفاصل يُنقص الجزأين، والمتداخل يُحسب مرة', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const M = [{ k: 's', t: 10 }, { k: 's', t: 5, sug: 1 }, { k: 'x', a: 8, b: 12 }, { k: 'x', a: 11, b: 13 }, { k: 'x', a: 15, b: null }, { k: 'x', a: 1, b: 2, sug: 1 }]; // prettier-ignore
      return cutPieces(M, 20).map(x => [x.keep, x.dur]);
    });
    ok(JSON.stringify(r) === '[[[[0,8]],8],[[[13,20]],7]]', JSON.stringify(r));
  });
  await T('1.2 الوقت يُكتب بالثواني أو بالدقيقة والثانية، بالأرقام العربية وغيرها', async () => {
    const p = await page();
    const r = await p.evaluate(() => ['٤:١٢', '4:12.5', '٤٢٫٥', '1:00:01', '', 'أ', '3:'].map(x => String(cutTime(x))));
    ok(r.join() === '252,252.5,42.5,3601,NaN,NaN,NaN', r.join());
  });
  // ---------- ٢. العلامات والتقسيم
  await T('2.1 العلامات تُعلن بإيجاز، وتُنقل إلى السكتة التي قبل الضغطة، والحذف يُعلن بطوله', async () => {
    const p = await page();
    await open(p);
    await at(p, 3.1, 'cutSplit');
    const a = await said(p, /علامة/);
    ok(a === 'علامة ١: نهاية الشريحة ١ عند ٢٫٥ ثانية.', a);
    ok((await p.textContent('#t-cutSplit')) === 'نهاية الشريحة ٢', 'اسم الزر');
    await at(p, 7.2, 'cutDelA');
    await said(p, /بدأ الحذف عند ٦٫٥ ثانية/);
    await at(p, 7.9, 'cutDelB');
    const d = await said(p, /^حذف/);
    ok(d === 'حذف ١٫٢ ثانية.', d);
    await p.click('#t-cutDelB');
    await said(p, /لا حذف مفتوح/);
    ok((await p.evaluate(() => __vib.length)) === 3, 'الذبذبة');
    await p.click('#t-cutUndoMark');
    await said(p, /تم التراجع/);
    ok((await marks(p))[1].b === null, 'التراجع لم يُعد الحذف المفتوح');
    await p.click('#t-cutGo');
    await said(p, /لم ينتهِ/);
    ok(!p.errors.length, p.errors.join('|'));
  });
  await T('2.2 التقسيم: الأجزاء بأطوالها بعد الحذف وبمحتواها، بلا طقّ، والأصلي لم يتغير', async () => {
    const p = await page();
    await open(p);
    await four(p);
    await p.click('#t-cutGo');
    const a = await said(p, /^تم\.|تعذّر/);
    ok(/٤ أجزاء من الشريحة ١ إلى الشريحة ٤/.test(a), a);
    const s = await slides(p);
    [2.5, 4, 3, 1.5].forEach((d, i) => {
      near(s[i].real, d, 0.03, 'طول الجزء ' + (i + 1));
      near(s[i].dur, s[i].real, 0.001, 'المدة المحفوظة ' + (i + 1));
      ok(s[i].type === 'audio/wav' && /\.wav$/.test(s[i].name), 'الصيغة');
      ok(s[i].jump < 0.06, `طقّ في الجزء ${i + 1}: ${s[i].jump}`);
    });
    ok(s[4] === null, 'الشريحة الخامسة تغيرت');
    [440, 550, 660, 770].forEach((f, i) => ok(s[i].f[f] > 0.1, `تردد الجزء ${i + 1}: ${JSON.stringify(s[i].f)}`));
    ok(s[2].f[880] < 0.01, 'التأتأة باقية: ' + s[2].f[880]);
    const o = await p.evaluate(async () => [
      ...new Uint8Array(await (await Media.get(lesson.cut.id)).blob.arrayBuffer())
    ]);
    ok(sha(Buffer.from(o)) === sha(fs.readFileSync(LONG)), 'تغيّر الأصلي');
    ok(!p.errors.length, p.errors.join('|'));
  });
  await T('2.3 تسجيل موجود لا يُستبدل إلا بتأكيد، و«أعد التسجيلات» يعيده، ولو أُعيد التقسيم مرتين', async () => {
    const p = await page();
    await p.evaluate(() => App.go('t-hub'));
    await p.fill('#t-bulkFrom', '2');
    await p.setInputFiles('#t-bulkFile', [SHORT]);
    await said(p, /أُرفق تسجيل واحد/);
    const old = (await slides(p))[1].id;
    await open(p);
    await four(p);
    await p.click('#t-cutGo');
    const q = await sure(p, true);
    ok(/للشريحة ٢ تسجيل يُستبدل/.test(q || ''), 'السؤال: ' + q);
    await p.waitForTimeout(300);
    let s = await slides(p);
    ok(s[1].id === old && !s[0], 'استُبدل دون موافقة');
    await p.click('#t-cutGo');
    await sure(p);
    await said(p, /^تم\./);
    s = await slides(p);
    near(s[1].real, 4, 0.03, 'الجزء الثاني');
    const first = s.filter(Boolean).map(x => x.id);
    /* تقسيم ثانٍ بعلامة أقل: تعود الشريحة ٤ إلى حالها، وتُحذف ملفات الأول */
    await at(p, 0, 'cutUndoMark');
    await p.click('#t-cutGo');
    await sure(p);
    await said(p, /^تم\./);
    s = await slides(p);
    ok(s[2] && !s[3], 'بقي جزء من التقسيم السابق');
    near(s[2].real, 4.5, 0.03, 'الجزء الثالث');
    await p.click('#t-cutBack');
    await said(p, /عادت التسجيلات السابقة/);
    s = await slides(p);
    ok(s[1].id === old, 'لم يعد القديم');
    near(s[1].real, 1.2, 0.03, 'طول القديم');
    ok(!s[0] && !s[2] && !s[3], 'بقيت أجزاء');
    ok((await marks(p)).length === 3, 'ضاعت العلامات');
    ok(first.length === 4, 'التقسيم الأول');
  });
  await T('2.4 العلامات والتسجيل الطويل يبقيان بعد إعادة الفتح، وفي ملف الدرس والنسخة الاحتياطية', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    const p = await page({ ctx });
    await p.evaluate(() => App.go('t-hub'));
    await p.setInputFiles('#t-bulkFile', [SHORT]);
    await said(p, /أُرفق تسجيل واحد/);
    const old = (await slides(p))[0].id;
    await open(p);
    await four(p);
    await p.click('#t-cutGo');
    await sure(p);
    await said(p, /^تم\./);
    await p.evaluate(() => save());
    await p.waitForTimeout(500);
    const refs = await p.evaluate(() => [...mediaOf(lesson)]);
    ok(refs.includes(old) && refs.length === 6, 'المراجع ' + refs.length);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#t-saveProj')]);
    const z = await require('../node_modules/jszip').loadAsync(fs.readFileSync(await d.path()));
    refs.forEach(id => ok(z.file('media/' + id), 'ليس في ملف الدرس: ' + id));
    const [bk] = await Promise.all([p.waitForEvent('download'), p.click('#bkSave')]);
    const zb = await require('../node_modules/jszip').loadAsync(fs.readFileSync(await bk.path()));
    refs.forEach(id => ok(zb.file('media/' + id), 'ليس في النسخة الاحتياطية: ' + id));
    const q = await page({ ctx });
    await q.evaluate(() => App.go('t-hub'));
    await q.evaluate(() => App.go('t-cut'));
    ok((await q.$$('#t-cutList > li')).length === 4, 'العلامات');
    await q.click('#t-cutPlay');
    await q.waitForFunction(() => __cut.el.currentTime > 0.2, null, { timeout: 15000 });
    await q.click('#t-cutBack');
    await said(q, /عادت/);
    ok((await slides(q))[0].id === old, 'القديم بعد إعادة الفتح');
  });
  await T('2.5 لا تكفي المساحة أو تعذّر الحفظ: لا يتغير شيء ويُقال السبب', async () => {
    const p = await page();
    await open(p);
    await four(p);
    await p.evaluate(() => {
      window.__sp = Store.space;
      Store.space = async () => ({ usage: 100e6, quota: 100.1e6 });
    });
    await p.click('#t-cutGo');
    await said(p, /لا تكفي مساحة الحفظ/);
    await p.evaluate(() => {
      Store.space = __sp;
      const put = Media.put;
      let n = 0;
      Media.put = (id, r) => (++n > 2 ? Promise.reject(new DOMException('x', 'QuotaExceededError')) : put(id, r));
    });
    await p.click('#t-cutGo');
    await said(p, /تعذّر التقسيم، ولم يتغيّر شيء: مساحة الحفظ/);
    ok(
      (await slides(p)).every(x => !x),
      'أُرفق بعضها'
    );
    ok(await p.isEnabled('#t-cutGo'), 'الزر معطل');
  });
  await T('2.6 أجزاء أكثر من الشرائح: يُقال قبل التقسيم، وجزء فارغ يمنعه', async () => {
    const p = await page();
    await open(p);
    await four(p);
    await p.fill('#t-cutFrom', '4');
    await p.press('#t-cutFrom', 'Tab');
    ok(/الشرائح المتبقية ٢ فقط/.test(await p.textContent('#t-cutSum')), await p.textContent('#t-cutSum'));
    await p.click('#t-cutGo');
    ok(/جزآن لا شريحة له/.test(await sure(p)), 'السؤال');
    await said(p, /^تم\./);
    const s = await slides(p);
    ok(!s[2] && s[3] && s[4] && s.length === 5, 'النسبة');
    await p.evaluate(() => {
      lesson.cut.marks.push({ k: 'x', a: 0, b: 2.6 });
      cutSync();
    });
    await p.click('#t-cutGo');
    await said(p, /لا يبقى لها شيء/);
  });
  // ---------- ٣. التعديل والإسماع والاقتراح
  await T('3.1 التعديل بالأرقام وبعُشر الثانية يُسمع الفاصل، و«اسمع ما سيُحذف» و«اسمع الوصلة» بطولهما', async () => {
    const p = await page();
    await open(p);
    await four(p);
    await p.click('#t-cutList > li:nth-child(1) .item');
    await p.click('#t-cutLate_t');
    await said(p, /^٢٫٦ ثانية$/);
    near(await p.evaluate(() => __cutPv), 3.4, 0.01, 'طول الفاصل المسموع');
    ok((await p.evaluate(() => document.activeElement.id)) === 't-cutLate_t', 'ضاع التركيز');
    await p.fill('#t-cutEd_t', '٠:٠٢٫٣');
    await p.press('#t-cutEd_t', 'Enter');
    near((await marks(p))[0].t, 2.3, 0.001, 'الموضع');
    await p.focus('#t-cutEd_t');
    await p.keyboard.press('ArrowDown');
    near((await marks(p))[0].t, 2.2, 0.001, 'السهم');
    await p.click('#t-cutList > li:nth-child(3) .item');
    await p.click('#t-cutHearDel');
    await p.waitForFunction(() => Math.abs(__cutPv - 0.8) < 0.01);
    await p.click('#t-cutHear');
    await p.waitForFunction(() => Math.abs(__cutPv - 3) < 0.01);
    await p.fill('#t-cutEd_b', '٦');
    await p.press('#t-cutEd_b', 'Enter');
    await said(p, /خارج الحد/);
    near((await marks(p)).find(m => m.k === 'x').b, 7.8, 0.001, 'تغيّر بقيمة مرفوضة');
    ok(!p.errors.length, p.errors.join('|'));
  });
  await T('3.2 اقتراح السكتات: لا يُستعمل إلا المقبول، والحذف المقترح يُبقي الهامشين', async () => {
    const p = await page();
    await open(p);
    await p.fill('#t-cutMin', '٠٫٨');
    await p.click('#t-cutSug');
    await said(p, /٣ اقتراحات/);
    ok(/جزء واحد/.test(await p.textContent('#t-cutSum')), 'استُعمل قبل القبول');
    await p.click('#t-cutList > li:nth-child(1) .item');
    await p.click('#t-cutOk');
    await said(p, /قُبل\. علامة ١: نهاية الشريحة ١/);
    ok(/جزآن/.test(await p.textContent('#t-cutSum')), 'لم يُقبل');
    await p.click('#t-cutSugAll');
    await said(p, /قُبلت الاقتراحات/);
    const t = (await marks(p)).map(m => m.t);
    [2.5, 6.5, 10.3].forEach((x, i) => near(t[i], x, 0.03, 'الموضع'));
    await p.selectOption('#t-cutWhat', 'x');
    await p.click('#t-cutSug');
    await said(p, /٣ اقتراحات/);
    const x = (await marks(p)).find(m => m.k === 'x');
    near(x.a, 2.2, 0.03, 'الهامش قبل');
    near(x.b, 2.8, 0.03, 'الهامش بعد');
    await p.click('#t-cutSugNo');
    ok((await marks(p)).length === 3, 'بقيت اقتراحات');
  });
  // ---------- ٤. المشغّل
  await T('4.1 الترجيع والتقديم بالمقدار المختار، والمقدار والسرعة يُحفظان، و«اذهب إلى وقت»', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await page({ ctx });
    await open(p);
    const now = () => p.evaluate(() => __cut.now());
    await p.click('#t-cutFwd');
    near(await now(), 5, 0.02, 'قدّم ٥');
    await said(p, /^٥ ثوانٍ$/);
    await p.click('#t-cutStep1');
    await p.click('#t-cutRew');
    near(await now(), 4, 0.02, 'رجّع ١');
    await p.fill('#t-cutStep', '٢٫٥');
    await p.press('#t-cutStep', 'Tab');
    await p.click('#t-cutFwd');
    near(await now(), 6.5, 0.02, 'قدّم ٢٫٥');
    ok((await p.textContent('#t-cutFwd')) === 'قدّم ٢٫٥', 'اسم الزر');
    await p.selectOption('#t-cutRate', '1.5');
    await p.fill('#t-cutTo', '٠:٠٩');
    await p.click('#t-cutToBtn');
    near(await now(), 9, 0.02, 'اذهب');
    ok((await p.getAttribute('#t-cutSeek', 'aria-valuetext')) === '٩ ثوانٍ من ١٢ ثانية', await p.getAttribute('#t-cutSeek', 'aria-valuetext')); // prettier-ignore
    await p.waitForTimeout(400);
    const q = await page({ ctx });
    ok((await q.evaluate(() => document.getElementById('t-cutStep').value + ' ' + document.getElementById('t-cutRate').value)) === '٢٫٥ 1.5', 'لم يُحفظ'); // prettier-ignore
  });
  await T('4.2 سماعة الرأس وشاشة القفل: ست معالجات مربوطة، والشاشة لا تنطفئ أثناء التشغيل، وكلها تُحرَّر', async () => {
    const p = await page();
    ok(!(await p.evaluate(() => Object.values(__ms).some(Boolean))), 'مربوطة قبل فتح القسم');
    await open(p);
    await four(p);
    const keys = await p.evaluate(() => Object.keys(__ms).filter(k => __ms[k]).sort().join()); // prettier-ignore
    ok(keys === 'nexttrack,pause,play,previoustrack,seekbackward,seekforward', keys);
    await p.evaluate(() => (__cut.el.currentTime = 0));
    await p.evaluate(() => __ms.seekforward({}));
    near(await p.evaluate(() => __cut.now()), 5, 0.02, 'seekforward');
    await p.evaluate(() => __ms.nexttrack({}));
    near(await p.evaluate(() => __cut.now()), 6.5, 0.02, 'nexttrack');
    await p.evaluate(() => __ms.previoustrack({}));
    near(await p.evaluate(() => __cut.now()), 2.5, 0.02, 'previoustrack');
    await p.evaluate(() => __ms.seekbackward({}));
    near(await p.evaluate(() => __cut.now()), 0, 0.02, 'seekbackward');
    await p.evaluate(() => __ms.play({}));
    await p.waitForFunction(() => __cut.now() > 0.3 && __lock === 1);
    ok((await p.textContent('#t-cutPlay')) === 'أوقف', 'اسم زر التشغيل');
    await p.evaluate(() => __ms.pause({}));
    await p.waitForFunction(() => __cut.el.paused && __lock === 0);
    await p.click('#t-cutPlay');
    await p.waitForFunction(() => __lock === 1);
    await p.evaluate(() => App.close('t-cut'));
    await p.waitForFunction(() => __cut.el.paused && __lock === 0 && !Object.values(__ms).some(Boolean));
    ok(await p.isVisible('.tabbar'), 'شريط التنقل لم يعد');
    const f = await p.evaluate(() => [App.current(), document.activeElement.id]);
    ok(f[0] === 't-bulk' && f[1] === 't-cutOpen', 'ضاع التركيز بعد الإغلاق ' + f);
  });
  await T('4.3 اختصارات الحاسوب: لا تعمل حتى تُفعَّل، ولا تأخذ المسافة من زر', async () => {
    const p = await page({ vp: { width: 1280, height: 900 } });
    await open(p);
    const now = () => p.evaluate(() => __cut.now());
    await p.evaluate(() => document.activeElement.blur());
    await p.keyboard.press('ArrowRight');
    near(await now(), 0, 0.01, 'قبل التفعيل');
    await p.check('#t-cutKeys');
    await p.evaluate(() => document.activeElement.blur());
    await p.keyboard.press('ArrowRight');
    near(await now(), 5, 0.02, 'السهم الأيمن');
    await p.keyboard.press('KeyM');
    ok((await marks(p)).length === 1, 'M');
    await p.keyboard.press('Space');
    await p.waitForFunction(() => !__cut.el.paused);
    await p.focus('#t-cutPlay');
    await p.keyboard.press('Space');
    await p.waitForFunction(() => __cut.el.paused);
    await p.focus('#t-cutTo');
    await p.keyboard.press('m');
    ok((await marks(p)).length === 1, 'عمل داخل حقل');
  });
  for (const w of [390, 320])
    await T(
      `4.${w === 390 ? 4 : 5} الهاتف بعرض ${w}: لا تمرير أفقي، والأزرار ٥٦ فأكثر ومتباعدة، والمشغّل لا يغطي شيئًا`,
      async () => {
        const p = await page({ vp: { width: w, height: w === 390 ? 844 : 640 } });
        await open(p);
        await four(p);
        const r = await p.evaluate(() => {
          const bar = document.getElementById('t-cutBar'),
            B = [...bar.querySelectorAll('button')].map(b => b.getBoundingClientRect()),
            out = {
              sw: document.documentElement.scrollWidth,
              h: B.map(b => Math.round(b.height)),
              w: B.map(b => Math.round(b.width))
            };
          out.gap = Math.min(B[0].left - B[1].right, B[1].left - B[2].right, B[3].top - B[0].bottom);
          out.clip = [...bar.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.id);
          out.order = [...bar.querySelectorAll('input,button')].map(b => b.id).join();
          scrollTo(0, 1e6);
          out.last = document.getElementById('t-cutRm').getBoundingClientRect().bottom;
          const after = [...document.querySelectorAll('#t-hub > *')]
            .filter(e => e.offsetHeight)
            .pop()
            .getBoundingClientRect();
          out.end = after.bottom;
          out.top = bar.getBoundingClientRect().top;
          out.bottom = Math.round(innerHeight - bar.getBoundingClientRect().bottom);
          out.small = [...document.querySelectorAll('#t-cutHas button, #t-cutHas input:not([type=checkbox]), #t-cutHas select, #t-cutHas summary')]
          .filter(e => e.checkVisibility() && e.getBoundingClientRect().height < 44).map(e => e.id); // prettier-ignore
          return out;
        });
        ok(r.sw <= w, 'تمرير أفقي ' + r.sw);
        ok(Math.min(...r.h) >= 56 && Math.min(...r.w) >= 56, 'الأحجام ' + r.h + ' / ' + r.w);
        ok(r.gap >= 8, 'التباعد ' + r.gap);
        ok(!r.clip.length, 'نص مقصوص ' + r.clip);
        ok(r.order === 't-cutSeek,t-cutRew,t-cutPlay,t-cutFwd,t-cutSplit,t-cutDelA,t-cutDelB', r.order);
        ok(r.bottom === 0 && r.end <= r.top && r.last <= r.top, `يغطي المحتوى: ${r.end} و${r.last} تحت ${r.top}`);
        ok(!r.small.length, 'أهداف صغيرة ' + r.small);
        /* عنصر يصله التركيز لا يختفي خلف المشغّل */
        const hid = await p.evaluate(() => {
          const top = document.getElementById('t-cutBar').getBoundingClientRect().top,
            bad = [];
          scrollTo(0, 0);
          document.querySelectorAll('#t-cutHas button, #t-cutHas input').forEach(e => {
            if (!e.checkVisibility() || e.disabled) return;
            e.focus();
            if (e.getBoundingClientRect().top >= top - 8) bad.push(e.id);
          });
          return bad;
        });
        ok(!hid.length, 'خلف المشغّل: ' + hid);
        if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}-${w}.png`, fullPage: false });
        const x = await axe(p);
        ok(!x.length, x.join(' | '));
      }
    );
  await T('4.6 شاشة قصيرة (هاتف بالعرض): المشغّل في مكانه من الصفحة ولا يغطيها', async () => {
    const p = await page({ vp: { width: 700, height: 360 } });
    await open(p);
    ok((await p.evaluate(() => getComputedStyle(document.getElementById('t-cutBar')).position)) === 'static', 'ثابت');
    ok(await p.isVisible('.tabbar'), 'التنقل');
  });
  // ---------- ٦. تسجيل يشبه الكلام: ضوضاء وأنفاس وسكتات قريبة وصمت رقمي في أوله
  await T(
    '6.1 حذف ثم نهاية شريحة بعده بثوانٍ: كل علامة في السكتة الأقرب للضغطة ضمن ٠٫١ ثانية، والأجزاء بأطوالها',
    async () => {
      for (const noise of [60, 400]) {
        /* جملة · سكتة طويلة · تأتأة · سكتة · جملة · سكتة ٠٫٩ · كلمة قصيرة · سكتة ٠٫٣ · جملة */
        const S = speech(path.join(FX, 'كلام.wav'), [['z', 0.4], ['s', 3], ['b', 0.9], ['s', 0.6], ['p', 0.35], ['s', 2.4], ['b', 0.9], ['s', 0.6], ['p', 0.3], ['s', 3], ['b', 0.5], ['s', 2]], { noise }), // prettier-ignore
          gap = S.gaps.slice(1),
          mid = gap.map(g => (g[0] + g[1]) / 2);
        for (const late of [0.15, 0.4, 0.6]) {
          const p = await page(),
            w = `ضوضاء ${noise} تأخر ${late}: `;
          await open(p, S.file);
          /* بداية الحذف تُضغط بعد أن تبدأ التأتأة، ونهايته بعد أن تنتهي */
          await at(p, gap[0][1] + 0.2, 'cutDelA');
          await at(p, gap[1][0] + Math.min(late, 0.4), 'cutDelB');
          await at(p, gap[3][0] + late, 'cutSplit');
          await at(p, gap[4][0] + late, 'cutSplit');
          const m = await marks(p);
          near(m[0].a, mid[0], 0.1, w + 'بداية الحذف');
          near(m[0].b, mid[1], 0.1, w + 'نهاية الحذف');
          near(m[1].t, mid[3], 0.1, w + 'النهاية الأولى');
          near(m[2].t, mid[4], 0.1, w + 'النهاية الثانية');
          await p.click('#t-cutGo');
          await said(p, /^تم\./);
          const d = (await slides(p)).filter(Boolean).map(x => x.real);
          near(d[0], mid[3] - (mid[1] - mid[0]), 0.25, w + 'طول الأول');
          near(d[0], m[1].t - (m[0].b - m[0].a), 0.01, w + 'الأول من علاماته');
          near(d[1], m[2].t - m[1].t, 0.01, w + 'الثاني من علاماته');
          await p.context().close();
        }
      }
    }
  );
  await T('6.2 نهاية شريحة بعد حذف مباشرة لا تعود إلى ما قبله، وداخل المقطع المحذوف يُقال ذلك', async () => {
    const p = await page();
    await open(p);
    await p.uncheck('#t-cutSnap');
    await at(p, 6.2, 'cutDelA');
    await at(p, 6.9, 'cutDelB');
    await p.check('#t-cutSnap');
    await at(p, 7.1, 'cutSplit');
    let m = await marks(p);
    ok(m[1].t >= 6.9 && m[1].t <= 7.1, 'عادت إلى داخل الحذف: ' + m[1].t);
    await p.click('#t-cutUndoMark');
    await at(p, 6.5, 'cutSplit');
    await said(p, /وهي داخل مقطع محذوف/);
    m = await marks(p);
    near(m[1].t, 6.5, 0.01, 'تحركت داخل الحذف');
  });
  await T(
    '6.3 الإسماع لا يحرّك الموضع، والموضع المكتوب لا يُنقل، وإعادة فتح القسم لا تقرأ من جديد ولا تنسى الموضع',
    async () => {
      const p = await page();
      await open(p);
      const now = () => p.evaluate(() => __cut.now());
      await at(p, 3.1, 'cutSplit');
      await p.click('#t-cutAround');
      await p.waitForFunction(() => Math.abs(__cutPv - 3.4) < 0.01);
      near(await now(), 3.1, 0.01, 'بعد «اسمع حول آخر علامة»');
      await at(p, 7, 'cutDelA');
      await p.click('#t-cutAround');
      await p.waitForTimeout(250);
      near(await now(), 7, 0.01, 'بعد إسماع بداية الحذف');
      await at(p, 7.6, 'cutDelB');
      for (const id of ['cutHearDel', 'cutHear', 'cutAround']) {
        await p.click('#t-' + id);
        await p.waitForTimeout(250);
        near(await now(), 7.6, 0.01, 'بعد ' + id);
      }
      await p.fill('#t-cutTo', '٤٫٢');
      await p.click('#t-cutToBtn');
      await p.click('#t-cutSplit');
      near((await marks(p)).pop().t, 4.2, 0.01, 'نُقل موضع اختاره المعلّم');
      await p.evaluate(() => {
        window.__s = __cut.src();
        App.close('t-cut');
      });
      await p.waitForTimeout(400);
      await p.evaluate(() => App.go('t-cut'));
      await p.waitForTimeout(200);
      ok(await p.evaluate(() => !!__s && __cut.src() === __s), 'قُرئ من جديد');
      near(await now(), 4.2, 0.01, 'نُسي الموضع');
      ok(!p.errors.length, p.errors.join('|'));
    }
  );
  await T(
    '6.4 معالج أبطأ أربع مرات و٦٠ علامة: الضغطة تظهر في أقل من ١٠٠ مللي ثانية، والصفوف لا يُعاد بناؤها',
    async () => {
      const p = await page();
      await open(p);
      await p.evaluate(() => {
        for (let i = 0; i < 60; i++) lesson.cut.marks.push({ k: 's', t: 1 + i * 0.001 });
        cutSync();
      });
      const cdp = await p.context().newCDPSession(p);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      const ms = [];
      for (const t of [3.1, 7.2, 10.9]) {
        await p.evaluate(t => (__cut.el.currentTime = t), t);
        await p.waitForTimeout(200);
        ms.push(
          await p.evaluate(async () => {
            const li = document.querySelector('#t-cutList > li'),
              a = performance.now();
            document.getElementById('t-cutSplit').click();
            await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
            if (document.querySelector('#t-cutList > li') !== li) throw new Error('أُعيد بناء القائمة');
            return Math.round(performance.now() - a);
          })
        );
      }
      ok((await p.$$('#t-cutList > li')).length === 63, 'العدد');
      console.log(`\n[قياس] الضغطة حتى ظهورها: ${ms.join('، ')} مللي ثانية`);
      ok([...ms].sort((a, b) => a - b)[1] < 100, 'بطيئة: ' + ms);
    }
  );
  // ---------- ٥. الطول
  await T('5.1 تسجيل ثلاثين دقيقة: يُقرأ ويُقسّم والواجهة لا تتجمد', async () => {
    const segs = [];
    for (let i = 0; i < 6; i++) segs.push([300 + i * 50, 298], [0, 2]);
    const f = wav('ثلاثون.wav', segs, 8000);
    const p = await page();
    await p.evaluate(() => {
      window.__gap = 0;
      let l = performance.now();
      setInterval(() => {
        const n = performance.now();
        __gap = Math.max(__gap, n - l);
        l = n;
      }, 10);
    });
    let t = Date.now();
    await open(p, f);
    const read = Date.now() - t,
      g1 = await p.evaluate(() => [__gap, (__gap = 0)][0]);
    await p.click('#t-cutSug');
    await said(p, /٥ اقتراحات/);
    await p.click('#t-cutSugAll');
    await p.evaluate(() => {
      __ann.length = 0;
      __gap = 0;
    });
    t = Date.now();
    await p.click('#t-cutGo');
    await sure(p);
    await said(p, /^تم\./, 90000);
    const cut = Date.now() - t,
      g2 = await p.evaluate(() => __gap);
    console.log(
      `\n[قياس] قراءة ٣٠ دقيقة ${read}ms، تقسيم ${cut}ms، أطول توقف ${Math.round(g1)}ms و${Math.round(g2)}ms`
    );
    const d = await p.evaluate(() => lesson.slides.map(s => s.audio && s.audio.dur));
    near(d[0], 299, 0.05, 'الجزء الأول');
    near(d[4], 300, 0.05, 'الجزء الخامس');
    ok(g1 < 1000 && g2 < 1000, `تجمّدت الواجهة ${g1} ${g2}`);
    ok(!p.errors.length, p.errors.join('|'));
  });
  await browser.close();
  const bad = results.filter(r => r[0] !== '✅').length;
  console.log('\n' + results.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`).join('\n'));
  console.log(`\n${results.length - bad}/${results.length}`);
  process.exit(bad ? 1 : 0);
})();
