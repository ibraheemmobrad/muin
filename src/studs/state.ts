// حالة قسم الطلاب: القراءة والحفظ، والطالب والإسناد المفتوحان، ومسودة الإسناد الجديد، وما بعد انتهاء الخطة.
// حساب الدروس والتواريخ من الخطط نفسها (Plans.asg في plans.js): هنا البيانات وحدها.
import * as M from './model';
import type { Asg, Sched, Studs } from './model';
import { Store } from '../data/store';
import { isoLocal } from '../data/dates';
import { announce } from '../data/say';
import { restoring } from '../data/restoring';
export { announce };
export const KEY = 'muin-studs';

type Fn = () => void;
const subs = new Set<Fn>();
let ver = 0;
export const subscribe = (f: Fn) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const version = () => ver;
export function bump() {
  ver++;
  infos.clear();
  subs.forEach(f => f());
}

/* ---------- ما يُطلب من الخطط ---------- */
export interface Info {
  ok: boolean;
  name?: string;
  n?: number;
  own?: boolean;
  pid?: string | null;
  status?: 'none' | 'up' | 'run' | 'done';
  first?: string;
  last?: string;
  firstSay?: string;
  lastSay?: string;
  done?: number;
  /** عدد الصفوف المُنجزة قبل بدايته */
  from?: number;
  k?: number;
  today?: string;
  next?: string;
  nextSay?: string;
  nextText?: string;
  dead?: string;
  late?: number;
}
export interface DateOpts {
  id: string;
  label: string;
  get(): string;
  set(v: string): string;
  init(): string;
  opt?: boolean;
  empty?: string;
  cal?: () => string;
}
export type PlansApi = PlansFacade;
export const P = (): PlansApi | null => window.Plans || null;
export const C = () => window.Curr || null;

/* ---------- القراءة والحفظ: تُقرأ البيانات من جديد إن تغيّرت في نافذة أخرى، أيًّا كان من يسأل أولًا ---------- */
let raw: string | null = null;
let data: Studs = M.norm(null);
function fresh(): Studs {
  const r = Store.get(KEY);
  if (r !== raw) {
    raw = r;
    try {
      data = M.norm(JSON.parse(r || 'null'));
    } catch {
      data = M.norm(null);
    }
    infos.clear();
  }
  return data;
}
export const st = {
  get d() {
    return fresh();
  },
  /** الطالب المفتوح */
  sid: '',
  /** الإسناد المفتوح */
  aid: '',
  /** الخطة المفتوحة في «طلاب هذه الخطة» */
  pid: '',
  /** مسودة الإسناد: الخطة والطلاب */
  nw: { pid: '', sids: [] as string[], multi: false, from: '' }
};
export function init() {
  fresh();
  Store.on(c => {
    if (restoring()) return;
    infos.clear();
    if (c.keys.includes(KEY)) fresh();
    bump();
  });
}
function save(what = 'الطلاب') {
  if (restoring()) return false;
  const s = JSON.stringify(data);
  if (!Store.set(KEY, s, what)) {
    /* لم يُحفظ: يُقرأ المحفوظ من جديد في أول سؤال، فلا يبقى في الذاكرة ما ليس في المخزن */
    raw = null;
    return false;
  }
  raw = s;
  return true;
}
/** تعديل: يُقرأ آخر المحفوظ، ثم يُعدَّل ويُحفظ */
export function change(fn: (d: Studs) => void, what?: string) {
  fresh();
  fn(data);
  const ok = save(what);
  bump();
  return ok;
}
export const stud = (sid: string) => fresh().list.find(s => s.id === sid) || null;
export const asg = (id: string) => fresh().asg.find(a => a.id === id) || null;
export const nameOf = (sid: string) => stud(sid)?.name || '';

/* ---------- الأرشيف ---------- */
export const archived = () => fresh().arch.map(x => ({ id: x.s.id, name: x.s.name, at: x.at, plans: x.asg.length }));
export const isArchived = (sid: string) => fresh().arch.some(x => x.s.id === sid);
/** يؤرشف الطالب بإسناداته. true إن حُفظ */
export function archive(sid: string) {
  let did = false;
  const ok = change(d => {
    did = M.archStud(d, sid, today());
  }, 'الطلاب');
  return did && ok;
}
/** يعيد مؤرشفًا. يعيد '' إن تمّ وإلا سببًا بكلام المعلّم */
export function restore(sid: string) {
  let err = '';
  const ok = change(d => {
    err = M.restoreStud(d, sid);
  }, 'الطلاب');
  return err || (ok ? '' : 'تعذّر حفظ إعادة الطالب.');
}
/** يحذف مؤرشفًا نهائيًا ويعيد إسناداته المحذوفة (null إن لم يوجد) */
export function dropArchived(sid: string) {
  let gone: Asg[] | null = null;
  change(d => {
    gone = M.dropArch(d, sid);
  }, 'الطلاب');
  return gone as Asg[] | null;
}

