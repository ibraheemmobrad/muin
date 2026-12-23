// تقسيم المقرر إلى دروس: بالتساوي، وتنازليًا، وبمقدار ثابت
import { RB, surahOf, surahR, pages, type Rng } from './mushaf.ts';
import { unitsOf, share, cutLen, snapSurah, amounts, cutAmounts, cutSmart, spreadAt, type SplitOpt } from './cut.ts';

/** الدروس، ومعها أكثر ما ابتعد درس عن مقداره (dev)، والدروس التي فيها الزيادة (recv) */
export type Cuts = Rng[] & { dev?: number; recv?: number[] };
/** خطوة في التقسيم التنازلي: من القطعة i والدرس j، نوعها (١ تُقطع، ٢ تُضم)، ومقدارها */
type Step = [number, number, number, number];

/* ---------- المقرر التنازلي: من آخره سورةً سورة، وآيات كل سورة بترتيبها ----------
   القطعة: ما في المقرر من سورة واحدة. تُمشى القطع من أعلى سورة إلى أدناها، وآيات كل قطعة من أولها.
   والدرس إما داخل قطعة واحدة، وإما قطع كاملة متجاورة في المصحف: فلا يجمع بقية سورة وأول التي قبلها. */
function descPieces(blocks: Rng[]): Rng[] {
  const out: Rng[] = [];
  for (const [a, b] of blocks)
    for (let s = surahOf(a); s <= surahOf(b); s++) {
      const [x, y] = surahR(s);
      out.push([Math.max(a, x), Math.min(b, y)]);
    }
  return out.sort((p, q) => surahOf(q[0]) - surahOf(p[0]) || p[0] - q[0]);
}
/** القطعة i متصلة بالتي بعدها في المشي: آخر التالية يسبق أول i مباشرة في المصحف */
const dLink = (P: Rng[], i: number) => i + 1 < P.length && P[i + 1][1] + 1 === P[i][0];
/** أول القطعة التي فيها الآية k، أو k إن لم تكن في قطعة */
function pieceStart(P: Rng[], k: number) {
  const q = P.find(x => x[0] <= k && k <= x[1]);
  return q ? q[0] : k;
}
/** التقسيم التنازلي إلى n درسًا: يختار التطبيق أي قطع تُضم في درس، وأيها يُقطع، لتقارب الدروس مقدارها.
    لا ينتقل درس من بقية سورة إلى سورة أخرى. يعيد الدروس بترتيب المشي، وفيه dev وrecv كالتقسيم العادي */
function descSplit(blocks: Rng[], n: number, o: SplitOpt = {}): Cuts {
  const P = descPieces(blocks),
    m = P.length,
    sz = P.map(([a, b]) => pages(a, b)),
    T = sz.reduce((x, y) => x + y, 0),
    INF = 1e18;
  n = Math.max(1, Math.round(n));
  const t = T / n,
    cap = P.map(([a, b]) => b - a + 1),
    f = Array.from({ length: m + 1 }, () => new Float64Array(n + 1).fill(INF)),
    how: (Step | null)[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(null));
  f[0][0] = 0;
  for (let i = 0; i < m; i++)
    for (let j = 0; j < n; j++) {
      const c0 = f[i][j];
      if (c0 >= INF) continue;
      /* قطعة تُقطع إلى c درسًا متساوية، وc = ١ قطعة كاملة وحدها */
      const cm = Math.min(n - j, cap[i], Math.max(2, Math.ceil(sz[i] / t) + 2));
      for (let c = 1; c <= cm; c++) {
        const v = c0 + c * (sz[i] / c - t) ** 2;
        if (v < f[i + 1][j + c]) {
          f[i + 1][j + c] = v;
          how[i + 1][j + c] = [i, j, 1, c];
        }
      }
      /* قطع كاملة متجاورة في درس واحد */
      let s = sz[i],
        u = i;
      while (dLink(P, u) && s < 2.5 * t) {
        u++;
        s += sz[u];
        const v = c0 + (s - t) ** 2;
        if (v < f[u + 1][j + 1]) {
          f[u + 1][j + 1] = v;
          how[u + 1][j + 1] = [i, j, 2, u];
        }
      }
    }
  let jn = n;
  while (jn > 0 && f[m][jn] >= INF) jn--;
  const out: Cuts = [];
  let dev = 0;
  const put = (R: Rng[]) => {
    R.forEach(r => (dev = Math.max(dev, Math.abs(pages(r[0], r[1]) - t))));
    out.push(...R);
  };
  if (jn < 1) {
    /* عدد الدروس أقل من عدد القطع المتصلة: كل متصلة في درس */
    for (let i = 0; i < m;) {
      let u = i;
      while (dLink(P, u)) u++;
      put([[P[u][0], P[i][1]]]);
      i = u + 1;
    }
  } else {
    const ops: Step[] = [];
    for (let i = m, j = jn; i > 0;) {
      const h = how[i][j]!;
      ops.push(h);
      i = h[0];
      j = h[1];
    }
    ops.reverse();
    for (const [i, , kind, x] of ops) {
      if (kind === 2) put([[P[x][0], P[i][1]]]);
      else {
        const [a, b] = P[i];
        put(x === 1 ? [[a, b]] : split([[a, b]], x, { where: 'all', W: o.W, sur: o.sur, rub: o.rub, fall: o.fall }));
      }
    }
  }
  out.dev = dev;
  out.recv = [];
  return out;
}
/** التقسيم بالتساوي: بمقادير الدروس والصفحات الزائدة وبداية الدرس (o.where)، أو كما كان قبلها.
    يعيد الدروس بترتيبها، ومعها dev: أكثر ما زاد درس أو نقص عن مقداره، وrecv: الدروس التي فيها الزيادة */
