// حضور الحلقة: لكل يوم دراسة من حضر ومن غاب، ومن لم يُسجَّل له شيء. ولا يُكتب شيء من نفسه: ما لم يُسجَّل يُذكَّر به.
// «يوم الطالب» يوم له فيه درس في إحدى خططه، فلا يُسأل عن إجازة ولا عن يوم ليس من أيامه.
import { Store } from '../data/store';
import { AR, C0 } from '../lib/ar';
import * as M from './model';
import * as S from './state';

export const KEY_A = 'muin-att';
/** p حضر، a غاب ولم تتأخر خطته، s غاب وتأخرت خطته يومًا */
export type St = 'p' | 'a' | 's';
export interface Att {
  v: 1;
  /** الساعة التي يُذكَّر بعدها بحضور اليوم */
  after: number;
  /** أول يوم يُسأل عنه (إن اختار المعلّم «ابدأ من اليوم»)، أو '' */
  since: string;
  /** من تتأخر خطته يومًا كلما غاب */
  eff: Record<string, 1>;
  days: Record<string, Record<string, St>>;
}
const ISO = /^\d{4}-\d{2}-\d{2}$/;
/** كم يومًا مضى يُسأل عنه */
export const BACK = 14;
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;

let raw: string | null | undefined, data: Att;
export function att(): Att {
  const r = Store.get(KEY_A);
  if (r === raw) return data;
  raw = r;
  let o: Record<string, unknown> = {};
  try {
    o = obj(JSON.parse(r || 'null'));
  } catch {
    /* نص تالف: المخزن يحفظ نسخة منه قبل أن يُكتب فوقه */
  }
  const h = Number(o.after);
  data = {
    /* ما لا نعرفه (كتبه إصدار أحدث) يبقى كما هو */
    ...o,
    v: 1,
    after: o.after != null && Number.isInteger(h) && h >= 0 && h <= 23 ? h : 18,
    since: ISO.test(String(o.since)) ? String(o.since) : '',
    eff: {},
    days: {}
  };
  for (const [k, v] of Object.entries(obj(o.eff))) if (v) data.eff[k] = 1;
  for (const [d, m] of Object.entries(obj(o.days))) {
    if (!ISO.test(d)) continue;
    const out: Record<string, St> = {};
    for (const [sid, x] of Object.entries(obj(m))) if (x === 'p' || x === 'a' || x === 's') out[sid] = x;
    if (Object.keys(out).length) data.days[d] = out;
  }
  return data;
}
export function save(fn: (a: Att) => void, what = 'الحضور') {
  const a = JSON.parse(JSON.stringify(att())) as Att;
  fn(a);
  const ok = Store.set(KEY_A, JSON.stringify(a), what);
  S.bump();
  return ok;
}
export const stOf = (iso: string, sid: string): St | '' => att().days[iso]?.[sid] || '';

/* ---------- أيام الدروس ---------- */
/** لكل طالب أيام دروسه من خططه كلها. تُحسب مرة لكل تغيير */
let at = '',
  map = new Map<string, Set<string>>();
function lessonDays() {
  const k = Store.gen + '|' + PlanCore.ready();
  if (k === at) return map;
  at = k;
  map = new Map();
  const api = S.P();
  if (!api) return map;
  for (const a of S.st.d.asg) {
    /* أُسندت اليوم بتاريخ مضى: لا يُسأل عن أيام قبل أن تُسند */
    const add = a.add ? S.isoOf(a.add) : '';
    let s = map.get(a.sid);
    if (!s) map.set(a.sid, (s = new Set()));
    for (const d of api.asg.dates(a.id)) if (d && d >= add) s.add(d);
  }
  return map;
}
const byName = (a: string, b: string) => S.nameOf(a).localeCompare(S.nameOf(b), 'ar');
/** من له درس في هذا اليوم أو سُجّل فيه شيء، بالأسماء */
export function whoOn(iso: string): string[] {
  const L = lessonDays(),
    rec = att().days[iso] || {};
  return S.st.d.list
    .map(s => s.id)
    .filter(sid => rec[sid] || L.get(sid)?.has(iso))
    .sort(byName);
}
export const leftOn = (iso: string) => whoOn(iso).filter(sid => !stOf(iso, sid));
/** أيام مضت (آخر أسبوعين) بقي فيها من لم يُسجَّل له شيء، الأحدث أولًا */
export function lateDays(): string[] {
  const api = S.P();
  if (!api) return [];
  const t = S.today(),
    out: string[] = [];
  for (let i = 1; i <= BACK; i++) {
    const d = api.asg.addDays(t, -i);
    if (d < att().since) break;
    if (leftOn(d).length) out.push(d);
  }
  return out;
}
/** هل مضى وقت الحلقة اليوم */
export const afterClass = () => new Date().getHours() >= att().after;