/* ---------- حال كل إسناد (يُحسب مرة لكل رسم) ---------- */
const infos = new Map<string, Info>();
/** حال النصوص واليوم اللذان حُسبت عليهما: إن كُتب شيء (نسخة الطالب الخاصة، أو خطة المنهج، أو الإجازات) أو مضى يوم
 *  حُسبت من جديد، أيًّا كان من كتبه. فلا يُعرض «بلا تاريخ» لخطة أُرّخت من شاشتها */
let infosAt = '';
export function info(id: string): Info {
  const at = Store.gen + '|' + today();
  if (at !== infosAt) {
    infosAt = at;
    infos.clear();
  }
  let i = infos.get(id);
  if (!i) {
    try {
      i = P()?.asg.info(id) || { ok: false };
    } catch {
      i = { ok: false };
    }
    /* لا يُحفظ الفشل: قد يكون لأن الخطط لم تُحمَّل بعد عند الإقلاع، فيبقى «بلا تاريخ» وهو غير صحيح حتى يُفتح الطالب */
    if (i.ok) infos.set(id, i);
    else retryAfterCore();
  }
  return i;
}
/** عند الإقلاع تُحسب حال الإسناد قبل أن تُحمَّل بيانات المصحف فتفشل، ولا شيء يعيد الرسم بعد التحميل: نحمّلها مرة ونعيد الرسم (مرة واحدة فقط، فلا حلقة إن كان الفشل حقيقيًّا) */
let coreRetried = false;
function retryAfterCore() {
  if (coreRetried) return;
  coreRetried = true;
  Promise.resolve(typeof PlanCore !== 'undefined' ? PlanCore.init() : null)
    .then(() => bump())
    .catch(() => {});
}
/** يوم لحظة بتوقيت الجهاز */
export const isoOf = (t: number) => isoLocal(new Date(t));
export const today = () => P()?.asg.today() || isoLocal();
/** اسم خطة الإسناد: اسمها الآن، وإلا اسمها يوم أُسندت */
export const planName = (a: Asg) => info(a.id).name || a.name || 'خطة';

/** حال مرحلة إسناد في فرعها: خطط الطالب في المرحلة، وما ينتظر أن ينتهي منها، وآخر يوم دراسة، والمرحلة التي بعدها */
export function phaseState(a: Asg) {
  const Cu = C(),
    ph = a.pid ? Cu?.phaseOf(a.pid) : null,
    nx = a.pid ? Cu?.nextPhase(a.pid) : null;
  if (!ph) return null;
  const all = fresh().asg,
    mine = ph.pids
      .map(pid => all.filter(x => x.sid === a.sid && x.pid === pid).sort((p, q) => q.add - p.add)[0])
      .filter((x): x is Asg => !!x),
    leads = mine.filter(x => ph.lead.includes(x.pid || '')),
    /* الخطة الممتدة إلى مراحل بعدها لا تمنع انتهاء هذه المرحلة */
    need = (leads.length ? leads : mine).filter(x => !ph.carry.includes(x.pid || '')),
    wait = need.filter(x => info(x.id).status !== 'done'),
    last = need
      .map(x => info(x.id).last || '')
      .filter(Boolean)
      .sort()
      .pop();
  return { ph, nx, mine, wait, last: last || info(a.id).last || '' };
}

