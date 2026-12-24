// الإسناد: خطة من «مناهج الحلقة» لطالب من «الطلاب».
// الإسناد محفوظ في قسم الطلاب (src/studs): {id, sid, pid, own, sched, dead, after…}.
// خطة الطالب تُبنى عند الحاجة: خطة المنهج بتواريخه واسمه (مرتبطة بالمنهج، فيصلها كل تعديل فيه)،
// أو نسخته الخاصة (own) إن تغيّر فيها غير التواريخ. فلا تُنسخ الخطة لكل طالب إلا حين يحتاج ذلك.
//
// لا تعرف هذه الوحدة المخزن ولا الشاشة: كل قراءة وكتابة تمر من Desk.
import { uid } from '../../lib/id.ts';
import { ready } from '../core/mushaf.ts';
import type { Gen, Plan, PlanSched } from '../model.ts';
import { addDays, calOf, dateSay, dOf, holDays, isoOf, offFromT, offOf } from './dates.ts';
import { doneN, lessonsBy } from './start.ts';
import { slipDates, slipLast, slipN } from './slip.ts';
import { cells, rowTextOf } from './text.ts';

/** ما يُقرأ من الإسناد هنا */
interface AsgRow {
  id: string;
  sid: string;
  pid: string | null;
  own: string | null;
  sched: PlanSched | null;
  dead?: string;
}
/** قسم الطلاب كما تحتاجه الخطط. setAsg تعيد false إن تعذّر الحفظ، ولا يتغير الإسناد حينها */
interface StudsPort {
  asg(id: string): AsgRow | null;
  nameOf(sid: string): string;
  setAsg(id: string, patch: Partial<AsgRow>): boolean;
}
/** المحرر والمخزن: الخطة المفتوحة، والقراءة والكتابة */
export interface Desk {
  studs(): StudsPort | null;
  /** الخطة المفتوحة نفسها (لا نسخة منها) */
  plan(): Plan | null;
  /** يضع خطة في المحرر بدل المفتوحة، ويبدأ التراجع من جديد */
  show(p: Plan | null): void;
  /** يلغي حفظًا مؤجَّلًا للخطة المفتوحة */
  forget(): void;
  /** يكتب الحفظ المؤجَّل للخطة المفتوحة */
  flush(): void;
  /** يحفظ الخطة المفتوحة */
  save(): void;
  /** خطة محفوظة برقمها كما هي في المخزن */
  read(id: string): Plan | null;
  norm(p: Plan): Plan;
  /** يكتب خطة ويحدّث القائمة في الذاكرة. false إن تعذّر */
  store(p: Plan): boolean;
  /** يكتب قائمة الخطط */
  saveIdx(): void;
  /** يحذف نسخة خاصة من المخزن والقائمة */
  drop(id: string): void;
  /** يملأ صفوف الخطة بطريقتها حتى آخر موعدها */
  refill(p: Plan, g: Gen): { error?: string };
}

const NAME = 'اسم الطالب';
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

function setWho(p: Plan, name: string) {
  p.info = Array.isArray(p.info) ? p.info : [];
  const k = p.info.find(x => x && x.k === NAME);
  if (k) k.v = name;
  else p.info.unshift({ k: NAME, v: name });
}
/* ما يُقارن بين خطة الطالب وخطة المنهج: كل شيء إلا التواريخ واسم الطالب وما يخص الحفظ */
const NOCMP = new Set(['id', 'upd', 'sched', 'studs', 'own', 'from', 'near', '__asg', '__tpl']);
function bodyOf(x: Plan) {
  const c: Record<string, unknown> = {};
  (Object.keys(x) as (keyof Plan)[]).sort().forEach(k => {
    if (NOCMP.has(k)) return;
    c[k] = k === 'info' ? (x.info || []).filter(i => !(i && i.k === NAME)) : x[k];
  });
  return JSON.stringify(c);
}
/** يعدّل التواريخ ويُعيد حساب أيام الإجازات من قائمتها */
function editSched(S: PlanSched, fn: (S: PlanSched) => void) {
  if (!S.offL) S.offL = offFromT(S.offT);
  fn(S);
  S.off = offOf(S.offL);
  delete S.offT;
}
/** تصير خطة المنهج بمنظر الطالب نسخةً خاصة به (لم تُحفظ بعد) */
function detach(p: Plan, a: AsgRow, id: string) {
  const tpl = p.__tpl;
  p.id = id;
  p.own = a.id;
  p.from = tpl;
  delete p.__asg;
  delete p.__tpl;
}