/* ---------- التسجيل ---------- */
/** إسنادات الطالب التي لها درس في هذا اليوم */
const asgsOn = (sid: string, iso: string) => M.asgOf(S.st.d, sid).filter(a => S.P()!.asg.dates(a.id).includes(iso));
const oneDay = (iso: string) => (x: M.OffL) => x.f === iso && !x.t && !x.w;
/** يؤخّر خطط الطالب الجارية يومًا: يوم غيابه يصير إجازة له. false إن لم يكن له فيه درس */
function shiftOn(sid: string, iso: string) {
  let n = 0;
  for (const a of asgsOn(sid, iso))
    if (S.P()!.asg.sched(a.id, s => (s.offL = [...(s.offL || []), { f: iso, t: '' }]))) n++;
  return n > 0;
}
/** يعيد خططه كما كانت قبل تأخيرها بذلك اليوم */
function unshift(sid: string, iso: string) {
  const is = oneDay(iso);
  for (const a of M.asgOf(S.st.d, sid))
    if ((S.P()!.asg.view(a.id)?.sched?.offL || []).some(is))
      S.P()!.asg.sched(a.id, s => (s.offL = (s.offL || []).filter(x => !is(x))));
}
/** نسخة من البيانات قبل أول تأخير في اليوم. false إن تعذّرت، فلا تُزاح خطة */
export async function backup() {
  if (Store.mode === 'memory') return true;
  try {
    await window.Snap.shift();
    return true;
  } catch {
    return false;
  }
}
/** يسجّل حال طلاب في أيام. st: p أو a (من اختير له التأخير تتأخر خطته)، أو '' للمسح، أو s للتأخير الآن.
    يعيد {n: ما سُجّل، moved: من تأخرت خطته، error} */
export async function mark(
  cells: Array<[iso: string, sid: string]>,
  st: St | ''
): Promise<{ n: number; moved: string[]; error?: string }> {
  const kind = (sid: string): St | '' => (st === 'a' && att().eff[sid] ? 's' : st),
    todo = cells.filter(([d, s]) => stOf(d, s) !== kind(s));
  const moved = new Set<string>();
  if (todo.some(([d, s]) => kind(s) === 's' || stOf(d, s) === 's'))
    if (!(await backup())) return { n: 0, moved: [], error: 'تعذّر حفظ نسخة احتياطية قبل تأخير الخطط، فلم يتغير شيء.' };
  const put: Array<[string, string, St | '']> = [];
  /* الأقدم أولًا: كل تأخير يحرّك ما بعده */
  for (const [d, s] of todo.sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    let k = kind(s);
    if (stOf(d, s) === 's') unshift(s, d);
    if (k === 's') {
      if (shiftOn(s, d)) moved.add(s);
      else k = 'a';
    }
    put.push([d, s, k]);
  }
  const ok = save(a => {
    for (const [d, s, k] of put) {
      const m = (a.days[d] = a.days[d] || {});
      if (k) m[s] = k;
      else delete m[s];
      if (!Object.keys(m).length) delete a.days[d];
    }
  });
  return ok ? { n: put.length, moved: [...moved] } : { n: 0, moved: [], error: 'تعذّر حفظ الحضور.' };
}
/** يعيد خطته كما كانت ويُبقي غيابه، ولو كان ممن تتأخر خطته كلما غاب */
export async function keepAbsent(iso: string, sid: string): Promise<{ error?: string }> {
  if (!(await backup())) return { error: 'تعذّر حفظ نسخة احتياطية، فلم يتغير شيء.' };
  unshift(sid, iso);
  return save(a => ((a.days[iso] = a.days[iso] || {})[sid] = 'a')) ? {} : { error: 'تعذّر حفظ الحضور.' };
}
/** عدد غيابات الطالب المسجَّلة وآخرها */
export function absences(sid: string) {
  return Object.keys(att().days)
    .filter(d => att().days[d][sid] === 'a' || att().days[d][sid] === 's')
    .sort()
    .reverse();
}
/** حُذف الطالب: يُمحى حضوره */
export function forget(sid: string) {
  const a = att();
  if (!a.eff[sid] && !Object.values(a.days).some(m => m[sid])) return;
  save(x => {
    delete x.eff[sid];
    for (const [d, m] of Object.entries(x.days)) {
      delete m[sid];
      if (!Object.keys(m).length) delete x.days[d];
    }
  });
}
export const nDays = (n: number) => C0(n, 'لا أيام', 'يوم واحد', 'يومان', 'أيام', 'يومًا');
/** «أحمد وخالد و٣ غيرهم» */
export const names = (L: string[], max = 4) =>
  M.andJoin(L.slice(0, max).map(S.nameOf)) + (L.length > max ? ' و' + AR(L.length - max) + ' غيرهم' : '');
