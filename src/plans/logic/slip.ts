// تعثّر الطالب: أعد الدرس، وأجّله، وقسّمه، وما تغيّر بعدها في آخر موعد. تعدّل الخطة التي تُعطاها ولا تحفظ شيئًا
import { AR as A } from '../../lib/ar.ts';
import { DAYS } from '../../lib/date.ts';
import { ready } from '../core/mushaf.ts';
import { split, type Cuts } from '../core/split.ts';
import type { Gen, Plan, Row } from '../model.ts';
import { dateTxt, dOf, isoOf, offFromT, offOf } from './dates.ts';
import { doneN, rowDates } from './start.ts';

type Err = { ok?: undefined; error: string };
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** ترتيب الدروس: fwd من أول المقرر، surah من آخره سورةً سورة (آيات كل سورة بترتيبها)، rev من آخره بالآيات عكسًا */
const ordOf = (g?: Pick<Gen, 'ord' | 'rev'> | null) =>
  g && (g.ord === 'surah' || g.ord === 'rev' || g.ord === 'fwd') ? g.ord : g && g.rev ? 'rev' : 'fwd';

const slipN = (p: Plan) => p.rows.filter(r => !r.head).length;
/** تواريخ صفوف الخطة (دون العناوين الفاصلة) بصيغة سنة-شهر-يوم، و'' لما أُنجز قبل بداية الطالب، أو [] إن لم يُحدَّد أول درس */
const slipDates = (p: Plan) => (p.sched && p.sched.start ? rowDates(p, slipN(p)).map(d => (d ? isoOf(d) : '')) : []);
/** ترتيب الصف بين الصفوف التي تأخذ يومًا، أو -1 للعنوان الفاصل */
const slipK = (p: Plan, i: number) =>
  p.rows[i] && !p.rows[i].head ? p.rows.slice(0, i).filter(r => !r.head).length : -1;
/** رقم الصف (من الصفر) الذي موعده التاريخ iso، أو -1 */
function slipRowAt(p: Plan, iso: string) {
  const k = iso ? slipDates(p).indexOf(iso) : -1;
  if (k < 0) return -1;
  let n = -1;
  for (let i = 0; i < p.rows.length; i++) if (!p.rows[i].head && ++n === k) return i;
  return -1;
}
const slipLast = (p: Plan) => {
  const D = slipDates(p);
  return D.length ? D[D.length - 1] : '';
};
const slipDay = (p: Plan, iso: string) => DAYS[dOf(iso).getDay()] + ' ' + dateTxt(dOf(iso), p.sched);
/** اسم الطالب من رأس الخطة إن كُتب */
const slipStud = (p: Plan) => {
  const s = (p.info || []).find(x => x && x.k === 'اسم الطالب' && String(x.v || '').trim());
  return s ? String(s.v).trim() : '';
};
/** اسم الخطة في القوائم: اسم الطالب ثم اسمها. وslipShort للإعلانات: اسم الطالب وحده إن كُتب */
function slipWho(p: Plan) {
  const w = slipStud(p);
  return w && !String(p.name || '').includes(w) ? w + ' — ' + (p.name || 'خطة') : p.name || 'خطة';
}
const slipShort = (p: Plan) => slipStud(p) || p.name || 'خطة';

