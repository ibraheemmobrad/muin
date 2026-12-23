// تواريخ الخطة: بالهجري (أم القرى) والميلادي، والإجازات، وأيام الدروس.
// التاريخ يُحفظ ميلاديًا (سنة-شهر-يوم) وهو يوم محلي لا لحظة، فلا يُؤخذ من toISOString (يوم UTC).
import { AR as A, C0 } from '../../lib/ar.ts';
import { DAYS, iso as isoOf } from '../../lib/date.ts';
import type { Off, Plan, PlanSched } from '../model.ts';

const HMN = [
    'محرم',
    'صفر',
    'ربيع الأول',
    'ربيع الآخر',
    'جمادى الأولى',
    'جمادى الآخرة',
    'رجب',
    'شعبان',
    'رمضان',
    'شوال',
    'ذو القعدة',
    'ذو الحجة'
  ],
  GMN = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
interface Ymd {
  y: number;
  m: number;
  d: number;
}
const dOf = (iso: string) => new Date(iso + 'T12:00:00');
let HFm: Intl.DateTimeFormat | null = null;
/** التاريخ الهجري لتاريخ: {y, m, d}، أو null إن لم يعرفه المتصفح */
function hOf(dt: Date): Ymd | null {
  try {
    HFm =
      HFm ||
      new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric'
      });
    const o: Record<string, string> = {};
    HFm.formatToParts(dt).forEach(x => (o[x.type] = x.value));
    const y = parseInt(o.year, 10),
      m = +o.month,
      d = +o.day;
    return y && m && d ? { y, m, d } : null;
  } catch {
    return null;
  }
}
/** الميلادي لتاريخ هجري، أو '' إن لم يوجد، مثل ٣٠ في شهر من ٢٩ يومًا */
function fromH(y: number, m: number, d: number) {
  const est = dOf('2025-06-26'); /* ١ محرم ١٤٤٧ */
  est.setDate(est.getDate() + Math.round((y - 1447) * 354.367 + (m - 1) * 29.5306 + (d - 1)));
  for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
    const x = new Date(est);
    x.setDate(x.getDate() + k);
    const h = hOf(x);
    if (h && h.y === y && h.m === m && h.d === d) return isoOf(x);
  }
  return '';
}
/** تقويم خانات التاريخ لخطة: ما اختير فيها، وإلا تقويم الصفحة، وإلا الهجري */
const calOf = (p?: { sched?: PlanSched | null } | null) => {
  const S = (p && p.sched) || {};
  return hOf(new Date()) ? S.inCal || (S.cal === 'greg' ? 'greg' : 'hijri') : 'greg';
};
const partsOf = (iso: string, cal: string): Ymd => {
  const dt = dOf(iso);
  return (cal === 'hijri' && hOf(dt)) || { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate() };
};
const isoFrom = (y: number, m: number, d: number, cal: string) => {
  if (cal === 'hijri') return fromH(y, m, d);
  const dt = new Date(y, m - 1, d, 12);
  return dt.getMonth() === m - 1 ? isoOf(dt) : '';
};
const monLen = (y: number, m: number, cal: string) =>
  cal === 'hijri' ? (fromH(y, m, 30) ? 30 : fromH(y, m, 29) ? 29 : 30) : new Date(y, m, 0).getDate();
