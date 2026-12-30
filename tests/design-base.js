// بصمة رسم تبويب التصميم: يُفتح التطبيق بتصاميم كثيرة محفوظة بصيغة الإصدار السابق (muin-v1 وmuin-design-v1)،
// وتُحسب بصمة كل صورة في المعاينة، ونص الفحص ووصف الأماكن والمراجعة. الرسم بعد الانتقال إلى React يجب أن يطابقها.
// تشغيل: node tests/design-base.js save   (يحفظ البصمة من البناء الحالي)   |   node tests/design-base.js   (يقارن)
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const { FILE } = require('./lib');
const OUT = path.join(__dirname, 'design-base.json');
const DATE = '١٢ جمادى الآخرة ١٤٤٨ هـ';
const STY = {
  formal: { theme: 'green', tf: 'amiri', bf: 'naskh', decor: 'classic' },
  heritage: { theme: 'maroon', tf: 'ruqaa', bf: 'naskh', decor: 'geometric' },
  calm: { theme: 'blue', tf: 'cairo', bf: 'cairo', decor: 'minimal' },
  kids: { theme: 'kids', tf: 'marhey', bf: 'cairo', decor: 'kids' },
  modern: { theme: 'blue', tf: 'kufi', bf: 'cairo', decor: 'band' },
  ramadan: { theme: 'night', tf: 'amiri', bf: 'naskh', decor: 'ramadan' }
};
const C = {
  certificate: {
    title: 'شهادة تقدير',
    intro: 'يسرّنا أن نمنح هذه الشهادة للطالب',
    names: 'عبدالله محمد',
    body: 'تقديرًا لإتمامه حفظ سورة الملك بإتقان، سائلين الله أن يجعله من أهل القرآن الذين هم أهل الله وخاصّته.'
  },
  card: {
    title: 'أحسنت يا بطل',
    intro: 'إلى الحافظ الصغير',
    names: 'يوسف أحمد',
    body: 'أسعدتنا تلاوتك اليوم، زادك الله نورًا وحفظًا وبرًّا بوالديك.'
  },
  letter: {
    title: 'دعوة لحضور حفل ختام الحلقة',
    intro: 'المكرّم ولي أمر الطالب',
    names: 'سالم خالد',
    body: 'السلام عليكم ورحمة الله وبركاته،\n\nيسرّنا دعوتكم لحضور حفل ختام الحلقة وتكريم الطلاب الحافظين، وذلك يوم الخميس القادم بعد صلاة العصر في المسجد.\n\nحضوركم يسعد أبناءكم ويشجّعهم على المواصلة، جزاكم الله خيرًا.'
  },
  slides: {
    title: 'أحكام النون الساكنة والتنوين',
    slides:
      'الإظهار\nحروفه ستة: الهمزة والهاء والعين والحاء والغين والخاء\nتُنطق النون واضحة دون غنّة زائدة\n\nالإدغام\nحروفه ستة مجموعة في كلمة: يرملون\nيكون بغنّة مع حروف: ينمو\n\nالإقلاب\nحرفه واحد: الباء\nتُقلب النون ميمًا مخفاة بغنّة'
  }
};
const base = (type, extra = {}) =>
  Object.assign(
    {
      type,
      theme: 'green',
      title: '',
      intro: '',
      names: '',
      body: '',
      slides: C.slides.slides,
      date: DATE,
      signer: 'أحمد المعلّم',
      org: 'حلقة النور'
    },
    C[type],
    extra
  );
const look = (style, extra = {}) =>
  Object.assign({ style, ...STY[style], ov: { certificate: {}, card: {}, letter: {}, slides: {} } }, extra);