const noRow = (p: Plan) => 'لا صف بهذا الرقم. الصفوف من ١ إلى ' + A(p.rows.length) + '.';
/** يعيد الصف i بعده: ينسخه مباشرةً، فتنزل مواعيد ما بعده يومًا. word: ما يُكتب في ملاحظة الدرس المُعاد */
function slipRepeat(p: Plan, i: number, word: string): Err | { ok: true; at: number; noted: boolean; word: string } {
  const r: Row | undefined = p.rows[i];
  if (!r) return { error: noRow(p) };
  if (r.head) return { error: 'الصف ' + A(i + 1) + ' عنوان فاصل، وليس درسًا يُعاد.' };
  const c = clone(r),
    w = word.trim(),
    nc = p.cols.find(x => x.id === 'x' && x.t === 'text');
  c.rp = 1;
  let noted = false;
  if (w && nc && !(c.c && c.c.x)) {
    c.c = Object.assign({}, c.c, { x: w });
    noted = true;
  }
  p.rows.splice(i + 1, 0, c);
  return { ok: true, at: i + 1, noted, word: w };
}
/** يؤجّل الصف i وما بعده n يوم دراسة: تُضاف أيامها إجازةً إلى تواريخ الخطة */
function slipPostpone(p: Plan, i: number, n: number): Err | { ok: true; from: string; to: string; days: number } {
  const S = p.sched;
  if (!S || !S.start)
    return {
      error:
        'لا تواريخ في هذه الخطة، فلا يُؤجَّل فيها يوم. حدّد تاريخ أول درس من «التواريخ وأيام الدراسة»، أو استعمل «أعد هذا الدرس».'
    };
  const k = slipK(p, i);
  if (k < 0) return { error: 'الصف ' + A(i + 1) + ' عنوان فاصل، وليس له يوم.' };
  if (k < doneN(p)) return { error: 'هذا الدرس مُنجز قبل بداية الطالب في الخطة، فليس له يوم يُؤجَّل.' };
  if (!(n >= 1 && n <= 60 && n === Math.round(n)))
    return { error: 'اكتب عدد أيام الدراسة التي تُؤجَّل رقمًا صحيحًا من ١ إلى ٦٠.' };
  const days = rowDates(p, slipN(p) + n)
    .map(d => (d ? isoOf(d) : ''))
    .slice(k, k + n);
  if (days.length < n) return { error: 'تعذّر حساب أيام التأجيل. تأكد من أيام الدراسة في «التواريخ وأيام الدراسة».' };
  if (!S.offL) S.offL = offFromT(S.offT);
  const L = S.offL,
    f = days[0],
    t = days[n - 1],
    st = S.days && S.days.length ? S.days : [0, 1, 2, 3, 4],
    off = new Set(offOf(L)),
    /* لا يوم دراسة بين التاريخين، فيُضمّان إجازةً واحدة بدل إجازتين متجاورتين */
    free = (a: string, b: string) => {
      const d = dOf(a);
      for (d.setDate(d.getDate() + 1); isoOf(d) < b; d.setDate(d.getDate() + 1))
        if (st.includes(d.getDay()) && !off.has(isoOf(d))) return false;
      return true;
    },
    before = L.find(x => x.w && (x.t || x.f) < f && free(x.t || x.f, f)),
    after = L.find(x => x.w && x.f > t && free(t, x.f));
  if (before) {
    before.t = after ? after.t || after.f : t;
    if (after) L.splice(L.indexOf(after), 1);
  } else if (after) after.f = f;
  else L.push({ f, t: t > f ? t : '', w: 1 });
  S.off = offOf(L);
  delete S.offT;
  return { ok: true, from: f, to: t, days: n };
}
/** يقسم الدرس i إلى درسين متتابعين */
function slipSplit(p: Plan, i: number): Err | { ok: true; at: number } {
  const r: Row | undefined = p.rows[i],
    g = p.gen || {};
  if (!r) return { error: noRow(p) };
  if (r.head) return { error: 'الصف ' + A(i + 1) + ' عنوان فاصل، وليس درسًا يُقسم.' };
  if (r.k) return { error: 'هذا صف مراجعة أو اختبار، فلا يُقسم. استعمل «أعد هذا الدرس» أو «أجّل».' };
  if (g.type === 'madd' || g.type === 'combo')
    return {
      error: 'في هذا النوع من الخطط تتصل خانات المراجعة بكل درس، فلا يُقسم الدرس وحده. استعمل «أعد هذا الدرس» أو «أجّل».'
    };
  if (r.a == null || r.b == null || r.b < r.a) return { error: 'هذا الصف ليس له موضع في المصحف، فلا يُقسم.' };
  if (r.b === r.a) return { error: 'الدرس آية واحدة، فلا يُقسم.' };
  if (!ready()) return { error: 'بيانات المصحف لم تُحمَّل بعد. انتظر لحظة وأعد المحاولة.' };
  const o = { W: 0.5, sur: true, rub: true, fall: 'page' },
    parts: Cuts = split([[r.a, r.b]], 2, ordOf(g) === 'surah' ? { ...o, desc: true } : { ...o, where: 'all' });
  if (!parts || parts.length !== 2 || parts.some(x => x[1] < x[0])) return { error: 'الدرس صغير، فلا يُقسم جزأين.' };
  const second = clone(r);
  [r.a, r.b] = parts[0];
  [second.a, second.b] = parts[1];
  if (r.m) delete r.m; /* علامة الإنجاز اليدوية تبقى على الجزء الأخير */
  p.rows.splice(i + 1, 0, second);
  return { ok: true, at: i + 1 };
}
/** ما تغيّر في آخر موعد للخطة */
function slipFx(t: Plan, was: { last: string; n: number }, now: { last: string; n: number }) {
  if (was.last && now.last)
    return was.last === now.last
      ? 'وآخر درس بقي ' + slipDay(t, now.last) + '.'
      : 'كان آخر درس ' + slipDay(t, was.last) + '، وصار ' + slipDay(t, now.last) + '.';
  return was.n === now.n ? '' : 'صار عدد الصفوف ' + A(now.n) + ' بعد أن كان ' + A(was.n) + '.';
}

export {
  ordOf,
  slipN,
  slipDates,
  slipK,
  slipRowAt,
  slipLast,
  slipDay,
  slipStud,
  slipWho,
  slipShort,
  slipRepeat,
  slipPostpone,
  slipSplit,
  slipFx
};