/** ما بعد انتهاء الخطة: تبدأ المرحلة التالية من فرعها (كل خططها معًا) بعد أن تنتهي المرحلة، أو تُعاد الخطة من أولها. يُصنع حين ينتهي آخر درس */
export function roll(force = '') {
  const api = P();
  if (!api || restoring()) return 0;
  const t = today(),
    all = fresh().asg,
    todo = all.filter(a => (force ? a.id === force : a.after !== 'none') && !a.rolled);
  if (!todo.length) return 0;
  const made: Asg[] = [],
    done: string[] = [],
    seen = new Set<string>();
  for (const a of todo) {
    const i = info(a.id);
    if (!i.ok || i.status !== 'done' || !i.last) continue;
    let pids: string[] = [],
      last = i.last;
    if (force || a.after === 'next') {
      const ps = a.pid ? phaseState(a) : null;
      if (!ps || !ps.nx) {
        done.push(a.id);
        continue;
      }
      /* المرحلة لم تنتهِ بعد: يبقى الإسناد ينتظر، وتُسند التالية حين ينتهي آخر ما ينتظره */
      if (ps.wait.length) continue;
      const key = a.sid + '|' + ps.nx.pids.join(',');
      done.push(...ps.mine.filter(x => !x.rolled && info(x.id).status === 'done').map(x => x.id), a.id);
      if (seen.has(key)) continue;
      seen.add(key);
      last = ps.last;
      /* ما كان في المرحلة نفسها (الممتدة) أو جارٍ للطالب لا يُسند ثانيةً. ولا ما أسنده المعلّم بموعد قادم: فالموعد اختياره */
      pids = ps.nx.pids.filter(
        pid =>
          !ps.ph.pids.includes(pid) &&
          !all.some(x => x.sid === a.sid && x.pid === pid && /^(run|up)$/.test(info(x.id).status || ''))
      );
    } else {
      done.push(a.id);
      pids = a.pid ? [a.pid] : [];
    }
    for (const pid of pids) {
      const old = (a.own ? api.asg.view(a.id)?.sched : a.sched) || {},
        days = old.days && old.days.length ? old.days : [0, 1, 2, 3, 4],
        /* بعد آخر درس مباشرة، ولا يبدأ قبل اليوم إن لم يُفتح التطبيق مدة */
        from = api.asg.addDays(last, 1),
        start = api.asg.studyFrom(from > t ? from : t, days),
        offL = (old.offL || []).filter(x => (x.t || x.f) >= start).map(x => ({ ...x })),
        d0 = api.asg.defaults(pid);
      made.push({
        id: 'a' + M.uid(),
        sid: a.sid,
        pid,
        own: null,
        name: d0.name,
        sched: {
          start,
          days: days.slice(),
          cal: old.cal || d0.cal,
          inCal: old.inCal || d0.inCal,
          offL,
          off: api.asg.offOf(offL)
        },
        dead: '',
        /* التالية تمشي في الفرع حتى آخره، والمُعادة مرة واحدة */
        after: a.after === 'next' ? 'next' : 'none',
        prev: a.id,
        rolled: false,
        add: Date.now()
      });
    }
  }
  if (!done.length) return 0;
  const ids = new Set(done);
  change(d => {
    for (const a of d.asg) if (ids.has(a.id)) a.rolled = true;
    d.asg.push(...made);
  }, 'خطط الطلاب التالية');
  return made.length;
}

/* ---------- ما يحتاجه السرد من خطط الطالب ---------- */
export interface LevelInfo {
  /** رقم ترتيب المستوى في نظامه */
  n: number;
  /** اسم المستوى للعرض */
  lvl: string;
  /** نص المستوى في مجلس السرد */
  sard: string;
  /** رقم المستوى ومقرره الأصلي */
  lid: string;
  course: string;
  pid: string;
  aid: string;
  name: string;
  status: 'up' | 'run' | 'done';
  /** آخر درس في الخطة */
  last: string;
}
/** أحدث خطة للطالب في مستوى (الأبعد نهاية)، أو null */
export function levelInfo(sid: string): LevelInfo | null {
  let best: LevelInfo | null = null;
  for (const a of fresh().asg) {
    if (a.sid !== sid || !a.pid) continue;
    const n = C()?.levelOf(a.pid),
      i = info(a.id);
    if (!n || !i.ok || !i.last || (i.status !== 'up' && i.status !== 'run' && i.status !== 'done')) continue;
    if (!best || i.last > best.last)
      best = {
        n,
        lvl: C()?.levelLabel(a.pid) || '',
        sard: C()?.levelSard(a.pid) || '',
        lid: C()?.levelRef(a.pid)?.id || '',
        course: C()?.levelRef(a.pid)?.course || '',
        pid: a.pid,
        aid: a.id,
        name: planName(a),
        status: i.status,
        last: i.last
      };
  }
  return best;
}
/** يُسند المرحلة التالية في فرع آخر خطة أتمّها الطالب، ويعيد ما يُقال له */
export function nextFor(sid: string): string {
  const L = levelInfo(sid);
  if (!L) return 'لا خطة له في مستوى.';
  if (L.status !== 'done') return 'خطته «' + L.name + '» لم تنتهِ بعد.';
  const a = asg(L.aid);
  if (!a || !a.pid) return 'خطته نسخة خاصة بلا خطة في المناهج.';
  if (a.rolled) return 'أُسندت له الخطة التالية من قبل.';
  const ps = phaseState(a);
  if (!ps?.nx) return 'لا مرحلة بعد هذه في فرعها بالمناهج.';
  const nm = (id: string | null) =>
    P()
      ?.metas()
      .find(m => m.id === id)?.name || 'خطة';
  if (ps.wait.length) return 'مرحلته لم تنتهِ: تنتظر ' + ps.wait.map(x => '«' + planName(x) + '»').join(' و') + '.';
  if (!roll(a.id)) return 'تعذّر إسناد التالية.';
  return 'أسندت له ' + ps.nx.pids.map(x => '«' + nm(x) + '»').join(' و') + ' بعد آخر درس في خطته.';
}
