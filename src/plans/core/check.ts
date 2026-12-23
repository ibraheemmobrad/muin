// فحص الخطة: أخطاء المواضع والفجوات والتداخل
import { surahOf, type Rng } from './mushaf.ts';

/** صف الخطة كما يفحصه المحرّك */
interface PRow {
  a?: number | null;
  b?: number | null;
  head?: string;
  k?: string;
}
interface CheckOpt {
  needPos?: boolean;
  blocks?: Rng[] | null;
  seq?: boolean;
  desc?: boolean;
}

/* ---------- الفحص: أخطاء المواضع والفجوات والتداخل ---------- */
function validate(rows: PRow[], o: CheckOpt = {}) {
  const out: string[] = [];
  let prev: PRow | null = null;
  rows.forEach((r, i) => {
    /* المراجعة والاختبار يعيدان ما حُفظ قبلهما، فلا يُفحصان بترتيب الدروس */
    if (r.head || r.k) return;
    const n = QAR(i + 1);
    if (r.a == null || r.b == null) {
      if (o.needPos) out.push('الصف ' + n + ': لم يُحدَّد من أين وإلى أين.');
      return;
    }
    if (r.b < r.a) out.push('الصف ' + n + ': النهاية قبل البداية.');
    if (o.blocks && !o.blocks.some(([a, b]) => r.a! >= a && r.b! <= b)) out.push('الصف ' + n + ': خارج المقرر.');
    /* الدرس المُعاد (نفس مدى الذي قبله) ليس تداخلًا: أعاده الطالب بعد تعثّره */
    if (o.seq && prev && !o.desc && !(r.a === prev.a && r.b === prev.b)) {
      if (r.a > prev.b! + 1 && !(o.blocks && o.blocks.some(([a]) => a === r.a)))
        out.push('بين الصف ' + QAR(i) + ' والصف ' + n + ' آيات لم تدخل في أي درس.');
      if (r.a <= prev.b!) out.push('الصف ' + n + ' يتداخل مع الذي قبله.');
    }
    prev = r;
  });
  if (o.seq && o.desc) out.push(...validateDesc(rows, o));
  return out;
}
/** التنازلي: الدروس تغطي المقرر دون فجوة ولا تداخل، وتتتابع من أعلى سورة إلى أدناها وآيات كل سورة بترتيبها */
function validateDesc(rows: PRow[], o: CheckOpt) {
  const L: { a: number; b: number; n: string }[] = [];
  rows.forEach((r, i) => {
    if (r.head || r.k || r.a == null || r.b == null || r.b < r.a) return;
    const q = L[L.length - 1];
    if (q && q.a === r.a && q.b === r.b) return; /* درس مُعاد بعد تعثّر الطالب */
    L.push({ a: r.a, b: r.b, n: QAR(i + 1) });
  });
  const out: string[] = [],
    S = L.slice().sort((x, y) => x.a - y.a);
  S.forEach((r, i) => {
    const q = S[i - 1];
    if (!q) return;
    if (r.a <= q.b) out.push('الصف ' + r.n + ' يتداخل مع الصف ' + q.n + '.');
    else if (r.a > q.b + 1 && !(o.blocks && o.blocks.some(([a]) => a === r.a)))
      out.push('بين الصف ' + q.n + ' والصف ' + r.n + ' آيات لم تدخل في أي درس.');
  });
  for (let i = 1; i < L.length; i++) {
    const x = L[i - 1],
      y = L[i];
    if (!((surahOf(y.a) === surahOf(x.b) && y.a > x.b) || surahOf(y.b) < surahOf(x.a)))
      out.push('الصف ' + y.n + ' ليس بعد الصف ' + x.n + ' بترتيب السور من آخر المقرر.');
  }
  return out;
}

export { validate };
