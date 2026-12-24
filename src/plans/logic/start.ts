// الإسناد من المنتصف: طالب يبدأ خطته من درس بعد أولها. ما قبله يُعدّ مُنجزًا: لا يأخذ يومًا ولا يُحسب عليه.
// تُحفظ البداية مع تواريخ الطالب (sched.from) لا في الخطة، فلا تتغير خطة المنهج ولا تصير له نسخة خاصة.
import { ready, sa } from '../core/mushaf.ts';
import type { Plan, PlanSched, Row } from '../model.ts';
import { schedule } from './dates.ts';

const real = (p: Plan) => (p.rows || []).filter(r => !r.head);
const hit = (r: Row | undefined, k: number) => !!r && !r.k && r.a != null && r.b != null && r.a <= k && k <= r.b;

/** عدد الصفوف المُنجزة قبل بداية الطالب، أو 0 إن بدأ من أول الخطة.
    fromA أول آية في درس البداية: إن أُضيف قبله درس في المنهج أو تغيّرت القسمة بقيت البداية عند موضعها */
function doneN(p: Plan) {
  const S: PlanSched = p.sched || {},
    f = S.from;
  if (!f || !(f > 0) || !Number.isInteger(f)) return 0;
  const n = real(p).length;
  return Math.max(0, Math.min(rowOf(p, f, S.fromA), n - 1));
}
/** صف حُفظ برقمه وبأول آية فيه: رقمه الآن، ولو أُضيف قبله درس أو تغيّرت القسمة */
function rowOf(p: Plan, i: number, a?: number | null) {
  const R = real(p);
  if (a == null || hit(R[i], a)) return i;
  let at = -1;
  R.forEach((r, k) => {
    if (hit(r, a) && (at < 0 || Math.abs(k - i) < Math.abs(at - i))) at = k;
  });
  return at < 0 ? i : at;
}
/** يوم كل صف من أول n صفًا (دون العناوين): null لما قبل البداية، وأول درس متبقٍ في تاريخ أول درس */
function rowDates(p: Plan, n: number): (Date | null)[] {
  const f = Math.min(doneN(p), n);
  return f ? [...Array<null>(f).fill(null), ...schedule(p, n - f)] : schedule(p, n);
}

export interface Lesson {
  /** ترتيبه بين الصفوف التي تأخذ يومًا، ورقمه بين الدروس (المراجعة والاختبار بلا رقم) */
  i: number;
  n: number;
  /** أول آية فيه وآخرها، أو null لدرس مكتوب بلا موضع */
  a: number | null;
  b: number | null;
  /** السورة والآية التي يبدأ منها */
  s: number;
  ay: number;
  text: string;
}
/** دروس الخطة بأرقامها ومواضعها، لاختيار البداية. textOf(x) نص الصف x */
function lessonsBy(p: Plan, textOf: (x: number) => string): Lesson[] {
  const out: Lesson[] = [];
  let i = -1;
  p.rows.forEach((r, x) => {
    if (r.head) return;
    i++;
    if (r.k) return;
    const at = r.a != null && ready() ? sa(r.a) : null;
    out.push({
      i,
      n: out.length + 1,
      a: r.a ?? null,
      b: r.b ?? null,
      s: at ? at.s : 0,
      ay: at ? at.a : 0,
      text: textOf(x)
    });
  });
  return out;
}
/** بداية الخطة p لمن أنهى الخطة old: الدرس الذي بعد آخر ما أنهاه، أو 0 إن لم يكن آخره فيها أو كان آخرها */
function startAfter(p: Plan, old: Plan) {
  const O = real(old).filter(r => !r.k && r.a != null && r.b != null),
    z = O[O.length - 1];
  if (!z) return 0;
  const R = real(p);
  let at = -1;
  R.forEach((r, i) => {
    if (!r.k && r.a != null && r.b != null && r.a <= z.b! && r.b >= z.a!) at = i;
  });
  if (at < 0) return 0;
  /* درس لم يُنهه كله يبدأ منه، لا من الذي بعده */
  const r = R[at];
  for (let k = r.a!; k <= r.b!; k++) if (!O.some(x => hit(x, k))) return at;
  at++;
  while (at < R.length && R[at].k) at++;
  return at < R.length ? at : 0;
}
export { doneN, rowOf, rowDates, lessonsBy, startAfter };
