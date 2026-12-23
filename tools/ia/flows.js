// قياس المهام: لكل خطوة عدد الوقفات (عناوين وعناصر تفاعلية ظاهرة) من عنوان الشاشة إلى الهدف، ثم ضغطه.
// تشغيل: node tools/ia/flows.js [out.json]
const { chromium, seed, open } = require('./common');
const fs = require('fs');
/* {t} نص الزر أو محدّد CSS (يبدأ بـ # أو .). type: يكتب بدل أن يضغط. {tab} من شريط التبويب */
const FLOWS = {
  'رسالة اليوم لولي طالب': ['#td-daily', '#p-dlCopy-0'],
  'طالب تعثّر: إعادة درس اليوم': [{ tab: 'studs' }, 'تعثّر الطلاب', 'css:#p-slips input[type=checkbox]', '#p-slipsRep'],
  'ما درس طالب اليوم؟': [{ tab: 'studs' }, 'css:#u-list .item'],
  'مجلس اليوم: خطأ ثم النتيجة ثم مشاركة': ['css:#td-sard .item', '#r-mPlus', '#r-finish', '#r-cardShare'],
  'إسناد خطة لطالب بلا خطة': ['css:#td-plan .item', '#u-assign', 'css:#u-pick .item', '#u-nGo'],
  'أسبوعي: موعد سرد الغد': ['#td-soon', '#r-slotAdd'],
  'أسبوعي: رسالة زوج في المقرأة': [
    { tab: 'studs' },
    'المِقرأة',
    'css:#q-hub .item',
    '#q-goPairs',
    'css:#q-pairs [id$="-c"]'
  ],
  'أسبوعي: غياب مجموعة': [
    { tab: 'studs' },
    'غياب أو إجازة لعدد من الطلاب',
    'css:#u-off input[type=checkbox]',
    '#u-offF-set',
    '#u-offGo'
  ],
  'عند الحاجة: اختبار جديد وطباعته': [
    { tab: 'tools' },
    'الاختبارات',
    'اختبار جديد',
    { type: 'اختبار الحزب ٥٣، ٥ أسئلة', css: '#e-new input[type=text]' },
    'اصنع الاختبار',
    'نزّل PDF'
  ],
  'عند الحاجة: شهادة تقدير': ['ابدأ عملًا جديدًا', 'شهادة تقدير', '#d-goContent', 'تم', '#pngBtn'],
  'عند الحاجة: خطة جديدة': [
    { tab: 'tools' },
    'الخطط والمناهج',
    '#p-newBtn',
    { type: 'مراجعة الحزب ٥٣', css: '#p-new input[type=text]' },
    'أنشئ الخطة'
  ],
  'نادر: نسخة احتياطية': [{ tab: 'more' }, 'النسخ الاحتياطي', 'احفظ نسخة احتياطية الآن']
};
const only = process.env.ONLY; /* جزء من اسم مهمة */
const custom = process.env.FLOWS && require(require('path').resolve(process.env.FLOWS));
(async () => {
  const b = await chromium.launch(),
    out = [];
  for (const [name, steps] of Object.entries(custom || FLOWS)) {
    if (only && !name.includes(only)) continue;
    const p = await open(b);
    await seed(p);
    await p.evaluate(() => App.go('s-home'));
    await p.waitForTimeout(250);
    let acts = 0,
      stops = 0,
      screens = new Set(['s-home']);
    const det = [];
    for (const st of steps) {
      const r = await p.evaluate(async st => {
        const vis = e => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && e.checkVisibility();
        };
        const SEL = 'a[href],button,input:not([type=hidden]),select,textarea,summary,h2,h3,h4';
        const cur = document.getElementById(App.current()),
          scr = cur.closest('.screen, dialog') || cur;
        if (st.tab) {
          document.querySelector('.tabbar [data-tab="' + st.tab + '"]').click();
          await new Promise(r => setTimeout(r, 200));
          return { n: 1, to: App.current(), open: 0 };
        }
        const txt = e => (e.querySelector('b') || e).textContent.replace(/\s+/g, ' ').trim();
        let el,
          sel = st.css || (typeof st === 'string' && (st.startsWith('css:') ? st.slice(4) : st[0] === '#' ? st : ''));
        const all0 = [...scr.querySelectorAll('button,summary')];
        el = sel
          ? [...document.querySelectorAll(sel)].find(e => scr.contains(e))
          : all0.find(e => txt(e) === st) || all0.find(e => txt(e).startsWith(st));
        if (!el) return { err: 'لا يوجد ' + JSON.stringify(st) + ' في ' + scr.id };
        /* الهدف داخل مطويّ: فتحه ضغطة زائدة */
        let opened = 0;
        for (
          let d = el.closest('details:not([open])');
          d && el.tagName !== 'SUMMARY';
          d = el.closest('details:not([open])')
        ) {
          d.open = true;
          opened++;
        }
        const a = document.activeElement,
          all = [...scr.querySelectorAll(SEL)].filter(
            e => vis(e) && !e.matches('.part-h')
          ); /* رأس القسم h2 فيه زر: وقفة واحدة */
        const from = scr.contains(a) && all.includes(a) ? all.indexOf(a) : -1,
          at = all.indexOf(el);
        const n = at > from ? at - from : at + 1;
        if (st.type) {
          el.focus();
          const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
          set.call(el, st.type);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
          el.focus();
          el.click();
        }
        await new Promise(r => setTimeout(r, 450));
        return { n, open: opened, to: App.current() };
      }, st);
      if (r.err) {
        det.push(r.err);
        break;
      }
      acts += 1 + r.open;
      stops += r.n;
      screens.add(r.to);
      det.push((st.tab || st.css || st) + ':' + r.n + '→' + r.to);
    }
    out.push({ name, acts, stops, screens: screens.size, det });
    await p.context().close();
    console.log(name, '| تنشيطات', acts, '| وقفات', stops, '| شاشات', screens.size, '|', det.join(' ، '));
  }
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
  await b.close();
})();