const S = [];
for (const t of Object.keys(C)) for (const s of Object.keys(STY)) S.push({ n: t + '/' + s, v1: base(t), d: look(s) });
S.push({ n: 'شهادة/أخضر بلا زخرفة', v1: base('certificate'), d: look('formal', { style: null, decor: 'none' }) });
S.push({ n: 'بطاقة/كحلي بزخرفة الأطفال', v1: base('card'), d: look('ramadan', { style: null, decor: 'kids' }) });
S.push({ n: 'شهادة/مرح بشريط', v1: base('certificate'), d: look('kids', { style: null, decor: 'band' }) });
S.push({
  n: 'شهادة/تعديلات',
  v1: base('certificate'),
  d: look('formal', {
    ov: {
      certificate: {
        name: { s: 1.3, dy: -0.02 },
        title: { font: 'ruqaa', color: 'gold' },
        body: { al: 'right' },
        rule: { hidden: true }
      },
      card: {},
      letter: {},
      slides: {}
    }
  })
});
S.push({
  n: 'بطاقة/تعديلات',
  v1: base('card'),
  d: look('kids', {
    ov: { certificate: {}, card: { badge: { s: 0.8 }, signer: { dx: 0.1 }, title: { s: 0.7 } }, letter: {}, slides: {} }
  })
});
S.push({
  n: 'خطاب/تعديلات',
  v1: base('letter'),
  d: look('calm', {
    ov: {
      certificate: {},
      card: {},
      letter: { subject: { color: 'gold', s: 1.2 }, footer: { hidden: true } },
      slides: {}
    }
  })
});
S.push({
  n: 'شرائح/تعديلات',
  v1: base('slides'),
  d: look('modern', {
    ov: {
      certificate: {},
      card: {},
      letter: {},
      slides: { stitle: { al: 'center' }, points: { font: 'kufi', s: 0.9 } }
    }
  })
});
S.push({
  n: 'شهادة/نص طويل',
  v1: base('certificate', {
    body: 'تقديرًا لإتمامه حفظ '.repeat(40),
    names: 'عبدالرحمن بن عبدالعزيز بن محمد بن إبراهيم آل الشيخ المبارك'
  }),
  d: look('formal')
});
S.push({ n: 'خطاب/نص طويل', v1: base('letter', { body: 'فقرة طويلة جدًا '.repeat(150) }), d: look('heritage') });
S.push({
  n: 'شرائح/نقاط كثيرة',
  v1: base('slides', {
    slides:
      'عنوان الشريحة\n' +
      Array.from({ length: 14 }, (_, i) => 'نقطة رقم ' + (i + 1) + ' فيها كلام كثير يمتد على السطر').join('\n')
  }),
  d: look('calm')
});
S.push({ n: 'شهادة/ثلاثة أسماء', v1: base('certificate', { names: 'أحمد\nيوسف\nعمر' }), d: look('heritage') });
S.push({ n: 'بطاقة/اسمان', v1: base('card', { names: 'مريم\nفاطمة' }), d: look('kids') });
S.push({ n: 'شهادة/بلا اسم ولا معلّم', v1: base('certificate', { names: '', signer: '', org: '' }), d: look('calm') });
S.push({ n: 'إصدار قديم/لون أزرق محفوظ', v1: base('certificate', { theme: 'blue' }), d: null });

(async () => {
  const save = process.argv[2] === 'save';
  const want = save ? null : JSON.parse(fs.readFileSync(OUT, 'utf8'));
  const b = await chromium.launch();
  const out = {};
  let bad = 0;
  for (const st of S) {
    const ctx = await b.newContext({ viewport: { width: 1300, height: 1000 } }),
      p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(
      ([v1, d]) => {
        if (!localStorage.getItem('muin-v1') && !localStorage.getItem('muin.store')) {
          localStorage.setItem('muin-v1', v1);
          if (d) localStorage.setItem('muin-design-v1', d);
        }
      },
      [JSON.stringify(st.v1), st.d ? JSON.stringify(st.d) : null]
    );
    await p.goto(FILE);
    await p.waitForSelector('body[data-ready]', { timeout: 30000 });
    await p.evaluate(() => App.go('d-hub'));
    await p.waitForTimeout(1500);
    const r = await p.evaluate(async () => {
      const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
      const cv = [...document.querySelectorAll('#gal canvas')];
      const h = [];
      for (const c of cv)
        h.push(
          c.width +
            'x' +
            c.height +
            ':' +
            hex(
              await crypto.subtle.digest('SHA-1', c.getContext('2d').getImageData(0, 0, c.width, c.height).data)
            ).slice(0, 16)
        );
      const said = async id => {
        document.getElementById('status').textContent = '';
        document.getElementById(id).click();
        await new Promise(r => setTimeout(r, 300));
        return document.getElementById('status').textContent;
      };
      const eye = async id => {
        document.getElementById(id).click();
        await new Promise(r => setTimeout(r, 900));
        return document.getElementById('eyeOut').textContent;
      };
      return {
        h,
        alt: cv.map(c => c.getAttribute('aria-label')),
        warn: document.getElementById('warn').textContent,
        sum: await said('sumBtn'),
        check: await eye('checkBtn'),
        layout: await eye('layoutBtn')
      };
    });
    if (errs.length) r.errors = errs;
    out[st.n] = r;
    if (!save) {
      const w = want[st.n],
        diff = [];
      for (const k of ['h', 'alt', 'warn', 'sum', 'check', 'layout', 'errors'])
        if (JSON.stringify(w && w[k]) !== JSON.stringify(r[k])) diff.push(k);
      if (diff.length) {
        bad++;
        console.log('✗', st.n, diff.join(','), diff.includes('h') ? '' : '');
        for (const k of diff)
          console.log(
            '   ',
            k,
            'كان:',
            JSON.stringify(w && w[k]).slice(0, 300),
            '\n     صار:',
            JSON.stringify(r[k]).slice(0, 300)
          );
      }
    }
    await ctx.close();
  }
  await b.close();
  if (save) {
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    console.log('حُفظت بصمة ' + S.length + ' تصميمًا');
  } else {
    console.log(bad ? bad + ' من ' + S.length + ' لا تطابق' : 'كل التصاميم (' + S.length + ') تطابق البصمة');
    process.exit(bad ? 1 : 0);
  }
})();
