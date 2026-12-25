// أنواع بيانات التطبيق: مفتاح كل نوع، ووصف ما فيه.
//
// كل نوع محفوظ نصًا (JSON) بالمفتاح نفسه الذي كان له في localStorage، فتبقى النسخ الاحتياطية بصيغتها
// وتُستعاد القديمة منها في الإصدار الجديد والجديدة في القديم. ودوال normalize في كل قسم هي التي تكمل الناقص
// من الحقول عند الفتح، فتبقى البيانات القديمة صالحة.
//
// SCHEMA رقم صيغة المخزن نفسه (لا صيغة كل نوع): إن تغيّرت صيغة نوع ما يومًا رُفع الرقم وأضيفت خطوة نقل
// في MIGRATIONS تُنفَّذ مرة واحدة عند أول فتح بالإصدار الجديد.
import { AR, cnt as count } from '../lib/ar';

/** مفاتيح التطبيق: مُعين والتجويد (السجل الكامل في keys.ts) */
export { APP_KEY, NO_BACKUP } from './keys';
/** علامة في localStorage: نُقلت البيانات إلى IndexedDB (ووقتها) */
export const MARK = 'muin.store';
/** ما يُقرأ قبل أن تُفتح القاعدة (مظهر التطبيق، ليُرسم من أول لحظة بلونه): يبقى في localStorage أيضًا */
export const MIRROR = new Set(['muin-apptheme']);
/** الشعار والتوقيع: كانا نصًا (data URL) في localStorage، وصارا صورتين في مخزن الوسائط */
export const IDENT_IMG: Record<string, string> = { 'muin-id-logo': 'ident-logo', 'muin-id-sig': 'ident-sig' };
/** أيام بقاء النسخة القديمة في localStorage بعد النقل */
export const KEEP_DAYS = 30;
export const SCHEMA = 1;

export const KIND = {
  lesson: /^ts-lesson-(?!v1$)/,
  plan: /^muin-plan-/,
  exam: /^muin-exam-/,
  identity: /^muin-id(-logo|-sig)?$/,
  /** «تصاميمي» (muin-designs وmuin-design-<id>)، والتصميم الوحيد الذي كان قبل الإصدار ٣ (muin-v1 وmuin-design-v1) */
  design: /^muin-(v1|designs?-.+|designs)$/
};

/* ---------- وصف البيانات ---------- */

/** إشارة إلى ملف في مخزن الوسائط */
export interface MediaRef {
  id: string;
  name: string;
}
/** ما في مخزن الوسائط لكل ملف */
export interface MediaRec {
  blob: Blob;
  name?: string;
  type?: string;
}

/** شريحة في درس التجويد */
export interface Slide {
  layout: string;
  vals: Record<string, string>;
  notes?: string;
  reveal?: boolean;
  audio?: MediaRef & { dur?: number };
  img?: MediaRef;
  media?: Record<string, (MediaRef & Record<string, unknown>) | null>;
  [k: string]: unknown;
}
/** درس التجويد: ts-lesson-<id> */
export interface Lesson {
  v: number;
  id: string;
  name: string;
  world: string;
  palette?: string;
  defDur: number;
  sfx?: boolean;
  slides: Slide[];
  series?: { id: string; n: number };
  [k: string]: unknown;
}
/** فهرس: ts-lessons-v2 وmuin-plans وmuin-exams */
export interface Index<M> {
  cur: string | null;
  list: M[];
}
export interface LessonMeta {
  id: string;
  name: string;
  n: number;
  world: string;
  upd: number;
}
export interface PlanMeta {
  id: string;
  name: string;
  n: number;
  upd: number;
  look?: string;
}
export interface ExamMeta {
  id: string;
  name: string;
  upd: number;
  [k: string]: unknown;
}
/** الخطة: muin-plan-<id> (الحقول الكاملة في plans.js: fresh وnorm) */
export interface Plan {
  v: number;
  id: string;
  name: string;
  cols: unknown[];
  rows: unknown[];
  upd: number;
  [k: string]: unknown;
}
/** الاختبار: muin-exam-<id> (الحقول الكاملة في exam.js: fresh) */
export interface Exam {
  v: number;
  id: string;
  name: string;
  models?: unknown[];
  upd?: number;
  [k: string]: unknown;
}
/** الهوية: muin-id. والصورتان في مخزن الوسائط: ident-logo وident-sig */
export interface Identity {
  /** اسم المعلّم والحلقة (منذ الإصدار ٣؛ وقبله في muin-v1) */
  name?: string;
  org?: string;
  logo?: string;
  sig?: string;
  docs?: boolean;
  wm?: 'none' | 'logo' | 'name' | 'both';
  wmPos?: string;
}
/** المؤثرات الصوتية: ts-fx */
export interface Fx {
  style: string;
  ticks: string;
  vol: string;
  mine: Record<string, MediaRef | undefined>;
}

/** معرّفات الوسائط التي يشير إليها درس */
export function lessonMedia(json: string | null, out = new Set<string>()) {
  let L: Lesson | null = null;
  try {
    L = json ? JSON.parse(json) : null;
  } catch {
    L = null;
  }
  for (const s of (L && Array.isArray(L.slides) ? L.slides : []) as Slide[]) {
    if (!s) continue;
    if (s.audio && s.audio.id) out.add(s.audio.id);
    if (s.img && s.img.id) out.add(s.img.id);
    if (s.media) for (const m of Object.values(s.media)) if (m && m.id) out.add(m.id);
  }
  /* التسجيل الطويل، وتسجيلات الشرائح قبل التقسيم (tj-cut.js) */
  const cut = L && (L.cut as { id?: string; prev?: { audio?: MediaRef | null }[] } | undefined);
  if (cut) {
    if (cut.id) out.add(cut.id);
    for (const p of cut.prev || []) if (p && p.audio && p.audio.id) out.add(p.audio.id);
  }
  return out;
}

/** صورة data URL إلى ملف */
export function blobOf(url: string): Blob | null {
  const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(url);
  if (!m || !m[2]) return null;
  try {
    const bin = atob(m[3]),
      u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type: m[1] || 'image/png' });
  } catch {
    return null;
  }
}

/* ---------- العدّ بالعربية ---------- */
export { AR };
export { count };
export const nLessons = (n: number) => count(n, 'درس واحد', 'درسان', 'دروس', 'درسًا');
export const nPlans = (n: number) => count(n, 'خطة واحدة', 'خطتان', 'خطط', 'خطة');
export const nExams = (n: number) => count(n, 'اختبار واحد', 'اختباران', 'اختبارات', 'اختبارًا');
