// اختبارات جودة التصميم: كل نمط × كل عالم × كل لون — تشغيل: npm run build && node tests/design.test.js
// تفحص ما يمكن قياسه من «التصميم الجميل»: لا نص خارج الحواف، لا خط صغير، تباين حقيقي مع ما تحته من بكسلات،
// لا نصوص متراكبة، عنوان ثابت الموضع، محتوى متوازن في الوسط غير محشور ولا تائه، وألوان متمايزة.
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..'),
  { FILE } = require('./lib');
const src = fs.readFileSync(path.join(__dirname, 'tajweed.test.js'), 'utf8');
const FULL = eval('(' + src.match(/const FULL=(\{[\s\S]*?\});\nfunction probe/)[1] + ')');
/* محتوى واقعي متوسط الطول، كما يكتبه المعلم */
const REAL = {
  title: 'أحكام النون الساكنة',
  sub: 'الدرس الثالث',
  body: 'النون الساكنة هي النون الخالية من الحركة\nولها أربعة أحكام عند حروف الهجاء\nالإظهار والإدغام والإقلاب والإخفاء',
  question: 'ما حكم النون الساكنة في كلمة «مَنْ آمَنَ»؟',
  opta: 'إظهار حلقي',
  optb: 'إدغام بغنة',
  optc: 'إقلاب',
  optd: 'إخفاء حقيقي',
  ans: 'أ',
  caption: 'حروف الإظهار ستة: الهمزة والهاء والعين والحاء والغين والخاء',
  verse: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ فَصَلِّ لِرَبِّكَ وَانْحَرْ',
  hint: 'انظر إلى الحرف الذي بعد النون'
};
const results = [];
const t0 = Date.now();
async function T(name, fn) {
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push([
      '❌',
      name,
      String(e.message || e)
        .split('\n')[0]
        .slice(0, 600)
    ]);
  }
  process.stdout.write('.');
}
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
/* يرسم كل نمط ويسجّل كل نص مع صندوقه وحجمه ولونه ولون ما تحته قبل رسمه */
const AUDIT = ([FULL, REAL, useReal, only]) => {
  const out = [];
  const L1 = v => {
    const m = /(\d+(?:\.\d+)?)px/.exec(v);
    return m ? +m[1] : 0;
  };
  const rgb = c => {
    if (typeof c !== 'string') return null;
    const m = /^#([0-9a-f]{6})$/i.exec(c);
    if (m) {
      const n = parseInt(m[1], 16);
      return [n >> 16, (n >> 8) & 255, n & 255];
    }
    const k = /rgba?\(([^)]+)\)/.exec(c);
    return k ? k[1].split(',').slice(0, 3).map(Number) : null;
  };
  const lumA = a => {
    const v = a.map(x => {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const con = (a, b) => {
    const x = lumA(a),
      y = lumA(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const c = document.createElement('canvas');
  c.width = 1920;
  c.height = 1080;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const of = CanvasRenderingContext2D.prototype.fillText;
  for (const wk in WORLDS)
    for (const pal in WORLDS[wk].pal) {
      if (only && !only.includes(wk + '/' + pal)) continue;
      for (const k of LAYOUTS) {
        const s = newSlide(k);
        for (const f of fieldsOf(k)) {
          const v = useReal && REAL[f] != null ? REAL[f] : FULL[f];
          if (!String(s.vals[f] || '').trim() && v) s.vals[f] = v;
        }
        if (s.vals.ans === '2') s.vals.ans = 'ب';
        const T = [];
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, 1920, 1080);
        ctx.fillText = function (t, x, y, ...a) {
          t = String(t);
          if (t.trim() && this.globalAlpha > 0.5) {
            const m = this.measureText(t),
              tr = this.getTransform(),
              sc = tr.a,
              w = m.width,
              al = this.textAlign,
              dir = this.direction;
            const x0 =
              al === 'center'
                ? x - w / 2
                : al === 'right' || (al === 'start' && dir === 'rtl') || (al === 'end' && dir !== 'rtl')
                  ? x - w
                  : x;
            const bx = tr.e + x0 * sc,
              by = tr.f + (y - m.actualBoundingBoxAscent) * sc,
              bw = w * sc,
              bh = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) * sc;
            let bg = null;
            try {
              const d = this.getImageData(
                Math.max(0, bx | 0),
                Math.max(0, by | 0),
                Math.max(1, Math.min(bw, 1919 - bx) | 0),
                Math.max(1, Math.min(bh, 1079 - by) | 0)
              ).data;
              const cs = {};
              for (let i = 0; i < d.length; i += 16) {
                const q = (d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4);
                cs[q] = (cs[q] || 0) + 1;
              }
              bg = Object.entries(cs)
                .sort((a, b) => b[1] - a[1])[0][0]
                .split(',')
                .map(v => v * 16 + 8);
            } catch (e) {}
            T.push({ t, size: L1(this.font) * sc, bx, by, bw, bh, col: this.fillStyle, bg, font: this.font });
          }
          return of.call(this, t, x, y, ...a);
        };
        let r;
        try {
          r = render(ctx, s, { world: wk, palette: pal, slides: [s] }, Infinity, { noWm: true });
        } finally {
          ctx.fillText = of;
        }
        out.push({
          id: wk + '/' + pal + '/' + k,
          wk,
          pal,
          k,
          T: T.map(o => ({
            ...o,
            c: (() => {
              const fc = rgb(o.col);
              return fc && o.bg ? con(fc, o.bg) : null;
            })()
          })),
          warn: r.warn
        });
      }
    }
  return out;
};
(async () => {
  const browser = await chromium.launch();
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 30000 });
  await p.evaluate(() => document.fonts.ready);
  const meta = await p.evaluate(() => ({
    worlds: Object.fromEntries(Object.entries(WORLDS).map(([k, w]) => [k, Object.keys(w.pal)])),
    L: LAYOUTS.length,
    TT: LAYOUTS.filter(k => {
      const s = newSlide(k);
      return 'title' in s.vals;
    })
  }));
  const A = await p.evaluate(AUDIT, [FULL, REAL, false, null]);
  const MEDIA = /فيديو|مقطع|استمع|قارن بين قراءتين|شاهد/;
  await T('1.1 كل الأنماط في كل الألوان رُسمت (' + A.length + ' شريحة)', async () => {
    const n = Object.values(meta.worlds).reduce((s, a) => s + a.length, 0);
    ok(A.length === meta.L * n, A.length + ' / ' + meta.L * n);
    ok(!errs.length, errs.join(' | '));
  });
  await T('1.2 لا نص خارج الهامش الآمن (٢٤ بكسل) في أي نمط أو لون', async () => {
    const bad = [];
    A.forEach(s =>
      s.T.forEach(o => {
        if (o.bx < 24 || o.by < 14 || o.bx + o.bw > 1896 || o.by + o.bh > 1066)
          bad.push(s.id + ': ' + o.t.slice(0, 20));
      })
    );
    ok(!bad.length, bad.length + ' — ' + bad.slice(0, 6).join(' | '));
  });
  await T('1.3 لا خط أصغر من ٢٦ بكسل (يُقرأ على شاشة الجوال)', async () => {
    const bad = [];
    A.forEach(s =>
      s.T.forEach(o => {
        if (o.size < 26 && o.t.length > 1) bad.push(s.id + ': ' + Math.round(o.size) + 'px «' + o.t.slice(0, 15) + '»');
      })
    );
    ok(!bad.length, bad.length + ' — ' + bad.slice(0, 6).join(' | '));
  });
  await T('1.4 تباين كل نص مع ما تحته فعلًا من بكسلات ≥ ٣٫٢', async () => {
    const bad = [];
    A.forEach(s =>
      s.T.forEach(o => {
        if (o.c != null && o.c < 3.2) bad.push(s.id + ': ' + o.c.toFixed(1) + ' «' + o.t.slice(0, 15) + '»');
      })
    );
    ok(!bad.length, bad.length + ' — ' + bad.slice(0, 6).join(' | '));
  });
  await T('1.5 لا نصوص متراكبة بعضها فوق بعض', async () => {
    const bad = [];
    A.forEach(s => {
      const T = s.T;
      for (let i = 0; i < T.length; i++)
        for (let j = i + 1; j < T.length; j++) {
          const a = T[i],
            b = T[j];
          if (a.t === b.t) continue;
          const ix = Math.min(a.bx + a.bw, b.bx + b.bw) - Math.max(a.bx, b.bx),
            iy = Math.min(a.by + a.bh, b.by + b.bh) - Math.max(a.by, b.by);
          if (ix > 6 && iy > 6 && ix * iy > 0.15 * Math.min(a.bw * a.bh, b.bw * b.bh))
            bad.push(s.id + ': «' + a.t.slice(0, 12) + '» و«' + b.t.slice(0, 12) + '»');
        }
    });
    ok(!bad.length, bad.length + ' — ' + bad.slice(0, 6).join(' | '));
  });
  await T('1.6 الأنماط بالمحتوى المثالي لا تُصدر تحذير قصّ أو تجاوز', async () => {
    const bad = A.filter(s => (s.warn || []).some(m => !/صورة|المقطع|مقطع الفيديو/.test(m))).map(
      s => s.id + ': ' + s.warn[0]
    );
    ok(!bad.length, bad.length + ' — ' + bad.slice(0, 4).join(' | '));
  });
  /* العنوان: موضع وحجم ثابتان داخل العالم الواحد */
  const title = s => {
    const v = s.T.filter(o => o.by < 200).sort((a, b) => b.size - a.size)[0];
    return v;
  };
  await T('2.1 العنوان في الموضع نفسه وبالحجم نفسه في كل أنماط العالم', async () => {
    const bad = [];
    for (const wk in meta.worlds) {
      const ts = A.filter(
        s =>
          s.wk === wk &&
          s.pal === meta.worlds[wk][0] &&
          meta.TT.includes(s.k) &&
          !/غلاف|عنوان قسم|ختام|أحسنتم|فيديو بملء/.test(s.k)
      )
        .map(s => ({ k: s.k, t: title(s) }))
        .filter(x => x.t);
      const cy = ts.map(x => x.t.by + x.t.bh / 2).sort((a, b) => a - b),
        med = cy[cy.length >> 1];
      ts.forEach(x => {
        const y = x.t.by + x.t.bh / 2;
        if (Math.abs(y - med) > 36)
          bad.push(wk + '/' + x.k + ' ارتفاع ' + Math.round(y) + ' والمعتاد ' + Math.round(med));
      });
      const cx = ts.map(x => x.t.bx + x.t.bw / 2);
      cx.forEach((x, i) => {
        if (Math.abs(x - 960) > 60) bad.push(wk + '/' + ts[i].k + ' غير متوسط ' + Math.round(x));
      });
    }
    ok(!bad.length, bad.length + ' — ' + bad.slice(0, 6).join(' | '));
  });
  /* التوازن: كتلة المحتوى (دون العنوان) متوسطة أفقيًا، وتملأ جزءًا معقولًا من المساحة */
  const body = s => {
    const t = title(s);
    return s.T.filter(o => o !== t && o.by >= 150);
  };
  /* التوازن: صناديق عناصر النمط (دون العنوان) موزّعة حول وسط الشريحة؛ النص العربي يُحاذى يمينًا داخل صندوقه وهذا مقصود */
  const G = await p.evaluate(() =>
    Object.fromEntries(
      LAYOUTS.map(k => {
        const s = newSlide(k);
        const els = L[k] ? L[k]() : [];
        const ov = (a, b) => a !== b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        const main = els.filter(e => e.f !== 'title' && e.w && e.h && e.w < 1900 && !['mascot', 'icon'].includes(e.t));
        /* الزخرفة (الشخصية والأيقونة) تُحسب في التوازن إذا كانت قائمة بذاتها، لا إذا كانت في شريط العنوان أو متراكبة على بطاقة */
        const deco = els.filter(e => ['mascot', 'icon'].includes(e.t) && e.y >= 200 && !main.some(m => ov(e, m)));
        return [k, main.concat(deco).map(e => [e.x, e.y, e.w, e.h])];
      })
    )
  );
  await T('2.2 المحتوى متوازن: كتلة العناصر متوسطة أفقيًا في كل نمط', async () => {
    const bad = [];
    for (const k in G) {
      const b = G[k];
      if (!b.length) continue;
      const x0 = Math.min(...b.map(e => e[0])),
        x1 = Math.max(...b.map(e => e[0] + e[2]));
      const cx = (x0 + x1) / 2;
      if (Math.abs(cx - 960) > 60) bad.push(k + ' مركزه ' + Math.round(cx));
    }
    ok(Object.keys(G).length >= 60, 'العناصر ' + Object.keys(G).length);
    ok(!bad.length, bad.join(' | '));
  });
  await T('2.3 المحتوى غير محشور في زاوية: يمتد على ٣٠٪ على الأقل من ارتفاع المساحة أو عرضها', async () => {
    const bad = [];
    A.filter(s => s.pal === meta.worlds[s.wk][0] && !MEDIA.test(s.k)).forEach(s => {
      const B = body(s);
      if (B.length < 2) return;
      const x0 = Math.min(...B.map(o => o.bx)),
        x1 = Math.max(...B.map(o => o.bx + o.bw)),
        y0 = Math.min(...B.map(o => o.by)),
        y1 = Math.max(...B.map(o => o.by + o.bh));
      if (y1 - y0 < 0.3 * 830 && x1 - x0 < 0.3 * 1800)
        bad.push(s.id + ' ' + Math.round(x1 - x0) + '×' + Math.round(y1 - y0));
    });
    ok(!bad.length, bad.length + ' — ' + bad.join(' | '));
  });
  await T('2.4 أكبر نص في الشريحة واضح (٤٤ بكسل فأكثر) في كل نمط', async () => {
    const bad = [];
    A.filter(s => s.pal === meta.worlds[s.wk][0]).forEach(s => {
      const m = Math.max(0, ...s.T.map(o => o.size));
      if (m < 44) bad.push(s.id + ' ' + Math.round(m));
    });
    ok(!bad.length, bad.join(' | '));
  });
  /* الاتساق: خطوط العالم الواحد محدودة */
  await T('2.5 كل عالم يستعمل عائلتين أو ثلاثًا من الخطوط فقط (اتساق الهوية)', async () => {
    const bad = [];
    for (const wk in meta.worlds) {
      const fams = new Set();
      A.filter(s => s.wk === wk).forEach(s =>
        s.T.forEach(o => {
          const m = /"([^"]+)"|px\s+([^,]+)/.exec(o.font);
          fams.add((m[1] || m[2] || '').trim().replace(/['"]/g, ''));
        })
      );
      if (fams.size > 4) bad.push(wk + ': ' + [...fams].join('، '));
    }
    ok(!bad.length, bad.join(' | '));
  });
  /* الألوان */
  const P = await p.evaluate(() => {
    const o = {};
    for (const wk in WORLDS) for (const k in WORLDS[wk].pal) o[wk + '/' + k] = WORLDS[wk].pal[k];
    return o;
  });
  const lab = h => {
    const n = parseInt(h.slice(1), 16),
      f = v => {
        v /= 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(f);
    let X = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047,
      Y = r * 0.2126 + g * 0.7152 + b * 0.0722,
      Z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    const F = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    return [116 * F(Y) - 16, 500 * (F(X) - F(Y)), 200 * (F(Y) - F(Z))];
  };
  const dE = (a, b) => {
    const x = lab(a),
      y = lab(b);
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  };
  await T('3.1 لكل عالم سبعة ألوان على الأقل', async () => {
    for (const wk in meta.worlds) ok(meta.worlds[wk].length >= 7, wk + ': ' + meta.worlds[wk].length);
  });
  await T('3.2 ألوان العالم الواحد متمايزة (فرق لوني واضح في الخلفية أو اللون الرئيس)', async () => {
    const bad = [];
    for (const wk in meta.worlds) {
      const ks = meta.worlds[wk];
      for (let i = 0; i < ks.length; i++)
        for (let j = i + 1; j < ks.length; j++) {
          const a = P[wk + '/' + ks[i]],
            b = P[wk + '/' + ks[j]];
          const d = Math.max(dE(a.main, b.main), dE(a.bg1, b.bg1) + dE(a.bg2, b.bg2) * 0.5, dE(a.acc, b.acc));
          if (d < 25) bad.push(wk + ': ' + ks[i] + '≈' + ks[j] + ' ' + d.toFixed(0));
        }
    }
    ok(!bad.length, bad.join(' | '));
  });
  await T('3.3 أسماء الألوان عربية وغير مكررة', async () => {
    const bad = [];
    for (const wk in meta.worlds) {
      const ns = meta.worlds[wk].map(k => P[wk + '/' + k].n);
      if (new Set(ns).size !== ns.length) bad.push(wk + ' مكرر');
      ns.forEach(n => {
        if (!/^[؀-ۿ ]+$/.test(n)) bad.push(n);
      });
    }
    ok(!bad.length, bad.join(' | '));
  });
  await T('3.4 كل لون كامل المفاتيح وقيمه ألوان صحيحة', async () => {
    const K = ['n', 'bg1', 'bg2', 'main', 'acc', 'acc2', 'card', 'ink', 'soft', 'on', 'ok', 'tt'];
    const bad = [];
    for (const id in P)
      K.forEach(k => {
        if (!(k in P[id])) bad.push(id + ' بلا ' + k);
        else if (k !== 'n' && !/^#[0-9A-F]{6}$/i.test(P[id][k])) bad.push(id + ' ' + k);
      });
    ok(!bad.length, bad.join(' | '));
  });
  /* المحتوى الواقعي على عيّنة ألوان: لا تحذير ولا تجاوز */
  const R = await p.evaluate(AUDIT, [FULL, REAL, true, ['buds/sky', 'teens/night', 'youth/sand', 'youth/midnight']]);
  await T('4.1 بمحتوى واقعي أطول: لا نص خارج الحواف ولا متراكب ولا صغير', async () => {
    const bad = [];
    R.forEach(s => {
      s.T.forEach(o => {
        if (o.bx < 24 || o.by < 14 || o.bx + o.bw > 1896 || o.by + o.bh > 1066)
          bad.push(s.id + ' حافة «' + o.t.slice(0, 12) + '»');
        if (o.size < 26 && o.t.length > 1) bad.push(s.id + ' صغير ' + Math.round(o.size));
        if (o.c != null && o.c < 3.2) bad.push(s.id + ' تباين ' + o.c.toFixed(1));
      });
    });
    ok(!bad.length, bad.length + ' — ' + bad.slice(0, 6).join(' | '));
  });
  /* واجهة الاختيار تعرض كل الألوان */
  await T('5.1 قائمة الألوان في الإعدادات تعرض ألوان كل عالم بأسمائها', async () => {
    const r = await p.evaluate(() => {
      const o = {};
      for (const wk in WORLDS) {
        lesson.world = wk;
        syncAll();
        o[wk] = [...document.querySelectorAll('#t-palette option')].map(x => x.textContent);
      }
      return o;
    });
    for (const wk in meta.worlds)
      ok(
        r[wk].length === meta.worlds[wk].length && r[wk].includes(P[wk + '/' + meta.worlds[wk].at(-1)].n),
        wk + ': ' + r[wk].join('، ')
      );
  });
  await T('5.2 اختيار لون جديد يغيّر رسم الشريحة ويُحفظ مع الدرس', async () => {
    const r = await p.evaluate(() => {
      lesson.world = 'teens';
      lesson.palette = 'royal';
      syncAll();
      save();
      const s = lesson.slides[0] || newSlide('افتتاحية');
      const c = document.createElement('canvas');
      c.width = 192;
      c.height = 108;
      render(c.getContext('2d'), s, lesson, Infinity, { noWm: true });
      const d = c.getContext('2d').getImageData(5, 60, 1, 1).data;
      return {
        d: [...d],
        v: document.getElementById('t-palette').value,
        saved: JSON.parse(Store.get(lkey(lesson.id)) || '{}').palette
      };
    });
    ok(r.v === 'royal', 'القائمة ' + r.v);
    ok(r.d[2] > r.d[1], 'لون الخلفية ' + r.d);
    ok(r.saved == null || r.saved === 'royal', 'الحفظ ' + r.saved);
  });
  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length;
  const md =
    `# نتائج اختبارات جودة التصميم\n\nنجح ${pass} من ${results.length} — ${Math.round((Date.now() - t0) / 1000)} ث\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? '\n  - ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(require('./lib').results('design'), md);
  console.log('\n' + md);
  process.exit(pass === results.length ? 0 : 1);
})();
