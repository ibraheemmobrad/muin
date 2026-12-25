// سجلّ مفاتيح التخزين: كل مفتاح (أو نمط مفاتيح) يكتبه التطبيق، ومن يملكه، وصيغته.
//
// هذا الملف مرجع لا يُغيّر شيئًا من أسماء المفاتيح ولا من صيغها. وظيفته:
//   - مكان واحد يُعرف منه لمن كل مفتاح، فلا يُضاف مفتاح جديد دون أن يُسجَّل هنا
//     (يفشل tests/keys.test.js إن وُجد في الشيفرة مفتاح غير مسجَّل).
//   - الصيغة (json أو text) تعتمد عليها حماية البيانات: حين يُكتب فوق نص JSON تالف تُحفظ نسخة منه أولًا (store.ts).
//   - النسخ الاحتياطي: كل مفتاح يطابق APP_KEY ولا يطابق NO_BACKUP يدخل النسخة ويُستعاد (release.js: OURS).
//
// لا يستورد هذا الملف شيئًا، ليُختبر في node مباشرة.

/** مفاتيح التطبيق في المخزن: مُعين (muin-) والتجويد (ts-) */
export const APP_KEY = /^(muin-|ts-)/;
/** ما لا يدخل النسخة الاحتياطية: حالة النسخ الاحتياطي نفسها */
export const NO_BACKUP = /^muin-bk-/;
/** نسخة النص التالف قبل أن يُكتب فوقه: muin-corrupt-<المفتاح الأصلي> */
export const CORRUPT = 'muin-corrupt-';

export type Format = 'json' | 'text';
export interface KeyInfo {
  /** المفتاح نفسه، أو نمط يطابق مجموعة (مفتاح لكل درس مثلًا) */
  key: string | RegExp;
  /** القسم الذي يكتبه (ملف المصدر الرئيس) */
  owner: string;
  fmt: Format;
  /** ما فيه */
  note: string;
}