function split(blocks: Rng[], n: number, o: SplitOpt = {}): Cuts {
  if (o.desc) return descSplit(blocks, n, o);
  if (o.where == null) return splitOld(blocks, n, o);
  const sz = blocks.map(([a, b]) => pages(a, b)),
    c = share(sz, n),
    am = amounts(
      sz.reduce((x, y) => x + y, 0),
      n,
      o
    ),
    smart = o.where === 'smart' && am.recv.length > 0 && am.recv.length < n && am.add >= 0.25,
    W = Math.max(0, +o.W! || 0),
    out: Cuts = [],
    bigM: number[] = [];
  const A = am.A.slice(),
    ex = A.map((_, j) => am.recv.includes(j));
  if (o.reverse) {
    A.reverse();
    ex.reverse();
  }
  let at = 0,
    dev = 0;
  blocks.forEach(([a, b], i) => {
    const m = c[i];
    let R: Rng[] | null = null,
      t: number[] = [],
      big: number[] = [];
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
  const res: Cuts = o.reverse ? out.reverse() : out;
  res.dev = dev;
  res.recv = bigM.map(j => (o.reverse ? n - 1 - j : j)).sort((x, y) => x - y);
  return res;
}
/** كما كان قبل الإصدار الذي فيه مقدار الدرس: بأوائل الصفحات، والزائد صفحة صفحة (تُصنع به خطط المعلّم القديمة كما كتبها) */
function splitOld(blocks: Rng[], n: number, o: SplitOpt = {}): Rng[] {
  const sz = blocks.map(([a, b]) => pages(a, b)),
    c = share(sz, n),
    out: Rng[] = [];
  /* «الزائد في الدروس الأولى أو الأخيرة» بترتيب الدروس نفسه: إن بدأ الطالب من آخر المقرر صار أول دروسه آخرَ المقرر في المصحف */
  const xs = (o.extra === 'start') !== !!o.reverse;
  blocks.forEach(([a, b], i) => {
    const U = unitsOf(a, b),
      m = c[i];
    let R: Rng[];
    if (U.length < m) R = cutLen(a, b, m);
    else {
      const q = Math.floor(U.length / m),
        r = U.length % m,
        S: number[] = [];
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
      R = P.slice(0, -1).map((s, j): Rng => [s, P[j + 1] - 1]);
    }
    out.push(...R);
  });
  return o.reverse ? out.reverse() : out;
}
/* ---------- مقدار ثابت لكل درس ---------- */
function byAmount(blocks: Rng[], amt: number, unit: string, o: { reverse?: boolean } = {}): Rng[] {
  const out: Rng[] = [],
    rv = !!o.reverse;
  amt = Math.max(0.05, +amt || 1);
  /* من آخر المقرر يُعدّ المقدار من آخره، فيأتي الدرس الناقص آخرَ الدروس لا أولها */
  for (const [a, b] of rv ? blocks.slice().reverse() : blocks) {
    const R: Rng[] = [];
    const fin = (F: Rng[]) => R.push(...(rv ? F.reverse() : F));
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
      const F: Rng[] = [];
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
          const F: Rng[] = [];
          for (let i = 0; i + 1 < P.length; i++) F.push([P[i], P[i + 1] - 1]);
          if (F.length > 1 && pages(F[0][0], F[0][1]) < n / 2) {
            F[1][0] = F[0][0];
            F.shift();
          }
          fin(F);
        } else {
          const P: number[] = [];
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

export { descPieces, pieceStart, split, byAmount, dLink };
