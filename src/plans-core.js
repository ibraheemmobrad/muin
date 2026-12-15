/* مُعين المعلّم — محرّك الخطط: المواضع والمقادير والمولّدات (لا يعتمد على الواجهة)
   ترقيم صفحات مصحف المدينة المعتاد (٦٠٤ صفحات) وبدايات أرباع الأحزاب من مكتبة quran-meta (رخصة MIT).
   كل عدد هو الفرق عن الذي قبله بالأساس ٣٦، والقيمة ترتيب الآية في المصحف كله بدءًا من الصفر. */
'use strict';
const PlanCore = (() => {
  const PSTR =
      '0 7 5 b 8 5 8 b 9 4 8 7 7 5 5 8 4 7 7 7 8 7 4 8 a 6 7 5 5 4 6 6 8 5 4 5 6 3 4 8 3 4 4 3 5 5 5 7 1 4 9 6 7 7 8 8 7 9 9 7 6 8 9 8 7 6 b 8 8 5 4 8 8 7 6 8 6 6 5 3 5 4 3 7 4 7 7 8 6 9 5 7 5 3 7 4 8 8 6 7 6 7 7 8 8 5 3 3 4 4 4 6 8 5 5 4 5 7 7 6 6 6 7 6 8 5 5 7 8 a 9 8 9 8 7 9 5 8 9 4 7 9 8 6 7 6 5 4 5 6 8 b b 8 7 6 8 6 a 6 8 6 8 9 g a 7 6 6 6 4 4 7 8 9 8 b 8 8 9 8 7 5 7 9 8 6 6 7 7 6 5 5 4 7 7 7 7 4 7 7 7 6 7 5 6 5 7 6 8 6 5 8 9 b 8 9 8 a 9 9 8 7 7 9 9 8 8 9 9 a 7 9 b 9 a a 8 8 7 6 9 b 6 9 8 9 8 8 5 8 5 a 6 8 6 5 8 6 9 9 a f g k j k f 8 c 8 8 c a 8 7 8 6 9 8 8 a 7 a a b b 9 8 9 b a 8 b b 5 7 7 b 8 8 d 9 e d b e d d d c j f p e d c b b f c a a e b 9 d f 9 9 b b 5 a 8 7 8 8 9 9 8 6 h a f h f f f e a a 7 4 5 7 a 5 3 5 9 9 c b c c a j k l n s p n o n l d 9 d 9 b 8 d c a 8 8 7 7 8 7 9 b 7 7 a 8 9 7 8 7 7 b b a 9 8 9 9 a b 8 9 6 b 9 a 6 9 7 8 5 8 7 4 8 b 7 7 8 9 8 9 9 8 7 c 8 6 d f d e g d o r p q o r t g a g j m a 5 b a 9 7 9 b 7 8 9 9 8 7 9 9 8 b 8 b 9 9 9 8 8 a 5 7 9 d 7 c c b e d d g i l k d 9 a a 9 6 8 7 b 8 a 9 9 6 8 5 5 7 7 f k g o l n h i q i o l m m o r r y q n 8 7 6 5 6 5 a 4 6 7 8 5 6 7 9 8 7 7 9 9 5 7 7 5 c e j r i q s t f i d f j i u s q k p v u p v 16 t p s r m w u n r t q r c i l h e e',
    RSTR =
      '0 w i g f h e i i g j c e g e a a a 9 b i i j n i k k k i f f b c c m g e c e l d f e b f e a g f f c o n n f l g g e a f u g i n t p e f i i l j k f i f c e f i i b i f r i j p i h k n o m n n o o f e g i i p 1d 1e t l o f l i m r k t t f j o o x 11 14 1i s s p s m w u i j m j z 13 18 k e i c k w p 1f 1n 1y 1b q t q n h m p d p k o u n s n k h d k 9 n e m n q w w 19 1p 1q 1m v 18 o l n k k p s g m k e o q x 1d 1i q k o n n c d v 1d 1h 1f 19 1b 26 22 11 e d j k l e q c c u 1g 1y 1i 1b 1l 1m 1r 2e 1z 1j 1s 23 1v 1s';
  const dec = s => {
    let t = 0;
    return s.split(' ').map(x => (t += parseInt(x, 36)));
  };
  const PG = dec(PSTR),
    RB = dec(RSTR),
    HZ = RB.filter((_, i) => i % 4 === 0),
    JZ = RB.filter((_, i) => i % 8 === 0);
  const NAMEFIX = { 34: 'سبأ', 42: 'الشورى', 78: 'النبأ' };
  let N = 0,
    LP = null,
    TP = null,
    SS = null;
  /* ---------- المقادير: طول كل آية بالأسطر تقديرًا (حروفها نسبةً إلى صفحتها، مع سطري اسم السورة والبسملة) ---------- */
  function build() {
    const d = Q.data;
    N = d.u.length;
    SS = d.start.slice();
    const w = new Float64Array(N),
      head = new Float64Array(N),
      lt = new Float64Array(N);
    for (let k = 0; k < N; k++) w[k] = qn(d.i[k]).replace(/ /g, '').length + 2;
    for (let s = 2; s <= 114; s++) head[SS[s - 1]] = s === 9 ? 1 : 2;
    for (let p = 1; p <= 604; p++) {
      const a = PG[p - 1],
        b = p < 604 ? PG[p] - 1 : N - 1;
      let W = 0,
        H = 0;
      for (let k = a; k <= b; k++) {
        W += w[k];
        H += head[k];
      }
      const C = Math.max(1, (p <= 2 ? 8 : 15) - H);
      for (let k = a; k <= b; k++) lt[k] = (C * w[k]) / W;
    }
    LP = new Float64Array(N + 1);
    TP = new Float64Array(N + 1);
    for (let k = 0; k < N; k++) {
      TP[k + 1] = TP[k] + lt[k];
      LP[k + 1] = LP[k] + lt[k] + head[k];
    }
  }
  async function init() {
    if (!LP) {
      await Q.load();
      build();
    }
  }
  const ready = () => !!LP;
  const bs = (A, k) => {
    let lo = 0,
      hi = A.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (A[m] <= k) lo = m;
      else hi = m - 1;
    }
    return lo;
  };
  const pageOf = k => bs(PG, k) + 1,
    hizbOf = k => bs(HZ, k) + 1,
    juzOf = k => bs(JZ, k) + 1,
    rubOf = k => bs(RB, k) + 1,
    surahOf = k => bs(SS, k) + 1;
  const pStart = p => PG[p - 1],
    pEnd = p => (p < 604 ? PG[p] - 1 : N - 1);
  const hizbR = h => [HZ[h - 1], h < 60 ? HZ[h] - 1 : N - 1],
    juzR = j => [JZ[j - 1], j < 30 ? JZ[j] - 1 : N - 1],
    surahR = s => [SS[s - 1], s < 114 ? SS[s] - 1 : N - 1],
    pageR = p => [pStart(p), pEnd(p)],
    rubR = r => [RB[r - 1], r < 240 ? RB[r] - 1 : N - 1];
  const lines = (a, b) => LP[b + 1] - LP[a],
    pages = (a, b) => (LP[b + 1] - LP[a]) / 15,
    tpages = (a, b) => (TP[b + 1] - TP[a]) / 15;
  const isPS = k => PG[bs(PG, k)] === k,
    isPE = k => k === N - 1 || isPS(k + 1);
  const sname = s => NAMEFIX[s] || Q.surahName(s);
  const sa = k => {
    const s = surahOf(k);
    return { s, a: k - SS[s - 1] + 1 };
  };
  const cntAyah = s => (s < 114 ? SS[s] : N) - SS[s - 1];
  /* ---------- الأرقام والكتابة ---------- */
  const D = (n, st) => (st && st.digits === 'en' ? String(n) : QAR(n));
  function num(s, n, st) {
    const x = D(n, st);
    return !st || !st.pos || st.pos === 'space' ? s + ' ' + x : st.pos === 'paren' ? s + ' (' + x + ')' : s + x;
  }
  /* من/إلى كما يكتبها المعلّم: السورة الكاملة باسمها، وداخل السورة الواحدة بالأرقام */
  function rangeTxt(a, b, st) {
    const A = sa(a),
      B = sa(b),
      whole = A.a === 1 && B.a === cntAyah(B.s);
    if (A.s === B.s) {
      if (whole) return [sname(A.s), sname(B.s)];
      return [num(sname(A.s), A.a, st), num(sname(B.s), B.a, st)];
    }
    return [
      A.a === 1 ? sname(A.s) : num(sname(A.s), A.a, st),
      B.a === cntAyah(B.s) ? sname(B.s) : num(sname(B.s), B.a, st)
    ];
  }
  /* مقدار مقروء: «صفحتان ونصف تقريبًا» */
  function amountTxt(a, b, unit) {
    if (unit === 'line') {
      /* الأسطر تقدير من طول الآيات في مصحف الخمسة عشر سطرًا */
      const n = Math.max(1, Math.round(lines(a, b)));
      return n === 1 ? 'سطر واحد' : n === 2 ? 'سطران' : n <= 10 ? QAR(n) + ' أسطر' : QAR(n) + ' سطرًا';
    }
    const p = pages(a, b);
    if (p < 0.9) {
      const n = b - a + 1;
      return n === 1 ? 'آية واحدة' : n === 2 ? 'آيتان' : n <= 10 ? QAR(n) + ' آيات' : QAR(n) + ' آية';
    }
    const h = Math.round(p * 2) / 2,
      w = Math.floor(h),
      half = h - w ? ' ونصف' : '';
    const W = w === 1 ? 'صفحة' : w === 2 ? 'صفحتان' : w <= 10 ? QAR(w) + ' صفحات' : QAR(w) + ' صفحة';
    return W + half;
  }
  /* ---------- قراءة المواضع المكتوبة ---------- */
  const WN = { عم: 30, تبارك: 29, 'قد سمع': 28, الذاريات: 27, الاحقاف: 26 };
  const ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
  function ordinal(n) {
    if (n <= 10) return ORD[n];
    const u = n % 10,
      t = Math.floor(n / 10),
      T = ['', 'عشر', 'العشرون', 'الثلاثون', 'الأربعون', 'الخمسون', 'الستون', 'السبعون', 'الثمانون', 'التسعون'];
    if (n < 20) return (u === 1 ? 'الحادي' : ORD[u]) + ' عشر';
    if (!u) return T[t];
    return (u === 1 ? 'الحادي' : ORD[u]) + ' و' + T[t];
  }
  const levelTitle = l => (l ? 'المستوى ' + ordinal(l.n) + (l.sfx ? ' ' + l.sfx : '') : '');
  const norm = t =>
    QNAT(String(t || ''))
      .replace(/[«»"']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  /* موضع واحد: يعيد ترتيب الآية، أو {error}. role: from (أول الشيء) أو to (آخره) */
  function pos(t, role = 'from') {
    let x = norm(t)
      .replace(/^(من|إلى|الى|حتى)\s+/, '')
      .replace(/[\s،,؛.]+$/, '')
      .trim();
    if (!x) return { error: 'الموضع فارغ.' };
    const edge = r => (role === 'to' ? r[1] : r[0]);
    let m;
    if ((m = x.match(/^(?:ال)?صفح[ةه]\s*(\d+)$/))) {
      const p = +m[1];
      return p >= 1 && p <= 604 ? { k: edge(pageR(p)) } : { error: 'رقم الصفحة بين ١ و٦٠٤.' };
    }
    if ((m = x.match(/^(?:ال)?جزء\s*(\d+)$/))) {
      const j = +m[1];
      return j >= 1 && j <= 30 ? { k: edge(juzR(j)) } : { error: 'رقم الجزء بين ١ و٣٠.' };
    }
    if ((m = x.match(/^(?:ال)?حزب\s*(\d+)$/))) {
      const h = +m[1];
      return h >= 1 && h <= 60 ? { k: edge(hizbR(h)) } : { error: 'رقم الحزب بين ١ و٦٠.' };
    }
    if ((m = x.match(/^(\d{1,3})\s*[:：]\s*(\d{1,3})$/))) {
      const s = +m[1],
        a = +m[2];
      return ay(s, a);
    }
    if ((m = x.match(/^(?:سور[ةه]\s*)?(.+?)\s*[:(،,]?\s*(?:الآية|الاية|آية|اية)?\s*(\d{1,3})\s*\)?$/))) {
      const s = Q.surahOf(m[1]);
      if (s) return ay(s, +m[2]);
    }
    const s = Q.surahOf(x.replace(/^سور[ةه]\s*/, ''));
    if (s) return { k: edge(surahR(s)) };
    return { error: 'لم أعرف الموضع «' + String(t).trim() + '». اكتب اسم السورة ورقم الآية، مثل: الحجرات ١٢.' };
  }
  function ay(s, a) {
    const n = cntAyah(s);
    if (a < 1 || a > n)
      return { error: 'سورة ' + sname(s) + ' فيها ' + QAR(n) + ' آية، فلا توجد الآية ' + QAR(a) + '.' };
    return { k: SS[s - 1] + a - 1 };
  }
  /* مدى: «من الحجرات ١٢ إلى الذاريات ٣٠» أو «الحجرات ١٢ - الذاريات ٣٠» أو «سورة الملك» أو «الصفحة ٥٠٢» */
  function range(t) {
    const x = norm(t).replace(/^من\s+/, '');
    if (!x) return { error: 'اكتب المدى، مثل: من الحجرات ١٢ إلى الذاريات ٣٠.' };
    const parts = x.split(/\s+(?:إلى|الى|حتى)\s+|\s*[-–—]\s*/);
    if (parts.length === 1) {
      const a = pos(x, 'from');
      if (a.error) return a;
      const b = pos(x, 'to');
      return { a: a.k, b: b.k };
    }
    if (parts.length !== 2) return { error: 'اكتب بداية واحدة ونهاية واحدة.' };
    let [f, e] = parts;
    const pf = f.match(/^(.*?)(\d+)$/);
    if (/^\d+$/.test(e) && pf && pf[1].trim()) e = pf[1].trim() + ' ' + e;
    const a = pos(f, 'from');
    if (a.error) return a;
    const b = pos(e, 'to');
    if (b.error) return b;
    if (b.k < a.k) return { a: a.k, b: b.k, error: 'النهاية قبل البداية.' };
    return { a: a.k, b: b.k };
  }
  /* المقرر: أحزاب أو أجزاء أو صفحات أو سور أو مدى، أو «المستوى ٨» (آخر ثمانية أحزاب) */
  function portion(t) {
    const x = norm(t)
      .replace(/^(?:ل|في\s+|على\s+)?لل(?=أحزاب|احزاب|حزب|أجزاء|اجزاء|جزء|مستو|صفح|سور)/, 'ال')
      .replace(/^ل(?=سور|جزء|حزب|صفح)/, '')
      .replace(/(^|[،,؛;]\s*|\s+و\s*)لل(?=حزب|جزء|سور)/g, '$1ال');
    if (!x) return { error: 'اكتب المقرر، مثل: الحزب ٥١، أو الأحزاب ٥٣ إلى ٦٠، أو المستوى ٨.' };
    let m,
      level = null,
      body = x;
    if ((m = x.match(/^(?:ال)?مستوى\s*(\d+)\s*(?:([ء-ي])(?=[\s:]|$))?\s*:?\s*(.*)$/))) {
      const n = +m[1];
      if (n < 1 || n > 60) return { error: 'رقم المستوى بين ١ و٦٠.' };
      level = { n, sfx: m[2] || '' };
      body = m[3].trim();
      if (!body) {
        if (level.sfx)
          return { error: 'اكتب أحزاب هذا المستوى بعده، مثل: المستوى ٣ ' + level.sfx + ': الأحزاب ٥٧ و٥٩ و٦٠.' };
        const units = Array.from({ length: n }, (_, i) => 61 - n + i);
        return {
          blocks: [[hizbR(61 - n)[0], N - 1]],
          level,
          label: labelOf(
            'hizb',
            units.map(u => ['hizb', u]),
            null
          ),
          kind: 'hizb',
          units: units.map(u => ['hizb', u])
        };
      }
    }
    const toks = body
      .split(/\s*[،,؛;]\s*|\s+و(?=\s*\d)|\s+و(?=ال|سور)/)
      .map(s => s.trim())
      .filter(Boolean);
    let kind = null;
    const blocks = [],
      units = [];
    for (let tk of toks) {
      let k2 = null;
      const mm = tk.match(/^(?:ال)?(أحزاب|احزاب|حزب|أجزاء|اجزاء|جزء|صفحات|صفحة|صفحه|سورة|سوره|سور)(?=\s|\d|$)\s*(.*)$/);
      if (mm) {
        k2 = /حزب|حزاب/.test(mm[1]) ? 'hizb' : /جزء|جزاء/.test(mm[1]) ? 'juz' : /صفح/.test(mm[1]) ? 'page' : 'surah';
        tk = mm[2];
        kind = k2;
      } else if (/^\d/.test(tk)) k2 = kind;
      if (k2 === 'juz' && !/^\d/.test(tk)) {
        const w = WN[qn(tk).trim()];
        if (w) tk = String(w);
      }
      if (k2 && k2 !== 'surah') {
        if (!tk)
          return {
            error:
              k2 === 'hizb'
                ? 'اكتب رقم الحزب، مثل: الحزب ٥٣.'
                : k2 === 'juz'
                  ? 'اكتب رقم الجزء، مثل: الجزء ٣٠.'
                  : 'اكتب رقم الصفحة، مثل: الصفحة ٥٨٢.'
          };
        const r = tk.match(/^(\d+)(?:\s*(?:-|–|إلى|الى|حتى)\s*(\d+))?$/);
        if (!r) return { error: 'لم أفهم «' + tk + '».' };
        let a = +r[1],
          b = r[2] ? +r[2] : a;
        if (b < a) [a, b] = [b, a];
        const max = k2 === 'hizb' ? 60 : k2 === 'juz' ? 30 : 604;
        if (a < 1 || b > max)
          return {
            error:
              k2 === 'hizb' ? 'رقم الحزب بين ١ و٦٠.' : k2 === 'juz' ? 'رقم الجزء بين ١ و٣٠.' : 'رقم الصفحة بين ١ و٦٠٤.'
          };
        for (let i = a; i <= b; i++) units.push([k2, i]);
        const R = k2 === 'hizb' ? hizbR : k2 === 'juz' ? juzR : pageR;
        blocks.push([R(a)[0], R(b)[1]]);
        continue;
      }
      if (!tk) return { error: 'اكتب اسم السورة بعد كلمة «سورة».' };
      const r = range(tk);
      if (r.error) return { error: r.error };
      blocks.push([r.a, r.b]);
      units.push(['range', 0]);
    }
    if (!blocks.length) return { error: 'اكتب المقرر.' };
    blocks.sort((p, q) => p[0] - q[0]);
    const mg = [];
    for (const b of blocks) {
      const l = mg[mg.length - 1];
      if (l && b[0] <= l[1] + 1) l[1] = Math.max(l[1], b[1]);
      else mg.push(b.slice());
    }
    const kinds = [...new Set(units.map(u => u[0]))],
      k1 = kinds.length === 1 ? kinds[0] : 'range';
    return { blocks: mg, level, label: labelOf(k1, units, mg), kind: k1, units };
  }
  function labelOf(kind, units, blocks) {
    const U = [...new Set(units.filter(u => u[0] === kind).map(u => u[1]))].sort((a, b) => a - b);
    if ((kind === 'hizb' || kind === 'juz' || kind === 'page') && U.length) {
      const one = kind === 'hizb' ? 'الحزب' : kind === 'juz' ? 'الجزء' : 'الصفحة',
        many = kind === 'hizb' ? 'الأحزاب' : kind === 'juz' ? 'الأجزاء' : 'الصفحات';
      if (U.length === 1) return one + ' (' + QAR(U[0]) + ')';
      const cont = U.every((v, i) => !i || v === U[i - 1] + 1);
      return many + ' (' + (cont ? QAR(U[0]) + '–' + QAR(U[U.length - 1]) : U.map(QAR).join('، ')) + ')';
    }
    return blocks
      .map(([a, b]) => {
        const [f, t] = rangeTxt(a, b);
        return f === t ? 'سورة ' + f : 'من ' + f + ' إلى ' + t;
      })
      .join('، ');
  }
  /* ---------- المد والجزر (طريقة الشيخ محمد الحوطي رحمه الله) ----------
    المقاطع على شبكة صفحات تبدأ من أول الجزء: صفحتان للمقطع في الأحزاب وخمس في الأجزاء.
    الجزء الصغير في طرفي المقرر (أقل من نصف مقطع) يُضم إلى جاره. */
  function maddBounds(a, b, u) {
    const cand = new Set();
    for (let j = juzOf(a); j <= juzOf(b); j++) {
      const [ja, jb] = juzR(j);
      let p = pageOf(ja);
      const pe = pageOf(jb);
      if (pStart(p) !== ja && u <= 2) p++;
      const st = [];
      for (let q = p; q <= pe; q += u) st.push(q);
      if (st.length > 1 && pe - st[st.length - 1] + 1 < u) st.pop();
      cand.add(ja);
      st.forEach(q => cand.add(Math.max(pStart(q), ja)));
    }
    const B = [...cand].filter(k => k > a && k <= b).sort((x, y) => x - y);
    if (B.length && pages(a, B[0] - 1) < u / 2) B.shift();
    if (B.length && pages(B[B.length - 1], b) < u / 2) B.pop();
    return B;
  }
  /* زيادة مقدار المراجعة بكثرة المرور: كل استرجاع ناجح يقوّي الحفظ ويسهّل القراءة (أثر التباعد والطلاقة)،
     فالمقطع الذي مرّ عليه الطالب مرات أكثر يُراجع مع مقاطع أكثر في الدرس الواحد.
     القواعد يكتبها المعلّم لكل طالب: [بعد كم مرة، كم مقطعًا]. وهذه الجاهزة نقطة بداية */
  const GROW = {
    off: [],
    gentle: [
      [6, 3],
      [12, 4]
    ],
    medium: [
      [4, 3],
      [8, 4],
      [14, 6]
    ],
    fast: [
      [3, 3],
      [6, 4],
      [10, 6],
      [15, 8]
    ]
  };
  /** يفحص قواعد المعلّم: [[مرات، مقاطع]…] من حقول. يعيد {rules} مرتبة أو {error} */
  function checkRules(R) {
    const out = [],
      errs = [];
    (R || []).forEach(([t, k], i) => {
      const q = 'القاعدة ' + QAR(i + 1) + ': ';
      if (!(t >= 1)) errs.push(q + 'عدد المرات من ١ فأكثر.');
      else if (!(k >= 2 && k <= 20)) errs.push(q + 'عدد المقاطع بين ٢ و٢٠.');
      else if (out.some(r => r[0] === t)) errs.push(q + 'عدد المرات ' + QAR(t) + ' مكتوب في قاعدة قبلها.');
      else out.push([Math.round(t), Math.round(k)]);
    });
    if (errs.length) return { error: errs.join(' ') };
    return { rules: out.sort((a, b) => a[0] - b[0]) };
  }
  /** القواعد نصًا، سطرًا لكل قاعدة */
  const rulesTxt = R =>
    R.map(
      ([t, k]) =>
        (t === 1 ? 'بعد مرة' : t === 2 ? 'بعد مرتين' : 'بعد ' + QAR(t) + (t <= 10 ? ' مرات' : ' مرة')) +
        ': ' +
        QAR(k) +
        (k <= 10 ? ' مقاطع' : ' مقطعًا')
    ).join('، ');
  /** grow: {rules: [[مرات، مقاطع]…] أو speed، min: تبدأ الزيادة من هذا العدد من المقاطع، cap، sz} */
  const rulesOf = g => (g && Array.isArray(g.rules) ? g.rules : g && GROW[g.speed]) || [];
  const growOn = (n, g) => {
    if (!rulesOf(g).length) return false;
    const min = g.min != null ? +g.min : g.when === 'always' ? 0 : 9;
    return n >= min;
  };
  /* ترتيب الدروس: يبدأ بآخر مقطع، ثم يرجع مقطعًا مقطعًا ويربط ما بعده أزواجًا، ثم الأزواج من الأول، ثم النصفان، ثم المقرر كاملًا.
     grow: {speed, when, cap: أقصى صفحات درس المراجعة، sz: صفحات كل مقطع} */
  function maddPattern(n, halves, grow) {
    if (n <= 1) return [[1, 1]];
    const R = [],
      on = growOn(n, grow),
      seen = new Array(n + 2).fill(0),
      want = c => rulesOf(grow).reduce((k, [t, m]) => (c >= t ? m : k), 2),
      pairs = f => {
        if (!on) {
          for (let i = f; i <= n; i += 2) R.push([i, Math.min(i + 1, n)]);
          return;
        }
        /* من الأقرب إلى الأبعد: يكبر المقطع بعدد مرات المرور، ولا يتجاوز السقف إلا الزوج الأصلي */
        const cap = +grow.cap > 0 ? +grow.cap : Infinity,
          sz = grow.sz || [];
        for (let i = f; i <= n;) {
          const k = want(seen[i]);
          let j = Math.min(n, i + 1),
            pg = (sz[i - 1] || 0) + (sz[j - 1] || 0);
          while (j < n && j - i + 1 < k && pg + (sz[j] || 0) <= cap) pg += sz[j++] || 0;
          R.push([i, j]);
          for (let x = i; x <= j; x++) seen[x]++;
          i = j + 1;
        }
      };
    R.push([n, n]);
    seen[n]++;
    for (let k = n - 1; k >= 1; k--) {
      R.push([k, k]);
      seen[k]++;
      pairs(k + 1);
    }
    pairs(1);
    if (n >= 5) {
      const h = halves === 'more-first' ? Math.ceil(n / 2) : Math.floor(n / 2);
      R.push([1, h], [h + 1, n]);
    }
    R.push([1, n]);
    return R.filter((r, i) => !i || r[0] !== R[i - 1][0] || r[1] !== R[i - 1][1]);
  }
  function madd(a, b, o = {}) {
    const u = o.u || (pages(a, b) > 14 ? 5 : 2),
      B = o.bounds || maddBounds(a, b, u),
      S = [a, ...B, b + 1],
      segs = S.slice(0, -1).map((s, i) => [s, S[i + 1] - 1]);
    const pat =
      o.pattern || maddPattern(segs.length, o.halves, o.grow && { ...o.grow, sz: segs.map(([x, y]) => pages(x, y)) });
    return { segs, rows: pat.map(([i, j]) => ({ a: segs[i - 1][0], b: segs[j - 1][1], seg: [i, j] })), u };
  }
  const LET = 'أبجدهوزحطيكلمنسعفصقرشتثخذضظغ';
  const segName = i => LET[i - 1] || QAR(i);
  /* ---------- التقسيم بالتساوي: صفحات كاملة متساوية العدد، والزائد للدروس الأولى أو الأخيرة بترتيب حفظ الطالب ---------- */
  function unitsOf(a, b) {
    const U = [a];
    for (let p = pageOf(a) + 1; p <= pageOf(b); p++) U.push(pStart(p));
    if (U.length > 1 && !isPS(a) && tpages(a, U[1] - 1) < 0.5) U.splice(1, 1);
    if (U.length > 1 && !isPE(b) && tpages(U[U.length - 1], b) < 0.5) U.pop();
    return U;
  }
  function share(sizes, n) {
    const tot = sizes.reduce((x, y) => x + y, 0),
      raw = sizes.map(s => (n * s) / tot);
    let c = raw.map(r => Math.max(1, Math.floor(r)));
    while (c.reduce((x, y) => x + y, 0) < n) {
      let bi = 0,
        bv = -1e9;
      raw.forEach((r, i) => {
        const v = r - c[i];
        if (v > bv) {
          bv = v;
          bi = i;
        }
      });
      c[bi]++;
    }
    while (c.reduce((x, y) => x + y, 0) > n) {
      let bi = -1,
        bv = 1e9;
      raw.forEach((r, i) => {
        const v = r - c[i];
        if (c[i] > 1 && v < bv) {
          bv = v;
          bi = i;
        }
      });
      if (bi < 0) break;
      c[bi]--;
    }
    return c;
  }
  function cutLen(a, b, c) {
    const out = [];
    let s = a;
    const L0 = LP[a],
      L = LP[b + 1] - L0;
    for (let i = 1; i < c; i++) {
      const t = L0 + (L * i) / c;
      let k = s + 1,
        best = -1,
        bd = 1e9;
      for (; k <= b; k++) {
        const d = Math.abs(LP[k] - t);
        if (d < bd) {
          bd = d;
          best = k;
        } else if (LP[k] > t) break;
      }
      if (best <= s || best > b - (c - i - 1)) best = Math.min(b, s + 1);
      if (best > b) break;
      out.push([s, best - 1]);
      s = best;
    }
    out.push([s, b]);
    return out;
  }
  function snapSurah(k, lim) {
    const s = surahOf(k);
    if (SS[s - 1] === k) return k;
    const prev = SS[s - 1],
      next = s < 114 ? SS[s] : null;
    let best = k,
      bd = lim;
    const dp = pages(prev, k - 1);
    if (dp <= bd) {
      bd = dp;
      best = prev;
    }
    if (next != null) {
      const dn = pages(k, next - 1);
      if (dn < bd) {
        bd = dn;
        best = next;
      }
    }
    return best;
  }
  /* ---------- مقادير الدروس والصفحات الزائدة ---------- */
  /** الزيادة موزعة على الخطة: k درسًا متباعدة بالتساوي */
  const spreadAt = (j, k, n) => Math.floor(((j + 1) * k) / n + 0.5) > Math.floor((j * k) / n + 0.5);
  /** مقادير الدروس بترتيبها، بالصفحات. base: مقدار الدرس (٠ أو فارغ: أكبر عدد صفحات كاملة).
      الصفحات الزائدة = المقرر − base × n، وتُقسم بالتساوي على الدروس التي فيها الزيادة:
      where: spread موزعة على الخطة، start الأولى، end الأخيرة، all كلها، chosen دروس بأرقامها (chosen).
      step: ما يُزاد على الدرس الواحد تقريبًا، فعدد الدروس التي فيها الزيادة = الزائد ÷ step */
  function amounts(T, n, o = {}) {
    const auto = !(+o.base > 0),
      base = auto ? (T >= n ? Math.floor(T / n + 1e-9) : T / n) : +o.base,
      extra = Math.max(0, T - base * n);
    let recv = [];
    if (extra > 0.05) {
      if (o.where === 'chosen')
        recv = [...new Set((o.chosen || []).map(x => Math.round(x) - 1))]
          .filter(j => j >= 0 && j < n)
          .sort((x, y) => x - y);
      else {
        const k = o.where === 'all' ? n : Math.min(n, Math.max(1, Math.round(extra / (+o.step > 0 ? +o.step : 1))));
        for (let j = 0; j < n; j++)
          if (o.where === 'start' ? j < k : o.where === 'end' ? j >= n - k : k === n || spreadAt(j, k, n)) recv.push(j);
      }
      if (!recv.length) recv = [...Array(n).keys()];
    }
    const add = recv.length ? extra / recv.length : 0,
      A = new Array(n).fill(base);
    recv.forEach(j => (A[j] += add));
    return { T, n, base, auto, extra, recv, add, A };
  }
  /* ---------- بدايات الدروس: أوائل السور والأرباع والصفحات ---------- */
  /** بدايات الدروس الممكنة ورتبها (الأصغر أفضل): أول سورة ٠، أول ربع ١، أول صفحة ٢، أي آية ٣.
      ومع تفضيل أوائل السور: يزيد ٣ إن بدأ الدرس ببقية سورة أقل من صفحة، و٢ إن انتهى الذي قبله بأول سورة أقل من نصف صفحة */
  function cands(a, b, o, ayahs) {
    const ty = new Map();
    if (ayahs) for (let k = a + 1; k <= b; k++) ty.set(k, 3);
    for (let p = pageOf(a) + 1; p <= pageOf(b); p++) ty.set(pStart(p), 2);
    if (o.rub) for (const k of RB) if (k > a && k <= b) ty.set(k, 1);
    if (o.sur) for (let s = surahOf(a) + 1; s <= surahOf(b); s++) ty.set(SS[s - 1], 0);
    const bad = k => {
      const s = surahOf(k),
        s0 = SS[s - 1];
      if (s0 === k) return 0;
      const s1 = s < 114 ? SS[s] - 1 : N - 1;
      return (pages(k, s1) < 1 ? 3 : 0) + (pages(s0, k - 1) < 0.5 ? 2 : 0);
    };
    const X = [a, ...[...ty.keys()].sort((x, y) => x - y), b + 1];
    return { X, ty: X.map(k => (ty.get(k) ?? 2) + (o.sur ? bad(k) : 0)) };
  }
  /** أفضل تقسيم (برمجة ديناميكية على نقاط البداية): أقل مجموع لرتب البدايات، ثم أقرب المقادير إلى t.
      LO وHI: أصغر كل درس وأكبره بالصفحات (null: بلا حد) */
  function cutDP(a, C, t, LO, HI, M) {
    const X = C.X,
      K = X.length,
      n = t.length;
    if (K - 1 < n) return null;
    const cum = X.map(k => (LP[k] - LP[a]) / 15);
    let f = new Float64Array(K).fill(Infinity);
    f[0] = 0;
    const back = [];
    for (let j = 0; j < n; j++) {
      const g = new Float64Array(K).fill(Infinity),
        bk = new Int32Array(K).fill(-1),
        lo = LO ? LO[j] - 1e-9 : -Infinity,
        hi = HI ? HI[j] + 1e-9 : 2 * t[j] + 2;
      for (let c = j + 1; c <= K - n + j; c++) {
        if (j === n - 1 && c !== K - 1) continue;
        const pc = c < K - 1 ? C.ty[c] * M : 0;
        for (let c2 = c - 1; c2 >= j; c2--) {
          const sz = cum[c] - cum[c2];
          if (sz > hi) break;
          if (sz < lo || f[c2] === Infinity) continue;
          const d = sz - t[j],
            v = f[c2] + d * d + pc;
          if (v < g[c]) {
            g[c] = v;
            bk[c] = c2;
          }
        }
      }
      back.push(bk);
      f = g;
    }
    if (f[K - 1] === Infinity) return null;
    const out = [];
    for (let j = n - 1, c = K - 1; j >= 0; j--) {
      const c2 = back[j][c];
      out.push([X[c2], X[c] - 1]);
      c = c2;
    }
    return out.reverse();
  }
  /** مدى متصل بمقادير t (بترتيب المصحف)، وex: الدروس التي فيها الزيادة.
      يبدأ الدرس من أول سورة أو أول ربع إن طُلب، ولا يزيد أو ينقص عن مقداره أكثر من W صفحة،
      ولا أكثر مما يلزم لو بدأت الدروس من أوائل الصفحات وحدها. والدرس الذي فيه الزيادة يبقى أكبر من الذي ليس فيه */
  function cutAmounts(a, b, t, ex, o) {
    const n = t.length,
      ayahs = o.fall === 'ayah' || pageOf(b) - pageOf(a) < n - 1,
      C0 = cands(a, b, {}, ayahs),
      base = cutDP(a, C0, t, null, null, 0);
    if (!base) return null;
    const D0 = Math.max(...base.map(([x, y], j) => Math.abs(pages(x, y) - t[j]))),
      W = Math.max(Math.max(0, +o.W || 0), D0) + 1e-6,
      C = cands(a, b, o, ayahs),
      M = 1e5;
    let R = null;
    if (ex.some(Boolean) && ex.some(x => !x)) {
      const tp = Math.max(...t.filter((_, j) => !ex[j])),
        te = Math.min(...t.filter((_, j) => ex[j])),
        m = Math.min(W, (te - tp) / 2 - 1e-3);
      if (m > 0)
        R = cutDP(
          a,
          C,
          t,
          t.map((x, j) => x - (ex[j] ? m : W)),
          t.map((x, j) => x + (ex[j] ? W : m)),
          M
        );
    }
    return (
      R ||
      cutDP(
        a,
        C,
        t,
        t.map(x => x - W),
        t.map(x => x + W),
        M
      ) ||
      base
    );
  }
  /** بداية الدرس: ٢ أول سورة، ١ أول ربع، ٠ أول صفحة، -١ داخل الصفحة */
  const startKind = k => (sa(k).a === 1 ? 2 : RB[bs(RB, k)] === k ? 1 : isPS(k) ? 0 : -1);
  /* ---------- الأذكى: يختار البرنامج الدروس التي فيها الزيادة لتبدأ الدروس بأوائل السور والأرباع ---------- */
  /** n درسًا متصلة من a إلى b، منها k بمقدار L0 + add والباقي بمقدار L0، ويختار البرنامج أيّها الأكبر:
      أقل مجموع لرتب البدايات، ثم أقرب المقادير. الأكبر يبقى أكبر من الأصغر، ولا يزيد درس أو ينقص عن مقداره أكثر من W،
      ولا يبتعد آخر كل درس عن موضعه المنتظر أكثر من صفحتين تقريبًا. يعيد {R, big} (big بترتيب المصحف) أو null */
  function cutSmart(a, b, n, L0, add, k, W, o) {
    if (!(add > 0) || k <= 0 || k >= n) return null;
    const C = cands(a, b, o, o.fall === 'ayah' || pageOf(b) - pageOf(a) < n - 1),
      X = C.X,
      K = X.length,
      L1 = L0 + add,
      m = Math.min(W, add / 2 - 1e-3),
      DL = Math.max(2, W + add),
      B = Math.floor((2 * DL) / add) + 2,
      MM = 1e5;
    if (K - 1 < n || m <= 0 || n * K * B > 8e6) return null;
    const cum = X.map(x => (LP[x] - LP[a]) / 15),
      lo = (j, c) => Math.ceil((cum[c] - j * L0 - DL) / add - 1e-9);
    let f = new Float64Array(K * B).fill(Infinity);
    f[-lo(0, 0)] = 0;
    const back = [],
      typ = [];
    for (let j = 0; j < n; j++) {
      const g = new Float64Array(K * B).fill(Infinity),
        bk = new Int32Array(K * B).fill(-1),
        tp = new Uint8Array(K * B);
      for (let c = j + 1; c <= K - n + j; c++) {
        if (j === n - 1 && c !== K - 1) continue;
        const pc = c < K - 1 ? C.ty[c] * MM : 0,
          l1 = lo(j + 1, c),
          bMin = Math.max(0, k - (n - j - 1)),
          bMax = Math.min(j + 1, k);
        for (let c2 = c - 1; c2 >= j; c2--) {
          const sz = cum[c] - cum[c2];
          if (sz > L1 + W + 1e-9) break;
          const sm = sz >= L0 - W - 1e-9 && sz <= L0 + m + 1e-9,
            bg = sz >= L1 - m - 1e-9 && sz <= L1 + W + 1e-9;
          if (!sm && !bg) continue;
          const l0 = lo(j, c2),
            ds = (sz - L0) * (sz - L0) + pc,
            dg = (sz - L1) * (sz - L1) + pc;
          for (let q = 0; q < B; q++) {
            const v0 = f[c2 * B + q];
            if (v0 === Infinity) continue;
            const bb = l0 + q;
            for (let t = 0; t < 2; t++) {
              if (!(t ? bg : sm)) continue;
              const b2 = bb + t,
                q2 = b2 - l1;
              if (b2 < bMin || b2 > bMax || q2 < 0 || q2 >= B) continue;
              const v = v0 + (t ? dg : ds),
                ix = c * B + q2;
              if (v < g[ix]) {
                g[ix] = v;
                bk[ix] = c2;
                tp[ix] = t;
              }
            }
          }
        }
      }
      back.push(bk);
      typ.push(tp);
      f = g;
    }
    const qe = k - lo(n, K - 1);
    if (qe < 0 || qe >= B || f[(K - 1) * B + qe] === Infinity) return null;
    const R = [],
      big = [];
    for (let j = n - 1, c = K - 1, bb = k; j >= 0; j--) {
      const ix = c * B + (bb - lo(j + 1, c)),
        c2 = back[j][ix];
      R.push([X[c2], X[c] - 1]);
      if (typ[j][ix]) big.push(j);
      bb -= typ[j][ix];
      c = c2;
    }
    return { R: R.reverse(), big: big.sort((x, y) => x - y) };
  }
  /** التقسيم بالتساوي: بمقادير الدروس والصفحات الزائدة وبداية الدرس (o.where)، أو كما كان قبلها.
      يعيد الدروس بترتيبها، ومعها dev: أكثر ما زاد درس أو نقص عن مقداره، وrecv: الدروس التي فيها الزيادة */
  function split(blocks, n, o = {}) {
    if (o.where == null) return splitOld(blocks, n, o);
    const sz = blocks.map(([a, b]) => pages(a, b)),
      c = share(sz, n),
      am = amounts(
        sz.reduce((x, y) => x + y, 0),
        n,
        o
      ),
      smart = o.where === 'smart' && am.recv.length > 0 && am.recv.length < n && am.add >= 0.25,
      W = Math.max(0, +o.W || 0),
      out = [],
      bigM = [];
    let A = am.A.slice(),
      ex = A.map((_, j) => am.recv.includes(j));
    if (o.reverse) {
      A.reverse();
      ex.reverse();
    }
    let at = 0,
      dev = 0;
    blocks.forEach(([a, b], i) => {
      const m = c[i];
      let R = null,
        t = null,
        big = [];
      if (smart) {
        /* في كل جزء متصل من المقرر: عدد دروسه التي فيها الزيادة بقدر صفحاته الزائدة */
        const kb = Math.max(0, Math.min(m, Math.round((sz[i] - am.base * m) / am.add))),
          sc = sz[i] / (am.base * m + am.add * kb),
          L0 = am.base * sc,
          ad = am.add * sc;
        for (const w of [W, W + 0.5, W + 1]) {
          const r = cutSmart(a, b, m, L0, ad, kb, w, o);
          if (r) {
            R = r.R;
            big = r.big;
            t = R.map((_, j) => (big.includes(j) ? L0 + ad : L0));
            break;
          }
        }
        if (!R) {
          /* إن لم يتيسر: موزعة على الخطة */
          const eb = [...Array(m).keys()].map(j => kb === m || (kb > 0 && spreadAt(j, kb, m)));
          t = eb.map(x => (x ? L0 + ad : L0));
          R = cutAmounts(a, b, t, eb, o) || cutLen(a, b, m);
          big = eb.map((x, j) => (x ? j : -1)).filter(j => j >= 0);
        }
      } else {
        const tb = A.slice(at, at + m),
          sc = sz[i] / tb.reduce((x, y) => x + y, 0),
          eb = ex.slice(at, at + m);
        t = tb.map(x => x * sc);
        R = cutAmounts(a, b, t, eb, o) || cutLen(a, b, m);
        big = eb.map((x, j) => (x ? j : -1)).filter(j => j >= 0);
      }
      R.forEach(([x, y], j) => (dev = Math.max(dev, Math.abs(pages(x, y) - t[j]))));
      big.forEach(j => bigM.push(at + j));
      out.push(...R);
      at += m;
    });
    /* dev: أكثر ما زاد درس أو نقص عن مقداره بالصفحات، ليعرف المعلّم إن تجاوز ما كتبه */
    const res = o.reverse ? out.reverse() : out;
    res.dev = dev;
    res.recv = bigM.map(j => (o.reverse ? n - 1 - j : j)).sort((x, y) => x - y);
    return res;
  }
  /** كما كان قبل الإصدار الذي فيه مقدار الدرس: بأوائل الصفحات، والزائد صفحة صفحة (تُصنع به خطط المعلّم القديمة كما كتبها) */
  function splitOld(blocks, n, o = {}) {
    const sz = blocks.map(([a, b]) => pages(a, b)),
      c = share(sz, n),
      out = [];
    /* «الزائد في الدروس الأولى أو الأخيرة» بترتيب الدروس نفسه: إن بدأ الطالب من آخر المقرر صار أول دروسه آخرَ المقرر في المصحف */
    const xs = (o.extra === 'start') !== !!o.reverse;
    blocks.forEach(([a, b], i) => {
      const U = unitsOf(a, b),
        m = c[i];
      let R;
      if (U.length < m) R = cutLen(a, b, m);
      else {
        const q = Math.floor(U.length / m),
          r = U.length % m,
          S = [];
        let at = 0;
        for (let j = 0; j < m; j++) {
          S.push(U[at]);
          const plus = o.extra === 'spread' ? spreadAt(o.reverse ? m - 1 - j : j, r, m) : xs ? j < r : j >= m - r;
          at += q + (plus ? 1 : 0);
        }
        let st = S.slice(1);
        if (o.snap) st = st.map(k => snapSurah(k, o.snapLim || 0.4));
        st = [...new Set(st)].filter(k => k > a && k <= b).sort((x, y) => x - y);
        const P = [a, ...st, b + 1];
        R = P.slice(0, -1).map((s, j) => [s, P[j + 1] - 1]);
      }
      out.push(...R);
    });
    return o.reverse ? out.reverse() : out;
  }
  /* ---------- مقدار ثابت لكل درس ---------- */
  function byAmount(blocks, amt, unit, o = {}) {
    const out = [],
      rv = !!o.reverse;
    amt = Math.max(0.05, +amt || 1);
    /* من آخر المقرر يُعدّ المقدار من آخره، فيأتي الدرس الناقص آخرَ الدروس لا أولها */
    for (const [a, b] of rv ? blocks.slice().reverse() : blocks) {
      const R = [];
      const fin = F => R.push(...(rv ? F.reverse() : F));
      if (unit === 'ayah') {
        const n = Math.max(1, Math.round(amt));
        if (rv) for (let e = b; e >= a; e -= n) R.push([Math.max(a, e - n + 1), e]);
        else for (let s = a; s <= b; s += n) R.push([s, Math.min(b, s + n - 1)]);
      } else if (unit === 'surah') {
        const n = Math.max(1, Math.round(amt));
        if (rv) {
          let e = b;
          while (e >= a) {
            let s = e,
              c = 0;
            while (s >= a && c < n) {
              s = Math.max(a, surahR(surahOf(s))[0]) - 1;
              c++;
            }
            R.push([s + 1, e]);
            e = s;
          }
        } else {
          let s = a;
          while (s <= b) {
            let e = s,
              c = 0;
            while (e <= b && c < n) {
              e = Math.min(b, surahR(surahOf(e))[1]) + 1;
              c++;
            }
            R.push([s, e - 1]);
            s = e;
          }
        }
      } else if (unit === 'rub') {
        const n = Math.max(1, Math.round(amt));
        const cut = [...RB].filter(k => k > a && k <= b),
          m = cut.length;
        const pp = [...new Set([a, ...cut.filter((_, i) => (rv ? (m - i) % n === 0 : (i + 1) % n === 0)), b + 1])].sort(
          (x, y) => x - y
        );
        const F = [];
        for (let i = 0; i + 1 < pp.length; i++) F.push([pp[i], pp[i + 1] - 1]);
        fin(F);
      } else {
        if (amt >= 1 && Math.abs(amt - Math.round(amt)) < 1e-9) {
          const U = unitsOf(a, b),
            n = Math.round(amt),
            L = U.length;
          if (rv) {
            const P = [a];
            for (let i = 1; i < L; i++) if ((L - i) % n === 0) P.push(U[i]);
            P.push(b + 1);
            const F = [];
            for (let i = 0; i + 1 < P.length; i++) F.push([P[i], P[i + 1] - 1]);
            if (F.length > 1 && pages(F[0][0], F[0][1]) < n / 2) {
              F[1][0] = F[0][0];
              F.shift();
            }
            fin(F);
          } else {
            const P = [];
            for (let i = 0; i < L; i += n) P.push(U[i]);
            P.push(b + 1);
            for (let i = 0; i + 1 < P.length; i++) {
              if (i === P.length - 2 && P.length > 2 && pages(P[i], b) < n / 2) {
                R[R.length - 1][1] = b;
                break;
              }
              R.push([P[i], P[i + 1] - 1]);
            }
          }
        } else fin(cutLen(a, b, Math.max(1, Math.round(pages(a, b) / amt))));
      }
      out.push(...R);
    }
    return out;
  }
  /* ---------- مقادير الدروس بعدّاد: حدّ الدرس، وأثره على ما بعده، والحدود الطبيعية القريبة ---------- */
  /** نهاية الدرس عند k: ٠ آخر سورة، ١ آخر ربع، ٢ آخر صفحة، ٣ داخل الصفحة */
  /* ---------- الحفظ درسًا درسًا: مقدار كل درس يعطيه المنادي، ويقف الدرس عند آخر سورة أو ربع إن قرب ----------
     الوحدة: page صفحات، line أسطر (تقديرًا من طول الآيات في صفحتها)، ayah آيات، surah سور، rub أرباع.
     o: {unit, reverse, nat (نهايات طبيعية)، sur، rub، W (أكثر ما يزيد الدرس أو ينقص بالصفحات)، fall: page|ayah}.
     next(want) يعطي الدرس التالي [a, b] بترتيب المصحف، أو null إذا انتهى المقرر. الدرس لا يتجاوز كتلته */
  function walker(blocks, o = {}) {
    const rv = !!o.reverse,
      B = (rv ? blocks.slice().reverse() : blocks).map(x => x.slice()),
      unit = o.unit || 'page',
      nat = o.nat !== false,
      pref = nat ? { sur: o.sur !== false, rub: o.rub !== false } : {};
    let bi = 0,
      cur = B.length ? (rv ? B[0][1] : B[0][0]) : 0;
    /* آخر موضع يحتاجه الدرس: بعده بأكثر من ضعف المقدار وصفحتين لا يُنظر فيه */
    const limF = (s, b, P) => {
      let lo = s,
        hi = b;
      const t = LP[s] + P * 15;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (LP[m + 1] >= t) hi = m;
        else lo = m + 1;
      }
      return lo;
    };
    const limB = (a, e, P) => {
      let lo = a,
        hi = e;
      const t = LP[e + 1] - P * 15;
      while (lo < hi) {
        const m = (lo + hi + 1) >> 1;
        if (LP[m] <= t) lo = m;
        else hi = m - 1;
      }
      return lo;
    };
    function count(s, lim, n, R, of, back) {
      let k = s;
      for (let c = 0; c < n; c++) {
        const r = R(of(k));
        k = back ? r[0] - 1 : r[1] + 1;
        if (back ? k < lim : k > lim) break;
      }
      return back ? [Math.max(lim, k + 1), s] : [s, Math.min(lim, k - 1)];
    }
    function fwd(s, b, want) {
      if (unit === 'surah') return count(s, b, Math.max(1, Math.round(want)), surahR, surahOf, false);
      if (unit === 'rub') return count(s, b, Math.max(1, Math.round(want)), rubR, rubOf, false);
      if (unit === 'ayah') {
        const n = Math.max(1, Math.round(want));
        let e = Math.min(b, s + n - 1);
        if (nat && pref.sur) {
          const se = Math.min(b, surahR(surahOf(s))[1]);
          if (e > se || se - e < n / 2) e = se;
        }
        if (b - e < n / 2) e = b;
        return [s, e];
      }
      const P = unit === 'line' ? want / 15 : want;
      if (pages(s, b) - P < P / 2 + 1e-9) return [s, b];
      const ay = o.fall === 'ayah' || unit === 'line' || Math.abs(P - Math.round(P)) > 1e-9 || P < 1,
        lim = limF(s, b, P * 2 + 2),
        C = cands(s, lim, pref, ay),
        X = C.X,
        W = nat ? Math.min(+o.W >= 0 ? +o.W : 0.5, P / 2) : 0;
      let best = -1,
        bv = Infinity;
      for (let j = 1; j < X.length; j++) {
        if (X[j] === lim + 1 && lim < b) break;
        const d = pages(s, X[j] - 1) - P,
          v = (Math.abs(d) <= W + 1e-9 ? C.ty[j] * 1e3 : 1e6) + d * d;
        if (v < bv) {
          bv = v;
          best = j;
        }
      }
      const c = best > 0 ? X[best] : b + 1;
      return c <= b && pages(c, b) < P / 2 ? [s, b] : [s, c - 1];
    }
    function back(a, e, want) {
      if (unit === 'surah') return count(e, a, Math.max(1, Math.round(want)), surahR, surahOf, true);
      if (unit === 'rub') return count(e, a, Math.max(1, Math.round(want)), rubR, rubOf, true);
      if (unit === 'ayah') {
        const n = Math.max(1, Math.round(want));
        let s = Math.max(a, e - n + 1);
        if (nat && pref.sur) {
          const ss = Math.max(a, surahR(surahOf(e))[0]);
          if (s < ss || s - ss < n / 2) s = ss;
        }
        if (s - a < n / 2) s = a;
        return [s, e];
      }
      const P = unit === 'line' ? want / 15 : want;
      if (pages(a, e) - P < P / 2 + 1e-9) return [a, e];
      const ay = o.fall === 'ayah' || unit === 'line' || Math.abs(P - Math.round(P)) > 1e-9 || P < 1,
        lim = limB(a, e, P * 2 + 2),
        C = cands(lim, e, pref, ay),
        X = C.X,
        W = nat ? Math.min(+o.W >= 0 ? +o.W : 0.5, P / 2) : 0;
      let best = -1,
        bv = Infinity;
      for (let j = X.length - 2; j >= 0; j--) {
        if (j === 0 && lim > a) break;
        const d = pages(X[j], e) - P,
          v = (Math.abs(d) <= W + 1e-9 ? C.ty[j] * 1e3 : 1e6) + d * d;
        if (v < bv) {
          bv = v;
          best = j;
        }
      }
      const c = best >= 0 ? X[best] : a;
      return c > a && pages(a, c - 1) < P / 2 ? [a, e] : [c, e];
    }
    return {
      next(want) {
        while (bi < B.length && (rv ? cur < B[bi][0] : cur > B[bi][1])) {
          bi++;
          if (bi < B.length) cur = rv ? B[bi][1] : B[bi][0];
        }
        if (bi >= B.length) return null;
        const [a, b] = B[bi],
          L = rv ? back(a, cur, want) : fwd(cur, b, want);
        cur = rv ? L[0] - 1 : L[1] + 1;
        return L;
      }
    };
  }
  /** الحفظ بالصفحات أو الأسطر بمقادير tOf(i) لكل درس بترتيب الطالب (بالصفحات): عدد دروس كل كتلة يُعرف من مقاديرها،
      ثم تُقطع الكتلة كلها مرة واحدة كما في التقسيم بالتساوي، فتبدأ الدروس بأوائل السور والأرباع إن قربت (o.nat).
      الدرس الأخير لا يقل عن نصف مقداره: ما يبقى أقل من ذلك يتوزع على دروس الكتلة. يعيد الدروس بترتيب الطالب */
  function byTargets(blocks, tOf, o = {}) {
    const rv = !!o.reverse,
      nat = o.nat !== false,
      out = [];
    let i = 0;
    for (const [a, b] of rv ? blocks.slice().reverse() : blocks) {
      const T = pages(a, b),
        t = [];
      let sum = 0;
      for (let x = tOf(i); t.length < 400 && (!t.length || T - sum > x / 2 + 1e-9); x = tOf(i + t.length)) {
        t.push(Math.max(0.02, x));
        sum += Math.max(0.02, x);
      }
      /* مجموع المقادير = الكتلة: الفرق الصغير يتوزع على الدروس بنسبها، فلا يبعد درس عن مقداره لأجل الأخير */
      const k = T / sum,
        tm = (rv ? t.slice().reverse() : t).map(x => x * k),
        W = nat ? Math.min(+o.W >= 0 ? +o.W : 0.5, Math.min(...tm) / 2) : 0,
        /* مقدار فيه كسر صفحة (نصفها، أو أسطر): الدرس ينتهي بآية لا بآخر صفحة */
        fall = o.fall === 'ayah' || t.some(x => Math.abs(x - Math.round(x)) > 1e-6) ? 'ayah' : o.fall,
        R =
          cutAmounts(
            a,
            b,
            tm,
            tm.map(() => false),
            nat ? { sur: o.sur !== false, rub: o.rub !== false, W, fall } : { W: 0, fall }
          ) || null;
      if (R && R.length === t.length) out.push(...(rv ? R.reverse() : R));
      else {
        const w = walker([[a, b]], { unit: 'page', reverse: rv, nat, sur: o.sur, rub: o.rub, W: o.W, fall });
        for (let j = 0, L; (L = w.next(t[Math.min(j, t.length - 1)])); j++) out.push(L);
      }
      i += t.length;
    }
    return out;
  }
  /** الوحدة التي فيها الآية k: [أولها، آخرها] */
  const unitR = (u, k) =>
    u === 'hizb'
      ? hizbR(hizbOf(k))
      : u === 'juz'
        ? juzR(juzOf(k))
        : u === 'rub'
          ? rubR(rubOf(k))
          : u === 'page'
            ? pageR(pageOf(k))
            : surahR(surahOf(k));
  const RUBN = ['الربع الأول', 'الربع الثاني', 'الربع الثالث', 'الربع الرابع'];
  function unitName(u, k) {
    if (u === 'hizb') return 'الحزب ' + QAR(hizbOf(k));
    if (u === 'juz') return 'الجزء ' + QAR(juzOf(k));
    if (u === 'page') return 'الصفحة ' + QAR(pageOf(k));
    if (u === 'rub') {
      const r = rubOf(k);
      return RUBN[(r - 1) % 4] + ' من الحزب ' + QAR(Math.ceil(r / 4));
    }
    return 'سورة ' + sname(surahOf(k));
  }
  const endKind = k =>
    k >= N - 1 || SS[bs(SS, k + 1)] === k + 1 ? 0 : RB[bs(RB, k + 1)] === k + 1 ? 1 : isPE(k) ? 2 : 3;
  /** رتبة الحدّ: side right نهاية الدرس عند k، وleft بدايته عند k (٠ سورة، ١ ربع، ٢ صفحة، ٣ آية) */
  const edgeRank = (k, side) => (side === 'right' ? endKind(k) : 2 - startKind(k));
  /** موضع الحدّ ليصير الدرس s صفحة تقريبًا: side right نهايته (وبدايته a)، وleft بدايته (ونهايته b)، في حدود [lo, hi].
      إن قرب منه آخر سورة أو آخر ربع أو آخر صفحة (أقل من tol صفحة) قُدِّم بهذا الترتيب */
  function edgeAt(a, b, side, s, lo, hi, tol = 0.1) {
    const R = side === 'right',
      size = k => (R ? pages(a, k) : pages(k, b));
    let L = lo,
      H = hi;
    while (L < H) {
      const m = R ? (L + H + 1) >> 1 : (L + H) >> 1;
      if (R ? size(m) <= s : size(m) > s) {
        if (R) L = m;
        else L = m + 1;
      } else if (R) H = m - 1;
      else H = m;
    }
    /* أقرب آية، ثم أفضل حدّ طبيعي حولها */
    let best = L;
    for (const k of [L - 1, L + 1])
      if (k >= lo && k <= hi && Math.abs(size(k) - s) < Math.abs(size(best) - s)) best = k;
    let bk = best,
      br = edgeRank(best, side),
      bd = Math.abs(size(best) - s);
    for (const d of [1, -1])
      for (let k = best; k >= lo && k <= hi && Math.abs(size(k) - s) <= tol + 1e-9; k += d) {
        const r = edgeRank(k, side),
          x = Math.abs(size(k) - s);
        if (r < br || (r === br && x < bd)) {
          bk = k;
          br = r;
          bd = x;
        }
      }
    return bk;
  }
  /** يعيد تقسيم [a, b] على دروس بعدد old ([a, b] بترتيب المصحف): المثبتة (pins) بمقاديرها، والباقي بالتساوي،
      وتبدأ الدروس بأوائل السور والأرباع إن قربت (o.sur وo.rub) في حدود o.W صفحة. إن ضاق المكان صغُرت كلها بنسبة واحدة */
  function recut(a, b, old, pins, o = {}) {
    const n = old.length;
    if (!n) return [];
    if (b - a + 1 < n) return null;
    const S = pages(a, b),
      sz = old.map(([x, y]) => pages(x, y)),
      P = sz.reduce((t, v, j) => t + (pins[j] ? v : 0), 0),
      u = old.filter((_, j) => !pins[j]).length;
    let t,
      tight = 0.15;
    if (u && (S - P) / u >= 0.25) t = sz.map((v, j) => (pins[j] ? v : (S - P) / u));
    else {
      const f = S / sz.reduce((x, y) => x + y, 0);
      t = sz.map(v => v * f);
      tight = 0.3;
    }
    const W = o.W != null && +o.W >= 0 ? +o.W : 0.75,
      C = cands(a, b, { sur: o.sur !== false, rub: o.rub !== false }, true);
    for (const w of [1, 2, 4]) {
      const R = cutDP(
        a,
        C,
        t,
        t.map((x, j) => x - (pins[j] ? tight : W) * w),
        t.map((x, j) => x + (pins[j] ? tight : W) * w),
        1e5
      );
      if (R) return R;
    }
    return cutDP(a, cands(a, b, {}, true), t, null, null, 0) || cutLen(a, b, n);
  }
  /** يحرّك حدّ الدرس m من دروس متصلة M ([a, b] بترتيب المصحف) إلى e: side right نهايته، وleft بدايته.
      rule: none الدرس وحده، next الدرس المجاور في تلك الجهة، after كل الدروس في تلك الجهة (والمثبتة pins بمقاديرها).
      يعيد {M} أو {error: empty (لا يبقى من الدرس آية)، next (لا يبقى من المجاور آية)، after (لا تتسع الدروس بعده)} */
  function shift(M, m, side, e, o = {}) {
    const R = M.map(x => x.slice()),
      n = R.length,
      pins = o.pins || [],
      right = side === 'right',
      rule = (right ? m === n - 1 : m === 0) ? 'none' : o.rule || 'next';
    if (right ? e < R[m][0] : e > R[m][1]) return { error: 'empty' };
    R[m][right ? 1 : 0] = e;
    if (rule === 'none') return { M: R };
    if (rule === 'next') {
      const j = right ? m + 1 : m - 1;
      if (right ? e + 1 > R[j][1] : e - 1 < R[j][0]) return { error: 'next' };
      R[j][right ? 0 : 1] = right ? e + 1 : e - 1;
      return { M: R };
    }
    const from = right ? m + 1 : 0,
      to = right ? n : m,
      sub = right
        ? recut(e + 1, R[n - 1][1], R.slice(from, to), pins.slice(from, to), o)
        : recut(R[0][0], e - 1, R.slice(from, to), pins.slice(from, to), o);
    if (!sub) return { error: 'after' };
    sub.forEach((x, j) => (R[from + j] = x));
    return { M: R };
  }
  /** أقرب حدود طبيعية لحدّ الدرس [a, b] (side right نهايته، وleft بدايته) في حدود [lo, hi]:
      grow يكبر به الدرس وshrink يصغر، كل منهما {e, d, kind: surah أو rub, s} أو null.
      آخر سورة (أو أولها) على بعد R صفحة على الأكثر، وإلا آخر ربع (أو أوله) على بعد 0.6R */
  function nearEnds(a, b, side, lo, hi, R) {
    const right = side === 'right',
      cur = right ? b : a,
      out = { grow: null, shrink: null },
      surE = s => (s < 114 ? SS[s] - 1 : N - 1);
    const take = (e, kind, lim) => {
      if (e < lo || e > hi || e === cur) return null;
      if (right ? e < a : e > b) return null;
      const d = right
        ? e > cur
          ? pages(cur + 1, e)
          : pages(e + 1, cur)
        : e < cur
          ? pages(e, cur - 1)
          : pages(cur, e - 1);
      return d <= lim + 1e-9 ? { e, d, kind, s: surahOf(e) } : null;
    };
    const first = (gen, kind, lim) => {
      for (const e of gen) {
        if (e < lo || e > hi) return null;
        const x = take(e, kind, lim);
        if (x) return x;
        if (Math.abs(pages(Math.min(e, cur), Math.max(e, cur))) > lim + 1) return null;
      }
      return null;
    };
    /* المواضع الطبيعية من الحدّ إلى الخارج (يكبر الدرس) وإلى الداخل (يصغر) */
    const up = function* (arr, f) {
      for (let i = bs(arr, cur); i < arr.length; i++) {
        const e = f(i);
        if (e > cur) yield e;
      }
    };
    const down = function* (arr, f) {
      for (let i = bs(arr, cur); i >= 0; i--) {
        const e = f(i);
        if (e < cur) yield e;
      }
    };
    const surR = i => surE(i + 1),
      rubR = i => (i + 1 < RB.length ? RB[i + 1] - 1 : N - 1),
      surL = i => SS[i],
      rubL = i => RB[i];
    const pick = (g1, g2) => first(g1, 'surah', R) || first(g2, 'rub', 0.6 * R);
    if (right) {
      out.grow = pick(up(SS, surR), up(RB, rubR));
      out.shrink = pick(down(SS, surR), down(RB, rubR));
    } else {
      out.grow = pick(down(SS, surL), down(RB, rubL));
      out.shrink = pick(up(SS, surL), up(RB, rubL));
    }
    return out;
  }
  /** اقتراحات للدروس المتصلة M ([a, b] بترتيب المصحف): حدّ بين درسين لو انتقل قليلًا بدأ الدرس الذي بعده بأول سورة،
      أو بأول ربع إن لم تقرب سورة. يعيد [{m, k, e, d, kind, s, why}] بالأهم أولًا: m الأول من الدرسين، وk بداية الثاني الآن،
      وe نهاية الأول بعد الاقتراح، وd ما يزيده الأول (بالسالب ما ينقصه)، وwhy: tail بقية قصيرة من سورة، head أول قليل منها،
      inside داخل السورة، page أول صفحة، rub أول ربع */
  function advice(M, pins = []) {
    const n = M.length,
      out = [];
    if (n < 2) return out;
    const avg = M.reduce((t, [x, y]) => t + pages(x, y), 0) / n,
      R = Math.min(2, Math.max(0.5, 0.3 * avg)),
      W0 = { tail: 4, head: 3.5, inside: 3, page: 2, rub: 1 };
    for (let m = 0; m < n - 1; m++) {
      if (pins[m] && pins[m + 1]) continue;
      const k = M[m + 1][0],
        sk = startKind(k);
      if (sk === 2) continue;
      const s = surahOf(k),
        s0 = SS[s - 1],
        s1 = s < 114 ? SS[s] - 1 : N - 1,
        tail = pages(k, s1),
        head = pages(s0, k - 1),
        why = tail < 1 ? 'tail' : head < 0.5 ? 'head' : sk === 1 ? 'rub' : sk === 0 ? 'page' : 'inside';
      const opts = [];
      if (s0 - 1 >= M[m][0]) opts.push({ e: s0 - 1, d: -head, kind: 'surah', s });
      if (s1 + 1 <= M[m + 1][1]) opts.push({ e: s1, d: tail, kind: 'surah', s: s + 1 });
      let fix = opts.filter(x => Math.abs(x.d) <= R).sort((x, y) => Math.abs(x.d) - Math.abs(y.d))[0];
      if (!fix && sk < 1) {
        const q = bs(RB, k),
          qs = [];
        if (RB[q] < k && RB[q] - 1 >= M[m][0])
          qs.push({ e: RB[q] - 1, d: -pages(RB[q], k - 1), kind: 'rub', s: surahOf(RB[q]) });
        if (q + 1 < RB.length && RB[q + 1] <= M[m + 1][1])
          qs.push({ e: RB[q + 1] - 1, d: pages(k, RB[q + 1] - 1), kind: 'rub', s: surahOf(RB[q + 1]) });
        fix = qs.filter(x => Math.abs(x.d) <= 0.6 * R).sort((x, y) => Math.abs(x.d) - Math.abs(y.d))[0];
      }
      if (fix) out.push({ m, k, why, ...fix, score: W0[why] - Math.abs(fix.d) / R });
    }
    return out.sort((x, y) => y.score - x.score);
  }
  /* ---------- الفحص: أخطاء المواضع والفجوات والتداخل ---------- */
  function validate(rows, o = {}) {
    const out = [];
    let prev = null;
    rows.forEach((r, i) => {
      /* المراجعة والاختبار يعيدان ما حُفظ قبلهما، فلا يُفحصان بترتيب الدروس */
      if (r.head || r.k) return;
      const n = QAR(i + 1);
      if (r.a == null || r.b == null) {
        if (o.needPos) out.push('الصف ' + n + ': لم يُحدَّد من أين وإلى أين.');
        return;
      }
      if (r.b < r.a) out.push('الصف ' + n + ': النهاية قبل البداية.');
      if (o.blocks && !o.blocks.some(([a, b]) => r.a >= a && r.b <= b)) out.push('الصف ' + n + ': خارج المقرر.');
      if (o.seq && prev) {
        if (r.a > prev.b + 1 && !(o.blocks && o.blocks.some(([a]) => a === r.a)))
          out.push('بين الصف ' + QAR(i) + ' والصف ' + n + ' آيات لم تدخل في أي درس.');
        if (r.a <= prev.b) out.push('الصف ' + n + ' يتداخل مع الذي قبله.');
      }
      prev = r;
    });
    return out;
  }
  return {
    init,
    ready,
    PG,
    RB,
    HZ,
    JZ,
    get N() {
      return N;
    },
    pageOf,
    hizbOf,
    juzOf,
    rubOf,
    surahOf,
    hizbR,
    juzR,
    surahR,
    pageR,
    rubR,
    lines,
    pages,
    tpages,
    isPS,
    isPE,
    sname,
    sa,
    cntAyah,
    rangeTxt,
    amountTxt,
    pos,
    range,
    portion,
    ordinal,
    levelTitle,
    maddBounds,
    maddPattern,
    growOn,
    checkRules,
    rulesTxt,
    GROW,
    madd,
    segName,
    split,
    amounts,
    startKind,
    endKind,
    edgeAt,
    recut,
    shift,
    nearEnds,
    advice,
    unitsOf,
    byAmount,
    walker,
    byTargets,
    unitR,
    unitName,
    cutLen,
    validate,
    D
  };
})();
if (typeof module !== 'undefined') module.exports = { PlanCore };
