// طريقة المد والجزر: المقاطع وترتيب الدروس وزيادة المراجعة
import { pageOf, pStart, juzOf, juzR, pages, type Rng } from './mushaf.ts';

export interface Grow {
  rules?: Rng[];
  speed?: string;
  when?: string;
  min?: number;
  /** أقصى صفحات درس المراجعة */
  cap?: number;
  /** صفحات كل مقطع */
  sz?: number[];
}
interface MaddOpt {
  u?: number;
  bounds?: number[];
  pattern?: Rng[];
  halves?: string;
  grow?: Grow | null;
}

/* ---------- المد والجزر (طريقة الشيخ محمد الحوطي رحمه الله) ----------
  المقاطع على شبكة صفحات تبدأ من أول الجزء: صفحتان للمقطع في الأحزاب وخمس في الأجزاء.
  الجزء الصغير في طرفي المقرر (أقل من نصف مقطع) يُضم إلى جاره. */
function maddBounds(a: number, b: number, u: number) {
  const cand = new Set<number>();
  for (let j = juzOf(a); j <= juzOf(b); j++) {
    const [ja, jb] = juzR(j);
    let p = pageOf(ja);
    const pe = pageOf(jb);
    if (pStart(p) !== ja && u <= 2) p++;
    const st: number[] = [];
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
const GROW: Record<string, Rng[]> = {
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
function checkRules(R?: Rng[] | null): { rules: Rng[]; error?: undefined } | { rules?: undefined; error: string } {
  const out: Rng[] = [],
    errs: string[] = [];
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
const rulesTxt = (R: Rng[]) =>
  R.map(
    ([t, k]) =>
      (t === 1 ? 'بعد مرة' : t === 2 ? 'بعد مرتين' : 'بعد ' + QAR(t) + (t <= 10 ? ' مرات' : ' مرة')) +
      ': ' +
      QAR(k) +
      (k <= 10 ? ' مقاطع' : ' مقطعًا')
  ).join('، ');
/** grow: {rules: [[مرات، مقاطع]…] أو speed، min: تبدأ الزيادة من هذا العدد من المقاطع، cap، sz} */
const rulesOf = (g?: Grow | null): Rng[] =>
  (g && Array.isArray(g.rules) ? g.rules : g && GROW[g.speed as string]) || [];
const growOn = (n: number, g?: Grow | null) => {
  if (!rulesOf(g).length) return false;
  const min = g!.min != null ? +g!.min : g!.when === 'always' ? 0 : 9;
  return n >= min;
};
/* ترتيب الدروس: يبدأ بآخر مقطع، ثم يرجع مقطعًا مقطعًا ويربط ما بعده أزواجًا، ثم الأزواج من الأول، ثم النصفان، ثم المقرر كاملًا.
   grow: {speed, when, cap: أقصى صفحات درس المراجعة، sz: صفحات كل مقطع} */
function maddPattern(n: number, halves?: string, grow?: Grow | null): Rng[] {
  if (n <= 1) return [[1, 1]];
  const R: Rng[] = [],
    on = growOn(n, grow),
    seen: number[] = new Array(n + 2).fill(0),
    want = (c: number) => rulesOf(grow).reduce((k, [t, m]) => (c >= t ? m : k), 2),
    pairs = (f: number) => {
      if (!on) {
        for (let i = f; i <= n; i += 2) R.push([i, Math.min(i + 1, n)]);
        return;
      }
      /* من الأقرب إلى الأبعد: يكبر المقطع بعدد مرات المرور، ولا يتجاوز السقف إلا الزوج الأصلي */
      const cap = +grow!.cap! > 0 ? +grow!.cap! : Infinity,
        sz = grow!.sz || [];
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
function madd(a: number, b: number, o: MaddOpt = {}) {
  const u = o.u || (pages(a, b) > 14 ? 5 : 2),
    B = o.bounds || maddBounds(a, b, u),
    S = [a, ...B, b + 1],
    segs = S.slice(0, -1).map((s, i): Rng => [s, S[i + 1] - 1]);
  const pat =
    o.pattern || maddPattern(segs.length, o.halves, o.grow && { ...o.grow, sz: segs.map(([x, y]) => pages(x, y)) });
  return { segs, rows: pat.map(([i, j]) => ({ a: segs[i - 1][0], b: segs[j - 1][1], seg: [i, j] as Rng })), u };
}
const LET = 'أبجدهوزحطيكلمنسعفصقرشتثخذضظغ';
const segName = (i: number) => LET[i - 1] || QAR(i);

export { maddBounds, checkRules, maddPattern, madd, GROW, rulesTxt, growOn, segName };
