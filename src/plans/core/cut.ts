// تقطيع مدى متصل إلى دروس: المقادير وبدايات الدروس الطبيعية
import { N, pageOf, pStart, isPS, RB, LP, SS, surahOf, pages, tpages, isPE, type Rng } from './mushaf.ts';

/** أي البدايات تُفضَّل: أوائل السور، وأوائل الأرباع */
export interface Pref {
  sur?: boolean;
  rub?: boolean;
}
/** خيارات التقسيم كما تحفظها الخطة (gen) */
export interface SplitOpt extends Pref {
  where?: string;
  step?: number;
  base?: number;
  chosen?: number[];
  /** أكثر ما يزيد الدرس أو ينقص بالصفحات */
  W?: number;
  fall?: string;
  reverse?: boolean;
  desc?: boolean;
  extra?: string;
  snap?: boolean;
  snapLim?: number;
}
/** بدايات الدروس الممكنة X ورتبها ty */
export interface Cands {
  X: number[];
  ty: number[];
}

/* ---------- التقسيم بالتساوي: صفحات كاملة متساوية العدد، والزائد للدروس الأولى أو الأخيرة بترتيب حفظ الطالب ---------- */
function unitsOf(a: number, b: number) {
  const U = [a];
  for (let p = pageOf(a) + 1; p <= pageOf(b); p++) U.push(pStart(p));
  if (U.length > 1 && !isPS(a) && tpages(a, U[1] - 1) < 0.5) U.splice(1, 1);
  if (U.length > 1 && !isPE(b) && tpages(U[U.length - 1], b) < 0.5) U.pop();
  return U;
}
function share(sizes: number[], n: number) {
  const tot = sizes.reduce((x, y) => x + y, 0),
    raw = sizes.map(s => (n * s) / tot);
  const c = raw.map(r => Math.max(1, Math.floor(r)));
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
function cutLen(a: number, b: number, c: number): Rng[] {
  const out: Rng[] = [];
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
function snapSurah(k: number, lim: number) {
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
const spreadAt = (j: number, k: number, n: number) =>
  Math.floor(((j + 1) * k) / n + 0.5) > Math.floor((j * k) / n + 0.5);
/** مقادير الدروس بترتيبها، بالصفحات. base: مقدار الدرس (٠ أو فارغ: أكبر عدد صفحات كاملة).
    الصفحات الزائدة = المقرر − base × n، وتُقسم بالتساوي على الدروس التي فيها الزيادة:
    where: spread موزعة على الخطة، start الأولى، end الأخيرة، all كلها، chosen دروس بأرقامها (chosen).
    step: ما يُزاد على الدرس الواحد تقريبًا، فعدد الدروس التي فيها الزيادة = الزائد ÷ step */
function amounts(T: number, n: number, o: SplitOpt = {}) {
  const auto = !(+o.base! > 0),
    base = auto ? (T >= n ? Math.floor(T / n + 1e-9) : T / n) : +o.base!,
    extra = Math.max(0, T - base * n);
  let recv: number[] = [];
  if (extra > 0.05) {
    if (o.where === 'chosen')
      recv = [...new Set((o.chosen || []).map(x => Math.round(x) - 1))]
        .filter(j => j >= 0 && j < n)
        .sort((x, y) => x - y);
    else {
      const k = o.where === 'all' ? n : Math.min(n, Math.max(1, Math.round(extra / (+o.step! > 0 ? +o.step! : 1))));
      for (let j = 0; j < n; j++)
        if (o.where === 'start' ? j < k : o.where === 'end' ? j >= n - k : k === n || spreadAt(j, k, n)) recv.push(j);
    }
    if (!recv.length) recv = [...Array(n).keys()];
  }
  const add = recv.length ? extra / recv.length : 0,
    A: number[] = new Array(n).fill(base);
  recv.forEach(j => (A[j] += add));
  return { T, n, base, auto, extra, recv, add, A };
}
/* ---------- بدايات الدروس: أوائل السور والأرباع والصفحات ---------- */
/** بدايات الدروس الممكنة ورتبها (الأصغر أفضل): أول سورة ٠، أول ربع ١، أول صفحة ٢، أي آية ٣.
    ومع تفضيل أوائل السور: يزيد ٣ إن بدأ الدرس ببقية سورة أقل من صفحة، و٢ إن انتهى الذي قبله بأول سورة أقل من نصف صفحة */
function cands(a: number, b: number, o: Pref, ayahs: boolean): Cands {
  const ty = new Map<number, number>();
  if (ayahs) for (let k = a + 1; k <= b; k++) ty.set(k, 3);
  for (let p = pageOf(a) + 1; p <= pageOf(b); p++) ty.set(pStart(p), 2);
  if (o.rub) for (const k of RB) if (k > a && k <= b) ty.set(k, 1);
  if (o.sur) for (let s = surahOf(a) + 1; s <= surahOf(b); s++) ty.set(SS[s - 1], 0);
  const bad = (k: number) => {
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
function cutDP(a: number, C: Cands, t: number[], LO: number[] | null, HI: number[] | null, M: number): Rng[] | null {
  const X = C.X,
    K = X.length,
    n = t.length;
  if (K - 1 < n) return null;
  const cum = X.map(k => (LP[k] - LP[a]) / 15);
  let f = new Float64Array(K).fill(Infinity);
  f[0] = 0;
  const back: Int32Array[] = [];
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
  const out: Rng[] = [];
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
function cutAmounts(a: number, b: number, t: number[], ex: boolean[], o: SplitOpt): Rng[] | null {
  const n = t.length,
    ayahs = o.fall === 'ayah' || pageOf(b) - pageOf(a) < n - 1,
    C0 = cands(a, b, {}, ayahs),
    base = cutDP(a, C0, t, null, null, 0);
  if (!base) return null;
  const D0 = Math.max(...base.map(([x, y], j) => Math.abs(pages(x, y) - t[j]))),
    W = Math.max(Math.max(0, +o.W! || 0), D0) + 1e-6,
    C = cands(a, b, o, ayahs),
    M = 1e5;
  let R: Rng[] | null = null;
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
/* ---------- الأذكى: يختار البرنامج الدروس التي فيها الزيادة لتبدأ الدروس بأوائل السور والأرباع ---------- */
/** n درسًا متصلة من a إلى b، منها k بمقدار L0 + add والباقي بمقدار L0، ويختار البرنامج أيّها الأكبر:
    أقل مجموع لرتب البدايات، ثم أقرب المقادير. الأكبر يبقى أكبر من الأصغر، ولا يزيد درس أو ينقص عن مقداره أكثر من W،
    ولا يبتعد آخر كل درس عن موضعه المنتظر أكثر من صفحتين تقريبًا. يعيد {R, big} (big بترتيب المصحف) أو null */
function cutSmart(
  a: number,
  b: number,
  n: number,
  L0: number,
  add: number,
  k: number,
  W: number,
  o: SplitOpt
): { R: Rng[]; big: number[] } | null {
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
    lo = (j: number, c: number) => Math.ceil((cum[c] - j * L0 - DL) / add - 1e-9);
  let f = new Float64Array(K * B).fill(Infinity);
  f[-lo(0, 0)] = 0;
  const back: Int32Array[] = [],
    typ: Uint8Array[] = [];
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
  const R: Rng[] = [],
    big: number[] = [];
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

export { unitsOf, share, cutLen, snapSurah, amounts, cands, cutDP, cutAmounts, cutSmart, spreadAt };
