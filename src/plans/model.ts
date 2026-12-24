// الخطة كما تُحفظ. الأسماء والصيغة من plans.js، ولا يتغير منها شيء محفوظ.
import type { Rng, PosStyle } from './core/mushaf.ts';
import type { Level, PUnit } from './core/place.ts';

/** إجازة: أولها وآخرها ('' ليوم واحد). w: أضافها تأجيل درس */
export interface Off {
  f: string;
  t: string;
  w?: number;
}
/** تواريخ الخطة: أول درس وأيام الدراسة والإجازات. التاريخ يوم محلي: سنة-شهر-يوم */
export interface Joined {
  i: number;
  a?: number | null;
  to: number;
  toA?: number | null;
}
export interface PlanSched {
  start?: string;
  days?: number[];
  /** تقويم الصفحة، وتقويم خانات التواريخ */
  cal?: string;
  inCal?: string;
  /** الإجازات كما كتبها المعلّم، وأيامها كلها محسوبةً منها */
  offL?: Off[];
  off?: string[];
  /** الإجازات نصًا (خطط قديمة) */
  offT?: string;
  end?: string;
  /** بداية الطالب من منتصف الخطة: عدد الصفوف المُنجزة قبلها، وأول آية في درس البداية */
  from?: number;
  fromA?: number | null;
  /** دروس فاتت الطالب جُمعت مع درس بعدها: صف الفائت وأول آية فيه، وصف الذي جُمع معه وأول آية فيه */
  with?: Joined[];
}
export interface Col {
  id: string;
  t: string;
  name?: string;
  hide?: boolean;
}
/** صف: درس له مدى، أو مراجعة أو اختبار (k)، أو عنوان فاصل (head) */
export interface Row {
  a?: number | null;
  b?: number | null;
  /** نص كتبه المعلّم في خانة، يغلب الحساب */
  c?: Record<string, string | null>;
  head?: string;
  k?: string;
  t?: string;
  full?: boolean;
  m?: boolean;
  qf?: unknown;
  /** أُعيد بعد تعثّر */
  rp?: number;
}
/** كيف مُلئت الصفوف */
export interface Gen {
  type?: string;
  ord?: string;
  rev?: boolean;
  unit?: string;
  where?: string;
  n?: number;
  nBy?: string;
  [k: string]: unknown;
}
export interface Plan {
  id: string;
  name?: string;
  autoName?: boolean;
  title?: string;
  sub?: string | null;
  info?: { k: string; v: string }[];
  cols: Col[];
  rows: Row[];
  ms?: { every?: number };
  look?: PosStyle & { id?: string; pct?: string };
  gen?: Gen | null;
  label?: string;
  units?: PUnit[];
  blocks?: Rng[] | null;
  level?: Level | null;
  foot?: string;
  sched?: PlanSched | null;
  upd?: number;
  /** نسخة خاصة: رقم الإسناد، والخطة التي نُسخت منها */
  own?: string;
  from?: string;
  studs?: unknown;
  /** منظر خطة المنهج لطالب (لا يُحفظ): رقم الإسناد ورقم خطة المنهج */
  __asg?: string;
  __tpl?: string;
}
/** خانات صف محسوبة: نص كل عمود برقمه، و_k و_t للمراجعة والاختبار، وhead للعنوان الفاصل */
export type Cell = Record<string, string | number | undefined>;
