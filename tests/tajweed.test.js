// اختبارات استوديو دروس التجويد — تشغيل: npm run build && node tests/run.js
// تحتاج playwright (مثبّت مسبقًا) و ffprobe لفحص الفيديو
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process');
const JSZip = require('../node_modules/jszip');
const { wrap, FILE, external } = require('./lib');
const ROOT = path.resolve(__dirname, '..'),
  FX = path.join(__dirname, '.fixtures');
fs.mkdirSync(FX, { recursive: true });
// ملفات صوتية للاختبار
function wav(name, sec, freq = 440, rate = 44100, amp = 12000) {
  const n = Math.round(sec * rate),
    b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVE', 8);
  b.write('fmt ', 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((i * 2 * Math.PI * freq) / rate) * amp), 44 + i * 2);
  const f = path.join(FX, name);
  fs.writeFileSync(f, b);
  return f;
}
const A1 = wav('1.wav', 1.0, 440),
  A2 = wav('2.wav', 1.5, 550),
  A10 = wav('10.wav', 2.0, 660),
  AAR = wav('تلاوة ٣.wav', 1.2, 330),
  AAR2 = wav('تلاوة ١٢.wav', 0.8, 300);
const BAD = path.join(FX, 'bad.mp3');
fs.writeFileSync(BAD, 'not audio at all');
const PNG = path.join(FX, 'pic.png');
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=red:s=64x48', '-frames:v', '1', PNG]);
const BADIMG = path.join(FX, 'badimg.png');
fs.writeFileSync(BADIMG, 'not an image');
const MOCK = `window.__m={saved:[],dl:true};window.claude={use:async n=>{await new Promise(r=>setTimeout(r,30));if(n==='downloads')return window.__m.dl?{save:async({filename,data})=>{const u=new Uint8Array(await data.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));window.__m.saved.push({filename,b64:btoa(s)});return{status:'saved'}}}:null;return null}};`;
const results = [];
let browser;
const t0 = Date.now();
async function page(o = {}) {
  const ctx =
    o.ctx ||
    (await browser.newContext({
      viewport: o.vp || { width: 1300, height: 1000 },
      colorScheme: o.dark ? 'dark' : 'light',
      acceptDownloads: true
    }));
  const p = await ctx.newPage();
  p.errors = [];
  p.net = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error') p.errors.push('console: ' + m.text());
  });
  await p.route(external, r => {
    p.net.push(r.request().url());
    r.abort();
  });
  await p.addInitScript(
    `window.__ann=[];document.addEventListener('DOMContentLoaded',()=>{const s=document.getElementById('status');new MutationObserver(()=>{if(s.textContent)__ann.push(s.textContent)}).observe(s,{childList:true,characterData:true,subtree:true})})`
  );
  if (o.mock) await p.addInitScript(o.mock === true ? MOCK : o.mock);
  await p.goto(o.url || FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 30000 });
  return wrap(p, true);
}
async function T(name, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(x => name.startsWith(x))) return;
  const s = Date.now();
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push([
      '❌',
      name,
      String(e.message || e)
        .split('\n')[0]
        .slice(0, 300)
    ]);
  }
  /* لا صفحة مشتركة بين اختبارين. وكانت تبقى كلها مفتوحة حتى تنفد الذاكرة وينهار المتصفح */
  for (const c of browser.contexts()) await c.close().catch(() => {});
  process.stdout.write('.');
}
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
const status = p => p.textContent('#status');
const heard = (p, re) => p.evaluate(s => __ann.some(a => new RegExp(s).test(a)), re.source);
async function waitStatus(p, re, ms = 20000) {
  const e = Date.now() + ms;
  let s;
  while (Date.now() < e) {
    s = await status(p);
    if (re.test(s)) return s;
    await p.waitForTimeout(100);
  }
  throw new Error('لم يظهر الإعلان ' + re + ' — آخر إعلان: ' + s);
}
async function download(p, sel, ms = 60000) {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: ms }), p.click(sel)]);
  return { name: d.suggestedFilename(), buf: fs.readFileSync(await d.path()) };
}
const setLesson = (p, l) =>
  p.evaluate(l => {
    lesson = normalize(l);
    cur = 0;
    save();
    syncAll();
  }, l);
const sl = (layout, vals = {}, x = {}) => Object.assign({ layout, vals }, x);
const axe = async p => {
  await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
  return p.evaluate(async () =>
    (await axe.run()).violations
      .filter(v => ['serious', 'critical'].includes(v.impact))
      .map(v => v.id + ':' + v.nodes.length + ' ' + v.nodes[0].target)
  );
};
const FULL = {
  title: 'عنوان',
  sub: 'سطر فرعي',
  body: 'السطر الأول\nالسطر الثاني\nالسطر الثالث',
  caption: 'جملة توضيح',
  letters: 'ء هـ ع ح غ خ',
  verse: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ',
  source: 'سورة الكوثر',
  hint: 'تلميح',
  question: 'ما حكم النون؟',
  opta: 'إظهار',
  optb: 'إدغام',
  optc: 'إقلاب',
  optd: 'إخفاء',
  ans: '2',
  h1: 'الأول',
  b1: 'نص',
  h2: 'الثاني',
  b2: 'نص',
  h3: 'الثالث',
  b3: 'نص',
  ex1: 'مَنْ آمَنَ',
  ex2: 'مِنْ هَادٍ',
  ex3: 'يَنْأَوْنَ',
  l1: 'أ\nب',
  l2: 'ج\nد',
  audio: 'استمع',
  timer: '٣٠ ثانية',
  student: 'أحمد',
  portion: 'سورة الفاتحة',
  table: 'الحكم|الحروف\nإظهار|ء هـ',
  matn: 'شطر أول * شطر ثانٍ\nشطر ثالث * شطر رابع',
  front: 'ما حروف الإظهار؟',
  back: 'ء هـ ع ح غ خ',
  target: 'الكوثر، اعطيناك',
  rule: 'إظهار',
  order: 'أول\nثانٍ\nثالث',
  l2m: '١\n٢',
  clues: 'تلميح أول\nتلميح ثانٍ',
  parts: 'بِسْمِ اللَّهِ\nالرَّحْمَٰنِ الرَّحِيمِ',
  stmts: 'عبارة أولى | صح\nعبارة ثانية | خطأ',
  qa: 'سؤال أول | جواب\nسؤال ثانٍ | جواب',
  word: 'مَنْ آمَنَ',
  items: 'أ | ١\nب | ٢\nج | ١',
  g1: 'الأولى',
  g2: 'الثانية',
  reply: 'الجواب',
  wrong: 'عبارة خاطئة',
  right: 'عبارة صحيحة',
  versegap: 'إِنَّا أَعْطَيْنَاكَ ___',
  root: 'الأصل',
  branches: 'فرع | توضيح\nفرع ثانٍ',
  defs: 'مصطلح | تعريف\nمصطلح | تعريف',
  cards: 'عنوان | نص\nعنوان | نص',
  lugha: 'لغة',
  istilah: 'اصطلاح',
  big: '٦'
};
function probe(buf, ext) {
  const f = path.join(FX, 'out.' + ext);
  fs.writeFileSync(f, buf);
  return JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f]).toString()
  );
}
function frameAt(buf, ext, t) {
  const f = path.join(FX, 'fr.' + ext);
  fs.writeFileSync(f, buf);
  const o = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-ss',
    String(t),
    '-i',
    f,
    '-frames:v',
    '1',
    '-vf',
    'scale=64:36',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-'
  ]);
  return o;
}

