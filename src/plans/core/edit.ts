// تعديل حدود الدروس بعد صنعها: التحريك وإعادة التقسيم والاقتراحات
import { N, bs, startKind, endKind, RB, SS, surahOf, pages, type Rng } from './mushaf.ts';
import { cutLen, cands, cutDP, type Pref } from './cut.ts';

type Pins = (boolean | undefined)[];
interface CutOpt extends Pref {
  W?: number;
}
/** حدّ طبيعي قريب: موضعه وبعده بالصفحات ونوعه وسورته */
interface Near {
  e: number;
  d: number;
  kind: string;
  s: number;
}
interface Advice extends Near {
  m: number;
  k: number;
  why: string;
  score: number;
}

/** رتبة الحدّ: side right نهاية الدرس عند k، وleft بدايته عند k (٠ سورة، ١ ربع، ٢ صفحة، ٣ آية) */
const edgeRank = (k: number, side: string) => (side === 'right' ? endKind(k) : 2 - startKind(k));
/** موضع الحدّ ليصير الدرس s صفحة تقريبًا: side right نهايته (وبدايته a)، وleft بدايته (ونهايته b)، في حدود [lo, hi].
    إن قرب منه آخر سورة أو آخر ربع أو آخر صفحة (أقل من tol صفحة) قُدِّم بهذا الترتيب */
function edgeAt(a: number, b: number, side: string, s: number, lo: number, hi: number, tol = 0.1) {
  const R = side === 'right',
    size = (k: number) => (R ? pages(a, k) : pages(k, b));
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
  for (const k of [L - 1, L + 1]) if (k >= lo && k <= hi && Math.abs(size(k) - s) < Math.abs(size(best) - s)) best = k;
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
function recut(a: number, b: number, old: Rng[], pins: Pins, o: CutOpt = {}): Rng[] | null {
  const n = old.length;
  if (!n) return [];
  if (b - a + 1 < n) return null;
  const S = pages(a, b),
    sz = old.map(([x, y]) => pages(x, y)),
    P = sz.reduce((t, v, j) => t + (pins[j] ? v : 0), 0),
    u = old.filter((_, j) => !pins[j]).length;
  let t: number[],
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
function shift(
  M: Rng[],
  m: number,
  side: string,
  e: number,
  o: CutOpt & { pins?: Pins; rule?: string } = {}
): { M: Rng[]; error?: undefined } | { M?: undefined; error: string } {
  const R = M.map((x): Rng => [x[0], x[1]]),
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
function nearEnds(a: number, b: number, side: string, lo: number, hi: number, R: number) {
  const right = side === 'right',
    cur = right ? b : a,
    out: { grow: Near | null; shrink: Near | null } = { grow: null, shrink: null },
    surE = (s: number) => (s < 114 ? SS[s] - 1 : N - 1);
  const take = (e: number, kind: string, lim: number): Near | null => {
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
  const first = (gen: Iterable<number>, kind: string, lim: number) => {
    for (const e of gen) {
      if (e < lo || e > hi) return null;
      const x = take(e, kind, lim);
      if (x) return x;
      if (Math.abs(pages(Math.min(e, cur), Math.max(e, cur))) > lim + 1) return null;
    }
    return null;
  };
  /* المواضع الطبيعية من الحدّ إلى الخارج (يكبر الدرس) وإلى الداخل (يصغر) */
  const up = function* (arr: number[], f: (i: number) => number) {
    for (let i = bs(arr, cur); i < arr.length; i++) {
      const e = f(i);
      if (e > cur) yield e;
    }
  };
  const down = function* (arr: number[], f: (i: number) => number) {
    for (let i = bs(arr, cur); i >= 0; i--) {
      const e = f(i);
      if (e < cur) yield e;
    }
  };
  const surR = (i: number) => surE(i + 1),
    rubR = (i: number) => (i + 1 < RB.length ? RB[i + 1] - 1 : N - 1),
    surL = (i: number) => SS[i],
    rubL = (i: number) => RB[i];
  const pick = (g1: Iterable<number>, g2: Iterable<number>) => first(g1, 'surah', R) || first(g2, 'rub', 0.6 * R);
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
function advice(M: Rng[], pins: Pins = []): Advice[] {
  const n = M.length,
    out: Advice[] = [];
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
    const opts: Near[] = [];
    if (s0 - 1 >= M[m][0]) opts.push({ e: s0 - 1, d: -head, kind: 'surah', s });
    if (s1 + 1 <= M[m + 1][1]) opts.push({ e: s1, d: tail, kind: 'surah', s: s + 1 });
    let fix = opts.filter(x => Math.abs(x.d) <= R).sort((x, y) => Math.abs(x.d) - Math.abs(y.d))[0];
    if (!fix && sk < 1) {
      const q = bs(RB, k),
        qs: Near[] = [];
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

export { edgeAt, recut, shift, nearEnds, advice };
