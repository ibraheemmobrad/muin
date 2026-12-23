// الحفظ درسًا درسًا بمقادير متغيرة
import { LP, rubOf, rubR, surahOf, surahR, pages, type Rng } from './mushaf.ts';
import { cands, cutAmounts, type Pref, type SplitOpt } from './cut.ts';
import { descPieces, dLink } from './split.ts';

interface WalkOpt extends SplitOpt {
  unit?: string;
  nat?: boolean;
}

/* ---------- مقادير الدروس بعدّاد: حدّ الدرس، وأثره على ما بعده، والحدود الطبيعية القريبة ---------- */
/* ---------- الحفظ درسًا درسًا: مقدار كل درس يعطيه المنادي، ويقف الدرس عند آخر سورة أو ربع إن قرب ----------
   الوحدة: page صفحات، line أسطر (من تخطيط مصحف المدينة)، ayah آيات، surah سور، rub أرباع.
   o: {unit, reverse, nat (نهايات طبيعية)، sur، rub، W (أكثر ما يزيد الدرس أو ينقص بالصفحات)، fall: page|ayah}.
   next(want) يعطي الدرس التالي [a, b] بترتيب المصحف، أو null إذا انتهى المقرر. الدرس لا يتجاوز كتلته */
function walker(blocks: Rng[], o: WalkOpt = {}) {
  const dsc = !!o.desc,
    rv = !dsc && !!o.reverse,
    B = (dsc ? descPieces(blocks) : rv ? blocks.slice().reverse() : blocks).map((x): Rng => [x[0], x[1]]),
    unit = dsc && o.unit === 'rub' ? 'page' : o.unit || 'page',
    nat = o.nat !== false,
    pref: Pref = nat ? { sur: o.sur !== false, rub: o.rub !== false } : {};
  let bi = 0,
    cur = B.length ? (rv ? B[0][1] : B[0][0]) : 0;
  /* آخر موضع يحتاجه الدرس: بعده بأكثر من ضعف المقدار وصفحتين لا يُنظر فيه */
  const limF = (s: number, b: number, P: number) => {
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
  const limB = (a: number, e: number, P: number) => {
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
  function count(
    s: number,
    lim: number,
    n: number,
    R: (i: number) => Rng,
    of: (k: number) => number,
    back: boolean
  ): Rng {
    let k = s;
    for (let c = 0; c < n; c++) {
      const r = R(of(k));
      k = back ? r[0] - 1 : r[1] + 1;
      if (back ? k < lim : k > lim) break;
    }
    return back ? [Math.max(lim, k + 1), s] : [s, Math.min(lim, k - 1)];
  }
  function fwd(s: number, b: number, want: number): Rng {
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
      W = nat ? Math.min(+o.W! >= 0 ? +o.W! : 0.5, P / 2) : 0;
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
  function back(a: number, e: number, want: number): Rng {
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
      W = nat ? Math.min(+o.W! >= 0 ? +o.W! : 0.5, P / 2) : 0;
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
  /* التنازلي: القطعة الكاملة التي لم يُؤخذ منها شيء تُضم إليها القطع الكاملة التي بعدها ما دام ذلك يقرّب الدرس من مقداره.
     وما يبقى من المتصلة أقل من نصف المقدار يدخل في هذا الدرس. والقطعة الكبيرة تُقطع من أولها كما في العادي */
  function nextD(want: number): Rng | null {
    if (o.unit === 'rub') want *= 2.5;
    while (bi < B.length && cur > B[bi][1]) {
      bi++;
      if (bi < B.length) cur = B[bi][0];
    }
    if (bi >= B.length) return null;
    const [a, b] = B[bi];
    if (cur === a) {
      const whole = unit === 'surah' || unit === 'ayah',
        W = whole ? Math.max(1, Math.round(want)) : unit === 'line' ? want / 15 : want,
        sz = (i: number, j: number) =>
          unit === 'surah' ? j - i + 1 : unit === 'ayah' ? B[i][1] - B[j][0] + 1 : pages(B[j][0], B[i][1]);
      let u = bi;
      if (unit === 'surah') while (u - bi + 1 < W && dLink(B, u)) u++;
      else {
        while (dLink(B, u) && Math.abs(sz(bi, u + 1) - W) < Math.abs(sz(bi, u) - W) - 1e-9) u++;
        let v = u;
        while (dLink(B, v)) v++;
        if (v > u && sz(u + 1, v) < W / 2 + 1e-9) u = v;
      }
      if (u > bi) {
        const L: Rng = [B[u][0], B[bi][1]];
        bi = u;
        cur = B[u][1] + 1;
        return L;
      }
    }
    const L = fwd(cur, b, want);
    cur = L[1] + 1;
    return L;
  }
  return {
    next(want: number): Rng | null {
      if (dsc) return nextD(want);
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
function byTargets(blocks: Rng[], tOf: (i: number) => number, o: WalkOpt = {}): Rng[] {
  const rv = !!o.reverse,
    nat = o.nat !== false,
    out: Rng[] = [];
  if (o.desc) {
    /* التنازلي: درسًا درسًا بالمقدار، فالقطع الصغيرة تُضم والكبيرة تُقطع */
    const w = walker(blocks, { unit: 'page', desc: true, nat, sur: o.sur, rub: o.rub, W: o.W, fall: o.fall });
    for (let j = 0, L: Rng | null; out.length < 400 && (L = w.next(tOf(j))); j++) out.push(L);
    return out;
  }
  let i = 0;
  for (const [a, b] of rv ? blocks.slice().reverse() : blocks) {
    const T = pages(a, b),
      t: number[] = [];
    let sum = 0;
    for (let x = tOf(i); t.length < 400 && (!t.length || T - sum > x / 2 + 1e-9); x = tOf(i + t.length)) {
      t.push(Math.max(0.02, x));
      sum += Math.max(0.02, x);
    }
    /* مجموع المقادير = الكتلة: الفرق الصغير يتوزع على الدروس بنسبها، فلا يبعد درس عن مقداره لأجل الأخير */
    const k = T / sum,
      tm = (rv ? t.slice().reverse() : t).map(x => x * k),
      W = nat ? Math.min(+o.W! >= 0 ? +o.W! : 0.5, Math.min(...tm) / 2) : 0,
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
      for (let j = 0, L: Rng | null; (L = w.next(t[Math.min(j, t.length - 1)])); j++) out.push(L);
    }
    i += t.length;
  }
  return out;
}

export { walker, byTargets };
