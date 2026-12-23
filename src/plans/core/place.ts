// قراءة المواضع والمقرر كما يكتبها المعلّم
import { rangeTxt, N, hizbR, sname, cntAyah, SS, surahOf, juzR, surahR, pageR, type Rng } from './mushaf.ts';

/** المستوى: رقمه وحرفه إن كان له حرف */
export interface Level {
  n: number;
  sfx?: string;
}
/** وحدة من المقرر كما كُتبت: نوعها ورقمها */
export type PUnit = [string, number];
type RangeAt = { a: number; b: number; error?: undefined } | { a?: number; b?: number; error: string; back?: boolean };
/** المقرر المقروء، أو الخطأ */
type Portion =
  | {
      blocks: Rng[];
      level: Level | null;
      label: string;
      kind: string;
      units: PUnit[];
      desc?: boolean;
      error?: undefined;
    }
  | { error: string; blocks?: undefined };

/* ---------- قراءة المواضع المكتوبة ---------- */
const WN: Record<string, number> = { عم: 30, تبارك: 29, 'قد سمع': 28, الذاريات: 27, الاحقاف: 26 };
const ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
function ordinal(n: number) {
  if (n <= 10) return ORD[n];
  const u = n % 10,
    t = Math.floor(n / 10),
    T = ['', 'عشر', 'العشرون', 'الثلاثون', 'الأربعون', 'الخمسون', 'الستون', 'السبعون', 'الثمانون', 'التسعون'];
  if (n < 20) return (u === 1 ? 'الحادي' : ORD[u]) + ' عشر';
  if (!u) return T[t];
  return (u === 1 ? 'الحادي' : ORD[u]) + ' و' + T[t];
}
const levelTitle = (l?: Level | null) => (l ? 'المستوى ' + ordinal(l.n) + (l.sfx ? ' ' + l.sfx : '') : '');
const norm = (t: unknown) =>
  QNAT(String(t || ''))
    .replace(/[«»"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
/* موضع واحد: يعيد ترتيب الآية، أو {error}. role: from (أول الشيء) أو to (آخره) */
function pos(t: unknown, role = 'from'): { k: number; error?: undefined } | { k?: undefined; error: string } {
  let x = norm(t)
    .replace(/^(من|إلى|الى|حتى)\s+/, '')
    .replace(/[\s،,؛.]+$/, '')
    .trim();
  if (!x) return { error: 'الموضع فارغ.' };
  const edge = (r: Rng) => (role === 'to' ? r[1] : r[0]);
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
function ay(s: number, a: number): { k: number } | { error: string } {
  const n = cntAyah(s);
  if (a < 1 || a > n) return { error: 'سورة ' + sname(s) + ' فيها ' + QAR(n) + ' آية، فلا توجد الآية ' + QAR(a) + '.' };
  return { k: SS[s - 1] + a - 1 };
}
/* مدى: «من الحجرات ١٢ إلى الذاريات ٣٠» أو «الحجرات ١٢ - الذاريات ٣٠» أو «سورة الملك» أو «الصفحة ٥٠٢» */
function range(t: unknown): RangeAt {
  const x = norm(t).replace(/^من\s+/, '');
  if (!x) return { error: 'اكتب المدى، مثل: من الحجرات ١٢ إلى الذاريات ٣٠.' };
  const parts = x.split(/\s+(?:إلى|الى|حتى)\s+|\s*[-–—]\s*/);
  if (parts.length === 1) {
    const a = pos(x, 'from');
    if (a.error) return a;
    const b = pos(x, 'to');
    return { a: a.k!, b: b.k! };
  }
  if (parts.length !== 2) return { error: 'اكتب بداية واحدة ونهاية واحدة.' };
  let [f, e] = parts;
  const pf = f.match(/^(.*?)(\d+)$/);
  if (/^\d+$/.test(e) && pf && pf[1].trim()) e = pf[1].trim() + ' ' + e;
  const a = pos(f, 'from');
  if (a.error) return a;
  const b = pos(e, 'to');
  if (b.error) return b;
  if (b.k! < a.k!) return { a: a.k, b: b.k, error: 'النهاية قبل البداية.', back: true };
  return { a: a.k!, b: b.k! };
}
/** مدى مكتوب تنازليًا بين سورتين مختلفتين: «من المرسلات إلى الجن» هو الجن إلى المرسلات، يُمشى من المرسلات */
function rangeBack(t: unknown) {
  const x = norm(t).replace(/^من\s+/, ''),
    parts = x.split(/\s+(?:إلى|الى|حتى)\s+|\s*[-–—]\s*/);
  if (parts.length !== 2) return null;
  const hi = pos(parts[0], 'to'),
    lo = pos(parts[1], 'from');
  if (hi.error || lo.error || lo.k! > hi.k! || surahOf(lo.k!) === surahOf(hi.k!)) return null;
  return { a: lo.k!, b: hi.k! };
}
/* المقرر: أحزاب أو أجزاء أو صفحات أو سور أو مدى، أو «المستوى ٨» (آخر ثمانية أحزاب) */
function portion(t: unknown): Portion {
  const x = norm(t)
    .replace(/^(?:ل|في\s+|على\s+)?لل(?=أحزاب|احزاب|حزب|أجزاء|اجزاء|جزء|مستو|صفح|سور)/, 'ال')
    .replace(/^ل(?=سور|جزء|حزب|صفح)/, '')
    .replace(/(^|[،,؛;]\s*|\s+و\s*)لل(?=حزب|جزء|سور)/g, '$1ال');
  if (!x) return { error: 'اكتب المقرر، مثل: الحزب ٥١، أو الأحزاب ٥٣ إلى ٦٠، أو المستوى ٨.' };
  let m: RegExpMatchArray | null,
    level: Level | null = null,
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
          units.map((u): PUnit => ['hizb', u]),
          []
        ),
        kind: 'hizb',
        units: units.map((u): PUnit => ['hizb', u])
      };
    }
  }
  const toks = body
    .split(/\s*[،,؛;]\s*|\s+و(?=\s*\d)|\s+و(?=ال|سور)/)
    .map((s: string) => s.trim())
    .filter(Boolean);
  let kind: string | null = null,
    desc = false;
  const blocks: Rng[] = [],
    units: PUnit[] = [];
  for (let tk of toks) {
    let k2: string | null = null;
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
      if (b < a) {
        [a, b] = [b, a];
        desc = true;
      }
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
    if (r.error) {
      const d = r.back ? rangeBack(tk) : null;
      if (!d) return { error: r.error };
      blocks.push([d.a, d.b]);
      units.push(['range', 0]);
      desc = true;
      continue;
    }
    blocks.push([r.a!, r.b!]);
    units.push(['range', 0]);
  }
  if (!blocks.length) return { error: 'اكتب المقرر.' };
  blocks.sort((p, q) => p[0] - q[0]);
  const mg: Rng[] = [];
  for (const b of blocks) {
    const l = mg[mg.length - 1];
    if (l && b[0] <= l[1] + 1) l[1] = Math.max(l[1], b[1]);
    else mg.push([b[0], b[1]]);
  }
  const kinds = [...new Set(units.map(u => u[0]))],
    k1 = kinds.length === 1 ? kinds[0] : 'range';
  return { blocks: mg, level, label: labelOf(k1, units, mg, desc), kind: k1, units, desc };
}
function labelOf(kind: string, units: PUnit[], blocks: Rng[], desc?: boolean): string {
  const U = [...new Set(units.filter(u => u[0] === kind).map(u => u[1]))].sort((a, b) => a - b);
  if ((kind === 'hizb' || kind === 'juz' || kind === 'page') && U.length) {
    const one = kind === 'hizb' ? 'الحزب' : kind === 'juz' ? 'الجزء' : 'الصفحة',
      many = kind === 'hizb' ? 'الأحزاب' : kind === 'juz' ? 'الأجزاء' : 'الصفحات';
    if (U.length === 1) return one + ' (' + QAR(U[0]) + ')';
    const cont = U.every((v, i) => !i || v === U[i - 1] + 1);
    return many + ' (' + (cont ? QAR(U[0]) + '–' + QAR(U[U.length - 1]) : U.map(QAR).join('، ')) + ')';
  }
  /* ما كُتب تنازليًا يُسمّى كما كُتب: «من المرسلات إلى الجن» */
  return (desc ? blocks.slice().reverse() : blocks)
    .map(([a, b]) => {
      const [f, t] = rangeTxt(a, b);
      return f === t ? 'سورة ' + f : desc ? 'من ' + t + ' إلى ' + f : 'من ' + f + ' إلى ' + t;
    })
    .join('، ');
}

export { ordinal, pos, range, rangeBack, portion, levelTitle };
