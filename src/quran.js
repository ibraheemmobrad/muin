/* ---------- المصحف: نص مجمع الملك فهد لطباعة المصحف الشريف (UthmanicHafs v3.0، رواية حفص) ----------
   البيانات مضغوطة في ملف بجانب التطبيق (أو داخله في نسخة الملف الواحد)، وتُفك عند أول استعمال فقط. انظر vendor/quran/SOURCE.md */
const QURL = '/*QDATA*/';
const QAR = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const QNAT = s =>
  String(s)
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
/* تطبيع للبحث والمطابقة: يحذف الحركات والعلامات والحروف الصغيرة، ويوحّد صور الألف والياء والتاء المربوطة والهمزة */
const QSTRIP = /[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿـۥۦ‌‍]/g;
function qn(t) {
  return String(t || '')
    .replace(QSTRIP, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^ء-ي\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const QALIAS = {
  عم: 78,
  النبا: 78,
  تبارك: 67,
  الحمد: 1,
  'ام الكتاب': 1,
  يس: 36,
  ياسين: 36,
  'بني اسرائيل': 17,
  الاسراء: 17,
  المومن: 40,
  غافر: 40,
  'حم السجده': 41,
  فصلت: 41,
  السجده: 32,
  'الم السجده': 32,
  الدهر: 76,
  الانسان: 76,
  'هل اتي': 76,
  براءه: 9,
  التوبه: 9,
  القتال: 47,
  محمد: 47,
  المجادله: 58,
  المجادلة: 58,
  الطلاق: 65,
  التحريم: 66,
  الملك: 67,
  المعارج: 70,
  سال: 70,
  الملايكه: 35,
  فاطر: 35,
  قريش: 106,
  لايلاف: 106,
  الاخلاص: 112,
  التوحيد: 112,
  المعوذتين: 113,
  الفلق: 113,
  الناس: 114,
  الكافرون: 109,
  الكافرين: 109,
  المسد: 111,
  تبت: 111,
  اللهب: 111,
  الماعون: 107,
  ارايت: 107
};
const Q = {
  data: null,
  p: null,
  load() {
    if (this.data) return Promise.resolve(this.data);
    if (!this.p)
      this.p = (async () => {
        /* في الملف الواحد البيانات مضمّنة (data:) فتُفكّ هنا مباشرة: صفحات مثل Claude تمنع جلبها بـ fetch */
        const bin = QURL.startsWith('data:')
          ? Uint8Array.from(atob(QURL.slice(QURL.indexOf(',') + 1)), c => c.charCodeAt(0))
          : new Uint8Array(await (await fetch(QURL)).arrayBuffer());
        /* إن فكّ الخادم الضغط في الطريق وصل نصًا جاهزًا */
        const gz = bin[0] === 0x1f && bin[1] === 0x8b;
        const txt = gz
          ? await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
          : new TextDecoder().decode(bin);
        const d = JSON.parse(txt);
        this.index(d);
        this.data = d;
        return d;
      })().catch(e => {
        this.p = null;
        throw e;
      });
    return this.p;
  },
  ready() {
    return !!this.data;
  },
  index(d) {
    const st = [];
    let k = 0;
    d.s.forEach(([, c]) => {
      st.push(k);
      k += c;
    });
    d.start = st;
    d.names = d.s.map(([n]) => String(n).replace(QSTRIP, ''));
    const nm = {};
    d.names.forEach((n, i) => {
      const a = qn(n);
      nm[a] = i + 1;
      nm[a.replace(/^ال/, '')] = i + 1;
    });
    Object.entries(QALIAS).forEach(([a, i]) => {
      nm[a] = i;
      nm[a.replace(/^ال/, '')] = i;
    });
    d.nm = nm;
    /* تيّاران للمطابقة: الإملائي والعثماني بعد التطبيع، مع خريطة من موضع الحرف إلى الآية */
    for (const key of ['i', 'u']) {
      let s = ' ';
      const off = [];
      d[key].forEach((t, j) => {
        off.push(s.length);
        s += qn(t) + ' ';
      });
      d['S' + key] = s;
      d['O' + key] = off;
    }
  },
  surahName(n) {
    return this.data.names[n - 1];
  },
  abs(s, a) {
    return this.data.start[s - 1] + a - 1;
  },
  at(k) {
    const d = this.data;
    let lo = 0,
      hi = 113;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (d.start[m] <= k) lo = m;
      else hi = m - 1;
    }
    return { s: lo + 1, a: k - d.start[lo] + 1 };
  },
  get(s, a1, a2 = a1) {
    const d = this.data,
      out = [];
    for (let a = a1; a <= a2; a++) {
      const k = this.abs(s, a);
      out.push({ s, a, u: d.u[k], i: d.i[k] });
    }
    return out;
  },
  count(s) {
    return this.data.s[s - 1][1];
  },
  surahOf(name) {
    const x = qn(String(name).replace(/^\s*سور[ةه]\s*/, ''));
    if (!x) return 0;
    const d = this.data;
    if (d.nm[x]) return d.nm[x];
    if (d.nm[x.replace(/^ال/, '')]) return d.nm[x.replace(/^ال/, '')];
    const c =
      x.length > 2
        ? [
            ...new Set(
              Object.keys(d.nm)
                .filter(k => k.startsWith(x))
                .map(k => d.nm[k])
            )
          ]
        : [];
    return c.length === 1 ? c[0] : 0;
  },
  /* يفهم: البقرة ٢٥٥ — البقرة ٢٥٥ إلى ٢٥٧ — ٢:٢٥٥ — سورة الإخلاص — الآية ٥ من الملك — أو كلمات من الآية */
  find(q) {
    const d = this.data,
      raw = QNAT(String(q || '')).trim();
    if (!raw) return { error: 'اكتب اسم السورة ورقم الآية، أو كلمات من الآية.' };
    const rng = (s, a, b) => {
      if (!s) return null;
      const n = this.count(s);
      b = b || a;
      if (a < 1 || a > n) return { error: `سورة ${this.surahName(s)} فيها ${QAR(n)} آية، فلا توجد الآية ${QAR(a)}.` };
      if (b < a) [a, b] = [b, a];
      if (b > n) b = n;
      if (b - a + 1 > 40) return { error: 'المدى طويل؛ اختر أربعين آية على الأكثر.' };
      return { kind: 'ref', items: this.get(s, a, b) };
    };
    let m = raw.match(/^(\d{1,3})\s*[:：/]\s*(\d{1,3})(?:\s*(?:-|–|إلى|الى|حتى)\s*(\d{1,3}))?$/);
    if (m) return +m[1] >= 1 && +m[1] <= 114 ? rng(+m[1], +m[2], m[3] && +m[3]) : { error: 'رقم السورة بين ١ و١١٤.' };
    m = raw.match(
      /^(?:الآية|الاية|آية|اية)\s*(\d{1,3})(?:\s*(?:-|–|إلى|الى|حتى)\s*(\d{1,3}))?\s*(?:من|في)\s*(?:سورة\s*)?(.+)$/
    );
    if (m) {
      const s = this.surahOf(m[3]);
      if (s) return rng(s, +m[1], m[2] && +m[2]);
    }
    m = raw.match(
      /^(?:سورة\s*)?(.+?)\s*(?:،|,)?\s*(?:الآيات|الايات|الآية|الاية|آية|اية|آيات|ايات)?\s*(?:من\s*)?(\d{1,3})(?:\s*(?:-|–|إلى|الى|حتى)\s*(\d{1,3}))?$/
    );
    if (m) {
      const s = this.surahOf(m[1]);
      if (s) return rng(s, +m[2], m[3] && +m[3]);
    }
    const s = this.surahOf(raw);
    if (s) {
      const n = this.count(s);
      return n <= 30
        ? { kind: 'ref', items: this.get(s, 1, n) }
        : {
            error: `سورة ${this.surahName(s)} طويلة (${QAR(n)} آية). اكتب أرقام الآيات، مثل: ${this.surahName(s)} ١ إلى ٥.`
          };
    }
    return this.search(raw);
  },
  search(raw) {
    const d = this.data,
      p = qn(raw);
    if (p.replace(/\s/g, '').length < 2) return { error: 'اكتب كلمتين على الأقل من الآية، أو اسم السورة ورقم الآية.' };
    const hits = new Map();
    for (const key of ['i', 'u']) {
      const S = d['S' + key],
        O = d['O' + key],
        pat = ' ' + p + ' ';
      let k = S.indexOf(pat);
      while (k >= 0 && hits.size < 60) {
        let lo = 0,
          hi = O.length - 1;
        while (lo < hi) {
          const m = (lo + hi + 1) >> 1;
          if (O[m] <= k + 1) lo = m;
          else hi = m - 1;
        }
        hits.set(lo, 1);
        k = S.indexOf(pat, k + 1);
      }
    }
    const ks = [...hits.keys()].sort((a, b) => a - b);
    if (!ks.length) return { kind: 'search', items: [], total: 0 };
    return {
      kind: 'search',
      items: ks.slice(0, 30).map(k => {
        const r = this.at(k);
        return Object.assign(r, { u: d.u[k], i: d.i[k] });
      }),
      total: ks.length
    };
  },
  /* هل النص المكتوب موجود في المصحف كما هو (بعد تجاهل التشكيل والعلامات)؟ */
  verify(text) {
    const t = String(text || '')
      .replace(/[۝﴿﴾()]\s*[0-9٠-٩]*\s*[﴾)]?/g, ' ')
      .replace(/[0-9٠-٩]+/g, ' ');
    const p = qn(t);
    if (!p) return { ok: true, empty: true };
    const d = this.data;
    for (const key of ['i', 'u']) {
      const k = d['S' + key].indexOf(' ' + p + ' ');
      if (k >= 0) {
        const O = d['O' + key];
        let lo = 0,
          hi = O.length - 1;
        while (lo < hi) {
          const m = (lo + hi + 1) >> 1;
          if (O[m] <= k + 1) lo = m;
          else hi = m - 1;
        }
        return { ok: true, at: this.at(lo) };
      }
    }
    /* أين يبدأ الاختلاف: أطول بداية موجودة */
    const ws = p.split(' ');
    let good = 0;
    for (let n = 1; n <= ws.length; n++) {
      const ph = ' ' + ws.slice(0, n).join(' ') + ' ';
      if (d.Si.indexOf(ph) >= 0 || d.Su.indexOf(ph) >= 0) good = n;
      else break;
    }
    return { ok: false, from: good, word: ws[good] || '' };
  },
  text(items, num = true) {
    return items.map(x => x.u + (num ? ' ۝' + QAR(x.a) : '')).join(' ');
  },
  plain(items) {
    return items.map(x => x.i + ' (' + QAR(x.a) + ')').join(' ');
  },
  ref(items) {
    if (!items.length) return '';
    const a = items[0],
      b = items[items.length - 1];
    return `سورة ${this.surahName(a.s)}: ${QAR(a.a)}${b.a !== a.a ? '–' + QAR(b.a) : ''}`;
  }
};
if (typeof module !== 'undefined') module.exports = { Q, qn, QNAT };
