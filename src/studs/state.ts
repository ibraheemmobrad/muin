// حالة قسم الطلاب: القراءة والحفظ، والطالب والإسناد المفتوحان، ومسودة الإسناد الجديد، وما بعد انتهاء الخطة.
// حساب الدروس والتواريخ من الخطط نفسها (Plans.asg في plans.js): هنا البيانات وحدها.
import * as M from './model';
import type { Asg, Sched, Studs } from './model';
import { Store } from '../data/store';
import { announce } from '../design/state';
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
interface AsgApi {
  view(id: string): { name?: string; sched?: Sched | null; gen?: { type?: string } | null } | null;
  info(id: string, iso?: string): Info;
  open(id: string): boolean;
  own(id: string): string;
  unown(id: string): boolean;
  sched(id: string, fn: (s: Sched) => void): boolean;
  fit(id: string): { ok?: boolean; error?: string; n?: number; last?: string };
  dropOwn(id: string): void;
  defaults(pid: string): { days: number[]; cal: string; inCal: string; name: string; type: string };
  lastIf(pid: string, start: string, days: number[]): string;
  studyFrom(iso: string, days: number[]): string;
  field(box: HTMLElement, o: DateOpts): (focus?: string) => void;
  dateSay(iso: string, cal: string): string;
  addDays(iso: string, n: number): string;
  today(): string;
  offOf(L: M.OffL[]): string[];
  /** أيام دراسة خطة الطالب */
  days(id: string): number[];
}
interface PlansApi {
  asg: AsgApi;
  open(id: string): boolean;
  metas(): Array<{ id: string; name: string; n: number; own?: string; old?: number }>;
  nLess(n: number): string;
}
export const P = (): PlansApi | null => (window as unknown as { Plans?: PlansApi }).Plans || null;
interface CurrApi {
  plans(): Array<{ id: string; name: string; path: string; lvl: number | null }>;
  nextOf(pid: string): string | null;
  placeOf(pid: string): string;
  levelOf(pid: string): number | null;
}
export const C = (): CurrApi | null => (window as unknown as { Curr?: CurrApi }).Curr || null;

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
const restoring = () => !!window.__restoring;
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

/* ---------- حال كل إسناد (يُحسب مرة لكل رسم) ---------- */
const infos = new Map<string, Info>();
export function info(id: string): Info {
  let i = infos.get(id);
  if (!i) {
    try {
      i = P()?.asg.info(id) || { ok: false };
    } catch {
      i = { ok: false };
    }
    infos.set(id, i);
  }
  return i;
}
export const today = () => P()?.asg.today() || new Date().toISOString().slice(0, 10);
/** اسم خطة الإسناد: اسمها الآن، وإلا اسمها يوم أُسندت */
export const planName = (a: Asg) => info(a.id).name || a.name || 'خطة';

/** ما بعد انتهاء الخطة: تبدأ الخطة التالية في فرعها، أو تُعاد من أولها. يُصنع حين ينتهي آخر درس */
export function roll(force = '') {
  const api = P();
  if (!api || restoring()) return 0;
  const t = today(),
    todo = fresh().asg.filter(a => (force ? a.id === force : a.after !== 'none') && !a.rolled);
  if (!todo.length) return 0;
  const made: Asg[] = [],
    done: string[] = [];
  for (const a of todo) {
    const i = info(a.id);
    if (!i.ok || i.status !== 'done' || !i.last) continue;
    done.push(a.id);
    const pid = force || a.after === 'next' ? (a.pid ? C()?.nextOf(a.pid) : null) : a.pid;
    if (!pid) continue;
    const old = (a.own ? api.asg.view(a.id)?.sched : a.sched) || {},
      days = old.days && old.days.length ? old.days : [0, 1, 2, 3, 4],
      /* بعد آخر درس مباشرة، ولا يبدأ قبل اليوم إن لم يُفتح التطبيق مدة */
      from = api.asg.addDays(i.last, 1),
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
  if (!done.length) return 0;
  change(d => {
    for (const a of d.asg) if (done.includes(a.id)) a.rolled = true;
    d.asg.push(...made);
  }, 'خطط الطلاب التالية');
  return made.length;
}

/* ---------- ما يحتاجه السرد من خطط الطالب ---------- */
export interface LevelInfo {
  /** رقم المستوى من فرع الخطة في المناهج */
  n: number;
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
      best = { n, pid: a.pid, aid: a.id, name: planName(a), status: i.status, last: i.last };
  }
  return best;
}
/** يُسند الخطة التالية في فرع آخر خطة أتمّها الطالب، ويعيد ما يُقال له */
export function nextFor(sid: string): string {
  const L = levelInfo(sid);
  if (!L) return 'لا خطة له في مستوى.';
  if (L.status !== 'done') return 'خطته «' + L.name + '» لم تنتهِ بعد.';
  const a = asg(L.aid);
  if (!a || !a.pid) return 'خطته نسخة خاصة بلا خطة في المناهج.';
  if (a.rolled) return 'أُسندت له الخطة التالية من قبل.';
  const nx = C()?.nextOf(a.pid);
  if (!nx) return 'لا خطة بعد هذه في فرعها بالمناهج.';
  if (!roll(a.id)) return 'تعذّر إسناد التالية.';
  const nm =
    P()
      ?.metas()
      .find(m => m.id === nx)?.name || 'الخطة التالية';
  return 'أسندت له «' + nm + '» بعد آخر درس في خطته.';
}