export const KEYS: KeyInfo[] = [
  /* التطبيق عامة */
  {
    key: 'muin-apptheme',
    owner: 'core.js',
    fmt: 'text',
    note: 'المظهر: light أو dark أو auto (ونسخة منه في localStorage ليُرسم من أول لحظة)'
  },
  { key: 'muin-moved', owner: 'app/boot.ts', fmt: 'text', note: 'علامة: نُقلت بيانات ما قبل «الطلاب» مرة واحدة' },
  { key: 'muin-id', owner: 'core.js', fmt: 'json', note: 'الهوية: اسم المعلّم والحلقة وإعدادات التوقيع' },
  {
    key: 'muin-id-logo',
    owner: 'core.js',
    fmt: 'text',
    note: 'الشعار data URL (نسخة قديمة وفي النسخ الاحتياطية؛ الصورة في مخزن الوسائط)'
  },
  { key: 'muin-id-sig', owner: 'core.js', fmt: 'text', note: 'التوقيع data URL (كالشعار)' },
  /* النسخ الاحتياطي: لا يدخل النسخة نفسها */
  { key: 'muin-bk-first', owner: 'release.js', fmt: 'text', note: 'وقت أول فتح (رقم)' },
  { key: 'muin-bk-last', owner: 'release.js', fmt: 'text', note: 'وقت آخر نسخة احتياطية (رقم)' },
  { key: 'muin-bk-msg', owner: 'release.js', fmt: 'text', note: 'رسالة تُقال بعد الاستعادة مرة واحدة' },
  /* ما نُسخ من نص تالف */
  { key: new RegExp('^' + CORRUPT), owner: 'data/store.ts', fmt: 'text', note: 'نسخة نص تالف حُفظت قبل أن يُكتب فوقه' },
  /* التجويد */
  { key: 'ts-lessons-v2', owner: 'tj-app.js', fmt: 'json', note: 'فهرس الدروس' },
  { key: /^ts-lesson-(?!v1$).+/, owner: 'tj-app.js', fmt: 'json', note: 'درس: ts-lesson-<id>' },
  { key: 'ts-lesson-v1', owner: 'tj-app.js', fmt: 'json', note: 'درس الإصدار الأقدم (يُنقل فيصير درسًا في القائمة)' },
  { key: 'ts-series', owner: 'tj-more.js', fmt: 'json', note: 'سلاسل الدروس' },
  { key: 'ts-fx', owner: 'tj-app.js', fmt: 'json', note: 'المؤثرات الصوتية' },
  { key: 'ts-cut', owner: 'tj-cut.js', fmt: 'json', note: 'خيارات مشغّل تقسيم التسجيل' },
  /* الطلاب والمناهج والمجالس */
  { key: 'muin-studs', owner: 'studs', fmt: 'json', note: 'الطلاب وأسرهم وإسناد الخطط' },
  { key: 'muin-hol', owner: 'studs/hol.ts', fmt: 'json', note: 'إجازات الحلقة (تقرؤها PlanDraw.schedule أيضًا)' },
  {
    key: 'muin-att',
    owner: 'studs/att.ts',
    fmt: 'json',
    note: 'الحضور: لكل يوم من حضر ومن غاب، ووقت التذكير، ومن تتأخر خطته بغيابه، والدروس الفائتة وما تقرّر فيها'
  },
  { key: 'muin-curr', owner: 'curr', fmt: 'json', note: 'شجرة المناهج: الفروع والمراحل' },
  { key: 'muin-sard', owner: 'sard', fmt: 'json', note: 'مجالس السرد: طلابها ومحاولاتها ونصوصها' },
  { key: 'muin-maqraa', owner: 'maqraa', fmt: 'json', note: 'المقرأة: المجموعات والأزواج والأسر' },
  { key: 'muin-tjfind', owner: 'tajweed', fmt: 'json', note: 'مكتشف أمثلة التجويد' },
  /* الخطط */
  { key: 'muin-plans', owner: 'plans.js', fmt: 'json', note: 'فهرس الخطط' },
  { key: /^muin-plan-.+/, owner: 'plans.js', fmt: 'json', note: 'خطة: muin-plan-<id>' },
  { key: 'muin-madd-grow', owner: 'plans.js', fmt: 'json', note: 'إعداد المد والجزر' },
  { key: 'muin-madd-profiles', owner: 'plans.js', fmt: 'json', note: 'ملفات المد والجزر' },
  { key: 'muin-split-set', owner: 'plans.js', fmt: 'json', note: 'إعداد التقسيم' },
  { key: 'muin-amount-set', owner: 'plans.js', fmt: 'json', note: 'إعداد المقادير' },
  { key: 'muin-combo-set', owner: 'plans.js', fmt: 'json', note: 'إعداد المراجعة المركّبة' },
  { key: 'muin-ptpls', owner: 'plans.js', fmt: 'json', note: 'قوالبي' },
  { key: 'muin-week-msg', owner: 'plans.js', fmt: 'json', note: 'نصوص بطاقة الأسبوع' },
  { key: 'muin-month-card', owner: 'plans.js', fmt: 'json', note: 'إعدادات بطاقة الشهر' },
  { key: 'muin-week-with', owner: 'plans.js', fmt: 'json', note: 'خطط بطاقة الأسبوع' },
  { key: 'muin-gen-profiles', owner: 'plans.js', fmt: 'json', note: 'إعدادات الطلاب في الخطط' },
  { key: 'muin-amts', owner: 'plans.js', fmt: 'json', note: 'إعداد العدّاد' },
  { key: 'muin-slip', owner: 'plans.js', fmt: 'json', note: 'إعدادات تعثّر الطالب' },
  { key: 'muin-mig-undo', owner: 'plans.js', fmt: 'json', note: 'نسخة ما قبل نقل الخطط (للتراجع)' },
  { key: 'muin-method', owner: 'plans.js', fmt: 'json', note: 'طريقة الحفظ' },
  { key: 'muin-parent-voice', owner: 'plans.js', fmt: 'json', note: 'الرسالة الصوتية لولي الأمر' },
  { key: 'muin-ready', owner: 'plans.js', fmt: 'json', note: 'إعدادات فحص الاستعداد' },
  { key: 'muin-daily', owner: 'plans.js', fmt: 'json', note: 'إعدادات رسالة اليوم' },
  /* الاختبارات */
  { key: 'muin-exams', owner: 'exam.js', fmt: 'json', note: 'فهرس الاختبارات' },
  { key: /^muin-exam-.+/, owner: 'exam.js', fmt: 'json', note: 'اختبار: muin-exam-<id>' },
  { key: 'muin-xscale', owner: 'exam.js', fmt: 'text', note: 'حجم الخط في الاختبار (رقم)' },
  /* التصميم والكتب */
  { key: 'muin-designs', owner: 'design', fmt: 'json', note: 'فهرس «تصاميمي»' },
  { key: /^muin-design-(?!v1$).+/, owner: 'design', fmt: 'json', note: 'تصميم: muin-design-<id>' },
  { key: 'muin-v1', owner: 'design', fmt: 'json', note: 'تصميم ما قبل الإصدار ٣ (قديم، يُقرأ ويُنقل)' },
  { key: 'muin-design-v1', owner: 'design', fmt: 'json', note: 'شكل تصميم ما قبل الإصدار ٣ (قديم)' },
  { key: 'muin-books', owner: 'book', fmt: 'json', note: 'فهرس «كتبي»' },
  { key: /^muin-book-.+/, owner: 'book', fmt: 'json', note: 'كتاب: muin-book-<id>' },
  { key: 'muin-booktpls', owner: 'book', fmt: 'json', note: 'قوالب الكتب' }
];

const hit = (i: KeyInfo, k: string) => (typeof i.key === 'string' ? i.key === k : i.key.test(k));

/** وصف مفتاح مسجَّل، أو null */
export function keyInfo(k: string): KeyInfo | null {
  for (const i of KEYS) if (hit(i, k)) return i;
  return null;
}
/** صيغة المفتاح: غير المسجَّل يُعامل نصًّا فلا يُفحص */
export const formatOf = (k: string): Format => keyInfo(k)?.fmt ?? 'text';
/** هل يدخل النسخة الاحتياطية (وهو ما تفعله release.js: OURS) */
export const inBackup = (k: string) => APP_KEY.test(k) && !NO_BACKUP.test(k);
/** أيصلح نصًّا JSON؟ */
export function validJson(s: string): boolean {
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
}