/** «الثلاثاء ٦ رجب ١٤٤٨، الموافق ١٥ ديسمبر ٢٠٢٦» */
function dateSay(iso: string, cal: string) {
  const dt = dOf(iso),
    h = hOf(dt),
    H = h ? A(h.d) + ' ' + HMN[h.m - 1] + ' ' + A(h.y) : '',
    G = A(dt.getDate()) + ' ' + GMN[dt.getMonth()] + ' ' + A(dt.getFullYear());
  return DAYS[dt.getDay()] + ' ' + (cal === 'greg' || !H ? G + (H ? '، الموافق ' + H : '') : H + '، الموافق ' + G);
}
const addDays = (iso: string, n: number) => {
  const d = dOf(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
};
/** أول يوم دراسة من التاريخ iso فصاعدًا */
function studyFrom(iso: string, days?: number[]) {
  const d = dOf(iso),
    D = days && days.length ? days : [0, 1, 2, 3, 4];
  for (let i = 0; i < 14 && !D.includes(d.getDay()); i++) d.setDate(d.getDate() + 1);
  return isoOf(d);
}

/* ---------- الإجازات ---------- */
/** أيام الإجازات من قائمتها: كل إجازة {f: أولها، t: آخرها أو ''} */
function offOf(L?: (Partial<Off> | null)[] | null) {
  const out: string[] = [];
  (L || []).forEach(x => {
    if (!x || !x.f) return;
    const e = x.t && x.t >= x.f ? x.t : x.f;
    for (const d = dOf(x.f); isoOf(d) <= e && out.length < 800; d.setDate(d.getDate() + 1)) out.push(isoOf(d));
  });
  return out;
}
/** الإجازات المكتوبة نصًا قبل خانات التواريخ: سطر لكل إجازة «٢٠٢٦-١٢-٢٠» أو «٢٠٢٦-١٢-٢٠ إلى ٢٠٢٦-١٢-٣١» */
function offFromT(t?: string | null): Off[] {
  const out: Off[] = [],
    fix = (v: string) => {
      const [y, m, d] = v.split('-').map(Number),
        dt = new Date(y, m - 1, d, 12);
      return isNaN(+dt) ? '' : isoOf(dt);
    };
  String(t || '')
    .split('\n')
    .forEach(l => {
      const m = QNAT(l)
        .trim()
        .match(/^(\d{4}-\d{1,2}-\d{1,2})(?:\s*(?:إلى|الى|-|–)\s*(\d{4}-\d{1,2}-\d{1,2}))?$/);
      if (!m) return;
      const f = fix(m[1]),
        e = m[2] ? fix(m[2]) : '';
      if (f) out.push({ f, t: e && e > f ? e : '' });
    });
  return out;
}
/* إجازات الحلقة (من تبويب «الطلاب»): تُكتب مرة، فلا درس فيها في أي خطة */
let holRaw: string | null = null,
  holSet = new Set<string>();
function holDays() {
  const r = window.Store ? window.Store.get('muin-hol') : null;
  if (r === holRaw) return holSet;
  holRaw = r;
  holSet = new Set();
  try {
    const o = JSON.parse(r || 'null');
    for (const h of o && Array.isArray(o.list) ? o.list : []) {
      if (!h || !/^\d{4}-\d{2}-\d{2}$/.test(h.f || '')) continue;
      const d = dOf(h.f),
        t = h.t && h.t > h.f ? h.t : h.f;
      for (let i = 0; i < 400; i++) {
        const iso = isoOf(d);
        if (iso > t) break;
        holSet.add(iso);
        d.setDate(d.getDate() + 1);
      }
    }
  } catch {
    /* بيانات لا تُقرأ: بلا إجازات */
  }
  return holSet;
}

/* ---------- أيام الدروس ---------- */
/** تواريخ أول n صفًا في الخطة: أيام الدراسة من أول درس، بلا أيام الإجازات */
function schedule(plan: Pick<Plan, 'sched'>, n: number) {
  const S = plan.sched;
  if (!S || !S.start) return [];
  const d = dOf(S.start);
  if (isNaN(+d)) return [];
  const days = S.days && S.days.length ? S.days : [0, 1, 2, 3, 4],
    /* offL ما كتبه المعلّم، وoff أيامها محفوظة: كانت تُحسب بيوم UTC، فتُحسب من أصلها حيث وُجد */
    skip = new Set([...(S.offL && S.offL.length ? offOf(S.offL) : S.off || []), ...holDays()]),
    out: Date[] = [];
  /* كل يوم إجازة يمدّ البحث يومًا: فخطة قصيرة تبدأ في إجازة طويلة تُؤرَّخ بعدها، ولا تصير «بلا تاريخ» */
  let max = n * 8 + 30;
  for (let g = 0; out.length < n && g < max; g++) {
    if (skip.has(isoOf(d))) max++;
    else if (days.includes(d.getDay())) out.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}
/** عدد أيام الدراسة من أول درس إلى آخر موعد (معه، أو قبله إن كان before)، أو 0 إن لم يُحدَّدا */
function dueDays(plan?: Plan | null, before?: boolean) {
  const S = plan && plan.sched;
  if (!S || !S.start || !S.end || S.end < S.start) return 0;
  const e = S.end;
  return schedule(plan, 2000).filter(d => (before ? isoOf(d) < e : isoOf(d) <= e)).length;
}
/** التاريخ في خانات الخطة بتقويمها، بلا السنة */
function dateTxt(d: Date, S?: PlanSched | null) {
  const cal = (S && S.cal) || 'hijri';
  try {
    const h = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', { day: 'numeric', month: 'long' })
        .format(d)
        .replace(/\s*هـ$/, ''),
      g = new Intl.DateTimeFormat('ar-u-nu-arab', { day: 'numeric', month: 'numeric' }).format(d);
    return cal === 'greg' ? g : cal === 'both' ? h + ' (' + g + ')' : h;
  } catch {
    return isoOf(d);
  }
}
const dStudy = (n: number) => C0(n, 'لا أيام دراسة', 'يوم دراسة واحد', 'يوما دراسة', 'أيام دراسة', 'يوم دراسة');
/** هل تنتهي الخطة قبل آخر موعد: n صفوف، وD أيام الدراسة حتى الموعد */
const fitSay = (n: number, D: number) =>
  n <= D
    ? n === D
      ? 'تنتهي الخطة في آخر موعد تمامًا.'
      : 'تنتهي الخطة قبل آخر موعد، ويبقى بعدها ' + dStudy(D - n) + '.'
    : 'تتجاوز الخطة آخر موعد: تحتاج ' + dStudy(n - D) + ' بعده.';

export {
  HMN,
  GMN,
  isoOf,
  dOf,
  hOf,
  fromH,
  calOf,
  partsOf,
  isoFrom,
  monLen,
  dateSay,
  addDays,
  studyFrom,
  offOf,
  offFromT,
  holDays,
  schedule,
  dueDays,
  dateTxt,
  dStudy,
  fitSay
};