/** يوم الدراسة الذي قبل start بـ n يوم دراسة */
function studyBack(S: PlanSched, start: string, n: number) {
  const off = new Set([...(S.off || []), ...holDays()]),
    days = S.days && S.days.length ? S.days : [0, 1, 2, 3, 4];
  let d = start;
  for (let k = 0, g = 0; k < n && g < 5000; g++) {
    d = addDays(d, -1);
    if (days.includes(dOf(d).getDay()) && !off.has(d)) k++;
  }
  return d;
}

export function asgLogic(D: Desk) {
  const get = (id?: string | null): AsgRow | null => {
    const S = D.studs();
    return S && id ? S.asg(id) : null;
  };
  /** الخطة برقمها كما هي الآن: نسخة من المفتوحة إن كانت هي، وإلا المحفوظة */
  const now = (id: string) => {
    const o = D.plan();
    return o && o.id === id ? clone(o) : D.read(id);
  };
  /** خطة الطالب في الإسناد a: نسخته الخاصة، أو خطة المنهج بتواريخه واسمه */
  function view(a: AsgRow | null): Plan | null {
    if (!a) return null;
    const S = D.studs(),
      who = S ? S.nameOf(a.sid) : '';
    if (a.own) {
      const o = now(a.own);
      if (!o) return null;
      const p = D.norm(o);
      p.own = a.id;
      setWho(p, who);
      return p;
    }
    if (!a.pid) return null;
    const t = now(a.pid);
    if (!t) return null;
    const p = D.norm(t);
    p.id = 'a:' + a.id;
    p.__asg = a.id;
    p.__tpl = a.pid;
    p.sched = a.sched ? clone(a.sched) : null;
    delete p.studs;
    delete p.own;
    delete p.from;
    setWho(p, who);
    return p;
  }
  /** يحفظ خطة الطالب: إن لم يتغير فيها إلا التواريخ بقيت مرتبطة بالمنهج (وتُحفظ تواريخها في الإسناد)،
      وإلا صارت نسخة خاصة به (تتحول في مكانها). يعيد {p, became: 'own'|'linked'|''}، أو null إن تعذّر الحفظ */
  function write(p: Plan): { p: Plan; became: string } | null {
    const S = D.studs(),
      a = S && get(p.__asg || p.own);
    if (!S || !a) return null;
    if (!p.__tpl) {
      /* نسخة خاصة: تُحفظ خطةً عادية لا تظهر في المناهج */
      p.own = a.id;
      if (!D.store(p)) return null;
      D.saveIdx();
      if (a.own !== p.id && !S.setAsg(a.id, { own: p.id })) return null;
      return { p, became: '' };
    }
    const tr = now(p.__tpl),
      t = tr ? D.norm(clone(tr)) : null;
    if (t && bodyOf(p) === bodyOf(t)) {
      const was = a.own;
      if (!S.setAsg(a.id, { own: null, sched: p.sched ? clone(p.sched) : null })) return null;
      if (was) D.drop(was);
      return { p, became: was ? 'linked' : '' };
    }
    detach(p, a, a.own || uid());
    if (!D.store(p)) return null;
    D.saveIdx();
    if (!S.setAsg(a.id, { own: p.id })) return null;
    return { p, became: 'own' };
  }
  /** يُعرف مع كل إسناد: أول درس وآخره، ودرس اليوم، وحاله */
  function info(id: string, iso?: string) {
    const a = get(id),
      p = view(a);
    if (!a || !p) return { ok: false };
    const L = slipDates(p),
      n = slipN(p),
      today = iso || isoOf(new Date()),
      base = { ok: true, name: p.name || 'خطة', n, own: !!a.own, pid: a.pid };
    if (!L.length) return Object.assign(base, { status: 'none', first: '', last: '', done: 0 });
    const from = doneN(p),
      first = L[from],
      last = L[L.length - 1],
      k = L.indexOf(today),
      nk = L.findIndex(d => d >= today),
      C = cells(p),
      cal = calOf(p),
      dead = a.dead || '',
      txt = (j: number) => {
        let m = -1;
        for (let i = 0; i < p.rows.length; i++) if (!p.rows[i].head && ++m === j) return rowTextOf(p, i, C);
        return '';
      };
    return Object.assign(base, {
      status: today < first ? 'up' : today > last ? 'done' : 'run',
      first,
      last,
      firstSay: dateSay(first, cal),
      lastSay: dateSay(last, cal),
      ...(from ? { from } : null),
      done: L.filter(d => d && d < today).length,
      k,
      today: k >= 0 ? txt(k) : '',
      next: nk >= 0 ? L[nk] : '',
      nextSay: nk >= 0 ? dateSay(L[nk], cal) : '',
      nextText: nk >= 0 ? txt(nk) : '',
      dead,
      late: dead && last > dead ? L.filter(d => d > dead).length : 0
    });
  }
  /** يغيّر تواريخ الطالب: في الإسناد إن كانت خطته مرتبطة، وفي نسخته إن كانت خاصة. fn(sched) */
  function sched(id: string, fn: (S: PlanSched) => void) {
    const a = get(id),
      cur = D.plan();
    if (!a) return false;
    if (a.own) {
      const open = !!cur && cur.id === a.own,
        o = open ? cur : D.read(a.own);
      if (!o) return false;
      const p = open ? o : D.norm(o);
      p.sched = p.sched || {};
      editSched(p.sched, fn);
      if (open) {
        D.save();
        return true;
      }
      if (!D.store(p)) return false;
      D.saveIdx();
      return true;
    }
    const S = clone(a.sched || {});
    editSched(S, fn);
    if (cur && cur.__asg === id) cur.sched = clone(S);
    return D.studs()!.setAsg(id, { sched: S });
  }
  /** نسخة خاصة بالطالب الآن (دون تعديل بعد): يعيد رقمها */
  function own(id: string) {
    const a = get(id);
    if (!a) return '';
    if (a.own) return a.own;
    const p = view(a);
    if (!p) return '';
    D.flush();
    detach(p, a, uid());
    if (!D.store(p)) return '';
    D.saveIdx();
    if (!D.studs()!.setAsg(a.id, { own: p.id })) return '';
    const cur = D.plan();
    if (cur && cur.__asg === id) D.show(p);
    return p.id;
  }
  /** تُحذف نسخة الطالب الخاصة، فترجع خطته خطة المنهج بتواريخها (تواريخ النسخة تنتقل إلى الإسناد).
      يُكتب الإسناد أولًا، ولا تُحذف النسخة إلا بعد أن يُحفظ */
  function unown(id: string) {
    const a = get(id);
    if (!a || !a.own) return true;
    if (!a.pid || !D.read(a.pid)) return false;
    const cur = D.plan(),
      open = !!cur && cur.id === a.own,
      o = open ? cur : D.read(a.own),
      sched = o && o.sched ? clone(o.sched) : a.sched;
    if (!D.studs()!.setAsg(a.id, { own: null, sched })) return false;
    if (open) {
      D.forget();
      D.show(view(get(id)));
    }
    D.drop(a.own);
    return true;
  }
  /** آخر موعد: خطة التقسيم بالتساوي تُوزَّع دروسها على أيام الدراسة حتى آخر موعد (فتصير نسخة خاصة) */
  function fit(id: string) {
    const a = get(id),
      p = view(a);
    if (!a || !p) return { error: 'لم أجد خطة هذا الإسناد.' };
    if (!a.dead) return { error: 'حدّد آخر موعد أولًا.' };
    if (!p.sched || !p.sched.start) return { error: 'حدّد تاريخ أول درس أولًا.' };
    if (!p.gen || (p.gen.type !== 'split' && p.gen.type !== 'sard'))
      return {
        error:
          'التوزيع حتى آخر موعد يعمل في خطط التقسيم بالتساوي وخطة الاستعداد للسرد. في غيرها افتح خطة الطالب، ومن «تعبئة الدروس» زد مقدار الدرس أو قلّل المقرر.'
      };
    if (!ready()) return { error: 'بيانات المصحف لم تُحمَّل بعد. انتظر لحظة وأعد المحاولة.' };
    D.flush();
    p.sched.end = a.dead;
    /* من بدأ من المنتصف: تُوزَّع الدروس كأنها بدأت قبل ذلك بأيام ما أنجزه، فيملأ ما بقي له أيامه إلى الموعد */
    const Sc = p.sched,
      start = Sc.start!,
      g = Object.assign({}, p.gen, p.gen.type === 'sard' ? {} : { nBy: 'end' });
    let f = doneN(p);
    for (let it = 0; it < 6; it++) {
      Sc.start = studyBack(Sc, start, f);
      const r = D.refill(p, g);
      Sc.start = start;
      if (r.error) return { error: r.error };
      const f2 = doneN(p);
      if (f2 === f) break;
      f = f2;
    }
    const w = write(p);
    if (!w) return { error: 'تعذّر حفظ خطة الطالب.' };
    const cur = D.plan();
    if (cur && (cur.__asg === id || cur.own === id)) D.show(w.p);
    return { ok: true, n: slipN(w.p), last: slipLast(w.p) };
  }
  /** دروس خطة، ودروس خطة الطالب مع عدد ما أُنجز قبل بدايته */
  const lessons = (p: Plan) => {
    const C = cells(p);
    return lessonsBy(p, x => rowTextOf(p, x, C));
  };
  const lessonsOf = (id: string) => {
    const p = view(get(id));
    return p ? { L: lessons(p), from: doneN(p) } : { L: [], from: 0 };
  };
  return { get, view, write, info, sched, own, unown, fit, lessons, lessonsOf };
}
export { bodyOf, setWho };
