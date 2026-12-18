// حالة المناهج: القراءة والحفظ، والفرع المفتوح، وما يأتي من النوافذ الأخرى، والصلة بالخطط.
import * as M from './model';
import type { Curr } from './model';
import { Store } from '../data/store';
import { announce } from '../design/state';
export { announce };
export const KEY = 'muin-curr';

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
  subs.forEach(f => f());
}

/** ما تعرفه المناهج عن الخطط (من plans.js) */
export interface Meta {
  id: string;
  name: string;
  n: number;
  upd: number;
  look?: string;
  /** نسخة خاصة بطالب: لا تظهر في المناهج */
  own?: string;
  /** رقم مستوى الخطة نفسها إن حُدّد */
  lvl?: number | null;
}
interface PlansApi {
  metas(): Meta[];
  open(id: string): boolean;
}
const P = (): PlansApi | null => (window as unknown as { Plans?: PlansApi }).Plans || null;

export const st = {
  d: M.norm(null) as Curr,
  /** الفروع المفتوحة من الأعلى إلى المعروض الآن */
  at: [] as string[],
  /** الفرع الذي تُوضع فيه الخطة الجديدة (من «خطة جديدة» داخل فرع) */
  pending: null as string | null,
  /** العنصر المفتوحة خياراته (شاشة «خيارات») */
  item: '' as string,
  /** المستوى المفتوح في «المستوى» */
  lvl: '' as string
};
export const cur = () => (st.at.length ? st.at[st.at.length - 1] : null);
export function metas(): Meta[] {
  try {
    return (P()?.metas() || []).filter(m => !m.own);
  } catch {
    return [];
  }
}
export const meta = (id: string) => metas().find(m => m.id === id) || null;

const restoring = () => !!window.__restoring;
function read(): Curr {
  let o: unknown = null;
  try {
    o = JSON.parse(Store.get(KEY) || 'null');
  } catch {
    o = null;
  }
  /* الخطط بترتيب آخر تعديل: هكذا كانت في القائمة، فتنزل في الأعلى بالترتيب نفسه أول مرة */
  const ids = metas()
    .sort((a, b) => (b.upd || 0) - (a.upd || 0))
    .map(m => m.id);
  return M.norm(o, ids);
}
/** يُعاد بناء الشجرة من المحفوظ ومن قائمة الخطط (خطة جديدة أو محذوفة في نافذة أخرى) */
export function refresh() {
  st.d = read();
  st.at = st.at.filter(id => st.d.f[id]);
  /* الفروع المفتوحة يجب أن تكون سلسلة واحدة من الأعلى */
  const ok: string[] = [];
  for (const id of st.at) {
    if (M.parentOf(st.d, id) !== (ok.length ? ok[ok.length - 1] : null)) break;
    ok.push(id);
  }
  st.at = ok;
}
export function init() {
  refresh();
  Store.on(c => {
    if (restoring()) return;
    if (!c.keys.includes(KEY) && !c.keys.includes('muin-plans')) return;
    refresh();
    bump();
  });
}
function save(what = 'مناهج الحلقة') {
  if (restoring()) return false;
  return Store.set(KEY, JSON.stringify(st.d), what);
}
export function change(fn: (d: Curr) => void, what?: string) {
  refresh();
  fn(st.d);
  const ok = save(what);
  bump();
  return ok;
}

/* ---------- ما تستدعيه الخطط ---------- */
/** خطة جديدة: توضع في الفرع الذي أُنشئت منه، أو في الأعلى */
export function placeNew(pid: string) {
  const fid = st.pending && st.d.f[st.pending] ? st.pending : null;
  st.pending = null;
  change(d => M.place(d, pid, fid));
  return fid;
}
/** خطة نُسخت: توضع النسخة بجانب أصلها */
export function placeNear(pid: string, near: string) {
  change(d => M.place(d, pid, M.parentOf(d, near), near));
}
export function dropPlan(pid: string) {
  change(d => M.drop(d, pid));
}
export const levelOf = (pid: string) => M.levelOf(st.d, pid);
/** مستوى الخطة للرسم: مستواها إن حُدّد، وإلا مستوى فرعها. ونسخة الطالب تأخذ مستوى خطة المنهج */
export function levelFor(p: { id?: string; level?: unknown; from?: string; __tpl?: string }) {
  const r = M.levelRef(st.d, p.__tpl || p.from || p.id || '');
  /* n رقم هوية المستوى (ثابت له)، واسمه إن لم يكن «المستوى …» المولَّد، ومفتاح هويته إن اختيرت */
  if (!r) return null;
  const short = r.short.trim(),
    nm = r.name.trim();
  /* الاسم المولَّد «المستوى …» يُترك للرسم يكتبه بالترتيب كما كان قبل المستويات */
  const name = short || (nm === M.levelName(r.ix) ? '' : nm);
  return { n: r.ix, sfx: '', ...(name ? { name } : {}), ...(r.look ? { key: r.look } : {}) };
}
/** اسم الفرع كاملًا من الأعلى: «المستوى الأول، الحفظ» */
export const placeOfFolder = (fid: string) =>
  M.path(st.d, fid)
    .map(f => f.name.trim() || 'فرع')
    .join('، ');
/** اسم الفرع الذي فيه الخطة، كاملًا من الأعلى: «المستوى الأول، الحفظ» */
export const placeOf = (pid: string) =>
  M.path(st.d, M.parentOf(st.d, pid))
    .map(f => f.name || 'فرع')
    .join('، ');
