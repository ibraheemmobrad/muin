/* مُعين المعلّم — محرّك الاختبارات والمسابقات: أسئلة من نص المصحف (لا يعتمد على الواجهة)
   النص من إصدار مجمع الملك فهد كما هو. بداية كل سؤال لا تحتمل إلا موضعًا واحدًا في نطاقها،
   والنص الإملائي الذي يسمعه المعلّم بقارئ الشاشة يقابل البداية المكتوبة كلمة بكلمة. */
'use strict';
const ExamCore = (() => {
  const KINDS = ['read', 'next', 'prev', 'first', 'last', 'surah', 'order', 'free'];
  const KN = {
    read: 'اقرأ من قوله تعالى',
    next: 'ما الآية التي بعدها؟',
    prev: 'ما الآية التي قبلها؟',
    first: 'أوائل السور',
    last: 'أواخر السور',
    surah: 'ما السورة؟',
    order: 'ترتيب السور',
    free: 'سؤال تكتبه'
  };
  const AYAH_T = new Set(['read', 'next', 'prev', 'surah']);
  const DIFF = { easy: 5, medium: 3, hard: 1 },
    DIFFN = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
  let D = null,
    N = 0;
  async function init() {
    await PlanCore.init();
    D = Q.data;
    N = D.u.length;
  }
  const ready = () => !!D && PlanCore.ready();
  const A = n => QAR(n);
  const sn = s => PlanCore.sname(s);
  const sOf = k => PlanCore.surahOf(k),
    sR = s => PlanCore.surahR(s);
  const sStart = k => sR(sOf(k))[0],
    sEnd = k => sR(sOf(k))[1];
  const ayN = k => PlanCore.sa(k).a;

  /* ---------- كلمات الآية: العثماني (مع علاماته) والإملائي، وتطبيعهما للمطابقة ---------- */
  const WC = new Map();
  function words(k) {
    let w = WC.get(k);
    if (w) return w;
    const tok = D.u[k].split(' ').filter(Boolean),
      n = [],
      ti = [];
    tok.forEach((t, i) => {
      const x = qn(t);
      if (x)
        x.split(' ').forEach(y => {
          n.push(y);
          ti.push(i);
        });
    });
    const itok = D.i[k].split(' ').filter(Boolean),
      inn = [],
      iti = [];
    itok.forEach((t, i) => {
      const x = qn(t);
      if (x)
        x.split(' ').forEach(y => {
          inn.push(y);
          iti.push(i);
        });
    });
    w = { tok, n, ti, itok, inn, iti, al: null };
    if (WC.size > 4000) WC.clear();
    WC.set(k, w);
    return w;
  }
  function lev(a, b) {
    if (a === b) return 0;
    const m = a.length,
      n = b.length;
    if (!m) return n;
    if (!n) return m;
    let p = [];
    for (let j = 0; j <= n; j++) p.push(j);
    for (let i = 1; i <= m; i++) {
      const c = [i];
      for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      p = c;
    }
    return p[n];
  }
  /* محاذاة: الكلمة العثمانية تقابل كلمة إملائية أو أكثر (أَوَلَا = أو لا، يَبۡنَؤُمَّ = يا ابن أم). al[j] = عدد الكلمات الإملائية حتى الكلمة j */
  function align(k) {
    const w = words(k);
    if (w.al) return w.al;
    const U = w.n,
      I = w.inn,
      nU = U.length,
      nI = I.length;
    if (nU === nI) {
      w.al = U.map((_, j) => j + 1);
      return w.al;
    }
    const INF = 1e9,
      C = [],
      B = [];
    for (let j = 0; j <= nU; j++) {
      C.push(new Array(nI + 1).fill(INF));
      B.push(new Array(nI + 1).fill(-1));
    }
    C[0][0] = 0;
    for (let j = 0; j < nU; j++)
      for (let i = 0; i <= nI; i++) {
        if (C[j][i] >= INF) continue;
        for (let m = 0; m <= 3 && i + m <= nI; m++) {
          const c = C[j][i] + (m ? lev(U[j], I.slice(i, i + m).join('')) : U[j].length) + (m > 1 ? (m - 1) * 0.5 : 0);
          if (c < C[j + 1][i + m]) {
            C[j + 1][i + m] = c;
            B[j + 1][i + m] = m;
          }
        }
      }
    const al = new Array(nU);
    if (C[nU][nI] >= INF) {
      for (let j = 0; j < nU; j++) al[j] = Math.min(nI, j + 1);
    } else {
      let i = nI;
      for (let j = nU; j > 0; j--) {
        al[j - 1] = i;
        i -= Math.max(0, B[j][i]);
      }
    }
    for (let j = 0; j < nU; j++) al[j] = Math.max(j ? al[j - 1] : 0, al[j]);
    w.al = al;
    return al;
  }
  /* بداية الآية: أول w كلمة بالرسم العثماني (ومعها علامة الحزب إن سبقتها)، ومقابلها الإملائي، وما بعدها */
  function prompt(k, w) {
    const x = words(k),
      n = x.n.length;
    w = Math.max(1, Math.min(w || n, n));
    const full = w >= n;
    const ue = x.ti[w - 1] + 1,
      u = x.tok.slice(0, ue).join(' ');
    let ie = x.itok.length;
    if (!full) {
      const c = align(k)[w - 1];
      ie = c > 0 ? x.iti[c - 1] + 1 : 0;
    }
    return {
      u,
      i: x.itok.slice(0, ie).join(' '),
      w,
      n,
      full,
      ru: x.tok.slice(ue).join(' '),
      ri: x.itok.slice(ie).join(' ')
    };
  }
  const nWords = k => words(k).n.length;

  /* ---------- النطاق والتمييز ---------- */
  const SC = new Map();
  function scope(blocks) {
    const key = blocks === 'quran' ? 'quran' : (blocks || []).map(b => b[0] + '-' + b[1]).join(',');
    let s = SC.get(key);
    if (s) return s;
    const ks = [];
    if (blocks === 'quran') {
      for (let k = 0; k < N; k++) ks.push(k);
    } else
      (blocks || []).forEach(([a, b]) => {
        for (let k = a; k <= b; k++) ks.push(k);
      });
    let str = ' ';
    const off = [];
    ks.forEach(k => {
      off.push(str.length);
      str += words(k).n.join(' ') + ' | ';
    });
    s = { key, ks, str, off, set: new Set(ks), blocks };
    if (SC.size > 40) SC.delete(SC.keys().next().value);
    SC.set(key, s);
    return s;
  }
  /* الآيات التي جاءت فيها العبارة في النطاق، في أي موضع من الآية */
  function where(s, phrase, max = 60) {
    const p = ' ' + phrase + ' ',
      out = [];
    let i = s.str.indexOf(p);
    while (i >= 0 && out.length < max) {
      let lo = 0,
        hi = s.off.length - 1;
      while (lo < hi) {
        const m = (lo + hi + 1) >> 1;
        if (s.off[m] <= i + 1) lo = m;
        else hi = m - 1;
      }
      out.push(s.ks[lo]);
      i = s.str.indexOf(p, i + 1);
    }
    return out;
  }
  const onlyAt = (s, ph, k) => where(s, ph, 4).every(x => x === k);
  /* أقل عدد من الكلمات تتميز به بداية الآية في النطاق؛ Infinity إن لم تتميز أبدًا */
  function minWords(k, s) {
    const n = words(k).n;
    for (let w = 1; w <= n.length; w++) if (onlyAt(s, n.slice(0, w).join(' '), k)) return w;
    return Infinity;
  }
  const fullUnique = (k, s) => onlyAt(s, words(k).n.join(' '), k);
  /* نطاق التمييز لسؤال: أجزاء الاختبار (وموضع السؤال إن كان خارجها) أو المصحف كله */
  function scopeFor(blocks, k, mode) {
    if (mode === 'quran' || !blocks || !blocks.length) return scope('quran');
    return blocks.some(([a, b]) => k >= a && k <= b)
      ? scope(blocks)
      : scope(blocks.concat([PlanCore.surahR(PlanCore.surahOf(k))]));
  }
  /* أين يُحكم بتميّز البداية: المصحف، أو المقرر، أو المقرر وسورة الآية إن كانت خارجه */
  const whereTxt = (blocks, k, mode) =>
    mode === 'quran' || !blocks || !blocks.length
      ? 'المصحف'
      : blocks.some(([a, b]) => k >= a && k <= b)
        ? 'المقرر'
        : 'المقرر وسورة الآية';
  /* المتشابه: مواضع أخرى في المصحف تبدأ بالبداية نفسها، أو تشترك معها في أول كلماتها */
  function similar(k, w) {
    const Qs = scope('quran'),
      n = words(k).n,
      out = [];
    w = Math.min(w, n.length);
    const same = [...new Set(where(Qs, n.slice(0, w).join(' '), 12).filter(x => x !== k))];
    if (same.length) out.push({ kind: 'same', w, ks: same.slice(0, 3), more: Math.max(0, same.length - 3) });
    const m = minWords(k, Qs);
    const sh = m === Infinity ? n.length : m - 1;
    if (sh >= 2) {
      const near = [...new Set(where(Qs, n.slice(0, sh).join(' '), 12).filter(x => x !== k && !same.includes(x)))];
      if (near.length) out.push({ kind: 'near', w: sh, ks: near.slice(0, 3), more: Math.max(0, near.length - 3) });
    }
    return out;
  }

  /* ---------- المقدار: من أين إلى أين يقرأ الطالب ---------- */
  const AMT = { ayah: 1, line: 1, pageEnd: 1, surahEnd: 1, to: 1 };
  function fwd(k0, amt, lim, cross) {
    amt = amt || { u: 'ayah', n: 1 };
    if (amt.u === 'to') {
      const b = amt.k != null ? Math.max(k0, Math.min(N - 1, amt.k)) : k0,
        hi = lim ? Math.max(k0, lim[1]) : N - 1;
      return { b: Math.min(b, hi), clamped: b > hi };
    }
    let hi = N - 1;
    if (!cross) hi = Math.min(hi, sEnd(k0));
    if (lim) hi = Math.min(hi, lim[1]);
    hi = Math.max(hi, k0);
    let b;
    switch (amt.u) {
      case 'line': {
        const need = Math.max(0.5, +amt.n || 7.5) - 0.35;
        b = k0;
        while (b < N - 1 && PlanCore.lines(k0, b) < need) b++;
        break;
      }
      case 'pageEnd':
        b = PlanCore.pageR(PlanCore.pageOf(k0))[1];
        break;
      case 'surahEnd':
        b = sEnd(k0);
        break;
      default:
        b = k0 + Math.max(1, Math.round(+amt.n || 1)) - 1;
    }
    return { b: Math.min(b, hi), clamped: b > hi };
  }
  function back(k0, amt, lim, cross) {
    amt = amt || { u: 'ayah', n: 1 };
    if (amt.u === 'to') {
      const a = amt.k != null ? Math.min(k0, Math.max(0, amt.k)) : k0,
        lo = lim ? Math.min(k0, lim[0]) : 0;
      return { a: Math.max(a, lo), clamped: a < lo };
    }
    let lo = 0;
    if (!cross) lo = Math.max(lo, sStart(k0));
    if (lim) lo = Math.max(lo, lim[0]);
    lo = Math.min(lo, k0);
    let a;
    switch (amt.u) {
      case 'line': {
        const need = Math.max(0.5, +amt.n || 7.5) - 0.35;
        a = k0;
        while (a > 0 && PlanCore.lines(a, k0) < need) a--;
        break;
      }
      case 'pageEnd':
        a = PlanCore.pageR(PlanCore.pageOf(k0))[0];
        break;
      case 'surahEnd':
        a = sStart(k0);
        break;
      default:
        a = k0 - Math.max(1, Math.round(+amt.n || 1)) + 1;
    }
    return { a: Math.max(a, lo), clamped: a < lo };
  }
  /* ما يقرؤه الطالب في السؤال: {a,b} أو null */
  function span(q) {
    switch (q.t) {
      case 'read': {
        const r = fwd(q.k, q.amt, q.lim, q.x);
        return { a: q.k, b: r.b, clamped: r.clamped };
      }
      case 'next': {
        if (!canNext(q)) return null;
        const r = fwd(q.k + 1, q.amt, q.lim, q.x);
        return { a: q.k + 1, b: r.b, clamped: r.clamped };
      }
      case 'prev': {
        if (!canPrev(q)) return null;
        const r = back(q.k - 1, q.amt, q.lim, q.x);
        return { a: r.a, b: q.k - 1, clamped: r.clamped };
      }
      case 'first': {
        const a = sR(q.s)[0],
          r = fwd(a, q.amt, q.lim, q.x);
        return { a, b: r.b, clamped: r.clamped };
      }
      case 'last': {
        const b = sR(q.s)[1],
          r = back(b, q.amt, q.lim, q.x);
        return { a: r.a, b, clamped: r.clamped };
      }
      default:
        return null;
    }
  }
  const canNext = q => q.k < N - 1 && (q.x || q.k < sEnd(q.k)) && (!q.lim || q.k + 1 <= q.lim[1]);
  const canPrev = q => q.k > 0 && (q.x || q.k > sStart(q.k)) && (!q.lim || q.k - 1 >= q.lim[0]);
  function amtTxt(amt, bk) {
    if (!amt) return 'آية واحدة';
    switch (amt.u) {
      case 'line': {
        const n = +amt.n || 7.5;
        return n === 7.5
          ? 'نصف صفحة'
          : n === 15
            ? 'صفحة'
            : n === 30
              ? 'صفحتان'
              : n === 3.75
                ? 'ربع صفحة'
                : n === 22.5
                  ? 'صفحة ونصف'
                  : n === 1
                    ? 'سطر واحد'
                    : n === 2
                      ? 'سطران'
                      : A(n) + (n <= 10 ? ' أسطر' : ' سطرًا');
      }
      case 'pageEnd':
        return bk ? 'إلى أول الصفحة' : 'إلى آخر الصفحة';
      case 'surahEnd':
        return bk ? 'إلى أول السورة' : 'إلى آخر السورة';
      case 'to':
        return 'إلى موضع محدد';
      default: {
        const n = Math.max(1, Math.round(+amt.n || 1));
        return n === 1 ? 'آية واحدة' : n === 2 ? 'آيتان' : n <= 10 ? A(n) + ' آيات' : A(n) + ' آية';
      }
    }
  }

  /* ---------- نصوص السؤال ---------- */
  const posT = (k, st) => PlanCore.rangeTxt(k, k, st)[0];
  const tail = (t, n = 4) => {
    const w = String(t).split(' ').filter(Boolean);
    return w.length > n ? '… ' + w.slice(-n).join(' ') : w.join(' ');
  };
  const head = (t, n = 8) => {
    const w = String(t).split(' ').filter(Boolean);
    return w.length > n ? w.slice(0, n).join(' ') + ' …' : w.join(' ');
  };
  function qWords(q) {
    if (q.t === 'surah') return q.w || nWords(q.k);
    if (q.t === 'next' || q.t === 'prev') return nWords(q.k);
    return q.w || nWords(q.k);
  }
  /* نص السؤال كما يُعرض ويُطبع (العثماني) وكما يُسمع (الإملائي) */
  function text(q) {
    if (!AYAH_T.has(q.t) || q.k == null) return null;
    return prompt(q.k, qWords(q));
  }
  function kindTxt(q) {
    switch (q.t) {
      case 'read':
        return 'اقرأ من قوله تعالى';
      case 'next':
        return 'ما الآية التي بعدها؟';
      case 'prev':
        return 'ما الآية التي قبلها؟';
      case 'first':
        return 'اقرأ أول سورة ' + sn(q.s);
      case 'last':
        return 'اقرأ آخر سورة ' + sn(q.s);
      case 'surah':
        return 'في أي سورة هذه الآية؟';
      case 'order':
        return 'ما السورة التي ' + (q.dir === 'prev' ? 'قبل' : 'بعد') + ' سورة ' + sn(q.s) + '؟';
      case 'free':
        return String(q.q || '').trim();
      default:
        return '';
    }
  }
  function ansTxt(q) {
    switch (q.t) {
      case 'surah':
        return 'سورة ' + sn(sOf(q.k));
      case 'order': {
        const s = q.s + (q.dir === 'prev' ? -1 : 1);
        return s >= 1 && s <= 114 ? 'سورة ' + sn(s) : '—';
      }
      case 'free':
        return String(q.a || '').trim();
      default:
        return '';
    }
  }
  /* الموضع: من أين السؤال */
  function refTxt(q, st) {
    if (AYAH_T.has(q.t)) return q.k != null ? posT(q.k, st) : '';
    if (q.t === 'first' || q.t === 'last' || q.t === 'order') return 'سورة ' + sn(q.s);
    return '';
  }
  /* إلى أين يقرأ */
  function stopTxt(q, st) {
    const r = span(q);
    if (!r) return '';
    if (q.t === 'read') {
      if (r.b === q.k) return 'آخر الآية';
      return posT(r.b, st);
    }
    if (q.t === 'prev' || q.t === 'last') return r.a === r.b ? posT(r.a, st) : 'من ' + posT(r.a, st);
    return posT(r.b, st);
  }
  /* سطر قصير في قائمة الأسئلة */
  function brief(q, st) {
    if (q.head) return 'عنوان: ' + q.head;
    const p = text(q);
    switch (q.t) {
      case 'read':
        return 'اقرأ من: «' + p.i + '» — ' + refTxt(q, st) + '، إلى ' + stopTxt(q, st) + '.';
      case 'next':
        return 'ما بعد: «' + head(p.i) + '» — ' + refTxt(q, st) + '.';
      case 'prev':
        return 'ما قبل: «' + head(p.i) + '» — ' + refTxt(q, st) + '.';
      case 'first':
      case 'last':
        return kindTxt(q) + '، ' + amtTxt(q.amt, q.t === 'last') + '.';
      case 'surah':
        return 'ما السورة؟ «' + head(p.i) + '» — الجواب: ' + refTxt(q, st) + '.';
      case 'order':
        return kindTxt(q) + ' — الجواب: ' + ansTxt(q) + '.';
      case 'free':
        return 'سؤال: ' + (kindTxt(q) || '(فارغ)') + (ansTxt(q) ? ' — الجواب: ' + ansTxt(q) : '') + '.';
      default:
        return '';
    }
  }
  const approx = (a, b) => {
    const p = Math.round((PlanCore.lines(a, b) / 15) * 4) / 4;
    if (p < 0.25) return '';
    const w = Math.floor(p),
      f = p - w,
      F = f === 0.25 ? 'ربع' : f === 0.5 ? 'نصف' : f === 0.75 ? 'ثلاثة أرباع' : '';
    if (!w) return F + ' صفحة';
    const W = w === 1 ? 'صفحة' : w === 2 ? 'صفحتان' : A(w) + (w <= 10 ? ' صفحات' : ' صفحة');
    return W + (F ? ' و' + F : '');
  };
  const ayWord = n => (n === 1 ? 'آية واحدة' : n === 2 ? 'آيتان' : n <= 10 ? A(n) + ' آيات' : A(n) + ' آية');
  /* مفعولًا به بعد «يقرأ»: آيتين */
  const ayObj = n => (n === 2 ? 'آيتين' : ayWord(n));
  function placeTxt(k) {
    return 'سورة ' + sn(sOf(k)) + '، الآية ' + A(ayN(k)) + '، في الصفحة ' + A(PlanCore.pageOf(k));
  }
  function simTxt(k, w, st) {
    return similar(k, w)
      .map(
        x =>
          (x.kind === 'same' ? 'تأتي هذه البداية أيضًا في: ' : 'تشبه بدايتها في أول ' + A(x.w) + ' كلمات: ') +
          x.ks.map(z => posT(z, st)).join('، ') +
          (x.more ? ' وغيرها' : '') +
          '.'
      )
      .join(' ');
  }
  /* الوصف المسموع الكامل للسؤال (بلا الجواب) */
  function say(q, st, o = {}) {
    if (q.head) return 'عنوان فاصل: ' + q.head + '.';
    const p = text(q),
      r = span(q),
      out = [];
    switch (q.t) {
      case 'read':
        out.push('اقرأ من قوله تعالى: ' + p.i + '.');
        out.push('الموضع: ' + placeTxt(q.k) + '.');
        if (r) {
          const L = PlanCore.lines(r.a, r.b);
          const ap = approx(r.a, r.b);
          out.push(
            r.b === q.k
              ? 'يقرأ إلى آخر الآية.'
              : 'يقرأ إلى ' +
                  (sOf(r.b) === sOf(q.k) ? 'الآية ' + A(ayN(r.b)) : posT(r.b, st)) +
                  '، ' +
                  ayWord(r.b - r.a + 1) +
                  (L >= 3 && ap ? '، نحو ' + ap : '') +
                  '، وآخرها: ' +
                  tail(D.i[r.b]) +
                  '.'
          );
        }
        break;
      case 'next':
        out.push('ما الآية التي بعد قوله تعالى: ' + p.i + '؟');
        out.push('الموضع: ' + placeTxt(q.k) + '.');
        if (!r) out.push('تنبيه: هذه آخر آية في سورتها.');
        else if (r.b > r.a) out.push('يقرأ ' + ayObj(r.b - r.a + 1) + '.');
        break;
      case 'prev':
        out.push('ما الآية التي قبل قوله تعالى: ' + p.i + '؟');
        out.push('الموضع: ' + placeTxt(q.k) + '.');
        if (!r) out.push('تنبيه: هذه أول آية في سورتها.');
        else if (r.b > r.a) out.push('يقرأ ' + ayObj(r.b - r.a + 1) + ' قبلها.');
        break;
      case 'first':
      case 'last':
        out.push(kindTxt(q) + '، ' + amtTxt(q.amt, q.t === 'last') + '.');
        if (r) out.push('من الآية ' + A(ayN(r.a)) + ' إلى الآية ' + A(ayN(r.b)) + '.');
        break;
      case 'surah':
        out.push('في أي سورة قوله تعالى: ' + p.i + '؟');
        break;
      case 'order':
        out.push(kindTxt(q));
        break;
      case 'free':
        out.push(kindTxt(q) || 'سؤال فارغ.');
        break;
    }
    if (r && r.clamped) out.push('قُصّر المقدار ' + (q.lim ? 'ليبقى داخل المقرر' : 'ليبقى داخل السورة') + '.');
    if (q.t === 'read' && o.sim !== false) {
      const s = simTxt(q.k, p.w, st);
      if (s) out.push(s);
    }
    if (q.note) out.push('ملاحظة: ' + q.note);
    return out.join(' ');
  }
  /* الجواب أو التكملة: يسمعه المعلّم عند الحاجة */
  function answer(q, st) {
    const r = span(q),
      p = text(q);
    const ayat = (a, b) => {
      const out = [];
      for (let k = a; k <= b; k++) out.push(D.i[k] + ' (' + A(ayN(k)) + ')');
      return out.join(' ');
    };
    switch (q.t) {
      case 'read': {
        if (!r) return '';
        const rest = (p.ri ? p.ri + ' (' + A(ayN(q.k)) + ')' : '') + (r.b > q.k ? ' ' + ayat(q.k + 1, r.b) : '');
        return rest.trim() ? 'التكملة: ' + rest.trim() : 'البداية هي الآية كاملة، ولا تكملة لها.';
      }
      case 'next':
      case 'prev':
      case 'first':
      case 'last':
        return r
          ? 'الجواب: ' + ayat(r.a, r.b)
          : 'لا جواب: ' + (q.t === 'next' ? 'هذه آخر آية في سورتها.' : 'هذه أول آية في سورتها.');
      case 'surah':
        return 'الجواب: ' + ansTxt(q) + '، الآية ' + A(ayN(q.k)) + '.';
      case 'order':
        return 'الجواب: ' + ansTxt(q) + '.';
      case 'free':
        return ansTxt(q) ? 'الجواب: ' + ansTxt(q) : 'لم يُكتب جواب.';
      default:
        return '';
    }
  }
  /* ما يُعرض للطلاب على الشاشة (العثماني)، والجواب عند كشفه */
  function show(q) {
    const p = text(q),
      r = span(q);
    const ayl = (a, b) => {
      const out = [];
      for (let k = a; k <= b; k++) out.push(D.u[k] + ' ۝' + A(ayN(k)));
      return out;
    };
    /* al: الجواب سطرًا سطرًا، كل آية في سطرها */
    const o = (q2, quran, al, aq) => ({ q: q2, quran, a: al.join(' '), al, aq });
    switch (q.t) {
      case 'read':
        return o(
          p.u + (p.full ? '' : ' …'),
          true,
          r ? (p.ru ? [p.ru + ' ۝' + A(ayN(q.k))] : []).concat(r.b > q.k ? ayl(q.k + 1, r.b) : []) : [],
          true
        );
      case 'next':
      case 'prev':
        return o(p.u, true, r ? ayl(r.a, r.b) : ['—'], !!r);
      case 'first':
      case 'last':
        return o(kindTxt(q), false, r ? ayl(r.a, r.b) : [], true);
      case 'surah':
        return o(p.u, true, [ansTxt(q)].filter(Boolean), false);
      default:
        return o(kindTxt(q), false, [ansTxt(q)].filter(Boolean), false);
    }
  }
  /* الجواب للمعلّم آيةً آية: عنوان فيه المدى وعدد الآيات، وقائمة كل آية فيها بنصها الإملائي ورقمها بعدها، فيتابع بها قراءة الطالب.
    في «اقرأ» تأتي الآية الأولى كاملة لأن الطالب يبدأ من أولها */
  function answerList(q, st) {
    const r = span(q);
    const ayat = (a, b) => {
      const one = sOf(a) === sOf(b),
        out = [];
      for (let k = a; k <= b; k++)
        out.push(D.i[k] + ' (' + (one ? A(ayN(k)) : posT(k, Object.assign({}, st, { pos: 'space' }))) + ')');
      return out;
    };
    const head = (a, b) =>
      'الجواب: ' +
      (a === b
        ? posT(a, st)
        : 'من ' + posT(a, st) + ' إلى ' + posT(b, st) + '، ' + amtTxt({ u: 'ayah', n: b - a + 1 }));
    switch (q.t) {
      case 'read':
        return r ? { head: head(q.k, r.b), items: ayat(q.k, r.b) } : { head: 'الجواب', items: [] };
      case 'next':
      case 'prev':
      case 'first':
      case 'last':
        return r ? { head: head(r.a, r.b), items: ayat(r.a, r.b) } : { head: 'الجواب', items: [answer(q, st)] };
      case 'surah':
        return { head: 'الجواب', items: [ansTxt(q) + '، الآية ' + A(ayN(q.k))] };
      case 'order':
        return { head: 'الجواب', items: [ansTxt(q)] };
      case 'free': {
        const t = ansTxt(q);
        return {
          head: 'الجواب',
          items: t
            ? t
                .split(/\n+/)
                .map(x => x.trim())
                .filter(Boolean)
            : ['لم يُكتب جواب.']
        };
      }
      default:
        return { head: 'الجواب', items: [] };
    }
  }

  /* ---------- الصنع التلقائي ---------- */
  function rng(seed) {
    let a = seed >>> 0 || 1;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const shuf = (arr, R) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const ayList = blocks => {
    const out = [];
    blocks.forEach(([a, b]) => {
      for (let k = a; k <= b; k++) out.push(k);
    });
    return out;
  };
  const blockOf = (blocks, k) => blocks.find(([a, b]) => k >= a && k <= b);
  /* يقسم المقرر n أجزاء متساوية بالأسطر: كل جزء قائمة آيات */
  function segs(blocks, n) {
    const ks = ayList(blocks),
      w = ks.map(k => Math.max(0.05, PlanCore.lines(k, k))),
      tot = w.reduce((s, x) => s + x, 0),
      out = [];
    for (let i = 0; i < n; i++) out.push([]);
    let acc = 0;
    ks.forEach((k, i) => {
      const mid = acc + w[i] / 2;
      acc += w[i];
      out[Math.min(n - 1, Math.floor(mid / (tot / n)))].push(k);
    });
    return out;
  }
  const surahsIn = blocks => {
    const s = new Set();
    blocks.forEach(([a, b]) => {
      for (let x = sOf(a); x <= sOf(b); x++) s.add(x);
    });
    return [...s];
  };
  const wFor = (k, s, diff, minW) => {
    const m = minWords(k, s);
    if (m === Infinity) return 0;
    const n = nWords(k);
    const want = minW ? Math.max(m, minW) : Math.max(m, DIFF[diff || 'medium'] || 3);
    return Math.min(n, want);
  };
  /* spec: {parts:[{blocks,n,types?,label}], types:[...], diff, minW, amt, amt2, scope:'portion'|'quran', avoidFirst, cross, models, seed}
    o: {used:Set (آيات اختبارات سابقة يُتجنَّب تكرارها)} */
  function generate(spec, o = {}) {
    const R = rng(spec.seed || Date.now());
    const parts = (spec.parts || []).filter(p => p && p.blocks && p.blocks.length && p.n > 0);
    const notes = [],
      errors = [];
    if (!parts.length) return { models: [], notes, errors: ['لم يُحدَّد مقرر.'] };
    const allB = parts.flatMap(p => p.blocks),
      SCP = spec.scope === 'quran' ? scope('quran') : scope(allB),
      SCQ = scope('quran');
    const M = Math.max(1, Math.min(60, spec.models || 1)),
      prev = o.used || new Set(),
      taken = new Set(o.taken || []),
      models = [];
    /* o.base: أسئلة موجودة لكل نموذج (عند الإضافة بعدها) فلا تتكرر آياتها ولا تتداخل معها */
    const amt = spec.amt || { u: 'line', n: 7.5 },
      amt2 = spec.amt2 || { u: 'ayah', n: 1 },
      types0 = (spec.types && spec.types.length ? spec.types : ['read']).filter(t => KINDS.includes(t) && t !== 'free');
    /* ما نقص من كل نوع في كل نموذج، وما وُضع مكانه من نوع آخر، وما أُعيد من اختبارات سابقة */
    const short = {},
      subs = {};
    let reused = 0;
    (o.base || []).forEach(qs =>
      (qs || []).forEach(q => {
        if (!q || q.head) return;
        if (AYAH_T.has(q.t) && q.k != null) taken.add(q.k);
        else if (q.s) taken.add(q.t + ':' + q.s);
      })
    );
    for (let m = 0; m < M; m++) {
      const qs = [],
        cover = new Set();
      const hits = (a, b) => {
          for (let k = a; k <= b; k++) if (cover.has(k)) return true;
          return false;
        },
        mark = (a, b) => {
          for (let k = a; k <= b; k++) cover.add(k);
        };
      ((o.base || [])[m] || []).forEach(q => {
        if (!q || q.head) return;
        const r = span(q);
        if (r) mark(Math.min(r.a, q.k != null ? q.k : r.a), Math.max(r.b, q.k != null ? q.k : r.b));
        else if (q.k != null) cover.add(q.k);
      });
      parts.forEach((p, pi) => {
        const types = p.types && p.types.length ? p.types : types0;
        const n = p.n,
          S = segs(p.blocks, n),
          slots = [];
        for (let i = 0; i < n; i++) slots.push({ i, t: types[i % types.length] });
        const surs = surahsIn(p.blocks),
          pset = new Set(ayList(p.blocks)),
          dead = new Set();
        /* الجزء نفسه أولًا، ثم ما جاوره، ثم المقرر كله؛ ومع كل مرحلة تُخفَّف الشروط (ولا يتداخل سؤالان أبدًا) */
        const make = (t, i) => {
          const order = [i];
          for (let d = 1; d < n; d++) {
            if (i + d < n) order.push(i + d);
            if (i - d >= 0) order.push(i - d);
          }
          const tries = [];
          order.forEach(si => tries.push([si, 0], [si, 1]));
          order.forEach(si => tries.push([si, 2]));
          for (const [si, relax] of tries) {
            const seg = S[si];
            if (!seg || !seg.length) continue;
            const q = pick(t, seg, p, relax);
            if (q) return q;
          }
          return null;
        };
        slots.forEach(sl => {
          let q = null;
          const ix = types.indexOf(sl.t),
            alts = [sl.t].concat(types.slice(ix + 1), types.slice(0, ix)).filter((t, j, a) => a.indexOf(t) === j);
          for (const t of alts) {
            if (dead.has(t)) continue;
            q = make(t, sl.i);
            if (q) {
              if (t !== sl.t) {
                const key = pi + ':' + sl.t;
                subs[key] = (subs[key] || 0) + 1;
              }
              break;
            }
            dead.add(t);
          }
          if (q) {
            q.seg = [S[sl.i].length ? S[sl.i][0] : q.k, S[sl.i].length ? S[sl.i][S[sl.i].length - 1] : q.k];
            qs.push(q);
          } else {
            const key = pi + ':' + sl.t;
            (short[key] = short[key] || new Array(M).fill(0))[m]++;
          }
        });
        function pick(t, seg, p, relax) {
          const lim = k => {
            const b = blockOf(p.blocks, k);
            return b ? [b[0], b[1]] : null;
          };
          const old = k => {
            if (prev.has(k)) reused++;
          };
          if (AYAH_T.has(t)) {
            for (const k of shuf(seg, R)) {
              if (taken.has(k) || (relax < 2 && prev.has(k))) continue;
              if (t === 'read') {
                if (spec.avoidFirst && k === sStart(k) && relax < 2) continue;
                const w = wFor(k, SCP, spec.diff, spec.minW);
                if (!w) continue;
                const L = lim(k);
                const r = fwd(k, amt, L, spec.cross);
                if (r.clamped && relax < 1) continue;
                if (hits(k, r.b)) continue;
                taken.add(k);
                mark(k, r.b);
                old(k);
                return { t, k, w, amt: Object.assign({}, amt), lim: L, x: !!spec.cross, d: spec.diff || 'medium' };
              }
              if (t === 'next' || t === 'prev') {
                const L = lim(k),
                  q = { t, k, amt: Object.assign({}, amt2), lim: L, x: !!spec.cross };
                if (!(t === 'next' ? canNext(q) : canPrev(q))) continue;
                if (!fullUnique(k, SCP)) continue;
                const r = span(q);
                if (!r || (r.clamped && relax < 1)) continue;
                if (hits(Math.min(k, r.a), Math.max(k, r.b))) continue;
                taken.add(k);
                mark(Math.min(k, r.a), Math.max(k, r.b));
                old(k);
                return q;
              }
              if (t === 'surah') {
                if (k === sStart(k) && relax < 2) continue;
                if (nWords(k) < 3 && relax < 2) continue;
                if (!fullUnique(k, SCQ)) continue;
                if (cover.has(k)) continue;
                taken.add(k);
                cover.add(k);
                old(k);
                return { t, k };
              }
            }
            return null;
          }
          /* أسئلة السور: أوائلها وأواخرها وترتيبها */
          const segSet = new Set(seg);
          const cand = shuf(surs, R).filter(s => {
            const [a, b] = sR(s);
            if (t === 'first') return segSet.has(a) || (relax > 1 && pset.has(a));
            if (t === 'last') return segSet.has(b) || (relax > 1 && pset.has(b));
            if (t === 'order') {
              const nb = s + (dirOf(s) === 'prev' ? -1 : 1);
              return nb >= 1 && nb <= 114 && seg.some(k => sOf(k) === s) && (relax > 0 || surs.includes(nb));
            }
            return false;
          });
          for (const s of cand) {
            const key = t + ':' + s;
            if (taken.has(key) || (relax < 2 && prev.has(key))) continue;
            if (t === 'order') {
              taken.add(key);
              old(key);
              return { t, s, dir: dirOf(s) };
            }
            const L = lim(t === 'first' ? sR(s)[0] : sR(s)[1]),
              q = {
                t,
                s,
                amt: Object.assign(
                  {},
                  t === 'first' ? amt : amt.u === 'pageEnd' || amt.u === 'surahEnd' ? { u: 'ayah', n: 3 } : amt
                ),
                lim: L,
                x: false
              };
            const r = span(q);
            if (r && r.clamped && relax < 1) continue;
            if (r && hits(r.a, r.b)) continue;
            taken.add(key);
            if (r) mark(r.a, r.b);
            old(key);
            return q;
          }
          return null;
        }
        function dirOf(s) {
          return spec.orderDir === 'prev'
            ? 'prev'
            : spec.orderDir === 'both'
              ? (s + m) % 2
                ? 'prev'
                : 'next'
              : 'next';
        }
      });
      models.push(qs);
    }
    const cnt = c => (c === 1 ? 'سؤال واحد' : c === 2 ? 'سؤالان' : A(c) + (c <= 10 ? ' أسئلة' : ' سؤالًا'));
    Object.entries(subs).forEach(([key, c]) => {
      const [pi, t] = key.split(':');
      const p = parts[+pi];
      notes.push(
        'لم يكفِ المقرر' +
          (p.label ? ' «' + p.label + '»' : '') +
          ' لكل ما طلبت من «' +
          KN[t] +
          '»، فجعلت مكان ' +
          (c === 1 ? 'سؤال واحد' : A(c)) +
          ' منها ' +
          (c === 1 ? 'سؤالًا' : 'أسئلة') +
          ' من الأنواع الأخرى التي اخترتها' +
          (M > 1 ? ' (في النماذج كلها)' : '') +
          '.'
      );
    });
    Object.entries(short).forEach(([key, arr]) => {
      const [pi, t] = key.split(':');
      const p = parts[+pi],
        same = arr.every(c => c === arr[0]),
        why = 'لا يتسع المقرر' + (p.label ? ' «' + p.label + '»' : '') + ' لأكثر من ذلك دون تكرار ولا تداخل.';
      notes.push(
        M === 1
          ? 'نقص من الاختبار ' + cnt(arr[0]) + ' من نوع «' + KN[t] + '»: ' + why
          : same
            ? 'نقص من كل نموذج ' + cnt(arr[0]) + ' من نوع «' + KN[t] + '»: ' + why
            : 'نقص من نوع «' +
              KN[t] +
              '»: ' +
              arr
                .map((c, i) => (c ? 'من النموذج ' + A(i + 1) + ' ' + cnt(c) : ''))
                .filter(Boolean)
                .join('، و') +
              '. ' +
              why
      );
    });
    if (reused)
      notes.push(
        'أعدت ' +
          (reused === 1 ? 'سؤالًا واحدًا' : A(reused) + ' أسئلة') +
          ' من آيات اختبارات سابقة، لأن المقرر لم يتسع لغيرها.'
      );
    return { models, notes, errors };
  }
  /* بديل لسؤال: من الجزء نفسه من المقرر، بالنوع والمقدار نفسيهما، دون تكرار ما في الاختبار */
  function replace(q, ctx = {}) {
    const R = rng(ctx.seed || Date.now()),
      used = ctx.used || new Set(),
      blocks = ctx.blocks && ctx.blocks.length ? ctx.blocks : null;
    const SCP = ctx.scope === 'quran' || !blocks ? scope('quran') : scope(blocks),
      SCQ = scope('quran');
    const area = q.seg
      ? ayList([q.seg])
      : q.lim
        ? ayList([q.lim])
        : AYAH_T.has(q.t) && q.k != null
          ? ayList([sR(sOf(q.k))])
          : [];
    if (AYAH_T.has(q.t)) {
      for (const k of shuf(area, R)) {
        if (k === q.k || used.has(k)) continue;
        if (q.t === 'read') {
          const w = wFor(k, SCP, q.d, null);
          if (!w) continue;
          const n = Object.assign({}, q, { k, w });
          const r = span(n);
          if (r && r.clamped) continue;
          return n;
        }
        if (q.t === 'next' || q.t === 'prev') {
          const n = Object.assign({}, q, { k });
          if (!(q.t === 'next' ? canNext(n) : canPrev(n)) || !fullUnique(k, SCP)) continue;
          return n;
        }
        if (q.t === 'surah') {
          if (k === sStart(k) || nWords(k) < 3 || !fullUnique(k, SCQ)) continue;
          return Object.assign({}, q, { k });
        }
      }
      return null;
    }
    if (q.t === 'first' || q.t === 'last' || q.t === 'order') {
      const surs = blocks ? surahsIn(blocks) : [];
      const c = shuf(surs.length ? surs : [], R).filter(
        s =>
          s !== q.s &&
          !used.has(q.t + ':' + s) &&
          (q.t !== 'order' || (s + (q.dir === 'prev' ? -1 : 1) >= 1 && s + (q.dir === 'prev' ? -1 : 1) <= 114))
      );
      return c.length ? Object.assign({}, q, { s: c[0] }) : null;
    }
    return null;
  }

  /* ---------- قراءة السطر الواحد ---------- */
  const NUMW = {
    واحد: 1,
    واحدة: 1,
    اثنان: 2,
    اثنين: 2,
    ثلاث: 3,
    ثلاثة: 3,
    أربع: 4,
    اربع: 4,
    أربعة: 4,
    اربعة: 4,
    خمس: 5,
    خمسة: 5,
    ست: 6,
    ستة: 6,
    سبع: 7,
    سبعة: 7,
    ثمان: 8,
    ثماني: 8,
    ثمانية: 8,
    تسع: 9,
    تسعة: 9,
    عشر: 10,
    عشرة: 10
  };
  const nrm = t =>
    QNAT(String(t || ''))
      .replace(/[«»"'()]/g, ' ')
      .replace(/ـ/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const numOf = x => (/^\d+$/.test(x) ? +x : NUMW[x] || null);
  /* المقدار مكتوبًا: يعيد {amt, rest} */
  function takeAmt(x) {
    let m,
      amt = null;
    const cut = re => {
      x = x.replace(re, ' ').replace(/\s+/g, ' ').trim();
    };
    if ((m = x.match(/(?:إلى|الى|حتى)\s+(?:آخر|اخر|أول|اول)\s+(?:الصفح[ةه]|الوجه)/))) {
      amt = { u: 'pageEnd' };
      cut(m[0]);
    } else if ((m = x.match(/(?:إلى|الى|حتى)\s+(?:آخر|اخر|أول|اول)\s+السور[ةه]/))) {
      amt = { u: 'surahEnd' };
      cut(m[0]);
    } else if ((m = x.match(/(?:(?:إلى|الى|حتى)\s+)?آخر\s+الآي[ةه]|آي[ةه]\s+واحد[ةه]/))) {
      amt = { u: 'ayah', n: 1 };
      cut(m[0]);
    } else if ((m = x.match(/(?:^|\s|،|,)(?:نصف|نص)\s+(?:صفح[ةه]|وجه)(?=$|\s|،|,)/))) {
      amt = { u: 'line', n: 7.5 };
      cut(m[0]);
    } else if ((m = x.match(/(?:^|\s|،|,)ربع\s+(?:صفح[ةه]|وجه)(?=$|\s|،|,)/))) {
      amt = { u: 'line', n: 3.75 };
      cut(m[0]);
    } else if ((m = x.match(/(?:^|\s|،|,)(?:صفح[ةه]|وجه)\s+ونصف(?=$|\s|،|,)/))) {
      amt = { u: 'line', n: 22.5 };
      cut(m[0]);
    } else if ((m = x.match(/(?:^|\s|،|,)(?:صفحتين|صفحتان|وجهين|وجهان)(?=$|\s|،|,)/))) {
      amt = { u: 'line', n: 30 };
      cut(m[0]);
    } else if ((m = x.match(/(?:^|\s|،|,)(\d+|[ء-ي]+)\s+(?:صفحات|اوجه|أوجه)(?=$|\s|،|,)/)) && numOf(m[1])) {
      amt = { u: 'line', n: 15 * numOf(m[1]) };
      cut(m[0]);
    } else if ((m = x.match(/(?:^|\s|،|,)(?:صفح[ةه]|وجه)(?:\s+(?:كامل[ةه]?|واحد[ةه]?))?(?=$|\s*[،,]|\s+(?!\d))/))) {
      amt = { u: 'line', n: 15 };
      cut(m[0]);
    } else if ((m = x.match(/(?:^|\s|،|,)(\d+|[ء-ي]+)\s+(?:آيات|ايات|آية|اية)(?=$|\s|،|,)/)) && numOf(m[1])) {
      amt = { u: 'ayah', n: numOf(m[1]) };
      cut(m[0]);
    } else if ((m = x.match(/(?:^|\s|،|,)(?:آيتين|آيتان|ايتين|ايتان)(?=$|\s|،|,)/))) {
      amt = { u: 'ayah', n: 2 };
      cut(m[0]);
    } else if ((m = x.match(/(?:^|\s|،|,)(\d+|[ء-ي]+)\s+(?:أسطر|اسطر|سطر|سطرا|سطرًا)(?=$|\s|،|,)/)) && numOf(m[1])) {
      amt = { u: 'line', n: numOf(m[1]) };
      cut(m[0]);
    } else if ((m = x.match(/(?:^|\s|،|,)(?:سطرين|سطران)(?=$|\s|،|,)/))) {
      amt = { u: 'line', n: 2 };
      cut(m[0]);
    }
    return { amt, rest: x };
  }
  const TYPE_RE = [
    ['order', /(?:^|\s)و?ترتيب\s+السور/],
    ['first', /(?:^|\s)و?(?:(?:أوائل|اوائل|بدايات)\s+السور|أول\s+السور(?!ة)|(?:أوائلها|اوائلها|بداياتها)(?=$|\s|،|,))/],
    [
      'last',
      /(?:^|\s)و?(?:(?:أواخر|اواخر|خواتيم|خواتم)\s+السور|آخر\s+السور(?!ة)|(?:أواخرها|اواخرها|خواتيمها|خواتمها)(?=$|\s|،|,))/
    ],
    ['surah', /(?:^|\s)و?(?:ما\s+السور[ةه]|(?:في\s+)?أي\s+سور[ةه]|اي\s+سور[ةه]|اسم\s+السور[ةه])/],
    ['next', /(?:^|\s)و?(?:ما\s+بعدها|(?:الآي[ةه]|الاي[ةه])\s+التي\s+بعدها|بعدها)(?=$|\s|،|,|؛)/],
    ['prev', /(?:^|\s)و?(?:ما\s+قبلها|(?:الآي[ةه]|الاي[ةه])\s+التي\s+قبلها|قبلها)(?=$|\s|،|,|؛)/],
    ['link', /(?:^|\s)و?(?:ال)?ربط(?=$|\s|،|,|؛)/],
    ['mix', /(?:^|\s)و?(?:منو[ّ]?ع[ةه]?|متنوع[ةه]?|شامل[ةه]?)(?=$|\s|،|,|؛)/],
    ['read', /(?:^|\s)و?(?:(?:اقرأ|اقرا)(?:\s+من(?:\s+قوله\s+تعالى)?)?|حفظ|تسميع)(?=$|\s|،|,|؛)/]
  ];
  function parseQuick(t) {
    let x = nrm(t).replace(/[:：]/g, '،');
    if (!x) return { error: 'اكتب الاختبار المطلوب، مثل: اختبار الحزب ٥٣، ٥ أسئلة.' };
    const spec = { parts: [], types: [], diff: null, models: 1, amt: null };
    let m;
    if ((m = x.match(/(?:^|\s)(سهل[ةه]?|متوسط[ةه]?|صعب[ةه]?)(?=$|\s|،|,)/))) {
      spec.diff = /سهل/.test(m[1]) ? 'easy' : /صعب/.test(m[1]) ? 'hard' : 'medium';
      x = x.replace(m[0], ' ');
    }
    if ((m = x.match(/(?:^|\s)(\d+|[ء-ي]+)\s+(?:نماذج|نموذج)(?=$|\s|،|,)/)) && numOf(m[1])) {
      spec.models = numOf(m[1]);
      x = x.replace(m[0], ' ');
    } else if ((m = x.match(/(?:^|\s)(?:نموذجين|نموذجان)(?=$|\s|،|,)/))) {
      spec.models = 2;
      x = x.replace(m[0], ' ');
    }
    const a = takeAmt(x);
    spec.amt = a.amt;
    x = a.rest;
    /* الأنواع بترتيب ورودها في السطر، فأولها أول ما يُسأل */
    const found = [];
    for (const [k, re] of TYPE_RE) {
      const mm = re.exec(x);
      if (mm) {
        found.push([mm.index, k]);
        x = x.slice(0, mm.index) + ' '.repeat(mm[0].length) + x.slice(mm.index + mm[0].length);
      }
    }
    found
      .sort((a, b) => a[0] - b[0])
      .forEach(([, k]) => {
        if (k === 'link') spec.types.push('next', 'prev');
        else if (k === 'mix') spec.types.push('read', 'next', 'prev', 'surah', 'first', 'last', 'order');
        else spec.types.push(k);
      });
    /* بقايا ما حُذف: «من نوع»، وواو وحرف جر معلّقان */
    x = x
      .replace(/(?:^|\s)(?:من\s+)?(?:نوع|النوع|أنواع|انواع|الأنواع|الانواع)(?=$|\s|،|,|؛)/g, ' ')
      .replace(/(?:^|\s)و(?=$|\s|،|,|؛)/g, ' ')
      .replace(/(?:^|\s)(?:من|في|عن|على)(?=\s*(?:$|[،,؛]))/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (/(?:^|\s)(?:بعد|قبل)\s+سور/.test(x))
      return {
        error:
          'سؤال ترتيب سورة بعينها يُكتب في «كتابة الأسئلة نصًا». هنا اكتب المقرر وعدد الأسئلة، مثل: ترتيب السور ١٠ أسئلة من جزء عم.'
      };
    spec.types = [...new Set(spec.types)];
    /* المقدار في سطر أسئلته «ما بعدها» و«ما قبلها» وحدها هو مقدار الجواب: «ربط ٦ أسئلة من سورة الملك آيتين» */
    if (spec.amt && spec.types.length && spec.types.every(k => k === 'next' || k === 'prev')) {
      spec.amt2 = spec.amt;
      spec.amt = null;
    }
    x = x
      .replace(/^(?:اختبار|اختبر|مسابق[ةه]|اسئل[ةه]|أسئل[ةه]|سؤال)\s+/, '')
      .replace(/(?:^|\s)(?:اختبار|مسابق[ةه])(?=\s|$)/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    /* المقررات وأعداد أسئلتها: «٣ أسئلة من الحزب ٥٣ وسؤالان من الأحزاب ٥٤ إلى ٦٠» */
    const CNT = '(\\d+|سؤال\\s+واحد|سؤالان|سؤالين|[ء-ي]+\\s+(?:أسئل[ةه]|اسئل[ةه]))';
    const cl = [],
      re = new RegExp(
        '(?:^|[\\s،,؛]+(?:و\\s*)?)' + CNT + '\\s*(?:سؤالًا|سؤالا|سؤال|أسئل[ةه]|اسئل[ةه])?\\s*(?:من|في|عن|على)\\s+',
        'g'
      );
    const hits = [];
    while ((m = re.exec(x))) {
      hits.push({ i: m.index, end: re.lastIndex, c: m[1] });
    }
    const cOf = c => {
      c = c.replace(/\s+(?:أسئل[ةه]|اسئل[ةه])$/, '');
      if (/^\d+$/.test(c)) return +c;
      if (/واحد/.test(c)) return 1;
      if (/سؤالان|سؤالين/.test(c)) return 2;
      return NUMW[c] || null;
    };
    if (hits.length) {
      hits.forEach((h, i) => {
        const body = x
          .slice(h.end, i + 1 < hits.length ? hits[i + 1].i : x.length)
          .replace(/[\s،,؛]+$/, '')
          .replace(/\s+و$/, '')
          .trim();
        cl.push({ n: cOf(h.c), text: body });
      });
      const pre = x
        .slice(0, hits[0].i)
        .replace(/[\s،,؛]+$/, '')
        .trim();
      if (pre && !cl[0].text) cl[0].text = pre;
    } else {
      let n = null;
      const r1 = x.match(/(?:^|[\s،,])(\d+)\s*(?:سؤالًا|سؤالا|سؤال|أسئل[ةه]|اسئل[ةه])(?=$|[\s،,])/),
        r2 = x.match(/(?:^|[\s،,])(سؤال\s+واحد|سؤالان|سؤالين|[ء-ي]+\s+(?:أسئل[ةه]|اسئل[ةه]))(?=$|[\s،,])/);
      if (r1) {
        n = +r1[1];
        x = x.replace(r1[0], ' ');
      } else if (r2 && cOf(r2[1])) {
        n = cOf(r2[1]);
        x = x.replace(r2[0], ' ');
      }
      x = x
        .replace(/^(?:من|في|عن|على)\s+/, '')
        .replace(/[\s،,؛]+/g, ' ')
        .trim();
      cl.push({ n: n || 5, text: x, auto: !n });
    }
    for (const c of cl) {
      if (!c.n || c.n < 1) return { error: 'لم أفهم عدد الأسئلة في «' + c.text + '».' };
      if (c.n > 200) return { error: 'عدد الأسئلة كبير جدًا؛ اكتب ٢٠٠ على الأكثر.' };
      const t2 = c.text
        .replace(/^(?:من|في|عن|على)\s+/, '')
        .replace(/[\s،,؛]+$/, '')
        .trim();
      if (!t2) return { error: 'اكتب المقرر، مثل: اختبار الحزب ٥٣، ٥ أسئلة.' };
      const P = PlanCore.portion(t2);
      if (P.error) return { error: P.error };
      spec.parts.push({ text: t2, n: c.n, blocks: P.blocks, label: P.label, level: P.level, auto: !!c.auto });
    }
    return { spec };
  }

  /* ---------- كتابة الأسئلة نصًا: سطر لكل سؤال ---------- */
  function posOf(t) {
    t = String(t).replace(/^[\s،,؛:：]+|[\s،,؛.:：]+$/g, '');
    const r = PlanCore.pos(t, 'from');
    if (!r.error) return r;
    /* كلمات من الآية نفسها: «تبارك الذي بيده الملك» */
    const s = Q.search(t);
    if (s && s.items && s.items.length === 1) {
      const it = s.items[0];
      return { k: Q.abs(it.s, it.a), typed: qn(t).split(' ').length };
    }
    if (s && s.items && s.items.length > 1)
      return {
        error:
          '«' +
          t +
          '» تأتي في ' +
          A(s.total) +
          ' مواضع، منها: ' +
          s.items
            .slice(0, 3)
            .map(it => posT(Q.abs(it.s, it.a)))
            .join('، ') +
          '. اكتب السورة ورقم الآية.'
      };
    return r;
  }
  /* موضع ومعه حدٌّ اختياري: «الملك ١ إلى الملك ٥» أو «تبارك الذي بيده الملك إلى ١٠». يُجرَّب النص كله أولًا لأن «إلى» و«من» تأتيان في الآيات */
  function posTo(body, sep, role) {
    const whole = posOf(body);
    if (!whole.error) return whole;
    const re = new RegExp('\\s+' + sep + '\\s+', 'g');
    let mm,
      first = null;
    while ((mm = re.exec(body))) {
      const a = body.slice(0, mm.index).trim(),
        b = body.slice(re.lastIndex).trim();
      if (!a || !b) continue;
      const p = posOf(a);
      if (p.error) {
        first = first || p;
        continue;
      }
      let tt = b.replace(/[\s،,؛.]+$/, '');
      if (/^\d+$/.test(tt)) tt = sn(PlanCore.sa(p.k).s) + ' ' + tt;
      const e = PlanCore.pos(tt, role);
      if (e.error) {
        first = first || e;
        continue;
      }
      return Object.assign({}, p, { to: e.k });
    }
    return whole;
  }
  function surahArg(t) {
    const x = nrm(t)
      .replace(/^سور[ةه]\s+/, '')
      .replace(/[؟?]$/, '')
      .trim();
    return Q.surahOf(x);
  }
  function parseLine(line) {
    let x = nrm(line);
    if (!x) return null;
    if (/^#/.test(x)) return { q: { head: x.replace(/^#+\s*/, '') } };
    const bars = x.split('|').map(s => s.trim());
    x = bars[0];
    let note = '',
      ans = null;
    bars.slice(1).forEach(b => {
      let m;
      if ((m = b.match(/^(?:الجواب|الإجاب[ةه]|ج)\s*[:：]?\s*(.*)$/))) ans = m[1];
      else if ((m = b.match(/^(?:ملاحظ[ةه]|م)\s*[:：]?\s*(.*)$/))) note = m[1];
      else if (ans == null) ans = b;
      else note = b;
    });
    let m;
    const fin = q => {
      if (note) q.note = note;
      return { q };
    };
    if ((m = x.match(/^(?:سؤال|س)\s*[:：]\s*(.+)$/))) return fin({ t: 'free', q: m[1].trim(), a: (ans || '').trim() });
    /* الكلمات المطلوبة في البداية: «، ٤ كلمات» */
    let w = null;
    if ((m = x.match(/[،,(]?\s*(\d+)\s*(?:كلمات|كلمة|كلمتين|كلمتان)\s*\)?/))) {
      w = +m[1];
      x = x.replace(m[0], ' ').replace(/\s+/g, ' ').trim();
    } else if ((m = x.match(/[،,(]?\s*(?:كلمتين|كلمتان)\s*\)?/))) {
      w = 2;
      x = x.replace(m[0], ' ').trim();
    } else if ((m = x.match(/[،,(]?\s*الآي[ةه]\s+كامل[ةه]\s*\)?/))) {
      w = 999;
      x = x.replace(m[0], ' ').trim();
    }
    if ((m = x.match(/^(?:ما\s+)?(?:السور[ةه]\s+)?(?:التي\s+)?(بعد|قبل)\s+سور[ةه]\s+(.+?)[؟?]?$/))) {
      const s = surahArg(m[2]);
      if (!s) return { error: 'لم أعرف السورة «' + m[2] + '».' };
      return fin({ t: 'order', s, dir: m[1] === 'قبل' ? 'prev' : 'next' });
    }
    if ((m = x.match(/^(?:ما\s+السور[ةه]|في\s+أي\s+سور[ةه]|أي\s+سور[ةه]|اي\s+سور[ةه])\s*[:：؟?]?\s*(.+)$/))) {
      const p = posOf(m[1]);
      if (p.error) return { error: p.error };
      return fin({ t: 'surah', k: p.k, w: w && w < 999 ? w : null });
    }
    const A1 = takeAmt(x);
    x = A1.rest;
    if ((m = x.match(/^(?:اقرأ\s+|اقرا\s+)?(?:من\s+)?(?:أول|اول|بداي[ةه]|أوائل|اوائل)\s+(?:سور[ةه]\s+)?(.+)$/))) {
      const s = surahArg(m[1]);
      if (!s) return { error: 'لم أعرف السورة «' + m[1] + '».' };
      return fin({ t: 'first', s, amt: A1.amt || { u: 'ayah', n: 3 } });
    }
    if ((m = x.match(/^(?:اقرأ\s+|اقرا\s+)?(?:آخر|اخر|أواخر|اواخر|خاتم[ةه])\s+(?:سور[ةه]\s+)?(.+)$/))) {
      const s = surahArg(m[1]);
      if (!s) return { error: 'لم أعرف السورة «' + m[1] + '».' };
      return fin({ t: 'last', s, amt: A1.amt || { u: 'ayah', n: 3 } });
    }
    if (
      (m = x.match(/^(?:ما\s+)?(?:الآي[ةه]\s+|الاي[ةه]\s+)?(?:التي\s+)?(بعد|قبل)\s+(?:قوله\s+تعالى\s*[:：]?\s*)?(.+)$/))
    ) {
      const t = m[1] === 'قبل' ? 'prev' : 'next';
      const P2 = posTo(m[2], t === 'prev' ? '(?:من|إلى|الى|حتى)' : '(?:إلى|الى|حتى)', t === 'prev' ? 'from' : 'to');
      if (P2.error) return { error: P2.error };
      const q = { t, k: P2.k, amt: A1.amt || { u: 'ayah', n: 1 } };
      if (P2.to != null) {
        if (t === 'next' ? P2.to <= P2.k : P2.to >= P2.k)
          return { error: 'الموضع الثاني في غير جهته في «' + line.trim() + '».' };
        q.amt = { u: 'to', k: P2.to };
      }
      return fin(q);
    }
    if ((m = x.match(/^(?:اقرأ|اقرا)?\s*(?:من\s+)?(?:قوله\s+تعالى\s*[:：]?\s*)?(.+)$/))) {
      const P2 = posTo(m[1].replace(/^[:：]\s*/, '').trim(), '(?:إلى|الى|حتى)', 'to');
      if (P2.error) return { error: P2.error };
      let amt = A1.amt || { u: 'ayah', n: 1 };
      if (P2.to != null) {
        if (P2.to < P2.k) return { error: 'النهاية قبل البداية في «' + line.trim() + '».' };
        amt = { u: 'to', k: P2.to };
      }
      const q = { t: 'read', k: P2.k, amt };
      const ww = w === 999 ? nWords(P2.k) : w || P2.typed || null;
      if (ww) q.w = Math.min(nWords(P2.k), ww);
      return fin(q);
    }
    return { error: 'لم أفهم السطر «' + line.trim() + '».' };
  }
  function parseText(t) {
    const out = [],
      errors = [];
    String(t || '')
      .split(/\r?\n/)
      .forEach((l, i) => {
        if (!l.trim()) return;
        const r = parseLine(l);
        if (!r) return;
        if (r.error) errors.push({ line: i + 1, msg: r.error });
        else out.push(r.q);
      });
    return { qs: out, errors };
  }
  function amtLine(amt, bk, st) {
    if (!amt) return '';
    if (amt.u === 'to') return (bk ? ' من ' : ' إلى ') + posT(amt.k, st);
    if (amt.u === 'ayah' && (+amt.n || 1) === 1) return '، آية واحدة';
    return '، ' + amtTxt(amt, bk);
  }
  const esc = t =>
    String(t || '')
      .replace(/\|/g, '/')
      .replace(/[\r\n]+/g, ' ')
      .trim();
  function lineOf(q, st) {
    if (q.head) return '# ' + q.head;
    const nt = q.note ? ' | ملاحظة: ' + esc(q.note) : '';
    switch (q.t) {
      case 'read':
        return (
          'اقرأ من ' +
          posT(q.k, st) +
          (q.w && q.w < nWords(q.k) ? '، ' + A(q.w) + ' كلمات' : '، الآية كاملة') +
          amtLine(q.amt, false, st) +
          nt
        );
      case 'next':
        return (
          'بعد ' +
          posT(q.k, st) +
          (q.amt && !(q.amt.u === 'ayah' && (+q.amt.n || 1) === 1) ? amtLine(q.amt, false, st) : '') +
          nt
        );
      case 'prev':
        return (
          'قبل ' +
          posT(q.k, st) +
          (q.amt && !(q.amt.u === 'ayah' && (+q.amt.n || 1) === 1) ? amtLine(q.amt, true, st) : '') +
          nt
        );
      case 'first':
        return 'أول سورة ' + sn(q.s) + amtLine(q.amt, false, st) + nt;
      case 'last':
        return 'آخر سورة ' + sn(q.s) + amtLine(q.amt, true, st) + nt;
      case 'surah':
        return 'ما السورة: ' + posT(q.k, st) + nt;
      case 'order':
        return (q.dir === 'prev' ? 'قبل' : 'بعد') + ' سورة ' + sn(q.s) + nt;
      case 'free':
        return 'سؤال: ' + esc(q.q) + (q.a ? ' | الجواب: ' + esc(q.a) : '') + nt;
      default:
        return '';
    }
  }
  const toText = (qs, st) => qs.map(q => lineOf(q, st)).join('\n');

  /* مفتاح السؤال في «الاختبارات السابقة»: الآية، أو النوع والسورة */
  const keyOf = q => (!q || q.head ? null : AYAH_T.has(q.t) && q.k != null ? q.k : q.s ? q.t + ':' + q.s : null);
  /* سؤال «اقرأ» كُتب دون عدد كلمات: تُعطى بدايته أقل ما يميّزها في النطاق، ولا تقل عن مستوى الصعوبة */
  function fillW(qs, ctx = {}) {
    qs.forEach(q => {
      if (q && q.t === 'read' && q.k != null && !q.w) {
        const w = wFor(q.k, scopeFor(ctx.blocks, q.k, ctx.scope), q.d || ctx.diff || 'medium', null);
        q.w = w || nWords(q.k);
      }
    });
    return qs;
  }
  /* ---------- الفحص: ما يحتاج انتباه المعلّم ---------- */
  function check(qs, ctx = {}) {
    const out = [],
      blocks = ctx.blocks || [],
      seen = new Map();
    let i = 0;
    qs.forEach(q => {
      if (q.head) return;
      i++;
      const L = 'السؤال ' + A(i);
      if (AYAH_T.has(q.t)) {
        if (q.k == null || q.k < 0 || q.k >= N) {
          out.push(L + ': موضعه غير صحيح.');
          return;
        }
        const key = q.t + ':' + q.k;
        if (seen.has(key)) out.push(L + ': مكرر، مثل السؤال ' + A(seen.get(key)) + '.');
        else seen.set(key, i);
        if (q.t === 'read') {
          const s = scopeFor(blocks, q.k, ctx.scope),
            m = minWords(q.k, s),
            w = qWords(q);
          if (m === Infinity)
            out.push(
              L + ': نص الآية يتكرر في ' + whereTxt(blocks, q.k, ctx.scope) + '، فلا تتميز بدايتها. اختر آية أخرى.'
            );
          else if (w < m)
            out.push(
              L + ': البداية «' + prompt(q.k, w).i + '» تحتمل أكثر من موضع؛ أطِلها إلى ' + A(m) + ' كلمات على الأقل.'
            );
        }
        if (q.t === 'next' && !canNext(q))
          out.push(L + ': الآية آخر سورتها' + (q.lim && q.k === q.lim[1] ? ' أو آخر المقرر' : '') + '، فلا آية بعدها.');
        if (q.t === 'prev' && !canPrev(q))
          out.push(L + ': الآية أول سورتها' + (q.lim && q.k === q.lim[0] ? ' أو أول المقرر' : '') + '، فلا آية قبلها.');
        if ((q.t === 'next' || q.t === 'prev') && !fullUnique(q.k, scopeFor(blocks, q.k, ctx.scope)))
          out.push(L + ': نص الآية يتكرر، فلا يُعرف أي موضع تقصد.');
        if (q.t === 'surah' && !fullUnique(q.k, scope('quran'))) out.push(L + ': نص الآية يأتي في أكثر من سورة.');
      }
      if (q.t === 'order') {
        const s = q.s + (q.dir === 'prev' ? -1 : 1);
        if (s < 1 || s > 114) out.push(L + ': لا سورة ' + (q.dir === 'prev' ? 'قبل الفاتحة' : 'بعد الناس') + '.');
      }
      if (q.t === 'free' && !String(q.q || '').trim()) out.push(L + ': السؤال فارغ.');
      const r = span(q);
      if (r && r.clamped) out.push(L + ': قُصّر المقدار ' + (q.lim ? 'ليبقى داخل المقرر' : 'ليبقى داخل السورة') + '.');
    });
    return out;
  }

  return {
    KINDS,
    KN,
    DIFF,
    DIFFN,
    AYAH_T,
    init,
    ready,
    words,
    align,
    prompt,
    nWords,
    scope,
    where,
    minWords,
    fullUnique,
    scopeFor,
    whereTxt,
    answerList,
    similar,
    fwd,
    back,
    span,
    canNext,
    canPrev,
    amtTxt,
    text,
    kindTxt,
    ansTxt,
    refTxt,
    stopTxt,
    brief,
    say,
    answer,
    show,
    placeTxt,
    generate,
    replace,
    segs,
    parseQuick,
    takeAmt,
    parseLine,
    parseText,
    lineOf,
    toText,
    check,
    qWords,
    rng,
    posT,
    fillW,
    posTo,
    posOf,
    keyOf
  };
})();
if (typeof module !== 'undefined') module.exports = { ExamCore };