(async () => {
  browser = await chromium.launch({
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required'
    ]
  });
  // ---------- ١. الاستقلال والتحميل
  await T('1.1 الأداة تفتح دون أخطاء وفيها درس تجريبي', async () => {
    const p = await page();
    ok(!p.errors.length, p.errors.join('|'));
    ok((await p.$$eval('#slides li', l => l.length)) === 5, 'عدد الشرائح');
  });
  await T('1.2 لا تطلب أي شيء من الإنترنت (تعمل دون اتصال)', async () => {
    const p = await page();
    await p.click('#descBtn');
    await p.waitForTimeout(300);
    ok(!p.net.length, 'طلبات خارجية: ' + p.net.join(' '));
  });
  await T('1.3 الصفحة وتنسيقها لا يشيران إلى أي مصدر خارجي', async () => {
    const A = ROOT + '/site/assets';
    const h = [
      ROOT + '/site/index.html',
      ...fs
        .readdirSync(A)
        .filter(f => /\.css$/.test(f))
        .map(f => A + '/' + f)
    ]
      .map(f => fs.readFileSync(f, 'utf8'))
      .join('\n');
    const bad = h.match(/(src|href)\s*=\s*["']https?:|url\(\s*["']?https?:|@import/gi);
    ok(!bad, 'مراجع خارجية: ' + (bad || []).slice(0, 3).join(' '));
  });
  await T('1.4 الخطوط مضمّنة ومحمّلة (الرسم لا يعتمد على خطوط الجهاز)', async () => {
    const p = await page();
    const r = await p.evaluate(() =>
      ['Amiri Quran', 'Baloo Bhaijaan 2', 'Lalezar', 'Cairo', 'Readex Pro'].filter(
        f => !document.fonts.check(`400 40px "${f}"`, 'بسم')
      )
    );
    ok(!r.length, 'غير محمّلة: ' + r);
  });
  await T('1.5 تعمل دون خدمات Claude ومعها', async () => {
    const p = await page({ mock: true });
    ok(!p.errors.length, p.errors.join('|'));
  });
  await T('1.6 اللغة عربية والاتجاه من اليمين', async () => {
    const p = await page();
    ok(await p.evaluate(() => document.documentElement.lang === 'ar' && document.dir === 'rtl'), 'lang/dir');
  });
  // ---------- ٢. سهولة الوصول
  await T('2.1 فحص axe: لا مخالفات جسيمة (نهاري)', async () => {
    const p = await page();
    const r = await axe(p);
    ok(!r.length, r.join(', '));
  });
  await T('2.2 فحص axe: لا مخالفات جسيمة (ليلي)', async () => {
    const p = await page({ dark: 1 });
    const r = await axe(p);
    ok(!r.length, r.join(', '));
  });
  await T('2.3 فحص axe بعد فتح كل الأقسام وعلى نمط فيه صورة', async () => {
    const p = await page();
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => (d.open = true)));
    await p.selectOption('#layout', 'صورة وشرح');
    const r = await axe(p);
    ok(!r.length, r.join(', '));
  });
  await T('2.4 لكل حقل اسم مقروء مطابق لحقول النمط', async () => {
    const p = await page();
    for (const k of ['اختبار سريع', 'وصّل بين العمودين', 'جدول', 'متن للحفظ']) {
      await p.selectOption('#layout', k);
      const r = await p.evaluate(k => {
        const f = fieldsOf(k).filter(x => x !== 'pic');
        const got = [...document.querySelectorAll('#t-fields input,#t-fields textarea')].map(
          i => i.labels[0] && i.labels[0].textContent
        );
        return { f: f.map(x => LBL[x]), got };
      }, k);
      ok(JSON.stringify(r.f) === JSON.stringify(r.got), k + ': ' + r.got);
    }
  });
  await T('2.5 المعاينة لها وصف نصي يذكر المحتوى', async () => {
    const p = await page();
    await p.click('#slides li:nth-child(4) button');
    await p.waitForTimeout(300);
    const l = await p.getAttribute('#cv', 'aria-label');
    ok(/اختبار سريع/.test(l) && /إظهار/.test(l) && /مَنْ آمَنَ/.test(l), l);
  });
  await T('2.6 اختيار شريحة يُعلَن، والاختصار Alt+PageDown ينتقل', async () => {
    const p = await page();
    await p.click('#slides li:nth-child(2) button');
    await waitStatus(p, /الشريحة ٢ من ٥/);
    await p.keyboard.press('Alt+PageDown');
    await waitStatus(p, /الشريحة ٣ من ٥/);
    ok((await p.getAttribute('#slides li:nth-child(3) button', 'aria-current')) === 'true', 'aria-current');
  });
  await T('2.7 لوحة المفاتيح تصل إلى أزرار كل شاشة', async () => {
    const p = await page();
    const need = {
      't-hub': ['t-playAll', 't-slides', 't-add-h'],
      't-slide': ['t-layout', 't-audioPick', 't-recBtn', 't-descBtn', 't-nextSlide'],
      't-bulk': ['t-bulkPick'],
      't-export': ['t-vidBtn', 't-pptBtn'],
      't-file': ['t-saveProj', 't-openPick', 't-txtIn']
    };
    const miss = [];
    for (const [sc, ids] of Object.entries(need)) {
      await p.evaluate(s => App.go(s), sc);
      const seen = new Set();
      for (let i = 0; i < 70; i++) {
        await p.keyboard.press('Tab');
        seen.add(
          await p.evaluate(() => {
            const a = document.activeElement;
            return a.id || (a.classList.contains('fab') ? 'fab' : a.closest('ol') && a.closest('ol').id) || '';
          })
        );
      }
      ids.forEach(x => {
        if (!seen.has(x)) miss.push(sc + ':' + x);
      });
    }
    ok(!miss.length, 'لم يصل إلى: ' + miss);
  });
  await T('2.8 «صف الشريحة» يذكر الخطوات والمدة والفحص', async () => {
    const p = await page();
    await p.click('#slides li:nth-child(4) button');
    await p.click('#descBtn');
    const s = await waitStatus(p, /الفحص/);
    ok(/خطوات الإظهار: ٢/.test(s) && /مدتها في الفيديو/.test(s), s);
  });
  await T('2.9 الجوال: لا تمرير أفقي والأزرار بحجم مناسب للمس', async () => {
    const p = await page({ vp: { width: 390, height: 800 } });
    const r = await p.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      small: [...document.querySelectorAll('button')]
        .filter(b => b.offsetParent && b.getBoundingClientRect().height < 44)
        .map(b => b.textContent)
    }));
    ok(r.sw <= 391, 'عرض ' + r.sw);
    ok(!r.small.length, 'صغيرة: ' + r.small);
  });
  // ---------- ٣. الأنماط والعوالم
  await T('3.1 كل الأنماط (٦٤) في كل العوالم والألوان (٢١ لونًا) تُرسم دون خطأ أو تحذير', async () => {
    const p = await page();
    const r = await p.evaluate(FULL => {
      const out = [];
      let n = 0;
      for (const wk in WORLDS)
        for (const pal in WORLDS[wk].pal)
          for (const k of LAYOUTS) {
            const s = newSlide(k, FULL);
            const c = document.createElement('canvas');
            c.width = 960;
            c.height = 540;
            try {
              const w = [];
              for (let st = 0; st <= plan(s).steps; st++)
                w.push(
                  ...render(c.getContext('2d'), s, { world: wk, palette: pal, slides: [s] }, st, {}).warn.filter(
                    m => !/صورة|المقطع|مقطع الفيديو/.test(m)
                  )
                );
              if (w.length) out.push(wk + '/' + pal + '/' + k + ': ' + w);
            } catch (e) {
              out.push(wk + '/' + k + ' خطأ ' + e.message);
            }
            n++;
          }
      return { out, n, L: LAYOUTS.length };
    }, FULL);
    ok(r.L === 64, 'عدد الأنماط ' + r.L);
    ok(!r.out.length, r.out.slice(0, 4).join(' | '));
    ok(r.n === 64 * 21, 'n ' + r.n);
  });
  await T('3.2 كل نمط يرسم محتواه فعلًا (ليست شريحة فارغة)', async () => {
    const p = await page();
    const r = await p.evaluate(FULL => {
      const bad = [];
      for (const k of LAYOUTS) {
        if (k === 'فيديو بملء الشاشة') continue;
        /* لا نص فيه، ورسم الفيديو يفحصه ١٤.٢ */ const L1 = { world: 'buds', palette: 'sky' };
        const a = document.createElement('canvas'),
          b = document.createElement('canvas');
        a.width = b.width = 480;
        a.height = b.height = 270;
        const s1 = newSlide(k, FULL),
          s0 = newSlide(k, {});
        Object.keys(s0.vals).forEach(f => (s0.vals[f] = ''));
        L1.slides = [s1];
        render(a.getContext('2d'), s1, L1, Infinity, {});
        L1.slides = [s0];
        render(b.getContext('2d'), s0, L1, Infinity, {});
        const d1 = a.getContext('2d').getImageData(0, 0, 480, 270).data,
          d0 = b.getContext('2d').getImageData(0, 0, 480, 270).data;
        let diff = 0;
        for (let i = 0; i < d1.length; i += 4)
          if (Math.abs(d1[i] - d0[i]) + Math.abs(d1[i + 1] - d0[i + 1]) + Math.abs(d1[i + 2] - d0[i + 2]) > 60) diff++;
        if (diff < 300) bad.push(k + ':' + diff);
      }
      return bad;
    }, FULL);
    ok(!r.length, r.join(', '));
  });
  await T('3.3 تباين الألوان كافٍ للقراءة في كل الألوان', async () => {
    const { WORLDS: Wd, contrast, onBg, headColor, mix } = require(ROOT + '/src/tj-render.js');
    const bad = [];
    for (const wk in Wd)
      for (const k in Wd[wk].pal) {
        const p = Wd[wk].pal[k];
        const chk = (a, b, min, n) => {
          const c = contrast(a, b);
          if (c < min) bad.push(`${wk}/${k} ${n} ${c.toFixed(2)}`);
        };
        chk(p.ink, p.card, 4.5, 'النص على البطاقة');
        chk(onBg(p), p.bg1, 4.5, 'النص على الخلفية1');
        chk(onBg(p), p.bg2, 4.5, 'النص على الخلفية2');
        chk(p.on, p.main, 4.5, 'النص على اللون الرئيس');
        chk(p.soft, p.card, 4.5, 'النص الثانوي');
        const tc = wk === 'buds' ? [p.on, p.main] : wk === 'teens' ? [p.acc, p.bg1] : [p.tt, p.bg1];
        chk(tc[0], tc[1], 3, 'العنوان');
        if (wk !== 'buds') chk(tc[0], p.bg2, 3, 'العنوان2');
        chk(p.ink, p.acc2, 3, 'التوصيل');
        chk(headColor(p), p.card, 3, 'العناوين على البطاقة');
        chk(
          headColor(p),
          wk === 'buds'
            ? mix(p.acc, '#FFFFFF', 0.82)
            : wk === 'teens'
              ? mix(p.acc, '#FFFFFF', 0.8)
              : mix(p.acc, p.card, 0.88),
          3,
          'العناوين على البطاقة الملونة'
        );
      }
    ok(!bad.length, bad.join(' | '));
  });
  await T('3.4 النص الطويل جدًا يُصغَّر ثم يُختصر مع تنبيه، ولا يخرج عن مساحته', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const s = newSlide('افتتاحية', { title: 'عنوان', body: 'كلمة '.repeat(400) });
      const c = document.createElement('canvas');
      c.width = 1920;
      c.height = 1080;
      const x = render(c.getContext('2d'), s, { world: 'youth', palette: 'sand', slides: [s] }, Infinity, {});
      return { w: x.warn, r: x.recs.find(o => o.f === 'body') };
    });
    ok(
      r.w.some(m => /أطول من مساحته/.test(m)),
      'لا تنبيه'
    );
    ok(r.r.cut && r.r.size < 84, 'لم يُصغَّر');
  });
  await T('3.5 النص القصير لا يُنبَّه عليه', async () => {
    const p = await page();
    await p.click('#slides li:nth-child(2) button');
    await p.click('#descBtn');
    ok(/الفحص سليم/.test(await waitStatus(p, /الفحص/)), '');
  });
  await T('3.6 خطوات الإظهار: قائمة ٣ أسطر = ٣، اختبار بإجابة = ٢، بلا إجابة = ١، دون إظهار = ٠', async () => {
    const p = await page();
    const r = await p.evaluate(() =>
      [
        plan(newSlide('أهداف الدرس', { body: 'أ\nب\nج' })).steps,
        plan(newSlide('اختبار سريع', { opta: 'أ', optb: 'ب', ans: '1' })).steps,
        plan(newSlide('اختبار سريع', { opta: 'أ' })).steps,
        plan(Object.assign(newSlide('أهداف الدرس', { body: 'أ\nب' }), { reveal: false })).steps
      ].join(',')
    );
    ok(r === '3,2,1,0', r);
  });
  await T('3.7 الإجابة تُفهم برقمها (1 أو ٢) أو حرفها (ب) أو نصها', async () => {
    const p = await page();
    const r = await p.evaluate(() =>
      ['1', '٢', 'ب', 'إقلاب', 'خطأ']
        .map(a =>
          ansIndex(newSlide('اختبار سريع', { opta: 'إظهار', optb: 'إدغام', optc: 'إقلاب', optd: 'إخفاء', ans: a }), 4)
        )
        .join(',')
    );
    ok(r === '0,1,1,2,-1', r);
  });
  await T('3.8 إجابة لا تطابق خيارًا تظهر في الفحص', async () => {
    const p = await page();
    await p.click('#slides li:nth-child(4) button');
    await p.fill('#f_ans', 'شيء آخر');
    await p.click('#descBtn');
    ok(/لا تطابق/.test(await waitStatus(p, /الفحص/)), '');
  });
  await T('3.9 الخطوة صفر تُخفي البنود، والخطوة الأخيرة تُظهرها', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const s = newSlide('أهداف الدرس', {
        title: 'أهداف',
        body: 'السطر الأول الطويل\nالسطر الثاني الطويل\nالسطر الثالث'
      });
      const L1 = { world: 'buds', palette: 'sky', slides: [s] };
      const px = k => {
        const c = document.createElement('canvas');
        c.width = 480;
        c.height = 270;
        render(c.getContext('2d'), s, L1, k, {});
        return c.getContext('2d').getImageData(60, 70, 370, 180).data;
      };
      const a = px(0),
        b = px(3),
        c = px(1);
      let d1 = 0,
        d2 = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) > 60) d1++;
        if (Math.abs(c[i] - b[i]) > 60) d2++;
      }
      return [d1, d2];
    });
    ok(r[0] > r[1] && r[1] > 0, r);
  });
  await T('3.10 أزرار الخطوة التالية والسابقة تُعلن ما يظهر', async () => {
    const p = await page();
    await p.click('#slides li:nth-child(4) button');
    await p.click('#stepNext');
    await waitStatus(p, /الخطوة ٠ من ٢/);
    await p.click('#stepNext');
    await waitStatus(p, /الخيارات/);
    await p.click('#stepNext');
    await waitStatus(p, /الإجابة الصحيحة/);
  });
  await T('3.11 تغيير العالم والألوان يغيّر التصميم ويُعلن', async () => {
    const p = await page();
    const a = await p.evaluate(() => cv.toDataURL());
    await p.check('input[name=world][value=teens]');
    await waitStatus(p, /الفتيان/);
    await p.waitForTimeout(200);
    const b = await p.evaluate(() => cv.toDataURL());
    ok(a !== b, 'لم يتغير');
    const np = await p.$$eval('#palette option', o => o.length);
    ok(np === 7 && np === (await p.evaluate(() => Object.keys(WORLDS.teens.pal).length)), 'ألوان ' + np);
  });
  // ---------- ٤. إدارة الشرائح
  await T('4.1 إضافة شريحة من قائمة الأنماط بعد الحالية وفتح تحريرها', async () => {
    const p = await page();
    await p.evaluate(() => App.go('t-add'));
    await p.click('#t-addList [data-layout="سؤال"]');
    ok((await p.$$eval('#slides li', l => l.length)) === 6, 'العدد');
    await waitStatus(p, /أضيفت الشريحة ٢ من ٦: سؤال/);
    ok((await p.evaluate(() => App.current())) === 't-slide', 'لم تُفتح الشريحة');
    ok((await p.textContent('#screen-title')) === 'الشريحة ٢ من ٦', await p.textContent('#screen-title'));
  });
  await T('4.2 النسخ والنقل والحذف والتراجع', async () => {
    const p = await page();
    await p.click('#dupBtn');
    ok((await p.$$eval('#slides li', l => l.length)) === 6, 'نسخ');
    await p.click('#downBtn');
    await waitStatus(p, /صارت الشريحة ٣ من ٦/);
    await p.click('#delBtn');
    ok((await p.$$eval('#slides li', l => l.length)) === 5, 'حذف');
    await p.click('#undoBtn');
    ok((await p.$$eval('#slides li', l => l.length)) === 6, 'تراجع');
  });
  await T('4.3 تغيير النمط يحتفظ بالحقول المشتركة ويعلن الحقول الفارغة', async () => {
    const p = await page();
    await p.click('#slides li:nth-child(2) button');
    await p.selectOption('#layout', 'فائدة وتنبيه');
    const s = await waitStatus(p, /النمط: فائدة/);
    ok(/الإظهار/.test(await p.inputValue('#f_title')), 'العنوان ضاع');
    ok(/الحقول/.test(s), s);
  });
  await T('4.4 العمل يُحفظ تلقائيًا ويبقى بعد إعادة الفتح', async () => {
    const ctx = await browser.newContext();
    const p = await page({ ctx });
    await p.fill('#lname', 'درس الإدغام');
    await p.fill('#f_title', 'عنوان محفوظ');
    await p.waitForTimeout(600);
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok((await p.inputValue('#lname')) === 'درس الإدغام', 'الاسم');
    ok((await p.inputValue('#f_title')) === 'عنوان محفوظ', 'العنوان');
  });
  await T('4.5 تعديل حقل يحدّث المعاينة واسم الشريحة في القائمة', async () => {
    const p = await page();
    const a = await p.evaluate(() => cv.toDataURL());
    await p.fill('#f_title', 'عنوان جديد تمامًا');
    await p.waitForTimeout(700);
    ok(a !== (await p.evaluate(() => cv.toDataURL())), 'المعاينة');
    ok(/عنوان جديد تمام/.test(await p.textContent('#slides li:nth-child(1)')), 'القائمة');
  });
  await T('4.7 صورة تالفة تُرفض بإعلان واضح', async () => {
    const p = await page();
    await p.selectOption('#layout', 'صورة وشرح');
    await p.setInputFiles('#picFile', BADIMG);
    await waitStatus(p, /ليس صورة|تعذّرت قراءة الصورة/);
    ok(await p.evaluate(() => !lesson.slides[0].img), '');
  });
  await T('4.6 إضافة صورة لنمط «صورة وشرح» تظهر وتُعلن', async () => {
    const p = await page();
    await p.selectOption('#layout', 'صورة وشرح');
    await p.setInputFiles('#picFile', PNG);
    await waitStatus(p, /أضيفت الصورة/);
    await p.click('#descBtn');
    ok(/فيها صورة: pic.png/.test(await waitStatus(p, /الفحص/)), await status(p));
  });
  // ---------- ٥. التسجيلات
  await T('5.1 إرفاق تسجيل لشريحة يُعلن مدته ويظهر في القائمة', async () => {
    const p = await page();
    await p.setInputFiles('#audioFile', A2);
    const s = await waitStatus(p, /أُرفق التسجيل/);
    ok(/2.wav/.test(s) && /ثانيتان|ثانية/.test(s), s);
    ok(/مسجّلة/.test(await p.textContent('#slides li:nth-child(1)')), 'القائمة');
  });
  await T('5.2 الإرفاق دفعة واحدة يرتّب الملفات ترتيبًا طبيعيًا (١، ٢، ١٠)', async () => {
    const p = await page();
    await p.setInputFiles('#bulkFile', [A10, A1, A2]);
    const s = await waitStatus(p, /أُرفق/);
    const r = await p.evaluate(() =>
      lesson.slides
        .slice(0, 3)
        .map(s => s.audio && s.audio.name)
        .join(',')
    );
    ok(r === '1.wav,2.wav,10.wav', r + ' | ' + s);
  });
  await T('5.3 الترتيب يعمل مع الأرقام العربية وبداية من شريحة محددة', async () => {
    const p = await page();
    await p.fill('#bulkFrom', '3');
    await p.setInputFiles('#bulkFile', [AAR2, AAR]);
    await waitStatus(p, /أُرفق/);
    const r = await p.evaluate(() => lesson.slides.map(s => (s.audio ? s.audio.name : '-')).join(','));
    ok(r === '-,-,تلاوة ٣.wav,تلاوة ١٢.wav,-', r);
  });
  await T('5.4 ملفات أكثر من الشرائح: يُعلَن ما لم يُرفق', async () => {
    const p = await page();
    await p.fill('#bulkFrom', '5');
    await p.setInputFiles('#bulkFile', [A1, A2]);
    ok(/لا توجد شريحة له/.test(await waitStatus(p, /أُرفق/)), '');
  });
  await T('5.5 ملف صوتي تالف يُعلَن خطؤه ولا يُرفق', async () => {
    const p = await page();
    await p.setInputFiles('#audioFile', BAD);
    await waitStatus(p, /تعذّرت قراءة/);
    ok(await p.evaluate(() => !lesson.slides[0].audio), 'أُرفق');
  });
  await T('5.6 مدة الشريحة = التسجيل + هامش، ومدة الدرس تتحدث', async () => {
    const p = await page();
    await p.setInputFiles('#audioFile', A10);
    await waitStatus(p, /أُرفق/);
    const d = await p.evaluate(() => timeline()[0].dur);
    ok(Math.abs(d - 3.3) < 0.05, d);
    ok(/مسجّلة/.test(await p.textContent('#lessonInfo')), '');
  });
  await T('5.7 التسجيل من الميكروفون (في المتصفح العادي)', async () => {
    const p = await page();
    await p.click('#recBtn');
    await waitStatus(p, /بدأ التسجيل/);
    await p.waitForTimeout(1600);
    await p.click('#recBtn');
    const s = await waitStatus(p, /حُفظ التسجيل|تعذّر/);
    ok(/حُفظ/.test(s), s);
    ok(await p.evaluate(() => lesson.slides[0].audio.dur > 1), 'مدة');
  });
  await T('5.8 عند منع الميكروفون تظهر رسالة بديلة واضحة', async () => {
    const p = await page({
      mock: 'Object.defineProperty(navigator,"mediaDevices",{value:{getUserMedia:()=>Promise.reject(new Error("denied"))}})'
    });
    await p.click('#recBtn');
    ok(/سجّل بجوالك ثم أرفق الملف/.test(await waitStatus(p, /الميكروفون|غير متاح/)), '');
  });
  await T('5.9 التسجيلات تبقى بعد إعادة فتح الأداة', async () => {
    const ctx = await browser.newContext();
    const p = await page({ ctx });
    await p.setInputFiles('#audioFile', A1);
    await waitStatus(p, /أُرفق/);
    await p.waitForTimeout(500);
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok(await p.evaluate(async () => !!(await DB.get(lesson.slides[0].audio.id))), 'ضاع التسجيل');
    ok(!(await p.isDisabled('#playBtn')), 'زر الاستماع');
  });
  await T('5.10 حذف التسجيل', async () => {
    const p = await page();
    await p.setInputFiles('#audioFile', A1);
    await waitStatus(p, /أُرفق/);
    await p.click('#rmAudio');
    await waitStatus(p, /حُذف التسجيل/);
    ok(await p.isDisabled('#playBtn'), '');
  });
  await T('5.11 الاستماع يشغّل ويوقف', async () => {
    const p = await page();
    await p.setInputFiles('#audioFile', A10);
    await waitStatus(p, /أُرفق/);
    await p.click('#playBtn');
    await p.waitForTimeout(300);
    ok((await p.textContent('#playBtn')) === 'أوقف الاستماع', '');
    await p.click('#playBtn');
    ok((await p.textContent('#playBtn')) === 'استمع', '');
  });
  await T('5.12 أوقات الظهور اليدوية تُحترم', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      lesson.slides = [Object.assign(newSlide('أهداف الدرس', { body: 'أ\nب\nج' }), { cues: '١، ٢٫٥، 4', dur: '8' })];
      return timeline()[0].times.join(',');
    });
    ok(r === '1,2.5,4', r);
  });
  // ---------- ٦. الفيديو
  const vidLesson = {
    name: 'اختبار',
    world: 'teens',
    palette: 'night',
    defDur: 2,
    slides: [
      sl('غلاف الدرس', { title: 'غلاف', sub: 'فرعي' }),
      sl('أهداف الدرس', { title: 'أهداف', body: 'أ\nب' }),
      sl('اختبار سريع', { question: 'سؤال؟', opta: '١', optb: '٢', optc: '٣', optd: '٤', ans: '2' })
    ]
  };
  await T('6.1 تصدير فيديو بالصوت: الملف سليم ومدته صحيحة وفيه صوت وصورة', async () => {
    const p = await page();
    await setLesson(p, vidLesson);
    await p.click('#slides li:nth-child(2) button');
    await p.setInputFiles('#audioFile', A10);
    await waitStatus(p, /أُرفق/);
    const T0 = await p.evaluate(() => total(timeline()));
    const d = await download(p, '#vidBtn', 120000);
    const s = await waitStatus(p, /تم حفظ الفيديو|تعذّر/, 60000);
    ok(/تم حفظ/.test(s), s);
    const pr = probe(d.buf, d.name.split('.').pop());
    const v = pr.streams.find(x => x.codec_type === 'video'),
      a = pr.streams.find(x => x.codec_type === 'audio');
    ok(v && v.width === 1280 && v.height === 720, 'صورة ' + JSON.stringify(v && [v.width, v.height]));
    ok(a, 'لا صوت');
    ok(Math.abs(+pr.format.duration - T0) < 0.4, 'المدة ' + pr.format.duration + ' والمتوقع ' + T0);
    results.push([
      'ℹ️',
      '   صيغة الفيديو في متصفح الاختبار: ' + d.name.split('.').pop() + ' (' + v.codec_name + ' + ' + a.codec_name + ')'
    ]);
  });
  await T('6.2 تصدير MP4 (H.264) يعمل ويقرؤه ffprobe', async () => {
    const p = await page({ mock: 'window.__forceFmt="mp4"' });
    await setLesson(p, vidLesson);
    await p.setInputFiles('#audioFile', A1);
    await waitStatus(p, /أُرفق/);
    const d = await download(p, '#vidBtn', 120000);
    ok(d.name.endsWith('.mp4'), d.name);
    const pr = probe(d.buf, 'mp4');
    ok(
      pr.streams.some(x => x.codec_name === 'h264'),
      'ليس h264'
    );
    ok(
      pr.streams.some(x => x.codec_type === 'audio'),
      'بلا صوت'
    );
  });
  await T('6.3 فيديو لدرس بلا تسجيلات (صورة فقط) بمدة الشرائح الافتراضية', async () => {
    const p = await page();
    await setLesson(p, vidLesson);
    const d = await download(p, '#vidBtn', 120000);
    const pr = probe(d.buf, d.name.split('.').pop());
    const T = await p.evaluate(() => total(timeline()));
    ok(Math.abs(T - 11) < 0.01, 'المدة المحسوبة ' + T);
    ok(Math.abs(+pr.format.duration - T) < 0.4, 'المدة ' + pr.format.duration);
    ok(
      pr.streams.some(x => x.codec_type === 'audio'),
      'لا صوت للمؤثرات'
    );
  });
  await T('6.4 محتوى الفيديو: كل شريحة في وقتها، والإظهار التدريجي يظهر', async () => {
    const p = await page();
    await setLesson(p, Object.assign({}, vidLesson, { world: 'buds' }));
    const d = await download(p, '#vidBtn', 120000);
    const ext = d.name.split('.').pop();
    const f1 = frameAt(d.buf, ext, 1),
      f2a = frameAt(d.buf, ext, 2.6),
      f2b = frameAt(d.buf, ext, 3.9),
      f3 = frameAt(d.buf, ext, 5.5);
    const diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 3)
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++;
      return n;
    };
    ok(diff(f1, f2a) > 40, 'الشريحتان متطابقتان');
    ok(diff(f2a, f2b) > 3, 'لم يظهر البند الثاني ' + diff(f2a, f2b));
    ok(diff(f2b, f3) > 40, 'الثالثة');
  });
  await T('6.5 التقدم يُعلَن وإيقاف التصدير يعمل', async () => {
    const p = await page();
    await setLesson(p, Object.assign({}, vidLesson, { defDur: 20 }));
    await p.selectOption('#vq', '1080');
    await p.click('#vidBtn');
    await waitStatus(p, /بدأ تصدير/);
    await p.waitForTimeout(800);
    ok(await p.isVisible('#vidCancel'), 'زر الإيقاف');
    await p.click('#vidCancel');
    await waitStatus(p, /أُوقف تصدير/, 60000);
    ok(await p.isEnabled('#vidBtn'), 'الزر معطل');
  });
  await T('6.6 التصدير يُنبّه إن كان في الشرائح ملاحظات', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'x',
      world: 'buds',
      defDur: 2,
      slides: [sl('افتتاحية', { title: 'ع', body: 'كلمة '.repeat(500) })]
    });
    await p.click('#vidBtn');
    await waitStatus(p, /تم حفظ الفيديو/, 60000);
    ok(await heard(p, /بدأ تصدير.*تنبيه/), 'لا تنبيه');
  });
  // ---------- ٧. PowerPoint
  async function pptx(p) {
    const d = await download(p, '#pptBtn', 120000);
    const z = await JSZip.loadAsync(d.buf);
    const slides = Object.keys(z.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    return { z, slides, name: d.name };
  }
  await T('7.1 PowerPoint: شريحة لكل خطوة إظهار، مع الملاحظات والصوت', async () => {
    const p = await page();
    await setLesson(
      p,
      Object.assign({}, vidLesson, {
        slides: vidLesson.slides.map((s, i) => Object.assign({}, s, { notes: i === 1 ? 'اشرح الأهداف' : '' }))
      })
    );
    await p.click('#slides li:nth-child(2) button');
    await p.setInputFiles('#audioFile', A1);
    await waitStatus(p, /أُرفق/);
    const { z, slides } = await pptx(p);
    ok(slides.length === 1 + 3 + 3, 'عدد الشرائح ' + slides.length);
    const media = Object.keys(z.files).filter(f => /ppt\/media\/media.*\.wav$/.test(f));
    ok(media.length >= 1, 'لا صوت: ' + Object.keys(z.files).filter(f => /media/.test(f)));
    const notes = await Promise.all(
      Object.keys(z.files)
        .filter(f => /notesSlide\d+\.xml$/.test(f))
        .map(f => z.file(f).async('string'))
    );
    ok(
      notes.some(n => n.includes('اشرح الأهداف')),
      'الملاحظات'
    );
    ok(
      /media\/media/.test(await z.file('ppt/slides/_rels/slide2.xml.rels').async('string')),
      'الصوت ليس في الشريحة الثانية'
    );
  });
  await T('7.2 PowerPoint دون تقسيم الخطوات: شريحة لكل شريحة', async () => {
    const p = await page();
    await setLesson(p, vidLesson);
    await p.uncheck('#psteps');
    const { slides } = await pptx(p);
    ok(slides.length === 3, slides.length);
  });
  await T('7.3 PowerPoint بنصوص قابلة للتعديل يحوي النصوص العربية', async () => {
    const p = await page();
    await setLesson(p, vidLesson);
    await p.selectOption('#pmode', 'edit');
    await p.uncheck('#psteps');
    const { z } = await pptx(p);
    const x = await z.file('ppt/slides/slide2.xml').async('string');
    ok(x.includes('أهداف') && x.includes('rtl="1"'), 'لا نص');
  });
  await T('7.4 تسجيل الميكروفون (webm) يُحوَّل إلى WAV يعمل في PowerPoint', async () => {
    const p = await page();
    await setLesson(p, vidLesson);
    await p.click('#recBtn');
    await waitStatus(p, /بدأ التسجيل/);
    await p.waitForTimeout(1200);
    await p.click('#recBtn');
    await waitStatus(p, /حُفظ التسجيل/);
    const { z } = await pptx(p);
    const m = Object.keys(z.files).filter(f => /ppt\/media\/media/.test(f));
    ok(m.length && m.every(f => f.endsWith('.wav')), m.join(','));
    const b = await z.file(m[0]).async('nodebuffer');
    ok(b.slice(0, 4).toString() === 'RIFF', 'ليس WAV');
  });
  await T('7.5 ملف MP3 يبقى MP3 داخل PowerPoint', async () => {
    const p = await page();
    await setLesson(p, vidLesson);
    const mp3 = path.join(FX, 't.mp3');
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', A1, mp3]);
    await p.setInputFiles('#audioFile', mp3);
    await waitStatus(p, /أُرفق/);
    const { z } = await pptx(p);
    ok(
      Object.keys(z.files).some(f => /ppt\/media\/media.*\.mp3$/.test(f)),
      ''
    );
  });
  await T('7.6 صور الشرائح في ملف مضغوط', async () => {
    const p = await page();
    const d = await download(p, '#zipBtn');
    const z = await JSZip.loadAsync(d.buf);
    ok(Object.keys(z.files).filter(f => f.endsWith('.png')).length === 5, '');
  });
  await T('7.7 صورة الشريحة الحالية PNG بمقاس 1920×1080', async () => {
    const p = await page();
    const d = await download(p, '#pngBtn');
    ok(d.buf.readUInt32BE(16) === 1920 && d.buf.readUInt32BE(20) === 1080, 'المقاس');
  });
  // ---------- ٨. حفظ الدرس وفتحه والنص
  await T('8.1 حفظ ملف الدرس ثم فتحه في متصفح نظيف يعيد الشرائح والتسجيلات والصور', async () => {
    const p = await page();
    await p.setInputFiles('#audioFile', A10);
    await waitStatus(p, /أُرفق/);
    await p.selectOption('#layout', 'صورة وشرح');
    await p.setInputFiles('#picFile', PNG);
    await waitStatus(p, /أضيفت الصورة/);
    const d = await download(p, '#saveProj');
    ok(d.name.endsWith('.tajweed.zip'), d.name);
    const f = path.join(FX, d.name);
    fs.writeFileSync(f, d.buf);
    const q = await page();
    await q.setInputFiles('#openFile', f);
    await waitStatus(q, /فُتح الدرس/);
    const r = await q.evaluate(async () => ({
      n: lesson.slides.length,
      a: lesson.slides[0].audio && lesson.slides[0].audio.dur,
      blob: !!(await DB.get(lesson.slides[0].audio.id)),
      img: !!(await ensureImg(lesson.slides[0]))
    }));
    ok(r.n === 5 && Math.abs(r.a - 2) < 0.05 && r.blob && r.img, JSON.stringify(r));
  });
  await T('8.2 فتح ملف غير صالح يُعلَن خطؤه', async () => {
    const p = await page();
    await p.setInputFiles('#openFile', BAD);
    await waitStatus(p, /ليس ملف درس/);
  });
  await T('8.3 كتابة الدرس نصًا ثم إنشاؤه من النص يعطي الدرس نفسه', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const a = JSON.stringify(lesson.slides.map(s => [s.layout, s.vals]));
      const t = toText();
      const o = fromText(t);
      return {
        same:
          JSON.stringify(
            o.slides.map(s => [
              s.layout,
              Object.fromEntries(Object.entries(s.vals).filter(([k, v]) => String(v).trim()))
            ])
          ) ===
          JSON.stringify(
            lesson.slides.map(s => [
              s.layout,
              Object.fromEntries(
                Object.entries(s.vals).filter(([k, v]) => String(v).trim() && fieldsOf(s.layout).includes(k))
              )
            ])
          ),
        t
      };
    });
    ok(r.same, r.t.slice(0, 200));
  });
  await T('8.4 إنشاء الشرائح من نص مكتوب يدويًا مع أسطر متعددة وملاحظات', async () => {
    const p = await page();
    await p.evaluate(() => (document.querySelectorAll('#t-slide details')[0].open = true));
    await p.fill(
      '#txt',
      '# غلاف الدرس\nالعنوان: الإدغام\n\n# أهداف الدرس\nالعنوان: الأهداف\nالنص: أن يعرف الطالب الإدغام\nأن يطبقه\nملاحظات: ابدأ بسؤال\n\n# نمط غير موجود\nالعنوان: س\n\n#الواجب\nالنص: تلاوة سورة'
    );
    await p.click('#txtIn');
    const s = await waitStatus(p, /أُنشئت/);
    const r = await p.evaluate(() =>
      lesson.slides.map(s => s.layout + '|' + (s.vals.body || '') + '|' + s.notes).join('#')
    );
    ok(r === 'غلاف الدرس||#أهداف الدرس|أن يعرف الطالب الإدغام\nأن يطبقه|ابدأ بسؤال#الواجب|تلاوة سورة|', r);
    ok(/نمط غير موجود/.test(s), s);
  });
  await T('8.5 «درس جديد» من قائمة الدروس لا يمسح الدرس الحالي', async () => {
    const p = await page();
    await p.evaluate(() => App.go('t-lessons'));
    await p.evaluate(() => App.go('t-new'));
    await p.waitForSelector('#t-newName', { state: 'visible' });
    ok((await p.evaluate(() => App.current())) === 't-new', 'لم تُفتح شاشة الدرس الجديد');
    await p.fill('#newName', 'الإدغام');
    await p.check('input[name=nstart][value=cover]');
    await p.click('#create');
    ok((await p.$$eval('#slides li', l => l.length)) === 1, '');
    ok((await p.evaluate(() => App.current())) === 't-hub', 'الشاشة');
    await p.evaluate(() => App.go('t-lessons'));
    ok((await p.$$eval('#lessonList li', l => l.length)) === 2, 'الدرس القديم اختفى');
  });
  // ---------- ٩. التنزيل داخل Claude وخارجه، ونسخة الأداة
  await T('9.1 خارج Claude: التنزيل يعمل مباشرة من المتصفح', async () => {
    const p = await page();
    const d = await download(p, '#pngBtn');
    ok(d.buf.length > 1000, '');
  });
  await T('9.2 داخل Claude: يُستعمل الحفظ الخاص به', async () => {
    const p = await page({ mock: true });
    await p.click('#pngBtn');
    await waitStatus(p, /تم حفظ الملف/);
    ok(await p.evaluate(() => __m.saved.length === 1 && __m.saved[0].filename.endsWith('.png')), '');
  });
  await T('9.3 داخل Claude دون إذن الحفظ: يرجع للتنزيل العادي', async () => {
    const p = await page({ mock: MOCK + 'window.__m.dl=false;' });
    const d = await download(p, '#pngBtn');
    ok(d.buf.length > 1000, '');
  });
  await T('9.5 التشغيل التجريبي للدرس يتنقل بين الشرائح ويُعلن', async () => {
    const p = await page();
    await setLesson(p, Object.assign({}, vidLesson, { defDur: 1 }));
    await p.click('#playAll');
    await waitStatus(p, /الشريحة ٢ من ٣/, 5000);
    await waitStatus(p, /انتهى الدرس/, 12000);
  });

  // ---------- ١٠. مكتبة الدروس
  const goLessons = p => p.evaluate(() => App.go('t-lessons'));
  async function newLesson(p, name, o = {}) {
    await goLessons(p);
    await p.evaluate(() => App.go('t-new'));
    await p.waitForSelector('#t-newName', { state: 'visible' });
    await p.fill('#newName', name);
    if (o.world) await p.check(`input[name=nworld][value=${o.world}]`);
    if (o.cover) await p.check('input[name=nstart][value=cover]');
    await p.click('#create');
    await waitStatus(p, /أُنشئ الدرس/);
  }
  await T('10.1 إنشاء درس جديد بالاسم والعالم وهيكل جاهز، ويُعلَن ويفتح على شرائحه', async () => {
    const p = await page();
    await newLesson(p, 'الإدغام بغنة', { world: 'teens' });
    const r = await p.evaluate(() => ({
      n: lesson.slides.length,
      w: lesson.world,
      t: lesson.slides[0].vals.title,
      h: document.getElementById('screen-title').textContent,
      c: App.current()
    }));
    ok(
      r.n === 9 && r.w === 'teens' && r.t === 'الإدغام بغنة' && r.c === 't-hub' && r.h === 'الإدغام بغنة',
      JSON.stringify(r)
    );
    await p.evaluate(() => document.querySelector('header button[aria-label="رجوع"]').click());
    ok((await p.evaluate(() => App.current())) === 't-lessons', 'الرجوع إلى قائمة الدروس');
    ok(/درسان/.test(await p.textContent('#lessonCount')), '');
  });
  await T('10.2 كل درس يُحفظ وحده، ويبقى بعد إعادة الفتح، والتنقل بينها يعلَن', async () => {
    const ctx = await browser.newContext();
    const p = await page({ ctx });
    await newLesson(p, 'درس ب');
    await p.evaluate(() => {
      lesson.slides[0].vals.sub = 'سطر ب';
      save();
    });
    await goLessons(p);
    await p.click('#lessonList li:nth-child(2) button');
    await waitStatus(p, /فُتح الدرس «أحكام النون/);
    ok((await p.evaluate(() => lesson.slides.length)) === 5, '');
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    const names = await p.evaluate(() => lib.list.map(m => m.name));
    ok(names.length === 2, names);
    await goLessons(p);
    const b = await p.evaluate(() =>
      [...document.querySelectorAll('#t-lessonList button')].findIndex(x => /درس ب/.test(x.textContent))
    );
    await p.click(`#lessonList li:nth-child(${b + 1}) button`);
    ok((await p.evaluate(() => lesson.slides[0].vals.sub)) === 'سطر ب', 'لم يُحفظ');
    await ctx.close();
  });
  await T('10.3 الدرس المفتوح معلَّم في القائمة، ووصف كل درس يذكر شرائحه', async () => {
    const p = await page();
    await newLesson(p, 'ج', { cover: 1 });
    await goLessons(p);
    const r = await p.$$eval('#t-lessonList button', b => b.map(x => [x.getAttribute('aria-current'), x.textContent]));
    ok(r.filter(x => x[0] === 'true').length === 1 && /^ج/.test(r.find(x => x[0] === 'true')[1]), JSON.stringify(r));
    ok(
      r.some(x => /٥ شرائح/.test(x[1])),
      ''
    );
  });
  await T('10.4 حذف الدرس يحتاج تأكيدًا، ويفتح درسًا آخر', async () => {
    const p = await page();
    await newLesson(p, 'سيُحذف');
    await p.evaluate(() => App.go('t-file'));
    await p.click('#delLesson');
    await p.waitForSelector('dialog[open] .acts button', { timeout: 5000 }).catch(() => {});
    ok(await p.isVisible('dialog[open] .acts button'), 'لا نافذة تأكيد');
    ok((await p.evaluate(() => lib.list.length)) === 2, 'حُذف قبل التأكيد');
    await p.click('dialog[open] .acts button:not(.soft)');
    await waitStatus(p, /حُذف الدرس «سيُحذف»/);
    const r = await p.evaluate(() => ({ n: lib.list.length, name: lesson.name, c: App.current() }));
    ok(r.n === 1 && /أحكام النون/.test(r.name) && r.c === 't-lessons', JSON.stringify(r));
  });
  await T('10.5 نسخ الدرس يصنع درسًا مستقلًا', async () => {
    const p = await page();
    await p.evaluate(() => App.go('t-file'));
    await p.click('#dupLesson');
    await waitStatus(p, /نُسخ الدرس/);
    await p.evaluate(() => {
      lesson.slides.pop();
      save();
    });
    const r = await p.evaluate(() =>
      lib.list
        .map(m => m.n)
        .sort()
        .join()
    );
    ok(r === '4,5', r);
  });
  await T('10.6 درس محفوظ بالصيغة القديمة ينتقل إلى المكتبة دون ضياع', async () => {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => {
      if (!localStorage.getItem('ts-lessons-v2'))
        localStorage.setItem(
          'ts-lesson-v1',
          JSON.stringify({
            v: 1,
            name: 'درس قديم',
            world: 'youth',
            palette: 'sand',
            defDur: 6,
            slides: [{ layout: 'غلاف الدرس', vals: { title: 'قديم' } }]
          })
        );
    });
    const p = await page({ ctx });
    const r = await p.evaluate(() => ({ n: lesson.name, l: lib.list.length, t: lesson.slides[0].vals.title }));
    ok(r.n === 'درس قديم' && r.l === 1 && r.t === 'قديم', JSON.stringify(r));
    await ctx.close();
  });
  // ---------- ١١. التفاعل داخل الفيديو والتحكم في الظهور
  const ALLF = {
    title: 'ع',
    question: 'ما الحكم؟',
    opta: 'إظهار',
    optb: 'إدغام',
    optc: 'إقلاب',
    optd: 'إخفاء',
    ans: 'ب',
    front: 'وجه',
    back: 'ظهر',
    verse: 'مِنْ هَادٍ إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ',
    target: 'من هاد، الكوثر',
    rule: 'إظهار',
    order: 'أ\nب\nج',
    l1: 'أ\nب\nج',
    l2m: '١\n٢\n٣',
    parts: 'سطر١\nسطر٢',
    clues: 'ت١\nت٢'
  };
  await T('11.1 الأنماط التفاعلية السبعة: خطواتها ومهلاتها الافتراضية صحيحة', async () => {
    const p = await page();
    const r = await p.evaluate(
      F =>
        GROUPS['تفاعلي في الفيديو']
          .map(k => {
            const s = newSlide(k, F);
            const pl = plan(s);
            return (
              k +
              ':' +
              pl.steps +
              ':' +
              Object.entries(pausesOf(s))
                .map(([j, v]) => j + v.kind[0] + v.sec)
                .join('/')
            );
          })
          .join(' | '),
      ALLF
    );
    ok(
      r ===
        'استبعاد الخيارات:5:2t5 | البطاقة المقلوبة:1:1t5 | أين الحكم في الآية:3:1t5 | رتّب:1:1t5 | وصّل وكشف الإجابة:3:1t5 | ردّد بعدي:2:2r6/3r6 | من أنا؟:3:3t5',
      r
    );
  });
  await T('11.2 الاستبعاد لا يشطب الإجابة الصحيحة أبدًا، وتظهر في آخر خطوة', async () => {
    const p = await page();
    const r = await p.evaluate(
      F =>
        ['1', '2', '3', '4']
          .map(a => {
            const pl = plan(newSlide('استبعاد الخيارات', Object.assign({}, F, { ans: a })));
            const el = pl.els.find(e => e.t === 'elim');
            return el.subs.join('') + '>' + pl.els.find(e => e.t === 'answer').step;
          })
          .join(' '),
      ALLF
    );
    ok(r === '123>5 023>5 013>5 012>5', r);
  });
  await T('11.3 البطاقة المقلوبة: الوجه الأمامي يختفي عند ظهور الخلفي', async () => {
    const p = await page();
    const r = await p.evaluate(F => {
      const pl = plan(newSlide('البطاقة المقلوبة', F));
      const f = pl.units.find(u => u.e.f === 'front'),
        b = pl.units.find(u => u.e.f === 'back');
      return [on(f.e, '_', 0), on(b.e, '_', 0), on(f.e, '_', 1), on(b.e, '_', 1)].join();
    }, ALLF);
    ok(r === 'true,false,false,true', r);
  });
  await T('11.4 «أين الحكم»: الكلمة تُطابق دون تشكيل، والكلمة غير الموجودة تظهر في الفحص', async () => {
    const p = await page();
    const r = await p.evaluate(F => {
      lesson.slides = [newSlide('أين الحكم في الآية', Object.assign({}, F, { target: 'الكوثر، النهر' }))];
      cur = 0;
      return checks(0).join(' ');
    }, ALLF);
    ok(/«النهر» غير موجودة/.test(r) && !/«الكوثر»/.test(r), r);
  });
  await T('11.5 شاشة الظهور والاختفاء: كل عنصر له «متى يظهر» و«متى يختفي» مقروءان', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'س',
      world: 'buds',
      palette: 'sky',
      slides: [sl('أهداف الدرس', { title: 'أهداف', body: 'أ\nب\nج' })]
    });
    await p.evaluate(() => App.go('t-seq'));
    const r = await p.$$eval('#t-units fieldset', f =>
      f.map(
        x =>
          x.querySelector('legend').textContent +
          '|' +
          [...x.querySelectorAll('select')]
            .map(s => s.labels[0].textContent + '=' + s.selectedOptions[0].textContent)
            .join(';')
      )
    );
    ok(
      r.length === 4 &&
        r[0] === 'العنوان: أهداف|متى يظهر=من البداية;متى يختفي=لا يختفي' &&
        r[2] === 'النص ٢: ب|متى يظهر=مع الخطوة ٢;متى يختفي=لا يختفي',
      r.join(' / ')
    );
  });
  await T('11.6 تغيير «متى يظهر» يضيف خطوة ويُعلن، والتركيز يبقى في مكانه', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'س',
      world: 'buds',
      palette: 'sky',
      slides: [sl('أهداف الدرس', { title: 'أهداف', body: 'أ\nب\nج' })]
    });
    await p.evaluate(() => App.go('t-seq'));
    await p.selectOption('#t-uin0', '4');
    await waitStatus(p, /«العنوان: أهداف» يظهر مع الخطوة ٤.*٤ خطوات/);
    ok((await p.evaluate(() => document.activeElement.id)) === 't-uin0', 'التركيز');
    await p.selectOption('#t-uout1', '2');
    await waitStatus(p, /«النص ١: أ» يظهر مع الخطوة ١ ويختفي مع الخطوة ٢/);
    const r = await p.evaluate(() => {
      const pl = plan(S());
      const t = pl.units[0],
        a = pl.units[1];
      return [pl.steps, on(t.e, '_', 3), on(t.e, '_', 4), on(a.e, 0, 1), on(a.e, 0, 2)].join();
    });
    ok(r === '4,false,true,true,false', r);
    await p.click('#t-undoBtn');
    ok((await p.evaluate(() => plan(S()).units[1].out)) === null, 'التراجع');
  });
  await T('11.7 «يختفي» لا يقبل خطوة قبل ظهوره، والترتيب الافتراضي يعود بزر', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'س',
      world: 'buds',
      palette: 'sky',
      slides: [sl('أهداف الدرس', { title: 'أهداف', body: 'أ\nب\nج' })]
    });
    await p.evaluate(() => App.go('t-seq'));
    const dis = await p.$$eval('#t-uout3 option', o =>
      o
        .filter(x => x.disabled)
        .map(x => x.value)
        .join()
    );
    ok(dis === '1,2,3', dis);
    await p.selectOption('#t-uin0', '2');
    await p.click('#t-resetSeq');
    await waitStatus(p, /أُعيد الترتيب الافتراضي/);
    ok(await p.evaluate(() => !S().seq && plan(S()).steps === 3), '');
  });
  await T('11.8 إضافة مهلة من الشاشة تُطيل الشريحة، وتبقى مع عنصرها إذا تغيّر الترتيب', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'س',
      world: 'buds',
      palette: 'sky',
      defDur: 6,
      slides: [sl('أهداف الدرس', { title: 'أهداف', body: 'أ\nب\nج' })]
    });
    await p.evaluate(() => App.go('t-seq'));
    await p.selectOption('#t-psec3', '8');
    await waitStatus(p, /قبل الخطوة ٣ مهلة ٨ ثوانٍ: فكّر/);
    await p.selectOption('#t-pkind3', 'repeat');
    await waitStatus(p, /ردّد/);
    let r = await p.evaluate(() => {
      const t = timeline()[0];
      return t.dur + '|' + t.pauses.map(x => x.j + x.kind).join();
    });
    ok(r === '14|3repeat', r);
    await p.selectOption('#t-uin0', '1');
    r = await p.evaluate(() => {
      const t = timeline()[0];
      return t.pauses.map(x => x.j + x.kind).join() + '|' + stepText(S(), t.pauses[0].j);
    });
    ok(r === '3repeat|يظهر: النص ٣: ج.', r);
  });
  await T('11.9 الأوقات اليدوية تُكتب بالأرقام العربية لكل خطوة', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'س',
      world: 'buds',
      palette: 'sky',
      slides: [sl('أهداف الدرس', { title: 'أهداف', body: 'أ\nب\nج' }, { dur: '8' })]
    });
    await p.evaluate(() => App.go('t-seq'));
    await p.fill('#t-stm2', '٤٫٥');
    await p.press('#t-stm2', 'Tab');
    await waitStatus(p, /الخطوة ٢ تظهر عند ٤٫٥ ثانية/);
    const t = await p.evaluate(() => timeline()[0].times);
    ok(t[1] === 4.5 && t[0] < 4.5 && t[2] > 4.5, t.join());
  });
  await T('11.10 ضبط الأوقات بالاستماع يسجّل لحظات الضغط', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'س',
      world: 'buds',
      palette: 'sky',
      slides: [sl('أهداف الدرس', { title: 'أهداف', body: 'أ\nب\nج' })]
    });
    await p.setInputFiles('#audioFile', A10);
    await waitStatus(p, /أُرفق/);
    await p.evaluate(() => {
      window.__tapDelay = 0;
      App.go('t-seq');
    });
    ok(!(await p.isDisabled('#t-tapTimes')), 'معطّل');
    await p.click('#t-tapTimes');
    ok((await p.evaluate(() => document.activeElement.id)) === 't-tapNow', 'التركيز');
    await p.waitForTimeout(600);
    await p.click('#t-tapNow');
    await p.waitForTimeout(500);
    await p.click('#t-tapNow');
    await p.click('#t-tapStop');
    await waitStatus(p, /حُفظت أوقات خطوتين.*بقية الخطوات تلقائية/);
    const r = await p.evaluate(() => S().tm);
    ok(r.length === 3 && r[0] > 0.6 && r[1] > r[0] && r[2] === null, JSON.stringify(r));
    ok((await p.evaluate(() => document.activeElement.id)) === 't-tapTimes', 'التركيز بعد الانتهاء');
  });
  await T('11.11 الفيديو مع مهلة: يتوقف صوتك أثناءها ثم يكمل، والعدّاد يظهر، والمدة صحيحة', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'م',
      world: 'buds',
      palette: 'sky',
      sfx: false,
      slides: [sl('البطاقة المقلوبة', { title: 'فكّر', front: 'سؤال', back: 'جواب' }, { tm: [1.2] })]
    });
    await p.setInputFiles('#audioFile', A10);
    await waitStatus(p, /أُرفق/);
    const tl = await p.evaluate(() => {
      const t = timeline()[0];
      return { dur: t.dur, ps: t.pauses[0] };
    });
    ok(Math.abs(tl.dur - (0.4 + 2 + 0.9 + 5)) < 0.01 && Math.abs(tl.ps.s - 1.2) < 0.01, JSON.stringify(tl));
    const d = await download(p, '#vidBtn', 120000);
    const ext = d.name.split('.').pop();
    const pr = probe(d.buf, ext);
    ok(Math.abs(+pr.format.duration - tl.dur) < 0.4, 'المدة ' + pr.format.duration);
    const f = path.join(FX, 'pz.' + ext);
    fs.writeFileSync(f, d.buf);
    const mv = (a, b) => {
      const o = require('child_process')
        .spawnSync('ffmpeg', [
          '-ss',
          String(a),
          '-t',
          String(b - a),
          '-i',
          f,
          '-af',
          'volumedetect',
          '-vn',
          '-f',
          'null',
          '-'
        ])
        .stderr.toString();
      const m = o.match(/mean_volume: (-?[\d.]+)/);
      return m ? +m[1] : -99;
    };
    const before = mv(0.6, 1.1),
      during = mv(2, 5.8),
      after = mv(6.4, 7.4);
    ok(before > -25 && during < -50 && after > -25, `الصوت قبل ${before} أثناء ${during} بعد ${after}`);
    const a = frameAt(d.buf, ext, 1.0),
      b = frameAt(d.buf, ext, 3.0);
    let n = 0;
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const i = (y * 64 + x) * 3;
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++;
      }
    ok(n > 8, 'العدّاد لم يظهر في الزاوية ' + n);
  });
  await T('11.12 المؤثرات: نغمات في المهلة حين تكون مفعّلة، ولا صوت دونها في درس بلا تسجيل', async () => {
    const p = await page();
    const one = {
      name: 'م',
      world: 'buds',
      palette: 'sky',
      defDur: 3,
      slides: [sl('البطاقة المقلوبة', { title: 'فكّر', front: 'سؤال', back: 'جواب' })]
    };
    await setLesson(p, Object.assign({}, one, { sfx: false }));
    let d = await download(p, '#vidBtn', 120000);
    ok(!probe(d.buf, d.name.split('.').pop()).streams.some(x => x.codec_type === 'audio'), 'صوت دون مؤثرات');
    await p.evaluate(() => App.go('t-settings'));
    await p.check('#sfx');
    await waitStatus(p, /المؤثرات الصوتية مفعّلة/);
    d = await download(p, '#vidBtn', 120000);
    ok(
      probe(d.buf, d.name.split('.').pop()).streams.some(x => x.codec_type === 'audio'),
      'لا صوت للمؤثرات'
    );
  });
  await T('11.13 «أوقف الفيديو وجرّب» يضع مهلة بوقت الحقل في آخر الشريحة', async () => {
    const p = await page();
    const r = await p.evaluate(() =>
      ['٣٠ ثانية', 'دقيقة', 'دقيقتين ٢', '45']
        .map(t => JSON.stringify(Object.values(pausesOf(newSlide('أوقف الفيديو وجرّب', { body: 'جرّب', timer: t })))[0]))
        .join(' ')
    );
    ok(
      r ===
        '{"sec":30,"kind":"answer"} {"sec":60,"kind":"answer"} {"sec":120,"kind":"answer"} {"sec":45,"kind":"answer"}',
      r
    );
  });
  await T('11.14 الخطوة التالية في المعاينة تذكر المهلة وما يظهر وما يختفي', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'م',
      world: 'buds',
      palette: 'sky',
      slides: [sl('البطاقة المقلوبة', { title: 'فكّر', front: 'سؤال', back: 'جواب' })]
    });
    await p.evaluate(() => App.go('t-slide'));
    await p.click('#stepNext');
    await p.click('#stepNext');
    await waitStatus(
      p,
      /الخطوة ١ من ١: قبلها مهلة ٥ ثوانٍ: فكّر\. يظهر: الوجه الخلفي: جواب\. يختفي: الوجه الأمامي: سؤال/
    );
  });
  await T('11.15 PowerPoint للأنماط التفاعلية: شريحة لكل خطوة', async () => {
    const p = await page();
    const L2 = {
      name: 'ت',
      world: 'teens',
      palette: 'night',
      slides: ['استبعاد الخيارات', 'رتّب', 'وصّل وكشف الإجابة'].map(k => sl(k, ALLF))
    };
    await setLesson(p, L2);
    const want = await p.evaluate(() => lesson.slides.reduce((a, s) => a + plan(s).steps + 1, 0));
    const d = await download(p, '#pptBtn', 60000);
    const z = await JSZip.loadAsync(d.buf);
    const n = Object.keys(z.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f)).length;
    ok(n === want, n + ' بدل ' + want);
  });
  await T('11.16 فحص axe لشاشة الظهور والاختفاء وقائمة الدروس وشاشة درس جديد', async () => {
    const p = await page();
    await p.click('#slides li:nth-child(4) button');
    const bad = [];
    for (const sc of ['t-seq', 't-lessons', 't-new']) {
      await p.evaluate(s => App.go(s), sc);
      await p.waitForTimeout(400);
      const r = await axe(p);
      if (r.length) bad.push(sc + ': ' + r.join(','));
    }
    ok(!bad.length, bad.join(' | '));
  });
  // ---------- ١٢. مكتبة الأنماط: أنماط الأسئلة والشرح الجديدة
  const NEWQ = [
      'سؤال ثم جواب',
      'ما حكم الكلمة؟',
      'الكلمة المختلفة',
      'صح أم خطأ متعدد',
      'أكمل الآية',
      'صنّف',
      'اكتشف الخطأ',
      'سؤال وجواب متتابع'
    ],
    NEWE = [
      'قاعدة ذهبية',
      'لغةً واصطلاحًا',
      'شجرة الحكم',
      'تطبيق على آية',
      'المثال المحلَّل',
      'خطأ وصواب',
      'مصطلحات وتعريفات',
      'بطاقات المعلومات',
      'رقم وحقيقة',
      'المعلّم يقول'
    ];
  await T('12.1 المكتبة: ٥٦ نمطًا في ست مجموعات، والأسئلة كلها في مجموعة واحدة', async () => {
    const p = await page();
    const r = await p.evaluate(
      ([q, e]) => ({
        g: Object.keys(GROUPS).join('،'),
        n: LAYOUTS.length,
        q: q.every(k => GROUPS['الأسئلة'].includes(k)),
        e: e.every(k => GROUPS['الشرح'].includes(k)),
        all: Object.values(GROUPS).flat().length,
        uniq: new Set(Object.values(GROUPS).flat()).size,
        def: LAYOUTS.every(k => Object.values(GROUPS).flat().includes(k))
      }),
      [NEWQ, NEWE]
    );
    ok(
      r.g === 'الافتتاح،الشرح،الأسئلة،تفاعلي في الفيديو،التفاعل والتشجيع،الحفظ والختام،الفيديو والصوت' &&
        r.n === 64 &&
        r.q &&
        r.e &&
        r.all === 64 &&
        r.uniq === 64 &&
        r.def,
      JSON.stringify(r)
    );
  });
  await T('12.2 خطوات الأنماط الجديدة ومهلاتها الافتراضية', async () => {
    const p = await page();
    const r = await p.evaluate(
      ([ks, F]) =>
        ks
          .map(k => {
            const s = newSlide(k, F);
            return (
              k +
              ':' +
              plan(s).steps +
              ':' +
              Object.entries(pausesOf(s))
                .map(([j, v]) => j + v.kind[0] + v.sec)
                .join('/')
            );
          })
          .join(' | '),
      [NEWQ.concat(NEWE), FULL]
    );
    ok(
      r ===
        'سؤال ثم جواب:1:1t5 | ما حكم الكلمة؟:2:2t5 | الكلمة المختلفة:2:2t5 | صح أم خطأ متعدد:2:1t5 | أكمل الآية:1:1t5 | صنّف:1:1t5 | اكتشف الخطأ:1:1t5 | سؤال وجواب متتابع:2:1t4 | قاعدة ذهبية:2: | لغةً واصطلاحًا:2: | شجرة الحكم:2: | تطبيق على آية:3: | المثال المحلَّل:3: | خطأ وصواب:3: | مصطلحات وتعريفات:2: | بطاقات المعلومات:2: | رقم وحقيقة:1: | المعلّم يقول:0:',
      r
    );
  });
  await T('12.3 كل نمط جديد له حقوله الصحيحة بأسماء مقروءة، والتلميحات مربوطة بحقولها', async () => {
    const p = await page();
    const want = {
      صنّف: 'العنوان،المجموعة الأولى،المجموعة الثانية،العناصر',
      'شجرة الحكم': 'العنوان،أصل الشجرة،الفروع',
      'ما حكم الكلمة؟': 'العنوان،الكلمة القرآنية،السؤال،الخيار الأول،الخيار الثاني،الخيار الثالث،الإجابة الصحيحة',
      'اكتشف الخطأ': 'العنوان،العبارة الخاطئة،الصواب',
      'لغةً واصطلاحًا': 'العنوان،المعنى لغةً،المعنى اصطلاحًا',
      'تطبيق على آية': 'العنوان,الآية'
    };
    for (const k of ['صنّف', 'شجرة الحكم', 'ما حكم الكلمة؟', 'اكتشف الخطأ', 'لغةً واصطلاحًا']) {
      await p.selectOption('#layout', k);
      const r = await p.evaluate(() =>
        [...document.querySelectorAll('#t-fields input,#t-fields textarea')].map(i => i.labels[0].textContent).join('،')
      );
      ok(r === want[k], k + ': ' + r);
    }
    await p.selectOption('#layout', 'صنّف');
    const h = await p.evaluate(() => {
      const i = document.getElementById('t-f_items');
      return document.getElementById(i.getAttribute('aria-describedby')).textContent;
    });
    ok(/رقم مجموعته/.test(h), h);
    await p.selectOption('#layout', 'تطبيق على آية');
    ok(
      (await p.evaluate(() => [...document.querySelectorAll('#t-fields label')].map(l => l.textContent).join('،'))) ===
        'العنوان،الآية،الكلمات المقصودة،جملة التوضيح',
      'ترتيب حقول الآية'
    );
  });
  await T('12.4 «صح أم خطأ متعدد»: يفهم صح/خطأ/نعم/لا والعلامات، وينبّه على عبارة بلا حكم', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const v = ['صح', 'صحيحة', 'نعم', '✓', 'خطأ', 'خاطئة', 'لا', '✗', 'ربما'].map(x => String(verdict(x))).join();
      lesson.slides = [newSlide('صح أم خطأ متعدد', { stmts: 'أ | صح\nب' })];
      cur = 0;
      return v + '|' + checks(0).join(' ');
    });
    ok(r.startsWith('true,true,true,true,false,false,false,false,null|') && /العبارة ٢ بلا حكم/.test(r), r);
  });
  await T('12.5 «صنّف»: المجموعة برقمها أو اسمها، وتنبيه لعنصر بلا مجموعة', async () => {
    const p = await page();
    const r = await p.evaluate(() => {
      const s = newSlide('صنّف', { g1: 'إظهار', g2: 'إخفاء', items: 'مَنْ آمَنَ | ١\nأَنْتُمْ | إخفاء\nيَنْأَوْنَ | 1\nكلمة' });
      const g = sortGroups(s)
        .map(x => x.g)
        .join();
      lesson.slides = [s];
      cur = 0;
      return g + '|' + checks(0).join(' ');
    });
    ok(r.startsWith('0,1,0,|') && /حدّد مجموعة العنصر ٤/.test(r), r);
  });
  await T('12.6 «صنّف» و«رتّب»: المخلوط يختفي حين يظهر الحل، والحل بعد مهلة', async () => {
    const p = await page();
    const r = await p.evaluate(F => {
      const s = newSlide('صنّف', F);
      const pl = plan(s),
        e = pl.els.find(x => x.t === 'sort2');
      return [on(e, 'mix', 0), on(e, 'sol', 0), on(e, 'mix', 1), on(e, 'sol', 1), JSON.stringify(pausesOf(s))].join();
    }, FULL);
    ok(r === 'true,false,false,true,{"1":{"sec":5,"kind":"think"}}', r);
  });
  await T('12.7 «اكتشف الخطأ»: الشطب والصواب يظهران معًا بعد مهلة التفكير', async () => {
    const p = await page();
    const r = await p.evaluate(F => {
      const pl = plan(newSlide('اكتشف الخطأ', F));
      return pl.units.map(u => unitLabel(u, newSlide('اكتشف الخطأ', F)) + '@' + u.in).join(' / ');
    }, FULL);
    ok(
      r ===
        'العنوان: عنوان@0 / العبارة الخاطئة: عبارة خاطئة@0 / شطب العبارة الخاطئة@1 / الصواب: عبارة صحيحة@1 / الأيقونة@1',
      r
    );
  });
  await T('12.8 أسماء الوحدات في شاشة الظهور تذكر الأسطر بأسمائها دون علامة |', async () => {
    const p = await page();
    const r = await p.evaluate(
      F =>
        ['صح أم خطأ متعدد', 'سؤال وجواب متتابع', 'شجرة الحكم', 'مصطلحات وتعريفات']
          .map(k => {
            const s = newSlide(k, F);
            return plan(s)
              .units.filter(u => typeof u.sub === 'number')
              .map(u => unitLabel(u, s))
              .join('؛');
          })
          .join(' | '),
      FULL
    );
    ok(
      r ===
        'حكم العبارة ١: عبارة أولى؛حكم العبارة ٢: عبارة ثانية | جواب السؤال ١: سؤال أول؛جواب السؤال ٢: سؤال ثانٍ | الفرع ١: فرع؛الفرع ٢: فرع ثانٍ | البطاقة ١: مصطلح؛البطاقة ٢: مصطلح' &&
        !r.includes('|  '),
      r
    );
  });
  await T('12.9 القوائم الطويلة (شجرة، بطاقات، أسئلة، عبارات) تُنبّه بدل أن تخرج عن المساحة', async () => {
    const p = await page();
    const r = await p.evaluate(() =>
      [
        ['شجرة الحكم', 'branches', 6],
        ['مصطلحات وتعريفات', 'defs', 7],
        ['سؤال وجواب متتابع', 'qa', 6],
        ['صح أم خطأ متعدد', 'stmts', 7]
      ]
        .map(([k, f, n]) => {
          const s = newSlide(k, { root: 'أصل', [f]: [...Array(n)].map((_, i) => 'بند ' + i + ' | صح').join('\n') });
          lesson.slides = [s];
          cur = 0;
          return k + ':' + checks(0).some(m => /أكثر/.test(m));
        })
        .join(' ')
    );
    ok(!/false/.test(r), r);
  });
  await T('12.10 ألوان «خطأ» و«صواب» مقروءة في كل العوالم', async () => {
    const { WORLDS: Wd, contrast, mix } = require(ROOT + '/src/tj-render.js');
    const bad = [];
    for (const wk in Wd)
      for (const k in Wd[wk].pal) {
        const p = Wd[wk].pal[k];
        const badBg = wk === 'youth' ? mix('#C62828', p.card, 0.88) : '#FDECEC';
        const c = contrast(p.ink, badBg);
        if (c < 4.5) bad.push(wk + '/' + k + ' ' + c.toFixed(2));
      }
    ok(!bad.length, bad.join(' | '));
  });
  await T('12.11 الكتابة نصًا تعمل مع الأنماط الجديدة وحقولها', async () => {
    const p = await page();
    await p.fill(
      '#txt',
      '# صنّف\nالعنوان: صنّف الكلمات\nالمجموعة الأولى: إظهار\nالمجموعة الثانية: إخفاء\nالعناصر: مَنْ آمَنَ | ١\nأَنْتُمْ | ٢\n\n# شجرة الحكم\nأصل الشجرة: أحكام النون\nالفروع: إظهار | ستة\nإدغام | ستة'
    );
    await p.click('#txtIn');
    await waitStatus(p, /أُنشئت شريحتان/);
    const r = await p.evaluate(() => lesson.slides.map(s => s.layout + ':' + JSON.stringify(s.vals)).join(' / '));
    ok(
      /"g1":"إظهار"/.test(r) &&
        /"items":"مَنْ آمَنَ \| ١\\nأَنْتُمْ \| ٢"/.test(r) &&
        /"branches":"إظهار \| ستة\\nإدغام \| ستة"/.test(r),
      r
    );
  });
  await T('12.12 PowerPoint بنصوص قابلة للتعديل يحوي نصوص الصناديق والفقاعة', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'ب',
      world: 'buds',
      palette: 'sky',
      slides: [
        sl('سؤال ثم جواب', { question: 'ما حكم النون؟', reply: 'إظهار' }),
        sl('المعلّم يقول', { body: 'انتبهوا للغنة' }),
        sl('خطأ وصواب', { wrong: 'خمسة أحرف', right: 'ستة أحرف' })
      ]
    });
    await p.selectOption('#pmode', 'edit');
    await p.uncheck('#psteps');
    const d = await download(p, '#pptBtn', 60000);
    const z = await JSZip.loadAsync(d.buf);
    let txt = '';
    for (const f of Object.keys(z.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f)))
      txt += await z.file(f).async('string');
    const miss = ['ما حكم النون؟', 'إظهار', 'انتبهوا للغنة', 'خمسة أحرف', 'ستة أحرف'].filter(t => !txt.includes(t));
    ok(!miss.length, 'ناقص: ' + miss);
  });
  await T('12.13 فيديو من الأنماط الثمانية عشر الجديدة يُصدَّر دون خطأ بمدته الصحيحة', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'كل الأنماط',
      world: 'youth',
      palette: 'slate',
      defDur: 1,
      sfx: false,
      slides: NEWQ.concat(NEWE).map(k => sl(k, FULL, { pause: {} }))
    });
    const T = await p.evaluate(() => total(timeline()));
    const d = await download(p, '#vidBtn', 180000);
    const pr = probe(d.buf, d.name.split('.').pop());
    ok(Math.abs(+pr.format.duration - T) < 0.5, `المدة ${pr.format.duration} بدل ${T}`);
    ok(!p.errors.length, p.errors.join('|'));
  });
  await T('12.14 فحص axe على شاشة الشريحة لكل نمط جديد', async () => {
    const p = await page();
    const bad = [];
    await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
    for (const k of NEWQ.concat(NEWE)) {
      await p.selectOption('#layout', k);
      await p.waitForTimeout(150);
      const r = await p.evaluate(async () =>
        (await axe.run(document.getElementById('t-slide'))).violations
          .filter(v => ['serious', 'critical'].includes(v.impact))
          .map(v => v.id)
      );
      if (r.length) bad.push(k + ': ' + r.join(','));
    }
    ok(!bad.length, bad.join(' | '));
  });
  await T('12.15 قائمة الإضافة تعرض المجموعات السبع بعناوينها، وكل نمط جديد يُضاف ويفتح تحريره', async () => {
    const p = await page();
    await p.evaluate(() => App.go('t-add'));
    const h = await p.$$eval('#t-addList h2', x => x.map(y => y.textContent).join('،'));
    ok(h === 'الافتتاح،الشرح،الأسئلة،تفاعلي في الفيديو،التفاعل والتشجيع،الحفظ والختام،الفيديو والصوت', h);
    await p.click('#t-addList [data-layout="شجرة الحكم"]');
    await waitStatus(p, /أضيفت الشريحة ٢ من ٦: شجرة الحكم\. الحقول: العنوان، أصل الشجرة، الفروع/);
    ok((await p.evaluate(() => App.current())) === 't-slide', '');
  });
  // ١٣ — المؤثرات الصوتية الجديدة
  const A880 = wav('reveal.wav', 1.0, 880),
    ALONG = wav('long.wav', 9, 440);
  const fxGo = p => p.evaluate(() => App.go('t-settings'));
  const fxProbe = (p, o) =>
    p.evaluate(async o => {
      Object.assign(FX, o.set || {});
      const SR = 48000,
        pp =
          o.k === 'repeat' ? { kind: 'repeat', s: 0.1, e: 2.6, sec: 2.5 } : { kind: 'think', s: 0.1, e: 5.1, sec: 5 },
        N = Math.round((pp.e + 2.6) * SR),
        [L] = await fxLayer([pp], N, SR);
      const en = (a, b) => {
        let m = 0;
        for (let i = Math.round(a * SR); i < Math.round(b * SR); i++) m = Math.max(m, Math.abs(L[i] || 0));
        return m;
      };
      return { peak: en(0, N / SR), w: (o.w || []).map(([a, b]) => en(a, b)) };
    }, o);
  await T(
    '13.1 لا نغمات يولّدها التطبيق: الافتراضي بلا مؤثرات، ولا خيار «هادئة» ولا «مرحة» ولا دقات في الإعدادات',
    async () => {
      const p = await page();
      await fxGo(p);
      ok(await p.evaluate(() => FX.style === 'none'), 'الافتراضي ليس بلا مؤثرات');
      ok(await p.isChecked('input[name=fxstyle][value=none]'), 'خيار «بلا مؤثرات» غير محدد');
      ok((await p.inputValue('#fxVol')) === 'mid', '');
      ok(await p.isHidden('#fxMineBox'), 'خانة أصواتي ظاهرة');
      for (const v of ['soft', 'fun'])
        ok(!(await p.$('input[name=fxstyle][value=' + v + ']')), 'الخيار المولَّد ' + v + ' ما زال في الصفحة');
      ok(!(await p.$('#fxTicks')), 'دقات العدّ ما زالت في الصفحة');
    }
  );
  await T('13.2 تغيير الإعدادات يُعلَن ويُحفظ لكل الدروس بعد إعادة فتح التطبيق', async () => {
    const p = await page();
    await fxGo(p);
    await p.check('input[name=fxstyle][value=mine]');
    await waitStatus(p, /المؤثرات: أصواتي/);
    await p.selectOption('#fxVol', 'low');
    await waitStatus(p, /مستوى صوت المؤثرات: منخفض/);
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await fxGo(p);
    ok(await p.isChecked('input[name=fxstyle][value=mine]'), 'لم يُحفظ النوع');
    ok((await p.inputValue('#fxVol')) === 'low', '');
  });
  await T(
    '13.3 نمط قديم محفوظ (هادئة أو مرحة) يُفتح صامتًا بلا خطأ، ولا تُعاد كتابة قيمته المخزّنة، ولا يُولَّد أي صوت',
    async () => {
      const p = await page();
      await p.evaluate(() =>
        Store.set('ts-fx', JSON.stringify({ style: 'fun', ticks: 'all', vol: 'high', mine: {} }), 'x')
      );
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      await fxGo(p);
      ok(await p.evaluate(() => FX.style === 'none'), 'لم يُفتح صامتًا');
      ok(await p.evaluate(() => JSON.parse(Store.get('ts-fx')).style === 'fun'), 'أُعيدت كتابة القيمة المخزّنة');
      for (const k of ['think', 'repeat']) {
        const r = await fxProbe(p, { set: { vol: 'high' }, k });
        ok(r.peak < 0.0001, 'صوت مولَّد ' + k + ': ' + r.peak);
      }
      ok(!p.errors.length, p.errors.join(' | '));
    }
  );
  await T('13.4 بلا ملف «أصواتي» لا يُسمع شيء حتى مع النوع «أصواتي»، ولا يسقط على جرس', async () => {
    const p = await page();
    const r = await fxProbe(p, { set: { style: 'mine', ticks: 'all', vol: 'high' }, k: 'think' });
    ok(r.peak < 0.0001, 'صوت مولَّد: ' + r.peak);
    const q = await fxProbe(p, { k: 'repeat' });
    ok(q.peak < 0.0001, '«ردّد» أصدر صوتًا');
  });
  await T('13.5 مستوى الصوت: منخفض أهدأ من متوسط، ومتوسط أهدأ من مرتفع (على صوت يختاره المعلّم)', async () => {
    const p = await page();
    await fxGo(p);
    await p.check('input[name=fxstyle][value=mine]');
    await p.evaluate(() => {
      fxWhich = 'reveal';
    });
    await p.setInputFiles('#fxFile', A880);
    await waitStatus(p, /صار صوت ظهور الإجابة/);
    const v = [];
    for (const vol of ['low', 'mid', 'high']) v.push((await fxProbe(p, { set: { vol }, k: 'think' })).peak);
    ok(v[0] < v[1] && v[1] < v[2], v.join(','));
  });
  await T('13.6 «أصواتي»: يُختار ملف لظهور الإجابة فيُسمع في مكانه، ويُعلن اسمه، ويبقى بعد إعادة الفتح', async () => {
    const p = await page();
    await fxGo(p);
    await p.check('input[name=fxstyle][value=mine]');
    await waitStatus(p, /اختر الآن صوت ظهور الإجابة/);
    ok(await p.isVisible('#fxPickReveal'), '');
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#fxPickReveal')]);
    await fc.setFiles(A880);
    await waitStatus(p, /صار صوت ظهور الإجابة: reveal\.wav/);
    ok(/صوت ظهور الإجابة: reveal\.wav/.test(await p.textContent('#fxMineSum')), 'الملخص');
    const r = await fxProbe(p, {
      k: 'think',
      set: { vol: 'mid' },
      w: [
        [5.2, 5.9],
        [0, 5]
      ]
    });
    ok(r.w[0] > 0.3, 'صوتي لم يُسمع: ' + r.w[0]);
    ok(r.w[1] < 0.005, 'صوت قبل موعده');
    const rep = await fxProbe(p, { k: 'repeat' });
    ok(rep.peak < 0.0001, '«ردّد» دون ملف يجب أن يبقى صامتًا');
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    const r2 = await fxProbe(p, { k: 'think', w: [[5.2, 5.9]] });
    ok(r2.w[0] > 0.3, 'لم يبقَ صوتي بعد إعادة الفتح');
  });
  await T('13.7 صوت أطول من ٨ ثوانٍ أو ملف تالف يُرفض بإعلان واضح، و«احذف أصواتي» يُسكت', async () => {
    const p = await page();
    await fxGo(p);
    await p.check('input[name=fxstyle][value=mine]');
    await p.evaluate(() => {
      fxWhich = 'repeat';
    });
    await p.setInputFiles('#fxFile', ALONG);
    await waitStatus(p, /يجب ألا يزيد على ٨ ثوانٍ/);
    await p.setInputFiles('#fxFile', BAD);
    await waitStatus(p, /تعذّرت قراءة هذا الملف/);
    ok(await p.evaluate(() => !FX.mine.repeat), 'قُبل ملف مرفوض');
    await p.evaluate(() => {
      fxWhich = 'reveal';
    });
    await p.setInputFiles('#fxFile', A880);
    await waitStatus(p, /صار صوت ظهور الإجابة/);
    await p.click('#fxClearMine');
    await waitStatus(p, /حُذفت أصواتك/);
    ok(await p.evaluate(() => !FX.mine.reveal), 'لم تُحذف');
  });
  await T(
    '13.8 زرّا «استمع» يشغّلان صوت المعلّم أو يطلبان اختياره دون أخطاء، وفحص axe على الإعدادات مع خانة أصواتي',
    async () => {
      const p = await page();
      await fxGo(p);
      await p.check('input[name=fxstyle][value=mine]');
      await p.evaluate(() => {
        fxWhich = 'reveal';
      });
      await p.setInputFiles('#fxFile', A880);
      await waitStatus(p, /صار صوت ظهور الإجابة/);
      await p.click('#fxTry');
      await p.waitForFunction(() => window.__fxLast && window.__fxLast.kind === 'think');
      ok(await p.evaluate(() => __fxLast.peak > 0.05), 'صامت');
      await p.click('#fxTryRep');
      await waitStatus(p, /اختر صوتك لهذا الموضع أولًا/);
      await p.waitForTimeout(400);
      const r = await axe(p);
      ok(!r.length, r.join(', '));
      ok(!p.errors.length, p.errors.join(' | '));
    }
  );
  await T('13.9 فيديو بمؤثرات «أصواتي» يُصدَّر وفيه صوت', async () => {
    const p = await page();
    await fxGo(p);
    await p.check('input[name=fxstyle][value=mine]');
    await p.evaluate(() => {
      fxWhich = 'reveal';
    });
    await p.setInputFiles('#fxFile', A880);
    await waitStatus(p, /صار صوت ظهور الإجابة/);
    await setLesson(p, {
      name: 'م',
      world: 'buds',
      palette: 'sky',
      defDur: 2,
      sfx: true,
      slides: [sl('سؤال ثم جواب', { question: 'س', reply: 'ج' })]
    });
    const d = await download(p, '#vidBtn', 120000);
    ok(
      probe(d.buf, d.name.split('.').pop()).streams.some(x => x.codec_type === 'audio'),
      'لا صوت'
    );
  });
  // ١٤ — مقاطع الفيديو والصوت
  const VCLIP = path.join(FX, 'clip.webm'),
    VSIL = path.join(FX, 'silent.webm'),
    BADV = path.join(FX, 'bad.webm');
  fs.writeFileSync(BADV, 'not a video');
  execFileSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc=size=640x360:rate=25:duration=4',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=500:duration=4',
    '-c:v',
    'libvpx',
    '-b:v',
    '400k',
    '-c:a',
    'libopus',
    '-shortest',
    VCLIP
  ]);
  execFileSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc=size=320x180:rate=25:duration=3',
    '-c:v',
    'libvpx',
    VSIL
  ]);
  const NARR = wav('narr.wav', 3, 300, 44100, 12000),
    LOUD = wav('loud.wav', 3, 500, 44100, 30000),
    QUIET = wav('quiet.wav', 3, 700, 44100, 2000),
    SILW = wav('sil.wav', 2, 440, 44100, 0);
  const MEDL = [
    'مقطع فيديو',
    'فيديو بملء الشاشة',
    'فيديو وشرح',
    'شاهد وأجب',
    'مقطع صوتي',
    'استمع ثم ردّد',
    'استمع وأجب',
    'قارن بين قراءتين'
  ];
  async function addMed(p, k, file, re = /أضيف|تعذّر|ليس|صامت|أكبر|أطول/) {
    await p.evaluate(() => {
      document.getElementById('status').textContent = '';
    });
    await p.setInputFiles('#mFile_' + k, file);
    return waitStatus(p, re, 30000);
  }
  async function medLesson(p, layout, vals = {}, o = {}) {
    await setLesson(
      p,
      Object.assign(
        { name: 'مقاطع', world: 'buds', palette: 'sky', defDur: 3, sfx: false, slides: [sl(layout, vals)] },
        o
      )
    );
    await p.evaluate(() => App.go('t-slide'));
  }
  const ANA = `window.__a={win:(L,SR,a,b)=>{const i0=Math.max(0,Math.round(a*SR)),i1=Math.min(L.length,Math.round(b*SR));let s=0,z=0,pk=0;for(let i=i0;i<i1;i++){s+=L[i]*L[i];pk=Math.max(pk,Math.abs(L[i]));if(i>i0&&(L[i-1]<0)!==(L[i]<0))z++}const n=Math.max(1,i1-i0);return{rms:Math.sqrt(s/n),pk,hz:Math.round(z/2/((i1-i0)/SR))}}}`;
  await T(
    '14.1 مجموعة «الفيديو والصوت» فيها ثمانية أنماط تُرسم في كل العوالم بمقطع وبدونه، وبدونه تنبيه واضح',
    async () => {
      const p = await page();
      await medLesson(p, 'مقطع فيديو');
      const g = await p.evaluate(() => GROUPS['الفيديو والصوت']);
      ok(JSON.stringify(g) === JSON.stringify(MEDL), g);
      const r = await p.evaluate(L => {
        const out = [];
        for (const wk in WORLDS)
          for (const k of L) {
            const s = newSlide(k);
            const c = document.createElement('canvas');
            c.width = 480;
            c.height = 270;
            try {
              const w = render(
                c.getContext('2d'),
                s,
                { world: wk, palette: Object.keys(WORLDS[wk].pal)[0], slides: [s] },
                Infinity,
                {}
              ).warn;
              if (!w.some(m => /لم تُضف (مقطع الفيديو|المقطع الصوتي)/.test(m))) out.push(k + ' بلا تنبيه');
            } catch (e) {
              out.push(k + ': ' + e.message);
            }
          }
        return out;
      }, MEDL);
      ok(!r.length, r.join(' | '));
    }
  );
  await T('14.2 إضافة فيديو: يُعلن اسمه ومدته ومستوى صوته وخطوة تشغيله، ويُحفظ وصفه وتُرسم صورته', async () => {
    const p = await page();
    await medLesson(p, 'مقطع فيديو');
    const a = await addMed(p, 'vid', VCLIP);
    ok(/أضيف مقطع الفيديو «clip\.webm»، مدته ٤ ثوانٍ/.test(a) && /صوته/.test(a) && /الخطوة ١/.test(a), a);
    const m = await p.evaluate(() => S().media.vid);
    ok(
      m.kind === 'video' && Math.abs(m.dur - 4) < 0.2 && m.hasA && m.w === 640 && m.peaks.length === 120,
      JSON.stringify(m).slice(0, 200)
    );
    ok(/مقطع الفيديو: clip\.webm، مدته ٤ ثوانٍ/.test(await p.evaluate(() => describe(S(), lesson))), 'الوصف');
    ok(await p.evaluate(() => !checks(cur).some(x => /مقطع/.test(x))), 'تنبيه رغم وجود المقطع');
    const d = await p.evaluate(async () => {
      const a = await full(0, Infinity, 480, 270),
        b = document.createElement('canvas');
      b.width = 480;
      b.height = 270;
      const s = JSON.parse(JSON.stringify(S()));
      delete s.media;
      render(b.getContext('2d'), s, lesson, Infinity, {});
      const x = a.getContext('2d').getImageData(0, 0, 480, 270).data,
        y = b.getContext('2d').getImageData(0, 0, 480, 270).data;
      let n = 0;
      for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) > 40) n++;
      return n;
    });
    ok(d > 5000, 'صورة الفيديو لم تُرسم: ' + d);
  });
  await T('14.3 الملفات غير المناسبة تُرفض برسالة واضحة، والفيديو الصامت يُقبل ويُذكر أنه بلا صوت', async () => {
    const p = await page();
    await medLesson(p, 'مقطع فيديو');
    ok(/ليس مقطع فيديو/.test(await addMed(p, 'vid', PNG)), 'صورة');
    ok(/تعذّر تشغيل الفيديو/.test(await addMed(p, 'vid', BADV)), 'فيديو تالف');
    const sv = await addMed(p, 'vid', VSIL);
    ok(/بلا صوت/.test(sv), sv);
    ok(await p.isDisabled('#mTry_vid'), 'زر الاستماع لفيديو صامت');
    await medLesson(p, 'مقطع صوتي');
    ok(/صامت/.test(await addMed(p, 'aud1', SILW)), 'صوت صامت');
    ok(/تعذّرت قراءة الملف الصوتي/.test(await addMed(p, 'aud1', BAD)), 'ملف تالف');
    ok(await p.evaluate(() => !S().media || !S().media.aud1), 'قُبل ملف مرفوض');
  });
  await T(
    '14.4 الجدول الزمني: عند خطوة المقطع يتوقف صوت المعلّم ويُشغَّل المقطع كاملًا ثم يكمل، وتزيد مدة الشريحة بطول المقطع',
    async () => {
      const p = await page();
      await medLesson(p, 'مقطع فيديو', { title: 'ش', caption: 'ت' });
      await p.setInputFiles('#audioFile', NARR);
      await waitStatus(p, /أُرفق/);
      await addMed(p, 'vid', VCLIP);
      const r = await p.evaluate(() => {
        const o = timeline()[0];
        return {
          dur: o.dur,
          content: o.content,
          p: o.pauses.map(x => [x.kind, +x.sec.toFixed(2), +x.s.toFixed(2)]),
          times: o.times
        };
      });
      const c = r.p.find(x => x[0] === 'clip');
      ok(c && Math.abs(c[1] - (4 + 0.7)) < 0.15, JSON.stringify(r));
      ok(Math.abs(r.dur - (r.content + c[1])) < 0.05, 'المدة ' + JSON.stringify(r));
      ok(Math.abs(c[2] - r.times[0]) < 0.01, 'المقطع يبدأ مع خطوته');
    }
  );
  await T('14.5 الصوت: كلام المعلّم قبل المقطع، ثم صوت المقطع وحده دون تداخل، ثم يكمل كلامه من حيث توقف', async () => {
    const p = await page();
    await medLesson(p, 'مقطع فيديو', { title: 'ش', caption: 'ت' });
    await p.setInputFiles('#audioFile', NARR);
    await waitStatus(p, /أُرفق/);
    await addMed(p, 'vid', VCLIP);
    await p.evaluate(ANA);
    const r = await p.evaluate(async () => {
      const o = timeline()[0],
        SR = 48000,
        [L] = await slideTrack(o, SR, false),
        c = o.pauses.find(x => x.kind === 'clip'),
        w = (a, b) => __a.win(L, SR, a, b);
      return {
        before: w(o.lead + 0.1, c.s - 0.05),
        during: w(c.s + c.pre + 0.3, c.s + c.pre + 3.5),
        gapA: w(c.s + 0.02, c.s + c.pre - 0.05),
        after: w(c.e + 0.1, c.e + 1)
      };
    });
    ok(Math.abs(r.before.hz - 300) < 15, 'قبل المقطع: ' + JSON.stringify(r.before));
    ok(Math.abs(r.during.hz - 500) < 15, 'أثناء المقطع يجب أن يُسمع المقطع وحده: ' + JSON.stringify(r.during));
    ok(r.gapA.pk < 0.02, 'فاصل قبل المقطع');
    ok(Math.abs(r.after.hz - 300) < 15 && r.after.rms > 0.05, 'بعد المقطع: ' + JSON.stringify(r.after));
  });
  await T(
    '14.6 مستوى الصوت: المقطع العالي يُخفض والخافت يُرفع ليقاربا صوت المعلّم، و«أعلى» و«أخفض» يعملان، ولا تشويش',
    async () => {
      const p = await page();
      await setLesson(p, {
        name: 'م',
        world: 'buds',
        palette: 'sky',
        defDur: 3,
        sfx: false,
        slides: [sl('مقطع صوتي'), sl('قارن بين قراءتين')]
      });
      await p.evaluate(() => App.go('t-slide'));
      await p.setInputFiles('#audioFile', NARR);
      await waitStatus(p, /أُرفق/);
      await p.evaluate(() => {
        cur = 1;
        syncAll();
      });
      const la = await addMed(p, 'aud1', LOUD);
      ok(/أعلى/.test(la), la);
      const qa = await addMed(p, 'aud2', QUIET);
      ok(/أخفض/.test(qa), qa);
      await p.evaluate(ANA);
      const r = await p.evaluate(async () => {
        const s = S(),
          db = x => 20 * Math.log10(x),
          nr = await narrRef(),
          o = {};
        for (const k of ['aud1', 'aud2']) {
          const b = await clipBuf(s.media[k], 48000);
          o[k] = {
            db: +(db(__a.win(b.L, 48000, 0.2, 2.8).rms) - db(nr)).toFixed(2),
            pk: b.L.reduce((q, x) => Math.max(q, Math.abs(x)), 0)
          };
        }
        s.media.aud1.vol = 'high';
        const hi = __a.win((await clipBuf(s.media.aud1, 48000)).L, 48000, 0.2, 2.8).rms;
        s.media.aud1.vol = 'low';
        const lo = __a.win((await clipBuf(s.media.aud1, 48000)).L, 48000, 0.2, 2.8).rms;
        s.media.aud1.vol = 'auto';
        const au = __a.win((await clipBuf(s.media.aud1, 48000)).L, 48000, 0.2, 2.8).rms;
        return { o, hi, lo, au };
      });
      for (const k of ['aud1', 'aud2']) {
        ok(Math.abs(r.o[k].db) < 1.5, k + ' فرق المستوى ' + r.o[k].db + ' ديسيبل');
        ok(r.o[k].pk <= 1, k + ' تشويش');
      }
      ok(r.lo < r.au && r.au < r.hi, JSON.stringify(r));
    }
  );
  await T('14.7 لا طقطقة: بداية المقطع ونهايته تتدرجان من الصمت وإليه، حتى مع القص من منتصف الصوت', async () => {
    const p = await page();
    await medLesson(p, 'مقطع صوتي');
    await addMed(p, 'aud1', LOUD);
    const r = await p.evaluate(async () => {
      const m = S().media.aud1;
      m.from = 0.53;
      m.to = 2.21;
      const b = await clipBuf(m, 48000);
      return {
        a: Math.abs(b.L[0]),
        z: Math.abs(b.L[b.L.length - 1]),
        mid: Math.max(...Array.from(b.L.subarray(24000, 24100)).map(Math.abs)),
        len: b.L.length / 48000
      };
    });
    ok(r.a < 0.01 && r.z < 0.01, JSON.stringify(r));
    ok(r.mid > 0.1, 'الوسط صامت');
    ok(Math.abs(r.len - 1.68) < 0.02, 'طول المقصوص ' + r.len);
  });
  await T('14.8 القص من الواجهة: البداية والنهاية تُعلنان، والقيم الخاطئة تُرفض بشرح', async () => {
    const p = await page();
    await medLesson(p, 'مقطع فيديو');
    await addMed(p, 'vid', VCLIP);
    await p.fill('#mFrom_vid', '١');
    await p.press('#mFrom_vid', 'Tab');
    await waitStatus(p, /يبدأ المقطع من ثانية واحدة.*أي ٣ ثوانٍ/);
    await p.fill('#mTo_vid', '0.5');
    await p.press('#mTo_vid', 'Tab');
    await waitStatus(p, /نهاية المقطع يجب أن تكون بعد بدايته/);
    await p.fill('#mTo_vid', '3');
    await p.press('#mTo_vid', 'Tab');
    await waitStatus(p, /ينتهي المقطع عند ٣ ثوانٍ.*أي ثانيتان/);
    await p.fill('#mFrom_vid', '9');
    await p.press('#mFrom_vid', 'Tab');
    await waitStatus(p, /لا يمكن أن يبدأ عند ٩ ثوانٍ/);
    const r = await p.evaluate(() => {
      const m = S().media.vid,
        c = timeline()[0].pauses.find(x => x.kind === 'clip');
      return { from: m.from, to: m.to, len: c.len };
    });
    ok(r.from === 1 && r.to === 3 && Math.abs(r.len - 2) < 0.01, JSON.stringify(r));
  });
  await T(
    '14.9 التكرار ومهلة «ردّد»: المقطع يُسمع مرتين بينهما فاصل، ثم عدّ تنازلي «ردّد» بطوله؛ و«استمع ثم ردّد» يبدأ بالمهلة جاهزة',
    async () => {
      const p = await page();
      await medLesson(p, 'استمع ثم ردّد');
      await addMed(p, 'aud1', LOUD);
      ok((await p.inputValue('#mAfter_aud1')) === 'repeat', 'المهلة غير مفعلة افتراضيًا');
      await p.selectOption('#mRep_aud1', '2');
      await waitStatus(p, /يُشغَّل المقطع مرتين/);
      await p.evaluate(ANA);
      const r = await p.evaluate(async () => {
        const o = timeline()[0],
          [L] = await slideTrack(o, 48000, false),
          c = o.pauses.find(x => x.kind === 'clip'),
          rp = o.pauses.find(x => x.kind === 'repeat'),
          w = (a, b) => __a.win(L, 48000, a, b).rms,
          t0 = c.s + c.pre;
        return {
          one: w(t0 + 0.5, t0 + 2.5),
          gap: w(t0 + 3.1, t0 + 3.6),
          two: w(t0 + 3.7 + 0.5, t0 + 3.7 + 2.5),
          rp: rp && [+rp.sec.toFixed(1), +(rp.s - c.e).toFixed(2)],
          sec: +c.sec.toFixed(2)
        };
      });
      ok(r.one > 0.05 && r.two > 0.05 && r.gap < 0.005, JSON.stringify(r));
      ok(r.rp && r.rp[0] === 5 && r.rp[1] === 0, 'مهلة ردّد ' + JSON.stringify(r.rp));
      ok(Math.abs(r.sec - (0.3 + 3 + 0.7 + 3 + 0.4)) < 0.05, 'المدة ' + r.sec);
      const dp = await p.evaluate(async () => {
        const tl = timeline(),
          rp = tl[0].pauses.find(x => x.kind === 'repeat'),
          c = document.createElement('canvas');
        c.width = 480;
        c.height = 270;
        await compose(c.getContext('2d'), tl, rp.s + 1, stateMaker(480, 270));
        const d = c.getContext('2d').getImageData(70, 70, 1, 1).data;
        return [d[0], d[1], d[2]];
      });
      ok(dp.join() !== '0,0,0', 'لا عدّاد');
    }
  );
  await T('14.10 «يستمر صوتك والمقطع صامت»: لا يتوقف صوت المعلّم ولا يُسمع المقطع، والفيديو يُعرض فوق كلامه', async () => {
    const p = await page();
    await medLesson(p, 'مقطع فيديو', { title: 'ش', caption: '' });
    await p.setInputFiles('#audioFile', NARR);
    await waitStatus(p, /أُرفق/);
    await addMed(p, 'vid', VCLIP);
    await p.selectOption('#mMode_vid', 'mute');
    await waitStatus(p, /يستمر صوتك أثناء الفيديو/);
    await p.evaluate(ANA);
    const r = await p.evaluate(async () => {
      const o = timeline()[0],
        [L] = await slideTrack(o, 48000, false),
        c = o.clips[0];
      return {
        n: o.pauses.length,
        mute: c.mute,
        dur: o.dur,
        end: c.e,
        w: __a.win(L, 48000, c.s + 0.2, Math.min(c.e, o.lead + 2.8))
      };
    });
    ok(r.n === 0 && r.mute, 'دخل المقطع في المهلات ' + JSON.stringify(r));
    ok(Math.abs(r.w.hz - 300) < 15, 'يجب أن يُسمع صوت المعلّم وحده ' + JSON.stringify(r.w));
    ok(r.dur >= r.end, 'الشريحة تنتهي قبل الفيديو');
  });
  await T('14.11 أثناء المقطع تُرسم إطارات الفيديو الحقيقية وتتغير، وقبله تظهر صورته مع زر التشغيل', async () => {
    const p = await page();
    await medLesson(p, 'مقطع فيديو', { title: 'ش' });
    await addMed(p, 'vid', VCLIP);
    const r = await p.evaluate(async () => {
      const tl = timeline(),
        c = tl[0].pauses.find(x => x.kind === 'clip'),
        SM = stateMaker(480, 270),
        shot = async T => {
          const cv = document.createElement('canvas');
          cv.width = 480;
          cv.height = 270;
          await compose(cv.getContext('2d'), tl, T, SM);
          return cv.getContext('2d').getImageData(80, 60, 320, 170).data;
        };
      const a = await shot(c.s + c.pre + 0.5),
        b = await shot(c.s + c.pre + 2.5),
        z = await shot(0.05);
      let ab = 0,
        az = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) > 60) ab++;
        if (Math.abs(a[i] - z[i]) + Math.abs(a[i + 1] - z[i + 1]) > 60) az++;
      }
      return { ab, az };
    });
    ok(r.ab > 50, 'الإطارات لا تتغير: ' + r.ab);
    ok(r.az > 50, 'لا فرق بين الصورة والتشغيل: ' + r.az);
  });
  await T('14.12 تصدير فيديو فيه مقطع فيديو ومقطع صوتي: المدة صحيحة وفيه صوت ودون أخطاء', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'م',
      world: 'buds',
      palette: 'sky',
      defDur: 2,
      sfx: false,
      slides: [sl('مقطع فيديو', { title: 'ش' }), sl('استمع ثم ردّد')]
    });
    await p.evaluate(() => App.go('t-slide'));
    await addMed(p, 'vid', VCLIP);
    await p.evaluate(() => {
      cur = 1;
      syncAll();
    });
    await addMed(p, 'aud1', QUIET);
    const T0 = await p.evaluate(() => total(timeline()));
    const t1 = Date.now();
    const d = await download(p, '#vidBtn', 180000);
    const pr = probe(d.buf, d.name.split('.').pop());
    ok(
      pr.streams.some(x => x.codec_type === 'audio'),
      'لا صوت'
    );
    ok(Math.abs(+pr.format.duration - T0) < 0.6, 'المدة ' + pr.format.duration + ' بدل ' + T0);
    ok(!p.errors.length, p.errors.join(' | '));
    results.push([
      'ℹ️',
      'مدة تصدير فيديو طوله ' + Math.round(T0) + ' ثانية: ' + Math.round((Date.now() - t1) / 1000) + ' ثانية'
    ]);
  });
  await T('14.13 زر «استمع إلى المقطع» يشغّل الصوت بعد ضبطه ويُعلن مدته، والضغط ثانية يوقفه', async () => {
    const p = await page();
    await medLesson(p, 'مقطع صوتي');
    await addMed(p, 'aud1', LOUD);
    await p.click('#mTry_aud1');
    await waitStatus(p, /يُشغَّل المقطع بعد ضبط مستواه، مدته ٣ ثوانٍ/);
    ok(await p.evaluate(() => __clipTry.gain < 0.6 && __clipTry.peak <= 1), '');
    await p.click('#mTry_aud1');
    await waitStatus(p, /أُوقف المقطع/);
  });
  await T('14.14 PowerPoint: المقطع الصوتي يُدرج مقصوصًا ومضبوطًا، وفيديو WebM يُنبَّه أنه غير مدعوم', async () => {
    const p = await page();
    await setLesson(p, { name: 'م', world: 'buds', palette: 'sky', slides: [sl('مقطع صوتي'), sl('مقطع فيديو')] });
    await p.evaluate(() => App.go('t-slide'));
    await addMed(p, 'aud1', LOUD);
    await p.evaluate(() => {
      S().media.aud1.to = 1.5;
    });
    await p.evaluate(() => {
      cur = 1;
      syncAll();
    });
    await addMed(p, 'vid', VCLIP);
    await p.evaluate(() => App.go('t-export'));
    const d = await download(p, '#pptBtn', 120000);
    const z = await JSZip.loadAsync(d.buf);
    const media = Object.keys(z.files).filter(f => /ppt\/media\/.*\.wav$/.test(f));
    ok(
      media.length === 1,
      'ملفات: ' +
        Object.keys(z.files)
          .filter(f => /media/.test(f))
          .join(',')
    );
    const w = await z.file(media[0]).async('nodebuffer');
    const secs = (w.length - 44) / (24000 * 2);
    ok(Math.abs(secs - 1.5) < 0.05, 'طول الصوت ' + secs);
    await waitStatus(p, /مقطع صوتي مضبوط.*لا يدعمها PowerPoint/);
  });
  await T('14.15 ملف الدرس يحفظ المقاطع، وفتحه على جهاز آخر يعيدها وتعمل', async () => {
    const p = await page();
    await medLesson(p, 'مقطع فيديو', { title: 'ش' });
    await addMed(p, 'vid', VCLIP);
    await p.evaluate(() => App.go('t-file'));
    const d = await download(p, '#saveProj');
    const z = await JSZip.loadAsync(d.buf);
    const id = JSON.parse(await z.file('lesson.json').async('string')).slides[0].media.vid.id;
    ok(z.file('media/' + id), 'المقطع غير محفوظ');
    const ctx2 = await browser.newContext();
    const q = await page({ ctx: ctx2 });
    const f = path.join(FX, 'm.tajweed.zip');
    fs.writeFileSync(f, d.buf);
    await q.evaluate(() => App.go('t-file'));
    await q.setInputFiles('#openFile', f);
    await waitStatus(q, /فُتح الدرس/);
    const r = await q.evaluate(async () => {
      const s = lesson.slides[0];
      const b = await clipBuf(s.media.vid, 48000);
      await ensureMed(s);
      return { len: b && b.L.length / 48000, poster: !!medOpt(s).vid.poster };
    });
    ok(Math.abs(r.len - 4) < 0.1 && r.poster, JSON.stringify(r));
    await ctx2.close();
  });
  await T(
    '14.16 تشغيل الدرس داخل الأداة يمر بالمقطع: الفيديو يعمل صامتًا والصوت من مسار الدرس، ويتوقف مع الإيقاف',
    async () => {
      const p = await page();
      await medLesson(p, 'مقطع فيديو', { title: 'ش' });
      await addMed(p, 'vid', VCLIP);
      await p.evaluate(() => {
        S().reveal = false;
        syncAll();
      });
      await p.click('#playAll');
      await p.waitForTimeout(2000);
      const r = await p.evaluate(() => {
        const v = [...vids.values()][0];
        return { t: v.currentTime, muted: v.muted, paused: v.paused };
      });
      ok(r.t > 0.5 && r.muted && !r.paused, JSON.stringify(r));
      await p.click('#stopPlay');
      await p.waitForTimeout(300);
      ok(await p.evaluate(() => [...vids.values()].every(v => v.paused)), 'الفيديو لم يتوقف');
      ok(!p.errors.length, p.errors.join(' | '));
    }
  );
  await T('14.17 فحص axe على شاشة الشريحة مع حقول المقطع، وكل عناصرها لها أسماء مقروءة', async () => {
    const p = await page();
    await medLesson(p, 'قارن بين قراءتين');
    await addMed(p, 'aud1', LOUD);
    await p.waitForTimeout(400);
    const r = await axe(p);
    ok(!r.length, r.join(', '));
    const un = await p.evaluate(() =>
      [...document.querySelectorAll('fieldset.media input:not([type=file]), fieldset.media select')]
        .filter(x => !x.labels || !x.labels.length)
        .map(x => x.id)
    );
    ok(!un.length, un.join(','));
  });
  await T('14.18 النص الكامل للدرس يحتفظ بالمقاطع عند التعديل، والفحص يذكر المقطع الناقص', async () => {
    const p = await page();
    await setLesson(p, {
      name: 'م',
      world: 'buds',
      palette: 'sky',
      slides: [sl('مقطع صوتي', { title: 'أ' }), sl('مقطع فيديو', { title: 'ب' })]
    });
    await p.evaluate(() => App.go('t-slide'));
    await addMed(p, 'aud1', LOUD);
    ok(await p.evaluate(() => checks(1).some(m => /لم تُضف مقطع الفيديو/.test(m))), 'الفحص');
    const r = await p.evaluate(() => {
      const t = toText().replace('العنوان: أ', 'العنوان: ج');
      return t;
    });
    ok(!/clip|loud/.test(r), 'النص يحوي اسم الملف');
    await p.fill('#txt', r);
    await p.click('#txtIn');
    await waitStatus(p, /أُنشئت شريحتان من النص/);
    ok((await p.evaluate(() => lesson.slides[0].vals.title)) === 'ج', 'لم يُطبَّق النص');
    const m = await p.evaluate(
      () => lesson.slides[0].media && lesson.slides[0].media.aud1 && lesson.slides[0].media.aud1.name
    );
    ok(m === 'loud.wav', 'ضاع المقطع: ' + m);
  });
  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.filter(r => r[0] === '❌').length;
  const md =
    `# نتائج اختبارات استوديو دروس التجويد\n\nنجح ${pass} وفشل ${fail} — المدة ${Math.round((Date.now() - t0) / 1000)} ثانية\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(require('./lib').results('tajweed'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})();
